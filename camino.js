/* ===== Tu proceso y Progreso (v731) =====
   Tu proceso: de abajo arriba, del punto A (cómo empezó) al punto B (su objetivo), con sus bloques y los focos de alimentación de cada uno.
   Progreso: lo que lleva hecho (el cuerpo se tiñe de oro con sus series), su cuerpo de A a B, su fuerza y su constancia. Solo datos reales suyos: lo que falta se dice, no se rellena. */
const Camino = {
  ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>',
  mes: f => fecha(f).toLocaleDateString('es-ES', { month: 'long' }) + (f.slice(0, 4) !== hoyISO().slice(0, 4) ? ` de ${f.slice(0, 4)}` : ''),
  /* Punto B en una frase: su objetivo medible si Jesús lo fijó; si no, el objetivo escrito en su hoja de ruta */
  meta() {
    const o = S.d.medObj, t = objetivoDe(S.d.ruta), pr = CAMPOS_OBJ.find(([k]) => k === 'grasa_pct' && o?.[k] != null) || CAMPOS_OBJ.find(([k]) => k === 'peso' && o?.[k] != null) || CAMPOS_OBJ.find(([k]) => o?.[k] != null);
    if (pr) return { t: pr[0] === 'grasa_pct' ? `Llegar al ${fmtNum(+o.grasa_pct)}\u00a0% de grasa` : pr[0] === 'peso' ? `Llegar a ${fmtNum(+o.peso)} kg` : `${pr[1]}: ${fmtNum(+o[pr[0]])}${pr[2]}`, x: t, f: o.fecha };
    return t ? { t, x: '', f: null } : null;
  },
  plato(t) { const n = norm(t || ''); return 'img/platos/' + (/cen(a|ar)\b/.test(n) ? '_cena' : /desayun/.test(n) ? '_desayuno' : /meriend|picot|picar|fruta|snack/.test(n) ? '_merienda' : /agua/.test(n) ? 'bebida' : '_comida') + '.webp'; },
  proceso() {
    const s = S.d.servicio || {}, P = proceso(s), hoy = hoyISO(); if (!P) return '<div class="card empty">Jesús aún no ha fijado la fecha de inicio de tu proceso.</div>';
    const B = this.meta(), C = P.ciclos, nu = s.modulo_nutricion ? NuBloques.de(s) : [], ult = C[C.length - 1], N = C.length, H = i => C[i].n === P.ciclo && !P.antes && !P.fuera ? 250 : 206;
    const cita = (S.d.presenciales || []).filter(p => p.estado === 'programada' && p.fecha >= hoy && /revisi/i.test(p.tipo || '')).sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
    /* de arriba (futuro) abajo (pasado) */
    const orden = C.map((c, i) => i).reverse(), pos = []; let y = 40; orden.forEach((i, k) => { const h = H(i); pos[i] = { x: k % 2 ? 73 : 27, y: y + h / 2 }; y += h; }); const alto = y + 170, A = { x: orden.length % 2 ? 73 : 27, y: y + 84 };
    const curva = (a, b) => { const m = (a.y + b.y) / 2; return `M${a.x} ${a.y}C${a.x} ${m} ${b.x} ${m} ${b.x} ${b.y}`; }, est = i => P.fuera || C[i].fin < hoy ? 'ya' : C[i].n === P.ciclo && !P.antes ? 'aq' : 've';
    const camino = [[{ x: 78, y: -40 }, pos[N - 1], P.fuera ? 'ya' : 've'], ...orden.slice(0, -1).map(i => [pos[i], pos[i - 1], est(i) === 've' ? 've' : 'ya']), [pos[0], A, P.antes ? 've' : 'ya']];
    const zs = [...new Set((S.d.programa?.dias || []).flatMap(d => Portada.zonas(d)))].slice(0, 5);
    const nodo = i => { const c = C[i], e = est(i), p = pos[i], der = p.x < 50, nom = c.sinPlan ? 'Tu siguiente bloque' : c.nombre && !/^(ciclo|bloque) \d+$/i.test(c.nombre) ? c.nombre : `Bloque ${c.n}`, cl = p.y / alto < .42, L = nu.filter(b => b.ini <= c.fin && b.fin >= c.ini).slice(0, 3);
      const pct = Math.max(3, P.pctCiclo), dentro = e === 've' ? `<b class="num">${c.n}</b>` : (s.modulo_entreno ?? true) ? Portada.figura(e === 'aq' ? zs : [], e === 'aq' ? 'azul' : 'oro') : `<b class="num" style="color:#F3CF5E">${c.n}</b>`;
      return `<div class="ca-n ${e}" style="left:${p.x}%;top:${p.y}px"><div class="ca-c">${dentro}</div>${e === 'aq' ? `<svg class="ca-aro" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46.500" style="stroke-width:3.600"/><circle class="v" cx="50" cy="50" r="46.500" pathLength="100" stroke-dasharray="${pct} 100" transform="rotate(-90 50 50)" style="stroke-width:3.600"/></svg>` : e === 'ya' ? `<span class="ca-ok">${this.ok}</span>` : ''}</div>
        <div class="ca-t${cl ? ' cl' : ''}" style="top:${p.y}px;${der ? (e === 'aq' ? 'left:58%;width:39%' : 'left:52%') : 'left:20px'}">${e === 'aq' ? '<span class="pi">Estás aquí</span>' : ''}<b>${esc(nom)}</b>${e === 'aq' ? (P.cero ? 'Semana cero: aterrizar sin prisa' : `Semana ${P.vC} de ${P.vCs}`) : e === 'ya' ? `Hecho en ${this.mes(c.fin)}` : c.sinPlan ? (cita ? `Lo decidís juntos en la revisión del ${esc(fCorta(cita.fecha))}` : 'Lo decidís juntos en tu revisión') : `${c.sem} ${c.sem === 1 ? 'semana' : 'semanas'}, desde el ${esc(fCorta(c.ini))}`}${c.objetivo && e !== 'ya' ? `<span style="display:block;margin-top:4px">${esc(c.objetivo.length > 70 ? c.objetivo.slice(0, 68) + '…' : c.objetivo)}</span>` : ''}
          ${L.length ? `<ul>${L.map(b => `<li><img src="${this.plato(b.t)}" alt="">${esc(b.t)}</li>`).join('')}</ul>` : ''}</div>`; };
    const m = S.d.mediciones || [], d = k => delta(serie(m, k)), fig = (v, u, t) => v == null ? '' : `<span><b>${v > 0 ? '+' : v < 0 ? '−' : ''}${fmtNum(Math.abs(v))}${u}</b>${t}</span>`, ent = this.entrenos(s.inicio), pl = s.modulo_nutricion ? Platos.creaciones().length : 0, pie = [fig(d('peso'), ' kg', 'de peso'), fig(d('grasa_pct'), ' %', 'de grasa'), ent ? `<span><b>${ent}</b>${ent === 1 ? 'entreno' : 'entrenos'}</span>` : '', pl ? `<span><b>${pl}</b>${pl === 1 ? 'plato creado' : 'platos creados'}</span>` : ''].filter(Boolean).slice(0, 4);
    const t = B?.t || 'Tu objetivo', fB = B?.f || (P.sinFin ? null : ult.fin), prog = S.d.programaBase || S.d.programa;
    return `<section class="ca" style="--c1:${Math.round(150 / (alto + 260) * 100)}%;--c2:${Math.round(330 / (alto + 260) * 100)}%"><span class="ca-sol" aria-hidden="true"></span>
      <div class="ca-b"><p>Tu punto B${fB ? `, en ${esc(this.mes(fB))}` : ''}</p><h1 class="${t.length > 90 ? 'xl' : t.length > 44 ? 'l' : ''}">${esc(t)}</h1>${!B ? '<p style="font-weight:500;margin-top:6px">Lo fijáis juntos en tu revisión</p>' : ''}</div>
      <div class="ca-m" style="height:${alto}px"><svg viewBox="0 0 100 ${alto}" preserveAspectRatio="none" aria-hidden="true">${camino.map(([a, b, e]) => `<path d="${curva(a, b)}" stroke="${e === 've' ? '#fff' : '#D4AF37'}" stroke-width="${e === 've' ? 4 : 7}"${e === 've' ? ' stroke-dasharray="1 12"' : ''}/>`).join('')}</svg>${orden.map(nodo).join('')}
        <div class="ca-n ya" style="left:${A.x}%;top:${A.y}px"><div class="ca-c"><b class="num" style="color:#F3CF5E">A</b></div></div><div class="ca-t" style="top:${A.y}px;${A.x < 50 ? 'left:52%' : 'left:20px'}"><b>Tu punto A</b>${P.antes ? `Empiezas el ${esc(fCorta(s.inicio))}` : `${this.mes(s.inicio).replace(/^./, c => c.toUpperCase())}${(x => x ? `: ${x}` : '')(this.puntoA())}`}</div></div>
      ${pie.length ? `<div class="ca-a">${pie.join('')}</div>` : ''}</section>
      ${B?.x ? `<section class="section"><div class="ob-je"><img src="icons/coach.jpg" alt="Jesús"><p>${esc(B.x)}</p></div></section>` : ''}
      ${prog ? `<section class="section ob-mas ca-de"><details><summary><span class="grow"><b>Tus bloques, con sus fechas</b><small>El detalle de cada uno</small></span>${OB_FL}</summary><div class="mas-in" style="columns:1">${vLineaTiempo(s, 'Tus bloques', false, prog)}</div></details></section>` : ''}`;
  },
  puntoA() { const m = (S.d.mediciones || []).slice().sort((a, b) => a.fecha.localeCompare(b.fecha))[0]; return m ? [m.peso != null && `${fmtNum(+m.peso)} kg`, m.grasa_pct != null && `${fmtNum(+m.grasa_pct)} % de grasa`].filter(Boolean).join(' y ') : ''; },
  /* Entrenos hechos desde una fecha: solo se enseña si se tienen todos (la app carga los últimos 60 días más su trimestre) */
  sesiones() { const m = new Map(); [...(S.d.muro?.sesiones || []), ...(S.d.sesiones || [])].forEach(x => { if (!x.previa && x.estado !== 'omitida') m.set(x.id, x); }); return [...m.values()]; },
  entrenos(desde) { const T = muroTramo(S.d.servicio), lim = [sumaDias(hoyISO(), -60), T && !S.d.servicio?.modulo_futbol ? T.ini : '9'].sort()[0]; return !desde || desde < lim ? 0 : this.sesiones().filter(x => x.fecha >= desde && esCompleta(x)).length; },

  /* ---------- Progreso ---------- */
  hecho(L, dias = Portada.todos(), sx) {   /* series hechas por zona del maniquí, según el músculo objetivo de cada ejercicio; M: por músculo, para el coach */
    const Z = {}, M = {}; let series = 0;
    L.forEach(x => { const d = dias.find(z => z.id === x.dia_id); if (!d) return; const f = x.estado === 'parcial' ? (x.series_total ? (x.series_hechas || 0) / x.series_total : .5) : 1;
      (d.bloques_sesion || []).filter(b => b.tipo === 'fuerza').flatMap(b => b.ejercicios_sesion || []).forEach(e => { const n = (+e.series || 0) * f, m = Ses.musculo(e, sx); series += n; if (m) M[m.nom || 'Otros'] = (M[m.nom || 'Otros'] || 0) + n; if (m?.f) m.f[1].split(' ').forEach(z => { const k = `${m.f[0]}_${z}`; Z[k] = (Z[k] || 0) + n; }); }); });
    return { Z, M, series: Math.round(series) };
  },
  figura(f, Z, max) { const im = (n, st) => `<img src="img/entreno/${f}_${n}.webp" alt=""${st ? ` class="oro" style="${st}"` : ''}>`; return `<span class="en-fig ${f}" aria-hidden="true">${im('base')}${Object.entries(Z).filter(([k]) => k.startsWith(f + '_')).map(([k, v]) => im(k.slice(f.length + 1), `opacity:${(.3 + .7 * Math.sqrt(v / max)).toFixed(2)}`)).join('')}</span>`; },
  medidas(med, o) { return [['peso', 'Peso', ' kg'], ['grasa_pct', 'Grasa', ' %'], ['cintura', 'Cintura', ' cm']].map(([k, t, u]) => { const p = serie(med, k); if (!p.length) return ''; const a = p[0].v, h = p[p.length - 1].v, m = o?.[k] != null ? +o[k] : null, dif = h - a;
      const q = m != null && Math.abs(m - a) > .05 ? Math.max(0, Math.min(1, (h - a) / (m - a))) : null, llega = m != null && (q === 1 || Math.abs(h - m) < .05);
      return `<div class="pr-ab"><div class="c"><b>${t}</b><strong>${fmtNum(h)}${u}</strong></div>${q != null ? `<div class="pr-l" role="img" aria-label="De ${fmtNum(a)} a ${fmtNum(m)}${u}: vas por ${fmtNum(h)}"><i style="width:${q * 100}%"></i><u style="left:${q * 100}%"></u>${q < 1 ? '<s></s>' : ''}</div><div class="pr-p"><span>Punto A <b>${fmtNum(a)}</b></span><span>Punto B <b>${fmtNum(m)}</b></span></div><p class="pr-le" style="margin:6px 0 0">${llega ? 'Lo has conseguido' : `Te quedan ${fmtNum(Math.abs(h - m))}${u}`}</p>` : `<p class="pr-le" style="margin:4px 0 0">${p.length < 2 ? '' : m != null && Math.abs(h - m) <= 1 ? 'En su objetivo' : Math.abs(dif) < .05 ? `Igual que en ${this.mes(p[0].f)}` : `${dif > 0 ? '+' : '−'}${fmtNum(Math.abs(dif))}${u} desde ${this.mes(p[0].f)}`}</p>`}</div>`; }).join(''); },
  cuerpo() {
    const med = conKgGrasa(S.d.mediciones || []), o = S.d.medObj, L = this.medidas(med, o).replaceAll('En su objetivo', 'Lo mantienes, que es tu objetivo'), g = vGraficaComp(S.d.mediciones || [], S.perfil, o);
    return `<section class="en-sec pr-s"><h2>Tu cuerpo</h2>${L ? `<div class="card">${L}${med.length < 2 ? '<p class="pr-le">Son tus primeras medidas. En las próximas verás aquí el cambio.</p>' : ''}${g && med.length > 1 ? `<details class="pr-ev"${S.prEv ? ' open' : ''}><summary><b>Ver mi evolución</b>${OB_FL}</summary>${g}${vObjetivoResto(o, S.d.mediciones)}</details>` : ''}</div>` : '<div class="card empty">Aún no hay mediciones. Jesús te las tomará en vuestra próxima cita.</div>'}<button type="button" class="en-otro" data-act="misMedidas">Añadir mis medidas</button></section>`;
  },
  /* Fuerza: la mejor serie de sus primeras sesiones y la mejor de las últimas, en los ejercicios que más repite */
  async cargaFuerza(u = S.d?.uid, sv = S.d?.servicio, fin) {
    /* fin = qué hacer al tener los datos (el coach pinta en su ficha) */ if (!u || S.prF?.u === u || S._prCarga === u) return; S._prCarga = u; let L = [];
    try { const pide = c => sb.from('registros_series').select(c).eq('alumno_id', u).gt('kg', 0).order('creado_at', { ascending: false }).limit(3000);
      const r = await conRespaldo(() => pide('kg,repeticiones,creado_at,ejercicio_nombre,ejercicios_sesion(ejercicios(nombre,imagen_url))'), () => pide('kg,repeticiones,creado_at,ejercicios_sesion(ejercicios(nombre,imagen_url))'));
      if (r.error) throw r.error; const m = {}; (r.data || []).forEach(x => { const e = x.ejercicios_sesion?.ejercicios, n = e?.nombre || x.ejercicio_nombre; if (!n || !x.repeticiones) return; const f = String(x.creado_at).slice(0, 10); if (semCero(sv, f)) return; const o = m[n] ||= { n, im: '', d: {} }; o.im ||= e?.imagen_url || ''; const v = { kg: +x.kg, r: +x.repeticiones, f, q: +x.kg * (1 + Math.min(12, +x.repeticiones) / 30) }; if (!o.d[f] || v.q > o.d[f].q) o.d[f] = v; });
      L = Object.values(m).map(o => { const D = Object.values(o.d).sort((a, b) => a.f.localeCompare(b.f)), n = D.length; if (n < 3) return null; const mejor = l => l.reduce((a, b) => b.q > a.q ? b : a); const pr = n >= 5 ? mejor(D.slice(0, -3)) : null; return { n: o.n, im: o.im, v: n, quieto: !!pr && mejor(D.slice(-3)).q <= pr.q * 1.005, f: D[n - 1].f, a: mejor(D.slice(0, Math.min(2, n - 1))), b: mejor(D.slice(-2)) }; }).filter(Boolean).sort((a, b) => b.v - a.v).slice(0, 6).sort((a, b) => b.b.q / b.a.q - a.b.q / a.a.q);
    } catch (e) { console.warn('[fuerza]', e); }
    S.prF = { u, L }; S._prCarga = null; if (fin) return fin(); const x = document.getElementById('pr-fuerza'); if (x) x.innerHTML = this.vFuerza();
  },
  /* ---------- Coach: radiografía del bloque (arriba en la ficha) ----------
     Tres preguntas antes de tocar un programa: qué está trabajando de verdad, si sube y dónde se ha quedado parado. Solo cuenta lo que ha marcado como hecho */
  radio(f, a, P) {
    const dentro = P && !P.antes && !P.fuera, hoy = hoyISO(), ini = dentro ? P.cc.ini : sumaDias(hoy, -55), sx = a.sexo === 'mujer' ? 'm' : a.sexo === 'hombre' ? 'h' : '', dias = [...(f.programas || []), ...(f.contextos || []), ...(f.guardados || [])].flatMap(q => q.dias || []);
    const L = (f.todas || []).filter(x => !x.previa && x.estado !== 'omitida' && x.fecha >= ini && x.fecha <= hoy), H = this.hecho(L, dias, sx), n = L.filter(esCompleta).length, sem = Math.max(1, Math.ceil((Math.round((fecha(hoy) - fecha(ini)) / 864e5) + 1) / 7)), mx = Math.max(1, ...Object.values(H.Z));
    const M = Object.entries(H.M).map(([k, v]) => [k, v / sem]).sort((x, y) => y[1] - x[1]).slice(0, 8), mm = Math.max(1, ...M.map(x => x[1]));
    /* lo que su programa tiene puesto y en este bloque no ha hecho nunca */
    const pr = patronSemana(f, lunesDe(hoy)).pr, puestos = [...new Set((pr?.dias || []).filter(d => !d.oculto).flatMap(d => (d.bloques_sesion || []).filter(b => b.tipo === 'fuerza').flatMap(b => b.ejercicios_sesion || []).map(e => Ses.musculo(e, sx)?.nom)).filter(Boolean))], falta = n >= 2 ? puestos.filter(k => !H.M[k]) : [];
    if (S.prF?.u !== a.id) setTimeout(() => this.cargaFuerza(a.id, f.srv, () => { const x = document.getElementById('ra-fz'); if (x && S.ficha?.id === a.id) x.innerHTML = this.radioFz(a.id); }), 0);
    return `<section class="ra"><div class="ra-f" aria-hidden="true">${this.figura(sx === 'm' ? 'muj' : 'fre', H.Z, mx)}${this.figura('esp', H.Z, mx)}</div>
      <div class="ra-m"><span class="ra-e">${dentro ? `Este bloque, semana ${P.vC} de ${P.vCs}` : 'Últimas 8 semanas'}</span><h3>${n} ${n === 1 ? 'entreno' : 'entrenos'}, ${fmtNum(H.series, 0)} series</h3>${M.length ? `<small>Series por semana, de media</small>${M.map(([k, v]) => `<div class="ra-b"><span>${esc(k)}</span><i><u style="width:${v / mm * 100}%"></u></i><b>${fmtNum(v, v < 10 ? 1 : 0)}</b></div>`).join('')}` : '<p>Todavía no ha marcado ninguna serie en este bloque.</p>'}${falta.length ? `<p class="ra-av">En su programa y sin hacer: ${esc(falta.join(', ').toLowerCase())}.</p>` : ''}</div>
      <div class="ra-z"><span class="ra-e">Su fuerza</span><div id="ra-fz">${this.radioFz(a.id)}</div><button type="button" class="ra-l" data-act="fTab" data-t="progreso">Ver su progreso</button></div></section>`;
  },
  /* ---------- Coach: Progreso de la ficha, con las mismas piezas que ve el alumno ---------- */
  progCoach(f, a, modE) {
    const med = conKgGrasa((f.med || []).slice().sort((x, y) => x.fecha.localeCompare(y.fecha))), m = this.medidas(med, f.medObj).replaceAll('Te quedan', 'Le quedan').replaceAll('Lo has conseguido', 'Lo ha conseguido');
    if (modE && S.prF?.u !== a.id) setTimeout(() => this.cargaFuerza(a.id, f.srv, () => { const x = document.getElementById('pc-fz'); if (x && S.ficha?.id === a.id) x.innerHTML = tx(this.vFuerza(a.id)); }), 0);
    const tx = h => h.replaceAll('Te mantienes', 'Se mantiene').replace('Buscando tus marcas', 'Buscando sus marcas').replace('Cuando repitas un ejercicio tres días, verás aquí cuánto has subido', 'Cuando repita un ejercicio tres días, verás aquí cuánto ha subido');
    return `<div class="pc">${m ? `<section class="en-sec pr-s"><h2>Su cuerpo</h2><div class="card">${m}${med.length < 2 ? '<p class="pr-le">Es su primera medición. El cambio se ve desde la segunda.</p>' : ''}</div></section>` : ''}${modE ? `<section class="en-sec pr-s"><h2>Su fuerza</h2><div id="pc-fz">${tx(this.vFuerza(a.id))}</div></section>${this.constancia({ uid: a.id, servicio: f.srv, programa: f.prog }, f.todas || [], true)}` : ''}</div>`;
  },
  /* ---------- Coach: todos sus alumnos de un vistazo ----------
     El aro es la semana en curso (entrenos hechos de los previstos); el punto, el mismo estado que ya decide «Avísame si…». Primero quien le necesita */
  equipo(est) {
    const c = S.c, l = lunesDe(hoyISO()), or = { bad: 0, warn: 1, ok: 2 }, L = est.filter(x => c.servicios.some(s => s.alumno_id === x.a.id)).sort((x, y) => or[x.e.nivel] - or[y.e.nivel] || x.a.nombre.localeCompare(y.a.nombre)); if (L.length < 2) return '';
    const avi = L.filter(x => x.e.nivel !== 'ok').length;
    return `<section class="eq"><div class="eq-c"><h2>Tu equipo esta semana</h2><p>${avi ? `${avi} ${avi === 1 ? 'te necesita' : 'te necesitan'}. El resto, en camino.` : 'Todos en camino.'} El aro son sus entrenos de la semana.</p></div><div class="eq-g">${L.map(({ a, e }) => { const s = c.servicios.find(z => z.alumno_id === a.id), pb = (c.programas.find(p => p.alumno_id === a.id) || {}).dias_semana || 0, p = s.modulo_entreno ?? true ? dpwEn(a.id, l, pb) : 0, n = c.sesiones.filter(x => x.alumno_id === a.id && x.fecha >= l && !x.previa && esCompleta(x)).length, q = p ? Math.min(1, n / p) : 0, nom = a.nombre.trim().split(/\s+/);
      return `<button type="button" class="eq-a ${e.nivel}" data-act="ficha" data-id="${a.id}" aria-label="${esc(a.nombre)}${p ? `, ${n} de ${p} entrenos` : ''}${e.nivel !== 'ok' ? ', te necesita' : ''}"><span class="eq-r">${p ? `<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="37"/>${q ? `<circle class="v" cx="40" cy="40" r="37" pathLength="100" stroke-dasharray="${q * 100} 100" transform="rotate(-90 40 40)"/>` : ''}</svg>` : ''}${a.foto_url ? avatarDe(a, 62) : `<span class="eq-in">${esc((nom[0][0] || '') + (nom[1]?.[0] || ''))}</span>`}${e.nivel !== 'ok' ? '<i></i>' : ''}</span><b>${esc(nom[0])}</b><small>${p ? `${n} de ${p}` : nom[1] ? esc(nom[1]) : ''}</small></button>`; }).join('')}</div></section>`;
  },
  radioFz(id) {
    const F = S.prF?.u === id ? S.prF.L : null; if (!F) return '<p>Buscando sus marcas…</p>'; if (!F.length) return '<p>Hacen falta tres días del mismo ejercicio para compararlo.</p>'; const k = v => `${fmtNum(v.kg, 1)} kg × ${v.r}`, p = x => Math.round((x.b.q / x.a.q - 1) * 100);
    return F.slice().sort((a, b) => a.quieto - b.quieto || p(b) - p(a)).map(x => `<div class="ra-x${x.quieto ? ' q' : ''}"><b>${esc(x.n)}</b><strong>${x.quieto ? 'Parado' : p(x) > 0 ? `+${p(x)} %` : p(x) < 0 ? `−${-p(x)} %` : '='}</strong><small>${x.quieto ? `Sin subir en sus 3 últimos días: ${k(x.b)}` : `${k(x.a)} → ${k(x.b)}`}</small></div>`).join('');
  },
  vFuerza(u = S.d?.uid) {
    const F = S.prF?.u === u ? S.prF.L : null; if (!F) return '<div class="card"><p class="pr-le">Buscando tus marcas…</p></div>'; if (!F.length) return '<div class="card"><p class="pr-le" style="margin-top:12px">Cuando repitas un ejercicio tres días, verás aquí cuánto has subido.</p></div>';
    const mx = Math.max(...F.flatMap(x => [x.a.kg, x.b.kg])), k = v => `${fmtNum(v.kg, 1)} kg × ${v.r}`;
    return `<div class="card">${F.map(x => { const s = x.b.q > x.a.q * 1.01, i = Math.min(x.a.kg, x.b.kg) / mx * 100, g = Math.max(0, x.b.kg - x.a.kg) / mx * 100, p = Math.round((x.b.q / x.a.q - 1) * 100); return `<div class="pr-fu">${x.im ? `<img src="${esc(x.im)}" alt="" loading="lazy" onerror="this.remove()">` : `<span class="no">${svg('entreno')}</span>`}<div class="grow" style="min-width:0"><div class="t"><b>${esc(x.n)}</b>${s ? `<strong><em>+${p} %</em></strong>` : ''}</div><div class="ba" aria-hidden="true"><i style="width:${i}%"></i><u style="width:${s && !g ? 3 : g}%"></u></div><small>${s ? `De ${k(x.a)} a ${k(x.b)}` : `${k(x.b)}. Te mantienes`}</small></div></div>`; }).join('')}</div>`;
  },
  constancia(D = S.d, L = this.sesiones(), coach) {
    const s = D.servicio, lun = lunesDe(hoyISO()), S0 = L.filter(x => !x.previa && esCompleta(x)), pb = (D.programaBase || D.programa)?.dias_semana || 0, ini = s?.inicio ? lunesDe(s.inicio) : null;
    const W = [...Array(8)].map((_, i) => sumaDias(lun, -7 * (7 - i))).filter(l => !ini || l >= ini).map(l => ({ l, n: new Set(S0.filter(x => x.fecha >= l && x.fecha <= sumaDias(l, 6)).map(x => x.id)).size, p: semCero(s, l) ? 0 : dpwEn(D.uid, l, pb) })); if (!W.some(w => w.n || w.p)) return '';
    const tot = W.reduce((t, w) => t + w.n, 0), llenas = W.filter(w => w.p && w.n >= w.p).length;
    return `<section class="en-sec pr-s"><h2>${coach ? 'Su' : 'Tu'} constancia</h2><div class="card"><p class="pr-le" style="margin:12px 0 14px">${tot} ${tot === 1 ? 'entreno' : 'entrenos'} en ${W.length} ${W.length === 1 ? 'semana' : 'semanas'}${llenas ? `, ${llenas === 1 ? 'una completa' : `${llenas} completas`}` : ''}.</p><div class="pr-co" role="img" aria-label="Entrenos por semana: ${W.map(w => w.n).join(', ')}">${W.map(w => `<span class="${w.l === lun ? 'hoy' : ''}"><em>${w.l === lun ? 'Hoy' : `${+w.l.slice(8)}/${+w.l.slice(5, 7)}`}</em>${[...Array(Math.min(7, Math.max(w.p, w.n, 1)))].map((_, i) => `<i class="${i < w.n ? 'si' : ''}"></i>`).join('')}</span>`).join('')}</div></div></section>`;
  },
  progreso() {
    const D = S.d, s = D.servicio || {}, P = proceso(s), ent = s.modulo_entreno ?? true, dentro = P && !P.antes && !P.fuera, ini = dentro ? P.cc.ini : sumaDias(hoyISO(), -55), L = this.sesiones().filter(x => x.fecha >= ini && !semCero(s, x.fecha)), H = this.hecho(L), n = L.filter(esCompleta).length, min = L.reduce((t, x) => t + (+x.duracion_min || 0), 0), mx = Math.max(1, ...Object.values(H.Z)), muj = Portada.sexo() === 'm';
    if (ent) setTimeout(() => this.cargaFuerza(), 0);
    const hero = !ent ? `<section class="stack"><h1>Progreso</h1></section>` : `<section class="en pr"><div class="en-top"><div class="en-tit"><span>${dentro ? (P.cero ? 'Semana cero' : `En este bloque, semana ${P.vC} de ${P.vCs}`) : 'En las últimas 8 semanas'}</span><h1>Lo que llevas hecho</h1></div><div class="pr-f">${this.figura(muj ? 'muj' : 'fre', H.Z, mx)}${this.figura('esp', H.Z, mx)}</div></div>
      <div class="en-hoja">${n || H.series ? `<div class="pr-d"><span><b>${n}</b>${n === 1 ? 'entreno' : 'entrenos'}</span><span><b>${fmtNum(H.series, 0)}</b>series</span>${min ? `<span><b>${min >= 120 ? fmtNum(Math.round(min / 60), 0) + ' h' : min}</b>${min >= 120 ? 'entrenando' : 'minutos'}</span>` : ''}</div><p class="pr-le">Cuanto más oro, más has trabajado esa zona.</p>` : '<p class="en-li">Tu cuerpo se irá tiñendo de oro con cada serie que hagas. Hoy puede ser la primera.</p>'}
      <button type="button" class="en-otro" data-act="tab" data-t="proceso">Ver mi camino al punto B</button></div></section>`;
    const fuerza = ent ? `<section class="en-sec pr-s"><h2>Tu fuerza</h2><div id="pr-fuerza">${this.vFuerza()}</div></section>` : '';
    return hero + this.cuerpo() + fuerza + (ent ? this.constancia() : '') + vRevisionProgreso() + Casos.vSeccionAlumno() + vTestsProgreso();
  }
};
document.addEventListener('toggle', e => { if (e.target?.classList?.contains('pr-ev')) S.prEv = e.target.open; }, true);
