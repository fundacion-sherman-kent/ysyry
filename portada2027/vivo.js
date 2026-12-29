/* Tránsito: posiciones recientes, posiciones viejas y la capa en vivo del sitio publicado. */
const E = S.edades, VIG = E.vig, LIVE = ULTIMA + 1, REF = Date.parse(E.ref[ULTIMA]);
const VIVO_URL = 'https://raw.githubusercontent.com/fundacion-sherman-kent/ysyry/datos-vivo/vivo.json';   // la misma dirección que usa el sitio (sitio/direccion.py)
const AEREO_URL = VIVO_URL.replace('vivo.json', 'aereo.json');
const CADUCA = 45 * 60000;                                   // más vieja que 45 minutos no se presenta como viva (regla del sitio)
let VIVO = null, AIRE = null, FIRMA_VIVO = '';

S.marcos.forEach((m, i) => m.forEach((e, j) => e.push(E.edad[i][j])));   // e[5]: minutos entre que se vio y su captura
S.pulso = E.pulso;
BUQUES.forEach(b => b.visto = E.visto[b.k] || (b.id && b.id.s) || null);

const esReciente = e => e[5] != null && e[5] <= VIG;
const ultimaH = () => VIVO ? LIVE : ULTIMA;
const marco = h => h > ULTIMA && VIVO ? VIVO.lista : S.marcos[Math.min(h, ULTIMA)];
const recientes = (h = ultimaH()) => marco(h).filter(esReciente);
/* posiciones viejas: con la capa en vivo, lo que no volvió a transmitir; sin ella, lo que la captura arrastra de antes */
const viejas = (h = ultimaH()) => h > ULTIMA && VIVO
  ? BUQUES.filter(b => !VIVO.objs[b.k]).map(b => [b.k, b.x, b.y, b.r, b.e, edadDe(b)])
  : marco(h).filter(e => !esReciente(e));
/* la misma regla que el total: las del Estado se cuentan sobre la última captura (o la capa en vivo), no sobre todas */
const estadosEnCaptura = () => recientes().filter(e => e[4]).length;
const buqueEn = (k, h = ultimaH()) => (h > ULTIMA && VIVO && VIVO.objs[k]) || porK[k];

const ahoraMs = () => VIVO ? Date.now() : REF;
const edadDe = b => b.visto ? Math.max(0, Math.round((ahoraMs() - Date.parse(b.visto)) / 60000)) : null;
const reciente = b => { const m = edadDe(b); return m != null && m <= VIG; };
const duracion = m => m < 90 ? m + ' min' : m < 2880 ? Math.round(m / 60) + ' h' : Math.round(m / 1440) + ' días';
const edadTxt = b => { const m = edadDe(b); return m == null ? 'sin hora' : VIVO ? 'hace ' + duracion(m) : duracion(m) + ' antes de la captura'; };
const cuando = iso => iso ? `${fecha(iso)} ${iso.slice(11, 16)} UTC` : 'sin hora';
const hhmm = iso => iso.slice(11, 16) + ' UTC';
const horaDe = h => h > ULTIMA && VIVO ? 'EN VIVO · ' + hhmm(VIVO.hora) : horaTxt(Math.min(h, ULTIMA)) + ', ' + fecha(S.horas[Math.min(h, ULTIMA)]);
const corte = () => VIVO ? 'en vivo, ' + hhmm(VIVO.hora) : '24/12 ' + horaTxt(ULTIMA);

/* todas las embarcaciones conocidas: las de la capa en vivo y, además, las que sólo están en las capturas */
const catalogo = () => VIVO ? [...Object.values(VIVO.objs), ...BUQUES.filter(b => !VIVO.objs[b.k])] : BUQUES;
const ordenar = l => l.slice().sort((a, b) => (reciente(b) - reciente(a)) || (b.e - a.e) || ((edadDe(a) ?? 1e9) - (edadDe(b) ?? 1e9)));
const estados = () => ordenar(catalogo().filter(b => b.e));

/* aeronaves: la misma regla del sitio (colectores/aereo.py), que deja afuera los aviones de línea y de carga grandes */
const GRANDES = ['A3', 'A2', 'B7', 'B3', 'B4', 'E1', 'E7', 'E9', 'CRJ', 'AT7', 'AT4', 'DH8', 'A1', 'MD', 'DC', 'IL', 'AN', 'C17', 'C5', 'K35', 'KC', 'B1', 'B2', 'B5', 'B6'];
const AVIONES_DE_LINEA = X.aviones.length;
const AVIONES_FIJOS = X.aviones.filter(a => !(a.a > 25000) && !GRANDES.some(p => (a.t || '').startsWith(p)));
const aviones = (h = ultimaH()) => h > ULTIMA && AIRE ? AIRE.lista : AVIONES_FIJOS;

/* ---------- capa en vivo ---------- */
const porMMSI = Object.fromEntries(BUQUES.filter(b => b.id && b.id.m).map(b => [String(b.id.m), b]));
/* imagen genérica para lo que sólo existe en la capa en vivo: la misma que el sitio usa para ese tipo o para esa fuerza */
const masUsada = l => { const c = {}; l.forEach(f => (c[f.s] = c[f.s] || [0, f])[0]++); return (Object.values(c).sort((a, b) => b[0] - a[0])[0] || [])[1] || null; };
const genericaTipo = t => masUsada(BUQUES.filter(b => !b.e && b.p.tipoAis === t && b.foto && b.foto.ilus).map(b => b.foto));
const genericaFuerza = n => { const u = unidadDe(n); return u ? masUsada(BUQUES.filter(b => b.e && b.foto && b.foto.ilus && (unidadDe(b.n) || {}).fz === u.fz).map(b => b.foto)) : null; };
function objVivo(r) {
  const base = porMMSI[String(r.i)];                          // la foto y la identidad sólo se heredan si coincide la señal (MMSI)
  const mov = r.v == null ? 'velocidad sin dato' : r.v < .5 ? 'sin movimiento' : 'rumbo ' + (r.c == null ? 'sin dato' : Math.round(r.c) + '°') + ', ' + nf(r.v, 1) + ' nudos';
  return {k: base ? base.k : 'vivo:' + r.i, n: r.n || '(sin nombre transmitido)', x: r.x, y: r.y, r: r.c, e: r.u ? 1 : 0, h: LIVE, vivo: true, visto: r.s, foto: (base && base.foto) || (r.u ? genericaFuerza(r.n || '') : genericaTipo(r.t)),
    fuente: 'AIS vía Open Waters (AISHub y otras redes y estaciones), capa en vivo del sitio · fuente única · identidad tal como la transmite el propio buque',
    id: {imo: r.m, m: r.i, cs: r.cs, largo: r.l, calado: r.q},
    p: {bandera: pais(r.b || 'sin dato'), tipo: r.u ? 'embarcación del Estado' : r.t, tipoAis: r.t, mov, destino: r.d && !/^0+$/.test(r.d) ? r.d : '', vel: r.v,
      lista: base ? base.p.lista.filter(x => /sancion|Fuerza probable/.test(x)) : []}};
}
function armarVivo(d) {
  const objs = {}, lista = [];
  for (const r of d.buques) {
    const o = objVivo(r);
    if (objs[o.k]) continue;
    objs[o.k] = o; lista.push([o.k, r.x, r.y, r.c, o.e, Math.max(0, Math.round((Date.now() - Date.parse(r.s)) / 60000))]);
  }
  return {hora: d.hora_utc, objs, lista};
}
const vigente = d => d && d.hora_utc && Date.now() - Date.parse(d.hora_utc) < CADUCA;
function pedirVivo() {
  const clave = '?m=' + Math.floor(Date.now() / 300000);      // una clave cada 5 minutos, como el sitio
  const pedir = u => fetch(u + clave).then(r => r.ok ? r.json() : null).catch(() => null);
  Promise.all([pedir(VIVO_URL), pedir(AEREO_URL)]).then(([v, a]) => {
    if (vigente(v) && v.buques && v.buques.length) VIVO = armarVivo(v);
    else if (VIVO && Date.now() - Date.parse(VIVO.hora) >= CADUCA) VIVO = null;
    if (vigente(a) && a.ac) AIRE = {hora: a.hora_utc, lista: a.ac};
    else if (AIRE && Date.now() - Date.parse(AIRE.hora) >= CADUCA) AIRE = null;
    const firma = (VIVO ? VIVO.hora : '') + '|' + (AIRE ? AIRE.hora : '');
    if (firma !== FIRMA_VIVO) { FIRMA_VIVO = firma; refrescar(); }
  });
}
if (!/sinvivo/.test(location.search)) { pedirVivo(); setInterval(pedirVivo, 60000); }   // ?sinvivo: para revisar la copia sin conexión
