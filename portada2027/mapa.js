/* ---------- cartografía y mapa en lienzo ---------- */
const G = S.geo;
const COLOR_TIPO = {'carga': '#F9F9F7', 'tanque': '#BA66EC', 'pesca/remolque': '#8C00E0', 'servicio portuario': '#C6C6C5', 'pasajeros': '#667B89'};
const colorBuque = b => (b && COLOR_TIPO[b.p.tipoAis]) || '#606060';
const COLOR_EST = {'est-represa': '#667B89', 'est-bajo': '#FB6500', 'est-alto': '#F9F9F7', 'est-cerca': '#BA66EC', 'est-regulada': '#C6C6C5', 'est-vencida': 'transparent'};
const colorEst = cls => COLOR_EST[cls.split(' ').find(c => c in COLOR_EST)] || '#BA66EC';
const COLOR_AM = {puerto: '#FB6500', marina: '#BA66EC'};
const TIERRA = {ARG: '#00233B', PRY: '#00233Bcc', BRA: '#00233B99', URY: '#00233Be6', BOL: '#00233Bb3', CHL: '#00233B66'};
const AGUA = '#00233B';

const PRESETS = [['todo', 'Panorama'], ['grises', 'Zonas grises'], ['seguridad', 'Seguridad'], ['estado', 'Fuerzas del Estado'], ['aereo', 'Vuelos y pistas'], ['comercio', 'Puertos y muelles'], ['fronteras', 'Fronteras'], ['flujos', 'Flujos ilícitos'], ['rio', 'Río y nivel']];
const BASE_CAPAS = ['rutas', 'provincias', 'ciudades'];
const CAPAS_DE = {
  todo: [...BASE_CAPAS, 'buques', 'estado', 'aviones', 'aeropuertos', 'puertos', 'grises', 'pasos', 'eventos'],
  grises: [...BASE_CAPAS, 'grises', 'pasos', 'eventos', 'puestos'],
  seguridad: [...BASE_CAPAS, 'grises', 'estado', 'puestos', 'eventos', 'pasos', 'riesgo'],
  estado: ['provincias', 'ciudades', 'estado', 'puestos'],
  aereo: [...BASE_CAPAS, 'aviones', 'aeropuertos', 'pistas'],
  comercio: [...BASE_CAPAS, 'buques', 'puertos', 'amarres', 'boyas'],
  fronteras: [...BASE_CAPAS, 'pasos', 'puestos', 'grises'],
  flujos: ['provincias', 'ciudades', 'flujos', 'puertos'],
  rio: ['provincias', 'ciudades', 'estaciones', 'focos', 'eventos', 'puertos']
};
const CAPAS = [['buques', 'Embarcaciones'], ['estado', 'Fuerzas del Estado'], ['viejas', 'Posiciones viejas'], ['aviones', 'Vuelos'], ['aeropuertos', 'Aeropuertos'], ['pistas', 'Pistas menores'], ['rutas', 'Rutas'], ['puertos', 'Puertos'], ['amarres', 'Muelles y amarres'],
  ['grises', 'Zonas grises'], ['pasos', 'Pasos de frontera'], ['eventos', 'Hechos'], ['puestos', 'Puestos en tierra'], ['flujos', 'Flujos ilícitos'], ['estaciones', 'Nivel del río'], ['focos', 'Focos de calor'], ['boyas', 'Pulso por zona'], ['riesgo', 'Riesgos'], ['provincias', 'Provincias'], ['ciudades', 'Nombres']];

/* símbolos de la leyenda, con la misma forma que en el mapa */
const sim = d => `<svg viewBox="-9 -9 18 18" width="18" height="18">${d}</svg>`;
const LEYENDA = [
  ['Navegación', [[sim('<path d="M0 -7L5 6 0 3 -5 6Z" fill="#F9F9F7"/>'), 'Buque de carga'], [sim('<path d="M0 -7L5 6 0 3 -5 6Z" fill="#BA66EC"/>'), 'Tanque'], [sim('<path d="M0 -7L5 6 0 3 -5 6Z" fill="#8C00E0"/>'), 'Pesca o remolque'], [sim('<path d="M0 -7L5 6 0 3 -5 6Z" fill="#667B89"/>'), 'Pasajeros'], [sim('<path d="M0 -7L5 6 0 3 -5 6Z" fill="#606060"/>'), 'Otro o sin dato'], [sim('<circle r="5" fill="none" stroke="#667B89" stroke-width="2"/>'), 'Posición vieja (más de 2 h)'], [sim('<path d="M0 -8L7 6H-7Z" fill="#FFFFFF" stroke="#667B89" stroke-width="1.5"/>'), 'Fuerza del Estado'], [sim('<circle r="7" fill="#FB6500"/><path d="M0 -4V4M-4 1Q0 6 4 1M-2 -2H2" stroke="#00121E" fill="none" stroke-width="1.3"/>'), 'Puerto']]],
  ['Aire', [[sim('<circle r="8" fill="#FB6500"/><path d="M0 -6L1.2 -1.5 6 1V2.4L1.2 1 1 4 3 5.5V6.5L0 5.6-3 6.5V5.5L-1 4-1.2 1-6 2.4V1L-1.2-1.5Z" fill="#00121E"/>'), 'Avión en vuelo'], [sim('<rect x="-7" y="-7" width="14" height="14" rx="3" fill="#667B89"/><path d="M0 -5L1 -1 5 1V2L1 1 1 3.500 2.500 4.500V5L0 4.400-2.500 5V4.500L-1 3.500-1 1-5 2V1L-1-1Z" fill="#fff"/>'), 'Aeropuerto'], [sim('<path d="M-5 5L5 -5" stroke="#FB6500" stroke-width="2.5"/>'), 'Pista menor']]],
  ['Tierra', [[sim('<path d="M-9 0H9" stroke="#667B89" stroke-width="2.5"/>'), 'Ruta (con su número)'], [sim('<rect x="-4.5" y="-4.5" width="9" height="9" transform="rotate(45)" fill="#fff" stroke="#667B89" stroke-width="1.5"/>'), 'Puesto de control'], [sim('<path d="M0 -7L7 0 0 7-7 0Z" fill="#8C00E0" stroke="#fff"/>'), 'Paso de frontera'], [sim('<circle r="5" fill="#FB6500" stroke="#fff"/>'), 'Hecho detectado']]],
  ['Zonas grises', [[sim('<rect x="-8" y="-6" width="16" height="12" fill="rgba(198,198,197,.25)" stroke="#C6C6C5" stroke-dasharray="3 2"/>'), 'Presencia criminal atribuida'], [sim('<circle r="8" fill="rgba(186,102,236,.25)" stroke="#BA66EC1F" stroke-dasharray="3 2"/>'), 'Cruce con flujos informados'], [sim('<path d="M-9 0H9" stroke="#C6C6C5" stroke-width="9"/><path d="M-9 0H9" stroke="#00121E" stroke-width="6"/><path d="M-9 0H9" stroke="#667B89" stroke-width="2.6" stroke-dasharray="5 4"/>'), 'Río sin señal de buques']]]
];
const leyendaHtml = () => LEYENDA.map(([t, l]) => `<div class="ley-g">${t}</div>${l.map(([s, x]) => `<div class="ley">${s}<span>${x}</span></div>`).join('')}`).join('');

/* geometría → Path2D, una sola vez */
const linea2d = pts => { const p = new Path2D(); pts.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); return p; };
const PAISES = Object.entries(G.paises).map(([iso, d]) => ({iso, p: new Path2D(d)}));
const PROVS = G.provincias.map(q => Object.assign(q, {path: new Path2D(q.d)}));
const TFP = Object.entries(G.tf_paises || {}).map(([iso, d]) => ({iso, p: new Path2D(d)}));
const AGUAP = new Path2D(G.agua);
const RUTASP = new Path2D(); G.rutas.forEach(l => l.forEach(([x, y], i) => i ? RUTASP.lineTo(x, y) : RUTASP.moveTo(x, y)));
const RIOS = G.rios.map(r => Object.assign(r, {path: r.l.map(linea2d)}));
const CAUCES = [];
RIOS.forEach(r => { if (!/Paraná|Paraguay|Uruguay|Iguazú/.test(r.n)) return; r.l.forEach(l => { if (l.length < 8) return; const alOeste = r.n === 'Río Iguazú', a = l[0], z = l[l.length - 1], pts = (alOeste ? z[0] > a[0] : z[1] < a[1]) ? [...l].reverse() : l; const acum = [0]; for (let i = 1; i < pts.length; i++) acum.push(acum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); CAUCES.push({pts, acum, L: acum[acum.length - 1]}); }); });
const enCauce = (c, s) => { let a = 0, b = c.acum.length - 1; while (b - a > 1) { const m = (a + b) >> 1; c.acum[m] > s ? b = m : a = m; } const t = (s - c.acum[a]) / ((c.acum[b] - c.acum[a]) || 1); return [c.pts[a][0] + (c.pts[b][0] - c.pts[a][0]) * t, c.pts[a][1] + (c.pts[b][1] - c.pts[a][1]) * t]; };

const CIEGO = new Set(); G.ciegos.forEach(c => c.l.forEach(([x, y]) => { for (const i of [-2, 0, 2]) for (const j of [-2, 0, 2]) CIEGO.add(((x + i) >> 2) + ',' + ((y + j) >> 2)); }));
const sinSenal = (x, y) => CIEGO.has((x >> 2) + ',' + (y >> 2));
const PR = G.proy, XY = (lat, lon) => [PR.ax * lon + PR.bx, PR.ay * lat + PR.by];
const latlon = (x, y) => [(y - PR.by) / PR.ay, (x - PR.bx) / PR.ax];
const UKM = 2.57; // km por unidad del mapa, aproximado a esta latitud

/* nombres de ríos: dónde va cada rótulo */
const ROTULOS_RIO = [['Río Paraná', 0, -30.4, -59.7, 0], ['Río Paraná', 0, -33.3, -60.2, 2.4], ['Río Paraná', 1, -27.45, -56.9, 0], ['Río Paraná', 2, -24.6, -54.35, 1.6], ['Río Paraguay', 3, -20.6, -57.9, 0], ['Río Paraguay', 3, -24.0, -57.3, 0], ['Río Paraguay', 3, -26.5, -58.2, 1.7],
  ['Río Pilcomayo', 4, -23.9, -60.1, 0], ['Río Bermejo', 5, -25.3, -60.4, 0], ['Río Iguazú', 6, -25.62, -54.42, 5], ['Río Uruguay', 7, -31.7, -58.05, 0], ['Río Uruguay', 8, -28.9, -56.2, 0], ['Río Apa', 9, -22.15, -57.2, 2.2]].map(([n, i, la, lo, kmin]) => {
  const obj = XY(la, lo); let mejor = null;
  (RIOS[i] ? RIOS[i].l : []).forEach(l => l.forEach((p, j) => { const d = Math.hypot(p[0] - obj[0], p[1] - obj[1]); if (!mejor || d < mejor.d) mejor = {d, l, j}; }));
  if (!mejor || mejor.d > 25) return null;
  const a = mejor.l[Math.max(0, mejor.j - 6)], z = mejor.l[Math.min(mejor.l.length - 1, mejor.j + 6)], p = mejor.l[mejor.j];
  let ang = Math.atan2(z[1] - a[1], z[0] - a[0]); if (ang > Math.PI / 2) ang -= Math.PI; if (ang < -Math.PI / 2) ang += Math.PI;
  return {n, x: p[0], y: p[1], ang, kmin, entre: RIOS[i].entre.replace('|', '·')};
}).filter(Boolean);
const ROTULOS_PAIS = [['ARGENTINA', -30.4, -62.9], ['PARAGUAY', -22.4, -59.9], ['BRASIL', -20.9, -53.9], ['URUGUAY', -32.7, -55.9], ['BOLIVIA', -19.4, -62.2], ['CHILE', -27.5, -70.2]];
const ROTULOS_AGUA = [['RÍO DE LA PLATA', -35.65, -56.2], ['OCÉANO ATLÁNTICO', -36.6, -54.2]];

/* ---------- conocimiento: qué hay alrededor, por zona y en la vista ---------- */
const HECHOS = X.hechos.filter(h => h.x != null);
const distRio = (x, y) => { let m = 1e9; for (const c of CAUCES) for (let i = 0; i < c.pts.length; i += 3) { const d = Math.hypot(c.pts[i][0] - x, c.pts[i][1] - y); if (d < m) m = d; } return m; };
const zonaDe = (x, y) => { const [la, lo] = latlon(x, y); return la < -33.7 ? 'z1' : la < -32 ? 'z2' : la < -27.6 ? 'z3' : lo > -57.2 ? 'z4' : 'z5'; };
function cercanos(x, y, km = 30) {
  const r = km / UKM, c = (l, f) => l.filter(q => { const [a, b] = f(q); return Math.hypot(a - x, b - y) <= r; }).length;
  return [['embarcaciones con posición reciente', c(recientes(), m => [m[1], m[2]])], ['puestos de control', c(X.puestos, q => [q.x, q.y])], ['pasos de frontera', c(X.fronteras, q => [q.x, q.y])], ['aeropuertos', c(G.aeropuertos, q => [q.x, q.y])], ['pistas menores', c(S.pistas, q => [q.xy[0], q.xy[1]])], ['hechos detectados', c(HECHOS, q => [q.x, q.y])]];
}
const alrededor = (x, y, km = 30) => `<h4 class="al-t">A menos de ${km} km</h4><div class="al-g">${cercanos(x, y, km).map(([t, n]) => `<div><b class="num">${n}</b><span>${t}</span></div>`).join('')}</div>`;

let LECTURAS = null;
function lecturas() {
  if (LECTURAS) return LECTURAS;
  const L = {}; S.zonas.forEach(z => L[z.id] = {z, buques: 0, estado: 0, hechos: 0, decomisos: 0, puestos: 0, pasos: 0, aeropuertos: 0, pistas: 0, puertos: 0, ciego: 0, ultimos: []});
  const cerca = new Map(), enFranja = (x, y) => { const k = (x >> 2) + ',' + (y >> 2); if (!cerca.has(k)) cerca.set(k, distRio(x, y) <= 200 / UKM); return cerca.get(k); };
  const sumar = (x, y, campo, n = 1) => { if (enFranja(x, y)) L[zonaDe(x, y)][campo] += n; };
  recientes().forEach(m => { sumar(m[1], m[2], 'buques'); if (m[4]) sumar(m[1], m[2], 'estado'); });
  HECHOS.forEach(h => { const l = L[h.z] || L[zonaDe(h.x, h.y)]; l.hechos++; if (h.t === 'Decomiso') l.decomisos++; if (l.ultimos.length < 3) l.ultimos.push(h); });
  X.puestos.forEach(q => sumar(q.x, q.y, 'puestos')); X.fronteras.forEach(q => sumar(q.x, q.y, 'pasos'));
  G.aeropuertos.forEach(q => sumar(q.x, q.y, 'aeropuertos')); S.pistas.forEach(q => sumar(q.xy[0], q.xy[1], 'pistas')); G.puertos.forEach(q => sumar(q.x, q.y, 'puertos'));
  G.ciegos.filter(c => c.r !== 'Río Uruguay').forEach(c => { const m = c.l[c.l.length >> 1]; L[zonaDe(m[0], m[1])].ciego += c.km; });
  return LECTURAS = S.zonas.map(z => L[z.id]);
}

function fichaCiego(c) {
  const m = c.l[c.l.length >> 1];
  ficha({sinFoto: true, icono: 'barco', categoria: 'Zona gris · río sin señal de buques', titulo: `${c.r}: ${nf(c.km)} km sin señal`, datos: [['Límite', c.entre ? c.entre.replace('|', 'y') : 'dentro de un mismo país'], ['Capturas revisadas', G.capturas + ' (' + DIA + ')']],
    html: `<p style="font-size:13.5px">En las capturas revisadas del ${DIA} no hubo ninguna posición AIS de las 2 h previas a menos de 20 km de este tramo. <b>No significa que no se navegue</b>: puede faltar antena receptora o haber embarcaciones que no transmiten.</p>` + alrededor(m[0], m[1], 30),
    fuente: 'Cálculo de Ysyry sobre las capturas AIS del sitio (una sola red de recolección)', ctx: ['Qué no se sabe: qué navega, cuánto y quién.'], acciones: [['Ver en el mapa', () => irMapa({x: m[0], y: m[1], z: 4, capa: 'grises'})]]});
}
function fichaPuerto(q) {
  ficha({sinFoto: true, icono: 'ancla', categoria: 'Puerto', titulo: q.n, html: alrededor(q.x, q.y, 10), fuente: 'Ubicación geocodificada con OpenStreetMap, aproximada', acciones: [['Acercar', () => irMapa({x: q.x, y: q.y, z: 8, capa: 'comercio'})]]});
}
function fichaAeropuerto(q) {
  ficha({sinFoto: true, icono: 'avion', categoria: 'Aeropuerto', titulo: q.n, datos: q.c && q.c !== q.n ? [['Ciudad', q.c]] : [], html: alrededor(q.x, q.y, 30), fuente: q.id ? 'OurAirports, dominio público' : 'OpenStreetMap, ubicación aproximada', ctx: ['No hay en estos datos rutas ni horarios de vuelos regulares.']});
}

/* ---------- el mapa ---------- */
const AVION = new Path2D(ICO.avion);
let TRAMA = null;
function trama(g) {
  if (TRAMA) return TRAMA;
  const c = document.createElement('canvas'); c.width = c.height = 8; const h = c.getContext('2d'); h.strokeStyle = 'rgba(198,198,197,.5)'; h.lineWidth = 1.4; h.beginPath(); h.moveTo(0, 8); h.lineTo(8, 0); h.stroke();
  return TRAMA = g.createPattern(c, 'repeat');
}
const ANCHOS = new Map();

class Mapa {
  constructor(cv, o = {}) {
    this.cv = cv; this.ctx = cv.getContext('2d'); this.o = o; this.capas = new Set(o.capas || CAPAS_DE.todo); this.fija = o.hora ?? null; this.sat = '';
    this.k = 1; this.tx = 0; this.ty = 0; this.t = 0; this.sel = null; this.vivo = true;
    this.ro = new ResizeObserver(() => this.medir()); this.ro.observe(cv); this.medir();
    if (o.interactivo !== false) this.eventos(); else cv.onclick = e => this.clic(e);
    const paso = ts => { if (!this.vivo || !cv.isConnected) { this.ro.disconnect(); return; } if (this.sucio || (!quieto && ts - (this.ult || 0) > 45)) { this.t = ts / 1000; this.ult = ts; this.sucio = false; this.dibujar(); } requestAnimationFrame(paso); };
    requestAnimationFrame(paso);
  }
  /* sin hora elegida, el mapa sigue lo último disponible: la capa en vivo si hay, si no la última captura */
  get hora() { return this.fija == null ? ultimaH() : Math.min(this.fija, ultimaH()); }
  set hora(v) { this.fija = v == null || v >= ultimaH() ? null : v; }
  medir() {
    const r = this.cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    if (!r.width) return;
    this.w = r.width; this.h = r.height; this.d = d; this.cv.width = r.width * d; this.cv.height = r.height * d;
    if (!this.listo) { this.encuadrar(this.o.caja || [250, 90, 720, 915]); this.listo = true; } this.sucio = true;
  }
  margenes() { const ancho = this.w > 760; return [ancho ? this.o.margenIzq || 0 : 0, ancho && this.w > 1100 ? this.o.margenDer || 0 : 0]; }
  encuadrar([x0, y0, x1, y1]) {
    const [mi, md] = this.margenes(), w = this.w - mi - md, h = this.h - (this.o.margenInf || 0);
    this.k = Math.min(w / (x1 - x0), h / (y1 - y0)); this.tx = mi + (w - (x0 + x1) * this.k) / 2; this.ty = (h - (y0 + y1) * this.k) / 2; this.sucio = true;
  }
  ir(x, y, z) { const [mi, md] = this.margenes(); this.k = Math.min(this.w / 470, this.h / 810) * z; this.tx = mi + (this.w - mi - md) / 2 - x * this.k; this.ty = this.h / 2 - y * this.k; this.sel = [x, y]; this.sucio = true; }
  zoom(f, cx = this.w / 2, cy = this.h / 2) { const k = Math.max(.25, Math.min(60, this.k * f)), r = k / this.k; this.tx = cx - (cx - this.tx) * r; this.ty = cy - (cy - this.ty) * r; this.k = k; this.sucio = true; }
  pantalla(x, y) { return [x * this.k + this.tx, y * this.k + this.ty]; }
  eventos() {
    const c = this.cv, pun = new Map(); let ini = null, movio = false, dist = 0;
    c.onpointerdown = e => { c.setPointerCapture(e.pointerId); pun.set(e.pointerId, [e.offsetX, e.offsetY]); ini = [e.offsetX, e.offsetY]; movio = false; dist = 0; };
    c.onpointermove = e => {
      if (!pun.has(e.pointerId)) { const h = this.buscar(e.offsetX, e.offsetY); c.style.cursor = h ? 'pointer' : 'grab'; return h ? tip(e, h.rot) : tip(); }
      const a = pun.get(e.pointerId); pun.set(e.pointerId, [e.offsetX, e.offsetY]);
      if (Math.hypot(e.offsetX - ini[0], e.offsetY - ini[1]) > 5) movio = true;
      if (pun.size === 2) { const [p, q] = [...pun.values()], n = Math.hypot(p[0] - q[0], p[1] - q[1]); if (dist) this.zoom(n / dist, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); dist = n; movio = true; }
      else { this.tx += e.offsetX - a[0]; this.ty += e.offsetY - a[1]; this.sucio = true; }
    };
    c.onpointerup = c.onpointercancel = e => { pun.delete(e.pointerId); dist = 0; if (!movio && e.type === 'pointerup') this.clic(e); };
    c.onpointerleave = () => tip();
    c.onwheel = e => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * .0016), e.offsetX, e.offsetY); };
  }
  clic(e) { const r = this.cv.getBoundingClientRect(), h = this.buscar(e.clientX - r.left, e.clientY - r.top); if (h) h.abrir(); }
  buscar(px, py) { let mejor = null, d0 = movil() ? 20 : 11; for (const h of this.blancos || []) { const d = Math.hypot(h.x - px, h.y - py); if (d < d0 + (h.pri > 0 ? 3 : 0)) { if (!mejor || (h.pri > mejor.pri) || (h.pri === mejor.pri && d < mejor.d)) mejor = {...h, d}; } } return mejor; }

  /* escribe un rótulo si no pisa otro; devuelve si entró */
  rotular(g, texto, x, y, {color = '#fff', fuente = '600 11.5px Inter,system-ui', lados = true, forzar = false} = {}) {
    g.font = fuente;
    const clave = fuente + texto; let an = ANCHOS.get(clave); if (an == null) { an = g.measureText(texto).width; ANCHOS.set(clave, an); }
    const al = +(fuente.match(/([\d.]+)px/) || [0, 12])[1];
    const opciones = lados ? [[x + 9, y - al / 2], [x - an - 9, y - al / 2], [x - an / 2, y - al - 10], [x - an / 2, y + 9]] : [[x - an / 2, y - al / 2]];
    for (const [bx, by] of opciones) {
      if (bx < 2 || bx + an > this.w - 2) continue;
      if (!forzar && this.ocupado.some(q => bx < q[0] + q[2] + 3 && q[0] < bx + an + 3 && by < q[1] + q[3] + 1 && q[1] < by + al + 1)) continue;
      this.ocupado.push([bx, by, an, al]);
      g.textBaseline = 'top'; g.lineWidth = 3.2; g.lineJoin = 'round'; g.strokeStyle = 'rgba(7,19,30,.88)'; g.strokeText(texto, bx, by); g.fillStyle = color; g.fillText(texto, bx, by); g.textBaseline = 'alphabetic';
      return true;
    }
    return false;
  }

  fondo() {
    const cv = this.capaFondo || (this.capaFondo = document.createElement('canvas')), g = cv.getContext('2d'), {d, k, w, h} = this, on = c => this.capas.has(c);
    cv.width = this.cv.width; cv.height = this.cv.height;
    g.fillStyle = AGUA; g.fillRect(0, 0, cv.width, cv.height);
    const mundo = () => g.setTransform(d * k, 0, 0, d * k, d * this.tx, d * this.ty), pantalla = () => g.setTransform(d, 0, 0, d, 0, 0);
    mundo(); g.lineJoin = g.lineCap = 'round';
    const sat = this.sat && S.sat[this.sat];
    let conSat = false;
    if (sat) { const im = satImg[this.sat] || (satImg[this.sat] = Object.assign(new Image(), {src: sat})); if (im.complete && im.naturalWidth) { g.drawImage(im, -38.72, -43.89, 837.58, 1007.8); conSat = true; } else im.onload = () => { this.satListo = (this.satListo || 0) + 1; this.sucio = true; }; }
    g.globalAlpha = conSat ? .3 : 1;
    PAISES.forEach(c => { g.fillStyle = TIERRA[c.iso]; g.fill(c.p); });
    if (this.o.tf) { pantalla(); g.fillStyle = TIERRA.ARG; g.fillRect(0, 0, w, h); mundo(); [...PAISES, ...TFP].forEach(c => { g.fillStyle = TIERRA[c.iso]; g.fill(c.p); }); }
    g.globalAlpha = 1;
    if (!this.o.tf) { g.fillStyle = '#00233B'; g.fill(AGUAP); }
    if (on('provincias') && !this.o.tf) { g.strokeStyle = 'rgba(102,123,137,.22)'; g.lineWidth = .8 / k; g.setLineDash([4 / k, 3 / k]); PROVS.forEach(q => g.stroke(q.path)); g.setLineDash([]); }
    if (!this.o.tf) { g.strokeStyle = 'rgba(198,198,197,.62)'; g.lineWidth = 1.2 / k; PAISES.forEach(c => g.stroke(c.p)); g.fillStyle = TIERRA.ARG; g.fill(MALV_GEO); g.stroke(ARG_SUR); g.stroke(MALV_GEO); }
    if (on('rutas')) {
      g.strokeStyle = 'rgba(7,19,30,.75)'; g.lineWidth = (k < 1.6 ? 2.4 : 4) / k; g.stroke(RUTASP);
      g.strokeStyle = k < 1.6 ? 'rgba(102,123,137,.85)' : '#667B89'; g.lineWidth = (k < 1.6 ? 1.15 : 1.9) / k; g.stroke(RUTASP);
    }
    if (!this.o.tf) {
      const gr = Math.min(1.7, Math.max(.75, Math.sqrt(k / 1.4)));
      RIOS.forEach(r => { g.strokeStyle = 'rgba(102,123,137,.22)'; g.lineWidth = r.g * 10 * gr / k; r.path.forEach(p => g.stroke(p)); });
      RIOS.forEach(r => { g.strokeStyle = '#667B89'; g.lineWidth = r.g * 3.1 * gr / k; r.path.forEach(p => g.stroke(p)); });
      /* límite sobre el río: trazo fino punteado */
      if (k >= 1.6) { g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = .9 / k; g.setLineDash([2 / k, 5 / k]); RIOS.filter(r => r.entre).forEach(r => r.path.forEach(p => g.stroke(p))); g.setLineDash([]); }
    }
  }

  dibujar() {
    const g = this.ctx, {w, h, d, k} = this, on = c => this.capas.has(c);
    if (!w) return;
    const clave = [k.toFixed(4), this.tx.toFixed(1), this.ty.toFixed(1), this.cv.width, this.cv.height, this.sat, this.satListo || 0, on('rutas'), on('provincias')].join();
    const cambio = clave !== this.clave;
    if (cambio) { this.clave = clave; this.fondo(); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.capaFondo, 0, 0);
    const T = this.t, P = (x, y) => [x * k + this.tx, y * k + this.ty], vis = (x, y) => x > -30 && y > -30 && x < w + 30 && y < h + 30;
    const mundo = () => g.setTransform(d * k, 0, 0, d * k, d * this.tx, d * this.ty), pantalla = () => g.setTransform(d, 0, 0, d, 0, 0);
    const blancos = this.blancos = [];
    const blanco = (x, y, rot, abrir, pri = 0) => blancos.push({x, y, rot, abrir, pri});
    this.ocupado = []; const rotZona = [];
    const punto = (x, y, r, c, borde) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill(); if (borde) { g.lineWidth = 1.5; g.strokeStyle = borde; g.stroke(); } };
    const halo = (x, y, c, r = 14) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c); gr.addColorStop(1, 'transparent'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    const pulso = (x, y, c, fase) => { if (quieto) return; const f = (T * .5 + fase) % 1; g.beginPath(); g.arc(x, y, 5 + f * 16, 0, 7); g.strokeStyle = c; g.globalAlpha = 1 - f; g.lineWidth = 1.5; g.stroke(); g.globalAlpha = 1; };

    /* ríos de la Triple Frontera, con su cauce detallado */
    if (this.o.tf) { mundo(); g.lineJoin = g.lineCap = 'round'; for (const n of ['parana', 'iguazu']) { const p = linea2d(X.tf[n]); g.strokeStyle = 'rgba(102,123,137,.3)'; g.lineWidth = 20 / k; g.stroke(p); g.strokeStyle = '#667B89'; g.lineWidth = 7 / k; g.stroke(p); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1 / k; g.setLineDash([3 / k, 6 / k]); g.stroke(p); g.setLineDash([]); } }

    /* corriente */
    pantalla();
    if (!quieto && !this.o.tf) for (const c of CAUCES) { const n = Math.max(1, Math.round(c.L * k / 36)), largo = Math.min(10 / k, c.L / 4); for (let i = 0; i < n; i++) { const s = ((i / n + T * (13 / k) / c.L + (i % 5) * .013) % 1) * (c.L - largo), a = enCauce(c, s), [x, y] = P(...a); if (!vis(x, y) || (on('grises') && sinSenal(...a))) continue; g.strokeStyle = 'rgba(249,249,247,.55)'; g.lineWidth = 1.3; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(...P(...enCauce(c, s + largo / 2))); g.lineTo(...P(...enCauce(c, s + largo))); g.stroke(); } }

    /* zonas grises */
    if (on('grises') && !this.o.tf) {
      for (const pt of S.puntos) { if (!pt.i.startsWith('za') || !pt.d[0]) continue; const forma = pt.forma || (pt.forma = new Path2D(pt.d[0]));
        mundo(); g.fillStyle = k > 3 ? 'rgba(198,198,197,.08)' : 'rgba(198,198,197,.16)'; g.fill(forma); const tr = trama(g); if (tr.setTransform) tr.setTransform(new DOMMatrix().scale(1 / (d * k))); g.globalAlpha = k > 3 ? .35 : 1; g.fillStyle = tr; g.fill(forma); g.globalAlpha = 1; g.strokeStyle = '#C6C6C5'; g.lineWidth = 1.5 / k; g.setLineDash([5 / k, 4 / k]); g.stroke(forma); g.setLineDash([]); pantalla();
        const n = (pt.d[0].match(/-?[\d.]+/g) || []).map(Number); let x = 0, y = 0; for (let i = 0; i + 1 < n.length; i += 2) { x += n[i]; y += n[i + 1]; } const [u, v] = P(x / (n.length / 2), y / (n.length / 2)); blanco(u, v, pt.info.titulo + ' · presencia atribuida', () => fichaPunto(pt), 1);
        rotZona.push([pt.info.titulo.replace(/ \(.*/, '') + ' · PCC (atribuido)', u, v - 24]); }
      mundo(); g.lineCap = 'butt';
      for (const c of G.ciegos) { const p = c.path || (c.path = linea2d(c.l)); g.lineCap = 'butt'; g.setLineDash([]); g.strokeStyle = 'rgba(198,198,197,.9)'; g.lineWidth = 9 / k; g.stroke(p); g.strokeStyle = '#00121E'; g.lineWidth = 6 / k; g.stroke(p); g.setLineDash([6 / k, 5 / k]); g.strokeStyle = '#667B89'; g.lineWidth = 2.6 / k; g.stroke(p); g.setLineDash([]); }
      g.setLineDash([]); g.lineCap = 'round'; pantalla();
      for (const c of G.ciegos) for (let i = 2; i < c.l.length; i += 8) { const [x, y] = P(...c.l[i]); if (vis(x, y)) blanco(x, y, `${c.r}: ${c.km} km sin señal de buques`, () => fichaCiego(c), -1); }
      for (const f of X.fronteras) { const [x, y] = P(f.x, f.y); if (!vis(x, y)) continue; const r = Math.min(40, 13 + k * 4); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = 'rgba(186,102,236,.17)'; g.fill(); g.strokeStyle = '#BA66EC1F'; g.lineWidth = 1.3; g.setLineDash([4, 3]); g.lineDashOffset = -T * 5; g.stroke(); g.setLineDash([]); g.lineDashOffset = 0; }
    }

    if (on('amarres')) for (const a of S.amarres) { if (k < 2.6 && !['puerto', 'area_portuaria', 'ferry', 'marina', 'darsena', 'atracadero'].includes(a[0])) continue; const [x, y] = P(a[2], a[3]); if (!vis(x, y)) continue; const r = k < 3 ? 1.5 : 2.8; g.fillStyle = COLOR_AM[a[0]] || '#667B89'; g.fillRect(x - r, y - r, r * 2, r * 2); if (k > 2) blanco(x, y, a[1] || ETIQ_AM[a[0]], () => fichaAmarre(a)); }
    if (on('focos')) for (const f of S.focos) { const [x, y] = P(f[0], f[1]); punto(x, y, f[2] ? 3.8 : 2.8, f[2] ? 'rgba(251,101,0,.95)' : 'rgba(251,101,0,.6)', f[2] ? '#fff' : null); }
    if (on('flujos')) for (const pt of S.puntos) { if (!pt.i.startsWith('fl')) continue;
      const rec = X.flujos.some(f => f.act && pt.info.titulo.includes(f.n.slice(0, 30)));
      mundo(); g.strokeStyle = rec ? '#FB6500' : '#667B89'; g.lineWidth = 2 / k; g.setLineDash([7 / k, 6 / k]); g.lineDashOffset = -T * 16 / k; g.globalAlpha = .8; pt.d.slice(-1).forEach(s => g.stroke(new Path2D(s))); g.globalAlpha = 1; g.setLineDash([]); g.lineDashOffset = 0; pantalla();
      const n = pt.d[0] ? (pt.d[0].match(/-?[\d.]+/g) || []).map(Number) : pt.p;
      if (!n) continue; const [x, y] = P(n[0], n[1]); punto(x, y, 4, '#667B89', '#fff'); blanco(x, y, pt.info.titulo, () => fichaPunto(pt), 1);
      if (pt.d[0]) for (let i = 2; i + 1 < n.length; i += 2) { const [u, v] = P(n[i], n[i + 1]); punto(u, v, 3, '#667B89'); blanco(u, v, pt.info.titulo, () => fichaPunto(pt)); } }
    if (on('riesgo')) for (const pt of S.puntos) { if (!pt.i.startsWith('rz') || !pt.p) continue; const [x, y] = P(pt.p[0], pt.p[1]); pulso(x, y, '#FB6500', .2); punto(x, y, 5, '#FB6500', '#fff'); blanco(x, y, pt.info.titulo, () => fichaPunto(pt), 2); }
    if (on('estaciones')) for (const pt of S.puntos) { if (!pt.i.startsWith('es') || !pt.p) continue; const [x, y] = P(pt.p[0], pt.p[1]); if (!vis(x, y)) continue; const c = colorEst(pt.cls), hueca = c === 'transparent';
      g.beginPath(); g.moveTo(x, y - 7); g.bezierCurveTo(x + 6, y - 1, x + 6, y + 6, x, y + 6); g.bezierCurveTo(x - 6, y + 6, x - 6, y - 1, x, y - 7); g.fillStyle = c; g.fill(); g.strokeStyle = hueca ? '#667B89' : '#00121E'; g.lineWidth = 1; g.stroke(); blanco(x, y, pt.info.titulo, () => fichaPunto(pt), 1); }

    /* números de ruta */
    if (on('rutas') && k >= .85) for (const n of G.numeros) { const [x, y] = P(n.x, n.y); if (!vis(x, y)) continue; g.font = '800 10px Inter,system-ui'; const an = g.measureText(n.n).width + 9; this.ocupado.push([x - an / 2, y - 7, an, 14]); g.fillStyle = n.p === 'AR' ? '#F9F9F7' : n.p === 'PY' ? '#C6C6C5' : '#C6C6C5'; g.strokeStyle = '#00121E'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(x - an / 2, y - 7, an, 14, 4); g.fill(); g.stroke(); g.fillStyle = '#00121E'; g.fillText(n.n, x - an / 2 + 4.5, y + 3.5); }

    if (on('puertos')) for (const q of G.puertos) { const [x, y] = P(q.x, q.y); if (!vis(x, y) || (q.r > 2 && k < 2) || (q.r > 1 && k < .75)) continue; const r = q.r === 1 ? 8.5 : 6.5; punto(x, y, r, '#FB6500', '#00121E'); const s = r / 8; g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = '#00121E'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -4); g.lineTo(0, 4.5); g.moveTo(-2.5, -2); g.lineTo(2.5, -2); g.moveTo(-4.5, 1); g.quadraticCurveTo(0, 7, 4.5, 1); g.stroke(); g.restore(); this.ocupado.push([x - r, y - r, 2 * r, 2 * r]); blanco(x, y, q.n, () => fichaPuerto(q), 2); }
    if (on('aeropuertos')) for (const q of G.aeropuertos) { const [x, y] = P(q.x, q.y); if (!vis(x, y)) continue; const r = k < 1.3 && !q.g ? 4.5 : 7; g.fillStyle = '#667B89'; g.strokeStyle = '#00121E'; g.lineWidth = 1.2; g.beginPath(); g.roundRect(x - r, y - r, 2 * r, 2 * r, 3); g.fill(); g.stroke(); g.save(); g.translate(x - 12 * r / 13, y - 12 * r / 13); g.scale(r / 13, r / 13); g.fillStyle = '#fff'; g.fill(AVION); g.restore(); blanco(x, y, q.n, () => fichaAeropuerto(q), 1); }
    if (on('pistas')) for (const q of S.pistas) { if (on('aeropuertos') && (q.t === 'medium_airport' || q.t === 'large_airport')) continue; const [x, y] = P(q.xy[0], q.xy[1]); if (!vis(x, y)) continue; g.strokeStyle = q.t === 'closed' ? '#606060' : '#FB6500'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 3.5, y + 3.5); g.lineTo(x + 3.5, y - 3.5); g.stroke(); blanco(x, y, q.n, () => fichaPista(q)); }

    if (on('viejas')) for (const [kk, mx, my] of viejas(this.hora)) {
      const [x, y] = P(mx, my); if (!vis(x, y)) continue;
      g.beginPath(); g.arc(x, y, Math.min(6, 2.5 + Math.sqrt(k)), 0, 7); g.strokeStyle = '#667B89'; g.lineWidth = 1.6; g.stroke();
      const b = buqueEn(kk, this.hora); blanco(x, y, b.n + ' · posición vieja', () => fichaBuque(b), -1);
    }
    if (on('buques') || on('estado')) {
      for (const paso of [0, 1]) for (const [kk, mx, my, rot, est] of recientes(this.hora)) {
        if (!!est !== !!paso || !on(est ? 'estado' : 'buques')) continue;
        const [x, y] = P(mx, my); if (!vis(x, y)) continue;
        const r = Math.min(9, 3 + Math.sqrt(k) * (est ? 1.6 : .8));
        g.save(); g.translate(x, y); g.rotate((rot || 0) * Math.PI / 180);
        if (est) { halo(0, 0, 'rgba(255,255,255,.5)', 18); g.beginPath(); g.moveTo(0, -r - 3); g.lineTo(r, r); g.lineTo(-r, r); g.closePath(); g.fillStyle = '#FFFFFF'; g.fill(); g.lineWidth = 1.8; g.strokeStyle = '#00121E'; g.stroke(); }
        else if (rot != null) { g.beginPath(); g.moveTo(0, -r); g.lineTo(r * .7, r * .75); g.lineTo(0, r * .3); g.lineTo(-r * .7, r * .75); g.closePath(); g.fillStyle = colorBuque(buqueEn(kk, this.hora)); g.fill(); g.lineWidth = .8; g.strokeStyle = '#00121E'; g.stroke(); }
        else punto(0, 0, r * .55, colorBuque(buqueEn(kk, this.hora)), '#00121E');
        g.restore(); if (est) pulso(x, y, '#FFFFFF', mx % 1);
        const b = buqueEn(kk, this.hora); blanco(x, y, b.n, () => fichaBuque(b), est ? 3 : 0);
      }
    }
    if (on('puestos')) for (const q of X.puestos) { const [x, y] = P(q.x, q.y); if (!vis(x, y)) continue; const r = k < 3 ? 2.6 : 4.5; g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillStyle = '#fff'; g.fillRect(-r, -r, 2 * r, 2 * r); g.strokeStyle = '#667B89'; g.lineWidth = 1.5; g.strokeRect(-r, -r, 2 * r, 2 * r); g.restore(); blanco(x, y, q.n, () => fichaPuesto(q), 1); }
    if (on('pasos')) for (const f of X.fronteras) { const [x, y] = P(f.x, f.y); g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 7, y); g.lineTo(x, y + 7); g.lineTo(x - 7, y); g.closePath(); g.fillStyle = '#8C00E0'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.3; g.stroke(); this.ocupado.push([x - 7, y - 7, 14, 14]); blanco(x, y, f.n, () => fichaPaso(f), 2); }
    if (on('eventos')) for (const pt of S.puntos) { if (!pt.i.startsWith('ev') || !pt.p) continue; const [x, y] = P(pt.p[0], pt.p[1]); if (!vis(x, y)) continue; pulso(x, y, '#FB6500', (pt.p[0] * 7) % 1); punto(x, y, 4.5, '#FB6500', '#fff'); blanco(x, y, pt.info.titulo, () => fichaPunto(pt), 2); }
    if (on('aviones')) for (const a of aviones(this.hora)) { const [x, y] = P(a.x, a.y); if (!vis(x, y)) continue; halo(x, y, 'rgba(251,101,0,.45)', 15); punto(x, y, 7.5, '#FB6500', '#00121E'); g.save(); g.translate(x - 7.2, y - 7.2); g.scale(.6, .6); g.fillStyle = '#00121E'; g.fill(AVION); g.restore(); this.ocupado.push([x - 9, y - 9, 18, 18]); blanco(x, y, `${(X.modelos[a.t] || {}).n || a.t} · ${nf(a.a)} pies`, () => fichaAvion(a), 2); }
    if (on('boyas')) for (const pt of S.puntos) { if (!pt.i.startsWith('pz') || !pt.p) continue; const [x, y] = P(pt.p[0], pt.p[1]); const c = pt.cls.includes('aviso') ? '#FB6500' : pt.cls.includes('boya-sd') ? '#667B89' : '#BA66EC'; if (pt.cls.includes('boya-sd')) { g.save(); g.setLineDash([3, 3]); punto(x, y, 6, '#00121E', '#667B89'); g.restore(); } else { pulso(x, y, c, .5); punto(x, y, 6, c, '#00121E'); } blanco(x, y, pt.info.titulo, () => fichaPunto(pt), 2); }

    /* nombres, por orden de importancia: el que no entra espera al acercamiento */
    if (on('ciudades') && !this.o.tf) {
      const N = (l, f) => l.forEach(q => { const [x, y] = P(q.x, q.y); if (vis(x, y)) f(q, x, y); });
      N(G.ciudades.filter(c => c.r === 1), (c, x, y) => { punto(x, y, 4, '#fff', '#00121E'); this.rotular(g, c.n, x, y, {fuente: '700 13px Inter,system-ui'}); });
      const guia = (nombre, texto, dx, dy) => { const q = G.puertos.find(p => p.n === nombre); if (!q) return; const [x, y] = P(q.x, q.y); if (!vis(x, y)) return; g.font = '700 11px Inter,system-ui'; const an = g.measureText(texto).width + 14, bx = x + dx - (dx < 0 ? an : 0), by = y + dy - 9; if (bx < 4 || bx + an > w - 4 || by + 18 > h - 4) return; g.strokeStyle = '#FB6500'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx, y + dy); g.stroke(); g.fillStyle = 'rgba(0,18,30,.92)'; g.beginPath(); g.roundRect(bx, by, an, 18, 5); g.fill(); g.stroke(); g.fillStyle = '#F9F9F7'; g.fillText(texto, bx + 7, by + 13); this.ocupado.push([bx, by, an, 18]); blanco(bx + an / 2, by + 9, q.n, () => fichaPuerto(q), 2); };
      if (on('puertos') && k < 3 && !this.o.sinGuias && !this.o.sinPuertos) { guia('Puerto de Buenos Aires', 'Puerto de Buenos Aires', -34, 26); guia('Puerto de Montevideo', 'Puerto de Montevideo', 66, 26); guia('Gran Rosario · San Lorenzo–San Martín', 'Gran Rosario: puertos agroexportadores', -34, -30); }
      if (on('puertos') && !this.o.sinPuertos) N(G.puertos.filter(q => k >= 3 && q.r === 1 || q.r === 2 && k >= (this.o.sinGuias ? 1.2 : 1.8) || q.r === 3 && k >= 3 || q.r === 1 && this.o.sinGuias), (q, x, y) => this.rotular(g, q.n, x, y, {color: '#FB6500', fuente: '700 11px Inter,system-ui'}));
      for (const [t, la, lo] of ROTULOS_PAIS) { const [x, y] = P(...XY(la, lo)); if (vis(x, y)) this.rotular(g, t.split('').join(' '), x, y, {color: 'rgba(198,198,197,.62)', fuente: '800 14px Inter,system-ui', lados: false}); }
      for (const [t, la, lo] of ROTULOS_AGUA) { if (this.o.sinPuertos && t.startsWith('OC')) continue; const [x, y] = P(...XY(la, lo)); if (vis(x, y)) this.rotular(g, t, x, y, {color: '#C6C6C5', fuente: 'italic 800 12px Inter,system-ui', lados: false, forzar: t.startsWith('R')}); }
      if (k >= 1.5) for (const [t, u, v] of rotZona) this.rotular(g, t, u, v, {color: '#F9F9F7', lados: false});
      const nombrados = new Set(), clave = r => r.n + (r.entre || '').replace(/[^A-Za-z]/g, '');
      /* nombres de ríos */
      for (const r of ROTULOS_RIO) { if (k < r.kmin) continue; const [x, y] = P(r.x, r.y); if (!vis(x, y)) continue; nombrados.add(clave(r)); g.save(); g.translate(x, y); g.rotate(r.ang); g.font = 'italic 700 12px Inter,system-ui'; g.textAlign = 'center'; g.lineWidth = 3.4; g.strokeStyle = 'rgba(7,19,30,.9)'; g.strokeText(r.n, 0, -9); g.fillStyle = '#C6C6C5'; g.fillText(r.n, 0, -9);
        if (r.entre && k >= .9) { g.font = '600 9.5px Inter,system-ui'; g.strokeText(r.entre, 0, 17); g.fillStyle = '#C6C6C5'; g.fillText(r.entre, 0, 17); } g.restore(); this.ocupado.push([x - 34, y - 14, 68, 28]); }
      N(G.ciudades.filter(c => c.r === 2 && k >= .7), (c, x, y) => { punto(x, y, 3, '#fff', '#00121E'); this.rotular(g, c.n, x, y); });
      if (on('pasos') && k >= 1.7) N(X.fronteras, (f, x, y) => this.rotular(g, f.n, x, y, {color: '#BA66EC', fuente: '600 10.5px Inter,system-ui'}));
      if (on('aeropuertos') && k >= 4) N(G.aeropuertos, (q, x, y) => this.rotular(g, q.n.replace(/ (International )?Airport$/, ''), x, y, {color: '#C6C6C5', fuente: '600 10.5px Inter,system-ui'}));
      if (on('aviones') && k >= 2.2) N(aviones(this.hora), (a, x, y) => this.rotular(g, `${a.t || 's/m'} · ${a.g ? 'en tierra' : nf(a.a) + ' pies'}`, x, y, {color: '#FB6500', fuente: '600 10px Inter,system-ui'}));
      N(G.ciudades.filter(c => (c.r === 3 && k >= 1.45) || (c.r === 4 && k >= 2.6)), (c, x, y) => { punto(x, y, 2.4, '#C6C6C5', '#00121E'); this.rotular(g, c.n, x, y, {color: '#C6C6C5', fuente: '500 11px Inter,system-ui'}); });
      if (k >= 2.5) { const [mi, md] = this.margenes(), cx = mi + (w - mi - md) * .5, cy = h * .55;
        const aers = on('aeropuertos') ? G.aeropuertos.map(a => P(a.x, a.y)) : [];
        const libre = (x, y) => !aers.some(([u, v]) => Math.hypot(u + 40 - x, v - y) < 85) && !this.ocupado.some(([a, b, an, al]) => x + 60 > a && x - 60 < a + an && y + 26 > b && y - 26 < b + al);
        for (const r of RIOS) { if (nombrados.has(clave(r))) continue; const cand = [];
          for (const l of r.l) for (let i = 1; i < l.length - 1; i++) { const [x, y] = P(...l[i]); if (x < mi + 60 || x > w - md - 60 || y < 50 || y > h - 130) continue; cand.push({q: Math.hypot(x - cx, y - cy), x, y, a: l[i - 1], z: l[i + 1]}); }
          cand.sort((p, q) => p.q - q.q); const m = cand.find(c => libre(c.x, c.y)); if (!m) continue; nombrados.add(clave(r));
          let ang = Math.atan2(m.z[1] - m.a[1], m.z[0] - m.a[0]); if (ang > Math.PI / 2) ang -= Math.PI; if (ang < -Math.PI / 2) ang += Math.PI;
          g.save(); g.translate(m.x, m.y); g.rotate(ang); g.textAlign = 'center'; g.lineWidth = 3.4; g.strokeStyle = 'rgba(7,19,30,.9)'; g.font = 'italic 700 13px Inter,system-ui'; g.strokeText(r.n, 0, -11); g.fillStyle = '#C6C6C5'; g.fillText(r.n, 0, -11); if (r.entre) { g.font = '600 10px Inter,system-ui'; g.strokeText(r.entre.replace('|', ' · '), 0, 20); g.fillStyle = '#C6C6C5'; g.fillText(r.entre.replace('|', ' · '), 0, 20); } g.restore(); this.ocupado.push([m.x - 45, m.y - 22, 90, 44]); } }
      if (on('provincias') && k >= 2) N(PROVS.filter(q => q.a > (k < 4 ? 3 : 0)), (q, x, y) => this.rotular(g, q.n.toUpperCase(), x, y, {color: 'rgba(198,198,197,.6)', fuente: '700 9.5px Inter,system-ui', lados: false}));
    }

    if (this.o.tf) {
      for (const p of X.tf.puentes) { const [x, y] = P(p.x, p.y); g.fillStyle = '#FB6500'; g.fillRect(x - 6, y - 3, 12, 6); blanco(x, y, p.n, () => ficha({icono: 'frontera', categoria: /Represa/.test(p.n) ? 'Represa' : 'Puente internacional', titulo: p.n, fuente: 'OpenStreetMap (colaboradores), ODbL · fuente única'}), 2); if (/Represa/.test(p.n) || k > 34) this.rotular(g, p.n.replace(/ \(.*/, ''), x, y, {color: '#F9F9F7'}); }
      for (const c of X.tf.ciudades) { const [x, y] = P(c.x, c.y); punto(x, y, 4, '#fff', '#00121E'); this.rotular(g, c.n + ' · ' + c.p, x, y, {fuente: '700 12px Inter,system-ui', forzar: false}); }
      for (const [t, x, y] of [['PARAGUAY', 652.19, 453.52], ['BRASIL', 658.62, 448.11], ['ARGENTINA', 657.84, 457.4]]) { const [a, b] = P(x, y); this.rotular(g, t, a, b, {color: '#C6C6C5', fuente: '800 15px Inter,system-ui', lados: false, forzar: true}); }
    }
    if (!this.o.tf) { const [x, y] = P(...XY(-51.75, -59.2)); if (vis(x, y)) this.rotular(g, 'Malvinas', x, y + 22, {fuente: '700 12px Inter,system-ui', lados: false, forzar: true}); else if (!this.o.sinGuias && !this.o.sinPuertos) { const [mi] = this.margenes(); malvinasRV(g, mi + 12, h - (this.o.margenInf || 0) - (movil() ? 118 : 62)); } }
    if (this.sel) { const [x, y] = P(...this.sel); pulso(x, y, '#FB6500', 0); g.beginPath(); g.arc(x, y, 14, 0, 7); g.strokeStyle = '#FB6500'; g.lineWidth = 2.5; g.stroke(); }
    if (this.o.alCambiar) { const firma = clave + this.hora + FIRMA_VIVO + [...this.capas].join(); if (firma !== this.firma) { this.firma = firma; this.o.alCambiar(this.enVista()); } }
  }

  /* recuento de lo que está a la vista, esté o no encendida su capa */
  enVista() {
    const [mi, md] = this.margenes(), x0 = (mi - this.tx) / this.k, x1 = (this.w - md - this.tx) / this.k, y0 = -this.ty / this.k, y1 = (this.h - this.ty) / this.k, dentro = (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
    const c = (l, f) => l.filter(q => dentro(...f(q))).length, m = recientes(this.hora);
    return [['Embarcaciones', c(m, q => [q[1], q[2]]), 'buques'], ['Del Estado', c(m.filter(q => q[4]), q => [q[1], q[2]]), 'estado'], ['Aeronaves livianas y militares', c(aviones(this.hora), q => [q.x, q.y]), 'aviones'], ['Posiciones viejas', c(viejas(this.hora), q => [q[1], q[2]]), 'viejas'], ['Aeropuertos', c(G.aeropuertos, q => [q.x, q.y]), 'aeropuertos'],
      ['Puertos principales', c(G.puertos, q => [q.x, q.y]), 'puertos'], ['Puestos de control', c(X.puestos, q => [q.x, q.y]), 'puestos'], ['Pasos de frontera', c(X.fronteras, q => [q.x, q.y]), 'pasos'], ['Hechos detectados', c(HECHOS, q => [q.x, q.y]), 'eventos'], ['Pistas menores', c(S.pistas, q => [q.xy[0], q.xy[1]]), 'pistas']];
  }
}
const satImg = {};
const MALV_GEO = new Path2D(S.malvinas_geo || ''), ARG_SUR = new Path2D(S.arg_sur || '');
