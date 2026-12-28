// Service worker mínimo: lo pide Chrome para ofrecer "Instalar app". Guarda la portada y los íconos.
var CACHE = 'palote-centro-v90';
importScripts('sinred.js');
var ARCHIVOS = ['./', 'index.html', 'iconos.css', 'menu-encargado.css', 'puente.js', 'sinred.js', 'borrador.js', 'volver.js', 'logo-animado.js', 'mercado-pago.png', 'tareas/', 'vencimientos/', 'produccion/', 'pines/', 'cierre/', 'pagos/', 'pedidos/', 'recepcion/', 'planilla/', 'planilla/hoy/', 'agenda/', 'semanal/', 'resumen/', 'resumen/faltantes.js', 'ranking/', 'cajeros/', 'aviso-cierre.js', 'efectivo-real.js', 'insumos/', 'precios/', 'heladeras/', 'faltantes/', 'mis-tareas/', 'conteo/', 'conteo/reparto.js', 'avisar/', 'avisos/', 'cobros/', 'visitas.js', 'entradas.js', 'entradas/', 'desafio/', 'sin-venta/', 'informe/', 'actualizar.js', 'encargado.js', 'encargado.css', 'horarios.js', 'horarios/', 'horarios/imagen.js', 'horarios/fiestas.js', 'franco.js', 'bloqueo.js', 'manifest.webmanifest', 'logo.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];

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
