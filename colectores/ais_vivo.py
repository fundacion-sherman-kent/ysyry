#!/usr/bin/env python3
"""Posiciones de embarcaciones en vivo: sistema SIMON (GEOCRUX) de la Administración General de Puertos argentina.

Es el mismo visor público que la AGP inserta en su página de la Vía Navegable Troncal (https://simon.crux-marine.com/public).
Uso dispuesto por la dirección de la Fundación, que gestiona la autorización (1/1/2027). Reemplaza a Open Waters AIS, que
dejó de recibir AISHub ese día. Su cobertura NO es la misma: las cifras no son comparables con las anteriores.

Además de los eventos crudos, mantiene un índice de identidades por MMSI (datos/identidades-ais.json) con el número IMO,
que identifica de verdad un casco. Un IMO se guarda únicamente si pasa su dígito de control.

Guarda sólo en el repositorio PRIVADO de registro. No imprime identidades; sólo conteos. Si el servidor responde con un
error, se informa como tal, nunca se confunde con "no hay buques".

Variables de entorno:
  DATOS_DIR   carpeta de salida (por defecto "datos")
  AIS_API     dirección base del visor SIMON
"""
import datetime
import http.cookiejar
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

BASE = os.environ.get("AIS_API", "https://simon.crux-marine.com")
FUENTE = "GEOCRUX/SIMON"
ATRIBUCION = "Datos AIS: sistema SIMON (GEOCRUX), Administración General de Puertos, Argentina."
MAX_EDAD_MIN = 120    # sólo posiciones de las últimas 2 h: una vieja no se muestra como actual
USER_AGENT = "Ysyry/0.1 (Fundacion Sherman Kent; +https://github.com/fundacion-sherman-kent/ysyry)"

TRAMOS = {
    "1 Alto Paraguay (Cáceres-Corumbá)": (-19.3, -58.4, -15.8, -56.8),
    "2 Medio Paraguay (Corumbá-Asunción)": (-25.5, -58.3, -19.0, -57.0),
    "3 Paraguay-Paraná (Asunción-Corrientes)": (-27.7, -59.0, -25.2, -57.4),
    "4 Paraná medio (Corrientes-Rosario)": (-33.2, -61.0, -27.3, -58.3),
    "5 Paraná inferior y Delta (Rosario-Río de la Plata)": (-34.95, -60.9, -32.9, -57.6),
}


CAMPOS_IDENTIDAD = ("name", "callsign", "flag", "type", "length", "beam")


def imo_valido(valor):
    """IMO de 7 dígitos con dígito de control correcto; si no, None."""
    try:
        s = str(int(valor))
    except (TypeError, ValueError):
        return None
    if len(s) != 7:
        return None
    suma = sum(int(c) * w for c, w in zip(s[:6], range(7, 1, -1)))
    return int(s) if suma % 10 == int(s[6]) else None


def actualizar_identidades(indice, evento, obtenido):
    """Funde un evento en el índice. Nunca pisa un dato conocido con uno vacío.
    Devuelve True si el MMSI es nuevo en el índice."""
    p = evento.get("properties") or {}
    mmsi = str(evento.get("id") or p.get("mmsi") or "")
    if not mmsi:
        return False
    nuevo = mmsi not in indice
    reg = indice.setdefault(mmsi, {"visto_primera": obtenido})
    reg["visto_ultima"] = max(obtenido, reg.get("visto_ultima", obtenido))
    reg["visto_primera"] = min(obtenido, reg["visto_primera"])
    for campo in CAMPOS_IDENTIDAD:
        v = p.get(campo)
        if v not in (None, "", 0):
            reg[campo] = v.strip() if isinstance(v, str) else v
    crudo = p.get("imo")
    imo = imo_valido(crudo)
    if imo:
        if reg.get("imo") and reg["imo"] != imo:
            anteriores = reg.setdefault("imo_anteriores", [])
            if reg["imo"] not in anteriores:
                anteriores.append(reg["imo"])
        reg["imo"] = imo
    elif crudo not in (None, "", 0):
        reg["imo_invalido_visto"] = True
    return nuevo


def cargar_indice(carpeta):
    """Lee el índice; si todavía no existe, lo reconstruye desde lo acumulado
    para no arrancar de cero y perder el historial."""
    ruta = carpeta / "identidades-ais.json"
    if ruta.exists():
        return json.loads(ruta.read_text(encoding="utf-8"))
    return indice_desde_vivo(carpeta)


def guardar_indice(carpeta, indice):
    ruta = carpeta / "identidades-ais.json"
    ruta.write_text(json.dumps(indice, ensure_ascii=False, sort_keys=True, indent=1) + chr(10),
                    encoding="utf-8", newline=chr(10))


def resumen_indice(indice):
    con_imo = sum(1 for r in indice.values() if r.get("imo"))
    return "Identidades en el índice: %d, con IMO válido: %d" % (len(indice), con_imo)


def indice_desde_vivo(carpeta):
    """Índice a partir de los eventos ya guardados (datos/vivo/*.jsonl)."""
    indice = {}
    for archivo in sorted((carpeta / "vivo").glob("*.jsonl")):
        with open(archivo, encoding="utf-8") as fh:
            for linea in fh:
                r = json.loads(linea)
                if "evento" in r:
                    actualizar_identidades(indice, r["evento"], r["obtenido"])
    return indice


def reconstruir(carpeta):
    indice = indice_desde_vivo(carpeta)
    guardar_indice(carpeta, indice)
    print(resumen_indice(indice))


# Banderas por MID (los tres primeros dígitos del MMSI, tabla de la UIT), las habituales del corredor.
MID = {}
for _iso, _mids in {
    "AR": "701", "PY": "755", "UY": "770", "BR": "710", "BO": "720", "CL": "725", "CO": "730", "EC": "735", "PE": "760", "VE": "775",
    "PA": "351 352 353 354 355 356 357 370 371 372 373 374", "LR": "636 637", "MH": "538", "MT": "215 229 248 249 256",
    "BS": "308 309 311", "SG": "563 564 565 566", "HK": "477", "CN": "412 413 414", "GR": "237 239 240 241", "CY": "209 210 212",
    "AG": "304 305", "KY": "319", "BM": "310", "PT": "255 263", "DK": "219 220", "NO": "257 258 259", "NL": "244 245 246",
    "DE": "211 218", "GB": "232 233 234 235", "FR": "226 227 228", "IT": "247", "ES": "224 225", "US": "338 366 367 368 369",
    "JP": "431 432", "KR": "440 441", "IN": "419", "RU": "273", "TR": "271", "BZ": "312", "VC": "375 376 377", "BB": "314",
    "GI": "236", "LU": "253", "SE": "265 266", "FI": "230", "BE": "205", "CH": "269", "KN": "341", "VU": "576 577",
    "KM": "616 620", "TG": "671", "TZ": "674 677", "CK": "518", "PW": "511", "SL": "667", "CM": "613", "ID": "525",
    "MY": "533", "TH": "567", "VN": "574", "PH": "548", "TW": "416", "CA": "316", "MX": "345"}.items():
    for _m in _mids.split():
        MID[_m] = _iso

_CACHE = {}


def _texto(v):
    return (v or "").strip() or None


def evento_simon(e):
    """Convierte un objetivo de GEOCRUX/SIMON al formato que ya usan los colectores; None si no es un buque o está fuera de plazo."""
    if e.get("tipo") not in (0, 1, 4):        # el resto son boyas, balizas y estaciones
        return None
    try:
        mmsi = int(e["id_target"])
        visto = datetime.datetime.fromisoformat(e["recibido"])
        lat, lon = float(e["lat"]), float(e["lng"])
    except (KeyError, TypeError, ValueError):
        return None
    if not 201000000 <= mmsi < 800000000:
        return None
    if datetime.datetime.now(datetime.timezone.utc) - visto > datetime.timedelta(minutes=MAX_EDAD_MIN):
        return None
    try:
        tipo = int(e.get("sh_code") or 0) or None
    except ValueError:
        tipo = None
    d = e.get("dimensiones") or {}
    return {"type": "Feature", "id": mmsi, "geometry": {"type": "Point", "coordinates": [lon, lat]},
            "properties": {"mmsi": mmsi, "name": _texto(e.get("name")), "flag": MID.get(str(mmsi)[:3]), "type": tipo,
                           "destination": _texto(e.get("destination")), "sog": e.get("sog"), "cog": e.get("cog"),
                           "callsign": _texto(e.get("call_s")), "imo": e.get("imo") or None, "eta": e.get("eta"),
                           "length": (d.get("A") or 0) + (d.get("B") or 0) or None,
                           "beam": (d.get("C") or 0) + (d.get("D") or 0) or None,
                           "seen": visto.astimezone(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                           "source": FUENTE}}


def _descargar():
    """Un solo pedido por corrida, como lo hace el visor público: abre la página y pide los objetivos."""
    if "r" not in _CACHE:
        abrir = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
        cab = {"User-Agent": USER_AGENT}
        try:
            abrir.open(urllib.request.Request(BASE + "/public", headers=cab), timeout=60).read()
            ahora = datetime.datetime.now(datetime.timezone.utc).strftime("%a %b %d %Y %H:%M:%S GMT+0000")
            url = BASE + "/geocruxcore/ajax/get_static_targets/" + urllib.parse.quote(ahora)
            with abrir.open(urllib.request.Request(url, headers=cab), timeout=90) as r:
                crudo = json.loads(r.read().decode())["reportes"]
            _CACHE["r"] = (200, [f for f in map(evento_simon, crudo) if f])
        except urllib.error.HTTPError as e:
            _CACHE["r"] = (e.code, "HTTP %s" % e.code)
        except Exception as e:
            _CACHE["r"] = (0, str(e)[:200])
    return _CACHE["r"]


def pedir(bbox):
    """(estado, dict|texto) para un tramo. Nunca confunde un error de red con 'sin buques'."""
    estado, feats = _descargar()
    if estado != 200:
        return estado, feats
    s_, o_, n_, e_ = bbox
    dentro = [f for f in feats if s_ <= f["geometry"]["coordinates"][1] <= n_ and o_ <= f["geometry"]["coordinates"][0] <= e_]
    return 200, {"features": dentro, "attribution": ATRIBUCION}


def main():
    carpeta = Path(os.environ.get("DATOS_DIR", "datos"))
    (carpeta / "vivo").mkdir(parents=True, exist_ok=True)

    obtenido = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    mes = obtenido[:7]
    eventos = []
    conteo = {}
    embarcaciones = set()
    errores = 0
    indice = cargar_indice(carpeta)
    nuevos = 0

    for nombre, (lo_lat, lo_lon, hi_lat, hi_lon) in TRAMOS.items():
        t0 = time.time()
        estado, resp = pedir((lo_lat, lo_lon, hi_lat, hi_lon))
        if estado != 200 or not isinstance(resp, dict):
            errores += 1
            print("%s -> ERROR HTTP %s: %s [%.1fs]" % (nombre, estado, str(resp)[:150], time.time() - t0), flush=True)
            conteo[nombre] = None
            continue
        feats = resp.get("features", [])
        conteo[nombre] = len(feats)
        for f in feats:
            mmsi = f.get("id") or (f.get("properties") or {}).get("mmsi")
            if mmsi:
                embarcaciones.add(mmsi)
            nuevos += actualizar_identidades(indice, f, obtenido)
            eventos.append({"obtenido": obtenido, "tramo": nombre, "evento": f,
                             "fuente": {"nombre": "SIMON (AGP)", "atribucion": resp.get("attribution")}})
        print("%s -> %d buques [%.1fs]" % (nombre, len(feats), time.time() - t0), flush=True)

    if eventos:
        with open(carpeta / "vivo" / (mes + ".jsonl"), "a", encoding="utf-8", newline="\n") as fh:
            for e in eventos:
                fh.write(json.dumps(e, ensure_ascii=False, sort_keys=True) + "\n")

    print("\nResumen:")
    for t, n in conteo.items():
        print("  %s: %s" % (t, "sin dato (error)" if n is None else n))
    if eventos:
        guardar_indice(carpeta, indice)
    print("Embarcaciones distintas vistas:", len(embarcaciones), "| nuevas en el índice:", nuevos)
    print(resumen_indice(indice))
    print("Fuente: SIMON (GEOCRUX), AGP.")
    return 1 if errores == len(TRAMOS) else 0


if __name__ == "__main__":
    if "--reconstruir" in sys.argv:
        reconstruir(Path(os.environ.get("DATOS_DIR", "datos")))
        sys.exit(0)
    sys.exit(main())
