/* Portada en tres dimensiones de Ysyry: el corredor, lo que navega, las fuerzas, el aire y la Triple Frontera. */
function escenaYsyry() {
  const hero = document.querySelector('.hero'), viejo = document.getElementById('h-mapa'); if (!hero || !viejo) return;
  const cv = document.createElement('canvas'); cv.id = 'h-3d'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'El corredor en tres dimensiones. Arrastre para girar; toque una embarcación.');
  const geo = S.geo, K = .1, W3 = ([x, y]) => [x*K, -y*K];
  const RIO = 6200, RUTA = 5200, BUQ = 26, AIRE_ = 6;
  /* la tierra: cada país como trama de puntos */
  const anillos = d => d.split(/(?=M)/).map(s => (s.match(/-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?/g) || []).map(p => W3(p.split(',').map(Number)))).filter(r => r.length > 2);
  const tierra = [], PAIS = {};
  const rnd = azarDe(5), paso = 1.05, h = paso*.866;
  Object.entries(geo.paises).forEach(([iso, d]) => { const an = anillos(d), todo = an.flat(); if (!todo.length) return;
    const xs = todo.map(c => c[0]), ys = todo.map(c => c[1]); PAIS[iso] = an;
    for (let f = Math.floor(Math.max(-92, Math.min(...ys))/h); f*h <= Math.min(0, Math.max(...ys)); f++) for (let k = Math.floor(Math.max(0, Math.min(...xs))/paso); k*paso <= Math.min(76, Math.max(...xs)); k++) {
      const x = k*paso + ((f & 1) ? paso/2 : 0), y = f*h; if (dentroDe(x, y, an)) tierra.push([x, y, iso]); } });
  /* ríos: tramos con su largo para que las partículas corran */
  const rios = [];
  geo.rios.forEach(r => r.l.forEach(l => { const p = l.map(W3); const ac = [0]; for (let i = 1; i < p.length; i++) ac.push(ac[i-1] + Math.hypot(p[i][0]-p[i-1][0], p[i][1]-p[i-1][1])); if (ac[ac.length-1] > .5) rios.push({p, ac, L: ac[ac.length-1], g: r.g, n: r.n}); }));
  const pesoT = rios.reduce((s,r) => s + r.L*(r.g || 1), 0);
  const en = (r, d) => { let a = 0, b = r.ac.length-1; while (b-a > 1) { const m = (a+b) >> 1; r.ac[m] > d ? b = m : a = m; } const u = (d - r.ac[a])/((r.ac[b]-r.ac[a]) || 1);
    const x = r.p[a][0] + (r.p[b][0]-r.p[a][0])*u, y = r.p[a][1] + (r.p[b][1]-r.p[a][1])*u, dx = r.p[b][0]-r.p[a][0], dy = r.p[b][1]-r.p[a][1], m = Math.hypot(dx,dy) || 1; return [x, y, -dy/m, dx/m]; };
  const gotas = [];
  rios.forEach(r => { const c = Math.round(RIO*r.L*(r.g || 1)/pesoT); for (let i = 0; i < c && gotas.length < RIO; i++) gotas.push({r, d: rnd()*r.L, l: (rnd()-.5)*(r.g || 1)*.55, v: .5 + rnd()*.6}); });
  const rutas = geo.rutas, salto = rutas.length/RUTA;
  const barcos = recientes().map(e => ({e, b: buqueEn(e[0]), x: e[1]*K, y: -e[2]*K, est: !!e[4]})).filter(q => q.b);
  const aeros = S.pistas.map(a => ({a, x: a.xy[0]*K, y: -a.xy[1]*K}));
  const nT = tierra.length, iR = nT, iC = iR + RIO, iB = iC + RUTA, iA = iB + barcos.length*BUQ, N = iA + aeros.length*AIRE_;
  const M = Motor3D(cv, N);
  if (!M) return;                                  /* sin tres dimensiones queda el mapa plano */
  viejo.replaceWith(cv); hero.classList.add('tres');
  if (!document.getElementById('est3')) document.head.insertAdjacentHTML('beforeend', `<style id="est3">${ESTILO_ESCENA}</style>`);
  hero.insertAdjacentHTML('beforeend', '<div class="e-barra"></div><div class="e-rot" aria-hidden="true"></div><div class="e-tip" hidden></div><p class="e-pie" aria-live="polite"></p>');
  const tipx = hero.querySelector('.e-tip'), pie = hero.querySelector('.e-pie'), rot = Rotulos(hero.querySelector('.e-rot'), M);
  const tic = rot.tic; rot.tic = () => { tic();  // los rótulos tapados por el texto de la portada no se muestran
    const texto = [...hero.querySelectorAll('h2, .cifras div')].map(e => e.getBoundingClientRect());
    for (const e of hero.querySelector('.e-rot').children) { const r = e.getBoundingClientRect();
      e.style.visibility = texto.some(t => r.right > t.left && r.left < t.right && r.bottom > t.top && r.top < t.bottom) ? 'hidden' : ''; } };
  const angosto3 = () => cv.clientWidth < 620;
  const oscuro = () => document.documentElement.dataset.tema === 'oscuro';
  const pon = (o, x, y, z, c, s) => { o[0]=x; o[1]=y; o[2]=z; o[3]=c[0]; o[4]=c[1]; o[5]=c[2]; o[6]=c[3]; o[7]=s; };
  const TONO = {ARG:.62, PRY:.95, BRA:.46, URY:.82, BOL:.36, CHL:.24};
  const clase = q => q.est ? (oscuro() ? FUSK.blanco : FUSK.tinta) : FUSK.plata;
  let escenaA = '';
  FUSK.rio = [102, 123, 137];
  const dibujo = (que) => (i, o) => {
    puntos(que, i, o); o[7] *= que.esc || 1;
  };
  const puntos = (que, i, o) => {
    if (i < iR) { const q = tierra[i]; return pon(o, q[0], q[1], 0, rgba(FUSK.gris, (TONO[q[2]] || .4) * que.tierra * (oscuro() ? 1 : .55)), .5); }
    if (i < iC) { const g = gotas[i - iR]; if (!g) return pon(o, 0, 0, -40, rgba(FUSK.rio, 0), 0); const [x,y,nx,ny] = en(g.r, g.d); return pon(o, x + nx*g.l, y + ny*g.l, .25, rgba(FUSK.rio, que.rio), .42); }
    if (i < iB) { const t = rutas[Math.floor((i - iC)*salto)]; const [x,y] = W3([(t[0][0]+t[1][0])/2, (t[0][1]+t[1][1])/2]); return pon(o, x, y, .08, rgba(FUSK.plata, que.ruta), que.ruta > .4 ? .36 : .26); }
    if (i < iA) { const j = i - iB, q = barcos[Math.floor(j/BUQ)], k = j % BUQ, alto = que.barco(q), c = clase(q);
      if (!alto) return pon(o, q.x, q.y, .3, rgba(c, .25), k ? 0 : .45);
      return k === BUQ-1 ? pon(o, q.x, q.y, alto, rgba(c), que.punta) : pon(o, q.x, q.y, alto*k/(BUQ-1), rgba(c, .25 + .5*k/BUQ), que.punta*.3); }
    const j = i - iA, q = aeros[Math.floor(j/AIRE_)], k = j % AIRE_, alto = que.aire;
    if (!alto) return pon(o, q.x, q.y, .1, rgba(FUSK.claro, .28), k ? 0 : .3);
    return k === AIRE_-1 ? pon(o, q.x, q.y, alto, rgba(FUSK.claro), .7) : pon(o, q.x, q.y, alto*k/(AIRE_-1), rgba(FUSK.violeta, .5), .18);
  };
  /* caja [x0,y0,x1,y1] en las coordenadas del mapa plano */
  const mirar = ([x0,y0,x1,y1], pitch, yaw, despl = true) => { const an = (x1-x0)*K, al = (y1-y0)*K, ancho = cv.clientWidth > 900;
    M.camara({cx:(x0+x1)*K/2, cy:-(y0+y1)*K/2, cz:1, ancho: ancho && despl ? an*2.1 : an*1.08, alto: al*(angosto3() ? .9 : .84), pitch, yaw, ox: ancho && despl ? .3 : 0, oy: 0}); };
  const nota = t => pie.textContent = t;
  const FORMA = {
    corredor() { M.poner(dibujo({tierra:1, rio:.95, ruta:.22, punta:.8, aire:0, barco: q => q.est ? 4.6 : 2.6}), 1900, 2.2); mirar([330,130,700,915], .86, -.16);
      rot.poner(geo.ciudades.filter(c => c.r <= (angosto3() ? 1 : 2)).map(c => ({t: c.n, x: c.x*K, y: -c.y*K, z: .6, cl: 'chico'})));
      nota(`${barcos.length} embarcaciones con posición de las últimas 2 h (${corte()}). Las más altas: del Estado.`); },
    navega() { M.poner(dibujo({esc:.55, tierra:.7, rio:.9, ruta:.14, punta:.55, aire:0, barco: q => q.est ? 3 : 1.7}), 1900, 1.8); mirar([420,740,640,900], 1.0, .24);
      rot.poner(geo.puertos.map(c => ({t: c.n, x: c.x*K, y: -c.y*K, z: .4, cl: 'chico'}))); nota('Río de la Plata y bajo Paraná. Las más altas: del Estado. Toque una embarcación.'); },
    fuerzas() { M.poner(dibujo({tierra:.7, rio:.5, ruta:.12, punta:1.1, aire:0, barco: q => q.est ? 9 : 0}), 1800, 2.6); mirar([330,130,700,915], .98, .2);
      rot.poner([]); nota(`Embarcaciones del Estado que transmitieron en las últimas 2 h: ${barcos.filter(q => q.est).length}. No ver una unidad no significa que no esté.`); },
    aire() { M.poner(dibujo({tierra:.7, rio:.5, ruta:.1, punta:.4, aire:5, barco: () => 0}), 2000, 3); mirar([300,110,710,915], 1.02, -.34);
      rot.poner(geo.aeropuertos.filter(a => a.g).slice(0, angosto3() ? 4 : 10).map(a => ({t: a.c, x: a.x*K, y: -a.y*K, z: 6, cl: 'chico'}))); nota(`${aeros.length} aeródromos del corredor.`); },
    rutas() { M.poner(dibujo({tierra:.45, rio:.7, ruta:.85, punta:.4, aire:0, barco: () => 0}), 2000, 2); mirar([300,110,710,915], .5, 0);
      rot.poner(geo.numeros.map(n => ({t: n.n, x: n.x*K, y: -n.y*K, z: .5, cl: 'chico'}))); nota('La red de rutas sobre los ríos.'); },
    frontera() { M.poner(dibujo({esc:.24, tierra:1, rio:1, ruta:.75, punta:.3, aire:.6, barco: q => .8}), 2000, 1.6); mirar([612,420,700,500], .9, -.45);
      rot.poner(geo.ciudades.filter(c => c.x > 600 && c.x < 710 && c.y > 410 && c.y < 510).map(c => ({t: c.n, x: c.x*K, y: -c.y*K, z: .8}))); nota('Triple Frontera. No llega señal AIS de ningún buque en este tramo.'); }
  };
  const G = Guion(hero.querySelector('.e-barra'), [['corredor','El corredor',7000], ['navega','Lo que navega',6500], ['fuerzas','Fuerzas',6000], ['aire','Aire',5500], ['rutas','Rutas',5500], ['frontera','Triple Frontera',6500]],
    k => { escenaA = k; tipx.hidden = true; M.dyaw = 0; M.dpitch = 0; M.vivo = .05; M.vaiven = .1; tono(!oscuro()); FORMA[k](); }, {quieto});
  const cerca = (px, py) => { let mejor = null, d = 20;
    barcos.forEach(q => { for (const z of [.3, escenaA === 'fuerzas' ? (q.est ? 9 : .3) : escenaA === 'corredor' ? (q.est ? 4.6 : 2.6) : escenaA === 'navega' ? (q.est ? 3 : 1.7) : .8]) { const [x,y] = M.proyectar(q.x, q.y, z), dd = Math.hypot(x-px, y-py); if (dd < d) { d = dd; mejor = q; } } });
    return mejor; };
  M.manos(cv, {
    mover: (x,y,e) => { if (e.pointerType !== 'mouse') return; const q = cerca(x,y); cv.style.cursor = q ? 'pointer' : 'grab'; if (!q) { tipx.hidden = true; return; } tipx.hidden = false; tipx.textContent = (q.b.n || 'Sin nombre') + (q.b.p && q.b.p.tipo ? '\n' + q.b.p.tipo : ''); tipx.style.left = Math.min(x+14, cv.clientWidth-220) + 'px'; tipx.style.top = (cv.offsetTop + y + 14) + 'px'; },
    salir: () => tipx.hidden = true,
    tocar: (x,y) => { const [wx,wy] = M.suelo(x,y); M.tocar(wx,wy); const q = cerca(x,y); if (q) { tipx.hidden = true; G.solo && hero.querySelector('.e-solo').click(); fichaBuque(q.b); } }
  });
  /* el agua corre */
  const bufer = (M.medir(), null);
  let listo = false, ancho = 0, antes = 0, eraOscuro = oscuro();
  M.sembrar((i,o) => { const a = i*2.39996, r = 30 + (i%613)/8; pon(o, 50 + Math.cos(a)*r, -46 + Math.sin(a)*r, (i%311)/6 - 20, rgba(FUSK.violeta, 0), .3); });
  M.camara({cx:50, cy:-52, cz:0, ancho:90, alto:90, pitch:0, yaw:0, ox:0, oy:0}, true);
  M.correr(t => {
    if (!listo) { listo = true; M.t = t; antes = t; ancho = cv.clientWidth; G.poner('corredor'); }
    if (Math.abs(cv.clientWidth - ancho) > 40 || eraOscuro !== oscuro()) { ancho = cv.clientWidth; eraOscuro = oscuro(); G.poner(escenaA); }
    const dt = Math.min(.05, (t - antes)/1000); antes = t;
    if (!quieto) M.correrAgua(iR, gotas.length, (j, P1) => { const g = gotas[j]; g.d = (g.d + dt*g.v) % g.r.L; const [x,y,nx,ny] = en(g.r, g.d); P1[0] = x + nx*g.l; P1[1] = y + ny*g.l; P1[2] = .25; });
    G.tic(t); rot.tic();
  });
  hero.motor = M; hero.escena = k => G.poner(k, true); hero.classList.add('escena');
}
{ const armar = VISTAS.inicio; VISTAS.inicio = () => { const v = armar(), init = v.init; v.init = () => { init(); escenaYsyry(); }; return v; }; }
