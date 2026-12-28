#!/usr/bin/env python3
"""Escáner propio de Ysyry: detecta hechos sobre el corredor en titulares de prensa y de organismos, SIN ningún modelo (cero tokens).

Cómo funciona, de principio a fin y todo con reglas que se pueden leer y corregir:
  1. Baja los canales RSS/Atom públicos de medios regionales y de organismos (SENAD y Policía Nacional de Paraguay, entre otros).
  2. Descarta lo que no habla del corredor: el titular (o su bajada) tiene que nombrar un lugar del corredor (puertos, pasos y ciudades
     del río) o palabras del río (hidrovía, río Paraná, barcaza, convoy…).
  3. Clasifica el hecho por palabras clave: decomiso, detención u operativo, piratería o robo, siniestro náutico, navegabilidad,
     regulatorio o gremial, operativo del Estado. Un titular puede ser de más de un tipo.
  4. Extrae lo que se puede extraer con expresiones regulares: lugar, zona del pulso y cantidad (kilos, toneladas, litros, armas…).
  5. Junta los titulares casi iguales en un solo hecho (medios distintos que lo cubren) y comprueba que el enlace responda.
  6. Puntúa y guarda 14 días. Nada se publica como «hecho»: son CANDIDATOS detectados por reglas.

Lo que NO hace, y por eso nunca pasa de «candidato»: no entiende el texto, no verifica que el hecho sea cierto, y no puede probar que dos
medios sean independientes (muchos copian a una agencia o a un comunicado oficial). Por eso el nivel de evidencia automático no pasa de
«corroborado». Escribe DATOS_DIR/escaner.json."""
import hashlib
import html as _html
import json
import os
import re
import sys
import unicodedata
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ / "sitio"))
import pulso as _pulso  # noqa: E402  (zona del pulso a partir de latitud y longitud)

UA = "Mozilla/5.0 (compatible; YsyryEscaner/1.0; +https://github.com/fundacion-sherman-kent/ysyry)"
DIAS = 14
# (dominio, canal, clase, idioma). «oficial» = organismo del Estado; «prensa» = medio.
FUENTES = [
    ("abc.com.py", "https://www.abc.com.py/arc/outboundfeeds/rss/?outputType=xml", "prensa", "es"),
    ("abc.com.py", "https://www.abc.com.py/arc/outboundfeeds/rss/category/policiales/?outputType=xml", "prensa", "es"),
    ("lanacion.com.py", "https://www.lanacion.com.py/arc/outboundfeeds/rss/?outputType=xml", "prensa", "es"),
    ("lacapital.com.ar", "https://www.lacapital.com.ar/rss/ultimo-momento.xml", "prensa", "es"),
    ("clarin.com", "https://www.clarin.com/rss/lo-ultimo/", "prensa", "es"),
    ("infobae.com", "https://www.infobae.com/arc/outboundfeeds/rss/", "prensa", "es"),
    ("perfil.com", "https://www.perfil.com/feed", "prensa", "es"),
    ("lanacion.com.ar", "https://www.lanacion.com.ar/arcio/rss/", "prensa", "es"),
    ("g1.globo.com", "https://g1.globo.com/rss/g1/mato-grosso-do-sul/", "prensa", "pt"),
    ("insightcrime.org", "https://insightcrime.org/feed/", "prensa", "en"),
    ("es.mongabay.com", "https://es.mongabay.com/feed/", "prensa", "es"),
    # hoy.com.py se reemplaza el 18/12/2026: su canal pasó a pedir un desafío anti-robot (Cloudflare); no se fuerza. megacadena.com.py se probó y también bloquea a GitHub (403).
    ("elnacional.com.py", "https://www.elnacional.com.py/feed/", "prensa", "es"),
    ("lanacion.com.py", "https://www.lanacion.com.py/arc/outboundfeeds/rss/category/pais/?outputType=xml", "prensa", "es"),
    ("ip.gov.py", "https://www.ip.gov.py/ip/feed/", "oficial", "es"),
    ("agenciabrasil.ebc.com.br", "https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml", "prensa", "pt"),
    ("g1.globo.com", "https://g1.globo.com/rss/g1/mato-grosso/", "prensa", "pt"),
    ("elobservador.com.uy", "https://www.elobservador.com.uy/rss/pages/home.xml", "prensa", "es"),
    ("annp.gov.py", "https://annp.gov.py/?feed=rss2", "oficial", "es"),
    ("armadaparaguaya.mil.py", "https://armadaparaguaya.mil.py/feed", "oficial", "es"),
    ("pagina12.com.ar", "https://www.pagina12.com.ar/arc/outboundfeeds/rss/?outputType=xml", "prensa", "es"),
    ("npy.com.py", "https://www.npy.com.py/index.rss", "prensa", "es"),
    ("ladiaria.com.uy", "https://ladiaria.com.uy/feeds/articulos/", "prensa", "es"),
    # mpf.mp.br se quita el 4/12/2026: su canal devolvía error 500 en las últimas 98 corridas y no se encontró otro canal del MPF
    ("senad.gov.py", "https://senad.gov.py/feed", "oficial", "es"),
    ("policianacional.gov.py", "https://www.policianacional.gov.py/feed/", "oficial", "es"),
    ("campograndenews.com.br", "https://www.campograndenews.com.br/rss", "prensa", "pt"),
    ("correiodoestado.com.br", "https://www.correiodoestado.com.br/rss", "prensa", "pt"),
    ("pontaporainforma.com.br", "https://www.pontaporainforma.com.br/feed", "prensa", "pt"),
    ("g1.globo.com", "https://g1.globo.com/rss/g1/pr/oeste-sudoeste/", "prensa", "pt"),
    # misionesonline.net se reemplaza el 18/12/2026: devolvía 403 (bloqueo de robots) desde hacía 16 corridas; no se fuerza.
    ("misionesopina.com.ar", "https://misionesopina.com.ar/feed/", "prensa", "es"),
    ("primeraedicion.com.ar", "https://www.primeraedicion.com.ar/feed/", "prensa", "es"),
    ("diarioepoca.com", "https://www.diarioepoca.com/rss", "prensa", "es"),
    ("lanacion.com.ar", "https://www.lanacion.com.ar/arcio/rss/category/seguridad/", "prensa", "es"),
    ("clarin.com", "https://www.clarin.com/rss/policiales/", "prensa", "es"),
    ("abc.com.py", "https://www.abc.com.py/arc/outboundfeeds/rss/category/nacionales/?outputType=xml", "prensa", "es"),
    ("opinion.com.bo", "https://www.opinion.com.bo/rss", "prensa", "es"),
    # Mato Grosso do Sul y Pantanal (se suman el 4/12/2026: el canal de Campo Grande News falla a veces desde GitHub)
    ("acritica.net", "https://acritica.net/feed/", "prensa", "pt"),
    ("douradosnews.com.br", "https://www.douradosnews.com.br/rss", "prensa", "pt"),
    ("pantanalnews.com.br", "https://pantanalnews.com.br/feed/", "prensa", "pt"),
]

# lugares del corredor: nombre normalizado -> (etiqueta, lat, lon). Ubicación aproximada del lugar mencionado, no del hecho.
LUGARES = {
    "rosario": ("Rosario", -32.95, -60.65), "san lorenzo": ("San Lorenzo", -32.75, -60.73), "timbues": ("Timbúes", -32.67, -60.77),
    "puerto general san martin": ("Puerto General San Martín", -32.72, -60.73), "san nicolas": ("San Nicolás", -33.33, -60.21),
    "villa constitucion": ("Villa Constitución", -33.23, -60.33), "zarate": ("Zárate", -34.10, -59.03), "campana": ("Campana", -34.17, -58.96),
    "nueva palmira": ("Nueva Palmira", -33.88, -58.42), "colonia del sacramento": ("Colonia", -34.47, -57.84),
    "puerto de buenos aires": ("Puerto de Buenos Aires", -34.60, -58.37), "dock sud": ("Dock Sud", -34.65, -58.35), "delta del parana": ("Delta del Paraná", -34.10, -58.60),
    "villeta": ("Villeta", -25.51, -57.56), "asuncion": ("Asunción", -25.28, -57.63), "concepcion": ("Concepción", -23.40, -57.43),
    "pilar": ("Pilar", -26.86, -58.30), "alberdi": ("Alberdi", -26.20, -58.14), "clorinda": ("Clorinda", -25.29, -57.72), "formosa": ("Formosa", -26.18, -58.18),
    "corrientes": ("Corrientes", -27.47, -58.83), "barranqueras": ("Barranqueras", -27.48, -58.93), "goya": ("Goya", -29.14, -59.26), "reconquista": ("Reconquista", -29.15, -59.65),
    "santa fe": ("Santa Fe", -31.63, -60.70), "paso de patria": ("Paso de Patria", -27.31, -58.57), "ayolas": ("Ayolas", -27.39, -56.84),
    "encarnacion": ("Encarnación", -27.33, -55.87), "posadas": ("Posadas", -27.37, -55.90), "ciudad del este": ("Ciudad del Este", -25.51, -54.61),
    "foz do iguacu": ("Foz do Iguaçu", -25.53, -54.58), "puerto iguazu": ("Puerto Iguazú", -25.60, -54.57), "salto del guaira": ("Salto del Guairá", -24.06, -54.34),
    "pedro juan caballero": ("Pedro Juan Caballero", -22.55, -55.73), "ponta pora": ("Ponta Porã", -22.54, -55.73), "canindeyu": ("Canindeyú", -24.20, -55.30),
    "alto parana": ("Alto Paraná", -25.30, -54.80), "triple frontera": ("Triple Frontera", -25.55, -54.58), "itaipu": ("Itaipú", -25.41, -54.59), "yacyreta": ("Yacyretá", -27.40, -56.72),
    "porto esperanca": ("Porto Esperança", -19.60, -57.44), "corumba": ("Corumbá", -19.01, -57.65), "ladario": ("Ladário", -19.00, -57.60), "porto murtinho": ("Porto Murtinho", -21.70, -57.88), "caceres": ("Cáceres", -16.07, -57.68),
    # municipios de la frontera seca y de los accesos a la hidrovía (se suman el 17/11/2026)
    "mundo novo": ("Mundo Novo", -23.94, -54.28), "paranhos": ("Paranhos", -23.89, -55.43), "coronel sapucaia": ("Coronel Sapucaia", -23.27, -55.53),
    "capitan bado": ("Capitán Bado", -23.27, -55.54), "aral moreira": ("Aral Moreira", -22.94, -55.63), "antonio joao": ("Antônio João", -22.19, -55.95),
    "dourados": ("Dourados", -22.22, -54.81), "marechal candido rondon": ("Marechal Cândido Rondon", -24.56, -54.06), "santa terezinha de itaipu": ("Santa Terezinha de Itaipu", -25.43, -54.43),
    "sao miguel do iguacu": ("São Miguel do Iguaçu", -25.35, -54.24), "dionisio cerqueira": ("Dionísio Cerqueira", -26.27, -53.64), "bernardo de irigoyen": ("Bernardo de Irigoyen", -26.25, -53.65),
    "uruguaiana": ("Uruguaiana", -29.76, -57.09), "sao borja": ("São Borja", -28.66, -56.0), "paso de los libres": ("Paso de los Libres", -29.71, -57.09),
    "puerto suarez": ("Puerto Suárez", -18.96, -57.8), "presidente franco": ("Presidente Franco", -25.55, -54.61), "hernandarias": ("Hernandarias", -25.4, -54.64),
    "minga guazu": ("Minga Guazú", -25.5, -54.8), "villa hayes": ("Villa Hayes", -25.09, -57.52), "puerto falcon": ("Puerto Falcón", -25.47, -57.42),
    "salvador mazza": ("Salvador Mazza", -22.05, -63.7), "yacuiba": ("Yacuiba", -22.02, -63.68),
    "bahia negra": ("Bahía Negra", -20.23, -58.17), "fuerte olimpo": ("Fuerte Olimpo", -21.04, -57.87), "puerto quijarro": ("Puerto Quijarro", -17.78, -57.77),
}
RIO = re.compile(r"\b(hidrovia|parana river|paraguay river|paraguay parana waterway|waterway|rio parana|rio paraguay|rio uruguay|rio de la plata|rio paraguai|barcazas?|barcacas?|convoyes? fluviales?|empujador|puerto fluvial|via navegable|puerto de rosario)\b")
TIPOS = [
    ("decomiso", "Decomiso o incautación", 3, [r"(decomis|incaut|secuestr\w* .{0,25}(kilos|kg|toneladas|cargamento)|cargamento de|kilos? de|quilos? de|toneladas? de|apreen|seiz|bust\b|haul)",
                                                r"(cocain|marihuan|cannabis|droga|estupefac|cigarrill|armas|municion|combustible|oro\b|madera|contraband|maconha|mercaderia)"]),
    ("detencion", "Detención u operativo contra el crimen organizado", 2, [r"(operativo|allanamiento|detien\w+|deten\w+|detuv\w+|aprehend|capturad|desbarat|desarticul|prision|presos?|expuls\w+|arrest|raid\b|dismantl)",
                                                                           r"(narco|trafico|contraband|banda|organizacion criminal|pcc|comando vermelho|crimen organizado|lavado|traffick|gang|criminal)"]),
    ("pirateria", "Piratería o robo de carga", 3, [r"(pirater|piratas|piracy|river pirates|cargo theft|robo de carga|asalt\w+ (a|al|una) (barcaza|buque|embarcacion|convoy)|abordaje (de|a|al) (un|una|la|el) (barcaza|buque|embarcacion|convoy|barco)|roubo de carga)"]),
    ("siniestro", "Siniestro náutico", 2, [r"(colision|colisao|choque|varadur|encall|encalh|hundimient|\bafund|naufrag|derrame|derramamento|vazamento|incendio)", r"(barcaza|barcaca|buque|convoy|comboio|embarcacion|embarcacao|remolcador|rebocador|empurrador|balsa|navio|barco)"]),
    ("navegabilidad", "Bajante, crecida y navegabilidad", 1, [r"(bajante|calado|altura del rio|nivel del rio|dragado|dragagem|vazante|crecida|creciente|rio (parana|paraguay|paraguai|uruguay)\b.{0,60}\b(metros?|record|sube|subio|supera\w*|alcanz\w+|llega\w*|llego|crece))"]),
    ("regulatorio", "Licitación, peaje o conflicto gremial", 1, [r"(licitacion|peaje|concesion|paro\b|huelga|practicos|conflicto gremial|greve)", r"(hidrovia|puerto|portuari|navegacion|via navegable|porto)"]),
    ("estado", "Operativo de una fuerza del Estado", 1, [r"(prefectura|armada|gendarmeria|policia nacional|senad|fuerza naval|marinha)", r"(operativo|patrull|control|secuestro|incaut|detenc|apreens)"]),
]
CANTIDAD = re.compile(r"(\d{1,3}(?:[\.,]\d{3})+(?:[\.,]\d+)?|\d+(?:[\.,]\d+)?)\s*(kilos?|kilogramos?|kg|toneladas?|tn|litros?|cajetillas|armas|fusiles|cartuchos|municiones)\b")


def norm(s):
    return " ".join(re.sub(r"[^a-z0-9 ]+", " ", unicodedata.normalize("NFD", s or "").encode("ascii", "ignore").decode().lower()).split())


TIPOS_NAV = next(r for a, _, _, r in TIPOS if a == "navegabilidad")[0]


def num(s):
    s = s.strip()
    if re.fullmatch(r"\d{1,3}(?:[\.,]\d{3})+", s):
        return float(re.sub(r"[\.,]", "", s))
    return float(s.replace(",", "."))


def bajar(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml, */*"})
    with urllib.request.urlopen(req, timeout=45) as r:
        return r.read()


def items(raiz):
    for it in raiz.iter():
        t = it.tag.split("}")[-1]
        if t not in ("item", "entry"):
            continue
        g = lambda n: next((c for c in it if c.tag.split("}")[-1] == n), None)
        titulo = _html.unescape((g("title").text or "").strip()) if g("title") is not None else ""
        desc = ""
        for n in ("description", "summary", "content"):
            if g(n) is not None and g(n).text:
                desc = re.sub(r"<[^>]+>", " ", _html.unescape(g(n).text))[:500]
                break
        link = ""
        l = g("link")
        if l is not None:
            link = (l.get("href") or l.text or "").strip()
        if not link.startswith(("http://", "https://")) and g("guid") is not None:        # algunos canales (MPF) no traen <link>: sirve el guid
            link = (g("guid").text or "").strip()
        fecha = ""
        for n in ("pubDate", "published", "updated"):
            if g(n) is not None and g(n).text:
                fecha = g(n).text.strip()
                break
        if titulo and link.startswith(("http://", "https://")):
            yield titulo, desc, link, fecha


def fecha_iso(s):
    from email.utils import parsedate_to_datetime
    try:
        return parsedate_to_datetime(s).astimezone(timezone.utc).strftime("%Y-%m-%d")
    except Exception:
        m = re.match(r"(\d{4}-\d{2}-\d{2})", s or "")
        return m.group(1) if m else ""


# Nombres de lugar que también son apellidos, santos o ciudades de otro país: sin su contexto no cuentan (la misma trampa que «Ciudad del Este»
# con el centro comercial de Costa Rica). `excluye` anula el lugar si aparece; `exige` pide una pista del corredor en el mismo titular.
AMBIGUOS = {
    "mundo novo": {"exige": r"(mato grosso do sul|\bms\b|fronteira|paraguai|policia|apreen|maconha|cocain)"},
    "paranhos": {"exige": r"(mato grosso do sul|\bms\b|fronteira|paraguai|policia|apreen|maconha|cocain|ponta pora)"},
    "dourados": {"exige": r"(mato grosso do sul|\bms\b|fronteira|paraguai|apreen|maconha|cocain|contraband|\bpf\b|policia federal)"},
    "caceres": {"exige": r"(mato grosso|\bmt\b|porto caceres|puerto caceres|pantanal|paraguai|corumba|hidrovia)"},
    "rosario": {"excluye": r"(rosario central|del rosario|virgen del rosario|villa del rosario|rosario del tala|rosario oeste|rezar|parroquia|rosario de santa fe y)",
                "exige": r"(santa fe|puerto|puertos|\brio\b|parana|hidrovia|terminal|agro|aceit|granos|gran rosario|san lorenzo|barcaza)"},
    "san lorenzo": {"exige": r"(santa fe|rosario|puerto|parana|aceit|agro|granos|barcaza)", "no_py": True},
    "pilar": {"exige": r"(neembucu|rio paraguay|puerto pilar|formosa|paraguay)"},
    "concepcion": {"exige": r"(paraguay|rio paraguay|puerto concepcion|vallemi|norte)"},
    "campana": {"exige": r"(zarate|buenos aires|parana de las palmas|puerto|atucha|delta)"},
    "formosa": {"exige": r"(rio paraguay|clorinda|argentina|provincia de formosa|puerto|frontera)"},
    "goya": {"exige": r"(corrientes|\brio\b|parana|puerto)"},
}


def lugares_en(texto, dominio=""):
    out = []
    for k, v in LUGARES.items():
        if not re.search(r"\b" + re.escape(k) + r"\b", texto):
            continue
        a = AMBIGUOS.get(k)
        if a:
            if a.get("excluye") and re.search(a["excluye"], texto):
                continue
            if a.get("exige") and not re.search(a["exige"], texto):
                continue
            if a.get("no_py") and dominio.endswith(".py") and not re.search(r"(santa fe|rosario)", texto):
                continue
        out.append((k, v))
    return out


def clasificar(texto):
    tipos = []
    for tid, rotulo, peso, reglas in TIPOS:
        if all(re.search(r, texto) for r in reglas):
            tipos.append((tid, rotulo, peso))
    return tipos


# Regiones amplias que sólo valen como lugar de un DECOMISO cuando el texto no nombra ningún municipio ni el río: la ubicación es el centro de la región y se rotula «ubicación imprecisa».
ESTADOS = {"mato grosso do sul": ("Mato Grosso do Sul (ubicación imprecisa)", -20.8, -54.9), "misiones": ("Misiones (ubicación imprecisa)", -26.9, -54.7)}


# Nombres que son a la vez provincia y ciudad: si sólo aparecen en el resumen (una nota de Berisso que menciona Santa Fe), no ubican el hecho.
HOMONIMOS = ("santa fe", "corrientes", "formosa")


def es_noticiero(titulo, url):
    """Ediciones de noticieros y tapas: su resumen mezcla muchos temas y no describe un hecho."""
    return "/tapa" in (url or "") or bool(re.search(r"\bedicion del \d", norm(titulo)))


def analizar(titulo, desc, dominio, clase):
    t = norm(titulo + " " + desc)
    lugs = lugares_en(t, dominio)
    rio = bool(RIO.search(t))
    imprecisa = False
    if not lugs and not rio:
        est = next(((k, v) for k, v in ESTADOS.items() if re.search(r"\b" + k + r"\b", t)), None)
        if not est:
            return None
        lugs, imprecisa = [est], True
    tt = norm(titulo)
    firmes = [(k, v) for k, v in lugs if k not in HOMONIMOS or re.search(r"\b" + k + r"\b", tt)]
    if lugs and not firmes and rio:        # habla del río: se conserva, sin ubicar
        lugs = []
    elif lugs and not firmes:
        k, v = lugs[0]
        lugs, imprecisa = [(k, (v[0] + " (ubicación imprecisa)", v[1], v[2]))], True
    else:
        lugs = firmes
    tipos = clasificar(t)
    if not tipos or (imprecisa and not any(a == "decomiso" for a, _, _ in tipos)):
        return None
    # los lugares genéricos solos (una provincia, una ciudad grande) no alcanzan para un tipo débil
    tipo_fuerte = any(p >= 2 for _, _, p in tipos)
    if not (tipo_fuerte or rio or len(lugs) >= 1 and any(k in ("hidrovia",) for k in [])):
        if not rio:
            return None
    q = CANTIDAD.search((titulo + " " + desc).lower())      # sobre el texto original: la normalización borra los puntos de los miles
    cantidad = {"valor": num(q.group(1)), "unidad": q.group(2)} if q else None
    zona = "general"
    if lugs and not imprecisa:      # una región entera no pertenece a una zona del pulso: queda «general»
        _, (_, lat, lon) = lugs[0]
        zona = _pulso.zona_de(_pulso.AX * lon + _pulso.BX, _pulso.AY * lat + _pulso.BY)
    puntaje = sum(p for _, _, p in tipos) + (2 if rio else 0) + (2 if lugs else 0) + (1 if cantidad else 0) + (1 if clase == "oficial" else 0)
    return {"tipos": [(a, b) for a, b, _ in tipos], "lugares": [v[0] for _, v in lugs][:4], "ubicacion": ([lugs[0][1][1], lugs[0][1][2]] if lugs else None),
            "zona": zona, "cantidad": cantidad, "puntaje": puntaje, "rio": rio, "imprecisa": imprecisa}


# palabras de interés para la segunda lectura: sin alguna de ellas, un titular que sólo nombra una ciudad es ruido (elecciones, lotería, escuelas)
INTERES = re.compile(r"(\brio\b|puerto|portuari|itaipu|yacyreta|represa|crecida|creciente|inundaci|frontera|aduana|narco|droga|contraband|policia|fiscal|armada|prefectura|embarcacion|barcaza|buque|navegacion)")


def revisar_previo(e):
    """Aplica las reglas nuevas a lo que ya estaba guardado (no hay resumen: sólo título, lugares y enlace). Devuelve None si sale."""
    if es_noticiero(e["titulo"], e["url"]):
        return None
    tt = norm(e["titulo"])
    lugs = e.get("lugares") or []
    if lugs and not e.get("imprecisa") and all(norm(x) in HOMONIMOS and not re.search(r"\b" + norm(x) + r"\b", tt) for x in lugs):
        if e.get("rio"):
            e = dict(e, lugares=[], ubicacion=None, zona="general")
        else:
            e = dict(e, lugares=[lugs[0] + " (ubicación imprecisa)"], imprecisa=True, zona="general")
    tipos = [list(x) for x in e["tipos"]]
    if re.search(r"inundaci", tt) and not re.search(TIPOS_NAV, tt):
        tipos = [x for x in tipos if x[0] != "navegabilidad"]
    rotulos = {a: b for a, b, _, _ in TIPOS}
    tipos = [[a, rotulos.get(a, b)] for a, b in tipos]
    if not tipos or (e.get("imprecisa") and not any(a == "decomiso" for a, _ in tipos)):
        return None
    return dict(e, tipos=tipos)


def casi(titulo, desc, dominio=""):
    """Titular que nombra un lugar del corredor o el río pero que ninguna regla de tipo reconoció: la segunda lectura con modelo (escaner_modelo.py)
    lo mira, porque un escáner por reglas no se adapta a un hecho con palabras nuevas."""
    t = norm(titulo + " " + desc)
    lugs = lugares_en(t, dominio)
    if not (lugs or RIO.search(t)) or clasificar(t) or not INTERES.search(t):
        return None
    return {"lugares": [v[0] for _, v in lugs][:3]}


def similares(a, b):
    ta, tb = set(norm(a).split()), set(norm(b).split())
    return bool(ta and tb) and len(ta & tb) / float(len(ta | tb)) >= 0.7


def verificar(url):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": UA, "Range": "bytes=0-2048"})
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status < 400
    except Exception:
        return False


def main():
    carpeta = Path(os.environ.get("DATOS_DIR", "datos/publico"))
    carpeta.mkdir(parents=True, exist_ok=True)
    destino = carpeta / "escaner.json"
    previo = json.load(open(destino, encoding="utf-8")) if destino.exists() else {"eventos": []}
    hoy = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    corte = (datetime.now(timezone.utc) - timedelta(days=DIAS)).strftime("%Y-%m-%d")
    consultadas, nuevos, sin_tipo = [], [], []
    for dominio, url, clase, idioma in FUENTES:
        try:
            raiz = ET.fromstring(bajar(url))
        except Exception as e:
            print("  %-24s no respondió: %s" % (dominio, str(e)[:60]))
            consultadas.append({"dominio": dominio, "url": url, "ok": False, "items": 0, "candidatos": 0, "error": str(e)[:80]})
            continue
        n = c = 0
        for titulo, desc, link, fecha in items(raiz):
            n += 1
            if (fecha_iso(fecha) or hoy) < corte:      # nota más vieja que la memoria del escáner: archivo, no hecho reciente
                continue
            if es_noticiero(titulo, link):
                continue
            a = analizar(titulo, desc, dominio, clase)
            if a:
                c += 1
                nuevos.append({"titulo": titulo[:220], "url": link, "dominio": dominio, "clase": clase, "fecha": fecha_iso(fecha) or hoy, **a})
            else:
                k = casi(titulo, desc, dominio)
                if k:
                    sin_tipo.append({"titulo": titulo[:220], "url": link, "dominio": dominio, "fecha": fecha_iso(fecha) or hoy, **k})
        print("  %-24s %3d items, %d candidatos" % (dominio, n, c))
        consultadas.append({"dominio": dominio, "url": url, "ok": True, "items": n, "candidatos": c})
    if not any(x["ok"] for x in consultadas):
        print("Ninguna fuente respondió: no se toca el archivo anterior")
        return 1
    # juntar con lo previo y agrupar los titulares casi iguales en un solo hecho
    todos = [dict(r, _vieja=True) for r in map(revisar_previo, previo.get("eventos", [])) if r] + nuevos
    hechos = []
    for e in sorted(todos, key=lambda x: -x["puntaje"]):
        for h in hechos:
            if h["url"] == e["url"] or (set(t for t, _ in h["tipos"]) & set(t for t, _ in e["tipos"]) and similares(h["titulo"], e["titulo"])):
                med = {m["dominio"]: m for m in h["medios"]}
                for m in (e.get("medios") or [{"dominio": e["dominio"], "clase": e["clase"], "url": e["url"]}]):
                    med.setdefault(m["dominio"], m)
                h["medios"] = list(med.values())
                break
        else:
            hechos.append(dict(e, medios=e.get("medios") or [{"dominio": e["dominio"], "clase": e["clase"], "url": e["url"]}]))
    out = []
    ya_verificados = {e["url"]: e.get("verificado") for e in previo.get("eventos", [])}
    for h in hechos:
        if h["fecha"] < corte:
            continue
        h.pop("_vieja", None)
        h["id"] = hashlib.sha1(norm(h["titulo"]).encode()).hexdigest()[:10]
        h["verificado"] = ya_verificados.get(h["url"]) if h["url"] in ya_verificados else None
        out.append(h)
    out.sort(key=lambda x: (-x["puntaje"] - len(x["medios"]), x["fecha"]), reverse=False)
    out.sort(key=lambda x: (x["fecha"], x["puntaje"]), reverse=True)
    for h in out[:40]:                                  # sólo se comprueba el enlace de los 40 mejores y recientes
        if h["verificado"] is None:
            h["verificado"] = verificar(h["url"])
    # fallos seguidos por canal: lo usa la autoescala para buscar el canal que reemplaza a uno caído
    antes = {(f.get("dominio"), f.get("url")): f.get("fallos_seguidos", 0) for f in previo.get("fuentes", [])}
    for x in consultadas:
        x["fallos_seguidos"] = 0 if x["ok"] else antes.get((x["dominio"], x["url"]), 0) + 1
    salida = {"obtenido": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "dias": DIAS, "fuentes": consultadas,
              "aviso": "Candidatos detectados por reglas (palabras clave, lugares y cantidades) sobre titulares: no los verificó una persona y no son hechos confirmados.",
              "eventos": out[:200],
              "sin_tipo": sorted({x["url"]: x for x in sin_tipo + [y for y in previo.get("sin_tipo", []) if y.get("fecha", "") >= corte]}.values(), key=lambda x: x["fecha"], reverse=True)[:120]}
    json.dump(salida, open(destino, "w", encoding="utf-8", newline="\n"), ensure_ascii=False, indent=1)
    print("Candidatos guardados: %d (%d con 2 o más medios)" % (len(out), len([h for h in out if len(h["medios"]) >= 2])))
    return 0


if __name__ == "__main__":
    sys.exit(main())
