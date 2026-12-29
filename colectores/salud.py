#!/usr/bin/env python3
"""Salud de las fuentes y de la propia plataforma: pulso, frescura y cobertura. Mide y propone; NUNCA cambia nada solo.

Lo corre un flujo privado una vez por día. Escribe un resumen en JSON y sale con 1 si algo se degradó, para que el flujo abra un
Issue con lo que hay que mirar. Cada chequeo dice qué midió, con qué umbral y qué encontró."""
import json
import os
import re
import sys
import urllib.request
from datetime import datetime, timezone

UA = {"User-Agent": "Ysyry-FUSK/1.0 (+https://github.com/fundacion-sherman-kent/ysyry)"}
SITIO = "https://ysyry.fundacionkent.org/sitio/"
RAW = "https://raw.githubusercontent.com/fundacion-sherman-kent/ysyry/"
SIWA = "https://siwa.fundacionkent.org/datos/publico/"
FEM = "https://femonoe.fundacionkent.org/alertas.json"


def bajar(url, t=40):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=t) as r:
        return r.read().decode("utf-8", "replace")


def horas(iso):
    return (datetime.now(timezone.utc) - datetime.strptime(iso, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)).total_seconds() / 3600


def chequeos():
    out = []

    def uno(nombre, umbral, f):
        try:
            ok, hallado = f()
        except Exception as e:
            ok, hallado = False, "no respondió: %s" % str(e)[:90]
        out.append({"chequeo": nombre, "umbral": umbral, "ok": bool(ok), "hallado": hallado})

    def sitio():
        h = bajar(SITIO)
        nueva = '<script id="datos" type="application/json">' in h and '"geo":{' in h     # diseño nuevo: datos y cartografía adentro
        anterior = 'id="latido"' in h and 'id="svg-mapa"' in h                               # la página de respaldo, si el diseño nuevo no se arma
        return (nueva or anterior), "responde, %d KB" % (len(h) // 1024)

    def ais():
        m = json.loads(bajar(RAW + "datos-ais/marcos.json"))
        edad = horas(m[-1]["hora"])
        n = len(m[-1]["puntos"])
        return edad < 3 and n >= 150, "última captura hace %.1f h, con %d buques; %d capturas guardadas" % (edad, n, len(m))

    def nivel():
        d = json.loads(bajar(RAW + "main/datos/publico/nivel-rio-py.json"))
        edad = horas(d["obtenido"])
        return edad < 36, "leído hace %.0f h, %d estaciones" % (edad, len(d["estaciones"]))

    def historial():
        n = len([l for l in bajar(RAW + "main/datos/publico/nivel-rio-py-historial.jsonl").splitlines() if l.strip()])
        return n > 0, "%d lecturas acumuladas" % n

    def siwa():
        fallas = []
        for f in ("subnacional_homicidios", "subnacional_acled", "subnacional_focos"):
            try:
                assert json.loads(bajar(SIWA + f + ".json"))["registros"]
            except Exception:
                fallas.append(f)
        return not fallas, "responden los 3 conjuntos" if not fallas else "fallan: " + ", ".join(fallas)

    def femonoe():
        d = json.loads(bajar(FEM))
        n = len(d["alertas"])
        return d["version"] in (1, 2) and n > 0, "alertas.json versión %s con %d alertas (Ysyry entiende las versiones 1 y 2)" % (d["version"], n)

    def pulso():
        d = json.loads(bajar(RAW + "datos-pulso/pulso.json"))
        dias = max(len(v) for v in d["zonas"].values())
        return dias >= 1, "%d días de historia del pulso" % dias

    def frescura(archivo, campo, horas_max, etiqueta):
        d = json.loads(bajar(RAW + "main/datos/publico/" + archivo))
        edad = horas(d[campo])
        return edad < horas_max, "%s: hace %.0f h (máximo %d h)" % (etiqueta, edad, horas_max)

    def robots():
        # Un robot que falla una vez es ruido (GitHub se cae un rato); que falle las últimas 3 veces seguidas es un problema.
        cab = dict(UA)
        if os.environ.get("GH_TOKEN"):
            cab["Authorization"] = "Bearer " + os.environ["GH_TOKEN"]
        api = "https://api.github.com/repos/fundacion-sherman-kent/ysyry/actions/"

        def pedir(u):
            with urllib.request.urlopen(urllib.request.Request(u, headers=cab), timeout=40) as r:
                return json.loads(r.read().decode("utf-8"))

        caidos, total = [], 0
        for w in pedir(api + "workflows?per_page=100")["workflows"]:
            if w["state"] != "active" or w["path"].split("/")[-1].startswith("probar-"):
                continue
            total += 1
            corr = [x for x in pedir(api + "workflows/%d/runs?per_page=6&status=completed" % w["id"])["workflow_runs"] if x["conclusion"] != "cancelled"][:3]
            if len(corr) == 3 and all(x["conclusion"] == "failure" for x in corr):
                caidos.append(w["name"])
        return not caidos, ("%d robots activos; sin fallas repetidas" % total) if not caidos else "fallaron las últimas 3 veces: " + "; ".join(caidos)

    def canales():
        # El escáner corre cada 3 h: 8 fallos seguidos son ~1 día sin leer ese canal (bloqueo de robots, cambio de dirección o caída).
        d = json.loads(bajar(RAW + "main/datos/publico/escaner.json"))
        mal = ["%s (%d fallos seguidos: %s)" % (f["dominio"], f["fallos_seguidos"], str(f.get("error", ""))[:40]) for f in d["fuentes"] if f.get("fallos_seguidos", 0) >= 8]
        return not mal, ("%d canales leídos; ninguno caído hace más de un día" % len(d["fuentes"])) if not mal else "sin leer hace más de un día: " + "; ".join(mal)

    uno("Nivel del río en Argentina (Prefectura vía INA)", "leído hace menos de 36 horas", lambda: frescura("nivel-rio-ar.json", "obtenido", 36, "leído"))
    uno("Nivel del río en Brasil (ANA)", "leído hace menos de 12 horas", lambda: frescura("nivel-rio-br.json", "obtenido", 12, "leído"))
    uno("Reporte diario de la Cuenca del Plata (Yacyretá)", "leído hace menos de 5 días", lambda: frescura("reporte-sala-ar.json", "obtenido", 120, "leído"))
    uno("Represas del Paraná (ONS)", "leídas hace menos de 12 horas", lambda: frescura("represas-ons.json", "obtenido", 12, "leídas"))
    uno("Viento en el Plata (SMN)", "leído hace menos de 12 horas", lambda: frescura("viento-smn.json", "obtenido", 12, "leído"))
    uno("Mareógrafos de la Hidrografía Naval", "leídos hace menos de 12 horas", lambda: frescura("nivel-rio-shn.json", "obtenido", 12, "leídos"))
    uno("Escáner propio de hechos", "corrió hace menos de 12 horas", lambda: frescura("escaner.json", "obtenido", 12, "corrió"))
    uno("Focos de calor cerca del río", "corrió hace menos de 12 horas", lambda: frescura("focos_corredor.json", "obtenido", 12, "corrió"))
    uno("Lista de sanciones OFAC", "leída hace menos de 10 días", lambda: frescura("ofac_buques.json", "obtenido", 240, "leída"))
    uno("Sitio público", "responde y trae el mapa y el latido", sitio)
    uno("Capturas de AIS", "última captura de menos de 3 horas y con 150 buques o más", ais)
    uno("Nivel del río (Meteorología de Paraguay)", "leído hace menos de 36 horas", nivel)
    uno("Historial del nivel del río", "al menos una lectura", historial)
    uno("SIWA, conjuntos subnacionales", "los 3 responden con registros", siwa)
    uno("FEMÓNOE, archivo de alertas", "versión conocida y al menos una alerta", femonoe)
    uno("Robots de GitHub Actions", "ninguno falló las últimas 3 veces seguidas", robots)
    uno("Canales de noticias del escáner", "ninguno sin leerse más de un día", canales)
    uno("Historial del pulso", "al menos un día guardado", pulso)
    return out


def main():
    res = chequeos()
    json.dump({"hecho": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "chequeos": res}, open("salud.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    for r in res:
        print(("OK    " if r["ok"] else "FALLA ") + r["chequeo"] + " — " + r["hallado"])
    return 0 if all(r["ok"] for r in res) else 1


if __name__ == "__main__":
    sys.exit(main())
