"""Alertas tempranas de FEMÓNOE (Fundación Sherman Kent) que tocan a los cinco Estados del corredor o a la
Triple Frontera. Se leen al construir el sitio del archivo alertas.json que FEMÓNOE publica desde el 4/12/2026;
si ese archivo no está o cambia de versión, se leen como respaldo sus páginas HTML. Si nada se puede leer, el
bloque dice que no pudo consultar y no afirma que no hay alertas. Ysyry no reescribe ningún juicio: muestra el
enunciado, la probabilidad y el vencimiento tal como FEMÓNOE los publica, y manda a su página.
"""
import html
import json
import re
import urllib.request

BASE = "https://femonoe.fundacionkent.org/"
VERSIONES_JSON = (1, 2)
CORREDOR = {"ARG": "Argentina", "BRA": "Brasil", "BOL": "Bolivia", "PRY": "Paraguay", "URY": "Uruguay"}
# estados del sello que valen como alerta en curso: FEMÓNOE rotula «publicada» a la que está corriendo hasta su vencimiento
VIVAS = ("publicada", "vigente")
EJES = {"G": "gobernabilidad", "S": "seguridad", "I": "entorno informativo"}


def _bajar(ruta):
    req = urllib.request.Request(BASE + ruta, headers={"User-Agent": "Ysyry-FUSK/1.0 (+https://ysyry.fundacionkent.org/)"})
    with urllib.request.urlopen(req, timeout=40) as r:
        return r.read().decode("utf-8", "replace")


def _texto(fragmento):
    return " ".join(html.unescape(re.sub(r"<[^>]+>", " ", fragmento)).split())


def _alerta(ruta):
    t = _bajar(ruta)
    sello = re.search(r'<div class="sello">(.*?)</div>', t, re.S)
    enun = re.search(r"<h2>(.*?)</h2>", t, re.S)
    prob = re.search(r'aria-label="Probabilidad: ([^"]+)"', t)
    resumen = re.search(r'<p class="resumen">(.*?)</p>', t, re.S)
    if not (sello and enun):
        raise ValueError("la página de la alerta cambió de forma")
    partes = [p.strip() for p in _texto(sello.group(1)).split("·")]
    estado = re.search(r"<b>(.*?)</b>", sello.group(1), re.S)
    estado = _texto(estado.group(1)).lower() if estado else ""
    # una alerta descartada antes de salir no lleva probabilidad; una en curso sin probabilidad sí indica que la página cambió
    if not estado or (estado in VIVAS and not prob):
        raise ValueError("la página de la alerta cambió de forma")
    return {"ruta": ruta, "estado": estado, "nacida": partes[-1],
            "enunciado": _texto(enun.group(1)), "probabilidad": html.unescape(prob.group(1)) if prob else "",
            "resumen": _texto(resumen.group(1)) if resumen else ""}


def desde_json(texto):
    """Convierte alertas.json a la forma que usa el bloque. Lanza error si la versión o la forma no son las esperadas."""
    d = json.loads(texto)
    if d.get("version") not in VERSIONES_JSON or not isinstance(d.get("alertas"), list):
        raise ValueError("alertas.json con una versión o forma desconocida: %r" % d.get("version"))
    out = []
    for x in d["alertas"]:
        paises, zona = x["paises"], x.get("zona")
        triple = bool(zona and "Triple Frontera" in zona)
        propios = [p for p in paises if p in CORREDOR]
        if not (propios or triple):
            continue
        estado = x["estado"]
        if estado in VIVAS and not (x.get("enunciado") and x.get("probabilidad") and x.get("vence")):
            raise ValueError("alerta en curso incompleta en alertas.json: %s" % x.get("id"))
        if not str(x.get("url", "")).startswith(BASE):
            raise ValueError("alerta con una dirección ajena a FEMÓNOE: %s" % x.get("id"))
        resumen = " · ".join(t for t in ("Confianza %s" % x["confianza"] if x.get("confianza") else "",
                                         "vence el %s" % x["vence"] if x.get("vence") else "",
                                         "fuente única" if x.get("fuente_unica") else "") if t)
        out.append({"ruta": x["url"][len(BASE):], "estado": estado, "nacida": x.get("nacida") or "", "enunciado": x.get("enunciado") or "",
                    "probabilidad": x.get("probabilidad") or "", "resumen": resumen, "codigo": x["id"], "resultado": x.get("resultado") or "",
                    "pais": zona or ", ".join(CORREDOR[p] for p in propios), "eje": EJES.get(x["eje"], x["eje"])})
    total = d.get("vigentes_total")
    return {"ok": True, "alertas": out, "total_vigentes": None if total is None else str(total), "error": None, "listadas": len(d["alertas"])}


def consultar():
    """{"ok": bool, "alertas": [...], "total_vigentes": str|None, "error": str|None}"""
    try:
        return desde_json(_bajar("alertas.json"))
    except Exception as e:
        print("aviso: FEMÓNOE sin alertas.json utilizable, se leen las páginas: %s" % str(e)[:120])
    return _desde_paginas()


def _desde_paginas():
    try:
        idx = _bajar("index.html")
        rutas = sorted(set(re.findall(r'href="(alerta/\d{4}-\d{2}-\d{2}-([A-Z0-9]+)-([GSI])\.html)"', idx)))
        if not rutas:
            raise ValueError("el índice no lista alertas ni siquiera de otros Estados: no se puede distinguir 'ninguna' de 'cambió la página'")
        vig = re.search(r"Alertas vigentes</span>\s*<span class=\"cifra\">\s*(\d+)", idx)
        alertas = []
        for ruta, codigo, eje in rutas:
            zona = codigo not in CORREDOR and len(codigo) != 3   # una zona transfronteriza no lleva código de país
            if codigo not in CORREDOR and not (zona and "Triple Frontera" in _bajar(ruta)):
                continue
            a = _alerta(ruta)
            a.update(codigo=codigo, pais=CORREDOR.get(codigo, "Triple Frontera"), eje=EJES.get(eje, eje))
            alertas.append(a)
        return {"ok": True, "alertas": alertas, "total_vigentes": vig.group(1) if vig else None, "error": None, "listadas": len(rutas)}
    except Exception as e:
        print("FEMÓNOE no se pudo consultar: %s" % str(e)[:120])
        return {"ok": False, "alertas": [], "total_vigentes": None, "error": str(e)[:120], "listadas": 0}


def bloque_html(res, fecha):
    """HTML del bloque de la página; escapa todo lo que viene de afuera."""
    e = html.escape
    enlace = '<a href="%s">FEMÓNOE</a>' % BASE
    if not res["ok"]:
        cuerpo = "<p class=\"sub\">Hoy no pudimos consultar las alertas de %s, así que no afirmamos que no haya: miralas directamente en su sitio.</p>" % enlace
    else:
        def corriendo(a):
            v = re.search(r"vence el (\d{4}-\d{2}-\d{2})", a["resumen"])
            return a["estado"] in VIVAS and not (v and v.group(1) < fecha[:10])
        vig = [a for a in res["alertas"] if corriendo(a)]
        otras = [a for a in res["alertas"] if not corriendo(a)]
        if not vig:
            cuerpo = ("<p class=\"sub\">%s no tiene hoy alertas vigentes sobre los cinco Estados del corredor (Argentina, Brasil, Bolivia, Paraguay y Uruguay)%s. "
                      "Esto no significa que no pase nada: significa que su panel no anunció ningún hecho con fecha de vencimiento para ellos. "
                      "Su zona transfronteriza de la Triple Frontera (Argentina, Brasil y Paraguay) también está incluida en esta consulta.</p>"
                      % (enlace, "" if res["total_vigentes"] is None else " (hay %s vigentes en toda la región)" % e(res["total_vigentes"])))
        else:
            cuerpo = '<p class="sub">Alertas vigentes de %s que tocan al corredor, tal como las publica, con su probabilidad y su vencimiento:</p><ul class="alertas-fem">' % enlace
            for a in vig:
                cuerpo += ('<li><b>%s · %s</b> · nacida el %s<br>%s<br><span class="gris">Probabilidad: %s · %s</span> · <a href="%s">Leer el juicio y el disenso</a></li>'
                           % (e(a["pais"]), e(a["eje"]), e(a["nacida"]), e(a["enunciado"]), e(a["probabilidad"]), e(a["resumen"]), e(BASE + a["ruta"])))
            cuerpo += "</ul>"
        cerradas = [a for a in otras if a["estado"] != "descartada"]      # las que no llegaron a publicarse no son alertas
        if cerradas:
            cuerpo += ('<details class="tabla-det"><summary>Alertas ya cerradas sobre estos Estados (%d) y cómo se resolvieron</summary>'
                       '<ul class="alertas-fem">' % len(cerradas))
            for a in sorted(cerradas, key=lambda a: a["nacida"], reverse=True):
                como = (e(a["resultado"]) if a.get("resultado") else "No pudimos leer aquí cómo se resolvió: está en la página de la alerta.")
                cuerpo += ('<li><b>%s · %s</b> · nacida el %s<br>%s<br><span class="gris">Probabilidad anunciada: %s · %s</span>'
                           '<br><b>Cómo se resolvió, según FEMÓNOE:</b> %s<br><a href="%s">Ver la alerta completa</a></li>'
                           % (e(a["pais"]), e(a["eje"]), e(a["nacida"]), e(a["enunciado"]), e(a["probabilidad"]), e(a["resumen"]), como, e(BASE + a["ruta"])))
            cuerpo += "</ul></details>"
    return ('<div class="prospectiva" id="alertas-femonoe"><h2>Alertas tempranas de FEMÓNOE sobre el corredor</h2>%s'
            '<p class="sub">Un juicio con probabilidad, plazo y criterio fijado de antemano; Ysyry no lo reescribe ni lo reinterpreta. Consultado el %s.</p></div>'
            % (cuerpo, e(fecha)))
