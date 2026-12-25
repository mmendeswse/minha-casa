/* sw.js — service worker: abre o app na hora e sem internet, recebe o "Compartilhar" de outros apps e avisa dos prazos.
   O app vem do que está guardado no aparelho; a versão nova é baixada por trás e só entra quando a pessoa aceita (ou na próxima abertura).
   Mudou qualquer arquivo do app? Aumente o número aqui e em VERSAO_APP (js/pwa.js). */
const CACHE = "minha-casa-v25";
const DADOS = "mc-dados-v1"; // preços e estações de São Paulo: continuam guardados de uma versão para outra
const ARQUIVOS = [
  "./", "./index.html", "./css/style.css", "./manifest.json", "./favicon.svg", "./vendor/fontes/archivo.woff2",
  "./js/tema.js", "./js/calculos.js", "./js/dados.js", "./js/planejamento.js", "./js/anuncio.js", "./js/geo.js",
  "./js/sp.js", "./js/analise.js", "./js/migracao.js", "./js/glossario.js", "./js/base.js", "./js/icones.js",
  "./js/graficos.js", "./js/indicadores.js", "./js/zip.js", "./js/midia.js", "./js/backup.js", "./js/sync.js",
  "./js/passos.js", "./js/oportunidade.js", "./js/agenda.js", "./js/paginas/perfil.js", "./js/paginas/inicio.js", "./js/paginas/plano.js",
  "./js/paginas/agenda.js", "./js/paginas/roteiro.js", "./js/paginas/imoveis.js", "./js/paginas/receber.js", "./js/paginas/precos.js", "./js/paginas/mapa.js",
  "./js/paginas/construtoras.js", "./js/paginas/contas.js", "./js/paginas/simulador.js", "./js/paginas/planta.js", "./js/paginas/comparar.js", "./js/paginas/simulacoes.js",
  "./js/paginas/mcmv.js", "./js/paginas/calculadoras.js", "./js/paginas/pesquisa.js", "./js/paginas/checklist.js", "./js/paginas/documentos.js", "./js/paginas/negociacao.js",
  "./js/paginas/contrato.js", "./js/paginas/guia.js", "./js/paginas/vistoria.js", "./js/paginas/reforma.js", "./js/paginas/resumo.js", "./js/paginas/glossario.js",
  "./js/paginas/ajustes.js", "./js/busca.js", "./js/pwa.js", "./js/app.js", "./assets/icon-180.png", "./assets/icon-192.png",
  "./assets/icon-512.png", "./assets/icon-maskable-512.png", "./assets/icon-mono-512.png", "./vendor/leaflet/leaflet.js", "./vendor/leaflet/leaflet.css", "./vendor/qrcode/qrcode.min.js"
];

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(ARQUIVOS.map((u) => new Request(u, { cache: "reload" })));
    // Até a v22 a página vinha sempre da rede: quem chega dela já está com o app novo na tela, pode trocar direto.
    const antigas = (await caches.keys()).filter((k) => /^minha-casa-v\d+$/.test(k) && k !== CACHE);
    if (!antigas.length || antigas.every((k) => +k.slice(12) <= 22)) await self.skipWaiting();
    // Deixa os números de São Paulo à mão para usar sem internet. Se falhar, a tela busca quando precisar.
    caches.open(DADOS).then((d) => Promise.all(["./dados/sp/resumo.json", "./dados/sp/planta.json", "./dados/sp/estacoes.json", "./dados/indicadores.json"].map((u) => d.add(new Request(u, { cache: "no-cache" })).catch(() => {}))));
  })());
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("minha-casa-v") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const daRede = async (req, nome) => {
  const r = await fetch(req, { cache: "no-cache" });
  if (r.ok) { const copia = r.clone(); caches.open(nome).then((c) => c.put(req.url || req, copia)); }
  return r;
};
async function responder(req, url) {
  if (req.mode === "navigate") return (await caches.match("./index.html", { cacheName: CACHE })) || fetch(req).catch(() => Response.error());
  if (url.pathname.includes("/dados/")) {
    const velho = await caches.match(url.href, { cacheName: DADOS });
    // taxas do dia: tenta a rede por 4 segundos; preços: mostra o que tem e atualiza por trás
    if (url.pathname.endsWith("indicadores.json")) {
      const limite = new Promise((_, nao) => setTimeout(() => nao(new Error("demorou")), 4000));
      return Promise.race([daRede(req, DADOS), limite]).catch(() => velho || fetch(req).catch(() => Response.error()));
    }
    const novo = daRede(req, DADOS).catch(() => null);
    return velho || (await novo) || Response.error();
  }
  const guardado = await caches.match(url.origin + url.pathname, { cacheName: CACHE });
  return guardado || daRede(req, CACHE).catch(() => Response.error());
}
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (e.request.method === "POST" && url.pathname.endsWith("/receber")) { e.respondWith(receber(e.request)); return; }
  if (e.request.method !== "GET") return;
  e.respondWith(responder(e.request, url));
});

/* ---------- gaveta compartilhada com a página (js/pwa.js) ---------- */
const abrirDB = () => new Promise((ok, erro) => {
  const r = indexedDB.open("minha-casa-app", 1);
  r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains("kv")) r.result.createObjectStore("kv"); };
  r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error);
});
const gravar = async (k, v) => { const db = await abrirDB(); await new Promise((ok, erro) => { const t = db.transaction("kv", "readwrite"); t.objectStore("kv").put(v, k); t.oncomplete = ok; t.onerror = () => erro(t.error); }); db.close(); };
const ler = async (k) => { const db = await abrirDB(); const v = await new Promise((ok, erro) => { const r = db.transaction("kv").objectStore("kv").get(k); r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); }); db.close(); return v; };

// "Compartilhar" de outro app: guarda o que veio e abre a tela de colar anúncio.
async function receber(req) {
  try {
    const f = await req.formData();
    await gravar("recebido", { em: Date.now(), titulo: f.get("titulo") || "", texto: f.get("texto") || "", link: f.get("link") || "", arquivos: f.getAll("arquivos").filter((x) => x && x.size && x.size < 3e8).slice(0, 20) });
  } catch (er) { /* abre a tela vazia: a pessoa cola à mão */ }
  return Response.redirect("./index.html#receber", 303);
}

/* ---------- lembretes de prazos ---------- */
const dia = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
async function lembrar() {
  const l = await ler("lembretes"); if (!l || !l.quer || !self.registration.showNotification) return;
  const feitos = (await ler("avisados")) || {}, hoje = dia(Date.now()), hora = new Date().getHours();
  if (hora < 7 || hora > 22) return;
  for (const a of l.itens) {
    const faltam = Math.round((Date.parse(a.data + "T12:00:00") - Date.parse(hoje + "T12:00:00")) / 864e5);
    const marco = faltam === 0 ? "hoje" : faltam === 1 ? "amanha" : faltam === 7 ? "semana" : ""; if (!marco || feitos[a.id + a.data + marco]) continue;
    await self.registration.showNotification(a.titulo, { body: [{ hoje: "Hoje", amanha: "Amanhã", semana: "Em 7 dias" }[marco] + (a.hora ? ", " + a.hora : ""), a.det].filter(Boolean).join(". "), tag: a.id, icon: "./assets/icon-192.png", badge: "./assets/icon-mono-512.png", lang: "pt-BR", data: { pg: a.pg } });
    feitos[a.id + a.data + marco] = Date.now();
  }
  Object.keys(feitos).forEach((k) => { if (Date.now() - feitos[k] > 90 * 864e5) delete feitos[k]; });
  await gravar("avisados", feitos);
}
self.addEventListener("periodicsync", (e) => { if (e.tag === "lembretes") e.waitUntil(lembrar().catch(() => {})); });
self.addEventListener("message", (e) => {
  if (e.data && e.data.tipo === "ativar") self.skipWaiting();
  if (e.data && e.data.tipo === "lembrar") e.waitUntil(lembrar().catch(() => {}));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const alvo = new URL("./index.html#" + ((e.notification.data || {}).pg || "agenda"), location.href).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((l) => { const c = l[0]; return c ? c.focus().then(() => c.navigate(alvo)).catch(() => self.clients.openWindow(alvo)) : self.clients.openWindow(alvo); }));
});
