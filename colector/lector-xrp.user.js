// ==UserScript==
// @name         Lector para el colector XRP
// @namespace    https://ezequielsan4-cyber.github.io/palote-centro/
// @version      1.5
// @description  Agrega un ícono de cámara al lado del código en Ingreso de Mercadería y Etiquetas de Góndola de XRP Mobile. Lee el código de barras y lo escribe en ese campo. En Ingreso muestra además la lista de productos del proveedor: al tocar uno, escribe su código.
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
listo.textContent = '📷 Lector 1.5 listo' + (QUIEN.equipo ? '. Se anota lo que hacés en el Colector' + (QUIEN.n ? ', ' + QUIEN.n : '') : '');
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
    if (!b || b.closest('#plCamara') || b.closest('#plLista') || b.id === 'plLector' || b.id === 'plListaBtn') return;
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

/* ---------- Lista de productos del proveedor (pedido de Matías, 2 ene 2027) ----------
   Solo en Ingreso de Mercadería. Trae de la planilla (CONTEO DE STOCK, hoja STOCK XRP) los productos del proveedor
   del ingreso. Al tocar uno, escribe su código de barras en el campo, igual que el lector. No toca cantidades ni botones de XRP. */
if (!ETIQUETAS) (function () {
  var IDS = { 1: 'ALJOK', 31: 'ALJOK', 2: 'PUNTO DE VENTA', 27: 'PUNTO DE VENTA', 14: 'LA SERENISIMA', 18: 'DANOM', 19: 'DISTRIBUIDORA CARMELO', 20: 'DMG',
    21: 'FRIO', 26: 'NESTOR GABRIEL BOSETTI', 28: 'QUILPE', 29: 'SALTA REFRESCOS SA', 33: 'CITRIC', 40: 'LA MARTINA SRL', 44: 'OTTONELLO', 90: 'VERDULERIA CACHO' };
  var OTROS = [[/SALTA\s*REFRESCOS/, 'SALTA REFRESCOS SA'], [/SERENISIMA|CARLOS EDUARDO MARTINEZ/, 'LA SERENISIMA'], [/CARMELO|NUNEZ JOSE/, 'DISTRIBUIDORA CARMELO'],
    [/\bDMG\b/, 'DMG'], [/FRIO DISTRIB/, 'FRIO'], [/QUILPE/, 'QUILPE'], [/DANOM/, 'DANOM'], [/BOSETTI|\bNGB\b/, 'NESTOR GABRIEL BOSETTI'], [/CITRIC|PUNTO CLAVE/, 'CITRIC'],
    [/ALJOK/, 'ALJOK'], [/LA MARTINA/, 'LA MARTINA SRL'], [/OTTONELLO/, 'OTTONELLO'], [/CACHO/, 'VERDULERIA CACHO'], [/PUNTO DE VENTA/, 'PUNTO DE VENTA'],
    [/PALADINI/, 'PALADINI'], [/TIDEC/, 'TIDEC'], [/CASEPA/, 'CASEPA'], [/LA VASIJA/, 'LA VASIJA'], [/ANTONIO GIL/, 'PANIFICADORA ANTONIO GIL'], [/EL CHACHO/, 'PANADERIA EL CHACHO']];
  var provs = [], prov = '', items = [], filtro = '', abierta = false, ya = false, hechos = {};
  function sinTilde(t) { return String(t || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  // pantalla: en el texto suelto de XRP no se buscan nombres que pueden ser otra cosa ("Punto de venta", "Palote")
  function deTexto(t, pantalla) {
    t = sinTilde(t); if (!t) return '';
    for (var i = 0; i < OTROS.length; i++) if (OTROS[i][0].test(t) && !(pantalla && OTROS[i][1] === 'PUNTO DE VENTA')) return OTROS[i][1];
    if (pantalla) return '';
    for (var j = 0; j < provs.length; j++) if (t.indexOf(provs[j][0]) >= 0) return provs[j][0];
    return '';
  }
  // El proveedor del ingreso: primero el campo o la lista del proveedor (por número de Id o por nombre), después el texto de la pantalla
  function detectar() {
    var cs = [].filter.call(document.querySelectorAll('input,select'), function (e) { return /prov/i.test(e.id + ' ' + e.name) && !e.closest('#plLista'); });
    for (var i = 0; i < cs.length; i++) {
      var e = cs[i], v = e.tagName === 'SELECT' ? (e.options[e.selectedIndex] || {}).text || e.value : e.value;
      var n = String(e.value || '').trim();
      if (/^\d+$/.test(n) && IDS[+n]) return IDS[+n];
      var m = /^\s*(\d+)\s*[-–·.]/.exec(v || ''); if (m && IDS[+m[1]]) return IDS[+m[1]];
      var x = deTexto(v); if (x) return x;
    }
    var copia = (document.body.innerText || '').replace((lista.innerText || ''), '');
    return deTexto(copia, true);
  }
  function guardado(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function guardar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function pedir(nombre) {
    return fetch(PLANILLA, { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', body: JSON.stringify({ f: 'colectorProductos', a: [nombre || ''] }) })
      .then(function (r) { return r.json(); }).then(function (r) { if (!r.ok) throw new Error(r.error); return r.r; });
  }
  function hoy() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function claveHechos() { return 'palote_colhechos|' + hoy() + '|' + prov; }

  var st = document.createElement('style');
  st.textContent =
    '#plListaBtn{width:54px;height:44px;margin:0 0 0 6px;padding:0;border:0;border-radius:6px;background:#1d5c8a;color:#fff;font:22px Arial;vertical-align:middle;cursor:pointer}' +
    '.plCampo2{width:calc(100% - 122px)!important}' +
    '#plLista{position:fixed;left:0;right:0;bottom:0;height:46vh;z-index:2147482500;display:flex;flex-direction:column;background:#fff;color:#1d1d1d;border-top:3px solid #1d5c8a;box-shadow:0 -6px 18px rgba(0,0,0,.25);font:15px/1.3 Arial,sans-serif}' +
    '#plLista[hidden]{display:none}#plLista .lc{display:flex;align-items:center;gap:6px;padding:8px 10px 6px}' +
    '#plLista .lc b{flex:1;font-size:16px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '#plLista .lc button{border:1px solid #1d5c8a;background:#fff;color:#1d5c8a;border-radius:8px;padding:7px 10px;font:bold 14px Arial;cursor:pointer}' +
    '#plLista input{margin:0 10px 6px;padding:9px 10px;border:1px solid #bbb;border-radius:8px;font:16px Arial;box-sizing:border-box;width:calc(100% - 20px)}' +
    '#plLista .ll{flex:1;overflow:auto;padding:0 8px calc(10px + env(safe-area-inset-bottom))}' +
    '#plLista .lr{display:block;width:100%;text-align:left;border:1px solid #e3e3e3;border-left:5px solid #1d5c8a;border-radius:9px;background:#fff;color:#1d1d1d;padding:8px 10px;margin:0 0 6px;font:15px Arial;cursor:pointer}' +
    '#plLista .lr small{display:block;color:#666;font-size:12px;margin-top:2px}#plLista .lr.ok{border-left-color:#1d7a3e;background:#eef8f1}' +
    '#plLista .lr.sb{border-left-color:#bbb;color:#888;cursor:default}#plLista .ln{padding:10px;color:#666}' +
    '#plMin{position:fixed;right:10px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:2147482500;border:0;border-radius:22px;background:#1d5c8a;color:#fff;padding:11px 16px;font:bold 15px Arial;box-shadow:0 3px 10px rgba(0,0,0,.3);cursor:pointer}#plMin[hidden]{display:none}';
  document.head.appendChild(st);

  var boton = document.createElement('button');
  boton.type = 'button'; boton.id = 'plListaBtn'; boton.textContent = '📋'; boton.setAttribute('aria-label', 'Productos del proveedor');
  var lista = document.createElement('div');
  lista.id = 'plLista'; lista.hidden = true; lista.setAttribute('role', 'dialog'); lista.setAttribute('aria-label', 'Productos del proveedor');
  lista.innerHTML = '<div class="lc"><b></b><button type="button" class="lp">Cambiar</button><button type="button" class="lx">Achicar</button></div>' +
    '<input type="search" placeholder="Buscar por nombre o código" autocomplete="off"><div class="ll"></div>';
  document.body.appendChild(lista);
  var mini = document.createElement('button');
  mini.type = 'button'; mini.id = 'plMin'; mini.hidden = true; mini.textContent = '📋 Productos';
  document.body.appendChild(mini);
  var titulo = lista.querySelector('b'), busca = lista.querySelector('input'), cuerpo = lista.querySelector('.ll');

  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function abrir() { abierta = true; lista.hidden = false; mini.hidden = true; document.body.style.paddingBottom = '47vh'; }
  function achicar() { abierta = false; lista.hidden = true; mini.hidden = !prov && !ya; document.body.style.paddingBottom = ''; }

  function pintar() {
    if (!prov) { elegir(); return; }
    titulo.textContent = '📋 ' + prov + ' · ' + items.length + ' productos';
    mini.textContent = '📋 ' + prov;
    var f = sinTilde(filtro).trim(), ver = items.filter(function (x) { return !f || sinTilde(x[2]).indexOf(f) >= 0 || String(x[0]) === f || String(x[1]).indexOf(f) >= 0; });
    if (!items.length) { cuerpo.innerHTML = '<p class="ln">Cargando los productos…</p>'; return; }
    if (!ver.length) { cuerpo.innerHTML = '<p class="ln">Ninguno coincide con la búsqueda.</p>'; return; }
    cuerpo.innerHTML = ver.map(function (x) {
      var sb = !x[1], ok = hechos[x[0]];
      return '<button type="button" class="lr' + (sb ? ' sb' : ok ? ' ok' : '') + '" data-b="' + esc(x[1] || '') + '" data-c="' + esc(x[0]) + '">' + (ok ? '✓ ' : '') + '<b>' + esc(x[2]) + '</b>' +
        '<small>' + (sb ? 'Sin código de barras en la planilla · cód. ' + esc(x[0]) : esc(x[1]) + ' · cód. ' + esc(x[0]) + (ok ? ' · ya lo tocaste hoy' : '')) + '</small></button>';
    }).join('');
  }
  function elegir() {
    titulo.textContent = '📋 Elegí el proveedor'; mini.textContent = '📋 Productos';
    if (!provs.length) { cuerpo.innerHTML = '<p class="ln">Cargando proveedores…</p>'; return; }
    var f = sinTilde(filtro).trim();
    cuerpo.innerHTML = provs.filter(function (p) { return !f || p[0].indexOf(f) >= 0; }).map(function (p) {
      return '<button type="button" class="lr" data-p="' + esc(p[0]) + '"><b>' + esc(p[0]) + '</b><small>' + p[1] + ' productos</small></button>';
    }).join('');
  }
  function usar(nombre, elegido) {
    if (!nombre) return;
    if (elegido) try { sessionStorage.setItem('palote_colprov', nombre); } catch (e) {}
    if (nombre === prov && items.length) { pintar(); return; }
    prov = nombre; filtro = ''; busca.value = ''; hechos = guardado(claveHechos()) || {};
    var c = guardado('palote_colprod|' + prov);
    items = c && c.items ? c.items : [];
    pintar();
    if (c && Date.now() - c.t < 6 * 3600 * 1000) return;
    pedir(prov).then(function (r) {
      provs = r.proveedores || provs; guardar('palote_colprovs', { t: Date.now(), p: provs });
      guardar('palote_colprod|' + prov, { t: Date.now(), items: r.items || [] });
      if (r.proveedor === prov) { items = r.items || []; pintar(); }
    }).catch(function () { if (!items.length) cuerpo.innerHTML = '<p class="ln">No se pudo traer la lista. Revisá internet y tocá Cambiar para probar de nuevo.</p>'; });
  }
  function cargarProvs() {
    var c = guardado('palote_colprovs');
    if (c && c.p) provs = c.p;
    if (c && Date.now() - c.t < 6 * 3600 * 1000) return Promise.resolve();
    return pedir('').then(function (r) { provs = r.proveedores || []; guardar('palote_colprovs', { t: Date.now(), p: provs }); }).catch(function () {});
  }

  cuerpo.addEventListener('click', function (ev) {
    var r = ev.target.closest('.lr'); if (!r) return;
    if (r.hasAttribute('data-p')) { usar(r.getAttribute('data-p'), true); return; }
    var b = r.getAttribute('data-b');
    if (!b) { r.querySelector('small').textContent = 'No tiene código de barras en la planilla: buscalo en XRP a mano (cód. ' + r.getAttribute('data-c') + ')'; return; }
    leido(b);
    hechos[r.getAttribute('data-c')] = 1; guardar(claveHechos(), hechos);
    r.classList.add('ok');
    r.querySelector('small').textContent = b + ' · escrito en el colector: poné la cantidad en XRP';
  });
  busca.addEventListener('input', function () { filtro = busca.value; if (prov) pintar(); else elegir(); });
  lista.querySelector('.lp').addEventListener('click', function () { prov = ''; items = []; filtro = ''; busca.value = ''; cargarProvs().then(elegir); elegir(); });
  lista.querySelector('.lx').addEventListener('click', achicar);
  mini.addEventListener('click', function () { abrir(); if (prov) pintar(); else cargarProvs().then(elegir); });
  boton.addEventListener('click', function () { if (abierta) { achicar(); return; } abrir(); if (prov) pintar(); else cargarProvs().then(function () { var d = detectar(); if (d) usar(d); else elegir(); }); });

  // El botón va al lado del ícono de la cámara. La lista sale sola la primera vez que aparece el campo del código
  setInterval(function () {
    if (!campo || !document.contains(campo) || campo.offsetWidth === 0) { if (boton.parentNode) boton.remove(); return; }
    if (boton.previousSibling !== icono) { icono.parentNode.insertBefore(boton, icono.nextSibling); campo.classList.add('plCampo2'); }
    if (ya) return;
    ya = true;
    cargarProvs().then(function () {
      var d = detectar(), antes = '';
      try { antes = sessionStorage.getItem('palote_colprov') || ''; } catch (e) {}
      abrir();
      if (d || antes) usar(d || antes); else elegir();
    });
  }, 800);
})();
})();
