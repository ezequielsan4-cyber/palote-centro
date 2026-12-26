// Lo común de Pagos, Pedidos y Agenda de pagos: el pedido a la planilla, el PIN de encargado y el día que se está viendo.
// El PIN lo controla la planilla de Vencimientos; acá solo se recuerda en este celular, igual que en Cierre de caja.
(function () {
  var URL_APP = 'https://script.google.com/macros/s/AKfycbyvsWO52OXnhhgAKl9dRHUgiiPRYHQ9U2uEckssgEblSapCAhSx1cUePQkAiH30Op8kTQ/exec';
  var ZONA = 'America/Argentina/Buenos_Aires', pin = '';

  function guardado(v) { try { if (v === undefined) return localStorage.getItem('pinVenc') || ''; if (v) localStorage.setItem('pinVenc', v); else localStorage.removeItem('pinVenc'); } catch (e) { return ''; } }

  // Escribe el PIN como primer dato de cada pedido
  function pedir(funcion, datos) {
    return fetch(URL_APP, { method: 'POST', credentials: 'omit', body: JSON.stringify({ f: funcion, a: [pin].concat(datos) }) })
      .catch(function () { throw new Error('No hay conexión. Probá de nuevo.'); })
      .then(function (r) { return r.text(); })
      .then(function (t) {
        var r;
        try { r = JSON.parse(t); } catch (e) { throw new Error('Google no respondió bien. Probá de nuevo en un minuto.'); }
        if (!r.ok) throw new Error(r.error || 'Error de la planilla');
        return r.r;
      });
  }

  function crear(etiqueta, texto, clase) { var x = document.createElement(etiqueta); if (texto) x.textContent = texto; if (clase) x.className = clase; return x; }
  function hoy() { return new Date().toLocaleDateString('en-CA', { timeZone: ZONA }); }
  function mover(f, dias) { var d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + dias); return d.toISOString().slice(0, 10); }
  function largo(f) { var t = new Date(f + 'T12:00:00Z').toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).replace(',', ''); return t.charAt(0).toUpperCase() + t.slice(1); }
  function corto(f) { return f ? f.slice(8, 10) + '/' + f.slice(5, 7) + '/' + f.slice(0, 4) : ''; }

  function plata(n) { return (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('es-AR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); }
  // "31.500,50" o "31500.5" → número. Devuelve NaN si no se entiende.
  function numero(t) {
    t = t.replace(/[$\s]/g, '');
    if (!t) return 0;
    if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t) || /^\d+(,\d{1,2})?$/.test(t)) return parseFloat(t.replace(/\./g, '').replace(',', '.'));
    return /^\d+\.\d{1,2}$/.test(t) ? parseFloat(t) : NaN;
  }
  function campoPlata(c) { c.addEventListener('blur', function () { var n = numero(c.value); if (n) c.value = plata(n); }); }
  function sinTildes(t) { return t.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim(); }

  // El mismo número si se reintenta lo mismo: la planilla no lo carga dos veces. Sin datos, empieza de nuevo.
  function identificador() {
    var ultimo = '', id = '';
    return function (d) { if (!d) { ultimo = ''; return ''; } var h = JSON.stringify(d); if (h !== ultimo) { ultimo = h; id = Date.now().toString(36) + Math.random().toString(36).slice(2, 10).padEnd(8, '0'); } return id; };
  }

  // Con 3 letras muestra los proveedores. todos() da la lista; elegido(nombre) avisa cuál quedó ('' si se está escribiendo).
  function buscador(campo, lista, todos, elegido) {
    campo.addEventListener('input', function () {
      var t = sinTildes(campo.value);
      elegido(''); lista.textContent = '';
      if (t.length < 3) return;
      var hay = todos().filter(function (p) { return sinTildes(p).indexOf(t) >= 0; }).sort(function (a, b) { return (sinTildes(b).indexOf(t) === 0) - (sinTildes(a).indexOf(t) === 0); }).slice(0, 6);
      hay.forEach(function (p) { opcion(p, p); });
      if (!hay.some(function (p) { return sinTildes(p) === t; })) opcion('➕ Usar "' + campo.value.trim().toUpperCase() + '" como nuevo', campo.value.trim().toUpperCase());
    });
    function opcion(texto, nombre) { var b = crear('button', texto); b.type = 'button'; b.addEventListener('click', function () { campo.value = nombre; lista.textContent = ''; elegido(nombre); }); lista.append(b); }
  }

  // Pide el PIN si hace falta. abrir(fecha) devuelve una promesa que falla si el PIN está mal.
  function empezar(abrir) {
    var puerta = document.getElementById('puerta'), app = document.getElementById('app'), aviso = document.getElementById('puertaAviso'), campo = document.getElementById('pinEnc'), boton = puerta.querySelector('button');
    function entrar(p) {
      pin = p; boton.disabled = true; aviso.textContent = 'Abriendo...';
      abrir().then(function () { guardado(p); puerta.hidden = true; app.hidden = false; aviso.textContent = ''; }, function (e) {
        if (/pin/i.test(e.message)) { guardado(''); campo.value = ''; } else campo.value = p;
        aviso.textContent = '❌ ' + e.message; puerta.hidden = false; app.hidden = true;
      }).then(function () { boton.disabled = false; });
    }
    puerta.addEventListener('submit', function (e) { e.preventDefault(); entrar(campo.value.trim()); });
    if (guardado()) entrar(guardado());
  }

  // Flechas y calendario para cambiar de día
  function dias(cambio, tope) {
    var campo = document.getElementById('dia'), titulo = document.getElementById('diaTitulo'), sig = document.getElementById('diaSig'), f = hoy();
    function pintar() { campo.value = f; titulo.textContent = (f === hoy() ? 'Hoy, ' : '') + largo(f).replace(/^./, function (c) { return f === hoy() ? c.toLowerCase() : c; }); sig.disabled = !!tope && f >= hoy(); }
    function ir(n) { if (!n || (tope && n > hoy())) return pintar(); f = n; pintar(); cambio(f); }
    if (tope) campo.max = hoy();
    document.getElementById('diaAnt').addEventListener('click', function () { ir(mover(f, -1)); });
    sig.addEventListener('click', function () { ir(mover(f, 1)); });
    campo.addEventListener('change', function () { ir(campo.value); });
    pintar();
    return function () { return f; };
  }

  window.Encargado = { pedir: pedir, crear: crear, hoy: hoy, corto: corto, largo: largo, plata: plata, numero: numero, campoPlata: campoPlata, sinTildes: sinTildes, identificador: identificador, buscador: buscador, empezar: empezar, dias: dias };
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/palote-centro/sw.js');
})();
