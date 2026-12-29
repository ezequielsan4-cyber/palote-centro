// Lo común de Pagos, Pedidos y Agenda semanal: el pedido a la planilla, el PIN de encargado y el día que se está viendo.
// El PIN lo controla la planilla de Vencimientos; acá solo se recuerda en este celular, igual que en Cierre de caja.
(function () {
  var URL_APP = 'https://script.google.com/macros/s/AKfycbyvsWO52OXnhhgAKl9dRHUgiiPRYHQ9U2uEckssgEblSapCAhSx1cUePQkAiH30Op8kTQ/exec';
  var ZONA = 'America/Argentina/Buenos_Aires', pin = '';

  function guardado(v) { try { if (v === undefined) return localStorage.getItem('pinVenc') || ''; if (v) localStorage.setItem('pinVenc', v); else localStorage.removeItem('pinVenc'); } catch (e) { return ''; } }

  // Escribe el PIN como primer dato de cada pedido
  function pedir(funcion, datos) { return mandar(funcion, [pin].concat(datos)); }
  // Lo mismo, pero a la planilla de Producción de sanguches (Insumos)
  function pedirProduccion(funcion, datos) {
    return traer('produccion', 'https://script.google.com/macros/s/AKfycbxGlZlTP8-Xjh2SHB72od4alH3ZVN746YAk2vkn5f3UIO3Gt27NH1tiep6CY-rkYJRu/exec', funcion, [pin].concat(datos));
  }
  function sinPin(funcion) { return mandar(funcion, []); }
  // Sin internet muestra los últimos datos que vio este celular; para cambiar algo hace falta conexión
  function sinRed() {
    return window.paloteRed ? Promise.resolve() : new Promise(function (bien, mal) {
      var s = crear('script'); s.src = '/palote-centro/sinred.js'; s.onload = bien; s.onerror = function () { mal(new Error('No hay conexión. Probá de nuevo.')); };
      document.head.append(s);
    });
  }
  function mandar(funcion, datos) { return traer('vencimientos', URL_APP, funcion, datos); }
  var soloGuardado = false;   // true mientras se arma la pantalla con lo último que vio este celular (ver empezar)
  function traer(app, url, funcion, datos) {
    var guardado = soloGuardado;
    return sinRed().then(function () { return guardado ? window.paloteRed.ultima(app, funcion, datos) : window.paloteRed.pedir(app, url, funcion, datos); });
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
  function campoPlata(c) { c.addEventListener('focus', function () { c.select(); }); c.addEventListener('blur', function () { var n = numero(c.value); if (n) c.value = plata(n); }); }
  function bajarPdf(base64, nombre) {
    var t = atob(base64), b = new Uint8Array(t.length), a = crear('a'), i;
    for (i = 0; i < t.length; i++) b[i] = t.charCodeAt(i);
    a.href = URL.createObjectURL(new Blob([b], { type: 'application/pdf' })); a.download = nombre;
    document.body.append(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
  }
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

  // Lee el monto de una foto con la misma lectura de Recepción de Mercadería. La achica antes de mandarla: con 1600 puntos se lee bien y sube rápido.
  var LEER = 'https://script.google.com/macros/s/AKfycbykNsgRUDYXt5M4Bw-X0j9CjLofR3PIsxN_coDiJec_tK4oBUV7SzKaqi2DMw0sWm_WqA/exec';
  function achicar(archivo) {
    return new Promise(function (listo, mal) {
      var i = new Image(), u = URL.createObjectURL(archivo);
      i.onload = function () {
        var k = Math.min(1, 1600 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'), x;
        c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k);
        x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height);
        URL.revokeObjectURL(u); listo(c.toDataURL('image/jpeg', .85));
      };
      i.onerror = function () { URL.revokeObjectURL(u); mal(new Error('No pude abrir esa imagen')); };
      i.src = u;
    });
  }
  // Botón que pone en el campo el total leído. decir(texto, clase) muestra cómo salió.
  function fotoMonto(campo, decir) {
    var ROTULO = '📷 Leer el monto de una foto o captura', caja = crear('label', '', 'foto'), texto = crear('span', ROTULO), entrada = crear('input');
    entrada.type = 'file'; entrada.accept = 'image/*'; caja.append(texto, entrada);
    entrada.addEventListener('change', function () {
      if (!entrada.files[0]) return;
      entrada.disabled = campo.disabled = true; texto.textContent = '⏳ Leyendo...'; decir('');
      achicar(entrada.files[0]).then(function (foto) {
        return fetch(LEER, { method: 'POST', credentials: 'omit', body: JSON.stringify({ f: 'appLeer', a: [foto, 0] }) }).catch(function () { throw new Error('No hay conexión'); });
      }).then(function (r) { return r.json().catch(function () { throw new Error('Google no respondió bien'); }); }).then(function (r) {
        var d = r.ok ? r.r : { error: r.error };
        if (d.error) throw new Error(d.error);
        if (!(d.total > 0)) throw new Error('No encontré el total en la foto');
        campo.value = plata(Math.round(d.total * 100) / 100);
        campo.dispatchEvent(new Event('input', { bubbles: true }));
        decir('✅ Leí ' + campo.value + '. Fijate que sea el total del pedido; si no, corregilo.', 'bien');
      }).catch(function (e) { decir('❌ ' + e.message.replace(/\.$/, '') + '. Escribí el monto a mano o probá con otra foto.', 'mal'); })
        .then(function () { entrada.disabled = campo.disabled = false; entrada.value = ''; texto.textContent = ROTULO; });
    });
    return caja;
  }

  // Logo del proveedor, de la carpeta de Drive "Logo proveedores Palote". Sin logo quedan las iniciales.
  // Se guardan en el celular y se vuelven a pedir cada hora: al llegar, se completan los que ya están en pantalla.
  var LOGO_DE = { NGB: 'BOSETTI', SALTA: 'COCA COLA', VERDURA: 'VERDURAS', 'STOCK DISTRIBUIDORA': 'STOCK DISTRIBUCIONES' }, logos = null, pedidos = false;
  function limpio(t) { return sinTildes(t).replace(/\.(PNG|JPE?G|WEBP|GIF)$/, '').replace(/[^A-Z0-9]+/g, ' ').trim(); }
  function buscarLogo(nombre) {
    var claves = Object.keys(logos), n = limpio(nombre), parte = function (a, b) { return Math.min(a.length, b.length) >= 2 && ((' ' + a + ' ').indexOf(' ' + b + ' ') >= 0 || (' ' + b + ' ').indexOf(' ' + a + ' ') >= 0); };
    var k = claves.filter(function (c) { return limpio(c) === n; })[0] || claves.filter(function (c) { return parte(limpio(c), n); })[0];
    if (!k) Object.keys(LOGO_DE).some(function (a) { return (n === a || parte(n, a)) && (k = claves.filter(function (c) { return parte(limpio(c), LOGO_DE[a]); })[0]); });
    return k && logos[k];
  }
  function ponerLogo(x) {
    var u = buscarLogo(x.dataset.nombre), i;
    if (!u) return;
    i = crear('img'); i.alt = ''; i.src = u; x.replaceChildren(i); x.classList.add('con');
  }
  function logo(nombre) {
    var x = crear('span', nombre.replace(/^(EL|LA|LOS|LAS) /i, '').split(/\s+/).slice(0, 2).map(function (p) { return p.charAt(0); }).join(''), 'logo');
    x.dataset.nombre = nombre; x.setAttribute('aria-hidden', 'true');
    if (!logos) try { logos = JSON.parse(localStorage.getItem('logosProveedores')) || {}; } catch (e) { logos = {}; }
    ponerLogo(x);
    if (!pedidos) { pedidos = true; pedirLogos(); }
    return x;
  }
  function pedirLogos() {
    try { if (Object.keys(logos).length && Date.now() - localStorage.getItem('logosHora') < 36e5) return; } catch (e) {}
    pedir('logosProveedores', []).then(function (l) {
      logos = l;
      document.querySelectorAll('.logo').forEach(ponerLogo);
      try { localStorage.setItem('logosProveedores', JSON.stringify(l)); localStorage.setItem('logosHora', Date.now()); } catch (e) {}   // sin lugar: se piden la próxima vez
    }, function () {});   // sin conexión quedan los guardados o las iniciales
  }

  // Foto de un producto por su código interno: las mismas de Conteo de Stock. Mientras llega, o si no tiene, quedan las iniciales del nombre.
  // Se guardan en el celular (30 días; las que faltan se vuelven a buscar al día siguiente) y se piden solo las que hacen falta, de a 60.
  var fotos = {}, faltan = {}, turnoFotos = 0, pidiendo = false;   // fotos: código -> "miniatura#dirección de la foto grande", o '' si no tiene
  function guardadas(modo, hacer) {
    return new Promise(function (bien, mal) {
      var p = indexedDB.open('palote_fotos', 1);
      p.onupgradeneeded = function () { p.result.createObjectStore('fotos'); };
      p.onerror = mal;
      p.onsuccess = function () {
        var b = p.result, t = b.transaction('fotos', modo), r = hacer(t.objectStore('fotos'));
        t.oncomplete = function () { b.close(); bien(r); }; t.onabort = t.onerror = function () { b.close(); mal(t.error); };
      };
    });
  }
  function ponerFoto(x) {
    var u = (fotos[x.dataset.cod] || '').split('#'), i, g;
    if (!/^data:image\//.test(u[0])) return;
    i = crear('img'); i.alt = ''; i.src = u[0]; x.replaceChildren(i); x.classList.add('con');
    if (!x.classList.contains('grande') || !/^https:/.test(u[1] || '')) return;
    g = new Image(); g.alt = ''; g.referrerPolicy = 'no-referrer'; g.onload = function () { x.replaceChildren(g); }; g.src = u[1];   // sin señal queda la chica
  }
  function foto(cod, nombre, grande) {
    var x = crear('span', nombre.split(/[^A-Za-zÁÉÍÓÚÑáéíóúñ0-9]+/).filter(Boolean).slice(0, 2).map(function (p) { return p.charAt(0); }).join('').toUpperCase(), 'logo producto' + (grande ? ' grande' : ''));
    x.dataset.cod = cod; x.setAttribute('aria-hidden', 'true');
    if (cod in fotos) ponerFoto(x); else { faltan[cod] = true; clearTimeout(turnoFotos); turnoFotos = setTimeout(pedirFotos, 60); }
    return x;
  }
  function llegaron(l) {
    l.forEach(function (c) { delete faltan[c]; });
    document.querySelectorAll('.producto').forEach(function (x) { if (l.indexOf(x.dataset.cod) >= 0) ponerFoto(x); });
  }
  function pedirFotos() {
    var cods = Object.keys(faltan), leidas = {};
    if (pidiendo || !cods.length) return;
    pidiendo = true;
    guardadas('readonly', function (s) { cods.forEach(function (c) { s.get(c).onsuccess = function (e) { leidas[c] = e.target.result; }; }); }).catch(function () {}).then(function () {
      var hay = cods.filter(function (c) { var g = leidas[c]; if (!g || Date.now() - g.t > (g.v ? 30 : 1) * 864e5) return false; fotos[c] = g.v; return true; });
      llegaron(hay);
      var pido = cods.filter(function (c) { return hay.indexOf(c) < 0; }).slice(0, 60);
      return pido.length && pedir('fotosProductos', [pido]).then(function (r) {
        pido.forEach(function (c) { fotos[c] = r[c] || ''; });
        llegaron(pido);
        guardadas('readwrite', function (s) { pido.forEach(function (c) { s.put({ t: Date.now(), v: fotos[c] }, c); }); }).catch(function () {});   // sin lugar: se piden la próxima vez
      });
    }).then(function () { pidiendo = false; pedirFotos(); }, function () { pidiendo = false; });   // sin conexión quedan las iniciales
  }

  // Abre la pantalla. abrir() devuelve una promesa que falla si el PIN está mal.
  // Con el PIN guardado en el celular no se muestra el cuadro: sale lo último que se vio y se actualiza solo, con una barrita arriba.
  // El cuadro (#puerta, oculto en encargado.css) aparece solo si no hay PIN guardado o la planilla lo rechaza.
  function empezar(abrir) {
    var puerta = document.getElementById('puerta'), app = document.getElementById('app'), aviso = document.getElementById('puertaAviso'), campo = document.getElementById('pinEnc'), boton = puerta.querySelector('button');
    var carga = crear('div', '', 'cargando'), texto = crear('p', ''), otra = crear('button', 'Reintentar', 'claro');
    texto.setAttribute('role', 'status'); otra.type = 'button'; otra.addEventListener('click', function () { entrar(pin); });
    carga.append(crear('i', '', 'barrita'), texto, otra); carga.hidden = true; puerta.before(carga);

    function estado(t, falla) { carga.hidden = false; carga.classList.toggle('falla', !!falla); texto.textContent = t; otra.hidden = !falla; }
    function pedirPin(t) { carga.hidden = app.hidden = true; puerta.classList.add('ver'); aviso.textContent = t; campo.value = ''; }
    function entrar(p) {
      var deAntes;
      pin = p; boton.disabled = true;
      if (puerta.classList.contains('ver')) aviso.textContent = 'Abriendo...'; else estado(app.hidden ? 'Cargando...' : 'Actualizando...');
      soloGuardado = true;
      try { deAntes = abrir(); } catch (e) { deAntes = Promise.reject(e); }
      soloGuardado = false;
      deAntes.then(function () {   // se puede mirar, pero no tocar hasta que llegue lo nuevo: si no, se borraría lo que esté escribiendo
        puerta.classList.remove('ver'); app.hidden = false; app.inert = true; estado('Actualizando...');
      }, function () {}).then(abrir).then(function () {
        guardado(p); puerta.classList.remove('ver'); aviso.textContent = ''; carga.hidden = true; app.hidden = false;
      }, function (e) {
        if (/pin/i.test(e.message)) { guardado(''); pedirPin('❌ ' + e.message); }
        else if (puerta.classList.contains('ver')) aviso.textContent = '❌ ' + e.message;
        else estado('❌ ' + e.message.replace(/\.?$/, '.') + (app.hidden ? '' : ' Lo que ves es lo último que se bajó.'), true);
      }).then(function () { boton.disabled = false; app.inert = false; });
    }
    puerta.addEventListener('submit', function (e) { e.preventDefault(); entrar(campo.value.trim()); });
    if (guardado()) entrar(guardado()); else pedirPin('');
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

  window.Encargado = { pedir: pedir, pedirProduccion: pedirProduccion, sinPin: sinPin, bajarPdf: bajarPdf, mover: mover, crear: crear, hoy: hoy, corto: corto, largo: largo, plata: plata, numero: numero, campoPlata: campoPlata, sinTildes: sinTildes, identificador: identificador, buscador: buscador, achicar: achicar, fotoMonto: fotoMonto, logo: logo, foto: foto, empezar: empezar, dias: dias };
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/palote-centro/sw.js');
})();
