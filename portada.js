/* ===== Portada de Entreno (v724) =====
   Lo que ve el alumno al entrar en «Entreno»: qué toca hoy, para qué sirve (con las palabras de Jesús), qué hacer si hoy no puede y su semana.
   No guarda nada por su cuenta: usa las mismas acciones de siempre (abrirDia, retomar, cambiarDias…). Lo demás de la pestaña sigue debajo, recogido. */
const Portada = {
  /* Zona → figura donde se ve (esp = de espaldas, fre = de frente) y cómo se nombra */
  Z: { gluteo: ['esp', 'glúteo'], isquios: ['esp', 'isquios'], gemelos: ['esp', 'gemelos'], dorsal: ['esp', 'dorsal'], espalda: ['esp', 'espalda alta'], cuadriceps: ['fre', 'cuádriceps'], abdomen: ['fre', 'abdomen'], pecho: ['fre', 'pecho'], hombro: ['', 'hombro'], brazo: ['', 'brazo'] },
  GR: { gluteo: ['gluteo'], isquios: ['isquios'], gemelos: ['gemelo'], dorsal: ['dorsal'], espalda: ['escap', 'lumbar'], cuadriceps: ['cuadriceps'], abdomen: ['core', 'abdomen'], pecho: ['pecho'], hombro: ['hombro'], brazo: ['biceps', 'triceps'] },
  ELLA: { cuadriceps: 'piernas', gemelos: 'gemelos', abdomen: 'abdomen', pecho: 'pecho', hombro: 'hombro', brazo: 'brazo' },
  TEMA: { completo: ['pecho', 'abdomen', 'cuadriceps', 'hombro'], core: ['abdomen'], pierna_cadera: ['gluteo', 'isquios'], pierna_rodilla: ['cuadriceps'], pierna_gluteo: ['gluteo', 'isquios'], pierna_delante: ['cuadriceps'], pierna_detras: ['gluteo', 'isquios', 'gemelos'], sup_completo: ['pecho', 'hombro', 'brazo'], pierna_completo: ['cuadriceps', 'gluteo'], sup_pecho: ['pecho'], sup_brazos: ['brazo'], sup_hombros: ['hombro'], sup_espalda: ['dorsal'], sup_espalda_alta: ['espalda'] },
  sexo: () => sexoDe(S.d?.uid || S.obj?.id || S.user?.id),
  /* Zonas que trabaja un día, de más a menos series. Manda lo que hay en sus ejercicios; sin ejercicios, la temática del día */
  zonas(d) {
    const p = {}; (d?.bloques_sesion || []).filter(b => b.tipo === 'fuerza').forEach(b => (b.ejercicios_sesion || []).forEach(e => { const x = ejDe(e), pr = { nombre: '', musculo: x.musculo || '' }, n = +e.series || 1;
      let k = Object.keys(this.GR).filter(z => x.musculo && this.GR[z].some(g => grupoEjOk(pr, g))); if (!k.length) k = Object.keys(this.GR).filter(z => this.GR[z].some(g => grupoEjOk(x, g)));
      k.forEach(z => { p[z] = (p[z] || 0) + n; }); }));
    const mx = Math.max(0, ...Object.values(p)); if (mx) return Object.keys(p).filter(z => p[z] >= mx * .34).sort((a, b) => p[b] - p[a]).slice(0, 5);
    if (this.cardio(d)) return ['cuadriceps'];
    const nada = !(d?.bloques_sesion || []).length; return nada && d ? this.TEMA[temaDe(d, this.sexo())] || [] : [];
  },
  /* La figura: piedra, con las zonas en azul (hoy) u oro (hecho) */
  figura(zs, tono) {
    const ella = this.sexo() === 'm'; let fig = 'muj', capas = [];
    const c = f => zs.reduce((t, z, i) => t + (this.Z[z][0] === f ? 10 - i : 0), 0), detras = c('esp') > c('fre');
    /* Ella: de frente, la suya; si el día es de espalda o glúteo, la del hombre de espaldas (no hay figura de mujer de espaldas) */
    if (ella && !detras) capas = [...new Set(zs.map(z => this.ELLA[z]).filter(Boolean))];
    else { fig = detras ? 'esp' : 'fre'; capas = zs.filter(z => !this.Z[z][0] || this.Z[z][0] === fig); }
    const im = (n, c = '') => `<img src="img/entreno/${fig}_${n}.webp" alt=""${c ? ` class="${c}"` : ''}>`;
    return `<span class="en-fig ${fig}" aria-hidden="true">${im('base')}${capas.map(z => im(z, tono)).join('')}</span>`;
  },
  /* Día de partido: en lugar de la estatua sale él, con su foto de perfil. Sin foto (o si no carga), se queda la estatua */
  foto: () => (S.obj ? (S.c?.perfiles || []).find(p => p.id === S.obj.id) : S.perfil)?.foto_url || '',
  conFoto(fig) { const f = this.foto(); return f ? `<span class="en-yo"><img src="${esc(f)}" alt="Tu foto" onerror="this.parentNode.remove()"></span>${fig}` : fig; },
  /* Días que no son de musculación (correr, cardio, movilidad, fútbol…): en lugar del maniquí, una imagen del tema.
     1.º la foto que Jesús subió en «Portadas de entreno»; 2.º la de la actividad (correr al aire, cuestas, escaleras, bici, remo…) o la del bloque; 3.º el balón en fútbol */
  imagen(d, tono) {
    const b = d?.bloques_sesion || []; if (!b.length && !d || b.some(x => x.tipo === 'fuerza') || (!b.length && this.zonas(d).length)) return this.figura(this.zonas(d), tono);
    const foto = u => `<span class="en-yo tem" aria-hidden="true"><img src="${esc(u)}" alt="" onerror="this.parentNode.remove()"></span>`, lam = u => `<span class="en-tem" aria-hidden="true"><img src="${esc(u)}" alt="" onerror="this.parentNode.remove()"></span>`;
    const mia = imgDia(d); if (mia) return foto(mia);
    const t = norm([d.titulo, d.foco, d.nombre, ...b.flatMap(x => [x.maquina, x.nombre])].filter(Boolean).join(' ')), c = b.find(x => x.tipo === 'cardio');
    if (/escaler/.test(t)) return foto('img/correr-escaleras.jpg'); if (/cuesta/.test(t)) return foto('img/correr-cuestas.jpg').replace('tem"', 'tem izq"');
    if (/bici|spinning|ciclo ?indoor/.test(t)) return lam('img/bloques/bici-cardio.jpg'); if (/\bremo\b/.test(t)) return lam('img/bloques/remo-cardio.jpg'); if (/cinta/.test(t)) return lam('img/bloques/cinta-inclinada-cardio.jpg');
    if ((c && esCorrer(c.maquina)) || /correr|carrera|rodaje|umbral|running|\bvam\b/.test(t)) return foto('img/correr-aire.jpg');
    const im = b.map(x => x.imagen_url || miniYoutube(x.video_url)).find(Boolean); if (im) return lam(im).replace('en-tem', 'en-tem lle');
    if (/futbol|partido|campo|balon/.test(t)) return '<span class="en-tem bal" aria-hidden="true"><span class="pt"></span></span>';
    return this.figura([], tono);
  },
  cardio: d => { const b = d?.bloques_sesion || []; return b.some(x => x.tipo === 'cardio') && !b.some(x => x.tipo === 'fuerza'); },
  nom: d => nomDia(d) || d?.foco || 'Entreno',
  /* Día de la semana (0 = lunes) en que cae cada entreno de su programa; null = sin día puesto */
  dias(DP) {
    const D = S.d, lunes = lunesDe(hoyISO()), pl = planDe(lunes), R = new Map(), ix = x => { const k = [0, 1, 2, 3, 4, 5, 6].find(k => esDia(x, norm(DSEM_L[k]))); return k == null ? null : k; };
    if (semanaFija(D.servicio)) { const asg = pl?.asig || {}, H = horarioDe(D.uid).plan || {}, PB = D.programaBase?.dias || [], k = d => norm(d?.titulo || d?.nombre || '');
      DP.forEach(x => { let v = ix(x); if (v == null && asg['i' + x.id] != null) v = +asg['i' + x.id]; if (v == null) { const b = PB.find(z => z.id === x.id) || PB.find(z => k(z) && k(z) === k(x)) || (!PB.length ? x : null); if (b && H[b.numero] !== '' && H[b.numero] != null) v = +H[b.numero]; } R.set(x.id, v); }); return R; }
    let PS = {}; try { const todos = this.todos(); PS = psDePlan(DP.slice().sort((a, b) => (a.numero || 0) - (b.numero || 0)), lunes, (D.sesiones || []).filter(x => !x.previa), id => todos.find(z => z.id === id), pl?.dias, pl?.asig) || {}; } catch (e) { }
    DP.forEach(x => { const v = ix(x); R.set(x.id, v ?? (PS[x.numero] ?? null)); }); return R;
  },
  /* Hora puesta en su horario (futbolistas), si la hay */
  hora(d) { const D = S.d; if (!semanaFija(D.servicio)) return ''; const a = planDe(lunesDe(hoyISO()))?.asig?.hora?.[d.id]; if (a) return hhmm(a); const PB = D.programaBase?.dias || [], k = x => norm(x?.titulo || x?.nombre || ''), b = PB.find(z => z.id === d.id) || PB.find(z => k(z) && k(z) === k(d)); return hhmm((b && horarioDe(D.uid).hora?.[b.numero]) || ''); },
  todos: () => [S.d.programa, S.d.programaBase, ...(S.d.contextos || []), ...(S.d.alternativos || [])].filter(Boolean).flatMap(q => q.dias || []),
  /* Su semana: cada entreno con su estado, en orden. Los hechos llevan el día en que los hizo */
  semana() {
    const D = S.d, hoy = hoyISO(), lunes = lunesDe(hoy), act = d => d && !d.oculto && !(d.tipo_dia === 'descanso' && !(d.bloques_sesion || []).length), DP = (D.programa?.dias || []).filter(act), Q = this.dias(DP), todos = this.todos();
    const oc = (() => { try { return ocultosAlt(DP, lunes, (D.sesiones || []).filter(x => !x.previa), x => todos.find(z => z.id === x.dia_id)?.numero); } catch (e) { return new Set(); } })(), hoyL = entrenosDeHoy();
    const ses = (D.sesiones || []).filter(x => !x.previa && x.fecha >= lunes && x.fecha <= hoy && x.estado !== 'parcial' && x.estado !== 'omitida'), us = new Set();
    const L = DP.map(d => { const x = ses.find(s => s.dia_id === d.id); if (x) us.add(x.id); return { d, x: x || null, k: x ? (fecha(x.fecha).getDay() + 6) % 7 : Q.get(d.id), hoy: !x && hoyL.some(h => h.d.id === d.id) }; }).filter(o => o.x || !oc.has(o.d.numero));
    ses.filter(s => !us.has(s.id)).forEach(s => { const d = todos.find(z => z.id === s.dia_id); if (d && act(d) && !L.some(o => o.d.id === d.id)) L.push({ d, x: s, k: (fecha(s.fecha).getDay() + 6) % 7, hoy: false }); });   /* hecho de otro contexto (p. ej. en casa): también cuenta */
    return L.sort((a, b) => (a.k ?? 9) - (b.k ?? 9) || (a.d.numero || 0) - (b.d.numero || 0));
  },
  datos(d) {
    const E = estimaDia(d), fz = (d.bloques_sesion || []).filter(b => b.tipo === 'fuerza').flatMap(b => b.ejercicios_sesion || []), nb = (d.bloques_sesion || []).length, se = fz.reduce((t, e) => t + (+e.series || 0), 0);
    return [E.min && [E.min, 'minutos'], fz.length ? [fz.length, fz.length === 1 ? 'ejercicio' : 'ejercicios'] : nb ? [nb, nb === 1 ? 'bloque' : 'bloques'] : null, se && [se, se === 1 ? 'serie' : 'series']].filter(Boolean);
  },
  /* Para qué sirve el entreno: lo que Jesús ha escrito (del día o de su temática). Si no hay nada escrito, solo se dicen las zonas */
  porque(d, zs) {
    const t = d.objetivo || S.temasDesc?.[temaDe(d, this.sexo())] || ''; if (t) return `<div class="ob-je en-je"><img src="icons/coach.jpg" alt="Jesús"><p>${esc(t)}</p></div>`;
    if (this.cardio(d)) return '<p class="en-li">Hoy es día de cardio.</p>';
    const n = zs.slice(0, 3).map(z => this.Z[z][1]); return n.length ? `<p class="en-li">Hoy trabajas ${esc(n.length > 1 ? n.slice(0, -1).join(', ') + ' y ' + n[n.length - 1] : n[0])}.</p>` : '';
  },
  lista(d) {
    const F = (d.bloques_sesion || []).flatMap(b => b.tipo === 'fuerza' ? (b.ejercicios_sesion || []).map(e => { const x = ejDe(e); return { im: x.imagen_url, n: x.nombre || 'Ejercicio', v: `${+e.series || 1} ${(+e.series || 1) === 1 ? 'serie' : 'series'}`, nota: e.nota }; })
      : [{ im: b.imagen_url || fotosCardio(b)[0] || miniYoutube(b.video_url), n: b.maquina || b.nombre || 'Bloque', v: String(b.duracion || '').length <= 12 ? b.duracion || '' : '', nota: '' }]);
    if (!F.length) return '';
    return `<section class="en-sec"><h2>Lo que harás</h2><div class="en-lis">${F.map(f => `<div class="en-ej">${f.im ? `<img src="${esc(f.im)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : '<span class="en-sin"></span>'}<span class="grow"><b>${esc(f.n)}</b>${f.nota ? `<small>Jesús: ${esc(f.nota)}</small>` : ''}</span><span class="en-v">${esc(f.v)}</span></div>`).join('')}
      <button type="button" class="en-ver" data-act="abrirDia" data-id="${d.id}">Verlo con detalle, sin empezar${OB_FL}</button></div></section>`;
  },
  tarjetas(L) {
    if (!L.length) return ''; const hoy = hoyISO(), lunes = lunesDe(hoy), i = hoyIdx(), nOk = L.filter(o => o.x).length, corto = k => ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'][k];
    const pts = S.d.servicio?.modulo_futbol ? (S.d.partidos || []).filter(p => p.fecha >= lunes && p.fecha <= sumaDias(lunes, 6) && !/no juega/i.test(p.competicion || '')).map(p => ({ p, k: (fecha(p.fecha).getDay() + 6) % 7 })) : [];
    const T = [...L, ...pts].sort((a, b) => (a.k ?? 9) - (b.k ?? 9)), n = T.length;
    const c = o => { if (o.p) return `<div class="en-dia par"><span class="en-d">${o.k === i ? 'Hoy' : corto(o.k)}</span>${this.foto() ? `<span class="en-mio" aria-hidden="true"><img src="${esc(this.foto())}" alt="" onerror="this.parentNode.remove()"><i class="pt"></i></span>` : ''}<span class="pt en-bal" aria-hidden="true"></span><span class="en-p"><b>Partido</b><small>${esc([o.p.rival, hhmm(o.p.hora)].filter(Boolean).join(', ') || 'Tu partido')}</small></span></div>`;
      const m = estimaDia(o.d).min, sub = o.x ? 'Hecho' : o.k != null && o.k < i && sumaDias(lunes, o.k) >= (S.d.servicio?.inicio || '') ? 'Pendiente' : m ? `${m} min` : '';
      return `<button type="button" class="en-dia${o.x ? ' ok' : o.hoy ? ' hoy' : ''}" data-act="abrirDia" data-id="${o.d.id}">${this.imagen(o.d, o.x ? 'oro' : 'azul')}<span class="en-d">${o.hoy ? 'Hoy' : o.k != null ? corto(o.k) : `Día ${o.d.numero || ''}`}</span>${o.x ? '<span class="en-ok"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg></span>' : ''}<span class="en-p"><b>${esc(this.nom(o.d))}</b><small>${sub}</small></span></button>`; };
    return `<section class="en-sec"><h2>Tu semana: ${nOk} de ${L.length}</h2><div class="en-sem n${n < 3 || n === 4 ? 2 : 3}">${T.map(c).join('')}</div>${this.puedeCambiar() ? '<button type="button" class="btn ghost full en-cam" data-act="cambiarDias">Cambiar mis días de esta semana</button>' : ''}</section>`;
  },
  puedeCambiar() {
    const D = S.d, lunes = lunesDe(hoyISO()), pr = ctxEnSemana(D.contextos || [], lunes) || D.programa; if (!usaPlan() || S.vista || S.obj || !pr?.dias?.length) return false;
    const DP = pr.dias.filter(d => !d.oculto), todos = this.todos(); return !DP.every(d => [0, 1, 2, 3, 4, 5, 6].some(k => esDia(d, norm(DSEM_L[k])))) && !!pendSemana(DP, lunes, (D.sesiones || []).filter(x => !x.previa), id => todos.find(z => z.id === id)).length;
  },
  /* Cabecera: dónde está en su proceso (alumno) o cuánto falta para el partido (futbolista) */
  cabeza() {
    const s = S.d.servicio, P = proceso(s); if (!P || P.antes || P.fuera) return '';
    const primera = P.semana === 1 && alumnoNuevo(s), M = s?.modulo_futbol ? mdDe(S.d.partidos || []) : null, t = M?.prox ? `${M.txt}${M.prox.rival && M.md !== 'MD' ? `, contra ${M.prox.rival}` : ''}` : P.cero ? 'Semana cero' : primera ? 'Tu primera semana' : `${nomCiclo(P.cc)}, semana ${P.vC} de ${P.vCs}`;
    return `<button type="button" class="en-blo" data-act="tab" data-t="proceso" aria-label="${esc(t)}. Ver tu proceso"><b>${esc(t)}</b>${OB_FL}${M?.prox ? '' : `<span class="en-bar">${P.ciclos.map(c => `<i style="flex:${c.sem}"><u style="width:${c.n < P.ciclo ? 100 : c.n === P.ciclo ? Math.round(P.semCiclo / c.sem * 100) : 0}%"></u></i>`).join('')}</span>`}</button>`;
  },
  marco: o => `<section class="en"><div class="en-top">${o.cab}${o.fig}<div class="en-tit"><span>${o.ey}</span><h1${(m => m > 11 ? ' class="xl"' : m > 9 || o.tit.length > 26 ? ' class="lg"' : m > 7 ? ' class="md"' : '')(Math.max(...o.tit.split(/\s+/).map(x => x.length)))}>${esc(o.tit)}</h1>${o.dat?.length ? `<div class="en-dat">${o.dat.map(([a, b]) => `<span><b>${esc(a)}</b>${esc(b)}</span>`).join('')}</div>` : ''}</div></div><div class="en-hoja">${o.hoja}</div></section>`,
  /* Aún sin programa: qué va a pasar y por dónde va. La valoración solo sale si su servicio la incluye */
  preparando() {
    const D = S.d, s = D.servicio, cit = (D.presenciales || []).filter(p => p.estado === 'programada' && p.fecha >= hoyISO()).sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')))[0];
    const P = [['Te conocemos', 'Tus medidas y lo que quieres conseguir', (D.mediciones || []).length > 0], ...(s?.valoracion_inicial ? [['Tu valoración', 'Vemos cómo te mueves y desde dónde partes', (D.valoraciones || []).length > 0]] : []), ['Tus primeros entrenos', 'Jesús los monta con lo que ha visto en ti', false]], ya = P.findIndex(x => !x[2]);
    const nom = (S.perfil?.nombre || '').split(' ')[0];
    return this.marco({ cab: '', fig: this.figura([], ''), ey: nom && !S.obj ? `Hola, ${esc(nom)}` : 'Entreno', tit: 'Preparando tu entreno', hoja: `<div class="ob-je en-je"><img src="icons/coach.jpg" alt="Jesús"><p>${ya === P.length - 1 ? 'Estoy preparando tu primer entreno. En cuanto esté, lo verás aquí.' : 'Antes de ponerte un entreno quiero conocerte. Vamos paso a paso.'}</p></div>
      <ol class="en-pasos">${P.map(([t, x, ok], i) => `<li class="${ok ? 'ok' : i === ya ? 'ya' : ''}"><span class="en-n">${ok ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>' : i + 1}</span><span class="grow"><b>${t}</b><small>${x}</small></span></li>`).join('')}</ol>
      ${cit ? `<div class="ob-fs"><button type="button" class="ob-fila" data-act="verPres" data-id="${cit.id}"><span class="ob-ic">${svg('cal')}</span><span class="grow"><b>${esc(noCuentaPres(cit) ? NomCita(cit) : cit.tipo || 'Entreno')} con Jesús</b><small>${esc(fLarga(cit.fecha).replace(/^./, c => c.toUpperCase()))}${cit.hora ? ', ' + hhmm(cit.hora) : ''}</small></span>${OB_FL}</button></div>` : ''}
      ${S.obj ? '' : '<button type="button" class="en-otro" data-act="tab" data-t="coach">Tengo una duda</button>'}` });
  },
  ver() {
    const D = S.d, hoy = hoyISO(), L = this.semana(), H = entrenosDeHoy(), act = (x => x ? (x.hecho ? null : x) : H.find(z => !z.hecho))(H.length > 1 && H.find(z => z.d.id === S.entSel)), verD = act?.d.id ?? S.entSel, cab = this.cabeza() + (H.length > 1 ? `<div class="en-dos" role="group" aria-label="Tus entrenos de hoy">${H.map((x, j) => `<button type="button" data-act="entDos" data-id="${x.d.id}" aria-pressed="${x.d.id === verD}"><small>${this.hora(x.d) || `Entreno ${j + 1}`}${x.hecho ? ', hecho' : ''}</small><b>${esc(this.nom(x.d))}</b></button>`).join('')}</div>` : ''), P = proceso(D.servicio), i = hoyIdx(), dSem = `Hoy, ${DSEM_L[i]}`;
    const sel = H.length > 1 ? H.find(x => x.d.id === S.entSel) : null, pres = (D.presenciales || []).find(p => p.fecha === hoy && p.estado === 'programada' && !noCuentaPres(p)), pt = D.servicio?.modulo_futbol && (D.partidos || []).find(p => p.fecha === hoy && !/no juega/i.test(p.competicion || ''));
    const rt = S.obj ? null : sesionARetomar(), dRt = rt && this.todos().find(z => z.id === rt.dia_id), sig = L.find(o => !o.x && !o.hoy && (o.k == null || o.k > i)) || L.find(o => !o.x && !o.hoy), nOk = L.filter(o => o.x).length;
    const cuando = o => o.k == null || o.k < i ? '' : o.k === i + 1 ? 'mañana' : `el ${DSEM_L[o.k]}`, empieza = d => `<button type="button" class="btn full" data-act="${S.vista || S.obj ? 'abrirDia' : 'entEmpezar'}" data-id="${d.id}">Empezar</button>`;
    const seguir = rt && dRt ? `<button type="button" class="btn full" data-act="retomar" data-id="${rt.id}">Continuar donde lo dejaste</button><button type="button" class="en-otro" data-act="salirParcial" data-id="${rt.id}">Dejarlo aquí</button>` : '';
    let o, d = null;
    if (seguir && !sel && (!act || act.d.id !== rt.dia_id)) { d = dRt; const z = this.zonas(d); o = { ey: 'Lo tienes a medias', tit: this.nom(d), fig: this.imagen(d, 'azul'), dat: this.datos(d), hoja: `${this.porque(d, z)}${seguir}` }; }
    else if (act) { d = act.d; const z = this.zonas(d), con = pres ? `Hoy${pres.hora ? ` a las ${hhmm(pres.hora)}` : ''}, con Jesús` : pt ? 'Hoy, día de partido' : dSem;
      o = { ey: con, tit: this.nom(d), fig: this.imagen(d, 'azul'), dat: this.datos(d), hoja: `${this.porque(d, z)}${P && !P.antes && (P.cero || (P.semana === 1 && alumnoNuevo(D.servicio))) ? `<p class="en-li s">Es tu ${P.cero ? 'semana cero' : 'primera semana'}: ve sin prisa y apunta lo que levantes. ${P.cero ? 'Aún no cuenta para tus objetivos, pero con eso' : 'Con eso'} Jesús ajusta los siguientes.</p>` : ''}${rt?.dia_id === d.id && seguir || empieza(d) + (S.obj ? '' : `<button type="button" class="en-otro" data-act="entOtro" data-id="${d.id}">Hoy no puedo hacer este</button>`)}` }; }
    else if (H.length) { const h = (sel || H[H.length - 1]).d, otro = H.find(x => !x.hecho), fin = nOk >= L.length;
      o = { ey: 'Hecho', tit: this.nom(h), fig: this.imagen(h, 'oro'), dat: [], hoja: `<p class="en-li">${otro ? `Uno hecho. Hoy te queda ${esc(this.nom(otro.d))}.` : fin ? `Has completado tu semana: ${nOk} de ${L.length}.` : `Ya llevas ${nOk} de ${L.length} esta semana.`}</p>${sig ? `<div class="ob-fs">${obraFila(`data-act="abrirDia" data-id="${sig.d.id}"`, svg('entreno'), esc(this.nom(sig.d)), `Lo próximo${cuando(sig) ? ', ' + cuando(sig) : ''}`)}</div>` : ''}<button type="button" class="en-otro" data-act="abrirDia" data-id="${h.id}">Ver lo que has hecho</button>${(x => x && !S.obj && !S.vista ? `<button type="button" class="en-otro s" data-act="noHecho" data-id="${x.id}">No lo he hecho, quitarlo</button>` : '')((D.sesiones || []).find(q => q.dia_id === h.id && q.fecha === hoy && !q.previa && esCompleta(q)))}` }; }
    else if (pres || pt) o = { ey: pres ? (pres.hora ? `Hoy a las ${hhmm(pres.hora)}` : 'Hoy') : (pt.hora ? `A las ${hhmm(pt.hora)}` : dSem), tit: pres ? 'Entrenas con Jesús' : 'Hoy juegas', fig: this.figura([], ''), dat: [], hoja: `${pt && !pres ? `<div class="ob-pt">${vPartidoXL(pt, D.servicio)}</div>` : `<div class="ob-fs">${obraFila(`data-act="verPres" data-id="${pres.id}"`, svg('cal'), esc(pres.tipo || 'Entreno con Jesús'), esc(pres.lugar && !esEnlace(pres.lugar) ? pres.lugar : 'Ver la cita'))}</div>`}` };
    else if (!sig) { const z = [...new Set(L.flatMap(q => this.zonas(q.d)))]; o = { ey: L.length ? `${nOk} de ${L.length}` : dSem, tit: L.length ? 'Semana completa' : 'Hoy no tienes entreno', fig: this.figura(z, 'oro'), dat: [], hoja: `<p class="en-li">${L.length ? 'Has hecho todos tus entrenos de esta semana. Ahora toca descansar.' : 'Esta semana no tienes entrenos puestos.'}</p>` }; }
    else { const atras = sig.k == null || sig.k < i, z = this.zonas(sig.d); if (atras) d = sig.d;
      o = atras ? { ey: 'Tu siguiente entreno', tit: this.nom(d), fig: this.imagen(d, 'azul'), dat: this.datos(d), hoja: `${this.porque(d, z)}${empieza(d)}${S.obj ? '' : `<button type="button" class="en-otro" data-act="entOtro" data-id="${d.id}">Hoy no puedo hacer este</button>`}` }
        : { ey: dSem, tit: 'Descanso', fig: this.figura([], ''), dat: [], hoja: `<p class="en-li">Descansar también es parte de tu plan. El próximo es ${cuando(sig)}.</p><div class="ob-fs">${obraFila(`data-act="abrirDia" data-id="${sig.d.id}"`, svg('entreno'), esc(this.nom(sig.d)), 'Verlo o adelantarlo a hoy')}</div>` }; }
    if (pt) o.fig = this.conFoto(o.fig);
    return this.marco({ ...o, cab }) + (d ? this.lista(d) : '') + this.tarjetas(L);
  },
  /* «Hoy no puedo hacer este»: salidas que ya existen, juntas y con palabras de él */
  otro(id) {
    const L = this.semana().filter(o => !o.x && o.d.id !== id), alt = (S.d.alternativos || []).flatMap(c => (c.dias || []).filter(d => (d.bloques_sesion || []).length).map(d => ({ c, d }))), f = (at, ic, t, s) => obraFila(at, ic, t, s);
    abrirSheet(`<div class="stack en-sh"><h2>¿Qué te pasa hoy?</h2><div class="ob-fs">
      ${this.puedeCambiar() ? f('data-act="cambiarDias"', svg('cal'), 'Prefiero otro día', 'Muévelo dentro de esta semana') : f('data-act="tab" data-t="coach"', svg('cal'), 'Prefiero otro día', 'Díselo a Jesús y lo cambia')}
      ${alt.map(({ c, d }) => f(`data-act="abrirDiaAlt" data-p="${c.id}" data-id="${d.id}"`, svg('entreno'), esc(this.nom(d)), esc(`${c.contexto_nombre || c.nombre || 'Alternativo'}: cuenta igual en tu semana`))).join('')}
      ${L.slice(0, 4).map(o => f(`data-act="abrirDia" data-id="${o.d.id}"`, svg('entreno'), esc(`Hacer ${this.nom(o.d)}`), 'Es otro de tu semana')).join('')}
      ${f('data-act="tab" data-t="coach"', svg('coach'), 'Me duele algo', 'Cuéntaselo a Jesús antes de empezar')}</div><button type="button" class="btn ghost full" data-act="cerrarSheet">Al final sí lo hago</button></div>`);
    document.querySelector('.en-sh')?.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !['cambiarDias', 'cerrarSheet'].includes(b.dataset.act)) cerrarSheet(); });   /* al elegir, la hoja se cierra sola */
  },
  /* Un toque menos: abre el entreno y arranca (el alumno ya ha visto en la portada lo que va a hacer) */
  async empezar(id) { await abrirDia(id); if (S.dia?.id === id && S.previa === id && !S.sesion?.finMin) { S.previa = null; render(); window.scrollTo(0, 0); if (!S.sesion.inicio) empezarCrono(); } }
};
