/* De la Guía FUSK (pieza común): la IA propia y la memoria en el equipo. Copiado de guia-fusk.js; no editar acá. */
window.GuiaFUSKIA = ({ejemplos, modelo = 'Xenova/multilingual-e5-small', biblioteca = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.4.0/dist/transformers.min.js'}) => {
  let sacar = null, casos = null, cargando = null;
  const leer = () => { try { return localStorage.getItem('gf-ia'); } catch { return null; } };
  const dejar = v => { try { localStorage.setItem('gf-ia', v); } catch { /* sin almacenamiento, se pregunta cada vez */ } };
  const limpio = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[¿?¡!.,;:]/g, ' ').replace(/\s+/g, ' ').trim();
  const vector = async t => (await sacar('query: ' + limpio(t), {pooling: 'mean', normalize: true})).data;
  /* deja que la pantalla respire mientras la IA se prepara (no usa temporizadores: en segundo plano se frenan) */
  const respirar = () => new Promise(listo => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); listo(); }; c.port2.postMessage(0); });
  let corte = null;
  async function cargar(avance, senal) {
    /* si la carga se corta (se cerró la pestaña o faltó memoria) queda la marca: se reintenta una vez y no más */
    dejar(leer() === 'cargando' ? 'cargando2' : 'cargando');
    try {
      const {pipeline, env} = await import(biblioteca);
      env.allowLocalModels = false;
      env.fetch = (u, o) => fetch(u, {...o, signal: senal});          /* así "Apagar" corta la descarga en el momento */
      const listo = await pipeline('feature-extraction', modelo, {dtype: 'int8', device: 'wasm',
        progress_callback: p => { if (!senal.aborted && p.status === 'progress' && /\.onnx$/.test(p.file)) avance?.(Math.round(p.progress)); }});
      if (senal.aborted) return;
      sacar = listo;
      const listos = [];
      for (const [k, l] of Object.entries(ejemplos)) for (const e of l) { const v = await vector(e); if (senal.aborted) return; listos.push({k, v}); await respirar(); }
      casos = listos; dejar('si');
    } catch (e) { if (senal.aborted) return; sacar = casos = null; dejar('fallo'); throw e; }     /* apagarla no es una falla */
  }
  return {
    puede: () => typeof WebAssembly === 'object' && (navigator.deviceMemory || 8) >= 4,
    lista: () => !!casos,
    antes: leer,
    encender: avance => {
      if (!cargando) { corte = new AbortController(); const esta = cargar(avance, corte.signal).finally(() => { if (cargando === esta) cargando = null; }); cargando = esta; }
      return cargando;
    },
    apagar: () => { corte?.abort(); cargando = sacar = casos = null; dejar('no'); },
    /* sola, salvo que la hayan apagado, que ya haya fallado o que el equipo pida ahorrar datos */
    sola() { const a = leer(); return this.puede() && !casos && (a === 'si' || ((a === null || a === 'cargando') && !navigator.connection?.saveData)); },
    /* los temas, del más parecido al menos parecido */
    async ordenar(texto) {
      const q = await vector(texto), mejor = {};
      for (const c of casos) { let s = 0; for (let i = 0; i < q.length; i++) s += q[i] * c.v[i]; if (s > (mejor[c.k] ?? -1)) mejor[c.k] = s; }
      return Object.entries(mejor).filter(([k]) => k !== 'otro').map(([k, puntos]) => ({k, puntos})).sort((a, b) => b.puntos - a.puntos);
    }
  };
};
window.GuiaFUSKMemoria = nombre => {
  const CLAVE = 'gf-mem:' + nombre;
  let memoria = [];
  try { memoria = (JSON.parse(localStorage.getItem(CLAVE)) || []).filter(x => x && x.t && x.k).slice(0, 80); } catch { /* sin almacenamiento, dura la visita */ }
  const VACIAS = new Set('el la los las un una unos unas de del en al a y o que por para con me mi se lo le su sus'.split(' '));
  const palabras = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(p => p && !VACIAS.has(p));
  const casi = (a, b) => {
    if (a === b) return true;
    if (a.length < 4 || b.length < 4 || Math.abs(a.length - b.length) > 1) return false;
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    return a.slice(i + 1) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || a.slice(i) === b.slice(i + 1);
  };
  const mismo = (a, b) => {
    const x = palabras(a), libres = palabras(b);
    return !!x.length && x.length === libres.length && x.every(p => { const i = libres.findIndex(q => casi(p, q)); if (i < 0) return false; libres.splice(i, 1); return true; });
  };
  function anotar(t, k) {          /* sin clave: olvida lo aprendido para ese pedido */
    memoria = memoria.filter(x => !mismo(x.t, t));
    if (k) memoria.unshift({t: t.slice(0, 200), k});
    memoria = memoria.slice(0, 80);
    try { localStorage.setItem(CLAVE, JSON.stringify(memoria)); } catch { /* idem */ }
  }
  const recordado = t => memoria.find(x => mismo(x.t, t))?.k || null;

  return {anotar, recordado};
};
