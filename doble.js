/* ---------- Entreno doble: dos alumnos a la vez en la misma pantalla ----------
   Cada alumno se entrena en su propia ventana (iframe con index.html?panel=1&a=<alumno>), así cada entreno tiene su estado,
   su cronómetro y su guardado sin mezclarse. Estados: dividido (los dos), uno maximizado (el otro en barra viva abajo)
   y oculto («‹ Panel»: sigues navegando por tu panel con una barra flotante que dice cómo van los dos).
   iPhone: arriba y abajo · iPad/ancho: lado a lado. */
const Doble = (() => {
  const Q = new URLSearchParams(location.search), PANEL = Q.has('panel');
  let st = null;   // { ps: [{ aid, cita, nom, est }], max: -1 | 0 | 1, oculto: false }
  const nomDe = aid => ((S.c?.perfiles || []).find(p => p.id === aid)?.nombre || 'Alumno').split(' ')[0];
  const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const txt = p => { const e = p.est || {}; if (e.fin) return 'Entreno terminado ✓'; if (e.alarma) return '¡Descanso acabado!'; if (e.desc != null) return `Descanso ${fmt(e.desc)}`;
    return e.total ? `Series ${e.hechas || 0}/${e.total}` : e.dia ? 'Elige el día' : 'Cargando…'; };
  const oro = p => !!p.est?.alarma;

  /* ---------- En la ventana principal ---------- */
  function abrir(lista) {
    if (PANEL || !lista?.length) return;
    if (st) cerrar(true);
    st = { ps: lista.slice(0, 2).map(x => ({ aid: x.aid, cita: x.cita || '', nom: nomDe(x.aid), est: {} })), max: -1, oculto: false };
    const raiz = document.createElement('div'); raiz.id = 'doble';
    raiz.innerHTML = `<div class="dbl-top"><button type="button" class="dbl-b" data-dbl="ocultar">‹ Panel coach</button><span class="grow"></span><button type="button" class="dbl-b" data-dbl="cambiar" aria-label="Intercambiar">⇄</button><button type="button" class="dbl-b" data-dbl="cerrar">Terminar doble ✕</button></div>
      <div class="dbl-cu">${st.ps.map((p, i) => `<div class="dbl-p" data-i="${i}"><div class="dbl-h" data-dbl="cab" data-i="${i}"><b>${esc(p.nom)}</b><span class="dbl-e grow"></span><button type="button" class="dbl-b sm" data-dbl="max" data-i="${i}" aria-label="Maximizar">⤢</button></div>
        <iframe title="Entreno de ${esc(p.nom)}" src="index.html?panel=1&a=${encodeURIComponent(p.aid)}&c=${encodeURIComponent(p.cita)}&v=${encodeURIComponent(typeof APP_VER !== 'undefined' ? APP_VER : '')}" allow="autoplay; screen-wake-lock"></iframe></div>`).join('')}</div>`;
    document.body.appendChild(raiz);
    const bar = document.createElement('div'); bar.id = 'doble-bar'; bar.hidden = true; document.body.appendChild(bar);
    document.body.classList.add('doble-on');
    pintar();
  }
  function pintar() {
    const raiz = $('#doble'), bar = $('#doble-bar'); if (!st || !raiz) return;
    raiz.hidden = st.oculto; bar.hidden = !st.oculto;
    const cu = raiz.querySelector('.dbl-cu'); cu.classList.toggle('max', st.max >= 0);
    st.ps.forEach((p, i) => { const el = raiz.querySelector(`.dbl-p[data-i="${i}"]`); if (!el) return;
      const mini = st.max >= 0 && st.max !== i; el.classList.toggle('min', mini); el.style.order = st.orden ? 1 - i : i; if (mini) el.style.order = 5;
      const h = el.querySelector('.dbl-h'); h.classList.toggle('oro', oro(p)); h.querySelector('b').textContent = p.est?.nom || p.nom; h.querySelector('.dbl-e').textContent = txt(p);
      const bt = h.querySelector('[data-dbl="max"]'); bt.textContent = st.max === i ? '⤡' : '⤢'; bt.setAttribute('aria-label', st.max === i ? 'Volver a pantalla dividida' : 'Maximizar'); });
    bar.innerHTML = `${st.ps.map(p => `<span class="dbl-bi${oro(p) ? ' oro' : ''}"><b>${esc(p.est?.nom || p.nom)}</b> · ${esc(txt(p))}</span>`).join('')}<button type="button" class="dbl-bi dbl-vol" data-dbl="volver">Volver a los dos ›</button>`;
  }
  function cerrar(sinPreguntar) {
    if (!st) return;
    if (!sinPreguntar && st.ps.some(p => p.est?.enCurso && !p.est?.fin) && !confirm('Hay un entreno sin terminar. Queda a medias y lo retomas luego desde su ficha. ¿Cerrar la pantalla doble?')) return;
    $('#doble')?.remove(); $('#doble-bar')?.remove(); document.body.classList.remove('doble-on'); st = null;
    if (!sinPreguntar) { toast('Pantalla doble cerrada'); (async () => { try { await cargarCoach(); } catch (e) { } render(); })(); }
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-dbl]'); if (!b || !st) return; e.preventDefault();
    const q = b.dataset.dbl, i = +b.dataset.i;
    if (q === 'ocultar') { st.oculto = true; render(); }
    else if (q === 'volver') st.oculto = false;
    else if (q === 'cerrar') return cerrar();
    else if (q === 'cambiar') { if (st.max >= 0) st.max = 1 - st.max; else st.orden = !st.orden; }
    else if (q === 'max') st.max = st.max === i ? -1 : i;
    else if (q === 'cab') { if (st.max >= 0 && st.max !== i) st.max = i; else return; }
    pintar();
  });
  window.addEventListener('message', e => {
    if (e.origin !== location.origin || !st) return; const m = e.data || {}; if (!m.lofPanel) return;
    const p = st.ps.find(x => x.aid === m.aid); if (!p) return;
    const antes = oro(p); p.est = m; pintar();
    if (!antes && oro(p) && navigator.vibrate) navigator.vibrate([200, 100, 200]);
  });

  /* ---------- Dentro de cada ventana (modo panel) ---------- */
  async function arrancarPanel() {
    document.body.classList.add('panel');
    const aid = Q.get('a'), cita = Q.get('c'), hoy = hoyISO();
    let ini = null; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i), m = /^lof-ini-([0-9a-f-]{36})-(\d+)-(\d{4}-\d{2}-\d{2})$/.exec(k || ''); if (m && m[1] === aid && m[3] >= sumaDias(hoy, -1)) { const t = +localStorage.getItem(k); if (t && (!ini || t > ini.t)) ini = { t, alumnoId: aid, diaId: +m[2], fecha: m[3] }; } } } catch (e) { }
    if (ini) { S.reanudar = ini; await reanudarEntreno(); }
    else await entrenarAhora(aid, { fecha: hoy, presencial: true, presProg: cita ? (+cita || cita) : null });
    render();
    setInterval(informar, 1000); informar();
  }
  function informar() {
    if (!PANEL || parent === window) return;
    let hechas = 0, total = 0; try { if (S.dia && S.sesion) ({ hechas, total } = conteoSeries(S.dia, S.sesion)); } catch (e) { }
    const desc = T.iv && !T.fin ? Math.max(0, Math.round(((T.pausa ? Date.now() + T.pausa : T.end) - Date.now()) / 1000)) : null;
    parent.postMessage({ lofPanel: 1, aid: Q.get('a'), nom: (S.obj?.nombre || '').split(' ')[0] || null, dia: !!S.dia, hechas, total, desc, alarma: !($('#alarma')?.hidden ?? true), enCurso: typeof enCurso === 'function' ? enCurso() : false, fin: !!S._panelFin }, location.origin);
  }
  function terminado(msg) { S._panelFin = !msg; informar(); $('#app').innerHTML = `<div class="card empty stack" style="margin:24px 12px;gap:8px"><b>${msg ? esc(msg) : 'Entreno cerrado ✓'}</b><p class="small muted" style="margin:0">${msg ? '' : 'Si lo guardaste, ya está en su ficha. '}Sigue con el otro alumno o pulsa «Terminar doble».</p><button class="btn ghost" onclick="location.reload()">Volver a abrir su entreno</button></div>`; }

  return { PANEL, abrir, cerrar, activo: () => !!st, arrancarPanel, terminado };
})();
