/* ===== Crea tu plato y Tus creaciones (v731) =====
   Es la calculadora de siempre contada paso a paso: qué día tienes → qué comida → qué te apetece → cuánto. Los cálculos, los límites,
   la pauta de cena y las preferencias son los de nutricion.js (Nutricion.motor): aquí solo se enseña y se recoge.
   Una creación es una fila de comidas_registro, igual que antes: las carpetas las agrupan por comida. */
const Platos = (() => {
  const M = () => Nutricion.motor, $id = i => document.getElementById(i), DIR = 'img/platos/';
  const datos = () => S.d?.nutri || { plan: [], comidas: [] }, srv = () => S.d?.servicio || {};
  const V = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`, ATRAS = V('M15 5l-7 7 7 7'), ABAJO = V('M6 9l6 6 6-6'), CRUZ = V('M6 6l12 12M18 6L6 18');

  /* ---------- Ilustración de cada alimento (de lo más concreto a lo más general) ---------- */
  const IMG = [[/^pollo|^pavo \(|muslo|conejo/i, 'pollo'], [/lonchas \(listo|jam[oó]n york/i, 'lonchas'], [/serrano|cecina/i, 'serrano'], [/hamburguesa/i, 'hamburguesa'], [/picada/i, 'picada'], [/cerdo/i, 'cerdo'], [/ternera|cordero/i, 'ternera'], [/salchicha/i, 'salchichas'], [/bacon/i, 'bacon'],
    [/lata|escurrid[oa]s?\)|bacalao en conserva/i, 'lata'], [/salm[oó]n/i, 'salmon'], [/at[uú]n/i, 'atun'], [/caballa|azules/i, 'azul'], [/pescado|dorada/i, 'merluza'], [/gamba|marisco|calamar|pulpo|molusco/i, 'gambas'], [/claras/i, 'claras'], [/huevo/i, 'huevos'], [/tofu/i, 'tofu'], [/seit[aá]n/i, 'seitan'], [/edamame|guisante/i, 'guisantes'], [/prote[ií]na en polvo|crema de arroz/i, 'polvo'],
    [/tortitas de arroz/i, 'tortitas-arroz'], [/tortitas de ma[ií]z/i, 'tortitas-maiz'], [/arroz integral/i, 'integral'], [/arroz/i, 'arroz'], [/pasta|macarr/i, 'pasta'], [/[ñn]oqui/i, 'noquis'], [/quinoa|cusc[uú]s/i, 'quinoa'], [/pan integral/i, 'pan-integral'], [/^pan |biscote/i, 'pan'], [/avena \(|copos|muesli|cereales|harina de avena/i, 'copos'], [/wrap/i, 'wrap'], [/galleta/i, 'galletas'], [/patata|yuca/i, 'patata'], [/boniato/i, 'boniato'], [/lenteja/i, 'lentejas'], [/garbanzo/i, 'garbanzos'], [/alubia|soja en grano/i, 'alubias'], [/ma[ií]z/i, 'maiz'],
    [/pl[aá]tano/i, 'platano'], [/manzana/i, 'manzana'], [/mandarina/i, 'mandarina'], [/naranja/i, 'naranja'], [/fresa/i, 'fresas'], [/frambuesa/i, 'frambuesas'], [/ar[aá]ndano/i, 'arandanos'], [/uvas/i, 'uvas'], [/pera$/i, 'pera'], [/kiwi/i, 'kiwi'], [/melocot|nectarina|albaricoque/i, 'melocoton'], [/pi[ñn]a/i, 'pina'], [/mango/i, 'mango'], [/sand[ií]a/i, 'sandia'], [/mel[oó]n/i, 'melon'], [/cereza/i, 'cerezas'], [/ciruela/i, 'ciruela'], [/higo/i, 'higos'], [/granada/i, 'granada'], [/d[aá]til/i, 'datiles'], [/pasas/i, 'pasas'], [/mermelada/i, 'mermelada'], [/miel/i, 'miel'],
    [/leche de coco/i, 'yogur'], [/aceite/i, 'aceite'], [/aguacate/i, 'aguacate'], [/guacamole/i, 'verde'], [/hummus/i, 'hummus'], [/crema de/i, 'crema'], [/nueces/i, 'nueces'], [/almendra|frutos secos/i, 'almendras'], [/cacahuete/i, 'cacahuetes'], [/pistacho/i, 'pistachos'], [/anacardo/i, 'anacardos'], [/avellana/i, 'avellanas'], [/semilla/i, 'semillas'], [/aceituna/i, 'aceitunas'], [/chocolate/i, 'chocolate'], [/cacao/i, 'cacao'], [/coco/i, 'coco'], [/mantequilla/i, 'mantequilla'], [/mayonesa|nata|philadelphia/i, 'yogur'],
    [/cottage|reques|batido|yogur|k[eé]fir/i, 'yogur'], [/burgos|mozzarella (fresca|rall)|cabra/i, 'queso-fresco'], [/queso|gouda|mozzarella/i, 'queso'], [/bebida/i, 'bebida'], [/leche/i, 'leche'], [/champi/i, 'champinones'], [/zanahoria|calabaza/i, 'zanahoria'], [/tomate/i, 'tomates'], [/espinaca/i, 'espinacas'], [/calabac/i, 'calabacin'], [/verdura|br[oó]coli/i, 'brocoli'], [/merluza|bacalao|lubina|rape|lenguado|emperador|pescado/i, 'merluza'], [/pollo|pavo|pechuga/i, 'pollo'], [/lechuga|ensalada|r[uú]cula|can[oó]nigo/i, 'espinacas'], [/\bpan\b|tostada/i, 'pan'], [/avena/i, 'copos'], [/jam[oó]n/i, 'serrano'], [/pera/i, 'pera']];
  const img = n => DIR + (IMG.find(([re]) => re.test(n || ''))?.[1] || 'plato-vacio') + '.webp', hayImg = n => IMG.some(([re]) => re.test(n || ''));
  /* «Pollo (pechuga) en crudo» → «Pollo» + «pechuga, en crudo»: el nombre corto se lee de un vistazo y cómo se pesa no se pierde */
  function nombre(n) {
    let t = String(n || ''), s = []; if (/^(Frutos secos|Edamame|At[uú]n al)/i.test(t)) return { t: t.replace(/ variados.*/, '').replace(/ cocido.*/, '').replace(/ \(.*/, ''), s: /escurrid/.test(t) ? 'escurrido' : '' }; t = t.replace(/\s*\(([^)]*)\)/g, (m, x) => { if (/pechuga|sin cocer|pelad|escurrid|pulpa|polvo|lata/i.test(x)) s.push(x.replace('sin cocer', 'en seco')); return ''; });
    t = t.replace(/\s+(en crudo|cocid[oa]s?|cocinad[oa]s?|crud[oa]s?|sec[oa]s?|en lonchas)(?=\s|$)/gi, (m, x) => { if (!s.includes('en seco')) s.push(/^coci/i.test(x) ? 'ya ' + x.toLowerCase() : x.toLowerCase()); return ''; });
    t = t.replace(/\s+(virgen extra|100 %|natural)$/i, '').replace(/^Carne picada.*mixta.*/i, 'Picada mixta').replace(/^Carne picada.*/i, 'Carne picada').replace(/^Verdura variada.*/i, 'Verdura').replace(/^Otros pescados azules.*/i, 'Pescado azul').replace(/^Queso fresco tipo Burgos/i, 'Queso Burgos').replace(/^Pasta corta/i, 'Macarrones').replace(/^Pasta larga/i, 'Espaguetis').trim();
    return { t, s: s.join(', ') };
  }
  const corto = n => nombre(n).t;

  /* ---------- El plato dibujado con lo que lleva de verdad ---------- */
  const SITIO = { P: [[180, 112], [238, 210]], C: [[106, 212], [110, 118]], V: [[238, 210], [172, 266], [246, 126]], G: [[172, 266], [106, 116]], L: [[246, 126], [172, 266]] }, ANCHO_AL = { P: 172, C: 138, V: 122, G: 74, L: 104 };
  function lugares(al) { const us = new Set(), T = Object.values(SITIO).flat(); return al.map(x => { const z = [...(SITIO[x.t] || SITIO.L), ...T].find(p => !us.has(p.join())) || [172, 178]; us.add(z.join()); return z; }); }
  function plato(al, o = {}) {   /* al = [{ n, t, g, ref }] */
    if (o.foto) return `<span class="pl-pl foto"><img src="${esc(o.foto)}" alt="" loading="lazy"></span>`;
    const Z = lugares(al), solo = al.length === 1;
    return `<span class="pl-pl${o.cls ? ' ' + o.cls : ''}"${o.aria ? ` role="img" aria-label="${esc(o.aria)}"` : ' aria-hidden="true"'}><img class="b" src="${DIR}_plato.webp" alt="">${al.map((x, i) => { const e = x.g && x.ref ? Math.min(1.2, Math.max(.6, Math.sqrt(x.g / x.ref))) : 1, w = Math.min(ANCHO_AL[x.t] * e, 176) * (solo ? 1.25 : 1), [cx, cy] = solo ? [172, 178] : Z[i];
      return `<img class="f${o.nuevo === i ? ' cae' : ''}" src="${img(x.n)}" alt="" style="left:${(cx / 344 * 100).toFixed(1)}%;top:${(cy / 357 * 100).toFixed(1)}%;width:${(w / 344 * 100).toFixed(1)}%">`; }).join('')}${o.dentro || ''}</span>`;
  }
  const deSel = (sel, gr) => sel.map((s, i) => { const l = M().lim(s.a); return { n: s.a.n, t: M().catDe(s.a), g: gr?.[i], ref: (l.min + l.max) / 2.2 || 100 }; });
  const gDe = q => { const m = /(\d+(?:[.,]\d+)?)/.exec(q || ''); return m ? numero(m[1]) : null; };
  const deFila = x => (x.alimentos || []).map(a => { const b = M().buscaAli(a.n), l = b && M().lim(b); return { n: a.n, t: b ? M().catDe(b) : 'V', g: a.g ?? gDe(a.q), ref: l ? (l.min + l.max) / 2.2 : 100, q: a.q, b }; });
  const platoFila = (x, o) => { const u = fotosDe(x)[0] && fotoUrl(fotosDe(x)[0]), al = deFila(x); return plato(al.slice(0, 5), { ...o, foto: u || (!al.some(a => hayImg(a.n)) ? '' : null) || null }); };
  const COM = { Desayuno: ['#F3CF5E', '#D9AC2C', '#2B2104', '_desayuno'], 'Media mañana': ['#FFE9B0', '#E8C868', '#2B2104', '_merienda'], Comida: ['#0066FF', '#0047C2', '#FFFFFF', '_comida'], Merienda: ['#BFD8FF', '#8FB6F2', '#0A1838', '_merienda'], Cena: ['#16307E', '#0C1F5A', '#FFFFFF', '_cena'], Otro: ['#E6EBF4', '#C5CEDF', '#0A1838', '_tortilla'] };
  const comDe = n => COM[n] || COM[Object.keys(COM).find(k => norm(n).startsWith(norm(k)))] || COM.Otro;
  const tuCom = n => /^comida \d/i.test(n) ? `tu ${n.toLowerCase()}` : `tu ${n.toLowerCase()}`;
  const autoNombre = sel => { const n = sel.filter(s => M().catDe(s.a) !== 'G').map((s, i) => i ? corto(s.a.n).toLowerCase() : corto(s.a.n)); const largo = n.length > 2 ? `${n[0]} con ${n[1]} y ${n[2]}` : ''; return largo ? (largo.length <= 32 ? largo : `${n[0]} con ${n[1]}`) : n.join(' con ') || (sel[0] ? corto(sel[0].a.n) : 'Mi plato'); };

  /* ---------- Pantalla completa ---------- */
  function capa() { let e = $id('platos'); if (!e) { document.body.insertAdjacentHTML('beforeend', '<div id="platos" class="pl" role="dialog" aria-modal="true" aria-label="Tus platos" hidden></div>'); e = $id('platos'); escucha(e); } return e; }
  let foco0 = null;
  function abre(o) { const e = capa(); if (e.hidden) foco0 = document.activeElement; S.pl = { ...o }; e.hidden = false; document.documentElement.classList.add('pl-on'); pinta(true); }
  function cierra() { const e = $id('platos'); if (!e || e.hidden) return; e.hidden = true; e.innerHTML = ''; S.pl = null; document.documentElement.classList.remove('pl-on'); try { foco0?.focus?.(); } catch (er) { } }
  const solover = () => S.modo === 'coach' || S.vista || S.prueba;

  /* Empezar un plato: si ya se sabe qué día tiene hoy, se salta esa pregunta (se puede cambiar arriba) */
  function crear(o = {}) {
    const l = M().ctxDe(datos()); if (!l.length) return toast('Jesús aún está preparando tus tipos de día. En cuanto estén, podrás crear tus platos');
    const I = M().ctxDiaInfo(datos()), st = { v: 'crear', ctx: I.i >= 0 ? I.i : null, hoy: I, k: 0, sel: [], act: 0, q: '', cat: '', nom: null, paso: I.i >= 0 ? 2 : 1, vuelve: S.pl?.v && S.pl.v !== 'crear' ? { ...S.pl } : null, ...o };
    if (o.mom && st.ctx != null) { const P = comidas(st), k = P.items.findIndex(z => norm(z.n) === norm(o.mom)); if (k >= 0) { st.k = k; if (!o.paso) st.paso = 3; } }
    abre(st);
  }
  const comidas = st => { const l = M().ctxDe(datos()), c = l[Math.min(st.ctx ?? 0, l.length - 1)]; return M().comidasPlan(c, +c.ing || comidasDia(srv())); };
  function cuenta(st) {
    const l = M().ctxDe(datos()), c = l[st.ctx], P = comidas(st), k = Math.min(st.k, P.n - 1), obj = M().objetivoComida(c, k, P.n), r = st.sel.length ? M().calcular(st.sel, obj) : null;
    return { c, P, k, it: P.items[k], obj, r, cena: M().esCenaIng(P, k), E: r ? M().estadoAjuste(st.sel, r, obj) : null };
  }
  /* Lo que usa de verdad va primero: se cuenta en sus propias creaciones */
  let usos = null;
  const uso = n => { if (!usos) { usos = {}; (datos().comidas || []).forEach(x => (x.alimentos || []).forEach(a => { usos[a.n] = (usos[a.n] || 0) + 1; })); } return usos[n] || 0; };
  const SIN = { hidrato: 'arroz pasta patata pan boniato', carne: 'pollo pavo ternera cerdo hamburguesa', pescado: 'merluza salmón atún caballa dorada sardina gamba', legumbre: 'lenteja garbanzo alubia guisante', macarrones: 'pasta', espagueti: 'pasta larga', merluza: 'pescado blanco', bacalao: 'pescado blanco', brocoli: 'verdura', ensalada: 'verdura', lechuga: 'verdura', espinacas: 'verdura', calabacin: 'verdura', judias: 'verdura', pepino: 'verdura', gambas: 'gamba marisco', avena: 'avena', fruta: 'plátano manzana naranja fresa kiwi pera', queso: 'queso mozzarella gouda', leche: 'leche bebida', tostada: 'pan', cafe: 'leche' };
  function halla(st, C) {
    const usados = new Set(st.sel.map(s => s.a.n)), vale = a => !M().evita(a.n) && !usados.has(a.n), q = norm(st.q.trim());
    const base = M().ALI.filter(vale), tiene = t => st.sel.some(s => M().catDe(s.a) === t);
    if (q) { const ex = Object.keys(SIN).find(k => k.startsWith(q) && q.length > 2), w = ex ? norm(SIN[ex]).split(' ') : []; const nt = a => norm(a.n);
      return base.filter(a => nt(a).includes(q) || w.some(x => nt(a).includes(x))).sort((x, y) => nt(y).startsWith(q) - nt(x).startsWith(q) || uso(y.n) - uso(x.n) || M().rango(x) - M().rango(y)).slice(0, 18); }
    const cat = st.cat, malo = a => C.cena && M().avisoCena(a) ? 1 : 0, orden = (x, y) => malo(x) - malo(y) || uso(y.n) - uso(x.n) || M().rango(x) - M().rango(y);
    if (cat) return base.filter(a => M().catDe(a) === cat).sort(orden);
    const falta = ['P', 'C', 'V', 'G'].filter(t => !tiene(t)), T = falta.length ? falta : ['V', 'C', 'G', 'P'], L = T.map(t => base.filter(a => M().catDe(a) === t && !malo(a)).sort(orden)), out = [];
    for (let i = 0; out.length < 12 && i < 12; i++) L.forEach(l => { if (l[i] && out.length < 12) out.push(l[i]); });
    return out;
  }
  const NOM_T = { P: 'una proteína', C: 'un hidrato', V: 'una verdura', G: 'una grasa' };
  function pista(st, C, L) {
    if (st.q) return [L.length ? 'Tócalo y cae en tu plato' : 'No encuentro ese alimento. Prueba con otro nombre', L.length ? '' : 'av'];
    const av = C.cena && st.sel.map(s => [s, M().avisoCena(s.a)]).find(x => x[1]); if (av) return [av[1].m, 'av'];
    if (!st.sel.length) return ['¿Qué te apetece hoy?', ''];
    const f = ['P', 'C', 'V', 'G'].filter(t => !st.sel.some(s => M().catDe(s.a) === t)); return f.length ? [`Le falta ${f.map(t => NOM_T[t]).join(', ').replace(/, ([^,]*)$/, ' y $1')}`, ''] : ['Ya lo tienes todo', 'ok'];
  }
  const aro = C => { const p = C.r ? Math.min(1, C.r.tot.kcal / Math.max(1, C.obj.kcal)) : 0, de = C.r && C.r.tot.kcal > C.obj.kcal * 1.09; return `<svg class="pl-aro${de ? ' pasa' : ''}" viewBox="0 0 344 357" aria-hidden="true"><circle cx="172" cy="178.500" r="170"/><circle class="v" cx="172" cy="178.500" r="170" pathLength="100" stroke-dasharray="100" stroke-dashoffset="${(100 - p * 100).toFixed(1)}" transform="rotate(-90 172 178.500)"/></svg>`; };
  const txtG = (a, g) => Medida.txt(a, g);

  function vCrear(st) {
    const l = M().ctxDe(datos()), pasos = `<div class="pl-top"><button type="button" class="pl-ic" data-pl="atras" aria-label="Atrás">${ATRAS}</button><div class="pl-bar" role="img" aria-label="Paso ${st.paso} de 4">${[1, 2, 3, 4].map(n => `<i class="${n <= st.paso ? 'on' : ''}"></i>`).join('')}</div><button type="button" class="pl-ic" data-pl="cierra" aria-label="Cerrar">${CRUZ}</button></div>`;
    const res = st.paso > 1 ? `<div class="pl-res"><button type="button" data-pl="paso" data-n="1" aria-label="Cambiar tipo de día">${esc(l[st.ctx].n)}${ABAJO}</button>${st.paso > 2 ? `<button type="button" data-pl="paso" data-n="2" aria-label="Cambiar de comida">${esc(cuenta(st).it.n)}${ABAJO}</button>` : ''}</div>` : '';
    if (st.paso === 1) {
      const cs = l.map(c => +c.c || 0), mx = Math.max(...cs), mn = Math.min(...cs), COL = [['#0066FF', '#fff'], ['#F3CF5E', '#2B2104'], ['#FFFFFF', '#0A1838'], ['#BFD8FF', '#0A1838'], ['#16307E', '#fff'], ['#FFE9B0', '#2B2104']];
      return `${pasos}<h1>¿Qué día tienes hoy?</h1><div class="pl-dias">${l.map((c, i) => { const v = mx > mn ? ((+c.c || 0) - mn) / (mx - mn) : .5, [f, t] = COL[i % 6]; return `<button type="button" data-pl="dia" data-i="${i}" style="background:${f};color:${t}"><span class="grow"><b>${esc(c.n)}</b><small>${mx === mn ? `${fmtNum(+c.kcal || 0, 0)} kcal` : v > .8 ? 'Te toca más hidrato' : v < .2 ? 'Te toca menos hidrato' : 'Te toca algo de hidrato'}</small></span><img src="${DIR}arroz.webp" alt="" style="width:${Math.round(66 + v * 62)}px"></button>`; }).join('')}</div><img class="pl-fondo" src="${DIR}_plato.webp" alt="">`;
    }
    if (st.paso === 2) {
      const P = comidas(st), ah = M().comidaAhora(P), ex = Nutricion.exceso(), I = st.hoy || {};
      const nota = I.de === 'exceso' && I.i === st.ctx ? `<p class="pl-nota">Hoy tienes un exceso, así que calculo con tu día de menos calorías.</p>` : '';
      return `${pasos}${res}<h1>¿Qué comida montas?</h1>${nota}<div class="pl-coms">${P.items.map((z, k) => { const [f, , t, im] = comDe(z.n), e = ex && norm(ex.com) === norm(z.n); return `<button type="button" data-pl="com" data-k="${k}" style="background:${f};color:${t}"${e ? ' disabled' : ''}><b>${esc(z.n)}</b><small>${e ? 'Aquí va tu exceso' : k === ah ? 'Te toca ahora' : `${fmtNum(z.kcal ?? 4 * ((z.p || 0) + (z.c || 0)) + 9 * (z.g || 0), 0)} kcal`}</small><img src="${DIR}${im}.webp" alt=""></button>`; }).join('')}</div><img class="pl-fondo b" src="${DIR}_plato.webp" alt="">`;
    }
    const C = cuenta(st);
    if (st.paso === 3) return `${pasos}${res}<div class="pl-mesa">${plato(deSel(st.sel, C.r?.gr), { nuevo: st.nuevo, aria: st.sel.length ? 'Tu plato: ' + st.sel.map(s => corto(s.a.n)).join(', ') : 'Tu plato, vacío' })}${aro(C)}</div>
      <div class="pl-hoja tres"><label class="pl-bus">${V('M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500L20 20')}<input type="search" id="pl-q" value="${esc(st.q)}" placeholder="Busca un alimento" autocomplete="off" enterkeyhint="search" aria-label="Busca un alimento"></label>
        <div class="pl-cats" role="group" aria-label="Tipo de alimento">${[['', 'Para ti'], ['P', 'Proteína'], ['C', 'Hidratos'], ['V', 'Verdura'], ['G', 'Grasas']].map(([k, t]) => `<button type="button" data-pl="cat" data-c="${k}" aria-pressed="${(st.cat || '') === k}">${t}</button>`).join('')}</div>
        <div id="pl-lista">${vLista(st, C)}</div></div><div class="pl-pie"><button type="button" class="pl-b${st.sel.length ? '' : ' off'}" data-pl="paso" data-n="4"${st.sel.length ? '' : ' disabled'}>${st.sel.length ? 'Ver mi plato' : 'Elige tu primer alimento'}</button></div>`;
    return pasos + res + vCantidades(st, C);
  }
  function vLista(st, C) {
    const L = halla(st, C), [t, c] = pista(st, C, L);
    return `<p class="pl-pis ${c}" aria-live="polite">${esc(t)}</p>${st.sel.length && !st.q ? `<div class="pl-pue">${st.sel.map((s, i) => `<button type="button" data-pl="quita" data-i="${i}" aria-label="Quitar ${esc(corto(s.a.n))}">${esc(corto(s.a.n))}${CRUZ}</button>`).join('')}</div>` : ''}
      <div class="pl-ali">${L.map(a => { const N = nombre(a.n); return `<button type="button" data-pl="pon" data-n="${esc(a.n)}"><img src="${img(a.n)}" alt="" loading="lazy"><b>${esc(N.t)}</b>${N.s ? `<small>${esc(N.s)}</small>` : ''}</button>`; }).join('')}</div>`;
  }
  function vCantidades(st, C) {
    const r = C.r, al = deSel(st.sel, r.gr), Z = lugares(al), i = Math.min(st.act, st.sel.length - 1), s = st.sel[i], g = r.gr[i], N = nombre(s.a.n), n = tuCom(C.it.n), E = C.E;
    const tags = st.sel.map((x, j) => { const [cx, cy] = st.sel.length === 1 ? [172, 300] : Z[j]; return `<button type="button" class="pl-tag${j === i ? ' on' : ''}" data-pl="act" data-i="${j}" aria-pressed="${j === i}" aria-label="${esc(corto(x.a.n))}: ${r.gr[j] ? txtG(x.a, r.gr[j]) : 'no hace falta'}. Cambiar" style="left:${cx < 140 ? 8 : cx > 210 ? 90 : 50}%;top:${(cy < 150 ? (cx < 140 ? 17 : 12) : cy > 240 ? 95 : 77)}%"><span>${r.gr[j] ? `${txtG(x.a, r.gr[j])}<small>${Medida.gramos(r.gr[j])}</small>` : 'Nada'}</span></button>`; }).join('');
    const est = E.nivel !== 'fuera' ? ['ok', `Un plato equilibrado para ${n}`] : r.faltan.length ? ['av', `Le falta ${r.faltan.map(m => ({ p: 'proteína', c: 'hidrato', g: 'grasa' })[m]).join(' y ')} para ${n}`] : ['av', E.d.kcal > 0 ? `Te pasas un poco para ${n}` : `Se queda corto para ${n}`];
    const av = C.cena ? M().avisoCena(s.a) : null, tip = [av && `${av.m} Mejor: ${av.alt.slice(0, 3).map(x => corto(x).toLowerCase()).join(', ')}.`, E.causa && `Lo mueven los ${txtG(st.sel[E.causa.i].a, E.causa.fijo)} de ${corto(E.causa.n).toLowerCase()} que has puesto tú.`, !av && !E.causa && E.nivel === 'fuera' && (r.faltan.length ? `Añade más o menos ${r.faltan.map(m => `${Medida.falta(m, C.obj[m] - r.tot[m])}`).join(' y ')}. Mejor con otro alimento que con más cantidad de lo mismo.` : /^Te pasas/.test(r.avisos[0] || '') ? r.avisos[0].replace(/~\d+ g de /, 'un poco de ') : '')].filter(Boolean)[0];
    const mac = (k, t, c) => `<span><b>${t}</b><i><u style="width:${Math.min(100, C.obj[k] ? r.tot[k] / C.obj[k] * 100 : 0)}%;background:${c}"></u></i><small>${!(C.obj[k] >= 5) ? 'Sin objetivo' : E.nivel !== 'fuera' ? 'Bien' : r.faltan.includes(k) ? 'Le falta' : r.tot[k] > C.obj[k] * (k === 'g' ? 1.25 : 1.15) + 2 ? 'Te pasas' : 'Bien'}</small></span>`;
    const D = Medida.de(s.a), edo = /en crudo|ya cocid[oa]s?|ya cocinad[oa]s?|en seco|pelad[oa]s?/.exec(N.s || '')?.[0], expl = D.x ? D.x + (edo ? `, ${edo}` : '') : edo ? edo[0].toUpperCase() + edo.slice(1) : '';
    return `<div class="pl-mesa g">${plato(al, { dentro: tags, aria: 'Tu plato' })}${aro(C)}</div>
      <div class="pl-hoja cuatro">${st.ok ? `<div class="pl-ok"><b>${esc(st.nom || autoNombre(st.sel))}</b><span>Guardado en tu carpeta de ${esc(st.ok)}. Cuando quieras repetirlo, aquí lo tienes.</span></div>` : `<label class="pl-nom">Ponle nombre a tu plato<input type="text" id="pl-nom" value="${esc(st.nom ?? autoNombre(st.sel))}" maxlength="60" autocomplete="off"></label>
        <div class="pl-can"><span class="grow"><small>${esc(N.t)}</small><b class="md" aria-live="polite">${g ? esc(txtG(s.a, g)) : 'No hace falta'}</b>${g ? `<label class="md-2"><input type="text" inputmode="decimal" id="pl-g" value="${Medida.gramos(g).replace(' g', '')}" aria-label="Gramos de ${esc(N.t)}"> g</label>` : ''}</span><button type="button" data-pl="menos" aria-label="Menos cantidad">${V('M5 12h14')}</button><button type="button" data-pl="mas" aria-label="Más cantidad">${V('M5 12h14M12 5v14')}</button></div>
        <div class="md-f">${g ? Medida.dibujo(s.a, g, img(s.a.n)) : ''}<span class="grow"><span>${!g ? 'Ya lo cubren los demás alimentos.' : esc(expl || 'Por piezas, sin complicarte')}</span></span></div>
        ${s.fijo != null ? '<button type="button" class="pl-lk" data-pl="suelta">Volver a la cantidad que te calculo yo</button>' : ''}`}
        <p class="pl-est ${est[0]}" aria-live="polite">${esc(est[1])}</p>${tip && !st.ok ? `<p class="pl-tip">${esc(tip)}</p>` : ''}
        <div class="pl-mac">${mac('p', 'Proteína', '#0066FF')}${mac('c', 'Hidratos', '#D4AF37')}${mac('g', 'Grasas', '#7FA9E8')}</div>
        <p class="pl-peq">Tu mano es una guía, no una báscula. Busca un plato equilibrado, que te guste y que puedas repetir. Si tu plan dice otra cantidad, manda tu plan.</p></div>
      <div class="pl-pie dos">${st.ok ? '<button type="button" class="pl-b sec" data-pl="carpetas">Ver mis creaciones</button><button type="button" class="pl-b oro" data-pl="cierra">Listo</button>' : `<button type="button" class="pl-b sec" data-pl="paso" data-n="3">Añadir algo</button><button type="button" class="pl-b" data-pl="guarda">Guardar mi creación</button>`}</div>`;
  }

  /* ---------- Tus creaciones: carpetas → platos → plato ---------- */
  const clave = x => norm(x.plato || (x.alimentos || []).map(a => a.n).sort().join('|'));
  function creaciones() {   /* cada plato sale una vez, aunque lo haya repetido */
    const L = (datos().comidas || []).filter(M().esArch).sort(M().ordArch), m = new Map(); L.forEach(x => { const k = x.momento + '·' + (clave(x) || x.id); if (m.has(k)) m.get(k).n++; else m.set(k, { x, n: 1 }); }); return [...m.values()];
  }
  const tit = x => x.plato || autoNombre((x.alimentos || []).map(a => M().buscaAli(a.n)).filter(Boolean).map(a => ({ a }))) || x.momento;
  function vCarpetas() {
    const T = creaciones(), noms = M().carpetasDe(M().carpN(S.d), (datos().comidas || []).filter(M().esArch)); pideFotos(T.map(z => z.x));
    return `<div class="pl-top"><button type="button" class="pl-ic" data-pl="cierra" aria-label="Volver">${ATRAS}</button><h1 class="grow">Tus creaciones</h1><button type="button" class="pl-mas" data-pl="crear" aria-label="Crear un plato nuevo">${V('M12 5v14M5 12h14')}</button></div>
      <div class="pl-carps">${noms.map((m, i) => { const [f, at, t] = comDe(m), l = T.filter(z => z.x.momento === m); return `<button type="button" class="pl-carp" data-pl="carpeta" data-m="${esc(m)}" style="--f:${f};--a:${at};color:${t};z-index:${i + 1}" aria-label="${esc(m)}, ${l.length} ${l.length === 1 ? 'plato' : 'platos'}"><span class="at"></span>${l.slice(0, 3).map((z, k) => `<span class="ph" style="left:${[8, 34, 60][k + (l.length === 1 ? 1 : 0)]}%;transform:rotate(${[-7, 4, 9][k]}deg)">${platoFila(z.x)}</span>`).join('')}<span class="de"><b>${esc(m)}</b><small>${l.length ? `${l.length} ${l.length === 1 ? 'plato' : 'platos'}` : 'Vacía, estrénala'}</small></span></button>`; }).join('')}</div>`;
  }
  function vCarpeta(st) {
    const [f, at, t] = comDe(st.m), T = creaciones().filter(z => z.x.momento === st.m), cx = [...new Set(T.map(z => z.x.contexto).filter(Boolean))], fil = cx.includes(st.fil) ? st.fil : '', L = fil ? T.filter(z => z.x.contexto === fil) : T; pideFotos(L.map(z => z.x));
    return `<div class="pl-lado" style="--f:${f};--a:${at};--t:${t}"><div class="pl-top"><button type="button" class="pl-ic" data-pl="carpetas" aria-label="Volver a las carpetas">${ATRAS}</button><h1 class="grow">${esc(st.m)}</h1></div>
      ${cx.length > 1 ? `<div class="pl-fil" role="group" aria-label="Tipo de día">${[['', 'Todos'], ...cx.map(c => [c, c])].map(([v, x]) => `<button type="button" data-pl="fil" data-c="${esc(v)}" aria-pressed="${v === fil}">${esc(x)}</button>`).join('')}</div>` : ''}
      ${L.length ? `<div class="pl-gal">${L.map(z => `<button type="button" data-pl="ver" data-id="${z.x.id}">${platoFila(z.x)}<b>${esc(tit(z.x))}</b><small>${z.n > 1 ? `Lo has hecho ${z.n} veces` : esc(deFila(z.x).filter(a => a.q).slice(0, 2).map(a => `${a.b && a.g ? txtG(a.b, a.g) : a.q} de ${corto(a.n).toLowerCase()}`).join(' y ') || fCorta(z.x.fecha))}</small></button>`).join('')}</div>` : `<div class="pl-vacia">${plato([])}<b>Aún no hay nada aquí</b><span>Crea tu primer plato y lo tendrás siempre a mano.</span></div>`}</div>
      <div class="pl-pie claro" style="--f:${f}"><button type="button" class="pl-b nav" data-pl="crear" data-m="${esc(st.m)}">Crear un plato nuevo</button></div>`;
  }
  function vPlato(st) {
    const x = (datos().comidas || []).find(z => z.id === st.id); if (!x) return vCarpetas();
    const [f, at, t] = comDe(x.momento), l = M().ctxDe(datos()), al = deFila(x), entero = al.length && al.every(a => a.b) && l.length, I = M().ctxDiaInfo(datos());
    const orig = l.findIndex(c => norm(c.n) === norm(x.contexto)), ci = st.ctx ?? (entero ? (I.i >= 0 ? I.i : orig) : -1), otro = entero && ci >= 0 && ci !== orig; let g = al.map(a => a.g);
    if (entero && ci >= 0 && (otro || al.some(a => a.g == null))) { const P = M().comidasPlan(l[ci], +l[ci].ing || comidasDia(srv())), k = Math.max(0, P.items.findIndex(z => norm(z.n) === norm(x.momento))); g = M().calcular(al.map(a => ({ a: a.b })), M().objetivoComida(l[ci], k, P.n)).gr; }
    st._g = g; st._c = ci >= 0 ? l[ci].n : x.contexto; const u = fotosDe(x)[0] && fotoUrl(fotosDe(x)[0]); pideFotos([x]);
    return `<div class="pl-lado plato" style="--f:${f};--a:${at};--t:${t}"><span class="pl-sol"></span><div class="pl-top"><button type="button" class="pl-ic" data-pl="carpeta" data-m="${esc(x.momento)}" aria-label="Volver a ${esc(x.momento)}">${ATRAS}</button><h1 class="grow">${esc(tit(x))}</h1></div>
      ${entero && l.length > 1 ? `<div class="pl-fil" role="group" aria-label="Cantidades para">${l.map((c, i) => `<button type="button" data-pl="plctx" data-i="${i}" aria-pressed="${i === ci}">${esc(c.n)}</button>`).join('')}</div>` : ''}
      <div class="pl-mesa g">${plato(al.map((a, i) => ({ ...a, g: g[i] })), { foto: u, aria: tit(x) })}</div></div>
      <div class="pl-hoja ver">${al.map((a, i) => { const N = nombre(a.n); return `<div class="pl-li"><img src="${img(a.n)}" alt=""><span class="grow"><b>${esc(N.t)}</b>${N.s ? `<small>${esc(N.s)}</small>` : ''}${a.b && g[i] ? `<small>${Medida.gramos(g[i])}</small>` : ''}</span>${a.b && g[i] && Medida.de(a.b).k !== 'pieza' ? Medida.uno(Medida.de(a.b).k) : ''}<b class="n">${a.b ? (g[i] ? esc(txtG(a.b, g[i])) : g[i] === 0 ? 'Nada' : '') : esc(a.q || '')}</b></div>`; }).join('') || `<p class="pl-tip">${esc(x.nota || 'Guardaste este plato con una foto.')}</p>`}
        ${x.coach_nota ? `<div class="ob-je"><img src="icons/coach.jpg" alt="Jesús"><p>${esc(x.coach_nota)}</p></div>` : ''}
        <div class="pl-acc"><button type="button" class="pl-lk" data-pl="ensena" data-id="${x.id}"${x.compartido ? ' disabled' : ''}>${x.coach_estado === 'anadido' ? 'Jesús lo ha añadido a tu plan' : x.compartido ? 'Jesús ya lo tiene' : 'Enseñárselo a Jesús'}</button><button type="button" class="pl-lk" data-pl="editar" data-id="${x.id}">Editar, foto o borrar</button></div></div>
      <div class="pl-pie dos">${al.some(a => a.b) ? `<button type="button" class="pl-b nav" data-pl="cambia" data-id="${x.id}">Cambiar algo</button>` : ''}${st.ok ? '<button type="button" class="pl-b oro" data-pl="cierra">Apuntado en tu día de hoy</button>' : `<button type="button" class="pl-b" data-pl="come" data-id="${x.id}">Comerlo hoy</button>`}</div>`;
  }
  /* ---------- Portada de Nutrición: su foco, su plato y lo que puede hacer ahora ----------
     Mismo orden que Hoy y Entreno: arriba, una sola cosa que mirar; debajo, crear y sus creaciones; el resto, después */
  function inicio(d, p) {
    const s = d?.servicio || {}, hoy = hoyISO(), P = proceso(s), f = s.foco, b = p?.de === 'bloque' ? NuBloques.actual(s, hoy) : null, libre = p?.de === 'foco' && f?.tipo === 'libre', D = d.diario || [];
    const val = x => { const r = D.find(z => z.fecha === x); return b ? NuBloques.val(r) : r?.foco_ok ?? null; }, vh = val(hoy);
    let dots = '', linea = p?.cuando || '', bot = '';
    if (b || libre) {
      const ini = b ? b.ini : f.desde || sumaDias(hoy, -6), dur = b ? 7 * b.sem : +f.dias || 14, n = Math.min(14, Math.max(7, dur)), pas = Math.max(0, Math.round((fecha(hoy) - fecha(ini)) / 864e5)), d0 = sumaDias(ini, Math.max(0, pas - n + 1));
      const L = [...Array(n)].map((_, i) => { const x = sumaDias(d0, i), v = x <= hoy ? val(x) : null; return v === true ? 'si' : v === false ? 'no' : x === hoy ? 'hoy' : x < hoy ? 'nd' : 've'; }), h = [...Array(pas + 1)].filter((_, i) => val(sumaDias(ini, i)) === true).length;
      dots = `<div class="ni-dots" role="img" aria-label="${h} ${h === 1 ? 'día hecho' : 'días hechos'} de tu foco" style="grid-template-columns:repeat(${n},minmax(0,1fr))">${L.map(x => `<i class="${x}"></i>`).join('')}</div>`;
      linea = vh === true ? (h > 1 ? `Hoy, hecho. Llevas ${h}` : 'Hoy, hecho. El primero') : vh === false ? 'Apuntado. Mañana seguimos' : h ? `Llevas ${h} ${h === 1 ? 'día' : 'días'}. ¿Y hoy?` : '¿Lo has hecho hoy?';
      const at = v => b ? `data-act="nuBlq" data-v="${v}" data-f="${hoy}" data-b="${esc(b.id)}"` : `data-act="mdFoco" data-v="${v}" data-f="${hoy}"`;
      bot = `<div class="ni-bt"><button type="button" class="btn${vh === true ? ' gold' : ''}" ${at(1)} aria-pressed="${vh === true}">${vh === true ? 'Hecho hoy' : 'Hecho'}</button><button type="button" class="btn sec${vh === false ? ' on' : ''}" ${at(0)} aria-pressed="${vh === false}">Hoy no</button></div>`;
    } else if (p?.foto) bot = '<div class="ni-bt"><button type="button" class="btn" data-act="nuFoto7">Apuntar mi comida de hoy</button></div>';
    const t = norm(p?.t || ''), T = creaciones(), h = new Date().getHours(), im = /cen(a|ar)\b/.test(t) ? '_cena' : /desayun/.test(t) ? '_desayuno' : /meriend|picot|picar|fruta|snack/.test(t) ? '_merienda' : /comida|almuerz/.test(t) ? '_comida' : h < 11 ? '_desayuno' : h < 17 ? '_comida' : h < 20 ? '_merienda' : '_cena';
    const cor = P && !P.antes ? `<button type="button" class="en-blo ni-pro" data-act="tab" data-t="proceso"><b>Tu proceso: semana ${P.vS}${P.sinFin || P.semana > P.total ? '' : ` de ${P.vT}`}</b>${OB_FL}<span class="ni-v"><i style="width:${P.sinFin ? 50 : Math.max(4, P.pctTotal)}%"></i></span></button>` : '';
    const min = T.slice(0, 3), mini = min.length ? min.map(z => platoFila(z.x)).join('') : ['_p-boniato', '_p-huevos', '_tortilla'].map(x => `<span class="pl-pl"><img class="b" src="${DIR}${x}.webp" alt=""></span>`).join(''); pideFotos(min.map(z => z.x));
    const bots = `<button type="button" class="ni-cr" data-act="plCrear"><img src="${DIR}_comida.webp" alt=""><b>Crea tu plato</b><span>Con lo que te gusta, a la medida de tu día</span></button>
        <button type="button" class="ni-ct" data-act="plCarps"><b>Tus creaciones</b><small>${T.length ? `${T.length} ${T.length === 1 ? 'plato' : 'platos'}` : 'Tu recetario'}</small><span class="ni-3" aria-hidden="true">${mini}</span></button>`;
    /* Sin foco, bloque ni indicación de Jesús no hay portada: se empieza por lo que puede hacer (Jesús, 31 dic) */
    if (!p) return { cab: `<section class="ni ni-sin"><h1 class="oculto">Nutrición</h1>${bots}</section>`, semana: semana(d) };
    return { cab: `<section class="en ni"><div class="en-top">${cor}<div class="en-tit"><span>${p.de === 'revision' ? 'Lo último que hablamos' : 'Tu foco ahora'}</span><h1 class="${(p?.t || '').length > 34 ? 'lg' : ''}">${esc(p.t)}</h1></div><img class="ni-pl" src="${DIR}${im}.webp" alt=""></div>
      <div class="en-hoja">${dots}${linea ? `<p class="en-li">${esc(linea)}</p>` : ''}${bot}${p?.x ? `<div class="ob-je en-je"><img src="icons/coach.jpg" alt="Jesús"><p>${esc(p.x)}</p></div>` : ''}
        ${bots}</div></section>`,
      semana: semana(d) };
  }
  /* ---------- Ideas: los platos de los menús que publicó Jesús, dibujados ---------- */
  /* Nombres de menú que no están tal cual en la base: se miden como su familia, para que siempre haya una medida visual */
  const FAM = [[/merluza|bacalao|rape|lenguado|emperador|pescado blanco/i, 'Pescado blanco en crudo'], [/pechuga|pollo/i, 'Pollo (pechuga) en crudo'], [/pavo/i, 'Pavo (pechuga) en crudo'], [/calabac|br[oó]coli|espinaca|lechuga|ensalada|jud[ií]as verdes|coliflor|esp[aá]rrago|pimiento|pepino|r[uú]cula|can[oó]nigo|acelga|alcachofa|berenjena/i, 'Verdura variada'], [/^arroz/i, 'Arroz blanco cocido']];
  const alim = n => M().buscaAli(n) || (f => f && M().ALI.find(a => a.n.startsWith(f[1])))(FAM.find(([re]) => re.test(n || ''))) || null;
  const deIdea = o => (o.ingr || []).map(z => { const b = alim(z.n), l = b && M().lim(b), g = gDe(z.q); return { n: hayImg(z.n) ? z.n : b?.n || z.n, n0: z.n, q: z.q, g, b, t: b ? M().catDe(b) : 'V', ref: l ? (l.min + l.max) / 2.2 : 100 }; });
  const platoIdea = (o, mom, x) => { const al = deIdea(o).filter(a => hayImg(a.n)).slice(0, 5); return al.length ? plato(al, x) : `<span class="pl-pl"><img class="b" src="${DIR}${comDe(mom)[3]}.webp" alt=""></span>`; };
  let ideasL = [];
  /* Sus menús tal y como Jesús los subió (PDF o lámina), a la vista: un toque y se abren. Safari pinta la primera página del PDF como imagen; donde no se pueda, sale una hoja dibujada */
  function laminas(x, url) {
    const L = (x?.imagenes || []).map(r => [url[r], /\.pdf$/i.test(r)]).filter(z => z[0]); if (!L.length) return '';
    const dib = `<span class="nm-h">${['_p-merluza', '_pollo-ens', '_p-aguacate'].map(z => `<img src="${DIR}${z}.webp" alt="">`).join('')}</span>`, et = (i, pdf) => `<span class="nm-e">${L.length > 1 ? `Opción ${i + 1}` : ''}<em>${pdf ? 'Abrir PDF' : 'Ampliar'}</em></span>`;
    return `<div class="nm${L.length === 1 ? ' uno' : ''}">${L.map(([u, pdf], i) => pdf ? `<a href="${esc(u)}" target="_blank" rel="noopener" aria-label="Abrir tus menús en PDF"><span class="nm-p">${dib}<img src="${esc(u)}" alt="" loading="lazy" onerror="this.remove()"></span>${et(i, true)}</a>` : `<button type="button" data-act="verImagen" data-src="${esc(u)}" aria-label="Ampliar tu menú"><span class="nm-p"><img src="${esc(u)}" alt="" loading="lazy"></span>${et(i, false)}</button>`).join('')}</div>`;
  }
  function ideas({ mom, momentos, ops, eq, kP, ver, texto, x, url = {}, ctx }) {
    const lam = laminas(x, url);
    if (!momentos.length) return lam ? `<section class="en-sec ni-id"><h2>Tus ejemplos de menú</h2>${lam}</section>` : texto ? '<section class="en-sec ni-id"><h2>Tus ejemplos de menú</h2><div class="ni-lk"><button type="button" data-act="nuDoc" data-k="menus">Abrir</button></div></section>' : '';
    ideasL = ops.map(o => ({ o, mom }));
    return `<section class="en-sec ni-id"><h2>Tus ejemplos de menú</h2>${lam}
      ${momentos.length > 1 ? `<div class="ni-mo" role="group" aria-label="Comida">${momentos.map(m => `<button type="button" data-act="nuOpM" data-m="${esc(m)}" aria-pressed="${norm(m) === norm(mom)}">${esc(m)}</button>`).join('')}</div>` : ''}
      ${ops.length ? `<div class="ni-ca">${ops.map((o, i) => { const [f, , t] = comDe(mom); return `<button type="button" data-act="plIdea" data-i="${i}" style="background:${f};color:${t}">${platoIdea(o, mom)}<b>${esc(o.n || 'Opción')}</b></button>`; }).join('')}</div>` : `<div class="ob-je en-je"><img src="icons/coach.jpg" alt="Jesús"><p>Estoy preparando tus ejemplos para «${esc(ctx)}». Mientras, tienes los de tus otros días en tus menús.</p></div>`}
      <div class="ni-lk">${ver && !lam ? '<button type="button" data-act="nuDoc" data-k="menus">Verlos todos</button>' : ''}${eq ? `<button type="button" data-act="nuEqIng" data-k="${kP}">Cambiar un alimento por otro</button>` : ''}</div></section>`;
  }
  function vIdea(st) {
    const { o, mom } = st.idea, al = deIdea(o), [f, at, t] = comDe(mom), mios = al.filter(a => a.b).length;
    return `<div class="pl-lado plato" style="--f:${f};--a:${at};--t:${t}"><span class="pl-sol"></span><div class="pl-top"><button type="button" class="pl-ic" data-pl="cierra" aria-label="Volver a Nutrición">${ATRAS}</button><h1 class="grow">${esc(o.n || 'Opción')}</h1></div><div class="pl-mesa g">${platoIdea(o, mom, { aria: o.n })}</div></div>
      <div class="pl-hoja ver">${al.map(a => { const N = a.b ? nombre(a.b.n) : { t: a.n0, s: '' }, D = a.b && a.g ? Medida.de(a.b) : null; return `<div class="pl-li">${hayImg(a.n) ? `<img src="${img(a.n)}" alt="">` : ''}<span class="grow"><b>${esc(a.n0)}</b>${N.s ? `<small>${esc(N.s)}</small>` : ''}${D && a.q ? `<small>${esc(a.q)}</small>` : ''}</span>${D && D.k !== 'pieza' ? Medida.uno(D.k) : ''}<b class="n">${esc(D ? txtG(a.b, a.g) : a.q || '')}</b></div>`; }).join('') || '<p class="pl-tip">Pídeme los ingredientes por el chat si te hace falta.</p>'}
        ${o.prep ? `<div class="ob-je"><img src="icons/coach.jpg" alt="Jesús"><p>${esc(o.prep)}</p></div>` : ''}</div>
      ${mios ? '<div class="pl-pie"><button type="button" class="pl-b" data-pl="mia">Hacerlo a mi medida</button></div>' : ''}`;
  }

  /* ---------- Su semana de un vistazo ---------- */
  function semana(d) {
    const hoy = hoyISO(), lun = lunesDe(hoy), org = (d.org || []).find(x => x.semana_inicio === lun)?.datos || {}, cx = org.ctx || [], ex = org.exceso || [], l = M().ctxDe(d.nutri || datos()), hayO = cx.some(Boolean), ens = (d.nutri?.comidas || []).some(x => x.compartido && x.fecha >= lun), COL = ['#0066FF', '#F3CF5E', '#8FB6F2', '#FFFFFF', '#D98C5F', '#7FC7A4'], us = [...new Set(cx.filter(Boolean))];
    const co = n => COL[Math.max(0, l.findIndex(c => norm(c.n) === norm(n))) % 6];
    return `<section class="en-sec ns"><h2>Tu semana</h2>
      <button type="button" class="ns-s" data-act="nuSemana"><b>${hayO ? 'Organizada' : 'Organiza tu semana'}</b><small>${hayO ? 'Tócala para cambiarla' : 'Dime qué día tienes cada día'}</small>
        <span class="ns-d">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((x, i) => `<span class="${sumaDias(lun, i) === hoy ? 'hoy' : ''}"><i${cx[i] ? ` style="background:${co(cx[i])}"` : ' class="v"'}>${ex.includes(i) ? '<u></u>' : ''}</i>${x}</span>`).join('')}</span>
        ${us.length ? `<span class="ns-le">${us.map(n => `<span><i style="background:${co(n)}"></i>${esc(n)}</span>`).join('')}${ex.length ? '<span><i class="e"><u></u></i>Exceso</span>' : ''}</span>` : ''}</button>
      <div class="ns-2"><button type="button" class="ns-c" data-act="nuSemana"><b>Lista de la compra</b><small>Sale de tu semana</small><span class="ns-ca" aria-hidden="true">${['pan', 'brocoli', 'platano', 'tomates', 'leche'].map(x => `<img src="${DIR}${x}.webp" alt="">`).join('')}<svg viewBox="0 0 160 96"><path d="M4 8h17l6 20" class="l"/><path d="M27 28h124l-13 42H38z" class="c"/><path d="M34 42h112M37 56h105M58 28l5 42M83 28l2 42M108 28l-2 42M131 28l-7 42" class="r"/><path d="M38 70l-4 11h104" class="l"/><circle cx="54" cy="87" r="7"/><circle cx="122" cy="87" r="7"/></svg></span></button>
        <button type="button" class="ns-j" data-act="plEnsena"><b>${ens ? 'Ya tengo tu plato' : 'Enséñame un plato'}</b><span class="ns-ch" aria-hidden="true"><span class="yo"><img src="icons/coach.jpg" alt=""><i>¿Qué has comido hoy?</i></span><span class="tu"><img src="${DIR}_pollo-ens.webp" alt=""><svg viewBox="0 0 28 14"><path d="M2 7l4 4 8-9M12 9l2 2 8-9"/></svg></span></span></button></div></section>`;
  }
  let pidiendo = false;
  function pideFotos(L) { const r = L.flatMap(x => fotosDe(x).slice(0, 1)).filter(p => !fotoUrl(p)); if (!r.length || pidiendo) return; pidiendo = true; Promise.resolve(pedirFotos(r)).then(() => { pidiendo = false; if (S.pl && S.pl.v !== 'crear' && r.some(p => fotoUrl(p))) pinta(); }).catch(() => { pidiendo = false; }); }

  function pinta(nuevo) {
    const e = $id('platos'), st = S.pl; if (!e || !st) return; const y = e.scrollTop;
    e.innerHTML = `<div class="pl-in ${st.v} p${st.paso || 0}">${st.v === 'crear' ? vCrear(st) : st.v === 'carpeta' ? vCarpeta(st) : st.v === 'plato' ? vPlato(st) : st.v === 'idea' ? vIdea(st) : vCarpetas()}</div>`; e.scrollTop = nuevo ? 0 : y; st.nuevo = null;
    if (nuevo) { const h = e.querySelector('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
  }
  /* Al escribir solo se repinta la lista: el teclado no se cierra */
  const soloLista = () => { const x = $id('pl-lista'); if (x) x.innerHTML = vLista(S.pl, cuenta(S.pl)); };
  function escucha(e) {
    e.addEventListener('input', ev => { const st = S.pl; if (!st) return; if (ev.target.id === 'pl-q') { st.q = ev.target.value; soloLista(); } if (ev.target.id === 'pl-nom') st.nom = ev.target.value; });
    e.addEventListener('change', ev => { const st = S.pl; if (st && ev.target.id === 'pl-g') { const v = numero(ev.target.value); st.sel[Math.min(st.act, st.sel.length - 1)].fijo = v == null ? null : Math.max(0, Math.min(1500, v)); pinta(); } });
    e.addEventListener('keydown', ev => { if (ev.key === 'Enter' && /^pl-/.test(ev.target.id || '')) { ev.preventDefault(); ev.target.blur(); } if (ev.key === 'Escape') { ev.stopPropagation(); atras(); } });
    e.addEventListener('click', ev => { const b = ev.target.closest('[data-pl]'); if (!b || b.disabled) return; ev.preventDefault(); ev.stopPropagation(); accion(b.dataset.pl, b).catch(fallo); });
  }
  function atras() {
    const st = S.pl; if (!st) return; if (st.v === 'crear') { if (st.paso > (st.hoy?.i >= 0 && !st.vio1 ? 2 : 1) && !st.ok) { st.paso--; st.q = ''; return pinta(true); } return st.vuelve ? abre(st.vuelve) : cierra(); }
    if (st.v === 'plato') { const x = (datos().comidas || []).find(z => z.id === st.id); return abre({ v: 'carpeta', m: x?.momento || 'Comida' }); } if (st.v === 'carpeta') return abre({ v: 'carpetas' }); cierra();
  }
  async function accion(k, b) {
    const st = S.pl, sel = st.sel;
    switch (k) {
      case 'cierra': return cierra();
      case 'atras': return atras();
      case 'crear': return crear(b.dataset.m ? { mom: b.dataset.m } : {});
      case 'carpetas': return abre({ v: 'carpetas' });
      case 'carpeta': return abre({ v: 'carpeta', m: b.dataset.m });
      case 'fil': st.fil = b.dataset.c; return pinta();
      case 'ver': return abre({ v: 'plato', id: +b.dataset.id });
      case 'plctx': st.ctx = +b.dataset.i; st.ok = false; return pinta();
      case 'paso': { const n = +b.dataset.n; if (n === 1) st.vio1 = true; st.paso = n; st.q = ''; st.ok = false; st.act = 0; return pinta(true); }
      case 'dia': { const i = +b.dataset.i, l = M().ctxDe(datos()), sin = !(st.hoy?.iReal >= 0); st.ctx = i; st.paso = 2; st.sel.forEach(s => { s.fijo = null; }); pinta(true); if (sin) { st.hoy = { i, iReal: i }; Nutricion.ponerHoy(l[i]); } return; }   /* solo marca su día si aún no lo había elegido: aquí cambia el plato, no el día */
      case 'com': st.k = +b.dataset.k; st.paso = 3; st.sel.forEach(s => { s.fijo = null; }); return pinta(true);
      case 'cat': st.cat = b.dataset.c; st.q = ''; pinta(); return;
      case 'pon': { if (sel.length >= 5) return toast('Cinco alimentos por plato es el máximo'); const a = M().ALI.find(x => x.n === b.dataset.n); if (a) { sel.push({ a }); st.nuevo = sel.length - 1; st.q = ''; st.cat = ''; st.nom = null; st.act = 0; pinta(); const e = $id('platos'); if (e) e.scrollTo({ top: 0, behavior: 'smooth' }); } return; }
      case 'quita': sel.splice(+b.dataset.i, 1); st.nom = null; st.act = 0; return pinta();
      case 'act': st.act = +b.dataset.i; return pinta();
      case 'mas': case 'menos': { const C = cuenta(st), i = Math.min(st.act, sel.length - 1), D = Medida.de(sel[i].a); sel[i].fijo = Math.max(0, Medida.veces(sel[i].a, C.r.gr[i]) + (k === 'mas' ? D.paso : -D.paso)) * D.g; return pinta(); }
      case 'mia': { const I = st.idea, s = deIdea(I.o).filter(a => a.b).map(a => ({ a: a.b })).filter((x, i, L) => L.findIndex(y => y.a === x.a) === i).slice(0, 5); return crear({ sel: s, mom: I.mom, nom: I.o.n || null, paso: 4 }); }
      case 'suelta': sel[Math.min(st.act, sel.length - 1)].fijo = null; return pinta();
      case 'guarda': return guarda(b);
      case 'cambia': { const x = datos().comidas.find(z => z.id === +b.dataset.id), s = (x.alimentos || []).map(a => { const q = M().buscaAli(a.n); return q && { a: q }; }).filter(Boolean).slice(0, 5); return crear({ sel: s, mom: x.momento, nom: x.plato || null, paso: 4 }); }
      case 'come': return come(+b.dataset.id, b);
      case 'ensena': { if (solover()) return toast('Vista previa: esto lo hace el alumno'); const x = datos().comidas.find(z => z.id === +b.dataset.id), n = x.plato || tit(x); const { error } = await sb.from('comidas_registro').update({ compartido: true, plato: n }).eq('id', x.id); if (error) throw error; Object.assign(x, { compartido: true, plato: n }); toast('Enviado. Jesús lo verá en tu revisión'); return pinta(); }
      case 'editar': { const id = +b.dataset.id; cierra(); return Nutricion.motor.formComida(id); }
    }
  }
  async function guarda(b) {
    const st = S.pl, C = cuenta(st), r = C.r, nom = (st.nom ?? autoNombre(st.sel)).trim() || autoNombre(st.sel); if (solover()) return toast('Vista previa: el alumno lo guarda desde su app');
    b.disabled = true; b.textContent = 'Guardando…'; const mom = M().MOMENTOS.find(m => norm(m) === norm(C.it.n)) || 'Otro';
    const { data, error } = await sb.from('comidas_registro').insert({ alumno_id: S.user.id, fecha: hoyISO(), momento: mom, contexto: C.c.n, plato: nom, encaja: null, compartido: false,
      alimentos: st.sel.map((s, i) => ({ n: s.a.n, q: `${fmtNum(r.gr[i], 0)} g`, g: Math.round(r.gr[i]), origen: s.fijo != null ? 'alumno' : 'app' })), nota: M().notaCalc(st.sel, r, C.obj, C.it.n, C.E) }).select().single();
    if (error) { b.disabled = false; b.textContent = 'Guardar mi creación'; return fallo(error); }
    const n = S.d.nutri; n.comidas = [...(n.comidas || []), data]; usos = null; st.ok = mom; st.nom = nom; render(); if (S.pl) pinta(); try { navigator.vibrate && navigator.vibrate(30); } catch (e) { }
  }
  async function come(id, b) {
    const st = S.pl, x = datos().comidas.find(z => z.id === id); if (!x) return; if (solover()) return toast('Vista previa: el alumno lo apunta desde su app'); b.disabled = true;
    const al = (x.alimentos || []).map((a, i) => st._g?.[i] != null && M().buscaAli(a.n) ? { n: a.n, q: `${fmtNum(st._g[i], 0)} g`, g: Math.round(st._g[i]), origen: 'app' } : a);
    const { data, error } = await sb.from('comidas_registro').insert({ alumno_id: S.user.id, fecha: hoyISO(), momento: x.momento, contexto: st._c || null, alimentos: al, foto: x.foto || null, plato: x.plato || null, encaja: null, compartido: false }).select().single();
    if (error) { b.disabled = false; return fallo(error); }
    S.d.nutri.comidas = [...S.d.nutri.comidas, data]; usos = null; render(); if (S.pl) { S.pl.ok = true; pinta(); }
  }
  /* Enseñar un plato: uno de sus creaciones o por el chat. Sin creaciones, va directo al chat */
  function ensena() {
    const chat = '<button type="button" class="btn full${x}" data-act="tab" data-t="coach">Escribirme por el chat</button>'; if (!creaciones().length) return false;
    abrirSheet(`<div class="stack en-sh"><h2>¿Qué plato me enseñas?</h2><button type="button" class="btn full" data-act="plCarps">Uno de mis creaciones</button>${chat.replace('${x}', ' ghost')}</div>`);
    document.querySelector('.en-sh')?.addEventListener('click', e => { if (e.target.closest('[data-act]')) cerrarSheet(); }); return true;
  }
  return { ensena, alim, ideas, idea: i => ideasL[i] && abre({ v: 'idea', idea: ideasL[i] }), inicio, crear, abre, cierra, plato, platoFila, creaciones, tit, corto, img, comDe, DIR, carpetas: () => abre({ v: 'carpetas' }), carpeta: m => abre({ v: 'carpeta', m }), ver: id => abre({ v: 'plato', id }) };
})();
