// Clima en vivo y modo noche para las apps del equipo (inicio, Tareas, Producción, Recepción, Stock...).
// - Modo noche de 20:00 a 06:59 (hora de La Rioja): lo claro se pone oscuro y el texto oscuro, claro. Los colores fuertes (botones, bordó) quedan igual.
// - Clima de La Rioja (Open-Meteo, sin clave): sol, nubes, lluvia, tormenta, niebla, nieve o noche estrellada, con efectos encima de la app.
//   Los efectos no tapan los toques (pointer-events: none). Con "reducir movimiento" del celular quedan quietos.
// No corre en los paneles del encargado (?encargado, páginas con encargado.css, ni en el inicio cuando está en modo encargado).
// Lo carga volver.js en cada app y el inicio directamente. Si algo falla, la app sigue igual.
(function () {
  if (window.paloteClima) return;
  window.paloteClima = true;
  var ZONA = 'America/Argentina/Buenos_Aires', LAT = -29.41, LON = -66.86, GUARDA = 'palote_clima', CADA = 15 * 60000;
  var inicio = /\/palote-centro\/(index\.html)?$/.test(location.pathname);

  function leer(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function guardar(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function horaLocal() { return Number(new Date().toLocaleTimeString('es-AR', { hour: '2-digit', hourCycle: 'h23', timeZone: ZONA })); }
  function esNoche() { var h = horaLocal(); return h >= 20 || h < 7; }
  function apagado() {
    if (/encargado/i.test(location.search)) return true;
    if (document.querySelector('link[href$="/palote-centro/encargado.css"]')) return true;
    if (inicio && leer('palote_encargado') === '1') return true;
    return false;
  }
  var quieto = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ================= Modo noche =================
  // Cada pasada: saca lo que puso, lee los colores reales y vuelve a oscurecer. Todo junto en el mismo momento, sin parpadeo.
  var tocados = [], noche = false, pendiente = 0;
  var PROPS = ['background-color', 'background-image', 'color', 'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color'];

  function rgba(t) {
    var m = /rgba?\(([^)]+)\)/.exec(t || ''); if (!m) return null;
    var p = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number);
    return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
  }
  function lum(c) { return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255; }
  function hsl(c) {
    var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, s = 0, h = 0, d = mx - mn;
    if (d) { s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
    return [h, s, l];
  }
  function deHsl(h, s, l) {
    function f(n) { var k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }
    return [f(0), f(8), f(4)];
  }
  function css(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a == null ? 1 : a) + ')'; }
  function claro(c) { var x = hsl(c); return x[2] > .7 || (lum(c) > .55 && x[1] < .35); }   // un fondo que se oscurece
  function oscurecer(c) { var x = hsl(c); return deHsl(x[0], x[1] * .45, .14 + (1 - x[2]) * .45); }
  function aclarar(c) { var x = hsl(c); return deHsl(x[0], Math.min(x[1], .7), .95 - x[2] * .5); }
  function gradiente(t) { return t.replace(/rgba?\([^)]+\)/g, function (m) { var c = rgba(m); return c && claro(c) ? css(oscurecer(c), c[3]) : m; }); }

  function poner(el, prop, valor) {
    if (!el._pcn) { el._pcn = {}; tocados.push(el); }
    if (!(prop in el._pcn)) el._pcn[prop] = [el.style.getPropertyValue(prop), el.style.getPropertyPriority(prop)];
    el.style.setProperty(prop, valor, 'important');
  }
  function sacarTodo() {
    tocados.forEach(function (el) { Object.keys(el._pcn).forEach(function (p) { var v = el._pcn[p]; if (v[0]) el.style.setProperty(p, v[0], v[1]); else el.style.removeProperty(p); }); delete el._pcn; });
    tocados = [];
  }
  function pasada() {
    pendiente = 0;
    sacarTodo();
    var raiz = document.documentElement;
    raiz.classList.toggle('pc-noche', noche);
    if (!noche) return;
    var lista = [].slice.call(document.querySelectorAll('body, body *')), fondo = new Map(), cambios = [];
    lista.forEach(function (el) {
      if (el.tagName.toLowerCase() === 'svg' && !el.closest('#pcClima')) { if (!el.parentElement.closest('svg')) cambios.push([el, 'color', getComputedStyle(el).color]); return; }   // los dibujos quedan con sus colores
      if (el.id === 'pcClima' || el.closest('svg, #pcClima') || /^(SCRIPT|STYLE|IMG|VIDEO|CANVAS|PICTURE|IFRAME|BR)$/i.test(el.tagName)) return;
      var s = getComputedStyle(el), bg = rgba(s.backgroundColor), img = s.backgroundImage, padre = el.parentElement, pf = fondo.has(padre) ? fondo.get(padre) : .05, mio = pf;
      if (el === document.body && (!bg || bg[3] < .5)) bg = [255, 255, 255, 1];
      if (bg && bg[3] > .4) {
        if (claro(bg)) { var o = oscurecer(bg); cambios.push([el, 'background-color', css(o, bg[3])]); mio = lum(o); }
        else mio = lum(bg);
      }
      if (img && img !== 'none' && /gradient/.test(img) && !/url\(/.test(img)) {
        var g = gradiente(img); if (g !== img) { cambios.push([el, 'background-image', g]); mio = Math.min(mio, .2); }
      }
      fondo.set(el, mio);
      var t = rgba(s.color);
      if (t && lum(t) < .45 && mio < .35) cambios.push([el, 'color', css(aclarar(t), t[3])]);
      ['Top', 'Right', 'Bottom', 'Left'].forEach(function (lado) {
        if (parseFloat(s['border' + lado + 'Width']) > 0) { var b = rgba(s['border' + lado + 'Color']); if (b && b[3] > .1 && claro(b)) cambios.push([el, 'border-' + lado.toLowerCase() + '-color', css(oscurecer(b), b[3])]); }
      });
    });
    cambios.forEach(function (c) { poner(c[0], c[1], c[2]); });
  }
  function pedirPasada(rapido) { if (!noche && !tocados.length) return; clearTimeout(pendiente); pendiente = setTimeout(pasada, rapido ? 0 : 350); }
  function cambioReal(regs) {
    return regs.some(function (r) {
      if (r.type === 'attributes') return true;
      return [].some.call(r.addedNodes, function (n) { return n.nodeType === 1 && n.id !== 'pcClima' && !n.closest('#pcClima'); });
    });
  }
  var mira = new MutationObserver(function (regs) { if (noche && cambioReal(regs)) pedirPasada(); });

  var estilo = document.createElement('style');
  estilo.textContent =
    'html.pc-noche{color-scheme:dark;background:#0f0f13!important}' +
    'html.pc-noche body{background-color:#0f0f13}' +
    'html.pc-noche img:not(#pcClima *){filter:brightness(.9)}' +
    'html.pc-noche input::placeholder,html.pc-noche textarea::placeholder{color:#8a8a99!important}' +
    '#pcClima{position:fixed;inset:0;z-index:2147483000;pointer-events:none;overflow:hidden}' +
    '#pcClima canvas{position:absolute;inset:0;width:100%;height:100%}' +
    '#pcClima .tinte{position:absolute;inset:0}' +
    '#pcClima .chip{position:absolute;top:calc(env(safe-area-inset-top) + 52px);right:8px;padding:5px 11px;border-radius:999px;background:rgba(20,20,28,.55);color:#fff;font:600 13px/1.2 Roboto,"Segoe UI",Arial,sans-serif;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);box-shadow:0 2px 10px rgba(0,0,0,.25)}' +
    '#pcClima .sol{position:absolute;top:-160px;right:-160px;width:420px;height:420px;border-radius:50%;background:radial-gradient(circle,rgba(255,226,130,.55) 0,rgba(255,196,70,.28) 30%,rgba(255,170,40,0) 68%)}' +
    '#pcClima .rayos{position:absolute;top:-300px;right:-300px;width:700px;height:700px;background:repeating-conic-gradient(from 0deg,rgba(255,225,140,.13) 0 6deg,rgba(255,225,140,0) 6deg 18deg);border-radius:50%;-webkit-mask:radial-gradient(circle,#000 10%,transparent 62%);mask:radial-gradient(circle,#000 10%,transparent 62%);animation:pcGira 90s linear infinite}' +
    '#pcClima .luna{position:absolute;top:calc(env(safe-area-inset-top) + 92px);right:26px;width:44px;height:44px;border-radius:50%;box-shadow:-11px 6px 0 0 #fff3c4;filter:drop-shadow(0 0 10px rgba(255,240,190,.7));transform:rotate(-20deg);opacity:.85}' +
    '#pcClima .nube{position:absolute;border-radius:50%;filter:blur(18px);animation:pcCruza linear infinite}' +
    '#pcClima .niebla{position:absolute;left:-50%;width:200%;height:45%;background:radial-gradient(ellipse at 20% 50%,rgba(230,235,240,.28),transparent 60%),radial-gradient(ellipse at 65% 40%,rgba(230,235,240,.24),transparent 55%),radial-gradient(ellipse at 90% 60%,rgba(230,235,240,.2),transparent 50%);filter:blur(8px);animation:pcNiebla 38s ease-in-out infinite alternate}' +
    '#pcClima .flash{position:absolute;inset:0;background:#fff;opacity:0}' +
    '@keyframes pcGira{to{transform:rotate(360deg)}}' +
    '@keyframes pcCruza{from{transform:translateX(-40vw)}to{transform:translateX(140vw)}}' +
    '@keyframes pcNiebla{from{transform:translateX(-12%)}to{transform:translateX(12%)}}' +
    '@media (prefers-reduced-motion: reduce){#pcClima *{animation:none!important}}';

  // ================= Clima =================
  var QUE = {
    sol: ['☀️', 'Soleado'], estrellas: ['🌙', 'Noche despejada'], algo: ['⛅', 'Algo nublado'], algoNoche: ['☁️', 'Algo nublado'], nublado: ['☁️', 'Nublado'],
    niebla: ['🌫️', 'Niebla'], llovizna: ['🌦️', 'Llovizna'], lluvia: ['🌧️', 'Llueve'], fuerte: ['🌧️', 'Llueve fuerte'], tormenta: ['⛈️', 'Tormenta'], nieve: ['❄️', 'Nieva']
  };
  function tipo(cod, n) {
    if (cod === 0 || cod === 1) return n ? 'estrellas' : 'sol';
    if (cod === 2) return n ? 'algoNoche' : 'algo';
    if (cod === 3) return 'nublado';
    if (cod === 45 || cod === 48) return 'niebla';
    if (cod >= 51 && cod <= 57) return 'llovizna';
    if (cod === 65 || cod === 82 || cod === 67) return 'fuerte';
    if ((cod >= 61 && cod <= 67) || (cod >= 80 && cod <= 82)) return 'lluvia';
    if ((cod >= 71 && cod <= 77) || cod === 85 || cod === 86) return 'nieve';
    if (cod >= 95) return 'tormenta';
    return n ? 'estrellas' : 'sol';
  }
  function pedirClima() {
    var g = null; try { g = JSON.parse(leer(GUARDA)); } catch (e) {}
    if (g && Date.now() - g.t < CADA) return Promise.resolve(g);
    var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + LAT + '&longitude=' + LON + '&current=temperature_2m,weather_code,is_day&timezone=' + encodeURIComponent(ZONA);
    return fetch(url, { credentials: 'omit' }).then(function (r) { return r.json(); }).then(function (d) {
      var c = d.current; if (!c) throw new Error('sin datos');
      var x = { t: Date.now(), grados: Math.round(c.temperature_2m), cod: c.weather_code };
      guardar(GUARDA, JSON.stringify(x)); return x;
    }).catch(function () { return g; });   // sin internet: lo último que se supo
  }

  var capa, lienzo, ctx, gotas = [], copos = [], estrellas = [], efecto = '', anim = 0, ultimo = 0, proxRayo = 0, ancho = 0, alto = 0;
  function armarCapa() {
    if (capa) return;
    capa = document.createElement('div'); capa.id = 'pcClima'; capa.setAttribute('aria-hidden', 'true');
    document.body.appendChild(capa);
  }
  function medir() {
    if (!lienzo) return;
    var r = Math.min(2, window.devicePixelRatio || 1);
    ancho = innerWidth; alto = innerHeight; lienzo.width = ancho * r; lienzo.height = alto * r; ctx.setTransform(r, 0, 0, r, 0, 0);
  }
  function azar(a, b) { return a + Math.random() * (b - a); }
  function dibujarEfecto(e, grados) {
    armarCapa();
    var n = noche, html = '', tinte = '';
    efecto = e;
    if (e === 'sol') html += '<i class="sol"></i><i class="rayos"></i>';
    if (e === 'estrellas' || e === 'algoNoche') html += '<i class="luna"></i>';
    if (e === 'algo' || e === 'algoNoche' || e === 'nublado' || e === 'lluvia' || e === 'fuerte' || e === 'tormenta' || e === 'llovizna') {
      var cant = e === 'algo' || e === 'algoNoche' ? 3 : 5, col = n ? 'rgba(150,155,175,.22)' : e === 'algo' ? 'rgba(255,255,255,.55)' : 'rgba(215,220,230,.5)';
      if (e === 'algo') html += '<i class="sol" style="opacity:.6"></i>';
      for (var i = 0; i < cant; i++) html += '<i class="nube" style="top:' + (azar(-6, 18)).toFixed(1) + '%;width:' + Math.round(azar(180, 320)) + 'px;height:' + Math.round(azar(60, 110)) + 'px;background:' + col + ';animation-duration:' + Math.round(azar(70, 140)) + 's;animation-delay:-' + Math.round(azar(0, 140)) + 's"></i>';
    }
    if (e === 'niebla') html += '<i class="niebla" style="top:5%"></i><i class="niebla" style="top:38%;animation-duration:52s"></i><i class="niebla" style="top:66%;animation-duration:44s"></i>';
    if (e === 'lluvia' || e === 'fuerte' || e === 'tormenta' || e === 'llovizna') tinte = n ? 'rgba(40,60,110,.10)' : 'rgba(70,95,140,.10)';
    if (e === 'niebla') tinte = 'rgba(210,215,225,.06)';
    if (e === 'sol') tinte = 'rgba(255,200,90,.05)';
    var q = QUE[e] || QUE.sol;
    capa.innerHTML = (tinte ? '<i class="tinte" style="background:' + tinte + '"></i>' : '') + html + (e === 'tormenta' ? '<i class="flash"></i>' : '') + '<canvas></canvas>' +
      '<span class="chip">' + q[0] + ' ' + (grados == null ? '' : grados + '° · ') + q[1] + '</span>';
    lienzo = capa.querySelector('canvas'); ctx = lienzo.getContext('2d'); medir();
    var cuantas = { llovizna: 70, lluvia: 130, fuerte: 220, tormenta: 200 }[e] || 0;
    gotas = []; for (var j = 0; j < cuantas; j++) gotas.push({ x: azar(-40, ancho + 40), y: azar(-alto, alto), v: azar(13, 22) * (e === 'llovizna' ? .7 : 1), l: e === 'llovizna' ? azar(6, 11) : azar(13, 24) });
    copos = []; if (e === 'nieve') for (var k = 0; k < 80; k++) copos.push({ x: azar(0, ancho), y: azar(-alto, alto), r: azar(1.5, 3.8), v: azar(.6, 1.6), f: azar(0, 6) });
    estrellas = []; if (e === 'estrellas' || e === 'algoNoche') for (var s = 0; s < 70; s++) estrellas.push({ x: azar(0, ancho), y: azar(0, alto * .55), r: azar(.6, 1.8), f: azar(0, 6), v: azar(.02, .06) });
    proxRayo = Date.now() + azar(3000, 9000);
    cancelAnimationFrame(anim); ultimo = 0; cuadro(0);
  }
  function cuadro(ms) {
    anim = 0;
    if (!ctx) return;
    if (!quieto) anim = requestAnimationFrame(cuadro);
    if (document.hidden || (ms && ms - ultimo < 33)) return;   // hasta 30 cuadros por segundo
    ultimo = ms;
    ctx.clearRect(0, 0, ancho, alto);
    if (gotas.length) {
      ctx.strokeStyle = noche ? 'rgba(185,205,255,.38)' : 'rgba(120,150,200,.42)'; ctx.lineWidth = 1.3; ctx.lineCap = 'round'; ctx.beginPath();
      gotas.forEach(function (g) { ctx.moveTo(g.x, g.y); ctx.lineTo(g.x - g.l * .18, g.y + g.l); if (!quieto) { g.y += g.v; g.x -= g.v * .18; if (g.y > alto) { g.y = azar(-60, -10); g.x = azar(0, ancho + 60); } } });
      ctx.stroke();
    }
    if (copos.length) {
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      copos.forEach(function (c) { ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 6.3); ctx.fill(); if (!quieto) { c.f += .02; c.y += c.v; c.x += Math.sin(c.f) * .6; if (c.y > alto) { c.y = -5; c.x = azar(0, ancho); } } });
    }
    if (estrellas.length) {
      estrellas.forEach(function (s) { s.f += s.v; var a = .35 + .45 * (quieto ? .6 : (Math.sin(s.f) + 1) / 2); ctx.fillStyle = 'rgba(255,250,225,' + a.toFixed(2) + ')'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.3); ctx.fill(); });
    }
    if (efecto === 'tormenta' && !quieto && Date.now() > proxRayo) {
      var f = capa.querySelector('.flash');
      if (f && f.animate) f.animate([{ opacity: 0 }, { opacity: .45 }, { opacity: .05 }, { opacity: .3 }, { opacity: 0 }], { duration: 700 });
      proxRayo = Date.now() + azar(6000, 15000);
    }
  }

  // ================= Arranque =================
  var activo = false, datos = null;
  function aplicar() {
    var apaga = apagado();
    if (apaga) {
      if (activo) { activo = false; noche = false; pasada(); mira.disconnect(); if (capa) { capa.remove(); capa = null; lienzo = ctx = null; cancelAnimationFrame(anim); } }
      return;
    }
    if (!activo) {
      activo = true;
      mira.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'open'] });
    }
    var n = esNoche();
    if (n !== noche || !document.documentElement.classList.contains('pc-noche') === n) { noche = n; pasada(); }
    var tema = document.querySelector('meta[name=theme-color]');
    if (tema) { if (!tema.dataset.dia) tema.dataset.dia = tema.content; tema.content = noche ? '#0f0f13' : tema.dataset.dia; }
    var e = datos ? tipo(datos.cod, noche) : (noche ? 'estrellas' : '');
    if (e && (e !== efecto || !capa)) dibujarEfecto(e, datos ? datos.grados : null);
    else if (e && capa) { var chip = capa.querySelector('.chip'), q = QUE[e]; if (chip && datos) chip.textContent = q[0] + ' ' + datos.grados + '° · ' + q[1]; }
  }
  function actualizarClima() { pedirClima().then(function (d) { if (d) datos = d; aplicar(); }); }
  function arrancar() {
    if (!document.body) return setTimeout(arrancar, 50);
    document.head.appendChild(estilo);
    aplicar();
    actualizarClima();
    setInterval(aplicar, 60000);          // a las 20 entra el modo noche y a las 07 el día, aunque la app esté abierta
    setInterval(actualizarClima, CADA);
    addEventListener('resize', medir);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { aplicar(); actualizarClima(); } });
    document.addEventListener('palote-encargado', aplicar);
  }
  // Las apps de Apps Script se escriben encima de la página (document.write): arranca cuando la página final terminó de leerse
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar); else arrancar();
  window.paloteClimaPrueba = function (cod, grados, nocheSi) { datos = { t: Date.now(), cod: cod, grados: grados }; if (nocheSi != null) esNoche = function () { return nocheSi; }; efecto = ''; aplicar(); };   // para probar desde la consola
})();
