"""Incrusta Inter (400, 500 y 700, los pesos del manual) dentro de una página, para que no dependa del equipo que la abre.

Uso: python -I -X utf8 motor3d/fuentes.py pagina.html [...]   ·   o con_inter(ruta) desde un armar.py"""
import base64
import sys
from pathlib import Path

FUENTES = Path(__file__).resolve().parent / "inter"
MARCA = "<style id=inter-fusk>"


def bloque():
    caras = "".join(
        "@font-face{font-family:Inter;font-style:normal;font-weight:%d;font-display:block;src:url(data:font/woff2;base64,%s) format('woff2')}"
        % (peso, base64.b64encode((FUENTES / f"Inter-{nombre}.woff2").read_bytes()).decode())
        for peso, nombre in ((400, "Regular"), (500, "Medium"), (700, "Bold")))
    return (MARCA + caras + "</style><script>document.fonts&&[400,500,700].forEach(function(w){document.fonts.load(w+' 20px Inter')})</script>")


def con_inter(ruta):
    ruta = Path(ruta)
    html = ruta.read_text(encoding="utf-8")
    if MARCA in html:
        return
    # Antes del primer estilo, o al final de la cabecera: nunca dentro de un guion.
    for corte in ("<style", "</head>", "<body"):
        i = html.find(corte)
        if i >= 0:
            break
    else:
        i = 0
    ruta.write_text(html[:i] + bloque() + html[i:], encoding="utf-8")


if __name__ == "__main__":
    for nombre in sys.argv[1:]:
        con_inter(nombre)
        print("Inter en", Path(nombre).name)
