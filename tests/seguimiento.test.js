const assert = require('assert');
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
global.HOY = '2026-12-15';
global.hoyISO = () => HOY; global.fecha = f => new Date(f + 'T12:00:00');
global.sumaDias = (f, n) => { const d = fecha(f); d.setDate(d.getDate() + n); return iso(d); };
global.lunesDe = f => { const d = fecha(f), k = (d.getDay() + 6) % 7; d.setDate(d.getDate() - k); return iso(d); };
global.fCorta = f => f; global.esc = s => String(s);
const SRV = { id: 1, alumno_id: 'a1', inicio: '2026-10-01', avisos_alumno: {} };
global.S = { c: { perfiles: [{ id: 'a1', nombre: 'Inés Bravo' }, { id: 'a2', nombre: 'Pepe Otro' }], consultas: [], checkins: [], presenciales: [], revisiones: [] }, perfil: { id: 'coach' } };
global.srvDe = aid => aid === 'a1' ? SRV : { id: 2, alumno_id: 'a2', avisos_alumno: {} };
global.modalidadSrv = v => v.alumno_id === 'a2' ? 'presencial' : 'presencial';
global.conSeguimiento = () => true; global.Acomp = { estado: () => ({ k: 'activo' }) };
const Seg = require(process.argv[2]);
const L = Seg.L; let ok = 0; const t = (n, f) => { f(); ok++; console.log('✓', n); };

t('piloto por defecto: nombre de la lista (Inés) y online; futbolistas nunca; interruptor manda', () => {
  assert.equal(Seg.enPiloto('a1'), true); assert.equal(Seg.enPiloto('a2'), false);
  assert.equal(L.piloto({ modulo_futbol: true, avisos_alumno: {} }, {}, 'online'), false);
  assert.equal(L.piloto({ modulo_futbol: true, avisos_alumno: { piloto: true } }, { nombre: 'Inés' }, 'online'), false);
  assert.equal(L.piloto({ avisos_alumno: {} }, {}, 'online'), true);
  assert.equal(L.piloto({ avisos_alumno: { piloto: false } }, { nombre: 'Inés' }, 'online'), false);
});
t('1 · entrena sin registrar en la app: autodeclarada cuenta como hecho, no duplica', () => {
  assert.equal(L.estadoDia({ fecha: '2026-12-14', hoy: HOY, previsto: true, sesion: { autodeclarada: true } }), 'autodeclarado');
  assert.equal(L.siguiente({ entrenoHoy: 'Día 2', entrenoHecho: true }).k, 'hecho');
});
t('2 · día futuro: «previsto», nunca 0; sin datos → «Sin dato» con cobertura', () => {
  assert.equal(L.estadoDia({ fecha: '2026-12-18', hoy: HOY, previsto: true }), 'previsto');
  assert.equal(L.estadoDia({ fecha: '2026-12-18', hoy: HOY }), 'sin_dato');
  assert.equal(L.estadoDia({ fecha: '2026-12-13', hoy: HOY, previsto: true }), 'no_realizado');
  const i = L.indicador([null, null, null], { dias: 7, fuente: 'x' }); assert.equal(i.txt, 'Sin dato'); assert.equal(i.cob, '0 de 7 días con dato');
  const j = L.indicador([8000, null, 10000], { dias: 7, fuente: 'x', unidad: ' pasos' }); assert.equal(j.cob, '2 de 7 días con dato'); assert.ok(/9\.000|9000/.test(j.txt));
});
t('3 · diario opcional vacío: no crea tarea salvo que esté en el acuerdo', () => {
  assert.equal(L.avisoOpcional('pasos', { dato: 'Entrenos hechos', fuente: 'La app de entreno' }), false);
  assert.equal(L.avisoOpcional('pasos', { dato: 'Pasos al día', fuente: 'Tu registro diario' }), true);
  assert.equal(L.avisoOpcional('fotos', { dato: 'Entrenos', registro: { para: 'fotos de las cenas', hasta: '2026-12-20' } }), true);
});
t('4 · plan adaptado: la siguiente acción abre el entreno del día adaptado', () => {
  const s = L.siguiente({ entrenoHoy: 'Día 3 · Tirones (semana adaptada)', entrenoHecho: false }); assert.equal(s.k, 'entreno'); assert.ok(s.txt.includes('adaptada'));
  assert.equal(L.siguiente({ respuestaSinLeer: true, entrenoHoy: 'x' }).k, 'leer');
});
t('5 · dos revisiones omitidas → una conversación de ajuste (deduplicada)', () => {
  const a = Seg.asuntos({ id: 'a1' }).filter(x => x.tipo === 'ajuste'); assert.equal(a.length, 1); assert.equal(a[0].id, 'ajuste:a1:2026-11-30');
  S.c.checkins = [{ alumno_id: 'a1', semana_inicio: '2026-12-07' }]; assert.equal(Seg.asuntos({ id: 'a1' }).filter(x => x.tipo === 'ajuste').length, 0); S.c.checkins = [];
  assert.equal(Seg.grupo('ajuste'), 'sininfo');
});
t('6 · petición de ayuda con formulario incompleto: entra al momento, sin esperar revisiones', () => {
  S.c.consultas = [{ id: 9, alumno_id: 'a1', tema: 'ayuda', texto: 'Me duele la rodilla', estado: 'abierta', creado_at: '2026-12-15T16:40:00Z' }];
  const x = Seg.asuntos({ id: 'a1' }).find(z => z.tipo === 'ayuda'); assert.ok(x); assert.equal(Seg.grupo('ayuda'), 'respuesta'); assert.ok(x.ev.includes('2026-12-15'));
});
t('7 · respuesta enviada: el asunto desaparece (Tu día y ficha leen la misma fuente)', () => {
  S.c.consultas[0].respuesta = 'Vamos a bajar carga'; S.c.consultas[0].respondida_at = '2026-12-15T17:00:00Z';
  assert.equal(Seg.asuntos({ id: 'a1' }).filter(z => z.tipo === 'ayuda').length, 0);
});
t('fuera del piloto no se añade nada', () => { assert.deepEqual(Seg.asuntos({ id: 'a2' }), []); });
console.log(`\n${ok} pruebas OK`);
