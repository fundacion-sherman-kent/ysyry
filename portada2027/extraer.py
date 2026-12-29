"""Lee el sitio de Ysyry ya armado por su propio generador y saca de él todos los datos, sin recalcular nada.
Uso: python -I -X utf8 extraer.py <carpeta del sitio armado (con salida2/index.html y sitio/)> <datos.json de la portada> sitio.json"""
import base64, json, re, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

ARM, PORTADA, SALIDA = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
HTML = ARM / 'salida' / 'index.html'
texto = HTML.read_text(encoding='utf-8')
js = '\n'.join(re.findall(r'<script[^>]*>(.*?)</script>', texto, re.S))
dec = json.JSONDecoder()


def saca(n):
    for m in re.finditer(r'(?<![A-Za-z0-9_])%s\s*=\s*(?=[\[{])' % n, js):
        try:
            return dec.raw_decode(js, m.end())[0]
        except ValueError:
            pass
    raise SystemExit('No se encontró ' + n)


D, INFO, REF, FOTOS, ZT, CAT, AMARRES, horas = [saca(n) for n in ['D', 'INFO', 'REF', 'FOTOS', 'ZT', 'CAT', 'AMARRES', 'horas']]
for x in INFO:  # la misma decodificación que hace la página
    for k, v in list(x.items()):
        if isinstance(v, dict) and '$' in v:
            x[k] = REF[v['$']]
        elif isinstance(v, dict) and '$t' in v:
            x[k] = ' · '.join(REF[t] if isinstance(t, int) else t for t in v['$t'])
INFO = {x['id']: x for x in INFO}

JS = r"""() => {
const t = e => e ? e.textContent.replace(/\s+/g,' ').trim() : '';
const q = (s, r=document) => r.querySelector(s), qa = (s, r=document) => [...r.querySelectorAll(s)];
const tr = g => { const m = /translate\(([-\d.]+)[ ,]+([-\d.]+)\)(?:\s*rotate\(([-\d.]+))?/.exec(g.getAttribute('transform')||''); return m ? [+m[1], +m[2], m[3]===undefined?null:+m[3]] : null; };
const limpio = e => { const c = e.cloneNode(true); qa('svg,button,script', c).forEach(x=>x.remove());
  qa('*', c).forEach(x=>[...x.attributes].forEach(a=>{ if(!['href','open'].includes(a.name)) x.removeAttribute(a.name); })); return c.innerHTML.trim(); };
const svg = q('#svg-mapa');
const base = qa('path', svg).filter(p=>!p.closest('[data-i],.marco-hora,.pista,.foco-g,.etq-g,.gota,.clicable,symbol,defs'))
  .map(p=>[p.getAttribute('class')||'', p.getAttribute('stroke')||'', p.getAttribute('d')]);
const marcos = qa('.marco-hora', svg).map(m=>qa('.buque-g', m).map(g=>[g.dataset.i, ...tr(g), g.classList.contains('buque-estado')?1:0]));
const puntos = qa('[data-i]', svg).filter(g=>!g.closest('.marco-hora') && !g.classList.contains('amar')).map(g=>({i:g.dataset.i, cls:g.getAttribute('class')||'', fam:g.dataset.familia||'',
  p: tr(g), d: g.tagName==='path' ? [g.getAttribute('d')] : qa('path', g).map(p=>p.getAttribute('d')), c: (()=>{const c=q('circle',g); return c&&c.hasAttribute('cx') ? [+c.getAttribute('cx'), +c.getAttribute('cy'), +c.getAttribute('r')] : null;})()}));
const focos = qa('.foco', svg).map(c=>{const g=c.closest('.foco-g')||c, p=tr(g)||[0,0]; return [p[0]+(+c.getAttribute('cx')||0), p[1]+(+c.getAttribute('cy')||0), c.classList.contains('foco-alto')?1:0];});
const pistas = qa('.pista', svg).map(g=>({xy:tr(g), ...g.dataset}));
const etiquetas = qa('.etq-g', svg).map(g=>{const c=q('.etq-ancla',g); return {t:t(q('foreignObject',g)), x:+c.getAttribute('cx'), y:+c.getAttribute('cy'), fam:g.dataset.familia, pri:+g.dataset.prioridad||9};});
const filas = (tabla) => qa('tbody tr', tabla).map(r=>[...r.cells].map(c=>({t:t(c), h:limpio(c)})));
const sec = id => q('#'+id);
const h2 = txt => qa('h2').find(h=>t(h).startsWith(txt)).parentElement;
const hero = q('h1').parentElement;
return {
 base, marcos, puntos, focos, pistas, etiquetas,
 hero: {sobre: t(q('.hero .et')), titulo: t(q('h1')), estados: t(q('.hero .estados')), parrafos: qa('.hero p:not(.et):not(.estados)').map(t),
        cifras: qa('.metricas .metrica').map(m=>[t(q('.n',m)), t(q('.k',m))])},
 kpis: qa('.seg-grid .sc').map(b=>({n:t(q('.sn',b)), k:t(q('.sk',b)), v:t(q('.sv',b)), act:b.dataset.act||''})),
 ultimo: qa('.lu').map(b=>({i:b.dataset.i, f:t(q('.lu-f',b)), tipo:t(q('.lu-t',b)), x:t(q('.lu-x b',b)), cant:t(q('.lu-x',b)).slice(t(q('.lu-x b',b)).length).replace(/^ · /,''), l:t(q('.lu-l',b)), e:t(q('.lu-e',b))})),
 seg_sub: t(q('.seg-hoy .sub')),
 pulso_sub: q('.sub', h2('Pulso por zona')).innerHTML,
 pulso_tabla: filas(q('table', h2('Pulso por zona'))),
 indicios_sub: q('.sub', sec('indicios-zonas')).innerHTML,
 indicios: qa('#indicios-zonas details.lz').map(z=>({zona:t(q('.lz-n',z)), desc:t(q('.lz-d',z)), items: qa('article.ic',z).map(a=>({
    tipo:t(q('.ic-tipo',a)), nivel:a.dataset.nivel, rot:t(q('.ev',a)), titulo:t(q('h4',a)), resumen:t(q('.ic-t',a)),
    detalle: q('details.ic-d',a) ? limpio(q('details.ic-d',a)).replace(/^<summary>.*?<\/summary>/,'') : '' }))})),
 calados: qa('.gcal .cal').map(c=>({rio:t(q('.ct',c)), tramo:t(q('h4',c)), valor:t(q('.cv',c)), notas:qa('.cp',c).map(t)})),
 calados_sub: q('.sub', h2('Calados')).innerHTML,
 calados_tabla: filas(q('table', sec('calados'))), calados_cab: qa('thead th', sec('calados')).map(t),
 calados_nota: q('.sub', sec('calados')).innerHTML,
 flujos_sub: q('.sub', sec('flujos-siwa')).innerHTML, flujos_tabla: filas(q('table', sec('flujos-siwa'))),
 flujos_resto: qa(':scope > p:not(.sub)', sec('flujos-siwa')).map(limpio),
 escaner_sub: q('.sub', sec('escaner')).innerHTML, escaner: filas(q('table', sec('escaner'))), escaner_cab: qa('thead th', sec('escaner')).map(t),
 actores_sub: q('.sub', sec('actores')).innerHTML,
 actores: (()=>{const g=[]; [...sec('actores').children].forEach(e=>{ if(e.tagName==='H3') g.push({grupo:t(e), items:[]});
    else if(e.matches('details.actor') && g.length){ const s=q('summary',e); const c=e.cloneNode(true); q('summary',c).remove();
      g[g.length-1].items.push({n:t(q('b',s)), zonas:t(q('span',s)), h:limpio(c)}); }}); return g;})(),
 operadores: filas(q('table', sec('actores'))),
 fuentes_sub: q('.sub', sec('fuentes-vivas')).innerHTML, fuentes: filas(q('table', sec('fuentes-vivas'))),
 femonoe: limpio(sec('alertas-femonoe')).replace(/^<h2>.*?<\/h2>/,''),
 preguntas: filas(q('table', sec('prospectiva'))), preguntas_resto: [...sec('prospectiva').children].filter(e=>!['H2'].includes(e.tagName) && !e.querySelector('table') && e.tagName!=='TABLE').map(limpio),
 metodo: limpio(sec('metodo')).replace(/^<h2>.*?<\/h2>/,''),
 pie: q('footer') ? limpio(q('footer')) : '',
 restr_nota: t(q('#calados h2'))
};}"""

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    pg = b.new_page(viewport={'width': 1366, 'height': 900})
    pg.route(re.compile(r'^https?:'), lambda r: r.abort())  # sin red: que armar la página no cuente como visita en la medición
    pg.goto(HTML.resolve().as_uri())
    pg.wait_for_timeout(3500)
    S = pg.evaluate(JS)
    b.close()

# fotos: las que el propio sitio sirve desde su carpeta, incrustadas
mime = {'.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml'}


def uri(ruta):
    ruta = Path(ruta)
    return 'data:%s;base64,%s' % (mime[ruta.suffix.lower()], base64.b64encode(ruta.read_bytes()).decode())


usadas = {}


def con_foto(info):
    f = info.get('foto')
    if not f or f.get('src') not in FOTOS:
        return None
    clave = FOTOS[f['src']]
    usadas[clave] = uri(HTML.parent / clave)
    return {'s': clave, 'cred': f.get('credito') or 'Foto: Wikipedia', 'pag': f.get('pagina'), 'nota': f.get('nota') or '',
            'ilus': (f.get('credito') or '').startswith('Imagen ilustrativa') or bool(f.get('generica'))}


# buques: una ficha por nombre (la de la captura más reciente en que aparece)
buques = {}
for hi, m in enumerate(S['marcos']):
    for bid, x, y, rot, est in m:
        inf = INFO[bid]
        nombre = inf['titulo']
        k = nombre if nombre != '(sin nombre transmitido)' else bid
        buques[k] = {'n': nombre, 'x': x, 'y': y, 'r': rot, 'e': est, 'h': hi, 'tipo': inf['tipo'], 'fuente': inf['fuente'],
                     'cat': inf['categoria'], 'foto': con_foto(inf)}
marcos = [[[INFO[bid]['titulo'] if INFO[bid]['titulo'] != '(sin nombre transmitido)' else bid, x, y, rot, est]
           for bid, x, y, rot, est in m] for m in S.pop('marcos')]

puntos = []
for pt in S.pop('puntos'):
    inf = INFO.get(pt['i'])
    if not inf:
        continue
    pt['info'] = {k: inf.get(k) for k in ('titulo', 'categoria', 'tipo', 'fuente', 'clase', 'coord', 'ctx')}
    pt['info']['foto'] = con_foto(inf)
    for k in ('ctx_t', 'ctx_f'):
        if inf.get(k):
            pt['info'][k] = inf[k]
    puntos.append(pt)

# pulso por zona, con el mismo módulo del sitio
sys.path.insert(0, str(ARM / 'sitio'))
import pulso, buques as reglas  # noqa: E402  (código del repositorio de la casa)
crudos = json.loads((ARM / 'sitio' / 'datos' / 'marcos.json').read_text(encoding='utf-8'))
calc = pulso.calcular(crudos, reglas.es_estado, reglas.categoria_ais)
ZONAS = [{'id': z['id'], 'nombre': z['nombre'], 'desc': z['desc'], 'x': z['x'], 'y': z['y'], 'w': z['w']} for z in ZT]
pz = {}
for z, m in calc.items():
    pz[z] = {k: m[k] for k in ('serie', 'estado_serie', 'horas', 'mediana', 'distintos', 'en_movimiento', 'detenidos', 'sin_velocidad', 'tipos', 'banderas', 'capturas_con_datos', 'estado_distintos')}

proy = json.loads((ARM / 'sitio' / 'datos' / 'proyeccion.json').read_text(encoding='utf-8'))
amarres = [[a[0], a[1], round(proy['ax'] * a[2] + proy['bx'], 1), round(proy['ay'] * a[3] + proy['by'], 1), a[2], a[3]] for a in AMARRES]

sat = {n: uri(HTML.parent / 'satelite' / (n + '.jpg')) for n in ('goes', 'viirs') if (HTML.parent / 'satelite' / (n + '.jpg')).exists()}
satinfo = json.loads((ARM / 'sitio' / 'datos' / 'satelite' / 'satelite.json').read_text(encoding='utf-8'))

# lo que la portada de prueba agrega sobre el sitio (puestos, aeronaves, Triple Frontera, pasos, identidades)
C = json.loads(PORTADA.read_text(encoding='utf-8'))
ident = {b['n']: {k: b.get(k) for k in ('imo', 'cs', 'largo', 'calado', 'eta', 'm', 'b', 'c', 'v', 'd', 's')} for b in C['buques']}
for k, v in buques.items():
    v['id'] = ident.get(v['n'])
    # si la ficha del sitio no trae foto propia, se usa la verificada por IMO que se sumó para la portada
    cb = next((b for b in C['buques'] if b['n'] == v['n'] and b.get('foto')), None)
    if cb:
        f = C['fotos'].get(cb['foto'])
        if f and f['cl'] == 'exacta' and (not v['foto'] or v['foto']['ilus']):
            v['foto'] = {'s': f['src'], 'cred': f['cred'], 'pag': f['pag'], 'nota': f.get('nota', ''), 'ilus': False}

extra = {k: C[k] for k in ('puestos', 'aviones', 'aereo', 'modelos', 'aeropuertos', 'tf', 'itaipu', 'fronteras', 'flujos', 'unidades', 'nivelesPy', 'curados', 'corte', 'hechos') if k in C}
extra['fotos_av'] = {k: v for k, v in C['fotos'].items() if k.startswith('a:')}
extra['mapa_tf'] = C['mapa']

S.update({'D': D, 'zonas': ZONAS, 'pulso': pz, 'cat': CAT, 'horas': horas, 'buques': buques, 'marcos': marcos, 'puntos': puntos,
          'amarres': amarres, 'fotos': usadas, 'sat': sat, 'satinfo': satinfo, 'x': extra})
SALIDA.write_text(json.dumps(S, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print('sitio.json', SALIDA.stat().st_size // 1024, 'KB')
print('buques', len(buques), 'del Estado', sum(v['e'] for v in buques.values()), '| en última captura', len(marcos[-1]), '| puntos', len(puntos), '| amarres', len(amarres), '| fotos locales', len(usadas), '| pistas', len(S['pistas']), '| base', len(S['base']))
print({k: len(S[k]) for k in ('kpis', 'ultimo', 'pulso_tabla', 'indicios', 'calados', 'calados_tabla', 'flujos_tabla', 'escaner', 'actores', 'operadores', 'fuentes', 'preguntas', 'etiquetas')})
print('indicios', sum(len(z['items']) for z in S['indicios']), '| actores', sum(len(g['items']) for g in S['actores']), '| hero', S['hero']['cifras'])
