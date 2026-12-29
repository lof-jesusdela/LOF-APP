/* Piloto «seguimiento simplificado» (Jesús, 15 dic 2026)
   Objetivo: menos registro para el alumno y menos tiempo del coach interpretándolo, sin perder cercanía.
   Solo para los alumnos del piloto (interruptor en su ficha → avisos_alumno.piloto). Por defecto: futbolistas,
   online, Adri Alonso, Inés y Jorge López. Apagarlo devuelve todo a como estaba: no se borra ni se cambia ningún dato.
   - Acuerdo activo: prioridad, dato mínimo, fuente, frecuencia, fecha de revisión y (si hace falta) registro extra con
     para qué decisión sirve y cuándo acaba. Se guarda en avisos_alumno.acuerdo; si no lo has escrito, se propone uno
     con lo que ya hay (prioridad de la última revisión, foco, próxima revisión). No se infiere nada psicológico.
   - Hoy del alumno: prioridad, siguiente acción y última respuesta de Jesús; «Entrené fuera de la app» y «Necesito ayuda».
   - Cola del coach: Necesita respuesta / Revisión programada / Sin información, con evidencia fechada. Un registro
     opcional vacío no crea tarea; dos revisiones semanales seguidas sin enviar → una conversación de ajuste (una sola);
     una petición de ayuda entra al momento. Se cierran solo cuando de verdad se responde (no al abrir la ficha). */
'use strict';
const Seg = (() => {
  const NOMBRES = /^(adri(?:[aá]n)?\s+alonso|in[eé]s(\s+bravo)?|jorge\s+l[oó]pez)\b/i;
  /* ---------- Lógica pura (se prueba sin la app) ---------- */
  const L = {
    piloto(srv, perfil, modalidad) {
      if (!srv || srv.modulo_futbol) return false;   /* futbolistas fuera: su seguimiento ya son los check-ins diario, post-partido y cierre de semana; sin acuerdo de adherencia */
      const v = (srv.avisos_alumno || {}).piloto; if (v === true || v === false) return v;
      return modalidad === 'online' || NOMBRES.test(perfil?.nombre || '');
    },
    /* Siguiente acción del alumno: lo que más le sirve ahora, una sola */
    siguiente({ respuestaSinLeer, revisionPendiente, entrenoHoy, entrenoHecho, descanso }) {
      if (respuestaSinLeer) return { k: 'leer', txt: 'Lee la respuesta de Jesús', btn: 'Leer respuesta' };
      if (revisionPendiente) return { k: 'revision', txt: 'Envía tu revisión de la semana', btn: 'Enviar revisión' };
      if (entrenoHoy && !entrenoHecho) return { k: 'entreno', txt: `Hoy toca: ${entrenoHoy}`, btn: 'Abrir entreno' };
      if (entrenoHoy && entrenoHecho) return { k: 'hecho', txt: 'Entreno de hoy hecho ✓', btn: '' };
      return { k: 'descanso', txt: descanso ? 'Hoy toca descanso' : 'Hoy no tienes nada pendiente', btn: '' };
    },
    /* Estado de un día: nunca un 0 inventado */
    estadoDia({ fecha, hoy, previsto, descanso, sesion }) {
      if (sesion) return sesion.autodeclarada ? 'autodeclarado' : 'hecho';
      if (fecha > hoy) return previsto ? 'previsto' : descanso ? 'descanso' : 'sin_dato';
      if (descanso) return 'descanso';
      if (previsto) return fecha === hoy ? 'previsto' : 'no_realizado';
      return 'sin_dato';
    },
    /* Indicador con periodo, cobertura y procedencia (sin ceros por días sin dato) */
    indicador(valores, { dias, fuente, unidad = '', media = true }) {
      const ok = valores.filter(v => v != null && v !== '' && !Number.isNaN(+v)).map(Number);
      if (!ok.length) return { txt: 'Sin dato', cob: `0 de ${dias} días con dato`, fuente, vacio: true };
      const v = media ? Math.round(ok.reduce((a, b) => a + b, 0) / ok.length) : ok[ok.length - 1];
      return { txt: `${v.toLocaleString('es-ES')}${unidad}`, cob: `${ok.length} de ${dias} días con dato`, fuente, vacio: false };
    },
    /* Semanas (lunes) en que tocaba enviar la revisión semanal y no se envió: las dos últimas cerradas */
    revisionesOmitidas({ checkins, hoy, desde, lunesDe, sumaDias, pausado }) {
      if (pausado) return [];
      const l0 = lunesDe(hoy), sem = [sumaDias(l0, -14), sumaDias(l0, -7)].filter(l => !desde || l >= lunesDe(desde));
      return sem.filter(l => !checkins.some(c => c.semana_inicio === l));
    },
    /* Clasificación de un asunto de la cola */
    grupo(tipo) { return ['ayuda', 'chat', 'dev', 'fduda'].includes(tipo) ? 'respuesta' : ['rev', 'acc', 'fotos', 'nblq'].includes(tipo) ? 'programada' : ['ajuste', 'sininfo'].includes(tipo) ? 'sininfo' : 'gestion'; },
    /* Un aviso de registro opcional solo cuenta si forma parte del acuerdo */
    avisoOpcional(tipo, acuerdo) {
      const fuente = String(acuerdo?.fuente || '') + ' ' + String(acuerdo?.dato || '') + ' ' + String(acuerdo?.registro?.para || '');
      const map = { pasos: /pasos|registro diario/i, alimentacion: /comida|aliment|registro diario/i, fotos: /foto/i, registro: /registro diario|pasos|comida/i, menu: /men[uú]/i, casos: /caso/i };
      return !!(map[tipo] && map[tipo].test(fuente));
    }
  };

  /* ---------- Con la app ---------- */
  const perfilDe = aid => (S.c?.perfiles || []).find(p => p.id === aid) || (S.perfil?.id === aid ? S.perfil : null);
  const enPiloto = aid => { const srv = srvDe(aid); return L.piloto(srv, perfilDe(aid), modalidadSrv(srv)); };
  /* Cola online del coach: el piloto y quien trabaja sobre todo online aunque tenga alguna presencial al mes. No cambia nada en la app del alumno */
  const enCola = aid => { const srv = srvDe(aid), v = (srv?.avisos_alumno || {}).cola; if (!srv || srv.modulo_futbol) return false; if (v === true || v === false) return v; return enPiloto(aid) || !!sobreOnline(srv); };
  const enPilotoAl = () => !!S.d?.servicio && L.piloto(S.d.servicio, S.perfil, modalidadSrv(S.d.servicio));
  const FOCO_DATO = { pasos: ['Pasos al día', 'Tu registro diario (Hoy)'], sueno: ['Horas de sueño', 'Tu registro diario (Hoy)'], entrenos: ['Entrenos hechos', 'La app de entreno'], alimentacion: ['Comidas según el plan', 'Tu registro diario (Hoy)'], foto_comida: ['Foto de la comida', 'Fotos en Nutrición'], registro: ['Registro de momentos', 'Hoy · tu foco'], libre: ['Hecho / no hecho', 'Hoy · tu foco'] };
  /* Acuerdo activo: el escrito por Jesús o, si no hay, uno propuesto con lo que ya existe */
  function acuerdo(srv, revs, proxRev) {
    const a = (srv?.avisos_alumno || {}).acuerdo; if (a?.prioridad) return { ...a, propuesto: false };
    const r = (revs || []).filter(x => x.estado !== 'borrador').sort((x, y) => String(y.fecha).localeCompare(String(x.fecha)))[0], fo = srv?.foco, fd = fo?.tipo ? FOCO_DATO[fo.tipo] : null;
    const fin = fo?.dias ? sumaDias(fo.desde || hoyISO(), +fo.dias - 1) : null;
    return { prioridad: r?.prioridad || (fo?.tipo ? Foco.titulo(fo) : '') || '', dato: fd?.[0] || 'Entrenos hechos', fuente: fd?.[1] || 'La app de entreno', frecuencia: srv?.modulo_futbol ? 'Diario (wellness)' : 'Semanal (tu revisión del domingo)', revision: proxRev || null, registro: fin ? { para: fo.texto || Foco.titulo(fo), hasta: fin } : null, propuesto: true };
  }
  function proxRevDe(srv) { try { const c = controlesMensuales(srv, sumaDias(hoyISO(), 70)).find(x => x.fecha >= hoyISO()); return c?.fecha || null; } catch (e) { return null; } }
  /* Indicador del dato mínimo para el alumno (últimos 7 días) */
  function datoAlumno(ac) {
    const D = S.d, hoy = hoyISO(), d7 = [...Array(7)].map((_, i) => sumaDias(hoy, i - 6)), reg = f => (D.diario || []).find(x => x.fecha === f) || {};
    if (/pasos/i.test(ac.dato)) return L.indicador(d7.map(f => reg(f).pasos), { dias: 7, fuente: ac.fuente, unidad: ' pasos/día' });
    if (/sue[nñ]o|dormir/i.test(ac.dato)) { const W = (D.wellness || []).filter(x => x.tipo === 'diario' && x.datos?.dormir && x.datos?.levantar); return L.indicador(d7.map(f => { const w = W.find(x => x.fecha === f); return w ? Math.round(horasSueno(w.datos.dormir, w.datos.levantar) * 10) / 10 : null; }), { dias: 7, fuente: ac.fuente, unidad: ' h', media: true }); }
    if (/entreno/i.test(ac.dato)) { const n = (D.sesiones || []).filter(x => !x.previa && x.fecha >= d7[0] && x.fecha <= hoy).length; return { txt: `${n} ${n === 1 ? 'entreno' : 'entrenos'}`, cob: 'últimos 7 días', fuente: ac.fuente, vacio: false }; }
    return null;
  }
  const sinLeerJesus = () => (S.d?.consultas || []).filter(c => c.respuesta && !c.visto_alumno_at).length + Acomp_sinLeer();
  const Acomp_sinLeer = () => (S.d?.devoluciones || []).filter(d => !d.leida_at).length;
  function ultimaRespuesta() {
    const c = (S.d?.consultas || []).filter(x => x.respuesta).sort((x, y) => String(y.respondida_at || y.creado_at).localeCompare(String(x.respondida_at || x.creado_at)))[0];
    const d = (S.d?.devoluciones || []).filter(x => x.prioridad || x.ajuste || x.avance).sort((x, y) => String(y.semana_inicio).localeCompare(String(x.semana_inicio)))[0];
    const tc = c ? String(c.respondida_at || c.creado_at).slice(0, 10) : '', td = d ? d.semana_inicio : '';
    if (!c && !d) return null;
    return tc >= td ? { txt: c.respuesta, f: tc, de: c.asistente ? 'asistente' : 'jesus', donde: 'chat' } : { txt: d.prioridad || d.ajuste || d.avance, f: td, de: 'jesus', donde: 'devolución semanal' };
  }
  const revisionPendienteAl = () => { const s = S.d?.servicio; if (!s || s.modulo_futbol || Acomp.estado(s).k === 'pausado') return false; const l = lunesDe(hoyISO()), dow = new Date().getDay();
    const ant = sumaDias(l, -7); return (dow === 0 && !S.d.checkins.some(c => c.semana_inicio === l)) || (!S.d.checkins.some(c => c.semana_inicio === ant) && dow >= 1 && dow <= 2); };

  /* Tarjeta principal del Hoy del alumno (piloto) */
  function tarjetaHoy() {
    const D = S.d, s = D.servicio || {}, ac = acuerdo(s, D.revisiones, proxRevDe(s)), d = diaDeHoy(), hecho = d && (D.sesiones || []).some(x => !x.previa && x.dia_id === d.id && x.fecha === hoyISO());
    const ent = d && !(d.tipo_dia === 'descanso' && !(d.bloques_sesion || []).length) ? nomDia(d) : null;
    const sg = L.siguiente({ respuestaSinLeer: sinLeerJesus() > 0, revisionPendiente: revisionPendienteAl(), entrenoHoy: ent, entrenoHecho: hecho, descanso: !ent });
    const act = { leer: 'segLeer', revision: 'abrirCheckin', entreno: 'abrirDia' }[sg.k], extra = sg.k === 'entreno' ? `data-id="${d.id}"` : '';
    const ind = datoAlumno(ac), u = ultimaRespuesta();
    return `<section class="section"><div class="card stack seg-card">
      <div class="row" style="gap:8px;align-items:center"><span class="eyebrow grow">Tu acuerdo con Jesús</span>${ac.revision ? `<span class="small muted">Revisión: ${esc(fCorta(ac.revision))}</span>` : ''}</div>
      ${ac.prioridad ? `<h2 style="margin:0">🎯 ${esc(ac.prioridad)}</h2>` : '<p class="small muted" style="margin:0">Jesús te pondrá aquí tu prioridad en la próxima revisión.</p>'}
      <div class="seg-dato"><span class="small"><b>${esc(ac.dato)}</b> · ${esc(ac.frecuencia)}</span>${ind ? `<span class="small"><b>${esc(ind.txt)}</b> <span class="muted">· ${esc(ind.cob)} · ${esc(ind.fuente)}</span></span>` : `<span class="small muted">Fuente: ${esc(ac.fuente)}</span>`}</div>
      ${ac.registro ? `<div class="small seg-reg">📋 Registro extra: <b>${esc(ac.registro.para)}</b> · hasta el ${esc(fCorta(ac.registro.hasta))}</div>` : ''}
      <div class="seg-sig"><span class="grow"><b>Ahora:</b> ${esc(sg.txt)}</span>${sg.btn && act ? `<button class="btn sm" data-act="${act}" ${extra}>${esc(sg.btn)}</button>` : ''}</div>
      ${ent && !hecho ? `<button class="linkbtn small" data-act="segFuera" style="align-self:flex-start">✓ Ya entrené hoy fuera de la app</button>` : ''}
      ${u ? `<div class="seg-ult"><span class="small muted">${u.de === 'asistente' ? '🤖 Asistente' : '💬 Jesús'} · ${esc(fCorta(u.f))} · ${esc(u.donde)}</span><div class="small">${esc(String(u.txt).slice(0, 220))}${String(u.txt).length > 220 ? '…' : ''}</div></div>` : ''}
      <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn sm ghost seg-ayuda" data-act="segAyuda">🆘 Necesito ayuda</button><span class="small muted grow" style="align-self:center">Te responde Jesús en persona · chat de la app · antes de 48 h</span></div>
    </div></section>`;
  }
  /* «Entrené fuera de la app»: una sesión autodeclarada (sin duplicar si ya hay una de ese día) */
  async function entrenoFuera() {
    const D = S.d, d = diaDeHoy(), hoy = hoyISO(); if (!d) return toast('Hoy no tienes un entreno previsto');
    if ((D.sesiones || []).some(x => !x.previa && x.dia_id === d.id && x.fecha === hoy)) return toast('Ya lo tienes registrado hoy');
    if (!confirm(`¿Apuntar «${nomDia(d)}» como hecho hoy fuera de la app?`)) return;
    const row = { alumno_id: D.uid, dia_id: d.id, fecha: hoy, estado: 'completa', series_hechas: 0, series_total: 0, nota: 'Autodeclarada: entrenó fuera de la app' };
    let r = await sb.from('sesiones_hechas').insert(row).select().single(); if (r.error && /nota/.test(r.error.message || '')) { delete row.nota; r = await sb.from('sesiones_hechas').insert(row).select().single(); }
    if (r.error) return fallo(r.error, 'No se ha podido apuntar.'); (D.sesiones ||= []).unshift(r.data); toast('Apuntado: entreno hecho fuera de la app'); render();
  }
  /* «Necesito ayuda»: una frase basta; entra en la cola de Jesús al momento */
  function formAyuda(bloqueo) {
    abrirSheet(`<form class="stack" id="f-seg-ay"><h2 style="margin:0">${bloqueo ? '🧱 Cuéntame qué te ha bloqueado' : '🆘 Necesito ayuda'}</h2><p class="small muted" style="margin:0">Con una frase basta. No hace falta rellenar nada más. Te responde Jesús en persona, antes de 48 h.</p>
      <textarea id="seg-ay-t" rows="4" required placeholder="${bloqueo ? 'Ej. esta semana no he podido entrenar por el trabajo' : 'Ej. me duele la rodilla al bajar escaleras'}"></textarea>
      <p class="small muted" style="margin:0">Si es urgente de verdad (dolor fuerte, mover una cita hoy), escríbele por WhatsApp.</p>
      <button class="btn full" type="submit">Enviar a Jesús</button><button type="button" class="btn ghost full" data-act="cerrarSheet">Cancelar</button></form>`);
    $('#f-seg-ay').addEventListener('submit', async e => { e.preventDefault(); const txt = $('#seg-ay-t').value.trim(); if (!txt) return;
      const fila = { tema: bloqueo ? 'bloqueo' : 'ayuda', urgente: true, texto: txt, alumno_id: S.d.uid };
      const r = await sb.from('consultas').insert(fila).select().single(); if (r.error) return fallo(r.error, 'No se ha podido enviar.');
      (S.d.consultas ||= []).unshift(r.data); cerrarSheet(); toast('Enviado a Jesús'); render(); });
  }
  /* Revisión semanal (piloto): arriba lo que ya sabemos y la salida rápida para contar un bloqueo */
  function cabeceraCheckin(lunes) {
    if (!enPilotoAl()) return ''; const s = S.d.servicio || {}, ac = acuerdo(s, S.d.revisiones, proxRevDe(s)), fin = sumaDias(lunes, 6);
    const ses = (S.d.sesiones || []).filter(x => !x.previa && x.fecha >= lunes && x.fecha <= fin), auto = ses.filter(x => /^Autodeclarada/.test(x.nota || '')).length;
    return `<div class="card stack seg-card" style="gap:8px"><span class="eyebrow">Lo que ya sabemos de tu semana</span>
      <div class="small">🏋️ ${ses.length} ${ses.length === 1 ? 'entreno registrado' : 'entrenos registrados'}${auto ? ` (${auto} apuntado${auto === 1 ? '' : 's'} fuera de la app)` : ''} · fuente: la app de entreno</div>
      ${ac.prioridad ? `<div class="small">🎯 Tu prioridad: <b>${esc(ac.prioridad)}</b> · ¿cómo ha ido? Cuéntalo abajo.</div>` : ''}
      <div class="small muted">Si algo no cuadra, corrígelo abajo. Solo te pedimos lo que falta.</div>
      <button type="button" class="btn sm ghost" data-act="segBloqueo" style="align-self:flex-start">🧱 Solo quiero contarte un bloqueo</button></div>`;
  }
  /* Ficha del coach: interruptor del piloto y acuerdo */
  function vFicha(a) {
    const srv = srvDe(a.id); if (!srv || srv.modulo_futbol) return ''; const on = enPiloto(a.id), ac = acuerdo(srv, (S.c.revisiones || []).filter(r => r.alumno_id === a.id), proxRevDe(srv));
    return `<details class="card seg-ficha"${on ? ' open' : ''}><summary class="row" style="gap:8px;align-items:center"><b class="grow">🧪 Seguimiento simplificado</b><span class="pill ${on ? 'blue' : ''}">${on ? 'Piloto activo' : 'Desactivado'}</span></summary>
      <div class="stack" style="gap:8px;margin-top:8px">
      ${on ? `<div class="small"><b>Acuerdo${ac.propuesto ? ' (propuesto con lo que ya hay)' : ''}:</b> ${ac.prioridad ? esc(ac.prioridad) : '<span class="muted">sin prioridad todavía</span>'}</div>
        <div class="small muted">Dato: ${esc(ac.dato)} · ${esc(ac.fuente)} · ${esc(ac.frecuencia)}${ac.revision ? ` · revisión ${esc(fCorta(ac.revision))}` : ''}${ac.registro ? ` · registro extra hasta ${esc(fCorta(ac.registro.hasta))}` : ''}</div>
        <button class="btn sm" data-act="segAcuerdo" data-id="${a.id}">✎ ${ac.propuesto ? 'Fijar el acuerdo' : 'Ajustar el acuerdo'}</button>` : '<div class="small muted">Su app y tus avisos siguen como siempre.</div>'}
      <button class="btn sm ghost" data-act="segPiloto" data-id="${a.id}" data-v="${on ? 0 : 1}">${on ? 'Quitar del piloto' : 'Meter en el piloto'}</button>
      ${(() => { const c = enCola(a.id), so = sobreOnline(srv); return `<div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><span class="small grow"><b>${c ? 'Está en tu cola online' : 'No está en tu cola online'}</b>${c && so ? ` <span class="muted">· ${esc(so)}</span>` : ''}</span><button class="btn sm ghost" data-act="segCola" data-id="${a.id}" data-v="${c ? 0 : 1}">${c ? 'Sacar' : 'Incluir'}</button></div>`; })()}
      <div class="small muted">Se enciende y se apaga sin tocar ningún dato suyo.</div></div></details>`;
  }
  async function guardarAv(aid, cambia) {
    const sv = srvDe(aid); if (!sv?.id) return toast('Sin servicio'); const av = { ...(sv.avisos_alumno || {}) }; cambia(av);
    const { error } = await sb.from('servicios').update({ avisos_alumno: av }).eq('id', sv.id); if (error) return fallo(error); sv.avisos_alumno = av; if (S.ficha?.srv?.id === sv.id) S.ficha.srv.avisos_alumno = av; Compromisos.invalidar(); render();
  }
  function formAcuerdo(aid) {
    const srv = srvDe(aid), ac = acuerdo(srv, (S.c.revisiones || []).filter(r => r.alumno_id === aid), proxRevDe(srv)), nom = (perfilDe(aid)?.nombre || '').split(' ')[0];
    abrirSheet(`<form class="stack" id="f-seg-ac"><h2 style="margin:0">Acuerdo con ${esc(nom)}</h2><p class="small muted" style="margin:0">Lo ve en su Hoy. Por defecto, seguimiento breve: un dato y una revisión.</p>
      <label class="f">Prioridad concreta<input id="sa-p" value="${esc(ac.prioridad || '')}" required placeholder="Ej. llegar a 4 entrenos por semana"></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label class="f">Dato mínimo<input id="sa-d" value="${esc(ac.dato || '')}" placeholder="Ej. Entrenos hechos"></label><label class="f">De dónde sale<input id="sa-f" value="${esc(ac.fuente || '')}" placeholder="Ej. La app de entreno"></label></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label class="f">Frecuencia<input id="sa-q" value="${esc(ac.frecuencia || '')}" placeholder="Ej. Semanal"></label><label class="f">Fecha de revisión<input type="date" id="sa-r" value="${esc(ac.revision || '')}"></label></div>
      <details${ac.registro ? ' open' : ''}><summary class="small"><b>Registro adicional</b> <span class="muted">(solo si sirve para una decisión)</span></summary><div class="stack" style="gap:8px;margin-top:8px">
        <label class="f">¿Para qué decisión sirve?<input id="sa-rp" value="${esc(ac.registro?.para || '')}" placeholder="Ej. ver si las cenas explican el hambre de la noche"></label>
        <label class="f">¿Cuándo acaba?<input type="date" id="sa-rh" value="${esc(ac.registro?.hasta || '')}"></label></div></details>
      <p class="err" id="sa-err"></p><button class="btn full" type="submit">Guardar acuerdo</button></form>`);
    $('#f-seg-ac').addEventListener('submit', async e => { e.preventDefault(); const rp = $('#sa-rp').value.trim(), rh = $('#sa-rh').value;
      if (rp && !rh) return $('#sa-err').textContent = 'Pon cuándo acaba el registro adicional.';
      const nuevo = { prioridad: $('#sa-p').value.trim(), dato: $('#sa-d').value.trim(), fuente: $('#sa-f').value.trim(), frecuencia: $('#sa-q').value.trim(), revision: $('#sa-r').value || null, registro: rp ? { para: rp, hasta: rh } : null, actualizado: hoyISO() };
      cerrarSheet(); await guardarAv(aid, av => { av.acuerdo = nuevo; }); toast('Acuerdo guardado: lo ve en su Hoy'); });
  }

  /* ---------- Cola del coach (piloto): asuntos que se suman a Compromisos ---------- */
  function asuntos(a) {
    if (!enCola(a.id)) return []; const aid = a.id, srv = srvDe(aid), out = [], hoy = hoyISO();
    const C = (S.c.consultas || []).filter(c => c.alumno_id === aid && c.texto && !/^wa_/.test(c.tema) && c.estado !== 'cerrada' && !c.respuesta);
    const ay = C.filter(c => /^(ayuda|bloqueo)$/.test(c.tema)), ch = C.filter(c => !/^(ayuda|bloqueo)$/.test(c.tema));
    if (ay.length) { const u = ay.sort((x, y) => String(x.creado_at).localeCompare(String(y.creado_at)))[0];
      out.push({ id: `ayuda:${aid}:${u.id}`, tipo: 'ayuda', aid, t: 'otros', vence: String(u.creado_at).slice(0, 10), titulo: u.tema === 'bloqueo' ? 'Te cuenta un bloqueo' : 'Pide ayuda', m: `«${String(u.texto).slice(0, 90)}»`, ev: `Escrito el ${fCorta(String(u.creado_at).slice(0, 10))} a las ${String(u.creado_at).slice(11, 16)}` }); }
    if (ch.length) { const u = ch.sort((x, y) => String(x.creado_at).localeCompare(String(y.creado_at)))[0], v = new Date(new Date(u.creado_at).getTime() + 48 * 36e5).toISOString().slice(0, 10);
      out.push({ id: `chat:${aid}:${u.id}`, tipo: 'chat', aid, t: 'otros', vence: v, titulo: `${ch.length} ${ch.length === 1 ? 'mensaje' : 'mensajes'} sin responder`, m: `«${String(u.texto).slice(0, 90)}»`, ev: `Primero sin responder: ${fCorta(String(u.creado_at).slice(0, 10))}` }); }
    if (!srv?.modulo_futbol && conSeguimiento(srv)) {
      const om = L.revisionesOmitidas({ checkins: (S.c.checkins || []).filter(k => k.alumno_id === aid), hoy, desde: srv.inicio, lunesDe, sumaDias, pausado: Acomp.estado(srv).k === 'pausado' });
      if (om.length >= 2) out.push({ id: `ajuste:${aid}:${om[0]}`, tipo: 'ajuste', aid, t: 'otros', vence: sumaDias(om[1], 8), titulo: 'Dos revisiones seguidas sin enviar', m: 'Proponle una conversación corta para ajustar el seguimiento a su momento', ev: `Sin revisión las semanas del ${fCorta(om[0])} y del ${fCorta(om[1])}` });
    }
    if (Acomp.estado(srv).k !== 'pausado' && typeof Nutricion !== 'undefined') Nutricion.asuntosNutri(aid, srv).forEach(x => out.push(x));
    return out;
  }
  /* Capacidad separada: lo online (cola) y lo presencial (citas de hoy) */
  function capacidad(lista) {
    const hoy = hoyISO(), on = lista.filter(x => x.aid && enCola(x.aid)), min = on.reduce((t, x) => t + (+x.min || 0), 0);
    const pres = (S.c.presenciales || []).filter(p => p.fecha === hoy && p.estado !== 'cancelada').length;
    return `<div class="seg-cap small"><span>💻 Online: <b>${on.length}</b> asuntos · ~${min} min</span><span>📍 Presencial hoy: <b>${pres}</b> ${pres === 1 ? 'sesión' : 'sesiones'}</span></div>`;
  }
  return { L, enPiloto, enCola, enPilotoAl, acuerdo, tarjetaHoy, entrenoFuera, formAyuda, cabeceraCheckin, vFicha, formAcuerdo, guardarAv, asuntos, capacidad, grupo: L.grupo, avisoOpcional: L.avisoOpcional };
})();
if (typeof module !== 'undefined') module.exports = Seg;
