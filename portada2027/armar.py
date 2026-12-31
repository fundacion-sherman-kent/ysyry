"""Arma sitio.html (un solo archivo). Uso: python -I -X utf8 armar.py   (sitio.json lo genera extraer.py)"""
import base64, datetime as dt, json, os, re, sys
from collections import Counter
from pathlib import Path

A = Path(__file__).resolve().parent
sys.path.insert(0, str(A))
F = A / 'fijos'
W, SALIDA = Path(sys.argv[1]), Path(sys.argv[2])
h = (A / 'plantilla.html').read_text(encoding='utf-8')
viejo = (A.parent / 'salida' / 'index.html').read_text(encoding='utf-8')  # título, buscadores, ícono y medición: los mismos de la página actual
cab = viejo[:viejo.index('<style')]
partes = re.findall(r'<script\b[^>]*>.*?</script>|<title>.*?</title>|<meta (?!charset|name="viewport")[^>]*>|<link [^>]*>', re.sub(r'<!--.*?-->', '', cab, flags=re.S), re.S)
assert any('<title>' in x for x in partes) and any('canonical' in x for x in partes) and any('gtag(' in x for x in partes), 'falta título, dirección canónica o medición'
h = h.replace('<!--CABECERA-->', '\n'.join(partes))
h = h.replace('<!--PRUEBA-->', '<span class="prueba">Copia de prueba</span>' if os.environ.get('PORTADA_PRUEBA') else '')
h = h.replace('/*FUENTES*/', (F / 'fuentes_base.css').read_text(encoding='utf-8'))
# Ysyry usa su celeste: el naranja queda sólo en la flecha de firma (rio.js) y en el ícono de SIWA (eco.js)
def celeste(t): return t.replace('#FB6500', '#667B89').replace('rgba(251,101,0,', 'rgba(102,123,137,')
_ult = json.loads((W / 'edades.json').read_text(encoding='utf-8'))['ref'][-1]
_fin = dt.date.fromisoformat(_ult[:10])
def leer(n):
    t = (A / n).read_text(encoding='utf-8')
    if not n.endswith('.js'):
        return t
    if n == 'rio.js':  # el nivel del río tiene su propia fecha: la de sus lecturas, no la de la captura de buques
        est = json.loads((W / 'sitio.json').read_text(encoding='utf-8'))['D']['est']
        niv = dt.date.fromisoformat(max(Counter(e['serie'][-1][0] for e in est if e.get('serie')).items(), key=lambda x: x[1])[0])
        t = (t.replace('<em id="ag-d">24/12/2026</em>', '<em id="ag-d">%s</em>' % niv.strftime('%d/%m/%Y'))
              .replace('Lecturas hasta el 24/12/2026.', 'Lecturas hasta el %s.' % niv.strftime('%d/%m/%Y'))
              .replace("'2026-09-26'", "'%s'" % (niv - dt.timedelta(days=89)).isoformat()))
    return (t.replace('24/12/2026', _fin.strftime('%d/%m/%Y')).replace('24/12', _fin.strftime('%d/%m')).replace('/2026', '/%d' % _fin.year))
h = h.replace('/*ESTILO*/', celeste(leer('estilo.css')) + leer('rio.css'))
h = h.replace('__FUSK__', (F / 'fusk.txt').read_text(encoding='utf-8'))
logo = (F / 'ysyry-logo-horizontal.svg').read_bytes().replace(b'#2C6E93', b'#667B89').replace(b'#2c6e93', b'#667B89')  # al manual
h = h.replace('__YSYRY__', 'data:image/svg+xml;base64,' + base64.b64encode(logo).decode())
vistas = leer('vistas.js').replace('\r\n', '\n').replace('\npintar();', '\n' + leer('escena3d.js') + '\npintar();')
h = h.replace('/*APP*/', '\n'.join([(F / 'motor.js').read_text(encoding='utf-8'), celeste(leer('app.js')), celeste(leer('vivo.js')), celeste(leer('mapa.js')), leer('eco.js'), leer('rio.js'), leer('guia-ia.js'), celeste(vistas)]))
datos = json.loads((W / 'sitio.json').read_text(encoding='utf-8'))
datos['edades'] = json.loads((W / 'edades.json').read_text(encoding='utf-8'))
datos['geo'] = json.loads((W / 'geo.json').read_text(encoding='utf-8'))
datos['verificados'] = json.loads((A / 'verificados.json').read_text(encoding='utf-8'))
from reglas import limpiar, malvinas, depurar
datos = limpiar(datos)
datos.update(malvinas(datos['geo']['proy']))
for _f in depurar(datos['D']['est']): print('lectura descartada:', *_f)
h = h.replace('/*DATOS*/', json.dumps(datos, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/'))
SALIDA.parent.mkdir(parents=True, exist_ok=True)
sys.path.insert(0, str(F))
from fuentes import con_inter
from paleta_manual import solo_manual
SALIDA.write_text(solo_manual(h), encoding='utf-8')
con_inter(SALIDA)
print(SALIDA.name, SALIDA.stat().st_size // 1024, 'KB')
