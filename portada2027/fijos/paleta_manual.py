"""Control de color contra el manual de identidad de FUSK. Uso: python -I -X utf8 control/paleta_manual.py [archivos...]

Lee las páginas ya armadas, descarta los archivos incrustados (logos, fotos, tipografía) y lista
todo color escrito que no sea del manual. Sale con error si encuentra alguno."""
import collections
import colorsys
import re
import sys
from pathlib import Path

# Lámina de paleta + el azul pintado en las bandas y el logo + superficies y grises que usa el propio manual.
MANUAL = {"#07131E", "#00121E", "#00233B", "#667B89", "#460070", "#8C00E0", "#BA66EC", "#FB6500",
          "#F9F9F7", "#FFFFFF", "#C6C6C5", "#606060"}
NOMBRES = {"white": "#FFFFFF", "black": "#000000", "red": "#FF0000", "green": "#008000", "blue": "#0000FF",
           "gray": "#808080", "grey": "#808080", "silver": "#C0C0C0", "orange": "#FFA500", "yellow": "#FFFF00",
           "purple": "#800080", "navy": "#000080", "teal": "#008080", "crimson": "#DC143C"}
BASE = Path(__file__).resolve().parent.parent
PAGINAS = ["siwa-sitio/sitio.html", "femonoe-sitio/sitio.html", "ysyry-sitio/sitio.html",
           "propuesta-interactiva/propuesta.html", "propuesta-interactiva/explorador.html", "muestrario.html",
           "estilo-2027.html", "estilo2027/laminas.py"]


# Componentes que vienen del sitio publicado: al armar el prototipo se llevan a la paleta.
AL_MANUAL = {"#5A6E7B": "#606060", "#8FA3B0": "#667B89", "#DDE2E5": "#C6C6C5", "#518FB8": "#667B89",
             "#2C6E93": "#667B89", "#33454F": "#00233B", "#7E8A94": "#667B89", "#DFE6E9": "#C6C6C5"}


def solo_manual(texto):
    for viejo, nuevo in AL_MANUAL.items():
        texto = re.sub(viejo, nuevo, texto, flags=re.I)
    texto = texto.replace("143,163,176", "102,123,137").replace("221,226,229", "198,198,197")
    texto = re.sub(r"rgba\(\s*0\s*,\s*0\s*,\s*0\s*,", "rgba(7,19,30,", texto)
    return re.sub(r"#000(?![0-9a-fA-F])", "#07131E", texto)


def hexa(r, g, b):
    return "#%02X%02X%02X" % (r, g, b)


def colores(texto):
    texto = re.sub(r"data:[\w/+.\-]+;base64,[A-Za-z0-9+/=]+", "", texto)
    texto = re.sub(r"data:image/svg\+xml[^\"')]*", "", texto)
    for m in re.finditer(r"(?<![&\w/])#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w\-])", texto):
        h = m.group(1)
        if len(h) in (3, 4):
            if not re.search(r"[:=,('\"]\s*$", texto[max(0, m.start() - 3):m.start()]) or h.isdigit() and h not in ("000", "111", "222", "333", "444", "555", "666", "777", "888", "999"):
                continue
            h = "".join(c * 2 for c in h[:3])
        yield "#" + h[:6].upper(), m.start(), texto
    for m in re.finditer(r"rgba?\(\s*(\d+)\s*[, ]\s*(\d+)\s*[, ]\s*(\d+)\s*(?:[,/]\s*([\d.]+%?))?\s*\)", texto):
        if m.group(4) and float(m.group(4).rstrip("%")) == 0:
            continue
        yield hexa(*(int(m.group(i)) for i in (1, 2, 3))), m.start(), texto
    for m in re.finditer(r"hsla?\(\s*([\d.]+)[, ]+([\d.]+)%[, ]+([\d.]+)%", texto):
        r, g, b = colorsys.hls_to_rgb(float(m.group(1)) / 360, float(m.group(3)) / 100, float(m.group(2)) / 100)
        yield hexa(round(r * 255), round(g * 255), round(b * 255)), m.start(), texto
    for m in re.finditer(r"(?:color|background|fill|stroke|border(?:-\w+)?|stop-color)\s*[:=]\s*[\"']?(?:[\w.]+ (?:solid|dashed|dotted) )?(" + "|".join(NOMBRES) + r")\b(?!-)", texto):
        yield NOMBRES[m.group(1)], m.start(1), texto


def revisar(ruta):
    ajenos = collections.defaultdict(list)
    for c, i, texto in colores(Path(ruta).read_text(encoding="utf-8")):
        if c not in MANUAL:
            ajenos[c].append(texto[max(0, i - 45):i + 20].replace("\n", " "))
    return ajenos


if __name__ == "__main__":
    total = 0
    detalle = "-v" in sys.argv
    for nombre in [a for a in sys.argv[1:] if a != "-v"] or PAGINAS:
        ruta = BASE / nombre
        if not ruta.exists():
            continue
        a = revisar(ruta)
        total += len(a)
        print(f"{nombre}: {len(a)} colores ajenos, {sum(map(len, a.values()))} usos")
        for c, v in sorted(a.items(), key=lambda x: -len(x[1]))[: None if detalle else 14]:
            print(f"   {c} x{len(v)}   …{v[0]}…")
    sys.exit(1 if total else 0)
