// Abre una app de Apps Script desde esta página, sin depender de la cuenta de Google del celular.
// La pantalla queda guardada en el teléfono y abre al instante; los datos se piden siempre a la planilla.
// Cada página define antes: window.APP = { nombre, url, clave }. Con ?encargado abre el panel de encargado.
(function () {
  var APP = window.APP;
  if (!window.paloteRed) document.write('<script src="/palote-centro/sinred.js"><\/script>');   // queda listo antes de arrancar()
  var panel = new URLSearchParams(location.search).has('encargado');
  var GUARDADA = 'palote_app_' + APP.clave + (panel ? '_encargado' : '');
  var CLAVE = 'palote_panel_' + APP.clave;

  function leer(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function guardar(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }

  // El PIN de encargado es uno solo para todas las apps: si este celular ya lo tiene, los paneles entran solos
  function pinUnico() { return leer('pinVenc') || ''; }
  if (panel && APP.clave === 'produccion' && !leer('palote_panel_pin') && pinUnico()) guardar('palote_panel_pin', pinUnico());

  // Sin internet, sinred.js contesta con lo guardado en el celular y deja lo cargado en una cola que se envía sola
  function pedir(funcion, datos) {
    return window.paloteRed.pedir(APP.clave, APP.url, funcion, datos).then(function (r) {
      // Clave del panel de Tareas: se recuerda solo si fue correcta (Vencimientos ya la recuerda por su cuenta)
      if (funcion === 'panelLogin') {
        guardar(CLAVE, r && r.ok ? datos[0] : null);
        if (r && r.ok && !pinUnico() && /^\d{4}$/.test(datos[0])) guardar('pinVenc', datos[0]);   // sirve también en los demás paneles
      }
      if (funcion === 'verificarPin' && r && r.ok) window.paloteRed.planes(datos[0], datos[1]);   // deja las listas de los turnos en el celular
      quienEntro(funcion, datos, r);
      return r;
    });
  }

  // Recuerda el nombre (nunca el PIN) de quien entró a Tareas en este celular, para saludarlo en el inicio y en Horarios
  var empleados = [];
  function quienEntro(funcion, datos, r) {
    if (APP.clave !== 'tareas' || panel) return;
    if (leer('palote_encargado') === '1' && (leer('palote_panel_tareas') || pinUnico())) return;   // el encargado entra a probar: no le cambia el nombre
    if (funcion === 'getConfig') { empleados = ((r && r.empleados) || []).map(function (e) { return e.nombre || e; }); return; }
    if (['verificarPin', 'saveProgress', 'enviarInforme', 'misInformes'].indexOf(funcion) < 0 || !r || r.ok === false) return;
    var valores = [];
    (datos || []).forEach(function (d) { if (d && typeof d === 'object') Object.keys(d).forEach(function (k) { valores.push(d[k]); }); else valores.push(d); });
    var quien = valores.filter(function (v) { return typeof v === 'string' && empleados.indexOf(v) >= 0; })[0];
    if (quien) { guardar('palote_soy', quien); guardar('palote_soy_tareas', quien); }   // el segundo no se cambia eligiendo otro nombre en Horarios
  }

  // Reemplaza a google.script.run, que solo existe adentro de la página de Google
  function corredor(bien, mal) {
    return new Proxy({}, { get: function (_, k) {
      if (k === 'withSuccessHandler') return function (f) { return corredor(f, mal); };
      if (k === 'withFailureHandler') return function (f) { return corredor(bien, f); };
      return function () { pedir(k, [].slice.call(arguments)).then(function (r) { if (bien) bien(r); }, function (e) { if (mal) mal(e); }); };
    } });
  }
  window.google = { script: { run: corredor() } };

  // Entra sola al panel de Tareas si este celular ya tiene la clave
  window.paloteEntrar = function () {
    var c = leer(CLAVE) || pinUnico(), campo = document.getElementById('clave'), boton = document.getElementById('ok');
    if (c && campo && boton) { campo.value = c; boton.click(); }
  };

  function mostrar(html) {
    var cab = '<meta name="viewport" content="width=device-width, initial-scale=1"><title>' + APP.nombre + '</title><link rel="manifest" href="/palote-centro/manifest.webmanifest"><link rel="icon" type="image/png" href="/palote-centro/icon-192.png"><script src="/palote-centro/volver.js" defer><\/script>';
    html = html.replace(/<head[^>]*>/i, function (h) { return h + cab; });
    var fin = html.toLowerCase().lastIndexOf('</body>');
    if (fin >= 0) html = html.slice(0, fin) + (panel ? '<script>paloteEntrar()<\/script>' : '<script src="/palote-centro/borrador.js"><\/script>') + html.slice(fin);
    document.open(); document.write(html); document.close();
  }

  function bajar() {
    return pedir('pagina', panel ? ['encargado'] : []).then(function (html) { guardar(GUARDADA, html); return html; });
  }

  function arrancar() {
    var html = leer(GUARDADA);
    if (html) {
      mostrar(html);
      bajar().catch(function () {});   // si hay una versión nueva, se usa la próxima vez que se abra
      return;
    }
    document.getElementById('texto').textContent = 'Abriendo ' + APP.nombre + '...';
    bajar().then(mostrar).catch(function (e) {
      document.getElementById('barra').hidden = true;
      document.getElementById('texto').textContent = e.message;
      document.getElementById('otra').hidden = false;
    });
  }

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/palote-centro/sw.js');
  // Recién cuando esta página terminó de leerse: si no, la app se escribiría adentro en vez de reemplazarla
  document.addEventListener('DOMContentLoaded', function () { setTimeout(arrancar, 0); });
})();
