// Guía del empleado nuevo. Acá no hay textos, fotos ni PIN: los da la planilla (Guia.gs) solo con el PIN de la guía.
// Al abrirla queda guardada en este celular por 5 turnos y después se borra sola. El PIN no se guarda.
(function () {
  var URL_APP = 'https://script.google.com/macros/s/AKfycbyvsWO52OXnhhgAKl9dRHUgiiPRYHQ9U2uEckssgEblSapCAhSx1cUePQkAiH30Op8kTQ/exec';
  var TURNOS = 5, VENCE = 14 * 864e5, HORA = 3600000;   // se borra al sexto turno que la abre, o a los 14 días
  var APPS = { Tareas: '/palote-centro/tareas/', Stock: '/stock-palote/', 'Producción': '/palote-centro/produccion/' };
  var TILDE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l5 5 9-11"/></svg>', FLECHA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg>';
  var $ = function (i) { return document.getElementById(i); };
  var g = null, abierto = '', clavePin = '', horaVista = -1;

  function ahora() { return window.guiaReloj ? window.guiaReloj() : Date.now(); }   // guiaReloj y guiaPedir: solo la vista previa
  function hora() { return new Date(ahora() - 3 * HORA).getUTCHours(); }              // Argentina
  function turno(guia) { return new Date(ahora() - (guia.inicio === 23 ? 15 : 3) * HORA).toISOString().slice(0, 10); }   // la noche es del día en que empezó: cambia a las 12 del mediodía

  function pedir(f, a) {
    if (window.guiaPedir) return window.guiaPedir(f, a);
    return fetch(URL_APP, { method: 'POST', credentials: 'omit', body: JSON.stringify({ f: f, a: a }) })
      .catch(function () { throw new Error('No hay conexión. Probá de nuevo.'); })
      .then(function (r) { return r.json().catch(function () { throw new Error('Google no respondió bien. Probá de nuevo en un minuto.'); }); })
      .then(function (r) { if (!r.ok) throw new Error(r.error); return r.r; });
  }

  // Lo guardado en el celular: { guia, imagenes, desde, turnos, hechos }
  function base(modo, hacer) {
    return new Promise(function (bien, mal) {
      var a = indexedDB.open('palote-guia', 1);
      a.onupgradeneeded = function () { a.result.createObjectStore('g'); };
      a.onerror = function () { mal(a.error); };
      a.onsuccess = function () {
        var t = a.result.transaction('g', modo), p = hacer(t.objectStore('g'));
        t.oncomplete = function () { a.result.close(); bien(p.result); };
        t.onerror = t.onabort = function () { a.result.close(); mal(t.error); };
      };
    });
  }
  function leer() { return base('readonly', function (s) { return s.get('actual'); }).catch(function () { return null; }); }
  function guardar() {
    try { if (g) localStorage.setItem('palote_guia', g.turnos.length + ' de ' + TURNOS); else localStorage.removeItem('palote_guia'); } catch (e) {}   // lo mira el inicio
    return base('readwrite', function (s) { return g ? s.put(g, 'actual') : s.delete('actual'); }).catch(function () {});
  }
  function contarTurno() {
    var t = turno(g.guia);
    if (g.turnos.indexOf(t) < 0) { g.turnos.push(t); g.hechos = {}; abierto = ''; }   // las tareas son de cada día: se destildan
    if (g.turnos.length > TURNOS || ahora() - g.desde > VENCE) g = null;
    return guardar();
  }

  function recortar(datos, r) {
    return new Promise(function (bien, mal) {
      var im = new Image();
      im.onerror = function () { mal(new Error('No se pudo leer la foto')); };
      im.onload = function () {
        var w = im.naturalWidth, h = im.naturalHeight, x = r[0] * w, y = r[1] * h, an = (r[2] - r[0]) * w, al = (r[3] - r[1]) * h, k = Math.min(1, 760 / an, 900 / al), c = document.createElement('canvas');
        c.width = Math.round(an * k); c.height = Math.round(al * k);
        c.getContext('2d').drawImage(im, x, y, an, al, 0, 0, c.width, c.height);
        bien(c.toDataURL('image/jpeg', .76));
      };
      im.src = datos;
    });
  }
  function faltan() { return Object.keys(g.guia.fotos).filter(function (n) { return !g.imagenes[n]; }); }
  // De a cuatro, para no saturar a Google
  function traerFotos() {
    var de = g, cola = faltan(), pin = clavePin;
    function una() {
      var n = cola.shift();
      if (!n || g !== de) return Promise.resolve();
      return pedir('fotoGuia', [pin, n]).then(function (d) { return recortar(d, de.guia.fotos[n]); })
        .then(function (d) { de.imagenes[n] = d; }, function () {}).then(una);
    }
    $('fotosFaltan').hidden = false; $('otraVez').hidden = true; $('fotosFaltan').firstElementChild.textContent = 'Bajando las fotos. No cierres esta pantalla.';
    return Promise.all([una(), una(), una(), una()]).then(function () { if (g === de) { guardar(); mostrar(); } });
  }

  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function lista(a) { return '<ul>' + a.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'; }
  function va(h) { return (h - g.guia.inicio + 24) % 24; }   // cuántas horas de turno pasaron
  function esAhora(b) { var x = va(hora()); return x < 8 && x >= va(b.de) && x < (va(b.a) || 8); }

  function paso(p, k) {
    var foto = p.foto && g.imagenes[p.foto], app = APPS[p.app];
    return '<li class="paso' + (g.hechos[k] ? ' hecho' : '') + (abierto === k ? ' abierto' : '') + '"><div class="fila">' +
      '<button type="button" class="tilde" data-hecho="' + k + '" aria-pressed="' + !!g.hechos[k] + '" aria-label="Listo: ' + esc(p.t) + '"><span>' + TILDE + '</span></button>' +
      '<button type="button" class="nombre" data-abrir="' + k + '" aria-expanded="' + (abierto === k) + '"><span>' + esc(p.t) + '</span>' + (foto ? '<img src="' + foto + '" alt="">' : '') + FLECHA + '</button></div>' +
      '<div class="dentro">' + (p.dias ? '<p class="dias-solo">' + esc(p.dias) + '</p>' : '') + (p.que ? lista(p.que) : '') +
      (foto ? '<figure><img src="' + foto + '" alt="Foto de ejemplo: ' + esc(p.t) + '"><figcaption>Foto de ejemplo.' + (p.pie ? ' ' + esc(p.pie) : '') + '</figcaption></figure>' : p.pie ? '<p>' + esc(p.pie) + '</p>' : '') +
      (p.bien ? '<div><h3>Está bien cuando</h3>' + lista(p.bien) + '</div>' : '') + (p.ojo ? '<p class="ojo">' + esc(p.ojo) + '</p>' : '') +
      (app ? '<a class="ir" href="' + app + '">Abrir ' + p.app + '</a>' : '') + '</div></li>';
  }
  function mostrar() {
    var total = 0, listos = 0, n, faltanFotos;
    $('cerrada').hidden = !!g; $('abierta').hidden = !g;
    $('titulo').textContent = g ? 'Tu guía' : 'Guía del puesto'; $('puesto').textContent = g ? g.guia.puesto : '';
    if (!g) return;
    horaVista = hora();
    // Lo de ahora va primero; después, el resto en el orden del turno
    $('bloques').innerHTML = g.guia.bloques.map(function (b, i) { return { b: b, i: i, y: esAhora(b) }; }).sort(function (x, y) { return y.y - x.y || x.i - y.i; }).map(function (o) {
      var b = o.b;
      return '<section class="bloque' + (o.y ? ' ahora' : '') + '"><p class="hora">' + (o.y ? 'Ahora, ' : '') + b.hora + '</p><h2>' + esc(b.titulo) + '</h2>' + (b.nota ? '<p class="nota">' + esc(b.nota) + '</p>' : '') +
        '<ul class="lista">' + b.pasos.map(function (p, j) { var k = o.i + '-' + j; total++; if (g.hechos[k]) listos++; return paso(p, k); }).join('') + '</ul></section>';
    }).join('');
    $('siempre').innerHTML = g.guia.siempre.map(function (s) { return '<h3>' + esc(s.t) + '</h3><p>' + esc(s.d) + '</p>' + (s.pasos ? '<ol>' + s.pasos.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>' : ''); }).join('');
    n = g.turnos.length;
    $('dias').innerHTML = Array.from({ length: TURNOS }, function (_, i) { return '<i' + (i < n ? ' class="si"' : '') + '></i>'; }).join('');
    $('dia').textContent = 'Turno ' + n + ' de ' + TURNOS + '.'; $('cuenta').textContent = listos + ' de ' + total + ' pasos listos.';
    faltanFotos = faltan().length;
    $('fotosFaltan').hidden = !faltanFotos; $('otraVez').hidden = !clavePin;
    $('fotosFaltan').firstElementChild.textContent = faltanFotos === 1 ? 'Falta bajar 1 foto.' : 'Faltan bajar ' + faltanFotos + ' fotos.';
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-hecho], [data-abrir]'), k, sel;
    if (!b || !g) return;
    if ((k = b.dataset.hecho)) { if (g.hechos[k]) delete g.hechos[k]; else g.hechos[k] = 1; guardar(); sel = '[data-hecho="' + k + '"]'; }
    else { k = b.dataset.abrir; abierto = abierto === k ? '' : k; sel = '[data-abrir="' + k + '"]'; }
    mostrar();
    document.querySelector(sel).focus({ preventScroll: true });
  });
  $('otraVez').addEventListener('click', traerFotos);
  $('sacar').addEventListener('click', function () { $('confirmar').showModal(); });
  $('no').addEventListener('click', function () { $('confirmar').close(); });
  $('si').addEventListener('click', function () { $('confirmar').close(); g = null; clavePin = ''; guardar(); mostrar(); scrollTo(0, 0); });

  function mandar(form, aviso, texto, hacer) {
    form.addEventListener('submit', function (e) {
      var b = form.querySelector('button');
      e.preventDefault();
      if (b.disabled) return;
      b.disabled = true; aviso.className = 'va'; aviso.textContent = texto;
      hacer().then(function (listo) { aviso.textContent = listo || ''; }, function (x) { aviso.className = ''; aviso.textContent = x.message; })
        .then(function () { b.disabled = false; });
    });
  }
  mandar($('entrar'), $('entrarAviso'), 'Abriendo...', function () {
    var pin = $('pin').value.trim();
    return pedir('verGuia', [pin, $('elegir').value]).then(function (d) {
      clavePin = pin; $('pin').value = '';
      g = { guia: d, imagenes: {}, desde: ahora(), turnos: [turno(d)], hechos: {} }; abierto = '';
      guardar(); mostrar(); scrollTo(0, 0); traerFotos();
    });
  });
  mandar($('cambiar'), $('cambiarAviso'), 'Guardando...', function () {
    if ($('pinNuevo').value !== $('pinOtra').value) return Promise.reject(new Error('Los dos PIN de la guía no son iguales'));
    return pedir('ponerPinGuia', [$('pinEnc').value.trim(), $('pinNuevo').value.trim()]).then(function () { $('cambiar').reset(); return 'Listo. Ya podés abrir la guía con ese PIN.'; });
  });
  $('verCambiar').addEventListener('click', function () { $('cambiar').hidden = !$('cambiar').hidden; if (!$('cambiar').hidden) $('pinEnc').focus(); });

  // Al volver a la pantalla o al cambiar la hora, acomoda qué va primero
  function repasar() { if (!g) return; if (g.turnos.indexOf(turno(g.guia)) < 0) contarTurno().then(mostrar); else if (hora() !== horaVista) mostrar(); }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) repasar(); });
  setInterval(repasar, 60000);
  window.guiaRepasar = repasar;

  leer().then(function (x) { g = x || null; return g && contarTurno(); }).then(mostrar);
})();
