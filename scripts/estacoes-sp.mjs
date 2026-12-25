// Estações de metrô, monotrilho e trem da Grande São Paulo, para medir a distância de cada imóvel.
// Fonte: OpenStreetMap (© colaboradores do OpenStreetMap, licença ODbL), pela Overpass API.
// Gera dados/sp/estacoes.json. Uso: node scripts/estacoes-sp.mjs [arquivo de saída]
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SAIDA = resolve(process.argv[2] || resolve(dirname(fileURLToPath(import.meta.url)), "../dados/sp/estacoes.json"));
const UA = "minha-casa-app/1.0 (+https://github.com/mmendeswse/minha-casa)";
const CAIXA = "-23.85,-46.95,-23.33,-46.18";
const SERVIDORES = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter"];

// [linha, nome, cor, tipo]
export const LINHAS = {
  1: ["Azul", "#1266AF", "metrô"], 2: ["Verde", "#008162", "metrô"], 3: ["Vermelha", "#D9001C", "metrô"], 4: ["Amarela", "#D9A900", "metrô"], 5: ["Lilás", "#9200C3", "metrô"],
  6: ["Laranja", "#F96815", "metrô"], 15: ["Prata", "#7B9192", "monotrilho"], 17: ["Ouro", "#B8860B", "monotrilho"],
  7: ["Rubi", "#A8034F", "trem"], 8: ["Diamante", "#808080", "trem"], 9: ["Esmeralda", "#00A88E", "trem"], 10: ["Turquesa", "#00A5B5", "trem"],
  11: ["Coral", "#F2664A", "trem"], 12: ["Safira", "#1C146B", "trem"], 13: ["Jade", "#2CA05A", "trem"]
};
// Estações abertas em que o mapa não liga a linha de trem.
const FALTAM = { "tamanduatei": ["10"], "juventus mooca": ["10"] };
// Obras em andamento: o mapa marca a estação, mas nem sempre a linha. As que faltam vêm do GeoSampa (Prefeitura de São Paulo).
const EM_OBRA = {
  6: ["brasilandia", "vila cardoso", "itaberaba", "puc cardoso de almeida", "faap pacaembu", "higienopolis mackenzie", "14 bis", "bela vista", "sao joaquim"],
  2: ["orfanato", "santa clara", "analia franco", "vila formosa", "santa isabel", "guilherme giorgi", "nova manchester", "aricanduva", "penha"],
  15: ["boa esperanca", "jacu pessego", "ipiranga"]
};
const PATROCINIO = /\s*[-–•]\s*(assa[ií] atacadista|ultrafarma|lojas besni|pagbank|casas bahia|senac|sebrae|claro|leo madeiras|unisa|comit[eê] paral[ií]mpico brasileiro|ayrton senna|professora elizabeth tenreiro|vila r[eé]|hospital vila penteado|lojas pernambucanas)\s*$/i;

export const chave = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\(.*?\)/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
export function nomeLimpo(t) {
  return String(t || "").split(";").pop().replace(/^(futura )?esta[cç][aã]o( de metr[oô])?( da| do)?\s+/i, "").replace(/\s*\((linha|expresso).*?\)/i, "").replace(/\s*-\s*Linha \d+$/i, "")
    .replace(PATROCINIO, "").replace(PATROCINIO, "").replace(/^Santo André-/, "").replace(/\s+/g, " ").trim();
}
const titulo = (t) => String(t).toLowerCase().replace(/(^|[\s-])\p{L}/gu, (x) => x.toUpperCase()).replace(/\b(De|Da|Do)\b/g, (x) => x.toLowerCase());
export function metros(a, b) {
  const rad = Math.PI / 180, dLat = (b[0] - a[0]) * rad, dLon = (b[1] - a[1]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

async function overpass(consulta) {
  let erro;
  for (let t = 0; t < 6; t++) for (const u of SERVIDORES) {
    try {
      const r = await fetch(u, { method: "POST", headers: { "User-Agent": UA, "Content-Type": "application/x-www-form-urlencoded" }, body: "data=" + encodeURIComponent(consulta), signal: AbortSignal.timeout(180000) });
      if (!r.ok) throw new Error(`${u} → ${r.status}`);
      return (await r.json()).elements;
    } catch (e) { erro = e; console.log("Overpass:", e.message); await new Promise((ok) => setTimeout(ok, 15000)); }
  }
  throw erro;
}

// estações: elementos do OSM; rotas: relações com ref; paradas: Map(id → [lat, lon])
export function montar(estacoes, rotas, paradas) {
  const l = [];
  for (const e of estacoes) {
    const g = e.tags || {}, c = e.center || e, nome = nomeLimpo(g.name);
    if (!nome || !Number.isFinite(c.lat)) continue;
    const obra = g.railway === "construction" || g["construction:railway"] === "station";
    if (g.railway === "planned" || g["proposed:railway"]) continue;
    l.push({ nome, k: chave(nome), p: [c.lat, c.lon], obra, linhas: new Set(), abre: g.opening_date || "" });
  }
  // liga cada parada das rotas à estação mais próxima
  for (const r of rotas) {
    const ref = String((r.tags || {}).ref || "").trim();
    if (!LINHAS[ref]) continue;
    for (const m of r.members) {
      if (m.type !== "node" || !paradas.has(m.ref)) continue;
      const p = paradas.get(m.ref);
      let melhor = null, d0 = 420;
      for (const e of l) { if (e.obra) continue; const d = metros(p, e.p); if (d < d0) { d0 = d; melhor = e; } }
      if (melhor) melhor.linhas.add(ref);
    }
  }
  for (const e of l) if (!e.obra && FALTAM[e.k]) FALTAM[e.k].forEach((x) => e.linhas.add(x));
  for (const [ref, nomes] of Object.entries(EM_OBRA)) for (const e of l) if (e.obra && nomes.includes(e.k)) e.linhas.add(ref);
  // junta plataformas e entradas da mesma estação
  const juntas = [];
  for (const e of l.filter((x) => x.linhas.size)) {
    const igual = juntas.find((x) => x.obra === e.obra && metros(x.p, e.p) < (x.k === e.k || x.k.includes(e.k) || e.k.includes(x.k) ? 700 : 0));
    if (!igual) { juntas.push({ ...e, linhas: new Set(e.linhas) }); continue; }
    e.linhas.forEach((x) => igual.linhas.add(x));
    if (e.nome.length < igual.nome.length) { igual.nome = e.nome; igual.k = e.k; }
    if (!igual.abre) igual.abre = e.abre;
  }
  return juntas.map((e) => [e.nome, +e.p[0].toFixed(5), +e.p[1].toFixed(5), [...e.linhas].sort((a, b) => a - b).join(","), e.obra ? 1 : 0, ...(e.obra && e.abre ? [e.abre] : [])])
    .sort((a, b) => a[4] - b[4] || a[0].localeCompare(b[0], "pt-BR"));
}

async function principal() {
  const est = await overpass(`[out:json][timeout:150][bbox:${CAIXA}];(nwr["railway"="station"]["station"!="funicular"];nwr["station"~"^(subway|monorail)$"];nwr["construction:railway"="station"];);out tags center;`);
  const rel = await overpass(`[out:json][timeout:150][bbox:${CAIXA}];rel["type"="route"]["route"~"^(subway|monorail|train)$"]["ref"~"^[0-9]+$"];out body;node(r);out skel;`);
  // Linha 2-Verde até a Penha, 6-Laranja e 15-Prata: posições oficiais das estações projetadas.
  try {
    const q = new URLSearchParams({ service: "WFS", version: "1.0.0", request: "GetFeature", outputFormat: "application/json", srsName: "EPSG:4326", typeName: "geoportal:estacao_metro_projetada" });
    const j = await (await fetch("http://wfs.geosampa.prefeitura.sp.gov.br/geoserver/geoportal/wfs?" + q, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(90000) })).json();
    const COR = { VERDE: "2", LARANJA: "6", PRATA: "15" };
    for (const f of j.features) {
      const ref = COR[f.properties.nm_linha_metro_trem], n = f.properties.nm_estacao_metro_trem, c = f.geometry && f.geometry.coordinates;
      if (!ref || !c || !EM_OBRA[ref].includes(chave(nomeLimpo(titulo(n))))) continue;
      const p = Array.isArray(c[0]) ? c[0] : c;
      est.push({ type: "node", lat: p[1], lon: p[0], tags: { name: titulo(n), "construction:railway": "station" } });
    }
  } catch (e) { console.log("GeoSampa:", e.message); }
  const paradas = new Map(rel.filter((e) => e.type === "node").map((n) => [n.id, [n.lat, n.lon]]));
  const lista = montar(est, rel.filter((e) => e.type === "relation"), paradas);
  const abertas = lista.filter((e) => !e[4]).length;
  console.log(`${lista.length} estações (${abertas} abertas, ${lista.length - abertas} em obra)`);
  if (abertas < 130) throw new Error("poucas estações: o mapa pode ter respondido incompleto; nada foi gravado");
  let antes = {};
  try { antes = JSON.parse(await readFile(SAIDA, "utf8")); } catch (e) { /* primeira vez */ }
  if (JSON.stringify(antes.estacoes) === JSON.stringify(lista)) { console.log("Nada mudou."); return; }
  await mkdir(dirname(SAIDA), { recursive: true });
  await writeFile(SAIDA, JSON.stringify({ versao: 1, fonte: "© colaboradores do OpenStreetMap (ODbL)", geradoEm: new Date().toISOString().slice(0, 10), linhas: LINHAS, estacoes: lista }) + "\n");
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal().catch((e) => { console.error(e); process.exit(1); });
