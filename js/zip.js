/* zip.js — cria e lê arquivos .zip sem compressão (método "store"), sem dependências.
   Serve para o backup completo: dados + fotos, vídeos e documentos num arquivo que abre em qualquer computador.
   Os arquivos grandes não são copiados para a memória: entram como Blob e são lidos em partes só para o CRC. */
(function (raiz) {
  "use strict";
  const LIMITE = 0xffffffff; // sem ZIP64: até 4 GB no total
  const enc = new TextEncoder(), dec = new TextDecoder();

  const TABELA = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  // CRC-32 incremental: passe o valor anterior para continuar (comece com 0).
  function crc32(u8, anterior = 0) {
    let c = (anterior ^ 0xffffffff) >>> 0;
    for (let i = 0; i < u8.length; i++) c = TABELA[(c ^ u8[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  // CRC de um Blob lido em partes de 4 MB.
  async function crcBlob(blob) {
    let c = 0;
    for (let i = 0; i < blob.size; i += 4194304) c = crc32(new Uint8Array(await blob.slice(i, i + 4194304).arrayBuffer()), c);
    return c;
  }

  function dosData(d) {
    const x = d instanceof Date && !isNaN(d) ? d : new Date();
    const hora = (x.getHours() << 11) | (x.getMinutes() << 5) | (x.getSeconds() >> 1);
    const dia = ((Math.max(1980, x.getFullYear()) - 1980) << 9) | ((x.getMonth() + 1) << 5) | x.getDate();
    return [hora, dia];
  }

  /* arquivos: [{ nome, dados: Uint8Array | Blob | string, data?: Date, crc?: number }]
     Devolve as partes para montar o Blob final: new Blob(partes, { type: "application/zip" }). */
  async function criar(arquivos) {
    const partes = [], central = [];
    let pos = 0;
    for (const a of arquivos) {
      const dados = typeof a.dados === "string" ? enc.encode(a.dados) : a.dados;
      const tam = dados.size !== undefined ? dados.size : dados.length;
      const crc = a.crc !== undefined ? a.crc : dados.size !== undefined ? await crcBlob(dados) : crc32(dados);
      const nome = enc.encode(a.nome), [hora, dia] = dosData(a.data);
      if (pos + 30 + nome.length + tam > LIMITE) throw new Error("O backup passa de 4 GB: apague vídeos grandes ou guarde-os à parte");
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, hora, true); lh.setUint16(12, dia, true); lh.setUint32(14, crc, true);
      lh.setUint32(18, tam, true); lh.setUint32(22, tam, true); lh.setUint16(26, nome.length, true); lh.setUint16(28, 0, true);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
      ch.setUint16(12, hora, true); ch.setUint16(14, dia, true); ch.setUint32(16, crc, true); ch.setUint32(20, tam, true); ch.setUint32(24, tam, true);
      ch.setUint16(28, nome.length, true); ch.setUint32(42, pos, true);
      partes.push(new Uint8Array(lh.buffer), nome, dados);
      central.push(new Uint8Array(ch.buffer), nome);
      pos += 30 + nome.length + tam;
    }
    const tamCentral = central.reduce((s, p) => s + p.length, 0);
    const fim = new DataView(new ArrayBuffer(22));
    fim.setUint32(0, 0x06054b50, true); fim.setUint16(8, arquivos.length, true); fim.setUint16(10, arquivos.length, true);
    fim.setUint32(12, tamCentral, true); fim.setUint32(16, pos, true);
    return [...partes, ...central, new Uint8Array(fim.buffer)];
  }

  /* Lê um .zip (Blob) sem carregar tudo na memória. Devolve [{ nome, tamanho, crc, blob }].
     Só aceita arquivos sem compressão, como os criados por este app. */
  async function ler(blob) {
    const bytes = async (ini, fim) => new Uint8Array(await blob.slice(ini, fim).arrayBuffer());
    const iniCauda = Math.max(0, blob.size - 65557), cauda = await bytes(iniCauda, blob.size);
    let p = -1;
    for (let i = cauda.length - 22; i >= 0; i--) if (cauda[i] === 0x50 && cauda[i + 1] === 0x4b && cauda[i + 2] === 5 && cauda[i + 3] === 6) { p = i; break; }
    if (p < 0) throw new Error("Arquivo .zip inválido");
    const f = new DataView(cauda.buffer, cauda.byteOffset + p);
    const qtd = f.getUint16(10, true), tamC = f.getUint32(12, true), iniC = f.getUint32(16, true);
    const cd = await bytes(iniC, iniC + tamC), v = new DataView(cd.buffer);
    const lista = [];
    for (let i = 0, o = 0; i < qtd; i++) {
      if (v.getUint32(o, true) !== 0x02014b50) throw new Error("Índice do .zip corrompido");
      const metodo = v.getUint16(o + 10, true), crc = v.getUint32(o + 16, true), tam = v.getUint32(o + 20, true);
      const n = v.getUint16(o + 28, true), e = v.getUint16(o + 30, true), c = v.getUint16(o + 32, true), local = v.getUint32(o + 42, true);
      const nome = dec.decode(cd.subarray(o + 46, o + 46 + n));
      o += 46 + n + e + c;
      if (nome.endsWith("/")) continue;
      if (metodo !== 0) throw new Error("Este .zip foi compactado por outro programa: use o arquivo original do backup");
      const lh = new DataView((await bytes(local, local + 30)).buffer);
      if (lh.getUint32(0, true) !== 0x04034b50) throw new Error("Arquivo do .zip corrompido");
      const ini = local + 30 + lh.getUint16(26, true) + lh.getUint16(28, true);
      lista.push({ nome, tamanho: tam, crc, blob: blob.slice(ini, ini + tam) });
    }
    return lista;
  }

  const API = { crc32, crcBlob, criar, ler };
  if (typeof module !== "undefined") module.exports = API;
  raiz.Zip = API;
})(typeof window !== "undefined" ? window : globalThis);
