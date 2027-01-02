/* El río vivo: portada en movimiento, agua por escala, campo de puntos e Itaipú.
   Regla: un punto que se ve es siempre algo real (una embarcación, una escala, una parte del caudal).
   La corriente se dibuja con trazos, nunca con puntos. */
const CEL = '#667B89', FIRMA = '<svg class="firma" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 18 18 6M8 6h10v10" fill="none" stroke="#FB6500" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/* lienzo que se mide solo, anima sólo mientras se ve y se apaga cuando sale de la página */
function lienzoVivo(cv, dibujar) {
  const o = {cv, g: cv.getContext('2d'), w: 0, h: 0, visto: true, sucio: true};
  const medir = () => { const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); if (!r.width || !r.height) return; if (Math.abs(r.width - o.w) < .5 && Math.abs(r.height - o.h) < .5) return; o.w = r.width; o.h = r.height; o.d = d; cv.width = r.width * d; cv.height = r.height * d; o.sucio = true; };
  const ro = new ResizeObserver(medir); ro.observe(cv); medir();
  const io = new IntersectionObserver(l => { o.visto = l[0].isIntersecting; o.sucio = true; }, {rootMargin: '80px'}); io.observe(cv);
  let antes = null;
  const paso = ts => {
    if (!cv.isConnected) { ro.disconnect(); io.disconnect(); return; }
    const dt = antes == null ? 0 : Math.min(.06, (ts - antes) / 1000); antes = ts;
    if (o.w && o.visto && (!quieto || o.sucio)) { o.g.setTransform(o.d, 0, 0, o.d, 0, 0); o.sucio = false; dibujar(o, ts / 1000, dt); }
    requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
  return o;
}

/* ---------- 1. el río ---------- */
const ZONAS_RV = {corredor: [352, 130, 690, 890], plata: [385, 690, 560, 885], asuncion: [455, 390, 610, 555], tf: [610, 405, 700, 495]};
const RV_CIUDADES = {'Corumbá': [1, 0], 'Concepción': [1, 0], 'Asunción': [1, 0], 'Formosa': [-1, 0], 'Corrientes': [-1, 0], 'Posadas': [1, 0], 'Santa Fe': [-1, 0], 'Rosario': [-1, 0], 'Buenos Aires': [-1, 0], 'Montevideo': [0, -1]};
const RV_RIOS = [['Paraná', -29.6, -59.75], ['Paraná', -26.9, -55.2], ['Paraguay', -21.6, -57.95], ['Paraguay', -24.45, -57.3], ['Uruguay', -30.6, -57.9], ['Río de la Plata', -35.4, -56.8]];

/* posiciones de una captura, por embarcación */
const CUADROS = new Map();
function cuadroRV(i) {
  if (!CUADROS.has(i)) CUADROS.set(i, new Map(recientes(i).map(e => [e[0], e])));
  return CUADROS.get(i);
}
/* dónde está cada una en el momento p (entre dos capturas, en línea recta) */
function flotaEn(p) {
  const a = Math.min(Math.floor(p), ULTIMA), b = Math.min(a + 1, ULTIMA), u = Math.min(1, p - a), A = cuadroRV(a), B = cuadroRV(b), out = [];
  A.forEach((e, k) => { const f = B.get(k); out.push(f ? {k, x: e[1] + (f[1] - e[1]) * u, y: e[2] + (f[2] - e[2]) * u, est: !!e[4], al: 1, h: a} : {k, x: e[1], y: e[2], est: !!e[4], al: 1 - u, h: a}); });
  B.forEach((f, k) => { if (!A.has(k)) out.push({k, x: f[1], y: f[2], est: !!f[4], al: u, h: b}); });
  return out;
}
const vivoFlota = () => VIVO.lista.filter(esReciente).map(e => ({k: e[0], x: e[1], y: e[2], est: !!e[4], al: 1, h: LIVE}));

/* ubicación: la Argentina entera, con Malvinas en su lugar, y el corredor marcado */
const ARG_LOC = new Path2D(S.argentina || '');
function malvinasRV(g, x, abajo, alto) {
  const k = Math.min(1, alto / 190), an = 104, al = 190;
  g.save(); g.translate(x, abajo - al * k); g.scale(k, k); g.fillStyle = 'rgba(0,18,30,.94)'; g.strokeStyle = 'rgba(102,123,137,.8)'; g.lineWidth = 1; g.beginPath(); g.roundRect(0, 0, an, al, 8); g.fill(); g.stroke();
  g.save(); g.translate((an - S.argentina_an * 1.1) / 2, 9); g.scale(1.1, 1.1); g.fillStyle = '#C6C6C5'; g.fill(ARG_LOC); g.strokeStyle = '#FB6500'; g.lineWidth = 1.8; g.strokeRect(...S.corredor); g.restore();
  g.font = '700 11px Inter,system-ui'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#F9F9F7'; g.fillText('Argentina', an / 2, 169); g.font = '500 10px Inter,system-ui'; g.fillText('con Malvinas', an / 2, 182); g.restore();
}

class Rio {
  constructor(cv, estado, {zona = 'corredor', lupa = false} = {}) {
    this.E = estado; this.lupa = lupa; this.caja = ZONAS_RV[zona].slice(); this.meta = ZONAS_RV[zona]; this.blancos = [];
    this.L = lienzoVivo(cv, (o, t, dt) => this.dibujar(o, t, dt));
    const cerca = (ev, radio) => { const r = cv.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top; let m = null, d = radio; for (const q of this.blancos) { const h = Math.hypot(q.x - x, q.y - y) - (q.pri || 0); if (h < d) { m = q; d = h; } } return m; };
    cv.addEventListener('click', ev => { const m = cerca(ev, movil() ? 24 : 15); if (m) m.abrir(); });
    cv.addEventListener('mousemove', ev => { const q = cerca(ev, 12); cv.style.cursor = q ? 'pointer' : 'default'; tip(ev, q ? q.rot : ''); });
    cv.addEventListener('mouseleave', ev => tip(ev));
  }
  ir(z) { this.meta = ZONAS_RV[z]; if (quieto) this.caja = this.meta.slice(); this.L.sucio = true; }
  camara(w, h) {
    const [x0, y0, x1, y1] = this.caja, sup = !this.lupa && w > 0 && !movil() ? 46 : 0, k = Math.min(w / (x1 - x0), (h - sup) / (y1 - y0));
    return {k, tx: (w - (x0 + x1) * k) / 2, ty: sup + (h - sup - (y0 + y1) * k) / 2};
  }
  fondo(o, C) {
    const cv = this.cf || (this.cf = document.createElement('canvas')), g = cv.getContext('2d'), {d} = o, {k, tx, ty} = C, E = this.E;
    cv.width = o.cv.width; cv.height = o.cv.height;
    g.fillStyle = '#00121E'; g.fillRect(0, 0, cv.width, cv.height);
    g.setTransform(d * k, 0, 0, d * k, d * tx, d * ty); g.lineJoin = g.lineCap = 'round';
    g.fillStyle = '#00233B'; PAISES.forEach(c => g.fill(c.p));
    g.strokeStyle = 'rgba(102,123,137,.75)'; g.lineWidth = 1 / k; PAISES.forEach(c => g.stroke(c.p));
    g.fillStyle = CEL; g.fill(AGUAP);
    if (E.capas.has('rutas')) { g.strokeStyle = 'rgba(198,198,197,.22)'; g.lineWidth = .9 / k; g.stroke(RUTASP); }
    const gr = Math.min(2.6, Math.max(.9, Math.sqrt(k / 1.1)));
    RIOS.forEach(r => { g.strokeStyle = 'rgba(102,123,137,.20)'; g.lineWidth = r.g * 15 * gr / k; r.path.forEach(p => g.stroke(p)); });
    RIOS.forEach(r => { g.strokeStyle = CEL; g.lineWidth = Math.max(1.3, r.g * 5.6 * gr) / k; r.path.forEach(p => g.stroke(p)); });
    if (E.capas.has('grises')) {
      for (const pt of S.puntos) { if (!pt.i.startsWith('za') || !pt.d[0]) continue; const f = pt.forma || (pt.forma = new Path2D(pt.d[0])); g.fillStyle = 'rgba(198,198,197,.22)'; g.fill(f); g.strokeStyle = '#C6C6C5'; g.lineWidth = 1.4 / k; g.setLineDash([5 / k, 4 / k]); g.stroke(f); g.setLineDash([]); }
      g.lineCap = 'butt';
      for (const c of G.ciegos) { const p = c.path || (c.path = linea2d(c.l)); g.strokeStyle = '#606060'; g.lineWidth = 6 * gr / k; g.stroke(p); g.strokeStyle = '#C6C6C5'; g.lineWidth = 1.6 / k; g.setLineDash([5 / k, 5 / k]); g.stroke(p); g.setLineDash([]); }
    }
  }
  dibujar(o, t, dt) {
    const g = o.g, {w, h} = o, E = this.E;
    if (this.caja.some((v, i) => Math.abs(v - this.meta[i]) > .2)) { const f = 1 - Math.pow(.0022, dt || .016); this.caja = this.caja.map((v, i) => v + (this.meta[i] - v) * f); }
    const C = this.camara(w, h), {k, tx, ty} = C, P = (x, y) => [x * k + tx, y * k + ty], vis = (x, y) => x > -20 && y > -20 && x < w + 20 && y < h + 20;
    const clave = [k.toFixed(3), tx.toFixed(1), ty.toFixed(1), o.cv.width, o.cv.height, [...E.capas].join()].join();
    if (clave !== this.clave) { this.clave = clave; this.fondo(o, C); }
    g.drawImage(this.cf, 0, 0, w, h);

    /* el agua corre: trazos a favor de la corriente y ondas en el estuario */
    if (!quieto) {
      g.lineCap = 'round';
      for (const c of CAUCES) { const n = Math.max(1, Math.round(c.L * k / 34)), largo = Math.min(10 / k, c.L / 4);
        for (let i = 0; i < n; i++) { const s = ((i / n + t * (13 / k) / c.L + (i % 5) * .013) % 1) * (c.L - largo), a = P(...enCauce(c, s)); if (!vis(...a)) continue; const m = P(...enCauce(c, s + largo / 2)), z = P(...enCauce(c, s + largo));
          g.strokeStyle = 'rgba(249,249,247,.55)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(...a); g.lineTo(...m); g.lineTo(...z); g.stroke(); } }
      g.save(); g.translate(tx, ty); g.scale(k, k); g.clip(AGUAP); g.strokeStyle = 'rgba(249,249,247,.32)'; g.lineWidth = 1.2 / k;
      for (let j = 0, y = 800; y < 905; y += 9 / Math.sqrt(k / 2 + .5), j++) { g.beginPath(); for (let x = 420; x <= 700; x += 3) { const yy = y + Math.sin(x / 7 + t * 1.4 + j * 1.7) * 1.6; x === 420 ? g.moveTo(x, yy) : g.lineTo(x, yy); } g.setLineDash([14 / k, 18 / k]); g.lineDashOffset = -t * 9 / k - j * 11; g.stroke(); }
      g.setLineDash([]); g.restore();
    }

    /* estelas y embarcaciones: sólo posiciones transmitidas */
    const enVivo = E.p > ULTIMA && VIVO, flota = enVivo ? vivoFlota() : flotaEn(E.p), r = Math.max(2.6, Math.min(this.lupa ? 6.2 : 5.6, 1.5 + Math.sqrt(k) * 1.45));
    if (!enVivo && !E.solo) {
      g.lineCap = g.lineJoin = 'round'; g.lineWidth = Math.max(1.2, r * .55);
      for (const q of flota) { const a = Math.min(Math.floor(E.p), ULTIMA); let prev = P(q.x, q.y);
        for (let i = a, n = 0; i >= 0 && n < 5; i--, n++) { const e = cuadroRV(i).get(q.k); if (!e) break; const z = P(e[1], e[2]); if (Math.hypot(z[0] - prev[0], z[1] - prev[1]) > .8) { g.strokeStyle = `rgba(249,249,247,${(.62 - n * .11) * q.al})`; g.beginPath(); g.moveTo(...prev); g.lineTo(...z); g.stroke(); } prev = z; } }
    }
    const blancos = this.blancos = [];
    for (const paso of [false, true]) for (const q of flota) {
      if (q.est !== paso || (E.solo && !q.est)) continue;
      const [x, y] = P(q.x, q.y); if (!vis(x, y) || q.al < .03) continue;
      g.globalAlpha = q.al;
      if (q.est) {
        const s = r + 3.5; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * .92, y + s * .72); g.lineTo(x - s * .92, y + s * .72); g.closePath(); g.fillStyle = '#FFFFFF'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#00121E'; g.stroke();
        if (!quieto) { const f = (t * .55 + q.x % 1) % 1; g.beginPath(); g.arc(x, y, s + f * 12, 0, 7); g.strokeStyle = `rgba(255,255,255,${(1 - f) * q.al})`; g.lineWidth = 1.4; g.stroke(); }
      } else { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#F9F9F7'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#00121E'; g.stroke(); }
      g.globalAlpha = 1;
      const b = buqueEn(q.k, q.h); if (b) blancos.push({x, y, rot: b.n, pri: q.est ? 3 : 0, abrir: () => fichaBuque(b)});
    }

    /* puertos, pasos y aeródromos principales */
    const ancla = (x, y) => { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fillStyle = CEL; g.fill(); g.strokeStyle = '#FFFFFF'; g.lineWidth = 1.8; g.stroke(); g.strokeStyle = '#00121E'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y - 4.5); g.lineTo(x, y + 4.5); g.moveTo(x - 2.6, y - 2.3); g.lineTo(x + 2.6, y - 2.3); g.moveTo(x - 4.6, y + 1); g.quadraticCurveTo(x, y + 7.4, x + 4.6, y + 1); g.stroke(); };
    for (const q of G.puertos) { if (q.r !== 1 && !(k > 3 && q.r === 2)) continue; const esBA = q.n === 'Puerto de Buenos Aires'; if (!esBA && k < 2) continue; let [x, y] = P(q.x, q.y); if (!vis(x, y)) continue; if (esBA) { x += 15; y -= 13; } ancla(x, y); blancos.push({x, y, rot: q.n, pri: 1, abrir: () => fichaPuerto(q)}); }
    if (E.capas.has('pasos')) for (const f of X.fronteras) { const [x, y] = P(f.x, f.y); if (!vis(x, y)) continue; g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + 6, y); g.lineTo(x, y + 6); g.lineTo(x - 6, y); g.closePath(); g.fillStyle = '#00121E'; g.fill(); g.strokeStyle = '#F9F9F7'; g.lineWidth = 1.6; g.stroke(); blancos.push({x, y, rot: f.n, abrir: () => fichaPaso(f)}); }
    if (E.capas.has('aire')) for (const q of G.aeropuertos) { if (!q.g) continue; const [x, y] = P(q.x, q.y); if (!vis(x, y)) continue; g.save(); g.translate(x - 9, y - 9); g.scale(.75, .75); g.strokeStyle = '#00121E'; g.lineWidth = 3; g.stroke(AVION); g.fillStyle = '#C6C6C5'; g.fill(AVION); g.restore(); blancos.push({x, y, rot: q.n, abrir: () => fichaAeropuerto(q)}); }

    /* Triple Frontera */
    const [ux, uy] = P(654.9, 452.2);
    if (vis(ux, uy)) { g.beginPath(); g.arc(ux, uy, 13 + (quieto ? 0 : Math.sin(t * 2.2) * 2), 0, 7); g.strokeStyle = '#FFFFFF'; g.lineWidth = 2; g.stroke(); blancos.push({x: ux, y: uy, rot: 'Triple Frontera', pri: 2, abrir: () => ir('frontera')}); }

    /* nombres */
    const txt = (s, x, y, al, f, c) => { g.font = f; const an = g.measureText(s).width, iz = al === 'left' ? 0 : al === 'right' ? an : an / 2; if (x > -20 && x < w + 20) x = Math.max(iz + 3, Math.min(w - (an - iz) - 3, x)); g.textAlign = al; g.textBaseline = 'middle'; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = 'rgba(0,18,30,.92)'; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); };
    const fz = w < 420 ? 11.5 : 13;
    for (const c of G.ciudades) { const pos = RV_CIUDADES[c.n]; if (!pos) continue; const [x, y] = P(c.x, c.y); if (!vis(x, y)) continue; const [dx, dy] = pos; g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fillStyle = '#FFFFFF'; g.fill(); txt(c.n, x + dx * 11, y + dy * 16, dx > 0 ? 'left' : dx < 0 ? 'right' : 'center', `700 ${fz}px Inter,system-ui`, '#FFFFFF'); }
    if (vis(ux, uy) && k < 7) txt('Triple Frontera', ux, uy - 25, 'center', `700 ${fz}px Inter,system-ui`, '#FFFFFF');
    for (const [s, la, lo] of RV_RIOS) { const [x, y] = P(...XY(la, lo)); if (vis(x, y)) txt(s, x, y, 'center', `italic 700 ${fz - 1}px Inter,system-ui`, '#C6C6C5'); }
    if (k < 3) for (const [s, la, lo] of ROTULOS_PAIS) { if (s === 'CHILE') continue; const [x, y] = P(...XY(la, lo)); if (vis(x, y)) txt(s, x, y, 'center', '700 11px Inter,system-ui', '#667B89'); }
    if (this.meta === ZONAS_RV.tf) { txt('El AIS no cubre este tramo.', w / 2, h * .8, 'center', `700 ${fz + 1}px Inter,system-ui`, '#FFFFFF'); txt('No verlos no significa que no haya barcos.', w / 2, h * .8 + 22, 'center', `500 ${fz}px Inter,system-ui`, '#C6C6C5'); }
    if (!this.lupa && E.lupa && this.meta === ZONAS_RV.corredor) { const [x0, y0, x1, y1] = ZONAS_RV.plata, a = P(x0, y0), b = P(x1, y1); g.strokeStyle = '#F9F9F7'; g.lineWidth = 1.4; g.setLineDash([6, 4]); g.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); g.setLineDash([]); }
    /* donde no tape nombres: en el acercamiento; sin él, arriba a la izquierda (abajo en el teléfono) */
    if (this.lupa) malvinasRV(g, 10, h - 10, h * .3);
    else if (!E.lupa) movil() ? malvinasRV(g, 10, h - 62, h * .3) : malvinasRV(g, 8, 48 + Math.min(190, h * .24), h * .24);
  }
}

const portadaRio = () => `<section class="rv">
  <div class="rv-texto">
    <p class="rv-miga">${esc(S.hero.sobre)} · señal AIS</p>
    <h1>Cinco Estados, una hidrovía y sus fronteras.${FIRMA}</h1>
    <div class="rv-cifra"><b id="rv-n" class="num">${nf(recientes(ULTIMA).length)}</b><span>embarcaciones con señal en las 2 h previas a la captura</span></div>
  </div>
  <div class="rv-mapa"><canvas id="rv-a" role="img" aria-label="Mapa en movimiento: cada punto es una embarcación en la posición que transmitió"></canvas>
    <div class="rv-hud" aria-hidden="true"><b class="num" id="rv-hora2">${S.horas[ULTIMA].slice(11, 16)}</b><small>${DIA} · UTC</small></div>
    <div class="rv-zonas" role="group" aria-label="Acercar el mapa">${[['corredor', 'Todo el corredor'], ['plata', 'Rosario y Plata'], ['asuncion', 'Asunción'], ['tf', 'Triple Frontera']].map(z => `<button data-acercar="${z[0]}" aria-pressed="${z[0] === (movil() ? 'plata' : 'corredor')}">${z[1]}</button>`).join('')}</div>
  </div>
  <div class="rv-lupa"><canvas id="rv-b" role="img" aria-label="Acercamiento del río entre Santa Fe y el Río de la Plata"></canvas><span>Santa Fe · Rosario · Buenos Aires</span></div>
  <div class="rv-control">
    <div class="rv-reloj"><button id="rv-play" aria-label="Pausar">❚❚</button><div><b id="rv-hora" class="num">${S.horas[ULTIMA].slice(11, 16)}</b><small id="rv-dia">${DIA}/${S.horas[ULTIMA].slice(0, 4)} · UTC</small></div></div>
    <div class="rv-linea"><input type="range" id="rv-t" min="0" max="${ULTIMA}" step="0.02" value="0" aria-label="Recorrer las capturas del ${DIA}"><div class="rv-marcas" aria-hidden="true">${S.horas.map(h => `<i>${h.slice(11, 13)}</i>`).join('')}</div></div>
    <p class="rv-nota" id="rv-nota">Cada punto es una embarcación donde transmitió estar; el triángulo, una unidad del Estado. Entre captura y captura el movimiento se dibuja en línea recta. No es en vivo. Fuente única: AIS. Data: <a href="https://simon.crux-marine.com/public" target="_blank" rel="noopener">SIMON (GEOCRUX), Administración General de Puertos</a>.</p>
    <div class="chips rv-capas">${[['rutas', 'Rutas'], ['grises', 'Zonas grises'], ['pasos', 'Pasos'], ['aire', 'Aeropuertos'], ['solo', 'Sólo fuerzas']].map(c => `<button class="chip" data-capa="${c[0]}" aria-pressed="${c[0] === 'rutas'}">${c[1]}</button>`).join('')}</div>
    <div class="acciones"><a class="btn nar" href="#/mapa">${ico('mapa').replace('<svg', '<svg width="18" height="18"')} Explorar el mapa</a><button class="btn linea" id="tour">▶ Recorrido guiado</button></div>
  </div>
</section>`;

function iniciarPortadaRio() {
  const E = {p: quieto ? ULTIMA : 0, andando: !quieto, espera: .8, capas: new Set(['rutas']), solo: false, lupa: false};
  const zona0 = movil() ? 'plata' : 'corredor', a = new Rio($('#rv-a'), E, {zona: zona0}), bL = $('#rv-b'), b = new Rio(bL, E, {zona: 'plata', lupa: true});
  const hora = $('#rv-hora'), dia = $('#rv-dia'), n = $('#rv-n'), barra = $('#rv-t'), play = $('#rv-play');
  let ult = '';
  const sucio = () => { a.L.sucio = b.L.sucio = true; };
  const boton = () => { play.textContent = E.andando ? '❚❚' : '▶'; play.setAttribute('aria-label', E.andando ? 'Pausar' : 'Reproducir'); };
  const pintarReloj = () => {
    const vivo = E.p > ULTIMA && VIVO, i = Math.round(Math.min(E.p, ULTIMA));
    const t = vivo ? hhmm(VIVO.hora).replace(' UTC', '') : S.horas[i].slice(11, 16), d = vivo ? 'en vivo · ' + fecha(VIVO.hora) + ' · UTC' : fecha(S.horas[i]) + '/' + S.horas[i].slice(0, 4) + ' · UTC';
    const c = vivo ? vivoFlota().length : cuadroRV(i).size, firma = t + d + c;
    if (firma !== ult) { ult = firma; hora.textContent = t; dia.textContent = d; $('#rv-hora2').textContent = t; $('#rv-hora2').nextElementSibling.textContent = vivo ? 'en vivo' : fecha(S.horas[i]) + ' · UTC'; n.textContent = nf(c); n.nextElementSibling.textContent = vivo ? 'embarcaciones con señal en las últimas 2 h' : 'embarcaciones con señal en las 2 h previas a la captura'; }
    if (document.activeElement !== barra) barra.value = Math.min(E.p, +barra.max);
    E.lupa = bL.offsetParent !== null;
  };
  let antes = null;
  const reloj = ts => {
    if (!hora.isConnected) return;
    const dt = antes == null ? 0 : Math.min(.06, (ts - antes) / 1000); antes = ts;
    if (E.andando) { if (E.espera > 0) E.espera -= dt; else if (E.p >= ULTIMA) { E.p = 0; E.espera = .9; } else { E.p = Math.min(ULTIMA, E.p + dt / 1.15); if (E.p === ULTIMA) E.espera = 2.6; } }
    pintarReloj(); requestAnimationFrame(reloj);
  };
  requestAnimationFrame(reloj);
  barra.oninput = () => { E.p = +barra.value; E.andando = false; boton(); sucio(); };
  play.onclick = () => { E.andando = !E.andando; if (E.andando && E.p >= ULTIMA) E.p = 0; E.espera = 0; boton(); };
  boton();
  $$('.rv-zonas button').forEach(x => x.onclick = () => { a.ir(x.dataset.acercar); $$('.rv-zonas button').forEach(y => y.setAttribute('aria-pressed', x === y)); });
  $$('.rv-capas [data-capa]').forEach(x => x.onclick = () => { const c = x.dataset.capa; if (c === 'solo') { E.solo = !E.solo; x.setAttribute('aria-pressed', E.solo); } else { E.capas.has(c) ? E.capas.delete(c) : E.capas.add(c); x.setAttribute('aria-pressed', E.capas.has(c)); } sucio(); });
  const enVivo = () => { if (!VIVO) return; barra.max = LIVE; E.p = LIVE; E.andando = false; boton(); $('#rv-nota').innerHTML = 'Última lectura en vivo, con su fecha. Deslice la barra para recorrer las capturas del ' + DIA + '. Fuente única: AIS. Data: <a href="https://simon.crux-marine.com/public" target="_blank" rel="noopener">SIMON (GEOCRUX), Administración General de Puertos</a>.'; sucio(); };
  enVivo();
  return {vivo: enVivo, E, a, b};
}

/* ---------- 2. el agua, escala por escala ---------- */
const ESCALAS = () => S.D.est.filter(e => e.grupo === 'parana' && e.alerta != null && e.serie && e.serie.length);
const DIA0 = Date.parse('2026-09-26'), NDIAS = 90;
const isoDia = i => new Date(DIA0 + i * 864e5).toISOString().slice(0, 10);
const NIVELES = (() => { const E = ESCALAS(); return Array.from({length: NDIAS}, (_, i) => { const d = isoDia(i); return E.map(e => { let v = null; for (const [f, x] of e.serie) { if (f.slice(0, 10) <= d) v = x; else break; } return v ?? e.serie[0][1]; }); }); })();
const sobreAlerta = i => ESCALAS().filter((e, j) => NIVELES[i][j] >= e.alerta).length;
const OTRO_RIO = /^(PARAGUAY|URUGUAY|RIODELAPLATA)$/;

const bloqueAgua = () => `<section class="ag" aria-label="Nivel del río frente a la cota de alerta">
  <div class="ag-cab">
    <div><p class="rv-miga">El río · Prefectura Naval Argentina</p><h2>En ${NDIAS} días, de ${sobreAlerta(0)} a ${sobreAlerta(NDIAS - 1)} escalas sobre su cota de alerta.${FIRMA}</h2></div>
    <div class="ag-num"><b class="num" id="ag-n">${sobreAlerta(NDIAS - 1)}</b><span>de ${ESCALAS().length} escalas<br>el <em id="ag-d">24/12/2026</em></span></div>
  </div>
  <div class="ag-barra"><button id="ag-play" aria-label="Ver cómo subió">▶</button><input type="range" id="ag-t" min="0" max="${NDIAS - 1}" value="${NDIAS - 1}" aria-label="Día"></div>
  <canvas id="ag-cv" role="img" aria-label="Una columna por escala: la altura del agua frente a la cota de alerta de esa escala"></canvas>
  <p class="ag-pie">Cada columna es una escala y el punto, su nivel en metros. La línea es la cota de alerta propia de cada una: lo que la pasa va en azul oscuro. De Posadas al Delta, río abajo; aparte, las de los ríos Paraguay, Uruguay y de la Plata. Toque una escala. Lecturas hasta el 24/12/2026. Fuente única.</p>
</section>`;

function fichaEscala(e, v, dia) {
  ficha({sinFoto: true, icono: 'rio', categoria: 'Escala · Prefectura Naval Argentina', titulo: e.nombre,
    datos: [['Nivel', nf(v, 2) + ' m'], ['Día', fecha(dia) + '/2026'], ['Alerta', nf(e.alerta, 2) + ' m'], ['Evacuación', e.evac != null ? nf(e.evac, 2) + ' m' : 'sin dato'], ['Estado', v >= e.alerta ? 'sobre la cota de alerta' : 'bajo la cota de alerta']],
    fuente: 'Prefectura Naval Argentina, lecturas reunidas por el sitio · fuente única. El nivel es un dato de la escala, no el calado navegable.',
    acciones: [['Ver la serie de esta escala', () => { cerrarFicha(); ir('rio'); setTimeout(() => { const s = $('#es'); if (s && [...s.options].some(o => o.value === e.id)) { s.value = e.id; s.oninput(); $('#eg').scrollIntoView({block: 'center'}); } }, 400); }]]});
}

function iniciarAgua() {
  const cv = $('#ag-cv'); if (!cv) return;
  const E = ESCALAS(), orden = E.map((e, j) => j).sort((a, b) => OTRO_RIO.test(E[a].rio) - OTRO_RIO.test(E[b].rio));
  const barra = $('#ag-t'), num = $('#ag-n'), dia = $('#ag-d'), play = $('#ag-play');
  let p = NDIAS - 1, andando = false, zonas = [], tocado = false, ult = -1;
  const ver = () => { const i = Math.round(p); if (i !== ult) { ult = i; num.textContent = sobreAlerta(i); const d = isoDia(i); dia.textContent = d.slice(8) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4); } barra.value = i; play.textContent = andando ? '❚❚' : '▶'; };
  const arrancar = () => { andando = true; if (p >= NDIAS - 1) p = 0; L.sucio = true; };
  const L = lienzoVivo(cv, (o, t, dt) => {
    const g = o.g, {w, h} = o, chico = w < 700;
    if (andando) { p = Math.min(NDIAS - 1, p + dt * 13); if (p >= NDIAS - 1) andando = false; ver(); }
    const a = Math.floor(p), b = Math.min(NDIAS - 1, a + 1), u = p - a, val = j => NIVELES[a][j] + (NIVELES[b][j] - NIVELES[a][j]) * u;
    g.clearRect(0, 0, w, h); zonas = [];
    const onda = (x, k) => quieto ? 0 : Math.sin(x / 13 + t * 2.6 + k) * 2.4 + Math.sin(x / 5.5 - t * 3.4 + k * 2) * .9;
    const TOPE = 1.5;
    if (!chico) {
      const n = orden.length, hueco = 22, paso = (w - hueco - 20) / n, base = h - 96, ref = base * .44;
      orden.forEach((j, c) => {
        const e = E[j], v = val(j), al = v >= e.alerta, x = 18 + c * paso + (OTRO_RIO.test(e.rio) ? hueco : 0), an = Math.max(6, paso - 6), y = base - Math.max(.02, Math.min(TOPE, v / e.alerta)) * (base - ref);
        g.fillStyle = '#FFFFFF'; g.fillRect(x, 6, an, base - 6);
        const agua = (hasta, color) => { g.save(); g.beginPath(); g.rect(x, 0, an, hasta); g.clip(); g.fillStyle = color; g.beginPath(); g.moveTo(x, base); for (let q = 0; q <= an; q += 3) g.lineTo(x + q, y + onda(x + q, c)); g.lineTo(x + an, y + onda(x + an, c)); g.lineTo(x + an, base); g.closePath(); g.fill(); g.restore(); };
        agua(base, CEL); if (al) agua(ref, '#00233B');
        g.beginPath(); g.arc(x + an / 2, y + onda(x + an / 2, c) - 1, al ? 6.5 : 4.5, 0, 7); g.fillStyle = al ? '#00233B' : '#FFFFFF'; g.fill(); g.strokeStyle = al ? '#FFFFFF' : '#00233B'; g.lineWidth = 2; g.stroke();
        g.fillStyle = '#00121E'; g.font = `${al ? 700 : 500} ${paso < 30 ? 9.5 : 11}px Inter,system-ui`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineWidth = 3.5; g.lineJoin = 'round'; g.strokeStyle = '#FFFFFF'; g.strokeText(nf(v, 1), x + an / 2, y - 13); g.fillText(nf(v, 1), x + an / 2, y - 13);
        g.save(); g.translate(x + an / 2 + 3, base + 9); g.rotate(-Math.PI / 3); g.textAlign = 'right'; g.textBaseline = 'middle'; g.font = `${al ? 700 : 500} 11px Inter,system-ui`; g.fillStyle = al ? '#00121E' : '#606060'; g.fillText(e.nombre.replace(/ \(.*/, ''), 0, 0); g.restore();
        zonas.push({x0: x - 3, x1: x + an + 3, y0: 0, y1: h, e, j});
      });
      g.strokeStyle = '#00121E'; g.lineWidth = 2; g.setLineDash([7, 5]); g.beginPath(); g.moveTo(0, ref); g.lineTo(w, ref); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#00121E'; g.font = '700 11.5px Inter,system-ui'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.beginPath(); g.moveTo(6, 10); g.lineTo(34, 10); g.setLineDash([7, 5]); g.stroke(); g.setLineDash([]); g.fillText('cota de alerta', 40, 10);
    } else {
      const n = orden.length, hueco = 14, alto = (h - hueco - 22) / n, iz = 104, der = w - 36, ancho = der - iz, ref = iz + ancho * .66;
      orden.forEach((j, c) => {
        const e = E[j], v = val(j), al = v >= e.alerta, y = 20 + c * alto + (OTRO_RIO.test(e.rio) ? hueco : 0), an = Math.max(8, alto - 4), x = iz + Math.max(.02, Math.min(TOPE, v / e.alerta)) * (ref - iz);
        g.fillStyle = '#FFFFFF'; g.fillRect(iz, y, ancho, an);
        const agua = (desde, color) => { g.save(); g.beginPath(); g.rect(desde, y, w - desde, an); g.clip(); g.fillStyle = color; g.beginPath(); g.moveTo(iz, y); for (let q = 0; q <= an; q += 3) g.lineTo(x + onda(q * 3, c) * .8, y + q); g.lineTo(x + onda(an * 3, c) * .8, y + an); g.lineTo(iz, y + an); g.closePath(); g.fill(); g.restore(); };
        agua(iz, CEL); if (al) agua(ref, '#00233B');
        g.fillStyle = al ? '#00121E' : '#606060'; g.font = `${al ? 700 : 500} 11px Inter,system-ui`; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(e.nombre.replace(/ \(.*/, ''), iz - 7, y + an / 2);
        g.fillStyle = '#00121E'; g.fillText(nf(v, 1), w - 2, y + an / 2);
        g.beginPath(); g.arc(Math.min(der - 2, x + onda(an, c) * .8), y + an / 2, al ? 5 : 4, 0, 7); g.fillStyle = al ? '#00233B' : '#FFFFFF'; g.fill(); g.strokeStyle = al ? '#FFFFFF' : '#00233B'; g.lineWidth = 1.6; g.stroke();
        zonas.push({x0: 0, x1: w, y0: y - 2, y1: y + an + 2, e, j});
      });
      g.strokeStyle = '#00121E'; g.lineWidth = 2; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(ref, 16); g.lineTo(ref, h); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#00121E'; g.font = '700 11px Inter,system-ui'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText('cota de alerta', ref, 11);
    }
    if (!tocado && !quieto) { const r = cv.getBoundingClientRect(); if (r.top < innerHeight * .8 && r.bottom > innerHeight * .4) { tocado = true; setTimeout(arrancar, 500); } }
  });
  cv.addEventListener('click', ev => { const r = cv.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top, z = zonas.find(q => x >= q.x0 && x < q.x1 && y >= q.y0 && y < q.y1); if (z) fichaEscala(z.e, NIVELES[Math.round(p)][z.j], isoDia(Math.round(p))); });
  play.onclick = () => { tocado = true; andando ? andando = false : arrancar(); ver(); };
  barra.oninput = () => { tocado = true; andando = false; p = +barra.value; L.sucio = true; ver(); };
}

/* ---------- 3. quién navega: cada punto, una embarcación ---------- */
const bloquePuntos = () => `<section class="qn" aria-label="Quién navega">
  <div class="qn-cab"><p class="rv-miga">Embarcaciones · <span id="qn-corte">${esc(corte())}</span></p><h2>¿Quién navega la hidrovía?${FIRMA}</h2><p class="qn-sub">Cada punto es una embarcación con posición de las 2 h previas; el triángulo, una unidad del Estado. Toque una para ver su ficha.</p>
  <div class="qn-modos" role="group" aria-label="Agrupar">${[['todos', 'Todas'], ['tipo', 'Por tipo'], ['bandera', 'Por bandera'], ['estado', 'Del Estado']].map(m => `<button data-modo="${m[0]}" aria-pressed="${m[0] === 'todos'}">${m[1]}</button>`).join('')}</div></div>
  <canvas id="qn-cv" role="img" aria-label="Campo de puntos agrupados"></canvas>
</section>`;

const TIPO_QN = {'pesca/remolque': 'remolque y pesca', 'otro/sin clasificar': 'otro', desconocido: 'sin declarar'};
function iniciarPuntos() {
  const cv = $('#qn-cv'); if (!cv) return null;
  let flota = recientes().map(e => buqueEn(e[0])).filter(Boolean), modo = 'todos', rotulos = [], cambiado = false, desde = 0;
  const pts = new Map();
  const grupos = () => {
    const orden = f => { const m = new Map(); flota.forEach(b => { const k = f(b); (m.get(k) || m.set(k, []).get(k)).push(b); }); return [...m].sort((a, b) => b[1].length - a[1].length); };
    if (modo === 'todos') return [['embarcaciones con señal', flota.slice().sort((a, b) => a.e - b.e)]];
    if (modo === 'tipo') return orden(b => b.e ? 'del Estado' : TIPO_QN[b.p.tipoAis] || b.p.tipoAis);
    if (modo === 'bandera') { const l = orden(b => b.p.bandera); const top = l.slice(0, 7), resto = l.slice(7).flatMap(x => x[1]); return resto.length ? [...top, [`de otras ${l.length - 7} banderas`, resto]] : top; }
    return [['del Estado', flota.filter(b => b.e)], ['las demás', flota.filter(b => !b.e)]];
  };
  const disponer = o => {
    const w = o.w, G_ = grupos(), cols = modo === 'todos' ? 1 : modo === 'estado' ? (w < 560 ? 1 : 2) : w < 520 ? 2 : w < 900 ? 3 : 4, cw = w / cols;
    const paso = modo === 'todos' ? Math.max(16, Math.min(34, Math.sqrt(w * 330 / Math.max(1, flota.length)))) : w < 520 ? 13 : 16;
    rotulos = []; let y = 0;
    for (let i = 0; i < G_.length; i += cols) {
      let alto = 0;
      G_.slice(i, i + cols).forEach(([nombre, l], c) => {
        const x = c * cw, porFila = Math.max(1, Math.floor((cw - 16) / paso)), cabeza = modo === 'todos' ? 0 : 78;
        if (cabeza) rotulos.push({x, y, n: l.length, nombre});
        l.forEach((b, j) => { const q = pts.get(b.k) || {x: w / 2 + Math.cos(j * 2.4) * j * 1.2, y: 120 + Math.sin(j * 2.4) * j * 1.2}; q.mx = x + paso / 2 + (j % porFila) * paso; q.my = y + cabeza + paso / 2 + Math.floor(j / porFila) * paso; q.b = b; q.r = Math.max(4.4, paso * .36); q.d = (j % 37) / 37; pts.set(b.k, q); });
        alto = Math.max(alto, cabeza + Math.ceil(l.length / porFila) * paso);
      });
      y += alto + 26;
    }
    const total = Math.max(modo === 'todos' ? 200 : 300, Math.ceil(y));
    if (Math.abs(cv.clientHeight - total) > 2) cv.style.height = total + 'px';
    o.sucio = true;
  };
  let anchoPrev = 0;
  const L = lienzoVivo(cv, (o, t, dt) => {
    if (o.w !== anchoPrev) { anchoPrev = o.w; disponer(o); }
    const g = o.g; g.clearRect(0, 0, o.w, o.h);
    const f = quieto ? 1 : 1 - Math.pow(.004, dt || .016);
    pts.forEach(q => {
      const v = quieto ? 1 : Math.min(1, f * (.55 + q.d * .9)); q.x += (q.mx - q.x) * v; q.y += (q.my - q.y) * v;
      const bob = quieto ? 0 : Math.sin(t * 1.8 + q.mx / 37 + q.my / 23) * 1.2;
      g.beginPath();
      if (q.b.e) { const s = q.r + 2.5; g.moveTo(q.x, q.y + bob - s); g.lineTo(q.x + s, q.y + bob + s * .8); g.lineTo(q.x - s, q.y + bob + s * .8); g.closePath(); g.fillStyle = '#FFFFFF'; g.fill(); }
      else { g.arc(q.x, q.y + bob, q.r, 0, 7); g.fillStyle = CEL; g.fill(); }
    });
    for (const r of rotulos) { g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = CEL; g.font = `700 ${o.w < 520 ? 40 : 54}px Inter,system-ui`; g.fillText(nf(r.n), r.x, r.y + 48); g.fillStyle = '#F9F9F7'; g.font = '700 13px Inter,system-ui'; g.fillText(r.nombre, r.x, r.y + 68); }
    if (!cambiado && !quieto) { const b = cv.getBoundingClientRect(); if (b.top < innerHeight * .75 && b.bottom > 120) { desde = desde || t; if (t - desde > 2.2) { cambiado = true; poner('tipo'); } } }
  });
  const poner = m => { modo = m; $$('.qn-modos button').forEach(x => x.setAttribute('aria-pressed', x.dataset.modo === m)); disponer(L); };
  $$('.qn-modos button').forEach(x => x.onclick = () => { cambiado = true; poner(x.dataset.modo); });
  const buscar = ev => { const r = cv.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top; let m = null, d = 16; pts.forEach(q => { const h = Math.hypot(q.x - x, q.y - y); if (h < d) { d = h; m = q; } }); return m; };
  cv.addEventListener('click', ev => { const q = buscar(ev); if (q) fichaBuque(q.b); });
  cv.addEventListener('mousemove', ev => { const q = buscar(ev); cv.style.cursor = q ? 'pointer' : 'default'; tip(ev, q ? q.b.n + ' · ' + q.b.p.tipo : ''); });
  cv.addEventListener('mouseleave', ev => tip(ev));
  return {poner, vivo() { flota = recientes().map(e => buqueEn(e[0])).filter(Boolean); const k = new Set(flota.map(b => b.k)); [...pts.keys()].forEach(x => k.has(x) || pts.delete(x)); $('#qn-corte').textContent = corte(); disponer(L); }};
}

/* ---------- 4. Itaipú: por dónde sale el agua ---------- */
function bloqueItaipu() {
  const I = X.itaipu, pv = Math.round(I.vertida_m3s / I.defluente_m3s * 100);
  return `<section class="it" aria-label="Caudal de salida de Itaipú">
    <div><p class="rv-miga">Itaipú · ${fecha(I.hora_brasilia)}/2026, ${I.hora_brasilia.slice(11, 16)} hora de Brasilia</p><h2>¿Por dónde sale el agua de Itaipú?${FIRMA}</h2>
    <div class="it-num"><b class="num">${pv}<small> %</small></b><span>sale por el vertedero, sin pasar por las turbinas</span></div>
    <p class="it-ley"><span><i></i>${nf(I.vertida_m3s)} m³/s por el vertedero</span><span><i class="t"></i>${nf(I.turbinada_m3s)} m³/s por las turbinas</span></p>
    <p class="qn-sub">Cada punto es el 1 % de los ${nf(I.defluente_m3s)} m³/s que salen. Fuente única: ONS, operador eléctrico de Brasil.</p></div>
    <canvas class="it-cv" data-p="${pv}" role="img" aria-label="${pv} de cada 100 partes del caudal salen por el vertedero"></canvas></section>`;
}
function iniciarItaipu() {
  $$('canvas.it-cv').forEach(cv => {
    const n = +cv.dataset.p;
    lienzoVivo(cv, (o, t) => {
      const g = o.g, lado = Math.min(o.w, o.h), paso = lado / 10, x0 = (o.w - lado) / 2, y0 = (o.h - lado) / 2; g.clearRect(0, 0, o.w, o.h);
      for (let i = 0; i < 100; i++) { const f = Math.floor(i / 10), c = i % 10, v = i < n, baja = v && !quieto ? Math.sin(t * 3.2 - f * .9 + c * .55) * paso * .09 : 0;
        g.beginPath(); g.arc(x0 + c * paso + paso / 2, y0 + f * paso + paso / 2 + baja, paso * (v ? .39 : .3), 0, 7);
        if (v) { g.fillStyle = CEL; g.fill(); } else { g.strokeStyle = '#667B89'; g.lineWidth = paso * .1; g.stroke(); } }
    });
  });
}
