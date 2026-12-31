/* ===== El entreno por dentro, para el alumno (v725) =====
   Solo cambia cómo se ve y se recorre: un ejercicio cada vez, la serie que toca abierta, el descanso a pantalla completa y el final.
   Los campos (kg-…, rp-…), el guardado, la cola sin conexión, los métodos y los temporizadores son los de siempre (app.js y tandas.js).
   El coach (entrenando con alguien, editando o en pantalla doble) sigue con su vista de trabajo. */
const Ses = {
  on: () => S.modo === 'alumno' && !S.obj && !!S.dia && !!S.sesion && !S.sesion.editar && !Doble.PANEL && !Doble.activo(),
  ejs: () => (S.dia?.bloques_sesion || []).filter(b => b.tipo === 'fuerza').flatMap(b => b.ejercicios_sesion || []),
  X: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  mmss: d => !d ? '' : d >= 60 ? `${Math.floor(d / 60)}:${String(d % 60).padStart(2, '0')} min` : `${d} segundos`,

  /* ---------- Arriba: salir, por dónde va y el tiempo ---------- */
  barra(der) { return `<button type="button" class="se-x" data-act="sesSalir" aria-label="Salir del entreno">${this.X}</button><span class="se-seg" id="se-seg"></span>${der}`; },
  crono() { return this.barra(`<span class="se-t num" id="crono-t">${fmtCrono(msEnt())}</span>`); },
  vista(d, cont, como = '') {
    const z = S.sesion, guia = Guia.activo(), pt = conPartido(d) ? (S.d.partidos || []).find(x => x.fecha === z.fecha) || partidoDelDia(d, S.d.partidos) : null;
    const der = z.finMin ? `<span class="se-t">Hecho, ${z.finMin} min</span>` : '<button type="button" class="se-go" data-act="empezarCrono">Empezar</button>';
    return `${como}<div class="crono se-top" id="crono">${z.inicio ? this.crono() : this.barra(der)}</div>${avisoRetomada()}${pt ? `<div class="ob-pt">${vPartidoXL(pt, S.d.servicio)}</div>` : ''}
    <section class="section se${guia ? ' guiado' : ''}" id="ses-pasos"><h1 class="se-h1">${esc(nomDia(d) || 'Entreno')}</h1>${vBloquesDia(d, cont)}
      ${guia ? `<div class="se-pie"><button type="button" class="se-ant" data-act="guiaPaso" data-d="-1" id="se-ant" aria-label="Ejercicio anterior"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Anterior</button><button type="button" class="btn" data-act="sesSig" id="se-sig">Siguiente</button></div>` : `<button type="button" class="btn full" data-act="pedirTerminar">Terminar entreno</button>`}
      <button type="button" class="en-otro" data-act="guiaModo">${guia ? 'Ver el entreno entero' : 'Ir ejercicio a ejercicio'}</button></section>`;
  },
  tit: (ey, t, der = '') => `<div class="ex-tit se-tit"><div class="grow"><span>${ey}</span><h3>${esc(t)}</h3></div>${der}</div>`,

  /* ---------- Un ejercicio ---------- */
  /* Qué te toca, en una frase: series, repeticiones, peso, cuándo parar y cuánto descansar */
  pauta({ e, grupos, tandas, sp, kg0, desc }) {
    const t0 = grupos[0]?.tramos[0] || {}, n = +e.series || grupos.length || 1, rp = Tandas.esIso(t0) && Tandas.segDe(t0) ? this.mmss(Tandas.segDe(t0)) : repsPh(t0.r), kg = sp ? '' : kgDe(t0) || kg0;
    const rr = tandas ? [] : [...new Set(grupos.flatMap(g => g.tramos.map(t => t.rir ?? g.tramos[0].rir ?? e.rir)).filter(x => x != null && x !== '').map(String))];
    return `<div class="se-pa"><b>${n} ${n === 1 ? 'serie' : 'series'}${!tandas && rp ? ` de ${esc(rp)}` : ''}${!tandas && kg ? `, con ${esc(kg)} kg` : ''}</b>${rr.length ? `<span>${Tandas.esIso(t0) ? 'Tu esfuerzo:' : rr.length === 1 && Tandas.rirTxt(rr[0]) ? esc(Tandas.rirTxt(rr[0])) : 'Repeticiones que te quedan en reserva:'} <button type="button" class="rp-rir-chip" data-act="rir" data-r="${esc(rr.length === 1 ? rr[0] : '')}">RIR ${esc(rr.join(' / '))} ⓘ</button></span>` : ''}${!tandas && desc ? `<span>Entre series descansas ${this.mmss(+desc)}.</span>` : ''}</div>`;
  },
  /* Lo que hizo la última vez en esa serie (peso × repeticiones), para no tener que recordarlo */
  ult(fila, T = 1) {
    if (!this.on()) return ''; const U = S.sesion?.ultimos || {}, l = [...Array(T)].map((_, k) => U[`${fila}-${k}`]).filter(u => u && (u.kg != null || u.repeticiones != null)); if (!l.length) return '';
    if (l.length > 1 && l.every(u => u.kg != null && +u.kg === +l[0].kg && u.repeticiones != null)) return `<span class="se-ult">La última vez: <b>${fmtNum(l[0].kg, 2)} kg × ${l.map(u => u.repeticiones).join(', ')}</b></span>`;
    return `<span class="se-ult">La última vez: <b>${l.map(u => esc(u.kg != null && u.repeticiones != null ? `${fmtNum(u.kg, 2)} kg × ${u.repeticiones}` : u.kg != null ? `${fmtNum(u.kg, 2)} kg` : `${u.repeticiones}`)).join(', ')}</b></span>`;
  },
  /* El maniquí señala el músculo objetivo que Jesús puso en el ejercicio (su lámina): azul = lo que trabajas; se vuelve oro con cada serie.
     [figura, capas, altura del foco en la imagen]. Lo que la figura no puede enseñar (cadena lateral o una imagen propia) sale con su lámina en círculo. Al tocarlo se ve la lámina en grande */
  EL: { gluteo: ['esp', 'gluteo', 372], isquios: ['esp', 'isquios', 512], gemelos: ['esp', 'gemelos', 672], lumbares: ['esp', 'lumbar', 280], dorsales: ['esp', 'dorsal', 250], escapular: ['esp', 'escapular', 190], 'hombro-posterior': ['esp', 'hombro', 185], triceps: ['esp', 'brazo', 235], cuadriceps: ['fre', 'cuadriceps', 480], aductores: ['fre', 'aductor', 460], abdominales: ['fre', 'abdomen', 300], oblicuos: ['fre', 'oblicuo', 285], pectoral: ['fre', 'pecho', 200], 'hombro-anterior': ['fre', 'hombro', 190], 'hombro-medio': ['fre', 'hombro', 190], biceps: ['fre', 'brazo', 245], antebrazo: ['fre', 'antebrazo', 320],
    'cadena-posterior': ['esp', 'espalda gluteo isquios gemelos', 0], 'cadena-anterior': ['fre', 'pecho abdomen cuadriceps tibial', 0], 'tren-inferior': ['fre', 'cuadriceps aductor tibial', 0], 'tren-superior': ['fre', 'pecho hombro brazo antebrazo abdomen', 0], 'cuerpo-completo': ['fre', 'pecho hombro brazo abdomen cuadriceps tibial', 0] },
  ELLA: { gemelos: ['gemelos', 610], cuadriceps: ['piernas', 440], aductores: ['aductor', 430], abdominales: ['abdomen', 290], oblicuos: ['oblicuo', 285], pectoral: ['pecho', 190], 'hombro-anterior': ['hombro', 185], 'hombro-medio': ['hombro', 185], biceps: ['biceps', 245], antebrazo: ['antebrazo', 315], 'cadena-anterior': ['pecho abdomen piernas gemelos', 0], 'tren-inferior': ['piernas gemelos', 0], 'tren-superior': ['pecho hombro brazo abdomen', 0], 'cuerpo-completo': ['pecho hombro brazo abdomen piernas gemelos', 0] },
  /* Dónde empieza y acaba cada zona en su imagen (% de alto): el oro sube por el músculo según las series hechas */
  ALTO: {'esp_brazo':[22.3,34.3],'esp_dorsal':[24.9,34.8],'esp_escapular':[9.4,28.9],'esp_espalda':[9.4,38.2],'esp_gemelos':[70.4,91.0],'esp_gluteo':[38.0,51.9],'esp_hombro':[16.5,23.5],'esp_isquios':[51.7,70.6],'esp_lumbar':[28.1,38.2],'fre_abdomen':[24.9,45.5],'fre_aductor':[45.8,61.9],'fre_antebrazo':[31.1,44.4],'fre_brazo':[23.6,33.7],'fre_cuadriceps':[39.8,67.4],'fre_hombro':[16.6,25.4],'fre_oblicuo':[26.7,38.1],'fre_pecho':[16.7,25.1],'fre_tibial':[67.2,90.6],'muj_abdomen':[28.3,45.4],'muj_aductor':[44.9,61.9],'muj_antebrazo':[33.5,47.3],'muj_biceps':[25.6,37.3],'muj_brazo':[25.6,41.6],'muj_gemelos':[68.9,91.4],'muj_hombro':[18.9,28.6],'muj_oblicuo':[30.3,42.0],'muj_pecho':[19.1,27.8],'muj_piernas':[41.3,69.2]},
  musculo(e, sx = Portada.sexo()) {
    const ej = ejDe(e), propia = ej.musculo_img_url || ''; let k = laminaDe(propia); if (!k && propia) return { img: propia, nom: ej.musculo || '' };
    if (!k) try { k = laminaSugerida(ej.nombre || '', ej.musculo || ''); } catch (er) { } if (!k) return null;
    const f = sx === 'm' && this.ELLA[k] ? ['muj', ...this.ELLA[k]] : this.EL[k];   /* de espaldas no hay figura de mujer: se usa la del hombre (Jesús, 30 dic) */ return { k, nom: laminaNombre(k), img: propia || laminaUrl(k), f: f || null };
  },
  /* cerca = recortado y centrado en el músculo (junto al título); si no, la figura entera (descanso) */
  maniqui(m, cerca) {
    if (!m) return ''; if (!m.f) return `<span class="se-lam"><img src="${esc(m.img)}" alt=""></span>`;
    const [fig, zs, y] = m.f, im = (n, c) => `<img src="img/entreno/${fig}_${n}.webp" alt=""${c ? ` class="${c}"` : ''}>`, w = { esp: 361, fre: 387, muj: 345 }[fig], an = y ? 158 : 92, es = an / w, Z = zs.split(' ');
    return `<span class="en-fig ${fig}" aria-hidden="true"${cerca ? ` style="width:${an}px;top:${Math.round(y ? 58 - y * es : /^(piernas|cuadriceps)/.test(zs) ? -92 : -10)}px"` : ''}>${im('base')}${Z.map(z => im(z, 'azul') + im(z, 'oro').replace('<img', `<img style="--t:${(this.ALTO[`${fig}_${z}`] || [0, 100])[0]}%;--b:${(this.ALTO[`${fig}_${z}`] || [0, 100])[1]}%"`)).join('')}</span>`;
  },
  ejercicio(o) {
    const { e, i, ej, sp, tandas, om, com } = o, L = this.ejs(), mu = this.musculo(e);
    return `<div class="card ex se-ex${om ? ' omitido' : ''}" id="ex-${e.id}">${this.tit(`Ejercicio ${i} de ${L.length}`, ej.nombre || 'Ejercicio', (coachEnSes() ? `<button type="button" class="btn sm ghost" data-act="edEjSes" data-id="${e.id}" aria-label="Modificar este ejercicio">✎</button>` : '') + (mu ? `<button type="button" class="se-mu${mu.f ? '' : ' lam'}" data-act="verImagen" data-src="${esc(mu.img)}" aria-label="Músculo objetivo: ${esc(mu.nom)}. Ver en grande">${this.maniqui(mu, true)}</button>` : ''))}
      <div class="se-cu"><div class="se-a">${om ? bannerOmitido(om, true) : ''}<div class="se-foto">${o.arriba}</div>${e.nota ? `<div class="ob-je se-je"><img src="icons/coach.jpg" alt="Jesús"><p>${esc(e.nota)}</p></div>` : ''}</div>
      <div class="se-b">${this.pauta(o)}${e.aproximacion_631 ? vAprox(e) : ''}
        ${tandas ? Tandas.vista(e, ej, sp) : `<div class="sets">${o.filas}</div>`}
        <div class="ex-com-w" id="com-${e.id}">${this.com(e.id, com)}</div></div></div></div>`;
  },
  /* Lo que el alumno le cuenta de este ejercicio, como un mensaje. Se guarda en la sesión (Jesús lo ve en su ficha), no es el WhatsApp */
  com: (es, t) => t ? `<div class="ex-com small"><span>${esc(t)}</span><button class="linkbtn small" data-act="comentarEj" data-es="${es}">Editar</button></div><p class="se-lee">Jesús lo leerá en tu revisión semanal. Si algo te ha dolido, márcalo al terminar el entreno.</p>`
    : `<button type="button" class="se-esc" data-act="comentarEj" data-es="${es}">Escríbele a Jesús</button>`,
  /* Calentamiento, cardio, movilidad…: mismo encabezado que los ejercicios */
  bloque(b) { const n = { cardio: 'Cardio', movilidad: 'Movilidad', invisible: 'Entrenamiento invisible', test: 'Test' }[b.tipo] || 'Bloque', t = b.nombre || b.maquina || n; const il = (() => { try { const sx = Portada.sexo(); return imgTema(temaDe({ bloques_sesion: [b] }, sx), sx); } catch (e) { return ''; } })(); return this.tit(norm(t) === norm(n) ? (b.duracion ? esc(b.duracion) : 'Bloque') : n, t, il ? `<span class="se-ilu" aria-hidden="true"><img src="${esc(il)}" alt="" onerror="this.parentNode.remove()"></span>` : ''); },

  /* ---------- Estado: progreso por pasos, oro de la figura y botón de abajo ---------- */
  avance(el) { const c = [...el.querySelectorAll('.chk[data-act="serie"], .rp-serie')]; return c.length ? c.filter(x => x.classList.contains('on')).length / c.length : null; },
  /* Cuánto lleva de cada ejercicio (0 a 1; el que se ha saltado con motivo cuenta como resuelto) */
  partes(P = Guia.pasos()) { const X = [...document.querySelectorAll('#ses-pasos .se-ex')].map(x => x.classList.contains('omitido') ? 1 : this.avance(x) || 0); return X.length ? X : P.map((_, i) => i < (S.paso || 0) || S.sesion.finMin ? 1 : 0); },
  /* ¿Está hecho de verdad? Con ejercicios, todos sus registros; sin ellos (correr, movilidad), solo si lo termina en el último paso. Salir por la ✕ nunca lo da por hecho */
  entero() { const X = document.querySelectorAll('#ses-pasos .se-ex'); return X.length ? this.partes().every(q => q === 1) : !S.sesion?._salida; },
  pintar(P) {
    if (!this.on()) return; const seg = document.getElementById('se-seg'), A = P.map(x => this.avance(x));
    if (seg) { /* una rayita por ejercicio (se cuentan de un vistazo), que se llena con sus series, y el total: 8/12. Sin ejercicios de fuerza, una por bloque */
      const v = this.partes(P), ok = v.filter(q => q === 1).length, est = P[S.paso || 0]?.querySelector?.('.se-ex') || (P[S.paso || 0]?.matches?.('.se-ex') ? P[S.paso || 0] : null), k = est ? [...document.querySelectorAll('#ses-pasos .se-ex')].indexOf(est) : -1;
      seg.innerHTML = `<span class="se-ray${v.length > 9 ? ' m' : ''}">${v.map((q, i) => `<i class="${Guia.activo() && i === k ? 'ya' : ''}"><u style="width:${Math.round(q * 100)}%"></u></i>`).join('')}</span><b>${ok}/${v.length}</b>`; seg.setAttribute('role', 'img'); seg.setAttribute('aria-label', `${ok} de ${v.length} ${this.ejs().length ? 'ejercicios' : 'bloques'} hechos`); }
    document.querySelectorAll('#ses-pasos .se-ex').forEach(x => { const a = this.avance(x) || 0; x.style.setProperty('--o', a); x.classList.toggle('hecho', a === 1); });
    const ant = document.getElementById('se-ant'), b = document.getElementById('se-sig'); if (!b) return; const i = S.paso || 0, fin = i >= P.length - 1, hecho = A[i] == null || A[i] === 1;
    ant.hidden = i === 0; b.innerHTML = fin ? (S.sesion.finMin ? 'Volver a mi semana' : 'Terminar') : 'Siguiente<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>'; b.setAttribute('aria-label', fin ? b.textContent + (S.sesion.finMin ? '' : ' entreno') : `Siguiente ejercicio: ${P[i + 1].dataset.pasoT || ''}`); b.classList.toggle('suave', !hecho);
  },
  async sig() { const P = Guia.pasos(); if ((S.paso || 0) < P.length - 1) return Guia.mover(1);
    if (S.sesion.finMin) { S.dia = null; S.sesion = null; S.entVer = false; render(); window.scrollTo(0, 0); return; }
    const c = conteoSeries(S.dia, S.sesion); c.total && c.hechas < c.total ? pedirTerminar() : terminar(); },
  salir() {
    const z = S.sesion; if (!enCurso()) { S.dia = null; S.sesion = null; S.entVer = false; render(); window.scrollTo(0, 0); return; }
    const c = conteoSeries(S.dia, z), ent = this.entero(), f = (at, ic, t, s) => obraFila(at, ic, t, s), v = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
    abrirSheet(`<div class="stack en-sh"><h2>¿Lo dejas aquí?</h2><button type="button" class="btn full" data-act="cerrarSheet">Seguir entrenando</button><div class="ob-fs">
      ${f('data-act="cerrarDia"', v('M9 5v14M15 5v14'), 'Salir un momento', 'El tiempo sigue y vuelves cuando quieras')}
      ${f('data-act="terminarYa" data-sal="1"', v('M5 12.500l4.500 4.500L19 7.500'), c.total && ent ? 'Terminar y guardar' : 'Dejarlo a medias', c.total && ent ? 'Lo has hecho entero' : `${c.total ? `Se guardan tus ${c.hechas} de ${c.total} series. ` : ''}No cuenta como hecho`)}
      ${f('data-act="sesAlarma"', v('M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4'), 'Probar la alarma', 'Escucha cómo suena al acabar el descanso')}
      ${f('data-act="descartarEntreno"', v('M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13'), 'Borrar este entreno', 'No se guarda nada de lo apuntado')}</div></div>`);
    document.querySelector('.en-sh')?.addEventListener('click', e => { if (e.target.closest('[data-act=cerrarDia],[data-act=descartarEntreno]')) cerrarSheet(); });
  },

  /* ---------- Descanso a pantalla completa ---------- */
  hechaFila(es, n) { const e = Tandas.ejercicio(es) || this.ejs().find(x => x.id === +es); if (e && Tandas.usa(e)) { const s = Tandas.estructura(e)[n - 1]; return !s || Tandas.estadoSerie(S.sesion, s, `${es}-${n}`).est === 'on'; } return !!document.getElementById(`ck-${es}-${n}`)?.classList.contains('on'); },
  /* Lo siguiente que queda por hacer después de la serie [es, n]; null si ya no queda ninguna serie */
  prox(es, n) {
    let s = [es, n], v = 0; while ((s = siguienteFila(+s[0], +s[1])) && v++ < 200) if (!this.hechaFila(s[0], s[1])) return s;
    for (const e of this.ejs()) { if ((S.sesion.omitidos || []).some(o => o.es === e.id)) continue; for (let k = 1; k <= (S.nav?.series?.[e.id] || +e.series || 0); k++) if (!this.hechaFila(e.id, k)) return [e.id, k]; }
    return null;
  },
  /* Lo llama startTimer. Devuelve true si no hace falta descansar porque ya no queda nada */
  descanso(lbl) {
    const el = $('#timer'), z = S.sesion; el.classList.remove('se'); $('#timer [data-tm=skip]').textContent = 'Saltar'; if (z) z.pasa = false;
    if (!this.on() || !/^Descanso · /.test(lbl) || !z.ult) return false;
    const [es, n] = z.ult, L = this.ejs(), e = L.find(x => x.id === +es); if (!e) return false;
    const dentro = /entre tandas/.test(lbl), px = dentro ? [es, n] : this.prox(es, n);
    if (!px) { const P = Guia.pasos(), a = document.getElementById('ex-' + es)?.closest('.paso-u'), i = P.indexOf(a); if (i < 0 || i >= P.length - 1) { toast('Era la última serie. ¡Hecho!'); return true; } }
    const e2 = px ? L.find(x => x.id === +px[0]) : null, otro = !px || +px[0] !== +es, cad = (S.nav?.cadena?.[es] || []).includes(+px?.[0]), ej2 = e2 ? ejDe(e2) : null, v = i => i ? (i.value.trim() || i.dataset.plan || i.placeholder || '') : '';
    let a, t, s = '';
    if (!px) { const P = Guia.pasos(), i = P.indexOf(document.getElementById('ex-' + es)?.closest('.paso-u')); a = 'Ahora'; t = P[i + 1]?.dataset.pasoT || 'Lo siguiente'; }
    else if (dentro) { a = `Sigues en la serie ${n}`; t = ejDe(e).nombre || ''; }
    else { const kg = v(document.getElementById(`kg-${px[0]}-${px[1]}-0`)), rp = v(document.getElementById(`rp-${px[0]}-${px[1]}-0`)), N = S.nav?.series?.[px[0]] || e2.series, q = /\d/.test(kg) ? `${kg} kg${/\d/.test(rp) ? ` × ${rp}` : ''}` : /\d/.test(rp) ? `${rp} repeticiones` : '';
      if (otro) { a = cad ? 'Ahora, el que va unido' : 'Ahora'; t = ej2.nombre || ''; s = `Serie ${px[1]} de ${N}${q ? `: ${q}` : ''}`; } else { a = `Después, serie ${px[1]} de ${N}`; t = q || ej2.nombre || ''; } }
    const nota = e2?.nota || '', foto = ej2?.imagen_url || '', a1 = dentro ? null : this.avance(document.getElementById('ex-' + es) || document.body);
    z.pasa = otro && !cad; el.classList.add('se'); el.style.setProperty('--o', a1 == null ? this.avance(document.getElementById('ex-' + es)) || 0 : a1);
    $('#t-tit').textContent = z.pasa ? 'Ejercicio hecho' : 'Descansa'; $('#t-fig').innerHTML = this.maniqui(this.musculo(e), false);
    $('#t-prox').innerHTML = `<div class="se-px">${foto ? `<img src="${esc(foto)}" alt="" onerror="this.remove()">` : ''}<span class="grow"><small>${esc(a)}</small><b>${esc(t)}</b>${s ? `<span>${esc(s)}</span>` : ''}</span></div>${nota ? `<p>Jesús: ${esc(nota)}</p>` : ''}`;
    $('#timer [data-tm=skip]').textContent = 'Empezar ya'; return false;
  },
  /* Al acabar (o saltar) el descanso: si el ejercicio estaba hecho, se pasa solo al siguiente. Si hay una pregunta pendiente sobre su peso, se queda para que conteste */
  tras() {
    const z = S.sesion; if (!this.on() || !z?.pasa) return; z.pasa = false; if (!Guia.activo()) return;
    const P = Guia.pasos(), q = P[S.paso]?.querySelector('.peso-preg'); if (q) { q.scrollIntoView({ block: 'center' }); return; } if (S.paso < P.length - 1) Guia.mover(1);
  },

  /* Si ha cambiado el peso, la serie siguiente ya sale con el suyo (se puede cambiar). Solo si su pauta era la misma y no ha escrito nada */
  lleva(es, n, T) {
    if (!this.on()) return; for (let k = 0; k < T; k++) { const a = document.getElementById(`kg-${es}-${n}-${k}`), b = document.getElementById(`kg-${es}-${n + 1}-${k}`), v = numero(a?.value);
      if (!b || v == null || b.value.trim() || document.getElementById(`ck-${es}-${n + 1}`)?.classList.contains('on') || a.placeholder !== b.placeholder || v === numero(a.placeholder)) continue; b.value = fmtNum(v, 2); }
  },
  /* Tras marcar una serie: la que toca queda entera a la vista (sin saltos si ya se ve) */
  aSerie(es) {
    const c = document.getElementById('ex-' + es); if (!c || !c.offsetParent) return; const el = c.querySelector('.ser-g:not(.cerr), .rp-serie.abierta') || c.querySelector('.peso-preg') || c, q = el.getBoundingClientRect(), alto = innerHeight;
    if (q.top >= 80 && q.bottom <= alto - 16) return; window.scrollTo({ top: Math.max(0, window.scrollY + Math.min(q.bottom - alto + 24, q.top - 84)), behavior: 'smooth' });
  },

  /* ---------- El final ---------- */
  /* Dónde ha subido respecto a la última vez (mismo ejercicio y serie): más peso sin perder repeticiones, o más repeticiones con el mismo peso */
  mejora() {
    const z = S.sesion; let m = null; if (semCero(S.d.servicio, z.fecha || hoyISO())) return null; const enCero = sid => { const x = (S.d.sesiones || []).find(q => q.id === sid); return !!x && semCero(S.d.servicio, x.fecha); };
    for (const [k, v] of Object.entries(z.valores || {})) { const u = z.ultimos?.[k]; if (!u || v.kg == null || u.kg == null || !v.repeticiones || !u.repeticiones || !(+u.kg > 0) || enCero(u.sesion_id)) continue;
      const g = +v.kg > +u.kg && +v.repeticiones >= +u.repeticiones ? +v.kg / +u.kg - 1 : +v.kg === +u.kg && +v.repeticiones > +u.repeticiones ? (+v.repeticiones / +u.repeticiones - 1) / 3 : 0;
      if (g > 0 && (!m || g > m.g)) m = { g, e: this.ejs().find(x => x.id === +k.split('-')[0]), v, u }; }
    return m?.e ? m : null;
  },
  fin(min) {
    const d = S.dia, c = conteoSeries(d, S.sesion), todo = (!c.total || c.hechas >= c.total) && this.entero(), hechos = this.ejs().filter(e => Object.keys(S.sesion.regs || {}).some(k => k.startsWith(e.id + '-'))), zs = Portada.zonas(hechos.length ? { bloques_sesion: [{ tipo: 'fuerza', ejercicios_sesion: hechos }] } : d), m = this.mejora();
    const L = Portada.semana(), nOk = L.filter(o => o.x || (o.d.id === d.id && todo)).length, sg = L.find(o => !o.x && o.d.id !== d.id), i = hoyIdx(), f = x => `${fmtNum(x.kg, 2)} kg × ${x.repeticiones}`;
    const dat = [min && [min, min === 1 ? 'minuto' : 'minutos'], c.total && [todo ? c.total : `${c.hechas} de ${c.total}`, 'series'], L.length && [`${nOk} de ${L.length}`, 'esta semana']].filter(Boolean);
    return `<div class="se-fin"><div class="se-fin-top">${hechos.length ? Portada.figura(zs, 'oro') : Portada.imagen(d, 'oro')}<div class="en-tit"><span>${esc(nomDia(d) || 'Entreno')}</span><h2>${todo ? 'Esto ya es tuyo' : 'Lo dejas a medias'}</h2><div class="en-dat">${dat.map(([a, b]) => `<span><b>${esc(a)}</b>${b}</span>`).join('')}</div></div></div>
      ${m ? `<div class="se-mej">${ejDe(m.e).imagen_url ? `<img src="${esc(ejDe(m.e).imagen_url)}" alt="" onerror="this.remove()">` : ''}<span class="grow"><b>Más que la última vez</b><span>${esc(ejDe(m.e).nombre || '')}: ${f(m.v)}. Antes, ${f(m.u)}</span></span></div>` : ''}
      <div class="se-q">${Consultas.vFinEntreno(null, false)}</div><button class="btn full" data-act="guardarSesion">Guardar y salir</button>
      ${sg ? `<p class="se-sg">Lo próximo: ${esc(Portada.nom(sg.d))}${sg.k != null && sg.k > i ? `, ${sg.k === i + 1 ? 'mañana' : 'el ' + DSEM_L[sg.k]}` : ''}</p>` : ''}</div>`;
  }
};
