"""Clasificación de buques por lo que transmiten por AIS. La usan la página horaria (construir.py) y la capa viva (colectores/vivo.py):
un solo lugar para que una embarcación del Estado se vea igual en las dos."""
import datetime as _dt
import re as _re

# Categoría de buque por el código numérico de tipo AIS (ITU-R M.1371 §3.3.2):
# 3x pesca/remolque/buceo, 5x servicios de puerto, 6x pasajeros, 7x carga, 8x tanque.
def categoria_ais(tipo):
    if tipo is None: return ("desconocido", "#9aa7ad")
    t = int(tipo)
    # 35 (militar) y 55 (fuerzas del orden) van antes que sus decenas: no son ni pesca ni servicio de puerto
    if t in (35, 55): return ("militar o de seguridad", "#dfe6e9")
    if 30 <= t < 40: return ("pesca/remolque", "#8fd9c4")
    if 50 <= t < 60: return ("servicio portuario", "#dfe6e9")
    if 60 <= t < 70: return ("pasajeros", "#b8f06a")
    if 70 <= t < 80: return ("carga", "#ffd400")
    if 80 <= t < 90: return ("tanque", "#ff8a5c")
    return ("otro/sin clasificar", "#9aa7ad")


HORAS_RECIENTE = 2    # decisión de la dirección, 28/12/2026


def recientes(marco):
    """Posiciones de un cuadro vistas en las HORAS_RECIENTE previas. La captura trae también posiciones viejas (de días):
    siguen en el mapa, pero no se cuentan como embarcaciones «de ahora». Sin fecha de visto no se puede afirmar que sea reciente."""
    f = "%Y-%m-%dT%H:%M:%SZ"
    vistos = [p["visto"] for p in marco["puntos"] if p.get("visto")]
    ref = _dt.datetime.strptime(max([marco["hora"]] + [v[:19] + "Z" for v in vistos]), f)      # la «hora» del cuadro va redondeada hacia abajo
    corte = (ref - _dt.timedelta(hours=HORAS_RECIENTE)).strftime(f)
    return [p for p in marco["puntos"] if (p.get("visto") or "")[:19] + "Z" >= corte and p.get("visto")]


RE_ESTADO = _re.compile(r"^(ARA|GC)[\s\-]")
# Paraguay: la Armada Paraguaya designa sus unidades con prefijo ARP (p. ej. ARP P-05
# «Itaipú») y la Prefectura General Naval con PGN; las lanchas patrulleras rápidas
# se llaman LP-101, LP-102... (armadaparaguaya.mil.py y es.wikipedia.org/wiki/Armada_Paraguaya,
# 2/10/2026). El nombre solo NO alcanza —«Itaipú» o «Humaitá» también son remolcadores
# civiles—, por eso se exige el prefijo, y LP sólo con bandera paraguaya.
RE_ESTADO_PY = _re.compile(r"^(ARP|PGN)[\s\-]")
RE_LP_PY = _re.compile(r"^LP[\s\-]?\d{2,3}$")


def es_estado_py(p):
    n = (p.get("nombre") or "").strip().upper()
    return bool(RE_ESTADO_PY.match(n)) or (p.get("bandera") == "PY" and bool(RE_LP_PY.match(n)))


def es_estado(p):
    n = (p.get("nombre") or "").strip().upper()
    return p.get("tipo_ais") in (35, 55) or bool(RE_ESTADO.match(n)) or es_estado_py(p)
