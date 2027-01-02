/* Base: datos, utilidades, fichas y el mapa en lienzo. */
const S = JSON.parse(document.getElementById('datos').textContent), X = S.x;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const nf = (v, d = 0) => v == null ? 's/d' : (+v).toLocaleString('es-AR', {minimumFractionDigits: d, maximumFractionDigits: d});
const fecha = s => s ? s.slice(8, 10) + '/' + s.slice(5, 7) : 's/d';
const region = new Intl.DisplayNames(['es'], {type: 'region'});
const pais = c => { if (!c || c === 'sin dato') return 'sin dato'; if (c.length !== 2) return c; try { return region.of(c); } catch (e) { return c; } };
const movil = () => matchMedia('(max-width:760px)').matches;
const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;

const ICO = {
 inicio: 'M3 11 12 3l9 8M5 10v11h14V10', mapa: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14', barco: 'M3 15h18l-2 5H5zM6 15V9h9l3 6M10 9V4',
 escudo: 'M12 3 4 6v6c0 5 4 8 8 9 4-1 8-4 8-9V6z', alerta: 'M12 4 2 20h20zM12 10v4M12 17v.5', frontera: 'M12 2v4M12 10v4M12 18v4M4 8h4l-2-2m2 2-2 2M20 16h-4l2-2m-2 2 2 2',
 rio: 'M3 7c3-3 6 3 9 0s6 3 9 0M3 12c3-3 6 3 9 0s6 3 9 0M3 17c3-3 6 3 9 0s6 3 9 0', actores: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 10c0-4 3-7 7-7s7 3 7 7M17 4a4 4 0 0 1 0 7M18 14c2 1 4 3 4 7',
 pros: 'M3 20h18M5 20 10 9l4 6 6-11M17 4h3v3', metodo: 'M6 3h9l4 4v14H6zM9 12h7M9 16h7', buscar: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5', menu: 'M4 7h16M4 12h16M4 17h16',
 luna: 'M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z', avion: 'M12 3c1 0 1.5 1 1.5 3v3l8 5v2l-8-2v4l2.500 2v1.500L12 20l-4 1.500V20l2.500-2v-4l-8 2v-2l8-5V6c0-2 .5-3 1.500-3z',
 guia: 'M12 3v3M5 9h14v11H5zM9 13v1M15 13v1M9 17h6M2 13v3M22 13v3', ancla: 'M12 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 0v13M5 13c0 5 3 8 7 8s7-3 7-8M3 13h4M17 13h4M9 11h6'
};
const ico = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICO[n]}"/></svg>`;

/* ---------- embarcaciones ---------- */
function partesBuque(b) {
  const p = b.tipo.split(' · ');
  const de = re => p.find(x => re.test(x)) || '';
  const bandera = de(/^Bandera /).replace('Bandera ', '');
  const tipo = (p[1] || '').replace(' (tipo autodeclarado)', '');
  const mov = de(/^(rumbo|sin movimiento|velocidad sin dato)/);
  const dest = de(/destino/);
  const v = /, ([\d.]+) nudos/.exec(mov);
  return {bandera: pais(bandera), tipo: b.e ? 'embarcación del Estado' : tipo, tipoAis: tipo, mov, destino: dest.includes('sin validar:') ? dest.split('sin validar:')[1].trim() : '', vel: v ? +v[1] : mov === 'sin movimiento' ? 0 : null, lista: p};
}
const BUQUES = Object.entries(S.buques).map(([k, b]) => Object.assign(b, {k, ...{p: partesBuque(b)}}));
const porK = Object.fromEntries(BUQUES.map(b => [b.k, b]));
const ULTIMA = S.marcos.length - 1;
const PREFIJOS = [[/^GC[\s\-\d]/, 'Prefectura Naval Argentina', 'por el prefijo GC'], [/^ARA[\s\-]/, 'Armada Argentina', 'por el prefijo ARA'], [/^PGN[\s\-]/, 'Prefectura General Naval de Paraguay', 'por el prefijo PGN'], [/^ARP[\s\-]/, 'Armada Paraguaya', 'por el prefijo ARP']];
const unidadDe = n => (X.unidades || []).find(u => u.n === n) || PREFIJOS.filter(p => p[0].test(n)).map(p => ({n, fz: p[1], por: p[2]}))[0];

const horaTxt = i => S.horas[i].slice(11, 16) + ' UTC';
const DIA = fecha(S.horas[S.horas.length - 1]);   // día de la última captura, para no escribirlo a mano

/* ---------- fotos ---------- */
const srcFoto = f => f ? (S.fotos[f.s] || f.s) : '';
function fotoHtml(f, icono = 'barco', extra = '') {
  const sin = `<div class="sin">${ico(icono)}Sin imagen disponible</div>`;
  if (!f) return sin + extra;
  return `${sin}<img loading="lazy" src="${esc(srcFoto(f))}" alt="" onerror="this.remove()"><span class="sello ${f.ilus ? 'ilu' : 'ok'}">${f.ilus ? 'Imagen ilustrativa' : /nombre/i.test(f.nota) ? 'Coincide por nombre' : 'Foto del mismo casco'}</span>${extra}`;
}
const fotoAvion = a => { const m = X.modelos[a.t]; const f = m && X.fotos_av[m.foto]; return f ? {s: f.src, cred: f.cred, pag: f.pag, ilus: true, nota: 'Foto del modelo, no de esta aeronave'} : null; };

/* ---------- ficha lateral ---------- */
let volver = null;
function ficha({foto, icono = 'barco', categoria, titulo, datos = [], lista = [], html = '', fuente = '', ctx = [], coord = '', acciones = [], sinFoto = false}) {
  $('#f-foto').innerHTML = sinFoto ? '' : fotoHtml(foto, icono); $('#ficha').classList.toggle('sin-foto', sinFoto);
  $('#f-cue').innerHTML = `${foto ? `<div class="cred">${foto.pag ? `<a href="${esc(foto.pag)}" target="_blank" rel="noopener">${esc(foto.cred)} ↗</a>` : esc(foto.cred)}${foto.nota ? '<br>' + esc(foto.nota) : ''}</div>` : ''}
   <div class="marca-e">${esc(categoria)}</div><h3>${esc(titulo)}</h3>
   ${datos.length ? '<dl>' + datos.filter(d => d[1] !== '' && d[1] != null).map(d => `<dt>${esc(d[0])}</dt><dd>${esc(d[1])}</dd>`).join('') + '</dl>' : ''}
   ${lista.length ? '<ul class="d">' + lista.map(l => `<li>${esc(l)}</li>`).join('') + '</ul>' : ''}${html}
   ${ctx.filter(Boolean).map(c => `<div class="ctx">${esc(c)}</div>`).join('')}
   ${fuente ? `<div class="fuente">${esc(fuente)}</div>` : ''}${coord ? `<div class="fuente">Coordenadas: ${esc(coord)}</div>` : ''}
   <div class="chips" style="margin-top:14px">${acciones.map((a, i) => `<button class="chip" data-ac="${i}">${esc(a[0])}</button>`).join('')}</div>`;
  $$('[data-ac]', $('#f-cue')).forEach(b => b.onclick = () => acciones[+b.dataset.ac][1]());
  if (!$('#ficha').classList.contains('abierto')) volver = document.activeElement;
  $('#ficha').classList.add('abierto'); $('#f-cue').scrollTop = 0; $('#ficha .cerrar').focus({preventScroll: true});
}
function cerrarFicha() { $('#ficha').classList.remove('abierto'); volver && volver.focus && volver.focus({preventScroll: true}); }

function fichaBuque(b) {
  if (typeof b === 'string') b = buqueEn(b);
  if (!b) return;
  const i = b.id || {}, u = unidadDe(b.n), viejo = !reciente(b);
  ficha({foto: b.foto, categoria: (b.e ? 'Embarcación del Estado' : 'Embarcación') + (viejo ? ' · última posición conocida' : b.vivo ? ' · AIS en vivo' : ' · captura AIS del 24/12'), titulo: b.n,
    datos: [['Visto', cuando(b.visto) + ' (' + edadTxt(b) + ')'], ['Bandera', b.p.bandera], ['Tipo', b.p.tipoAis], ['Fuerza', u ? u.fz + ' (inferida ' + u.por + ')' : ''], ['Movimiento', b.p.mov], ['Destino', b.p.destino || 'no declarado'],
      ['Número IMO', i.imo], ['Señal (MMSI)', i.m], ['Distintivo', i.cs], ['Largo', i.largo ? nf(i.largo) + ' m' : ''], ['Calado', i.calado ? nf(i.calado, 1) + ' m' : '']],
    lista: b.p.lista.filter(x => /sancion|Fuerza probable/.test(x)), ctx: viejo ? ['Esta no es la posición actual: es la última que se recibió de este buque.'] : [], fuente: b.fuente,
    acciones: [['Ver en el mapa', () => irMapa({x: b.x, y: b.y, z: 6, capa: b.e ? 'estado' : 'todo', hora: b.vivo ? LIVE : Math.min(b.h, ULTIMA), viejas: viejo})]]});
}
function fichaAvion(a) {
  const m = X.modelos[a.t], enVivo = !!AIRE && AIRE.lista.includes(a);
  ficha({foto: fotoAvion(a), icono: 'avion', categoria: (a.mil ? 'Aeronave militar' : 'Aeronave') + ' · señal ADS-B abierta' + (enVivo ? ' · en vivo' : ''), titulo: m ? m.n : a.t ? 'Aeronave ' + a.t : 'Aeronave sin modelo declarado',
    datos: [['Modelo', a.t || 'no declarado'], ['Altitud', a.g ? 'en tierra' : a.a != null ? nf(a.a) + ' pies' : 'sin dato'], ['Velocidad', a.v != null ? nf(a.v) + ' nudos' : ''], ['Rumbo', a.c != null ? Math.round(a.c) + '°' : ''], ['Visto', cuando(enVivo ? AIRE.hora : X.aereo.hora)]],
    fuente: 'ADS-B abierto vía adsb.lol (ODbL), receptores de voluntarios · fuente única. No se publica matrícula ni operador.', ctx: ['No ver una aeronave no significa que no haya vuelos: las que no emiten o vuelan fuera de la cobertura no aparecen.'],
    acciones: [['Ver en el mapa', () => irMapa({x: a.x, y: a.y, z: 4, capa: 'aereo'})]]});
}
function fichaPunto(pt) {
  if (typeof pt === 'string') pt = S.puntos.find(p => p.i === pt);
  if (!pt) return;
  const i = pt.info, pos = pt.p || (pt.d[0] ? (pt.d[0].match(/-?[\d.]+/g) || []).slice(0, 2).map(Number) : null);
  ficha({foto: i.foto, icono: pt.i.startsWith('es') ? 'rio' : pt.i.startsWith('ev') ? 'alerta' : 'ancla', categoria: i.categoria, titulo: i.titulo, lista: (i.tipo || '').split(' · '), fuente: i.fuente, coord: i.coord,
    ctx: [i.ctx_t, ...(i.ctx || []), i.ctx_f], acciones: pos ? [['Ver en el mapa', () => irMapa({x: pos[0], y: pos[1], z: 5, capa: (pt.fam || '').split(' ')[0] || 'todo'})]] : []});
}
const PISTA_T = {small_airport: 'pista pequeña', medium_airport: 'aeródromo mediano', large_airport: 'aeropuerto grande', closed: 'pista marcada como cerrada', heliport: 'helipuerto'};
function fichaPista(q) {
  ficha({icono: 'avion', categoria: 'Pista de aterrizaje registrada · ' + pais(q.p), titulo: q.n || q.id,
    lista: [PISTA_T[q.t] || q.t, (q.m ? q.m + ', ' : '') + pais(q.p), q.ft ? 'elevación ' + q.ft + ' pies' : 'elevación sin dato', 'a unos ' + q.r + ' km del río y a unos ' + q.f + ' km del paso de frontera seca más cercano', 'código ' + q.id], coord: q.c,
    fuente: 'OurAirports (ourairports.com), registro público de aeródromos, dominio público · fuente única', ctx: ['Una pista registrada no implica nada ilícito. Las pistas clandestinas no figuran en ninguna base abierta.']});
}
const ETIQ_AM = {puerto: 'Puerto', area_portuaria: 'Área portuaria o terminal', ferry: 'Terminal de ferry', marina: 'Marina o club náutico', darsena: 'Dársena', atracadero: 'Atracadero', muelle: 'Muelle', rampa: 'Rampa', amarradero: 'Amarradero'};
function fichaAmarre(a) {
  ficha({icono: 'ancla', categoria: ETIQ_AM[a[0]] || 'Amarre', titulo: a[1] || (ETIQ_AM[a[0]] || 'Amarre') + ' sin nombre en el registro', coord: a[5].toFixed(4) + ', ' + a[4].toFixed(4),
    fuente: 'OpenStreetMap (colaboradores), licencia ODbL · fuente única. Instantánea fechada: puede faltar información o estar desactualizada.'});
}
const POSTE = {P: 'Policía', N: 'Prefectura o marina', G: 'Gendarmería', E: 'Ejército', A: 'Aduana o control'};
function fichaPuesto(q) {
  ficha({icono: 'escudo', categoria: 'Puesto en tierra · ' + pais(q.p), titulo: q.n, datos: [['Clase', POSTE[q.k] || 'Puesto de una fuerza'], ['País', pais(q.p)]],
    fuente: 'OpenStreetMap (colaboradores), licencia ODbL · fuente única. No es un padrón oficial de dependencias.', acciones: [['Ver en el mapa', () => irMapa({x: q.x, y: q.y, z: 14, capa: 'estado'})]]});
}
function fichaPaso(f) {
  ficha({sinFoto: true, icono: 'frontera', categoria: 'Paso de frontera seca · ' + f.p.join(' y '), titulo: f.n, datos: [['Tipo', f.tipo]], html: `<p style="font-size:13.5px">${esc(f.texto)}</p><ul class="d">${(f.urls || []).map(u => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.split('/')[2])} ↗</a></li>`).join('')}</ul>` + alrededor(f.x, f.y, 30),
    ctx: ['Son atribuciones de prensa y de organismos sobre lo que cruza por el lugar; no acusan a ninguna persona.'], acciones: [['Ver en el mapa', () => irMapa({x: f.x, y: f.y, z: 7, capa: 'fronteras'})]]});
}

/* ---------- ayudas de interfaz ---------- */
function tip(e, t) { const d = $('#tip'); if (!t) { d.style.opacity = 0; return; } d.textContent = t; d.style.opacity = 1; d.style.left = Math.min(e.clientX + 12, innerWidth - d.offsetWidth - 8) + 'px'; d.style.top = Math.max(6, e.clientY - 34) + 'px'; }
document.addEventListener('mousemove', e => { if (e.target.closest && e.target.tagName !== 'CANVAS') { const t = e.target.closest('[data-tip]'); tip(e, t ? t.dataset.tip : ''); } });

function barras(datos, {max, fmt = nf, color} = {}) {
  max = max || Math.max(1, ...datos.map(d => d[1]));
  return '<div class="barras">' + datos.map(d => `<div class="f" data-tip="${esc(d[0])}: ${esc(fmt(d[1]))}"><span>${esc(d[0])}</span><span><div class="p" style="width:${Math.max(0, d[1]) / max * 100}%${color || d[2] ? ';background:' + (d[2] || color) : ''}"></div></span><b class="num">${esc(fmt(d[1]))}</b></div>`).join('') + '</div>';
}
function columnas(vals, rotulos, {alto = 90, color = 'var(--serie)', unidad = '', cada = 1, apil = null, ancho = 320} = {}) {
  const W = ancho, n = vals.length, paso = W / n, max = Math.max(1, ...vals);
  return `<svg class="graf" viewBox="0 0 ${W} ${alto + 18}" role="img" aria-label="Serie: ${vals.join(', ')}"><line class="eje" x1="0" x2="${W}" y1="${alto}" y2="${alto}"/>` + vals.map((v, i) => {
    const x = i * paso + 1, a = v / max * (alto - 16), an = Math.max(1, paso - 2);
    let y = alto, seg = '';
    if (apil) apil[i].forEach(([val, c]) => { const hh = val / max * (alto - 16); y -= hh; seg += `<rect x="${x}" y="${y + .8}" width="${an}" height="${Math.max(0, hh - 1.6)}" fill="${c}"/>`; });
    else seg = v ? `<path d="M${x},${alto}v${-Math.max(0, a - 4)}q0,-4 4,-4h${Math.max(0, an - 8)}q4,0 4,4v${Math.max(0, a - 4)}z" fill="${color}"/>` : '';
    return `<g data-tip="${esc(rotulos[i])}: ${nf(v, v % 1 ? 1 : 0)} ${unidad}"><rect x="${x}" y="0" width="${an}" height="${alto}" fill="transparent"/>${seg}</g>` + (i % cada === 0 ? `<text x="${x + an / 2}" y="${alto + 13}" text-anchor="middle">${esc(rotulos[i])}</text>` : '') + (v === max ? `<text class="val" x="${x + an / 2}" y="${alto - a - 4}" text-anchor="middle">${nf(v, v % 1 ? 1 : 0)}</text>` : '');
  }).join('') + '</svg>';
}
/* tarjetas con "ver más": lista, cómo dibujar cada una y qué hacer al tocarla */
function rejilla(el, lista, carta, abrir, lote = movil() ? 6 : 16) {
  el.innerHTML = '<div class="fichas"></div><div style="text-align:center;margin-top:16px"><button class="btn">Ver más</button></div>';
  const g = $('.fichas', el), mas = $('.btn', el); let n = 0;
  const sumar = () => { g.insertAdjacentHTML('beforeend', lista.slice(n, n + lote).map((x, i) => `<button class="fc" data-n="${n + i}">${carta(x)}</button>`).join('')); n += lote; mas.style.display = n >= lista.length ? 'none' : ''; mas.textContent = `Ver más (quedan ${nf(Math.max(0, lista.length - n))})`; };
  g.onclick = e => { const b = e.target.closest('.fc'); if (b) abrir(lista[+b.dataset.n]); };
  mas.onclick = sumar;
  if (lista.length) sumar(); else el.innerHTML = '<div class="vacio">No hay resultados con esos filtros.</div>';
}
const cartaBuque = b => `<div class="foto">${fotoHtml(b.foto)}</div><div class="cu">${b.e ? `<span class="marca-e">▲ ${esc((unidadDe(b.n) || {}).fz || 'Fuerza del Estado')}</span>` : ''}<b>${esc(b.n)}</b><span>${esc(b.p.bandera)} · ${esc(b.p.tipo)}</span><span>${b.p.vel == null ? 'velocidad sin dato' : b.p.vel < .5 ? 'sin movimiento' : nf(b.p.vel, 1) + ' nudos'}</span>${reciente(b) ? `<span>visto ${edadTxt(b)}</span>` : `<span class="vieja">última posición: ${cuando(b.visto)}</span>`}</div>`;
const cartaAvion = a => `<div class="foto">${fotoHtml(fotoAvion(a), 'avion')}</div><div class="cu">${a.mil ? '<span class="marca-e">Militar</span>' : ''}<b>${esc((X.modelos[a.t] || {}).n || a.t || 'Sin modelo declarado')}</b><span>${a.g ? 'en tierra' : a.a != null ? nf(a.a) + ' pies de altitud' : 'altitud sin dato'}</span></div>`;
