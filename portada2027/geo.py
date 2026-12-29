"""Cartografía del mapa → geo.json. No descarga nada.

Uso: python -I -X utf8 geo.py <copia-del-repo> <observatorio-fusk/datos/geo/adm1>

Fuentes: límites de geoBoundaries (CC BY 4.0); cauces del sitio (Natural Earth) y del agua ancha y las rutas
(© colaboradores de OpenStreetMap, ODbL); aeropuertos de OurAirports (dominio público). El Alto Paraná, el
Iguazú y el Apa se trazan sobre el límite internacional, que sigue el cauce."""
import json, math, re, sys
from pathlib import Path
from shapely.geometry import shape, box, LineString, Point, Polygon, MultiPolygon
from shapely.ops import unary_union, linemerge

A = Path(__file__).resolve().parent
ARM, W = Path(sys.argv[1]), Path(sys.argv[2]); ADM = A / 'fijos/adm1'
D = ARM / 'sitio' / 'datos'
leer = lambda p: json.loads(p.read_text(encoding='utf-8'))
M = leer(D / 'mapa_v10.json')
P = leer(D / 'proyeccion.json')
S = leer(W / 'sitio.json')
xy = lambda lon, lat: (round(P['ax'] * lon + P['bx'], 2), round(P['ay'] * lat + P['by'], 2))
CAJA = box(-72.5, -40.5, -43.5, -13.0)


def polis(g):
    if g.is_empty:
        return []
    return [g] if g.geom_type == 'Polygon' else [q for x in g.geoms for q in polis(x)] if hasattr(g, 'geoms') else []


def anillo_d(q, tol):
    q = q.simplify(tol)
    if q.is_empty or q.area < 0.002:
        return ''
    pts = [xy(*c[:2]) for c in q.exterior.coords]
    return 'M' + ' L'.join('%s,%s' % p for p in pts) + 'Z'


# ---------- países y provincias ----------
NOM = {'ASUNCION': 'Asunción', 'CONCEPCION': 'Concepción', 'GUAIRA': 'Guairá', 'CAAGUAZU': 'Caaguazú', 'CAAZAPA': 'Caazapá',
       'ITAPUA': 'Itapúa', 'PARAGUARI': 'Paraguarí', 'ALTO PARANA': 'Alto Paraná', 'NEEMBUCU': 'Ñeembucú', 'ÑEEMBUCU': 'Ñeembucú',
       'CANINDEYU': 'Canindeyú', 'BOQUERON': 'Boquerón', 'PTE. HAYES': 'Presidente Hayes', 'PRESIDENTE HAYES': 'Presidente Hayes',
       'Entre Rios': 'Entre Ríos', 'Cordoba': 'Córdoba', 'Neuquen': 'Neuquén', 'Rio Negro': 'Río Negro', 'Tucuman': 'Tucumán',
       'Rio Grande do Sul': 'Rio Grande do Sul', 'Paysandu': 'Paysandú', 'Rio Negro UY': 'Río Negro', 'San Jose': 'San José',
       'Tacuarembo': 'Tacuarembó', 'Potosi': 'Potosí', 'Pando': 'Pando'}


def nombre(n):
    n = n.strip()
    return NOM.get(n, NOM.get(n.upper(), n.title() if n.isupper() else n))


paises, provincias, unidos = {}, [], {}
for iso in ('ARG', 'PRY', 'BRA', 'URY', 'BOL', 'CHL'):
    f = ADM / (iso + '.geojson')
    if not f.exists():
        continue
    partes = []
    for x in leer(f)['features']:
        g = shape(x['geometry']).buffer(0)
        if not g.intersects(CAJA):
            continue
        g = g.intersection(CAJA)
        partes.append(g)
        d = ''.join(anillo_d(q, 0.012) for q in polis(g))
        if d and iso != 'CHL':
            rp = max(polis(g), key=lambda q: q.area).representative_point()
            provincias.append({'p': iso, 'n': nombre(x['properties']['shapeName']), 'd': d, 'x': xy(rp.x, rp.y)[0], 'y': xy(rp.x, rp.y)[1], 'a': round(g.area, 2)})
    u = unary_union(partes).buffer(0.004).buffer(-0.004)
    unidos[iso] = u
    paises[iso] = ''.join(anillo_d(q, 0.006) for q in polis(u))


# ---------- ríos ----------
def tramo_borde(iso, a, b, tol=0.002):
    """Recorre el borde del país entre los puntos a y b (lon, lat) por el camino más corto."""
    q = max(polis(unidos[iso]), key=lambda g: g.area)
    c = list(q.exterior.coords)[:-1]
    cerca = lambda p: min(range(len(c)), key=lambda i: (c[i][0] - p[0]) ** 2 + (c[i][1] - p[1]) ** 2)
    i, j = sorted((cerca(a), cerca(b)))
    uno, otro = c[i:j + 1], c[j:] + c[:i + 1]
    largo = lambda l: LineString(l).length
    l = uno if largo(uno) <= largo(otro) else otro
    if (l[0][0] - a[0]) ** 2 + (l[0][1] - a[1]) ** 2 > (l[-1][0] - a[0]) ** 2 + (l[-1][1] - a[1]) ** 2:
        l = l[::-1]
    return [list(xy(*p[:2])) for p in LineString(l).simplify(tol).coords]


def polilineas(d):
    out = []
    for sub in re.split(r'(?=M)', d):
        n = [float(v) for v in re.findall(r'-?\d+\.?\d*', sub)]
        pts = list(map(list, zip(n[0::2], n[1::2])))
        if len(pts) > 1:
            if out and math.dist(out[-1][-1], pts[0]) < 0.3:
                out[-1].extend(pts[1:])
            else:
                out.append(pts)
    return out


def unir(ls):
    """Une los pedazos contiguos de un cauce en líneas largas."""
    g = linemerge([LineString(l) for l in ls])
    return [[list(c) for c in q.coords] for q in ([g] if g.geom_type == 'LineString' else g.geoms)]


CONF = (-58.62, -27.29)      # confluencia Paraguay–Paraná
TF = (-54.592, -25.592)      # Triple Frontera
GUAIRA = (-54.29, -24.06)
corte_y = xy(*CONF)[1]
parana_bajo = []
OSM = polilineas((A / 'fijos/parana_osm.txt').read_text(encoding='utf-8'))
lat_de = lambda y: (y - P['by']) / P['ay']
for l in polilineas(M['rio_parana']):
    seg = [p for p in l if p[1] >= corte_y - 1.5]
    if len(seg) > 1:
        parana_bajo.append(seg)
rios = [
    {'n': 'Río Paraná', 'g': 1.0, 'l': unir(parana_bajo), 'entre': ''},
    {'n': 'Río Paraná', 'g': 1.0, 'l': unir([l for l in OSM if sum(lat_de(p[1]) for p in l) / len(l) < -26.0 or max(p[0] for p in l) < xy(-54.75, 0)[0]]), 'entre': 'Argentina | Paraguay'},
    {'n': 'Río Paraná', 'g': 0.9, 'l': [tramo_borde('PRY', TF, GUAIRA)], 'entre': 'Paraguay | Brasil'},
    {'n': 'Río Paraguay', 'g': 0.85, 'l': unir(polilineas(M['rio_paraguay'])), 'entre': ''},
    {'n': 'Río Pilcomayo', 'g': 0.45, 'l': polilineas(M['rio_pilcomayo']), 'entre': 'Argentina | Paraguay'},
    {'n': 'Río Bermejo', 'g': 0.45, 'l': polilineas(M['rio_bermejo']), 'entre': ''},
    {'n': 'Río Iguazú', 'g': 0.6, 'l': [tramo_borde('ARG', TF, (-54.08, -25.57))], 'entre': 'Argentina | Brasil'},
    {'n': 'Río Uruguay', 'g': 0.7, 'l': [tramo_borde('URY', (-58.42, -33.95), (-57.62, -30.2))], 'entre': 'Argentina | Uruguay'},
    {'n': 'Río Uruguay', 'g': 0.55, 'l': [tramo_borde('ARG', (-57.62, -30.2), (-53.83, -27.17))], 'entre': 'Argentina | Brasil'},
    {'n': 'Río Apa', 'g': 0.4, 'l': [tramo_borde('PRY', (-57.97, -22.09), (-56.52, -22.11))], 'entre': 'Paraguay | Brasil'},
]

# ---------- rutas (OpenStreetMap) y sus números ----------
rutas = []
for l in polilineas(M['rutas_reales']):
    s = LineString(l).simplify(0.12)
    rutas.append([[round(a, 2), round(b, 2)] for a, b in s.coords])
vert = [p for l in rutas for p in l]
# (número, país, latitud, longitud) de una localidad por la que pasa la ruta; solo se rotula si hay traza a < 15 km
NUMEROS = [('9', 'AR', -33.75, -59.72), ('11', 'AR', -29.15, -59.70), ('11', 'AR', -25.90, -57.95), ('12', 'AR', -30.74, -59.66), ('12', 'AR', -26.40, -54.66),
           ('14', 'AR', -31.38, -58.13), ('81', 'AR', -25.21, -59.86), ('16', 'AR', -26.79, -60.44), ('34', 'AR', -31.25, -61.50), ('PY01', 'PY', -26.67, -57.15),
           ('PY02', 'PY', -25.46, -56.02), ('PY05', 'PY', -22.96, -56.53), ('PY09', 'PY', -23.49, -58.79), ('BR-277', 'BR', -25.29, -54.09), ('BR-262', 'BR', -20.24, -56.38)]
numeros, fuera = [], []
for n, pais, la, lo in NUMEROS:
    obj = xy(lo, la)
    p = min(vert, key=lambda v: math.dist(v, obj))
    (numeros if math.dist(p, obj) <= 6 else fuera).append({'n': n, 'p': pais, 'x': p[0], 'y': p[1]})

# ---------- aeropuertos y ciudades ----------
aer = []
for q in S['pistas']:
    if q['t'] in ('medium_airport', 'large_airport'):
        aer.append({'n': q['n'], 'c': q['m'], 'p': q['p'], 'g': q['t'] == 'large_airport', 'x': q['xy'][0], 'y': q['xy'][1], 'id': q['id']})
for q in S['x']['aeropuertos']:
    if all(math.dist((q['x'], q['y']), (a['x'], a['y'])) > 3 for a in aer):
        aer.append({'n': q['n'], 'c': q['n'], 'p': '', 'g': 'Ezeiza' in q['n'] or 'Carrasco' in q['n'], 'x': q['x'], 'y': q['y']})

# nombre, latitud, longitud, prioridad (1 = capital o nodo principal)
CIUDADES = [('Buenos Aires', -34.6037, -58.3816, 1), ('Montevideo', -34.9011, -56.1645, 1), ('Asunción', -25.2800, -57.6344, 1),
            ('Rosario', -32.9468, -60.6393, 1), ('Corrientes', -27.4692, -58.8306, 2), ('Resistencia', -27.4514, -58.9867, 2), ('Formosa', -26.1775, -58.1781, 2),
            ('Posadas', -27.3671, -55.8961, 2), ('Encarnación', -27.3306, -55.8667, 3), ('Santa Fe', -31.6333, -60.7000, 2), ('Paraná', -31.7319, -60.5238, 3),
            ('Zárate', -34.0958, -59.0242, 3), ('San Lorenzo', -32.7450, -60.7339, 3), ('San Nicolás', -33.3358, -60.2252, 3), ('La Plata', -34.9214, -57.9545, 3),
            ('Colonia', -34.4626, -57.8400, 3), ('Nueva Palmira', -33.8703, -58.4117, 3), ('Concordia', -31.3929, -58.0209, 3), ('Paysandú', -32.3214, -58.0756, 3),
            ('Fray Bentos', -33.1165, -58.3107, 3), ('Reconquista', -29.1500, -59.6500, 3), ('Goya', -29.1400, -59.2626, 3), ('Pilar', -26.8690, -58.3000, 3),
            ('Clorinda', -25.2848, -57.7185, 3), ('Concepción', -23.4064, -57.4344, 2), ('Pedro Juan Caballero', -22.5472, -55.7333, 2), ('Saltos del Guairá', -24.0625, -54.3067, 3),
            ('Ciudad del Este', -25.5097, -54.6111, 2), ('Foz do Iguaçu', -25.5163, -54.5854, 2), ('Puerto Iguazú', -25.5991, -54.5736, 2), ('Corumbá', -19.0092, -57.6533, 2),
            ('Puerto Quijarro', -18.9970, -57.7750, 3), ('Porto Murtinho', -21.6989, -57.8825, 3), ('Cáceres', -16.0764, -57.6818, 3), ('Salta', -24.7821, -65.4232, 3),
            ('Yacuiba', -22.0164, -63.6775, 3), ('Salvador Mazza', -22.0500, -63.6900, 4), ('La Quiaca', -22.1050, -65.5964, 4), ('Bernardo de Irigoyen', -26.2550, -53.6450, 3),
            ('Paso de los Libres', -29.7125, -57.0877, 3), ('Uruguaiana', -29.7547, -57.0883, 4), ('Gualeguaychú', -33.0094, -58.5172, 4), ('Campana', -34.1687, -58.9591, 4),
            ('Córdoba', -31.4201, -64.1888, 3), ('Santiago del Estero', -27.7951, -64.2615, 4), ('Porto Alegre', -30.0346, -51.2177, 3), ('Cuiabá', -15.6014, -56.0979, 3), ('Campo Grande', -20.4697, -54.6201, 3)]
ciudades = [{'n': n, 'x': xy(lo, la)[0], 'y': xy(lo, la)[1], 'r': r} for n, la, lo, r in CIUDADES]

PUERTOS = [('Puerto de Buenos Aires', -34.5831, -58.3636, 1), ('Gran Rosario · San Lorenzo–San Martín', -32.7116, -60.7341, 1), ('Terminal Puerto Rosario', -32.9725, -60.6206, 3),
           ('Puerto de Zárate', -34.1174, -59.0652, 2), ('Puerto Nueva Palmira', -33.8857, -58.4183, 2), ('Puerto de Montevideo', -34.9020, -56.2130, 1),
           ('Puerto de Asunción', -25.2740, -57.6457, 2), ('Puerto de Villeta', -25.5977, -57.6035, 2), ('Puerto de Corumbá', -19.0006, -57.6508, 3), ('Porto Murtinho', -21.6981, -57.8836, 3)]
puertos = [{'n': n, 'x': xy(lo, la)[0], 'y': xy(lo, la)[1], 'r': r} for n, la, lo, r in PUERTOS]

# ---------- tramos de río sin señal AIS en las capturas ----------
ED = json.loads((W / 'edades.json').read_text(encoding='utf-8'))
pos = [(m[1], m[2]) for f, e in zip(S['marcos'], ED['edad']) for m, a in zip(f, e) if a is not None and a <= ED['vig']]   # sólo posiciones recientes
UMBRAL = 8.0    # unidades del mapa ≈ 20 km
rej = {}
for x, y in pos:
    rej.setdefault((int(x // UMBRAL), int(y // UMBRAL)), []).append((x, y))


def con_senal(p):
    cx, cy = int(p[0] // UMBRAL), int(p[1] // UMBRAL)
    return any(math.dist(p, q) <= UMBRAL for i in (-1, 0, 1) for j in (-1, 0, 1) for q in rej.get((cx + i, cy + j), ()))


def km(l):
    s = 0
    for a, b in zip(l, l[1:]):
        la = [(v[1] - P['by']) / P['ay'] for v in (a, b)]
        lo = [(v[0] - P['bx']) / P['ax'] for v in (a, b)]
        s += 111.32 * math.hypot(la[1] - la[0], (lo[1] - lo[0]) * math.cos(math.radians(sum(la) / 2)))
    return s


ciegos = []
for r in rios:
    if r['n'] not in ('Río Paraná', 'Río Paraguay', 'Río Uruguay', 'Río Iguazú'):
        continue
    for l in r['l']:
        g = LineString(l)
        n = max(2, int(g.length / 1.5))
        muestras = [list(g.interpolate(i / n, normalized=True).coords[0]) for i in range(n + 1)]
        run = []
        for p in muestras + [None]:
            if p is not None and not con_senal(p):
                run.append([round(p[0], 2), round(p[1], 2)])
                continue
            if len(run) > 1 and km(run) >= 40:
                ciegos.append({'r': r['n'], 'l': run, 'km': round(km(run)), 'entre': r['entre']})
            run = []

agua = leer(D / 'agua_osm.json')['d']
tf_caja = box(-55.2, -26.1, -54.0, -24.9)
tf_paises = {}
for iso, u in unidos.items():
    d = ''.join(anillo_d(q, 0.0006) for q in polis(u.intersection(tf_caja)))
    if d:
        tf_paises[iso] = d
geo = {'proy': P, 'tf_paises': tf_paises, 'paises': paises, 'provincias': provincias, 'rios': rios, 'rutas': rutas, 'numeros': numeros, 'aeropuertos': aer,
       'ciudades': ciudades, 'puertos': puertos, 'ciegos': ciegos, 'agua': agua, 'capturas': len(S['marcos'])}
(W / 'geo.json').write_text(json.dumps(geo, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print('geo.json', (W / 'geo.json').stat().st_size // 1024, 'KB | provincias', len(provincias), '| rutas', len(rutas), '| aeropuertos', len(aer))
print('números puestos', len(numeros), '| sin traza cercana:', [f['n'] for f in fuera])
for r in rios:
    print(r['n'], r['entre'], len(r['l']), 'líneas,', round(sum(km(l) for l in r['l'])), 'km')
for c in ciegos:
    print('sin señal', c['r'], c['entre'], c['km'], 'km', 'desde y', c['l'][0], 'hasta', c['l'][-1])
