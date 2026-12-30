/* ---------- Planificador semanal de alimentación ----------
   El alumno marca qué días entrena y trabaja, cuántas comidas hace cada día, escribe qué va a comer y elige cuándo se permite
   sus excesos (1 o 2 por semana; cada uno sustituye a una comida). Con eso se calculan las cantidades de cada comida según su
   contexto (entreno / descanso, trabajo) y se genera la lista de la compra. Si la app no entiende un plato, pregunta qué lleva. */
const MenuSemana = (() => {
  const DL = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  const AVISO = 'Falta ejecutar el Bloque 80 en Supabase.';
  const KW = [
    [/pollo|pechuga/, 'Pollo (pechuga) en crudo'], [/pavo/, 'Pavo (pechuga) en crudo'],
    [/ternera|carne picada|hamburguesa|solomillo|vacuno|albondiga/, 'Ternera magra en crudo'], [/cerdo|lomo|secreto|presa/, 'Lomo de cerdo en crudo'],
    [/salmon/, 'Salmón en crudo'], [/merluza|bacalao|lubina|dorada|pescado|rape|lenguado|pescadilla|gallo|panga|tilapia/, 'Pescado blanco en crudo (merluza, bacalao…)'],
    [/atun|bonito|caballa|sardina/, 'Atún al natural (escurrido)'], [/gamba|langostino|marisco/, 'Gambas o langostinos pelados'],
    [/huevo|tortilla|revuelto|omelet/, 'Huevo entero'], [/clara/, 'Claras de huevo'], [/jamon/, 'Jamón serrano'], [/tofu|soja/, 'Tofu firme'],
    [/whey|proteina en polvo|batido de proteina/, 'Proteína en polvo (whey)'],
    [/cottage.*(entera|normal|enter)/, 'Queso cottage (leche entera)'], [/cottage/, 'Queso cottage 0 % MG'], [/queso fresco|requeson/, 'Queso fresco batido 0 %'], [/skyr|yogur proteico|yogur alto/, 'Yogur alto en proteína'], [/yogur griego/, 'Yogur griego natural'],
    [/kefir/, 'Kéfir natural'], [/leche/, 'Leche semidesnatada'], [/queso(?! fresco)/, 'Queso curado'],
    [/arroz integral/, 'Arroz integral cocido'], [/arroz|paella|risotto|sushi/, 'Arroz blanco cocido'],
    [/pasta|macarron|espagueti|fideo|tallarin|lasana|penne|raviol|canelon/, 'Pasta cocida'], [/patata|papas/, 'Patata cocida'], [/boniato|batata/, 'Boniato cocido'],
    [/yuca/, 'Yuca cocida'], [/quinoa/, 'Quinoa cocida'], [/cuscus/, 'Cuscús cocido'], [/noqui/, 'Ñoquis cocidos'],
    [/pan integral/, 'Pan integral'], [/\bpan\b|bocadillo|tostada|sandwich|bocata|wrap|tosta/, 'Pan blanco'],
    [/avena|porridge|copos/, 'Copos de avena'], [/tortita/, 'Tortitas de arroz'], [/maiz/, 'Maíz cocido'],
    [/lenteja/, 'Lentejas cocidas'], [/garbanzo|hummus|cocido/, 'Garbanzos cocidos'], [/alubia|judias blancas|fabada/, 'Alubias cocidas'],
    [/platano/, 'Plátano'], [/manzana/, 'Manzana'], [/naranja|mandarina/, 'Naranja'], [/fresa/, 'Fresas'], [/arandano/, 'Arándanos'], [/datil/, 'Dátiles'], [/miel/, 'Miel'],
    [/aceite|aove/, 'Aceite de oliva virgen extra'], [/aguacate|guacamole/, 'Aguacate (pulpa)'], [/nuez|nueces/, 'Nueces'], [/almendra|frutos secos/, 'Almendras'],
    [/cacahuete/, 'Crema de cacahuete 100 %'], [/aceituna/, 'Aceitunas'], [/chocolate/, 'Chocolate negro 85 %'],
    [/calabaza|zanahoria/, 'Calabaza o zanahoria cocida'],
    [/verdura|ensalada|brocoli|judias|espinaca|calabacin|pisto|gazpacho|crema de verdura|menestra|coliflor|berenjena|pimiento|champi|seta|esparrago|lechuga|tomate|pepino|cebolla|alcachofa|salteado/, 'Verdura variada (ensalada, brócoli, judías…)']
  ];
  const PLATOS = [[/tortilla de patata/, ['Huevo entero', 'Patata cocida', 'Aceite de oliva virgen extra']], [/paella/, ['Arroz blanco cocido', 'Pollo (pechuga) en crudo', 'Verdura variada (ensalada, brócoli, judías…)']]];
  /* Lo que se compra: los hidratos y legumbres van cocidos en la calculadora, pero se compran en seco */
  const COMPRA = { 'Arroz blanco cocido': ['Arroz blanco (en seco)', 0.4], 'Arroz integral cocido': ['Arroz integral (en seco)', 0.4], 'Pasta cocida': ['Pasta (en seco)', 0.45], 'Quinoa cocida': ['Quinoa (en seco)', 0.38],
    'Cuscús cocido': ['Cuscús (en seco)', 0.35], 'Lentejas cocidas': ['Lentejas (en seco)', 0.4], 'Garbanzos cocidos': ['Garbanzos (en seco)', 0.4], 'Alubias cocidas': ['Alubias (en seco)', 0.4], 'Maíz cocido': ['Maíz (en lata, escurrido)', 1] };
  const UD = new Set(['Huevo entero', 'Claras de huevo', 'Pan integral', 'Pan blanco', 'Tortitas de arroz', 'Plátano', 'Manzana', 'Naranja', 'Dátiles', 'Atún al natural (escurrido)', 'Yogur alto en proteína']);
  const buscaAli = nom => Nutricion.ALI.find(x => norm(x.n) === norm(nom)) || Nutricion.ALI.find(x => norm(x.n).startsWith(norm(nom)));
  /* Texto libre → alimentos de la tabla */
  function reconoce(txt) {
    const t = norm(txt), out = [], add = n => { const a = buscaAli(n); if (a && !out.includes(a)) out.push(a); };
    PLATOS.forEach(([re, l]) => { if (re.test(t)) l.forEach(add); });
    KW.forEach(([re, n]) => { if (re.test(t)) add(n); });
    return out;
  }
  /* Una comida: si el alumno desglosa ingredientes, manda eso; si no, se interpreta el nombre del plato */
  function comida(m) {
    const ing = (m.ing || '').trim();
    if (ing) {
      const items = [], otros = [];
      ing.split(/[,;+\n]|\sy\s/).map(x => x.trim()).filter(Boolean).forEach(tok => { const r = reconoce(tok); if (r.length) r.forEach(a => { if (!items.includes(a)) items.push(a); }); else otros.push(tok); });
      return { items, otros, conocido: items.length > 0 };
    }
    const items = reconoce(m.t || '');
    return { items, otros: [], conocido: items.length > 0 };
  }
  const hay = m => !!((m.t || '').trim() || (m.ing || '').trim());
  let st = null;
  const vacia = n => ({ t: '', ing: '', perm: false });
  function nuevo(n) { return [...Array(7)].map(() => [...Array(n)].map(vacia)); }
  async function cargar(lunes) {
    const c0 = ctxs()[0], uid = S.user.id, base = { lunes, entreno: [...(planDe(lunes)?.dias || [])], trabaja: [], menu: nuevo(c0 ? Nutricion.comidasPlan(c0, comidasDia(S.d?.servicio)).n : comidasDia(S.d?.servicio)) };
    const a = await sb.from('plan_nutri_semana').select('*').eq('alumno_id', uid).eq('semana_inicio', lunes).maybeSingle();
    if (a.error) { st = { ...base, sinTabla: true }; return; }
    let d = a.data?.datos, copiado = false;
    if (d && !d.menu) { const p0 = await sb.from('plan_nutri_semana').select('*').eq('alumno_id', uid).lt('semana_inicio', lunes).order('semana_inicio', { ascending: false }).limit(1); const pd = p0.data?.[0]?.datos; if (pd?.menu) d = { menu: pd.menu, trabaja: pd.trabaja || [], ...d }; }   /* semana organizada en el check-in: el menú parte de la anterior */
    if (!d) { const p = await sb.from('plan_nutri_semana').select('*').eq('alumno_id', uid).lt('semana_inicio', lunes).order('semana_inicio', { ascending: false }).limit(1); d = p.data?.[0]?.datos; copiado = !!d; }
    st = d ? { ...base, ...d, lunes, entreno: a.data ? d.entreno || [] : (planDe(lunes)?.dias || d.entreno || []), copiado, vista: 'plan' } : { ...base, vista: 'plan' };
    st.vista = 'plan';
  }
  /* Qué contexto del plan le toca a cada día: entreno / descanso y trabajo / libre */
  /* El tipo de día que marcó en su check-in manda; si no, se deduce de entreno y trabajo */
  const conExc = i => (st?.exceso || []).includes(i) || (st?.menu?.[i] || []).some(m => m.perm);
  function ctxDia(l, i, ent, trab) { if (conExc(i) && !(S.d?.servicio?.modulo_futbol && (S.d.partidos || []).some(p => p.fecha === sumaDias(st.lunes, i)))) { const b = Nutricion.ctxMenos(l); if (b >= 0) return b; }   /* día con exceso: el de menos calorías */
    if (st?.lunes === lunesDe(hoyISO()) && i === (new Date().getDay() + 6) % 7) { const h = Nutricion.ctxDiaInfo(S.d?.nutri || { plan: [] }).i; if (h >= 0) return h; }   /* hoy: el mismo que en toda la app */
    const nm = st?.ctx?.[i]; if (nm) { const j = l.findIndex(c => c.n === nm); if (j >= 0) return j; } return ctxIdx(l, ent, trab); }
  function ctxIdx(l, ent, trab) {
    if (!l.length) return -1;
    const sc = c => { const n = norm(c.n); let p = 0;
      if (/entren/.test(n) && !/no entren|sin entren/.test(n)) p += ent ? 3 : -3; if (/descans|no entren|sin entren/.test(n)) p += ent ? -3 : 3;
      if (/trabaj|laboral|oficina|turno/.test(n)) p += trab ? 2 : -2; if (/libre|festivo|fin de semana|finde/.test(n)) p += trab ? -2 : 2; return p; };
    return l.map((c, i) => [sc(c), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1])[0][1];
  }
  const ctxs = () => Nutricion.ctxDe(S.d?.nutri || { plan: [] });
  /* Cantidades de cada comida (y total de la semana) */
  function calculo() {
    const l = ctxs(), filas = [], tot = new Map(), libres = [], otros = [];
    st.menu.forEach((dia, i) => {
      const ent = st.entreno.includes(i), trab = st.trabaja.includes(i), ci = ctxDia(l, i, ent, trab), c = ci >= 0 ? l[ci] : null, nd = dia.length;
      dia.forEach((m, k) => {
        if (!hay(m)) return;
        const r = comida(m); r.otros.forEach(o => otros.push(o));
        if (m.perm) { libres.push(`${DL[i]} · ${m.t || m.ing}`); return; }
        if (!r.conocido) { otros.push(m.t || m.ing); return; }
        const sel = r.items.map(a => ({ a }));
        let gr;
        if (c) gr = Nutricion.calcular(sel, Nutricion.objetivoComida(Nutricion.comidasPlan(c).n === nd ? c : { ...c, ing: nd, rep: '', r: null }, k, nd)).gr;   // con el reparto de su plan si coincide el nº de comidas
        else gr = sel.map(s => s.a.t === 'P' ? 150 : s.a.t === 'C' ? 150 : s.a.t === 'G' ? 10 : s.a.u[2]);
        r.items.forEach((a, j) => { if (gr[j] > 0) { const x = tot.get(a.n) || { a, g: 0 }; x.g += gr[j]; tot.set(a.n, x); } });
        filas.push({ i, k, m, r, gr, ctx: c?.n });
      });
    });
    return { filas, tot, libres, otros, sinCtx: !l.length };
  }
  function qty(a, g) {
    if (UD.has(a.n)) { const u = Math.max(1, Math.ceil(g / a.u[2] - 0.15)); return `${u} ${u > 1 ? a.u[1] : a.u[0]}`; }
    const f = COMPRA[a.n]; if (f) g *= f[1];
    if (/^(Leche|Kéfir)/.test(a.n)) return `${fmtNum(g / 1000, 1)} L`;
    const r = g >= 300 ? Math.ceil(g / 50) * 50 : Math.ceil(g / 10) * 10;
    return r >= 1000 ? `${fmtNum(r / 1000, 2)} kg` : `${r} g`;
  }
  const nombreCompra = a => COMPRA[a.n]?.[0] || a.n.replace(/ en crudo| cocid[oa]| \(escurrido\)/, '');
  const GRUPO = { P: ['🍗', 'Proteínas'], C: ['🍚', 'Hidratos y fruta'], G: ['🥑', 'Grasas'], V: ['🥦', 'Verdura'], L: ['🥛', 'Lácteos'] };
  function textoCompra(cl) {
    const l = ['🛒 Lista de la compra · semana del ' + fCorta(st.lunes)];
    ['P', 'C', 'G', 'V', 'L'].forEach(t => { const x = [...cl.tot.values()].filter(y => y.a.t === t); if (x.length) { l.push('', GRUPO[t][1]); x.forEach(y => l.push(`- ${nombreCompra(y.a)}: ${qty(y.a, y.g)}`)); } });
    if (cl.otros.length) { l.push('', 'Otros (sin cantidad)'); [...new Set(cl.otros)].forEach(o => l.push('- ' + o)); }
    if (cl.libres.length) { l.push('', 'Comidas libres'); cl.libres.forEach(o => l.push('- ' + o)); }
    return l.join('\n');
  }
  function vPlan() {
    const total = st.menu.reduce((t, d) => t + d.length, 0), A = Nutricion.acuerdo(S.d), max = Nutricion.flexMax(A, total), usadas = st.menu.reduce((t, d) => t + d.filter(m => m.perm).length, 0), l = ctxs();
    const dias = st.menu.map((dia, i) => {
      const ent = st.entreno.includes(i), trab = st.trabaja.includes(i), ci = ctxDia(l, i, ent, trab), f = sumaDias(st.lunes, i);
      const filas = dia.map((m, k) => {
        const r = comida(m), ultima = k === dia.length - 1 && dia.length > 1, cena = ultima && !m.perm && hay(m) ? r.items.map(a => [a, Nutricion.avisoCena(a)]).filter(x => x[1]) : [];
        const pregunta = hay(m) && !r.conocido && !m.perm, abre = m.abre || pregunta || (m.ing || '').trim();
        const Pn = l[ci] ? Nutricion.comidasPlan(l[ci], comidasDia(S.d?.servicio)) : null, nomK = Pn && Pn.n === dia.length ? Pn.items[k].n : (ultima ? 'Última' : 'Comida ' + (k + 1));
        return `<div class="ms-com${m.perm ? ' libre' : ''}"><div class="row" style="gap:6px"><span class="small muted ms-k">${esc(nomK)}${m.dePlan ? ' · de tu plan' : ''}</span>
          <input type="text" data-ms-t data-d="${i}" data-k="${k}" value="${esc(m.t)}" placeholder="Ej.: pollo con arroz y brócoli" aria-label="${DL[i]}, comida ${k + 1}">
          <button type="button" class="pill ${m.perm ? 'gold' : ''}" data-ms="perm" data-d="${i}" data-k="${k}" aria-pressed="${!!m.perm}" title="Comida flexible (de las acordadas)">✨</button>
          <button type="button" class="pill ${abre ? 'blue' : ''}" data-ms="ing" data-d="${i}" data-k="${k}" title="Desglosar ingredientes">🧾</button></div>
          ${abre ? `<input type="text" data-ms-i data-d="${i}" data-k="${k}" value="${esc(m.ing)}" placeholder="Ingredientes: pollo, arroz, brócoli, aceite…" aria-label="Ingredientes">` : ''}
          ${pregunta ? `<p class="ms-rojo">No sé qué lleva «${esc(m.t || m.ing)}». ¿Qué ingredientes tiene? Escríbelos separados por comas para calcular cantidades y la compra.</p>` : ''}
          ${cena.slice(0, 2).map(([a, av]) => `<p class="ms-rojo">⚠ ${esc(a.n.split(' (')[0])}: ${esc(av.m)} Mejor: ${esc(av.alt.join(', '))}.</p>`).join('')}</div>`;
      }).join('');
      return `<div class="card stack ms-dia" style="gap:8px"><div class="row" style="flex-wrap:wrap;gap:6px"><b class="grow">${DL[i]} <span class="small muted">${fCorta(f)}</span></b>
        <button type="button" class="pill ${ent ? 'blue' : ''}" data-ms="ent" data-d="${i}" aria-pressed="${ent}">🏋️ Entreno</button><button type="button" class="pill ${trab ? 'blue' : ''}" data-ms="trab" data-d="${i}" aria-pressed="${trab}">💼 Trabajo</button></div>
        ${ci >= 0 ? `<div class="small muted">Macros de este día: <b>${esc(l[ci].n)}</b>${conExc(i) ? ', por tu exceso' : ''}</div>${(st.exceso || []).includes(i) && !dia.some(m => m.perm) ? '<div class="small">Este día marcaste un exceso: toca ✨ en la comida a la que sustituye.</div>' : ''}` : ''}
        ${filas}
        <div class="row small" style="gap:8px"><button type="button" class="btn sm ghost" data-ms="menos" data-d="${i}">− comida</button><span class="muted">${dia.length} ${dia.length === 1 ? 'comida' : 'comidas'}</span><button type="button" class="btn sm ghost" data-ms="mas" data-d="${i}">＋ comida</button></div></div>`;
    }).join('');
    return `<p class="small muted" style="margin:0">Marca los días que <b>entrenas</b> y los que <b>trabajas</b>: según eso se ajustan tus macros. Escribe qué vas a comer; con ✨ marcas la comida que cambias por un exceso y con 🧾 desglosas los ingredientes.</p>
      <div class="row" style="gap:8px;flex-wrap:wrap">${menusPlan().length ? '<button type="button" class="btn sm" data-ms="base">📋 Rellenar con mis menús</button>' : ''}<button type="button" class="btn sm ghost" data-ms="repetir">↺ Repetir mi semana anterior</button></div>
      ${st.copiado ? '<p class="small" style="margin:0;color:var(--blue,#2563eb)">He copiado tu semana anterior como punto de partida: cámbiala como quieras.</p>' : ''}
      ${st.sinTabla ? `<p class="ms-rojo">${AVISO} Puedes usarlo, pero no se guardará.</p>` : ''}
      ${!l.length ? '<p class="ms-rojo">Aún no tienes contextos con macros en tu plan: la lista saldrá con cantidades orientativas.</p>' : ''}
      <p class="small muted" style="margin:0">Esto es lo <b>planificado</b>. Lo que comes de verdad se apunta en Hoy (comidas del plan) o, si quieres, en tu diario.</p>
      <div class="card ms-res"><b>✨ Excesos planificados: ${usadas} de ${max}</b><span class="small muted"> · ${A.flexN != null || A.flexPct === 15 ? 'las acordadas con Jesús' : `el ${A.flexPct} % acordado de tus ${total} comidas`}</span>${usadas > max ? '<div class="small" style="margin-top:4px">Has planificado más de las acordadas. Si esta semana lo necesitas, coméntalo en el check-in y lo vemos.</div>' : ''}</div>
      ${dias}
      <div class="row" style="gap:8px"><button type="button" class="btn grow" data-ms="guardar">💾 Guardar mi semana</button><button type="button" class="btn grow gold" data-ms="compra">🛒 Lista de la compra</button></div>`;
  }
  function vCompra() {
    const cl = calculo(), grupos = ['P', 'C', 'G', 'V', 'L'].map(t => [t, [...cl.tot.values()].filter(y => y.a.t === t)]).filter(x => x[1].length);
    return `<button type="button" class="btn sm ghost" data-ms="volver" style="align-self:flex-start">← Volver a mi semana</button>
      <h3 style="margin:0">🛒 Lista de la compra · semana del ${fCorta(st.lunes)}</h3>
      ${cl.sinCtx ? '<p class="small muted" style="margin:0">Cantidades orientativas: aún no hay macros en tu plan.</p>' : '<p class="small muted" style="margin:0">Cantidades de toda la semana, calculadas con los macros de cada día (entreno, descanso, trabajo). Los hidratos y legumbres aparecen en seco.</p>'}
      ${grupos.map(([t, x]) => `<div class="card stack" style="gap:6px"><b>${GRUPO[t][0]} ${GRUPO[t][1]}</b>${x.map(y => `<div class="row small"><span class="grow">${esc(nombreCompra(y.a))}</span><b class="num">${qty(y.a, y.g)}</b></div>`).join('')}</div>`).join('') || '<div class="card empty">Escribe qué vas a comer cada día para generar la lista.</div>'}
      ${cl.otros.length ? `<div class="card stack" style="gap:4px"><b>Sin cantidad (no sé qué llevan)</b>${[...new Set(cl.otros)].map(o => `<span class="small">· ${esc(o)}</span>`).join('')}<span class="small muted">Vuelve a la semana y toca 🧾 para decirme sus ingredientes.</span></div>` : ''}
      ${cl.libres.length ? `<div class="card stack" style="gap:4px"><b>✨ Comidas libres</b>${cl.libres.map(o => `<span class="small">· ${esc(o)}</span>`).join('')}</div>` : ''}
      <button type="button" class="btn full" data-ms="copiar">📋 Copiar la lista</button>`;
  }
  const pinta = () => { const c = $('#ms-cuerpo'); if (c) c.innerHTML = st.vista === 'compra' ? vCompra() : vPlan(); };
  async function guardar(silencio) {
    const datos = { ctx: st.ctx, exceso: st.exceso, excQ: st.excQ, excM: st.excM, entreno: st.entreno, trabaja: st.trabaja, menu: st.menu };
    const { error } = await sb.from('plan_nutri_semana').upsert({ alumno_id: S.user.id, semana_inicio: st.lunes, datos }, { onConflict: 'alumno_id,semana_inicio' });
    if (error) { fallo(error, AVISO); return false; }
    if (typeof usaPlan === 'function' && usaPlan() && st.entreno.length) { try { await guardarPlanSemana(st.lunes, st.entreno); } catch (e) { /* el plan de entreno es opcional */ } }
    S.d.org = [{ ...((S.d.org || []).find(x => x.semana_inicio === st.lunes) || {}), alumno_id: S.user.id, semana_inicio: st.lunes, datos }, ...(S.d.org || []).filter(x => x.semana_inicio !== st.lunes)];   // el resto de la app lo ve al momento
    S.d.pnSemanas = [...new Set([...(S.d.pnSemanas || []), st.lunes])];
    if (!silencio) toast('Semana guardada ✓'); return true;
  }
  async function abrir(objetivo) {
    if (S.modo === 'coach') return toast('Esto lo usa el alumno desde su app');
    const l = lunesDe(hoyISO()), prox = objetivo || (hoyIdx() >= 4 ? sumaDias(l, 7) : l);
    abrirSheet(`<div class="stack"><h2>🗓 Planifica tu semana</h2><div class="chips" id="ms-sem"></div><div id="ms-cuerpo" class="stack" style="gap:12px"><div class="empty">Cargando…</div></div><button type="button" class="btn ghost full" data-act="cerrarSheet">Cerrar</button></div>`);
    const semanas = () => { $('#ms-sem').innerHTML = [l, sumaDias(l, 7)].map((x, i) => `<button type="button" class="pill ${st?.lunes === x ? 'blue' : ''}" data-ms="sem" data-l="${x}">${i ? 'La semana que viene' : 'Esta semana'}</button>`).join(''); };
    await cargar(prox); semanas(); pinta();
    const cont = $('#ms-cuerpo').parentElement, sac = (b, a) => ({ d: +b.dataset.d, k: +b.dataset.k });
    cont.addEventListener('input', ev => { const t = ev.target; if (t.dataset.msT != null) st.menu[+t.dataset.d][+t.dataset.k].t = t.value; else if (t.dataset.msI != null) st.menu[+t.dataset.d][+t.dataset.k].ing = t.value; });
    cont.addEventListener('change', ev => { const t = ev.target; if (t.dataset.msT != null || t.dataset.msI != null) pinta(); });
    cont.addEventListener('click', async ev => {
      const b = ev.target.closest('[data-ms]'); if (!b || !st) return; const a = b.dataset.ms, i = +b.dataset.d, k = +b.dataset.k;
      const alt = (arr, v) => { const j = arr.indexOf(v); if (j < 0) arr.push(v); else arr.splice(j, 1); arr.sort((x, y) => x - y); };
      if (a === 'ent') alt(st.entreno, i); else if (a === 'trab') alt(st.trabaja, i);
      else if (a === 'perm') { const m = st.menu[i][k], U = st.menu.reduce((t, d) => t + d.filter(x => x.perm).length, 0), mx = Nutricion.flexMax(Nutricion.acuerdo(S.d), st.menu.reduce((t, d) => t + d.length, 0));
        if (!m.perm && U >= mx) { toast(`Ya tienes ${mx === 1 ? 'tu exceso' : 'tus ' + mx + ' excesos'} de la semana. Quita uno si quieres cambiarlo.`); return; }
        m.perm = !m.perm; st.exceso = (st.exceso || []).filter(x => x !== i); st.excM = { ...(st.excM || {}) }; delete st.excM[i];   /* el mismo exceso en toda la app: semana, Nutrición y check-in */
        const kk = st.menu[i].findIndex(x => x.perm); if (kk >= 0) { st.exceso = [...st.exceso, i].sort((x, y) => x - y); const l = ctxs(), c = l[Nutricion.ctxMenos(l)], P = c ? Nutricion.comidasPlan(c, comidasDia(S.d?.servicio)) : null; if (P && P.n === st.menu[i].length) st.excM[i] = P.items[kk].n; } }
      else if (a === 'ing') st.menu[i][k].abre = !st.menu[i][k].abre;
      else if (a === 'mas') { if (st.menu[i].length < 7) st.menu[i].push(vacia()); }
      else if (a === 'menos') { if (st.menu[i].length > 1) st.menu[i].pop(); }
      else if (a === 'sem') { await cargar(b.dataset.l); semanas(); }
      else if (a === 'base') { const n = usarMenusPlan(); toast(n ? `${n} comida${n > 1 ? 's' : ''} rellenada${n > 1 ? 's' : ''} con tus menús: cambia solo lo que quieras` : 'No hay huecos vacíos que rellenar o tus menús no son de estas comidas'); }
      else if (a === 'repetir') { const ok = await repetirAnterior(); toast(ok ? 'He puesto tu semana anterior: cambia solo los días que haga falta' : 'No encuentro una semana anterior guardada'); }
      else if (a === 'guardar') { await guardar(); return; }
      else if (a === 'compra') { st.vista = 'compra'; await guardar(true); }
      else if (a === 'volver') st.vista = 'plan';
      else if (a === 'copiar') { try { await navigator.clipboard.writeText(textoCompra(calculo())); toast('Lista copiada ✓'); } catch (e) { toast('No se ha podido copiar'); } return; }
      pinta(); if (a === 'compra' || a === 'volver') $('#sheet-in')?.scrollTo?.(0, 0);
    });
  }
  /* Menús que entregó Jesús, por contexto y comida (sin transcribirlos: se copian al planificador) */
  const menusPlan = () => (Nutricion.docDe ? Nutricion.docDe(S.d?.nutri || { plan: [] }, 'menus') : (S.d?.nutri?.plan || []).find(x => x.clave === 'menus'))?.datos?.menus || [];
  function usarMenusPlan() {
    const l = ctxs(), M = menusPlan(); if (!M.length || !l.length) return 0; let n = 0;
    st.menu.forEach((dia, i) => {
      const c = l[ctxIdx(l, st.entreno.includes(i), st.trabaja.includes(i))]; if (!c) return; const P = Nutricion.comidasPlan(c, comidasDia(S.d?.servicio));
      dia.forEach((m, k) => {
        if (hay(m) || m.perm) return; const nom = P.n === dia.length ? P.items[k]?.n : null;
        const bloque = M.find(x => norm(x.ctx) === norm(c.n) && nom && norm(x.ing) === norm(nom)) || (nom ? M.find(x => !x.ctx && norm(x.ing) === norm(nom)) : null); if (!bloque?.ops?.length) return;
        const op = bloque.ops[i % bloque.ops.length]; m.t = op.n || ''; m.ing = (op.ingr || []).map(x => x.n).filter(Boolean).join(', '); m.dePlan = true; n++;
      });
    });
    return n;
  }
  async function repetirAnterior() {
    const p = await sb.from('plan_nutri_semana').select('datos,semana_inicio').eq('alumno_id', S.user.id).lt('semana_inicio', st.lunes).order('semana_inicio', { ascending: false }).limit(1);
    const d = p.data?.[0]?.datos; if (!d?.menu) return false;
    st.menu = JSON.parse(JSON.stringify(d.menu)); st.trabaja = [...(d.trabaja || [])]; st.copiado = true; return true;
  }
  /* Qué semanas tienen ya el menú escrito (se pide una vez) */
  function cargarHechos() {
    if (!S.d.pnSemanas && !S._pnPedido) {
      S._pnPedido = true;
      Promise.resolve(sb.from('plan_nutri_semana').select('semana_inicio').eq('alumno_id', S.user.id).gte('semana_inicio', lunesDe(hoyISO()))).then(r => { S.d.pnSemanas = (r.data || []).map(x => x.semana_inicio); render(); }, () => { S.d.pnSemanas = []; });
    }
  }
  const aplica = () => { const s = S.d?.servicio || {}; return !(S.modo === 'coach' || !s.modulo_nutricion || s.modulo_futbol || Acomp.estado(s).k === 'pausado'); };
  /* Segundo check-in: solo el domingo, para escribir el menú de la semana que empieza */
  /* Solo sale en Hoy y en Pendiente si Jesús lo ha acordado con el alumno; si no, es una herramienta opcional en Nutrición */
  const acordado = () => !!Nutricion.acuerdo(S.d).menu && Nutricion.mide(Nutricion.fase(S.d));
  function tarjeta() {
    if (!aplica() || !acordado() || new Date().getDay() !== 0) return '';
    cargarHechos();
    const obj = sumaDias(lunesDe(hoyISO()), 7), hecho = (S.d.pnSemanas || []).includes(obj), cargando = !S.d.pnSemanas;
    return `<section class="section"><div class="card row" style="gap:10px;align-items:center"><div class="ico ${hecho ? '' : 'gold'}">🗓</div><div class="grow stack" style="gap:4px"><b class="small">Check-in de planificación · semana del ${esc(fCorta(obj))}</b>
      <div>${hecho ? '<span class="pill ok">✓ Menú escrito</span>' : '<span class="pill gold">Toca ahora</span>'}</div>
      <div class="small muted">Apunta los días que trabajas y entrenas, tus comidas libres y lo que tienes pensado comer. Lo acordaste con Jesús para organizar tu semana; puedes partir de la semana anterior.</div></div>
      <button class="btn sm ${hecho ? 'ghost' : ''}" data-act="nuSemana" data-l="${obj}" ${cargando ? 'disabled' : ''}>${hecho ? 'Ver o cambiar' : 'Escribir menú'}</button></div></section>`;
  }
  /* De lunes a sábado, si el menú de esta semana sigue sin escribir, sale en «Pendiente» */
  function pendiente() {
    if (!aplica() || !acordado() || new Date().getDay() === 0) return null;
    cargarHechos(); if (!S.d.pnSemanas) return null;
    const l = lunesDe(hoyISO()); if (S.d.servicio.inicio && S.d.servicio.inicio > sumaDias(l, 6)) return null;
    if (S.d.pnSemanas.includes(l)) return null;
    return ['🗓', 'Menú de esta semana sin planificar', `Semana del ${fCorta(l)} · lo acordasteis para organizarte; puedes repetir la semana anterior y cambiar solo lo necesario`, `data-act="nuSemana" data-l="${l}"`, 'Planificar'];
  }
  return { abrir, tarjeta, pendiente, reconoce, comida, ctxIdx, qty, buscaAli };
})();
window.MenuSemana = MenuSemana;
