#!/usr/bin/env python3
"""Preços pagos de verdade em São Paulo, para o app Minha Casa.

Fontes abertas da Prefeitura de São Paulo:
- guias de ITBI pagas (Secretaria da Fazenda): valor, data, endereço e tipo de financiamento de cada compra registrada;
- GeoSampa: posição dos lotes e limites dos distritos.
E o FipeZap (Fipe): preço médio dos anúncios na cidade.

Gera:
- dados/sp/planta.json            compras na planta pelo Minha Casa, Minha Vida, por endereço;
- dados/sp/precos/<cep3>.json     apartamentos prontos vendidos, por prédio e por CEP;
- dados/sp/resumo.json            números da cidade e do período.

Só entram grupos com 3 compras ou mais. A planilha da Prefeitura não tem nomes nem documentos de pessoas.
Uso: python3 scripts/precos-sp.py [pasta de saída] [--forcar] [--posicoes]     (precisa de pandas e python-calamine)
--forcar refaz mesmo sem guia nova; --posicoes só completa o mapa e os distritos do que já foi baixado.
"""
import datetime as dt
import io
import json
import os
import re
import sys
import time
import unicodedata
import urllib.parse
import urllib.request
import warnings

import pandas as pd

warnings.filterwarnings("ignore")
UA = "minha-casa-app/1.0 (+https://github.com/mmendeswse/minha-casa)"
PAGINA = "https://prefeitura.sp.gov.br/web/fazenda/w/acesso_a_informacao/31501"
WFS = "http://wfs.geosampa.prefeitura.sp.gov.br/geoserver/geoportal/wfs"
FIPEZAP = "https://downloads.fipe.org.br/indices/fipezap/fipezap-serieshistoricas.xlsx"
SAIDA = next((a for a in sys.argv[1:] if not a.startswith("--")), os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "dados", "sp"))
MESES = ("JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ")
MIN_GRUPO = 3        # nenhum preço sai com menos de 3 compras
MIN_PLANTA = 5       # endereços na planta: 5 compras ou mais


def baixar(url, tentativas=3, limite=300, dados=None):
    """Baixa identificando o app. Se o site recusar, desiste e o app continua com os dados que já tem."""
    erro = None
    for t in range(tentativas):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA}, data=dados)
            with urllib.request.urlopen(req, timeout=limite) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001 - tenta de novo e, no fim, mostra o motivo
            erro = e
            time.sleep(15 * (t + 1))
    raise RuntimeError(f"não consegui baixar {url}: {erro}")


def sem_acento(t):
    return re.sub(r"\s+", " ", unicodedata.normalize("NFD", str(t)).encode("ascii", "ignore").decode().upper()).strip()


# ---------- nomes legíveis ----------
TIPOS = {"R": "Rua", "AV": "Avenida", "AL": "Alameda", "PC": "Praça", "PCA": "Praça", "TV": "Travessa", "ES": "Estrada", "ESTR": "Estrada", "LG": "Largo",
         "RD": "Rodovia", "ROD": "Rodovia", "VD": "Viaduto", "PQ": "Parque", "VE": "Viela", "CM": "Caminho", "LD": "Ladeira", "PS": "Passagem"}
ABREV = {"DR": "Dr.", "DRA": "Dra.", "PROF": "Prof.", "PROFA": "Profa.", "ENG": "Eng.", "CEL": "Cel.", "CAP": "Cap.", "GEN": "Gen.", "GAL": "Gal.", "MAL": "Mal.",
         "SEN": "Sen.", "DEP": "Dep.", "PDE": "Padre", "PE": "Padre", "STO": "Santo", "STA": "Santa", "S": "São", "BR": "Barão", "VISC": "Visconde", "COMEN": "Comendador",
         "COM": "Comendador", "NSRA": "Nossa Senhora", "ALM": "Almirante", "BRIG": "Brigadeiro", "CONS": "Conselheiro", "MIN": "Ministro", "MAJ": "Major", "TEN": "Tenente",
         "SGT": "Sargento", "D": "Dom", "JD": "Jardim", "VL": "Vila", "PRQ": "Parque", "PQ": "Parque", "RES": "Residencial", "CJ": "Conjunto", "CONJ": "Conjunto",
         "HAB": "Habitacional", "ERM": "Ermelino", "SR": "Sr.", "PRES": "Presidente", "DES": "Desembargador", "FCO": "Francisco", "MQ": "Marquês", "DQ": "Duque", "CDE": "Conde"}
# A planilha vem sem acentos: devolve os das palavras mais comuns em nomes de rua e bairro.
ACENTOS = {unicodedata.normalize("NFD", p).encode("ascii", "ignore").decode().upper(): p for p in """Água América André Antônio Arão Araújo Árvore Assunção Áurea Baía Barão Belém Bento Bragança Brasilândia Brás Butantã Cachoeirinha Câmara Cândido Capão Cecília César Chácara Cícero Cláudio Clélia Clóvis
Conceição Constância Consolação Cotching Cristóvão Cupecê Curuçá Débora Desirée Édson Eugênia Eugênio Eurípedes Evaristo Família Fábio Fátima Félix Fernão Flávio França Francês Frei Gastão Getúlio Glória Gonçalo Gonçalves Graúna Grajaú
Guaianás Guarapiranga Guiné Hélio Henrique Horácio Inácio Índio Índios Inês Itália Itapecerica Jaçanã Jaguaré Jandaíra Japão Jaraguá Jerônimo João Joaquim Jordão José Jordânia Júlia Júlio Júnior Jussara Lajeado Laís Leão Leôncio Leopoldo Lívia Lourenço Lúcia
Lúcio Luís Luíza Lutécia Magalhães Maranhão Marquês Mário Márcia Marília Matarazzo Maurício Mauá Messias México Miguel Mílton Morumbi Nazaré Nova Nóbrega Núcleo Olímpia Olímpio Onófrio Oratório Órion Otávio Palácio Paraíba Paraíso Paraná Patrício Patrocínio Paulínia Petrônio Pérola Piauí Piqueri Pompéia
República Regência Ribeirão Romão Rosário Rubião Sabará Santarém São Sapopemba Saúde Sebastião Sé Sérgio Serapião Seráphico Sílvia Sílvio Simão Sônia Sumaré Tarumã Tatuapé Tobias Tomás Toríbio Tremembé Tucuruvi Tupã Valentim Vênus Vicência Vitória Vítor Xavier Zélia Antártica Tietê Pássaros Líbero Badaró Itaúna Ibirapuera Taboão Itaquá Ipê Amazônia Ceará Goiás Pará Bahia Alegrete Uruguaiana Catarina Estações
Baquirivú Conselheiro Ação Anália Aricanduva Estância Ferrão Imirim Jacuí Jaguari Limão Mandaqui Maracá Piraí Guaicurus Mofarrej Avaré Bragantina Alcântara Araçatuba Itajuíbe Tauá Teotônio Vilela Ermelino Assaí Taquaruçu Taquari Damião Cosme Galvão Geórgia Mourão Mutinga Trajano Vergílio Virgílio Venâncio Cambuí Cambuci Ígnez Guaporé Tibério Trípoli Anastácio Elísio Brasílio Baião Ignácio Américo Estêvão Paixão""".split()}
MINUSC = {"DE", "DA", "DO", "DAS", "DOS", "E", "EM"}


def titulo(t, inicio=True):
    saida = []
    for k, p in enumerate(re.sub(r"\.(?=\w)", ". ", sem_acento(t)).replace(",", " ").split()):
        q = p.rstrip(".")
        if (k or not inicio) and q in MINUSC:
            saida.append(q.lower())
        elif q in ABREV:
            saida.append(ABREV[q])
        elif re.fullmatch(r"[IVX]{1,5}", q):
            saida.append(q)
        else:
            saida.append(ACENTOS.get(q) or q.capitalize())
    return " ".join(saida)


def rua(t):
    p = sem_acento(t).split(" ", 1)
    if len(p) == 2 and p[0] in TIPOS:
        return f"{TIPOS[p[0]]} {titulo(p[1], inicio=False)}"
    return titulo(t)


def moda(s):
    s = s[s != ""]
    return s.mode().iat[0] if len(s) else ""


# ---------- guias de ITBI ----------
def links_itbi():
    html = baixar(PAGINA).decode("utf-8", "replace")
    achados = {}
    for h in re.findall(r'href="([^"]+?\.xlsx)"', html, flags=re.I):
        m = re.search(r"\((\d{2})(\d{2})(\d{4})\)", urllib.parse.unquote(h))
        if m and re.search(r"ITBI", h, flags=re.I):
            achados[f"{m.group(3)}-{m.group(2)}-{m.group(1)}"] = h
    if len(achados) < 1:
        raise RuntimeError("a página da Prefeitura mudou: nenhum arquivo com data no nome")
    return [achados[k] for k in sorted(achados, reverse=True)][:2]


def ler_guias(urls):
    partes = []
    for u in urls:
        u = urllib.parse.quote(urllib.parse.unquote(u), safe=":/()")
        bruto = baixar(u)
        print(f"ITBI: {len(bruto) / 1e6:.1f} MB de {urllib.parse.unquote(u).split('/')[-1]}")
        x = pd.ExcelFile(io.BytesIO(bruto), engine="calamine")
        for aba in x.sheet_names:
            m = re.match(r"^([A-Z]{3})\W*(\d{4})$", sem_acento(aba))
            if not m or m.group(1) not in MESES:
                continue
            d = pd.read_excel(x, sheet_name=aba, header=0)
            d.columns = [sem_acento(c) for c in d.columns]
            d["mes"] = f"{m.group(2)}-{MESES.index(m.group(1)) + 1:02d}"
            partes.append(d)
    d = pd.concat(partes, ignore_index=True)

    def col(ini):
        c = [k for k in d.columns if k.startswith(ini)]
        if not c:
            raise RuntimeError(f"coluna {ini} não encontrada: {list(d.columns)}")
        return c[0]
    r = pd.DataFrame({
        "sql": d[[k for k in d.columns if "(SQL)" in k][0]].astype(str).str.replace(r"\D", "", regex=True).str.zfill(11),
        "rua": d[col("NOME DO LOGRADOURO")].fillna("").astype(str).str.strip(), "num": d[col("NUMERO")].fillna("").astype(str).str.strip().str.replace(r"\.0$", "", regex=True),
        "bairro": d[col("BAIRRO")].fillna("").astype(str).str.strip(),
        "cep": pd.to_numeric(d[col("CEP")], errors="coerce").fillna(0).astype(int).astype(str).str.zfill(8),
        "nat": d[col("NATUREZA")].astype(str), "valor": pd.to_numeric(d[col("VALOR DE TRANSACAO")], errors="coerce"),
        "prop": pd.to_numeric(d[col("PROPORCAO")], errors="coerce"), "tipo": d[col("TIPO DE FINANCIAMENTO")].fillna("").astype(str),
        "fin": pd.to_numeric(d[col("VALOR FINANCIADO")], errors="coerce"), "area": pd.to_numeric(d[col("AREA CONSTRUIDA")], errors="coerce"),
        "uso": d[col("DESCRICAO DO USO")].fillna("").astype(str), "mes": d["mes"]})
    return r[r["nat"].str.match(r"^1\.")]  # só compra e venda


def meses_atras(ym, n):
    a, m = map(int, ym.split("-"))
    k = a * 12 + m - 1 - n
    return f"{k // 12}-{k % 12 + 1:02d}"


# ---------- GeoSampa ----------
def wfs(camada, filtro=None):
    q = {"service": "WFS", "version": "1.0.0", "request": "GetFeature", "outputFormat": "application/json", "srsName": "EPSG:4326", "typeName": "geoportal:" + camada}
    if filtro:
        q["CQL_FILTER"] = filtro
    t = baixar(WFS, tentativas=3, limite=120, dados=urllib.parse.urlencode(q).encode()).decode("utf-8", "replace")
    try:
        return json.loads(t)["features"]
    except ValueError as e:
        raise RuntimeError("resposta inesperada: " + re.sub(r"\s+", " ", t)[:220]) from e


def aneis(g):
    return [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]


def centro(g):
    pts = [p for pol in aneis(g) for p in pol[0]]
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return (min(ys) + max(ys)) / 2, (min(xs) + max(xs)) / 2


def dentro(lat, lon, g):
    for pol in aneis(g):
        anel, ok, j = pol[0], False, len(pol[0]) - 1
        for i in range(len(anel)):
            xi, yi, xj, yj = anel[i][0], anel[i][1], anel[j][0], anel[j][1]
            if (yi > lat) != (yj > lat) and lon < (xj - xi) * (lat - yi) / (yj - yi) + xi:
                ok = not ok
            j = i
        if ok:
            return True
    return False


def localizar(sqls, conhecidos):
    """SQL -> (lat, lon). Usa o que já foi achado antes; o resto vem do GeoSampa (lote e, se ele sumiu, a quadra)."""
    pos = {s: conhecidos[s] for s in sqls if s in conhecidos}
    faltam = [s for s in sqls if s not in pos]
    for k in range(0, len(faltam), 20):
        lote = faltam[k:k + 20]
        f = " OR ".join(f"(cd_setor_fiscal='{s[:3]}' AND cd_quadra_fiscal='{s[3:6]}' AND cd_lote='{s[6:10]}')" for s in lote)
        try:
            for ft in wfs("lote_cidadao", f):
                p = ft["properties"]
                chave = f"{p['cd_setor_fiscal']}{p['cd_quadra_fiscal']}{p['cd_lote']}"
                for s in lote:
                    if s[:10] == chave:
                        pos[s] = centro(ft["geometry"])
        except Exception as e:  # noqa: BLE001 - sem o lote, tenta a quadra
            print("GeoSampa (lote):", e)
        time.sleep(0.5)
    faltam = [s for s in sqls if s not in pos]
    for k in range(0, len(faltam), 20):
        lote = faltam[k:k + 20]
        f = " OR ".join(sorted({f"(cd_setor_fiscal='{s[:3]}' AND cd_quadra_fiscal='{s[3:6]}')" for s in lote}))
        try:
            for ft in wfs("quadra_fiscal", f):
                p = ft["properties"]
                chave = f"{p.get('cd_setor_fiscal')}{p.get('cd_quadra_fiscal')}"
                for s in lote:
                    if s[:6] == chave and s not in pos:
                        pos[s] = centro(ft["geometry"])
        except Exception as e:  # noqa: BLE001 - fica sem posição no mapa
            print("GeoSampa (quadra):", e)
        time.sleep(0.5)
    return pos


# ---------- contas ----------
def faixa(s):
    return [int(round(s.quantile(.25), -2)), int(round(s.quantile(.75), -2))]


def planta(d, ate, antigo):
    m = d[d["tipo"].str.contains("Minha Casa", case=False) & (d["prop"] < 50) & d["valor"].between(80000, 700000)].copy()
    m["pf"] = (m["fin"] / m["valor"]).where(m["fin"] > 1000)
    m = m[m["pf"].isna() | m["pf"].between(0.05, 1.0)]
    de12 = meses_atras(ate, 11)
    # um empreendimento pode ocupar mais de um lote no mesmo endereço
    m["chave"] = [f"{r}|{n}|{c}" if n not in ("", "0", "99999") else s for r, n, c, s in zip(m["rua"], m["num"], m["cep"], m["sql"])]
    conhecidos = {x[0]: x for x in antigo.get("itens", [])}
    itens = []
    for _, g in m.groupby("chave"):
        u = g[g["mes"] >= de12]
        if len(g) < MIN_PLANTA:
            continue
        base = u if len(u) >= MIN_PLANTA else g
        sql, num = moda(g["sql"]), moda(g["num"])
        velho = conhecidos.get(sql)
        itens.append([sql, rua(moda(g["rua"])), "" if num in ("0", "99999") else num, bairro_ok(titulo(moda(g["bairro"]))), -1, moda(g["cep"]),
                      velho[6] if velho else None, velho[7] if velho else None, int(len(u)), int(len(g)), int(round(base["valor"].median(), -2)), *faixa(base["valor"]),
                      round(float(base["pf"].median()), 3) if base["pf"].notna().any() else None, g["mes"].min(), g["mes"].max()])
    itens.sort(key=lambda x: -x[8])
    print(f"Na planta: {len(m)} compras, {len(itens)} endereços")
    u = m[m["mes"] >= de12]
    cidade = {"n": int(len(u)), "v": int(round(u["valor"].median(), -2)), "q": faixa(u["valor"]), "pf": round(float(u["pf"].median()), 3), "enderecos": len(itens)}
    return posicionar({"versao": 1, "de": de12, "ate": ate, "desde": m["mes"].min(), "cidade": cidade, "nomes": [], "distritos": [],
                       "cols": ["sql", "rua", "num", "bairro", "distrito", "cep", "lat", "lon", "n12", "n", "mediana", "q1", "q3", "financiado", "primeira", "ultima"], "itens": itens})


def ponderada(pares):
    """Mediana de [(valor, peso)]."""
    pares = sorted((v, w) for v, w in pares if v is not None and w > 0)
    meio, ac = sum(w for _, w in pares) / 2, 0
    for v, w in pares:
        ac += w
        if ac >= meio:
            return v
    return None


def posicionar(p):
    """Põe cada endereço no mapa e no distrito. O preço típico do distrito é a mediana dos endereços, com peso pelo número de compras."""
    itens = p["itens"]
    pos = localizar([i[0] for i in itens if i[6] is None], {})
    for i in itens:
        if i[6] is None and i[0] in pos:
            i[6], i[7] = round(pos[i[0]][0], 5), round(pos[i[0]][1], 5)
    print("No mapa:", sum(1 for i in itens if i[6] is not None), "de", len(itens))
    distritos = [(titulo_distrito(f["properties"]["nm_distrito_municipal"]), f["geometry"]) for f in wfs("distrito_municipal")]
    for i in itens:
        i[4] = next((n for n, g in distritos if i[6] is not None and dentro(i[6], i[7], g)), "")
    p["nomes"] = sorted({i[4] for i in itens if i[4]})
    p["distritos"] = []
    for nome in p["nomes"]:
        l = [i for i in itens if i[4] == nome and i[8] > 0]
        if sum(i[8] for i in l) >= MIN_PLANTA:
            p["distritos"].append([nome, sum(i[8] for i in l), *(ponderada([(i[c], i[8]) for i in l]) for c in (10, 11, 12, 13))])
    p["distritos"].sort(key=lambda x: -x[1])
    for i in itens:
        i[4] = p["nomes"].index(i[4]) if i[4] else -1
    return p


def bairro_ok(b):
    return "" if not b or re.search(r"\d", b) or re.match(r"(?i)(torre|bloco|setor|de |da |do |s/|lote|gleba|quadra|apto|ap )", b) or len(b) < 3 else b


DISTRITOS = {sem_acento(n): n for n in """Água Rasa;Alto de Pinheiros;Anhanguera;Aricanduva;Artur Alvim;Barra Funda;Bela Vista;Belém;Bom Retiro;Brás;Brasilândia;Butantã;Cachoeirinha;Cambuci;Campo Belo;Campo Grande;Campo Limpo;Cangaíba;Capão Redondo;Carrão;
Casa Verde;Cidade Ademar;Cidade Dutra;Cidade Líder;Cidade Tiradentes;Consolação;Cursino;Ermelino Matarazzo;Freguesia do Ó;Grajaú;Guaianases;Iguatemi;Ipiranga;Itaim Bibi;Itaim Paulista;Itaquera;Jabaquara;Jaçanã;Jaguara;Jaguaré;Jaraguá;Jardim Ângela;
Jardim Helena;Jardim Paulista;Jardim São Luís;José Bonifácio;Lajeado;Lapa;Liberdade;Limão;Mandaqui;Marsilac;Moema;Mooca;Morumbi;Parelheiros;Pari;Parque do Carmo;Pedreira;Penha;Perdizes;Perus;Pinheiros;Pirituba;Ponte Rasa;Raposo Tavares;República;
Rio Pequeno;Sacomã;Santa Cecília;Santana;Santo Amaro;São Domingos;São Lucas;São Mateus;São Miguel;São Rafael;Sapopemba;Saúde;Sé;Socorro;Tatuapé;Tremembé;Tucuruvi;Vila Andrade;Vila Curuçá;Vila Formosa;Vila Guilherme;Vila Jacuí;Vila Leopoldina;Vila Maria;
Vila Mariana;Vila Matilde;Vila Medeiros;Vila Prudente;Vila Sônia""".replace("\n", "").split(";")}


def titulo_distrito(n):
    return DISTRITOS.get(sem_acento(n)) or titulo(n)


def prontos(d, ate):
    de12 = meses_atras(ate, 11)
    a = d[d["uso"].map(sem_acento).str.startswith("APARTAMENTO EM COND") & (d["prop"] >= 99.9) & (d["valor"] > 60000) & (d["area"] > 15) & (d["cep"] != "00000000")].copy()
    a["m2"] = a["valor"] / a["area"]
    a = a[a["m2"].between(600, 40000)]  # tira erro de digitação e venda simbólica
    a["c3"], a["c5"] = a["cep"].str[:3], a["cep"].str[:5]
    u = a[a["mes"] >= de12]
    print(f"Prontos: {len(a)} vendas, {len(u)} em 12 meses")
    arq, cep3 = {}, {}
    for c3, g in u.groupby("c3"):
        if len(g) >= 8:
            cep3[c3] = [int(len(g)), int(round(g["valor"].median(), -2)), *faixa(g["valor"]), int(round(g["m2"].median()))]
    for c3, g in a.groupby("c3"):
        c5 = {}
        for k, x in g[g["mes"] >= de12].groupby("c5"):
            if len(x) >= 5:
                c5[k] = [int(len(x)), int(round(x["valor"].median(), -2)), *faixa(x["valor"]), int(round(x["m2"].median())), int(round(x["area"].median()))]
        pred = []
        for (r, n, cep), x in g.groupby(["rua", "num", "cep"]):
            if len(x) < MIN_GRUPO or n in ("", "0", "99999"):
                continue
            pred.append([sem_acento(r), n, cep, int(len(x)), int(round(x["valor"].median(), -2)), int(round(x["m2"].median())), int(round(x["area"].median())), x["mes"].max()])
        pred.sort(key=lambda z: (z[0], int(re.sub(r"\D", "", z[1]) or 0)))
        arq[c3] = {"de": a["mes"].min(), "de12": de12, "ate": ate, "cep5": c5, "pred": pred}
    cid = {"n": int(len(u)), "v": int(round(u["valor"].median(), -2)), "q": faixa(u["valor"]), "m2": int(round(u["m2"].median()))}
    return arq, cep3, cid


def fipezap():
    try:
        x = pd.ExcelFile(io.BytesIO(baixar(FIPEZAP)), engine="calamine")
        t = pd.read_excel(x, sheet_name="São Paulo", header=None)
        linha = [i for i in range(len(t)) if isinstance(t.iat[i, 1], (dt.datetime, pd.Timestamp)) and pd.notna(pd.to_numeric(t.iat[i, 17], errors="coerce"))][-1]
        n = lambda c: round(float(t.iat[linha, c]), 4)  # noqa: E731
        if sem_acento(t.iat[2, 17])[:11] != "PRECO MEDIO":
            raise RuntimeError("colunas do FipeZap mudaram")
        return {"mes": t.iat[linha, 1].strftime("%Y-%m"), "total": round(n(17)), "d1": round(n(18)), "d2": round(n(19)), "d3": round(n(20)), "d4": round(n(21)), "var12": n(12)}
    except Exception as e:  # noqa: BLE001 - referência extra: o resto não depende dela
        print("FipeZap:", e)
        return None


def ler(c):
    try:
        with open(c, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def gravar(c, o):
    os.makedirs(os.path.dirname(c), exist_ok=True)
    with open(c, "w", encoding="utf-8") as f:
        json.dump(o, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")


def main():
    os.makedirs(SAIDA, exist_ok=True)
    if "--posicoes" in sys.argv:  # só completa o mapa do que já foi baixado
        p = posicionar(ler(os.path.join(SAIDA, "planta.json")))
        gravar(os.path.join(SAIDA, "planta.json"), p)
        print("Gravado:", len(p["distritos"]), "distritos")
        return
    try:
        urls = links_itbi()
    except RuntimeError as e:  # a Prefeitura recusou ou está fora do ar: fica valendo o que já existe
        print("Sem guias novas desta vez:", e)
        return
    anterior = ler(os.path.join(SAIDA, "resumo.json"))
    arquivo = urllib.parse.unquote(urls[0]).split("/")[-1]
    fz = fipezap()
    if anterior.get("arquivo") == arquivo and "--forcar" not in sys.argv:
        if fz and fz != anterior.get("fipezap"):
            anterior["fipezap"] = fz
            gravar(os.path.join(SAIDA, "resumo.json"), anterior)
        print("Nenhuma guia nova desde", arquivo)
        return
    d = ler_guias(urls)
    ate = d["mes"].max()
    # mês ainda incompleto não entra (menos da metade do anterior)
    cont = d["mes"].value_counts()
    if cont.get(ate, 0) < 0.5 * cont.get(meses_atras(ate, 1), 0):
        ate = meses_atras(ate, 1)
        d = d[d["mes"] <= ate]
    p = planta(d, ate, ler(os.path.join(SAIDA, "planta.json")))
    arq, cep3, cid = prontos(d, ate)
    if len(p["itens"]) < 100 or cid["n"] < 5000:
        raise RuntimeError("resultado pequeno demais: a planilha deve ter mudado; nada foi gravado")
    gravar(os.path.join(SAIDA, "planta.json"), p)
    for c3, o in arq.items():
        gravar(os.path.join(SAIDA, "precos", c3 + ".json"), o)
    gravar(os.path.join(SAIDA, "resumo.json"), {
        "versao": 1, "fonte": "Prefeitura de São Paulo (guias de ITBI pagas e GeoSampa) e FipeZap (Fipe)", "arquivo": arquivo, "de": p["de"], "ate": ate, "desde": p["desde"],
        "planta": p["cidade"], "prontos": cid, "cep3": cep3, "fipezap": fz, "geradoEm": dt.date.today().isoformat()})
    print("Gravado:", len(p["itens"]), "endereços na planta,", sum(len(o["pred"]) for o in arq.values()), "prédios prontos,", len(arq), "arquivos por CEP")


if __name__ == "__main__":
    main()
