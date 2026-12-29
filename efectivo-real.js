// EFECTIVO REAL en la pantalla Cierre de caja: lo que falta cargar, arriba, y el de cada cierre al abrirlo. Usa las ayudas de encargado.js.
// Lo guarda EfectivoReal.gs (Vencimientos) con el PIN de encargado, solo en la columna EFECTIVO REAL de la planilla.
(function () {
  var E = window.Encargado, crear = E.crear, caja = document.getElementById('efectivos'), pedir, lista = [], abierto = null;
  var LIMITE = 2000;
  function pin() { try { return localStorage.getItem('pinVenc') || ''; } catch (e) { return ''; } }
  function nombre(t) { return t ? t.charAt(0) + t.slice(1).toLowerCase() : ''; }

  // Un cuadro para cargar o corregir el de un cierre
  function cuadro(c, listo) {
    var f = crear('form', '', 'efectivo'), rot = crear('label', c.real === null ? '¿Cuánto efectivo contaste?' : 'EFECTIVO REAL'), campo = crear('input'), dif = crear('p', '', 'dif'), b = crear('button', c.real === null ? 'Guardar' : 'Cambiar'), aviso = crear('p', '', 'dice'), seguro = false;
    campo.type = 'text'; campo.inputMode = 'decimal'; campo.autocomplete = 'off'; campo.maxLength = 16; campo.placeholder = '$';
    if (c.real !== null) campo.value = E.plata(c.real);
    E.campoPlata(campo); rot.append(campo); dif.setAttribute('role', 'status'); aviso.setAttribute('role', 'status');
    function monto() { return campo.value.trim() ? E.numero(campo.value) : NaN; }
    function mirar() {
      var n = monto(), d;
      seguro = false; b.textContent = c.real === null ? 'Guardar' : 'Cambiar'; aviso.textContent = '';
      if (isNaN(n) || c.esperado === null) { dif.textContent = ''; return; }
      d = Math.round((n - c.esperado) * 100) / 100;
      dif.textContent = d ? 'Diferencia: ' + (d > 0 ? '+' : '') + E.plata(d) : 'Sin diferencia'; dif.classList.toggle('pasa', Math.abs(d) > LIMITE);
    }
    campo.addEventListener('input', mirar);
    f.append(rot);
    if (c.rendido !== null) f.append(crear('p', 'El cajero rindió ' + E.plata(c.rendido) + (c.esperado === null ? '' : '. Tenía que haber ' + E.plata(c.esperado)) + '.', 'nota'));
    f.append(dif, b, aviso);
    f.addEventListener('submit', function (e) {
      var n = monto();
      e.preventDefault();
      if (isNaN(n)) { aviso.textContent = '❌ Escribí el efectivo, por ejemplo 170.000'; return campo.focus(); }
      if (n === c.real) { aviso.textContent = 'Ya está cargado ese valor.'; return; }
      if (c.real !== null && !seguro) { seguro = true; b.textContent = 'Sí, cambiarlo por ' + E.plata(n); aviso.textContent = 'Ahora tiene ' + E.plata(c.real) + '. ¿Lo cambio?'; return; }
      b.disabled = campo.disabled = true; aviso.textContent = '⏳ Guardando...';
      pedir('guardarEfectivo', [pin(), c.clave, n, c.real, seguro]).then(function (r) { lista = r.lista; pintar(); listo(r, n); document.dispatchEvent(new Event('efectivoGuardado')); }, function (e) { aviso.textContent = '❌ ' + e.message; b.disabled = campo.disabled = false; });
    });
    if (c.real !== null) mirar();
    return f;
  }

  function resultado(r) {
    if (r.estado === 'MAL') return 'Dio con diferencia en ' + r.mal.join(' y en ') + ': al cajero le sale el aviso cuando entre a Tareas.';
    if (r.estado === 'REVISAR') return 'La diferencia necesita que la confirmes en Diferencias de cada cajero.';
    if (r.estado === 'BIEN') return 'Este cierre dio bien.';
    return '';
  }
  function dia(c) { return E.largo(c.fecha).replace(/ de (\S+)$/, '/' + Number(c.fecha.slice(5, 7))) + ', ' + c.turno.toLowerCase(); }

  function pintar() {
    var faltan = lista.filter(function (c) { return c.real === null; });
    caja.replaceChildren();
    if (!faltan.length) return;
    caja.append(crear('h2', '💵 Falta el EFECTIVO REAL'));
    faltan.forEach(function (c) {
      var x = crear('section', '', 'falta');
      x.dataset.clave = c.clave;
      x.append(crear('b', dia(c) + (c.cajero ? ' · ' + nombre(c.cajero) : '')), cuadro(c, function (r, n) { var p = crear('p', '✅ ' + dia(c) + ': guardé ' + E.plata(n) + '. ' + resultado(r), 'guardado'); p.setAttribute('role', 'status'); caja.prepend(p); }));
      caja.append(x);
    });
  }

  window.EfectivoReal = {
    // Trae lo que hay en la planilla. Con ir = true lleva a lo que falta (recién mandado el cierre)
    cargar: function (p, ir) {
      pedir = p;
      return pedir('verEfectivos', [pin()]).then(function (l) {
        lista = l;
        if (!caja.contains(document.activeElement)) pintar();   // si está escribiendo, no se le borra
        if (ir && caja.querySelector('.falta')) caja.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }).catch(function () {});
    },
    // El de un cierre abierto, para verlo o corregirlo
    abrir: function (donde, fecha, turno) {
      var c = lista.filter(function (x) { return x.clave === fecha + '|' + turno; })[0];
      donde.replaceChildren();
      if (!c) return;
      donde.append(cuadro(c, function (r, n) { window.EfectivoReal.abrir(donde, fecha, turno); donde.append(crear('p', '✅ Guardé ' + E.plata(n) + '. ' + resultado(r), 'guardado')); }));
    }
  };
})();
