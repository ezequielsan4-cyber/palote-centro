// Botón 🔄 del inicio. Se destaca cuando novedades.json tiene un número más alto que el que ya vio este celular.
// Al publicar: subir CACHE en sw.js y agregar en novedades.json una entrada con ese mismo número. No borra nada de lo guardado.
(function () {
  var VISTA = 'palote_version', boton = document.getElementById('actualizar'), texto = boton.querySelector('span'), tarjeta = document.getElementById('novedades'), ultima = 0;

  function leer(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function guardar(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function novedades() {
    return fetch('novedades.json', { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error(); return r.json(); });
  }

  function revisar() {
    ultima = Date.now();
    novedades().then(function (l) {
      var usada = Object.keys(localStorage).some(function (k) { return /^palote|^pinVenc/.test(k); });
      if (!leer(VISTA) && !usada) guardar(VISTA, l[0].v);   // celular nuevo: ya tiene lo último
      var hay = l[0].v > Number(leer(VISTA));
      boton.classList.toggle('nuevo', hay);
      texto.textContent = hay ? 'Actualizar app: hay novedades' : '';
    }).catch(function () {});
  }

  // Inicio, Stock y Recepción: baja la versión nueva y espera a que quede lista
  function portadas() {
    if (!('serviceWorker' in navigator)) return Promise.resolve();
    return navigator.serviceWorker.getRegistrations().then(function (l) {
      return Promise.all(l.map(function (r) {
        return r.update().then(function () {
          var w = r.installing || r.waiting;
          return w && new Promise(function (listo) {
            function ver() { if (w.state === 'activated' || w.state === 'redundant') listo(); }
            w.addEventListener('statechange', ver); ver();
          });
        }).catch(function () {});
      }));
    });
  }

  // Pantallas de Apps Script que este celular ya tiene guardadas. Si alguna falla, sigue la que había.
  function pantalla(clave) {
    var puente = clave.match(/^palote_app_([a-z]+?)(_encargado)?$/), dir = puente ? '/palote-centro/' + puente[1] + '/' : { palote_app: '/stock-palote/', palote_recepcion_app: '/recepcion-palote/' }[clave];
    if (!dir) return Promise.resolve();
    return fetch(dir, { cache: 'no-store' }).then(function (r) { return r.text(); }).then(function (t) {
      var url = t.match(/https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec/)[0];
      if (puente) return fetch(url, { method: 'POST', credentials: 'omit', body: JSON.stringify({ f: 'pagina', a: puente[2] ? ['encargado'] : [] }) }).then(function (r) { return r.json(); })
        .then(function (r) { if (r.ok && /<body/i.test(r.r)) guardar(clave, r.r); });
      var v = (JSON.parse(leer(clave)) || {}).v || '';
      return fetch(url + '?app=1&v=' + encodeURIComponent(v), { credentials: 'omit' }).then(function (r) { return r.json(); })
        .then(function (r) { if (r.html) guardar(clave, JSON.stringify(r)); });
    }).catch(function () {});
  }

  boton.addEventListener('click', function () {
    boton.disabled = true; boton.classList.add('girando');
    texto.textContent = 'Actualizando...';
    novedades().then(function (l) {
      var tope = new Promise(function (listo) { setTimeout(listo, 25000); });
      return Promise.race([tope, Promise.all([portadas()].concat(Object.keys(localStorage).map(pantalla)))]).then(function () {
        sessionStorage.setItem('palote_recien', leer(VISTA) || '0');
        guardar(VISTA, l[0].v);
        location.reload();
      });
    }).catch(function () {
      boton.disabled = false; boton.classList.remove('girando');
      texto.textContent = 'No hay conexión. Probá de nuevo.';
    });
  });

  // Recién actualizada: muestra qué cambió
  var antes = sessionStorage.getItem('palote_recien');
  if (antes !== null) {
    sessionStorage.removeItem('palote_recien');
    novedades().then(function (l) {
      var lista = tarjeta.querySelector('ul');
      l.filter(function (n) { return n.v > Number(antes); }).forEach(function (n) {
        n.cambios.concat(leer('palote_encargado') === '1' && n.encargado || []).forEach(function (t) { var li = document.createElement('li'); li.textContent = t; lista.append(li); });
      });
      tarjeta.querySelector('b').textContent = lista.children.length ? '✅ App actualizada. Lo nuevo:' : '✅ Ya tenés la última versión.';
      tarjeta.hidden = false;
    }).catch(function () {});
  }
  tarjeta.querySelector('button').addEventListener('click', function () { tarjeta.hidden = true; });

  revisar();
  // Al volver a la app también se fija, como mucho una vez por minuto
  document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - ultima > 60000) revisar(); });
})();
