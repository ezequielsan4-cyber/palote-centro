// Anota quién abre cada opción del equipo: nombre guardado en este celular, opción, hora y si fue desde la app instalada o el navegador. Nada más. Matias lo ve en su menú (el ojito) y en entradas/.
// Lo cargan el inicio y volver.js. No frena la app: se guarda en el celular y se manda por detrás; sin internet, sale la próxima vez que se abra con conexión.
// Opción nueva del equipo: sumarla a OPCIONES. Lo del encargado no se anota.
(function () {
  if (window.paloteEntradas) return;
  var OPCIONES = { '/palote-centro/': 'Inicio', '/stock-palote/': 'Stock', '/recepcion-palote/': 'Recepción', '/palote-centro/tareas/': 'Tareas', '/palote-centro/vencimientos/': 'Vencimientos', '/palote-centro/produccion/': 'Producción', '/palote-centro/horarios/': 'Horarios', '/palote-centro/avisar/': 'Avisar' };
  var PLANILLA = 'https://script.google.com/macros/s/AKfycbyvsWO52OXnhhgAKl9dRHUgiiPRYHQ9U2uEckssgEblSapCAhSx1cUePQkAiH30Op8kTQ/exec';
  var COLA = 'palote_entradas', ULTIMAS = 'palote_entradas_ultimas', DIA = 86400000, SEGUIDO = 600000;   // volver a entrar antes de 10 minutos no cuenta de nuevo

  function leer(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function sacar(k, vacio) { try { return JSON.parse(leer(k)) || vacio; } catch (e) { return vacio; } }
  function guardar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function opcion(ruta) { return OPCIONES[ruta.replace(/index\.html$/, '').replace(/\/?$/, '/')]; }
  function encargado() { return leer('palote_encargado') === '1' && !!(leer('palote_panel_tareas') || leer('pinVenc')); }
  function nombre() { return (leer('palote_soy_tareas') || leer('palote_soy') || '').trim().split(' ')[0].toUpperCase(); }

  function modo() { return navigator.standalone || ['standalone', 'fullscreen', 'minimal-ui'].some(function (x) { return matchMedia('(display-mode: ' + x + ')').matches; }) ? 'APP' : 'WEB'; }

  function sumar(t, n, o) {
    var m = modo(), u = sacar(ULTIMAS, {}), k = [n, o, m].join('|');
    if (t - (u[k] || 0) < SEGUIDO && t >= u[k]) return;
    Object.keys(u).forEach(function (x) { if (t - u[x] > SEGUIDO) delete u[x]; });
    u[k] = t;
    guardar(ULTIMAS, u);
    guardar(COLA, sacar(COLA, []).concat({ t: t, n: n, o: o, m: m }).slice(-200));
  }

  // Lo mandado sale de la cola solo cuando la planilla contesta que sí
  function enviar() {
    if (navigator.onLine === false || !sacar(COLA, []).length) return;
    // Los celulares viejos no tienen locks: mandan igual, y si algo sale dos veces la planilla lo saltea
    (navigator.locks ? function (hacer) { return navigator.locks.request('palote_entradas', { ifAvailable: true }, hacer); } : function (hacer) { return Promise.resolve(true).then(hacer); })(function (libre) {
      var l = sacar(COLA, []).filter(function (x) { return Date.now() - x.t < 14 * DIA; }).slice(0, 40);
      if (!libre) return;
      if (!l.length) return guardar(COLA, []);
      return fetch(PLANILLA, { method: 'POST', credentials: 'omit', keepalive: true, body: JSON.stringify({ f: 'anotarEntradas', a: [l] }) }).then(function (r) { return r.json(); }).then(function (r) {
        if (!r.ok) return;
        var ya = l.map(function (x) { return x.t + x.o; });
        guardar(COLA, sacar(COLA, []).filter(function (x) { return ya.indexOf(x.t + x.o) < 0; }));
      });
    }).catch(function () {});   // queda para la próxima
  }

  var aca = !/[?&]encargado/.test(location.search) && opcion(location.pathname), abierta = Date.now(), anotado = null;
  function cuenta() { return aca && !encargado() && !document.getElementById('cerrada') && !document.getElementById('franco'); }   // tapada: no entró
  function anotar() {
    if (!cuenta()) return;
    var n = nombre();
    if (anotado === n) return;
    sumar(anotado === null ? abierta : Date.now(), n, aca);
    anotado = n;
    enviar();
  }
  if (aca) {
    // En Tareas se espera al ingreso con PIN, que dice quién es. En las demás alcanza con unos segundos, para saber si la app está cerrada para esa persona.
    setTimeout(anotar, aca === 'Tareas' ? 90000 : 5000);
    window.addEventListener('palote-soy', anotar);   // avisa puente.js; si en el mismo celular entra otra persona, es otra entrada
    window.addEventListener('pagehide', function () { if (anotado === null) anotar(); });
  }
  // La app quedó abierta de fondo y la vuelven a mirar: también es entrar
  var oculta = 0;
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { oculta = Date.now(); return; }
    if (!oculta || Date.now() - oculta < SEGUIDO || anotado === null || !cuenta()) return;
    sumar(Date.now(), nombre(), aca);
    enviar();
  });
  window.addEventListener('online', enviar);
  setTimeout(enviar, 4000);

  window.paloteEntradas = { opcion: opcion, opciones: Object.keys(OPCIONES).map(function (k) { return OPCIONES[k]; }).slice(1) };   // el inicio no es una opción: sirve para saber quién tiene la app
})();
