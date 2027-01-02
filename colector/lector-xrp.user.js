// ==UserScript==
// @name         Lector para el colector XRP
// @namespace    https://ezequielsan4-cyber.github.io/palote-centro/
// @version      1.9
// @description  Agrega un ícono de cámara al lado del código en Ingreso de Mercadería y Etiquetas de Góndola de XRP Mobile. Lee el código de barras y lo escribe en ese campo. Al encargado le muestra en Ingreso las boletas de recepción y sus productos, y en Etiquetas los productos de cada proveedor: al tocar uno, escribe su código.
// @match        https://m.xrp.com.ar/*
// @grant        none
// @inject-into  page
// @noframes
// @run-at       document-end
// @updateURL    https://ezequielsan4-cyber.github.io/palote-centro/colector/lector-xrp.user.js
// @downloadURL  https://ezequielsan4-cyber.github.io/palote-centro/colector/lector-xrp.user.js
// ==/UserScript==
/* Solo toca el campo del código: lo escribe y hace lo mismo que Enter (XRP busca el producto).
   No toca Ingresar, Agregar ni Finalizar, y no lee la sesión.
   Pedido de Matias (29-12): anota en la planilla quién colecta en Etiquetas de Góndola y qué códigos. Si lo abrió alguien del equipo, también anota qué otras
   secciones de XRP abre y qué botones toca ahí. Manda solo nombre, hora y eso: nunca usuario, clave, sesión ni direcciones de XRP. */
(function () {
'use strict';
/* Lector de códigos de barras: el mismo de la app de conteo de stock. */
var Escaner = (function () {
  /* DECODIFICADOR EAN: lee códigos EAN-13 / UPC-A / EAN-8 desde una imagen en grises, sin librerías externas */
  var EAN_L = [[3,2,1,1],[2,2,2,1],[2,1,2,2],[1,4,1,1],[1,1,3,2],[1,2,3,1],[1,1,1,4],[1,3,1,2],[1,2,1,3],[3,1,1,2]];
  var EAN_G = EAN_L.map(function (p) { return p.slice().reverse(); });
  var EAN_PARIDAD = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

  function eanDistancia(r, patron) {
    var total = r[0] + r[1] + r[2] + r[3];
    if (total < 7) return 9;
    var u = total / 7, err = 0;
    for (var i = 0; i < 4; i++) {
      var d = Math.abs(r[i] / u - patron[i]);
      if (d > 0.9) return 9;
      err += d;
    }
    return err / 4;
  }

  function eanDigito(r, usarG) {
    var mejor = null, mejorE = 0.55;
    for (var d = 0; d < 10; d++) {
      var e = eanDistancia(r, EAN_L[d]);
      if (e < mejorE) { mejorE = e; mejor = { d: d, tag: 'L' }; }
      if (usarG) {
        var e2 = eanDistancia(r, EAN_G[d]);
        if (e2 < mejorE) { mejorE = e2; mejor = { d: d, tag: 'G' }; }
      }
    }
    return mejor;
  }

  function eanGuardia(a) {
    var u = 0, i;
    for (i = 0; i < a.length; i++) u += a[i];
    u /= a.length;
    for (i = 0; i < a.length; i++) if (Math.abs(a[i] - u) / u > 0.65) return false;
    return true;
  }

  function eanChecksum(d) {
    var n = d.length, s = 0;
    for (var i = 0; i < n - 1; i++) s += d[i] * (((n - 2 - i) % 2 === 0) ? 3 : 1);
    return (10 - (s % 10)) % 10 === d[n - 1];
  }

  function eanDesde(runs, i, n) {
    var necesito = 3 + 4 * n + 5 + 4 * n + 3;
    if (i + necesito > runs.length) return null;
    if (!eanGuardia(runs.slice(i, i + 3))) return null;
    var p = i + 3, izq = [], tags = '', k, m;
    for (k = 0; k < n; k++) {
      m = eanDigito(runs.slice(p, p + 4), true);
      if (!m) return null;
      izq.push(m.d); tags += m.tag; p += 4;
    }
    if (!eanGuardia(runs.slice(p, p + 5))) return null;
    p += 5;
    var der = [];
    for (k = 0; k < n; k++) {
      m = eanDigito(runs.slice(p, p + 4), false);
      if (!m) return null;
      der.push(m.d); p += 4;
    }
    if (!eanGuardia(runs.slice(p, p + 3))) return null;
    // zona de silencio: espacio claro y ancho antes y después del código
    var u = (runs[i] + runs[i + 1] + runs[i + 2]) / 3;
    if (i < 1 || runs[i - 1] < 4 * u) return null;
    if (p + 3 >= runs.length || runs[p + 3] < 4 * u) return null;
    var digitos;
    if (n === 6) {
      var primero = EAN_PARIDAD.indexOf(tags);
      if (primero < 0) return null;
      digitos = [primero].concat(izq, der);
    } else {
      if (tags !== 'LLLL') return null;
      digitos = izq.concat(der);
    }
    return eanChecksum(digitos) ? digitos.join('') : null;
  }

  // Convierte una línea de luminosidad en corridas (anchos de barras y espacios)
  function eanCorridas(sig, modo) {
    var n = sig.length, i;
    if (n < 60) return null;
    var th = new Float32Array(n);
    if (modo === 0) {
      var cant = new Uint32Array(256), lo = -1, hi = -1, acum = 0;
      for (i = 0; i < n; i++) cant[sig[i]]++;
      for (i = 0; hi < 0; i++) {
        acum += cant[i];
        if (lo < 0 && acum > Math.floor(n * 0.08)) lo = i;
        if (acum > Math.floor(n * 0.92)) hi = i;
      }
      if (hi - lo < 35) return null;
      for (i = 0; i < n; i++) th[i] = (lo + hi) / 2;
    } else {
      var ventana = Math.max(20, Math.floor(n / 6)), pref = new Float64Array(n + 1);
      pref[0] = 0;
      for (i = 0; i < n; i++) pref[i + 1] = pref[i] + sig[i];
      for (i = 0; i < n; i++) {
        var a = Math.max(0, i - ventana), b = Math.min(n, i + ventana);
        th[i] = (pref[b] - pref[a]) / (b - a) * 0.92;
      }
    }
    var runs = [], oscura = sig[0] < th[0], primeraOscura = oscura, largo = 0;
    for (i = 0; i < n; i++) {
      var o = sig[i] < th[i];
      if (o === oscura) largo++; else { runs.push(largo); oscura = o; largo = 1; }
    }
    runs.push(largo);
    return { runs: runs, primeraOscura: primeraOscura };
  }

  function eanEnCorridas(c) {
    var variantes = [c.runs, c.runs.slice().reverse()];
    var paridades = [c.primeraOscura, ((c.runs.length - 1) % 2 === 0) ? c.primeraOscura : !c.primeraOscura];
    for (var v = 0; v < 2; v++) {
      var runs = variantes[v], oscuraEnPar = paridades[v];
      for (var i = oscuraEnPar ? 0 : 1; i <= runs.length - 43; i += 2) {
        var r = eanDesde(runs, i, 6) || eanDesde(runs, i, 4);
        if (r) return r;
      }
    }
    return null;
  }

  function eanLinea(sig) {
    for (var modo = 0; modo < 2; modo++) {
      var c = eanCorridas(sig, modo);
      if (c) { var r = eanEnCorridas(c); if (r) return r; }
    }
    return null;
  }

  // Recorre la imagen con líneas (derechas e inclinadas), en horizontal y en vertical.
  // Devuelve un código solo si lo leen "minimo" líneas distintas (evita lecturas falsas).
  function eanBarrer(g, w, h, vertical, paso, minimo, debil) {
    var W = vertical ? h : w, H = vertical ? w : h;
    var pendientes = [0, 0.12, -0.12, 0.25, -0.25, 0.4, -0.4];
    var cuenta = {};
    for (var pi = 0; pi < pendientes.length; pi++) {
      var s = pendientes[pi];
      var desde = s === 0 ? 0.05 : 0.25, hasta = s === 0 ? 0.95 : 0.75, salto = s === 0 ? paso : paso * 2;
      var vueltas = Math.floor((hasta - desde) / salto);
      for (var n = 0; n <= vueltas; n++) {          // del centro hacia los bordes: el código suele estar en el medio
        var f = 0.5 + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * salto;
        var y0 = f * H, sig = [];
        for (var x = 0; x < W; x++) {
          var y = Math.round(y0 + s * (x - W / 2));
          if (y < 0 || y >= H) continue;
          sig.push(vertical ? g[x * w + y] : g[y * w + x]);
        }
        var r = eanLinea(sig);
        if (r) {
          cuenta[r] = (cuenta[r] || 0) + 1;
          if (cuenta[r] >= minimo) return r;
          if (debil) debil.r = r;
        }
      }
    }
    return null;
  }

  // paso: separación entre líneas (0.02 = fino, para fotos; 0.05 = rápido, para video); minimo: aciertos necesarios
  function decodificarGris(g, w, h, paso, minimo, debil) {
    paso = paso || 0.02;
    minimo = minimo || 2;
    return eanBarrer(g, w, h, false, paso, minimo, debil) || eanBarrer(g, w, h, true, paso, minimo, debil);
  }
  // Agranda la imagen (interpolación bilineal): ayuda con códigos chicos en fotos grandes
  function ampliarGris(g, w, h, k) {
    var W = Math.round(w * k), H = Math.round(h * k), out = new Uint8Array(W * H);
    for (var y = 0; y < H; y++) {
      var sy = y / k, y0 = Math.floor(sy), y1 = Math.min(h - 1, y0 + 1), fy = sy - y0;
      for (var x = 0; x < W; x++) {
        var sx = x / k, x0 = Math.floor(sx), x1 = Math.min(w - 1, x0 + 1), fx = sx - x0;
        var a = g[y0 * w + x0] * (1 - fx) + g[y0 * w + x1] * fx;
        var b = g[y1 * w + x0] * (1 - fx) + g[y1 * w + x1] * fx;
        out[y * W + x] = a * (1 - fy) + b * fy;
      }
    }
    return { g: out, w: W, h: H };
  }

  // Para fotos: lectura normal o, si ya falló, la misma imagen agrandada al doble
  function decodificarFoto(g, w, h, agrandada) {
    if (!agrandada) return decodificarGris(g, w, h, 0.02, 2);
    var a = ampliarGris(g, w, h, 2);
    return decodificarGris(a.g, a.w, a.h, 0.02, 2);
  }
  /* FIN DECODIFICADOR EAN */

  function aGris(d) {
    var n = d.length / 4, g = new Uint8Array(n);
    for (var i = 0, j = 0; i < n; i++, j += 4) g[i] = (d[j] * 299 + d[j + 1] * 587 + d[j + 2] * 114) / 1000;
    return g;
  }

  // p: { d: píxeles, w, h, modo: 'video' | 'foto' | 'grande' }
  function decodificarPedido(p) {
    var g = aGris(p.d), debil = {};
    // video: con dos líneas iguales alcanza; si lo vio una sola, va con '?' para confirmarlo en otro cuadro
    if (p.modo === 'video') return decodificarGris(g, p.w, p.h, 0.04, 2, debil) || (debil.r ? '?' + debil.r : null);
    return decodificarFoto(g, p.w, p.h, p.modo === 'grande');
  }

  // La lectura corre en segundo plano (Worker): la cámara y los botones no se traban mientras busca el código
  var lector = null, lectorPedidos = {}, lectorNro = 0;

  function lectorArrancar() {
    if (lector !== null) return;
    try {
      var partes = [eanDistancia, eanDigito, eanGuardia, eanChecksum, eanDesde, eanCorridas, eanEnCorridas, eanLinea, eanBarrer, decodificarGris, ampliarGris, decodificarFoto, aGris, decodificarPedido];
      var codigo = 'var EAN_L=' + JSON.stringify(EAN_L) + ',EAN_G=' + JSON.stringify(EAN_G) + ',EAN_PARIDAD=' + JSON.stringify(EAN_PARIDAD) + ';' +
        partes.map(String).join(';') +
        ';onmessage=function(e){var r=null,p=e.data;try{if(p.foto){var c=new OffscreenCanvas(p.w,p.h),x=c.getContext("2d",{willReadFrequently:true});x.drawImage(p.foto,0,0);p.foto.close();p.d=x.getImageData(0,0,p.w,p.h).data}r=decodificarPedido(p)}catch(x){if(p.foto)r="!"}postMessage({id:e.data.id,r:r})};';
      lector = new Worker(URL.createObjectURL(new Blob([codigo], { type: 'text/javascript' })));
      lector.onmessage = function (e) {
        var f = lectorPedidos[e.data.id];
        delete lectorPedidos[e.data.id];
        if (f) f(e.data.r);
      };
      lector.onerror = function () {          // si el navegador no lo permite, se lee en la página
        var p = lectorPedidos;
        lector = false; lectorPedidos = {};
        Object.keys(p).forEach(function (k) { p[k](null); });
      };
    } catch (e) { lector = false; }
  }

  function leerPixeles(img, modo, listo) {
    lectorArrancar();
    var p = { id: ++lectorNro, d: img.data, w: img.width, h: img.height, modo: modo };
    if (lector) { lectorPedidos[p.id] = listo; lector.postMessage(p, [p.d.buffer]); return; }
    setTimeout(function () { var r = null; try { r = decodificarPedido(p); } catch (e) {} listo(r); }, 0);
  }

  // Video: el cuadro pasa entero al Worker sin leer píxeles en la página, así la cámara se ve fluida. Falla si el navegador no puede.
  var directo = typeof OffscreenCanvas === 'function' && typeof createImageBitmap === 'function';
  function leerCuadro(v, x, y, a, h, w2, h2, listo) {
    lectorArrancar();
    if (!directo || !lector) return Promise.reject();
    return createImageBitmap(v, x, y, a, h, { resizeWidth: w2, resizeHeight: h2 }).then(function (b) {
      if (!lector) { b.close(); throw new Error('sin Worker'); }
      var p = { id: ++lectorNro, foto: b, w: w2, h: h2, modo: 'video' };
      lectorPedidos[p.id] = listo; lector.postMessage(p, [b]);
    });
  }

  function lectorDelTelefono() {
    if (!('BarcodeDetector' in window)) return null;
    try { return new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'itf'] }); } catch (e) {}
    try { return new BarcodeDetector(); } catch (e) { return null; }
  }

  var stream = null, turno = 0;
  function cerrar(v) { turno++; if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; v.srcObject = null; }
  function puede() { try { return stream.getVideoTracks()[0].getCapabilities() || {}; } catch (e) { return {}; } }
  function tieneLuz() { return !!puede().torch; }
  // flash y enfoque van juntos: cada pedido reemplaza al anterior
  function luz(on) {
    var p = stream && stream.getVideoTracks()[0], c = puede(), a = {};
    if (!p) return Promise.reject();
    if (c.torch && on !== null) a.torch = on;
    if ((c.focusMode || []).indexOf('continuous') >= 0) a.focusMode = 'continuous';
    return Object.keys(a).length ? p.applyConstraints({ advanced: [a] }) : Promise.resolve();
  }
  /** Abre la cámara y llama a listo(codigo) con el primero que lee. La promesa falla si no deja usar la cámara. */
  function abrir(v, listo) {
    cerrar(v); var mio = turno;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject(new Error('sin cámara'));
    return navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } }, audio: false }).then(function (s) {
      if (mio !== turno) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
      stream = s; v.srcObject = s; var p = v.play(); if (p && p.catch) p.catch(function () {});
      luz(null).catch(function () {});
      mirar(v, mio, listo);
    });
  }
  function mirar(v, mio, listo) {
    var det = lectorDelTelefono(), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }), n = 0, antes = '', cuando = 0;
    function seguir() { if (mio === turno) setTimeout(paso, 30); }
    function fin(r) { if (mio !== turno) return; cerrar(v); listo(r); }
    function propio() {
      if (mio !== turno) return;
      // un cuadro mira la franja entera y el otro el centro con más detalle
      var vw = v.videoWidth, vh = v.videoHeight, cerca = n++ % 2 === 1, a = cerca ? Math.min(vw, 960) : vw, h = Math.round(cerca ? Math.min(vh * 0.4, 540) : Math.min(vh * 0.6, 800)), k = Math.min(1, 960 / a);
      var w2 = Math.round(a * k), h2 = Math.round(h * k), x0 = Math.round((vw - a) / 2), y0 = Math.round((vh - h) / 2);
      leerCuadro(v, x0, y0, a, h, w2, h2, visto).catch(function () {
        directo = false;
        if (mio !== turno) return;
        try {
          c.width = w2; c.height = h2; x.drawImage(v, x0, y0, a, h, 0, 0, w2, h2);
          leerPixeles(x.getImageData(0, 0, w2, h2), 'video', visto);
        } catch (e) { seguir(); }
      });
    }
    function visto(r) {
      if (r === '!') { directo = false; r = null; }  // este celular no deja leer el cuadro en el Worker: sigue por el otro camino
      if (!r) { seguir(); return; }
      if (r[0] !== '?') { fin(r); return; }
      r = r.slice(1);  // lectura floja: vale si se repite en menos de 2 segundos
      if (r === antes && Date.now() - cuando < 2000) { fin(r); return; }
      antes = r; cuando = Date.now(); seguir();
    }
    function paso() {
      if (mio !== turno) return;
      if (!v.videoWidth) { seguir(); return; }
      if (!det) { propio(); return; }
      det.detect(v).then(function (r) { if (r && r.length) fin(r[0].rawValue); else propio(); }).catch(propio);
    }
    paso();
  }
  /** Código de una foto, o '' si no se pudo leer. */
  function foto(file) {
    return new Promise(function (bien) {
      var u = URL.createObjectURL(file), im = new Image(), det = lectorDelTelefono(), pruebas = [[1100, 'foto'], [1800, 'foto'], [1100, 'grande'], [2800, 'foto'], [1800, 'grande']];
      im.onerror = function () { URL.revokeObjectURL(u); bien(''); };
      im.onload = function () { URL.revokeObjectURL(u); probar(0); };
      im.src = u;
      function probar(i) {
        if (i >= pruebas.length) { bien(''); return; }
        var k = Math.min(1, pruebas[i][0] / Math.max(im.width, im.height)), c = document.createElement('canvas'), x = c.getContext('2d');
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); x.drawImage(im, 0, 0, c.width, c.height);
        function propio() { leerPixeles(x.getImageData(0, 0, c.width, c.height), pruebas[i][1], function (r) { if (r) bien(r); else probar(i + 1); }); }
        if (det && pruebas[i][1] === 'foto') det.detect(c).then(function (r) { if (r && r.length) bien(r[0].rawValue); else propio(); }).catch(propio); else propio();
      }
    });
  }
  return { abrir: abrir, cerrar: cerrar, foto: foto, luz: luz, tieneLuz: tieneLuz };
})();

var listo = document.createElement('div');   // se ve unos segundos en cualquier pantalla de XRP: el lector está andando
var QUIEN = window.plQuien || { n: '', equipo: false };
listo.textContent = '📷 Lector 1.9 listo' + (QUIEN.equipo ? '. Se anota lo que hacés en el Colector' + (QUIEN.n ? ', ' + QUIEN.n : '') : '');
listo.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147482000;padding:10px 18px;border-radius:22px;background:#6d1a2b;color:#fff;font:bold 16px Arial,sans-serif;pointer-events:none';
document.body.appendChild(listo);
setTimeout(function () { listo.remove(); }, 4000);

/* Quién colecta: queda en este celular hasta que la planilla contesta que lo guardó, así no se pierde sin internet. */
var PLANILLA = 'https://script.google.com/macros/s/AKfycbyvsWO52OXnhhgAKl9dRHUgiiPRYHQ9U2uEckssgEblSapCAhSx1cUePQkAiH30Op8kTQ/exec', COLA = 'palote_colecta', mandando = false;
function cola() { try { return JSON.parse(localStorage.getItem(COLA)) || []; } catch (e) { return []; } }
function guardarCola(l) { try { localStorage.setItem(COLA, JSON.stringify(l.slice(-1000))); } catch (e) {} }
function anotar(que, detalle) {
  var l = cola(), u = l[l.length - 1], t = Date.now();
  if (u && u.q === que && u.d === detalle && t - u.t < 4000) return;      // el mismo código entra por el lector y por el campo
  l.push({ t: t, n: QUIEN.equipo ? QUIEN.n : 'ENCARGADO', q: que, d: detalle }); guardarCola(l); enviar();
}
function enviar() {
  var l = cola().slice(0, 50);
  if (mandando || !l.length || navigator.onLine === false) return;
  mandando = true;
  fetch(PLANILLA, { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true, body: JSON.stringify({ f: 'anotarColecta', a: [l] }) }).then(function (r) { return r.json(); }).then(function (r) {
    if (!r.ok) throw new Error(r.error);
    var ya = l.map(function (x) { return x.t + x.q + x.d; });
    guardarCola(cola().filter(function (x) { return ya.indexOf(x.t + x.q + x.d) < 0; }));
    mandando = false;
    if (cola().length) enviar();
  }).catch(function () { mandando = false; });
}
enviar(); setInterval(enviar, 30000); window.addEventListener('online', enviar);

// Alguien del equipo en otra sección: se anota al abrirla y cada botón que toca. El menú, el ingreso y Etiquetas no cuentan
var SECCIONES = { ingreso_mercaderia: 'Ingreso de Mercadería', inventario: 'Inventario', transferencia_interna: 'Transferencia interna', auditoria_stock: 'Auditoría de stock', reposicion_stock: 'Reposición de stock' };
var pagina = location.pathname.replace(/^.*\//, '').replace(/\.\w+$/, '').toLowerCase();
if (QUIEN.equipo && !/^(|home|index|default|unsupported|log(in|out|off)?.*|etiquetas.*)$/.test(pagina) && !document.querySelector('input[type=password]')) {
  var seccion = SECCIONES[pagina] || pagina.replace(/_/g, ' ').slice(0, 40);
  anotar('OTRO', 'Abrió ' + seccion);
  document.addEventListener('click', function (e) {
    var b = e.isTrusted && e.target.closest && e.target.closest('button,a,input[type=button],input[type=submit],input[type=image]');
    if (!b || b.closest('#plCamara') || b.closest('#plLista') || b.id === 'plLector' || b.id === 'plListaBtn' || b.id === 'plMin') return;
    anotar('OTRO', 'Tocó "' + ((b.textContent || '').trim() || b.value || b.title || b.alt || b.id || 'un botón').replace(/\s+/g, ' ').slice(0, 40) + '" en ' + seccion);
  }, true);
}

var ETIQUETAS = /^\/etiquetas[^\/]*\.asp$/i.test(location.pathname);
if ((location.pathname !== '/ingreso_mercaderia.asp' && !ETIQUETAS) || window.plLectorPuesto) return;
window.plLectorPuesto = true;

/** El campo del código: en Ingreso es "barra". En Etiquetas se elige por su nombre, por lo que XRP hace al dar Enter o por el texto de al lado. */
function escribibles() {
  return [].filter.call(document.querySelectorAll('input'), function (e) {
    return /^(text|number|tel|search)$/.test(e.type) && !e.readOnly && !e.disabled && e.offsetWidth > 0 && !e.closest('#plCamara') && !e.closest('#plLista');
  });
}
function puntos(e) {
  var n = e.id + ' ' + e.name, m = e.getAttribute('nombremanejador') || '', f = e.closest('tr') || e.parentNode, p = 0;
  if (/cant|fecha|precio|desde|hasta|copias/i.test(n)) return 0;
  if (e.id === 'barra') p += 100;
  if (/barra|ean/i.test(n)) p += 50;
  if (/art[ií]?c|barra|prod/i.test(m)) p += 40;
  if (/art[ií]?c|prod|cod/i.test(n)) p += 25;
  if (/c[oó]digo|barra|art[ií]culo|producto/i.test(f.textContent || '') || /c[oó]digo|barra|art[ií]culo|producto/i.test(e.placeholder || '')) p += 20;
  return p;
}
function buscarCampo() {
  if (!ETIQUETAS) return document.getElementById('barra');
  var mejor = null, max = 0;
  escribibles().forEach(function (e) { var p = puntos(e); if (p > max) { max = p; mejor = e; } });
  return mejor;
}
var campo = null;

var estilo = document.createElement('style');
estilo.textContent =
  '.plCampo{width:calc(100% - 62px)!important;box-sizing:border-box;vertical-align:middle}' +
  '#plLector{width:54px;height:44px;margin:0 0 0 6px;padding:0;border:0;border-radius:6px;background:#6d1a2b;vertical-align:middle;cursor:pointer}' +
  '#plLector svg{width:28px;height:28px;display:block;margin:auto;fill:none;stroke:#fff;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
  '#plCamara{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;background:#000;color:#fff;font:17px/1.35 Arial,sans-serif;text-align:center}' +
  '#plCamara[hidden]{display:none}' +
  '#plCamara .pv{position:relative;flex:1;min-height:0}#plCamara video{width:100%;height:100%;object-fit:cover;display:block}' +
  '#plCamara .pl{position:absolute;left:8%;right:8%;top:50%;height:3px;background:#ff3b3f}' +
  '#plCamara small{position:absolute;right:10px;top:10px;font-size:13px;opacity:.75;text-shadow:0 0 3px #000}' +
  '#plCamara p{margin:0;padding:12px 14px}' +
  '#plCamara .pb{display:flex;gap:8px;padding:0 12px calc(14px + env(safe-area-inset-bottom))}' +
  '#plCamara button,#plCamara label{flex:1;box-sizing:border-box;min-height:52px;display:flex;align-items:center;justify-content:center;border:1px solid #fff;border-radius:10px;background:#222;color:#fff;font:bold 16px Arial,sans-serif;cursor:pointer}' +
  '#plCamara [hidden]{display:none}#plCamara input{position:absolute;width:1px;height:1px;opacity:0}';
document.head.appendChild(estilo);

var icono = document.createElement('button');
icono.type = 'button'; icono.id = 'plLector'; icono.setAttribute('aria-label', 'Leer el código con la cámara');
icono.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7V4h3M18 4h3v3M21 17v3h-3M6 20H3v-3M7 8v8M10 8v8M13 8v8M17 8v8"/></svg>';
function ubicar() {          // XRP puede mostrar el campo más tarde o volver a dibujarlo
  if (campo && document.contains(campo) && campo.offsetWidth > 0 && icono.previousSibling === campo) return;
  var c = buscarCampo();
  if (!c) { if (icono.parentNode) icono.remove(); campo = null; return; }
  if (campo) campo.classList.remove('plCampo');
  campo = c; c.classList.add('plCampo'); c.parentNode.insertBefore(icono, c.nextSibling);
}
ubicar();
setInterval(ubicar, 700);
if (ETIQUETAS) setTimeout(function () {      // si hay dónde escribir pero no se reconoce el código, lo dice (solo nombres de campos, nunca lo escrito)
  var l = escribibles();
  if (campo || !l.length) return;
  listo.textContent = 'No encontré el campo del código. Mandá una captura: ' + l.map(function (e) { return (e.id || e.name || '?') + '/' + (e.getAttribute('nombremanejador') || '-'); }).join(', ').slice(0, 200);
  listo.style.width = '80%'; document.body.appendChild(listo); setTimeout(function () { listo.remove(); }, 20000);
}, 6000);

var caja = document.createElement('div');
caja.id = 'plCamara'; caja.hidden = true; caja.setAttribute('role', 'dialog'); caja.setAttribute('aria-label', 'Lector de código de barras');
caja.innerHTML = '<div class="pv"><video muted playsinline></video><div class="pl"></div><small></small></div><p aria-live="polite"></p>' +
  '<div class="pb"><button type="button" class="px">Cerrar</button><button type="button" class="pf" hidden>Flash</button><label>Sacar foto<input type="file" accept="image/*" capture="environment"></label></div>';
document.body.appendChild(caja);
var video = caja.querySelector('video'), msg = caja.querySelector('p'), flash = caja.querySelector('.pf'), foto = caja.querySelector('input'), prendido = false, vez = 0;

// Sonidito de lectura: dos tonos cortos. El audio se habilita al tocar el ícono.
var audio = null;
function prepararSonido() { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state !== 'running') audio.resume().catch(function () {}); } catch (e) { audio = null; } }
function sonar() {
  if (!audio) return;
  try {
    [[1320, 0], [1980, 0.09]].forEach(function (n) {
      var o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + n[1];
      o.type = 'square'; o.frequency.value = n[0];
      g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + 0.13);
    });
  } catch (e) {}
}

// El flash se prende solo. Si lo apagan con el botón, queda apagado en ese celular hasta que lo vuelvan a prender.
function flashGuardado() { try { return localStorage.getItem('palote_flash') !== 'no'; } catch (e) { return true; } }
function ponerFlash(on) {
  return Escaner.luz(on).then(function () { prendido = on; flash.textContent = on ? 'Apagar flash' : 'Prender flash'; });
}
function flashSolo(mia, intento) {        // el celular a veces tarda un momento en avisar que tiene flash
  if (mia !== vez) return;
  if (!Escaner.tieneLuz()) { if (intento < 8) setTimeout(function () { flashSolo(mia, intento + 1); }, 250); return; }
  flash.hidden = false;
  ponerFlash(flashGuardado()).catch(function () { prendido = false; flash.textContent = 'Prender flash'; });
}

video.addEventListener('resize', function () { var m = Math.min(video.videoWidth, video.videoHeight); caja.querySelector('small').textContent = m ? (m >= 720 ? 'HD ' : '') + m + 'p' : ''; });

// Precio colectado en Etiquetas: el que leyó la cámara o el que escribieron a mano
function colectado(c) { c = String(c || '').replace(/\D/g, ''); if (ETIQUETAS && c && c.length <= 16) anotar('PRECIO', c); }
if (ETIQUETAS) ['keydown', 'change'].forEach(function (q) {
  document.addEventListener(q, function (e) { if (e.isTrusted && campo && e.target === campo && (q === 'change' || e.keyCode === 13)) colectado(campo.value); }, true);
});

function cerrar() { vez++; Escaner.cerrar(video); caja.hidden = true; }

function leido(c) {
  c = String(c || '').replace(/\D/g, '');
  if (!c || c.length > 16) { msg.textContent = 'Ese código no sirve para XRP. Escribilo a mano.'; return; }
  cerrar(); sonar();
  try { if (navigator.vibrate) navigator.vibrate(80); } catch (e) {}
  ubicar();
  if (!campo) return;
  colectado(c);
  campo.focus();
  campo.value = c;
  var tecla = campo.hasAttribute('onkeyup') ? 'keyup' : campo.hasAttribute('onkeydown') ? 'keydown' : campo.hasAttribute('onkeypress') ? 'keypress' : 'keyup';
  var enter = new Event(tecla, { bubbles: true, cancelable: true });
  Object.defineProperty(enter, 'keyCode', { value: 13 });
  Object.defineProperty(enter, 'altKey', { value: false });
  campo.dispatchEvent(enter);
}

icono.addEventListener('click', function () {
  var mia = ++vez;
  prepararSonido();
  caja.hidden = false; flash.hidden = true; prendido = false; msg.textContent = 'Apuntá la línea roja al código de barras';
  Escaner.abrir(video, leido).then(function () { flashSolo(mia, 0); }, function () {
    if (mia === vez) msg.textContent = 'No pude abrir la cámara. Dale permiso a esta página, o tocá Sacar foto.';
  });
});
caja.querySelector('.px').addEventListener('click', cerrar);
flash.addEventListener('click', function () {
  ponerFlash(!prendido).then(function () { try { localStorage.setItem('palote_flash', prendido ? 'si' : 'no'); } catch (e) {} }, function () { flash.hidden = true; });
});
foto.addEventListener('change', function () {
  var f = foto.files[0], mia = ++vez; foto.value = '';
  if (!f) return;
  Escaner.cerrar(video); flash.hidden = true; msg.textContent = 'Leyendo el código…';
  Escaner.foto(f).then(function (c) { if (mia !== vez) return; if (c) leido(c); else msg.textContent = 'No pude leerlo. Probá más cerca y con luz, o cerrá y escribilo.'; });
});
document.addEventListener('visibilitychange', function () { if (document.hidden && !caja.hidden && video.srcObject) cerrar(); });

/* ---------- Ingreso de Mercadería: boletas de recepción y productos (pedidos de Matías, 2 ene 2027) ----------
   1) Boletas que llegaron (app de recepción, con el PIN del encargado): al tocar una, llena la cabecera del ingreso
      (sucursal, proveedor por Id, comprobante, número y fecha). No toca Ingresar, Agregar ni Grabar Ingreso.
   2) Productos de esa boleta: al tocar uno escribe su código de barras (como el lector) y pasa a "Ya cargados".
      Se puede devolver a la lista. Faltan N de M a la vista.
   3) Si no hay boleta: la lista de productos del proveedor (CONTEO DE STOCK, hoja STOCK XRP), como en la 1.5. */
// Solo para el encargado (Matías): a los celulares del equipo no les aparece ni en Ingreso ni en Etiquetas.
// Las boletas además piden el PIN de encargado en la planilla, así que sin el PIN no se pueden traer.
if (!QUIEN.equipo) (function () {
  var RECEPCION = 'https://script.google.com/macros/s/AKfycbykNsgRUDYXt5M4Bw-X0j9CjLofR3PIsxN_coDiJec_tK4oBUV7SzKaqi2DMw0sWm_WqA/exec';
  var IDS = { 1: 'ALJOK', 31: 'ALJOK', 2: 'PUNTO DE VENTA', 27: 'PUNTO DE VENTA', 14: 'LA SERENISIMA', 18: 'DANOM', 19: 'DISTRIBUIDORA CARMELO', 20: 'DMG',
    21: 'FRIO', 26: 'NESTOR GABRIEL BOSETTI', 28: 'QUILPE', 29: 'SALTA REFRESCOS SA', 33: 'CITRIC', 40: 'LA MARTINA SRL', 44: 'OTTONELLO', 90: 'VERDULERIA CACHO' };
  var OTROS = [[/SALTA\s*REFRESCOS/, 'SALTA REFRESCOS SA'], [/SERENISIMA|CARLOS EDUARDO MARTINEZ/, 'LA SERENISIMA'], [/CARMELO|NUNEZ JOSE/, 'DISTRIBUIDORA CARMELO'],
    [/\bDMG\b/, 'DMG'], [/FRIO DISTRIB/, 'FRIO'], [/QUILPE/, 'QUILPE'], [/DANOM/, 'DANOM'], [/BOSETTI|\bNGB\b/, 'NESTOR GABRIEL BOSETTI'], [/CITRIC|PUNTO CLAVE/, 'CITRIC'],
    [/ALJOK/, 'ALJOK'], [/LA MARTINA/, 'LA MARTINA SRL'], [/OTTONELLO/, 'OTTONELLO'], [/CACHO/, 'VERDULERIA CACHO'], [/PUNTO DE VENTA/, 'PUNTO DE VENTA'],
    [/PALADINI/, 'PALADINI'], [/TIDEC/, 'TIDEC'], [/CASEPA/, 'CASEPA'], [/LA VASIJA/, 'LA VASIJA'], [/ANTONIO GIL/, 'PANIFICADORA ANTONIO GIL'], [/EL CHACHO/, 'PANADERIA EL CHACHO']];
  var modo = 'boletas', provs = [], prov = '', items = [], filtro = '', abierta = false, ya = false, hechos = {};
  var boletas = null, bol = null, comp = null, renglones = [], cargados = {}, reemplazo = null, aviso = '';
  var cats = null, catSel = null, tipoSel = null;   // Etiquetas: productos por categoría (1.9)

  function sinTilde(t) { return String(t || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function deTexto(t, pantalla) {
    t = sinTilde(t); if (!t) return '';
    for (var i = 0; i < OTROS.length; i++) if (OTROS[i][0].test(t) && !(pantalla && OTROS[i][1] === 'PUNTO DE VENTA')) return OTROS[i][1];
    if (pantalla) return '';
    for (var j = 0; j < provs.length; j++) if (t.indexOf(provs[j][0]) >= 0) return provs[j][0];
    return '';
  }
  function nuestro(e) { return e.closest('#plLista') || e.closest('#plCamara') || e.closest('#plMin'); }
  function detectar() {
    var cs = [].filter.call(document.querySelectorAll('input,select'), function (e) { return /prov/i.test(e.id + ' ' + e.name) && !nuestro(e); });
    for (var i = 0; i < cs.length; i++) {
      var e = cs[i], v = e.tagName === 'SELECT' ? (e.options[e.selectedIndex] || {}).text || e.value : e.value;
      var n = String(e.value || '').trim();
      if (/^\d+$/.test(n) && IDS[+n]) return IDS[+n];
      var m = /^\s*(\d+)\s*[-–·.]/.exec(v || ''); if (m && IDS[+m[1]]) return IDS[+m[1]];
      var x = deTexto(v); if (x) return x;
    }
    return deTexto((document.body.innerText || '').replace((lista.innerText || ''), ''), true);
  }
  function guardado(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function guardar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function sesion(k, v) { try { if (v === undefined) return JSON.parse(sessionStorage.getItem(k)); sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  function llamar(url, f, a) {
    return fetch(url, { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', body: JSON.stringify({ f: f, a: a }) })
      .then(function (r) { return r.json(); }).then(function (r) { if (!r.ok) throw new Error(r.error || 'Error'); return r.r; });
  }
  function pedir(nombre) { return llamar(PLANILLA, 'colectorProductos', [nombre || '']); }
  function pin() { try { return localStorage.getItem('palote_colpin') || ''; } catch (e) { return ''; } }
  function hoy() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function claveHechos() { return 'palote_colhechos|' + hoy() + '|' + (modo === 'cat' ? 'CAT' : prov); }
  // Lo cargado se guarda por recepción (no por factura): un renglón tocado en una factura queda cargado en todas
  function claveCargados() { return 'palote_colcarg|' + (bol ? bol.id : ''); }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var st = document.createElement('style');
  st.textContent =
    '#plListaBtn{width:54px;height:44px;margin:0 0 0 6px;padding:0;border:0;border-radius:6px;background:#1d5c8a;color:#fff;font:22px Arial;vertical-align:middle;cursor:pointer}' +
    '.plCampo2{width:calc(100% - 122px)!important}' +
    '#plLista{position:fixed;left:0;right:0;bottom:0;height:50vh;z-index:2147482500;display:flex;flex-direction:column;background:#fff;color:#1d1d1d;border-top:3px solid #1d5c8a;box-shadow:0 -6px 18px rgba(0,0,0,.25);font:15px/1.3 Arial,sans-serif}' +
    '#plLista[hidden]{display:none}#plLista .lc{display:flex;align-items:center;gap:6px;padding:8px 10px 4px}' +
    '#plLista .lc b{flex:1;font-size:16px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '#plLista .lc button,#plLista .lb{border:1px solid #1d5c8a;background:#fff;color:#1d5c8a;border-radius:8px;padding:7px 10px;font:bold 14px Arial;cursor:pointer}' +
    '#plLista .lt{padding:0 10px 6px;font-size:13px;color:#444}#plLista .lt b{color:#1d1d1d}' +
    '#plLista .la{margin:0 10px 6px;padding:8px 10px;border-radius:8px;background:#fdf3dc;color:#5a3d00;font-size:13px}' +
    '#plLista input{margin:0 10px 6px;padding:9px 10px;border:1px solid #bbb;border-radius:8px;font:16px Arial;box-sizing:border-box;width:calc(100% - 20px)}' +
    '#plLista .ll{flex:1;overflow:auto;padding:0 8px calc(10px + env(safe-area-inset-bottom))}' +
    '#plLista .lr{display:block;width:100%;text-align:left;border:1px solid #e3e3e3;border-left:5px solid #1d5c8a;border-radius:9px;background:#fff;color:#1d1d1d;padding:8px 10px;margin:0 0 6px;font:15px Arial;cursor:pointer;box-sizing:border-box}' +
    '#plLista .lr small{display:block;color:#666;font-size:12px;margin-top:2px}#plLista .lr.ok{border-left-color:#1d7a3e;background:#eef8f1}' +
    '#plLista .lr.duda{border-left-color:#e0a000;background:#fffaf0}#plLista .lr.sin{border-left-color:#a32d2d;background:#fdf0f0}' +
    '#plLista .lr.sb{border-left-color:#bbb;color:#888}#plLista .ln{padding:10px;color:#666}#plLista h4{margin:12px 4px 6px;font:bold 14px Arial;color:#1d7a3e}' +
    '#plLista .lw{display:flex;gap:6px;padding:0 10px 6px}#plLista .lw[hidden]{display:none}#plLista .lw button{flex:1;border:1px solid #1d5c8a;background:#fff;color:#1d5c8a;border-radius:8px;padding:7px 6px;font:bold 14px Arial;cursor:pointer}#plLista .lw button.on{background:#1d5c8a;color:#fff}' +
    '#plLista .lc .lv[hidden]{display:none}#plLista .lc .lv{background:#1d5c8a;color:#fff}' +
    '#plLista .lr .lq{float:right;font-weight:bold;margin-left:8px}#plLista .lr .lx2{display:inline-block;margin-top:6px;margin-right:6px}' +
    '#plMin{position:fixed;right:10px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:2147482500;border:0;border-radius:22px;background:#1d5c8a;color:#fff;padding:11px 16px;font:bold 15px Arial;box-shadow:0 3px 10px rgba(0,0,0,.3);cursor:pointer}#plMin[hidden]{display:none}';
  document.head.appendChild(st);

  var boton = document.createElement('button');
  boton.type = 'button'; boton.id = 'plListaBtn'; boton.textContent = '📋'; boton.setAttribute('aria-label', 'Boletas y productos');
  var lista = document.createElement('div');
  lista.id = 'plLista'; lista.hidden = true; lista.setAttribute('role', 'dialog'); lista.setAttribute('aria-label', 'Boletas y productos');
  lista.innerHTML = '<div class="lc"><button type="button" class="lv" hidden>‹ Atrás</button><b></b><button type="button" class="lp">Boletas</button><button type="button" class="lx">Achicar</button></div>' +
    '<div class="lw" hidden><button type="button" data-vista="cat">Por categoría</button><button type="button" data-vista="prov">Por proveedor</button></div>' +
    '<div class="lt"></div><div class="la" hidden></div><input type="search" placeholder="Buscar por nombre o código" autocomplete="off"><div class="ll"></div>';
  document.body.appendChild(lista);
  var mini = document.createElement('button');
  mini.type = 'button'; mini.id = 'plMin'; mini.textContent = '📋 Boletas';
  document.body.appendChild(mini);
  if (ETIQUETAS) { lista.querySelector('.lp').hidden = true; mini.hidden = true; mini.textContent = '📋 Productos'; }
  var atrasB = lista.querySelector('.lv'), vistas = lista.querySelector('.lw');
  var titulo = lista.querySelector('b'), sub = lista.querySelector('.lt'), caja2 = lista.querySelector('.la'), busca = lista.querySelector('input'), cuerpo = lista.querySelector('.ll');

  function abrir() { abierta = true; lista.hidden = false; mini.hidden = true; document.body.style.paddingBottom = '51vh'; }
  function achicar() { abierta = false; lista.hidden = true; mini.hidden = false; document.body.style.paddingBottom = ''; }
  function ponerAviso(t) { aviso = t || ''; caja2.hidden = !aviso; caja2.innerHTML = aviso; }
  function mostrarBusca(si) { busca.hidden = !si; }

  /* ---- cabecera del ingreso en XRP ---- */
  function textoDe(e) {
    var t = e.id + ' ' + e.name + ' ' + (e.placeholder || '') + ' ' + (e.title || ''), l = e.id && document.querySelector('label[for="' + e.id + '"]');
    if (l) t += ' ' + l.textContent;
    var c = e.closest('td'), p = c && c.previousElementSibling;
    if (p) t += ' ' + p.textContent; else if (e.parentNode) t += ' ' + [].map.call(e.parentNode.childNodes, function (n) { return n.nodeType === 3 || n.tagName === 'LABEL' || n.tagName === 'SPAN' ? n.textContent : ''; }).join(' ');
    return sinTilde(t).replace(/\s+/g, ' ');
  }
  function poner(e, v) {
    if (e.tagName === 'SELECT') {
      var o = [].filter.call(e.options, function (x) { return v(x); })[0];
      if (!o) return false;
      e.value = o.value;
    } else {
      e.focus(); e.value = v;
    }
    ['input', 'change'].forEach(function (q) { e.dispatchEvent(new Event(q, { bubbles: true })); });
    if (e.tagName !== 'SELECT' && (e.hasAttribute('onkeyup') || e.hasAttribute('onkeydown') || e.hasAttribute('onkeypress'))) {
      var tecla = e.hasAttribute('onkeyup') ? 'keyup' : e.hasAttribute('onkeydown') ? 'keydown' : 'keypress', ev = new Event(tecla, { bubbles: true, cancelable: true });
      Object.defineProperty(ev, 'keyCode', { value: 13 }); e.dispatchEvent(ev);
    }
    e.dispatchEvent(new Event('blur', { bubbles: true }));
    return true;
  }
  function numeroLimpio(n) { n = String(n || '').replace(/\D/g, ''); while (n.length > 8 && n[0] === '0') n = n.slice(1); return n; }
  function llenarCabecera() {
    var c = comp, hecho = [], falta = [];
    var campos = [].filter.call(document.querySelectorAll('input,select'), function (e) { return !nuestro(e) && e.type !== 'hidden' && e.type !== 'password' && e.type !== 'checkbox' && e.type !== 'radio' && e !== campo && !e.disabled && !e.readOnly; });
    function buscar(re, no, soloSelect) { return campos.filter(function (e) { var t = textoDe(e); return re.test(t) && !(no && no.test(t)) && (!soloSelect || e.tagName === 'SELECT'); })[0]; }
    var num = numeroLimpio(c.numero), pref = String(c.prefijo || '').replace(/\D/g, '');
    var f = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(bol.fecha || ''), fecha = f ? ('0' + f[1]).slice(-2) + '/' + ('0' + f[2]).slice(-2) + '/' + f[3] : '';
    var pasos = [
      ['Sucursal', buscar(/SUC|UNI.?NEG|UNIDAD|DEPOS/, /COMPROB/, true), function (o) { return /CENTRO/i.test(o.text); }],
      ['Proveedor ' + (bol.idXrp || '¿?'), bol.idXrp ? buscar(/PROV/) : null, function (o) { return new RegExp('^\\s*' + bol.idXrp + '\\b').test(o.text) || o.value === String(bol.idXrp); }, bol.idXrp],
      ['Comprobante ' + c.comp, buscar(/TIPO|COMPROB|CBTE/, /NUM|NRO|PREF|LETRA|FECHA/, true), function (o) { return c.comp === 'RE' ? /^\s*(RE|REMITO)\b/i.test(o.text) : /^\s*(FA|FAC)/i.test(o.text); }],
      ['Letra ' + (c.letra || ''), c.letra ? buscar(/LETRA/) : null, function (o) { return sinTilde(o.text).trim() === c.letra; }, c.letra],
      ['Prefijo ' + pref, pref ? buscar(/PREF|PTO|PUNTO DE VENTA|P\.? ?V/, /PROV/) : null, function (o) { return o.text.replace(/\D/g, '') === pref; }, pref],
      ['Número ' + num, buscar(/NUM|NRO|N°|Nº/, /PREF|PROV|SUC/), function (o) { return o.text.replace(/\D/g, '') === num; }, num],
      ['Fecha ' + fecha, fecha ? buscar(/FECHA/) : null, function () { return false; }, fecha]
    ];
    pasos.forEach(function (p) {
      var e = p[1], v = p[3];
      if (!e) { if (p[0] !== 'Letra ' && !/Letra $/.test(p[0])) falta.push(p[0].split(' ')[0]); return; }
      if (e.tagName !== 'SELECT' && e.type === 'date' && /\//.test(v || '')) { var q = v.split('/'); v = q[2] + '-' + q[1] + '-' + q[0]; }
      var ok = e.tagName === 'SELECT' ? poner(e, p[2]) : poner(e, v);
      (ok ? hecho : falta).push(ok ? p[0] : p[0].split(' ')[0]);
    });
    var t = hecho.length ? '✓ Llené: ' + esc(hecho.join(' · ')) + '.' : '';
    if (!c.letra && c.comp === 'FA') falta.push('Letra (la foto no la lee)');
    if (falta.length) t += (t ? '<br>' : '') + 'Completá vos: ' + esc(falta.join(', ')) + '.';
    t += '<br>Revisá la cabecera y tocá Ingresar. Grabar Ingreso lo tocás vos.';
    ponerAviso(t);
  }

  /* ---- boletas ---- */
  function traerBoletas() {
    if (ETIQUETAS) { if ((guardado('palote_colvista') || 'cat') === 'cat') irCats(); else irProveedores(); return; }
    if (!pin()) { pedirPin(); return; }
    modo = 'boletas'; titulo.textContent = '🧾 Boletas que llegaron'; sub.textContent = 'Cargando…'; mostrarBusca(false); cuerpo.innerHTML = '';
    llamar(RECEPCION, 'colectorRecepcion', [pin()]).then(function (l) { boletas = l || []; pintarBoletas(); }).catch(function (e) {
      if (/PIN/i.test(e.message)) { try { localStorage.removeItem('palote_colpin'); } catch (x) {} pedirPin(e.message); return; }
      sub.textContent = 'No se pudieron traer las boletas: ' + e.message; cuerpo.innerHTML = '<button type="button" class="lb" data-acc="prov">Ver productos del proveedor</button>';
    });
  }
  function pedirPin(error) {
    modo = 'pin'; titulo.textContent = '🧾 Boletas que llegaron'; mostrarBusca(false); ponerAviso('');
    sub.textContent = error ? error + '. Probá de nuevo.' : 'Para ver las boletas de recepción poné tu PIN de encargado. Queda guardado en este celular.';
    cuerpo.innerHTML = '<input type="password" inputmode="numeric" maxlength="8" class="lpin" autocomplete="off" placeholder="PIN" style="width:calc(100% - 4px);margin:4px 2px 8px">' +
      '<button type="button" class="lb" data-acc="pin">Entrar</button> <button type="button" class="lb" data-acc="prov">Sin boleta: productos del proveedor</button>';
  }
  function pintarBoletas() {
    modo = 'boletas'; titulo.textContent = '🧾 Boletas que llegaron'; mostrarBusca(false);
    var l = (boletas || []).filter(function (b) { return b.estado !== 'GRABADA'; });
    sub.textContent = l.length ? 'Tocá la boleta que vas a ingresar: llena la cabecera y te deja sus productos.' : 'No hay boletas de los últimos 4 días sin grabar.';
    cuerpo.innerHTML = l.map(function (b, i) {
      var nums = String(b.numero || '').split('+').map(function (x) { return x.trim(); }).filter(String);
      return '<button type="button" class="lr" data-bol="' + i + '"><b>' + esc(b.prov) + '</b> <span class="lq">' + esc(b.fecha.slice(0, 5)) + ' ' + esc(b.hora) + '</span>' +
        '<small>' + esc(b.tipo) + ' ' + esc(nums.join(' + ')) + (b.idXrp ? ' · Id ' + esc(b.idXrp) : ' · sin Id en XRP') + '</small></button>';
    }).join('') + '<button type="button" class="lb" data-acc="prov">Sin boleta: productos del proveedor</button>';
    cuerpo._bol = l;
  }
  function abrirBoleta(b) {
    titulo.textContent = '🧾 ' + b.prov; sub.textContent = 'Cargando la boleta…'; cuerpo.innerHTML = '';
    llamar(RECEPCION, 'colectorRecepcion', [pin(), b.id]).then(function (d) {
      d.idXrp = d.idXrp || b.idXrp; bol = d;
      if ((d.comprobantes || []).length > 1) {
        sub.textContent = 'Esta recepción tiene ' + d.comprobantes.length + ' comprobantes. En XRP va un ingreso por cada uno: elegí cuál cargás ahora.';
        cuerpo.innerHTML = d.comprobantes.map(function (c, i) {
          var ya = guardado('palote_colcarg|' + d.id) || {}, suyos = d.renglones.filter(function (r) { return r.numero === c.texto && r.estado !== 'nollego'; });
          var hechos2 = suyos.filter(function (r) { return ya[r.n]; }).length;
          return '<button type="button" class="lr' + (suyos.length && hechos2 === suyos.length ? ' ok' : '') + '" data-comp="' + i + '"><b>' + esc(c.comp + ' ' + c.texto) + '</b><small>' + plural(suyos.length) + (hechos2 ? ' · ' + hechos2 + ' ya cargados' : '') + '</small></button>';
        }).join('');
        return;
      }
      elegirComp(d.comprobantes[0] || { texto: '', comp: /REM/i.test(d.tipo) ? 'RE' : 'FA', letra: /REM/i.test(d.tipo) ? 'R' : '', prefijo: '', numero: '' });
    }).catch(function (e) { sub.textContent = 'No se pudo abrir la boleta: ' + e.message; });
  }
  function elegirComp(c) {
    comp = c;
    var todos = renglonesDe(c);
    renglones = todos; cargados = guardado(claveCargados()) || {};
    sesion('palote_colbol', { bol: bol, comp: comp });
    llenarCabecera();
    pintarRenglones();
  }
  // Cada renglón de DETALLE trae su número de factura: se muestran solo los de la factura elegida.
  // Un renglón sin número (no debería pasar) sale en todas, marcado, para mirarlo contra el papel.
  function renglonesDe(c) {
    var varias = (bol.comprobantes || []).length > 1;
    return bol.renglones.filter(function (r) { return !varias || !c.texto || !r.numero || r.numero === c.texto; });
  }
  function pintarRenglones() {
    modo = 'boleta'; mostrarBusca(true); prov = '';
    var llego = renglones.filter(function (r) { return r.estado !== 'nollego'; }), nollego = renglones.length - llego.length;
    var faltan = llego.filter(function (r) { return !cargados[r.n]; }), listos = llego.filter(function (r) { return cargados[r.n]; });
    var dist = {}; llego.forEach(function (r) { dist[sinTilde(r.dice)] = 1; });
    var conCod = llego.filter(function (r) { return r.barra && r.estado === 'ok'; }).length, duda = llego.filter(function (r) { return r.estado === 'duda'; }).length, sin = llego.filter(function (r) { return r.estado === 'sin' || !r.barra; }).length;
    titulo.textContent = '🧾 ' + bol.prov;
    var nComp = (bol.comprobantes || []).length;
    sub.innerHTML = '<b style="font-size:15px">Faltan ' + faltan.length + ' de ' + llego.length + '</b>' + (nComp > 1 ? ' en esta factura (' + nComp + ' en la recepción: tocá Boletas para la siguiente)' : '') + ' · llegaron <b>' + Object.keys(dist).length + ' productos distintos</b> en ' + esc(comp.comp + ' ' + (comp.texto || bol.tipo)) + ': ' + conCod + ' seguros, ' + duda + ' para mirar, ' + sin + ' sin código' + (nollego ? ', ' + nollego + ' no llegaron' : '') + '.';
    var f = sinTilde(filtro).trim();
    function ver(r) { return !f || sinTilde(r.dice + ' ' + r.nombre).indexOf(f) >= 0 || String(r.cod) === f || String(r.barra).indexOf(f) >= 0; }
    function fila(r, hecho) {
      var clase = hecho ? 'ok' : !r.barra || r.estado === 'sin' ? 'sin' : r.estado === 'duda' ? 'duda' : '';
      var que = r.nombre ? r.nombre : r.dice;
      var nota = hecho ? '✓ Escrito en el colector' + (cargados[r.n] !== 1 && cargados[r.n] !== true ? ' (' + esc(cargados[r.n]) + ')' : '') :
        (!r.barra ? 'Sin código de barras: buscalo en XRP a mano' : esc(r.barra) + ' · cód. ' + esc(r.cod)) + (r.motivo ? ' · ' + esc(r.motivo) : '');
      return '<div class="lr ' + clase + '" data-ren="' + r.n + '"><span class="lq">' + esc(r.unidades) + ' ' + esc(r.medida || 'u') + '</span><b>' + esc(que) + '</b>' +
        (!r.numero && (bol.comprobantes || []).length > 1 ? '<small style="color:#a32d2d">Sin número de factura: fijate en el papel si es de esta</small>' : '') +
        (r.nombre && sinTilde(r.nombre) !== sinTilde(r.dice) ? '<small>Boleta: ' + esc(r.dice) + (r.porBulto > 1 ? ' · ' + esc(r.recibido) + ' x ' + esc(r.porBulto) : '') + '</small>' : '') +
        '<small>' + nota + '</small>' +
        (hecho ? '<button type="button" class="lb lx2" data-vol="' + r.n + '">Volver a la lista</button>' :
          (r.estado !== 'ok' || !r.barra ? '<button type="button" class="lb lx2" data-otro="' + r.n + '">' + (r.barra ? 'No es este' : 'Buscarlo') + '</button><button type="button" class="lb lx2" data-listo="' + r.n + '">Ya lo cargué</button>' : '')) + '</div>';
    }
    var h = faltan.filter(ver).map(function (r) { return fila(r, false); }).join('');
    if (!faltan.length) h += '<p class="ln">✓ Ya tocaste todos. Revisá las cantidades en XRP y grabá vos el ingreso.</p>';
    if (listos.length) h += '<h4>Ya cargados (' + listos.length + ')</h4>' + listos.filter(ver).map(function (r) { return fila(r, true); }).join('');
    cuerpo.innerHTML = h;
  }
  function marcar(n, valor) { ponerAviso(''); if (valor) cargados[n] = valor; else delete cargados[n]; guardar(claveCargados(), cargados); pintarRenglones(); }

  /* ---- productos del proveedor (sin boleta, o para corregir un renglón) ---- */
  function pintar() {
    modo = 'prov'; mostrarBusca(true);
    if (!prov) { elegir(); return; }
    titulo.textContent = '📋 ' + prov + ' · ' + items.length + ' productos';
    sub.textContent = reemplazo ? 'Elegí el producto correcto para: ' + reemplazo.dice : 'Tocá un producto y se escribe su código en el colector.';
    var f = sinTilde(filtro).trim(), ver = items.filter(function (x) { return !f || sinTilde(x[2]).indexOf(f) >= 0 || String(x[0]) === f || String(x[1]).indexOf(f) >= 0; });
    if (!items.length) { cuerpo.innerHTML = '<p class="ln">Cargando los productos…</p>'; return; }
    if (!ver.length) { cuerpo.innerHTML = '<p class="ln">Ninguno coincide con la búsqueda.</p>'; return; }
    cuerpo.innerHTML = ver.map(function (x) {
      var sb = !x[1], ok = !reemplazo && hechos[x[0]];
      return '<button type="button" class="lr' + (sb ? ' sb' : ok ? ' ok' : '') + '" data-b="' + esc(x[1] || '') + '" data-c="' + esc(x[0]) + '" data-n="' + esc(x[2]) + '">' + (ok ? '✓ ' : '') + '<b>' + esc(x[2]) + '</b>' +
        '<small>' + (sb ? 'Sin código de barras en la planilla · cód. ' + esc(x[0]) : esc(x[1]) + ' · cód. ' + esc(x[0]) + (ok ? ' · ya lo tocaste hoy' : '')) + '</small></button>';
    }).join('') + (reemplazo ? '<button type="button" class="lb" data-acc="volver">Volver a la boleta</button>' : '');
  }
  function elegir() {
    modo = 'prov'; titulo.textContent = '📋 Elegí el proveedor'; sub.textContent = ''; mostrarBusca(true);
    if (!provs.length) { cuerpo.innerHTML = '<p class="ln">Cargando proveedores…</p>'; return; }
    var f = sinTilde(filtro).trim();
    cuerpo.innerHTML = provs.filter(function (p) { return !f || p[0].indexOf(f) >= 0; }).map(function (p) {
      return '<button type="button" class="lr" data-p="' + esc(p[0]) + '"><b>' + esc(p[0]) + '</b><small>' + p[1] + ' productos</small></button>';
    }).join('');
  }
  function usar(nombre, elegido) {
    if (!nombre) { elegir(); return; }
    if (elegido) sesion('palote_colprov', nombre);
    if (nombre === prov && items.length) { pintar(); return; }
    prov = nombre; filtro = reemplazo ? filtro : ''; busca.value = filtro; hechos = guardado(claveHechos()) || {};
    var c = guardado('palote_colprod|' + prov);
    items = c && c.items ? c.items : [];
    pintar();
    if (c && Date.now() - c.t < 6 * 3600 * 1000) return;
    pedir(prov).then(function (r) {
      provs = r.proveedores || provs; guardar('palote_colprovs', { t: Date.now(), p: provs });
      guardar('palote_colprod|' + prov, { t: Date.now(), items: r.items || [] });
      if (r.proveedor === prov && modo === 'prov') { items = r.items || []; pintar(); }
    }).catch(function () { if (!items.length) cuerpo.innerHTML = '<p class="ln">No se pudo traer la lista. Revisá internet y probá de nuevo.</p>'; });
  }
  function cargarProvs() {
    var c = guardado('palote_colprovs');
    if (c && c.p) provs = c.p;
    if (c && Date.now() - c.t < 6 * 3600 * 1000) return Promise.resolve();
    return pedir('').then(function (r) { provs = r.proveedores || []; guardar('palote_colprovs', { t: Date.now(), p: provs }); }).catch(function () {});
  }
  function provDeBoleta() { var n = sinTilde(bol && bol.prov); var d = IDS[+(bol && bol.idXrp)] || deTexto(n); return d || n; }
  function irProveedores() { reemplazo = null; filtro = ''; busca.value = ''; ponerAviso(''); cargarProvs().then(function () { var d = detectar() || sesion('palote_colprov'); usar(d || ''); }); }

  /* ---- Etiquetas: productos por categoría y tipo (1.9) ---- */
  function irCats() { modo = 'cat'; catSel = null; tipoSel = null; reemplazo = null; filtro = ''; busca.value = ''; ponerAviso(''); hechos = guardado(claveHechos()) || {}; pintarCats(); cargarCats(); }
  function cargarCats() {
    var c = guardado('palote_colcats');
    if (c && c.d) cats = c.d;
    if (c && c.d && Date.now() - c.t < 12 * 3600 * 1000) { pintarCats(); return; }
    llamar(PLANILLA, 'colectorCategorias', []).then(function (r) { cats = r; guardar('palote_colcats', { t: Date.now(), d: r }); if (modo === 'cat') pintarCats(); })
      .catch(function () { if (!cats && modo === 'cat') cuerpo.innerHTML = '<p class="ln">No se pudieron traer las categorías. Revisá internet y probá de nuevo.</p>'; });
  }
  function filaProd(x, donde) {
    var sb = !x[1], ok = !reemplazo && hechos[x[0]];
    return '<button type="button" class="lr' + (sb ? ' sb' : ok ? ' ok' : '') + '" data-b="' + esc(x[1] || '') + '" data-c="' + esc(x[0]) + '" data-n="' + esc(x[2]) + '">' + (ok ? '✓ ' : '') + '<b>' + esc(x[2]) + '</b>' +
      '<small>' + (sb ? 'Sin código de barras en la planilla · cód. ' + esc(x[0]) : esc(x[1]) + ' · cód. ' + esc(x[0]) + (ok ? ' · ya lo tocaste hoy' : '')) + (donde ? ' · ' + esc(donde) : '') + '</small></button>';
  }
  function plural(n) { return n + (n === 1 ? ' producto' : ' productos'); }
  function cuantos(c) { return c[1].reduce(function (t, x) { return t + x[1].length; }, 0); }
  function pintarCats() {
    modo = 'cat'; mostrarBusca(true);
    if (!cats) { titulo.textContent = '🗂️ Categorías'; sub.textContent = ''; cuerpo.innerHTML = '<p class="ln">Cargando categorías…</p>'; return; }
    var L = cats.cats || [], f = sinTilde(filtro).trim();
    if (f) {
      var res = [];
      L.forEach(function (c, ci) { if (catSel !== null && ci !== catSel) return; c[1].forEach(function (t) { t[1].forEach(function (x) { if (sinTilde(x[2]).indexOf(f) >= 0 || String(x[0]) === f || String(x[1]).indexOf(f) >= 0) res.push([x, c[0] + ' · ' + t[0]]); }); }); });
      titulo.textContent = '🔎 ' + res.length + ' productos'; sub.textContent = catSel !== null ? 'Buscando en ' + L[catSel][0] : 'Buscando en todas las categorías';
      cuerpo.innerHTML = res.length ? res.slice(0, 200).map(function (r) { return filaProd(r[0], r[1]); }).join('') + (res.length > 200 ? '<p class="ln">Hay más: escribí un poco más para achicar la búsqueda.</p>' : '') : '<p class="ln">Ninguno coincide con la búsqueda.</p>';
      return;
    }
    if (catSel === null) {
      titulo.textContent = '🗂️ Categorías'; sub.textContent = 'Elegí la góndola. Tocás un producto y XRP busca el precio.';
      cuerpo.innerHTML = L.map(function (c, i) { return '<button type="button" class="lr' + (c[0] === 'Sin clasificar' ? ' duda' : '') + '" data-cat="' + i + '"><b>' + esc(c[0]) + '</b><small>' + cuantos(c) + ' productos' + (c[1].length > 1 ? ' · ' + c[1].length + ' tipos o marcas' : '') + (c[0] === 'Sin clasificar' ? ' · el nombre no alcanzó para ubicarlos' : '') + '</small></button>'; }).join('');
      return;
    }
    var c = L[catSel];
    if (tipoSel === null) {
      titulo.textContent = '🗂️ ' + c[0]; sub.textContent = 'Elegí el tipo o la marca, o mirá todos juntos.';
      cuerpo.innerHTML = '<button type="button" class="lr" data-tipo="-1"><b>Todos</b><small>' + plural(cuantos(c)) + '</small></button>' +
        c[1].map(function (t, i) { return '<button type="button" class="lr" data-tipo="' + i + '"><b>' + esc(t[0]) + '</b><small>' + plural(t[1].length) + '</small></button>'; }).join('');
      return;
    }
    var grupos = tipoSel === -1 ? c[1] : [c[1][tipoSel]];
    titulo.textContent = '🗂️ ' + c[0] + (tipoSel === -1 ? '' : ' · ' + c[1][tipoSel][0]);
    sub.textContent = 'Tocá un producto y se escribe su código en el colector.';
    cuerpo.innerHTML = grupos.map(function (t) { return (grupos.length > 1 ? '<h4>' + esc(t[0]) + '</h4>' : '') + t[1].map(function (x) { return filaProd(x); }).join(''); }).join('');
  }
  // Atrás: de productos a tipos, de tipos a categorías; de productos del proveedor a la lista de proveedores (o a la boleta)
  function atras() {
    filtro = ''; busca.value = ''; cuerpo.scrollTop = 0;
    if (modo === 'cat') { if (tipoSel !== null && cats && cats.cats[catSel][1].length > 1) tipoSel = null; else { tipoSel = null; catSel = null; } pintarCats(); return; }
    if (modo === 'prov') {
      if (reemplazo) { reemplazo = null; pintarRenglones(); return; }
      if (prov) { prov = ''; items = []; sesion('palote_colprov', ''); elegir(); return; }
      if (!ETIQUETAS) traerBoletas();
    }
  }
  function ponerAtras() {
    atrasB.hidden = !((modo === 'cat' && catSel !== null) || (modo === 'prov' && (prov || reemplazo || !ETIQUETAS)));
    var raiz = (modo === 'cat' && catSel === null) || (modo === 'prov' && !prov && !reemplazo);
    vistas.hidden = !ETIQUETAS || !raiz;
    [].forEach.call(vistas.querySelectorAll('button'), function (b) { b.classList.toggle('on', b.getAttribute('data-vista') === modo); });
  }
  new MutationObserver(ponerAtras).observe(cuerpo, { childList: true });
  atrasB.addEventListener('click', atras);
  vistas.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-vista]'); if (!b) return;
    var v = b.getAttribute('data-vista'); guardar('palote_colvista', v);
    if (v === 'cat') irCats(); else { modo = 'prov'; prov = ''; items = []; irProveedores(); }
  });

  cuerpo.addEventListener('click', function (ev) {
    var t = ev.target;
    var acc = t.closest('[data-acc]');
    if (acc) {
      var a = acc.getAttribute('data-acc');
      if (a === 'prov') irProveedores();
      if (a === 'volver') { reemplazo = null; filtro = ''; busca.value = ''; pintarRenglones(); }
      if (a === 'pin') { var v = (cuerpo.querySelector('.lpin') || {}).value || ''; if (!/^\d{4,8}$/.test(v)) { sub.textContent = 'El PIN son números.'; return; } try { localStorage.setItem('palote_colpin', v); } catch (e) {} traerBoletas(); }
      return;
    }
    var b = t.closest('[data-bol]'); if (b) { abrirBoleta(cuerpo._bol[+b.getAttribute('data-bol')]); return; }
    var c = t.closest('[data-comp]'); if (c) { elegirComp(bol.comprobantes[+c.getAttribute('data-comp')]); return; }
    var vol = t.closest('[data-vol]'); if (vol) { marcar(vol.getAttribute('data-vol'), null); return; }
    var lis = t.closest('[data-listo]'); if (lis) { marcar(lis.getAttribute('data-listo'), 'a mano'); return; }
    var otro = t.closest('[data-otro]');
    if (otro) {
      reemplazo = renglones.filter(function (r) { return String(r.n) === otro.getAttribute('data-otro'); })[0];
      filtro = sinTilde(reemplazo.dice).split(' ').filter(function (w) { return w.length > 3; }).slice(0, 1).join(' '); busca.value = filtro;
      cargarProvs().then(function () { usar(provDeBoleta()); });
      return;
    }
    var ren = t.closest('[data-ren]');
    if (ren && modo === 'boleta') {
      var r = renglones.filter(function (x) { return String(x.n) === ren.getAttribute('data-ren'); })[0];
      if (!r || cargados[r.n]) return;
      if (!r.barra) { ren.querySelector('small:last-of-type').textContent = 'No tiene código de barras: tocá Buscarlo o cargalo a mano en XRP'; return; }
      leido(r.barra); marcar(r.n, 1);
      return;
    }
    var dc = t.closest('[data-cat]');
    if (dc && modo === 'cat') { catSel = +dc.getAttribute('data-cat'); tipoSel = cats.cats[catSel][1].length === 1 ? 0 : null; filtro = ''; busca.value = ''; pintarCats(); cuerpo.scrollTop = 0; return; }
    var dt = t.closest('[data-tipo]');
    if (dt && modo === 'cat') { tipoSel = +dt.getAttribute('data-tipo'); pintarCats(); cuerpo.scrollTop = 0; return; }
    var row = t.closest('.lr');
    if (!row || (modo !== 'prov' && modo !== 'cat')) return;
    if (row.hasAttribute('data-p')) { usar(row.getAttribute('data-p'), true); return; }
    var barra = row.getAttribute('data-b');
    if (!barra) { row.querySelector('small').textContent = 'No tiene código de barras en la planilla: buscalo en XRP a mano (cód. ' + row.getAttribute('data-c') + ')'; return; }
    leido(barra);
    if (reemplazo) { var rr = reemplazo; reemplazo = null; filtro = ''; busca.value = ''; marcar(rr.n, row.getAttribute('data-n')); return; }
    hechos[row.getAttribute('data-c')] = 1; guardar(claveHechos(), hechos);
    row.classList.add('ok');
    row.querySelector('small').textContent = barra + (ETIQUETAS ? ' · escrito en el colector: XRP busca el precio' : ' · escrito en el colector: poné la cantidad en XRP');
  });
  busca.addEventListener('input', function () { filtro = busca.value; if (modo === 'cat') pintarCats(); else if (modo === 'boleta') pintarRenglones(); else if (prov) pintar(); else elegir(); });
  lista.querySelector('.lp').addEventListener('click', function () { reemplazo = null; filtro = ''; busca.value = ''; ponerAviso(''); traerBoletas(); });
  lista.querySelector('.lx').addEventListener('click', achicar);
  mini.addEventListener('click', function () { abrir(); if (modo === 'boleta' && bol) pintarRenglones(); else if (modo === 'cat') pintarCats(); else if (!boletas && modo !== 'prov') traerBoletas(); });
  boton.addEventListener('click', function () { if (abierta) { achicar(); return; } abrir(); if (modo === 'boleta' && bol) pintarRenglones(); else if (modo === 'prov' && prov) pintar(); else if (modo === 'cat' && cats) pintarCats(); else traerBoletas(); });

  // Al entrar a Ingreso se abre sola: si ya venías con una boleta (XRP recarga la página al tocar Ingresar), sigue con sus productos
  setTimeout(function () {
    if (ETIQUETAS) return;   // en Etiquetas la lista se abre con el botón 📋
    var s = sesion('palote_colbol');
    abrir();
    if (s && s.bol && s.comp) { bol = s.bol; comp = s.comp; renglones = renglonesDe(comp); cargados = guardado(claveCargados()) || {}; pintarRenglones(); }
    else traerBoletas();
  }, 1200);
  // El botón 📋 va al lado del ícono de la cámara cuando aparece el campo del código
  setInterval(function () {
    if (!campo || !document.contains(campo) || campo.offsetWidth === 0) { if (boton.parentNode) boton.remove(); return; }
    if (boton.previousSibling !== icono) { icono.parentNode.insertBefore(boton, icono.nextSibling); campo.classList.add('plCampo2'); }
  }, 800);
})();
})();
