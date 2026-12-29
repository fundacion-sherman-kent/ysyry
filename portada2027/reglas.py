"""Reglas de la casa aplicadas a los datos al armar: trato de usted, comillas altas,
léxico, leyendas de color al día y las Malvinas en los mapas. No cambia cifras ni hechos."""
import json, re
from pathlib import Path

A = Path(__file__).resolve().parent
TEXTO = [  # (patrón, reemplazo)
    ('«', '“'), ('»', '”'),
    (r'\btocá\b', 'toque'), (r'\bTocá\b', 'Toque'), (r'\bUsá\b', 'Use'), (r'\barrastrá para moverte\b', 'arrastre para moverse'),
    (r'\bsi conocés una, abrí\b', 'si conoce una, abra'), (r'\bsi conocés una, pedí\b', 'si conoce una, pida'),
    (r'\bSi sos titular\b', 'Si usted es titular'), (r'\by querés\b', 'y quiere'), (r'\bescribinos\b', 'escríbanos'),
    (r'\bo abrí un pedido\b', 'o abra un pedido'), (r'\bpodés\b', 'puede'), (r'\bcitá\b', 'cite'), (r'\btu elección\b', 'su elección'),
    (r'\(enlace verificado\)', '(enlace comprobado)'), (r'\(enlace sin verificar\)', '(enlace sin comprobar)'),
    (r'\bPor verificar\b', 'Por confirmar'), (r'\bpor verificar\b', 'por confirmar'), (r'\bPOR VERIFICAR\b', 'POR CONFIRMAR'),
    (r'\bsin verificar\b', 'sin confirmar'), (r'\bre-verificado\b', 'vuelto a cotejar'), (r'\bno verificad([oa]s?)\b', r'sin confirmar'),
    (r'\bFoto de este casco, verificada\b', 'Foto de este casco, cotejada'), (r'\bfoto verificada\b', 'foto del mismo casco'),
    (r'\bVerificada por\b', 'Cotejada por'), (r'\bverificados\b', 'confirmados'), (r'\bverificadas\b', 'cotejadas'),
    (r'\bverificado\b', 'confirmado'), (r'\bverificada\b', 'cotejada'), (r'\bverificar\b', 'confirmar'), (r'\bno verificable\b', 'no comprobable'),
    (r'\bRegla de verificación de la casa\b', 'Regla de confirmación de la Fundación'), (r'\bregla de la casa\b', 'regla de la Fundación'),
    (r'\bla casa\b', 'la Fundación'), (r'\bdocumentado\b', 'registrado'),
    (r'en naranja las registradas en los últimos 24 meses', 'en celeste las registradas en los últimos 24 meses'),
    (r'y naranja si hay un indicio a mirar', 'y celeste intenso si hay un indicio a mirar'), (r'\bEl punto naranja del\b', 'El punto del'),
]
TEXTO = [(re.compile(a), b) for a, b in TEXTO]
ENLACE = re.compile(r'(href="[^"]*"|https?://[^\s"<>]+)')  # las direcciones no se tocan
LEYENDA_VIEJA = re.compile(r'Los puntos de colores son embarcaciones con AIS:.*?(?=Las gotas|$)', re.S)
LEYENDA = ('Cada punto es una embarcación con AIS donde transmitió estar; el triángulo blanco es una unidad del Estado. '
           'El tipo y la bandera están en su ficha. ')

def _s(s):
    partes = ENLACE.split(s)
    for i in range(0, len(partes), 2):
        for p, r in TEXTO:
            partes[i] = p.sub(r, partes[i])
    s = ''.join(partes)
    return LEYENDA_VIEJA.sub(LEYENDA, s).replace('(naranja: en el cuarto inferior', '(celeste intenso: en el cuarto inferior')

def limpiar(o):
    if isinstance(o, dict): return {k: limpiar(v) for k, v in o.items()}
    if isinstance(o, list): return [limpiar(v) for v in o]
    return _s(o) if isinstance(o, str) else o

def depurar(estaciones):
    """Saca lecturas imposibles de las escalas que se comparan con una cota (un 0 o un 12 m entre
    valores de 4 m): más de 3 m fuera de la mediana de sus vecinas, o un salto aislado de 1,5 m
    respecto de la anterior y de la siguiente. El Río de la Plata tiene marea y no se toca."""
    from statistics import median
    fuera = []
    for e in estaciones:
        s = e.get('serie') or []
        if e.get('grupo') != 'parana' or e.get('rio') == 'RIODELAPLATA' or len(s) < 9:
            continue
        buenas = []
        for i, (f, v) in enumerate(s):
            ini = max(0, min(i - 5, len(s) - 11))
            (buenas if abs(v - median(x for _, x in s[ini:ini + 11])) <= 3 else fuera).append([f, v] if abs(v - median(x for _, x in s[ini:ini + 11])) <= 3 else (e['nombre'], f, v))
        limpias = []
        for i, (f, v) in enumerate(buenas):
            if 0 < i < len(buenas) - 1 and abs(v - buenas[i - 1][1]) > 1.5 and abs(v - buenas[i + 1][1]) > 1.5 and abs(buenas[i - 1][1] - buenas[i + 1][1]) < .5:
                fuera.append((e['nombre'], f, v))
            else:
                limpias.append([f, v])
        e['serie'] = limpias
    return fuera

def _anillos():
    """Contornos de la Argentina (Natural Earth, el mismo archivo que usa el explorador)."""
    return json.loads((A / 'fijos/argentina.json').read_text(encoding='utf-8'))

def _d(anillo, f):
    return 'M' + 'L'.join('%.1f %.1f' % f(lon, lat) for lon, lat in anillo) + 'Z'

def malvinas(proy):
    g = _anillos()
    islas = [r for r in g if all(-62 < lon < -57 and -53 < lat < -51 for lon, lat in r)]
    resto = [r for r in g if r not in islas]
    assert len(islas) == 2 and resto
    mapa = lambda lon, lat: (proy['ax'] * lon + proy['bx'], proy['ay'] * lat + proy['by'])
    lons = [p[0] for r in islas for p in r]; lats = [p[1] for r in islas for p in r]
    k = min(100 / (max(lons) - min(lons)) / .62, 50 / (max(lats) - min(lats)))  # coseno de 52° S
    ancho = (max(lons) - min(lons)) * .62 * k
    caja = lambda lon, lat: ((100 - ancho) / 2 + (lon - min(lons)) * .62 * k, (max(lats) - lat) * k)
    # la Argentina entera, con las islas en su lugar real: ubica el corredor sin recortar el país
    todos = [p for r in g for p in r]
    o, n = min(p[0] for p in todos), max(p[1] for p in todos)
    ky = 130 / (n - min(p[1] for p in todos)); kx = ky * .79  # coseno de 38° S
    pais = lambda lon, lat: ((lon - o) * kx, (n - lat) * ky)
    x0, y0 = pais(-61.8, -22.6); x1, y1 = pais(-54.2, -35.3)
    return {'argentina': ''.join(_d(r, pais) for r in g),
            'argentina_an': round((max(p[0] for p in todos) - o) * kx, 1),
            'corredor': [round(v, 1) for v in (x0, y0, x1 - x0, y1 - y0)],
            'malvinas': ''.join(_d(r, caja) for r in islas),
            'malvinas_geo': ''.join(_d(r, mapa) for r in islas),
            'arg_sur': ''.join(_d(r, mapa) for r in resto)}
