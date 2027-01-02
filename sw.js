// Service worker mínimo: lo pide Chrome para ofrecer "Instalar app". Guarda la portada y los íconos.
var CACHE = 'palote-centro-v137';
importScripts('sinred.js');
var ARCHIVOS = ['./', 'index.html', 'iconos.css', 'menu-encargado.css', 'diseno.js', 'diseno.css', 'puente.js', 'sinred.js', 'borrador.js', 'volver.js', 'clima.js', 'emergencia.js', 'llegada.js', 'foto-dia/', 'foto-dia/imagen.js', 'foto-dia/aviso.js', 'logo-animado.js', 'mercado-pago.png', 'tareas/', 'vencimientos/', 'produccion/', 'pines/', 'colector/', 'cierre/', 'cierre/a-mano.js', 'cierre/ingresos.js', 'pagos/', 'pedidos/', 'ideal/', 'ideal/cuenta.js', 'ideal/imagen.js', 'recepcion/', 'planilla/', 'planilla/hoy/', 'agenda/', 'semanal/', 'resumen/', 'resumen/faltantes.js', 'ranking/', 'cajeros/', 'aviso-cierre.js', 'efectivo-real.js', 'insumos/', 'precios/', 'heladeras/', 'heladeras/tecnico/', 'heladeras/tecnico/imagen.js', 'faltantes/', 'mis-tareas/', 'guia/', 'guia/guia.js', 'conteo/', 'conteo/reparto.js', 'avisar/', 'avisos/', 'cobros/', 'visitas.js', 'notificaciones.js', 'entradas.js', 'entradas/', 'desafio/', 'sin-venta/', 'rentabilidad/', 'cruce/', 'informe/', 'actualizar.js', 'encargado.js', 'encargado.css', 'horarios.js', 'horarios/', 'horarios/imagen.js', 'horarios/fiestas.js', 'franco.js', 'bloqueo.js', 'manifest.webmanifest', 'logo.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ARCHIVOS.map(function (a) { return new Request(a, { cache: 'reload' }); })); }));
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('palote-centro') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }));
  self.clients.claim();
});

// Volvió internet con la app cerrada: manda lo que quedó guardado en el celular
self.addEventListener('sync', function (e) {
  if (e.tag === 'palote_red') e.waitUntil(self.paloteRed.vaciar().then(function (quedan) { if (quedan) throw new Error('Quedan envíos'); }));   // con el error, Android prueba más tarde
});

// Notificación de heladeras (notificaciones.js). El envío llega vacío: el texto se pide a Recepción con la dirección de este celular. Si tarda, sale igual con un texto general.
self.addEventListener('push', function (e) {
  var pedido = self.registration.pushManager.getSubscription().then(function (s) {
    return fetch('https://script.google.com/macros/s/AKfycbykNsgRUDYXt5M4Bw-X0j9CjLofR3PIsxN_coDiJec_tK4oBUV7SzKaqi2DMw0sWm_WqA/exec', { method: 'POST', credentials: 'omit', body: JSON.stringify({ f: 'textoAviso', a: [s.endpoint] }) });
  }).then(function (r) { return r.json(); }).then(function (r) { if (!r.ok) throw new Error(r.error); return r.r; });
  var tope = new Promise(function (bien) { setTimeout(bien, 15000); });
  e.waitUntil(Promise.race([pedido, tope]).catch(function () {}).then(function (d) {
    d = d || { titulo: '🌡️ Heladera fuera de temperatura', texto: 'Tocá para verla y marcar OK.' };
    return self.registration.showNotification(d.titulo, { body: d.texto, tag: 'heladeras', renotify: true, requireInteraction: true, icon: 'icon-192.png', vibrate: [300, 150, 300] });
  }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.openWindow('/palote-centro/heladeras/'));
});

// Abre al instante con lo guardado y se actualiza por detrás; si no hay nada guardado, va a la red
// cacheName: solo lo guardado por esta app; Stock y Recepción tienen sus copias de los mismos archivos y pueden ser viejas
self.addEventListener('fetch', function (e) {
  // El lector de códigos de barras de Vencimientos: siempre la misma versión, queda guardado
  if (e.request.url.indexOf('https://cdn.jsdelivr.net/npm/@zxing/') === 0) {
    e.respondWith(caches.open('palote-lector').then(function (c) {
      return c.match(e.request).then(function (g) { return g || fetch(e.request).then(function (r) { c.put(e.request, r.clone()); return r; }); });
    }));
    return;
  }
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin || /novedades\.json/.test(e.request.url)) return;   // las novedades, siempre de la red
  var red = fetch(e.request.url, { cache: 'no-cache' }).then(function (r) {
    if (!r.ok) return r;
    var copia = r.clone();
    return caches.open(CACHE).then(function (c) { return c.put(e.request, copia); }).then(function () { return r; });
  });
  e.waitUntil(red.catch(function () {}));
  e.respondWith(caches.match(e.request, { cacheName: CACHE }).then(function (g) { return g || (e.request.mode === 'navigate' ? red.catch(function () { return caches.match(e.request, { cacheName: CACHE, ignoreSearch: true }); }) : red); }));
});
