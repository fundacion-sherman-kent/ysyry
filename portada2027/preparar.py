"""Reúne en datos.json todo lo que muestra la portada de prueba de Ysyry, leído de las copias del repositorio público.

Uso: python -I -X utf8 preparar.py <carpeta con ysyry-repo, ysyry-datos-vivo, ysyry-datos-ais, ysyry-datos-identidades> <salida.json>
No escribe nada en el repositorio ni en el sitio publicado."""
import datetime as dt
import json
import re
import sys
from pathlib import Path

R = Path(sys.argv[1]); W = Path(sys.argv[2]); SALIDA = W / 'datos.json'
leer = lambda p: json.loads(p.read_text(encoding='utf-8'))
PROY = leer(R / 'sitio/datos/proyeccion.json')
XY = lambda la, lo: [round(PROY['ax'] * lo + PROY['bx'], 2), round(PROY['ay'] * la + PROY['by'], 2)]
MAPA = leer(R / 'sitio/datos/mapa_v10.json')
AGUA = leer(R / 'sitio/datos/agua_osm.json')

vivo = leer(W / 'vivo.json')
CORTE = dt.datetime.fromisoformat(vivo['hora_utc'].replace('Z', '+00:00'))
HOY = CORTE.date()
dias = lambda n: (HOY - dt.timedelta(days=n)).isoformat()


# ---------- buques ----------
def categoria(t):
    try:
        t = int(float(t))
    except (TypeError, ValueError):
        return 'sin declarar'
    if t in (35, 55):
        return 'militar o de seguridad'
    for a, b, n in ((30, 35, 'remolque y pesca'), (36, 38, 'vela y recreo'), (50, 60, 'servicio portuario y auxiliar'), (60, 70, 'pasajeros'), (70, 80, 'carga'), (80, 90, 'tanque')):
        if a <= t < b:
            return n
    return 'otro'


def num_tipo(t):
    try:
        return int(float(t))
    except (TypeError, ValueError):
        return None


# misma regla que sitio/buques.py
def es_estado(nombre, bandera, tipo):
    n = (nombre or '').strip().upper()
    return (num_tipo(tipo) in (35, 55) or bool(re.match(r'^(ARA|GC)[\s\-]', n)) or bool(re.match(r'^(ARP|PGN)[\s\-]', n))
            or (bandera == 'PY' and bool(re.match(r'^LP[\s\-]?\d{2,3}$', n))))


def fuerza(nombre, tipo):
    n = (nombre or '').strip().upper()
    for pref, txt in (('ARP', 'Armada Paraguaya'), ('PGN', 'Prefectura General Naval de Paraguay'), ('GC', 'Prefectura Naval Argentina'), ('ARA', 'Armada Argentina')):
        if n.startswith(pref):
            return txt, 'por el prefijo ' + pref
    if num_tipo(tipo) == 35:
        return 'Armada Argentina', 'por el tipo que transmite'
    return 'Fuerza sin identificar', 'el nombre no permite saberlo'


def fecha(s):
    return dt.datetime.fromisoformat(s.replace('Z', '+00:00')) if s else None


buques, ids, nombres = [], set(), set()


def imo_valido(v):
    try:
        t = str(int(v))
    except (TypeError, ValueError):
        return None
    if len(t) != 7 or sum(int(c) * w for c, w in zip(t[:6], range(7, 1, -1))) % 10 != int(t[6]):
        return None
    return t


def agregar(mmsi, x, y, nombre, bandera, tipo, vel, destino, visto, origen, **ficha):
    if x is None or y is None:
        return
    horas = (CORTE - fecha(visto)).total_seconds() / 3600 if visto else 9999
    edad = 0 if origen == 'vivo' else (1 if horas <= 72 else 2)
    buques.append({'x': x, 'y': y, 'n': (nombre or '').strip(), 'b': bandera or '', 'c': categoria(tipo), 't': num_tipo(tipo),
                   'v': vel, 'd': (destino or '').strip() if destino not in ('0',) else '', 's': visto, 'e': edad,
                   'f': es_estado(nombre, bandera, tipo), 'm': mmsi, **{k: v for k, v in ficha.items() if v not in (None, '', 0, '0')}})


for b in vivo['buques']:
    agregar(b['i'], b['x'], b['y'], b['n'], b['b'], b.get('ty'), b['v'], b['d'], b['s'], 'vivo', imo=imo_valido(b.get('m')), cs=b.get('cs'), largo=b.get('l'), calado=b.get('q'), eta=b.get('e'), rumbo=b.get('c'))
    ids.add(str(b['i'])); nombres.add((b['n'] or '').strip().upper())

identidades = leer(R / 'sitio/datos/identidades.json')['v']


def ultimo(d):
    return max(d.items(), key=lambda kv: kv[1][1])[0] if d else None


for mmsi, r in identidades.items():
    nom = (ultimo(r.get('nom')) or '').strip()
    if mmsi in ids:
        continue
    agregar(mmsi, r.get('x'), r.get('y'), nom, ultimo(r.get('ban')), ultimo(r.get('tip')), None, '', r.get('u'), 'registro', imo=imo_valido(ultimo(r.get('imo'))), cs=ultimo(r.get('cs')))
    ids.add(mmsi); nombres.add(nom.upper())

marcos = leer(R / 'sitio/datos/marcos.json')
sin_nombre = 0
for p in marcos[-1]['puntos']:
    nom = (p.get('nombre') or '').strip()
    if not nom:
        sin_nombre += 1
        continue
    if nom.upper() in nombres:
        continue
    agregar(None, p['x'], p['y'], nom, p.get('bandera'), p.get('tipo_ais'), p.get('velocidad'), p.get('destino'), p.get('visto'), 'marco', imo=imo_valido(p.get('imo')), cs=p.get('callsign'), rumbo=p.get('cog'))
    nombres.add(nom.upper())

unidades = []
for b in buques:
    if not b['f']:
        continue
    fz, por = fuerza(b['n'], b['t'])
    hist = identidades.get(str(b['m']), {}).get('tip', {})
    duda = len(hist) > 1 and fz == 'Fuerza sin identificar'
    unidades.append(dict(b, fz=fz, por=por, duda=duda, tipos=sorted(hist)))
# embarcaciones que alguna vez transmitieron un código militar o de fuerza del orden y ahora otro: se muestran aparte, sin contarlas
for b in buques:
    if b['f'] or not b['m']:
        continue
    hist = sorted(identidades.get(str(b['m']), {}).get('tip', {}))
    if any(num_tipo(t) in (35, 55) for t in hist):
        unidades.append(dict(b, fz='Fuerza sin identificar', por='transmitió dos códigos distintos', duda=True, tipos=hist))
unidades.sort(key=lambda u: u['s'] or '', reverse=True)

# ---------- puestos en tierra, aeropuertos, puentes (OpenStreetMap vía Nominatim, consultado el 24/12/2026) ----------
# clase: P policía · N prefectura y marina · G gendarmería · E ejército · A aduana y control de paso
TF = """A|BR|Aduana de Brasil, BR-277|-25.5097|-54.5968
A|PY|Aduana de Paraguay|-25.5095|-54.6057
A|PY|Migraciones de Paraguay|-25.5094|-54.6061
A|AR|Control de frontera, avenida Río Iguazú|-25.5939|-54.5800
N|AR|Prefectura Naval Argentina, Puerto Iguazú|-25.5935|-54.5789
N|AR|Prefectura Naval Argentina, predio|-25.5958|-54.5801
N|PY|Armada Paraguaya, destacamento naval|-25.5097|-54.6051
N|PY|Armada Paraguaya|-25.3980|-54.6290
N|BR|Marinha do Brasil|-25.5462|-54.5905
E|BR|34º Batallón de Infantería Mecanizada|-25.5321|-54.5841
G|AR|Gendarmería, avenida Victoria Aguirre|-25.6038|-54.5707
G|AR|Destacamento de Gendarmería Nacional|-25.5985|-54.5710
P|BR|Policía Federal, delegación|-25.5156|-54.5734
P|BR|Policía Federal, núcleo de policía marítima|-25.4377|-54.5574
P|BR|Policía Rodoviaria Federal, avenida Mercosul|-25.5788|-54.5581
P|BR|Policía Rodoviaria Federal, BR-277|-25.5096|-54.5958
P|BR|Policía Militar de Paraná, avenida de las Cataratas|-25.6232|-54.4773
P|BR|Policía Militar de Paraná|-25.5604|-54.5621
P|BR|Policía Civil|-25.5231|-54.5760
P|BR|Policía Civil, delegación de menores|-25.5012|-54.5678
P|AR|Policía Federal Argentina, delegación|-25.5949|-54.5714
P|AR|Unidad Regional V, Policía de Misiones|-25.5972|-54.5766
P|AR|Comisaría Primera|-25.5968|-54.5766
P|AR|Comisaría Segunda|-25.6117|-54.5775
P|AR|Comisaría de la Mujer|-25.6112|-54.5651
P|AR|Comando Radioeléctrico|-25.6107|-54.5637
P|AR|Destacamento Barrio Hermoso|-25.6278|-54.5606
P|PY|Policía Nacional, Grupo GEO|-25.5231|-54.6155
P|PY|Policía Nacional, sistema 911|-25.5228|-54.6149
P|PY|Policía Nacional, oficina de guardia|-25.5224|-54.6151
P|PY|Policía turística|-25.5096|-54.6063
P|PY|Patrulla Caminera|-25.5076|-54.6385
P|PY|Comisaría Primera San Agustín|-25.5071|-54.6123
P|PY|Comisaría Tercera|-25.5333|-54.6163
P|PY|Comisaría Séptima|-25.5148|-54.6547
P|PY|Comisaría 23|-25.4935|-54.6601
P|PY|Comisaría Pablo Rojas|-25.5002|-54.6306
P|PY|Comisaría San Miguel|-25.5343|-54.6048
P|PY|Comisaría Km 8 Acaray|-25.4823|-54.6700
P|PY|Comisaría Naranjal Km 9|-25.4649|-54.6908
P|PY|Subcomisaría 3|-25.5335|-54.6353
P|PY|Subcomisaría 4|-25.5366|-54.6551
P|PY|Subcomisaría 13|-25.5450|-54.5986
P|PY|Subcomisaría 51|-25.5354|-54.6056
P|PY|Subcomisaría 54|-25.4643|-54.6521
P|PY|Destacamento Cristo Rey|-25.4651|-54.6910
P|PY|Puesto policial sin nombre|-25.5024|-54.6690"""
RIO = """N|AR|Prefectura Naval Argentina, Rosario|-32.944|-60.632
N|AR|Prefectura Naval Argentina, Entre Ríos|-31.89|-58.204
N|AR|Prefectura Naval Argentina, Posadas|-27.343|-56.02
N|AR|Prefectura Naval Argentina, Posadas|-27.376|-55.881
N|AR|Prefectura Naval Argentina, Corrientes|-27.462|-58.835
N|AR|Prefectura Naval Argentina, San Isidro|-34.459|-58.506
N|AR|Prefectura Naval Argentina, Gualeguaychú|-33.016|-58.506
N|AR|Prefectura Naval Argentina, Formosa|-26.182|-58.163
N|AR|Prefectura Naval Argentina, Campana|-34.155|-58.956
N|AR|Prefectura Naval Argentina, Tigre|-34.416|-58.58
N|AR|Prefectura Naval Argentina, Quilmes|-34.707|-58.231
N|AR|Prefectura Naval Argentina, Colonia Elía|-32.688|-58.188
N|AR|Prefectura Naval Argentina, Buenos Aires|-34.581|-58.376
N|AR|Prefectura Naval Argentina, Buenos Aires|-34.655|-58.386
N|PY|Base naval, San Cosme y Damián|-27.326|-56.323
N|PY|Armada Paraguaya, Mariano Roque Alonso|-25.188|-57.543
N|PY|Armada Paraguaya, Nanawa|-25.283|-57.705
N|UY|Base naval, La Paloma|-34.657|-54.143
G|AR|Gendarmería Nacional, Rosario|-32.995|-60.694
G|AR|Gendarmería Nacional, Lanús|-34.7|-58.392
G|AR|Gendarmería Nacional, Gualeguaychú|-33.056|-58.258
G|AR|Gendarmería Nacional, Pueblo Liebig|-32.145|-58.239
G|AR|Gendarmería Nacional, Presidencia Roque Sáenz Peña|-26.808|-60.449
G|AR|Gendarmería Nacional, General Mosconi|-22.602|-63.803
G|AR|Gendarmería Nacional, San Antonio (Misiones)|-26.056|-53.731
G|AR|Gendarmería Nacional, Bernardo de Irigoyen|-26.255|-53.644
G|AR|Gendarmería Nacional, Villa Ángela|-27.58|-60.715
G|AR|Gendarmería Nacional, Comandante Andresito|-25.602|-53.978
G|AR|Gendarmería Nacional, General Pacheco|-34.465|-58.626
G|AR|Gendarmería Nacional, San Pedro (Misiones)|-26.612|-53.746
G|AR|Gendarmería Nacional, Entre Ríos|-32.898|-58.553
G|AR|Gendarmería Nacional, Clorinda|-25.323|-57.704
G|AR|Gendarmería Nacional, Clorinda|-25.329|-57.735"""
AEROPUERTOS = """Foz do Iguaçu (BR)|-25.5931|-54.4910
Puerto Iguazú (AR)|-25.737|-54.474
Guaraní, Ciudad del Este (PY)|-25.456|-54.844
Pista de Itaipú|-25.4083|-54.6207
Asunción (PY)|-25.236|-57.516
Formosa|-26.214|-58.228
Resistencia|-27.448|-59.054
Corrientes|-27.446|-58.760
Posadas|-27.381|-55.970
Rosario|-32.901|-60.778
Aeroparque, Buenos Aires|-34.559|-58.415
Ezeiza|-34.817|-58.547
Carrasco, Montevideo|-34.832|-56.022
Corumbá (BR)|-19.013|-57.670
Cáceres (BR)|-16.044|-57.630
Ponta Porã (BR)|-22.550|-55.704
Pedro Juan Caballero (PY)|-22.641|-55.831"""
PUENTES = """Puente de la Amistad (PY–BR)|-25.5095|-54.5995
Puente Tancredo Neves (AR–BR)|-25.5886|-54.5615
Puente de la Integración (PY–BR)|-25.5887|-54.5918
Represa de Itaipú|-25.4086|-54.5886"""
# trazado de los ríos de la Triple Frontera, de los límites de OpenStreetMap: X=(lon+55)*1e4, Y=(-lat-25)*1e4
PARANA = "3775 7834,3668 7611,3648 7355,3576 7157,3422 6877,3418 6758,3503 6636,3592 6596,3686 6591,3966 6690,4156 6666,4188 6626,4019 6231,4065 5928,4061 5517,4055 5383,3991 5230,3982 4855,3824 4694,3801 4555,3955 4419,4136 3965,4454 3597"
IGUAZU = "4065 5928,4474 5881,4651 5985,4623 6174,4736 6287,4970 6148,5073 6181,5309 6367,5490 6575,5660 6974,5760 6893,5738 6688,5764 6595,5992 6439,6092 6287"
rio = lambda s: [XY(-25 - int(y) / 1e4, int(x) / 1e4 - 55) for x, y in (p.split() for p in s.split(','))]
puestos = []
for bloque, tf in ((TF, True), (RIO, False)):
    for l in bloque.splitlines():
        k, pais, nom, la, lo = l.split('|')
        x, y = XY(float(la), float(lo))
        puestos.append({'k': k, 'p': pais, 'n': nom, 'x': x, 'y': y, 'tf': tf})
lista = lambda s: [{'n': a, 'x': XY(float(b), float(c))[0], 'y': XY(float(b), float(c))[1]} for a, b, c in (l.split('|') for l in s.splitlines())]

# ---------- aeronaves: la última consulta del robot (colectores/aereo.py) ----------
aereo_robot = leer(W / 'aereo.json')
aviones = aereo_robot['ac']
pistas = leer(R / 'sitio/datos/pistas.json')['pistas']

# ---------- fronteras ----------
CHIPS = {'PJC-PP': [['cocaína'], ['cigarrillos'], ['electrónicos']], 'CBA-CS': [['marihuana']], 'PAR-YPE': [['marihuana']],
         'SDG-MN': [['cigarrillos'], ['marihuana', 1]], 'COR-QUI': [['cocaína'], ['pasta base'], ['aves silvestres']],
         'CAC-SMA': [['cocaína'], ['pasta base']], 'YAC-SM': [['cocaína'], ['aceite de soja'], ['trata de personas', 1]],
         'LQ-VIL': [['cocaína'], ['hoja de coca', 1]], 'BI-DC': [['cigarrillos'], ['cruce de personas', 1]]}
fronteras = []
for p in leer(R / 'sitio/datos/fronteras.json')['pasos']:
    x, y = XY(p['lat'], p['lon'])
    enlaces = [u for c in (p.get('contraste') or {}).values() for u in c.get('enlaces', [])]
    fronteras.append({'id': p['id'], 'n': p['nombre'], 'p': p['paises'], 'x': x, 'y': y, 'chips': CHIPS[p['id']], 'tipo': p['tipo'],
                      'texto': ' '.join(v for v in p['flujos'].values() if v), 'ok': bool(p.get('verificado')), 'urls': enlaces})

# ---------- flujos de SIWA (misma selección que sitio/flujos_siwa.py) ----------
CAJA, CERCA_KM, KM_U = (-36.5, -71.5, -15.0, -51.8), 40.0, 2.57
RIO_RE = re.compile(r"hidrov|r[ií]o paran[aá]|r[ií]o paraguay|lanchas|puerto de rosario|san lorenzo", re.I)


def segmentos(d):
    out, ant = [], None
    for cmd, x, y in re.findall(r'([ML])?\s*(-?[\d.]+),(-?[\d.]+)', d):
        p = (float(x), float(y))
        if cmd != 'M' and ant:
            out.append((ant, p))
        ant = p
    return out


SEGS = segmentos(MAPA['rio_parana']) + segmentos(MAPA['rio_paraguay'])


def km(x, y):
    mejor = 1e9
    for (ax, ay), (bx, by) in SEGS:
        if x < min(ax, bx) - 18 or x > max(ax, bx) + 18 or y < min(ay, by) - 18 or y > max(ay, by) + 18:
            continue
        dx, dy = bx - ax, by - ay
        L = dx * dx + dy * dy
        t = 0 if L == 0 else max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / L))
        mejor = min(mejor, ((x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2) ** 0.5)
    return mejor * KM_U


siwa = leer(R / 'sitio/datos/siwa/flujos_corredor.json')
FAM = {'cocaina': 'Narcotráfico', 'marihuana': 'Narcotráfico', 'sinteticos': 'Narcotráfico', 'opioides': 'Narcotráfico', 'precursores': 'Narcotráfico',
       'armas': 'Armas', 'contrabando': 'Contrabando', 'especies': 'Especies', 'minerales': 'Oro y minerales', 'migracion': 'Migración', 'trata': 'Trata'}
flujos = []
for arch, rutas in siwa['rutas'].items():
    for r in rutas:
        pts, cerca = [], False
        for w in r.get('waypoints') or []:
            lo, la = w[0], w[1]
            if not (CAJA[0] <= la <= CAJA[2] and CAJA[1] <= lo <= CAJA[3]):
                continue
            x, y = PROY['ax'] * lo + PROY['bx'], PROY['ay'] * la + PROY['by']
            pts.append([round(x, 1), round(y, 1), w[2]])
            cerca = cerca or km(x, y) <= CERCA_KM
        if pts and (cerca or RIO_RE.search(r.get('nombre', ''))):
            d = r.get('desde')
            flujos.append({'n': r['nombre'], 'f': FAM[arch], 'c': r.get('confianza', ''), 'desde': d, 'act': isinstance(d, int) and HOY.year - d <= 2,
                           'fuente': r.get('fuente', ''), 'pts': pts})

# ---------- hechos ----------
esc = leer(R / 'datos/publico/escaner.json')
ROT = {'pirateria': 'Piratería', 'decomiso': 'Decomiso', 'detencion': 'Detención', 'siniestro': 'Siniestro', 'estado': 'Operativo del Estado', 'regulatorio': 'Regulatorio'}
ORDEN = list(ROT)
FUERZAS_RE = (('SENAD', r'\bsenad\b'), ('Policía Federal (BR)', r'\bpf\b|pol[ií]cia federal'), ('Prefectura', r'prefectura'), ('Gendarmería', r'gendarm'),
              ('Policía', r'polic|\bpm\b|\bprf\b'))
hechos = []
for e in esc['eventos']:
    tipos = [t[0] for t in e['tipos'] if t[0] in ROT]
    if not tipos or not e.get('ubicacion'):
        continue
    t = sorted(tipos, key=ORDEN.index)[0]
    x, y = XY(*e['ubicacion'])
    hechos.append({'f': e['fecha'], 't': ROT[t], 'n': re.sub(r'\s+', ' ', e['titulo']).strip(), 'u': e['url'], 'l': (e.get('lugares') or ['sin lugar'])[0],
                   'z': e['zona'], 'm': len({m['dominio'] for m in e['medios']}), 'x': x, 'y': y, 'imp': bool(e.get('imprecisa')),
                   'fz': [n for n, rx in FUERZAS_RE if re.search(rx, e['titulo'], re.I)][:2],
                   'seg': any(k in ('decomiso', 'detencion', 'pirateria', 'siniestro', 'estado') for k in tipos)})
hechos.sort(key=lambda h: h['f'], reverse=True)

# ---------- cifras, con las reglas del sitio publicado ----------
dec = leer(R / 'datos/publico/decomisos-corredor.json')['hechos']
sin = leer(R / 'datos/publico/siniestros-corredor.json')['hechos']
ras = leer(R / 'datos/publico/rasff-corredor.json')['notificaciones']
curados = leer(R / 'sitio/datos/siniestros_curados.json')['hechos']
cifras = {
    'hechos7': sum(1 for h in hechos if h['f'] >= dias(7) and h['seg']),
    'decomisos30': sum(1 for h in dec if h['fecha'] >= dias(30)),
    'pasos': len(fronteras), 'pasosOk': sum(1 for p in fronteras if p['ok']),
    'rutas': len(flujos),
    'ras90': sum(1 for n in ras if n['fecha'] >= dias(90)),
    'sin30': sum(1 for h in sin if h['fecha'] >= dias(30)),
}

itaipu = next(r for r in leer(R / 'datos/publico/represas-ons.json')['represas'] if r['clave'] == 'ITAIPU')
ar = leer(R / 'datos/publico/nivel-rio-ar.json')['estaciones']
niveles = [{'n': s['nombre'], 'v': s['nivel_m'], 'var': s['var_cm'], 'f': s['fecha'], 'al': s['nivel_alerta'], 'ev': s['nivel_evacuacion'], 'serie': s['serie']}
           for n in ('Posadas', 'Corrientes', 'Santa Fe', 'Rosario') for s in ar if s['nombre'] == n]
py = leer(R / 'datos/publico/nivel-rio-py.json')['estaciones']
niveles_py = [{'n': s['estacion'], 'v': s['nivel'], 'var': s['variacion_24h'], 'f': s['fecha_lectura']} for s in py if s['estacion'] in ('Concepción', 'Asunción', 'Alberdi', 'Pilar', 'Ciudad del Este')]

# ---------- fotos: mismas reglas y mismos créditos que el sitio publicado, más las agregadas hoy ----------
SD = R / 'sitio/datos'
F_IMO, F_NOM = leer(SD / 'fotos_imo.json'), leer(SD / 'buques_verificados.json')
WIKI, CRED = leer(SD / 'wiki_fotos.json')['paginas'], leer(SD / 'fotos_credito.json')
NUEVAS = leer(Path(__file__).with_name('fotos_nuevas.json'))
ESPECIFICAS = {'GC-24 MANTILLA': 'Clase Halcón', 'GC-25 AZOPARDO': 'PNA Azopardo (GC-25)', 'ARA CDAD ZARATE': 'ARA Ciudad de Zárate (Q-61)', 'ALMIRANTE IRIZAR': 'ARA Almirante Irízar (Q-5)'}
POR_TIPO = [(range(30, 31), 'Barco pesquero'), (range(31, 33), 'Remolcador'), (range(36, 38), 'Yate'), (range(50, 55), 'Remolcador'), (range(56, 60), 'Remolcador'),
            (range(60, 70), 'Transbordador'), (range(70, 80), 'Buque de carga'), (range(80, 90), 'Petrolero')]
fotos = {}


def autor(a):
    a = ' '.join((a or '').split())
    if not a or 'nknown' in a:
        return 'autor no identificado'
    m = len(a) // 2
    if len(a) % 2 == 0 and m >= 3 and a[:m] == a[m:]:
        a = a[:m].strip()
    return (a.split('(')[0].strip() or a[:60]) if len(a) > 60 else a


def pagina_de(src):
    nombre = src.split('?')[0].split('/')
    f = nombre[-2] if '/thumb/' in src else nombre[-1]
    return 'https://commons.wikimedia.org/wiki/File:' + f


def foto(clave, src, quien, lic, pag=None, clase='exacta', nota=''):
    fotos[clave] = {'src': src, 'cred': '%s, %s, Wikimedia Commons' % (autor(quien), lic or 'licencia libre'), 'pag': pag or pagina_de(src), 'cl': clase, 'nota': nota}
    return clave


def de_wiki(titulo, clase, nota):
    w = WIKI.get(titulo)
    c = CRED.get(w['thumb']) if w and w.get('thumb') else None
    return foto('w:' + titulo, w['thumb'], c['autor'], c['licencia'], c['pagina'], clase, nota) if c else None


def foto_buque(b):
    n, imo = b['n'].upper(), b.get('imo')
    if imo and imo in F_IMO:
        v = F_IMO[imo]
        return foto('i:' + imo, v['thumb'], v.get('autor'), v.get('licencia'), v['pagina'], nota='Foto de este casco, verificada por número IMO %s.' % imo)
    if imo and imo in NUEVAS['imo']:
        src, q, lic = NUEVAS['imo'][imo]
        return foto('i:' + imo, src, q, lic, nota='Foto de este casco, verificada por número IMO %s.' % imo)
    if n in F_NOM and not imo:
        v = F_NOM[n]
        return foto('n:' + n, v['src'], v['autor'], v['licencia'], v['pagina'], 'nombre', 'Coincide por nombre, bandera y tipo. No transmite número IMO: no se puede verificar.')
    if n in ESPECIFICAS:
        k = de_wiki(ESPECIFICAS[n], 'nombre', 'Foto de la página de referencia de este buque o de su clase.')
        if k:
            return k
    if b['f']:
        # en el acercamiento del Estado sólo se ilustra lo que se puede atribuir a la fuerza correcta
        if n.startswith('GC') and b['b'] == 'AR':
            return de_wiki('Prefectura Naval Argentina', 'ilustrativa', 'Imagen ilustrativa de la fuerza. No es esta embarcación.')
        return None
    for rango, clave in POR_TIPO:
        if b['t'] is not None and b['t'] in rango:
            return de_wiki(clave, 'ilustrativa', 'Imagen ilustrativa del tipo declarado. No es este buque.')
    return None


for b in buques:
    k = foto_buque(b)
    if k:
        b['foto'] = k
for u in unidades:
    k = foto_buque(u)
    if k:
        u['foto'] = k
modelos = {}
for tipo, (nombre, (src, q, lic)) in NUEVAS['aviones'].items():
    modelos[tipo] = {'n': nombre, 'foto': foto('a:' + tipo, src, q, lic, clase='ilustrativa', nota='Imagen ilustrativa de la familia del modelo. No es esta aeronave.')}

datos = {
    'corte': vivo['hora_utc'], 'escaner': esc['obtenido'],
    'mapa': {'pais': [p['d'] for p in MAPA['paths_pais']], 'prov': [p['d'] for p in MAPA['paths_prov']], 'agua': AGUA['d'],
             'parana': MAPA['rio_parana'], 'paraguay': MAPA['rio_paraguay'], 'afl': [MAPA['rio_pilcomayo'], MAPA['rio_bermejo']],
             'poi': [[p['x'], p['y'], p['nombre']] for p in MAPA['poi']]},
    'tf': {'parana': rio(PARANA), 'iguazu': rio(IGUAZU), 'puentes': lista(PUENTES),
           'ciudades': [{'n': n, 'x': XY(la, lo)[0], 'y': XY(la, lo)[1], 'p': p} for n, la, lo, p in (('Ciudad del Este', -25.5169, -54.6169, 'Paraguay'), ('Foz do Iguaçu', -25.5304, -54.5831, 'Brasil'), ('Puerto Iguazú', -25.6108, -54.5764, 'Argentina'))]},
    'buques': buques, 'sinNombre': sin_nombre, 'tramos': [[t['tramo'], t['n']] for t in vivo['tramos']], 'unidades': unidades,
    'puestos': puestos, 'aeropuertos': lista(AEROPUERTOS),
    'aviones': aviones, 'aereo': {'hora': aereo_robot['hora_utc'], 'livianos': aereo_robot['n_livianas'], 'celdas': aereo_robot['celdas_ok']},
    'pistas': [XY(p['la'], p['lo']) + [p['p']] for p in pistas],
    'fronteras': fronteras, 'flujos': flujos, 'hechos': hechos, 'cifras': cifras,
    'itaipu': {k: itaipu[k] for k in ('hora_brasilia', 'cota_m', 'afluente_m3s', 'defluente_m3s', 'turbinada_m3s', 'vertida_m3s', 'serie_diaria')},
    'niveles': niveles, 'nivelesPy': niveles_py, 'curados': curados, 'fotos': fotos, 'modelos': modelos,
}
SALIDA.write_text(json.dumps(datos, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
import collections
print('KB', SALIDA.stat().st_size // 1024, '| corte', vivo['hora_utc'])
print('buques', len(buques), 'por antigüedad', dict(collections.Counter(b['e'] for b in buques)), 'sin nombre omitidos', sin_nombre)
print('unidades del Estado', len(unidades), [(u['n'], u['fz'], u['e']) for u in unidades])
print('puestos', len(puestos), 'cifras', cifras, 'hechos', len(hechos))
print('fotos', len(fotos), 'buques con imagen', sum(1 for b in buques if b.get('foto')), dict(collections.Counter(fotos[b['foto']]['cl'] for b in buques if b.get('foto'))))
print('unidades con imagen', [(u['n'], fotos[u['foto']]['cl'] if u.get('foto') else None) for u in unidades])
print('itaipú', datos['itaipu']['serie_diaria'][-1])
