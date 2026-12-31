/* Nutrición · pestaña del alumno, diario de comidas opcional, creaciones compartidas y vista del coach.
   Método LOF: contexto → feedback → estructura → seguimiento.
   - Los documentos salen de la planificación del coach (tabla planificacion, sección «alimentacion»); el alumno
     solo ve los apartados marcados como visibles (Bloque 37). Imágenes y PDF en el bucket privado «planificacion».
   - «Tus contextos» puede llevar una tabla estructurada (datos.ctx: nombre, cuándo, kcal, P, C, G) para la guía del día.
   - Diario de comidas: tabla comidas_registro (Bloque 37), nunca obligatorio; foto en el bucket «comidas».
   Se carga antes que app.js y usa sus utilidades al ejecutarse. */
'use strict';
const Nutricion = (() => {
  const AVISO = 'Falta ejecutar el Bloque 37 (nutrición) en Supabase.';
  const DOCS = [
    ['contexto', 'Tu contexto y plan de acción', 'El resumen de nuestra reunión, el feedback y lo que vamos a aplicar', '🧭'],
    ['registro7', 'Tu semana real y tu estilo de vida', 'Lo que vimos en tu registro de 7 días', '📋'],
    ['analitica', 'Conclusiones de tu analítica', 'Sangre y orina: qué vimos y qué ajustamos', '🩸'],
    ['contextos', 'Tus contextos', 'Cuánto comer según el día · para imprimir', '📊'],
    ['equivalencias', 'Equivalencias visuales', 'Las cantidades sin báscula · para imprimir', '✋'],
    ['menus', 'Tus menús por contexto', 'Tu semana patrón adaptada a cada tipo de día', '🍽️'],
    ['platos', 'Cómo construir tus platos', 'La guía para montar cualquier comida', '🥗'],
    ['suplementacion', 'Tu plan de suplementación', 'Qué tomar, cuánto, cuándo y hasta cuándo', '💊']
  ];
  const MOMENTOS = ['Desayuno', 'Media mañana', 'Comida', 'Merienda', 'Cena', 'Otro'];
  const ENCAJA = [[2, 'Sí, de mi plan', 'ok'], [1, 'Más o menos', 'warn'], [0, 'No', 'bad']];
  const GRUPOS = [
    ['Proteínas', [['Pechuga de pollo o pavo', '1 palma'], ['Ternera magra', '1 palma'], ['Cerdo magro / lomo', '1 palma'], ['Salmón', '1 palma'], ['Merluza / pescado blanco', '1–2 palmas'], ['Atún al natural', '1 lata'], ['Gambas / marisco', '1 plato pequeño'], ['Huevos', '2 unidades'], ['Claras de huevo', '4 claras'], ['Yogur griego natural', '1 envase'], ['Queso fresco batido', '1 envase'], ['Queso cottage', '1 tarrina'], ['Queso fresco', '1 tarrina'], ['Jamón serrano o cocido', '4 lonchas'], ['Tofu', '1 palma'], ['Proteína en polvo', '1 cacito']]],
    ['Hidratos', [['Arroz cocido', '½ taza'], ['Pasta cocida', '1 taza'], ['Patata o boniato', '1 mediana'], ['Pan integral', '2 rebanadas'], ['Copos de avena', '½ taza'], ['Quinoa o cuscús cocido', '½ taza'], ['Arroz o cuscús crudos', '¼ de taza (≈ 45 g)'], ['Pasta corta cruda (macarrones…)', '½ taza (≈ 50 g)'], ['Espaguetis crudos', '1 manojo del grosor de una moneda de 2 € (≈ 60 g)'], ['Lentejas cocidas', '½ taza'], ['Garbanzos cocidos', '½ taza'], ['Alubias cocidas', '½ taza'], ['Tortitas de arroz o maíz', '3 unidades'], ['Fruta', '1 pieza'], ['Plátano', '1 unidad'], ['Frutos rojos', '1 taza']]],
    ['Grasas', [['Aceite de oliva virgen extra', '1 cucharada'], ['Aguacate', '½ unidad'], ['Frutos secos', '1 puñado'], ['Crema de cacahuete', '1 cucharada'], ['Aceitunas', '10 unidades'], ['Queso curado', '2 lonchas'], ['Chocolate negro 85 %', '2 onzas'], ['Semillas', '1 cucharada']]],
    ['Verduras y lácteos', [['Ensalada', '1 plato'], ['Verdura cocinada', '1 plato'], ['Gazpacho o crema de verduras', '1 vaso'], ['Leche', '1 vaso'], ['Kéfir', '1 vaso'], ['Bebida vegetal', '1 vaso'], ['Café o infusión', '1 taza']]],
    ['Fuera de casa y caprichos', [['Bollería', ''], ['Pizza', ''], ['Hamburguesa', ''], ['Fritos o rebozados', ''], ['Dulces o postre', ''], ['Refresco', ''], ['Cerveza', ''], ['Vino', ''], ['Copa', '']]]
  ];
  const TODOS = GRUPOS.flatMap(([g, l]) => l.map(([n, q]) => ({ n, q, g })));
  const esPdf = r => /\.pdf$/i.test(r || '');
  const vacio = () => ({ plan: [], url: {}, comidas: [] });

  /* ---------- Carga ---------- */
  async function firmar(n) {
    const rutas = [...new Set(n.plan.flatMap(x => x.imagenes || []))].filter(r => !n.url[r]);
    if (!rutas.length) return;
    const r = await sb.storage.from('planificacion').createSignedUrls(rutas, 6 * 3600);
    (r.data || []).forEach(x => { if (x.signedUrl) n.url[x.path] = x.signedUrl; });
  }
  async function cargar(uid, d) {
    d.nutri = vacio();
    if (!d.servicio?.modulo_nutricion) return;
    try {
      const [p, c] = await Promise.all([
        sb.from('planificacion').select('*').eq('alumno_id', uid).eq('seccion', 'alimentacion').order('orden'),
        sb.from('comidas_registro').select('*').eq('alumno_id', uid).gte('fecha', sumaDias(hoyISO(), -365)).order('created_at')
      ]);
      d.nutri.plan = (p.data || []).filter(x => x.visible !== false);
      d.nutri.comErr = !!c.error; d.nutri.comidas = c.data || [];
      await firmar(d.nutri);
      const fotos = d.nutri.comidas.filter(x => x.fecha >= sumaDias(hoyISO(), -60)).flatMap(fotosDe); if (fotos.length) pedirFotos(fotos);   // las más antiguas se firman al abrir su carpeta
    } catch (err) { console.error(err); }
  }
  async function cargarFicha(f) {
    const r = await sb.from('comidas_registro').select('*').eq('alumno_id', f.id).gte('fecha', sumaDias(hoyISO(), -365)).order('created_at');
    f.comErr = !!r.error; f.comidas = r.data || [];
    const fotos = f.comidas.filter(x => x.fecha >= sumaDias(hoyISO(), -60)).flatMap(fotosDe); if (fotos.length) pedirFotos(fotos);
  }
  const DIAS_FOTOS = 21;   /* las fotos más antiguas ya no piden revisión */
  async function cargarCoach(c) {
    const [r, pl, fo] = await Promise.all([sb.from('comidas_registro').select('id,alumno_id').eq('compartido', true).is('coach_estado', null), sb.from('planificacion').select('alumno_id,clave,visible,contenido,imagenes,datos').eq('seccion', 'alimentacion'),
      sb.from('comidas_registro').select('id,alumno_id,fecha,momento,foto,nota,plato,compartido,coach_estado,coach_nota').not('foto', 'is', null).gte('fecha', sumaDias(hoyISO(), -DIAS_FOTOS))]);
    c.fotosNu = fo.error ? [] : (fo.data || []);
    c.creacionesNuevas = r.error ? [] : (r.data || []);
    // mismo criterio que ve el alumno: un apartado publicado con contenido (texto, archivos o datos del plan)
    c.conPlanNutri = new Set((pl.data || []).filter(x => x.visible !== false && !esInc(x) && tiene(x)).map(x => x.alumno_id));
    c.seguimientos = Object.fromEntries((pl.data || []).filter(x => x.clave === 'seguimiento').map(x => [x.alumno_id, x]));
    c.planNutri = {}; (pl.data || []).forEach(x => { (c.planNutri[x.alumno_id] ||= []).push(x); });
  }
  const nuevasDe = aid => (S.c?.creacionesNuevas || []).filter(x => x.alumno_id === aid).length;
  /* Fase de la alimentación: la que fije Jesús en el servicio o, si no, «activo» cuando hay plan visible y «preparación» si no */
  const FASES = { recogida: ['Recogida de información', 'blue'], preparacion: ['Plan en preparación', ''], activo: ['Plan activo', 'ok'], revision: ['Revisión del plan', 'gold'] };
  function faseDe(srv, tienePlan) { if (!srv?.modulo_nutricion) return null; if (FASES[srv.nutri_fase]) return srv.nutri_fase; return tienePlan ? 'activo' : 'preparacion'; }
  const fase = d => faseDe(d?.servicio, (d?.nutri?.plan || []).some(tiene));
  const mide = f => f === 'activo' || f === 'revision';
  const faseCoach = aid => { const srv = (S.c?.servicios || []).find(x => x.alumno_id === aid); return faseDe(srv, (S.c?.conPlanNutri || new Set()).has(aid)); };

  /* ---------- Utilidades de vista ---------- */
  const docDe = (n, k) => n.plan.find(x => x.clave === k);
  const tiene = x => !!x && (!!x.contenido || !!(x.imagenes || []).length || !!(x.datos?.ctx || []).length || !!(x.datos?.guias || []).length || !!(x.datos?.menus || []).length || !!(x.datos?.sup || []).length || !!x.datos?.hidratacion);
  const ctxDe = n => { const x = docDe(n, 'contextos'), ing = +x?.datos?.ingestas || null; return (x?.datos?.ctx || []).filter(c => c.n).map(c => ing && !+c.ing ? { ...c, ing } : c); };
  /* ---------- Reparto por comida: fuente única para resumen, calculadora, equivalencias, menú semanal y PDF ----------
     Prioridad: 1) «r» = objetivos de cada comida escritos por Jesús (kcal, P, C y G propios de cada una);
     2) «rep» antiguo = % de calorías por comida (se aplica igual a P, C y G y se avisa al coach);
     3) sin reparto = el día dividido entre las comidas, marcado siempre como orientativo.
     Nunca se cambia lo prescrito para que cuadre: si falta un dato se queda vacío y se señala. */
  const NOMBRES_ING = { 1: ['Comida'], 2: ['Comida', 'Cena'], 3: ['Desayuno', 'Comida', 'Cena'], 4: ['Desayuno', 'Comida', 'Merienda', 'Cena'], 5: ['Desayuno', 'Media mañana', 'Comida', 'Merienda', 'Cena'], 6: ['Desayuno', 'Media mañana', 'Comida', 'Merienda', 'Cena', 'Recena'] };
  const nombresIng = n => NOMBRES_ING[n] || [...Array(n)].map((_, i) => 'Comida ' + (i + 1));
  const nv = v => v == null || v === '' || isNaN(+v) ? null : +v;
  function comidasPlan(c, nIng) {
    const r = (Array.isArray(c?.r) ? c.r : []).filter(x => x && (x.n || ['kcal', 'p', 'c', 'g'].some(k => nv(x[k]) != null)));
    if (r.length) { const nom = nombresIng(r.length); return { n: r.length, origen: 'definido', items: r.map((x, i) => ({ n: String(x.n || '').trim() || nom[i], kcal: nv(x.kcal), p: nv(x.p), c: nv(x.c), g: nv(x.g) })) }; }
    const n = Math.max(1, Math.min(8, +c?.ing || +nIng || 3)), nom = nombresIng(n), w0 = String(c?.rep || '').split(/[,;/ ]+/).map(Number).filter(v => v > 0);
    const rep = w0.length === n, tw = w0.reduce((a, b) => a + b, 0), parte = (v, i) => nv(v) == null ? null : +v * (n === 1 ? 1 : rep ? w0[i] / tw : 1 / n);
    return { n, origen: n === 1 ? 'definido' : rep ? 'reparto_kcal' : 'iguales', items: nom.map((nm, i) => ({ n: nm, kcal: parte(c?.kcal, i), p: parte(c?.p, i), c: parte(c?.c, i), g: parte(c?.g, i) })) };
  }
  const esCenaIng = (P, k) => P.n > 1 && (P.items.some(x => /^cena/i.test(x.n)) ? /^cena/i.test(P.items[k]?.n || '') : k === P.n - 1);
  const ORIGEN_TXT = { definido: 'según tu plan', reparto_kcal: 'según el reparto de tu plan', iguales: 'orientativo: tu día dividido entre tus comidas' };
  const fmtObj = x => [x.kcal != null && `${fmtNum(x.kcal, 0)} kcal`, x.p != null && `P ${fmtNum(x.p, 0)}`, x.c != null && `C ${fmtNum(x.c, 0)}`, x.g != null && `G ${fmtNum(x.g, 0)}`].filter(Boolean).join(' · ') || 'sin datos';
  /* ---------- Revisión de coherencia del plan (coach, antes de publicar) ----------
     Comprueba nº de comidas, sumas por comida y contexto, correspondencia entre menús, calculadora y equivalencias,
     unidades y estado de los alimentos y si los materiales son de la versión vigente de los contextos.
     Solo señala: nunca cambia lo prescrito. Tolerancias: ±3 g o 3 % por macro; ±30 kcal o 3 %. */
  const DEPENDE = [['contexto', 'Informe de contexto'], ['equivalencias', 'Equivalencias visuales'], ['menus', 'Menús por contexto'], ['platos', 'Cómo construir tus platos']];
  const LBL_M = { kcal: 'kcal', p: 'proteína', c: 'hidratos', g: 'grasa' };
  const tolM = (k, v) => k === 'kcal' ? Math.max(30, Math.abs(v) * 0.03) : Math.max(3, Math.abs(v) * 0.03);
  const PIDE_ESTADO = /arroz|pasta|macarr|espagu|tallar|fideo|quinoa|cusc|lentej|garbanz|alubia|avena|pollo|pavo|ternera|cerdo|lomo|cordero|salm[oó]n|merluza|bacalao|pescado|at[uú]n|patata|boniato|yuca|ñoqui|maíz|maiz/i;
  const DICE_ESTADO = /crud|cocid|cocin|seco|seca|escurrid|en lata|hervid|asad|plancha|sin cocer|tal como|listo|lista|cruda|frito|horno/i;
  const fmt0 = v => fmtNum(+v, 0), ts = x => x ? Date.parse(x) || 0 : 0;
  function coherencia(plan, srv, cuest) {
    const out = [], vistos = new Map(), add = (niv, txt, k, grupo) => { if (grupo) { const y = vistos.get(grupo); if (y) { y.items.push(txt); return; } const o = { niv, txt: '', k, items: [txt], grupo }; vistos.set(grupo, o); out.push(o); return; } out.push({ niv, txt, k }); };
    const row = k => (plan || []).find(x => x.clave === k), cx = row('contextos'), ctx = (cx?.datos?.ctx || []).filter(c => c.n), ingPlan = +cx?.datos?.ingestas || null, nSrv = srv?.comidas_dia || null;
    if (!ctx.length) { add('info', 'Aún no hay tabla de contextos: la calculadora, las equivalencias y el menú semanal no tienen objetivos.', 'contextos'); return out; }
    const PDe = c => comidasPlan(c, ingPlan || nSrv || 3), byN = new Map(ctx.map(c => [norm(c.n), c]));
    ctx.forEach(c => {
      const P = PDe(c), nom = `«${c.n}»`;
      ['kcal', 'p', 'c', 'g'].forEach(m => { if (nv(c[m]) == null) add('aviso', `${nom}: falta ${LBL_M[m]} del día.`, 'contextos'); });
      if (['p', 'c', 'g', 'kcal'].every(m => nv(c[m]) != null)) { const calc = 4 * c.p + 4 * c.c + 9 * c.g, dif = c.kcal - calc; if (Math.abs(dif) > tolM('kcal', calc)) add('aviso', `${nom}: ${fmt0(c.kcal)} kcal escritas y ${fmt0(calc)} kcal con sus macros (${dif > 0 ? '+' : ''}${fmt0(dif)}).`, 'contextos'); }
      if ((c.r || []).length && +c.ing && +c.ing !== P.n) add('error', `${nom}: dice ${c.ing} ingestas y su reparto tiene ${P.n} comidas.`, 'contextos');
      if (nSrv && P.n !== nSrv) add('aviso', `«${c.n}» (${P.n})`, 'contextos', 'n-ing');
      if (P.n > 1 && P.origen === 'iguales') add('aviso', `${nom}: sin reparto por comida. Calculadora, equivalencias y menú semanal usan el día a partes iguales y se lo muestran como orientativo.`, 'contextos');
      if (P.origen === 'reparto_kcal') add('aviso', `${nom}: el reparto ${esc(c.rep)} es de calorías y se aplica igual a proteína, hidratos y grasa. Si cada macro va distinto, rellena «Reparto por comida».`, 'contextos');
      if ((c.r || []).length) { const mal = [];
        ['kcal', 'p', 'c', 'g'].forEach(m => {
          const v = P.items.map(x => x[m]); if (v.every(x => x == null)) return;
          if (v.some(x => x == null)) return add('aviso', `${nom}: falta ${LBL_M[m]} en ${P.items.filter(x => x[m] == null).map(x => x.n).join(', ')}.`, 'contextos');
          const sum = v.reduce((a, b) => a + b, 0); if (nv(c[m]) != null && Math.abs(sum - c[m]) > tolM(m, c[m])) mal.push(`${LBL_M[m]} ${fmt0(sum)} de ${fmt0(c[m])}${m === 'kcal' ? '' : ' g'}`);
        });
        if (mal.length) add('error', `${nom}: las comidas no suman el total del día (${mal.join(' · ')}).`, 'contextos'); }
    });
    (row('menus')?.datos?.menus || []).forEach(m => {
      const c = byN.get(norm(m.ctx)), P = c ? PDe(c) : null;
      if (m.ctx && !c) add('aviso', `Menús de «${m.ctx}»: no coincide con ningún contexto.`, 'menus');
      if (P && m.ing && !P.items.some(x => norm(x.n) === norm(m.ing))) add('aviso', `Menús de «${m.ctx}»: la comida «${m.ing}» no está en su reparto (${P.items.map(x => x.n).join(', ')}).`, 'menus');
      (m.ops || []).forEach(o => (o.ingr || []).forEach(i => {
        if (/^\s*\d+([.,]\d+)?\s*$/.test(i.q || '')) add('aviso', `${i.n} (${i.q})`, 'menus', 'menu-unidad');
        if (PIDE_ESTADO.test(i.n || '') && !DICE_ESTADO.test(`${i.n} ${i.q || ''}`)) add('aviso', i.n, 'menus', 'menu-estado');
        if (cuest && typeof Cuest !== 'undefined') { const ch = Cuest.chocaTexto(i.n, cuest); if (ch) add('aviso', `${i.n} (${ch})`, 'menus', 'menu-pref'); }
      }));
    });
    (row('equivalencias')?.datos?.guias || []).forEach(gu => {
      const nm = `Guía «${gu.titulo || MACRO[gu.macro]?.[0] || 'equivalencias'}»`, c = byN.get(norm(gu.ctxRef)) || null;
      if (gu.ctxRef && !c) add('aviso', `${nm}: su contexto de referencia «${gu.ctxRef}» no existe.`, 'equivalencias');
      if (['p', 'c', 'g'].includes(gu.macro)) {
        if (gu.ref == null) add('aviso', `${nm}: sin gramos de referencia por comida; no se puede adaptar a cada comida.`, 'equivalencias');
        else { const cc = c || ctx[0], vals = PDe(cc).items.map(x => x[gu.macro]).filter(v => v != null); if (vals.length && !vals.some(v => Math.abs(v - gu.ref) <= Math.max(3, v * 0.1))) add('aviso', `${nm}: hecha para ${fmt0(gu.ref)} g de ${LBL_M[gu.macro]} por comida; en «${cc.n}» sus comidas piden ${vals.map(fmt0).join(' / ')} g. Las cantidades se adaptan solas: revisa que la guía sea de esta versión.`, 'equivalencias'); }
      }
      (gu.alimentos || []).forEach(a => { if (!a.comp && a.g == null) add('aviso', `${a.n} (${gu.titulo || gu.macro})`, 'equivalencias', 'eq-sin-g'); if (PIDE_ESTADO.test(a.n) && !a.est && !DICE_ESTADO.test(a.n)) add('aviso', a.n, 'equivalencias', 'eq-estado'); });
    });
    const v = cx?.datos?.version;
    if (v?.n) DEPENDE.forEach(([k, t]) => { const x = row(k); if (!x || !tiene(x)) return; const ok = x.datos?.ver_ok, viejo = ok != null ? ok < v.n : ts(x.actualizado_at) < ts(v.fecha) - 6e4, img = (x.imagenes || []).length;
      if (viejo) add(img ? 'error' : 'aviso', `«${t}» es de antes de la versión ${v.n} de los contextos (${fCorta(String(v.fecha).slice(0, 10))})${img ? ': sus imágenes o PDF no se pueden comprobar solos; al publicarlo tendrás que confirmar que corresponden.' : ': revisa que siga cuadrando y guárdalo.'}`, k); });
    const GT = { 'menu-pref': 'Menús con alimentos que choca con sus preferencias', 'n-ing': `Su seguimiento por ingestas cuenta ${nSrv} comidas al día y el plan tiene otro número en`, 'menu-unidad': 'Menús: cantidades sin unidad', 'menu-estado': 'Menús: alimentos sin crudo/cocido/seco/escurrido', 'eq-sin-g': 'Equivalencias: alimentos sin gramos', 'eq-estado': 'Equivalencias: alimentos sin crudo/cocido/seco/escurrido' };
    out.forEach(o => { if (o.grupo) o.txt = `${GT[o.grupo]}: ${[...new Set(o.items)].slice(0, 6).join(', ')}${new Set(o.items).size > 6 ? ` y ${new Set(o.items).size - 6} más` : ''}.`; });
    return out;
  }
  /* Nueva versión de los contextos cuando cambian sus cifras (para saber qué materiales quedan por revisar) */
  function versionCtx(prevRow, nuevo) {
    const firma = d => JSON.stringify({ ctx: (d?.ctx || []).map(c => [c.n, c.kcal, c.p, c.c, c.g, c.ing, c.rep, c.r]), ing: d?.ingestas || null });
    const pv = prevRow?.datos?.version, cambia = !prevRow || firma(prevRow.datos) !== firma(nuevo);
    if (pv?.n && !cambia) return pv;
    return { n: (pv?.n || 0) + (cambia || !pv ? 1 : 0) || 1, fecha: cambia ? new Date().toISOString() : (prevRow?.actualizado_at || new Date().toISOString()) };
  }
  const ICO_COH = { error: '⛔', aviso: '⚠️', info: 'ℹ️' };
  const lineaCoh = o => `<div class="coh-l"><span class="ic">${ICO_COH[o.niv]}</span><span class="grow">${o.txt}</span></div>`;
  function vCoherencia(f) {
    if (!f?.plan) return '';
    const l = coherencia(f.plan, f.srv, f.cuest), v = (f.plan.find(x => x.clave === 'contextos')?.datos?.version) || null, e = l.filter(o => o.niv === 'error').length;
    return `<section class="section" id="nu-coh"><div class="section-head"><h2>Coherencia del plan</h2><span class="small muted">${v?.n ? `Contextos v${v.n} · ${esc(fCorta(String(v.fecha).slice(0, 10)))}` : ''}</span></div><div class="card">
      ${l.length ? l.map(lineaCoh).join('') : '<div class="coh-l"><span class="ic">✓</span><span class="grow">Resumen, calculadora, equivalencias y menús usan las mismas cifras y el mismo reparto.</span></div>'}
      ${l.length ? `<p class="note" style="margin-top:8px">${e ? `${e} punto${e > 1 ? 's' : ''} a corregir antes de publicar. ` : ''}La app no cambia nada sola: corrige en el apartado que toque.</p>` : ''}</div></section>`;
  }
  /* Línea legible del reparto de un contexto (resumen, tabla y PDF) */
  function txtReparto(c, nIng) {
    const P = comidasPlan(c, nIng); if (P.n < 2) return '';
    if (P.origen === 'iguales') return `Reparte el día entre tus ${P.n} comidas (≈ ${fmtObj(P.items[0])} en cada una)`;
    return P.items.map(x => `${x.n}: ${fmtObj(x)}`).join(' | ');
  }
  const g = v => v != null && v !== '' ? fmtNum(+v, 0) + ' g' : '—';
  const alimentosTxt = x => (x.alimentos || []).map(a => a.n + (a.q ? ` (${a.q})` : '')).join(', ');
  function parrafos(t) {
    const out = []; let lista = [];
    const cierra = () => { if (lista.length) { out.push(`<ul>${lista.map(l => `<li>${l}</li>`).join('')}</ul>`); lista = []; } };
    const neg = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
    String(t).split(/\n/).forEach(l => {
      const s = l.trim();
      if (!s) return cierra();
      if (/^[-•·*]\s+/.test(s)) return lista.push(neg(s.replace(/^[-•·*]\s+/, '')));
      cierra();
      if (/^#+\s+/.test(s)) out.push(`<h3>${neg(s.replace(/^#+\s+/, ''))}</h3>`);
      else if (s.length < 70 && s === s.toUpperCase() && /[A-ZÁÉÍÓÚÑ]{3}/.test(s)) out.push(`<h3>${neg(s.charAt(0) + s.slice(1).toLowerCase())}</h3>`);
      else out.push(`<p>${neg(s)}</p>`);
    });
    cierra(); return out.join('');
  }
  /* Semana tipo: qué contexto toca hoy (si hay varias, la que el alumno marque para esta semana) */
  const semanasDe = n => (docDe(n, 'contextos')?.datos?.semana || []).filter(p => (p.dias || []).some(Boolean));
  function semSel(n) { const l = semanasDe(n); if (l.length < 2) return 0; try { const [f, i] = (localStorage.getItem('lof-nsem') || '').split('|'); if (f === lunesDe(hoyISO())) return Math.min(+i || 0, l.length - 1); } catch (e) { /* */ } return 0; }
  function ctxPorSemana(n) {
    const sem = semanasDe(n)[semSel(n)]; if (!sem) return -1;
    const nom = norm(sem.dias[(new Date().getDay() + 6) % 7] || ''); if (!nom) return -1;
    return ctxDe(n).findIndex(c => norm(c.n) === nom);
  }
  /* ===== Tipo de día de hoy: UNA sola respuesta para toda la app (Jesús, 29 dic) =====
     Orden: lo que marcó ese día («Marca tu día») → lo que eligió en su semana o en Nutrición → su semana tipo → sin elegir (-1).
     Si no lo sabemos, no se usa el primer contexto como si fuera el suyo. Se guarda por nombre, nunca por posición.
     S.nCtx = elección aún sin guardar (o de prueba, en «Ver como» y en la ficha del coach). */
  const hoyK = () => (new Date().getDay() + 6) % 7;
  const fuenteCtx = () => esPrev() ? { uid: S.ficha.id, org: S.ficha.org || [], diario: (S.c?.diario || []).filter(x => x.alumno_id === S.ficha.id) } : { uid: S.d?.uid, org: S.d?.org || [], diario: S.d?.diario || [] };
  const orgSem = l => fuenteCtx().org.find(x => x.semana_inicio === l)?.datos || null;
  /* ===== Exceso (Jesús, 30 dic) =====
     Sustituye a UNA comida y ese día se calcula con el contexto de menos calorías, aunque trabaje o entrene. 1 o 2 por semana.
     El tipo de día que marca el alumno no se toca (real): solo cambia con qué se calcula. En futbolistas, el día de partido no baja. */
  const ctxMenos = l => l.reduce((m, c, i) => +c.kcal > 0 && (m < 0 || +c.kcal < +l[m].kcal) ? i : m, -1);
  const excPartido = f => { const srv = esPrev() ? S.ficha?.srv : S.d?.servicio; if (!srv?.modulo_futbol) return false;
    return (esPrev() ? (S.c?.partidos || []).filter(p => p.alumno_id === S.ficha.id) : S.d?.partidos || []).some(p => p.fecha === f && !/no juega/i.test(p.competicion || '')); };
  function exceso(f = hoyISO()) { const o = orgSem(lunesDe(f)), k = (fecha(f).getDay() + 6) % 7; return (o?.exceso || []).includes(k) ? { com: o.excM?.[k] || '', partido: excPartido(f) } : null; }
  function ctxDiaInfo(n, f = hoyISO()) {
    const I = ctxReal(n, f), l = ctxDe(n), e = exceso(f), b = e && !e.partido ? ctxMenos(l) : -1;
    return b >= 0 ? { de: 'exceso', i: b, n: l[b].n, real: I.n, iReal: I.i, deReal: I.de } : { ...I, real: I.n, iReal: I.i, deReal: I.de };
  }
  function ctxReal(n, f = hoyISO()) {
    const l = ctxDe(n), F = fuenteCtx(), hoy = hoyISO(), k = (fecha(f).getDay() + 6) % 7, ix = nm => nm ? l.findIndex(c => norm(c.n) === norm(nm)) : -1;
    const T = S.nCtx, c = [T && T.f === f && T.uid === F.uid ? ['elegido', ix(T.n)] : null, ['dia', ix(F.diario.find(x => x.fecha === f)?.contexto)], ['semana', ix(orgSem(lunesDe(f))?.ctx?.[k])], f === hoy ? ['tipo', ctxPorSemana(n)] : null].filter(Boolean).find(x => x[1] >= 0);
    return c ? { de: c[0], i: c[1], n: l[c[1]].n } : { de: null, i: -1, n: '' };
  }
  const ctxHoy = n => ctxDiaInfo(n).i, selCtx = ctxHoy;

  /* ---------- Pestaña del alumno ---------- */
  function vista(dd, prev) {
    const d = dd || S.d, n = d?.nutri || vacio();
    if (S.nDoc) return vDoc(n, S.nDoc, d);
        const docs = [...DOCS.map(([k, t, s, ic]) => ({ x: docDe(n, k), k, t, s, ic })).filter(o => tiene(o.x)),
      ...n.plan.filter(x => !DOCS.some(([k]) => k === x.clave) && !esInc(x) && tiene(x)).map(x => ({ x, k: x.clave, t: x.titulo, s: '', ic: '📌' }))];
    const cab = prev ? '' : `<section class="stack"><span class="eyebrow">Tu plan de alimentación</span><h1>Nutrición</h1><p class="small muted">Tu guía para comer bien sin pensarlo demasiado. Vuelve aquí siempre que tengas una duda.</p></section>`;
    const act = mide(fase(d));
    if (act && ctxDe(n).length && !prev) return vPlanEnMarcha(n, d, docs, prev);
    if (act && ctxDe(n).length) return cab.replace(/<p class="small muted">[^<]*<\/p>/, '') + vPlanEnMarcha(n, d, docs, prev);
    const hoy = vHoyCtx(n, d), met = vMetab(n);
    if (act && (hoy || met)) {   // plan en marcha: metabolismo → calculadora → semana y compra; todo lo demás plegado
      const resto = planPara + vIncAlumno(n, d) + vAcuerdoAlumno(n, d) + vDocs(docs) + vFase(d) + (prev ? '' : vDiario(n, d));
      return cab + vRegistroFoco(n, d) + (prev ? '' : vBloqueAlumno(d)) + (prev ? '' : tarjetaTemporal(d)) + met + (prev ? '' : vBtnSemana()) + hoy + vMisComidas(n, d, prev) + `<details class="section nu-resto"><summary><b>Registro, acuerdos y documentos</b> <span class="muted small">· solo informativo</span></summary>${resto}</details>`;
    }
    /* «Mis comidas» solo con el plan de alimentación activo (Jesús, 17 dic): durante la recogida no sale */
    if (!prev && semana1(n, d)) return cab + vSemana1(n, d, false) + planPara + vDocs(docs);
    return cab + vRegistroFoco(n, d) + (act ? '' : vFase(d)) + vIncAlumno(n, d) + (prev ? '' : tarjetaTemporal(d)) + hoy + planPara + vAcuerdoAlumno(n, d) + (prev ? '' : (act ? vBtnSemana() : '')) + (act ? vMisComidas(n, d, prev) : '') + vDocs(docs) + (act ? vFase(d) : '') + (prev ? '' : vDiario(n, d));
  }
  /* ===== Nutrición con el plan en marcha (fase 3, 29 dic) =====
     1 prioridad · 2 opciones aprobadas · 3 tipo de día · 4 adaptar un plato · 5 plan completo · 6 comidas guardadas.
     Nada se inventa: la prioridad es su bloque, su foco o la última indicación de Jesús; las opciones salen de los menús que él publicó. */
  const RE_ING = [[/\bcen(a|as|ar)\b/, 'Cena'], [/desayun/, 'Desayuno'], [/meriend/, 'Merienda'], [/media manana|almuerz/, 'Media mañana'], [/\b(comida|comidas|comer|mediodia)\b/, 'Comida']];
  const RE_ALI = /cen(a|ar)|desayun|meriend|almuerz|comid|comer|come\b|picot|picar|plato|proteina|verdura|fruta|hidrato|dulce|postre|azucar|alcohol|agua|pan\b|alimenta|nutric|dieta|snack|ultraproces/;
  function prioridad(d) {
    const srv = d?.servicio, b = typeof NuBloques !== 'undefined' ? NuBloques.actual(srv) : null, f = srv?.foco;
    if (b) return { t: b.t, x: b.d || '', cuando: b.sigue ? `Desde el ${fCorta(b.ini)}` : `Del ${fCorta(b.ini)} al ${fCorta(b.fin)}`, de: 'bloque' };
    if (f?.tipo && focoVigente(srv) && (['alimentacion', 'foto_comida'].includes(f.tipo) || (f.texto && RE_ALI.test(norm(f.texto))))) return { t: Foco.titulo(f), x: '', cuando: +f.dias ? `Del ${fCorta(f.desde)} al ${fCorta(sumaDias(f.desde, +f.dias - 1))}` : `Desde el ${fCorta(f.desde || hoyISO())}`, de: 'foco', foto: f.tipo === 'foto_comida' };
    const v = (d?.devoluciones || []).find(x => x.prioridad || x.ajuste); if (v) return { t: v.prioridad || v.ajuste, x: '', cuando: `Revisión de la semana del ${fCorta(v.semana_inicio)}`, de: 'revision' };
    return null;
  }
  function vPrioridad(d, prev) {
    const p = prioridad(d);
    return `<section class="section"><div class="card stack nu-pri"><span class="eyebrow">Mi prioridad actual</span>${p ? `<h2>${esc(p.t)}</h2>${p.x ? `<p style="margin:0">${esc(p.x)}</p>` : ''}<span class="small muted">${esc(p.cuando)}</span>` : '<p style="margin:0">Todavía no tienes una prioridad de alimentación. Mientras tanto, apóyate en tus opciones de aquí abajo.</p>'}
      ${prev ? '' : `<div class="row" style="gap:8px;flex-wrap:wrap">${p?.foto ? '<button class="btn" data-act="nuFoto7">📷 Compartir una comida</button>' : ''}<button class="btn ghost" data-act="tab" data-t="coach">Tengo una duda</button></div>`}</div></section>`;
  }
  /* 2–3 comidas de los menús publicados: las de la comida de su prioridad o, si no, las de la que toca ahora */
  function vOpciones(n, d) {
    const x = docDe(n, 'menus'), M = (x?.datos?.menus || []).filter(m => (m.ops || []).length), l = ctxDe(n), i = ctxHoy(n), c = l[i], p = prioridad(d);
    const mImg = (x?.imagenes || []).length || x?.contenido, ver = tiene(x) ? '<button class="linkbtn small" data-act="nuDoc" data-k="menus" style="align-self:flex-start">Ver todos mis menús</button>' : '';
    const nv = !esPrev() && typeof Platos !== 'undefined'; if (nv && !M.length) return Platos.ideas({ x, url: n.url, texto: !!x?.contenido, momentos: [], ops: [] });
    if (!M.length) return `<section class="section"><div class="card stack"><h2>Mis opciones de partida</h2>${mImg ? '<p class="small muted" style="margin:0">Tus opciones están en las láminas de tus menús.</p><button class="btn ghost" data-act="nuDoc" data-k="menus">Ver mis menús</button>' : '<p class="small muted" style="margin:0">Jesús está preparando tus ejemplos. El resto de tu plan ya lo tienes aquí.</p>'}</div></section>`;
    const P = comidasPlan(c || l[0], +(c || l[0])?.ing || comidasDia(d?.servicio)), pt = norm((p?.t || '') + ' ' + (p?.x || '')), dePri = p ? RE_ING.find(([re]) => re.test(norm(p.t)))?.[1] || RE_ING.find(([re]) => re.test(pt))?.[1] : null;
    const hay = nm => M.some(m => norm(m.ing) === norm(nm)), ahora = P.items[comidaAhora(P)]?.n, momentos = [...new Set(M.map(m => m.ing).filter(Boolean))];
    const mom = S.nOpM && hay(S.nOpM) ? S.nOpM : dePri && hay(dePri) ? dePri : ahora && hay(ahora) ? ahora : momentos[0] || '';
    const mios = M.filter(m => norm(m.ing) === norm(mom)), suyo = c ? mios.filter(m => norm(m.ctx) === norm(c.n)) : [], gen = mios.filter(m => !m.ctx), base = suyo.length ? suyo : gen.length ? gen : c ? [] : mios;
    const ops = base.flatMap(m => m.ops.map(o => ({ ...o, _c: !c && m.ctx ? m.ctx : '' }))), eq = tiene(docDe(n, 'equivalencias')), kP = Math.max(0, P.items.findIndex(z => norm(z.n) === norm(mom)));
    if (nv) return Platos.ideas({ x, url: n.url, mom, momentos, ops, eq, kP, ver, ctx: c?.n || '' });
    return `<section class="section"><div class="card stack"><h2>Mis opciones de partida</h2>
      ${momentos.length > 1 ? `<div class="chips" role="group" aria-label="Comida">${momentos.map(m => `<button class="pill ${norm(m) === norm(mom) ? 'blue' : ''}" data-act="nuOpM" data-m="${esc(m)}" aria-pressed="${norm(m) === norm(mom)}">${esc(m)}</button>`).join('')}</div>` : ''}
      ${ops.length ? `<div class="nu-ops">${ops.slice(0, 3).map(o => `<details class="nu-op"><summary><b>${esc(o.n || 'Opción')}</b>${o._c ? `<small class="muted">${esc(o._c)}</small>` : `<small class="muted">${esc((o.ingr || []).map(z => z.n).slice(0, 4).join(', '))}</small>`}</summary>${(o.ingr || []).length ? `<ul class="small">${o.ingr.map(z => `<li>${esc(z.n)}${z.q ? ' · ' + cantTxt(z.n, z.q) : ''}</li>`).join('')}</ul>` : ''}${o.prep ? `<p class="small muted" style="margin:6px 0 0">${esc(o.prep)}</p>` : ''}</details>`).join('')}</div>` : `<p class="small muted" style="margin:0">Jesús está preparando tus ejemplos para «${esc(c?.n || '')}». Mientras, tienes los de tus otros días en tus menús.</p>`}
      <div class="row" style="gap:4px 16px;flex-wrap:wrap">${eq ? `<button class="linkbtn small" data-act="nuEqIng" data-k="${kP}">¿No te apetece? Cámbialo por otro alimento</button>` : ''}${ver}</div></div></section>`;
  }
  function vPlanEnMarcha(n, d, docs, prev) {
    const abre = (k, tit, sub, html) => `<details class="card nu-pl" data-pl="${k}" ${S.nPl?.[k] ? 'open' : ''}><summary><span class="grow"><b>${tit}</b><small>${sub}</small></span><span class="nu-fl" aria-hidden="true">›</span></summary><div class="nu-pl-in">${html}</div></details>`;
    const adapta = vHoyCtx(n, d, true), sems = semanasDe(n);
    /* La calculadora, siempre a la vista (Jesús, 30 dic): plegada no se encontraba */
    const calc = adapta ? `<section class="section" id="nu-calcu"><div class="card stack"><h2>${ICO_CALC} Calculadora de macros</h2><p class="small muted" style="margin:0">Elige alimentos y te calculo las cantidades para tu día.</p>${adapta}</div></section>` : '';
    /* v731: la portada de Nutrición del alumno. La calculadora es ahora «Crea tu plato», paso a paso; en la vista previa del coach sigue la de siempre */
    if (!prev && typeof Platos !== 'undefined') { const I = Platos.inicio(d, prioridad(d));
      return I.cab + vOpciones(n, d) + tarjetaTemporal(d) + vRegistroFoco(n, d) + vMetab(n, 'ctx') + I.semana + `<section class="en-sec np"><h2>Tu plan</h2>${abre('plan', 'Todo tu plan', 'Objetivo, documentos, menús y acuerdos', vMetab(n, 'obj') + vDocs(docs) + vIncAlumno(n, d) + vAcuerdoAlumno(n, d) + vFase(d))}${abre('comidas', 'Tu diario de comidas', 'Lo que has apuntado estos días', vDiario(n, d) || '<p class="small muted">Aún no has apuntado nada.</p>')}</section>`; }
    return vPrioridad(d, prev) + (prev ? '' : tarjetaTemporal(d)) + vOpciones(n, d) + vMetab(n, 'ctx') + calc +
      `<section class="section" style="gap:8px">
      ${prev ? '' : `<button type="button" class="card nu-pl nu-pl-b" data-act="nuSemana"><span class="grow"><b>Mi semana y lista de la compra</b><small>Organiza qué comes cada día</small></span><span class="nu-fl" aria-hidden="true">›</span></button>`}
      ${abre('plan', 'Mi plan completo', 'Objetivo, documentos, menús y acuerdos', vMetab(n, 'obj') + vDocs(docs) + vIncAlumno(n, d) + vAcuerdoAlumno(n, d) + vFase(d))}
      ${abre('comidas', 'Mis comidas guardadas', 'Tu archivo, para repetir platos y coger ideas', vRegistroFoco(n, d) + vMisComidas(n, d, prev) + (prev ? '' : vDiario(n, d)))}</section>`;
  }
  document.addEventListener('toggle', e => { const k = e.target?.dataset?.pl; if (k) (S.nPl ||= {})[k] = e.target.open; }, true);
  /* Lo primero que ve el alumno: su metabolismo, el déficit aplicado y sus contextos (kcal y macros), en números y gráficas */
  const CTX_COL = ['#3B7BD8', '#7B52A0', '#C98A2E', '#3F8A3F', '#C0504D', '#2E8E94'];
  function vMetab(n, parte) {   /* parte: 'obj' = objetivo y cómo se calcula · 'ctx' = su tipo de día de hoy · sin parte = las dos */
    const x = docDe(n, 'contextos'), m = x?.datos?.met || {}, cx = ctxDe(n).filter(c => +c.kcal), r = v => fmtNum(Math.round(v), 0);
    const tot = (+m.bmr || 0) + (+m.neat || 0) + (+m.ejer || 0), def = +m.def || 0, exc = m.exc == null ? 15 : +m.exc, exc0 = exc;
    if (!tot && !cx.length) return '';
    let h = '';
    if (tot && parte !== 'ctx') {
      const obj = tot * (1 - def / 100), seg = [['Basal', +m.bmr || 0, '#3B7BD8'], ['NEAT', +m.neat || 0, '#3F8A3F'], ['Ejercicio', +m.ejer || 0, '#C98A2E']].filter(z => z[1] > 0);
      h += `<div class="card stack nu-obj"><span class="eyebrow">Tu objetivo</span><div class="nu-gasto"><b class="num">${r(obj)}</b><small>kcal/día de media</small></div><span class="small muted">${def > 0 ? 'Déficit ' + fmtNum(def, 1) + ' % · ' : def < 0 ? 'Superávit ' + fmtNum(-def, 1) + ' % · ' : 'Mantenimiento · '}${fmtNum(exc, 0)} % de comidas flexibles</span>
        ${parte && exc > 0 ? `<div class="nu-res" role="img" aria-label="${r(obj * (1 - exc / 100))} kcal en tus días y ${r(obj * exc / 100)} para tus comidas libres"><i style="flex:${100 - exc}"></i><i class="l" style="flex:${exc}"></i></div><div class="row small" style="justify-content:space-between;gap:8px"><span><b class="num">${r(obj * (1 - exc / 100))}</b> tus días de plan</span><span><b class="num">${r(obj * exc / 100)}</b> para tus comidas libres</span></div>` : ''}
        <details class="nu-calc"><summary class="small">Ver cómo lo calculo</summary><div class="stack" style="gap:10px;margin-top:10px">`;
      h += `<div class="stack nu-met" style="gap:10px">
        <div class="nu-gasto"><b class="num">${r(tot)}</b><small>kcal/día de gasto medio · ${r(tot * 7)} a la semana</small></div>
        <div class="nu-bar" role="img" aria-label="Gasto: ${seg.map(z => z[0] + ' ' + r(z[1])).join(', ')}">${seg.map(z => `<i style="flex:${z[1]};background:${z[2]}"></i>`).join('')}</div>
        <div class="nu-leg">${seg.map(z => `<span><i style="background:${z[2]}"></i>${z[0]} <b class="num">${r(z[1])}</b></span>`).join('')}</div>
        <div class="nu-tiles"><div><b class="num">${def > 0 ? '−' + fmtNum(def, 1) + ' %' : def < 0 ? '+' + fmtNum(-def, 1) + ' %' : '0 %'}</b><small>${def > 0 ? 'déficit aplicado' : def < 0 ? 'superávit aplicado' : 'mantenimiento'}</small></div><div><b class="num">${r(obj)}</b><small>kcal/día objetivo</small></div><div><b class="num">${fmtNum(exc, 0)} %</b><small>comidas flexibles</small></div></div>
        <div class="nu-vs"><div><span>Gasto</span><div class="nu-vb"><i style="width:100%;background:#C98A2E"></i></div><b class="num">${r(tot)}</b></div><div><span>Objetivo</span><div class="nu-vb"><i style="width:${Math.max(4, Math.min(100, obj / tot * 100))}%;background:var(--blue)"></i></div><b class="num">${r(obj)}</b></div></div></div></div></details></div>`;
    }
    if (cx.length && parte !== 'obj') {
      const sem = semanasDe(n)[0], kc = Object.fromEntries(cx.map(c => [c.n, +c.kcal])), ds = sem ? (sem.dias || []).filter(d => d in kc) : [], media = ds.length ? ds.reduce((a, d) => a + kc[d], 0) / ds.length : null;
      /* Hoy arriba: su tipo de día (tocándolo lo cambia) con sus macros; si marcó exceso, cuánto ocupa. Debajo, el resto plegado */
      const kmax = Math.max(...cx.map(c => +c.kcal)), I0 = ctxDiaInfo(n), hc = I0.real ? cx.findIndex(c => c.n === I0.real) : -1, he = I0.de === 'exceso' ? cx.findIndex(c => c.n === I0.n) : -1, col = i => CTX_COL[i % CTX_COL.length];
      const macros = c => { const p = (+c.p || 0) * 4, ch = (+c.c || 0) * 4, g = (+c.g || 0) * 9, t = p + ch + g || 1, a = p / t * 100, b = a + ch / t * 100;
        return `<div class="nu-cr" style="padding:8px 4px 2px"><div class="nu-mc" style="flex-direction:column;align-items:flex-start;gap:4px"><span><i style="background:#3B7BD8"></i>Proteína <b class="num">${r(+c.p || 0)} g</b></span><span><i style="background:#3F8A3F"></i>Hidratos <b class="num">${r(+c.c || 0)} g</b></span><span><i style="background:#C98A2E"></i>Grasas <b class="num">${r(+c.g || 0)} g</b></span></div><i class="nu-dn" style="background:conic-gradient(#3B7BD8 0 ${a}%,#3F8A3F ${a}% ${b}%,#C98A2E ${b}% 100%)"></i></div>${c.d ? `<p class="small muted" style="margin:6px 4px 0">${esc(c.d)}</p>` : ''}`; };
      const E = exceso(), usados = (orgSem(lunesDe(hoyISO()))?.exceso || []).length, maxE = excMax(), Pe = E ? comidasPlan(cx[he >= 0 ? he : hc] || cx[0], comidasDia((esPrev() ? S.ficha?.srv : S.d?.servicio))) : null;
      const dia = new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric' });
      const nv = parte === 'ctx' && !esPrev() && typeof Platos !== 'undefined', plg = nv ? ['<details class="nd-mas"><summary>Calorías, macros y tus otros días</summary><div class="stack">', '</div></details>'] : ['', ''];
      h += `<div class="card stack nu-ctxs${nv ? ' nd' : ''}">${nv ? '' : parte ? '<h2>Mi día de hoy</h2>' : `<span class="eyebrow">Hoy · ${esc(dia)}</span>`}
        <label class="nu-hoy-sel" style="--cc:${hc >= 0 ? col(hc) : '#8C98B3'}"><select data-nuhoy aria-label="Tu tipo de día de hoy" ${S.vista || S.prueba ? 'disabled' : ''}>${hc < 0 ? '<option value="" selected>¿Qué día tienes hoy?</option>' : ''}${cx.map((c, i) => `<option value="${i}" ${i === hc ? 'selected' : ''}>${esc(c.n)}</option>`).join('')}</select>
          <i class="nu-cx-d"></i><b class="grow">${hc >= 0 ? esc(cx[hc].n) : '¿Qué día tienes hoy?'}</b>${hc >= 0 && he < 0 ? `<b class="num" style="font-size:20px">${r(+cx[hc].kcal)}</b><small>kcal</small>` : ''}<span class="nu-hoy-ch">▾</span></label>
        <span class="small muted" style="margin-top:-4px">${hc >= 0 ? 'Tócalo para cambiarlo por otro de tus contextos' : 'Toca y elige el tuyo: así te calculo bien las cantidades'}</span>
        ${E ? `<div class="nu-exc"><b>Hoy tienes un exceso</b><span>Ocupa el sitio de una comida. ¿De cuál?</span><div class="chips">${Pe.items.map(z => `<button type="button" class="pill ${norm(E.com) === norm(z.n) ? 'gold' : ''}" data-act="nuExc" data-v="${esc(z.n)}" aria-pressed="${norm(E.com) === norm(z.n)}">${esc(z.n)}</button>`).join('')}</div>${he >= 0 ? `<span>El resto de tu día lo calculo como <b>${esc(cx[he].n)}</b>, el de menos calorías${he === hc ? '' : ', aunque hoy sea otro tipo de día'}. Así te cuadra la semana.</span>` : E.partido ? '<span>Hoy juegas, así que tu día se queda como está.</span>' : ''}<button type="button" class="linkbtn small" data-act="nuExcNo">Al final hoy no</button></div>` : ''}
        ${nv && !E && !S.vista && hc >= 0 && usados < maxE ? `<button type="button" class="linkbtn small nu-exc-si" data-act="nuExcSi">Hoy voy a tener un exceso (llevas ${usados} de ${maxE})</button>` : ''}${plg[0]}
        ${he >= 0 ? (() => { const ke = Pe.items.findIndex(z => norm(z.n) === norm(E.com)), re = Pe.items.filter((z, i) => i !== ke), su = m => re.reduce((t, z) => t + (+z[m] || 0), 0); return ke < 0 || !re.length ? macros(cx[he]) : `<b class="nu-exc-r">Para ${re.length === 1 ? 'tu otra comida' : `tus otras ${re.length} comidas`}, en total</b>` + macros({ p: su('p'), c: su('c'), g: su('g') }); })() : hc >= 0 ? macros(cx[hc]) : ''}
        ${!nv && !E && !esPrev() && !S.vista && hc >= 0 && usados < maxE ? `<button type="button" class="linkbtn small nu-exc-si" data-act="nuExcSi">Hoy voy a tener un exceso (llevas ${usados} de ${maxE})</button>` : ''}
        ${cx.length > 1 ? `<details class="nu-otros"><summary class="small"><b>Tus otros contextos</b> · ${cx.length - (hc >= 0 ? 1 : 0)}</summary><div class="nu-cl" style="margin-top:8px">${cx.map((c, i) => i === hc ? '' : `<details class="nu-cx" style="--cc:${col(i)}"><summary><i class="nu-cx-d"></i><b class="grow">${esc(c.n)}</b><span class="nu-cx-b"><i style="width:${Math.max(8, +c.kcal / kmax * 100)}%"></i></span><b class="num">${r(+c.kcal)}</b><small class="muted">kcal</small></summary>${macros(c)}</details>`).join('')}</div></details>` : ''}
        ${parte && tot && exc0 > 0 ? `<p class="small muted" style="margin:0">Tus excesos ya están contados aparte: por eso tus días suman menos que tu media de ${r(tot * (1 - def / 100))} kcal.</p>` : ''}${plg[1]}
        ${!parte && media ? `<div class="nu-media"><b class="num">≈ ${r(media)}</b> kcal/día de media en tu semana tipo</div>` : ''}</div>`;
    }
    return parte === 'ctx' && !esPrev() ? `<section class="en-sec"><h2>Tu día</h2>${h}</section>` : `<section class="section">${h}</section>`;
  }
  /* Banner visible justo encima de la calculadora: toda la tarjeta abre la planificación */
  const vBtnSemana = () => `<section class="section"><button type="button" class="nu-semb" data-act="nuSemana"><span class="nu-semb-i">🗓</span><span class="grow"><b>Mi semana y Lista de la Compra</b><small>Organiza qué comes cada día y te saco la lista de la compra</small></span><span class="nu-semb-f">›</span></button></section>`;
  /* ---------- Mis comidas: archivo propio del alumno, en carpetas por momento del día (opcional) ----------
     Son las mismas filas de comidas_registro que el diario: aquí solo se agrupan por momento para consultarlas como ideas.
     El número de comidas al día es un ajuste del propio dispositivo; una carpeta con comidas nunca se oculta aunque se baje el número. */
  const CARP_ICO = { 'Desayuno': '🍳', 'Media mañana': '🍎', 'Comida': '🍽', 'Merienda': '🥪', 'Cena': '🌙', 'Otro': '📦' };
  const CARP_SET = { 2: ['Comida', 'Cena'], 3: ['Desayuno', 'Comida', 'Cena'], 4: ['Desayuno', 'Comida', 'Merienda', 'Cena'], 5: ['Desayuno', 'Media mañana', 'Comida', 'Merienda', 'Cena'], 6: ['Desayuno', 'Media mañana', 'Comida', 'Merienda', 'Cena', 'Otro'] };
  const carpN = d => { try { const v = +localStorage.getItem('lof-ncom'); if (v >= 2 && v <= 6) return v; } catch (e) { /* sin almacenamiento */ } return Math.min(6, Math.max(2, comidasDia(d?.servicio) || 3)); };
  const esArch = x => MOMENTOS.includes(x.momento) && (fotosDe(x).length > 0 || (x.alimentos || []).length > 0);
  const ordArch = (a, b) => String(b.fecha).localeCompare(String(a.fecha)) || String(b.created_at).localeCompare(String(a.created_at));
  const carpetasDe = (N, arch) => { const base = CARP_SET[N] || CARP_SET[3]; return MOMENTOS.filter(m => base.includes(m) || arch.some(x => x.momento === m)); };
  const tesela = (x, cls) => { const u = fotosDe(x)[0] && fotoUrl(fotosDe(x)[0]); return u ? `<img class="${cls}" src="${esc(u)}" alt="" loading="lazy">` : `<span class="${cls} cp-ph" aria-hidden="true">${esc(CARP_ICO[x.momento] || '🍽')}</span>`; };
  const esPrev = () => S.modo === 'coach' && !!S.ficha;
  const nutriFuente = () => esPrev() ? datosPrevia(S.ficha).nutri : S.d?.nutri;
  function vMisComidas(n, d, prev) {
    if (n.comErr) return '';
    const N = prev ? Math.min(6, Math.max(2, comidasDia(d?.servicio) || 3)) : carpN(d), arch = n.comidas.filter(esArch).sort(ordArch), nombres = carpetasDe(N, arch);
    pedirFotos(nombres.flatMap(m => arch.filter(x => x.momento === m).slice(0, 3).flatMap(x => fotosDe(x).slice(0, 1))));
    return `<section class="section" id="nu-carp"><div class="section-head"><h2>Mis comidas</h2><span class="pill">Opcional</span></div><div class="card stack">
      <p class="small muted" style="margin:0">Tu archivo de comidas, por carpetas. Guarda lo que comes con foto o alimentos y úsalo cuando necesites ideas: repetir un plato o recalcular sus cantidades.</p>
      ${prev ? `<span class="small muted">Vista de coach: sus carpetas según las comidas al día de su servicio (él las elige en su app).</span>` : `<div class="stack" style="gap:6px"><span class="small"><b>¿Cuántas comidas haces al día?</b></span><div class="choice" role="group" aria-label="Comidas al día" style="grid-template-columns:repeat(5,1fr)">${[2, 3, 4, 5, 6].map(i => `<button type="button" data-act="nuNCom" data-n="${i}" aria-pressed="${i === N}">${i}</button>`).join('')}</div></div>`}
      <div class="cp-grid">${nombres.map(m => { const l = arch.filter(x => x.momento === m), t = l.slice(0, 3); return `<button type="button" class="cp-fold" data-act="nuCarp" data-m="${esc(m)}" aria-label="Carpeta ${esc(m)}, ${l.length} comidas"><div class="cp-col${t.length < 3 ? ' c' + Math.max(1, t.length) : ''}">${(t.length ? t : [null]).map(x => x ? tesela(x, 'cp-t') : `<span class="cp-t cp-vac" aria-hidden="true"></span>`).join('')}</div><b>${CARP_ICO[m] || ''} ${esc(m)}</b><small class="muted">${l.length ? `${l.length} comida${l.length > 1 ? 's' : ''} · última ${esc(fCorta(l[0].fecha))}` : 'Aún vacía'}</small></button>`; }).join('')}</div>
      ${prev ? '' : `<div style="display:grid;grid-template-columns:${ctxDe(n).length ? '1fr 1fr' : '1fr'};gap:8px"><button class="btn" data-act="nuComNueva">＋ Guardar una comida</button>${ctxDe(n).length ? `<button class="btn ghost" data-act="nuCalc">${ICO_CALC} Calculadora</button>` : ''}</div>`}</div></section>`;
  }
  function galeriaCarp(m, fil) {
    const n = nutriFuente(); if (!n) return;
    const todas = n.comidas.filter(x => esArch(x) && x.momento === m).sort(ordArch), ctxs = [...new Set(todas.map(x => x.contexto).filter(Boolean))];
    const f = ctxs.includes(fil) ? fil : '', l = f ? todas.filter(x => x.contexto === f) : todas;
    pedirFotos(l.flatMap(x => fotosDe(x).slice(0, 1)));
    abrirSheet(`<div class="stack"><h2>${CARP_ICO[m] || ''} ${esc(m)}</h2><span class="small muted" style="margin-top:-8px">${todas.length} comida${todas.length === 1 ? '' : 's'} guardada${todas.length === 1 ? '' : 's'}</span>
      ${ctxs.length > 1 ? `<div class="choice" role="group" aria-label="Filtrar">${[['', 'Todas'], ...ctxs.map(c => [c, c])].map(([v, t]) => `<button type="button" data-act="nuCarpFil" data-m="${esc(m)}" data-c="${esc(v)}" aria-pressed="${v === f}">${esc(t)}</button>`).join('')}</div>` : ''}
      ${l.length ? `<div class="cp-gal">${l.map(x => `<button type="button" class="cp-it" data-act="nuComFic" data-id="${x.id}" aria-label="${esc(x.plato || alimentosTxt(x) || m)}">${tesela(x, 'cp-im')}<span class="cp-d">${esc(fCorta(x.fecha))}</span>${esc(x.plato || '') ? `<span class="cp-n">${esc(x.plato)}</span>` : (fotosDe(x).length ? '' : `<span class="cp-n">${esc((x.alimentos || []).map(a => a.n).slice(0, 3).join(', '))}</span>`)}</button>`).join('')}</div>` : `<div class="card small muted">Esta carpeta aún está vacía. Guarda aquí tu primera comida.</div>`}
      ${esPrev() ? '' : `<button class="btn full" data-act="nuComNueva" data-m="${esc(m)}">＋ Guardar una comida en ${esc(m)}</button>`}<button type="button" class="btn ghost full" data-act="cerrarSheet">Cerrar</button></div>`);
  }
  function fichaComida(id) {
    const n = nutriFuente(), x = n?.comidas.find(c => c.id === id); if (!x) return;
    const us = fotosDe(x).map(fotoUrl).filter(Boolean), calc = esCalc(x), hayAli = ctxDe(n).length > 0 && (x.alimentos || []).some(a => a && buscaAli(a.n));
    pedirFotos(fotosDe(x));
    abrirSheet(`<div class="stack"><button type="button" class="btn ghost sm" data-act="nuCarp" data-m="${esc(x.momento)}" style="align-self:flex-start">← ${esc(x.momento)}</button>
      ${us.length ? `<div class="cp-fotos">${us.map(u => `<img src="${esc(u)}" alt="" data-act="verImagenes" data-s="${esc(us.join('|'))}">`).join('')}</div>` : ''}
      <div class="stack" style="gap:2px"><h2 style="margin:0">${esc(x.plato || x.momento)}</h2><span class="small muted">${esc(x.momento)} · ${esc(fLarga(x.fecha))}</span></div>
      <div class="row" style="gap:6px;flex-wrap:wrap">${x.contexto ? `<span class="pill blue">${esc(x.contexto)}</span>` : ''}${calc ? pillCalc : ''}</div>
      ${(x.alimentos || []).length ? `<div class="card stack" style="gap:2px"><b class="small">Qué llevaba</b><span class="small">${esc(alimentosTxt(x))}</span></div>` : ''}
      ${x.nota && !calc ? `<p class="small muted" style="margin:0">«${esc(x.nota)}»</p>` : ''}
      ${esPrev() ? '' : `<button class="btn full" data-act="nuComRep" data-id="${x.id}">Repetir hoy</button>`}
      ${hayAli && !esPrev() ? `<button class="btn ghost full" data-act="nuComRecalc" data-id="${x.id}">${ICO_CALC} Recalcular cantidades</button>` : ''}
      ${esPrev() ? '<button type="button" class="btn ghost full" data-act="cerrarSheet">Cerrar</button>' : `<button class="btn ghost full" data-act="nuEditar" data-id="${x.id}">Editar esta comida</button>`}</div>`);
  }
  async function repetirComida(id) {
    const n = S.d?.nutri, x = n?.comidas.find(c => c.id === id); if (!x) return;
    if (S.modo === 'coach') return toast('Vista previa: el alumno lo repite desde su app');
    const { data, error } = await sb.from('comidas_registro').insert({ alumno_id: S.user.id, fecha: hoyISO(), momento: x.momento, contexto: x.contexto || null, alimentos: x.alimentos || [], foto: x.foto || null, plato: x.plato || null, encaja: null, compartido: false }).select().single();
    if (error) return fallo(error, AVISO);
    n.comidas = [...n.comidas, data]; S.nDia = hoyISO(); cerrarSheet(); toast('Añadida a tu diario de hoy'); render();
  }
  function vFase(d) {
    const f = fase(d); if (!f) return '';
    const txt = {
      recogida: ['Fase 1 · Conocer tu semana real', 'Durante 7 días apunta en tu diario todo lo que comes y bebes, sin cambiar nada y sin pesar. Sirve para que Jesús vea tu día a día y prepare tu plan. <b>No se evalúa:</b> cuanto más real, mejor.'],
      preparacion: ['Tu plan está en preparación', 'Todavía no hay un plan que cumplir, así que no se mide nada. Si quieres, puedes apuntar comidas en tu diario: es opcional.'],
      activo: ['Tu plan está activo', 'Cada día marcas en Hoy cuántas comidas de tu plan has cumplido: eso es la <b>aplicación del plan</b>. El diario es aparte y opcional: sirve para ver qué comes y si encaja con tu plan.'],
      revision: ['Estamos revisando tu plan', 'Sigue con tu plan actual hasta que Jesús te pase los cambios. Si algo no te encaja, cuéntaselo en tu check-in.']
    }[f];
    return `<section class="section"><div class="card stack" style="gap:6px"><div class="row"><span class="eyebrow grow">${txt[0]}</span><span class="pill ${FASES[f][1]}">${FASES[f][0]}</span></div><p class="small" style="margin:0">${txt[1]}</p></div></section>`;
  }
  function vMacros(c, ing) {
    const P = comidasPlan(c, ing);
    const rep = P.n < 2 ? '' : `<div class="nu-rep">${P.items.map(x => `<div><b>${esc(x.n)}</b><span class="num">${esc(fmtObj(x))}</span></div>`).join('')}${P.origen === 'iguales' ? '<small class="muted">Reparto orientativo (el día entre tus comidas): Jesús aún no lo ha fijado por comida.</small>' : ''}</div>`;
    return `<div class="nu-macros"><div class="k"><b class="num">${c.kcal ? fmtNum(+c.kcal, 0) : '—'}</b><small>kcal al día</small></div><div><b class="num">${g(c.p)}</b><small>Proteína</small></div><div><b class="num">${g(c.c)}</b><small>Hidratos</small></div><div><b class="num">${g(c.g)}</b><small>Grasas</small></div></div>${rep}`;
  }
  /* Comida que toca ahora según la hora (el alumno puede cambiarla) */
  const VENT = [[/^desayuno/i, 0, 11], [/media ma/i, 11, 13], [/^(comida|almuerzo)/i, 13, 16.5], [/merienda/i, 16.5, 19.5], [/^cena/i, 19.5, 24], [/recena/i, 22.5, 24]];
  function comidaAhora(P) {
    const d = new Date(), h = d.getHours() + d.getMinutes() / 60, w = P.items.map(x => VENT.find(v => v[0].test(x.n)));
    if (!w.some(Boolean)) return Math.min(P.n - 1, Math.max(0, Math.floor((h - 7) / (15 / P.n))));
    const ya = w.findIndex(v => v && h >= v[1] && h < v[2]); if (ya >= 0) return ya;
    const sig = w.findIndex(v => v && v[1] > h); return sig >= 0 ? sig : P.n - 1;
  }
  /* «Arroz blanco cocido 145 g (≈ ¾ taza)»: cantidad legible con su medida casera si el alimento está en la base */
  function cantTxt(nombre, q) {
    const m = /(\d+(?:[.,]\d+)?)\s*(g|gr|gramos)\b/i.exec(q || ''), a = m && (typeof Platos !== 'undefined' ? Platos.alim(nombre) : buscaAli(nombre));
    return a && numero(m[1]) > 0 ? `<b>${esc(Medida.txt(a, numero(m[1])))}</b> <span class="muted">(${esc(q)})</span>` : esc(q || '');
  }
  /* Opciones del plan (menús estructurados) para un contexto y una comida */
  function opcionesPlan(n, c, nomIng) {
    const M = docDe(n, 'menus')?.datos?.menus || [], k = norm(nomIng);
    return (M.find(m => norm(m.ctx) === norm(c.n) && norm(m.ing) === k) || M.find(m => !m.ctx && norm(m.ing) === k) || { ops: [] }).ops;
  }
  const ICO_CALC = '<svg class="ico-calc" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="2.5" width="15" height="19" rx="2.5"/><rect x="7.5" y="5.5" width="9" height="4" rx="1"/><path d="M8 13h.01M12 13h.01M16 13h.01M8 16.5h.01M12 16.5h.01M16 16.5h.01M8 19.5h.01M12 19.5h4"/></svg>';
  let planPara = '';   /* «Tu plan para …»: con el plan en marcha va dentro de «Registro, acuerdos y documentos» */
  function vHoyCtx(n, d, nuevo) {
    planPara = '';
    const l = ctxDe(n); if (!l.length) return '';
    const I = ctxDiaInfo(n), i = I.i, sems = semanasDe(n), dev = (d?.devoluciones || []).find(x => x.prioridad || x.ajuste);
    const cabP = `<div class="nu-plato-cab"><span class="nu-plato-ic">${ICO_CALC}</span><div><h2>Te ayudo a montar tu plato</h2><span class="small muted">Dime qué día tienes y qué comida quieres resolver: te calculo las cantidades con lo que tengas en casa.</span></div></div>
      <span class="eyebrow">1 · ¿Qué tipo de día tienes hoy?</span>
      <div class="chips" role="group" aria-label="Contexto de hoy">${l.map((x, kk) => `<button class="pill ${kk === i ? 'blue' : ''}" data-act="nuCtx" data-i="${kk}" aria-pressed="${kk === i}">${esc(x.n)}</button>`).join('')}</div>
      ${sems.length > 1 ? `<div class="row small" style="gap:6px;flex-wrap:wrap;align-items:center"><span class="muted">Esta semana:</span>${sems.map((p, kk) => `<button class="pill ${kk === semSel(n) ? 'gold' : ''}" data-act="nuSem" data-i="${kk}">${esc(p.nombre || 'Semana ' + (kk + 1))}</button>`).join('')}</div>` : ''}`;
    const vDev = dev ? `<section class="section"><div class="nu-dev small card"><span class="eyebrow">Tu prioridad ahora</span><div>${esc(dev.prioridad || dev.ajuste)}</div><span class="muted">Jesús · revisión de la semana del ${esc(fCorta(dev.semana_inicio))}</span></div></section>` : '';
    if (nuevo && i < 0) return '<p class="small" style="margin:0">Elige arriba tu tipo de día y te calculo las cantidades.</p>';
    /* Sin tipo de día elegido no se calcula nada: enseñar las cantidades de otro día confundiría */
    if (i < 0) { if (tiene(docDe(n, 'menus'))) planPara = '<section class="section"><div class="card stack"><span class="eyebrow">Tu plan</span><button class="btn sm ghost" data-act="nuDoc" data-k="menus" style="align-self:flex-start">🍽️ Todos mis menús</button></div></section>';
      return `<section class="section"><div class="card stack nu-hoy nu-plato">${cabP}<p class="small" style="margin:0"><b>Toca el tuyo y te calculo las cantidades.</b> Queda marcado también en Hoy.</p></div></section>${vDev}`; }
    const c = l[i], ing = +c.ing || comidasDia(d?.servicio);
    const P = comidasPlan(c, ing), ke = I.de === 'exceso' ? P.items.findIndex(z => norm(z.n) === norm(exceso()?.com || '')) : -1, k0 = S.nIng != null && S.nIng < P.n ? S.nIng : comidaAhora(P), k = k0 === ke && P.n > 1 ? (ke + 1 < P.n ? ke + 1 : ke - 1) : k0, it = P.items[k], ops = opcionesPlan(n, c, it.n), mImg = (docDe(n, 'menus')?.imagenes || []).length;
    const ir = (kk, t) => tiene(docDe(n, kk)) ? `<button class="btn sm ghost" data-act="nuDoc" data-k="${kk}">${t}</button>` : '';
    if (nuevo) return `<div class="stack nu-adapta" style="gap:12px">${P.n > 1 ? `<span class="small"><b>¿Qué comida quieres resolver?</b></span><div class="chips" role="group" aria-label="Comida">${P.items.map((x, kk) => kk === ke ? `<span class="pill gold">${esc(x.n)}: tu exceso</span>` : `<button class="pill ${kk === k ? 'blue' : ''}" data-act="nuIng" data-i="${kk}" aria-pressed="${kk === k}">${esc(x.n)}</button>`).join('')}</div>` : ''}
      <div class="nu-comida stack" style="gap:4px"><div class="row" style="gap:8px;align-items:baseline"><b class="grow">${esc(it.n)}</b><span class="small num">${esc(fmtObj(it))}</span></div>${P.origen === 'iguales' && P.n > 1 ? '<span class="small muted">Orientativo: tu día dividido entre tus comidas.</span>' : ''}</div>
      <div id="calc-inline" class="stack calc-inline" style="gap:14px" data-ctx="${i}" data-k="${k}"></div></div>`;
    return `<section class="section"><div class="card stack nu-hoy nu-plato">${cabP}
      ${I.de === 'tipo' ? '<p class="small muted" style="margin:0">📅 Es el que te toca hoy según tu semana tipo. Si tu día ha cambiado, toca otro.</p>' : ''}
      ${c.d ? `<p class="small muted" style="margin:0">${esc(c.d)}</p>` : ''}
      <details class="small"><summary>Tu día completo: ${c.kcal ? fmtNum(+c.kcal, 0) + ' kcal' : ''} · P ${g(c.p)} · C ${g(c.c)} · G ${g(c.g)}</summary>${vMacros(c, ing)}</details>
      ${P.n > 1 ? `<span class="eyebrow" style="margin-top:4px">2 · ¿Qué comida quieres resolver?</span><div class="chips" role="group" aria-label="Comida">${P.items.map((x, kk) => `<button class="pill ${kk === k ? 'blue' : ''}" data-act="nuIng" data-i="${kk}" aria-pressed="${kk === k}">${esc(x.n)}</button>`).join('')}</div>` : ''}
      <div class="nu-comida stack" style="gap:8px"><div class="row" style="gap:8px;align-items:baseline"><b class="grow">${esc(it.n)}</b><span class="small num">${esc(fmtObj(it))}</span></div>
        ${P.origen === 'iguales' && P.n > 1 ? '<span class="small muted">Orientativo: tu día dividido entre tus comidas.</span>' : ''}</div>
      <div id="calc-inline" class="stack calc-inline" style="gap:14px" data-ctx="${i}" data-k="${k}"></div></div></section>
    ${vDev}
    ${planPara = `<section class="section"><div class="card stack"><span class="eyebrow">Tu plan para ${esc(it.n.toLowerCase())}</span>
      ${ops.length ? `${ops.slice(0, S.nOpsTodas ? 99 : 3).map(o => `<div class="nu-op"><b class="small">${esc(o.n || 'Opción')}</b>${(o.ingr || []).length ? `<ul class="small">${o.ingr.map(x => `<li>${esc(x.n)}${x.q ? ' · ' + cantTxt(x.n, x.q) : ''}</li>`).join('')}</ul>` : ''}${o.prep ? `<div class="small muted">${esc(o.prep)}</div>` : ''}</div>`).join('')}${ops.length > 3 && !S.nOpsTodas ? `<button class="linkbtn small" data-act="nuOpsTodas" style="align-self:flex-start">Ver las ${ops.length} opciones</button>` : ''}`
        : mImg ? '<p class="small" style="margin:0">Tus opciones para esta comida están en las láminas de tus menús.</p>' : '<p class="small muted" style="margin:0">Aún no tienes menús escritos para esta comida: móntala con la calculadora de arriba o con tus equivalencias.</p>'}
      <div class="row" style="gap:8px;flex-wrap:wrap">${mImg && !ops.length ? '<button class="btn sm ghost" data-act="nuDoc" data-k="menus">🍽️ Ver mis menús</button>' : ''}${tiene(docDe(n, 'equivalencias')) ? `<button class="btn sm ghost" data-act="nuEqIng" data-k="${k}">✋ Equivalencias de ${esc(it.n.toLowerCase())}</button>` : ''}${ir('menus', '🍽️ Todos mis menús')}${ir('platos', '🥗 Montar un plato')}</div></div></section>`, ''}`;
  }
  function vDocs(docs) {
    if (!docs.length) return S.d && fase(S.d) ? '' : `<section class="section"><div class="card stack"><b>Tu plan está en camino</b><p class="small muted" style="margin:0">Jesús está preparando tu plan. Aquí tendrás tu contexto, tus menús, las equivalencias visuales, cómo construir tus platos y tu suplementación.</p></div></section>`;
    return `<section class="section"><div class="section-head"><h2>Tu plan</h2></div><div class="nu-docs">${docs.map(o => `<button class="card nu-doc" data-act="nuDoc" data-k="${esc(o.k)}"><span class="nu-ic" aria-hidden="true">${o.ic}</span><span class="grow"><b>${esc(o.t)}</b>${o.s ? `<small>${esc(o.s)}</small>` : ''}</span><span class="nu-fl" aria-hidden="true">›</span></button>`).join('')}</div>
      <p class="note">Consejo de Jesús: imprime tu tabla de contextos y la de equivalencias y tenlas a mano en la cocina.</p></section>`;
  }
  function vTablaCtx(l, ing) {
    return `<section class="section"><div class="card stack"><div class="tbl" style="overflow-x:auto"><table class="nu-tab"><thead><tr><th>Tipo de día</th><th class="num">kcal</th><th class="num">Prot.</th><th class="num">Hidr.</th><th class="num">Grasas</th></tr></thead><tbody>${l.map(c => `<tr><td><b>${esc(c.n)}</b>${c.d ? `<div class="small muted">${esc(c.d)}</div>` : ''}</td><td class="num"><b>${c.kcal ? fmtNum(+c.kcal, 0) : '—'}</b></td><td class="num">${g(c.p)}</td><td class="num">${g(c.c)}</td><td class="num">${g(c.g)}</td></tr>${txtReparto(c, ing) ? `<tr class="nu-tab-rep"><td colspan="5" class="small muted">${esc(txtReparto(c, ing))}</td></tr>` : ''}`).join('')}</tbody></table></div>
      <button class="btn ghost" data-act="nuPdfCtx">⬇ Descargar para imprimir (PDF)</button></div></section>`;
  }
  function vDoc(n, k, d) {
    const x = docDe(n, k), meta = DOCS.find(([c]) => c === k);
    const vuelta = `<button class="btn sm ghost" data-act="nuCerrar" style="align-self:flex-start">← Nutrición</button>`;
    if (!x) return `<section class="stack">${vuelta}<div class="card empty">Este apartado ya no está disponible.</div></section>`;
    const rutas = x.imagenes || [], imgs = rutas.filter(r => !esPdf(r)).map(r => n.url[r]).filter(Boolean), pdfs = rutas.filter(esPdf).map(r => n.url[r]).filter(Boolean);
    const ctx = k === 'contextos' ? ctxDe(n) : [];
    return `<section class="stack">${vuelta}<span class="eyebrow">Tu plan de alimentación</span><h1>${esc(meta?.[1] || x.titulo)}</h1>${meta?.[2] ? `<p class="small muted" style="margin:0">${esc(meta[2])}</p>` : ''}</section>
      ${ctx.length ? vTablaCtx(ctx, comidasDia(d?.servicio)) : ''}
      ${k === 'equivalencias' && (x.datos?.guias || []).length ? vGuias(x, n) : ''}${k === 'menus' && (x.datos?.menus || []).length ? vMenus(x, n) : ''}${k === 'suplementacion' && ((x.datos?.sup || []).length || x.datos?.hidratacion) ? vSup(x) : ''}
      ${x.contenido ? `<section class="section"><div class="card nu-texto">${parrafos(x.contenido)}</div></section>` : ''}
      ${pdfs.length ? `<section class="section"><div class="stack" style="gap:8px">${pdfs.map((u, i) => `<a class="btn full" href="${esc(u)}" target="_blank" rel="noopener">📄 Abrir ${pdfs.length > 1 ? 'el documento ' + (i + 1) : 'el documento'} (PDF)</a>`).join('')}</div><p class="small muted">Se abre en tu móvil: desde ahí puedes guardarlo o imprimirlo.</p></section>` : ''}
      ${imgs.length ? `<section class="section"><div class="nu-imgs">${imgs.map(u => `<button class="img" data-act="verImagen" data-src="${esc(u)}" aria-label="Ampliar imagen"><img src="${esc(u)}" alt="" loading="lazy"></button>`).join('')}</div><p class="small muted">Toca una imagen para verla en grande, guardarla o imprimirla.</p></section>` : ''}`;
  }

  /* ---------- Diario de comidas (opcional) ---------- */
  const ventana = () => [...Array(7)].map((_, i) => sumaDias(hoyISO(), i - 6));
  const ordMom = (a, b) => (MOMENTOS.indexOf(a.momento) + 1 || 9) - (MOMENTOS.indexOf(b.momento) + 1 || 9) || String(a.created_at).localeCompare(String(b.created_at));
  /* Plato calculado con la calculadora: no es una declaración del alumno ni una revisión del coach (los antiguos se reconocen por su nota) */
  const esCalc = x => /^Calculado (para|con la app)/i.test(x?.nota || '') || (x?.alimentos || []).some(a => a && a.origen);
  const pillCalc = '<span class="pill blue">Calculado con la app</span>';
  const pillEnc = x => { if (esCalc(x)) return pillCalc; const e = ENCAJA.find(([v]) => v === x.encaja); return e ? `<span class="pill ${e[2]}">${e[0] === 2 ? 'De su plan' : e[1]}</span>` : ''; };
  const pillEncA = x => { if (esCalc(x)) return pillCalc; const e = ENCAJA.find(([v]) => v === x.encaja); return e ? `<span class="pill ${e[2]}">${e[0] === 2 ? 'De tu plan' : e[1]}</span>` : ''; };
  function lineaComida(x, coach) {
    const fs = fotosDe(x), u = fs[0] && fotoUrl(fs[0]), todas = fs.map(fotoUrl).filter(Boolean).join('|');
    const mini = u ? (coach ? `<button class="img nu-mini" data-act="verImagenes" data-s="${esc(todas)}" aria-label="Ver fotos" style="position:relative"><img src="${esc(u)}" alt="">${fs.length > 1 ? `<span class="pill" style="position:absolute;right:2px;bottom:2px">+${fs.length - 1}</span>` : ''}</button>` : `<span style="position:relative;display:inline-block"><img class="nu-mini" src="${esc(u)}" alt="">${fs.length > 1 ? `<span class="pill" style="position:absolute;right:2px;bottom:2px">+${fs.length - 1}</span>` : ''}</span>`) : `<span class="nu-mini nu-ph" aria-hidden="true">🍽</span>`;
    return `<div class="line nu-com" ${coach ? '' : `data-act="nuEditar" data-id="${x.id}"`}>${mini}<div class="grow stack" style="gap:2px;min-width:0"><span class="small"><b>${esc(x.momento || 'Comida')}</b>${x.plato ? ' · ' + esc(x.plato) : ''}${x.contexto ? ` <span class="muted">· ${esc(x.contexto)}</span>` : ''}</span>
      ${alimentosTxt(x) ? `<span class="small muted">${esc(alimentosTxt(x))}</span>` : ''}${x.nota ? `<span class="small muted">«${esc(x.nota)}»</span>` : ''}${x.coach_nota && !coach ? `<span class="small"><b>Jesús:</b> ${esc(x.coach_nota)}</span>` : ''}</div>${coach ? pillEnc(x) : pillEncA(x)}</div>`;
  }
  function estadoCreacion(x) {
    return x.coach_estado === 'anadido' ? '<span class="pill ok">✓ Añadida a tus menús</span>' : x.coach_estado === 'visto' ? '<span class="pill blue">Revisada por Jesús</span>' : '<span class="pill">Enviada · pendiente de revisión</span>';
  }
  function vDiario(n, d) {
    const f = fase(d || S.d);
    const dias = ventana(), sel = dias.includes(S.nDia) ? S.nDia : hoyISO(), l = n.comidas.filter(x => x.fecha === sel).sort(ordMom), mias = n.comidas.filter(x => x.compartido);
    if (n.comErr) return `<section class="section" id="nu-diario"><div class="section-head"><h2>Tu diario de comidas</h2></div><div class="card small muted">${S.perfil?.rol === 'coach' ? AVISO : 'El diario de comidas estará disponible muy pronto.'}</div></section>`;
    return `<section class="section" id="nu-diario"><div class="section-head"><h2>Tu diario de comidas</h2><span class="pill ${f === 'recogida' ? 'blue' : ''}">${f === 'recogida' ? 'Pedido por Jesús · 7 días' : 'Opcional'}</span></div><div class="card stack">
      <p class="small muted" style="margin:0">${f === 'recogida' ? `Apunta cada comida con una foto, marcando alimentos o las dos cosas. Llevas <b>${new Set(n.comidas.filter(x => x.fecha >= sumaDias(hoyISO(), -6)).map(x => x.fecha)).size} de 7 días</b> con algo apuntado.` : 'No es obligatorio y no cuenta como cumplimiento. Apunta lo que comes cuando te ayude a ser consciente o tengas dudas. En cada comida puedes marcar si encaja con tu plan: así Jesús ve la calidad, no solo la cantidad.'}</p>
      <div class="reg-dias" role="group" aria-label="Día" style="--n:7">${dias.map(f => `<button type="button" data-act="nuDia" data-f="${f}" aria-pressed="${f === sel}" class="${n.comidas.some(x => x.fecha === f) ? 'hecho' : ''}"><small>${DIA3[fecha(f).getDay()]}</small><b class="num">${fecha(f).getDate()}</b></button>`).join('')}</div>
      ${l.length ? `<div>${l.map(x => lineaComida(x, false)).join('')}</div>` : `<p class="small muted" style="margin:0">${sel === hoyISO() ? 'Hoy' : 'Ese día'} no has apuntado nada.</p>`}
      <button class="btn" data-act="nuFoto7">📷 Subir foto de una comida</button><button class="btn ghost" data-act="nuNueva">＋ Apuntar con detalle (alimentos, creación propia…)</button></div></section>
      <section class="section"><div class="section-head"><h2>Tus creaciones</h2></div><div class="card stack">
        ${mias.length ? `<div>${mias.slice().reverse().map(x => `<div class="line" id="nuc-${x.id}" style="align-items:flex-start" data-act="nuEditar" data-id="${x.id}"><div class="grow stack" style="gap:2px"><span class="small"><b>${esc(x.plato || 'Plato sin nombre')}</b> <span class="muted">· ${esc(fCorta(x.fecha))}</span></span>${alimentosTxt(x) ? `<span class="small muted">${esc(alimentosTxt(x))}</span>` : ''}${x.coach_nota ? `<span class="small"><b>Jesús:</b> ${esc(x.coach_nota)}</span>` : ''}</div>${estadoCreacion(x)}</div>`).join('')}</div>` : ''}
        <p class="small muted" style="margin:0">¿Has inventado un plato que encaja con tu plan? Apúntalo y marca «Es una creación mía». Jesús la revisará y, si encaja con tu plan, puede añadirla a tus menús. Verás aquí en qué punto está.</p></div></section>`;
  }
  function momentoSugerido(dia) {
    if (dia !== hoyISO()) return 'Comida';
    const h = new Date().getHours() + new Date().getMinutes() / 60;
    return h < 11 ? 'Desayuno' : h < 13 ? 'Media mañana' : h < 16.5 ? 'Comida' : h < 19.5 ? 'Merienda' : 'Cena';
  }
  function formComida(id) {
    const n = S.d?.nutri; if (!n) return;
    const x = id ? n.comidas.find(c => c.id === id) : null; if (id && !x) return;
    const dia = x?.fecha || (ventana().includes(S.nDia) ? S.nDia : hoyISO());
    const pre = S.nMomPre; S.nMomPre = null;
    const st = { mom: x?.momento || (MOMENTOS.includes(pre) ? pre : momentoSugerido(dia)), sel: (x?.alimentos || []).map(a => ({ n: a.n, q: a.q || '' })), enc: x?.encaja ?? null, files: [], rutas: fotosDe(x || {}) };
    const propios = [...new Set(n.comidas.flatMap(c => (c.alimentos || []).map(a => a.n)))].filter(v => v && !TODOS.some(t => t.n === v));
    const ctx = ctxDe(n), chip = v => `<button type="button" class="pill" data-al="${esc(v)}">${esc(v)}</button>`;
    abrirSheet(`<form class="stack" id="f-nu"><h2>${x ? (x.compartido ? 'Tu creación' : 'Editar comida') : 'Apuntar una comida'}</h2><span class="small muted" style="margin-top:-8px">${esc(fLarga(dia))}</span>
      <div class="choice" role="group" aria-label="Momento">${MOMENTOS.map(m => `<button type="button" data-mom="${m}" aria-pressed="${m === st.mom}">${m}</button>`).join('')}</div>
      <div class="stack" style="gap:6px"><span class="small"><b>Fotos</b> <span class="muted">(opcional · puedes añadir varias)</span></span><div id="nu-foto" class="nu-foto"></div><label class="btn ghost full"><input type="file" id="nu-f" accept="image/*" multiple hidden><span id="nu-fl">📷 ${fotosDe(x || {}).length ? 'Añadir más fotos' : 'Hacer o subir fotos'}</span></label></div>
      <div class="stack" style="gap:8px"><span class="small"><b>Qué has comido</b> <span class="muted">(opcional · la cantidad también)</span></span>
        <div id="nu-sel" class="stack" style="gap:6px"></div>
        <div class="row" style="gap:8px"><input type="text" id="nu-q" list="nu-lista" placeholder="Busca o escribe un alimento nuevo" autocomplete="off"><button type="button" class="btn sm" id="nu-add">Añadir</button></div>
        <datalist id="nu-lista">${[...propios, ...TODOS.map(t => t.n)].map(v => `<option value="${esc(v)}">`).join('')}</datalist>
        ${propios.length ? `<details class="nu-gr" open><summary class="small"><b>Tus alimentos</b></summary><div class="chips">${propios.map(chip).join('')}</div></details>` : ''}
        ${GRUPOS.map(([gr, l]) => `<details class="nu-gr"><summary class="small"><b>${gr}</b></summary><div class="chips">${l.map(([v]) => chip(v)).join('')}</div></details>`).join('')}</div>
      ${ctx.length ? `<label class="f">¿Qué tipo de día era?<select id="nu-ctx"><option value="">Sin indicar</option>${ctx.map(c => `<option ${(x ? x.contexto : ctxDiaInfo(n, dia).real) === c.n ? 'selected' : ''}>${esc(c.n)}</option>`).join('')}</select></label>` : ''}
      ${mide(fase(S.d)) ? `<div class="stack" style="gap:6px"><span class="small"><b>¿Encaja con tu plan?</b> <span class="muted">(opcional)</span></span><div class="choice" role="group">${ENCAJA.map(([v, t]) => `<button type="button" data-enc="${v}" aria-pressed="${st.enc === v}">${t}</button>`).join('')}</div></div>` : ''}
      <label class="f"><span>Nota <span class="muted">(opcional)</span></span><textarea id="nu-n" rows="2" placeholder="Dónde estabas, cómo te sentiste, alguna duda…">${esc(x?.nota || '')}</textarea></label>
      <label class="row nu-comp"><input type="checkbox" id="nu-c" ${x?.compartido ? 'checked' : ''}><span class="small"><b>Es una creación mía</b><br><span class="muted">Compártela con Jesús para que la añada a tus menús y contextos</span></span></label>
      <label class="f" id="nu-pl" ${x?.compartido ? '' : 'hidden'}>Nombre del plato<input type="text" id="nu-p" value="${esc(x?.plato || '')}" placeholder="Ej. Bowl de salmón y quinoa"></label>
      <p class="err" id="nu-err"></p><button class="btn full" type="submit" id="nu-b">Guardar</button>
      ${x ? '<button class="btn ghost full" type="button" id="nu-del" style="color:var(--bad)">Borrar</button>' : ''}</form>`);
    const form = $('#f-nu');
    const pintar = () => {
      $('#nu-sel').innerHTML = st.sel.map((a, i) => { const t = TODOS.find(z => z.n === a.n); return `<div class="nu-it"><b>${esc(a.n)}</b><input type="text" data-qi="${i}" value="${esc(a.q)}" placeholder="${esc(t?.q ? 'ej. ' + t.q : 'cantidad')}" aria-label="Cantidad de ${esc(a.n)}"><button type="button" class="nu-x" data-quita="${i}" aria-label="Quitar">✕</button></div>`; }).join('');
      form.querySelectorAll('[data-al]').forEach(b => b.classList.toggle('blue', st.sel.some(a => a.n === b.dataset.al)));
      const us = [...st.rutas.map((r, k) => [fotoUrl(r), 'r', k]), ...st.files.map((f, k) => [URL.createObjectURL(f), 'f', k])].filter(z => z[0]);
      $('#nu-foto').innerHTML = us.map(([u, t, k]) => `<span style="position:relative;display:inline-block;margin:0 6px 6px 0"><img src="${esc(u)}" alt="Foto de la comida" style="max-width:120px;max-height:120px;border-radius:10px"><button type="button" data-qf="${t}${k}" aria-label="Quitar foto" style="position:absolute;top:-6px;right:-6px;width:22px;height:22px;border-radius:50%;border:0;background:var(--bad);color:#fff;font-weight:700">×</button></span>`).join('');
    };
    const anadir = v => { v = String(v || '').trim(); if (!v) return; const t = TODOS.find(z => z.n.toLowerCase() === v.toLowerCase()); const nom = t ? t.n : v.charAt(0).toUpperCase() + v.slice(1); if (!st.sel.some(a => a.n === nom)) st.sel.push({ n: nom, q: '' }); $('#nu-q').value = ''; pintar(); };
    form.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.mom) { st.mom = b.dataset.mom; form.querySelectorAll('[data-mom]').forEach(z => z.setAttribute('aria-pressed', z === b)); }
      else if (b.dataset.enc != null) { const v = +b.dataset.enc; st.enc = st.enc === v ? null : v; form.querySelectorAll('[data-enc]').forEach(z => z.setAttribute('aria-pressed', +z.dataset.enc === st.enc)); }
      else if (b.dataset.al) { const i = st.sel.findIndex(a => a.n === b.dataset.al); i >= 0 ? st.sel.splice(i, 1) : st.sel.push({ n: b.dataset.al, q: '' }); pintar(); }
      else if (b.dataset.qf) { const k = +b.dataset.qf.slice(1); b.dataset.qf[0] === 'r' ? st.rutas.splice(k, 1) : st.files.splice(k, 1); pintar(); }
      else if (b.dataset.quita != null) { st.sel.splice(+b.dataset.quita, 1); pintar(); }
      else if (b.id === 'nu-add') anadir($('#nu-q').value);
    });
    form.addEventListener('input', e => { if (e.target.dataset.qi != null) st.sel[+e.target.dataset.qi].q = e.target.value; });
    $('#nu-q').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); anadir(e.target.value); } });
    $('#nu-q').addEventListener('change', e => { if (TODOS.some(t => t.n === e.target.value) || propios.includes(e.target.value)) anadir(e.target.value); });
    $('#nu-f').addEventListener('change', e => { st.files.push(...[...e.target.files]); e.target.value = ''; if (st.files.length) $('#nu-fl').textContent = '📷 Añadir más fotos'; pintar(); });
    $('#nu-c').addEventListener('change', e => { $('#nu-pl').hidden = !e.target.checked; if (e.target.checked) $('#nu-p').focus(); });
    $('#nu-del')?.addEventListener('click', async () => {
      if (!confirm('¿Borrar esta comida de tu diario?')) return;
      const { error } = await sb.from('comidas_registro').delete().eq('id', x.id); if (error) return fallo(error);
      n.comidas = n.comidas.filter(c => c.id !== x.id); cerrarSheet(); toast('Borrada'); render();
    });
    pintar();
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const comp = $('#nu-c').checked, plato = $('#nu-p').value.trim(), nota = $('#nu-n').value.trim(), alimentos = st.sel.filter(a => a.n).map(a => a.q.trim() ? { n: a.n, q: a.q.trim() } : { n: a.n });
      if (!st.files.length && !st.rutas.length && !alimentos.length && !nota && !plato) { $('#nu-err').textContent = 'Añade una foto o algún alimento.'; return; }
      if (comp && !plato) { $('#nu-err').textContent = 'Ponle un nombre a tu plato para compartirlo.'; $('#nu-p').focus(); return; }
      const btn = $('#nu-b'); btn.disabled = true; btn.textContent = 'Guardando…';
      try {
        const rutas = [...st.rutas];
        for (const fl of st.files) {
          const blob = await reducirImagen(fl, 960), ruta = `${S.user.id}/menu/${dia}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}.jpg`;
          const up = await sb.storage.from('comidas').upload(ruta, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error;
          rutas.push(ruta);
        }
        const foto = rutas.join(';') || null;
        const fila = { alumno_id: S.user.id, fecha: dia, momento: st.mom, alimentos, foto, encaja: st.enc, contexto: $('#nu-ctx')?.value || null, nota: nota || null, compartido: comp, plato: plato || null };
        const r = x ? await sb.from('comidas_registro').update(fila).eq('id', x.id).select().single() : await sb.from('comidas_registro').insert(fila).select().single();
        if (r.error) throw r.error;
        const nueva = r.data || { ...x, ...fila };
        n.comidas = x ? n.comidas.map(c => c.id === x.id ? nueva : c) : [...n.comidas, nueva];
        if (rutas.length) await pedirFotos(rutas);
        if (S.d?.servicio?.foco?.tipo === 'foto_comida' && typeof marcarFoco === 'function') await marcarFoco(true, dia);   /* foco «foto de comida al día»: el día queda cumplido con foto o con lo que escriba (la foto no es obligatoria) */ 
        S.nDia = dia; cerrarSheet(); toast(comp && !x?.compartido ? 'Creación enviada a Jesús' : x ? 'Guardado' : 'Comida apuntada'); render();
      } catch (err) {
        console.error(err); btn.disabled = false; btn.textContent = 'Guardar';
        $('#nu-err').textContent = /comidas_registro|bucket|not found|relation/i.test(err.message || '') ? AVISO : 'No se ha podido guardar. Revisa la conexión e inténtalo de nuevo.';
      }
    });
  }

  /* ---------- Coach: seguimiento del diario y de las creaciones ---------- */
  function vCoach(f, a) {
    const nom = (a?.nombre || '').split(' ')[0] || 'Tu alumno';
    if (f.comidas === undefined) return '<section class="section"><div class="card small muted">Cargando su diario de comidas…</div></section>';
    if (f.comErr) return `<section class="section"><div class="card small muted">${AVISO} Con él, ${esc(nom)} podrá ver su plan en la pestaña Nutrición y apuntar lo que come.</div></section>`;
    const lim = sumaDias(hoyISO(), -13), l = f.comidas.filter(x => x.fecha >= lim), dias = [...new Set(l.map(x => x.fecha))].sort().reverse();
    const conE = l.filter(x => x.encaja != null && !esCalc(x)), pct = conE.length ? Math.round(conE.reduce((t, x) => t + x.encaja, 0) / (conE.length * 2) * 100) : null;
    const crea = f.comidas.filter(x => x.compartido).slice().reverse();
    return `<section class="section" id="nu-crea"><div class="section-head"><h2>Creaciones que comparte</h2>${crea.filter(x => !x.coach_estado).length ? `<span class="pill gold">${crea.filter(x => !x.coach_estado).length} nueva${crea.filter(x => !x.coach_estado).length > 1 ? 's' : ''}</span>` : ''}</div><div class="card stack">
      ${crea.length ? crea.map(x => { const u = fotosDe(x)[0] && fotoUrl(fotosDe(x)[0]); return `<div class="stack nu-crea" style="gap:6px"><div class="row" style="align-items:flex-start;gap:10px">${u ? `<button class="img nu-mini" data-act="verImagen" data-src="${esc(u)}" aria-label="Ver foto"><img src="${esc(u)}" alt=""></button>` : ''}<div class="grow stack" style="gap:2px"><b class="small">${esc(x.plato || 'Plato sin nombre')}</b><span class="small muted">${esc(fCorta(x.fecha))}${x.momento ? ' · ' + esc(x.momento) : ''}${x.contexto ? ' · ' + esc(x.contexto) : ''}</span>${alimentosTxt(x) ? `<span class="small">${esc(alimentosTxt(x))}</span>` : ''}${x.nota ? `<span class="small muted">«${esc(x.nota)}»</span>` : ''}${x.coach_nota ? `<span class="small"><b>Tu respuesta:</b> ${esc(x.coach_nota)}</span>` : ''}</div>${x.coach_estado === 'anadido' ? '<span class="pill ok">Añadida</span>' : x.coach_estado === 'visto' ? '<span class="pill blue">Vista</span>' : '<span class="pill gold">Nueva</span>'}</div>
        <div class="row" style="gap:6px;flex-wrap:wrap">${x.coach_estado !== 'anadido' ? `<button class="btn sm" data-act="nuEstado" data-id="${x.id}" data-v="anadido">Añadida a sus contextos</button>` : ''}${!x.coach_estado ? `<button class="btn sm ghost" data-act="nuEstado" data-id="${x.id}" data-v="visto">Marcar vista</button>` : ''}<button class="btn sm ghost" data-act="nuNota" data-id="${x.id}">${x.coach_nota ? 'Cambiar respuesta' : 'Responder'}</button></div></div>`; }).join('') : `<p class="small muted" style="margin:0">Cuando ${esc(nom)} comparta un plato que ha creado, te aparecerá aquí para que lo añadas a sus contextos.</p>`}</div></section>
    <section class="section"><div class="section-head"><h2>Su diario de comidas</h2><span class="small muted">opcional · 14 días</span></div><div class="card stack">
      <div class="kpis" style="grid-template-columns:repeat(3,1fr)"><div class="kpi"><div class="l">Días con algo apuntado</div><b class="num">${dias.length} / 14</b></div><div class="kpi"><div class="l">Comidas apuntadas</div><b class="num">${l.length}</b></div><div class="kpi"><div class="l">Encajan con su plan</div><b class="num">${pct == null ? '—' : pct + ' %'}</b></div></div>
      ${dias.length ? dias.map(d => `<div class="stack" style="gap:0"><span class="small muted" style="padding-top:6px">${esc(fLarga(d))}</span>${l.filter(x => x.fecha === d).sort(ordMom).map(x => lineaComida(x, true)).join('')}</div>`).join('') : `<p class="small muted" style="margin:0">${esc(nom)} no ha apuntado comidas estas dos semanas. Es opcional: puedes animarle a usarlo en los días de duda.</p>`}
      <p class="note">«Encajan» cuenta «sí» como 100 % y «más o menos» como 50 %, sobre las comidas en las que lo ha indicado.</p></div></section>`;
  }
  async function estado(id, v) {
    const f = S.ficha, x = f?.comidas?.find(c => c.id === id); if (!x) return;
    const { error } = await sb.from('comidas_registro').update({ coach_estado: v }).eq('id', id); if (error) return fallo(error);
    x.coach_estado = v; if (S.c?.creacionesNuevas) S.c.creacionesNuevas = S.c.creacionesNuevas.filter(c => c.id !== id);
    toast(v === 'anadido' ? 'Marcada como añadida a sus contextos' : 'Marcada como vista'); render();
  }
  function formNota(id) {
    const f = S.ficha, x = f?.comidas?.find(c => c.id === id); if (!x) return;
    abrirSheet(`<form class="stack" id="f-nun"><h2>Responder</h2><p class="small muted">${esc(x.plato || 'Su creación')}: lo verá en su pestaña Nutrición.</p><label class="f">Tu respuesta<textarea id="nun-t" rows="4" placeholder="Ej. ¡Genial! La añado como opción de comida en tu día de entreno.">${esc(x.coach_nota || '')}</textarea></label><button class="btn full" type="submit">Guardar</button></form>`);
    $('#f-nun').addEventListener('submit', async e => {
      e.preventDefault(); const t = $('#nun-t').value.trim() || null, c = { coach_nota: t, coach_estado: x.coach_estado || 'visto' }, antes = x.coach_nota || null;
      const { error } = await sb.from('comidas_registro').update(c).eq('id', id); if (error) return fallo(error);
      Object.assign(x, c); if (typeof Compromisos !== 'undefined') Compromisos.invalidar(); if (S.c?.creacionesNuevas) S.c.creacionesNuevas = S.c.creacionesNuevas.filter(z => z.id !== id);
      /* También le llega al chat, con la foto de la comida, y le avisa al móvil */
      let chat = false; if (t && t !== antes) { try { await Consultas.mensajeJesus(x.alumno_id || f.id, Consultas.marcaComida(x, fotosDe(x)[0]) + t); chat = true; } catch (er) { console.warn(er); } }
      cerrarSheet(); toast(chat ? 'Respuesta guardada y enviada a su chat' : 'Respuesta guardada'); render();
    });
  }
  /* Vista previa para el coach: lo que ve el alumno (sin su diario) */
  function datosPrevia(f) { return { nutri: { plan: (f.plan || []).filter(x => x.seccion === 'alimentacion' && x.visible !== false), url: f.planImg || {}, comidas: f.comidas || [], comErr: !!f.comErr }, servicio: f.srv }; }

  function pdfContextos(btn) {
    const coach = S.modo === 'coach' && S.ficha, d = coach ? datosPrevia(S.ficha) : S.d, l = ctxDe(d.nutri);
    const nombre = coach ? (S.c.perfiles.find(p => p.id === S.ficha.id)?.nombre || '') : (S.perfil?.nombre || '');
    if (!l.length) return toast('No hay tabla de contextos');
    return PDF.contextos(nombre, l.map(c => ({ ...c, _rep: txtReparto(c, comidasDia(d.servicio)) })), comidasDia(d.servicio), btn);
  }

  /* Cambiar el tipo de día de hoy, desde cualquier sitio: se guarda en su semana y, si ya lo había marcado hoy en «Marca tu día», también ahí */
  async function ponerHoy(c) {
    const F = fuenteCtx(), f = hoyISO(), c0 = ctxDe(nutriFuente() || vacio()).find(x => norm(x.n) === norm(c?.n)); if (!c0) return;
    S.nCtx = { uid: F.uid, f, n: c0.n }; render(); if (esPrev() || S.vista || S.prueba) return;   // pruebas del coach: no se guarda nada
    const l = lunesDe(f), o = orgDe(l) || {}, ctx = [...Array(7)].map((_, k) => o.ctx?.[k] || null); ctx[hoyK()] = c0.n;
    const ok = await guardarOrg(l, { ctx }), ok2 = await ctxEnDiario(c0.n);
    if (!ok || !ok2) return toast('No se ha podido guardar tu tipo de día. Revisa tu conexión y tócalo otra vez.');
    if (S.nCtx?.n === c0.n) S.nCtx = null;
  }
  /* Solo si hoy ya tenía un tipo de día marcado: elegirlo en Nutrición no cuenta como haber registrado el día */
  async function ctxEnDiario(nm) {
    const r = (S.d?.diario || []).find(x => x.fecha === hoyISO()); if (!nm || !r?.contexto || r.contexto === nm) return true;
    const { error } = await sb.from('registro_diario').update({ contexto: nm }).eq('alumno_id', S.user.id).eq('fecha', r.fecha); if (error) { console.warn(error); return false; }
    r.contexto = nm; return true;
  }
  document.addEventListener('change', e => { const t = e.target; if (!t.matches?.('select[data-nuhoy]')) return; const c = ctxDe(nutriFuente() || vacio()).filter(x => +x.kcal)[+t.value]; if (c) ponerHoy(c); });
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (['tab', 'ctab', 'modo', 'cerrarSub', 'fichaSub', 'cerrarFicha'].includes(a)) { S.nDoc = null; return; }
    if (!/^(nu|nb|s1|pl[A-Z])/.test(a)) return;   /* nu… = Nutrición · nb… = bloques de foco · s1… = primeros 14 días */
    switch (a) {
      case 'nuDoc': S.nDoc = b.dataset.k; render(); window.scrollTo(0, 0); break;
      case 'nuCerrar': S.nDoc = null; render(); window.scrollTo(0, 0); break;
      case 'nuExc': { if (esPrev()) { toast('Vista previa: lo marca el alumno desde su app'); break; } const l = lunesDe(hoyISO()), o = orgDe(l) || {}; await guardarOrg(l, { excM: { ...(o.excM || {}), [hoyK()]: b.dataset.v } }); render(); break; }
      case 'nuExcSi': case 'nuExcNo': { const l = lunesDe(hoyISO()), o = orgDe(l) || {}, k = hoyK(), M = { ...(o.excM || {}) }, X = (o.exceso || []).filter(z => z !== k); delete M[k]; if (a === 'nuExcSi') X.push(k);
        if (await guardarOrg(l, { exceso: X.sort((p, q) => p - q), excM: M }) === false) toast('No se ha podido guardar. Revisa tu conexión y tócalo otra vez.'); render(); break; }
      case 'nuCtx': await ponerHoy(ctxDe(nutriFuente() || vacio())[+b.dataset.i]); break;
      case 'nuDia': S.nDia = b.dataset.f; render(); break;
      case 'nuNCom': try { localStorage.setItem('lof-ncom', b.dataset.n); } catch (err) { /* sin almacenamiento */ } render(); break;
      case 'plCrear': Platos.crear(b.dataset.m ? { mom: b.dataset.m } : {}); break;
      case 'plEnsena': if (!Platos.ensena()) { S.tab = 'coach'; render(); window.scrollTo(0, 0); } break;
      case 'plIdea': Platos.idea(+b.dataset.i); break;
      case 'plCarps': Platos.carpetas(); break;
      case 'nuCarp': galeriaCarp(b.dataset.m, ''); break;
      case 'nuCarpFil': galeriaCarp(b.dataset.m, b.dataset.c); break;
      case 'nuComFic': fichaComida(+b.dataset.id); break;
      case 'nuComRep': repetirComida(+b.dataset.id); break;
      case 'nuComNueva': S.nMomPre = b.dataset.m || null; formComida(); break;
      case 'nuComRecalc': {
        const x = S.d?.nutri?.comidas.find(c => c.id === +b.dataset.id); if (!x) break;
        const sel = (x.alimentos || []).map(a => buscaAli(a?.n)).filter(Boolean).filter((a, i, v) => v.findIndex(z => z.n === a.n) === i).map(a => ({ a }));
        if (!sel.length) { toast('No he reconocido alimentos para calcular'); break; }
        S.calc = { ...(S.calc || st0()), sel }; formPlato(); break;
      }
      case 'nuCalc': if (S.modo !== 'coach') { Platos.crear(b.dataset.ctx != null ? { k: +b.dataset.k, paso: 3 } : {}); break; } if (b.dataset.ctx != null) S.calc = { ...(S.calc || st0()), k: +b.dataset.k }; formPlato(); break;
      case 'nuSemana': MenuSemana.abrir(b.dataset.l); break;
      case 'nuInc': formInc(b.dataset.k); break;
      case 'nuSeg': formSeguimiento(); break;
      case 'nuCola': abrirCola(); break;
      case 'nuIncIni': { const v = $('#inc-ini')?.value; if (!v) return toast('Elige la fecha'); try { await guardarResumen(S.ficha, d => { d.inicio = v; }); await cargarPlanificacion(S.ficha); render(); toast('Fecha guardada'); } catch (err) { fallo(err); } break; }
      case 'nuGuia': S.nGuia = +b.dataset.i; render(); break;
      case 'nuIngG': S.nIngG = +b.dataset.i; render(); break;
      case 'nuIng': S.nIng = +b.dataset.i; S.nOpsTodas = false; render(); break;
      case 'nuOpM': S.nOpM = b.dataset.m; render(); break;
      case 'nuOpsTodas': S.nOpsTodas = true; render(); break;
      case 'nuEqIng': S.nIngG = +b.dataset.k; S.nDoc = 'equivalencias'; render(); window.scrollTo(0, 0); break;
      case 'nuImportar': formImportar(); break;
      case 'nuFoto7': abrirSheet(`<div class="stack"><h2>📷 Tus comidas</h2><label class="btn full">📷 Elegir o hacer fotos<input type="file" id="cm-pick" accept="image/*" multiple hidden></label><button class="btn ghost full" data-act="nuSinFoto">✍️ Apuntar sin foto</button></div>`); break;
      case 'nuSinFoto': formComidas([], true, S.cmPre); S.cmPre = null; break;
      case 'nuHueco': S.cmPre = { dia: b.dataset.d, mom: b.dataset.m }; abrirSheet(`<div class="stack"><h2>${esc(momLab(b.dataset.m))} · ${esc(b.dataset.d === hoyISO() ? 'hoy' : fLarga(b.dataset.d))}</h2><label class="btn full">📷 Elegir o hacer foto<input type="file" id="cm-pick" accept="image/*" multiple hidden></label><button class="btn ghost full" data-act="nuSinFoto">✍️ Apuntar sin foto</button></div>`); break;
      case 's1Avisar': await avisarSemana1(); break;
      case 'nbEd': nbForm(+b.dataset.i); break;
      case 'nbRep': await nbRepetir(); break;
      case 'nuR7Obs': formR7Obs(+b.dataset.id); break;
      case 'nuR7Conc': formR7Conc(); break;
      case 'nuM7': case 'nuM7Tab': case 'nuM7Sel': case 'nuM7Pasa': case 'nuM7Lleva': m7Accion(b.dataset.act, b); break;
      case 'nuR7Copia': await copiarR7(); break;
      case 'nuR7Mov': { const base = S.r7ini || r7Base(S.ficha || {}); S.r7ini = sumaDias(base, +b.dataset.d); render(); { const o = $('#m7-obs'); if (o && S.fichaSub === 'mesa7') { S.sheetAuto?.guardar(); o.innerHTML = m7Obs(S.ficha); } } break; }
      case 'nuRfMov': S.rfIni = sumaDias(b.dataset.i, +b.dataset.d); render(); break;
      case 'nuSem': try { localStorage.setItem('lof-nsem', lunesDe(hoyISO()) + '|' + b.dataset.i); } catch (err) { /* */ }
        { const N = nutriFuente() || vacio(), k = ctxPorSemana(N); if (k >= 0) await ponerHoy(ctxDe(N)[k]); else render(); } break;
      case 'nuNueva': formComida(); break;
      case 'nuEditar': formComida(+b.dataset.id); break;
      case 'nuPdfCtx': await pdfContextos(b); break;
      case 'nuIrDiario': (S.nPl ||= {}).comidas = true; S.tab = 'nutri'; S.nDoc = null; S.nDia = b.dataset.f; render(); setTimeout(() => document.getElementById('nu-diario')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); break;
      case 'nuEstado': await estado(+b.dataset.id, b.dataset.v); break;
      case 'nuNota': formNota(+b.dataset.id); break;
      case 'nuFotos': await formFotos(); break;
      case 'nuPrev': S.nDoc = null; await abrirSub('nutriPrev'); break;
    }
  });

  const aislar = fn => (...args) => { try { return fn(...args); } catch (err) { console.error(err); return `<section class="section"><div class="card small muted">No se ha podido mostrar esta parte de Nutrición. Cierra y vuelve a abrir la app.</div></section>`; } };
  /* ---------- Seguimiento acordado: cuánto registra cada alumno (lo decide Jesús) ----------
     Se guarda como fila de planificación «seguimiento» (visible para el alumno, no es un apartado del plan).
     - ligero: solo la comprobación breve del check-in semanal (sin registro diario de comidas)
     - habitual: marcar cada día cuántas comidas del plan ha hecho + la comprobación semanal (lo que había hasta ahora)
     - temporal: un registro concreto pedido por Jesús, con qué, por qué, hasta cuándo y cuándo se revisa; al terminar se vuelve al habitual
     - menú semanal: herramienta opcional salvo que se acuerde; comidas flexibles: las que acuerde cada alumno */
  const NIVELES = { ligero: ['Ligero', 'Una comprobación breve en el check-in semanal'], habitual: ['Habitual', 'Marcar cada día cuántas comidas del plan has hecho, más la comprobación semanal'] };
  const QUE_TEMP = { fotos: 'Foto de cada comida', diario: 'Diario de comidas (qué y cuánto)', hambre: 'Hambre y saciedad en cada comida', otro: 'Otro registro' };
  function acuerdoDe(plan) {
    const x = (plan || []).find(z => z.clave === 'seguimiento'), d = x?.datos || {}, hoy = hoyISO();
    const t = d.temporal?.que && d.temporal.hasta && d.temporal.hasta >= hoy ? d.temporal : null;
    return { x, definido: !!x, reglasCena: d.reglasCena !== false, nivel: NIVELES[d.nivel] ? d.nivel : 'habitual', menu: !!d.menu, flexPct: d.flexN != null ? null : (d.flexPct ?? 15), flexN: d.flexN ?? null, temporal: t, temporalAcabado: d.temporal?.hasta && d.temporal.hasta < hoy ? d.temporal : null, minimo: d.minimo || '' };
  }
  const acuerdo = d => acuerdoDe(d?.nutri?.plan);
  /* Método de Jesús (30 dic): 1 o 2 excesos por semana, cada uno en el sitio de una comida, haga las comidas que haga al día. Si con alguien acuerda otro número o %, manda ese */
  const flexMax = (A, total) => A.flexN != null ? A.flexN : A.flexPct === 15 ? 2 : Math.round(total * A.flexPct / 100);
  const excMax = () => flexMax(acuerdo(S.d), 7 * (comidasDia(S.d?.servicio) || 3));
  const flexTxt = A => A.flexN == null && A.flexPct === 15 ? '1 o 2 a la semana' : A.flexN != null ? `${A.flexN} comida${A.flexN === 1 ? '' : 's'} flexible${A.flexN === 1 ? '' : 's'} a la semana` : `un ${A.flexPct} % de tus comidas de la semana como comidas flexibles`;
  const queTemp = t => t.que === 'otro' ? (t.otro || 'Registro acordado') : QUE_TEMP[t.que] || t.que;
  /* Lo que el alumno ve: qué es necesario ahora, qué es opcional y qué está pendiente de revisar por Jesús */
  function vAcuerdoAlumno(n, d) {
    if (!mide(fase(d))) return '';
    const A = acuerdoDe(n.plan), pend = (n.comidas || []).filter(x => x.compartido && !x.coach_estado).length;
    const nec = [A.nivel === 'habitual' ? 'En «Hoy», marca cada día cuántas comidas de tu plan has hecho (un toque).' : null, 'En el check-in semanal, cuéntanos cómo has podido aplicar lo acordado.', A.menu ? 'El domingo, planifica tu menú de la semana (puedes repetir el de la semana anterior).' : null, A.temporal ? `${queTemp(A.temporal)} hasta el ${fLarga(A.temporal.hasta)}.` : null, A.minimo || null].filter(Boolean);
    const opc = ['Revisar tus preferencias de alimentos si cambian.', 'Diario de comidas con foto o texto, si te ayuda.', A.menu ? null : 'Planificar el menú de la semana y sacar la lista de la compra.', 'Compartir platos tuyos para que Jesús los revise.'].filter(Boolean);
    return `<section class="section"><details class="card stack nu-acuerdo"><summary><span class="eyebrow">Lo que hemos acordado</span> <span class="small muted">· toca para verlo</span></summary>
      <p class="small" style="margin:8px 0 4px">Tu parte: aplicar las prioridades acordadas, participar en las revisiones, avisar de dificultades o cambios y completar el registro mínimo.</p>
      <b class="small">Necesario ahora</b><ul class="small" style="margin:2px 0 6px">${nec.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      <b class="small">Opcional</b><ul class="small" style="margin:2px 0 6px">${opc.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      ${pend ? `<b class="small">Pendiente de revisión de Jesús</b><p class="small" style="margin:2px 0">${pend} plato${pend > 1 ? 's' : ''} que has compartido. Los revisa en su próxima revisión; no hay respuesta inmediata.</p>` : ''}
      <button class="btn sm ghost" data-act="cqPref" style="align-self:flex-start;margin-top:6px">🥦 Mis preferencias de alimentos</button>
      <p class="small muted" style="margin:6px 0 0">Comidas flexibles: ${esc(flexTxt(A))}. Si una semana necesitas más, coméntalo en el check-in.</p></details></section>`;
  }
  /* Registro temporal pedido por Jesús: tarjeta en Hoy y en Nutrición mientras dura */
  function tarjetaTemporal(d) {
    d = d || S.d; if (!d?.servicio?.modulo_nutricion) return '';
    const A = acuerdo(d), t = A.temporal; if (!t) return '';
    return `<section class="section"><div class="card stack" style="gap:6px;border-color:var(--blue)"><div class="row"><span class="eyebrow grow">Registro acordado con Jesús</span><span class="pill blue">Hasta el ${esc(fCorta(t.hasta))}</span></div>
      <b>${esc(queTemp(t))}</b>${t.porque ? `<p class="small" style="margin:0"><b>Para qué:</b> ${esc(t.porque)}</p>` : ''}
      <p class="small muted" style="margin:0">${t.revision ? `Lo revisamos el ${esc(fLarga(t.revision))}. ` : ''}Al terminar vuelves a tu seguimiento habitual.</p>
      <button class="btn sm" data-act="nuIrDiario" style="align-self:flex-start">Apuntar</button></div></section>`;
  }
  /* Coach: tarjeta y formulario del seguimiento acordado */
  function vSeguimientoCoach(f, a) {
    if (!f?.plan) return '';
    const A = acuerdoDe(f.plan), nom = (a?.nombre || '').split(' ')[0], L = lunesDe(hoyISO());
    let aviso = '';
    if (A.nivel === 'habitual' && mide(faseCoach(f.id)) && typeof ingestasSemana === 'function') {
      const sem = [sumaDias(L, -7), sumaDias(L, -14)].map(l => ingestasSemana(f.diarioLargo || [], l, f.srv));
      if (sem.every(x => x.dias < MIN_DIAS_NUTRI)) aviso = `<div class="aprox small">Las dos últimas semanas faltan registros acordados (${sem.map(x => x.dias).join(' y ')} días). Antes de insistir, revisa con ${esc(nom)} si hay dificultades de aplicación, de comprensión o demasiada carga; quizá le encaje mejor el seguimiento ligero.</div>`;
    }
    return `<section class="section" id="nu-seg"><div class="section-head"><h2>Seguimiento acordado</h2><button class="btn sm ghost" data-act="nuSeg">✎ Cambiar</button></div><div class="card stack" style="gap:6px">
      <div class="row small"><span class="grow">Nivel</span><b>${NIVELES[A.nivel][0]}${A.definido ? '' : ' (por defecto)'}</b></div><div class="small muted">${NIVELES[A.nivel][1]}.</div>
      <div class="row small"><span class="grow">Menú semanal</span><b>${A.menu ? 'Acordado' : 'Opcional'}</b></div>
      <div class="row small"><span class="grow">Comidas flexibles</span><b>${A.flexN != null ? A.flexN + ' a la semana' : A.flexPct + ' %'}</b></div>
      ${A.minimo ? `<div class="small">Mínimo acordado: ${esc(A.minimo)}</div>` : ''}
      ${A.temporal ? `<div class="small"><b>Registro temporal:</b> ${esc(queTemp(A.temporal))} hasta el ${esc(fCorta(A.temporal.hasta))}${A.temporal.revision ? ` · revisión el ${esc(fCorta(A.temporal.revision))}` : ''}${A.temporal.porque ? ` · ${esc(A.temporal.porque)}` : ''}</div>` : A.temporalAcabado ? `<div class="small muted">El registro temporal (${esc(queTemp(A.temporalAcabado))}) terminó el ${esc(fCorta(A.temporalAcabado.hasta))}.</div>` : ''}
      ${aviso}</div></section>`;
  }
  function formSeguimiento() {
    const f = S.ficha; if (!f) return; const A = acuerdoDe(f.plan || []), d0 = A.x?.datos || {}, t = d0.temporal || {};
    abrirSheet(`<form class="stack" id="f-seg"><h2>Seguimiento acordado</h2><p class="small muted" style="margin-top:-8px">Cuánto tiene que registrar. Empieza por lo mínimo útil: puedes pedir más durante un tiempo concreto.</p>
      <div class="stack" style="gap:6px">${Object.entries(NIVELES).map(([k, [t1, t2]]) => `<label class="row small" style="gap:8px;align-items:flex-start"><input type="radio" name="seg-n" value="${k}" ${A.nivel === k ? 'checked' : ''} style="width:20px;height:20px"><span><b>${t1}</b><br><span class="muted">${t2}</span></span></label>`).join('')}</div>
      <label class="row small" style="gap:8px"><input type="checkbox" id="seg-menu" ${A.menu ? 'checked' : ''} style="width:20px;height:20px"> <span>Menú semanal acordado <span class="muted">(si no, es una herramienta opcional y no sale como pendiente)</span></span></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label class="f">Comidas flexibles<select id="seg-ft"><option value="pct" ${A.flexN == null ? 'selected' : ''}>% de sus comidas</option><option value="n" ${A.flexN != null ? 'selected' : ''}>Nº a la semana</option></select></label><label class="f">Cantidad<input type="number" step="any" id="seg-fv" min="0" max="50" value="${A.flexN ?? A.flexPct}"></label></div>
      <label class="row small" style="gap:8px"><input type="checkbox" id="seg-cena" ${A.reglasCena ? 'checked' : ''} style="width:20px;height:20px"> <span>Aplicar la pauta de cena LOF en sus avisos <span class="muted">(sin cereales, lácteos ni grasas que no sean de cocinado; pescado blanco y carne blanca)</span></span></label>
      <label class="f">Mínimo acordado (opcional, lo ve tal cual)<input type="text" id="seg-min" value="${esc(A.minimo)}" placeholder="Ej. Foto de la cena los días de partido"></label>
      <details class="card" ${t.que ? 'open' : ''}><summary class="small"><b>Registro temporal</b> · pedir algo concreto durante unos días</summary><div class="stack" style="gap:8px;margin-top:8px">
        <label class="f">Qué le pides<select id="seg-tq"><option value="">— Nada —</option>${Object.entries(QUE_TEMP).map(([k, l]) => `<option value="${k}" ${t.que === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <input type="text" id="seg-to" value="${esc(t.otro || '')}" placeholder="Si es «Otro», qué registro">
        <label class="f">Para qué (lo verá)<input type="text" id="seg-tp" value="${esc(t.porque || '')}" placeholder="Ej. ver por qué tienes hambre por la tarde"></label>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label class="f">Hasta<input type="date" id="seg-th" value="${esc(t.hasta || sumaDias(hoyISO(), 6))}"></label><label class="f">Lo revisamos el<input type="date" id="seg-tr" value="${esc(t.revision || '')}"></label></div></div></details>
      <p class="err" id="seg-err"></p><button class="btn full">Guardar</button></form>`);
    $('#f-seg').addEventListener('submit', async e => {
      e.preventDefault(); const tq = $('#seg-tq').value, fv = numero($('#seg-fv').value);
      const datos = { nivel: document.querySelector('[name="seg-n"]:checked')?.value || 'habitual', menu: $('#seg-menu').checked, reglasCena: $('#seg-cena').checked, minimo: $('#seg-min').value.trim() || '', flexPct: $('#seg-ft').value === 'pct' ? (fv ?? 15) : null, flexN: $('#seg-ft').value === 'n' ? (fv ?? 0) : null,
        temporal: tq ? { que: tq, otro: $('#seg-to').value.trim() || '', porque: $('#seg-tp').value.trim() || '', desde: t.que === tq && t.desde ? t.desde : hoyISO(), hasta: $('#seg-th').value || sumaDias(hoyISO(), 6), revision: $('#seg-tr').value || null } : (d0.temporal?.hasta < hoyISO() ? d0.temporal : null) };
      if (datos.temporal && tq && datos.temporal.hasta < hoyISO()) { $('#seg-err').textContent = 'La fecha «hasta» ya ha pasado.'; return; }
      const fila = { alumno_id: f.id, seccion: 'alimentacion', clave: 'seguimiento', titulo: 'Seguimiento acordado', datos, imagenes: [], orden: 92, visible: true, actualizado_at: new Date().toISOString() };
      const q = A.x?.id ? await sb.from('planificacion').update({ datos, visible: true, actualizado_at: fila.actualizado_at }).eq('id', A.x.id) : await sb.from('planificacion').insert(fila);
      if (q.error) { $('#seg-err').textContent = 'No se ha podido guardar (' + (q.error.message || '').slice(0, 100) + ')'; return; }
      cerrarSheet(); toast('Seguimiento guardado: lo verá en su pestaña Nutrición'); await cargarPlanificacion(f); render();
    });
  }
  /* ---------- Cola de revisiones de nutrición (coach) ----------
     Una tarjeta por alumno con motivo, responsable, fecha y siguiente acción. Solo entra lo que pide una decisión:
     revisiones programadas (registro temporal, reunión y entrega de la incorporación, materiales de una versión anterior)
     y dudas relevantes (pide ayuda en el check-in, platos compartidos sin revisar). Las fotos, variaciones o un día sin
     registro no son incidencias. Las métricas salen de fechas que la app ya guarda: no se estima ningún ahorro. */
  function colaRevisiones() {
    const c = S.c || {}, hoy = hoyISO(), L = lunesDe(hoy), lAnt = sumaDias(L, -7), out = [];
    (c.perfiles || []).filter(p => typeof esCliente === 'function' ? esCliente(p) : p.activo !== false).forEach(a => {
      const srv = (c.servicios || []).find(x => x.alumno_id === a.id); if (!srv?.modulo_nutricion || srv.modulo_futbol && !srv.modulo_nutricion) return;
      const plan = c.planNutri?.[a.id] || [], items = [], add = (tipo, motivo, fecha, accion, ir) => items.push({ tipo, motivo, fecha, accion, resp: 'Jesús', ir: ir || { sub: 'alimentacion' } });
      const A = acuerdoDe(plan), inc = plan.find(x => x.clave === 'incorporacion')?.datos || {}, it = inc.items || {}, publicado = plan.some(x => ENTREGAS.some(([k]) => k === x.clave) && x.visible !== false && tiene(x));
      if (A.temporal?.revision && A.temporal.revision <= sumaDias(hoy, 2)) add('programada', `Revisar el registro temporal: ${queTemp(A.temporal)}`, A.temporal.revision, 'Ver su diario y decidir si termina o se alarga', { sub: 'alimentacion', ancla: 'nu-seg' });
      if (inc.inicio && !publicado) {
        const dia = diaInc(inc);
        if (dia >= 8 && it.reunion?.estado !== 'validado') add('programada', `Reunión de la semana 2 (día ${dia} de 14)`, sumaDias(inc.inicio, 7), 'Programarla o marcarla como hecha', { sub: 'alimentacion', ancla: 'nu-inc' });
        if (dia >= 11) add('programada', `Entregar el plan (día ${dia} de 14)`, sumaDias(inc.inicio, 13), 'Importar o revisar y publicar los apartados', { sub: 'alimentacion', ancla: 'nu-inc' });
      }
      if (publicado) { const e = coherencia(plan, srv).filter(o => o.niv === 'error'); if (e.length) add('programada', `${e.length} punto${e.length > 1 ? 's' : ''} de coherencia por corregir`, hoy, 'Abrir «Coherencia del plan»', { sub: 'alimentacion', ancla: 'nu-coh' }); }
      const chk = (c.checkins || []).find(k => k.alumno_id === a.id && k.semana_inicio === lAnt);
      if (chk?.aplicacion_plan === 'ayuda') add('duda', 'Pide ayuda para adaptar el plan' + (chk.dificultades ? `: «${chk.dificultades.slice(0, 90)}»` : ''), sumaDias(lAnt, 7), 'Responder en su devolución', { tab: 'checkins', ancla: 'ac-chk' });
      const nc = (c.creacionesNuevas || []).filter(x => x.alumno_id === a.id).length;
      if (nc) add('duda', `${nc} plato${nc > 1 ? 's' : ''} compartido${nc > 1 ? 's' : ''} sin revisar`, hoy, 'Revisarlos en la próxima revisión', { sub: 'alimentacion', ancla: 'nu-crea' });
      const nuevos = items.filter(x => !(typeof vistoCoach === 'function' && vistoCoach(`nu|${a.id}|${x.motivo}`)));   // lo que ya abriste se va, como un mail leído
      if (nuevos.length) out.push({ a, items: nuevos.sort((x, y) => String(x.fecha).localeCompare(String(y.fecha))) });
    });
    return out.sort((x, y) => String(x.items[0].fecha).localeCompare(String(y.items[0].fecha)));
  }
  function metricasNutri() {
    const c = S.c || {}, dias = [], vers = [];
    Object.values(c.planNutri || {}).forEach(plan => {
      const ini = plan.find(x => x.clave === 'incorporacion')?.datos?.inicio, pubs = plan.filter(x => ENTREGAS.some(([k]) => k === x.clave) && x.datos?.pub_at).map(x => x.datos.pub_at.slice(0, 10)).sort();
      if (ini && pubs[0]) dias.push(Math.max(0, Math.round((fecha(pubs[0]) - fecha(ini)) / 864e5)));
      const v = plan.find(x => x.clave === 'contextos')?.datos?.version?.n; if (v) vers.push(v);
    });
    const med = l => { if (!l.length) return null; const o = l.slice().sort((p, q) => p - q), m = Math.floor(o.length / 2); return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2; };
    return { n: dias.length, dias: med(dias), ajustes: vers.length ? vers.reduce((p, q) => p + q, 0) - vers.length : null, conVersion: vers.length, devoluciones: (c.devoluciones || []).length };
  }
  function abrirCola() {
    const l = colaRevisiones(), M = metricasNutri(), TIPO = { programada: ['Programada', 'blue'], duda: ['Duda relevante', 'warn'] };
    abrirSheet(`<div class="stack"><span class="eyebrow">Nutrición</span><h2>Revisiones pendientes</h2>
      <p class="small muted" style="margin-top:-6px">Solo lo que pide una decisión tuya. Las fotos, las variaciones y los días sin registro no aparecen como incidencias.</p>
      ${l.length ? l.map(({ a, items }) => `<div class="card stack" style="gap:6px"><div class="row"><b class="grow">${esc(a.nombre)}</b><button class="btn sm ghost" data-act="irAviso" data-id="${a.id}">Ficha ›</button></div>
        ${items.map(x => `<button class="coh-l cola-ir" data-act="irAviso" data-k="${esc(x.motivo)}" data-id="${a.id}" data-sub="${x.ir.sub || ''}" data-tab="${x.ir.tab || ''}" data-ancla="${x.ir.ancla || ''}"><span class="pill ${TIPO[x.tipo][1]}" style="flex:none">${TIPO[x.tipo][0]}</span><span class="grow"><b>${esc(x.motivo)}</b><br><span class="muted">${esc(fCorta(x.fecha))} · ${esc(x.resp)} · ${esc(x.accion)}</span></span><span class="cola-flecha" aria-hidden="true">›</span></button>`).join('')}</div>`).join('') : '<div class="card small muted">No hay revisiones pendientes de nutrición.</div>'}
      <details class="card small"><summary><b>Métricas (automáticas)</b></summary><div class="stack" style="gap:4px;margin-top:6px">
        <div>Días desde el inicio de la incorporación hasta publicar el plan: <b>${M.dias != null ? fmtNum(M.dias, 0) + ' (mediana de ' + M.n + ')' : 'sin datos aún'}</b></div>
        <div>Ajustes de contextos (versiones después de la primera): <b>${M.ajustes != null ? M.ajustes + ' en ' + M.conVersion + ' alumno' + (M.conVersion > 1 ? 's' : '') : 'sin datos aún'}</b></div>
        <div>Devoluciones enviadas en las últimas 5 semanas: <b>${M.devoluciones}</b></div>
        <p class="muted" style="margin:4px 0 0">Salen de fechas que la app guarda sola desde esta versión (publicación, versiones, devoluciones). No mide minutos de trabajo ni estima ahorros.</p></div></details>
      <button class="btn ghost full" data-act="cerrarSheet">Cerrar</button></div>`);
  }
  /* ---------- Incorporación · primeros 14 días ----------
     Semana 1: 5 entradas (composición, estilo de vida, registro de 7 días, analítica, preferencias).
     Semana 2: reunión, entrega del plan (apartados publicados) y suplementación.
     Cada entrada se guarda como fila privada de planificación (clave «inc-…», no visible: notas y archivos solo del coach)
     y un resumen sin contenido (clave «incorporacion», visible) para que el alumno vea en qué punto está. */
  const INC = [['composicion', 'Composición corporal', '📏', 'Peso, % de grasa, percentil y objetivos realistas'], ['estilo', 'Cuestionario de estilo de vida', '📝', 'Trabajo, descanso, entrenamiento, estrés, hábitos, digestión'], ['registro7', 'Registro de alimentación · 7 días', '📷', 'Todo lo que come y bebe, mejor con fotos'], ['analitica', 'Analítica de sangre y orina', '🩸', 'Y de heces si hiciera falta'], ['preferencias', 'Preferencias alimentarias', '🥦', 'Qué alimentos le gustan y cuáles no; alergias e intolerancias']];
  const INC_EST = { pendiente: ['Pendiente', ''], recibido: ['Recibido', 'blue'], revision: ['Revisar', 'warn'], validado: ['Validado', 'ok'], no_disponible: ['No disponible', ''], no_aplica: ['No aplica', ''] };
  const ENTREGAS = [['contexto', 'Informe de contexto y plan de acción'], ['contextos', 'Contextos y macros'], ['equivalencias', 'Guía visual de equivalencias'], ['menus', 'Menús por contexto'], ['platos', 'Cómo construir tus platos'], ['suplementacion', 'Plan de suplementación']];
  const esInc = x => /^inc-|^incorporacion$|^seguimiento$/.test(x?.clave || '');
  const incHecho = e => ['recibido', 'revision', 'validado', 'no_aplica', 'no_disponible'].includes(e);
  const resumenInc = plan => plan.find(x => x.clave === 'incorporacion')?.datos || {};
  const diaInc = r => r.inicio ? Math.max(1, Math.floor((fecha(hoyISO()) - fecha(r.inicio)) / 864e5) + 1) : null;
  /* Composición corporal de referencia para la incorporación: la medición sobre la que se fijaron los objetivos
     (la última hasta el día en que se creó el objetivo; si no consta, la primera medición) */
  function refComp(f, a) {
    const med = conKgGrasa((f?.med || []).slice().sort((x, y) => String(x.fecha).localeCompare(String(y.fecha)))), obj = f?.medObj || null;
    if (!med.length) return { ref: null, obj };
    const dia = String(obj?.created_at || obj?.creado_at || '').slice(0, 10), antes = dia ? med.filter(m => m.fecha <= dia) : [];
    const ref = antes.length ? antes[antes.length - 1] : med[0];
    const cl = clasifGrasa(ref.grasa_pct, a?.sexo, edadDe(a?.fecha_nacimiento, ref.fecha));
    return { ref, obj, cl, edad: edadDe(a?.fecha_nacimiento, ref.fecha) };
  }
  const CAMPOS_REF = [['peso', 'Peso', ' kg'], ['grasa_pct', '% grasa', ' %'], ['grasa_kg', 'Kg de grasa', ' kg'], ['cintura', 'Cintura', ' cm'], ['cadera', 'Cadera', ' cm'], ['abd_bajo', 'Abdomen bajo', ' cm']];
  function textoComp(c, a) {
    if (!c.ref) return '';
    const r = c.ref, o = c.obj || {}, mm = r.peso && r.grasa_kg != null ? r.peso - r.grasa_kg : null;
    const l = [`Composición corporal de referencia (${fCorta(r.fecha)})${a?.sexo ? ` · ${a.sexo}` : ''}${c.edad != null ? `, ${c.edad} años` : ''}`];
    CAMPOS_REF.forEach(([k, t, u]) => { if (r[k] != null) l.push(`- ${t}: ${fmtNum(r[k])}${u}${o[k] != null ? ` → objetivo ${fmtNum(Number(o[k]))}${u}` : ''}`); });
    if (mm != null) l.push(`- Masa magra: ${fmtNum(mm)} kg`);
    if (c.cl) l.push(`- Percentil de grasa: ${c.cl.l} (rango saludable ${RANGOS_GRASA[a.sexo].find(x => (c.edad ?? 30) <= x[0]).slice(1, 3).join('–')} %, tramo ${c.cl.tramo} años)`);
    if (c.obj) l.push(`- Objetivo${o.fecha ? ` para el ${fCorta(o.fecha)}` : ''}${o.nota ? `: ${o.nota}` : ''}`);
    return l.join('\n');
  }
  function vRefComp(c, a) {
    if (!c.ref) return `<div class="card small muted">Aún no tiene mediciones. Añade la valoración inicial en «Composición corporal» de su ficha y aquí aparecerá sola.</div>`;
    const r = c.ref, o = c.obj || {};
    return `<div class="card stack" style="gap:6px"><div class="row" style="gap:8px"><b class="grow small">Medición de referencia · ${esc(fCorta(r.fecha))}</b>${c.cl ? `<span class="pill ${c.cl.n}">${esc(c.cl.l)}</span>` : ''}</div>
      ${CAMPOS_REF.filter(([k]) => r[k] != null).map(([k, t, u]) => `<div class="row small"><span class="grow">${t}</span><b>${fmtNum(r[k])}${u}</b>${o[k] != null ? `<span class="muted">&nbsp;→ 🎯 ${fmtNum(Number(o[k]))}${u}</span>` : ''}</div>`).join('')}
      ${c.obj ? (o.nota ? `<p class="small" style="margin:0">🎯 ${esc(o.nota)}</p>` : '') : '<p class="small" style="color:var(--warn);margin:0">Falta fijar el objetivo de composición corporal (botón 🎯 Objetivo en su ficha).</p>'}
      <button type="button" class="btn sm ghost" id="inc-cc" style="align-self:flex-start">📋 Copiar para ChatGPT</button></div>`;
  }
  function vIncCoach(f, a, o = {}) {
    const plan = f.plan; if (!plan) return '<section class="section"><div class="card small muted">Cargando su incorporación…</div></section>';
    const r = resumenInc(plan), dia = diaInc(r), nom = (a?.nombre || '').split(' ')[0], cc = refComp(f, a);
    let it0 = r.items || {};
    // la composición corporal se rellena sola con la medición de referencia y el objetivo de su ficha
    if (f.cuest === undefined && typeof Cuest !== 'undefined') Cuest.cargarFicha(f).then(() => { if (S.ficha === f) render(); });
    const auto = k => { const ce = typeof Cuest !== 'undefined' && f.cuest ? Cuest.estado(k, f.cuest) : null, cur = it0[k]; if (ce === 'enviado' && (!cur?.estado || cur.estado === 'pendiente')) return { ...(cur || {}), estado: 'recibido', fecha: (f.cuest.find(x => x.tipo === k)?.enviado_at || '').slice(0, 10), calidad: cur?.calidad || 'En la app' }; return cur; };
    /* La analítica que sube por el chat cuenta como recibida (la ves en su chat) */
    const anC = (S.c?.consultas || []).filter(c => c.alumno_id === f.id && c.tema === 'analitica' && c.foto).sort((x, y) => String(y.creado_at).localeCompare(String(x.creado_at)));
    const anA = !anC.length || (it0.analitica?.estado && it0.analitica.estado !== 'pendiente') ? it0.analitica : { ...(it0.analitica || {}), estado: 'recibido', fecha: String(anC[anC.length - 1].creado_at || '').slice(0, 10), calidad: `Por el chat · ${anC.length} archivo${anC.length > 1 ? 's' : ''}` };
    it0 = { ...it0, estilo: auto('estilo'), preferencias: auto('preferencias'), analitica: anA };
    const it = { ...it0, composicion: it0.composicion?.estado && it0.composicion.estado !== 'pendiente' ? it0.composicion : cc.ref ? { ...(it0.composicion || {}), estado: cc.obj ? 'recibido' : 'revision', fecha: cc.ref.fecha } : it0.composicion };
    const resComp = cc.ref ? `Ref. ${fCorta(cc.ref.fecha)}: ${[cc.ref.peso != null && fmtNum(cc.ref.peso) + ' kg', cc.ref.grasa_pct != null && fmtNum(cc.ref.grasa_pct) + ' %'].filter(Boolean).join(' · ')}${cc.cl ? ' (' + cc.cl.l + ')' : ''}${cc.obj ? ` → 🎯 ${[cc.obj.peso != null && fmtNum(Number(cc.obj.peso)) + ' kg', cc.obj.grasa_pct != null && fmtNum(Number(cc.obj.grasa_pct)) + ' %'].filter(Boolean).join(' · ')}` : ' · falta objetivo'}` : '';
    const filaE = ([k, t, ic, s]) => { const x = plan.find(z => z.clave === 'inc-' + k), e = it[k]?.estado || 'pendiente', st = INC_EST[e], nf = (x?.imagenes || []).length;
      return `<button class="line inc-l" data-act="nuInc" data-k="${k}" style="width:100%;text-align:left;cursor:pointer"><span class="inc-ic">${ic}</span><div class="grow"><b class="small">${esc(t)}</b><div class="small muted">${k === 'composicion' && resComp ? esc(resComp) : `${it[k]?.fecha ? esc(fCorta(it[k].fecha)) + ' · ' : ''}${nf ? `${nf} archivo${nf > 1 ? 's' : ''} · ` : ''}${it[k]?.calidad ? esc(it[k].calidad) + ' · ' : ''}${x?.contenido ? 'con notas' : esc(s)}`}</div></div><span class="pill ${st[1]}">${st[0]}</span></button>`; };
    const pub = k => { const x = plan.find(z => z.clave === k); return !x || !(x.contenido || (x.imagenes || []).length || (x.datos?.ctx || []).length) ? ['Vacío', ''] : x.visible === false ? ['Borrador', 'warn'] : ['Publicado', 'ok']; };
    /* Días con comidas en SU semana de registro (no en los últimos 14 días): con los 7, cuenta como recibido */
    const b7 = r7Base(f), d7 = new Set((f.comidas || []).filter(x => !x.compartido && x.fecha >= b7 && x.fecha <= sumaDias(b7, 6)).map(x => x.fecha)).size;
    if (d7 >= 7 && (it.registro7?.estado || 'pendiente') === 'pendiente') it.registro7 = { ...(it.registro7 || {}), estado: 'recibido' };
    const hechos = INC.filter(([k]) => incHecho(it[k]?.estado)).length;
    /* Plegado (pestaña Nutrición): cada entrada es un botón; el registro de 7 días se despliega con su mosaico, la analítica lleva a su chat */
    if (o.plegado) {
      const fila7 = ([k, t, ic]) => { const e = it[k]?.estado || 'pendiente', st = INC_EST[e];
        if (Lado.vale()) return `<button class="line inc-l" data-act="nuM7" style="width:100%;text-align:left;cursor:pointer"><span class="inc-ic">${ic}</span><div class="grow"><b class="small">${esc(t)}</b><div class="small muted">${d7} de 7 días con registro · <b style="color:var(--blue-text)">revisar su semana y escribir ›</b></div></div><span class="pill ${st[1]}">${st[0]}</span></button>`;
        return `<details class="nt-r7"><summary class="line inc-l"><span class="inc-ic">${ic}</span><div class="grow"><b class="small">${esc(t)}</b><div class="small muted">${d7} de 7 días con registro · tócalo para ver su semana</div></div><span class="pill ${st[1]}">${st[0]}</span></summary>${vSemana7(f, a)}<button class="btn sm ghost" data-act="nuInc" data-k="registro7" style="margin:0 0 10px">✎ Estado y notas</button></details>`; };
      const filaA = x => anC.length ? filaE(x) + `<button class="linkbtn small" data-act="cq" data-q="hilo" data-v="${f.id}" style="margin:-4px 0 6px 48px">💬 Ver su analítica en el chat</button>` : filaE(x);
      return `<section class="section" id="nu-inc"><details class="nt-14"${o.abierto ? ' open' : ''}><summary><span class="nt-14-ic">🗓</span><span class="grow"><b>Sus 14 días</b><small>${dia ? (dia <= 14 ? `Día ${dia} de 14 · ` : 'Terminados · ') : 'Sin fecha de inicio · '}${hechos} de ${INC.length} listos${r.items?.reunion?.estado === 'validado' ? ' · reunión hecha' : ''}</small></span><span class="nt-14-b"><i style="width:${Math.round(hechos / INC.length * 100)}%"></i></span><span class="nt-ch">▾</span></summary>
        <div class="card stack" style="gap:6px;margin-top:8px"><div class="row small inc-fi" style="gap:8px;flex-wrap:wrap;align-items:center"><span>Inicio de su incorporación</span><input type="date" id="inc-ini" value="${esc(r.inicio || '')}"><button class="btn sm ghost" data-act="nuIncIni">Guardar</button></div>
          ${['composicion', 'registro7', 'analitica', 'preferencias', 'estilo'].map(k => INC.find(z => z[0] === k)).map(x => x[0] === 'registro7' ? fila7(x) : x[0] === 'analitica' ? filaA(x) : filaE(x)).join('')}
          <span class="eyebrow" style="margin-top:6px">Semana 2 · reunión y entrega</span>
          <button class="line inc-l" data-act="nuInc" data-k="reunion" style="width:100%;text-align:left;cursor:pointer"><span class="inc-ic">🤝</span><div class="grow"><b class="small">Reunión personalizada</b><div class="small muted">${it.reunion?.fecha ? esc(fCorta(it.reunion.fecha)) + ' · ' : ''}Lo que hace bien, lo que le limita y sus 3–4 prioridades</div></div><span class="pill ${INC_EST[it.reunion?.estado || 'pendiente'][1]}">${it.reunion?.estado === 'validado' ? 'Hecha' : it.reunion?.estado === 'recibido' ? 'Programada' : 'Pendiente'}</span></button>
          <button class="btn sm ghost" data-act="fichaSub" data-s="alimentacion" style="align-self:flex-start;margin-top:6px">Entregas del plan e importar desde ChatGPT ›</button></div></details></section>`;
    }
    return `<section class="section" id="nu-inc"><div class="section-head"><h2>Primeros 14 días</h2><span class="small muted">${dia ? `Día ${Math.min(dia, 99)}${dia <= 14 ? ' de 14' : ''}` : ''}</span></div>
      <div class="card stack" style="gap:10px"><div class="row small inc-fi" style="gap:8px;flex-wrap:wrap;align-items:center"><span>Inicio de su incorporación</span><input type="date" id="inc-ini" value="${esc(r.inicio || '')}"><button class="btn sm ghost" data-act="nuIncIni">Guardar</button></div>
        <div class="inc-bar"><i style="width:${Math.round(hechos / INC.length * 100)}%"></i></div>
        <span class="eyebrow">Semana 1 · toma de datos · ${hechos}/${INC.length}</span>${INC.map(filaE).join('')}
        <span class="eyebrow" style="margin-top:6px">Semana 2 · análisis y estrategia</span>
        <button class="line inc-l" data-act="nuInc" data-k="reunion" style="width:100%;text-align:left;cursor:pointer"><span class="inc-ic">🤝</span><div class="grow"><b class="small">Reunión personalizada</b><div class="small muted">${it.reunion?.fecha ? esc(fCorta(it.reunion.fecha)) + ' · ' : ''}Lo que hace bien, lo que le limita y sus 3–4 prioridades</div></div><span class="pill ${INC_EST[it.reunion?.estado || 'pendiente'][1]}">${it.reunion?.estado === 'validado' ? 'Hecha' : it.reunion?.estado === 'recibido' ? 'Programada' : 'Pendiente'}</span></button>
        ${ENTREGAS.map(([k, t]) => { const p = pub(k); return `<button class="line inc-l" data-act="editarApartado" data-sec="alimentacion" data-k="${k}" style="width:100%;text-align:left;cursor:pointer"><span class="inc-ic">${(DOCS.find(d => d[0] === k) || [])[3] || '📄'}</span><div class="grow"><b class="small">${esc(t)}</b><div class="small muted">${p[0] === 'Publicado' ? `${esc(nom)} ya lo ve en Nutrición` : p[0] === 'Borrador' ? 'Guardado, aún no lo ve' : 'Sin subir todavía'}</div></div><span class="pill ${p[1]}">${p[0]}</span></button>`; }).join('')}
        <button class="btn full" data-act="nuImportar">📥 Importar su plan desde ChatGPT</button>
        <p class="note">Las notas y archivos de la semana 1 son privados. ${esc(nom)} solo ve en qué punto está cada paso.</p></div></section>`;
  }
  function formInc(k) {
    const f = S.ficha, def = k === 'reunion' ? ['reunion', 'Reunión personalizada', '🤝', 'Presencial o digital'] : INC.find(z => z[0] === k); if (!f || !def) return;
    const x = (f.plan || []).find(z => z.clave === 'inc-' + k) || {}, r = resumenInc(f.plan || []), cur = (r.items || {})[k] || {};
    const est = k === 'reunion' ? [['pendiente', 'Pendiente'], ['recibido', 'Programada'], ['validado', 'Hecha']] : Object.entries(INC_EST).map(([v, [t]]) => [v, t]);
    abrirSheet(`<form class="stack" id="f-inc"><h2>${def[2]} ${esc(def[1])}</h2><p class="small muted" style="margin-top:-8px">${esc(def[3])}</p>
      ${(k === 'estilo' || k === 'preferencias') && typeof Cuest !== 'undefined' ? Cuest.vCoach(f, k) : ''}
      ${k === 'composicion' ? vRefComp(refComp(f, (S.c?.perfiles || []).find(p => p.id === f.id)), (S.c?.perfiles || []).find(p => p.id === f.id)) : ''}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label class="f">Estado<select id="inc-e">${est.map(([v, t]) => `<option value="${v}" ${(cur.estado || 'pendiente') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label class="f">Fecha<input type="date" id="inc-f" value="${esc(cur.fecha || '')}"></label></div>
      ${k === 'reunion' ? '' : `<label class="f">Calidad de la información<select id="inc-q"><option value="">Sin valorar</option>${['Completa', 'Parcial', 'Insuficiente'].map(v => `<option ${cur.calidad === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`}
      <label class="f">Notas (solo tú)<textarea id="inc-n" rows="6" placeholder="${k === 'reunion' ? 'Lo que hace bien, lo que le limita, prioridades acordadas…' : k === 'analitica' ? 'Valores destacados con su unidad y rango del laboratorio, fecha de extracción…' : 'Lo más importante de lo recibido…'}">${esc(x.contenido || '')}</textarea></label>
      ${(x.imagenes || []).length ? `<div class="stack" style="gap:6px"><span class="small"><b>Archivos</b> · marca los que quieras quitar</span><div class="plan-imgs">${x.imagenes.map((p, i) => `<label class="plan-q">${esPdf(p) ? `<a class="plan-pdf" href="${esc(f.planImg?.[p] || '#')}" target="_blank" rel="noopener">📄 PDF</a>` : `<img src="${esc(f.planImg?.[p] || '')}" alt="">`}<span><input type="checkbox" data-quitar="${i}"> Quitar</span></label>`).join('')}</div></div>` : ''}
      ${k === 'reunion' ? '' : '<label class="f">Añadir fotos o PDF (informes, capturas, analítica, cuestionario…)<input type="file" id="inc-a" accept="image/*,application/pdf" multiple></label>'}
      <p class="err" id="inc-err"></p><button class="btn full" id="inc-b">Guardar</button></form>`);
    $('#inc-cc')?.addEventListener('click', async () => { const al = (S.c?.perfiles || []).find(p => p.id === f.id), t = textoComp(refComp(f, al), al); try { await navigator.clipboard.writeText(t); toast('Copiado'); } catch (e) { prompt('Copia el texto', t); } });
    $('#f-inc').addEventListener('submit', async e => {
      e.preventDefault(); const btn = $('#inc-b'); btn.disabled = true; btn.textContent = 'Guardando…';
      try {
        const quitar = [...document.querySelectorAll('#f-inc [data-quitar]:checked')].map(c => x.imagenes[+c.dataset.quitar]);
        const imagenes = (x.imagenes || []).filter(p => !quitar.includes(p));
        for (const file of ($('#inc-a')?.files || [])) {
          const pdf = /pdf/i.test(file.type) || /\.pdf$/i.test(file.name), blob = pdf ? file : await reducirImagen(file, 1800), ruta = `${f.id}/inc-${k}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${pdf ? 'pdf' : 'jpg'}`;
          const up = await sb.storage.from('planificacion').upload(ruta, blob, { contentType: pdf ? 'application/pdf' : 'image/jpeg' }); if (up.error) throw up.error; imagenes.push(ruta);
        }
        if (quitar.length) await sb.storage.from('planificacion').remove(quitar);
        const estado = $('#inc-e').value, item = { estado, fecha: $('#inc-f').value || (estado !== 'pendiente' ? hoyISO() : null), calidad: $('#inc-q')?.value || null };
        const fila = { alumno_id: f.id, seccion: 'alimentacion', clave: 'inc-' + k, titulo: def[1], contenido: $('#inc-n').value.trim() || null, imagenes, orden: 90, visible: false, actualizado_at: new Date().toISOString() };
        let q = x.id ? await sb.from('planificacion').update(fila).eq('id', x.id) : await sb.from('planificacion').insert(fila); if (q.error) throw q.error;
        await guardarResumen(f, d => { d.items = { ...(d.items || {}), [k]: item }; if (!d.inicio && estado !== 'pendiente') d.inicio = item.fecha; });
        cerrarSheet(); toast('Guardado'); await cargarPlanificacion(f); render();
      } catch (err) { btn.disabled = false; btn.textContent = 'Guardar'; $('#inc-err').textContent = 'No se ha podido guardar' + (err?.message ? ` (${err.message.slice(0, 120)})` : ''); console.error(err); }
    });
  }
  async function guardarResumen(f, cambia) {
    const x = (f.plan || []).find(z => z.clave === 'incorporacion'), d = JSON.parse(JSON.stringify(x?.datos || {})); cambia(d);
    const fila = { alumno_id: f.id, seccion: 'alimentacion', clave: 'incorporacion', titulo: 'Primeros 14 días', datos: d, imagenes: [], orden: 91, visible: true, actualizado_at: new Date().toISOString() };
    const q = x?.id ? await sb.from('planificacion').update({ datos: d, actualizado_at: fila.actualizado_at }).eq('id', x.id) : await sb.from('planificacion').insert(fila);
    if (q.error) throw q.error;
  }
  /* Lo que ve el alumno: en qué punto están sus 14 primeros días */
  function vIncAlumno(n, d) {
    const r = resumenInc(n.plan), it = r.items || {}, f = fase(d);
    if (!r.items && !r.inicio) return '';
    const pub = k => { const x = docDe(n, k); return !!x && tiene(x); };
    const planListo = ['contextos', 'equivalencias', 'menus', 'contexto'].some(pub);
    if (f === 'activo' && planListo && INC.every(([k]) => incHecho(it[k]?.estado))) return '';
    if (planListo && mide(f)) { const faltan = INC.filter(([k]) => !incHecho(it[k]?.estado)); return `<section class="section"><details class="card inc-alu"><summary class="small"><b>Tu incorporación</b> · plan entregado${faltan.length ? ` · queda: ${esc(faltan.map(x => x[1].toLowerCase()).join(', '))}` : ''}</summary><p class="small muted" style="margin:8px 0 0">Tus informes y materiales completos siguen en «Tu plan».${faltan.length ? ' Lo que queda no te impide empezar: Jesús te dirá si hace falta.' : ''}</p></details></section>`; }
    const dia = diaInc(r), TXT = { composicion: 'Mediremos tu porcentaje de grasa y fijaremos objetivos realistas.', estilo: 'Unos 10 minutos: trabajo, descanso, actividad, alimentación y estrés. Puedes dejarlo a medias.', registro7: `Durante 7 días apunta lo que comes y bebes como te sea más fácil: una foto o una frase. Sin cambiar nada: sirve para conocer tu punto de partida.${r.inicio ? ` Termina el ${fLarga(sumaDias(r.inicio, 6))}.` : ''}`, analitica: 'Te indicaremos qué parámetros necesitamos analizar.', preferencias: 'Toca los alimentos que no te gustan: tu plan será solo con lo que te gusta.' };
    const cq = k => (k === 'estilo' || k === 'preferencias') && typeof Cuest !== 'undefined' ? Cuest.estado(k, d?.cuest) : null;
    const fila = ([k, t, ic]) => { const e = it[k]?.estado || 'pendiente', ok = incHecho(e) || cq(k) === 'enviado'; return `<div class="inc-a ${ok ? 'ok' : ''}"><span class="inc-ic">${ok ? '✓' : ic}</span><div class="grow"><b>${esc(t)}</b><small>${ok ? (e === 'no_aplica' ? 'No hace falta en tu caso' : e === 'no_disponible' ? 'Seguimos sin este dato, no pasa nada' : 'Recibido') : esc(TXT[k])}</small></div>${!ok && k === 'registro7' ? '<button class="btn sm" data-act="nuIrDiario">Apuntar</button>' : ''}${k === 'estilo' && cq(k) ? `<button class="btn sm ${ok ? 'ghost' : ''}" data-act="cqEstilo">${ok ? 'Ver' : cq(k) === 'borrador' ? 'Seguir' : 'Rellenar'}</button>` : ''}${k === 'preferencias' && cq(k) ? `<button class="btn sm ${ok ? 'ghost' : ''}" data-act="cqPref">${ok ? 'Cambiar' : 'Elegir'}</button>` : ''}</div>`; };
    const sig = INC.find(([k]) => !incHecho(it[k]?.estado)), paso = sig ? `${sig[1]}: ${TXT[sig[0]]}` : it.reunion?.estado !== 'validado' ? 'La reunión con Jesús: revisaremos juntos lo que haces bien, lo que te limita y tus prioridades.' : !planListo ? 'Jesús está preparando tu plan: no tienes que hacer nada más por ahora.' : '';
    return `<section class="section"><div class="card inc-alu stack"><div class="row"><div class="grow"><span class="eyebrow">Tus primeros 14 días</span><h3 style="margin:2px 0 0">Primero te conocemos. Después construimos tu estrategia.</h3></div>${dia && dia <= 14 ? `<span class="pill gold">Día ${dia}/14</span>` : ''}</div>
      ${paso ? `<div class="aprox small"><b>Tu siguiente paso</b> · ${esc(paso)}</div>` : ''}
      <div class="inc-sem"><b>Semana 1 · Toma de datos</b>${INC.map(fila).join('')}</div>
      <div class="inc-sem"><b>Semana 2 · Análisis y estrategia</b>
        <div class="inc-a ${it.reunion?.estado === 'validado' ? 'ok' : ''}"><span class="inc-ic">${it.reunion?.estado === 'validado' ? '✓' : '🤝'}</span><div class="grow"><b>Reunión personalizada</b><small>${it.reunion?.estado === 'validado' ? 'Hecha' : it.reunion?.estado === 'recibido' ? 'Programada' + (it.reunion?.fecha ? ' · ' + esc(fCorta(it.reunion.fecha)) : '') : 'Revisaremos juntos lo que haces bien, lo que te limita y tus 3–4 prioridades.'}</small></div></div>
        <div class="inc-a ${planListo ? 'ok' : ''}"><span class="inc-ic">${planListo ? '✓' : '🍽️'}</span><div class="grow"><b>Entrega de tu plan personalizado</b><small>${planListo ? 'Ya lo tienes aquí abajo, en «Tu plan»' : 'Menú adaptado a tu contexto, guía visual de cantidades y estructura de platos.'}</small></div></div>
        <div class="inc-a ${pub('suplementacion') ? 'ok' : ''}"><span class="inc-ic">${pub('suplementacion') ? '✓' : '💊'}</span><div class="grow"><b>Plan de suplementación</b><small>${pub('suplementacion') ? 'Ya lo tienes en «Tu plan»' : 'Si ya tenemos tu analítica, te lo entregamos individualizado.'}</small></div></div></div>
      <p class="small muted" style="margin:0">No es una dieta estricta: es una estrategia personalizada, comiendo lo que te gusta y pensada para que puedas mantenerla.</p></div></section>`;
  }
  /* ---------- Calcula tu plato ----------
     El alumno elige contexto, comida y alimentos; se calculan los gramos para acercarse a los macros de esa comida
     (como la calculadora de pesos del entreno). Composición media por 100 g de tablas de composición (orientativa:
     marca y cocción la cambian). u = medida casera [nombre singular, nombre plural, gramos]. */
  const ALI = [
    // proteínas
    ['Pollo (pechuga) en crudo', 110, 23, 0, 1.5, 'P', ['filete tamaño palma', 'filetes tamaño palma', 130]],
    ['Pollo (pechuga) cocinado', 165, 31, 0, 3.6, 'P', ['filete tamaño palma', 'filetes tamaño palma', 100]],
    ['Pavo (pechuga) en crudo', 105, 24, 0, 1, 'P', ['filete tamaño palma', 'filetes tamaño palma', 130]],
    ['Ternera magra en crudo', 130, 21, 0, 5, 'P', ['filete tamaño palma', 'filetes tamaño palma', 130]],
    ['Ternera magra cocinada', 180, 29, 0, 7, 'P', ['filete tamaño palma', 'filetes tamaño palma', 100]],
    ['Lomo de cerdo en crudo', 140, 21, 0, 6, 'P', ['filete tamaño palma', 'filetes tamaño palma', 130]],
    ['Salmón en crudo', 200, 20, 0, 13, 'P', ['lomo mediano', 'lomos medianos', 150]],
    ['Pescado blanco en crudo (merluza, bacalao…)', 80, 17, 0, 1, 'P', ['filete mediano', 'filetes medianos', 150]],
    ['Atún al natural (escurrido)', 110, 25, 0, 1, 'P', ['lata pequeña', 'latas pequeñas', 60]],
    ['Gambas o langostinos pelados', 85, 18, 0, 1, 'P', ['taza', 'tazas', 150]],
    ['Huevo entero', 145, 12.5, 0.7, 10, 'P', ['huevo', 'huevos', 50]],
    ['Claras de huevo', 50, 11, 0.7, 0.2, 'P', ['clara', 'claras', 33]],
    ['Jamón serrano', 240, 31, 0, 13, 'P', ['loncha fina', 'lonchas finas', 10]],
    ['Queso fresco batido 0 %', 46, 8, 3.5, 0.2, 'P', ['tarrina', 'tarrinas', 250]],
    ['Queso cottage 0 % MG', 70, 12.4, 3.4, 0.4, 'P', ['tarrina', 'tarrinas', 200]],
    ['Queso cottage (leche entera)', 98, 11, 3.4, 4.3, 'P', ['tarrina', 'tarrinas', 200]],
    ['Yogur alto en proteína', 60, 10, 4, 0.2, 'P', ['envase', 'envases', 200]],
    ['Tofu firme', 120, 13, 2, 7, 'P', ['taza en dados', 'tazas en dados', 150]],
    ['Proteína en polvo (whey)', 380, 78, 6, 6, 'P', ['cacito', 'cacitos', 30]],
    ['Cordero en crudo', 200, 17, 0, 15, 'P', ['filete grande', 'filetes grandes', 180]],
    ['Cecina (lista para comer)', 200, 38, 0, 6, 'P', ['loncha fina', 'lonchas finas', 10]],
    ['Atún fresco en crudo', 120, 24, 0, 2, 'P', ['filete grande', 'filetes grandes', 200]],
    ['Caballa en crudo', 205, 19, 0, 14, 'P', ['filete mediano', 'filetes medianos', 90]],
    ['Otros pescados azules en crudo (sardina, boquerón…)', 170, 20, 0, 10, 'P', ['filete pequeño', 'filetes pequeños', 90]],
    ['Marisco pelado en crudo', 75, 13, 3, 1.5, 'P', ['taza', 'tazas', 150]],
    ['Calamar o sepia en crudo', 90, 16, 2, 1.2, 'P', ['taza en trozos', 'tazas en trozos', 165]],
    ['Otros moluscos en crudo (almejas, mejillones…, sin concha)', 85, 12, 3.5, 2, 'P', ['taza', 'tazas', 180]],
    ['Hígado de ternera en crudo', 135, 20, 4, 3.6, 'P', ['filete pequeño', 'filetes pequeños', 100]],
    ['Caballa en lata (escurrida)', 190, 22, 0, 11, 'P', ['lata', 'latas', 90]],
    ['Salmón en lata (escurrido)', 160, 22, 0, 8, 'P', ['lata', 'latas', 120]],
    ['Pavo en lonchas (listo para comer)', 105, 17, 2, 2.5, 'P', ['loncha', 'lonchas', 20]],
    ['Jamón york en lonchas (listo para comer)', 100, 18, 1.5, 2.5, 'P', ['loncha', 'lonchas', 20]],
    ['Soja en grano cocida', 170, 17, 10, 9, 'P', ['taza', 'tazas', 190]],
    ['Edamame cocido y desgranado', 121, 12, 9, 5, 'P', ['taza', 'tazas', 155]],
    ['Muslo o contramuslo de pollo sin piel en crudo', 120, 19.5, 0, 4.5, 'P', ['muslo', 'muslos', 100]],
    ['Carne picada de ternera magra (≤ 5 % grasa) en crudo', 135, 21, 0, 5.5, 'P', ['ración tamaño palma', 'raciones tamaño palma', 130]],
    ['Carne picada mixta (cerdo y ternera) en crudo', 230, 17, 0, 18, 'P', ['ración tamaño palma', 'raciones tamaño palma', 130]],
    ['Hamburguesa de ternera fresca en crudo', 215, 17, 2, 15, 'P', ['hamburguesa', 'hamburguesas', 110]],
    ['Hamburguesa de pollo o pavo fresca en crudo', 140, 17, 3, 6.5, 'P', ['hamburguesa', 'hamburguesas', 100]],
    ['Solomillo de cerdo en crudo', 110, 21, 0, 2.5, 'P', ['filete tamaño palma', 'filetes tamaño palma', 130]],
    ['Conejo en crudo', 135, 21, 0, 5.5, 'P', ['ración', 'raciones', 150]],
    ['Dorada o lubina en crudo', 100, 19, 0, 2.5, 'P', ['filete mediano', 'filetes medianos', 150]],
    ['Pulpo cocido', 165, 30, 4.4, 2, 'P', ['ración', 'raciones', 120]],
    ['Atún en aceite (escurrido)', 190, 26, 0, 9.5, 'P', ['lata pequeña', 'latas pequeñas', 60]],
    ['Sardinas en lata (escurridas)', 210, 24, 0, 12.5, 'P', ['lata', 'latas', 85]],
    ['Salchichas de pollo o pavo', 165, 12.5, 3, 11.5, 'P', ['salchicha', 'salchichas', 40]],
    ['Seitán', 125, 22, 5, 2, 'P', ['ración tamaño palma', 'raciones tamaño palma', 100]],
    ['Requesón', 96, 11, 3.5, 4, 'P', ['cucharada colmada', 'cucharadas colmadas', 30]],
    ['Queso fresco tipo Burgos light', 85, 12.5, 4, 2, 'P', ['loncha gruesa', 'lonchas gruesas', 50]],
    // hidratos
    ['Arroz blanco cocido', 130, 2.7, 28, 0.3, 'C', ['taza', 'tazas', 190]],
    ['Arroz integral cocido', 112, 2.6, 23, 0.9, 'C', ['taza', 'tazas', 190]],
    ['Pasta cocida', 150, 5.5, 30, 0.9, 'C', ['taza', 'tazas', 145]],
    ['Patata cocida', 80, 2, 17, 0.1, 'C', ['patata mediana', 'patatas medianas', 180]],
    ['Boniato cocido', 86, 1.6, 20, 0.1, 'C', ['boniato mediano', 'boniatos medianos', 200]],
    ['Patata cruda (pelada)', 77, 2, 17.5, 0.1, 'C', ['patata mediana', 'patatas medianas', 190]],
    ['Boniato crudo (pelado)', 86, 1.6, 20, 0.1, 'C', ['boniato mediano', 'boniatos medianos', 210]],
    ['Yuca cocida', 125, 1, 30, 0.3, 'C', ['taza en trozos', 'tazas en trozos', 185]],
    ['Quinoa cocida', 120, 4.4, 21, 1.9, 'C', ['taza', 'tazas', 185]],
    ['Cuscús cocido', 112, 3.8, 23, 0.2, 'C', ['taza', 'tazas', 160]],
    ['Ñoquis cocidos', 133, 3, 28, 0.5, 'C', ['taza', 'tazas', 180]],
    // hidratos en seco (sin cocer): cada formato se mide con su medida casera
    ['Arroz blanco crudo (sin cocer)', 360, 6.7, 79, 0.6, 'C', ['taza', 'tazas', 185]],
    ['Arroz integral crudo (sin cocer)', 355, 7.5, 76, 2.7, 'C', ['taza', 'tazas', 185]],
    ['Pasta corta cruda (macarrones, penne, fusilli…)', 355, 12.5, 72, 1.5, 'C', ['taza', 'tazas', 100]],
    ['Pasta larga cruda (espaguetis, tallarines…)', 355, 12.5, 72, 1.5, 'C', ['manojo (grosor de una moneda de 2 €)', 'manojos (grosor de una moneda de 2 €)', 60]],
    ['Cuscús crudo (sin cocer)', 360, 12.5, 73, 1.5, 'C', ['taza', 'tazas', 175]],
    ['Quinoa cruda (sin cocer)', 368, 14, 64, 6, 'C', ['taza', 'tazas', 170]],
    ['Pan integral', 240, 10, 41, 3.5, 'C', ['rebanada', 'rebanadas', 30]],
    ['Pan blanco', 265, 9, 49, 3.2, 'C', ['rebanada', 'rebanadas', 30]],
    ['Copos de avena', 370, 13, 60, 7, 'C', ['taza', 'tazas', 80]],
    ['Tortitas de arroz', 380, 8, 81, 3, 'C', ['tortita', 'tortitas', 8]],
    ['Maíz cocido', 96, 3.4, 19, 1.5, 'C', ['taza', 'tazas', 165]],
    ['Lentejas cocidas', 116, 9, 17, 0.4, 'C', ['taza', 'tazas', 200]],
    ['Garbanzos cocidos', 140, 8, 19, 2.6, 'C', ['taza', 'tazas', 200]],
    ['Alubias cocidas', 110, 7.5, 16, 0.5, 'C', ['taza', 'tazas', 200]],
    ['Lentejas secas (sin cocer)', 350, 25, 60, 1.5, 'C', ['taza', 'tazas', 190]],
    ['Garbanzos secos (sin cocer)', 360, 20, 61, 6, 'C', ['taza', 'tazas', 200]],
    ['Alubias secas (sin cocer)', 340, 22, 60, 1.5, 'C', ['taza', 'tazas', 200]],
    ['Guisantes cocidos', 80, 5.4, 14, 0.4, 'C', ['taza', 'tazas', 150]],
    ['Pasta integral cocida', 124, 5.3, 25, 1.1, 'C', ['taza', 'tazas', 140]],
    ['Tortilla de trigo (wrap)', 300, 8, 50, 7, 'C', ['wrap', 'wraps', 60]],
    ['Plátano', 89, 1.1, 21, 0.3, 'C', ['plátano mediano', 'plátanos medianos', 110]],
    ['Manzana', 52, 0.3, 12, 0.2, 'C', ['manzana mediana', 'manzanas medianas', 150]],
    ['Naranja', 47, 0.9, 10, 0.1, 'C', ['naranja mediana', 'naranjas medianas', 160]],
    ['Fresas', 32, 0.7, 6, 0.3, 'C', ['taza', 'tazas', 150]],
    ['Arándanos', 57, 0.7, 12, 0.3, 'C', ['taza', 'tazas', 145]],
    ['Uvas (sin tallo)', 69, 0.7, 18, 0.2, 'C', ['uva', 'uvas', 5.5]],
    ['Pera', 57, 0.4, 15, 0.1, 'C', ['pera mediana', 'peras medianas', 170]],
    ['Kiwi', 61, 1.1, 15, 0.5, 'C', ['kiwi', 'kiwis', 75]],
    ['Mandarina', 53, 0.8, 13, 0.3, 'C', ['mandarina', 'mandarinas', 80]],
    ['Melocotón', 39, 0.9, 10, 0.3, 'C', ['melocotón mediano', 'melocotones medianos', 150]],
    ['Piña', 50, 0.5, 13, 0.1, 'C', ['taza en trozos', 'tazas en trozos', 165]],
    ['Mango', 60, 0.8, 15, 0.4, 'C', ['taza en trozos', 'tazas en trozos', 165]],
    ['Sandía', 30, 0.6, 8, 0.2, 'C', ['taza en dados', 'tazas en dados', 150]],
    ['Melón', 34, 0.8, 8, 0.2, 'C', ['taza en dados', 'tazas en dados', 160]],
    ['Cerezas', 63, 1.1, 16, 0.2, 'C', ['taza', 'tazas', 140]],
    ['Frambuesas', 52, 1.2, 12, 0.7, 'C', ['taza', 'tazas', 125]],
    ['Dátiles', 280, 2.5, 66, 0.4, 'C', ['dátil', 'dátiles', 8]],
    ['Pan de barra (baguette)', 261, 8.5, 51.5, 1.6, 'C', ['trozo de 4 dedos', 'trozos de 4 dedos', 40]],
    ['Biscotes o pan tostado', 400, 12, 73, 6, 'C', ['biscote', 'biscotes', 8]],
    ['Cereales de desayuno tipo corn flakes', 375, 7, 84, 0.9, 'C', ['taza', 'tazas', 30]],
    ['Muesli sin azúcar añadido', 370, 10, 62, 7, 'C', ['cuenco pequeño', 'cuencos pequeños', 40]],
    ['Galletas tipo María', 440, 7, 74, 12, 'C', ['galleta', 'galletas', 6.5]],
    ['Tortitas de maíz', 380, 8, 79, 3, 'C', ['tortita', 'tortitas', 8]],
    ['Harina de avena', 375, 13, 60, 7, 'C', ['cacito', 'cacitos', 30]],
    ['Crema de arroz (en polvo)', 370, 7, 82, 0.8, 'C', ['cacito', 'cacitos', 30]],
    ['Pasta fresca rellena cruda (tortellini, raviolis…)', 280, 11, 45, 6, 'C', ['taza', 'tazas', 100]],
    ['Ciruela', 46, 0.7, 11.4, 0.3, 'C', ['ciruela', 'ciruelas', 65]],
    ['Higos frescos', 74, 0.8, 19, 0.3, 'C', ['higo', 'higos', 50]],
    ['Albaricoque', 48, 1.4, 11, 0.4, 'C', ['albaricoque', 'albaricoques', 35]],
    ['Nectarina', 44, 1.1, 10.5, 0.3, 'C', ['nectarina mediana', 'nectarinas medianas', 140]],
    ['Granada (granos)', 83, 1.7, 19, 1.2, 'C', ['taza', 'tazas', 175]],
    ['Pasas', 300, 3, 79, 0.5, 'C', ['cucharada', 'cucharadas', 10]],
    ['Mermelada', 250, 0.4, 60, 0.1, 'C', ['cucharada', 'cucharadas', 15]],
    ['Miel', 304, 0.3, 82, 0, 'C', ['cucharada', 'cucharadas', 20]],
    // grasas
    ['Aceite de oliva virgen extra', 884, 0, 0, 100, 'G', ['cucharada', 'cucharadas', 13.5]],
    ['Aguacate (pulpa)', 160, 2, 2, 15, 'G', ['aguacate mediano', 'aguacates medianos', 140]],
    ['Nueces', 654, 15, 7, 65, 'G', ['puñado pequeño', 'puñados pequeños', 20]],
    ['Almendras', 580, 21, 9, 50, 'G', ['puñado pequeño', 'puñados pequeños', 20]],
    ['Crema de cacahuete 100 %', 590, 25, 15, 50, 'G', ['cucharada rasa', 'cucharadas rasas', 15]],
    ['Aceitunas', 145, 1, 0.5, 15, 'G', ['aceituna', 'aceitunas', 4]],
    ['Queso curado', 400, 26, 0.5, 33, 'G', ['loncha fina', 'lonchas finas', 15]],
    ['Chocolate negro 85 %', 597, 12, 20, 49, 'G', ['onza de 10 g', 'onzas de 10 g', 10]],
    ['Aceite de coco', 884, 0, 0, 100, 'G', ['cucharadita', 'cucharaditas', 5]],
    ['Coco fresco (pulpa)', 354, 3.3, 15, 33, 'G', ['lámina pequeña', 'láminas pequeñas', 10]],
    ['Leche de coco (de lata)', 230, 2.3, 5.5, 24, 'G', ['cucharada', 'cucharadas', 15]],
    ['Guacamole preparado', 150, 1.5, 8, 13, 'G', ['cucharada rasa', 'cucharadas rasas', 17]],
    ['Bacon', 417, 12, 1, 40, 'G', ['loncha fina', 'lonchas finas', 10]],
    ['Mantequilla 100 %', 740, 0.7, 0.1, 82, 'G', ['porción individual', 'porciones individuales', 5]],
    ['Frutos secos variados (sin cáscara)', 600, 18, 15, 53, 'G', ['puñado pequeño', 'puñados pequeños', 20]],
    ['Cacahuetes (sin cáscara)', 590, 26, 16, 50, 'G', ['puñado pequeño', 'puñados pequeños', 20]],
    ['Pistachos (sin cáscara)', 560, 20, 28, 45, 'G', ['puñado pequeño', 'puñados pequeños', 20]],
    ['Anacardos', 553, 18, 30, 44, 'G', ['puñado pequeño', 'puñados pequeños', 20]],
    ['Avellanas', 630, 15, 17, 61, 'G', ['puñado pequeño', 'puñados pequeños', 20]],
    ['Semillas variadas (chía, lino, calabaza…)', 540, 22, 20, 45, 'G', ['cucharada rasa', 'cucharadas rasas', 10]],
    ['Crema de pistacho o almendra 100 %', 600, 22, 20, 50, 'G', ['cucharada rasa', 'cucharadas rasas', 15]],
    ['Cacao puro 100 % (polvo)', 228, 20, 58, 14, 'G', ['cucharada rasa', 'cucharadas rasas', 5]],
    ['Hígado de bacalao en conserva (escurrido)', 613, 4, 0, 67, 'G', ['cucharada en trozos', 'cucharadas en trozos', 15]],
    ['Aceite de girasol', 884, 0, 0, 100, 'G', ['cucharada', 'cucharadas', 13.5]],
    ['Mayonesa', 680, 1, 1, 75, 'G', ['cucharada', 'cucharadas', 15]],
    ['Queso crema (tipo Philadelphia)', 225, 5.4, 4.3, 21, 'G', ['cucharada', 'cucharadas', 15]],
    ['Nata para cocinar (18 % grasa)', 190, 2.8, 4, 18, 'G', ['cucharada', 'cucharadas', 15]],
    ['Hummus', 166, 8, 14, 10, 'G', ['cucharada colmada', 'cucharadas colmadas', 30]],
    // lácteos y verdura
    ['Leche desnatada', 34, 3.4, 4.9, 0.1, 'L', ['vaso', 'vasos', 250]],
    ['Bebida de soja sin azúcar', 33, 3.3, 0.7, 1.8, 'L', ['vaso', 'vasos', 250]],
    ['Bebida de avena', 46, 0.7, 7, 1.5, 'L', ['vaso', 'vasos', 250]],
    ['Yogur natural', 61, 3.5, 4.7, 3.3, 'L', ['envase', 'envases', 125]],
    ['Yogur natural desnatado', 42, 4.5, 6, 0.1, 'L', ['envase', 'envases', 125]],
    ['Queso fresco tipo Burgos', 174, 15, 4, 11, 'L', ['loncha gruesa', 'lonchas gruesas', 50]],
    ['Queso de cabra (rulo)', 290, 18, 1, 24, 'L', ['rodaja', 'rodajas', 20]],
    ['Queso parmesano', 392, 33, 0, 28, 'L', ['cucharada rallado', 'cucharadas rallado', 5]],
    ['Leche semidesnatada', 46, 3.3, 4.8, 1.6, 'L', ['vaso', 'vasos', 250]],
    ['Leche entera', 64, 3.2, 4.7, 3.6, 'L', ['vaso', 'vasos', 250]],
    ['Kéfir natural', 60, 3.3, 4, 3.5, 'L', ['vaso pequeño', 'vasos pequeños', 200]],
    ['Yogur griego natural', 120, 4, 4, 10, 'L', ['envase', 'envases', 125]],
    ['Queso semicurado', 380, 25, 0.5, 31, 'L', ['cuña pequeña', 'cuñas pequeñas', 30]],
    ['Gouda en lonchas', 355, 25, 2, 28, 'L', ['ración (2 lonchas)', 'raciones (2 lonchas)', 40]],
    ['Mozzarella fresca', 245, 18, 1, 19, 'L', ['ración (media bola)', 'raciones (media bola)', 60]],
    ['Mozzarella en lonchas', 280, 20, 1, 21, 'L', ['ración (2 lonchas)', 'raciones (2 lonchas)', 40]],
    ['Mozzarella rallada', 300, 22, 2, 22, 'L', ['ración (2-3 cucharadas rasas)', 'raciones (2-3 cucharadas rasas)', 20]],
    ['Verdura variada (ensalada, brócoli, judías…)', 30, 2, 4, 0.3, 'V', ['plato', 'platos', 250]],
    ['Calabaza o zanahoria cocida', 25, 0.8, 5, 0.1, 'V', ['taza', 'tazas', 150]],
    ['Tomates cherry', 18, 0.9, 3.9, 0.2, 'V', ['tomate cherry', 'tomates cherry', 12]],
    ['Tomate', 18, 0.9, 3.9, 0.2, 'V', ['tomate mediano', 'tomates medianos', 120]],
    ['Champiñones', 22, 3.1, 3.3, 0.3, 'V', ['taza', 'tazas', 100]]
  ].map(([n, kcal, p, c, gr, t, u]) => ({ n, kcal, p, c, g: gr, t, u }));
  function equivVisual(a, gramos) {
    return '≈ ' + Medida.txt(a, gramos);
  }
  /* Objetivo de una comida del contexto (fuente única: comidasPlan). Un macro sin dato queda en 0 y se marca en «faltan» */
  function objetivoComida(c, k, nIng) {
    const P = comidasPlan(c, nIng), i = Math.max(0, Math.min(k, P.n - 1)), it = P.items[i];
    return { p: it.p || 0, c: it.c || 0, g: it.g || 0, kcal: it.kcal ?? (4 * (it.p || 0) + 4 * (it.c || 0) + 9 * (it.g || 0)), w: P.n > 1 ? null : 1, origen: P.origen, nombre: it.n, faltan: ['p', 'c', 'g'].filter(m => it[m] == null) };
  }
  /* Límites de sentido común por comida: [mín, máx] en gramos, paso de redondeo y «ud» = se cuenta en unidades enteras
     (huevos, rebanadas, latas…). «comp» = alimento complemento (aporta varios macros, p. ej. el huevo con pollo): va en
     unidades razonables y la fuente principal completa el resto. Así nunca salen 4 huevos ni 60 g de aceite. */
  const LIM_T = { P: [80, 220, 10], C: [50, 350, 10], G: [0, 20, 5], L: [0, 500, 25], V: [0, 500, 25] };
  const LIM = {
    'Pollo (pechuga) en crudo': [90, 260], 'Pollo (pechuga) cocinado': [70, 200], 'Pavo (pechuga) en crudo': [90, 260],
    'Ternera magra en crudo': [90, 250], 'Ternera magra cocinada': [70, 200], 'Lomo de cerdo en crudo': [90, 250],
    'Salmón en crudo': [100, 220], 'Pescado blanco en crudo (merluza, bacalao…)': [100, 300], 'Gambas o langostinos pelados': [80, 250],
    'Atún al natural (escurrido)': [1, 3, 1, 'ud'], 'Huevo entero': [1, 3, 1, 'ud', 0.35], 'Claras de huevo': [2, 8, 1, 'ud'],
    'Jamón serrano': [20, 80, 10], 'Queso fresco batido 0 %': [100, 350, 25], 'Queso cottage 0 % MG': [100, 300, 25], 'Queso cottage (leche entera)': [100, 250, 25], 'Yogur alto en proteína': [1, 2, 1, 'ud'],
    'Tofu firme': [80, 250], 'Proteína en polvo (whey)': [15, 45, 5],
    'Patata cocida': [80, 500], 'Boniato cocido': [80, 450], 'Patata cruda (pelada)': [80, 500], 'Boniato crudo (pelado)': [80, 450], 'Yuca cocida': [80, 350], 'Quinoa cocida': [60, 300], 'Cuscús cocido': [60, 300],
    'Ñoquis cocidos': [80, 300], 'Pan integral': [1, 4, 1, 'ud'], 'Pan blanco': [1, 4, 1, 'ud'], 'Copos de avena': [20, 120, 5], 'Lentejas secas (sin cocer)': [20, 130, 5], 'Garbanzos secos (sin cocer)': [20, 130, 5], 'Alubias secas (sin cocer)': [20, 130, 5], 'Guisantes cocidos': [40, 250], 'Pasta integral cocida': [60, 350], 'Tortilla de trigo (wrap)': [1, 3, 1, 'ud'],
    'Cordero en crudo': [90, 250], 'Cecina (lista para comer)': [20, 80, 10], 'Atún fresco en crudo': [90, 260], 'Caballa en crudo': [100, 250], 'Otros pescados azules en crudo (sardina, boquerón…)': [100, 250], 'Marisco pelado en crudo': [100, 300], 'Calamar o sepia en crudo': [100, 350], 'Otros moluscos en crudo (almejas, mejillones…, sin concha)': [100, 300], 'Hígado de ternera en crudo': [50, 150, 10], 'Caballa en lata (escurrida)': [1, 3, 1, 'ud'], 'Salmón en lata (escurrido)': [1, 2, 1, 'ud'], 'Pavo en lonchas (listo para comer)': [1, 8, 1, 'ud'], 'Jamón york en lonchas (listo para comer)': [1, 8, 1, 'ud'], 'Soja en grano cocida': [60, 250], 'Edamame cocido y desgranado': [60, 250],
    'Uvas (sin tallo)': [10, 45, 5, 'ud'], 'Pera': [0.5, 2, 0.5, 'ud'], 'Kiwi': [1, 3, 1, 'ud'], 'Mandarina': [1, 4, 1, 'ud'], 'Melocotón': [0.5, 2, 0.5, 'ud'], 'Piña': [50, 300], 'Mango': [50, 300], 'Sandía': [50, 400], 'Melón': [50, 400], 'Cerezas': [50, 250], 'Frambuesas': [50, 250],
    'Aceite de coco': [0, 20, 5], 'Coco fresco (pulpa)': [0, 40, 10], 'Leche de coco (de lata)': [0, 45, 15], 'Guacamole preparado': [0, 100, 10], 'Bacon': [0, 2, 1, 'ud'], 'Mantequilla 100 %': [0, 20, 5], 'Frutos secos variados (sin cáscara)': [0, 30, 5], 'Cacahuetes (sin cáscara)': [0, 30, 5], 'Pistachos (sin cáscara)': [0, 30, 5], 'Anacardos': [0, 30, 5], 'Avellanas': [0, 30, 5], 'Semillas variadas (chía, lino, calabaza…)': [0, 30, 5], 'Crema de pistacho o almendra 100 %': [0, 30, 5], 'Cacao puro 100 % (polvo)': [0, 15, 5], 'Hígado de bacalao en conserva (escurrido)': [0, 30, 15], 'Arroz blanco crudo (sin cocer)': [20, 130, 5], 'Arroz integral crudo (sin cocer)': [20, 130, 5], 'Pasta corta cruda (macarrones, penne, fusilli…)': [20, 130, 5], 'Pasta larga cruda (espaguetis, tallarines…)': [20, 130, 5], 'Cuscús crudo (sin cocer)': [20, 130, 5], 'Quinoa cruda (sin cocer)': [20, 110, 5], 'Tortitas de arroz': [1, 6, 1, 'ud'],
    'Maíz cocido': [50, 250], 'Lentejas cocidas': [80, 300], 'Garbanzos cocidos': [80, 300], 'Alubias cocidas': [80, 300],
    'Plátano': [0.5, 2, 0.5, 'ud'], 'Manzana': [0.5, 2, 0.5, 'ud'], 'Naranja': [1, 2, 1, 'ud'], 'Fresas': [50, 300], 'Arándanos': [50, 200],
    'Dátiles': [1, 6, 1, 'ud'], 'Miel': [5, 30, 5],
    'Aceite de oliva virgen extra': [0, 20, 5], 'Aguacate (pulpa)': [0, 140, 10], 'Nueces': [0, 30, 5], 'Almendras': [0, 30, 5],
    'Crema de cacahuete 100 %': [0, 30, 5], 'Aceitunas': [0, 15, 1, 'ud'], 'Queso curado': [0, 3, 1, 'ud'], 'Chocolate negro 85 %': [0, 3, 1, 'ud'],
    'Muslo o contramuslo de pollo sin piel en crudo': [90, 260], 'Carne picada de ternera magra (≤ 5 % grasa) en crudo': [90, 250], 'Carne picada mixta (cerdo y ternera) en crudo': [80, 200],
    'Hamburguesa de ternera fresca en crudo': [1, 2, 1, 'ud'], 'Hamburguesa de pollo o pavo fresca en crudo': [1, 2, 1, 'ud'], 'Solomillo de cerdo en crudo': [90, 250], 'Conejo en crudo': [100, 280],
    'Dorada o lubina en crudo': [100, 300], 'Pulpo cocido': [80, 250], 'Atún en aceite (escurrido)': [1, 3, 1, 'ud'], 'Sardinas en lata (escurridas)': [1, 2, 1, 'ud'], 'Salchichas de pollo o pavo': [1, 4, 1, 'ud'],
    'Seitán': [80, 220], 'Requesón': [50, 250, 25], 'Queso fresco tipo Burgos light': [50, 250, 25],
    'Pan de barra (baguette)': [1, 4, 1, 'ud'], 'Biscotes o pan tostado': [2, 8, 1, 'ud'], 'Cereales de desayuno tipo corn flakes': [20, 80, 5], 'Muesli sin azúcar añadido': [20, 100, 5],
    'Galletas tipo María': [2, 8, 1, 'ud'], 'Tortitas de maíz': [2, 6, 1, 'ud'], 'Harina de avena': [20, 120, 5], 'Crema de arroz (en polvo)': [20, 120, 5], 'Pasta fresca rellena cruda (tortellini, raviolis…)': [80, 250],
    'Ciruela': [1, 4, 1, 'ud'], 'Higos frescos': [1, 4, 1, 'ud'], 'Albaricoque': [1, 5, 1, 'ud'], 'Nectarina': [0.5, 2, 0.5, 'ud'], 'Granada (granos)': [50, 250], 'Pasas': [5, 40, 5], 'Mermelada': [5, 30, 5],
    'Aceite de girasol': [0, 20, 5], 'Mayonesa': [0, 30, 5], 'Queso crema (tipo Philadelphia)': [0, 45, 15], 'Nata para cocinar (18 % grasa)': [0, 60, 15], 'Hummus': [0, 100, 10],
    'Yogur natural': [1, 2, 1, 'ud'], 'Yogur natural desnatado': [1, 2, 1, 'ud'], 'Queso de cabra (rulo)': [0, 3, 1, 'ud'], 'Queso parmesano': [0, 20, 5],
  };
  /* Límites en gramos: { min, max, paso, ud, comp } */
  function lim(a) {
    const b = LIM_T[a.t] || [0, 500, 10], o = LIM[a.n] || [], ud = o[3] === 'ud', k = ud ? a.u[2] : 1;
    if (ud) return { min: (o[0] ?? b[0]) * k, max: (o[1] ?? b[1]) * k, paso: (o[2] ?? b[2]) * k, ud, comp: o[4] || 0 };
    /* Lo que va a peso se redondea a su medida visual: medias palmas, medios puños, medias cucharadas… */
    const m = Medida.de(a), p = m.g * m.paso; return { min: o[0] === 0 || (o[0] ?? b[0]) === 0 ? 0 : Math.max(1, Math.round((o[0] ?? b[0]) / p)) * p, max: Math.max(1, Math.round((o[1] ?? b[1]) / p)) * p, paso: p, ud, comp: o[4] || 0 };
  }
  const rolDe = a => a.t === 'P' ? 'p' : a.t === 'C' ? 'c' : a.t === 'G' ? 'g' : null;
  const NOM_M = { p: 'proteína', c: 'hidratos', g: 'grasa' };
  /* Cálculo por prioridades:
     1) Verdura y lácteos: una ración. Complementos (huevo junto a otra proteína): 1–2 unidades, ~⅓ de la proteína.
     2) Cada macro lo completa su fuente principal descontando lo que ya aportan los demás, sin salirse de sus límites.
     3) Lo que se cuenta en unidades se redondea a unidades enteras y se recalcula el resto.
     4) Si no se puede llegar sin exagerar, se avisa en lugar de inventar cantidades. */
  /* Margen de proteína e hidratos: medio puño de arroz son ~26 g de hidratos, así que quedarse a la mitad de ese salto es acertar */
  const tolMed = (m, o) => m === 'c' ? Math.max(14, o * .15) : Math.max(8, o * .15);
  function calcular(sel, obj) {
    const L = sel.map(s => lim(s.a)), fijo = sel.map(s => s.fijo != null), q = sel.map((s, i) => s.fijo != null ? s.fijo : 0);
    const hayOtra = m => i => sel.some((s, j) => j !== i && rolDe(s.a) === m && !L[j].comp);
    sel.forEach((s, i) => {
      if (fijo[i]) return;
      if (s.a.t === 'V' || s.a.t === 'L') { q[i] = s.a.u[2]; fijo[i] = true; }
      else if (L[i].comp && hayOtra(rolDe(s.a))(i)) {
        const m = rolDe(s.a), u = s.a.u[2], n = Math.round(obj[m] * L[i].comp / (s.a[m] * u / 100));
        q[i] = Math.min(2, Math.max(1, n)) * u; fijo[i] = true;
      }
    });
    const resolver = () => {
      for (let it = 0; it < 30; it++) ['p', 'c', 'g'].forEach(m => {
        const idx = sel.map((s, i) => i).filter(i => !fijo[i] && rolDe(sel[i].a) === m); if (!idx.length) return;
        const otros = sel.reduce((t, s, i) => t + (idx.includes(i) ? 0 : s.a[m] * q[i] / 100), 0);
        let falta = Math.max(0, obj[m] - otros), libres = idx.slice();
        // reparto: la primera fuente elegida es la principal (peso 1), las demás acompañan (peso 0,6); respetando máximos
        for (let pase = 0; pase < 4 && libres.length && falta > 0.01; pase++) {
          const w = libres.map(i => i === idx[0] ? 1 : 0.6), tw = w.reduce((a, b) => a + b, 0); let sobra = 0;
          libres = libres.filter((i, k) => {
            const g = falta * w[k] / tw / (sel[i].a[m] || 1) * 100;
            if (g > L[i].max) { q[i] = L[i].max; sobra += (g - L[i].max) * sel[i].a[m] / 100; return false; }
            q[i] = g; return true;
          });
          falta = sobra;
        }
        if (!libres.length && falta > 0.01) return;
        idx.forEach(i => { if (!libres.includes(i) && q[i] < L[i].max) q[i] = Math.min(q[i], L[i].max); });
      });
    };
    resolver();
    // unidades enteras (o medias) primero y se vuelve a ajustar lo que va en gramos
    sel.forEach((s, i) => { if (!fijo[i] && L[i].ud) { q[i] = Math.min(L[i].max, Math.max(L[i].min, Math.round(q[i] / L[i].paso) * L[i].paso)); fijo[i] = true; } });
    resolver();
    const gr = sel.map((s, i) => {
      if (s.fijo != null) return s.fijo;
      if (fijo[i]) return Math.round(q[i]);
      const l = L[i]; let v = Math.round(q[i] / l.paso) * l.paso;
      if (s.a.t === 'G' && v < l.paso) return 0;                 // la grasa ya la ponen los demás
      return Math.min(l.max, Math.max(l.min, v));                 // nunca un plato ridículo (30 g de pollo) ni exagerado
    });
    // con medias medidas, redondear cada alimento por su lado descuadra: se prueba a subir o bajar media medida (de uno o de dos) hasta la combinación que más se acerca
    const coste = q => ['p', 'c', 'g'].reduce((t, m) => { const d = sel.reduce((x, s, i) => x + s.a[m] * q[i] / 100, 0) - obj[m], k = m === 'g' ? 9 : 4; return t + (Math.abs(d) + 4 * Math.max(0, Math.abs(d) - (m === 'g' ? Math.max(6, obj[m] * .25) : tolMed(m, obj[m])))) * k; }, 0) + Math.abs(sel.reduce((x, s, i) => x + s.a.kcal * q[i] / 100, 0) - obj.kcal);
    const mov = sel.map((s, i) => i).filter(i => sel[i].fijo == null && !L[i].comp && !['V', 'L'].includes(sel[i].a.t) && gr[i] > 0);
    for (let v = 0, mejora = true; mejora && v < 12; v++) {
      mejora = false; let c0 = coste(gr), best = null; const op = [];
      mov.forEach(i => [-1, 1].forEach(d => { const n = gr[i] + d * L[i].paso; if (n >= Math.max(L[i].min, L[i].paso) - .01 && n <= L[i].max + .01) op.push([i, n]); }));
      op.forEach((x, k) => { const q = gr.slice(); q[x[0]] = x[1]; const c = coste(q); if (c < c0 - 1) { c0 = c; best = q; } op.slice(k + 1).forEach(y => { if (y[0] === x[0]) return; const z = q.slice(); z[y[0]] = y[1]; const cz = coste(z); if (cz < c0 - 1) { c0 = cz; best = z; } }); });
      if (best) { best.forEach((x, i) => { gr[i] = x; }); mejora = true; }
    }
    const tot = ['kcal', 'p', 'c', 'g'].reduce((o, m) => ({ ...o, [m]: sel.reduce((t, s, i) => t + s.a[m] * gr[i] / 100, 0) }), {});
    // avisos honestos cuando no cuadra sin exagerar
    const avisos = [];
    ['p', 'c', 'g'].forEach(m => {
      const dif = tot[m] - obj[m], tol = m === 'g' ? Math.max(6, obj[m] * 0.25) : tolMed(m, obj[m]);
      if (Math.abs(dif) <= tol || obj[m] < 5) return;
      const fuentes = sel.map((s, i) => i).filter(i => rolDe(sel[i].a) === m && !L[i].comp);
      if (dif < 0) {
        const tope = fuentes.filter(i => gr[i] >= L[i].max - 0.5).map(i => sel[i].a.n.split(' (')[0].toLowerCase());
        avisos.push(!fuentes.length ? `Faltan ~${fmtNum(-dif, 0)} g de ${NOM_M[m]}: añade una fuente (${m === 'p' ? 'pollo, atún, claras, yogur proteico…' : m === 'c' ? 'arroz, patata, pan, fruta…' : 'aceite, aguacate, frutos secos…'}).`
          : tope.length ? `Faltan ~${fmtNum(-dif, 0)} g de ${NOM_M[m]}: ${tope.join(' y ')} ya está en una ración generosa. Mejor añade otra fuente que poner más cantidad.` : `Faltan ~${fmtNum(-dif, 0)} g de ${NOM_M[m]}.`);
      } else {
        const top = sel.map((s, i) => [i, s.a[m] * gr[i] / 100]).filter(([i]) => rolDe(sel[i].a) !== m || L[i].comp).sort((a, b) => b[1] - a[1])[0];
        avisos.push(`Te pasas ~${fmtNum(dif, 0)} g de ${NOM_M[m]}${top && top[1] > 2 ? ` por ${sel[top[0]].a.n.split(' (')[0].toLowerCase()}` : ''}${m === 'g' ? '. Cocina sin aceite o elige una opción más magra.' : m === 'p' ? '. No pasa nada: la proteína de más no es un problema.' : '.'}`);
      }
    });
    const faltan = ['p', 'c', 'g'].filter(m => obj[m] >= 5 && obj[m] - tot[m] > (m === 'g' ? Math.max(6, obj[m] * 0.25) : tolMed(m, obj[m])));
    return { gr, tot, avisos, faltan };
  }
  /* Explica que la cantidad de una fuente ya descuenta lo que ponen los alimentos mixtos (la grasa de la yema, la proteína del queso…) */
  function descuento(sel, gr, i) {
    const m = rolDe(sel[i].a); if (!m || lim(sel[i].a).comp && sel.some((s, j) => j !== i && rolDe(s.a) === m)) return '';
    const otros = sel.map((s, j) => [s.a.n.split(' (')[0].toLowerCase(), j === i || rolDe(s.a) === m && !lim(s.a).comp ? 0 : s.a[m] * gr[j] / 100]).filter(x => x[1] >= 2);
    if (!otros.length) return '';
    return `<small class="calc-desc">↳ Ya descuenta ${fmtNum(otros.reduce((t, x) => t + x[1], 0), 0)} g de ${NOM_M[m]} que ponen ${otros.map(x => x[0]).join(' y ')}</small>`;
  }
  /* Recomendaciones para la última comida del día (la cena): qué alimentos conviene evitar y por cuáles cambiarlos */
  function avisoCena(a) {
    const n = a.n, plan = S.modo === 'coach' ? S.ficha?.plan : S.d?.nutri?.plan; if (acuerdoDe(plan).reglasCena === false) return null;
    if (a.t === 'C' && /^(Arroz|Pasta|Pan |Copos|Tortitas|Maíz|Cuscús|Quinoa|Ñoquis)/i.test(n)) return { m: 'Tu pauta de cena va sin cereales (pan, pasta, arroz, avena, maíz…).', alt: ['Patata cocida', 'Boniato cocido', 'Calabaza o zanahoria cocida', 'Verdura variada'] };
    if (a.t === 'L' || /^(Queso|Yogur|Mozzarella|Gouda)/i.test(n)) return { m: 'Tu pauta de cena va sin lácteos.', alt: ['Huevo entero', 'Claras de huevo', 'Tofu firme'] };
    if (a.t === 'G' && !/^(Aceite|Mantequilla)/i.test(n)) return { m: 'En tu pauta de cena, la grasa es la del cocinado (aceite de oliva o mantequilla): sin aguacate, frutos secos, bacon, chocolate…', alt: ['Aceite de oliva virgen extra'] };
    if (/^(Salmón|Atún|Caballa|Otros pescados azules)/i.test(n)) return { m: 'Tu pauta de cena prefiere pescado blanco al azul.', alt: ['Pescado blanco', 'Gambas o langostinos', 'Huevo entero'] };
    if (/^(Ternera|Lomo de cerdo|Jamón serrano|Cordero|Cecina|Hígado de ternera)/i.test(n)) return { m: 'Tu pauta de cena prefiere carne blanca a la roja.', alt: ['Pollo (pechuga) cocinado', 'Pavo (pechuga)', 'Pescado blanco'] };
    return null;
  }
  /* Estado del ajuste de un plato calculado. Criterio (no se amplía ningún margen):
     - «Encaja»: diferencia propia del redondeo a medidas caseras: ±40 kcal o 3 %, y ±5 g de proteína e hidratos y ±3 g de grasa.
     - «Dentro del margen de tu plan»: el margen que ya usaba la calculadora: ±máx(40 kcal, 8 %) y ningún aviso por macro
       (proteína e hidratos ±máx(8 g, 15 %), grasa ±máx(6 g, 25 %)).
     - «Fuera del margen»: el resto. Nada de esto genera avisos ni tareas para el coach.
     Si la diferencia viene de una cantidad que ha fijado el alumno, se dice cuál y qué propondría la app sin fijarla. */
  function estadoAjuste(sel, r, obj) {
    const d = { kcal: r.tot.kcal - obj.kcal, p: r.tot.p - obj.p, c: r.tot.c - obj.c, g: r.tot.g - obj.g };
    const red = Math.abs(d.kcal) <= Math.max(40, obj.kcal * 0.03) && Math.abs(d.p) <= 5 && Math.abs(d.c) <= 5 && Math.abs(d.g) <= 3;
    const margen = Math.abs(d.kcal) <= Math.max(40, obj.kcal * 0.08) && !r.avisos.length;
    const nivel = red ? 'encaja' : margen ? 'margen' : 'fuera';
    let causa = null;
    if (nivel !== 'encaja') sel.forEach((s, i) => { if (s.fijo == null || causa) return; const r2 = calcular(sel.map((x, j) => j === i ? { a: x.a } : x), obj), p = r2.gr[i], paso = lim(s.a).paso || 10;
      if (Math.abs(p - s.fijo) >= paso && Math.abs(r2.tot.kcal - obj.kcal) < Math.abs(d.kcal)) causa = { i, n: s.a.n, fijo: s.fijo, prop: p }; });
    return { nivel, d, causa };
  }
  const NIVEL_AJ = { encaja: ['ok', '✓ Encaja'], margen: ['blue', '≈ Dentro del margen de tu plan'], fuera: ['warn', 'Fuera del margen'] };
  const difTxt = d => [['kcal', ' kcal'], ['p', ' g P'], ['c', ' g C'], ['g', ' g G']].filter(([k]) => Math.abs(d[k]) >= (k === 'kcal' ? 10 : 2)).map(([k, u]) => `${d[k] > 0 ? '+' : ''}${fmtNum(d[k], 0)}${u}`).join(' · ');
  /* Cuando la combinación no encaja: sustituciones compatibles, opciones del plan o una explicación (nunca una cadena de «falta…») */
  const SUG = { p: ['Pollo (pechuga) cocinado', 'Pavo en lonchas (listo para comer)', 'Claras de huevo', 'Atún al natural (escurrido)', 'Pescado blanco en crudo (merluza, bacalao…)', 'Queso fresco batido 0 %'], c: ['Patata cocida', 'Arroz blanco cocido', 'Pan integral', 'Boniato cocido', 'Plátano', 'Garbanzos cocidos'], g: ['Aceite de oliva virgen extra', 'Aguacate (pulpa)', 'Almendras', 'Mantequilla 100 %'] };
  function salidas(r, st, c, P, kk, esCena, n) {
    const ya = new Set(st.sel.map(s => s.a.n)), guia = (docDe(n, 'equivalencias')?.datos?.guias || []).flatMap(gu => gu.alimentos.map(x => buscaAli(x.n.split(/[ (]/)[0])?.n)).filter(Boolean);
    const sug = m => [...new Set([...guia.filter(x => rolDe(buscaAli(x) || {}) === m), ...SUG[m], ...ALI.filter(a => rolDe(a) === m).map(a => a.n)])].map(buscaAli).filter(a => a && !ya.has(a.n) && !(esCena && avisoCena(a)) && !evita(a.n)).slice(0, 3);
    const ops = opcionesPlan(n, c, P.items[kk].n), fil = r.faltan.map(m => [m, sug(m)]).filter(x => x[1].length);
    if (!fil.length && !ops.length) return `<div class="aprox small">Con estos alimentos no se puede cuadrar bien sin cantidades exageradas. Quédate con estas cantidades orientativas o pregúntale a Jesús en tu check-in.</div>`;
    return `<div class="aprox small stack" style="gap:6px"><b>Para que encaje</b>${fil.map(([m, l]) => `<div>Añade algo de ${NOM_M[m]}: ${l.map(a => `<button type="button" class="pill" data-cadd="${esc(a.n)}">＋ ${esc(a.n.split(' (')[0])}</button>`).join(' ')}</div>`).join('')}
      ${ops.length ? `<div>O usa una opción de tu plan para ${esc(P.items[kk].n.toLowerCase())}: <b>${ops.slice(0, 3).map(o => esc(o.n)).join(' · ')}</b> <button type="button" class="linkbtn" data-cver="${kk}">Ver</button></div>` : ''}
      ${!fil.length ? '<div>Con estos alimentos no se puede cuadrar del todo sin exagerar cantidades.</div>' : ''}</div>`;
  }
  /* Preferencias del alumno (lista de alimentos): lo que no le gusta, sus alergias y su tipo de alimentación */
  const evita = n => typeof Cuest !== 'undefined' ? Cuest.excluye(n, S.modo === 'coach' ? S.ficha?.cuest : S.d?.cuest) : null;
  const buscaAli = nom => ALI.find(x => norm(x.n) === norm(nom)) || ALI.find(x => norm(x.n).startsWith(norm(nom)));
  const st0 = () => ({ ctx: null, k: 0, sel: [] });
  /* Botones por macro en la calculadora: cada alimento va en el grupo de su macro predominante
     (los lácteos según de dónde salen la mayoría de sus kcal) y, dentro, por familias de la compra */
  const CATS = [['P', '🍗', 'Proteínas'], ['C', '🍚', 'Carbohidratos'], ['G', '🥑', 'Grasas'], ['V', '🥦', 'Verduras']];
  const catDe = a => { if (a.t !== 'L') return a.t; const e = { P: 4 * a.p, C: 4 * a.c, G: 9 * a.g }; return Object.keys(e).sort((x, y) => e[y] - e[x])[0]; };
  const FAM = {
    P: [['Carnes', /pollo|pavo|ternera|cerdo|cordero|conejo|hamburguesa|carne|cecina|jam[oó]n|h[ií]gado|salchicha|lomo|solomillo/i], ['Pescados y marisco', /salm[oó]n|pescado|at[uú]n|gamba|caballa|sardina|marisco|calamar|molusco|dorada|pulpo/i], ['Huevos y lácteos', /huevo|clara|queso|yogur|reques[oó]n|leche|k[eé]fir/i], ['Vegetales y otros', /./]],
    C: [['Cereales y pan', /^(?!bebida)(?=.*(?:arroz|pasta|pan |pan$|avena|tortita|cusc[uú]s|quinoa|[ñn]oqui|ma[ií]z|cereales|muesli|galleta|biscote|harina|wrap|tortilla))/i], ['Patata y tubérculos', /patata|boniato|yuca/i], ['Legumbres', /lenteja|garbanzo|alubia|guisante/i], ['Lácteos', /leche|yogur|bebida|k[eé]fir/i], ['Dulces', /miel|mermelada|d[aá]til|pasas/i], ['Fruta', /./]],
    G: [['Aceites y grasas para cocinar', /aceite|mantequilla|nata|mayonesa|bacon/i], ['Frutos secos, semillas y cremas', /nuez|nueces|almendra|cacahuete|pistacho|anacardo|avellana|semilla|crema de|frutos secos/i], ['Quesos y lácteos', /^(?!leche de coco)(?=.*(?:queso|mozzarella|gouda|yogur|k[eé]fir|leche|bebida))/i], ['Aguacate, aceitunas y otros', /./]],
    V: [['Verduras', /./]]
  };
  /* Orden cotidiano dentro de cada familia: primero lo que más se compra */
  const ORD = [/^pollo/i, /^muslo/i, /^pavo \(/i, /^ternera/i, /^carne picada de ternera/i, /^hamburguesa/i, /^lomo|^solomillo/i, /picada mixta/i, /^conejo/i, /^cordero/i, /^pavo en lonchas|^jam[oó]n york/i, /^jam[oó]n serrano|^cecina/i,
    /^pescado blanco|^dorada/i, /^salm[oó]n en crudo/i, /^at[uú]n al natural|^at[uú]n en aceite/i, /^sardinas|^caballa en lata|^salm[oó]n en lata/i, /^gambas|^calamar|^pulpo/i,
    /^huevo|^claras/i, /^queso fresco batido|^yogur alto|^reques|burgos light/i, /^tofu|^proteína en polvo/i,
    /^arroz blanco|^pasta cocida|^pasta corta|^pasta larga/i, /^arroz integral|^pasta integral/i, /^pan /i, /^copos de avena|^harina de avena/i, /^tortitas/i, /^patata/i, /^boniato/i, /^lentejas|^garbanzos|^alubias/i,
    /^pl[aá]tano|^manzana|^naranja|^mandarina|^pera$|^kiwi/i, /^fresas|^ar[aá]ndanos|^uvas|^melocot|^sand|^mel[oó]n/i,
    /^aceite de oliva/i, /^aguacate/i, /^nueces|^almendras|^frutos secos/i, /^crema de cacahuete/i, /^aceitunas/i, /^leche semi|^leche desnatada|^leche entera/i, /^yogur natural|^yogur griego/i, /^queso semicurado|^queso fresco tipo burgos$|^queso curado/i, /^verdura variada/i, /^tomate/i];
  const rango = a => { const i = ORD.findIndex(re => re.test(a.n)); return i < 0 ? 99 : i; };
  function vCategorias(st, evita) {
    const botones = `<div class="calc-cats">${CATS.map(([k, ic, t]) => `<button type="button" class="calc-cat${st.cat === k ? ' on' : ''}" data-ccat="${k}" aria-expanded="${st.cat === k}"><span>${ic}</span>${t}</button>`).join('')}</div>`;
    if (!st.cat) return botones;
    const lista = ALI.filter(a => catDe(a) === st.cat && !evita(a.n)), usados = new Set(), grupos = FAM[st.cat].map(([nom, re]) => { const g = lista.filter(a => !usados.has(a.n) && re.test(a.n)).sort((x, y) => rango(x) - rango(y) || ALI.indexOf(x) - ALI.indexOf(y)); g.forEach(a => usados.add(a.n)); return [nom, g]; }).filter(([, g]) => g.length);
    const pill = a => { const ya = st.sel.some(x => x.a.n === a.n); return `<button type="button" class="pill${ya ? ' blue' : ''}" data-cadd="${esc(a.n)}"${ya ? ' aria-pressed="true"' : ''}>${ya ? '✓' : '＋'} ${esc(a.n)}</button>`; };
    return botones + `<div class="calc-lista">${grupos.map(([nom, g]) => `<div class="stack" style="gap:6px"><span class="eyebrow">${esc(nom)}</span><div class="chips">${g.map(pill).join('')}</div></div>`).join('')}</div>`;
  }
  function formPlato() {
    const d = S.modo === 'coach' && S.ficha ? datosPrevia(S.ficha) : S.d, n = d?.nutri || vacio(), l = ctxDe(n);
    if (!l.length) return toast('Aún no tienes contextos con macros en tu plan');
    if (S.calc) S.calc.ctx = null;   // siempre parte del tipo de día de hoy
    abrirSheet(`<div class="stack"><h2>${ICO_CALC} Calculadora de cantidades</h2><div id="calc-cuerpo" class="stack" style="gap:14px"></div><button type="button" class="btn ghost full" data-act="cerrarSheet">Cerrar</button></div>`);
    calcEn($('#calc-cuerpo'), null);
  }
  /* Calculadora dentro de «Te ayudo a montar tu plato»: usa el tipo de día y la comida elegidos en la tarjeta (se monta tras cada render) */
  function montarCalc() {
    const el = document.getElementById('calc-inline'); if (!el || el.dataset.ok) return; el.dataset.ok = '1';
    try { calcEn(el, { ctx: +el.dataset.ctx, k: +el.dataset.k }); } catch (e) { console.warn('[calculadora]', e); el.innerHTML = '<p class="small muted">No se ha podido abrir la calculadora. Prueba con el botón de tus equivalencias.</p>'; }
  }
  /* Lo que queda escrito en el diario de un plato calculado (lo lee Jesús) */
  const notaCalc = (sel, r, ob, com, E) => `Calculado con la app para ${com.toLowerCase()} · objetivo ${fmtNum(ob.kcal, 0)} kcal (P ${fmtNum(ob.p, 0)} · C ${fmtNum(ob.c, 0)} · G ${fmtNum(ob.g, 0)}, ${ORIGEN_TXT[ob.origen]}) · total ${fmtNum(r.tot.kcal, 0)} kcal (P ${fmtNum(r.tot.p, 0)} · C ${fmtNum(r.tot.c, 0)} · G ${fmtNum(r.tot.g, 0)}) · ${NIVEL_AJ[E.nivel][1].replace(/^[✓≈] /, '').toLowerCase()}${sel.some(s => s.fijo != null) ? ' · cantidades puestas por el alumno: ' + sel.filter(s => s.fijo != null).map(s => s.a.n.split(' (')[0].toLowerCase()).join(', ') : ''}`;
  function calcEn(cuerpo, fijo) {
    const d = S.modo === 'coach' && S.ficha ? datosPrevia(S.ficha) : S.d, n = d?.nutri || vacio(), l = ctxDe(n);
    if (!l.length) return;
    const st = S.calc ||= st0(); if (fijo) { st.ctx = Math.min(fijo.ctx, l.length - 1); st.k = fijo.k; } else { const h = selCtx(n); st.ctx = h >= 0 ? h : null; }
    const pinta = () => {
      if (st.ctx == null) { cuerpo.innerHTML = `<div class="stack" style="gap:6px"><span class="small"><b>¿Qué tipo de día tienes hoy?</b></span><div class="chips">${l.map((x, i) => `<button type="button" class="pill" data-cctx="${i}">${esc(x.n)}</button>`).join('')}</div><span class="small muted">Elígelo y te calculo las cantidades. Queda marcado en toda la app.</span></div>`; return; }
      const c = l[st.ctx], P = comidasPlan(c, comidasDia(d?.servicio)), nI = P.n, kk = Math.min(st.k, nI - 1), obj = objetivoComida(c, kk, nI);
      const r = st.sel.length ? calcular(st.sel, obj) : null, esCena = esCenaIng(P, kk);
      cuerpo.innerHTML = `${fijo ? (obj.faltan.length ? `<div class="calc-obj small" style="color:var(--warn)">Tu plan no indica ${obj.faltan.map(m => NOM_M[m]).join(' ni ')} para esta comida: la calculadora lo deja en 0.</div>` : '') : `<div class="stack" style="gap:6px"><span class="small"><b>¿Qué tipo de día es?</b></span><div class="chips">${l.map((x, i) => `<button type="button" class="pill ${i === st.ctx ? 'blue' : ''}" data-cctx="${i}">${esc(x.n)}</button>`).join('')}</div></div>
        <div class="stack" style="gap:6px"><span class="small"><b>¿Qué comida?</b></span><div class="chips">${P.items.map((x, i) => `<button type="button" class="pill ${i === kk ? 'blue' : ''}" data-ck="${i}">${esc(x.n)}</button>`).join('')}</div>
          <div class="calc-obj small">Objetivo de ${esc(obj.nombre.toLowerCase())}: <b>${fmtNum(obj.kcal, 0)} kcal</b> · P ${fmtNum(obj.p, 0)} g · C ${fmtNum(obj.c, 0)} g · G ${fmtNum(obj.g, 0)} g <span class="muted">(${ORIGEN_TXT[obj.origen]})</span>${obj.faltan.length ? `<br><span style="color:var(--warn)">Tu plan no indica ${obj.faltan.map(m => NOM_M[m]).join(' ni ')} para esta comida: esa parte no se calcula.</span>` : ''}</div></div>`}
        <div class="stack" style="gap:6px">${fijo ? '<span class="eyebrow">¿Qué quieres comer?</span><span class="small muted">Elige una proteína, un hidrato y una grasa (y verdura si quieres) y te calculo las cantidades.</span>' : '<span class="small"><b>¿Qué quieres comer?</b> <span class="muted">Elige una proteína, un hidrato y una grasa (y verdura si quieres)</span></span>'}
          <input type="search" id="calc-q" list="calc-ali" placeholder="Escribe un alimento: pollo, arroz, aguacate…" autocomplete="off"><datalist id="calc-ali">${ALI.map(a => `<option value="${esc(a.n)}">`).join('')}</datalist>
          ${vCategorias(st, evita)}</div>
        ${r ? `<div class="calc-res">${st.sel.map((s, i) => `<div class="calc-al"><div class="grow"><b>${esc(s.a.n)}</b><span>${r.gr[i] ? equivVisual(s.a, r.gr[i]) : 'No hace falta: ya lo cubren los demás alimentos'}</span>${evita(s.a.n) ? `<small class="calc-cena">⚠ En tus preferencias: ${esc(evita(s.a.n))}</small>` : ''}${(() => { const av = esCena ? avisoCena(s.a) : null; return av ? `<small class="calc-cena">⚠ ${esc(av.m)}</small><span class="calc-alt">Mejor: ${av.alt.map(x => { const o = buscaAli(x); return o ? `<button type="button" class="pill" data-calt="${i}|${esc(o.n)}">${esc(o.n.split(' (')[0])}</button>` : ''; }).join('')}</span>` : ''; })()}${r.gr[i] ? `<small class="calc-ap">Aporta P ${fmtNum(s.a.p * r.gr[i] / 100, 0)} · C ${fmtNum(s.a.c * r.gr[i] / 100, 0)} · G ${fmtNum(s.a.g * r.gr[i] / 100, 0)} g</small>` : ''}${descuento(st.sel, r.gr, i)}</div><div class="calc-g"><b class="num">${r.gr[i] ? fmtNum(r.gr[i], 0) + ' g' : '—'}</b>${s.fijo != null ? '<small>fijado</small>' : s.a.t === 'V' || s.a.t === 'L' ? '<small>1 ración</small>' : ''}</div><button type="button" class="btn sm ghost" data-cfix="${i}" aria-label="Fijar cantidad">✎</button><button type="button" class="btn sm ghost" data-cdel="${i}" aria-label="Quitar">✕</button></div>`).join('')}
          ${(() => { const E = estadoAjuste(st.sel, r, obj), [cl, tx] = NIVEL_AJ[E.nivel]; return `<div class="calc-tot small">Total: <b>${fmtNum(r.tot.kcal, 0)} kcal</b> · P ${fmtNum(r.tot.p, 0)} g · C ${fmtNum(r.tot.c, 0)} g · G ${fmtNum(r.tot.g, 0)} g <span class="pill ${cl}">${tx}</span></div>
            ${E.nivel !== 'encaja' ? `<p class="small" style="margin:0">${esc(difTxt(E.d))} respecto a tu ${esc(obj.nombre.toLowerCase())}${E.causa ? `, sobre todo por los ${fmtNum(E.causa.fijo, 0)} g de ${esc(E.causa.n.split(' (')[0].toLowerCase())} que has puesto tú` : ''}.${E.nivel === 'margen' ? ' Puedes comerlo así.' : ''}${E.causa ? ` <button type="button" class="linkbtn" data-cprop="${E.causa.i}">Usar la propuesta: ${fmtNum(E.causa.prop, 0)} g</button>` : ''}</p>` : ''}
            <details class="small muted"><summary>Cómo se decide</summary>«Encaja»: la diferencia es la del redondeo a medidas caseras (±40 kcal o 3 %, ±5 g de proteína e hidratos, ±3 g de grasa). «Dentro del margen»: hasta ±8 % de las kcal y sin desviaciones grandes de ningún macro. Es una estimación con valores medios: no hace falta que compruebes las cuentas.</details>`; })()}
          ${r.avisos.filter(x => !(r.faltan.length && /^Faltan/.test(x))).map(x => `<p class="small" style="color:var(--warn);margin:0">${esc(x)}</p>`).join('')}
          ${r.avisos.length ? salidas(r, st, c, P, kk, esCena, n) : '<p class="small muted" style="margin:0">Esto solo comprueba cantidades. Sigue también las demás indicaciones de tu plan.</p>'}
          <button type="button" class="btn full" id="calc-diario">🍽 Apuntar este plato en mi diario</button></div>` : ''}
        <p class="note">Cantidades orientativas con valores medios de tablas de composición: la marca, la receta y la cocción los cambian. Si tu plan de Jesús dice otra cantidad, manda la de tu plan.</p>`;
    };
    pinta();
    const add = nom => { const a = ALI.find(x => norm(x.n) === norm(nom)) || ALI.find(x => norm(x.n).includes(norm(nom))); if (!a) return toast('No encuentro ese alimento: prueba con otro nombre'); if (st.sel.some(s => s.a.n === a.n)) return; if (st.sel.length >= 5) return toast('Máximo 5 alimentos'); st.sel.push({ a }); pinta(); };
    cuerpo.addEventListener('click', async ev => {
      const t = ev.target.closest('button'); if (!t) return;
      if (t.dataset.cctx != null) { st.ctx = +t.dataset.cctx; pinta(); ponerHoy(l[st.ctx]); }
      else if (t.dataset.ck != null) { st.k = +t.dataset.ck; pinta(); }
      else if (t.dataset.calt) { const [i, nom] = t.dataset.calt.split('|'), a = buscaAli(nom); if (a && st.sel[+i]) { if (st.sel.some((x, j) => j !== +i && x.a.n === a.n)) st.sel.splice(+i, 1); else st.sel[+i] = { a }; pinta(); } }
      else if (t.dataset.ccat) { st.cat = st.cat === t.dataset.ccat ? null : t.dataset.ccat; pinta(); }
      else if (t.dataset.cadd) add(t.dataset.cadd);
      else if (t.dataset.cprop != null) { const s = st.sel[+t.dataset.cprop]; if (s) { s.fijo = null; pinta(); } }
      else if (t.dataset.cver != null) { S.nIng = +t.dataset.cver; S.nDoc = null; cerrarSheet(); S.tab = 'nutri'; render(); }
      else if (t.dataset.cdel != null) { st.sel.splice(+t.dataset.cdel, 1); pinta(); }
      else if (t.dataset.cfix != null) { const s = st.sel[+t.dataset.cfix], v = prompt(`¿Cuántos gramos de ${s.a.n}? Puedes escribir «4 x 8» si son 4 piezas de 8 g. (Vacío = que lo calcule la app)`, s.fijo ?? ''); if (v === null) return; const m = /^\s*(\d+(?:[.,]\d+)?)\s*[x×*]\s*(\d+(?:[.,]\d+)?)\s*g?\s*$/i.exec(v); s.fijo = m ? numero(m[1]) * numero(m[2]) : (numero(v) ?? null); pinta(); }
      else if (t.id === 'calc-diario') {
        const c = l[st.ctx], P = comidasPlan(c, comidasDia(d?.servicio)), kk = Math.min(st.k, P.n - 1), r = calcular(st.sel, objetivoComida(c, kk, P.n));
        if (S.modo === 'coach') return toast('Vista previa: el alumno lo apunta desde su app');
        const ob = objetivoComida(c, kk, P.n), E = estadoAjuste(st.sel, r, ob);
        const { error } = await sb.from('comidas_registro').insert({ alumno_id: S.user.id, fecha: hoyISO(), momento: MOMENTOS.find(m => norm(m) === norm(P.items[kk].n)) || 'Otro', contexto: c.n,
          alimentos: st.sel.map((s, i) => ({ n: s.a.n, q: `${fmtNum(r.gr[i], 0)} g`, g: Math.round(r.gr[i]), origen: s.fijo != null ? 'alumno' : 'app' })), encaja: null,
          nota: notaCalc(st.sel, r, ob, P.items[kk].n, E) });
        if (error) return fallo(error, AVISO); if (fijo) st.sel = []; else cerrarSheet(); toast('Apuntado en tu diario'); await cargar(S.user.id, S.d); render();
      }
    });
    cuerpo.addEventListener('change', ev => { if (ev.target.id === 'calc-q' && ev.target.value.trim()) { add(ev.target.value.trim()); } });
    cuerpo.addEventListener('keydown', ev => { if (ev.target.id === 'calc-q' && ev.key === 'Enter') { ev.preventDefault(); if (ev.target.value.trim()) add(ev.target.value.trim()); } });
  }
  /* ---------- Importar el plan que prepara ChatGPT (formato «LOF nutri 1») ----------
     ChatGPT entrega, además del PDF, un bloque JSON con contextos, semanas, guías por macro, menús y suplementos.
     Se pega aquí, se revisa y se guarda como BORRADOR en los apartados del alumno (no lo ve hasta publicar). */
  const PROMPT_GPT = `Además del informe en PDF, entrégame al final un bloque de código JSON (sin comentarios ni texto dentro) con este formato exacto. Usa null cuando un dato no exista; no inventes valores. Cantidades de alimento en gramos (o ml para líquidos) indicando si es cocinado, crudo, seco o escurrido.

{
  "lof": "nutri-1",
  "alumno": "Nombre del alumno",
  "fecha": "AAAA-MM-DD",
  "medidas": { "taza_ml": 250, "cucharada_ml": 15, "cucharadita_ml": 5, "palma": "sin dedos, grosor 1–1,5 cm" },
  "ingestas": 3,
  "resumen": "Texto breve del contexto y plan de acción (lo que lee el alumno)",
  "contextos": [
    { "nombre": "Entrenas y trabajas", "cuando": "Lunes, miércoles y viernes", "kcal": 2400, "p": 180, "c": 240, "g": 80, "ingestas": 3,
      "reparto": [ { "ingesta": "Comida", "kcal": 900, "p": 60, "c": 100, "g": 25 } ], "nota": "" }
  ],
  "semanas": [ { "nombre": "Semana normal", "dias": ["Contexto lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"] } ],
  "guias": [
    { "macro": "c", "titulo": "Carbohidratos", "contexto_ref": "Día de menor actividad", "ref_g_por_ingesta": 41, "nota": "Mensaje «quédate con esto»",
      "alimentos": [ { "nombre": "Patata cocida", "g": 240, "unidad": "g", "estado": "cocinado", "equivalencia": "2 patatas pequeñas", "complemento": false } ] }
  ],
  "menus": [ { "contexto": "Entrenas y trabajas", "ingesta": "Comida", "opciones": [ { "nombre": "Arroz con pollo y verduras", "ingredientes": [ { "n": "Arroz cocido", "q": "145 g" } ], "preparacion": "Breve" } ] } ],
  "suplementos": [ { "nombre": "Creatina monohidrato", "dosis": "5 g", "frecuencia": "al día", "momento": "Con una comida", "duracion": "Uso continuo", "revision": "12 semanas", "objetivo": "Fuerza y acciones repetidas" } ],
  "hidratacion": "Texto breve o null"
}

Reglas: "reparto" lleva una fila por ingesta con sus propias kcal, p, c y g (cada macronutriente puede repartirse distinto; no los repartas en la proporción de las calorías) y la suma de las filas debe dar el total del contexto. "macro" es "p", "c" o "g" (o "mixto" para legumbres, lácteos y huevos). "ref_g_por_ingesta" son los gramos de ese macronutriente que aporta cada fila en una ingesta del contexto de referencia. "complemento": true para las raciones de acompañamiento (las marcadas con *). Las semanas usan exactamente los nombres de los contextos. No incluyas datos clínicos ni notas privadas.`;
  const num = v => v == null || v === '' ? null : typeof v === 'number' ? v : numero(String(v));
  function leerJSON(t) {
    const m = String(t || '').match(/\{[\s\S]*\}/); if (!m) throw new Error('No encuentro el bloque { … } en lo que has pegado.');
    let o; try { o = JSON.parse(m[0]); } catch (e) { throw new Error('El bloque no es JSON válido (' + e.message.slice(0, 80) + '). Copia el bloque de código completo de ChatGPT.'); }
    return o;
  }
  /* Reparto entre comidas en % (formato del editor: «70,30»), a partir de las kcal (o la proteína) de cada ingesta */
  const repPct = l => { const v = (l || []).map(r => num(r.kcal) ?? num(r.p)).filter(x => x != null && x > 0), t = v.reduce((a, b) => a + b, 0); return v.length > 1 && t ? v.map(x => Math.round(x / t * 100)).join(',') : ''; };
  function normalizar(o, nombreAlumno) {
    const av = [], ok = [];
    if (o.alumno && nombreAlumno && !norm(nombreAlumno).split(' ').some(p => p.length > 2 && norm(o.alumno).includes(p))) av.push(`⚠️ El documento es de «${o.alumno}» y estás en la ficha de ${nombreAlumno}. Revisa que sea el alumno correcto.`);
    const ctx = (o.contextos || []).map(c => ({ n: String(c.nombre || '').trim(), d: c.cuando || '', kcal: num(c.kcal), p: num(c.p), c: num(c.c), g: num(c.g), ing: num(c.ingestas) || num(o.ingestas), rep: repPct(c.reparto), r: (c.reparto || []).map(x => ({ n: String(x.ingesta || x.nombre || '').trim(), kcal: num(x.kcal), p: num(x.p), c: num(x.c), g: num(x.g) })).filter(x => x.n || x.kcal != null || x.p != null), nota: c.nota || '' })).filter(c => c.n);
    ctx.forEach(c => { if (c.r.length) c.rep = ''; else delete c.r; });
    ctx.forEach(c => { if (c.p != null && c.c != null && c.g != null && c.kcal != null) { const calc = Math.round(4 * c.p + 4 * c.c + 9 * c.g); if (calc !== c.kcal) av.push(`«${c.n}»: ${fmtNum(c.kcal, 0)} kcal escritas frente a ${fmtNum(calc, 0)} calculadas con los macros (se guarda lo escrito).`); } });
    const nombres = new Set(ctx.map(c => norm(c.n)));
    const semana = (o.semanas || []).map(s => ({ nombre: s.nombre || '', dias: (s.dias || []).slice(0, 7).map(x => String(x || '').trim()) })).filter(s => s.dias.some(Boolean));
    semana.forEach(s => s.dias.forEach((d, i) => { if (d && !nombres.has(norm(d))) av.push(`Semana «${s.nombre}», día ${i + 1}: «${d}» no coincide con ningún contexto.`); }));
    const guias = (o.guias || []).map(gu => ({ macro: ['p', 'c', 'g', 'mixto'].includes(gu.macro) ? gu.macro : 'mixto', titulo: gu.titulo || '', ref: num(gu.ref_g_por_ingesta), ctxRef: gu.contexto_ref || '', nota: gu.nota || '',
      alimentos: (gu.alimentos || []).map(a => ({ n: String(a.nombre || '').trim(), g: num(a.g), u: a.unidad || 'g', est: a.estado || '', eq: a.equivalencia || '', comp: !!a.complemento })).filter(a => a.n) })).filter(gu => gu.alimentos.length);
    guias.forEach(gu => { if (gu.ref == null && gu.macro !== 'mixto') av.push(`Guía «${gu.titulo}»: falta «ref_g_por_ingesta»; las cantidades no se podrán adaptar a cada contexto.`); const sinG = gu.alimentos.filter(a => a.g == null && !a.comp).length; if (sinG) av.push(`Guía «${gu.titulo}»: ${sinG} alimento(s) sin gramos.`); });
    const menus = (o.menus || []).map(m => ({ ctx: m.contexto || '', ing: m.ingesta || '', ops: (m.opciones || []).map(p => ({ n: p.nombre || '', ingr: (p.ingredientes || []).map(i => ({ n: i.n || i.nombre || '', q: i.q || i.cantidad || '' })), prep: p.preparacion || '' })) })).filter(m => m.ops.length);
    const sup = (o.suplementos || []).map(s => ({ n: s.nombre || '', dosis: s.dosis || '', frec: s.frecuencia || '', mom: s.momento || '', dur: s.duracion || '', rev: s.revision || '', obj: s.objetivo || '' })).filter(s => s.n);
    if (ctx.length) ok.push(`${ctx.length} contexto${ctx.length > 1 ? 's' : ''}`); if (semana.length) ok.push(`${semana.length} semana${semana.length > 1 ? 's' : ''} tipo`); if (guias.length) ok.push(`${guias.length} guía${guias.length > 1 ? 's' : ''} con ${guias.reduce((t, gu) => t + gu.alimentos.length, 0)} alimentos`); if (menus.length) ok.push(`${menus.length} bloque${menus.length > 1 ? 's' : ''} de menús`); if (sup.length) ok.push(`${sup.length} suplemento${sup.length > 1 ? 's' : ''}`);
    return { ctx, semana, guias, menus, sup, medidas: o.medidas || null, resumen: o.resumen || '', hidratacion: o.hidratacion || '', fecha: o.fecha || hoyISO(), ingestas: num(o.ingestas), av, ok };
  }
  /* Identificación inequívoca: cada alumno tiene su código en la instrucción, y cada bloque su huella para no importarlo dos veces */
  const refDe = id => 'LOF-' + String(id || '').replace(/-/g, '').slice(0, 8).toUpperCase();
  const huella = t => { let h = 5381; const x = String(t).replace(/\s+/g, ''); for (let i = 0; i < x.length; i++) h = (h * 33 + x.charCodeAt(i)) >>> 0; return h.toString(36); };
  const promptPara = (a, id) => PROMPT_GPT.replace('"alumno": "Nombre del alumno",', `"alumno": "${(a.nombre || 'Nombre del alumno').replace(/"/g, "'")}",\n  "ref": "${refDe(id)}",`).replace('Reglas: ', `Reglas: "ref" es el código del alumno: cópialo exactamente (${refDe(id)}). `);
  function formImportar() {
    const f = S.ficha, a = (S.c?.perfiles || []).find(p => p.id === f?.id) || {}; if (!f) return;
    const PROMPT = promptPara(a, f.id), metas = (f.plan || []).map(x => x.datos?.meta).filter(Boolean), cx = (f.plan || []).find(x => x.clave === 'contextos');
    abrirSheet(`<div class="stack"><h2>📥 Importar su plan desde ChatGPT</h2>
      <p class="small muted" style="margin-top:-8px">Pega el bloque de datos que te da ChatGPT junto al PDF. Se guarda como <b>borrador</b>: ${esc((a.nombre || '').split(' ')[0])} no ve nada hasta que publiques cada apartado.</p>
      <details class="card"><summary class="small"><b>¿Qué le pido a ChatGPT?</b> · copia esta instrucción una vez en tu conversación</summary><textarea id="imp-p" rows="8" readonly style="font-size:12px;margin-top:8px">${esc(PROMPT)}</textarea><p class="small muted" style="margin:4px 0 0">Lleva su código <b>${refDe(f.id)}</b>: si pegas un bloque de otro alumno, no se guarda.</p><button class="btn sm ghost" type="button" id="imp-cp" style="margin-top:6px">📋 Copiar instrucción</button></details>
      <textarea id="imp-t" rows="10" placeholder="Pega aquí el bloque { … } de ChatGPT" style="font-size:12px"></textarea>
      <div id="imp-r"></div><button class="btn full" id="imp-a">Revisar antes de guardar</button></div>`);
    $('#imp-cp').addEventListener('click', async () => { try { await navigator.clipboard.writeText(PROMPT); toast('Copiado'); } catch (e) { $('#imp-p').select(); toast('Selecciona y copia'); } });
    let res = null;
    $('#imp-t').addEventListener('input', () => { const btn = $('#imp-a'); res = null; btn.dataset.paso = ''; btn.disabled = false; btn.textContent = 'Revisar antes de guardar'; $('#imp-r').innerHTML = ''; });
    $('#imp-a').addEventListener('click', async () => {
      const box = $('#imp-r'), btn = $('#imp-a');
      if (res && btn.dataset.paso === 'guardar') { const sinMarcar = [...box.querySelectorAll('[data-conf]')].filter(x => !x.checked); if (res.bloquea) return; if (sinMarcar.length) { box.querySelector('.imp-conf-err').textContent = 'Marca las confirmaciones de arriba para guardarlo.'; return; } btn.disabled = true; btn.textContent = 'Guardando…'; try { await guardarImport(f, res); cerrarSheet(); toast('Guardado como borrador: revisa y publica cada apartado'); await cargarPlanificacion(f); render(); } catch (err) { btn.disabled = false; btn.textContent = 'Guardar como borrador'; box.insertAdjacentHTML('beforeend', `<p class="err">No se ha podido guardar (${esc(err.message || '')})</p>`); } return; }
      let crudo; try { crudo = leerJSON($('#imp-t').value); res = normalizar(crudo, a.nombre); } catch (err) { box.innerHTML = `<p class="err">${esc(err.message)}</p>`; return; }
      res.ref = crudo.ref ? String(crudo.ref).trim().toUpperCase() : ''; res.hash = huella(JSON.stringify(crudo));
      const conf = [], previo = metas.find(m => m.hash === res.hash), ultFecha = metas.map(m => m.fecha_doc).filter(Boolean).sort().pop();
      res.bloquea = res.ref && res.ref !== refDe(f.id) ? `Este bloque lleva el código ${res.ref} y ${(a.nombre || '').split(' ')[0]} tiene ${refDe(f.id)}: es de otro alumno. No se guarda.` : '';
      if (!res.ref && res.av.some(x => /Revisa que sea el alumno correcto/.test(x))) conf.push(`Confirmo que este plan es para ${esc(a.nombre || 'este alumno')}`);
      if (previo) conf.push(`Este mismo bloque ya se importó el ${esc(fCorta(previo.importado || hoyISO()))}: importarlo otra vez`);
      if (ultFecha && res.fecha && res.fecha < ultFecha) conf.push(`El documento es del ${esc(fCorta(res.fecha))} y su plan actual es del ${esc(fCorta(ultFecha))}: sustituirlo por el más antiguo`);
      res.conf = conf;
      if (res.ctx.length) res.ok.push(`se guardará como versión ${versionCtx(cx || null, { ctx: res.ctx, ingestas: res.ingestas }).n} de sus contextos`);
      { const sim = (f.plan || []).map(x => ({ ...x, datos: { ...(x.datos || {}) } })), pon = (k, d) => { const x = sim.find(z => z.clave === k); if (x) Object.assign(x.datos, d, { ver_ok: 1e9 }); else sim.push({ clave: k, datos: { ...d, ver_ok: 1e9 } }); };
        if (res.ctx.length) pon('contextos', { ctx: res.ctx, ingestas: res.ingestas, version: null }); if (res.guias.length) pon('equivalencias', { guias: res.guias }); if (res.menus.length) pon('menus', { menus: res.menus });
        coherencia(sim, f.srv).filter(o => o.niv !== 'info').forEach(o => res.av.push(`${ICO_COH[o.niv]} ${o.txt.replace(/<[^>]+>/g, '')}`)); }
      box.innerHTML = `<div class="card stack small"><b>Encontrado:</b> ${res.ok.join(' · ') || 'nada útil'}${res.av.length ? `<div class="stack" style="gap:4px;margin-top:6px">${res.av.map(x => `<div style="color:var(--warn)">${esc(x)}</div>`).join('')}</div>` : '<div style="color:var(--ok)">✓ Sin incoherencias detectadas</div>'}
        ${res.bloquea ? `<p class="err" style="margin:6px 0 0">⛔ ${esc(res.bloquea)}</p>` : ''}${(res.conf || []).map(t => `<label class="row" style="gap:8px;margin-top:6px"><input type="checkbox" data-conf style="width:20px;height:20px"> <span>${t}</span></label>`).join('')}<p class="err imp-conf-err" style="margin:0"></p>
        <div class="muted">Se guardará en: ${[res.resumen && 'Informe de contexto', (res.ctx.length || res.semana.length) && 'Contextos', res.guias.length && 'Equivalencias visuales', res.menus.length && 'Menús', (res.sup.length || res.hidratacion) && 'Suplementación'].filter(Boolean).join(', ')}. Los textos y PDF que ya tengas en esos apartados se conservan.</div></div>`;
      btn.dataset.paso = 'guardar'; btn.textContent = res.bloquea ? 'No se puede guardar' : 'Guardar como borrador'; btn.disabled = !!res.bloquea;
    });
  }
  async function guardarImport(f, r) {
    const plan = f.plan || [], base = clave => plan.find(x => x.clave === clave);
    const up = async (clave, titulo, orden, cambios) => {
      const x = base(clave), now = new Date().toISOString();
      const fila = x?.id ? { ...cambios, datos: { ...(x.datos || {}), ...(cambios.datos || {}) }, visible: false, actualizado_at: now } : { alumno_id: f.id, seccion: 'alimentacion', clave, titulo, imagenes: [], orden, visible: false, actualizado_at: now, ...cambios };
      const q = x?.id ? await sb.from('planificacion').update(fila).eq('id', x.id) : await sb.from('planificacion').insert(fila); if (q.error) throw q.error;
    };
    const ord = k => DOCS.findIndex(d => d[0] === k), tit = k => (DOCS.find(d => d[0] === k) || [])[1];
    const meta = { origen: 'chatgpt', importado: hoyISO(), fecha_doc: r.fecha, hash: r.hash || null, ref: r.ref || null };
    let ver = base('contextos')?.datos?.version || null;
    if (r.ctx.length || r.semana.length) { const d = { ctx: r.ctx, semana: r.semana, ingestas: r.ingestas || null, meta }; ver = versionCtx(base('contextos'), d); await up('contextos', tit('contextos'), ord('contextos'), { datos: { ...d, version: ver } }); }
    const vo = ver?.n ? { ver_ok: ver.n } : {};
    if (r.resumen) await up('contexto', tit('contexto'), ord('contexto'), { contenido: r.resumen, datos: { meta, ...vo } });
    if (r.guias.length) await up('equivalencias', tit('equivalencias'), ord('equivalencias'), { datos: { guias: r.guias, medidas: r.medidas, meta, ...vo } });
    if (r.menus.length) await up('menus', tit('menus'), ord('menus'), { datos: { menus: r.menus, meta, ...vo } });
    if (r.sup.length || r.hidratacion) await up('suplementacion', tit('suplementacion'), ord('suplementacion'), { datos: { sup: r.sup, hidratacion: r.hidratacion, meta } });
  }

  /* ---------- Vistas del alumno para los datos estructurados ---------- */
  const MACRO = { c: ['Hidratos', '🍚'], p: ['Proteínas', '🍗'], g: ['Grasas', '🥑'], mixto: ['Mixtos', '🥚'] };
  /* Objetivo de un macro en la comida elegida, con el mismo reparto que la calculadora */
  const objetivoIng = (c, macro, k = 0) => { if (!c || !['p', 'c', 'g'].includes(macro)) return null; const P = comidasPlan(c, comidasDia(S.modo === 'coach' ? S.ficha?.srv : S.d?.servicio)); return P.items[Math.min(k, P.n - 1)]?.[macro] ?? null; };
  function vGuias(x, n) {
    const gs = x.datos.guias, l = ctxDe(n), i = selCtx(n), c = l[i], tab = Math.min(S.nGuia || 0, gs.length - 1), gu = gs[tab];
    const P = c ? comidasPlan(c, comidasDia(S.modo === 'coach' ? S.ficha?.srv : S.d?.servicio)) : null, kk = P ? Math.min(S.nIngG || 0, P.n - 1) : 0;
    const obj = objetivoIng(c, gu.macro, kk), fac = obj && gu.ref ? obj / gu.ref : null, md = x.datos.medidas;
    const cant = a => { if (a.g == null) return '—'; const v = a.comp || !fac ? a.g : Math.round(a.g * fac / 5) * 5; return `${fmtNum(v, 0)} ${esc(a.u || 'g')}`; };
    return `<section class="section"><div class="card stack">
      ${l.length ? `<div class="stack" style="gap:6px"><span class="small muted">${c ? 'Cantidades para una ingesta de tu día:' : 'Elige tu tipo de día y ajusto las cantidades. Ahora ves las de referencia de tu guía.'}</span><div class="chips">${l.map((z, k) => `<button class="pill ${k === i ? 'blue' : ''}" data-act="nuCtx" data-i="${k}">${esc(z.n)}</button>`).join('')}</div></div>` : ''}
      ${P && P.n > 1 ? `<div class="chips">${P.items.map((z, k) => `<button class="pill ${k === kk ? 'blue' : ''}" data-act="nuIngG" data-i="${k}">${esc(z.n)}</button>`).join('')}</div>` : ''}
      <div class="chips nu-gtabs">${gs.map((z, k) => `<button class="pill ${k === tab ? 'gold' : ''}" data-act="nuGuia" data-i="${k}">${(MACRO[z.macro] || MACRO.mixto)[1]} ${esc(z.titulo || (MACRO[z.macro] || MACRO.mixto)[0])}</button>`).join('')}</div>
      ${obj ? `<div class="aprox small">${P && P.n > 1 ? esc(P.items[kk].n) : 'Objetivo'} en «${esc(c.n)}»${P?.origen === 'iguales' ? ' (orientativo)' : ''}: <b>≈ ${fmtNum(obj, 0)} g de ${(MACRO[gu.macro] || MACRO.mixto)[0].toLowerCase()}</b>${fac && Math.abs(fac - 1) > 0.05 ? ` · cantidades ajustadas ×${fmtNum(fac, 2)} respecto a tu guía` : ''}. Elige <b>una</b> fila (o combina medias raciones).</div>` : gu.macro === 'mixto' ? '<div class="aprox small">Cuentan en varios macronutrientes a la vez: úsalos como complemento y ajusta el resto del plato.</div>' : ''}
      <div class="nu-guia">${gu.alimentos.map(a => `<div class="nu-gf ${a.comp ? 'comp' : ''}"><div class="grow"><b>${esc(a.n)}</b>${a.est ? ` <span class="muted small">· ${esc(a.est)}</span>` : ''}<div class="small muted">${esc(a.eq || '')}${a.eq && !a.comp && fac && Math.abs(fac - 1) > 0.05 ? ` <b>×${fmtNum(Math.round(fac * 4) / 4, 2)}</b>` : ''}${a.comp ? ' · acompañamiento' : ''}</div></div><b class="num">${cant(a)}</b></div>`).join('')}</div>
      ${gu.nota ? `<div class="nu-quedate small"><b>Quédate con esto</b><br>${esc(gu.nota)}</div>` : ''}
      ${md ? `<p class="small muted" style="margin:0">Tus medidas: taza ${md.taza_ml ?? '—'} ml · cucharada ${md.cucharada_ml ?? '—'} ml${md.cucharadita_ml ? ' · cucharadita ' + md.cucharadita_ml + ' ml' : ''}${md.palma ? ' · palma: ' + esc(md.palma) : ''}. Medidas aproximadas: no son intercambios exactos.</p>` : ''}
      <button class="btn ghost" data-act="nuCalc">${ICO_CALC} Calculadora de cantidades</button></div></section>`;
  }
  function vMenus(x, n) {
    const l = ctxDe(n), i = selCtx(n), c = l[i], ms = x.datos.menus, mios = c ? ms.filter(m => !m.ctx || norm(m.ctx) === norm(c.n)) : ms, ver = mios.length ? mios : ms;
    return `<section class="section"><div class="card stack">${l.length ? `<div class="chips">${l.map((z, k) => `<button class="pill ${k === i ? 'blue' : ''}" data-act="nuCtx" data-i="${k}">${esc(z.n)}</button>`).join('')}</div>` : ''}
      ${ver.map(m => `<div class="stack" style="gap:6px"><span class="eyebrow">${esc(m.ing || 'Comida')}${(!c || !mios.length) && m.ctx ? ' · ' + esc(m.ctx) : ''}</span>${m.ops.length > 1 ? '<span class="small muted">Elige una opción</span>' : ''}${m.ops.map(p => `<details class="nu-op"><summary><b>${esc(p.n || 'Opción')}</b></summary><ul class="small">${p.ingr.map(g => `<li>${esc(g.n)}${g.q ? ` · <b>${esc(g.q)}</b>` : ''}</li>`).join('')}</ul>${p.prep ? `<p class="small muted">${esc(p.prep)}</p>` : ''}</details>`).join('')}</div>`).join('')}</div></section>`;
  }
  function vSup(x) {
    const l = x.datos.sup || [];
    return `<section class="section"><div class="stack" style="gap:10px">${l.map(s => `<div class="card stack nu-sup" style="gap:4px"><div class="row"><b class="grow">💊 ${esc(s.n)}</b><span class="pill gold">${esc([s.dosis, s.frec].filter(Boolean).join(' · '))}</span></div>${s.mom ? `<div class="small">🕒 ${esc(s.mom)}</div>` : ''}${s.obj ? `<div class="small muted">${esc(s.obj)}</div>` : ''}${s.dur || s.rev ? `<div class="small muted">${esc([s.dur, s.rev && 'Revisar: ' + s.rev].filter(Boolean).join(' · '))}</div>` : ''}</div>`).join('') || '<div class="card small muted">Sin suplementos indicados.</div>'}
      ${x.datos.hidratacion ? `<div class="card small"><b>💧 Hidratación</b><br>${esc(x.datos.hidratacion)}</div>` : ''}<p class="small muted">Si notas cualquier molestia, deja de tomarlo y escríbele a Jesús. Si olvidas una toma, no la dupliques.</p></div></section>`;
  }
  /* ---------- Registro de 7 días: foto rápida (alumno) + vista semanal y conclusiones (coach) ----------
     El alumno sube la foto con hora, nº de ingesta y observación (columnas hora y n_ingesta del Bloque 77;
     sin ese bloque se guardan en momento «Ingesta N» y al principio de la nota).
     Las observaciones del coach por foto y sus conclusiones son SOLO suyas (fila privada «inc-registro7»)
     hasta que publique el apartado «registro7». Nada de esto lo genera la IA. */
  const horaDe = x => x.hora ? String(x.hora).slice(0, 5) : (/^(\d{1,2}:\d{2})\s·/.exec(x.nota || '') || [])[1] || (x.created_at ? new Date(x.created_at).toTimeString().slice(0, 5) : '');
  const ingDe = x => x.n_ingesta || +(/^Ingesta (\d+)/.exec(x.momento || '') || [])[1] || null;
  const notaLimpia = x => String(x.nota || '').replace(/^\d{1,2}:\d{2}\s·\s?/, '');
  function formFoto7() {
    const n = S.d?.nutri; if (!n) return;
    const dias = ventana(), dia0 = dias.includes(S.nDia) ? S.nDia : hoyISO(), ahora = new Date().toTimeString().slice(0, 5);
    const sig = d => (n.comidas.filter(x => x.fecha === d).map(ingDe).filter(Boolean).reduce((a, b) => Math.max(a, b), 0) || 0) + 1;
    const st = { files: [], ing: Math.min(8, sig(dia0)) };
    abrirSheet(`<form class="stack" id="f-f7"><h2>📷 Subir una comida</h2><p class="small muted" style="margin-top:-8px">Foto de todo lo que comes o bebes, tal cual, sin cambiar nada. Jesús lo revisará personalmente.</p>
      <label class="btn full" id="f7-fl"><input type="file" id="f7-f" accept="image/*" multiple hidden>📷 Hacer o elegir foto</label><div id="f7-prev" class="nu-foto"></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label class="f">Día<select id="f7-d">${dias.slice().reverse().map(d => `<option value="${d}" ${d === dia0 ? 'selected' : ''}>${d === hoyISO() ? 'Hoy' : d === sumaDias(hoyISO(), -1) ? 'Ayer' : esc(fLarga(d))}</option>`).join('')}</select></label><label class="f">Hora<input type="time" id="f7-h" value="${ahora}"></label></div>
      <div class="stack" style="gap:6px"><span class="small"><b>¿Qué ingesta del día es?</b></span><div class="choice f7-ing" role="group">${[1, 2, 3, 4, 5, 6, 7, 8].map(i => `<button type="button" data-ing="${i}" aria-pressed="${i === st.ing}">${i}ª</button>`).join('')}</div></div>
      <label class="f"><span>Observación <span class="muted">(opcional)</span></span><textarea id="f7-o" rows="3" placeholder="Si en la foto no se ve bien: qué es, cantidades, salsas, aceite, bebida, dónde comiste…"></textarea></label>
      <p class="err" id="f7-err"></p><button class="btn full" id="f7-b">Guardar</button></form>`);
    const form = $('#f-f7');
    const pinta = () => { $('#f7-prev').innerHTML = st.files.map((f, k) => `<span style="position:relative;display:inline-block;margin:0 6px 6px 0"><img src="${esc(URL.createObjectURL(f))}" alt="" style="max-width:110px;max-height:110px;border-radius:10px"><button type="button" data-qf="${k}" class="pill" style="position:absolute;top:2px;right:2px">✕</button></span>`).join(''); $('#f7-fl').lastChild.textContent = st.files.length ? '📷 Añadir otra foto' : '📷 Hacer o elegir foto'; };
    $('#f7-f').addEventListener('change', e => { st.files.push(...e.target.files); e.target.value = ''; pinta(); });
    $('#f7-d').addEventListener('change', e => { st.ing = Math.min(8, sig(e.target.value)); form.querySelectorAll('[data-ing]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.ing === st.ing)); });
    form.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.ing) { st.ing = +b.dataset.ing; form.querySelectorAll('[data-ing]').forEach(z => z.setAttribute('aria-pressed', z === b)); } if (b.dataset.qf != null) { st.files.splice(+b.dataset.qf, 1); pinta(); } });
    form.addEventListener('submit', async e => {
      e.preventDefault(); const obs = $('#f7-o').value.trim(), dia = $('#f7-d').value, hora = $('#f7-h').value || null;
      if (!st.files.length && !obs) { $('#f7-err').textContent = 'Añade una foto (o escribe qué has comido).'; return; }
      const btn = $('#f7-b'); btn.disabled = true; btn.textContent = 'Subiendo…';
      try {
        const rutas = [];
        for (const fl of st.files) { const blob = await reducirImagen(fl, 1280), ruta = `${S.user.id}/menu/${dia}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}.jpg`; const up = await sb.storage.from('comidas').upload(ruta, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error; rutas.push(ruta); }
        const base = { alumno_id: S.user.id, fecha: dia, momento: 'Ingesta ' + st.ing, alimentos: [], foto: rutas.join(';') || null, nota: obs || null, compartido: false };
        let r = await sb.from('comidas_registro').insert({ ...base, hora, n_ingesta: st.ing }).select().single();
        if (r.error && /hora|n_ingesta|column/i.test(r.error.message || '')) r = await sb.from('comidas_registro').insert({ ...base, nota: (hora ? hora + ' · ' : '') + (obs || '') || null }).select().single();
        if (r.error) throw r.error;
        n.comidas = [...n.comidas, r.data]; if (rutas.length) await pedirFotos(rutas); if (S.d?.servicio?.foco?.tipo === 'foto_comida' && typeof marcarFoco === 'function') await marcarFoco(true, dia);   /* foco «foto de comida al día»: el día queda cumplido con foto o con lo que escriba (la foto no es obligatoria) */ 
        S.nDia = dia; cerrarSheet(); toast('¡Subida! Gracias'); render();
      } catch (err) { console.error(err); btn.disabled = false; btn.textContent = 'Guardar'; $('#f7-err').textContent = 'No se ha podido subir' + (err?.message && !/fetch|network/i.test(err.message) ? ` (${err.message.slice(0, 100)})` : '. Revisa la conexión.'); }
    });
  }
  /* ---------- Caso de un vistazo y fotos por revisar (fase 4, 29 dic) ----------
     Las fotos se revisan juntas, por alumno y período, y se cierran con una sola nota (acierto, ajuste, siguiente acción) que queda en su
     historial: fila privada «inc-fotos» de planificacion (visible: false), sin tabla nueva. Lo que no se sabe se dice, no se suspende. */
  const CL_FOTOS = 'inc-fotos';
  const revFotos = aid => (S.ficha?.id === aid && S.ficha.plan ? S.ficha.plan : S.c?.planNutri?.[aid] || []).find(x => x.clave === CL_FOTOS)?.datos?.rev || [];
  const filasFotos = aid => S.ficha?.id === aid && S.ficha.comidas ? S.ficha.comidas : (S.c?.fotosNu || []).filter(x => x.alumno_id === aid);
  /* Espera respuesta: la compartió contigo o te pregunta algo, y aún no la has contestado ni marcado como vista */
  const esPregunta = x => !x.coach_nota && !x.coach_estado && (!!x.compartido || /\?/.test(x.nota || ''));
  const ordFoto = (a, b) => a.fecha.localeCompare(b.fecha) || (+a.id - +b.id);
  function fotosPend(aid, filas) {
    const ult = Math.max(0, ...revFotos(aid).map(r => +r.hasta_id || 0)), d0 = sumaDias(hoyISO(), -DIAS_FOTOS);
    const l = (filas || filasFotos(aid)).filter(x => fotosDe(x).length && x.fecha >= d0).sort(ordFoto), preg = l.filter(esPregunta), info = l.filter(x => !esPregunta(x) && !x.coach_nota && +x.id > ult);
    return { preg, info, n: preg.length + info.length };
  }
  const rangoF = l => { const a = l[0].fecha, b = l[l.length - 1].fecha; return a === b ? `del ${fCorta(a)}` : `del ${fCorta(a)} al ${fCorta(b)}`; };
  const nFotos = l => l.reduce((t, x) => t + fotosDe(x).length, 0);
  /* Foco de alimentación visto por el coach: vigente, por empezar, vencido o ninguno (nunca se inventa) */
  function focoCoach(srv) {
    const L = typeof NuBloques !== 'undefined' ? NuBloques.de(srv) : [], hoy = hoyISO(), p = prioridad({ servicio: srv }), f = srv?.foco;
    if (p?.de === 'bloque') { const u = L[L.length - 1], v = hoy > u.fin; return { k: v ? 'vencido' : 'vigente', t: p.t, x: p.x, cuando: v ? `Terminó el ${fCorta(u.fin)} y no has puesto el siguiente` : p.cuando, bloque: true }; }
    if (p) return { k: 'vigente', t: p.t, x: '', cuando: p.cuando };
    if (L.length && L[0].ini > hoy) return { k: 'futuro', t: L[0].t, x: L[0].d || '', cuando: `Empieza el ${fCorta(L[0].ini)}`, bloque: true };
    if (f?.tipo && !focoVigente(srv) && (['alimentacion', 'foto_comida'].includes(f.tipo) || (f.texto && RE_ALI.test(norm(f.texto))))) return { k: 'vencido', t: Foco.titulo(f), x: '', cuando: +f.dias ? `Terminó el ${fCorta(sumaDias(f.desde || hoy, +f.dias - 1))}` : `Puesto el ${fCorta(f.desde || hoy)}, sin fecha de fin` };
    return { k: 'ninguno' };
  }
  function vCaso(f, a) {
    const srv = srvDe(a.id) || f.srv, hoy = hoyISO(), d0 = sumaDias(hoy, -13), F = focoCoach(srv), P = fotosPend(a.id), revs = revFotos(a.id);
    const com = (f.comidas || []).filter(x => x.fecha >= d0 && x.fecha <= hoy), reg = (S.c?.diario || []).filter(r => r.alumno_id === a.id && r.fecha >= d0 && r.fecha <= hoy);
    const dias = new Set([...com.map(x => x.fecha), ...reg.filter(r => r.ingestas != null || (r.fotos || []).length || NuBloques.val(r) != null).map(r => r.fecha)]).size, nf = nFotos(com);
    const chks = (S.c?.checkins || []).filter(k => k.alumno_id === a.id).sort((x, y) => y.semana_inicio.localeCompare(x.semana_inicio)), k0 = chks[0];
    const med = (f.med || []).slice().sort((x, y) => x.fecha.localeCompare(y.fecha)), m0 = med[0], m1 = med[med.length - 1];
    /* Último obstáculo, con sus palabras */
    const obs = [...chks.filter(k => k.dificultades).map(k => ({ f: k.semana_inicio, t: k.dificultades, src: `check-in de la semana del ${fCorta(k.semana_inicio)}` })),
      ...(S.c?.consultas || []).filter(c => c.alumno_id === a.id && c.tema === 'bloqueo' && c.texto).map(c => ({ f: String(c.creado_at).slice(0, 10), t: c.texto, src: `te lo escribió el ${fCorta(String(c.creado_at).slice(0, 10))}` }))].sort((x, y) => y.f.localeCompare(x.f))[0];
    /* Tu última decisión: revisión de fotos, devolución semanal o revisión mensual, la más reciente */
    const dec = [...revs.map(r => ({ f: r.f, t: r.ajuste || r.accion, src: `revisión de fotos del ${fCorta(r.f)}` })), ...(f.devoluciones || []).map(d => ({ f: sumaDias(d.semana_inicio, 6), t: d.ajuste || d.prioridad, src: `devolución de la semana del ${fCorta(d.semana_inicio)}` })),
      ...(S.c?.revisiones || []).filter(r => r.alumno_id === a.id && r.estado !== 'borrador').map(r => ({ f: r.fecha, t: r.cambia || r.prioridad, src: `revisión mensual del ${fCorta(r.fecha)}` }))].filter(x => x.t).sort((x, y) => String(y.f).localeCompare(String(x.f)))[0];
    const cita = citaRev(a.id), ctl = cita ? null : (() => { try { return controlesMensuales(srv, sumaDias(hoy, 70)).find(c => c.fecha >= hoy); } catch (e) { return null; } })();
    const falta = [dias < 14 && (dias ? `Cómo comió ${14 - dias} de los últimos 14 días` : 'Cómo ha comido estos 14 días'), (!k0 || k0.semana_inicio < sumaDias(lunesDe(hoy), -7)) && 'Cómo vivió la semana pasada: no hay check-in', !m1 ? 'Su punto de partida: no hay mediciones' : m1.fecha < sumaDias(hoy, -35) && `Su evolución desde el ${fCorta(m1.fecha)}: es su última medición`].filter(Boolean);
    const dl = (k, u, n) => m0 && m1 !== m0 && m0[k] != null && m1[k] != null ? `${n} ${m1[k] - m0[k] > 0 ? '+' : ''}${fmtNum(Math.round((m1[k] - m0[k]) * 10) / 10)}${u}` : '', evo = [dl('peso', ' kg', 'Peso'), dl('grasa_pct', ' puntos', 'grasa')].filter(Boolean), obj = objetivoDe(f.ruta);
    const fila = (t, v, s) => `<div class="nc-f"><span class="nc-l">${t}</span><div class="nc-v">${v}${s ? `<small>${s}</small>` : ''}</div></div>`, nada = t => `<span class="muted">${t}</span>`;
    const PILL = { vigente: ['ok', 'Vigente'], futuro: ['blue', 'Por empezar'], vencido: ['warn', 'Vencido'], ninguno: ['warn', 'Sin foco'] }[F.k];
    const mini = [...P.preg, ...P.info].flatMap(fotosDe).slice(0, 5).map(fotoUrl).filter(Boolean);
    return `<section class="section" id="nu-caso"><div class="card nc">
      <div class="nc-foco"><div class="row" style="gap:8px"><span class="eyebrow grow">Su foco de alimentación</span><span class="pill ${PILL[0]}">${PILL[1]}</span></div>
        ${F.k === 'ninguno' ? '<h2>No tiene un foco de alimentación</h2><p>Ahora no ve ninguna tarea concreta de comida. Decide tú cuál.</p>' : `<h2>${esc(F.t)}</h2>${F.x ? `<p>${esc(F.x)}</p>` : ''}<span class="small muted">${esc(F.cuando)}</span>`}
        ${F.k === 'ninguno' || F.k === 'vencido' ? `<button class="btn sm" data-act="nbEd" data-i="-1">${F.k === 'ninguno' ? 'Decidir su foco' : 'Poner el siguiente'}</button>` : ''}</div>
      ${P.n ? `<button class="nc-fot" data-act="nuFotos">${mini.length ? `<span class="nc-min">${mini.map(u => `<img src="${esc(u)}" alt="">`).join('')}</span>` : ''}<span class="grow"><b>${P.info.length ? `${nFotos(P.info)} ${nFotos(P.info) === 1 ? 'foto' : 'fotos'} por revisar${P.info.length > 1 ? ' juntas' : ''}` : 'Fotos con pregunta'}</b><small>${esc(rangoF([...P.info, ...P.preg].sort(ordFoto)))}${P.preg.length ? ` · <b>${P.preg.length} ${P.preg.length === 1 ? 'espera' : 'esperan'} respuesta</b>` : ''}</small></span><span aria-hidden="true">›</span></button>` : ''}
      ${fila('Qué hay', dias ? `<b>${dias} de 14 días</b> con información${nf ? ` · ${nf} ${nf === 1 ? 'foto' : 'fotos'}` : ''}` : nada('Nada apuntado en 14 días'), k0 ? `Último check-in: semana del ${esc(fCorta(k0.semana_inicio))}` : 'Sin check-ins')}
      ${falta.length ? fila('No sabemos', falta.map(esc).join('<br>'), 'Falta información; no cuenta como incumplimiento') : ''}
      ${fila('Su obstáculo', obs ? `«${esc(String(obs.t).slice(0, 180))}${String(obs.t).length > 180 ? '…' : ''}»` : nada('No ha contado ninguno'), obs ? esc(obs.src) : '')}
      ${fila('Tu decisión', dec ? esc(String(dec.t).slice(0, 180)) : nada('Ninguna escrita todavía'), dec ? esc(dec.src) : '')}
      ${fila('Evolución', evo.length ? esc(evo.join(' · ')) : nada(m1 ? 'Solo hay una medición' : 'Sin mediciones'), [evo.length ? `Desde el ${esc(fCorta(m0.fecha))}` : '', obj ? `Objetivo: ${esc(obj.slice(0, 110))}` : 'Sin objetivo escrito'].filter(Boolean).join(' · '))}
      ${fila('Próxima revisión', cita ? `<b>${esc(fLarga(cita.fecha))}</b>${cita.hora ? ' · ' + esc(hhmm(cita.hora)) : ''}` : ctl ? `<b>${esc(fLarga(ctl.fecha))}</b>` : nada('Sin fecha'), cita ? 'Reservada' : ctl ? 'Le toca la mensual; sin cita reservada' : '')}
    </div>${vHistFotos(revs)}</section>`;
  }
  const LIN_REV = r => [['✅', 'Acierto', r.acierto], ['🔧', 'Ajuste', r.ajuste], ['➡️', 'Siguiente acción', r.accion]].filter(x => x[2]);
  const vHistFotos = revs => !revs.length ? '' : `<details class="card nc-h"><summary><b>Revisiones de fotos</b> <span class="muted small">· ${revs.length} · última el ${esc(fCorta(revs[0].f))}</span></summary>${revs.map(r => `<div class="nc-r"><span class="small muted">${esc(fLarga(r.f))} · ${r.n} ${r.n === 1 ? 'foto' : 'fotos'}, ${esc(rangoF([{ fecha: r.desde }, { fecha: r.hasta }]))}${r.enviado ? ' · enviada a su chat' : ''}</span>${LIN_REV(r).map(([i, t, v]) => `<div class="small">${i} <b>${t}:</b> ${esc(v)}</div>`).join('')}</div>`).join('')}</details>`;
  /* Revisión en conjunto: primero lo que espera respuesta; el resto, por días; una sola nota al final */
  async function formFotos() {
    const f = S.ficha, a = S.c.perfiles.find(p => p.id === f?.id); if (!a) return;
    if (!f.comidas) await cargarFicha(f); if (f.plan === undefined) await cargarPlanificacion(f);
    const P = fotosPend(a.id), nom = (a.nombre || '').split(' ')[0]; if (!P.n) return toast('No hay fotos por revisar');
    await pedirFotos([...P.preg, ...P.info].flatMap(fotosDe));
    const mm = x => x.plato || x.momento || 'Comida', nota = x => notaLimpia(x) || '';
    const foto = x => fotosDe(x).map(r => { const u = fotoUrl(r); return `<button type="button" class="nf-t" data-nf="${u ? esc(u) : ''}" aria-label="Ampliar: ${esc(mm(x))}">${u ? `<img src="${esc(u)}" alt="" loading="lazy">` : '<span class="small muted">Sin foto</span>'}<span class="nf-m">${esc(mm(x))}</span></button>`; }).join('');
    const porDia = [...new Set(P.info.map(x => x.fecha))];
    abrirSheet(`<form class="stack nf" id="f-nf"><div><span class="eyebrow">${esc(a.nombre)}</span><h2 style="margin:4px 0 0">Sus comidas ${esc(rangoF([...P.info, ...P.preg].sort(ordFoto)))}</h2></div>
      ${P.preg.length ? `<div class="nf-q"><b>Esperan tu respuesta · ${P.preg.length}</b>${P.preg.map(x => `<div class="nf-p"><div class="nf-g uno">${foto(x)}</div><div class="grow"><div class="small">${nota(x) ? `«${esc(nota(x))}»` : 'Ha compartido este plato contigo'}</div><small class="muted">${esc(fCorta(x.fecha))}</small><div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><button type="button" class="btn sm" data-act="nuNota" data-id="${x.id}">Responder</button><button type="button" class="btn sm ghost" data-nv="${x.id}">Vista</button></div></div></div>`).join('')}</div>` : ''}
      ${P.info.length ? `<div class="stack" style="gap:16px"><p class="small muted" style="margin:0">${nFotos(P.info)} ${nFotos(P.info) === 1 ? 'foto informativa' : 'fotos informativas'} en ${porDia.length} ${porDia.length === 1 ? 'día' : 'días'}. No hace falta contestar una por una. Toca una para ampliarla.</p>
        ${porDia.map(d => { const l = P.info.filter(x => x.fecha === d), n = l.filter(nota); return `<div class="nf-d"><b class="small">${esc(fLarga(d))}</b><div class="nf-g">${l.map(foto).join('')}</div>${n.map(x => `<div class="small"><span class="muted">${esc(mm(x))}:</span> ${esc(nota(x))}</div>`).join('')}</div>`; }).join('')}</div>
      <div class="nf-n"><b>Tu nota para todo el conjunto</b>
        <label class="f">Acierto<textarea data-nk="acierto" rows="2" placeholder="Qué está funcionando"></textarea></label><label class="f">Ajuste<textarea data-nk="ajuste" rows="2" placeholder="Qué cambiarías"></textarea></label><label class="f">Siguiente acción<textarea data-nk="accion" rows="2" placeholder="Qué hace ${esc(nom)} hasta la próxima revisión"></textarea></label>
        <p class="err" id="nf-err"></p><button class="btn full" type="submit" value="enviar">Cerrar y enviársela por el chat</button><button class="btn ghost full" type="submit" value="guardar">Cerrar sin enviar (solo la veo yo)</button></div>` : ''}</form>`);
    if (Lado.vale()) $('#sheet-in').classList.add('ancho');   /* las fotos a la izquierda y tu nota a la derecha, a la vez */
    const fm = $('#f-nf');
    /* Si sales a responder una pregunta, lo que llevas escrito te espera al volver */
    fm.querySelectorAll('[data-nk]').forEach(t => { t.value = f.nfBorr?.[t.dataset.nk] || ''; t.addEventListener('input', () => { (f.nfBorr ||= {})[t.dataset.nk] = t.value; }); });
    fm.addEventListener('click', async e => {
      const t = e.target.closest('[data-nf]'), v = e.target.closest('[data-nv]');
      if (t) { const c = t.closest('.nf-d,.nf-p'), ya = c.querySelector('.nf-big'), mismo = ya?.dataset.u === t.dataset.nf; ya?.remove(); if (!mismo && t.dataset.nf) t.closest('.nf-g').insertAdjacentHTML('afterend', `<img class="nf-big" data-u="${esc(t.dataset.nf)}" src="${esc(t.dataset.nf)}" alt="Foto ampliada">`); }
      if (e.target.matches('.nf-big')) e.target.remove();
      if (v) { v.disabled = true; await estado(+v.dataset.nv, 'visto'); Compromisos.invalidar(); if (f.comidas.find(x => x.id === +v.dataset.nv)?.coach_estado) v.closest('.nf-p').remove(); else v.disabled = false; }
    });
    fm.addEventListener('submit', async e => {
      e.preventDefault(); const env = e.submitter?.value === 'enviar', r = {}, bts = fm.querySelectorAll('[type=submit]'); fm.querySelectorAll('[data-nk]').forEach(t => { r[t.dataset.nk] = t.value.trim(); });
      if (!r.acierto && !r.ajuste && !r.accion) return $('#nf-err').textContent = 'Escribe al menos una de las tres.';
      bts.forEach(x => { x.disabled = true; });
      const rev = { f: hoyISO(), desde: P.info[0].fecha, hasta: P.info[P.info.length - 1].fecha, n: nFotos(P.info), hasta_id: Math.max(...P.info.map(x => +x.id)), ...r };
      try { await guardarRevFotos(f, d => { d.rev = [rev, ...(d.rev || [])].slice(0, 60); }); } catch (err) { bts.forEach(x => { x.disabled = false; }); return fallo(err, 'No se ha podido guardar la revisión. Inténtalo de nuevo.'); }
      f.nfBorr = null; let ok = false;
      if (env) { try { await Consultas.mensajeJesus(a.id, [`He revisado tus comidas ${rangoF(P.info)}.`, ...LIN_REV(r).map(([i, t, v]) => `${i} ${t}: ${v}`)].join('\n')); ok = true; await guardarRevFotos(f, d => { if (d.rev?.[0]) d.rev[0].enviado = true; }); } catch (err) { console.warn(err); } }
      cerrarSheet(); toast(!env ? 'Revisión cerrada' : ok ? 'Revisión cerrada y enviada a su chat' : 'Revisión guardada, pero no se ha enviado al chat'); render();
    });
  }
  async function guardarRevFotos(f, cambia) {
    await cargarPlanificacion(f); if (f.planErr) throw new Error(f.planErr);
    const x = f.plan.find(z => z.clave === CL_FOTOS), d = JSON.parse(JSON.stringify(x?.datos || {})); cambia(d);
    const q = x?.id ? await sb.from('planificacion').update({ datos: d, actualizado_at: new Date().toISOString() }).eq('id', x.id) : await sb.from('planificacion').insert({ alumno_id: f.id, seccion: 'alimentacion', clave: CL_FOTOS, titulo: 'Revisiones de fotos', datos: d, imagenes: [], orden: 92, visible: false });
    if (q.error) throw q.error; await cargarPlanificacion(f); if (S.c) { (S.c.planNutri ||= {})[f.id] = f.plan.filter(z => z.seccion === 'alimentacion'); Compromisos.invalidar(); }
  }
  /* Lo que la cola del coach necesita de su alimentación: preguntas, un solo asunto de fotos por período y el foco que falta */
  function asuntosNutri(aid, srv) {
    if (!srv?.modulo_nutricion) return []; const out = [], P = fotosPend(aid), F = focoCoach(srv);
    if (P.preg.length) out.push({ id: `fduda:${aid}:${P.preg[0].id}`, tipo: 'fduda', aid, t: 'alimentacion', vence: sumaDias(P.preg[0].fecha, 2), titulo: `${P.preg.length} ${P.preg.length === 1 ? 'comida espera' : 'comidas esperan'} tu respuesta`, m: notaLimpia(P.preg[0]) ? `«${notaLimpia(P.preg[0]).slice(0, 90)}»` : '', ev: `Desde el ${fCorta(P.preg[0].fecha)}` });
    if (P.info.length) out.push({ id: `fotos:${aid}:${P.info[0].id}`, tipo: 'fotos', aid, t: 'alimentacion', vence: sumaDias(P.info[0].fecha, 7), titulo: `${nFotos(P.info)} ${nFotos(P.info) === 1 ? 'foto' : 'fotos'} de comida por revisar`, m: 'Se revisan juntas, con una sola nota', ev: rangoF(P.info).replace(/^d/, 'D') });
    if (mide(faseCoach(aid)) && (F.k === 'ninguno' || F.k === 'vencido' && !F.bloque)) out.push({ id: `nblq:${aid}:${F.k}`, tipo: 'nblq', aid, t: 'alimentacion', vence: null, titulo: F.k === 'ninguno' ? 'No tiene foco de alimentación' : `Foco vencido: «${F.t}»`, m: '' });
    return out;
  }
  /* ---------- Pestaña Nutrición del coach (Jesús, 17 dic · modelo A) ----------
     Una columna en su orden de uso: 1) su metabolismo, sus contextos y cómo ha organizado la semana; 2) sus 14 días (plegado: cada
     entrada es un botón); 3) su foco de alimentación por bloques de semanas (el bloque en curso es lo que mide su anillo); 4) accesos. */
  function vTabCoach(f, a) {
    if (f.plan === undefined) { if (!f._nPlan) { f._nPlan = 1; cargarPlanificacion(f).then(() => { if (S.ficha === f) render(); }).catch(e => console.warn(e)); } return '<div class="card small muted">Cargando su nutrición…</div>'; }
    const n = { plan: (f.plan || []).filter(x => x.seccion === 'alimentacion'), url: f.planImg || {}, comidas: f.comidas || [] }, nom = (a?.nombre || '').split(' ')[0] || 'tu alumno';
    const fz = faseCoach(a.id), r = resumenInc(n.plan), en14 = fz === 'recogida' || (!!r.inicio && diaInc(r) <= 14) || (Lado.vale() && r.items?.reunion?.estado !== 'validado');   /* en pantalla ancha, a la vista hasta que hagáis la reunión */
    return `<div class="nt">${vCaso(f, a)}${vMetabCoach(n, f, a)}${vIncCoach(f, a, { plegado: true, abierto: en14 })}${vBloquesCoach(f, a)}
      <section class="section"><div class="nt-links"><button class="btn ghost" data-act="fichaSub" data-s="plan">📑 Su plan de alimentación · editar</button><button class="btn ghost" data-act="fichaSub" data-s="alimentacion">📊 Todo su seguimiento ›</button></div><button class="linkbtn small" data-act="nuPrev" style="margin-top:8px">👁 Ver su Nutrición tal como la ve ${esc(nom)}</button></section></div>`;
  }
  function vMetabCoach(n, f, a) {
    const x = docDe(n, 'contextos'), m = x?.datos?.met || {}, cx = ctxDe(n).filter(c => +c.kcal), r = v => fmtNum(Math.round(v), 0), col = i => CTX_COL[i % CTX_COL.length];
    const tot = (+m.bmr || 0) + (+m.neat || 0) + (+m.ejer || 0), def = +m.def || 0, exc = m.exc == null ? 15 : +m.exc, obj = tot * (1 - def / 100);
    const cabS = `<div class="section-head"><h2>Su metabolismo y contextos</h2>${x ? '<button class="btn sm ghost" data-act="editarApartado" data-sec="alimentacion" data-k="contextos">🧮 Calculadora de macros</button>' : ''}</div>`;
    if (!tot && !cx.length) return `<section class="section">${cabS}<div class="card stack" style="gap:8px"><p class="small muted" style="margin:0">Aún no tiene metabolismo ni contextos. Calcula aquí su gasto, su objetivo y los macros de cada tipo de día.</p><div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn sm" data-act="editarApartado" data-sec="alimentacion" data-k="contextos">🧮 Calculadora de macros</button><button class="btn sm ghost" data-act="nuImportar">📥 Importar desde ChatGPT</button></div></div></section>`;
    let h = '';
    if (tot) { const seg = [['Basal', +m.bmr || 0, '#3B7BD8'], ['NEAT', +m.neat || 0, '#3F8A3F'], ['Ejercicio', +m.ejer || 0, '#C98A2E']].filter(z => z[1] > 0);
      h += `<div class="card stack nt-met"><div class="row" style="align-items:flex-end;gap:12px;flex-wrap:wrap"><div class="grow"><span class="eyebrow">Su objetivo</span><div class="nu-gasto"><b class="num">${r(obj)}</b><small>kcal/día de media</small></div></div>
        <div class="nt-mini"><span>Gasto <b class="num">${r(tot)}</b></span><span>${def > 0 ? 'Déficit' : def < 0 ? 'Superávit' : 'Balance'} <b class="num">${def > 0 ? '−' + fmtNum(def, 1) : def < 0 ? '+' + fmtNum(-def, 1) : '0'} %</b></span><span>Flexibles <b class="num">${fmtNum(exc, 0)} %</b></span></div></div>
        <div class="nu-bar" role="img" aria-label="Gasto: ${seg.map(z => z[0] + ' ' + r(z[1])).join(', ')}">${seg.map(z => `<i style="flex:${z[1]};background:${z[2]}"></i>`).join('')}</div>
        <div class="nu-leg">${seg.map(z => `<span><i style="background:${z[2]}"></i>${z[0]} <b class="num">${r(z[1])}</b></span>`).join('')}</div></div>`; }
    if (cx.length) {
      const L0 = lunesDe(hoyISO()), hoy = hoyISO(), org = l => (f.org || []).find(z => z.semana_inicio === l)?.datos || null, diaR = d => (S.c?.diario || []).find(z => z.alumno_id === a.id && z.fecha === d);
      const kmax = Math.max(...cx.map(c => +c.kcal)), idx = nm => cx.findIndex(c => c.n === nm);
      /* Cada día con el tipo de día que eligió en su semana; si lo cambió ese mismo día en «Marca tu día», manda lo que marcó */
      const semana = (l, tit) => { const o = org(l), dd = [...Array(7)].map((_, k) => { const f0 = sumaDias(l, k), real = f0 <= hoy ? diaR(f0)?.contexto : null, nm = real || o?.ctx?.[k] || ''; return { f0, k, nm, real: !!real, i: (o?.exceso || []).includes(k) && !(f.srv?.modulo_futbol && (S.c?.partidos || []).some(p => p.alumno_id === a.id && p.fecha === f0)) ? ctxMenos(cx) : idx(nm), exc: (o?.exceso || []).includes(k), com: o?.excM?.[k] || '', ent: (o?.entreno || []).includes(k) }; });
        if (!dd.some(z => z.nm || z.exc)) return { n: 0, h: `<div class="nt-sem"><span class="small muted">${tit} · sin organizar todavía</span></div>` };
        const con = dd.filter(z => z.i >= 0), med = con.length ? con.reduce((t, z) => t + +cx[z.i].kcal, 0) / con.length : null;
        return { n: con.length, h: `<div class="nt-sem"><div class="row small" style="justify-content:space-between;gap:8px"><span class="muted">${tit}</span>${med ? `<span>≈ <b class="num">${r(med)}</b> kcal/día${tot ? ` <span class="muted">· objetivo ${r(obj)}</span>` : ''}</span>` : ''}</div><div class="nt-dias">${dd.map(z => `<div class="${z.f0 === hoy ? 'hoy' : ''}"><small>${'LMXJVSD'[z.k]}</small><span title="${z.exc ? `Exceso${z.com ? ' en ' + esc(z.com.toLowerCase()) : ''}: cuenta como ${esc(cx[z.i]?.n || '')}. Su día: ` : ''}${esc(z.nm || 'Sin decidir')}${z.real ? ' (lo marcó ese día)' : ''}" style="${z.i >= 0 ? `background:${col(z.i)};color:#fff` : ''}">${z.exc ? '🍷' : z.ent ? '🏋️' : z.i >= 0 ? esc(z.nm.slice(0, 2)) : '·'}</span></div>`).join('')}</div></div>` }; };
      const s0 = semana(L0, 'Esta semana'), s1 = semana(sumaDias(L0, 7), 'La semana que viene');
      h += `<div class="card stack nt-ctx"><span class="eyebrow">Sus contextos y cómo ha organizado su semana</span>${s0.h}${s1.n ? s1.h : ''}
        <div class="nt-cl">${cx.map((c, i) => `<div class="nt-cx" style="--cc:${col(i)}"><i></i><b class="grow">${esc(c.n)}</b><span class="nt-cxb"><i style="width:${Math.max(8, +c.kcal / kmax * 100)}%"></i></span><b class="num">${r(+c.kcal)}</b><small class="muted num">${r(+c.p || 0)}P·${r(+c.c || 0)}H·${r(+c.g || 0)}G</small></div>`).join('')}</div>
        <span class="small muted" style="font-size:11px">Color = su tipo de día · 🏋️ entreno · 🍷 exceso: sustituye a una comida y el día cuenta como el de menos calorías</span></div>`;
    }
    return `<section class="section">${cabS}${h}</section>`;
  }
  /* Su foco de alimentación por bloques de semanas: línea de tiempo + lista. Tocar un bloque lo edita */
  function vBloquesCoach(f, a) {
    const srv = srvDe(a.id) || f.srv; if (!srv?.modulo_nutricion) return '';
    const L = NuBloques.de(srv), hoy = hoyISO(), nom = (a?.nombre || '').split(' ')[0] || 'Tu alumno';
    if (L.length && f.nbReg === undefined && !f._nbReg) { f._nbReg = 1; sb.from('registro_diario').select('fecha,temporal').eq('alumno_id', a.id).gte('fecha', L[0].ini).then(q => { f.nbReg = q.error ? [] : (q.data || []); if (S.ficha === f) render(); }); }
    const reg = f.nbReg || (S.c?.diario || []).filter(z => z.alumno_id === a.id);
    const cab = `<div class="section-head"><h2>🎯 Su foco de alimentación</h2>${L.length ? '<button class="btn sm" data-act="nbEd" data-i="-1">＋ Bloque</button>' : ''}</div>`;
    if (!L.length) return `<section class="section" id="nu-blq">${cab}<div class="card stack" style="gap:10px"><p class="small muted" style="margin:0">Planifica su alimentación en bloques de semanas, como los de entreno. Cada bloque es una sola cosa concreta (cuidar las cenas, desayuno con proteína…) y tú eliges cuánto dura. El bloque en curso es lo que mide su anillo de Alimentación: ${esc(nom)} lo marca cada día en «Marca tu día».</p><button class="btn" data-act="nbEd" data-i="-1">＋ Primer bloque</button></div></section>`;
    const ult = L[L.length - 1], sigue = hoy > ult.fin, hasta = b => b === ult && sigue ? hoy : b.fin, dur = b => Math.round((fecha(hasta(b)) - fecha(b.ini)) / 864e5) + 1;
    const E = L.map(b => ({ ...NuBloques.pct(reg, b.ini, hasta(b)), cur: b.ini <= hoy && hoy <= hasta(b), pas: hasta(b) < hoy, fut: b.ini > hoy })), niv = p => p == null ? '' : p >= 80 ? 'ok' : p >= 60 ? 'warn' : 'bad';
    const tl = `<div class="nb-tl">${L.map((b, i) => { const e = E[i]; return `<button type="button" class="nb-sg ${e.cur ? 'cur' : e.pas ? 'pas ' + niv(e.pct) : 'fut'}" style="flex:${dur(b)}" data-act="nbEd" data-i="${b.i}" title="${esc(b.t)}" aria-label="Bloque ${i + 1}: ${esc(b.t)}">${i + 1}${e.cur ? `<i style="left:${Math.min(97, (Math.round((fecha(hoy) - fecha(b.ini)) / 864e5) + .5) / dur(b) * 100)}%"></i>` : ''}</button>`; }).join('')}</div>
      <div class="nb-tlf small muted"><span>${esc(fCorta(L[0].ini))}</span><span>${sigue ? 'hoy' : esc(fCorta(ult.fin))}</span></div>`;
    const filas = L.map((b, i) => { const e = E[i], pill = e.fut ? ['', 'Próximo'] : e.cur ? ['blue', `${b === ult && sigue ? 'Sigue' : `Semana ${NuBloques.semanaDe(b)} de ${b.sem}`}${e.pct != null ? ' · ' + e.pct + ' %' : ''}`] : [niv(e.pct), e.pct != null ? `Hecho · ${e.pct} %` : 'Hecho'];
      return `<button class="line inc-l" data-act="nbEd" data-i="${b.i}" style="width:100%;text-align:left;cursor:pointer"><span class="nb-n ${e.cur ? 'cur' : e.pas ? 'pas' : ''}">${i + 1}</span><div class="grow"><b class="small">${esc(b.t)}</b><div class="small muted">${b.sem} sem · ${esc(fCorta(b.ini))} – ${esc(fCorta(b.fin))}${b.alargado ? ' (alargado)' : ''}${e.dias ? ` · ${e.ok} de ${e.dias} días` : ''}</div></div><span class="pill ${pill[0]}">${esc(pill[1])}</span></button>`; }).join('');
    const pu = E[E.length - 1].pct, aviso = sigue || ult.fin <= sumaDias(hoy, 3) ? `<div class="aprox small row" style="gap:8px;flex-wrap:wrap;align-items:center"><span class="grow">${sigue ? `<b>«${esc(ult.t)}» terminó el ${esc(fCorta(ult.fin))}</b> y sigue vigente hasta que decidas.` : `<b>«${esc(ult.t)}» termina el ${esc(fCorta(ult.fin))}</b> y no tiene otro detrás.`}${pu != null ? ` Cumple ${pu} %.` : ''}</span><button class="btn sm ghost" data-act="nbRep">↻ Repetirlo ${ult.sem} sem</button><button class="btn sm gold" data-act="nbEd" data-i="-1">＋ Siguiente</button></div>` : '';
    return `<section class="section" id="nu-blq">${cab}<div class="card stack" style="gap:10px">${tl}${aviso}<div>${filas}</div><span class="small muted" style="font-size:11px">El bloque en curso es lo que mide su anillo de Alimentación: lo marca cada día en «Marca tu día» y un día sin marcar cuenta como no cumplido. Toca un bloque para cambiarlo.</span></div></section>`;
  }
  /* Añadir o editar un bloque. i = -1: uno nuevo al final (de tu biblioteca o escrito); si el anterior ya terminó, empieza hoy */
  function nbForm(i) {
    const aid = S.ficha?.id, srv = aid && (srvDe(aid) || S.ficha.srv); if (!srv) return toast('Primero asígnale un plan');
    const l = NuBloques.lista(srv).map(z => ({ ...z })), L = NuBloques.de(srv), b = i >= 0 ? l[i] : null, ult = L[L.length - 1], hoy = hoyISO(), nom = ((S.c?.perfiles || []).find(p => p.id === aid)?.nombre || '').split(' ')[0] || 'tu alumno';
    const prev = b ? L.find(z => z.i === i - 1) : ult, enlazado = prev ? sumaDias(prev.finPlan, 1) : null;
    const iniDef = b ? (L.find(z => z.i === i)?.ini || hoy) : enlazado && enlazado >= hoy ? enlazado : hoy, st = { sem: Math.max(1, +b?.sem || 2) };
    const pinta = () => { const t = $('#nb-i')?.value, h = $('#nb-h'); if (!h) return; h.textContent = t ? `Del ${fCorta(t)} al ${fCorta(sumaDias(t, 7 * st.sem - 1))}${enlazado && t > enlazado ? ` · hasta entonces sigue «${prev.t}»` : enlazado && t < enlazado ? ` · «${prev.t}» se acorta y acaba el ${fCorta(sumaDias(t, -1))}` : ''}` : ''; };
    const bibH = () => NuBloques.biblioteca().map((z, k) => `<span class="nb-bt"><button type="button" class="pill" data-nbt="${k}">${esc(z.t)}</button>${z.mio ? `<button type="button" class="nb-bx" data-nbx="${esc(z.t)}" aria-label="Quitar «${esc(z.t)}» de tu biblioteca">✕</button>` : ''}</span>`).join('');
    abrirSheet(`<form class="stack" id="f-nb"><h2>${b ? `Bloque ${(L.findIndex(z => z.i === i) + 1) || ''} · editar` : ult ? 'Siguiente bloque de alimentación' : 'Primer bloque de alimentación'}</h2>
      ${b ? '' : `<div class="stack" style="gap:6px"><span class="small"><b>De tu biblioteca</b> · tócalo y ajústalo</span><div class="nb-bib" id="nb-bib-l">${bibH()}</div></div>`}
      <label class="f">Objetivo · lo que verá ${esc(nom)}<input id="nb-t" value="${esc(b?.t || '')}" maxlength="60" placeholder="Ej.: Cena según tus reglas"></label>
      <label class="f"><span>Qué cuenta como cumplido <span class="muted">(opcional · también lo ve)</span></span><textarea id="nb-d" rows="3" placeholder="Ej.: sin cereales, lácteos ni grasas añadidas…">${esc(b?.d || '')}</textarea></label>
      <div class="stack" style="gap:6px"><span class="small"><b>Duración</b></span><div class="choice" role="group" aria-label="Semanas" style="grid-template-columns:repeat(6,1fr)">${[1, 2, 3, 4, 6, 8].map(w => `<button type="button" data-nbs="${w}" aria-pressed="${st.sem === w}">${w} sem</button>`).join('')}</div></div>
      <label class="f">Empieza el<input type="date" id="nb-i" value="${esc(iniDef)}"></label><span class="small muted" id="nb-h"></span>
      ${b ? '' : '<label class="row small" style="gap:8px;align-items:center"><input type="checkbox" id="nb-gb"> Guardarlo también en mi biblioteca</label>'}
      <p class="err" id="nb-err"></p>
      <div class="row" style="gap:8px">${b ? '<button type="button" class="btn ghost" id="nb-q">Quitar</button>' : ''}<button class="btn grow" type="submit">${b ? 'Guardar' : 'Añadir bloque'}</button></div></form>`);
    const F = $('#f-nb'); pinta(); $('#nb-i').addEventListener('change', pinta);
    F.addEventListener('click', async e => { const x = e.target.closest('button'); if (!x) return;
      if (x.dataset.nbs) { st.sem = +x.dataset.nbs; F.querySelectorAll('[data-nbs]').forEach(z => z.setAttribute('aria-pressed', z === x)); pinta(); }
      if (x.dataset.nbt != null) { const z = NuBloques.biblioteca()[+x.dataset.nbt]; if (!z) return; $('#nb-t').value = z.t; $('#nb-d').value = z.d || ''; st.sem = [1, 2, 3, 4, 6, 8].includes(+z.sem) ? +z.sem : 2; F.querySelectorAll('[data-nbs]').forEach(y => y.setAttribute('aria-pressed', +y.dataset.nbs === st.sem)); pinta(); }
      if (x.dataset.nbx) { let mios = []; try { mios = JSON.parse(S.c?.fiscal?.nu_bib || '[]'); } catch (er) { mios = []; } try { await NuBloques.guardarBib(mios.filter(z => z.t !== x.dataset.nbx)); $('#nb-bib-l').innerHTML = bibH(); toast('Quitado de tu biblioteca'); } catch (er) { fallo(er, 'No se ha podido quitar'); } }
      if (x.id === 'nb-q') { if (!confirm(`¿Quitar «${b.t}»? Lo que marcó esos días se queda guardado.`)) return; const sig = L.find(z => z.i === i + 1); if (sig && !l[i + 1].ini) l[i + 1].ini = sig.ini;   /* los de después no se mueven */
        l.splice(i, 1); try { await NuBloques.guardar(aid, l); S.ficha.nbReg = undefined; S.ficha._nbReg = 0; cerrarSheet(); toast('Bloque quitado'); render(); } catch (er) { fallo(er, 'No se ha podido guardar'); } } });
    F.addEventListener('submit', async e => { e.preventDefault(); const t = $('#nb-t').value.trim(), d = $('#nb-d').value.trim(), ini = $('#nb-i').value;
      if (!t) return $('#nb-err').textContent = 'Escribe el objetivo del bloque (o elige uno de tu biblioteca).';
      if (!ini) return $('#nb-err').textContent = 'Elige cuándo empieza.';
      if (prev && ini <= prev.ini) return $('#nb-err').textContent = `Tiene que empezar después del ${fCorta(prev.ini)}, cuando empezó «${prev.t}».`;
      const nuevo = { id: b?.id || 'nb' + Date.now().toString(36), t, d, sem: st.sem }; if (!enlazado || ini !== enlazado) nuevo.ini = ini;   /* con fecha propia solo si no va justo detrás del anterior */
      if (b) l[i] = nuevo; else l.push(nuevo);
      const btn = F.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = 'Guardando…';
      try { await NuBloques.guardar(aid, l);
        if ($('#nb-gb')?.checked) { let mios = []; try { mios = JSON.parse(S.c?.fiscal?.nu_bib || '[]'); } catch (er) { mios = []; } await NuBloques.guardarBib([{ t, d, sem: st.sem }, ...mios.filter(z => z.t !== t)]).catch(er => toast('El bloque se ha guardado, pero no en tu biblioteca')); }
        S.ficha.nbReg = undefined; S.ficha._nbReg = 0; cerrarSheet(); toast(b ? 'Bloque guardado' : 'Bloque añadido'); render();
      } catch (er) { btn.disabled = false; btn.textContent = b ? 'Guardar' : 'Añadir bloque'; $('#nb-err').textContent = 'No se ha podido guardar' + (er?.message ? ` (${er.message.slice(0, 100)})` : ''); }
    });
  }
  async function nbRepetir() {
    const aid = S.ficha?.id, srv = aid && (srvDe(aid) || S.ficha.srv), L = NuBloques.de(srv), u = L[L.length - 1]; if (!u) return;
    const l = NuBloques.lista(srv).map(z => ({ ...z })), hoy = hoyISO(), sig = sumaDias(u.finPlan, 1);
    l.push({ id: 'nb' + Date.now().toString(36), t: u.t, d: u.d || '', sem: u.sem, ...(sig < hoy ? { ini: hoy } : {}) });
    try { await NuBloques.guardar(aid, l); S.ficha.nbReg = undefined; S.ficha._nbReg = 0; toast(`«${u.t}» · ${u.sem} semana${u.sem > 1 ? 's' : ''} más`); render(); } catch (er) { fallo(er, 'No se ha podido guardar el bloque'); }
  }
  /* Alumno: su bloque de alimentación en curso, arriba en Nutrición (lo marca en «Marca tu día») */
  function vBloqueAlumno(d) {
    const b = NuBloques.actual(d?.servicio); if (!b) return '';
    return `<section class="section"><div class="card stack nb-al"><span class="eyebrow">🎯 Tu foco de alimentación · ${b.sigue ? 'sigue este bloque' : `semana ${NuBloques.semanaDe(b)} de ${b.sem}`}</span><b class="nb-al-t">${esc(b.t)}</b>${b.d ? `<p class="small" style="margin:0">${esc(b.d)}</p>` : ''}<span class="small muted">Márcalo cada día en «Marca tu día», en Hoy.</span></div></section>`;
  }
  /* ---------- Semana 1 · «Primero te conocemos» (Jesús, 17 dic) ----------
     Una sola tarjeta con las 5 tareas de la toma de datos: fotos de todo lo que come (cámara a un toque, hora y nº de comida solos),
     su registro en calendario (igual que lo ve Jesús), cuestionario de estilo de vida, preferencias, analítica (la sube él: foto o PDF por el chat)
     y composición corporal. Al terminar: «Registros completados · avisa a Jesús para tu llamada». Se ve en su Hoy (compacta) y arriba en Nutrición. */
  function semana1(n, d) {
    if (!d?.servicio?.modulo_nutricion || !n || n.comErr) return null;
    const f = fase(d), r = resumenInc(n.plan || []), it = r.items || {}, hoy = hoyISO();
    if (f !== 'recogida' && !(r.inicio && diaInc(r) <= 14 && !['contextos', 'equivalencias', 'menus', 'contexto'].some(k => { const x = docDe(n, k); return !!x && tiene(x); }))) return null;
    const c0 = n.comidas.map(x => x.fecha).sort()[0], ini = r.inicio || (c0 && c0 >= sumaDias(hoy, -13) ? c0 : hoy), dias = [...Array(7)].map((_, i) => sumaDias(ini7(ini, n.comidas), i));
    /* 14 días para subirlo todo (Jesús, 17 dic): el registro de comidas sigue siendo de 7 */
    const diasCon = dias.filter(x => n.comidas.some(c => c.fecha === x)).length, diaR = Math.max(1, Math.floor((fecha(hoy) - fecha(ini)) / 864e5) + 1), dia = Math.min(14, diaR), quedan = Math.max(0, 14 - diaR);
    const cq = k => typeof Cuest !== 'undefined' ? Cuest.estado(k, d?.cuest) : null;
    const anal = (d.consultas || []).find(c => c.tema === 'analitica' && c.foto), medU = (d.mediciones || []).filter(m => m.fecha >= sumaDias(ini, -14)).map(m => m.fecha).sort().pop();
    const items = [
      { k: 'registro7', ic: '📷', t: 'Fotos de todo lo que comes · 7 días', ok: diasCon >= 7 || incHecho(it.registro7?.estado), sub: `${diasCon} de 7 días con registro` },
      { k: 'estilo', ic: '📝', t: 'Cuestionario de estilo de vida', ok: cq('estilo') === 'enviado' || incHecho(it.estilo?.estado), sub: cq('estilo') === 'borrador' ? 'A medias · sigue donde lo dejaste' : 'Unos 10 min · lo puedes dejar a medias', act: 'data-act="cqEstilo"', btn: cq('estilo') === 'borrador' ? 'Seguir ›' : 'Empezar ›' },
      { k: 'preferencias', ic: '🥦', t: 'Preferencias alimentarias', ok: cq('preferencias') === 'enviado' || incHecho(it.preferencias?.estado), sub: 'Toca los alimentos que no te gustan', act: 'data-act="cqPref"', btn: 'Elegir ›' },
      { k: 'analitica', ic: '🩸', t: 'Analítica de sangre y orina', ok: !!anal || incHecho(it.analitica?.estado), sub: anal ? `Enviada el ${fCorta((anal.creado_at || hoy).slice(0, 10))}` : 'Foto de cada hoja o el PDF del laboratorio', up: 'an' },
      /* Si ya hay una medición en este periodo queda marcada; siempre puede rellenarla o actualizarla él (online o presencial) */
      { k: 'composicion', ic: '📏', t: 'Composición corporal', ok: incHecho(it.composicion?.estado) || !!medU, sub: medU ? `Medida el ${fCorta(medU)} · si quieres, actualízala` : incHecho(it.composicion?.estado) ? 'Hecho · si quieres, actualízala' : 'Apunta tu peso y tus medidas', act: 'data-act="misMedidas"', btn: medU || incHecho(it.composicion?.estado) ? 'Actualizar ›' : 'Rellenar ›', siempre: true },
    ];
    const avisado = (d.consultas || []).find(c => c.tema === 'semana1');
    return { ini, dias, diasCon, dia, diaR, quedan, items, hechos: items.filter(x => x.ok).length, avisado };
  }
  function vSemana1(n, d, compacto) {
    const s = semana1(n, d); if (!s) return '';
    const hoy = hoyISO(), porDia = x => n.comidas.filter(c => c.fecha === x).length, falta = s.items.filter(x => !x.ok);
    const tira = `<div class="s1-dias">${s.dias.map(x => `<div class="${porDia(x) ? 'ok' : ''} ${x === hoy ? 'hoy' : ''}">${DIA3[fecha(x).getDay()].slice(0, 1).toUpperCase()}<span>${porDia(x) ? porDia(x) + (x < hoy ? ' ✓' : '') : x > hoy ? '' : '·'}</span></div>`).join('')}</div>`;
    const lista = s.items.filter(x => x.k !== 'registro7').map(x => `<div class="s1-it ${x.ok ? 'ok' : ''}"><span class="s1-ic">${x.ok ? '✓' : x.ic}</span><div class="grow"><b>${esc(x.t)}</b><small>${esc(x.ok ? (['analitica', 'composicion'].includes(x.k) ? x.sub : 'Hecho') : x.sub)}</small></div>${x.ok && !x.siempre ? '' : x.up ? `<label class="s1-go">Subir ›<input type="file" id="s1-an" accept="image/*,application/pdf" multiple hidden></label>` : x.act ? `<button class="s1-go" ${x.act}>${x.btn}</button>` : ''}</div>`).join('');
    /* «¡Listo! Avisa a Jesús» solo aparece cuando lo tiene todo (Jesús, 17 dic); antes no sale */
    const listo = !falta.length, aviso = s.avisado ? `<div class="aprox small">✅ Avisaste a Jesús el ${esc(fCorta((s.avisado.creado_at || hoy).slice(0, 10)))}: te escribirá para vuestra llamada.</div>`
      : listo ? `<button class="s1-listo" data-act="s1Avisar"><b>📞 ¡Listo! Avisa a Jesús para tu llamada</b><small>Lo tienes todo · un toque y le llega</small></button>` : '';
    const grid = compacto ? `<button class="linkbtn small" data-act="tab" data-t="nutri" style="align-self:flex-start">Ver mi registro en calendario ›</button>` : rejillaR7(n.comidas.filter(x => x.fecha >= s.dias[0] && x.fecha <= s.dias[6]), s.dias, true);
    /* Arriba, dos barras: el tiempo (14 días) y las tareas (5) */
    const fuera = s.diaR > 14, pct = s.hechos * 20, ticks = [...Array(14)].map((_, i) => `<span class="${fuera || i + 1 < s.dia ? 'p' : i + 1 === s.dia ? 'h' : ''}${i === 13 ? ' w' : ''}"></span>`).join('');
    return `<section class="section" id="s1"><div class="s1-hero"><span class="eyebrow" style="color:#E9C75B">Tus 14 primeros días</span><b>Primero te conocemos</b>
        <div class="s1-rw"><span>⏳ ${fuera ? 'Tus 14 días ya han pasado' : `Día ${s.dia} de 14`}</span><span>${fuera ? 'completa lo que falte' : s.quedan === 0 ? 'último día' : `quedan ${s.quedan} día${s.quedan === 1 ? '' : 's'}`}</span></div>
        <div class="s1-tk" aria-label="Día ${s.dia} de 14">${ticks}</div>
        <div class="s1-rw"><span>✅ ${s.hechos} de 5 tareas listas</span><span>${pct} %</span></div><div class="s1-bar"><i style="width:${pct}%"></i></div></div>
      <div class="card stack" style="gap:8px"><label class="s1-cam">📷 Subir mis comidas<input type="file" id="s1-cam" accept="image/*" multiple hidden></label>${tira}
        <span class="small muted">Una o varias fotos a la vez: te preguntamos qué comida es y a qué hora. <button class="linkbtn small" data-act="nuSinFoto">✍️ Apuntar sin foto</button></span>${grid}</div>
      <div class="card stack" style="gap:0;margin-top:8px">${lista}</div>
      ${aviso ? `<div style="margin-top:10px">${aviso}</div>` : ''}</section>`;
  }
  async function subirRapida(files) {
    const n = S.d?.nutri; if (!n || !files.length) return; const dia = hoyISO(), hora = new Date().toTimeString().slice(0, 5);
    const ing = Math.min(8, (n.comidas.filter(x => x.fecha === dia).map(ingDe).filter(Boolean).reduce((a, b) => Math.max(a, b), 0) || 0) + 1);
    ocupado?.(true, 'Subiendo tu foto…');
    try { const rutas = []; for (const fl of files) { const blob = await reducirImagen(fl, 1280), ruta = `${S.user.id}/menu/${dia}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}.jpg`; const up = await sb.storage.from('comidas').upload(ruta, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error; rutas.push(ruta); }
      const base = { alumno_id: S.user.id, fecha: dia, momento: 'Ingesta ' + ing, alimentos: [], foto: rutas.join(';'), nota: null, compartido: false };
      let r = await sb.from('comidas_registro').insert({ ...base, hora, n_ingesta: ing }).select().single();
      if (r.error && /hora|n_ingesta|column/i.test(r.error.message || '')) r = await sb.from('comidas_registro').insert({ ...base, nota: hora }).select().single();
      if (r.error) throw r.error; n.comidas = [...n.comidas, r.data]; await pedirFotos(rutas);
      toast(`¡Guardada! ${ing}ª comida de hoy · ${hora}`); render();
    } catch (err) { console.error(err); toast('No se ha podido subir. Revisa la conexión e inténtalo otra vez.'); } finally { ocupado?.(false); }
  }
  async function subirAnalitica(files) {
    if (!files.length) return; ocupado?.(true, 'Enviando tu analítica a Jesús…');
    try { for (const [i, fl] of [...files].entries()) { const pdf = /pdf$/i.test(fl.type) || /\.pdf$/i.test(fl.name || ''), blob = pdf ? fl : await reducirImagen(fl, 2000), ruta = `${S.user.id}/analitica-${Date.now()}-${i}.${pdf ? 'pdf' : 'jpg'}`;
        const up = await sb.storage.from('consultas').upload(ruta, blob, { contentType: pdf ? 'application/pdf' : 'image/jpeg' }); if (up.error) throw up.error;
        const fila = { alumno_id: S.user.id, tema: 'analitica', texto: i ? `🩸 Analítica (${i + 1})` : '🩸 Te envío mi analítica de sangre y orina', foto: ruta, estado: 'aviso' };
        let { data, error } = await sb.from('consultas').insert(fila).select(); if (error && /estado|check/i.test(error.message || '')) { delete fila.estado; ({ data, error } = await sb.from('consultas').insert(fila).select()); } if (error) throw error;
        (S.d.consultas ||= []).unshift(...(data || [])); }
      toast('Analítica enviada a Jesús ✓'); render();
    } catch (err) { console.error(err); toast('No se ha podido enviar: ' + (err?.message || 'revisa la conexión').slice(0, 80)); } finally { ocupado?.(false); }
  }
  async function avisarSemana1() {
    const n = S.d?.nutri, s = semana1(n, S.d); if (!s) return; const falta = s.items.filter(x => !x.ok).map(x => x.t.toLowerCase());
    if (falta.length) return toast(`Aún te falta: ${falta.join(', ')}`);
    const texto = '✅ He completado mis 14 primeros días (todo subido). ¿Cuándo hacemos la llamada?';
    const { data, error } = await sb.from('consultas').insert({ alumno_id: S.user.id, tema: 'semana1', texto }).select(); if (error) return toast('No se ha podido avisar: ' + error.message.slice(0, 80));
    (S.d.consultas ||= []).unshift(...(data || [])); toast('¡Avisado! Jesús te escribirá para la llamada'); render();
  }
  document.addEventListener('change', e => { const t = e.target; if (t.id === 's1-cam' || t.id === 'cm-pick') { const f = [...t.files]; t.value = ''; if (f.length) formComidas(f, false, t.id === 'cm-pick' ? S.cmPre : null); S.cmPre = null; } if (t.id === 's1-an') { const f = [...t.files]; t.value = ''; subirAnalitica(f); } });
  /* Vista semanal del coach: 7 columnas (días) × filas (ingesta 1, 2, 3…) */
  /* Los 7 días del registro empiezan el primer día con comidas desde su incorporación (Jesús, 22 dic: el alumno y el coach veían semanas distintas) */
  const ini7 = (ini, comidas) => (comidas || []).map(x => x.fecha).filter(x => x >= ini).sort()[0] || ini;
  const r7Base = f => { const r = resumenInc(f.plan || []), ult = (f.comidas || []).map(x => x.fecha).sort().pop();
    return r.inicio && r.inicio <= hoyISO() ? ini7(r.inicio, f.comidas) : sumaDias(ult && ult < hoyISO() ? ult : hoyISO(), -6); };
  /* Comidas con nombre (Jesús, 17 dic): se guardan en «momento». «Comida» se enseña como Almuerzo (las carpetas de Mis comidas usan «Comida»).
     Las antiguas (1ª, 2ª, 3ª…) se colocan solas según cuántas hizo ese día; sin número, por la hora. No se cambia ningún dato. */
  const MOM7 = [['Desayuno', 'Desayuno', '🍳', '08:30'], ['Media mañana', 'Media mañana', '🍎', '11:30'], ['Comida', 'Almuerzo', '🍽', '14:30'], ['Merienda', 'Merienda', '🥪', '18:00'], ['Cena', 'Cena', '🌙', '21:30'], ['Picoteo', 'Picoteo', '🥜', '']];
  const momLab = k => { const z = MOM7.find(m => m[0] === k); return z ? `${z[2]} ${z[1]}` : esc(k); };
  const porHora = h => { const m = /^(\d{1,2}):(\d{2})/.exec(h || ''); if (!m) return null; const t = +m[1] + +m[2] / 60; return t < 11 ? 'Desayuno' : t < 13 ? 'Media mañana' : t < 16.5 ? 'Comida' : t < 19.5 ? 'Merienda' : 'Cena'; };
  function momDe(x, lista) {
    const m = String(x?.momento || ''), z = MOM7.find(k => k[0] === m || k[1] === m); if (z) return z[0]; if (m === 'Otro') return 'Picoteo';
    const n = ingDe(x); if (n) { const mx = Math.max(n, ...(lista || []).filter(y => y.fecha === x.fecha && !MOM7.some(k => k[0] === y.momento)).map(y => ingDe(y) || 0)); return nombresIng(Math.min(5, Math.max(3, mx)))[n - 1] || 'Cena'; }
    return porHora(horaDe(x)) || 'Picoteo';
  }
  /* Subir comidas guiado: una o varias fotos (o sin foto); por cada una, qué comida es, la hora aproximada y un comentario */
  function formComidas(files, sinFoto, pre) {
    const n = S.d?.nutri; if (!n) return;
    const dias = ventana(), hoy = hoyISO(), L = sinFoto || !files?.length ? [{ f: null }] : files.map(f => ({ f }));
    const yaDia = d => new Set(n.comidas.filter(x => x.fecha === d).map(x => momDe(x, n.comidas)));
    const st = { dia: pre?.dia && dias.includes(pre.dia) ? pre.dia : hoy, i: 0 }, sigDe = (prev, d) => { const ya = yaDia(d), start = prev ? MOM7.findIndex(m => m[0] === prev) + 1 : 0; return (MOM7.slice(start, 5).find(m => !ya.has(m[0])) || MOM7[Math.min(start, 4)] || MOM7[4])[0]; };
    L.forEach((x, i) => { x.mom = L.length === 1 && !sinFoto ? (porHora(new Date().toTimeString().slice(0, 5)) || 'Comida') : sigDe(i ? L[i - 1].mom : null, st.dia); x.hora = L.length === 1 && !sinFoto ? new Date().toTimeString().slice(0, 5) : MOM7.find(m => m[0] === x.mom)[3]; x.obs = ''; x.horaMano = false; });
    if (pre?.mom && MOM7.some(m => m[0] === pre.mom)) { L[0].mom = pre.mom; L[0].hora = MOM7.find(m => m[0] === pre.mom)[3]; L[0].tocada = true; for (let k = 1; k < L.length; k++) { L[k].mom = sigDe(L[k - 1].mom, st.dia); L[k].hora = MOM7.find(m => m[0] === L[k].mom)[3]; } }
    const urls = L.map(x => x.f ? URL.createObjectURL(x.f) : null);
    const pinta = () => { const x = L[st.i], ult = st.i === L.length - 1;
      $('#sheet-in').innerHTML = `<form class="stack" id="f-cm"><div class="row"><span class="eyebrow grow">${x.f ? (L.length > 1 ? `Foto ${st.i + 1} de ${L.length}` : 'Tu foto') : 'Apuntar sin foto'}</span><select id="cm-d" style="width:auto">${dias.slice().reverse().map(d => `<option value="${d}" ${d === st.dia ? 'selected' : ''}>${d === hoy ? 'Hoy' : d === sumaDias(hoy, -1) ? 'Ayer' : esc(fLarga(d))}</option>`).join('')}</select></div>
        ${L.length > 1 ? `<div class="cm-th">${L.map((y, k) => `<span class="${k < st.i ? 'ok' : k === st.i ? 'now' : ''}" style="background-image:url('${urls[k]}')">${k < st.i ? '✓' : ''}</span>`).join('')}</div>` : ''}
        ${x.f ? `<img src="${urls[st.i]}" alt="" class="cm-foto">` : ''}
        <b>¿Qué comida es?</b><div class="cm-ch">${MOM7.map(m => `<button type="button" class="${x.mom === m[0] ? 'on' : ''}" data-m="${m[0]}">${m[1]}</button>`).join('')}</div>
        <label class="f"><b>¿A qué hora, más o menos?</b><input type="time" id="cm-h" value="${esc(x.hora || '')}"></label>
        <label class="f"><b>${x.f ? '¿Algo más? <span class="muted">(opcional)</span>' : '¿Qué comiste?'}</b><textarea id="cm-o" rows="3" placeholder="${x.f ? 'Ej.: con aceite de oliva, pan, una caña… o lo que no salga en la foto' : 'Ej.: un puñado de frutos secos y un café con leche'}">${esc(x.obs)}</textarea></label>
        <p class="err" id="cm-err"></p>
        <div class="row" style="gap:8px">${st.i ? '<button type="button" class="btn ghost" data-cm="atras">‹ Atrás</button>' : ''}<button class="btn grow" type="submit">${ult ? (L.length > 1 ? `Guardar las ${L.length} comidas` : 'Guardar') : 'Siguiente foto ›'}</button></div></form>`;
      const F = $('#f-cm'), lee = () => { x.hora = $('#cm-h').value; x.obs = $('#cm-o').value.trim(); };
      $('#cm-d').addEventListener('change', e => { st.dia = e.target.value; });
      $('#cm-h').addEventListener('input', () => { x.horaMano = true; });
      F.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.m) { lee(); x.mom = b.dataset.m; if (!x.horaMano) x.hora = MOM7.find(m => m[0] === x.mom)[3] || x.hora; for (let k = st.i + 1; k < L.length; k++) if (!L[k].tocada) { L[k].mom = sigDe(L[k - 1].mom, st.dia); if (!L[k].horaMano) L[k].hora = MOM7.find(m => m[0] === L[k].mom)[3]; } x.tocada = true; pinta(); }
        if (b.dataset.cm === 'atras') { lee(); st.i--; pinta(); } });
      F.addEventListener('submit', async e => { e.preventDefault(); lee(); x.tocada = true;
        if (!x.f && !x.obs) { $('#cm-err').textContent = 'Escribe qué comiste.'; return; }
        if (!ult) { st.i++; pinta(); return; }
        const bt = F.querySelector('[type=submit]'); bt.disabled = true; bt.textContent = 'Guardando…';
        try { const names = typeof nombresIng === 'function' && typeof comidasDia === 'function' ? nombresIng(comidasDia(S.d.servicio)) : [];
          for (const y of L) { let foto = null;
            if (y.f) { const blob = await reducirImagen(y.f, 1280), ruta = `${S.user.id}/menu/${st.dia}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}.jpg`; const up = await sb.storage.from('comidas').upload(ruta, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error; foto = ruta; }
            const base = { alumno_id: S.user.id, fecha: st.dia, momento: y.mom, alimentos: [], foto, nota: y.obs || null, compartido: false };
            let r = await sb.from('comidas_registro').insert({ ...base, hora: y.hora || null, n_ingesta: names.indexOf(y.mom) + 1 || null }).select().single();
            if (r.error && /hora|n_ingesta|column/i.test(r.error.message || '')) r = await sb.from('comidas_registro').insert({ ...base, nota: [y.hora, y.obs].filter(Boolean).join(' · ') || null }).select().single();
            if (r.error) throw r.error; n.comidas = [...n.comidas, r.data]; if (foto) await pedirFotos([foto]); }
          if (S.d?.servicio?.foco?.tipo === 'foto_comida' && typeof marcarFoco === 'function') await marcarFoco(true, st.dia);
          const s1 = semana1(n, S.d); if (s1 && s1.diasCon >= 7 && typeof avisoCoach === 'function') await avisoCoach('nov_registro7');   /* aviso a Jesús una sola vez */
          S.nDia = st.dia; cerrarSheet(); toast(L.length > 1 ? `¡${L.length} comidas guardadas!` : '¡Guardada! Gracias'); render();
        } catch (err) { console.error(err); bt.disabled = false; bt.textContent = 'Reintentar'; $('#cm-err').textContent = 'No se ha podido guardar' + (err?.message && !/fetch|network/i.test(err.message) ? ` (${err.message.slice(0, 100)})` : '. Revisa la conexión.'); }
      }); };
    abrirSheet('<div></div>'); pinta();
  }
  /* Rejilla días × ingestas con sus fotos (la usan el coach y el alumno) */
  /* Mosaico semanal (Jesús, 17 dic · opción A): filas por comida, foto cuadrada con su hora encima, hueco discontinuo donde falta.
     El alumno toca un hueco (de hoy o días pasados de la semana) y sube esa comida con el día y la comida ya puestos. */
  const tileR7 = (x, extra) => { const us = fotosDe(x).map(fotoUrl).filter(Boolean), txt = notaLimpia(x) || alimentosTxt?.(x) || '';
    return us[0] ? `<button class="mz-t" data-act="verImagenes" data-s="${esc(us.join('|'))}" title="${esc(txt)}"><img src="${esc(us[0])}" alt="" loading="lazy"><span class="mz-h">${esc(horaDe(x))}</span>${us.length > 1 ? `<span class="mz-n">+${us.length - 1}</span>` : ''}${txt ? '<span class="mz-o">💬</span>' : ''}</button>${extra || ''}`
      : `<div class="mz-t mz-txt" title="${esc(txt)}"><span class="mz-h">${esc(horaDe(x))}</span><span>✍️ ${esc(txt.slice(0, 50))}</span></div>${extra || ''}`; };
  function rejillaR7(l, dias, alumno) {
    const fila = x => momDe(x, l), usados = new Set(l.map(fila)), filas = MOM7.filter(z => ['Desayuno', 'Comida', 'Cena'].includes(z[0]) || usados.has(z[0])).map(z => z[0]), hoy = hoyISO();
    const celda = (d, i) => { const z = l.filter(x => x.fecha === d && fila(x) === i).sort((p, q) => horaDe(p).localeCompare(horaDe(q)));
      if (z.length) return z.map(x => tileR7(x)).join('');
      return alumno && d <= hoy && d >= sumaDias(hoy, -6) ? `<button class="mz-e" data-act="nuHueco" data-d="${d}" data-m="${esc(i)}" aria-label="Subir ${esc(i)} del ${esc(fLarga(d))}">＋</button>` : '<span class="mz-e off"></span>'; };
    return `<div class="mz"><div class="mz-g" style="--n:${dias.length}"><div></div>${dias.map(d => `<div class="mz-d${d === hoy ? ' hoy' : ''}">${DIA3[fecha(d).getDay()].slice(0, 1).toUpperCase()}<b>${fecha(d).getDate()}</b></div>`).join('')}
      ${filas.map(i => `<div class="mz-l">${momLab(i)}</div>${dias.map(d => `<div class="mz-c">${celda(d, i)}</div>`).join('')}`).join('')}</div></div>`;
  }
  /* Alumno: si le has pedido fotos de comidas (foco «foto de comida»), ve su registro colocado por días e ingestas, arriba en Nutrición */
  function vRegistroFoco(n, d) {
    const fo = d?.servicio?.foco; if (fo?.tipo !== 'foto_comida' || n.comErr) return '';
    const desde = fo.desde || sumaDias(hoyISO(), -6), fin = +fo.dias ? sumaDias(desde, +fo.dias - 1) : null; if (fin && fin < sumaDias(hoyISO(), -1)) return '';
    const ini = S.rfIni || (fin && fin < hoyISO() ? sumaDias(fin, -6) : sumaDias(hoyISO() < sumaDias(desde, 6) ? desde : hoyISO(), hoyISO() < sumaDias(desde, 6) ? 0 : -6)), dias = [...Array(7)].map((_, i) => sumaDias(ini, i));
    const l = n.comidas.filter(x => x.fecha >= dias[0] && x.fecha <= dias[6]), tot = n.comidas.filter(x => x.fecha >= desde && x.fecha <= (fin || hoyISO()));
    return `<section class="section" id="nu-regfoco"><div class="section-head"><h2>📸 ${esc(fo.texto || 'Tu registro de comidas')}</h2><div class="row" style="gap:6px"><button class="btn sm ghost" data-act="nuRfMov" data-d="-7" data-i="${ini}" aria-label="Semana anterior">‹</button><button class="btn sm ghost" data-act="nuRfMov" data-d="7" data-i="${ini}" aria-label="Semana siguiente">›</button></div></div>
      <p class="small muted" style="margin:-6px 0 8px">Pedido por Jesús${fin ? ` hasta el ${esc(fLarga(fin))}` : ''} · llevas ${new Set(tot.map(x => x.fecha)).size} días con fotos. Toca una foto para verla grande.</p>
      ${rejillaR7(l, dias, true)}
      <button class="btn full" data-act="nuFoto7" style="margin-top:10px">📷 Subir foto de una comida</button></section>`;
  }
  function vSemana7(f, a) {
    if (!f.comidas) return '';
    const r = resumenInc(f.plan || []), ini0 = S.r7ini || r7Base(f), dias = [...Array(7)].map((_, i) => sumaDias(ini0, i));
    const l = f.comidas.filter(x => x.fecha >= dias[0] && x.fecha <= dias[6]), priv = (f.plan || []).find(z => z.clave === 'inc-registro7')?.datos || {}, obs = priv.obs || {};
    const fila = x => momDe(x, l), usados = new Set(l.map(fila)), filas = MOM7.filter(z => ['Desayuno', 'Comida', 'Cena'].includes(z[0]) || usados.has(z[0])).map(z => z[0]);
    const celda = (d, i) => { const z = l.filter(x => x.fecha === d && fila(x) === i).sort((p, q) => horaDe(p).localeCompare(horaDe(q))); if (!z.length) return '<span class="mz-e off"></span>';
      return z.map(x => `<div class="mz-cc ${obs[x.id] ? 'con' : ''}">${tileR7(x)}${notaLimpia(x) || (x.alimentos || []).length ? `<span class="mz-tx">${esc([notaLimpia(x), (x.alimentos || []).length ? alimentosTxt(x) : ''].filter(Boolean).join(' · '))}</span>` : ''}<button class="r7-obs" data-act="nuR7Obs" data-id="${x.id}" title="Tu observación (privada)">${obs[x.id] ? '📝 ' + esc(obs[x.id].slice(0, 60)) + (obs[x.id].length > 60 ? '…' : '') : '＋ observación'}</button></div>`).join(''); };
    const conc = priv.conc || {}, hayConc = Object.values(conc).some(v => Array.isArray(v) ? v.some(Boolean) : v);
    return `<section class="section"><div class="section-head"><h2>Registro de comidas · su semana</h2><div class="row" style="gap:6px"><button class="btn sm ghost" data-act="nuR7Mov" data-d="-7">‹</button><button class="btn sm ghost" data-act="nuR7Mov" data-d="7">›</button></div></div>
      <div class="small muted" style="margin:-6px 0 8px">${esc(fLarga(dias[0]))} – ${esc(fLarga(dias[6]))} · ${l.length} registros en ${new Set(l.map(x => x.fecha)).size} de 7 días</div>
      <div class="mz coach"><div class="mz-g" style="--n:${dias.length}"><div></div>${dias.map(d => `<div class="mz-d${d === hoyISO() ? ' hoy' : ''}">${DIA3[fecha(d).getDay()]}<b>${fecha(d).getDate()}</b></div>`).join('')}
        ${filas.map(i => `<div class="mz-l">${momLab(i)}</div>${dias.map(d => `<div class="mz-c">${celda(d, i)}</div>`).join('')}`).join('')}</div></div>
      <div class="card stack" style="margin-top:12px"><div class="row"><b class="grow">Tus conclusiones del registro</b><span class="pill ${hayConc ? 'blue' : ''}">${hayConc ? 'Escritas' : 'Pendientes'}</span></div>
        <p class="small muted" style="margin:0">Son tuyas: feedback del desayuno y del resto de comidas, contexto de la semana y sus 3–4 primeros pasos. Se guardan en privado; cuando quieras se las publicas en «Análisis del registro de 7 días».</p>
        <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn sm" data-act="nuR7Conc">✎ ${hayConc ? 'Editar' : 'Escribir'} conclusiones</button><button class="btn sm ghost" data-act="nuR7Copia">📋 Copiar todo para ChatGPT</button></div></div></section>`;
  }
  async function guardarPriv7(f, cambia) {
    const x = (f.plan || []).find(z => z.clave === 'inc-registro7'), d = JSON.parse(JSON.stringify(x?.datos || {})); cambia(d);
    const q = x?.id ? await sb.from('planificacion').update({ datos: d, actualizado_at: new Date().toISOString() }).eq('id', x.id) : await sb.from('planificacion').insert({ alumno_id: f.id, seccion: 'alimentacion', clave: 'inc-registro7', titulo: INC.find(z => z[0] === 'registro7')[1], datos: d, imagenes: [], orden: 90, visible: false });
    if (q.error) throw q.error; await cargarPlanificacion(f);
  }
  function formR7Obs(id) {
    const f = S.ficha, x = f?.comidas?.find(c => c.id === id); if (!x) return; const obs = ((f.plan || []).find(z => z.clave === 'inc-registro7')?.datos || {}).obs || {};
    const us = fotosDe(x).map(fotoUrl).filter(Boolean);
    abrirSheet(`<form class="stack" id="f-r7o"><h2>Tu observación</h2><p class="small muted" style="margin-top:-8px">${esc(fLarga(x.fecha))} · ${ingDe(x) ? ingDe(x) + 'ª ingesta' : esc(x.momento || '')} · ${esc(horaDe(x))} · <b>solo la ves tú</b></p>
      ${us.length ? `<div class="nu-imgs">${us.map(u => `<button type="button" class="img" data-act="verImagen" data-src="${esc(u)}"><img src="${esc(u)}" alt=""></button>`).join('')}</div>` : ''}${notaLimpia(x) ? `<div class="aprox small"><b>Lo que dice:</b> ${esc(notaLimpia(x))}</div>` : ''}
      <textarea id="r7o-t" rows="4" placeholder="Qué ves: estructura del plato, proteína, verdura, ultraprocesados, horario…">${esc(obs[id] || '')}</textarea><button class="btn full">Guardar</button></form>`);
    $('#f-r7o').addEventListener('submit', async e => { e.preventDefault(); const t = $('#r7o-t').value.trim(); try { await guardarPriv7(f, d => { d.obs = { ...(d.obs || {}) }; if (t) d.obs[id] = t; else delete d.obs[id]; }); cerrarSheet(); render(); } catch (err) { fallo(err); } });
  }
  const CONC = [['desayuno', 'Feedback del desayuno'], ['comidas', 'Feedback del resto de comidas'], ['contexto', 'Contexto general de la semana'], ['bien', 'Lo que hace bien'], ['limita', 'Lo que le está limitando']];
  async function publicarR7(f, conc) {
    const txt = [...CONC.filter(([k]) => conc[k] && k !== 'limita').map(([k, t]) => `${t.toUpperCase()}\n${conc[k]}`), conc.limita ? `LO QUE TE ESTÁ LIMITANDO\n${conc.limita}` : '', (conc.pasos || []).length ? `TUS PRIMEROS PASOS\n${conc.pasos.map(p => '- ' + p).join('\n')}` : ''].filter(Boolean).join('\n\n');
    const x = (f.plan || []).find(z => z.clave === 'registro7'), fila = { contenido: txt, visible: true, actualizado_at: new Date().toISOString() };
    const q = x?.id ? await sb.from('planificacion').update(fila).eq('id', x.id) : await sb.from('planificacion').insert({ ...fila, alumno_id: f.id, seccion: 'alimentacion', clave: 'registro7', titulo: 'Análisis del registro de 7 días y estilo de vida', imagenes: [], orden: 1 });
    if (q.error) throw q.error; await cargarPlanificacion(f);
  }
  /* ---------- Mesa de trabajo del registro (Jesús, 30 dic) ----------
     Izquierda: la semana completa sin arrastrar, la foto elegida en grande y sus cuestionarios. Derecha (panel de Lado): la observación de esa
     comida y las conclusiones, que se guardan solas. Los datos son los mismos de siempre: fila privada «inc-registro7». */
  const m7Priv = f => (f?.plan || []).find(z => z.clave === 'inc-registro7')?.datos || {};
  const m7Dias = f => { const b = S.r7ini || r7Base(f); return [...Array(7)].map((_, i) => sumaDias(b, i)); };
  const m7Lista = f => { const d = m7Dias(f), l = (f.comidas || []).filter(x => x.fecha >= d[0] && x.fecha <= d[6]), o = x => MOM7.findIndex(z => z[0] === momDe(x, l)); return l.sort((p, q) => p.fecha.localeCompare(q.fecha) || o(p) - o(q) || horaDe(p).localeCompare(horaDe(q))); };
  const m7Sel = f => { const l = m7Lista(f); return l.find(x => x.id === S.m7id) || l[0] || null; };
  const m7Tit = (f, x) => `${momLab(momDe(x, m7Lista(f)))} · ${DIA3[fecha(x.fecha).getDay()]} ${fecha(x.fecha).getDate()}${horaDe(x) ? ' · ' + horaDe(x) : ''}`;
  function m7Det(f) {
    const x = m7Sel(f); if (!x) return '<div class="empty">No hay comidas en esta semana. Cambia de semana con las flechas.</div>';
    const us = fotosDe(x).map(fotoUrl).filter(Boolean), nota = notaLimpia(x), al = (x.alimentos || []).length ? alimentosTxt(x) : '';
    return `<div class="m7-fotos">${us.map(u => `<button type="button" data-act="verImagen" data-src="${esc(u)}" aria-label="Ver la foto a pantalla completa"><img src="${esc(u)}" alt=""></button>`).join('') || '<div class="m7-nof">Sin foto</div>'}</div>
      <div class="m7-tx"><div class="row" style="gap:8px"><b class="grow" style="font-size:18px">${esc(m7Tit(f, x))}</b><button class="btn sm ghost" data-act="nuM7Pasa" data-d="-1" aria-label="Comida anterior">‹</button><button class="btn sm ghost" data-act="nuM7Pasa" data-d="1" aria-label="Comida siguiente">›</button></div>
        ${nota ? `<p><b>Lo que escribió:</b> ${esc(nota)}</p>` : '<p class="muted">No escribió nada.</p>'}${al ? `<p><b>Alimentos marcados:</b> ${esc(al)}</p>` : ''}${x.contexto ? `<p><b>Contexto:</b> ${esc(x.contexto)}</p>` : ''}</div>`;
  }
  function vMesa7(f, a) {
    const nom = (a?.nombre || '').split(' ')[0] || 'su ficha';
    if (f.plan === undefined) { if (!f._nPlan) { f._nPlan = 1; cargarPlanificacion(f).then(() => { if (S.ficha === f) render(); }).catch(e => console.warn(e)); } }
    if (f.plan === undefined || !f.comidas) return '<div class="card small muted">Cargando su registro…</div>';
    if (f.cuest === undefined && typeof Cuest !== 'undefined') Cuest.cargarFicha(f).then(() => { if (S.ficha === f) render(); });
    const dias = m7Dias(f), l = m7Lista(f), obs = { ...(m7Priv(f).obs || {}), ...(S.m7st?.fid === f.id ? S.m7st.obs : {}) }, sel = m7Sel(f), tab = S.m7Tab || 'semana', faltan = l.flatMap(fotosDe).filter(r => fotoUrl(r) == null); if (faltan.length) pedirFotos(faltan);
    const usados = new Set(l.map(x => momDe(x, l))), filas = MOM7.filter(z => ['Desayuno', 'Comida', 'Cena'].includes(z[0]) || usados.has(z[0])).map(z => z[0]);
    const tile = x => { const u = fotosDe(x).map(fotoUrl).filter(Boolean), t = notaLimpia(x) || alimentosTxt(x) || ''; return `<button type="button" class="m7-t ${x.id === sel?.id ? 'on' : ''} ${obs[x.id] ? 'con' : ''}" data-act="nuM7Sel" data-id="${x.id}" aria-label="${esc(m7Tit(f, x))}">${u[0] ? `<img src="${esc(u[0])}" alt="" loading="lazy">` : `<span class="m7-solo">${esc(t.slice(0, 60) || 'Sin foto')}</span>`}<span class="mz-h">${esc(horaDe(x))}</span>${u.length > 1 ? `<span class="mz-n">+${u.length - 1}</span>` : ''}<i class="m7-o" aria-hidden="true">✎</i></button>`; };
    const med = (f.med || []).slice().sort((x, y) => y.fecha.localeCompare(x.fecha))[0], obj = objetivoDe(f.ruta), abierto = !!$('#f-m7') && !$('#sheet').hidden;
    const cab = `<div class="m7-cab"><button class="btn sm ghost" data-act="cerrarSub">‹ Ficha</button><div class="grow" style="min-width:0"><h1>${esc(a?.nombre || '')}</h1><span class="small muted">${esc([med && [med.peso != null && fmtNum(med.peso) + ' kg', med.grasa_pct != null && fmtNum(med.grasa_pct) + ' % de grasa'].filter(Boolean).join(' · ') + ` (${fCorta(med.fecha)})`, obj].filter(Boolean).join(' · ').slice(0, 140))}</span></div>
      <div class="seg" role="group" aria-label="Qué miras">${[['semana', 'Semana'], ['preferencias', 'Preferencias'], ['estilo', 'Estilo de vida']].map(([k, t]) => `<button data-act="nuM7Tab" data-v="${k}" aria-pressed="${tab === k}">${t}</button>`).join('')}</div>${abierto ? '' : '<button class="btn sm" data-act="nuR7Conc">✎ Mis conclusiones</button>'}</div>`;
    if (tab !== 'semana') return `<section class="m7">${cab}<div class="card m7-cu">${typeof Cuest !== 'undefined' && f.cuest ? Cuest.vCoach(f, tab) || '<div class="empty">Todavía no lo ha enviado.</div>' : '<div class="empty">Cargando…</div>'}</div></section>`;
    return `<section class="m7">${cab}<div class="card m7-sem"><div class="row" style="gap:8px"><b class="grow">Del ${esc(fCorta(dias[0]))} al ${esc(fCorta(dias[6]))} <span class="muted" style="font-weight:400">· ${l.length} comidas en ${new Set(l.map(x => x.fecha)).size} de 7 días</span></b><button class="btn sm ghost" data-act="nuR7Mov" data-d="-7" aria-label="Semana anterior">‹</button><button class="btn sm ghost" data-act="nuR7Mov" data-d="7" aria-label="Semana siguiente">›</button></div>
      <div class="m7-g" data-foc=""><span></span>${dias.map(d => `<div class="mz-d${d === hoyISO() ? ' hoy' : ''}">${DIA3[fecha(d).getDay()]}<b>${fecha(d).getDate()}</b></div>`).join('')}
      ${filas.map(i => `<div class="m7-l" data-r="${i === 'Desayuno' ? 'des' : 'com'}">${esc(momLab(i))}</div>${dias.map(d => { const z = l.filter(x => x.fecha === d && momDe(x, l) === i); return `<div class="m7-c" data-r="${i === 'Desayuno' ? 'des' : 'com'}">${z.map(tile).join('') || '<span class="m7-v">Sin dato</span>'}</div>`; }).join('')}`).join('')}</div></div>
      <div class="card m7-det" id="m7-det">${m7Det(f)}</div></section>`;
  }
  function m7Obs(f) { const x = m7Sel(f), o = x && (S.m7st?.obs?.[x.id] ?? (m7Priv(f).obs || {})[x.id]); return !x ? '' : `<label class="f">Esta comida: ${esc(m7Tit(f, x))}<textarea data-mo="${x.id}" rows="2" placeholder="Qué ves en el plato">${esc(o || '')}</textarea></label><button type="button" class="linkbtn small" data-act="nuM7Lleva" style="align-self:flex-start">Llevar a tus conclusiones ↓</button>`; }
  function formM7() {
    const f = S.ficha, a = (S.c?.perfiles || []).find(p => p.id === f?.id), nom = (a?.nombre || '').split(' ')[0]; if (!f) return; const c = m7Priv(f).conc || {}, pasos = c.pasos || [];
    abrirSheet(`<form class="stack" id="f-m7" data-auto><h2>Tus conclusiones</h2><div class="m7-ob" id="m7-obs">${S.fichaSub === 'mesa7' ? m7Obs(f) : ''}</div>
      ${CONC.map(([k, t]) => `<label class="f">${t}<textarea data-k="${k}" rows="2">${esc(c[k] || '')}</textarea></label>`).join('')}
      <div class="stack" style="gap:6px"><b class="small">Sus primeros pasos (3–4)</b>${[0, 1, 2, 3].map(i => `<input type="text" data-p="${i}" value="${esc(pasos[i] || '')}" placeholder="Paso ${i + 1}" aria-label="Paso ${i + 1}">`).join('')}</div>
      <button class="btn full" type="submit">Publicárselo a ${esc(nom)}</button><button class="btn ghost full" type="button" data-act="nuR7Copia">📋 Copiar todo para ChatGPT</button><p class="small muted" style="margin:0">Se guarda solo. ${esc(nom)} no lo ve hasta que se lo publiques.</p></form>`);
    const F = $('#f-m7'), st = S.m7st = { fid: f.id, f, conc: null, obs: {}, cola: Promise.resolve(), t: 0 };
    const lee = () => { const x = {}; F.querySelectorAll('[data-k]').forEach(t => { x[t.dataset.k] = t.value.trim(); }); x.pasos = [...F.querySelectorAll('[data-p]')].map(i => i.value.trim()).filter(Boolean); return x; };
    const est = (t, k) => { if (F.isConnected) estadoSheet(t, k); };
    /* Se guarda en orden, de uno en uno; si falla (sin conexión) lo escrito se queda y se reintenta */
    st.guardar = () => { clearTimeout(st.t); if (!st.conc && !Object.keys(st.obs).some(k => st.obs[k] !== undefined && st.suc?.has(k))) return st.cola;
      const conc = st.conc, ks = [...(st.suc || [])], ob = Object.fromEntries(ks.map(k => [k, st.obs[k]])); st.conc = null; st.suc = new Set(); est('Guardando…', 'run');
      return st.cola = st.cola.then(() => guardarPriv7(f, d => { if (conc) d.conc = conc; if (ks.length) { d.obs = { ...(d.obs || {}) }; ks.forEach(k => { if (ob[k]) d.obs[k] = ob[k]; else delete d.obs[k]; }); } })).then(() => { if (!st.conc && !st.suc.size) { S.m7st === st && F.isConnected && (S.sheetSucio = false); est('Guardado', 'ok'); } return true; })
        .catch(err => { console.warn(err); st.conc ||= conc; ks.forEach(k => st.suc.add(k)); est('Sin guardar: revisa la conexión', 'err'); if (!F.isConnected) toast('Tus conclusiones no se han guardado: revisa la conexión'); clearTimeout(st.t); st.t = setTimeout(st.guardar, 8000); return false; }); };
    st.toca = () => { S.sheetSucio = true; est('Escribiendo…', ''); clearTimeout(st.t); st.t = setTimeout(st.guardar, 1000); };
    S.sheetAuto = { guardar: st.guardar };
    F.addEventListener('input', e => { const o = e.target.dataset.mo; if (o) { st.obs[o] = e.target.value.trim(); (st.suc ||= new Set()).add(o); document.querySelector(`.m7-t[data-id="${o}"]`)?.classList.toggle('con', !!st.obs[o]); } else st.conc = lee(); st.toca(); });
    /* Al escribir sobre el desayuno se resaltan los desayunos; en el resto de comidas, las demás */
    const foc = v => { const g = document.querySelector('.m7-g'); if (g) g.dataset.foc = v; };
    F.addEventListener('focusin', e => foc({ desayuno: 'des', comidas: 'com' }[e.target.dataset.k] || '')); F.addEventListener('focusout', () => foc(''));
    F.addEventListener('submit', async e => { e.preventDefault(); const c = lee(); if (!Object.values(c).some(v => Array.isArray(v) ? v.length : v)) return toast('Aún no has escrito conclusiones');
      if (!await confirmarApp(`¿Publicar tus conclusiones? ${nom} las verá en su pestaña Nutrición. Tus observaciones de cada foto siguen siendo solo tuyas.`, 'Sí, publicar')) return;
      st.conc = c; if (!await st.guardar()) return; try { await publicarR7(f, c); est('Publicado', 'ok'); toast(`Publicado: ${nom} lo ve en Nutrición`); } catch (err) { fallo(err); } });
    render();
  }
  function m7Ir(id) {
    const f = S.ficha; S.sheetAuto?.guardar(); S.m7id = id; const d = $('#m7-det'), o = $('#m7-obs'); if (d) d.innerHTML = m7Det(f); if (o && S.m7st?.fid === f.id) o.innerHTML = m7Obs(f);
    document.querySelectorAll('.m7-t').forEach(t => t.classList.toggle('on', +t.dataset.id === id));
  }
  function m7Accion(k, b) {
    const f = S.ficha; if (!f) return;
    if (k === 'nuM7') { S.fichaSub = 'mesa7'; S.m7Tab = 'semana'; render(); window.scrollTo(0, 0); return formM7(); }
    if (k === 'nuM7Tab') { S.m7Tab = b.dataset.v; return render(); }
    if (k === 'nuM7Sel') return m7Ir(+b.dataset.id);
    if (k === 'nuM7Pasa') { const l = m7Lista(f), i = l.indexOf(m7Sel(f)); if (l.length) m7Ir(l[(i + +b.dataset.d + l.length) % l.length].id); return; }
    if (k === 'nuM7Lleva') { const x = m7Sel(f), t = $('#m7-obs textarea')?.value.trim(); if (!t) return toast('Escribe antes qué ves en esta comida'); const c = document.querySelector(`#f-m7 [data-k="${momDe(x, m7Lista(f)) === 'Desayuno' ? 'desayuno' : 'comidas'}"]`), ln = `${DIA3[fecha(x.fecha).getDay()]} ${fecha(x.fecha).getDate()}: ${t}`;
      if (c && !c.value.includes(ln)) { c.value = (c.value.trim() ? c.value.trim() + '\n' : '') + ln; c.dispatchEvent(new Event('input', { bubbles: true })); c.scrollIntoView({ block: 'nearest' }); } }
  }
  function formR7Conc() {
    if (Lado.vale()) return formM7();
    const f = S.ficha, c = ((f?.plan || []).find(z => z.clave === 'inc-registro7')?.datos || {}).conc || {}, pasos = c.pasos || [];
    abrirSheet(`<form class="stack" id="f-r7c"><h2>Conclusiones del registro de 7 días</h2><p class="small muted" style="margin-top:-8px">Privadas hasta que las publiques.</p>
      ${CONC.map(([k, t]) => `<label class="f">${t}<textarea data-k="${k}" rows="3">${esc(c[k] || '')}</textarea></label>`).join('')}
      <div class="stack" style="gap:6px"><b class="small">Primeros pasos para tener resultados rápidos (3–4)</b>${[0, 1, 2, 3].map(i => `<input type="text" data-p="${i}" value="${esc(pasos[i] || '')}" placeholder="Paso ${i + 1}">`).join('')}</div>
      <button class="btn full" type="submit" value="guardar">Guardar (privado)</button><button class="btn ghost full" type="submit" value="publicar">Guardar y publicar al alumno como «Análisis de tu registro»</button></form>`);
    $('#f-r7c').addEventListener('submit', async e => {
      e.preventDefault(); const pub = e.submitter?.value === 'publicar', conc = {}; document.querySelectorAll('#f-r7c [data-k]').forEach(t => { conc[t.dataset.k] = t.value.trim(); }); conc.pasos = [...document.querySelectorAll('#f-r7c [data-p]')].map(i => i.value.trim()).filter(Boolean);
      try {
        await guardarPriv7(f, d => { d.conc = conc; });
        if (pub) {
          await publicarR7(f, conc);
        }
        cerrarSheet(); toast(pub ? 'Publicado: lo ve en su pestaña Nutrición' : 'Conclusiones guardadas'); render();
      } catch (err) { fallo(err); }
    });
  }
  async function copiarR7() {
    const f = S.ficha, a = (S.c?.perfiles || []).find(p => p.id === f.id) || {}, r = resumenInc(f.plan || []), ini0 = S.r7ini || (r.inicio && r.inicio <= hoyISO() ? r.inicio : sumaDias(hoyISO(), -6)), dias = [...Array(7)].map((_, i) => sumaDias(ini0, i));
    const priv = (f.plan || []).find(z => z.clave === 'inc-registro7')?.datos || {}, obs = priv.obs || {}, c = priv.conc || {};
    const l = (f.comidas || []).filter(x => x.fecha >= dias[0] && x.fecha <= dias[6] && !x.compartido);
    const t = [`REGISTRO DE 7 DÍAS · ${a.nombre || ''} · ${dias[0]} a ${dias[6]}`, ...dias.map(d => { const z = l.filter(x => x.fecha === d).sort((p, q) => MOM7.findIndex(m => m[0] === momDe(p, l)) - MOM7.findIndex(m => m[0] === momDe(q, l)) || horaDe(p).localeCompare(horaDe(q))); return `\n${fLarga(d)}${z.length ? '' : ': sin registros'}\n` + z.map(x => `- ${ingDe(x) ? ingDe(x) + 'ª ingesta' : x.momento || 'Comida'}${horaDe(x) ? ' · ' + horaDe(x) : ''}${x.contexto ? ' · ' + x.contexto : ''}${notaLimpia(x) ? ' · Alumno: ' + notaLimpia(x) : ''}${(x.alimentos || []).length ? ' · ' + alimentosTxt(x) : ''}${obs[x.id] ? ' · Jesús: ' + obs[x.id] : ''}`).join('\n'); }),
      '\nCONCLUSIONES DE JESÚS', ...CONC.filter(([k]) => c[k]).map(([k, tt]) => `${tt}: ${c[k]}`), (c.pasos || []).length ? 'Primeros pasos:\n' + c.pasos.map((p, i) => `${i + 1}. ${p}`).join('\n') : ''].filter(v => v !== '').join('\n');
    try { await navigator.clipboard.writeText(t); toast('Copiado: pégalo en ChatGPT junto al resto de su información'); } catch (e) { abrirSheet(`<div class="stack"><h2>Copia este texto</h2><textarea rows="16" style="font-size:12px">${esc(t)}</textarea></div>`); }
  }
  const motor = { ALI, MOMENTOS, ctxDe, ctxDiaInfo, comidasPlan, objetivoComida, calcular, estadoAjuste, equivVisual, lim, catDe, rango, evita, avisoCena, buscaAli, esCenaIng, esArch, ordArch, carpetasDe, carpN, comidaAhora, notaCalc, formComida };
  return { motor, ctxMenos, excMax, exceso, CTX_COL, montarCalc, estadoAjuste, esCalc, colaRevisiones, metricasNutri, acuerdo, acuerdoDe, flexTxt, tarjetaTemporal, vSeguimientoCoach: aislar(vSeguimientoCoach), comidasPlan, flexMax, prioridad, txtReparto, nombresIng, coherencia, versionCtx, vCoherencia: aislar(vCoherencia), lineaCoh, fase, faseDe, faseCoach, mide, FASES, vSemana7: aislar(vSemana7), formImportar, formPlato, calcular, avisoCena, ALI, objetivoComida, equivVisual, vIncCoach: aislar(vIncCoach), vTabCoach: aislar(vTabCoach), vMesa7: aislar(vMesa7), fotosPend, rangoF, nFotos, focoCoach, formFotos, asuntosNutri, nbForm, semana1Activa: () => !!semana1(S.d?.nutri, S.d), vSemana1Hoy: aislar(() => vSemana1(S.d?.nutri, S.d, true)), formInc, esInc, guardarResumen, vista: aislar(vista), vCoach: aislar(vCoach), cargar, cargarFicha, cargarCoach, datosPrevia, nuevasDe, DOCS, esPdf, ctxDe, ctxDiaInfo, ponerHoy, ctxEnDiario };
})();
