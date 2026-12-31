/* Medidas LOF: toda cantidad que ve el alumno se dice con su mano, una cuchara o piezas enteras. Los gramos siguen por dentro para calcular.
   Medida.de(a) → { k, s, p, g, paso } · Medida.txt(a, g) → «1½ puños» · Medida.dibujo(a, g) → la medida dibujada tantas veces como toca */
const Medida = (() => {
  const K = {
    palma: ['palma', 'palmas', 'Tan grande y gruesa como tu palma, sin los dedos'], puno: ['puño', 'puños', 'Lo que ocupa tu puño cerrado'], punado: ['puñado', 'puñados', 'Lo que cabe en el hueco de tu mano, sin que rebose'],
    cuchara: ['cucharada', 'cucharadas', 'Una cuchara sopera rasa'], cdta: ['cucharadita', 'cucharaditas', 'Una cuchara de postre rasa'], vaso: ['vaso', 'vasos', 'Un vaso de agua normal']
  };
  /* Alimentos cuya medida anterior no era visual: aquí se les da una */
  const FIJA = { 'Conejo en crudo': ['palma', 130], 'Pulpo cocido': ['palma', 100], 'Muesli sin azúcar añadido': ['puno', 85], 'Gouda en lonchas': ['', 20, 'loncha', 'lonchas'], 'Mozzarella en lonchas': ['', 20, 'loncha', 'lonchas'], 'Mozzarella fresca': ['', 120, 'bola', 'bolas'], 'Mozzarella rallada': ['cuchara', 8] };
  const memo = new Map();
  function de(a) {
    if (memo.has(a.n)) return memo.get(a.n);
    const [s, p, g] = a.u, f = FIJA[a.n]; let r;
    const h = (k, gr, x) => ({ k, s: K[k][0], p: K[k][1], g: gr, paso: k === 'cdta' ? 1 : .5, x: x || K[k][2] });
    if (/^(Arroz|Cuscús|Quinoa|Lentejas|Garbanzos|Alubias).*sin cocer/.test(a.n)) r = { ...h('cuchara', 20, 'Una cuchara sopera colmada'), paso: 1 };   /* en seco abulta poco: a puños no se afina */
    else if (f) r = f[0] ? h(f[0], f[1]) : { k: 'pieza', s: f[2], p: f[3], g: f[1], paso: f[1] >= 60 ? .5 : 1, x: '' };
    else if (/palma/.test(s)) r = h('palma', g);
    else if (/^(filete|lomo)/.test(s)) r = h('palma', 130);
    else if (/^taza/.test(s)) r = h('puno', g);
    else if (/^plato/.test(s)) r = h('puno', g / 2);
    else if (/^puñado/.test(s)) r = h('punado', g);
    else if (/^cucharadita/.test(s)) r = h('cdta', g);
    else if (/^cucharada/.test(s)) r = h('cuchara', g, /colmada/.test(s) ? 'Una cuchara sopera colmada' : /rallado/.test(s) ? 'Una cuchara sopera de queso rallado' : '');
    else if (/^vaso/.test(s)) r = h('vaso', g, /pequeño/.test(s) ? 'Un vaso pequeño' : '');
    else { const q = z => z.replace(/ \(.*\)/, '').replace(/ median[oa]s?/, '').replace(/ de 10 g/, '').replace(/ individual(es)?/, '').replace(/ (pequeñ|fin|grues)[oa]s?$/, ''); r = { k: 'pieza', s: q(s), p: q(p), g, paso: g >= 60 || /cacito|manojo/.test(s) ? .5 : 1, x: /manojo/.test(s) ? 'Un manojo del grosor de una moneda de 2 €' : /median/.test(s) ? 'De tamaño mediano' : /fina/.test(s) ? 'Cortada fina' : /gruesa/.test(s) ? 'De un dedo de grosor' : /lata pequeña/.test(s) ? 'De las pequeñas, ya escurrida' : '' }; }
    memo.set(a.n, r); return r;
  }
  const num = v => { const e = Math.floor(v + 1e-6), m = v - e > .25; return m ? (e ? `${e}½` : '½') : String(e); };
  const veces = (a, g) => { const m = de(a); return g > 0 ? Math.max(m.paso, Math.round(g / m.g / m.paso) * m.paso) : 0; };
  const txt = (a, g) => { const m = de(a), v = veces(a, g); return v ? `${num(v)} ${v > 1 ? m.p : m.s}` : 'Nada'; };

  /* Manos dibujadas con los colores de LOF: en dorado, la parte que mide */
  const A = '#BFD5F5', B = '#0A1838', O = '#F3CF5E', ded = (x, y, X, Y, w = 11, c = A) => `<path d="M${x} ${y}L${X} ${Y}" stroke="${B}" stroke-width="${w + 4}"/><path d="M${x} ${y}L${X} ${Y}" stroke="${c}" stroke-width="${w}"/>`;
  const PALMA = 'M17 40C17 33 22 31 27 31H45C51 31 54 35 54 41V53C54 62 48 68 39 68H33C24 68 17 62 17 53Z';
  const abierta = d => `<g fill="none" stroke-linecap="round">${ded(23, 38, 19, 16)}${ded(32, 36, 31, 9)}${ded(41, 36, 43, 11)}${ded(49, 40, 54, 20)}${ded(20, 56, 6, 42)}</g><path d="${PALMA}" fill="${d ? A : O}" stroke="${B}" stroke-width="2"/>${d || `<path d="M24 47c7-4 14-4 22 0M25 56c5-3 10-3 14-1" fill="none" stroke="#B48A16" stroke-width="2" stroke-linecap="round"/>`}`;
  const DIB = {
    palma: abierta(), punado: abierta(`<g fill="${O}" stroke="${B}" stroke-width="1.5"><ellipse cx="29" cy="44" rx="6" ry="4.500" transform="rotate(-30 29 44)"/><ellipse cx="42" cy="43" rx="6" ry="4.500" transform="rotate(25 42 43)"/><ellipse cx="35" cy="53" rx="6.500" ry="4.500"/><ellipse cx="46" cy="54" rx="5" ry="4" transform="rotate(-40 46 54)"/><ellipse cx="25" cy="55" rx="5" ry="4" transform="rotate(35 25 55)"/></g>`),
    puno: `<g stroke="${B}" stroke-width="2"><path d="M22 52H52V66Q52 70 48 70H26Q22 70 22 66Z" fill="${A}"/><path d="M13 34Q13 24 22 22H52Q61 24 61 34V46Q61 58 48 58H26Q13 58 13 46Z" fill="${O}"/><rect x="12" y="17" width="13" height="25" rx="6.500" fill="${O}"/><rect x="24.500" y="14" width="13" height="28" rx="6.500" fill="${O}"/><rect x="37" y="14" width="13" height="28" rx="6.500" fill="${O}"/><rect x="49.500" y="17" width="13" height="25" rx="6.500" fill="${O}"/><path d="M15 41Q15 37 20 37H39Q46 37 46 43T39 50H26" fill="${O}" stroke-linecap="round"/></g>`,
    cuchara: `<path d="M37 42V68" stroke="${B}" stroke-width="9" stroke-linecap="round"/><path d="M37 42V68" stroke="${A}" stroke-width="5" stroke-linecap="round"/><ellipse cx="37" cy="26" rx="14" ry="19" fill="${A}" stroke="${B}" stroke-width="2"/><ellipse cx="37" cy="27" rx="9.500" ry="14" fill="${O}"/>`,
    vaso: `<path d="M19 10H55L50 68H24Z" fill="#fff" stroke="${B}" stroke-width="2" stroke-linejoin="round"/><path d="M21.500 24H52.500L49 66H25Z" fill="${O}"/>`
  };
  DIB.cdta = `<g transform="translate(9 12) scale(.76)">${DIB.cuchara}</g>`;
  let nid = 0;
  const uno = (k, f = 1) => { const id = 'md' + (++nid), im = /[./]/.test(k) ? `<image href="${k}" x="2" y="6" width="70" height="66"/>` : DIB[k]; return `<svg viewBox="-5 0 80 76" aria-hidden="true">${f < 1 ? `<defs><clipPath id="${id}"><rect x="-5" y="0" width="42" height="76"/></clipPath></defs><g opacity=".2">${im}</g><g clip-path="url(#${id})">${im}</g>` : im}</svg>`; };
  function dibujo(a, g, img) {
    const m = de(a), v = veces(a, g); if (!v) return ''; if (m.k === 'pieza') return `<span class="md-d">${img ? uno(img) : ''}</span>`;
    const e = Math.floor(v), l = v > 4 ? [1] : [...Array(e).fill(1), ...(v > e ? [.5] : [])]; return `<span class="md-d n${l.length}">${l.map(f => uno(m.k, f)).join('')}</span>`;
  }
  /* Los gramos que acompañan siempre a la medida, redondeados para que se lean de un vistazo */
  const gramos = g => g > 0 ? `${g >= 20 ? Math.round(g / 5) * 5 : Math.round(g)} g` : '';
  /* Lo que falta de un macro, dicho en comida */
  const FALTA = { p: [30, 'palma', 'palmas', 'de carne o pescado'], c: [50, 'puño', 'puños', 'de arroz, pasta o patata'], g: [13, 'cucharada', 'cucharadas', 'de aceite, o su equivalente'] };
  const falta = (m, g) => { const [u, s, p, d] = FALTA[m], v = Math.max(.5, Math.round(g / u * 2) / 2); return `${num(v)} ${v > 1 ? p : s} ${d}`; };
  return { gramos, de, txt, veces, num, dibujo, uno, falta };
})();
