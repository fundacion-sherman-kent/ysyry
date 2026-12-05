#!/usr/bin/env python3
"""Mareógrafos de la red del Servicio de Hidrografía Naval (SHN) en el Río de la Plata, leídos de la interfaz pública del INA (Sistema de Alerta Hidrológico).

Desde diciembre de 2026 el sitio de la SHN cambió y su interfaz nueva rechaza el acceso automático (error 403): no se la fuerza. El INA publica dos
mareógrafos de esa red: Atalaya (de la SHN) y Pilote Norden (de la CARP, Comisión Administradora del Río de la Plata). Las mediciones son de otro organismo
que la Prefectura, aunque las publique el mismo INA.

El nivel del Plata sube y baja con la marea y el viento, por eso la variación se calcula entre medias de dos días completos seguidos. No hay umbrales de
aguas bajas y el INA no declara la referencia vertical de estas series: sólo sirven para corroborar la tendencia. Escribe DATOS_DIR/nivel-rio-shn.json."""
import json
import os
import sys
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

API = "https://alerta.ina.gob.ar/a5/obs/puntual/"
UA = {"User-Agent": "Ysyry-FUSK/1.0 (+https://github.com/fundacion-sherman-kent/ysyry)"}
# nombre: (id de la serie de altura en el INA, latitud, longitud, propietario según el INA)
ESTACIONES = {"Atalaya": (3344, -35.015, -57.536, "Servicio de Hidrografía Naval"), "Pilote Norden": (3345, -34.626, -57.927, "CARP")}
HORAS_MIN = 22        # horas distintas con lectura para dar un día por completo
AR = timezone(timedelta(hours=-3))


def main():
    carpeta = Path(os.environ.get("DATOS_DIR", "datos/publico"))
    carpeta.mkdir(parents=True, exist_ok=True)
    ahora = datetime.now(timezone.utc)
    ini, fin = (ahora - timedelta(days=10)).strftime("%Y-%m-%d"), (ahora + timedelta(days=1)).strftime("%Y-%m-%d")
    est = []
    for nombre, (serie, lat, lon, duenio) in ESTACIONES.items():
        try:
            url = API + "series/%d/observaciones?timestart=%s&timeend=%s&format=json" % (serie, ini, fin)
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90) as r:
                obs = json.loads(r.read().decode("utf-8"))
            obs = obs if isinstance(obs, list) else obs.get("rows", [])
        except Exception as e:
            print("  %s: el INA no respondió: %s" % (nombre, str(e)[:80]))
            continue
        datos = sorted((datetime.fromisoformat(o["timestart"].replace("Z", "+00:00")).astimezone(AR), float(o["valor"])) for o in obs if o.get("valor") is not None)
        if not datos:
            print("  %s: sin lecturas" % nombre)
            continue
        horas = {}
        for t, v in datos:
            horas.setdefault(t.date(), {}).setdefault(t.hour, []).append(v)
        completos = {d: sum(sum(x) / len(x) for x in hs.values()) / len(hs) for d, hs in horas.items() if len(hs) >= HORAS_MIN}
        ult = max(completos) if completos else None
        var = round((completos[ult] - completos[ult - timedelta(days=1)]) * 100) if ult and ult - timedelta(days=1) in completos else None
        t_ult, v_ult = datos[-1]
        est.append({"nombre": nombre, "lat": lat, "lon": lon, "propietario": duenio, "hora_local": t_ult.strftime("%Y-%m-%d %H:%M"), "nivel_m": round(v_ult, 2),
                    "media_dia_m": round(completos[ult], 3) if ult else None, "dia_media": str(ult) if ult else None, "var_cm": var})
        print("  %s: %.2f m (%s), media del día %s, variación %s cm" % (nombre, v_ult, est[-1]["hora_local"], est[-1]["media_dia_m"], var))
    if not est:
        print("Sin lecturas: no se toca el archivo anterior")
        return 1
    salida = {"obtenido": ahora.strftime("%Y-%m-%dT%H:%M:%SZ"),
              "fuente": {"nombre": "Mareógrafos de la red del Servicio de Hidrografía Naval (Argentina), publicados por el INA", "url": "https://alerta.ina.gob.ar/",
                         "nota": "Alturas en hora de Argentina. Mueven la marea y el viento; sin umbrales de aguas bajas y sin referencia vertical declarada."},
              "estaciones": est}
    with open(carpeta / "nivel-rio-shn.json", "w", encoding="utf-8", newline="\n") as fh:
        json.dump(salida, fh, ensure_ascii=False, indent=1)
    return 0


if __name__ == "__main__":
    sys.exit(main())
