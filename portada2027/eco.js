/* Franja publicada y conexiones con el resto del ecosistema de la Fundación. */
const SIWA = 'https://siwa.fundacionkent.org/sitio/', FEMONOE = 'https://femonoe.fundacionkent.org/', FUSK_WEB = 'https://fundacionkent.org/';
const CINCO = [['ARG', 'Argentina'], ['BOL', 'Bolivia'], ['BRA', 'Brasil'], ['PRY', 'Paraguay'], ['URY', 'Uruguay']];
const siwaPais = iso => SIWA + '?pais=' + iso, siwaUnidad = iso => SIWA + 'subnacional.html?pais=' + iso, femPais = iso => FEMONOE + '#pais-' + iso;
const fuera = (href, cuerpo, cls = '') => `<a ${cls ? `class="${cls}"` : ''} href="${href}" target="_blank" rel="noopener">${cuerpo}</a>`;

/* los tres símbolos, como en fundacionkent.org/plataformas */
const ISO_SIWA = '<svg viewBox="-5 -20 25 40" aria-hidden="true"><g transform="rotate(-15)"><circle r="3.2" fill="#FB6500"/><path d="M0 -8A8 8 0 0 1 0 8" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/><path d="M0 -13A13 13 0 0 1 0 13" fill="none" stroke="#C6C6C5" stroke-width="2" stroke-linecap="round"/><path d="M0 -18A18 18 0 0 1 0 18" fill="none" stroke="#667B89" stroke-width="2" stroke-linecap="round"/></g></svg>';
const ISO_FEM = '<svg viewBox="0 0 48 48" aria-hidden="true"><line x1="4" y1="29" x2="44" y2="29" stroke="#667B89" stroke-width="1.6" stroke-dasharray="3 3"/><polyline points="6,35 14,34 22,36 29,31 38,15" fill="none" stroke="#BA66EC" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="38" cy="15" r="5" fill="#BA66EC"/><circle cx="38" cy="15" r="8.5" fill="none" stroke="#BA66EC" stroke-width="1.4"/></svg>';
const ISO_YSY = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M6 8L23 23M6 33L23 23" fill="none" stroke="#667B89" stroke-width="2.6" stroke-linecap="round"/><path d="M23 23C31 27 34 33 43 38" fill="none" stroke="#667B89" stroke-width="3.4" stroke-linecap="round"/><circle cx="23" cy="23" r="4.6" fill="#667B89"/><circle cx="23" cy="23" r="8.2" fill="none" stroke="#667B89" stroke-width="1.3" opacity=".55"/></svg>';

const PLATAFORMAS = [
  ['SIWA', 'Reporte de situación', SIWA, ISO_SIWA, false],
  ['FEMÓNOE', 'Alerta temprana', FEMONOE, ISO_FEM, false],
  ['Ysyry', 'Hidrovía Paraguay-Paraná', '#/inicio', ISO_YSY, true]
];
const INSTITUCION = [['Análisis', 'articulos/'], ['Libros', 'libros/'], ['Formación', 'formacion/'], ['Membresías', 'membresias/'], ['Contacto', 'contacto/']];
const pastillas = () => PLATAFORMAS.map(([n, d, href, svg, aca]) => aca
  ? `<a class="pf" href="${href}" aria-current="true" title="${d} · está aquí">${svg}<b>${n}</b><small>${d}</small></a>`
  : fuera(href, `${svg}<b>${n}</b><small>${d}</small>`, 'pf')).join('');

$('#eco').innerHTML = `${fuera(FUSK_WEB + 'plataformas/', 'Ecosistema de información', 'rot')}${pastillas()}<span class="der">${INSTITUCION.map(([n, r]) => fuera(FUSK_WEB + r, n)).join('')}</span>`;

/* ---------- alertas de FEMÓNOE, en vivo ---------- */
let FEM = null;                              // null: consultando · false: no se pudo · objeto: leído
async function pedirFemonoe() {
  try {
    const r = await fetch(FEMONOE + 'alertas.json', {cache: 'no-store'}), d = await r.json();
    if (![1, 2].includes(d.version) || !Array.isArray(d.alertas)) throw new Error('forma desconocida');
    FEM = {vivas: d.alertas.filter(a => ['publicada', 'vigente'].includes(a.estado) && Array.isArray(a.paises))};
  } catch (e) { FEM = false; }
  pintarFemonoe();
}
function estadoFemonoe(iso) {
  if (FEM === null) return '<span class="fem">Consultando FEMÓNOE…</span>';
  if (FEM === false) return '<span class="fem">No se pudo consultar FEMÓNOE ahora</span>';
  const l = FEM.vivas.filter(a => a.paises.includes(iso));
  if (!l.length) return '<span class="fem">FEMÓNOE: sin alertas en curso</span>';
  return `<span class="fem hay">FEMÓNOE: ${l.length} ${l.length === 1 ? 'alerta' : 'alertas'} en curso</span>` + l.slice(0, 2).map(a => {
    const t = `${esc(a.enunciado || a.id)}${a.probabilidad ? ' <b>' + esc(a.probabilidad) + '</b>' : ''}${a.vence ? ' · vence el ' + esc(a.vence) : ''}`;
    return String(a.url || '').startsWith(FEMONOE) ? fuera(encodeURI(a.url), t, 'alerta') : `<span class="alerta">${t}</span>`;
  }).join('');
}
function pintarFemonoe() { $$('[data-fem]').forEach(e => e.innerHTML = estadoFemonoe(e.dataset.fem)); }
const bloquePaises = () => `<section class="sec" id="eco-paises"><h2>Los cinco Estados, en todo el ecosistema</h2>
  <p class="sub">El mismo país, visto desde las otras dos plataformas. “Sin alertas en curso” no quiere decir que no pase nada: quiere decir que FEMÓNOE no anunció un hecho con fecha.</p>
  <div class="rej paises">${CINCO.map(([iso, n]) => `<div class="carta pais"><h3>${n}</h3><div data-fem="${iso}">${estadoFemonoe(iso)}</div>
    <div class="ir">${fuera(siwaPais(iso), `${ISO_SIWA}Situación en SIWA`)}${fuera(femPais(iso), `${ISO_FEM}Señales en FEMÓNOE`)}</div></div>`).join('')}</div></section>`;

/* ---------- “Seguí en el ecosistema”, según la sección ---------- */
const E_SIWA_FLUJOS = [SIWA + 'flujos.html', ISO_SIWA, 'SIWA · Corredores de flujos', 'Los flujos ilícitos de toda la región'];
const E_FEM = [FEMONOE, ISO_FEM, 'FEMÓNOE · Alerta temprana', 'Qué se anuncia, con qué probabilidad y hasta cuándo'];
const E_ANALISIS = [FUSK_WEB + 'articulos/', '', 'Análisis de la región', 'Artículos de la Fundación'];
const E_LIBROS = [FUSK_WEB + 'libros/', '', 'Editorial Kent', 'Libros de la Fundación'];
const E_FORMACION = [FUSK_WEB + 'formacion/', '', 'Formación', 'Cursos y maestrías'];
const E_MIEMBRO = [FUSK_WEB + 'membresias/', '', 'Membresías', 'Acceso a la producción de la Fundación'];
const E_CONTACTO = [FUSK_WEB + 'contacto/', '', 'Contacto', 'Aportar un dato o pedir un trabajo'];
const SEGUIR = {
  embarcaciones: {l: [E_SIWA_FLUJOS, E_ANALISIS]},
  fuerzas: {l: [E_FEM, E_FORMACION], p: ['SIWA por país', siwaPais, CINCO]},
  seguridad: {l: [E_FEM, E_FORMACION], p: ['SIWA por país', siwaPais, CINCO]},
  frontera: {l: [E_FEM, E_ANALISIS], p: ['SIWA por departamento, provincia o estado (vista preliminar)', siwaUnidad, CINCO.filter(c => ['ARG', 'BRA', 'PRY'].includes(c[0]))]},
  flujos: {l: [E_SIWA_FLUJOS, E_ANALISIS], p: ['SIWA por país', siwaPais, CINCO]},
  rio: {l: [E_ANALISIS, E_LIBROS]},
  actores: {l: [E_ANALISIS, E_LIBROS]},
  prospectiva: {l: [E_FEM, E_ANALISIS], p: ['Señales en FEMÓNOE, por país', femPais, CINCO]},
  metodo: {l: [E_FORMACION, E_MIEMBRO, E_CONTACTO]}
};
function seguir(r) {
  const s = SEGUIR[r];
  if (!s) return '';
  return `<section class="sec seguir"><h2>Siga en el ecosistema</h2><div class="rej auto">${s.l.map(([href, svg, n, d]) => fuera(href, `<div class="carta eco-c">${svg}<h3>${n} ↗</h3><p>${d}.</p></div>`)).join('')}</div>
    ${s.p ? `<p class="por-pais"><span>${s.p[0]}:</span> ${s.p[2].map(([iso, n]) => fuera(s.p[1](iso), n, 'chip')).join('')}</p>` : ''}</section>`;
}
function pintarContador() {
  const e = $('#estado-top');
  e.innerHTML = `<b>${nf(recientes().length)}</b> embarcaciones con AIS`;
  e.title = `Con posición de las últimas 2 h (${corte()})`;
}
