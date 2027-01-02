/* Motor de puntos en tres dimensiones, propio y sin dependencias (WebGL).
   Miles de puntos que cambian de forma: mapa, relieve, barras, capas, cifras. Se gira arrastrando y
   responde al toque. Lo usan SIWA, FEMÓNOE, Ysyry y los videos para redes. Sólo colores del manual. */
const FUSK = {violeta:[140,0,224], claro:[186,102,236], hondo:[70,0,112], naranja:[251,101,0], azul:[0,35,59],
  tinta:[0,18,30], noche:[7,19,30], gris:[102,123,137], plata:[198,198,197], crema:[249,249,247], blanco:[255,255,255], rio:[102,123,137], apagado:[198,198,197]};
const rgba = (c, a = 1) => [c[0]/255, c[1]/255, c[2]/255, a];
/* Sobre fondo claro (el de entrada) lo blanco pasa a azul y lo plateado a gris; sobre oscuro, como está. */
const FUSK_OSCURO = Object.assign({}, FUSK, {apagado:[96,96,96]}), FUSK_CLARO = Object.assign({}, FUSK, {blanco:FUSK.azul, crema:FUSK.azul, plata:FUSK.gris});
const tono = claro => Object.assign(FUSK, claro ? FUSK_CLARO : FUSK_OSCURO);
const azarDe = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

function Motor3D(cv, N, op = {}) {
  const gl = cv.getContext('webgl', {antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: !!op.captura});
  if (!gl) return null;
  const VS = `attribute vec3 p0,p1;attribute vec4 c0,c1;attribute vec2 s;attribute float sem;
  uniform mat4 M;uniform float T,reloj,escala,vivo,amp;uniform vec3 onda;uniform vec4 ondaF;uniform vec2 corr;varying vec4 col;
  void main(){float u=clamp((T-sem*.45)/.55,0.,1.);u=u*u*(3.-2.*u);vec3 p=mix(p0,p1,u);float a=sin(u*3.14159)*amp;
   p+=a*vec3(sin(sem*91.+reloj*1.3),cos(sem*57.+reloj*1.1),sin(sem*33.)*1.4+1.1);
   p.z+=sin(reloj*1.7+sem*43.)*vivo;
   float luz=0.;
   if(onda.z>=0.){float d=distance(p.xy,onda.xy)-onda.z*ondaF.x;float w=exp(-d*d/ondaF.y)*exp(-onda.z*1.3);p.z+=w*ondaF.z;luz=w*ondaF.w;}
   gl_Position=M*vec4(p,1.);gl_Position.xy+=corr*gl_Position.w;
   gl_PointSize=max(0.,mix(s.x,s.y,u)*escala/gl_Position.w)*(1.+luz);
   col=mix(c0,c1,u);}`;
  const FS = `precision mediump float;varying vec4 col;
  void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.43,d)*col.a;if(a<.04)discard;gl_FragColor=vec4(col.rgb*a,a);}`;
  const pr = gl.createProgram();
  for (const [t, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const sh = gl.createShader(t); gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    gl.attachShader(pr, sh);
  }
  gl.linkProgram(pr); gl.useProgram(pr);
  const A = {}, U = {};
  ['p0','p1','c0','c1','s','sem'].forEach(k => A[k] = gl.getAttribLocation(pr, k));
  ['M','T','reloj','escala','vivo','amp','onda','ondaF','corr'].forEach(k => U[k] = gl.getUniformLocation(pr, k));
  const P0 = new Float32Array(N*3), P1 = new Float32Array(N*3), C0 = new Float32Array(N*4), C1 = new Float32Array(N*4),
    S = new Float32Array(N*2), SEM = new Float32Array(N), rnd = azarDe(7);
  for (let i = 0; i < N; i++) SEM[i] = rnd();
  const B = {p0:[P0,3], p1:[P1,3], c0:[C0,4], c1:[C1,4], s:[S,2], sem:[SEM,1]};
  for (const k in B) { B[k][2] = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, B[k][2]); gl.bufferData(gl.ARRAY_BUFFER, B[k][0], gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(A[k]); gl.vertexAttribPointer(A[k], B[k][1], gl.FLOAT, false, 0, 0); }
  const subir = k => { gl.bindBuffer(gl.ARRAY_BUFFER, B[k][2]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, B[k][0]); };
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);

  const M = {N, yaw:0, pitch:0, cx:0, cy:0, cz:0, ancho:10, alto:10, ox:0, oy:0, dyaw:0, dpitch:0, T0:0, dur:1, t:0,
    meta:null, onda:null, amp:0, vivo:0, vaiven:0, mat:new Float32Array(16), W:1, H:1, dpr:1, dist:10};
  const avance = () => Math.min(1, Math.max(0, (M.t - M.T0) / M.dur));

  /* Nueva forma: fn(i, salida) escribe x,y,z,r,g,b,a,tamaño (en unidades del mundo). */
  const o = new Float32Array(8);
  /* Sólo colores del manual: un punto atenuado no se transparenta (daría un color nuevo), se pinta
     macizo en el neutro del manual y algo más chico. */
  const macizo = () => { if (o[6] <= 0) return; if (o[6] < .6) { const c = FUSK.apagado; o[3] = c[0]/255; o[4] = c[1]/255; o[5] = c[2]/255; o[7] *= .86; } o[6] = 1; o[7] *= 1.18; };  // puntos que se tocan: el color se lee macizo
  M.poner = (fn, dur = 1700, amp = 0) => {
    const T = avance();
    for (let i = 0; i < N; i++) {
      let u = Math.min(1, Math.max(0, (T - SEM[i]*.45) / .55)); u = u*u*(3 - 2*u);
      for (let k = 0; k < 3; k++) P0[i*3+k] += (P1[i*3+k] - P0[i*3+k]) * u;
      for (let k = 0; k < 4; k++) C0[i*4+k] += (C1[i*4+k] - C0[i*4+k]) * u;
      S[i*2] += (S[i*2+1] - S[i*2]) * u;
      fn(i, o); macizo();
      P1[i*3] = o[0]; P1[i*3+1] = o[1]; P1[i*3+2] = o[2];
      C1[i*4] = o[3]; C1[i*4+1] = o[4]; C1[i*4+2] = o[5]; C1[i*4+3] = o[6];
      S[i*2+1] = o[7];
    }
    ['p0','p1','c0','c1','s'].forEach(subir);
    M.T0 = M.t; M.dur = Math.max(1, dur); M.amp = amp;
  };
  /* Para filmar: las formas se preparan una vez y se mezclan según el instante. */
  M.tomar = fn => { const f = {p: new Float32Array(N*3), c: new Float32Array(N*4), s: new Float32Array(N)};
    for (let i = 0; i < N; i++) { fn(i, o); macizo(); f.p.set(o.subarray(0,3), i*3); f.c.set(o.subarray(3,7), i*4); f.s[i] = o[7]; } return f; };
  let par = null;
  M.entre = (a, b, u, amp = 0) => {
    if (!par || par[0] !== a || par[1] !== b) { par = [a, b]; P0.set(a.p); P1.set(b.p); C0.set(a.c); C1.set(b.c); for (let i = 0; i < N; i++) { S[i*2] = a.s[i]; S[i*2+1] = b.s[i]; } ['p0','p1','c0','c1','s'].forEach(subir); }
    M.dur = 1000; M.T0 = M.t - Math.min(1, Math.max(0, u))*1000; M.amp = amp; };
  M.soltar = () => { const e = gl.getExtension('WEBGL_lose_context'); e && e.loseContext(); };
  /* Punto de partida sin transición (para la apertura). */
  M.sembrar = fn => { M.poner(fn, 1); P0.set(P1); C0.set(C1); for (let i = 0; i < N; i++) S[i*2] = S[i*2+1]; ['p0','c0','s'].forEach(subir); };

  /* Cámara: meta {cx,cy,cz,ancho,alto,pitch,yaw,ox,oy}; la distancia se ajusta sola a la pantalla. */
  M.camara = (m, yaSin) => { M.meta = m; if (yaSin) { Object.assign(M, m); M.meta = null; } };
  const FOV = 34 * Math.PI / 180;
  function matriz() {
    const asp = M.W / M.H, f = 1 / Math.tan(FOV/2), p = M.pitch + M.dpitch, y = M.yaw + M.dyaw + Math.sin(M.t/2600) * M.vaiven;
    M.dist = Math.max(M.alto * f / 2, M.ancho * f / 2 / asp) * 1.04;
    const cp = Math.cos(p), sp = Math.sin(p), cy = Math.cos(y), sy = Math.sin(y), d = M.dist, n = d/30, far = d*6;
    /* vista = T(0,0,-d) · Rx(-p) · Rz(y) · T(-c) */
    const r = [cy, -sy, 0,  cp*sy, cp*cy, sp,  -sp*sy, -sp*cy, cp];
    const tx = -(r[0]*M.cx + r[1]*M.cy + r[2]*M.cz), ty = -(r[3]*M.cx + r[4]*M.cy + r[5]*M.cz), tz = -(r[6]*M.cx + r[7]*M.cy + r[8]*M.cz) - d;
    const a = f/asp, b = f, c = (far+n)/(n-far), e = 2*far*n/(n-far);
    const m = M.mat;
    m[0]=a*r[0]; m[1]=b*r[3]; m[2]=c*r[6]; m[3]=-r[6];
    m[4]=a*r[1]; m[5]=b*r[4]; m[6]=c*r[7]; m[7]=-r[7];
    m[8]=a*r[2]; m[9]=b*r[5]; m[10]=c*r[8]; m[11]=-r[8];
    m[12]=a*tx; m[13]=b*ty; m[14]=c*tz+e; m[15]=-tz;
  }
  M.proyectar = (x, y, z = 0) => { const m = M.mat, w = m[3]*x + m[7]*y + m[11]*z + m[15];
    return [((m[0]*x + m[4]*y + m[8]*z + m[12])/w + M.ox + 1) / 2 * M.W, (1 - ((m[1]*x + m[5]*y + m[9]*z + m[13])/w + M.oy)) / 2 * M.H]; };
  /* De la pantalla al plano z = 0 del mundo. */
  M.suelo = (px, py, z = 0) => { const m = M.mat, X = px/M.W*2 - 1 - M.ox, Y = 1 - py/M.H*2 - M.oy;
    const a = m[0]-X*m[3], b = m[4]-X*m[7], c = X*(m[11]*z+m[15]) - (m[8]*z+m[12]), d = m[1]-Y*m[3], e = m[5]-Y*m[7], f = Y*(m[11]*z+m[15]) - (m[9]*z+m[13]);
    const det = a*e - b*d; return [(c*e - b*f)/det, (a*f - c*d)/det]; };
  M.tocar = (x, y) => { M.onda = {x, y, t:M.t}; };

  M.medir = () => { M.dpr = Math.min(2, op.dpr || window.devicePixelRatio || 1); M.W = cv.clientWidth || cv.width; M.H = cv.clientHeight || cv.height;
    const w = Math.round(M.W*M.dpr), h = Math.round(M.H*M.dpr); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } };
  M.cuadro = t => {
    const dt = Math.min(80, Math.max(0, t - M.t)); M.t = t;
    if (M.meta) { const k = 1 - Math.exp(-dt/380); for (const q in M.meta) M[q] += (M.meta[q] - M[q]) * k; }
    matriz();
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(U.M, false, M.mat); gl.uniform1f(U.T, avance()); gl.uniform1f(U.reloj, t/1000);
    gl.uniform1f(U.escala, cv.height / 2 / Math.tan(FOV/2)); gl.uniform1f(U.vivo, M.vivo); gl.uniform1f(U.amp, M.amp);
    const age = M.onda ? (t - M.onda.t)/1000 : -1;
    gl.uniform3f(U.onda, M.onda ? M.onda.x : 0, M.onda ? M.onda.y : 0, age > 3 ? -1 : age);
    gl.uniform4f(U.ondaF, M.ancho*.55, Math.pow(M.ancho*.04, 2), M.ancho*.075, .9);
    gl.uniform2f(U.corr, M.ox, M.oy);
    gl.drawArrays(gl.POINTS, 0, N);
  };
  /* Bucle: se detiene solo cuando no se ve. */
  /* Mueve un tramo de puntos (el agua de un río) sin tocar su transición. */
  const tmp = new Float32Array(3);
  M.correrAgua = (desde, cuantos, fn) => {
    if (avance() < 1) return;
    for (let j = 0; j < cuantos; j++) { fn(j, tmp); P1.set(tmp, (desde+j)*3); P0.set(tmp, (desde+j)*3); }
    for (const [k, a] of [['p0', P0], ['p1', P1]]) { gl.bindBuffer(gl.ARRAY_BUFFER, B[k][2]); gl.bufferSubData(gl.ARRAY_BUFFER, desde*12, a.subarray(desde*3, (desde+cuantos)*3)); }
  };
  M.correr = antes => {
    let visible = true, id = 0;
    const paso = t => { id = 0; if (!cv.isConnected) return; M.medir(); antes && antes(t); M.cuadro(t); if (visible && !document.hidden) id = requestAnimationFrame(paso); };
    const andar = () => { if (!id && visible && !document.hidden) id = requestAnimationFrame(paso); };
    new IntersectionObserver(e => { visible = e[0].isIntersecting; andar(); }).observe(cv);
    document.addEventListener('visibilitychange', andar);
    M.t = performance.now(); M.T0 = M.t; andar();
  };
  /* Arrastrar para girar; toque para onda. En el teléfono, el dedo hacia abajo sigue desplazando la página. */
  M.manos = (el, {mover, tocar, salir} = {}) => {
    el.style.touchAction = 'pan-y';
    let ini = null;
    const rel = e => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    el.addEventListener('pointerdown', e => { ini = [e.clientX, e.clientY, M.dyaw, M.dpitch, false]; });
    el.addEventListener('pointermove', e => {
      if (ini) { const dx = e.clientX - ini[0], dy = e.clientY - ini[1];
        if (Math.abs(dx) + Math.abs(dy) > 6) ini[4] = true;
        if (ini[4]) { M.dyaw = ini[2] + dx/260; if (e.pointerType === 'mouse') M.dpitch = Math.max(-M.pitch, Math.min(1.35 - M.pitch, ini[3] - dy/330)); } }
      if ((!ini || !ini[4]) && mover) mover(...rel(e), e);
    });
    addEventListener('pointerup', () => setTimeout(() => ini = null, 0));
    el.addEventListener('pointercancel', () => ini = null);
    el.addEventListener('pointerleave', () => salir && salir());
    el.addEventListener('click', e => { if (ini && ini[4]) return; tocar && tocar(...rel(e), e); });
  };
  return M;
}

/* ---------- geografía: países como trama de puntos ---------- */
const COS15 = Math.cos(15*Math.PI/180);
const plano = c => [c[0]*COS15, c[1]];
function dentroDe(x, y, anillos) {
  let c = false;
  for (const r of anillos) for (let i = 0, j = r.length-1; i < r.length; j = i++) {
    const [a,b] = r[i], [d,e] = r[j];
    if (b > y !== e > y && x < (d-a)*(y-b)/(e-b) + a) c = !c;
  }
  return c;
}
/* paises: [{i, g: anillos en lon/lat}]. Devuelve la trama hexagonal con su país y el centro de cada uno. */
function tramar(paises, paso, minimo = 12) {
  const rnd = azarDe(11), puntos = [], info = {};
  for (const p of paises) {
    const an = p.g.map(r => r.map(plano)), todos = an.flat();
    const xs = todos.map(c => c[0]), ys = todos.map(c => c[1]);
    const caja = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    const suyos = [];
    const h = paso * .866;
    for (let f = Math.floor(caja[1]/h); f*h <= caja[3]; f++) {
      const y = f*h, des = (f & 1) ? paso/2 : 0;
      for (let k = Math.floor((caja[0]-des)/paso); k*paso + des <= caja[2]; k++) { const x = k*paso + des; if (dentroDe(x, y, an)) suyos.push([x, y]); }
    }
    const grande = an.slice().sort((a,b) => b.length - a.length)[0];
    const gx = grande.map(c => c[0]), gy = grande.map(c => c[1]);
    const centro = suyos.length > 30 ? [suyos.reduce((s,q) => s+q[0], 0)/suyos.length, suyos.reduce((s,q) => s+q[1], 0)/suyos.length]
      : [(Math.min(...gx)+Math.max(...gx))/2, (Math.min(...gy)+Math.max(...gy))/2];
    while (suyos.length < minimo) { const a = rnd()*6.283, r = Math.sqrt(rnd())*paso*1.5; suyos.push([centro[0] + Math.cos(a)*r, centro[1] + Math.sin(a)*r]); }
    info[p.i] = {an, centro, caja, n: suyos.length};
    for (const q of suyos) puntos.push([q[0], q[1], p.i]);
  }
  const xs = puntos.map(q => q[0]), ys = puntos.map(q => q[1]);
  return {puntos, info, paso, caja: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]};
}

/* ---------- guion de escenas: pestañas, recorrido solo y barra de avance ---------- */
function Guion(barra, escenas, ir, {quieto = false} = {}) {
  barra.classList.add('e-tabs');
  barra.innerHTML = '<span role="tablist" aria-label="Escenas" style="display:contents">' + escenas.map(([k, n]) => `<button type="button" role="tab" data-e="${k}">${n}<i></i></button>`).join('') + '</span><button type="button" class="e-solo"></button>';
  const boton = barra.querySelector('.e-solo');
  const G = {actual: '', solo: !quieto, desde: null};
  const rotulo = () => { boton.textContent = G.solo ? '❚❚ Pausar' : '▶ Recorrer'; barra.classList.toggle('solo', G.solo); };
  G.poner = (k, porMano) => { G.actual = k; barra.querySelectorAll('[data-e]').forEach(b => b.setAttribute('aria-selected', b.dataset.e === k)); ir(k); if (porMano) { G.solo = false; rotulo(); } };
  G.tic = t => { if (G.desde === null) G.desde = t; if (!G.solo) return; const i = escenas.findIndex(e => e[0] === G.actual), u = (t - G.desde) / (escenas[i][2] || 6000);
    barra.style.setProperty('--u', Math.min(1, u)); if (u >= 1) { G.desde = t; G.poner(escenas[(i+1) % escenas.length][0]); } };
  barra.querySelectorAll('[data-e]').forEach(b => b.onclick = () => G.poner(b.dataset.e, true));
  boton.onclick = () => { G.solo = !G.solo; G.desde = null; rotulo(); };
  rotulo();
  return G;
}
const ESTILO_ESCENA = `.e-tabs{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.e-tabs button{position:relative;overflow:hidden;background:#00233B;color:#fff;border:1px solid #667B89;border-radius:99px;padding:9px 14px;font:inherit;font-weight:700;font-size:13px;cursor:pointer}
.e-tabs button[aria-selected=true]{background:#8C00E0;border-color:#8C00E0}
.e-tabs .e-solo{background:transparent}
.e-tabs i{position:absolute;left:0;bottom:0;height:3px;width:0;background:#FB6500}
.e-tabs.solo button[aria-selected=true] i{width:calc(var(--u,0)*100%)}
.e-rot{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.e-rot span{position:absolute;left:0;top:0;width:0;height:0;display:flex;align-items:center;justify-content:center;white-space:nowrap;font-size:11px;font-weight:700;color:#F9F9F7;text-shadow:0 0 6px #00121E,0 0 3px #00121E}
.e-rot span.der{justify-content:flex-start}.e-rot span.izq{justify-content:flex-end}.e-rot span.chico{font-size:9.5px;font-weight:500;color:#C6C6C5}`;
/* rótulos que siguen a los puntos */
function Rotulos(caja, M) {
  let lista = [];
  return {poner: l => { lista = l; caja.innerHTML = l.map(e => `<span class="${e.cl || ''}">${e.t}</span>`).join(''); },
    tic: () => { const sp = caja.children; for (let i = 0; i < lista.length && i < sp.length; i++) { const e = lista[i], [x, y] = M.proyectar(e.x, e.y, e.z || 0); sp[i].style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; } }};
}
