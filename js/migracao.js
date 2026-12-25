/* migracao.js — versões do formato dos dados salvos e como subir de uma para a outra sem perder nada.
   Regra: cada migração só ACRESCENTA ou reorganiza; nunca apaga um campo que o usuário preencheu.
   Antes de migrar, base.js guarda uma cópia dos dados antigos no próprio navegador. */
(function (raiz) {
  "use strict";
  const VERSAO = 5;

  // MIGRACOES[n] leva os dados da versão n para a n + 1.
  const MIGRACOES = {
    // v1 → v2: cria o bloco "meta" (datas de criação, migrações e último backup).
    1(e) {
      e.meta = { ...(e.meta && typeof e.meta === "object" ? e.meta : {}) };
      e.meta.migracoes = [...(Array.isArray(e.meta.migracoes) ? e.meta.migracoes : []), { de: 1, para: 2, em: new Date().toISOString() }];
      return e;
    },
    // v2 → v3: cria o bloco "mapa" (região escolhida, raio e filtros da busca de anúncios).
    // Os imóveis podem ganhar lat e lon (posição no mapa); nada do que existia muda.
    2(e) {
      e.mapa = e.mapa && typeof e.mapa === "object" && !Array.isArray(e.mapa) ? e.mapa : {};
      e.meta = { ...(e.meta && typeof e.meta === "object" ? e.meta : {}) };
      e.meta.migracoes = [...(Array.isArray(e.meta.migracoes) ? e.meta.migracoes : []), { de: 2, para: 3, em: new Date().toISOString() }];
      return e;
    },
    // v3 → v4: cria o bloco "reforma" (etapas da obra depois das chaves, por imóvel). Nada do que existia muda.
    3(e) {
      e.reforma = e.reforma && typeof e.reforma === "object" && !Array.isArray(e.reforma) ? e.reforma : {};
      e.meta = { ...(e.meta && typeof e.meta === "object" ? e.meta : {}) };
      e.meta.migracoes = [...(Array.isArray(e.meta.migracoes) ? e.meta.migracoes : []), { de: 3, para: 4, em: new Date().toISOString() }];
      return e;
    },
    // v4 → v5: cria o plano de compra (meta, depósitos, passos), a agenda, as simulações do banco e o acompanhamento da
    // compra na planta por imóvel. Os imóveis podem ganhar cep, areaIptu, trabalho e entrega. Nada do que existia muda.
    4(e) {
      const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
      e.plano = obj(e.plano); e.planta = obj(e.planta);
      e.agenda = Array.isArray(e.agenda) ? e.agenda : [];
      e.simulacoes = Array.isArray(e.simulacoes) ? e.simulacoes : [];
      e.meta = { ...obj(e.meta) };
      e.meta.migracoes = [...(Array.isArray(e.meta.migracoes) ? e.meta.migracoes : []), { de: 4, para: 5, em: new Date().toISOString() }];
      return e;
    }
  };

  // Devolve { estado, de, para, passos } ou lança erro se a versão for mais nova que a do app.
  function migrar(bruto) {
    if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return { estado: bruto, de: null, para: VERSAO, passos: 0 };
    const de = Number.isInteger(+bruto.versao) && +bruto.versao > 0 ? +bruto.versao : 1;
    if (de > VERSAO) throw new Error(`Estes dados são de uma versão mais nova do app (${de}). Atualize a página e tente de novo.`);
    let e = JSON.parse(JSON.stringify(bruto)), v = de;
    while (v < VERSAO) { e = MIGRACOES[v](e); v++; }
    e.versao = VERSAO;
    return { estado: e, de, para: VERSAO, passos: VERSAO - de };
  }

  const API = { VERSAO, migrar };
  if (typeof module !== "undefined") module.exports = API;
  raiz.Migracao = API;
})(typeof window !== "undefined" ? window : globalThis);
