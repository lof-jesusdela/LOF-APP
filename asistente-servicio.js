/* ---------- Asistente «Programa y pagos» (alta o cambio de programa en 3 preguntas) ----------
   1 ¿Qué contrata? (tus programas de Economía) · 2 ¿Desde cuándo y cómo paga? · 3 Revisa y guarda.
   Lo ya pagado nunca se toca; las cuotas pendientes se sustituyen por las nuevas (opcional). El formulario completo
   de siempre queda en «Ajustes avanzados» (módulos, regalos, descuentos, pago compartido…). */
const AsisSrv = (() => {
  let A = null;   // estado del asistente
  const eur = v => Tarifas.eur(Math.round((+v || 0) * 100) / 100);
  const lista = () => Tarifas.T.filter(t => !t.oculta);
  const pagosDe = aid => (S.c.pagos || []).filter(x => x.alumno_id === aid);

  function abrir(aid) {
    aid = aid || S.ficha?.id; if (!aid) return;
    const s = S.ficha?.id === aid ? (S.ficha.srv || null) : srvDe(aid);
    const pagado = s?.inicio ? pagosDe(aid).filter(x => x.pagado_at && x.vence >= sumaDias(s.inicio, -31)).reduce((a, x) => a + (+x.importe || 0), 0) : 0;
    A = { aid, s, paso: 1, t: s?.tarifa ? Tarifas.de(s.tarifa) : null, ini: s?.inicio || hoyISO(), n: null, otro: '', p0: s?.id ? hoyISO() : (s?.inicio || hoyISO()), desc: s?.id && pagado > 0, pagado, sust: true, q: '' };
    pintar();
  }
  const nom = () => (S.c.perfiles.find(p => p.id === A.aid)?.nombre || '').split(' ')[0];
  const dots = () => `<div style="display:flex;gap:4px;margin-bottom:6px">${[1, 2, 3].map(i => `<i style="flex:1;height:4px;border-radius:2px;background:${i <= A.paso ? '#C9A227' : 'var(--line)'}"></i>`).join('')}</div>`;
  const opcN = t => { const f = t?.fracc?.length; return [...new Set([1, f, 2, 3, 6].filter(x => x && x > 0))].sort((a, b) => a - b); };
  /* Precio total según la forma de pago elegida (o el que escribas en «Otro precio») */
  const totalDe = () => { const t = A.t; if (!t) return 0; const o = numero(A.otro); if (o > 0) return o;
    return (A.n || 1) > 1 && t.fracc ? t.fracc.reduce((a, b) => a + b, 0) : (t.unico ?? t.estandar); };
  const cuotasNuevas = () => { const t = A.t; if (!t) return []; const n = Math.max(1, A.n || 1);
    const tot = Math.max(0, Math.round((totalDe() - (A.desc ? A.pagado : 0)) * 100) / 100); if (!tot) return [];
    const imp = (n > 1 && t.fracc && t.fracc.length === n && !(numero(A.otro) > 0) && !A.desc) ? t.fracc.slice() : Tarifas.reparte(tot, n);
    return imp.map((v, i) => ({ concepto: n > 1 ? `${t.nombre} · cuota ${i + 1}/${n}` : `${t.nombre} · pago único`, importe: v, vence: sumaMeses(A.p0, i) })); };

  function pintar() {
    const t = A.t, s = A.s, cab = `${dots()}<span class="small muted">${A.paso} de 3 · ${esc(nom())}${s?.producto ? ` · ahora: ${esc(s.producto)}` : ''}</span>`;
    let h = '';
    if (A.paso === 1) {
      const q = norm(A.q || ''), L = lista().filter(x => !q || norm(x.nombre).includes(q)), grupos = [...new Set(L.map(x => x.grupo))];
      h = `${cab}<h2 style="margin:4px 0 8px">¿Qué contrata?</h2><input type="search" id="as-q" placeholder="Buscar programa" value="${esc(A.q || '')}">
        <div class="stack" style="gap:10px;margin-top:8px">${grupos.map(g => `<div class="stack" style="gap:6px"><span class="eyebrow">${esc(g)}</span>${L.filter(x => x.grupo === g).map(x => `<button type="button" class="as-op${t?.id === x.id ? ' on' : ''}" data-as-t="${esc(x.id)}"><span class="grow">${esc(x.nombre)}</span><b>${eur(x.estandar)}</b></button>`).join('')}</div>`).join('') || '<span class="small muted">Ningún programa con ese nombre. Créalo en Negocio → Economía → Programas.</span>'}</div>
        <button type="button" class="linkbtn small" data-as="avanzado" style="margin-top:10px">Ajustes avanzados (tarifa a mano, módulos, regalos…) ›</button>`;
    } else if (A.paso === 2) {
      const ns = opcN(t), v = t.srv || {};
      h = `${cab}<h2 style="margin:4px 0 4px">¿Desde cuándo?</h2>
        <div class="chips"><button type="button" data-as-ini="${hoyISO()}" aria-pressed="${A.ini === hoyISO()}">Hoy</button>${s?.inicio && s.inicio !== hoyISO() ? `<button type="button" data-as-ini="${s.inicio}" aria-pressed="${A.ini === s.inicio}">${esc(fCorta(s.inicio))} · su inicio</button>` : ''}<label class="as-fecha">Otra <input type="date" id="as-ini" value="${A.ini}"></label></div>
        <span class="small muted">${v.bono || (!v.meses && v.sesiones) ? `Termina al gastar sus ${v.sesiones || ''} sesiones (las hechas desde esa fecha cuentan).` : v.meses ? `Dura ${v.meses} meses: termina sola el ${esc(fCorta(sumaMeses(A.ini, v.meses)))}.` : ''}</span>
        <h2 style="margin:14px 0 4px">¿Cómo paga?</h2>
        <div class="chips">${ns.map(n => `<button type="button" data-as-n="${n}" aria-pressed="${(A.n || 1) === n}">${n === 1 ? 'Pago único' : n + ' cuotas'}</button>`).join('')}</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px"><label class="f">Precio total<input type="text" inputmode="decimal" id="as-otro" placeholder="${eur(totalDe())}" value="${esc(A.otro)}"></label><label class="f">Primer pago<input type="date" id="as-p0" value="${A.p0}"></label></div>
        <span class="small muted">Vacío = precio de la tarifa (${eur((A.n || 1) > 1 && t.fracc ? t.fracc.reduce((a, b) => a + b, 0) : (t.unico ?? t.estandar))}). Escribe otro si lo habéis pactado.</span>
        ${A.pagado > 0 ? `<label class="row small" style="gap:8px;margin-top:6px;align-items:flex-start"><input type="checkbox" id="as-desc" ${A.desc ? 'checked' : ''} style="width:20px;height:20px;flex:none"><span>Descontar lo que ya ha pagado en este proceso (<b>${eur(A.pagado)}</b>)</span></label>` : ''}
        <div class="row" style="gap:8px;margin-top:12px"><button type="button" class="btn ghost" data-as="atras">‹ Atrás</button><button type="button" class="btn grow" data-as="sig">Siguiente</button></div>`;
    } else {
      const P = pagosDe(A.aid), pag = P.filter(x => x.pagado_at), pend = P.filter(x => !x.pagado_at), nv = cuotasNuevas(), v = t.srv || {};
      const ln = (izq, der, c = '') => `<div class="row small" style="padding:6px 0;border-top:1px solid var(--line)${c}"><span class="grow">${izq}</span><b>${der}</b></div>`;
      h = `${cab}<h2 style="margin:4px 0 8px">Así queda</h2>
        ${ln(`<b>${esc(t.nombre)}</b> · desde ${esc(fCorta(A.ini))}`, v.sesiones ? `${v.sesiones} sesiones` : v.meses ? `${v.meses} meses` : '')}
        ${pag.map(x => ln(`<span style="color:var(--ok)">✓ ${esc(x.concepto || 'Cuota')} · ${esc(fCorta(x.vence))}</span>`, `<span style="color:var(--ok)">${eur(x.importe)} se queda</span>`)).join('')}
        ${pend.map(x => ln(`<span style="${A.sust ? 'text-decoration:line-through;color:var(--bad)' : ''}">${esc(x.concepto || 'Cuota')} · ${esc(fCorta(x.vence))}</span>`, `<span style="${A.sust ? 'text-decoration:line-through;color:var(--bad)' : ''}">${eur(x.importe)}</span>`)).join('')}
        ${nv.map(x => ln(`<span style="color:var(--blue-text)">＋ ${esc(x.concepto)} · ${esc(fCorta(x.vence))}</span>`, `<span style="color:var(--blue-text)">${eur(x.importe)}</span>`)).join('') || ln('<span class="muted">No hay cuotas nuevas que crear</span>', '')}
        ${pend.length ? `<label class="row small" style="gap:8px;margin-top:8px"><input type="checkbox" id="as-sust" ${A.sust ? 'checked' : ''} style="width:20px;height:20px;flex:none"><span>Sustituir sus ${pend.length} cuota${pend.length === 1 ? '' : 's'} pendiente${pend.length === 1 ? '' : 's'} por las nuevas</span></label>` : ''}
        <p class="small muted" style="margin:6px 0 0">Lo pagado nunca se toca. Cada cuota se puede retocar luego con ✎.</p>
        <div class="row" style="gap:8px;margin-top:12px"><button type="button" class="btn ghost" data-as="atras">‹ Atrás</button><button type="button" class="btn grow" data-as="guardar">Guardar</button></div>`;
    }
    abrirSheet(`<div class="stack" id="as-srv" style="gap:6px">${h}</div>`);
    enganchar();
  }
  function enganchar() {
    const r = $('#as-srv'); if (!r) return;
    $('#as-q')?.addEventListener('input', e => { A.q = e.target.value; const pos = e.target.selectionStart; pintar(); const q = $('#as-q'); if (q) { q.focus(); try { q.setSelectionRange(pos, pos); } catch (x) { } } });
    $('#as-ini')?.addEventListener('change', e => { if (e.target.value) { A.ini = e.target.value; if (!A.s?.id) A.p0 = A.ini; pintar(); } });
    $('#as-otro')?.addEventListener('input', e => { A.otro = e.target.value; });
    $('#as-p0')?.addEventListener('change', e => { if (e.target.value) A.p0 = e.target.value; });
    $('#as-desc')?.addEventListener('change', e => { A.desc = e.target.checked; });
    $('#as-sust')?.addEventListener('change', e => { A.sust = e.target.checked; pintar(); });
    r.addEventListener('click', async e => {
      const b = e.target.closest('[data-as-t],[data-as-ini],[data-as-n],[data-as]'); if (!b) return; e.preventDefault();
      if (b.dataset.asT) { A.t = Tarifas.de(b.dataset.asT); A.n = A.n && opcN(A.t).includes(A.n) ? A.n : 1; A.paso = 2; return pintar(); }
      if (b.dataset.asIni) { A.ini = b.dataset.asIni; if (!A.s?.id) A.p0 = A.ini; return pintar(); }
      if (b.dataset.asN) { A.n = +b.dataset.asN; return pintar(); }
      const k = b.dataset.as;
      if (k === 'avanzado') { cerrarSheet(); return formServicio(); }
      if (k === 'atras') { A.paso = Math.max(1, A.paso - 1); return pintar(); }
      if (k === 'sig') { A.otro = $('#as-otro')?.value || ''; A.p0 = $('#as-p0')?.value || A.p0; A.desc = !!$('#as-desc')?.checked; A.paso = 3; return pintar(); }
      if (k === 'guardar') { b.disabled = true; b.textContent = 'Guardando…'; try { await guardar(); } catch (err) { b.disabled = false; b.textContent = 'Guardar'; fallo(err); } }
    });
  }
  async function guardar() {
    const t = A.t, v = t.srv || {}, s = A.s, aid = A.aid, bono = !!v.bono || (!v.meses && !!v.sesiones);
    const row = { alumno_id: aid, producto: t.nombre, tarifa: t.id, inicio: A.ini, activo: true, modalidad: v.modalidad || null, meses: bono ? null : (v.meses || null), pt_frecuencia: v.frec || null, seguimiento: !!v.seg,
      duracion_semanas: v.meses && !bono ? (Tarifas.mesesSem[v.meses] || semanasDeMeses(v.meses)) : null, sesiones_incluidas: v.sesiones || null,
      modulo_entreno: !!v.ent || !!s?.modulo_entreno, modulo_nutricion: !!v.ali || !!s?.modulo_nutricion, modulo_presencial: v.modalidad !== 'online',
      valoracion_inicial: v.modalidad === 'online' ? false : !!v.vi, valoracion_final: v.modalidad === 'online' ? false : !!v.vf, forma_pago: (A.n || 1) > 1 ? 'fracc' : 'unico', fin_manual: null };
    if (v.oposicion && !s?.oposicion) row.oposicion = 'policia_nacional';
    if (v.futbol) row.modulo_futbol = true;
    if (s?.estado === 'terminado') Object.assign(row, { estado: 'activo', estado_desde: null, estado_hasta: null });
    /* Programa nuevo (otra fecha de inicio): el anterior pasa a su historial */
    if (s?.id && s.producto && s.tarifa !== t.id && A.ini > (s.inicio || '')) { const h = Array.isArray(s.historial) ? s.historial : [];
      row.historial = [...h, { linea: Tarifas.de(s.tarifa)?.linea || null, tarifa: s.tarifa || null, producto: s.producto, desde: s.inicio || A.ini, hasta: sumaDias(A.ini, -1), sesiones: s.sesiones_incluidas || 0 }]; }
    const ir = r => s?.id ? sb.from('servicios').update(r).eq('id', s.id) : sb.from('servicios').insert(r);
    let { error } = await ir(row);
    for (const col of ['historial', 'tarifa', 'forma_pago', 'fin_manual', 'estado_desde', 'estado_hasta', 'estado', 'valoracion_final', 'valoracion_inicial', 'seguimiento', 'pt_frecuencia'])
      if (error && new RegExp(col).test(error.message || '')) { delete row[col]; if (col === 'estado') { delete row.estado_desde; delete row.estado_hasta; } ({ error } = await ir(row)); }
    if (error) throw error;
    const pf = S.c.perfiles.find(p => p.id === aid); if (pf && (pf.activo === false || pf.acceso_pausado)) await sb.from('perfiles').update({ activo: true, acceso_pausado: false }).eq('id', aid);
    /* Pagos: pendientes fuera (si lo has marcado) y cuotas nuevas dentro; lo pagado no se toca */
    if (A.sust) { const ids = pagosDe(aid).filter(x => !x.pagado_at).map(x => x.id); if (ids.length) { const rd = await sb.from('pagos').delete().in('id', ids).is('pagado_at', null); if (rd.error) toast('No he podido quitar las cuotas pendientes antiguas: revísalas'); } }
    const nv = cuotasNuevas();
    if (nv.length) { const filas = nv.map(c => ({ ...c, concepto: conceptoDe(aid, c.concepto), alumno_id: pagadorDe(aid), tarifa: t.id }));
      let r = await sb.from('pagos').insert(filas); if (r.error && /tarifa/.test(r.error.message || '')) r = await sb.from('pagos').insert(filas.map(({ tarifa, ...x }) => x));
      if (r.error) toast('Programa guardado, pero las cuotas no: ' + (r.error.message || '')); }
    cerrarSheet(); toast(`Guardado: ${t.nombre}${nv.length ? ` · ${nv.length} cuota${nv.length === 1 ? '' : 's'}` : ''}`);
    await cargarCoach(); await abrirFicha(aid);
  }
  return { abrir };
})();
