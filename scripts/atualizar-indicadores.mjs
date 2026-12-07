// Busca no Banco Central os indicadores usados nas contas do app e grava dados/indicadores.json.
// Roda todo dia pelo GitHub Actions (.github/workflows/indicadores.yml). Também roda à mão: node scripts/atualizar-indicadores.mjs
// Só reescreve o arquivo quando algum número muda (o horário da consulta não entra no arquivo).
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const SGS = (serie, n) => `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${serie}/dados/ultimos/${n}?formato=json`;
const OLINDA = "https://olinda.bcb.gov.br/olinda/servico/taxaJuros/versao/v2/odata/TaxasJurosMensalPorMes";
const CNPJ_CAIXA = "00360305";
const MODALIDADES = {
  "reguladas-tr": "Financiamento imobiliário com taxas reguladas - Pós-fixado referenciado em TR",
  "reguladas-pre": "Financiamento imobiliário com taxas reguladas - Prefixado",
  "reguladas-ipca": "Financiamento imobiliário com taxas reguladas - Pós-fixado referenciado em IPCA",
  "mercado-tr": "Financiamento imobiliário com taxas de mercado - Pós-fixado referenciado em TR",
  "mercado-pre": "Financiamento imobiliário com taxas de mercado - Prefixado",
  "mercado-ipca": "Financiamento imobiliário com taxas de mercado - Pós-fixado referenciado em IPCA"
};

// Taxas médias de juros (pessoa física, % ao ano) por modalidade, mês a mês desde 2011: as mesmas séries do SGS
// que as calculadoras de juros abusivos das Defensorias usam. A calculadora do app compara o contrato com o mês da assinatura.
export const SERIES_CREDITO = {
  cheque: [20741, "Cheque especial"],
  pessoal: [20742, "Crédito pessoal não consignado"],
  consigPrivado: [20744, "Consignado para trabalhadores do setor privado"],
  consigPublico: [20745, "Consignado para trabalhadores do setor público"],
  consigInss: [20746, "Consignado para aposentados e pensionistas do INSS"],
  veiculo: [20749, "Aquisição de veículos"],
  cartaoRotativo: [22022, "Cartão de crédito rotativo"],
  cartaoParcelado: [22023, "Cartão de crédito parcelado"],
  imob: [20772, "Financiamento imobiliário com taxas de mercado"]
};
const SGS_DESDE = (serie, desde) => `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${serie}/dados?formato=json&dataInicial=${desde}`;

/* ---------- contas (sem rede: testadas em testes/indicadores.test.js) ---------- */
// "01/10/2026" → "2026-10-01"
export const dataISO = (d) => { const [dia, mes, ano] = String(d).split("/"); return `${ano}-${mes}-${dia}`; };
const num = (v) => { const x = parseFloat(String(v).replace(",", ".")); return Number.isFinite(x) ? x : NaN; };
const r4 = (x) => Math.round(x * 1e4) / 1e4;
// Variações mensais em % → acumulado no período em %
export function acumular(valores) {
  const f = valores.reduce((p, v) => p * (1 + num(v) / 100), 1);
  return r4((f - 1) * 100);
}
// Série mensal do SGS → { pct (acumulado), ate (YYYY-MM), meses }
export function acumulado12(linhas) {
  const l = (linhas || []).filter((x) => Number.isFinite(num(x.valor))).slice(-12);
  if (l.length < 12) throw new Error("série com menos de 12 meses");
  return { pct: acumular(l.map((x) => x.valor)), ate: dataISO(l[l.length - 1].data).slice(0, 7), meses: l.length };
}
export function ultimo(linhas, { mensal = true } = {}) {
  const l = (linhas || []).filter((x) => Number.isFinite(num(x.valor)));
  if (!l.length) throw new Error("série vazia");
  const u = l[l.length - 1];
  return { pct: r4(num(u.valor)), [mensal ? "ate" : "data"]: mensal ? dataISO(u.data).slice(0, 7) : dataISO(u.data) };
}
// A meta Selic vem com dias futuros (até a próxima reunião): fica o valor do dia de hoje.
export function selicHoje(linhas, hoje = new Date().toISOString().slice(0, 10)) {
  const l = (linhas || []).filter((x) => Number.isFinite(num(x.valor)) && dataISO(x.data) <= hoje);
  return ultimo(l.length ? l : linhas, { mensal: false });
}
// Série mensal do SGS → { inicio: "YYYY-MM", anual: [% ao ano por mês, sem buracos] } (mês sem dado vira null)
export function historico(linhas) {
  const l = (linhas || []).filter((x) => Number.isFinite(num(x.valor))).map((x) => [dataISO(x.data).slice(0, 7), r4(num(x.valor))]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  if (!l.length) throw new Error("série vazia");
  const idx = (ym) => { const [a, m] = ym.split("-").map(Number); return a * 12 + m - 1; };
  const i0 = idx(l[0][0]), anual = Array(idx(l[l.length - 1][0]) - i0 + 1).fill(null);
  l.forEach(([ym, v]) => { anual[idx(ym) - i0] = v; });
  return { inicio: l[0][0], anual };
}
const mensalParaAnual = (pctMes) => r4((Math.pow(1 + pctMes / 100, 12) - 1) * 100);
// Siglas que ficam em maiúsculas (estados e nomes de banco)
const SIGLAS = new Set("AC AL AM AP BA CE DF ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO APE BRB BNB BRDE BV BTG XP".split(" "));
export const nomeBanco = (n) => String(n || "").replace(/\s+/g, " ").replace(/\b(S\.?A\.?|S\/A|LTDA)\b\.?/gi, "").replace(/\bBCO\b/g, "Banco").replace(/\s*\(BRASIL\)/i, "").replace(/\s+-\s*$/, "").trim()
  .toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()).replace(/\bDo\b|\bDa\b|\bDe\b|\bDos\b|\bDas\b/g, (p) => p.toLowerCase())
  .replace(/\b[A-Za-z]{2,4}\b/g, (w) => (SIGLAS.has(w.toUpperCase()) ? w.toUpperCase() : w));
// Linhas do Olinda (vários meses) → só o mês mais recente, ordenado pela posição (menor taxa primeiro)
export function bancosDoMes(linhas) {
  const l = (linhas || []).filter((x) => x && x.anoMes && Number.isFinite(+x.TaxaJurosAoAno) && +x.TaxaJurosAoAno > 0);
  if (!l.length) return null;
  const mes = l.map((x) => x.anoMes).sort().pop();
  const doMes = l.filter((x) => x.anoMes === mes).sort((a, b) => (a.Posicao || 99) - (b.Posicao || 99));
  return { mes, lista: doMes.map((x) => ({ banco: nomeBanco(x.InstituicaoFinanceira), cnpj8: x.cnpj8, ano: r4(+x.TaxaJurosAoAno), mes: r4(+x.TaxaJurosAoMes) })) };
}
// Média do que a Caixa cobrou no SFH com TR no mês (sem ela, a mediana dos bancos). Só referência:
// nas linhas "reguladas" entram também contratos com FGTS (Minha Casa, Minha Vida, Pró-Cotista),
// então a média fica abaixo da taxa de balcão e NÃO substitui os juros fora do programa nas contas.
export function mediaSfhTr(bancos) {
  const b = bancos && bancos["reguladas-tr"];
  if (!b || !b.lista.length) return null;
  const caixa = b.lista.find((x) => x.cnpj8 === CNPJ_CAIXA);
  const v = caixa ? caixa.ano : b.lista.map((x) => x.ano).sort((x, y) => x - y)[Math.floor(b.lista.length / 2)];
  if (!(v > 0 && v <= 30)) return null;
  return { pct: v, ate: b.mes, origem: caixa ? "Caixa, SFH com TR" : "mediana dos bancos, SFH com TR" };
}

/* ---------- rede ---------- */
async function pegar(url, tentativas = 3) {
  let erro;
  for (let i = 0; i < tentativas; i++) {
    try {
      const r = await fetch(url, { headers: { Accept: "application/json", "User-Agent": "minha-casa-indicadores (github.com/mmendeswse/minha-casa)" }, signal: AbortSignal.timeout(60000) });
      if (!r.ok) {
        const msg = (await r.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 200);
        throw Object.assign(new Error(`HTTP ${r.status} em ${url}${msg ? ` (${msg})` : ""}`), { status: r.status });
      }
      return await r.json();
    } catch (e) {
      erro = e;
      if (e.status >= 400 && e.status < 500 && e.status !== 429) break; // pedido errado: repetir não adianta
      await new Promise((ok) => setTimeout(ok, 3000 * (i + 1)));
    }
  }
  throw erro;
}
export function mesesAtras(n, hoje = new Date()) { const d = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), 1)); d.setUTCMonth(d.getUTCMonth() - n); return d.toISOString().slice(0, 7); }
// O Olinda não entende "+" como espaço (como o URLSearchParams escreve): espaço vira %20.
export function urlOlinda(opcoes) {
  return OLINDA + "?" + Object.entries(opcoes).map(([k, v]) => `$${k}=${encodeURIComponent(v)}`).join("&");
}
// Três jeitos de pedir, do mais leve ao mais pesado; vale o primeiro que trouxer um mês recente.
export function pedidosOlinda(modalidade, desde) {
  const m = `Modalidade eq '${modalidade}'`;
  return [
    urlOlinda({ format: "json", top: "1000", filter: `${m} and anoMes ge '${desde}'` }),
    urlOlinda({ format: "json", top: "500", filter: m, orderby: "anoMes desc" }),
    urlOlinda({ format: "json", top: "10000", filter: m })
  ];
}
async function olinda(modalidade) {
  const desde = mesesAtras(4), recente = mesesAtras(8);
  let erro = null;
  for (const url of pedidosOlinda(modalidade, desde)) {
    try {
      const b = bancosDoMes((await pegar(url, 2)).value);
      if (b && b.mes >= recente) return b;
      erro = new Error(b ? `mês mais recente é ${b.mes}` : "nenhuma linha");
    } catch (e) { erro = e; }
  }
  throw erro;
}

export async function montar() {
  const falhas = [];
  const tentar = async (nome, fn) => { try { return await fn(); } catch (e) { falhas.push(`${nome}: ${e.message}`); return null; } };
  const out = { versao: 1, fonte: "Banco Central do Brasil: SGS (séries 432, 7811, 13522, 7456, 20772, 25498 e médias por modalidade 20741-20749, 22022, 22023) e taxas de juros por instituição financeira" };
  out.selic = await tentar("Selic", async () => selicHoje(await pegar(SGS(432, 10))));
  out.trAnual = await tentar("TR", async () => acumulado12(await pegar(SGS(7811, 12))));
  out.ipca12m = await tentar("IPCA", async () => ultimo(await pegar(SGS(13522, 1))));
  out.incc12m = await tentar("INCC-M", async () => acumulado12(await pegar(SGS(7456, 12))));
  out.mediaMercado = await tentar("média mercado", async () => ultimo(await pegar(SGS(20772, 1))));
  out.mediaReguladas = await tentar("média reguladas", async () => { const u = ultimo(await pegar(SGS(25498, 1))); return { pct: mensalParaAnual(u.pct), pctMes: u.pct, ate: u.ate }; });
  out.bancos = {};
  for (const [k, m] of Object.entries(MODALIDADES)) {
    const b = await tentar(`bancos ${k}`, () => olinda(m));
    if (b) out.bancos[k] = { modalidade: m, ...b };
  }
  out.mediaSfhTr = mediaSfhTr(out.bancos);
  out.mediasCredito = {};
  for (const [k, [serie, nome]] of Object.entries(SERIES_CREDITO)) {
    const h = await tentar(`média ${nome}`, async () => historico(await pegar(SGS_DESDE(serie, "01/01/2011"))));
    if (h) out.mediasCredito[k] = { serie, nome, ...h };
  }
  return { out, falhas };
}

async function principal() {
  const arquivo = fileURLToPath(new URL("../dados/indicadores.json", import.meta.url));
  let antigo = null;
  try { antigo = JSON.parse(await readFile(arquivo, "utf8")); } catch (e) { /* primeira vez */ }
  const { out, falhas } = await montar();
  falhas.forEach((f) => console.warn("⚠️", f));
  // O que falhou hoje fica com o valor anterior (o arquivo nunca perde um número que já tinha).
  for (const k of ["selic", "trAnual", "ipca12m", "incc12m", "mediaMercado", "mediaReguladas", "mediaSfhTr"]) if (!out[k] && antigo && antigo[k]) out[k] = antigo[k];
  if (antigo && antigo.mediasCredito) for (const k of Object.keys(antigo.mediasCredito)) if (!out.mediasCredito[k]) out.mediasCredito[k] = antigo.mediasCredito[k];
  if (antigo && antigo.bancos) for (const k of Object.keys(antigo.bancos)) if (!out.bancos[k]) out.bancos[k] = antigo.bancos[k];
  const semData = (o) => { if (!o) return ""; const c = { ...o }; delete c.atualizadoEm; return JSON.stringify(c); };
  if (antigo && semData(antigo) === semData(out)) { console.log("Nada mudou."); return; }
  out.atualizadoEm = new Date().toISOString();
  await mkdir(dirname(arquivo), { recursive: true });
  await writeFile(arquivo, JSON.stringify(out, null, 2).replace(/"anual": \[[^\]]*\]/g, (m) => m.replace(/\s+/g, "")) + "\n");
  console.log("Indicadores gravados:", JSON.stringify({ selic: out.selic, tr: out.trAnual, incc: out.incc12m, sfh: out.mediaSfhTr }));
  if (!out.selic && !out.trAnual && !out.incc12m) process.exitCode = 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) principal();
