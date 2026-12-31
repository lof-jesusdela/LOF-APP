// Guarda la "carcasa" de la app para que abra rápido y sin conexión.
// Los datos siempre se piden a la base de datos (nunca se guardan aquí).
const VERSION = 'lof-v735';
const CARCASA = ['./', 'img/hoy/fondo.webp', 'img/hoy/piedras.webp', 'img/correr-aire.jpg', 'img/entreno/esp_base.webp', 'img/entreno/esp_lumbar.webp', 'img/entreno/esp_escapular.webp', 'img/entreno/fre_oblicuo.webp', 'img/entreno/fre_antebrazo.webp', 'img/entreno/fre_aductor.webp', 'img/entreno/fre_tibial.webp', 'img/entreno/muj_biceps.webp', 'img/entreno/muj_oblicuo.webp', 'img/entreno/muj_antebrazo.webp', 'img/entreno/muj_aductor.webp', 'img/entreno/esp_gluteo.webp', 'img/entreno/esp_isquios.webp', 'img/entreno/esp_gemelos.webp', 'img/entreno/esp_dorsal.webp', 'img/entreno/esp_espalda.webp', 'img/entreno/esp_hombro.webp', 'img/entreno/esp_brazo.webp', 'img/entreno/fre_base.webp', 'img/entreno/fre_pecho.webp', 'img/entreno/fre_abdomen.webp', 'img/entreno/fre_cuadriceps.webp', 'img/entreno/fre_hombro.webp', 'img/entreno/fre_brazo.webp', 'img/entreno/muj_base.webp', 'img/entreno/muj_piernas.webp', 'img/entreno/muj_abdomen.webp', 'img/entreno/muj_pecho.webp', 'img/entreno/muj_hombro.webp', 'img/entreno/muj_brazo.webp', 'img/entreno/muj_gemelos.webp', 'index.html', 'app.js', 'temperamento.js', 'habitos.js', 'nutricion.js', 'medidas.js', 'platos.js', 'camino.js', 'visual.css', 'img/platos/_plato.webp', 'pdf.js', 'casos.js', 'acomp.js', 'consultas.js', 'negocio.js', 'compromisos.js', 'seguimiento.js', 'tandas.js', 'portada.js', 'sesion.js', 'entrenaidor.js', 'oposicion.js', 'menusemana.js', 'cuestionario.js', 'focoreg.js', 'doble.js', 'asistente-servicio.js', 'tarifas.js', 'programas.js', 'config.js', 'manifest.webmanifest', 'icons/logo-96.jpg', 'icons/coach.jpg', 'icons/logo-chat.jpg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/whatsapp.png'];

self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(CARCASA)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;  // Supabase y CDN: siempre red
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then(r => { const copia = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copia)); return r; })
      .catch(() => caches.match(e.request).then(r => r || caches.match('index.html')))
  );
});
// Avisos push del servidor (p. ej. «Tu semana está lista») y toque en cualquier aviso
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { titulo: 'La Obra Fitness', cuerpo: e.data ? e.data.text() : '' }; }
  try { if (self.navigator && self.navigator.setAppBadge) self.navigator.setAppBadge().catch(() => { }); } catch (x) { }
  e.waitUntil(self.registration.showNotification(d.titulo || 'La Obra Fitness', { body: d.cuerpo || '', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: d.tag || 'lof-aviso', renotify: true, data: { url: d.url || './' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { if (!l.length) return self.clients.openWindow(url); l[0].postMessage({ t: 'abrir', url }); return l[0].focus(); }));
});

/* Aviso de fin de descanso programado desde la app (respaldo si la página se congela en segundo plano) */
let _descanso = null;
self.addEventListener('message', e => {
  const m = e.data || {};
  if (m.t === 'descanso-cancelar') { clearTimeout(_descanso); _descanso = null; return; }
  if (m.t !== 'descanso') return;
  clearTimeout(_descanso);
  const ev = e.waitUntil ? e : null;
  /* La app también puede avisar al terminar: si en los últimos 20 s ya hay un aviso de descanso, no se repite */
  _descanso = setTimeout(async () => { try { const ya = await self.registration.getNotifications({ tag: 'descanso' }); if (ya.some(n => Date.now() - (n.data?.t || 0) < 20000)) return; } catch (er) { }
    self.registration.showNotification('Fin del descanso', { body: m.body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'descanso', renotify: true, vibrate: [300, 150, 300, 150, 300], data: { t: Date.now() } }); }, m.ms);
});
