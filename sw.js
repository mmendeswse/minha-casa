/* Service worker: permite abrir sem internet. Rede primeiro; cache quando estiver offline. */
const CACHE = "minha-casa-v22";
const ARQUIVOS = ["./", "./index.html", "./css/style.css", "./manifest.json", "./favicon.svg", "./vendor/fontes/fraunces.woff2", "./js/tema.js", "./js/calculos.js", "./js/dados.js", "./js/analise.js", "./js/migracao.js", "./js/base.js", "./js/indicadores.js", "./js/zip.js", "./js/midia.js", "./js/backup.js", "./js/sync.js", "./js/paginas/inicio.js", "./js/paginas/pesquisa.js", "./js/paginas/simulador.js", "./js/paginas/imoveis.js", "./js/paginas/mapa.js", "./js/paginas/construtoras.js", "./js/paginas/calculadoras.js", "./js/paginas/mcmv.js", "./js/paginas/checklist.js", "./js/paginas/documentos.js", "./js/paginas/negociacao.js", "./js/paginas/contrato.js", "./js/paginas/vistoria.js", "./js/paginas/reforma.js", "./js/paginas/guia.js", "./js/paginas/resumo.js", "./js/paginas/ajustes.js", "./js/app.js", "./assets/icon-180.png", "./assets/icon-192.png", "./assets/icon-512.png", "./assets/icon-maskable-512.png", "./vendor/leaflet/leaflet.js", "./vendor/leaflet/leaflet.css", "./vendor/qrcode/qrcode.min.js"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("minha-casa-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then((resp) => {
    if (resp.ok) { const copia = resp.clone(); caches.open(CACHE).then((c) => c.put(e.request, copia)); }
    return resp;
  }).catch(() => caches.match(e.request).then((r) => r || (e.request.mode === "navigate" ? caches.match("./index.html") : Response.error()))));
});
