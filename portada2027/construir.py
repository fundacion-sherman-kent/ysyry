"""Arma la portada nueva a partir de lo que el generador ya produjo en salida/.
Uso: python portada2027/construir.py [salida2027/index.html]
Si algo falla sale con error y no escribe la página: se publica la de siempre."""
import os, subprocess, sys, tempfile, urllib.request
from pathlib import Path

A = Path(__file__).resolve().parent
R = A.parent
SALIDA = Path(sys.argv[1] if len(sys.argv) > 1 else 'salida2027/index.html').resolve()
W = Path(tempfile.mkdtemp(prefix='portada-'))
URL = 'https://raw.githubusercontent.com/fundacion-sherman-kent/ysyry/datos-vivo/'
for n in ('vivo.json', 'aereo.json'):
    urllib.request.urlretrieve(URL + n, W / n)

def paso(*args):
    subprocess.run([sys.executable, '-X', 'utf8', str(A / args[0]), *map(str, args[1:])], check=True, env=dict(os.environ, PYTHONDONTWRITEBYTECODE='1'))

paso('preparar.py', R, W)
paso('extraer.py', R, W / 'datos.json', W / 'sitio.json')
paso('edades.py', R, W)
paso('geo.py', R, W)
paso('armar.py', W, SALIDA)
if SALIDA.stat().st_size < 1_000_000:
    raise SystemExit('La página salió sospechosamente chica')
