"""Cruza cada posición de las capturas con la hora en que el buque se vio de verdad.
Uso: python -I -X utf8 edades.py <carpeta del repositorio armado>   -> edades.json"""
import json, sys
from datetime import datetime
from pathlib import Path

A = Path(__file__).resolve().parent
ARM = Path(sys.argv[1]); W = Path(sys.argv[2])
sys.path.insert(0, str(ARM / 'sitio'))
import pulso, buques as reglas  # noqa: E402  (código del repositorio de la casa)

VIG = 120  # minutos: la misma ventana que usa la capa en vivo del sitio
S = json.loads((W / 'sitio.json').read_text(encoding='utf-8'))
crudos = json.loads((ARM / 'sitio' / 'datos' / 'marcos.json').read_text(encoding='utf-8'))
por_hora = {f['hora']: f['puntos'] for f in crudos}
t = lambda s: datetime.fromisoformat(s.replace('Z', '+00:00'))

edad, refs, visto, recientes = [], [], {}, []
for i, h in enumerate(S['horas']):
    pts = por_hora[h]
    ref = max(t(p['visto']) for p in pts if p.get('visto'))
    grupo = {}
    for p in pts:
        grupo.setdefault((round(p['x'], 1), round(p['y'], 1)), []).append(p)
    fila, frescos = [], []
    for e in S['marcos'][i]:
        cand = grupo[(e[1], e[2])]
        p = next((q for q in cand if q.get('nombre') == e[0]), None) or next((q for q in cand if not q.get('nombre')), None) or cand[0]
        cand.remove(p)
        m = round((ref - t(p['visto'])).total_seconds() / 60) if p.get('visto') else None
        fila.append(m)
        visto[e[0]] = p.get('visto')          # queda la de la captura más reciente en que aparece
        if m is not None and m <= VIG:
            frescos.append(p)
    edad.append(fila)
    refs.append(ref.strftime('%Y-%m-%dT%H:%M:%SZ'))
    recientes.append({'hora': h, 'puntos': frescos})

calc = pulso.calcular(recientes, reglas.es_estado, reglas.categoria_ais)
campos = ('serie', 'estado_serie', 'horas', 'mediana', 'distintos', 'en_movimiento', 'detenidos', 'sin_velocidad', 'tipos', 'banderas', 'capturas_con_datos', 'estado_distintos')
out = {'vig': VIG, 'edad': edad, 'ref': refs, 'visto': visto, 'pulso': {z: {k: m[k] for k in campos} for z, m in calc.items()}}
(W / 'edades.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
for i in (0, len(edad) - 1):
    print(S['horas'][i][11:16], 'total', len(edad[i]), 'recientes', sum(1 for m in edad[i] if m is not None and m <= VIG), 'del Estado recientes', sum(1 for e, m in zip(S['marcos'][i], edad[i]) if e[4] and m is not None and m <= VIG), 'ref', refs[i])
print({z: (v['mediana'], v['distintos']) for z, v in out['pulso'].items()})
