/* geo.js — distância, leitura de endereço e busca no OpenStreetMap (Nominatim, no máximo 1 pedido por segundo). */
(function (raiz) {
  "use strict";
  const NOMINATIM = "https://nominatim.openstreetmap.org";

  // Metros entre dois pontos [lat, lon].
  function metros(a, b) {
    const R = 6371000, rad = (x) => (x * Math.PI) / 180;
    const dLat = rad(b[0] - a[0]), dLon = rad(b[1] - a[1]);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  const temCoord = (im) => !!im && im.lat !== "" && im.lon !== "" && im.lat !== null && im.lat !== undefined && Number.isFinite(+im.lat) && Number.isFinite(+im.lon);
  const distanciaTxt = (m) => (m < 950 ? `${Math.round(m / 50) * 50} m` : `${(m / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} km`);

  /* ---------- nomes de rua ---------- */
  const semAcento = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
  // Palavras que mudam de grafia entre o anúncio, o cadastro da prefeitura e o mapa: saem da comparação.
  const IGNORA = new Set("R RUA AV AVENIDA AL ALAMEDA TV TRAVESSA PC PCA PRACA ES EST ESTR ESTRADA LG LARGO RD ROD RODOVIA VD VIADUTO VE VIELA PS PASSAGEM LD LADEIRA CM CAMINHO PQ PARQUE DE DA DO DAS DOS E EM DR DRA DOUTOR DOUTORA PROF PROFA PROFESSOR PROFESSORA ENG ENGENHEIRO CEL CORONEL CAP CAPITAO GEN GAL GENERAL MAL MARECHAL SEN SENADOR DEP DEPUTADO PDE PE PADRE STO SANTO STA SANTA S SAO BR BARAO VISC VISCONDE COM COMEN COMENDADOR ALM ALMIRANTE BRIG BRIGADEIRO CONS CONSELHEIRO MIN MINISTRO MAJ MAJOR TEN TENENTE SGT SARGENTO D DOM DONA PRES PRESIDENTE DES DESEMBARGADOR MQ MARQUES DQ DUQUE CDE CONDE NSRA NOSSA SENHORA SRA JD JARDIM VL VILA".split(" "));
  const nucleo = (t) => semAcento(t).replace(/[^A-Z0-9 ]+/g, " ").split(/\s+/).filter((p) => p && !IGNORA.has(p)).join(" ");
  // "Rua Domingos de Morais, 1200 - Vila Mariana" → { rua, num, nucleo }
  function endereco(t) {
    const s = String(t || "").trim(), m = s.match(/^([^,\d]*?(?:\d{1,2}\s+de\s+[^,\d]+)?[^,\d]*?)\s*(?:,|\sn[º°o.]*\s*|\s)\s*(\d{1,5})\b/i);
    const rua = (m ? m[1] : s.split(/,|\s-\s/)[0]).trim();
    return { rua, num: m ? m[2] : "", nucleo: nucleo(rua) };
  }
  const digitos = (t) => String(t || "").replace(/\D/g, "");

  /* ---------- Nominatim ---------- */
  let fila = Promise.resolve(), ultima = 0;
  function pedir(caminho) {
    const vez = fila.then(async () => {
      const espera = Math.max(0, ultima + 1100 - Date.now());
      if (espera) await new Promise((ok) => setTimeout(ok, espera));
      ultima = Date.now();
      const r = await fetch(NOMINATIM + caminho, { referrerPolicy: "strict-origin-when-cross-origin", headers: { "Accept-Language": "pt-BR" } });
      if (!r.ok) throw new Error(`A busca de endereços não respondeu (${r.status}). Tente de novo em instantes.`);
      return r.json();
    });
    fila = vez.catch(() => {});
    return vez;
  }
  const buscar = (q) => pedir(`/search?format=jsonv2&addressdetails=1&limit=6&countrycodes=br&q=${encodeURIComponent(q)}`);
  const inverso = (lat, lon) => pedir(`/reverse?format=jsonv2&addressdetails=1&zoom=16&lat=${lat.toFixed(6)}&lon=${lon.toFixed(6)}`);
  // Resposta do Nominatim → { bairro, cidade, uf, rotulo }
  function regiaoDe(r) {
    const a = (r && r.address) || {};
    const bairro = a.suburb || a.neighbourhood || a.quarter || a.city_district || a.district || "";
    const cidade = a.city || a.town || a.village || a.municipality || a.county || "";
    const uf = ((a["ISO3166-2-lvl4"] || "").split("-")[1] || "").toUpperCase();
    const rotulo = [bairro, cidade].filter(Boolean).join(", ") + (uf ? " - " + uf : "") || (r && r.display_name) || "Região escolhida";
    return { bairro, cidade, uf, rotulo };
  }
  // Posição de um imóvel pelo endereço. Sem cidade no texto, procura em São Paulo.
  async function localizar(im) {
    const e = String(im.endereco || "").trim();
    if (e.length < 5) return null;
    const temCidade = /s[ãa]o paulo|\bSP\b|guarulhos|osasco|santo andr[ée]|s[ãa]o bernardo|diadema|mau[áa]|tabo[ãa]o|barueri|campinas|santos|sorocaba|jundia[ií]|\b[A-Z]{2}\s*$/i.test(e);
    const l = await buscar(temCidade ? e : `${e}, ${im.bairro && !e.includes(im.bairro) ? im.bairro + ", " : ""}São Paulo - SP`);
    if (!l || !l[0]) return null;
    return { lat: +(+l[0].lat).toFixed(6), lon: +(+l[0].lon).toFixed(6), regiao: regiaoDe(l[0]) };
  }

  const API = { metros, temCoord, distanciaTxt, semAcento, nucleo, endereco, digitos, buscar, inverso, regiaoDe, localizar };
  if (typeof module !== "undefined") module.exports = API;
  raiz.Geo = API;
})(typeof window !== "undefined" ? window : globalThis);
