/* Vistas, navegación, guía y recorrido. */
/* ---------- boletín de la Fundación ----------
   Mismo formulario de alta que usa fundacionkent.org: el correo va directo a la Fundación y el sitio confirma en otra pestaña. */
const BOLETIN = 'https://fundacionkent.org/wp-admin/admin-ajax.php?action=tnp&na=s';
const formBoletin = () => `<form class="boletin" method="post" action="${esc(BOLETIN)}" target="_blank" rel="noopener"><input type="hidden" name="nlang" value=""><input type="email" name="ne" required placeholder="Su correo" aria-label="Su correo para el boletín"><button type="submit" class="chip">Recibir el boletín</button></form><p class="boletin-nota">Al enviar, su correo queda en la lista del boletín de la Fundación. Puede darse de baja desde cualquier envío. Todavía no hay avisos automáticos de cambios de Ysyry. <a href="https://fundacionkent.org/politica-de-privacidad/" target="_blank" rel="noopener">Política de privacidad</a>.</p>`;

const RUTAS = [
  ['inicio', 'Inicio', 'inicio', 'Lo principal de hoy'],
  ['mapa', 'Mapa', 'mapa', 'Todas las capas del corredor y las últimas capturas, hora por hora'],
  ['embarcaciones', 'Embarcaciones', 'barco', 'Fichas de buques, aeronaves, puertos y muelles'],
  ['fuerzas', 'Fuerzas', 'escudo', 'Unidades del Estado que transmiten y puestos en tierra'],
  ['seguridad', 'Seguridad', 'alerta', 'Hechos detectados, libro de indicios y pulso por zona'],
  ['frontera', 'Triple Frontera', 'frontera', 'Triple Frontera, Itaipú y pasos sin río'],
  ['flujos', 'Flujos ilícitos', 'ancla', 'Rutas registradas por SIWA que usan el corredor'],
  ['rio', 'El río', 'rio', 'Nivel, cotas de alerta y calados'],
  ['actores', 'Actores', 'actores', 'Quién es quién, qué se sabe y qué no'],
  ['prospectiva', 'Prospectiva', 'pros', 'Preguntas con probabilidad y alertas de FEMÓNOE'],
  ['metodo', 'Método', 'metodo', 'Límites, fuentes en vivo y datos abiertos']
];
let mapaActivo = null, destino = null;
const actual = () => (location.hash.replace('#/', '') || 'inicio').split('?')[0];
function ir(r) { if (actual() === r) pintar(); else location.hash = '#/' + r; }
function irMapa(d) { destino = d; cerrarFicha(); ir('mapa'); }

const cab = (ruta, extra = '') => { const r = RUTAS.find(x => x[0] === ruta); return `<div class="titulo-v"><canvas class="ondas"></canvas><div class="in"><div class="miga">Ysyry · Hidrovía Paraguay-Paraná</div><h1>${r[1] === 'El río' ? 'El río' : r[1]}</h1><p>${r[3]}.${extra}</p></div></div>`; };
const sec = (titulo, sub, cuerpo, id = '') => `<section class="sec" ${id ? `id="${id}"` : ''}><h2>${titulo}</h2>${sub ? `<p class="sub">${sub}</p>` : ''}${cuerpo}</section>`;
const kpi = (n, k, v = '', al = false, href = '') => `<${href ? `a href="${href}"` : 'div'} class="kpi${al ? ' al' : ''}"><b class="num">${esc(n)}</b><span>${esc(k)}</span>${v ? `<small>${esc(v)}</small>` : ''}</${href ? 'a' : 'div'}>`;
const tabla = (cabecera, filas) => `<div class="tabla"><table class="apilable"><thead><tr>${cabecera.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${filas.map(f => `<tr>${f.map((c, i) => `<td data-c="${esc(cabecera[i])}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const NIVEL = {fuerte: 'Fuerte', corroborado: 'Corroborado', fuente: 'Fuente única', calificado: 'Calificado por SIWA', contexto: 'Contexto', estado: 'Estado de cobertura'};
const cuentaPor = (l, f) => Object.entries(l.reduce((a, x) => { const k = f(x); if (k) a[k] = (a[k] || 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]);

/* ---------- INICIO ---------- */
const cifrasInicio = () => [[nf(recientes().length), `embarcaciones con posición de las últimas 2 h (${corte()})`], [nf(estadosEnCaptura()), 'del Estado, con la fuerza inferida por el nombre'], [nf(S.marcos.length), 'capturas horarias de AIS del 24/12; el AIS no cubre el río alto'], [nf(S.amarres.length), 'puertos, muelles y amarraderos en OpenStreetMap']].map(c => `<div><b class="num">${esc(c[0])}</b><small>${esc(c[1])}</small></div>`).join('');
const notaInicio = () => `${VIVO ? 'Posiciones en vivo, ' + hhmm(VIVO.hora) : 'Posiciones de la captura de las ' + horaTxt(ULTIMA) + ' del 24/12'}. Toque un punto para ver su ficha.`;
const VISTAS = {};
VISTAS.inicio = () => ({
  html: portadaRio() + bloqueAgua() + bloquePuntos() + `<div class="hero"><canvas id="h-mapa" aria-label="Mapa del corredor"></canvas><svg class="malv" viewBox="-14 -6 92 162" role="img" aria-label="Ubicación del corredor en la Argentina, con las Islas Malvinas"><path d="${S.argentina}"/><rect x="${S.corredor[0]}" y="${S.corredor[1]}" width="${S.corredor[2]}" height="${S.corredor[3]}" fill="none" stroke="#FB6500" stroke-width="2"/><text x="32" y="142">Argentina</text><text x="32" y="153">con Malvinas</text></svg><div class="in">
    <div class="miga">El corredor en tres dimensiones</div><h2>Gírelo y toque una embarcación.</h2>
    <div class="cifras" id="h-cifras">${cifrasInicio()}</div>
   </div><div class="nota-mapa" id="h-nota">${notaInicio()}</div></div>
  <div class="env">
  ${sec('Seguridad hoy', esc(S.seg_sub).replace('tocá una tarjeta para verla en el mapa o en el libro de indicios', 'toque una tarjeta para ir al detalle'), `<div class="rej r4">${S.kpis.map(k => {
    const h = k.act === 'tab:fronteras' ? '#/frontera' : k.act === 'tab:flujos' ? '#/flujos' : '#/seguridad';
    return kpi(k.n, k.k, k.v, +k.n > 0, h); }).join('')}</div>`)}
  ${bloqueItaipu()}
  ${sec('Fuerzas que se ven en el río', 'Primero las que transmitieron en las últimas 2 h; las demás muestran cuándo se las vio por última vez. No ver una unidad no significa que el Estado no esté.', `<div id="h-fuerzas"></div><p style="margin-top:12px"><a href="#/fuerzas">Ver todas las fuerzas y puestos →</a></p>`)}
  ${sec('Lo último', 'Hechos detectados en titulares de prensa y organismos, sin verificar.', `<ul class="linea-t">${S.ultimo.map(u => `<li><button data-ev="${u.i}"><span class="f">${esc(u.f)}</span><span class="t">${esc(u.tipo)}</span><span><b>${esc(u.x)}</b><small>${esc(u.l)}${u.cant ? ' · ' + esc(u.cant) : ''}</small></span><span class="ev ev-fuente">${esc(u.e)}</span></button></li>`).join('')}</ul>`)}
  ${sec('Pulso por zona · últimas capturas', 'Buques con posición de las 2 h previas a cada captura del 24/12, tramo por tramo. Un tramo vacío puede ser un tramo sin cobertura.', `<div class="rej auto">${S.zonas.map((z, i) => { const p = S.pulso[z.id], sin = !p.capturas_con_datos; return `<div class="carta"><div class="miga" style="color:var(--suave)">Zona ${i + 1}</div><h3>${esc(z.nombre)}</h3><div style="font-size:58px;line-height:1.05;letter-spacing:-.04em;font-weight:700;color:var(--serie)" class="num">${sin ? '—' : nf(p.mediana, p.mediana % 1 ? 1 : 0)}</div><p class="sub">${sin ? 'sin datos en estas capturas' : 'buques por captura (mediana) · ' + p.en_movimiento + ' en movimiento'}</p>${sin ? '' : columnas(p.serie, p.horas, {alto: 64, cada: 4, unidad: 'buques'})}<button class="chip" data-zona="${i}">Ver en el mapa →</button></div>`; }).join('')}</div>`)}
  ${bloquePaises()}
  ${sec('Todo el sitio', '', `<div class="rej auto explora">${RUTAS.slice(1).map(r => `<a href="#/${r[0]}"><div class="carta">${ico(r[2])}<h3>${r[1]}</h3><p>${r[3]}.</p></div></a>`).join('')}</div>`)}
  </div>`,
  init() {
    pedirFemonoe();
    const rio = iniciarPortadaRio(); iniciarAgua(); const puntos = iniciarPuntos(); iniciarItaipu();
    mapaActivo = new Mapa($('#h-mapa'), {interactivo: false, sinPuertos: true, margenInf: 34, capas: ['rutas', 'buques', 'estado', 'aviones', 'puertos', 'eventos', 'pasos', 'ciudades'], margenIzq: 520, caja: [330, 110, 690, 915]});
    rejilla($('#h-fuerzas'), estados(), cartaBuque, fichaBuque, movil() ? 3 : 4);
    $$('[data-ev]').forEach(b => b.onclick = () => fichaPunto(b.dataset.ev));
    $$('[data-zona]').forEach(b => b.onclick = () => { if (!b.closest('.sec')) return; const z = S.zonas[+b.dataset.zona]; irMapa({x: z.x, y: z.y, z: 3, capa: 'comercio'}); });
    $('#tour').onclick = () => recorrido(0);
    this.vivo = () => { rio.vivo(); puntos && puntos.vivo(); $('#h-cifras').innerHTML = cifrasInicio(); $('#h-nota').textContent = notaInicio(); rejilla($('#h-fuerzas'), estados(), cartaBuque, fichaBuque, movil() ? 3 : 4); };
  }
});

/* ---------- MAPA ---------- */
/* Mapa de VesselFinder con su código oficial de inserción. Sólo se carga si la persona lo pide: hasta entonces no hay pedidos a terceros. */
function abrirVF() {
  const caja = document.createElement('div'); caja.className = 'vf-caja';
  caja.innerHTML = `<div class="vf-nota"><p><b>Barcos en vivo, mapa de VesselFinder.</b> Desde el 1/1/2027 Ysyry no recibe posiciones propias y no guarda ni analiza las de este mapa. Casi no cubre el río Paraguay: un tramo sin barcos no significa que no haya tráfico. Los barcos pueden tardar en aparecer; si no se ven, acerque el mapa con el botón +.</p><button type="button" class="chip">Volver al mapa de Ysyry</button></div><iframe title="Mapa de barcos en vivo de VesselFinder"></iframe>`;
  $('#vista .mapa-v').appendChild(caja);
  caja.querySelector('button').onclick = () => caja.remove();
  const f = caja.querySelector('iframe'), alto = Math.max(280, f.clientHeight - 4);
  f.srcdoc = `<!doctype html><body style="margin:0;overflow:hidden"><script>var width="100%",height="${alto}",latitude="-33.40",longitude="-59.40",zoom="${movil() ? 7 : 8}",names=false;<\/script><script src="https://www.vesselfinder.com/aismap.js"><\/script></body>`;
}
VISTAS.mapa = () => ({
  completo: true,
  html: `<div class="mapa-v"><canvas id="m" aria-label="Mapa interactivo del corredor"></canvas>
   <button type="button" id="vf-abrir" class="chip vf-boton">Barcos en vivo (VesselFinder)</button>
   <button id="m-plegar" class="vidrio">☰ Capas y búsqueda</button>
   <div class="m-izq vidrio" id="m-izq"><h2>Mapa del corredor</h2>
     <h4>Buscar en el mapa</h4><input id="m-q" placeholder="Buque, puerto, escala…" autocomplete="off"><div class="m-res" id="m-res"></div>
     <h4>Vistas</h4><div class="chips" id="m-pre">${PRESETS.map(p => `<button class="chip" data-p="${p[0]}" aria-pressed="${p[0] === 'todo'}">${p[1]}</button>`).join('')}</div>
     <h4>Acercar a</h4><div class="chips">${[['Corredor', 0], ['Río de la Plata', 4], ['Rosario', 3], ['Confluencia', 6], ['Asunción', 2], ['Triple Frontera', 1], ['Frontera seca', 7], ['Pantanal', 5]].map(l => `<button class="chip" data-l="${l[1]}">${l[0]}</button>`).join('')}</div>
     <h4>Capas</h4><div class="chips" id="m-capas">${CAPAS.map(c => `<button class="chip" data-c="${c[0]}">${c[1]}</button>`).join('')}</div>
     <h4>Imagen satelital</h4><div class="chips" id="m-sat">${[['', 'Apagada'], ['goes', 'GOES-East'], ['viirs', 'VIIRS']].filter(s => !s[0] || S.sat[s[0]]).map((s, i) => `<button class="chip" data-s="${s[0]}" aria-pressed="${i === 0}">${s[1]}</button>`).join('')}</div>
     <p style="font-size:11px;color:#667B89;margin-top:6px" id="m-satt"></p>
     <h4>Símbolos</h4>${leyendaHtml()}
     <p style="font-size:11px;color:#667B89;margin-top:10px">Geometría y posiciones de Ysyry. Los puntos que corren por los ríos sólo indican el sentido de la corriente: no son embarcaciones.</p>
   </div>
   <button id="m-plata" class="vidrio" aria-label="Acercar al Río de la Plata"><canvas></canvas><span>Río de la Plata · toque para entrar</span></button>
   <button id="m-leer" class="vidrio">ⓘ Lectura</button>
   <aside class="m-der vidrio" id="m-der"><div class="m-tabs"><button data-t="vista" aria-pressed="true">En esta vista</button><button data-t="tramo" aria-pressed="false">Por tramo</button></div>
     <div id="m-t-vista"><p class="m-nota" id="m-cap"></p><div class="m-vista" id="m-vista"></div><p class="m-nota">Las cifras cuentan lo que se ve. Toque una para mostrar u ocultar su capa.</p><p class="m-nota" id="m-av"></p></div>
     <div id="m-t-tramo" hidden></div>
   </aside>
   <div class="zoom"><button class="vidrio" id="z-mas" aria-label="Acercar">+</button><button class="vidrio" id="z-menos" aria-label="Alejar">−</button><button class="vidrio" id="z-todo" aria-label="Ver todo">↺</button></div>
   <div class="tiempo vidrio"><button id="play" class="chip" style="color:#fff;background:#FB6500;border:0">▶</button><input type="range" id="hora" min="0" max="${ultimaH()}" value="${ultimaH()}" aria-label="Hora de la captura"><b id="hora-t" class="num"></b></div>
  </div>`,
  init() {
    $('#vf-abrir').onclick = abrirVF;
    const M = mapaActivo = new Mapa($('#m'), {margenIzq: 290, margenDer: 270, margenInf: 72, caja: [330, 130, 700, 922], alCambiar: l => { $('#m-vista').innerHTML = l.map(([t, n, c]) => `<button data-v="${c}" aria-pressed="${M.capas.has(c)}" class="${n ? '' : 'cero'}" title="Mostrar u ocultar"><b class="num">${nf(n)}</b><span>${t}</span></button>`).join(''); $$('#m-vista button').forEach(b => b.onclick = () => { const c = b.dataset.v; M.capas.has(c) ? M.capas.delete(c) : M.capas.add(c); marcarCapas(); M.sucio = true; }); }});
    const contar = () => {
      $('#m-cap').textContent = M.hora > ULTIMA ? 'En vivo, ' + hhmm(VIVO.hora) + ': posiciones de las últimas 2 h.' : 'Captura de las ' + horaTxt(M.hora) + ', 24/12: posiciones de las 2 h previas.';
      $('#m-av').textContent = AIRE && M.hora > ULTIMA ? '' : 'Sin capa aérea para esta hora.';
      $('#hora').max = ultimaH(); $('#hora').value = M.hora; $('#hora-t').textContent = horaDe(M.hora); M.sucio = true;
    };
    const tramos = () => {
      $('#m-t-tramo').innerHTML = lecturas().map((l, i) => `<button class="tramo" data-tr="${i}"><b>${esc(l.z.nombre)}</b><small>${esc(l.z.desc)}</small><span class="tr-g"><span><i class="num">${l.buques}</i>buques</span><span><i class="num">${l.estado}</i>del Estado</span><span><i class="num">${l.hechos}</i>hechos</span><span><i class="num">${l.puestos}</i>puestos</span><span><i class="num">${l.pasos}</i>pasos</span><span><i class="num">${l.pistas}</i>pistas</span></span>${l.ciego ? `<em>${nf(l.ciego)} km de río sin señal reciente (capturas del 24/12)</em>` : ''}${l.ultimos.map(h => `<span class="tr-h">${esc(h.f.slice(8) + '/' + h.f.slice(5, 7))} · ${esc(h.n)}</span>`).join('')}</button>`).join('') + '<p class="m-nota">Recuento a menos de 200 km del río. Los hechos son titulares sin verificar y no son una tasa.</p>';
      $$('[data-tr]').forEach(b => b.onclick = () => { M.sel = null; M.encuadrar([[430, 780, 580, 900], [380, 710, 470, 790], [390, 525, 540, 720], [490, 400, 690, 535], [460, 150, 620, 480]][+b.dataset.tr]); $('#m-der').classList.remove('abierto'); });
    };
    this.vivo = () => { contar(); tramos(); };
    const marcarCapas = () => $$('#m-capas .chip').forEach(b => b.setAttribute('aria-pressed', M.capas.has(b.dataset.c)));
    const preset = p => { M.capas = new Set(CAPAS_DE[p] || CAPAS_DE.todo); $$('#m-pre .chip').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === p)); marcarCapas(); M.sucio = true; };
    $$('#m-pre .chip').forEach(b => b.onclick = () => preset(b.dataset.p));
    $$('#m-capas .chip').forEach(b => b.onclick = () => { const c = b.dataset.c; M.capas.has(c) ? M.capas.delete(c) : M.capas.add(c); marcarCapas(); M.sucio = true; });
    $$('#m-sat .chip').forEach(b => b.onclick = () => { M.sat = b.dataset.s; $$('#m-sat .chip').forEach(x => x.setAttribute('aria-pressed', x === b)); const i = S.satinfo[M.sat]; $('#m-satt').textContent = i ? `Imagen de NASA GIBS, ${i.capa}, ${i.tiempo.replace('T', ' ').slice(0, 16)} UTC. No es en vivo.` : ''; M.sucio = true; });
    const LUGARES = [[330, 130, 700, 922], [628, 425, 688, 475], [505, 405, 580, 470], [385, 735, 470, 800], [440, 790, 620, 920], [460, 90, 620, 300], [440, 440, 540, 560], [560, 280, 680, 380]];
    $$('[data-l]').forEach(b => b.onclick = () => { M.sel = null; M.encuadrar(LUGARES[+b.dataset.l]); $('#m-izq').classList.remove('abierto'); });
    $('#z-mas').onclick = () => M.zoom(1.5); $('#z-menos').onclick = () => M.zoom(1 / 1.5); $('#z-todo').onclick = () => { M.sel = null; M.encuadrar(LUGARES[0]); };
    $('#hora').oninput = e => { M.hora = +e.target.value; contar(); };
    let reloj = null;
    $('#play').onclick = () => { if (reloj) { clearInterval(reloj); reloj = null; $('#play').textContent = '▶'; return; } $('#play').textContent = '❚❚'; reloj = setInterval(() => { if (!M.cv.isConnected) return clearInterval(reloj); M.hora = (M.hora + 1) % (ultimaH() + 1); contar(); }, 900); };
    $('#m-plegar').onclick = () => { $('#m-der').classList.remove('abierto'); $('#m-izq').classList.toggle('abierto'); };
    $('#m-leer').onclick = () => { $('#m-izq').classList.remove('abierto'); $('#m-der').classList.toggle('abierto'); };
    $$('.m-tabs button').forEach(b => b.onclick = () => { $$('.m-tabs button').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#m-t-vista').hidden = b.dataset.t !== 'vista'; $('#m-t-tramo').hidden = b.dataset.t !== 'tramo'; });
    $('#m-q').oninput = e => { const r = buscarTodo(e.target.value).filter(x => x.punto).slice(0, 7); $('#m-res').innerHTML = r.map((x, i) => `<button data-i="${i}">${esc(x.t)}<small>${esc(x.s)}</small></button>`).join(''); $$('#m-res button').forEach(b => b.onclick = () => { const x = r[+b.dataset.i]; $('#m-izq').classList.remove('abierto'); if (x.punto.capa && !M.capas.has(x.punto.capa)) { M.capas.add(x.punto.capa); marcarCapas(); } M.ir(x.punto.x, x.punto.y, 6); x.abrir(); }); };
    const recuadro = new Mapa($('#m-plata canvas'), {interactivo: false, sinGuias: true, capas: ['rutas', 'ciudades', 'puertos', 'buques', 'estado'], caja: [462, 797, 622, 878], margenInf: 24});
    recuadro.cv.onclick = null;
    $('#m-plata').onclick = () => { M.sel = null; M.encuadrar(LUGARES[4]); };
    marcarCapas(); contar(); tramos();
    if (destino) { const d = destino; destino = null; preset(d.capa || 'todo'); if (d.viejas) { M.capas.add('viejas'); marcarCapas(); } if (d.hora != null) { M.hora = d.hora; contar(); } if (d.z !== 1) setTimeout(() => M.ir(d.x, d.y, d.z || 5), 60); }
  }
});

/* ---------- EMBARCACIONES ---------- */
const kpisEmb = () => kpi(nf(recientes().length), 'con posición de las últimas 2 h', corte()) + kpi(nf(catalogo().filter(b => !reciente(b)).length), 'con posición vieja, aparte', 'última posición conocida') + kpi(nf(estadosEnCaptura()), 'del Estado con posición reciente', 'fuerza inferida por el nombre') + kpi(nf(S.amarres.length), 'puertos, muelles y amarraderos', 'OpenStreetMap, fuente única');
const barrasEmb = () => { const l = catalogo().filter(reciente); return `<div class="carta"><h3>Por tipo declarado</h3>${barras(cuentaPor(l, b => b.p.tipo))}</div><div class="carta"><h3>Por bandera (las 8 primeras)</h3>${barras(cuentaPor(l, b => b.p.bandera).slice(0, 8))}</div>
      <div class="carta"><h3>En cada captura del 24/12</h3><p class="sub">Embarcaciones con posición de las 2 h previas.</p>${columnas(S.marcos.map((m, i) => recientes(i).length), S.horas.map(h => h.slice(11, 13) + ' h'), {alto: 130, cada: 2, unidad: 'embarcaciones'})}</div>`; };
const notaAire = () => AIRE ? `En vivo, ${hhmm(AIRE.hora)}: aeronaves livianas, militares y helicópteros, con la misma regla del sitio. No se publica matrícula ni operador. Las fotos son del modelo, no de la aeronave.` : `Sin capa aérea en vivo en este momento. Los aviones de línea y de carga quedan afuera.`;
VISTAS.embarcaciones = () => {
  const porAm = cuentaPor(S.amarres, a => ETIQ_AM[a[0]]);
  const tipos = cuentaPor(catalogo(), b => b.p.tipo);
  return {
    html: cab('embarcaciones') + bloquePuntos() + `<div class="env">
    <div class="rej r4" id="e-kpi">${kpisEmb()}</div>
    <div class="rej r3" style="margin-top:14px" id="e-barras">${barrasEmb()}</div>
    ${sec('Fichas', 'Toque una tarjeta para ver su ficha. “Foto del mismo casco” coincide por número IMO; “imagen ilustrativa” muestra el tipo, no esa embarcación.', `<div class="tabs" role="tablist">${[['b', 'Buques'], ['a', 'Aeronaves (' + aviones().length + ')'], ['p', 'Puertos y muelles']].map((t, i) => `<button role="tab" data-t="${t[0]}" aria-selected="${i === 0}">${t[1]}</button>`).join('')}</div>
      <div id="t-b"><div class="campo"><input id="fb-q" placeholder="Nombre, número IMO o distintivo"><select id="fb-a" aria-label="Antigüedad de la posición"><option value="r">Posición de las últimas 2 h</option><option value="">Todas, también las viejas</option></select><select id="fb-t" aria-label="Tipo"><option value="">Todos los tipos</option>${tipos.map(t => `<option>${esc(t[0])}</option>`).join('')}</select><select id="fb-b" aria-label="Bandera"><option value="">Todas las banderas</option>${cuentaPor(catalogo(), b => b.p.bandera).map(t => `<option>${esc(t[0])}</option>`).join('')}</select><select id="fb-e" aria-label="Filtro"><option value="">Todas</option><option value="e">Del Estado</option><option value="m">En movimiento</option><option value="f">Con foto del mismo casco</option></select></div><p class="sub" id="fb-n"></p><div id="fb"></div></div>
      <div id="t-a" hidden><p class="sub" style="margin-bottom:12px" id="a-nota">${notaAire()}</p><div id="fa"></div></div>
      <div id="t-p" hidden><div class="rej r2"><div class="carta"><h3>Qué hay registrado</h3>${barras(porAm)}</div><div class="carta"><h3>Buscar un puerto o muelle</h3><div class="campo"><input id="fp-q" placeholder="Nombre"></div><div id="fp" class="m-res" style="max-height:220px;overflow:auto"></div></div></div>
        <h3 style="margin:18px 0 8px">Operadores según OpenStreetMap</h3>${tabla(['Operador', 'Puntos', 'Tramo', 'Ejemplos'], S.operadores.map(f => f.map(c => c.h)))}</div>`)}
    </div>`,
    init() {
      const puntos = iniciarPuntos();
      $$('[role=tab]').forEach(b => b.onclick = () => { $$('[role=tab]').forEach(x => x.setAttribute('aria-selected', x === b)); ['b', 'a', 'p'].forEach(t => $('#t-' + t).hidden = t !== b.dataset.t); });
      const filtrar = () => {
        const q = norm($('#fb-q').value), t = $('#fb-t').value, b = $('#fb-b').value, e = $('#fb-e').value;
        const a = $('#fb-a').value, l = ordenar(catalogo()).filter(x => (!a || reciente(x)) && (!q || norm(x.n + ' ' + (x.id ? (x.id.imo || '') + ' ' + (x.id.cs || '') : '')).includes(q)) && (!t || x.p.tipo === t) && (!b || x.p.bandera === b) && (!e || (e === 'e' && x.e) || (e === 'm' && x.p.vel >= .5) || (e === 'f' && x.foto && !x.foto.ilus)));
        $('#fb-n').textContent = nf(l.length) + (l.length === 1 ? ' embarcación' : ' embarcaciones'); rejilla($('#fb'), l, cartaBuque, fichaBuque);
      };
      ['fb-q', 'fb-a', 'fb-t', 'fb-b', 'fb-e'].forEach(i => $('#' + i).oninput = filtrar); filtrar();
      rejilla($('#fa'), aviones(), cartaAvion, fichaAvion);
      this.vivo = () => { puntos && puntos.vivo(); $('#e-kpi').innerHTML = kpisEmb(); $('#e-barras').innerHTML = barrasEmb(); $('#a-nota').textContent = notaAire(); $('[data-t="a"]').textContent = 'Aeronaves (' + aviones().length + ')'; filtrar(); rejilla($('#fa'), aviones(), cartaAvion, fichaAvion); };
      const puertos = () => { const q = norm($('#fp-q').value), l = S.amarres.filter(a => a[1] && norm(a[1]).includes(q)).slice(0, 40); $('#fp').innerHTML = l.map((a, i) => `<button data-i="${i}" style="background:var(--fondo)">${esc(a[1])}<small style="color:var(--suave)">${ETIQ_AM[a[0]]}</small></button>`).join('') || '<div class="vacio">Sin coincidencias.</div>'; $$('#fp button').forEach(x => x.onclick = () => fichaAmarre(l[+x.dataset.i])); };
      $('#fp-q').oninput = puertos; puertos();
    }
  };
};

/* ---------- FUERZAS ---------- */
const kpisFz = () => { const e = estados(), r = estadosEnCaptura(); return kpi(nf(r), 'embarcaciones del Estado con posición de las últimas 2 h', corte()) + kpi(nf(e.length - r), 'más, sólo con su última posición conocida', 'no es su posición actual') + kpi(nf(X.puestos.length), 'puestos en tierra mapeados', 'OpenStreetMap, no es un padrón oficial') + kpi(nf(X.puestos.filter(q => q.tf).length), 'de ellos en la Triple Frontera', 'país cotejado uno por uno', false, '#/frontera'); };
VISTAS.fuerzas = () => {
  const porPais = ['PY', 'BR', 'AR', 'UY', 'BO'].map(p => [p, X.puestos.filter(q => q.p === p)]).filter(x => x[1].length);
  const clases = Object.keys(POSTE).filter(k => X.puestos.some(q => q.k === k)).concat([...new Set(X.puestos.map(q => q.k))].filter(k => !POSTE[k]));
  const COL = {P: 'var(--agua)', N: '#FB6500', G: '#667B89', E: '#C6C6C5', A: '#606060'};
  return {
    html: cab('fuerzas') + `<div class="env">
    <div class="rej r4" id="u-kpi">${kpisFz()}</div>
    ${sec('Embarcaciones del Estado', 'La fuerza se infiere del nombre que transmite cada una y puede ser incorrecta. Primero las que transmitieron en las últimas 2 h; las demás muestran cuándo se las vio por última vez. Las que apagan el AIS o no lo tienen no aparecen: no ver una unidad no significa que el Estado no esté.', `<div id="fu"></div>
       <div class="carta" style="margin-top:14px"><h3>Unidades con posición reciente en cada captura del 24/12</h3>${columnas(S.marcos.map((m, i) => recientes(i).filter(x => x[4]).length), S.horas.map(h => h.slice(11, 13) + ' h'), {alto: 90, unidad: 'unidades', color: '#FB6500', ancho: movil() ? 320 : 1160})}</div>`)}
    ${sec('Puestos en tierra', 'Policía, prefectura o marina, gendarmería, ejército y aduana que figuran en el mapa colaborativo a lo largo del corredor.', `<div class="rej r2"><div class="mini"><canvas id="mf"></canvas><div class="zoom"><button class="vidrio" data-z="1.6">+</button><button class="vidrio" data-z=".62">−</button></div></div>
       <div class="carta"><h3>Por país y clase</h3>${porPais.map(([p, l]) => `<div style="margin:10px 0"><div style="display:flex;justify-content:space-between;font-size:13px;font-weight:700"><span>${pais(p)}</span><span class="num">${l.length}</span></div><div class="apil" style="width:${l.length / Math.max(...porPais.map(x => x[1].length)) * 100}%">${clases.map(k => { const n = l.filter(q => q.k === k).length; return n ? `<i style="flex:${n};background:${COL[k] || '#667B89'}" data-tip="${pais(p)} · ${POSTE[k] || 'Otra'}: ${n}"></i>` : ''; }).join('')}</div></div>`).join('')}<div class="leyenda">${clases.map(k => `<span><i style="background:${COL[k] || '#667B89'}"></i>${POSTE[k] || 'Otra'}</span>`).join('')}</div></div></div>
       <div class="campo" style="margin-top:14px"><input id="pq" placeholder="Buscar puesto o localidad"><select id="pp"><option value="">Todos los países</option>${porPais.map(x => `<option value="${x[0]}">${pais(x[0])}</option>`).join('')}</select></div><div id="pl" class="rej auto"></div>`)}
    ${sec('Organismos del corredor', '', S.actores.filter(g => /Estado/.test(g.grupo)).map(g => `<div class="rej">${g.items.map(actorHtml).join('')}</div>`).join(''))}
    </div>`,
    init() {
      rejilla($('#fu'), estados(), cartaBuque, fichaBuque, 12);
      this.vivo = () => { $('#u-kpi').innerHTML = kpisFz(); rejilla($('#fu'), estados(), cartaBuque, fichaBuque, 12); };
      const M = mapaActivo = new Mapa($('#mf'), {capas: ['rutas', 'provincias', 'puestos', 'estado', 'ciudades'], caja: [360, 260, 700, 880]});
      $$('[data-z]').forEach(b => b.onclick = () => M.zoom(+b.dataset.z));
      const lista = () => { const q = norm($('#pq').value), p = $('#pp').value, l = X.puestos.filter(x => (!p || x.p === p) && norm(x.n).includes(q));
        $('#pl').innerHTML = l.map((x, i) => `<button class="kpi" data-i="${i}" style="padding:10px 14px"><span style="margin:0">${esc(x.n)}</span><small>${pais(x.p)} · ${POSTE[x.k] || 'Puesto'}</small></button>`).join('') || '<div class="vacio">Sin coincidencias.</div>';
        $$('#pl button').forEach(b => b.onclick = () => fichaPuesto(l[+b.dataset.i])); };
      $('#pq').oninput = lista; $('#pp').oninput = lista; lista();
    }
  };
};
const actorHtml = a => `<details class="d"><summary><span>${esc(a.n)}<br><small style="color:var(--suave);font-weight:500">${esc(a.zonas)}</small></span></summary><div class="c prosa">${a.h}</div></details>`;

/* ---------- SEGURIDAD ---------- */
const filasPulso = () => S.pulso_tabla.map((f, i) => { const p = S.pulso[S.zonas[i].id], c = f.map(x => x.h); if (!p.capturas_con_datos || c.length < 8) return c;
  c[1] = nf(p.mediana, p.mediana % 1 ? 1 : 0); c[2] = nf(p.distintos); c[3] = `${p.en_movimiento} en movimiento (más de 1 nudo) · ${p.detenidos} detenidos o fondeados · ${p.sin_velocidad} sin velocidad informada`;
  c[4] = `${p.estado_serie.filter(n => n > 0).length} de ${p.serie.length} capturas (${p.estado_distintos} ${p.estado_distintos === 1 ? 'unidad' : 'unidades'})`; return c; });
const CAB_PULSO = ['Zona', 'Buques por captura (mediana)', 'Distintos en 24 h', 'En la última captura', 'Unidades del Estado visibles', 'Comparación con su propia historia', 'Hechos informados en la zona', 'Contexto de las provincias que toca (SIWA)'];
/* la zona sin datos trae una sola celda para las cuatro primeras cifras, igual que en el sitio */
const tablaPulso = () => `<div class="tabla"><table class="apilable"><thead><tr>${CAB_PULSO.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${filasPulso().map(f => { const salto = CAB_PULSO.length - f.length; return `<tr>${f.map((c, i) => `<td${i === 1 && salto ? ` colspan="${salto + 1}"` : ''} data-c="${esc(CAB_PULSO[i > 1 ? i + salto : i])}">${c}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div>`;
VISTAS.seguridad = () => {
  const H = S.escaner.map(f => ({f: f[0].t, t: f[1].t, l: f[2].t, x: f[3].t, m: f[4].h, c: f[5].t}));
  const dias = [...new Set(H.map(h => h.f))].sort(), tipos = cuentaPor(H, h => h.t);
  const COL = ['var(--agua)', '#FB6500', '#667B89', '#C6C6C5', '#606060', '#00233B', '#667B89'];
  const color = t => COL[tipos.findIndex(x => x[0] === t)] || '#667B89';
  const niveles = Object.keys(NIVEL);
  return {
    html: cab('seguridad', ' Son indicios con su nivel de evidencia, no hechos confirmados.') + `<div class="env">
    <div class="rej r4">${S.kpis.map(k => kpi(k.n, k.k, k.v, +k.n > 0)).join('')}</div>
    ${(S.verificados || []).length ? sec('Hechos verificados por la dirección', 'Revisados a mano, con al menos dos fuentes independientes. Lo que tiene una sola fuente va rotulado aparte.', S.verificados.map(v => `<article class="carta" style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:8px"><span class="miga" style="color:var(--suave);margin:0">${esc(v.lugar)} · ${esc(v.fecha)}</span><span class="ev ev-${v.nivel}">${esc(v.rotulo)}</span></div><h3>${esc(v.titulo)}</h3><p style="font-size:13.5px">${esc(v.texto)}</p><p style="font-size:13px"><b>No verificado (fuente única):</b> ${esc(v.no_verificado)}</p><p style="font-size:13px"><b>Lo que no sabemos:</b> ${esc(v.no_sabemos)}</p><p style="font-size:13px"><b>Fuentes:</b> ${v.fuentes.map(f => `<a href="${esc(f[1])}" target="_blank" rel="noopener">${esc(f[0])}</a>`).join(' · ')}</p></article>`).join(''), 'verificados') : ''}
    ${sec('Hechos detectados · últimos 14 días', S.escaner_sub.replace(/Los rombos del mapa/, 'Los puntos celestes del mapa'), `<div class="rej r2"><div class="carta"><h3>Por tipo</h3>${barras(tipos.map(t => [t[0], t[1], color(t[0])]))}<h3 style="margin-top:16px">Por día en que se detectó</h3>${barras(dias.map(d => [fecha(d), H.filter(h => h.f === d).length]))}</div>
       <div class="carta"><h3>Lugares más nombrados</h3>${barras(cuentaPor(H, h => h.l).slice(0, 10))}</div></div>
       <div class="chips" style="margin:14px 0" id="hf"><button class="chip" data-t="" aria-pressed="true">Todos</button>${tipos.map(t => `<button class="chip" data-t="${esc(t[0])}" aria-pressed="false"><i style="background:${color(t[0])}"></i>${esc(t[0])}</button>`).join('')}</div><div id="hl"></div>`)}
    ${sec('Libro de indicios por zona', S.indicios_sub, `<div class="carta"><h3>Cuánta evidencia hay en cada tramo</h3>${S.indicios.map(z => `<div style="margin:10px 0"><div style="font-size:12.5px;font-weight:700;display:flex;justify-content:space-between"><span>${esc(z.zona)}</span><span>${z.items.length}</span></div><div class="apil">${niveles.map(n => { const c = z.items.filter(i => i.nivel === n).length; return c ? `<i style="flex:${c};background:var(--ev-${n})" data-tip="${esc(z.zona)} · ${NIVEL[n]}: ${c}"></i>` : ''; }).join('')}</div></div>`).join('')}<div class="leyenda">${niveles.map(n => `<span><i style="background:var(--ev-${n})"></i>${NIVEL[n]}</span>`).join('')}</div></div>
       <div class="tabs" style="margin-top:16px" id="iz">${S.indicios.map((z, i) => `<button data-z="${i}" aria-selected="${i === 0}">${esc(z.zona)}</button>`).join('')}</div><p class="sub" id="id"></p>
       <div class="chips" style="margin:10px 0 14px" id="in"><button class="chip" data-n="" aria-pressed="true">Toda la evidencia</button>${niveles.map(n => `<button class="chip" data-n="${n}" aria-pressed="false">${NIVEL[n]}</button>`).join('')}</div><div id="il" class="rej r2"></div>`, 'indicios')}
    ${sec('Pulso por zona', S.pulso_sub + ' Se cuentan sólo las posiciones de las 2 h previas a cada captura.', tablaPulso())}
    </div>`,
    init() {
      let z = 0, n = '', ht = '';
      const hechos = () => { const l = H.filter(h => !ht || h.t === ht); $('#hl').innerHTML = tabla(['Fecha', 'Tipo', 'Lugar', 'Titular', 'Medios', 'Cantidad'], l.map(h => [fecha(h.f), esc(h.t), esc(h.l), `<b>${esc(h.x)}</b>`, h.m, esc(h.c)])); };
      $$('#hf .chip').forEach(b => b.onclick = () => { ht = b.dataset.t; $$('#hf .chip').forEach(x => x.setAttribute('aria-pressed', x === b)); hechos(); });
      const ind = () => { const Z = S.indicios[z], l = Z.items.filter(i => !n || i.nivel === n); $('#id').textContent = Z.desc;
        $('#il').innerHTML = l.map(i => `<article class="carta"><div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:8px"><span class="miga" style="color:var(--suave);margin:0">${esc(i.tipo)}</span><span class="ev ev-${i.nivel}">${esc(i.rot)}</span></div><h3>${esc(i.titulo)}</h3><p style="font-size:13.5px">${esc(i.resumen)}</p>${i.detalle ? `<details style="margin-top:10px"><summary style="cursor:pointer;font-weight:700;color:var(--serie);font-size:13px">Texto completo, fuentes y lo que no dice</summary><div class="prosa" style="font-size:13px">${i.detalle}</div></details>` : ''}</article>`).join('') || '<div class="vacio">No hay indicios de ese nivel en este tramo.</div>'; };
      $$('#iz button').forEach(b => b.onclick = () => { z = +b.dataset.z; $$('#iz button').forEach(x => x.setAttribute('aria-selected', x === b)); ind(); });
      $$('#in .chip').forEach(b => b.onclick = () => { n = b.dataset.n; $$('#in .chip').forEach(x => x.setAttribute('aria-pressed', x === b)); ind(); });
      hechos(); ind();
    }
  };
};

/* ---------- TRIPLE FRONTERA ---------- */
function lineas(series, rotulos, {alto = 190, ref = [], unidad = '', dec = 0, desdeCero = false} = {}) {
  const W = movil() ? 360 : 1160, iz = 46, der = 8, vals = series.flatMap(s => s.v).concat(ref.map(r => r[0])).filter(v => v != null);
  let min = desdeCero ? 0 : Math.min(...vals), max = Math.max(...vals); const aire = (max - min) * .08 || 1; if (!desdeCero) min -= aire; max += aire;
  const x = i => iz + i * (W - iz - der) / Math.max(1, rotulos.length - 1), y = v => 8 + (max - v) / (max - min) * (alto - 8);
  let s = `<svg class="graf" viewBox="0 0 ${W} ${alto + 22}" role="img">`;
  for (let k = 0; k <= 3; k++) { const v = min + (max - min) * k / 3; s += `<line class="eje" x1="${iz}" x2="${W - der}" y1="${y(v)}" y2="${y(v)}"/><text x="${iz - 6}" y="${y(v) + 4}" text-anchor="end">${nf(v, dec)}</text>`; }
  ref.forEach(([v, t, c]) => s += `<line x1="${iz}" x2="${W - der}" y1="${y(v)}" y2="${y(v)}" stroke="${c}" stroke-width="1.5" stroke-dasharray="5 4"/><text x="${W - der}" y="${y(v) - 4}" text-anchor="end" style="fill:${c};font-weight:700">${t}</text>`);
  series.forEach(se => { s += `<polyline fill="none" stroke="${se.c}" stroke-width="2.2" stroke-linejoin="round" points="${se.v.map((v, i) => v == null ? '' : x(i) + ',' + y(v)).join(' ')}"/>`; });
  const paso = (W - iz - der) / Math.max(1, rotulos.length - 1);
  rotulos.forEach((r, i) => s += `<rect x="${x(i) - paso / 2}" y="0" width="${paso}" height="${alto}" fill="transparent" data-tip="${esc(r)} · ${series.map(se => se.n + ' ' + nf(se.v[i], dec) + ' ' + unidad).join(' · ')}"/>` + (i % Math.ceil(rotulos.length / (movil() ? 6 : 15)) === 0 ? `<text x="${x(i)}" y="${alto + 16}" text-anchor="middle">${esc(r)}</text>` : ''));
  return s + '</svg>';
}
VISTAS.frontera = () => {
  const I = X.itaipu, d = I.serie_diaria;
  return {
    html: cab('frontera') + `<div class="env">
    ${sec('La Triple Frontera', 'Paraguay, Brasil y Argentina en la confluencia del Iguazú con el Paraná. No llega señal AIS de ningún buque en este tramo: se muestran los puestos en tierra, los puentes y la represa.', `<div class="mini" style="height:520px"><canvas id="mt"></canvas><div class="zoom"><button class="vidrio" data-z="1.6">+</button><button class="vidrio" data-z=".62">−</button></div></div><div class="leyenda"><span><i style="background:#fff;border:1.5px solid #667B89"></i>Puesto en tierra</span><span><i style="background:#FB6500"></i>Puente o represa</span><span><i style="background:#667B89"></i>Ríos Paraná e Iguazú</span><span><i style="background:#FB6500"></i>Ruta</span><span><i style="background:#667B89"></i>Aeropuerto</span></div>`)}
    ${bloqueItaipu()}
    ${sec('Itaipú', 'La represa regula el Paraná aguas abajo. Datos abiertos del operador brasileño del sistema eléctrico (ONS).', `<div class="rej r4">${kpi(nf(I.cota_m, 2) + ' m', 'cota del embalse', I.hora_brasilia.slice(8, 10) + '/12 ' + I.hora_brasilia.slice(11) + ', hora de Brasilia')}${kpi(nf(I.afluente_m3s), 'm³/s que entran')}${kpi(nf(I.defluente_m3s), 'm³/s que salen')}${kpi(nf(I.vertida_m3s), 'm³/s por el vertedero', 'agua que no pasa por las turbinas', true)}</div>
       <div class="carta" style="margin-top:14px"><h3>Caudales diarios, m³/s</h3><div class="leyenda"><span><i style="background:#667B89"></i>Entra</span><span><i style="background:#FB6500"></i>Por el vertedero</span><span><i style="background:#00233B"></i>Por las turbinas</span></div>${lineas([{n: 'entra', c: '#667B89', v: d.map(x => x.afluente_m3s)}, {n: 'vertedero', c: '#FB6500', v: d.map(x => x.vertida_m3s)}, {n: 'turbinas', c: '#00233B', v: d.map(x => x.turbinada_m3s)}], d.map(x => fecha(x.dia)), {unidad: 'm³/s', desdeCero: true})}<p class="sub">El último día tiene datos parciales.</p></div>`)}
    ${sec('Pasos de frontera sin río', 'Lugares donde la línea de frontera se cruza por tierra. Cada flujo es lo que informan prensa y organismos.', `<div class="rej auto">${X.fronteras.map((f, i) => `<button class="kpi" data-p="${i}"><b style="font-size:17px">${esc(f.n)}</b><small>${esc(f.p.join(' · '))}</small><span class="chips" style="margin-top:10px">${f.chips.map(c => `<span class="chip">${esc(c[0])}</span>`).join('')}</span></button>`).join('')}</div>`)}
    </div>`,
    init() {
      iniciarItaipu();
      const M = mapaActivo = new Mapa($('#mt'), {capas: ['puestos', 'rutas', 'aeropuertos'], caja: movil() ? [646, 440, 664, 466] : [638, 441, 672, 464], tf: true});
      $$('[data-z]').forEach(b => b.onclick = () => M.zoom(+b.dataset.z));
      $$('[data-p]').forEach(b => b.onclick = () => fichaPaso(X.fronteras[+b.dataset.p]));
    }
  };
};

/* ---------- FLUJOS ---------- */
VISTAS.flujos = () => {
  const fams = cuentaPor(X.flujos, f => f.f);
  const pt = f => S.puntos.find(p => p.i.startsWith('fl') && norm(p.info.titulo).includes(norm(f.n).slice(0, 40)));
  return {
    html: cab('flujos', ' Son registros de terceros, no flujos medidos, y el trazo no es el recorrido real.') + `<div class="env">
    <div class="rej r4">${kpi(nf(X.flujos.length), 'rutas a menos de 40 km del río', 'de las que publica SIWA')}${kpi(nf(X.flujos.filter(f => f.act).length), 'registradas en los últimos 24 meses', '', true)}${kpi(nf(fams.length), 'familias de flujo')}${kpi(fams[0][1] + '', 'en ' + fams[0][0].toLowerCase(), 'la familia con más rutas')}</div>
    <div class="rej r2" style="margin-top:14px"><div class="mini" style="height:520px"><canvas id="mx"></canvas><div class="zoom"><button class="vidrio" data-z="1.6">+</button><button class="vidrio" data-z=".62">−</button></div></div>
      <div class="carta"><h3>Rutas por familia</h3>${fams.map(([f, n]) => { const a = X.flujos.filter(x => x.f === f && x.act).length; return `<div style="margin:12px 0"><div style="display:flex;justify-content:space-between;font-size:13px;font-weight:700"><span>${esc(f)}</span><span>${n}</span></div><div class="apil" style="width:${n / fams[0][1] * 100}%">${a ? `<i style="flex:${a};background:var(--alerta)" data-tip="${esc(f)}: ${a} recientes"></i>` : ''}${n - a ? `<i style="flex:${n - a};background:#667B89" data-tip="${esc(f)}: ${n - a} anteriores"></i>` : ''}</div></div>`; }).join('')}<div class="leyenda"><span><i style="background:var(--alerta)"></i>Registrada en los últimos 24 meses</span><span><i style="background:#667B89"></i>Anterior</span></div></div></div>
    ${sec('Las rutas, una por una', 'Toque una ruta para ver su ficha.', `<div class="chips" id="xf" style="margin-bottom:12px"><button class="chip" data-f="" aria-pressed="true">Todas</button>${fams.map(f => `<button class="chip" data-f="${esc(f[0])}" aria-pressed="false">${esc(f[0])}</button>`).join('')}</div><div id="xl" class="rej r2"></div>`)}
    ${sec('Qué tan frescos están los datos', S.flujos_sub.replace('en el mapa con la pestaña “Flujos ilícitos (SIWA)”', 'en el mapa de arriba'), tabla(['Familia', 'Rutas', 'Frescura (SIWA)', 'Cola de refresco (SIWA)', 'Vigía de fuentes (SIWA)'], S.flujos_tabla.map(f => f.map(c => c.h))) + `<div class="prosa sub" style="margin-top:10px">${S.flujos_resto.map(p => `<p>${p}</p>`).join('')}</div>`)}
    </div>`,
    init() {
      const M = mapaActivo = new Mapa($('#mx'), {capas: CAPAS_DE.flujos, caja: [280, 80, 700, 890]});
      $$('[data-z]').forEach(b => b.onclick = () => M.zoom(+b.dataset.z));
      const lista = fam => { const l = X.flujos.filter(f => !fam || f.f === fam);
        $('#xl').innerHTML = l.map((f, i) => `<button class="kpi${f.act ? ' al' : ''}" data-i="${i}"><span style="margin:0">${esc(f.n)}</span><small>${esc(f.f)} · desde ${f.desde} · calificación de SIWA: ${esc(f.c)} · ${f.act ? 'reciente' : 'anterior'}</small></button>`).join('');
        $$('#xl button').forEach(b => b.onclick = () => { const f = l[+b.dataset.i], p = pt(f); if (p) return fichaPunto(p); ficha({icono: 'ancla', categoria: 'Flujo registrado por SIWA · ' + f.f, titulo: f.n, datos: [['Desde', f.desde], ['Calificación', f.c]], lista: f.pts.map(x => x[2]).filter(Boolean), fuente: f.fuente}); }); };
      $$('#xf .chip').forEach(b => b.onclick = () => { $$('#xf .chip').forEach(x => x.setAttribute('aria-pressed', x === b)); lista(b.dataset.f); });
      lista('');
    }
  };
};

/* ---------- EL RÍO ---------- */
VISTAS.rio = () => {
  const E = S.D.est, pa = E.filter(e => e.grupo === 'parana'), py = E.filter(e => e.grupo !== 'parana');
  const sobre = k => pa.filter(e => e[k] != null && e.nivel >= e[k]).length;
  const conSerie = E.filter(e => e.serie && e.serie.length > 1);
  return {
    html: cab('rio', ' El nivel es un dato de la escala, no el calado navegable.') + bloqueAgua() + `<div class="env">
    <div class="rej r4">${kpi(sobre('alerta') + ' de ' + pa.filter(e => e.alerta != null).length, 'escalas de Prefectura Naval sobre su cota de alerta', '', true)}${kpi(sobre('evac') + '', 'sobre su cota de evacuación', '', true)}${kpi(pa.filter(e => e.bajas != null && e.nivel <= e.bajas).length + '', 'en aguas bajas')}${kpi(E.length + '', 'estaciones leídas', 'Argentina, Paraguay, Brasil y Uruguay')}</div>
    ${sec('Cada escala frente a su cota de alerta', 'Escalas de Prefectura Naval, río abajo de Posadas al Río de la Plata; a la derecha, separadas, las de los ríos Paraguay y Uruguay. La barra es el nivel; la raya, la cota de alerta de esa escala. En celeste intenso, las que la alcanzan o la superan.', `<p class="desliza">Deslice el gráfico hacia el costado para ver todas las escalas.</p><div class="carta" style="overflow-x:auto"><div style="min-width:760px">${perfil(pa.filter(e => e.nivel != null && !OTROS.test(e.rio)), pa.filter(e => e.nivel != null && OTROS.test(e.rio)))}</div></div>`)}
    ${sec('Una estación en el tiempo', '', `<div class="campo"><select id="es" aria-label="Estación">${conSerie.map(e => `<option value="${e.id}">${esc(e.nombre)} · ${esc(e.grupo === 'parana' ? 'Prefectura Naval Argentina' : 'Río Paraguay')}</option>`).join('')}</select><div class="chips" id="ed">${[[14, '14 días'], [30, '30 días'], [0, 'Todo']].map((d, i) => `<button class="chip" data-d="${d[0]}" aria-pressed="${i === 1}">${d[1]}</button>`).join('')}</div></div><div class="carta" id="eg"></div>`)}
    ${sec('Río Paraguay: hoy frente a su historia', 'Cada barra va del mínimo al máximo registrado; la marca celeste es la lectura actual.', `<div class="rej r2">${py.filter(e => e.max != null && e.nivel != null).map(e => `<button class="kpi" data-es="${e.id}"><span style="margin:0;display:flex;justify-content:space-between"><span>${esc(e.nombre)}</span><span class="num">${nf(e.nivel, 2)} m</span></span><div class="banda"><i style="left:${Math.min(100, Math.max(0, (e.nivel - e.min) / (e.max - e.min) * 100))}%"></i></div><div class="escala"><span>mín. ${nf(e.min, 2)}</span><span>${e.var > 0 ? '▲' : e.var < 0 ? '▼' : '='} ${nf(Math.abs(e.var))} cm · ${fecha(e.fecha)}</span><span>máx. ${nf(e.max, 2)}</span></div></button>`).join('')}</div>`)}
    ${sec('Calados', S.calados_sub, `<div class="rej r4">${S.calados.map(c => `<div class="carta"><div class="miga" style="color:var(--suave)">${esc(c.rio)}</div><h3>${esc(c.tramo)}</h3><div style="font-size:26px;font-weight:700">${esc(c.valor)}</div>${c.notas.map(n => `<p class="sub">${esc(n)}</p>`).join('')}</div>`).join('')}</div>`)}
    ${sec('Restricciones de calado vigentes, por tramo', S.calados_nota, tabla(S.calados_cab, S.calados_tabla.map(f => f.map(c => c.h))))}
    </div>`,
    init() {
      iniciarAgua();
      let dias = 30;
      const graf = () => { const e = E.find(x => x.id === $('#es').value), s = dias ? e.serie.slice(-dias) : e.serie;
        const ref = [[e.alerta, 'alerta', '#FB6500'], [e.evac, 'evacuación', '#FB6500'], [e.bajas, 'aguas bajas', '#667B89']].filter(r => r[0] != null);
        $('#eg').innerHTML = `<h3>${esc(e.nombre)}: ${nf(e.nivel, 2)} m</h3><p class="sub">Lectura del ${fecha(e.fecha)} · variación ${nf(e.var)} cm · ${s.length} lecturas</p>` + lineas([{n: '', c: 'var(--serie)', v: s.map(x => x[1])}], s.map(x => fecha(x[0])), {alto: 220, ref, unidad: 'm', dec: 2}); };
      $('#es').oninput = graf; $$('#ed .chip').forEach(b => b.onclick = () => { dias = +b.dataset.d; $$('#ed .chip').forEach(x => x.setAttribute('aria-pressed', x === b)); graf(); });
      const elegir = id => { if (![...$('#es').options].some(o => o.value === id)) return; $('#es').value = id; graf(); $('#eg').scrollIntoView({behavior: 'smooth', block: 'center'}); };
      $$('[data-es]').forEach(b => b.onclick = () => elegir(b.dataset.es));
      graf();
    }
  };
};
const OTROS = /^(PARAGUAY|URUGUAY|Uruguay)$/;
function perfil(a, b) {
  const l = [...a, null, ...b], IZ = 34, W = 960, H = 250, paso = (W - IZ - 40) / l.length, max = Math.max(...[...a, ...b].map(e => Math.max(e.nivel, e.evac || 0))) * 1.05, y = v => H - v / max * H;
  return `<svg class="graf" viewBox="0 0 ${W} ${H + 108}">` + [0, 3, 6, 9, 12].filter(v => v < max).map(v => `<line class="eje" x1="${IZ}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${IZ - 6}" y="${y(v) + 4}" text-anchor="end">${v} m</text>`).join('') + l.map((e, i) => {
    const x0 = IZ + i * paso, x = x0 + paso * .24, an = paso * .52;
    if (!e) return `<line x1="${x0 + paso / 2}" x2="${x0 + paso / 2}" y1="0" y2="${H + 90}" stroke="var(--suave)" stroke-dasharray="3 4"/>`;
    const al = e.alerta != null && e.nivel >= e.alerta;
    return `<g data-es="${e.id}" data-tip="${esc(e.nombre)}: ${nf(e.nivel, 2)} m${e.alerta != null ? ' · alerta ' + nf(e.alerta, 2) + ' m' : ' · sin cota de alerta'}${e.evac != null ? ' · evacuación ' + nf(e.evac, 2) + ' m' : ''} · ${fecha(e.fecha)}"><rect x="${x0}" width="${paso}" height="${H}" fill="transparent"/><path d="M${x},${H}V${y(e.nivel) + 3}q0,-3 3,-3h${an - 6}q3,0 3,3V${H}z" fill="${al ? '#FB6500' : '#667B89'}"/>${e.alerta != null ? `<line x1="${x - 4}" x2="${x + an + 4}" y1="${y(e.alerta)}" y2="${y(e.alerta)}" stroke="var(--tinta)" stroke-width="2"/>` : ''}<text class="val" x="${x + an / 2}" y="${y(Math.max(e.nivel, e.alerta || 0)) - 5}" text-anchor="middle" style="font-size:9.5px">${nf(e.nivel, 1)}</text></g><text transform="translate(${x + an / 2},${H + 9}) rotate(55)" style="font-size:10.5px">${esc(e.nombre.replace(/ \(.*\)/, ''))}</text>`;
  }).join('') + '</svg>';
}

/* ---------- ACTORES ---------- */
VISTAS.actores = () => ({
  html: cab('actores', ' Un actor no es un acusado.') + `<div class="env"><p class="sub">${S.actores_sub}</p>${S.actores.filter(g => g.items.length).map(g => sec(esc(g.grupo), '', `<div class="rej r2" style="align-items:start">${g.items.map(actorHtml).join('')}</div>`)).join('')}
  ${sec('Operadores de puertos, muelles y amarraderos', 'Según OpenStreetMap.', tabla(['Operador', 'Puntos', 'Tramo', 'Ejemplos'], S.operadores.map(f => f.map(c => c.h))))}</div>`
});

/* ---------- PROSPECTIVA ---------- */
VISTAS.prospectiva = () => ({
  html: cab('prospectiva') + `<div class="env">
  ${sec('Preguntas con probabilidad', 'Cada pregunta es de sí o no, con plazo y un criterio fijado de antemano. La marca muestra la probabilidad anunciada.', `<div class="rej r2">${S.preguntas.map(f => { const m = /(\d+)\s*%/.exec(f[1].t), p = m ? +m[1] : null; return `<article class="carta"><p style="font-size:14px">${f[0].h}</p>${p != null ? `<div class="banda"><i style="left:${p}%"></i></div><div class="escala"><span>0 %</span><span>50 %</span><span>100 %</span></div>` : ''}<p style="margin:8px 0;font-weight:700">${f[1].h}</p><p class="sub">${f[2].h}</p><p class="sub"><b>Disenso:</b> ${f[3].h}</p></article>`; }).join('')}</div><div class="prosa sub" style="margin-top:12px">${S.preguntas_resto.map(p => `<div>${p}</div>`).join('')}</div>`)}
  ${sec('Alertas tempranas de FEMÓNOE sobre el corredor', '', `<div class="carta prosa">${S.femonoe}</div>`)}</div>`
});

/* ---------- MÉTODO ---------- */
VISTAS.metodo = () => ({
  html: cab('metodo') + `<div class="env">
  ${sec('Fuentes en vivo y qué tan frescas están', S.fuentes_sub + ' Las antigüedades son las del momento en que se armó la página.', tabla(['Fuente', 'Cadencia prevista', 'Última lectura', 'Estado', 'Nota'], S.fuentes.map(f => [f[0].h, f[1].h, f[2].h, `<span class="estado-f${/al día/i.test(f[3].t) ? '' : ' mal'}">${esc(f[3].t)}</span>`, f[4].h])))}
  ${sec('Qué es en vivo y qué se rehace cada hora', '', `<div class="carta prosa"><p><b>En vivo:</b> embarcaciones y aeronaves livianas, militares y helicópteros. Se leen de la capa en vivo, que se renueva cada 5 minutos aproximadamente. Si tiene más de 45 minutos, no se presenta como viva.</p><p><b>Posiciones viejas:</b> lo que no transmite desde hace más de 2 horas no se cuenta ni se dibuja como actual. Queda en una capa aparte, apagada, y cada ficha dice cuándo se lo vio.</p><p><b>No es en vivo:</b> hechos, indicios, avisos, focos de calor, nivel del río, sanciones, comercio y el historial hora por hora: la página se rehace cada hora y estos datos son los del último armado, del 24/12.</p><p><b>Límite:</b> sólo aparece lo que emite señal y algún receptor recibe. Que no haya nada dibujado no prueba que no haya nada.</p></div>`)}
  ${sec('Método y límites', '', `<div class="carta prosa">${S.metodo}</div>`)}
  ${sec('Datos abiertos', 'Licencia CC BY 4.0, citando a Ysyry.', `<div class="acciones"><a class="btn" target="_blank" rel="noopener" href="https://ysyry.fundacionkent.org/sitio/datos/indicios.json">Libro de indicios (JSON)</a><a class="btn linea" target="_blank" rel="noopener" href="https://ysyry.fundacionkent.org/sitio/feed.xml">Canal Atom</a><a class="btn linea" target="_blank" rel="noopener" href="https://ysyry.fundacionkent.org/cifras.json">Cifras (JSON)</a></div>`)}</div>`
});

/* ---------- navegación ---------- */
function ondas() {
  $$('canvas.ondas').forEach(cv => {
    const g = cv.getContext('2d'); let t = 0;
    const paso = () => { if (!cv.isConnected) return; const w = cv.width = cv.clientWidth, h = cv.height = cv.clientHeight;
      for (let l = 0; l < 4; l++) { g.beginPath(); for (let x = 0; x <= w; x += 8) { const y = h * (.45 + l * .15) + Math.sin(x / (90 + l * 25) + t + l) * (12 + l * 3); x ? g.lineTo(x, y) : g.moveTo(x, y); } g.strokeStyle = `rgba(102,123,137,${.42 - l * .08})`; g.lineWidth = 1.4; g.stroke();
        for (let i = 0; i < 14; i++) { const x = ((i * 137 + t * (30 + l * 8) * 2) % (w + 40)) - 20, y = h * (.45 + l * .15) + Math.sin(x / (90 + l * 25) + t + l) * (12 + l * 3); g.fillStyle = 'rgba(198,198,197,.7)'; g.fillRect(x, y - 1, 2, 2); } }
      t += .012; if (!quieto) setTimeout(() => requestAnimationFrame(paso), 40); };
    paso();
  });
}
function pintar() {
  const r = VISTAS[actual()] ? actual() : 'inicio', v = VISTAS[r]();
  if (mapaActivo) { mapaActivo.vivo = false; mapaActivo = null; }
  cerrarFicha(); tip(); cerrarCajon();
  $('#vista').innerHTML = `<div class="vista">${v.html}</div>`;
  creditoAis(r);
  document.body.classList.toggle('en-mapa', !!v.completo); $('footer').hidden = !!v.completo; $('#guia-b').hidden = !!v.completo && movil();
  document.title = RUTAS.find(x => x[0] === r)[1] + ' · Ysyry';
  $$('[data-r]').forEach(a => a.dataset.r === r ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  window.scrollTo({top: 0, behavior: 'instant'});
  v.init && v.init(); vistaActual = v; ondas();
  const fin = $$('#vista .env').pop(); if (fin && !v.completo) fin.insertAdjacentHTML('beforeend', seguir(r));
}
let vistaActual = null;
/* AISHub pide el crédito con enlace, visible junto a los datos */
function creditoAis(r) {
  const lugar = {inicio: ['#h-nota', 'afterend'], mapa: ['#vista .mapa-v', 'beforeend'], embarcaciones: ['#vista .env', 'afterbegin'], fuerzas: ['#vista .env', 'afterbegin']}[r];
  const el = lugar && $(lugar[0]);
  if (el) el.insertAdjacentHTML(lugar[1], '<p class="cred-ais">Posiciones de buques · Data: <a href="https://www.aishub.net" target="_blank" rel="noopener">AISHub contributors</a> y otras redes, vía Open Waters AIS</p>');
}
function refrescar() { pintarContador(); LECTURAS = null; if (mapaActivo) mapaActivo.sucio = true; if (vistaActual && vistaActual.vivo) vistaActual.vivo(); }
const enlace = r => `<a href="#/${r[0]}" data-r="${r[0]}">${r[1]}</a>`;
$('#menu').innerHTML = RUTAS.map(enlace).join('');
$('#cajon').innerHTML = RUTAS.map(r => `<a href="#/${r[0]}" data-r="${r[0]}">${ico(r[2])}${r[1]}</a>`).join('') + '<div class="eco-caj">Ecosistema</div>' + [['SIWA', SIWA], ['FEMÓNOE', FEMONOE], ['Fundación Sherman Kent', FUSK_WEB]].map(([n, h]) => fuera(h, n + ' ↗')).join('');
$('#bajo').innerHTML = ['inicio', 'mapa', 'embarcaciones', 'seguridad'].map(k => { const r = RUTAS.find(x => x[0] === k); return `<a href="#/${k}" data-r="${k}">${ico(r[2])}${k === 'embarcaciones' ? 'Buques' : r[1]}</a>`; }).join('') + `<button id="bajo-mas">${ico('menu')}Más</button>`;
$('#buscar-b').innerHTML = ico('buscar'); $('#abrir-menu').innerHTML = ico('menu');
$('#guia-b').innerHTML = ico('guia') + '<span>Guía</span>';
$('#pie').innerHTML = S.pie.replace('Ríos: Natural Earth', 'Ríos: Natural Earth; Paraná entre Corrientes e Itaipú, © colaboradores de OpenStreetMap (ODbL)') + `<div class="pie-eco">${[['SIWA', SIWA], ['FEMÓNOE', FEMONOE], ['Plataformas', FUSK_WEB + 'plataformas/'], ...INSTITUCION.map(([n, r]) => [n, FUSK_WEB + r])].map(([n, h]) => fuera(h, n)).join('')}</div>` + '<div><b>Boletín de la Fundación</b>' + formBoletin() + '</div><div>Embarcaciones y aeronaves: capa en vivo cuando está disponible. Lo demás: último armado de la página, 24/12/2026.</div>';
const cajon = v => { $('#cajon').classList.toggle('abierto', v); $('#velo').classList.toggle('abierto', v); };
const cerrarCajon = () => cajon(false);
$('#abrir-menu').onclick = $('#bajo-mas').onclick = () => cajon(true);
$('#velo').onclick = cerrarCajon;
$('#cajon').onclick = e => { if (e.target.closest('a')) cerrarCajon(); };
const tema = v => { document.documentElement.dataset.tema = v; try { localStorage.setItem('ysyry-tema', v); } catch (e) {} $('#tema').textContent = v === 'oscuro' ? 'Fondo claro' : 'Fondo oscuro'; };
try { document.documentElement.dataset.tema = localStorage.getItem('ysyry-tema') || ''; } catch (e) {}
$('#tema').textContent = document.documentElement.dataset.tema === 'oscuro' ? 'Fondo claro' : 'Fondo oscuro';
pintarContador();
$('#tema').onclick = () => tema(document.documentElement.dataset.tema === 'oscuro' ? '' : 'oscuro');
$('#ficha .cerrar').onclick = cerrarFicha;
document.addEventListener('keydown', e => { if (e.key === 'Escape') { cerrarFicha(); cerrarCajon(); guiaAbrir(false); $('#ruta').classList.remove('abierto'); } });

/* reconocedor propio (pieza común de la Guía FUSK): entiende pedidos con errores; solo elige entre lo que ya existe */
const aprender = ejemplos => {
  const limpio = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim();
  const trozos = t => { const c = {}; limpio(t).split(' ').filter(Boolean).forEach(p => { const q = `^${p}$`; c['p:' + p] = (c['p:' + p] || 0) + 2; for (let n = 3; n <= 4; n++) for (let i = 0; i + n <= q.length; i++) { const g = q.slice(i, i + n); c[g] = (c[g] || 0) + 1; } }); return c; };
  const casos = Object.entries(ejemplos).flatMap(([k, l]) => l.map(t => ({k, v: trozos(t)}))), en = {};
  casos.forEach(c => Object.keys(c.v).forEach(g => en[g] = (en[g] || 0) + 1));
  const pesar = v => { let s = 0; const r = {}; for (const g in v) { const w = v[g] * Math.log(1 + casos.length / (1 + (en[g] || 0))); r[g] = w; s += w * w; } const n = Math.sqrt(s) || 1; for (const g in r) r[g] /= n; return r; };
  casos.forEach(c => c.v = pesar(c.v));
  return texto => {
    const q = pesar(trozos(texto)), mejor = {};
    casos.forEach(c => { let s = 0; for (const g in q) if (c.v[g]) s += q[g] * c.v[g]; if (s > (mejor[c.k] || 0)) mejor[c.k] = s; });
    const [k, puntos] = Object.entries(mejor).sort((a, b) => b[1] - a[1])[0] || [null, 0];
    return {k, puntos};
  };
};
const APRENDE = aprender({
  mapa: ['ver el mapa', 'donde queda', 'mostrame el rio en el mapa'],
  embarcaciones: ['que barcos hay', 'buques navegando', 'embarcaciones ahora', 'aviones y puertos', 'navios no rio', 'ships on the river'],
  fuerzas: ['prefectura y armada', 'unidades del estado', 'patrulleros', 'puestos de control'],
  seguridad: ['narcotrafico', 'contrabando', 'decomisos e incautaciones', 'crimen organizado', 'que paso ultimamente', 'drug smuggling'],
  frontera: ['triple frontera', 'represa de itaipu', 'ciudad del este', 'pasos fronterizos'],
  flujos: ['rutas de la droga', 'trafico ilicito por el rio'],
  rio: ['altura del rio', 'bajante y crecida', 'calado para navegar', 'nivel del agua'],
  actores: ['grupos criminales', 'quien es quien', 'organizaciones que operan'],
  prospectiva: ['que puede pasar', 'pronostico', 'probabilidades', 'alertas anticipadas'],
  metodo: ['de donde salen los datos', 'descargar datos', 'fuentes y limites']
});

/* IA propia, apagada de entrada (decisión de la dirección): la enciende cada persona; quien ya la encendió la tiene al volver */
const IA = window.GuiaFUSKIA({ejemplos: {
  inicio: ['lo principal de hoy', 'resumen del dia', 'volver al comienzo'],
  mapa: ['ver el mapa', 'mostrame el rio en el mapa', 'donde queda', 'show me the map'],
  embarcaciones: ['que barcos hay', 'buques navegando', 'embarcaciones ahora', 'aviones y puertos', 'navios no rio', 'ships on the river'],
  fuerzas: ['prefectura y armada', 'unidades del estado', 'quien controla el rio', 'puestos de control'],
  seguridad: ['narcotrafico', 'contrabando', 'decomisos e incautaciones', 'crimen organizado', 'delitos recientes', 'drug smuggling'],
  frontera: ['triple frontera', 'represa de itaipu', 'ciudad del este', 'pasos fronterizos'],
  flujos: ['rutas de la droga', 'por donde pasa la mercaderia ilegal', 'trafico ilicito por el rio'],
  rio: ['altura del rio', 'bajante y crecida', 'se puede navegar con este calado', 'inundaciones en los puertos'],
  actores: ['grupos criminales', 'quien es quien', 'que organizaciones operan'],
  prospectiva: ['que puede pasar', 'pronostico', 'probabilidades', 'que viene en los proximos meses'],
  metodo: ['de donde salen los datos', 'descargar datos', 'como saben eso', 'fuentes y limites'],
  otro: ['recetas de cocina', 'resultados de futbol', 'precio del dolar', 'contar algo gracioso', 'una pelicula para ver']
}});
const MEMORIA = window.GuiaFUSKMemoria('Guía de Ysyry');
let bajando = false;
function pintarIA(texto, boton) { const f = $('#guia-ia'); f.hidden = false; $('span', f).textContent = texto; const b = $('button', f); b.hidden = !boton; b.textContent = boton || ''; }
function estadoIA() {
  if (!IA.puede()) return;
  if (IA.lista()) return pintarIA('IA propia encendida: corre en su equipo.', 'Apagar');
  if (['cargando', 'cargando2', 'fallo'].includes(IA.antes())) return pintarIA('La IA no terminó de cargar en este equipo. La guía responde igual.', 'Probar de nuevo');
  pintarIA('IA propia: entiende mejor. Descarga única de unos 165 MB; conviene wifi.', 'Encender');
}
function encenderIA() {
  const primera = IA.antes() !== 'si';
  const aviso = p => { if (bajando) pintarIA((primera ? 'Encendiendo la IA propia: descarga única de unos 165 MB…' : 'Encendiendo la IA propia…') + (p ? ` ${p} %` : '') + (primera ? ' Con datos del teléfono, toque Apagar.' : ''), 'Apagar'); };
  bajando = true; aviso();
  IA.encender(aviso).then(() => { bajando = false; estadoIA(); }, () => { bajando = false; pintarIA('No se pudo encender en este equipo. La guía responde igual.', 'Probar de nuevo'); });
}
$('#guia-ia button').onclick = () => { if (IA.lista() || bajando) { bajando = false; IA.apagar(); estadoIA(); } else encenderIA(); };
const seccion = k => RUTAS.find(x => x[0] === k);
/* lo que la persona elija queda anotado en su equipo para ese mismo pedido */
const opciones = (q, claves) => claves.map(seccion).filter(Boolean).map(r => [r[1], () => { MEMORIA.anotar(q, r[0]); ir(r[0]); }]);
function corregible(d, q, orden) {
  if (!d) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.style.marginTop = '8px'; b.textContent = 'No era lo que buscaba';
  b.onclick = () => { b.remove(); MEMORIA.anotar(q, null); decir('¿Qué buscaba? Elija y la próxima vez le muestro eso primero.', opciones(q, orden ? orden.slice(0, 5).map(x => x.k) : RUTAS.slice(1).map(r => r[0]))); };
  d.appendChild(b);
}

/* ---------- búsqueda y guía ---------- */
function buscarTodo(q) {
  const n = norm(q).trim(); if (n.length < 2) return [];
  const out = [];
  const si = t => norm(t).includes(n);
  catalogo().forEach(b => { if (si(b.n + ' ' + (b.id && b.id.imo || ''))) out.push({t: b.n, s: 'Embarcación · ' + b.p.tipo + (reciente(b) ? '' : ' · posición vieja'), abrir: () => fichaBuque(b), punto: {x: b.x, y: b.y, capa: !reciente(b) ? 'viejas' : b.e ? 'estado' : 'buques'}}); });
  S.puntos.forEach(p => { if (p.p && si(p.info.titulo)) out.push({t: p.info.titulo, s: p.info.categoria, abrir: () => fichaPunto(p), punto: {x: p.p[0], y: p.p[1], capa: {es: 'estaciones', ev: 'eventos', po: 'ciudades', pz: 'boyas', fl: 'flujos', fr: 'pasos', rz: 'riesgo'}[p.i.slice(0, 2)]}}); });
  X.puestos.forEach(x => { if (si(x.n)) out.push({t: x.n, s: 'Puesto en tierra · ' + pais(x.p), abrir: () => fichaPuesto(x), punto: {x: x.x, y: x.y, capa: 'puestos'}}); });
  S.amarres.forEach(a => { if (a[1] && out.length < 40 && si(a[1])) out.push({t: a[1], s: ETIQ_AM[a[0]], abrir: () => fichaAmarre(a), punto: {x: a[2], y: a[3], capa: 'puertos'}}); });
  S.actores.forEach(g => g.items.forEach(a => { if (si(a.n)) out.push({t: a.n, s: 'Actor · ' + g.grupo, abrir: () => ir('actores')}); }));
  return out;
}
const SECCION = {'actores': 'actores', 'alertas-femonoe': 'prospectiva', 'escaner': 'seguridad', 'flujos-siwa': 'flujos', 'fuentes-vivas': 'metodo', 'indicios-zonas': 'seguridad', 'mapa': 'mapa', 'metodo': 'metodo', 'prospectiva': 'prospectiva', 'pulso-zonas': 'inicio'};
const TAB = {'': 'todo', estado: 'estado', flujos: 'flujos', indicios: 'indicios', seguridad: 'seguridad'};
const AJUSTE = {
  'como leo mapa': 'Las líneas celestes son los ríos; cuando marcan una frontera llevan debajo los dos países. Un tramo con borde gris y el río cortado es una zona sin señal de buques: no quiere decir que no se navegue. La trama gris es presencia criminal atribuida por fuentes. Las líneas grises finas son rutas, con su número. Las flechas y puntos son embarcaciones con AIS y el triángulo blanco con halo, una unidad del Estado. Los círculos celestes con avión son vuelos; los cuadrados grises, aeropuertos; el ancla, puertos. Los rombos violetas son pasos de frontera y los blancos, puestos en tierra. La leyenda completa está en el panel, al final de las capas. Tocá cualquier símbolo para ver su ficha.',
  'zonas grises': 'Llamo zonas grises a tres cosas que se ven juntas en la vista del mismo nombre: la presencia criminal que las fuentes atribuyen a un territorio; los pasos de frontera donde prensa y organismos informan flujos ilícitos; y los tramos de río sin ninguna posición de buque a menos de 20 km en las capturas revisadas. No son un juicio de riesgo: marcan dónde hay actividad informada o dónde no se puede ver.',
  'sin senal rio gris': 'Un tramo gris es un tramo de 40 km o más sin ninguna posición AIS a menos de 20 km en las capturas revisadas. Puede faltar antena receptora o haber embarcaciones que no transmiten: no significa que no se navegue. Toque el tramo para ver su largo y qué hay alrededor.',
  'latido senal viva': 'Cada zona tiene una boya en el mapa: con anillos si hay AIS, gris si no hay datos y celeste intenso si hay un indicio a mirar. Las embarcaciones y las aeronaves se leen en vivo y el resto se rehace cada hora; la frescura de cada fuente figura en “Método”.',
  'zoom acercar alejar': 'Use la rueda del mouse, dos dedos en el teléfono o los botones + y − para acercar; arrastre para moverse y el botón ↺ vuelve a la vista completa. Toque un símbolo para ver su ficha. En el panel, “Vistas” filtra por tema, “Acercar a” lleva a un lugar y “Capas” prende o apaga cada cosa. A la derecha, “En esta vista” cuenta lo que se ve y “Por tramo” resume cada parte del río. La barra de abajo recorre las últimas capturas.',
  'tema oscuro claro': 'El botón “Fondo oscuro”, arriba a la derecha, cambia entre fondo claro y oscuro. La página abre en claro y recuerda su elección en este navegador.',
  'flujos ilicitos rutas': 'En la sección “Flujos ilícitos” y en la vista del mapa del mismo nombre se ven las rutas registradas por terceros que SIWA publica y que pasan a menos de 40 km del río: en celeste las registradas en los últimos 24 meses y en gris las anteriores. Son registros, no flujos medidos, y el trazo une puntos de paso: no es el recorrido real.',
  'escaner scanner hechos': 'El escáner es un programa propio de Ysyry que no usa ningún modelo: lee canales RSS públicos de medios regionales y de organismos y detecta, con reglas escritas, titulares que nombran un lugar o el río y un tipo de hecho. Son candidatos, no hechos confirmados: no entiende el texto ni puede probar que dos medios sean independientes. Los círculos celestes del mapa marcan el lugar mencionado, no el del hecho.',
  'en vivo tiempo real actualiza': 'Las embarcaciones se leen de la capa en vivo del sitio, que se renueva cada 5 minutos aproximadamente; las aeronaves livianas y militares, igual. No es todo lo que circula: sólo lo que emite señal y alguien recibe. Si la capa tiene más de 45 minutos se vuelve a la última captura y se avisa. Cada ficha dice cuándo se vio. El resto (hechos, avisos, focos, nivel del río, sanciones) se rehace cada hora.',
  'cada cuanto actualiza': 'Las posiciones de buques y aeronaves se renuevan cada 5 minutos aproximadamente. El resto de la página se rehace cada hora y cada fuente tiene su propia cadencia, que figura en “Método”.',
  'buques embarcaciones ais': '__BUQUES__'
};
function responder(q, orden) {
  if (/ecosistema|femonoe|plataforma|fundacion|\bsiwa\b/.test(norm(q)) && !/flujo/.test(norm(q))) return decir('Ysyry es una de las tres plataformas de la Fundación Sherman Kent. SIWA registra la situación de los países de América Latina y el Caribe; FEMÓNOE anuncia alertas con probabilidad y fecha. Arriba de todo está la línea para pasar de una a otra.', [['Ver los cinco Estados', () => { ir('inicio'); setTimeout(() => $('#eco-paises').scrollIntoView({behavior: 'smooth'}), 250); }], ['SIWA ↗', () => window.open(SIWA, '_blank', 'noopener')], ['FEMÓNOE ↗', () => window.open(FEMONOE, '_blank', 'noopener')]]);
  if (/correo|mail|suscri|boletin|newsletter|avisenme|avisame/.test(norm(q))) return decir('Puede dejar su correo y recibir el boletín de la Fundación.' + formBoletin());
  const directa = /zonas? gris/.test(norm(q)) ? 'zonas grises' : /(sin se[nñ]al|rio gris|tramo gris)/.test(norm(q)) ? 'sin senal rio gris' : '';
  if (directa) return decir(esc(AJUSTE[directa]), [['Ver zonas grises en el mapa', () => { destino = {x: 500, y: 520, z: 1, capa: 'grises'}; ir('mapa'); }]]);
  const palabras = norm(q).split(/[^a-z0-9ñ]+/).filter(w => w.length > 2 && !['que', 'como', 'los', 'las', 'del', 'una', 'por', 'para', 'con', 'hay', 'veo'].includes(w));
  let mejor = null, p0 = 0;
  for (const c of S.cat) { const k = c.k.split(' '); const p = palabras.reduce((a, w) => a + (k.some(x => x === w || (w.length > 4 && x.startsWith(w.slice(0, 5)))) ? 1 : 0), 0); if (p > p0) { p0 = p; mejor = c; } }
  const res = buscarTodo(q).slice(0, 5), ac = [];
  if (mejor) (mejor.a || []).forEach(([t, v, rot]) => ac.push([rot, t === 'tab' ? () => { destino = {x: 500, y: 520, z: 1, capa: TAB[v] || 'todo'}; ir('mapa'); } : () => ir(SECCION[v] || 'inicio')]));
  res.forEach(r => ac.push([r.t, r.abrir]));
  const ajuste = mejor && Object.keys(AJUSTE).find(a => mejor.k.startsWith(a));
  const texto = ajuste === 'buques embarcaciones ais' ? `Las posiciones las transmiten los propios buques por AIS y las recopilan redes colaborativas. Ahora hay ${nf(recientes().length)} con posición de las últimas 2 h (${corte()}); las que no transmiten desde hace más quedan aparte, como última posición conocida. Los buques sin AIS o fuera de cobertura no aparecen.` : ajuste ? AJUSTE[ajuste] : mejor && mejor.r;
  if (!mejor && !res.length && orden) {          /* cortes medidos en PROTEO: falta medirlos con pedidos de Ysyry */
    const [a] = orden, r = a && a.puntos >= .89 && seccion(a.k);
    if (r) return decir(esc(`Creo que busca la sección «${r[1]}»: ${r[3]}.`), [[r[1], () => ir(r[0])]]);
    if (a && a.puntos >= .86) return decir('¿Cuál de estas busca?', opciones(q, orden.slice(0, 3).map(x => x.k)));
  }
  if (!mejor && !res.length) {
    const s = APRENDE(q), r = s.puntos >= .35 && RUTAS.find(x => x[0] === s.k);
    if (r) return decir(esc(`Creo que busca la sección «${r[1]}»: ${r[3]}.`), [[r[1], () => ir(r[0])]]);
  }
  decir(mejor ? esc(texto) : res.length ? 'Encontré esto en el mapa y las fichas:' : 'No encuentro una respuesta escrita ni un nombre que coincida. Pruebe con otras palabras o elija una sección.', ac.length ? ac : RUTAS.slice(1, 7).map(r => [r[1], () => ir(r[0])]));
}
function decir(html, acciones = []) {
  const d = document.createElement('div'); d.className = 'el';
  d.innerHTML = html + (acciones.length ? '<div class="chips">' + acciones.map((a, i) => `<button type="button" class="chip" data-i="${i}">${esc(a[0])}</button>`).join('') + '</div>' : '');
  $$('button[data-i]', d).forEach(b => b.onclick = () => { if (movil()) guiaAbrir(false); acciones[+b.dataset.i][1](); });
  $('#hilo').appendChild(d); $('#hilo').scrollTop = d.offsetTop - 70;
  return d;
}
async function preguntar(q) {
  const d = document.createElement('div'); d.className = 'yo'; d.textContent = q; $('#hilo').appendChild(d);
  const antes = seccion(MEMORIA.recordado(q));
  let orden = null;
  if (!antes && IA.lista()) try { orden = await IA.ordenar(q); } catch { /* responde con las reglas */ }
  const m = antes ? decir(esc(`Según lo que eligió antes en este equipo: «${antes[1]}».`), [[antes[1], () => ir(antes[0])]]) : responder(q, orden);
  corregible(m || $('#hilo').lastElementChild, q, orden);
}
function guiaAbrir(v) {
  $('#guia').classList.toggle('abierto', v); $('#guia-b').setAttribute('aria-expanded', v);
  if (v && !$('#hilo').children.length) decir('Puedo llevarlo a cualquier parte del sitio, responder cómo leerlo o buscar un nombre.', [['▶ Recorrido guiado', () => recorrido(0)], ...['¿Qué es Ysyry?', '¿Cómo leo el mapa?', '¿Por qué no veo buques en el Río Paraguay?', '¿Qué es un indicio?', '¿Hay alertas publicadas?'].map(p => [p, () => { guiaAbrir(true); preguntar(p); }])]);
  if (v && !bajando) { estadoIA(); if (IA.puede() && !IA.lista() && IA.antes() === 'si') encenderIA(); }
  if (v && !movil()) $('#guia-q').focus();
}
$('#guia-b').onclick = () => guiaAbrir(!$('#guia').classList.contains('abierto'));
$('#buscar-b').onclick = () => { guiaAbrir(true); $('#guia-q').focus(); };
$('#guia-x').onclick = () => guiaAbrir(false);
$('#guia-f').onsubmit = e => { e.preventDefault(); const q = $('#guia-q').value.trim(); if (!q) return; $('#guia-q').value = ''; preguntar(q); };

/* ---------- recorrido guiado ---------- */
const PASOS = [
  ['inicio', 'El corredor hoy', 'Las cifras principales y lo último detectado. Cada número lleva a su detalle.'],
  ['mapa', 'El mapa', 'Elija una vista o encienda capas. Con la barra de abajo se recorren las capturas del 24/12, hora por hora; el último paso es la capa en vivo.'],
  ['embarcaciones', 'Las fichas', 'Cada buque y aeronave tiene su ficha, con imagen cuando la hay y su fuente.'],
  ['fuerzas', 'Las fuerzas del Estado', 'Qué unidades transmiten y dónde hay puestos en tierra.'],
  ['seguridad', 'Seguridad', 'Hechos detectados y libro de indicios, con el nivel de evidencia de cada uno.'],
  ['frontera', 'La Triple Frontera', 'El mapa de detalle, Itaipú y los pasos sin río.'],
  ['rio', 'El río', 'Qué escalas están sobre su cota de alerta y cómo evolucionan.'],
  ['metodo', 'Lo que el sitio no ve', 'Cada dato tiene límites. Acá están dichos, junto con la frescura de cada fuente.']
];
function recorrido(i) {
  const p = PASOS[i], d = $('#ruta');
  guiaAbrir(false); ir(p[0]);
  d.innerHTML = `<b>${p[1]}</b><p>${p[2]}</p><div class="f"><span class="p">Paso ${i + 1} de ${PASOS.length}</span>${i ? '<button class="btn linea" id="r-a">Anterior</button>' : ''}<button class="btn linea" id="r-x">Salir</button><button class="btn nar" id="r-s">${i === PASOS.length - 1 ? 'Terminar' : 'Siguiente'}</button></div>`;
  d.classList.add('abierto');
  const cerrar = () => d.classList.remove('abierto');
  $('#r-x').onclick = cerrar; $('#r-s').onclick = () => i === PASOS.length - 1 ? cerrar() : recorrido(i + 1); if (i) $('#r-a').onclick = () => recorrido(i - 1);
}
addEventListener('hashchange', pintar);
pintar();
