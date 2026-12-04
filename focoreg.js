/* ---------- Foco tipo «Registro de momentos» ----------
   Cada vez que le pasa (gula, hambre emocional, picoteo…) el alumno apunta la hora, una foto o lo que pasó
   y dos respuestas de un toque. El día cuenta como cumplido si apunta algo o marca «Hoy no he tenido ninguno».
   Las fotos van al bucket privado «progreso» dentro de su carpeta (<alumno>/foco/…). Tabla: foco_registros (Bloque 124). */
const FocoReg = (() => {
  const AVISO = 'Falta ejecutar el Bloque 124 en Supabase.';
  const DEF = { p1: { t: 'Qué fue', ops: ['Hambre emocional', 'Gula', 'Hambre real'] }, p2: { t: 'Cómo lo resolviste', ops: ['Lo sustituí', 'Lo aguanté', 'Me lo comí'] } };
  const cfg = f => ({ p1: f && 'p1' in f ? f.p1 : DEF.p1, p2: f && 'p2' in f ? f.p2 : DEF.p2 });
  const FRANJAS = [['Mañana', 6, 12], ['Mediodía', 12, 16], ['Tarde', 16, 20], ['Noche', 20, 30]];
  const franja = h => { const m = /^(\d{1,2})/.exec(h || ''); if (!m) return null; let x = +m[1]; if (x < 6) x += 24; return FRANJAS.findIndex(([, a, b]) => x >= a && x < b); };
  const ahoraHM = () => { const n = new Date(); return String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0'); };
  const ord = l => l.slice().sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')));

  /* Fotos: URL firmada (6 h), se piden una vez y se repinta */
  const URLS = {};
  async function firmar(rutas) {
    const faltan = [...new Set(rutas || [])].filter(r => r && !(r in URLS)); if (!faltan.length) return;
    faltan.forEach(p => { URLS[p] = null; });
    const r = await sb.storage.from('progreso').createSignedUrls(faltan, 6 * 3600);
    (r.data || []).forEach(x => { if (x.signedUrl) URLS[x.path] = x.signedUrl; });
    render();
  }
  const mini = (x, tam = 40) => { if (x.foto && !(x.foto in URLS)) setTimeout(() => firmar([x.foto]), 0);
    return x.foto && URLS[x.foto] ? `<img src="${esc(URLS[x.foto])}" alt="" style="width:${tam}px;height:${tam}px;border-radius:8px;object-fit:cover;flex:none">`
      : `<span style="width:${tam}px;height:${tam}px;border-radius:8px;background:rgba(127,127,127,.18);display:flex;align-items:center;justify-content:center;flex:none">${x.foto ? '📷' : '📝'}</span>`; };

  /* ---------- Coach: configurar las dos preguntas al poner el foco ---------- */
  function campos(f0, px) {
    const c = cfg(f0?.tipo === 'registro' ? f0 : null), q = (n, p) => `<div style="display:grid;grid-template-columns:1fr 2fr;gap:8px"><label class="f">Pregunta ${n}<input type="text" id="${px}-q${n}" value="${esc(p.t || '')}" placeholder="${n === 1 ? 'Qué fue' : 'Cómo lo resolviste'}"></label><label class="f">Respuestas (separadas por comas)<input type="text" id="${px}-o${n}" value="${esc((p.ops || []).join(', '))}"></label></div>`;
    return `<div id="${px}-reg" class="stack" style="gap:8px" hidden><span class="small muted">Cada vez que le pase apuntará la hora, una foto o lo que pasó y estas dos respuestas de un toque. Deja una pregunta vacía si no la quieres.</span>${q(1, c.p1)}${q(2, c.p2)}</div>`;
  }
  function leer(px) {
    const q = n => { const t = ($(`#${px}-q${n}`)?.value || '').trim(), ops = ($(`#${px}-o${n}`)?.value || '').split(',').map(s => s.trim()).filter(Boolean); return t && ops.length ? { t, ops } : { t: '', ops: [] }; };
    return { p1: q(1), p2: q(2) };
  }
  const ayuda = 'Lo verá arriba en Hoy con «＋ Apuntar un momento». Cada día cuenta si apunta alguno o marca «Hoy no he tenido ninguno».';

  /* ---------- Alumno ---------- */
  const deDia = f => ord((S.d?.focoReg || []).filter(x => x.fecha === f));
  /* Dentro de la tarjeta dorada de «Tu foco» (fondo oscuro) */
  function vAlumno(fo, e) {
    if (e.acabado) return '';
    const hoy = hoyISO(), L = deDia(hoy), r = (S.d?.diario || []).find(x => x.fecha === hoy), nada = !L.length && r?.foco_ok === true;
    const lista = L.map(x => `<button type="button" class="fr-it" data-act="focoRegVer" data-id="${x.id}"><b class="fr-h">${esc(String(x.hora || '').slice(0, 5) || '—')}</b>${mini(x)}<span class="grow" style="min-width:0;text-align:left"><span style="display:block">${esc(x.texto || (x.foto ? 'Foto' : ''))}</span>${x.que || x.como ? `<small style="color:#C9D2E6">${esc([x.que, x.como].filter(Boolean).join(' · '))}</small>` : ''}</span></button>`).join('');
    return `<div class="stack" style="gap:6px;margin-top:10px">${lista}
      <button class="btn full foco-btn" data-act="focoRegNuevo">＋ Apuntar un momento</button>
      ${L.length ? '' : nada ? '<button type="button" class="fr-nada on" data-act="focoHecho" data-v="0">Hoy no he tenido ninguno ✓</button>' : '<button type="button" class="fr-nada" data-act="focoHecho" data-v="1">Hoy no he tenido ninguno</button>'}</div>`;
  }
  function formNuevo() {
    const fo = S.d?.servicio?.foco; if (fo?.tipo !== 'registro') return;
    const c = cfg(fo), hoy = hoyISO(), sel = { que: null, como: null };
    const chips = (k, p) => p?.t && p.ops?.length ? `<span class="small"><b>${esc(p.t)}</b></span><div class="chips" data-q="${k}">${p.ops.map(o => `<button type="button" data-o="${esc(o)}" aria-pressed="false">${esc(o)}</button>`).join('')}</div>` : '';
    abrirSheet(`<form class="stack" id="f-fr"><h2 style="margin:0">${esc(fo.texto || 'Apunta el momento')}</h2>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><label class="f">Día<select id="fr-d"><option value="${hoy}">Hoy</option><option value="${sumaDias(hoy, -1)}">Ayer</option></select></label><label class="f">Hora<input type="time" id="fr-h" value="${ahoraHM()}"></label></div>
      <label class="btn ghost full" style="cursor:pointer" id="fr-fl">📷 Hacer o elegir foto<input type="file" id="fr-f" accept="image/*" hidden></label><div id="fr-pv"></div>
      <label class="f">Qué pasó<textarea id="fr-t" rows="2" placeholder="Ej. galletas viendo la tele después de cenar"></textarea></label>
      ${chips('que', c.p1)}${chips('como', c.p2)}
      <p class="small" id="fr-err" style="color:var(--bad);margin:0"></p>
      <button class="btn full" type="submit">Guardar</button></form>`);
    const fm = $('#f-fr');
    fm.addEventListener('click', ev => { const b = ev.target.closest('[data-o]'); if (!b) return; ev.preventDefault(); const k = b.closest('[data-q]').dataset.q; sel[k] = sel[k] === b.dataset.o ? null : b.dataset.o;
      b.parentNode.querySelectorAll('[data-o]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.o === sel[k]))); });
    $('#fr-f').addEventListener('change', e => { const fl = e.target.files?.[0]; $('#fr-pv').innerHTML = fl ? `<img src="${URL.createObjectURL(fl)}" alt="" style="max-width:100%;max-height:200px;border-radius:12px">` : ''; $('#fr-fl').firstChild.textContent = fl ? '📷 Cambiar foto' : '📷 Hacer o elegir foto'; });
    fm.addEventListener('submit', async e => {
      e.preventDefault(); const bt = fm.querySelector('[type=submit]'); if (bt.disabled) return;
      const fl = $('#fr-f').files?.[0], tx = $('#fr-t').value.trim(); if (!fl && !tx) return $('#fr-err').textContent = 'Pon una foto o escribe qué pasó.';
      bt.disabled = true; bt.textContent = 'Guardando…';
      const uid = S.d?.uid || S.user.id, row = { alumno_id: uid, fecha: $('#fr-d').value || hoy, hora: $('#fr-h').value || null, texto: tx || null, que: sel.que, como: sel.como };
      try {
        if (fl) { const blob = await reducirImagen(fl, 1280), ruta = `${uid}/foco/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}.jpg`;
          const up = await sb.storage.from('progreso').upload(ruta, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error; row.foto = ruta; }
        const { data, error } = await sb.from('foco_registros').insert(row).select().single(); if (error) throw error;
        S.d.focoReg = [...(S.d.focoReg || []), data];
        cerrarSheet(); toast('Apuntado. Mirarlo de frente ya es avanzar 💪'); render();
      } catch (err) { bt.disabled = false; bt.textContent = 'Guardar'; fallo(err, /foco_registros|relation|policy|row-level/i.test(err?.message || '') ? AVISO : 'No se ha podido guardar. Revisa la conexión.'); }
    });
  }
  function ver(id) {
    const x = (S.d?.focoReg || []).find(z => String(z.id) === String(id)); if (!x) return;
    abrirSheet(`<div class="stack"><h2 style="margin:0">${esc(String(x.hora || '').slice(0, 5))} · ${esc(fCorta(x.fecha))}</h2>
      ${x.foto ? (URLS[x.foto] ? `<img src="${esc(URLS[x.foto])}" alt="" style="max-width:100%;border-radius:12px">` : '<p class="small muted">Cargando la foto…</p>') : ''}
      ${x.texto ? `<p style="margin:0">${esc(x.texto)}</p>` : ''}${x.que || x.como ? `<p class="small muted" style="margin:0">${esc([x.que, x.como].filter(Boolean).join(' · '))}</p>` : ''}
      <button class="btn ghost full" id="fr-del" style="color:var(--bad)">Borrar este momento</button><button class="btn ghost full" data-act="cerrarSheet">Cerrar</button></div>`);
    $('#fr-del').addEventListener('click', async () => { if (!confirm('¿Borrar este momento?')) return;
      const { error } = await sb.from('foco_registros').delete().eq('id', x.id); if (error) return fallo(error);
      if (x.foto) sb.storage.from('progreso').remove([x.foto]).then(() => { }, () => { });
      S.d.focoReg = (S.d.focoReg || []).filter(z => z.id !== x.id); cerrarSheet(); toast('Borrado'); render(); });
  }

  /* ---------- Coach: lo que ha apuntado (en su ficha, debajo de la tarjeta del foco) ---------- */
  async function cargarFicha(f) {
    const r = await sb.from('foco_registros').select('*').eq('alumno_id', f.id).gte('fecha', sumaDias(hoyISO(), -60)).order('fecha', { ascending: false });
    f.focoReg = r.error ? [] : (r.data || []); f.focoRegErr = !!r.error; render();
  }
  function vCoach(aid, fo) {
    const f = S.ficha; if (!f || f.id !== aid) return '';
    if (f.focoReg === undefined) { f.focoReg = null; setTimeout(() => cargarFicha(f), 0); }
    if (!f.focoReg) return f.focoRegErr ? `<div class="aprox small">${AVISO}</div>` : '';
    const hoy = hoyISO(), N = +fo.dias || 0, ini = N ? (fo.desde || hoy) : sumaDias(hoy, -6), fin = N ? sumaDias(ini, N - 1) : hoy, hasta = fin < hoy ? fin : hoy;
    const L = ord(f.focoReg.filter(x => x.fecha >= ini && x.fecha <= hasta)), diasCon = new Set(L.map(x => x.fecha)).size, nDias = Math.max(1, Math.round((fecha(hasta) - fecha(ini)) / 864e5) + 1);
    const c = cfg(fo), cuenta = k => { const m = {}; L.forEach(x => { if (x[k]) m[x[k]] = (m[x[k]] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
    const fr = FRANJAS.map(() => 0); L.forEach(x => { const i = franja(x.hora); if (i != null && i >= 0) fr[i]++; }); const mx = Math.max(1, ...fr), top = fr.indexOf(Math.max(...fr));
    const barras = `<div class="fr-bar">${fr.map(v => `<div style="height:${Math.round(v / mx * 100)}%"><span>${v || ''}</span></div>`).join('')}</div><div class="fr-lb">${FRANJAS.map(([t]) => `<span>${t}</span>`).join('')}</div>`;
    const res = (p, k) => p?.t ? (() => { const l = cuenta(k); return l.length ? `<div class="small"><b>${esc(p.t)}:</b> ${l.map(([o, n]) => `${esc(o)} ${n}`).join(' · ')}</div>` : ''; })() : '';
    const ult = L.slice().reverse().slice(0, 12).map(x => `<div class="row" style="gap:10px;align-items:flex-start;padding:6px 0;border-top:1px solid var(--line)">${mini(x, 48)}<div class="grow" style="min-width:0"><div class="small"><b>${esc(fCorta(x.fecha))} · ${esc(String(x.hora || '').slice(0, 5))}</b>${x.que || x.como ? ` <span class="muted">${esc([x.que, x.como].filter(Boolean).join(' · '))}</span>` : ''}</div>${x.texto ? `<div class="small">${esc(x.texto)}</div>` : ''}${x.foto && URLS[x.foto] ? `<a class="small" href="${esc(URLS[x.foto])}" target="_blank" rel="noopener">Ver foto ›</a>` : ''}</div></div>`).join('');
    return `<section class="section"><div class="card stack" style="gap:8px"><div class="row" style="align-items:baseline;gap:8px;flex-wrap:wrap"><b class="grow">📝 ${esc(fo.texto || 'Registro')} · ${L.length} ${L.length === 1 ? 'momento' : 'momentos'}</b><span class="small muted">${N ? `del ${esc(fCorta(ini))}` : 'últimos 7 días'}</span></div>
      <span class="small muted">${diasCon} de ${nDias} días con algo apuntado${L.length && fr[top] ? ` · más a menudo por la ${FRANJAS[top][0].toLowerCase()}` : ''}</span>
      ${L.length ? barras + res(c.p1, 'que') + res(c.p2, 'como') + ult : '<span class="small muted">Aún no ha apuntado ningún momento.</span>'}</div></section>`;
  }

  return { DEF, cfg, campos, leer, ayuda, vAlumno, formNuevo, ver, vCoach, deDia };
})();
