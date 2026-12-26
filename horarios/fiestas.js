// Decoración animada de Horarios según la fecha. Cambia sola; en un día común no muestra nada.
// Para sumar una fecha: agregar una línea en FECHAS y su dibujo en TEMAS. Se prueba con /palote-centro/horarios/?dia=2027-07-09
window.Fiestas = (function () {
  var PATRIO = ['#74b6e8', '#e8f4fc'], CELESTE = ['#6cb4ee', '#ffffff', '#f6c945'], COLORES = ['#ffd23f', '#ff5d5d', '#4cc3ff', '#63e06a', '#ff8bd1'];
  // titulo, cielo (arriba y abajo), cruza (lo que pasa volando), base (al pie), caen (en el cartel), papel (lluvia en toda la pantalla)
  var TEMAS = {
    navidad: { titulo: '¡Feliz Navidad!', cielo: ['#0b1f4b', '#3a5ba0'], cruza: '🦌🦌🦌🛷🎅', base: '🎁⛄🎁', papel: 'nieve', guirnalda: true, noche: true },
    anioNuevo: { titulo: '¡Feliz Año Nuevo!', cielo: ['#160a35', '#5a2a82'], base: '🥂🍾🎉🥂', caen: '✨🎊', papel: 'papelitos', fuegos: true, noche: true },
    reyes: { titulo: '¡Llegan los Reyes Magos!', cielo: ['#1b1f56', '#c77b3a'], cruza: '⭐', base: '🐪🤴🐪🤴🏽🐪🤴🏿', noche: true },
    carnaval: { titulo: '¡Feliz Carnaval!', cielo: ['#7a1fa2', '#ff7a59'], base: '🎭🥁💃🎺', caen: '🎊🎉', papel: 'papelitos', guirnalda: true, noche: true },
    enamorados: { titulo: '¡Feliz Día de los Enamorados!', cielo: ['#8c1044', '#ff7fa5'], base: '💐🍫💌', caen: '❤️💕', noche: true },
    memoria: { titulo: 'Memoria, Verdad y Justicia', cielo: PATRIO, base: '🕊️', sobrio: true },
    malvinas: { titulo: 'Las Malvinas son argentinas', cielo: PATRIO, base: '🇦🇷', sobrio: true },
    pascua: { titulo: '¡Felices Pascuas!', cielo: ['#8fd3f4', '#c9f2c7'], cruza: '🦋', base: '🐰🥚🌷🥚🐣', caen: '🌸' },
    trabajador: { titulo: '¡Feliz Día del Trabajador!', cielo: ['#f7a531', '#fde6b0'], base: '👷👩‍🍳🧑‍💼💪', caen: '👏' },
    patria: { titulo: '¡Viva la Patria!', cielo: PATRIO, cruza: '🎈🇦🇷🎈', base: '🏛️🥟🥁☂️', caen: '🌼', papel: 'papelitos', celeste: true },
    padre: { titulo: '¡Feliz Día del Padre!', cielo: ['#1d4e79', '#8ec5ea'], base: '👨‍👧🧉🎁', caen: '💙', noche: true },
    bandera: { titulo: '¡Feliz Día de la Bandera!', cielo: PATRIO, cruza: '🎈🇦🇷🎈', base: '🇦🇷🇦🇷🇦🇷', papel: 'papelitos', celeste: true },
    independencia: { titulo: '¡Feliz Día de la Independencia!', cielo: PATRIO, cruza: '🎈🇦🇷🎈', base: '🏠🥟🧉🇦🇷', papel: 'papelitos', celeste: true },
    amigo: { titulo: '¡Feliz Día del Amigo!', cielo: ['#ff9a5a', '#ffe08a'], base: '🧉🤝🍕🍻', caen: '💛' },
    sanMartin: { titulo: 'Homenaje al General San Martín', cielo: PATRIO, base: '🏔️🐎🇦🇷' },
    ninez: { titulo: '¡Feliz Día de las Infancias!', cielo: ['#59c3ff', '#fff0a8'], cruza: '🪁', base: '🧸🎠🚂⚽', caen: '🎈' },
    primavera: { titulo: '¡Feliz Primavera!', cielo: ['#8fd3f4', '#d8f7c4'], cruza: '🦋', base: '🌷🌻🌹🌼🌷', caen: '🌸🌸' },
    comercio: { titulo: '¡Feliz Día del Empleado de Comercio!', cielo: ['#5c0a2e', '#c2447a'], base: '🛒🏪🧾💪', caen: '👏🎉', papel: 'papelitos', noche: true },
    madre: { titulo: '¡Feliz Día de la Madre!', cielo: ['#d9578f', '#ffd1e1'], base: '💐👩‍👧🎁🌹', caen: '💗' },
    halloween: { titulo: '¡Feliz Halloween!', cielo: ['#1a0b2e', '#d9601a'], cruza: '🦇🦇', base: '🎃👻🎃🕷️', noche: true },
    soberania: { titulo: 'Día de la Soberanía Nacional', cielo: PATRIO, base: '⚓🇦🇷' }
  };

  function sumar(dia, n) { return new Date(Date.parse(dia) + n * 86400000).toISOString().slice(0, 10); }
  function domingo(anio, mes, cual) {   // el tercer domingo de octubre: domingo(2027, 10, 3)
    var d = anio + '-' + ('0' + mes).slice(-2) + '-01';
    return sumar(d, (7 - new Date(d).getUTCDay()) % 7 + 7 * (cual - 1));
  }
  function pascua(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
    var l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - c % 4) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
    return y + '-' + ('0' + Math.floor(n / 31)).slice(-2) + '-' + ('0' + (n % 31 + 1)).slice(-2);
  }
  function temaDe(dia) {
    var y = Number(dia.slice(0, 4)), p = pascua(y), padre = domingo(y, 6, 3), ninez = domingo(y, 8, 3), madre = domingo(y, 10, 3);
    var FECHAS = [   // si dos coinciden, gana la primera
      ['navidad', y + '-12-08', y + '-12-27'], ['anioNuevo', y + '-12-28', y + '-12-31'], ['anioNuevo', y + '-01-01', y + '-01-02'], ['reyes', y + '-01-03', y + '-01-06'],
      ['enamorados', y + '-02-14', y + '-02-14'], ['carnaval', sumar(p, -50), sumar(p, -47)], ['memoria', y + '-03-24', y + '-03-24'], ['malvinas', y + '-04-02', y + '-04-02'], ['pascua', sumar(p, -3), p],
      ['trabajador', y + '-05-01', y + '-05-01'], ['patria', y + '-05-24', y + '-05-25'], ['bandera', y + '-06-20', y + '-06-20'], ['padre', sumar(padre, -1), padre], ['independencia', y + '-07-08', y + '-07-09'], ['amigo', y + '-07-20', y + '-07-20'],
      ['sanMartin', y + '-08-17', y + '-08-17'], ['ninez', sumar(ninez, -1), ninez], ['primavera', y + '-09-20', y + '-09-22'], ['comercio', y + '-09-26', y + '-09-26'], ['madre', sumar(madre, -1), madre], ['halloween', y + '-10-30', y + '-10-31'], ['soberania', y + '-11-20', y + '-11-20']
    ];
    var f = FECHAS.filter(function (x) { return x[1] <= dia && dia <= x[2]; })[0];
    return f ? f[0] : '';
  }

  var ESTILO = '#fiesta { position: relative; height: 172px; margin: 6px 0 14px; border-radius: 16px; overflow: hidden; color: #13294b; } #fiesta.noche { color: #fff; }' +
    '#fiesta h2 { position: absolute; z-index: 3; top: 30px; left: 10px; right: 10px; margin: 0; font-size: 25px; line-height: 1.15; text-shadow: 0 1px 6px rgba(255,255,255,.7); animation: fLatir 2.4s ease-in-out infinite; } #fiesta.noche h2 { text-shadow: 0 2px 8px rgba(0,0,0,.6); }' +
    '#fiesta .base { position: absolute; z-index: 2; bottom: 6px; left: 0; right: 0; display: flex; justify-content: space-evenly; font-size: 36px; line-height: 1.1; } #fiesta .base i { font-style: normal; animation: fSaltar 1.8s ease-in-out infinite; }' +
    '#fiesta .cruza { position: absolute; z-index: 2; top: 78px; left: 100%; font-size: 25px; white-space: nowrap; animation: fCruzar 11s linear infinite; }' +
    '#fiesta .cae { position: absolute; top: -34px; font-size: 21px; font-style: normal; animation: fCaer linear infinite; }' +
    '#fiesta svg { position: absolute; left: 0; width: 100%; } #fiesta .luz { animation: fLuz 1.5s ease-in-out infinite; }' +
    '#fiesta .chispa { transform-box: fill-box; transform-origin: center; animation: fEstallar 2.6s ease-out infinite; }' +
    '#lluvia { position: fixed; inset: 0; z-index: 5; width: 100%; height: 100%; pointer-events: none; }' +
    '@keyframes fLatir { 50% { transform: scale(1.04); } } @keyframes fSaltar { 0%, 60%, 100% { transform: none; } 30% { transform: translateY(-9px) rotate(-5deg); } }' +
    '@keyframes fCruzar { from { transform: none; } 50% { transform: translate(-330px, -14px); } to { transform: translateX(-760px); } }' +
    '@keyframes fCaer { to { transform: translateY(215px) rotate(200deg); } } @keyframes fLuz { 50% { opacity: .25; } } @keyframes fEstallar { 0% { transform: scale(0); opacity: 1; } 60% { opacity: 1; } 100% { transform: scale(1.15); opacity: 0; } }' +
    '#fiesta.sobrio * { animation: none !important; }' +
    '@media (prefers-reduced-motion: reduce) { #fiesta * { animation: none !important; } #fiesta .cruza { left: 30%; } #fiesta .cae { display: none; } }';

  function letras(t) { return window.Intl && Intl.Segmenter ? Array.from(new Intl.Segmenter('es', { granularity: 'grapheme' }).segment(t), function (x) { return x.segment; }) : Array.from(t); }
  function guirnalda() {
    var s = '<svg viewBox="0 0 360 30" height="30" preserveAspectRatio="none" style="top:0" aria-hidden="true"><path d="M0 4Q30 22 60 6T120 6T180 6T240 6T300 6T360 6" fill="none" stroke="#1d5b36" stroke-width="2.500"/>';
    for (var i = 0; i < 18; i++) s += '<ellipse class="luz" style="animation-delay:-' + (i % 5) * .3 + 's" cx="' + (10 + i * 20) + '" cy="' + (i % 3 === 1 ? 19 : 14) + '" rx="4" ry="6" fill="' + COLORES[i % 5] + '"/>';
    return s + '</svg>';
  }
  function paisajeNavidad() {   // luna, estrellas, nieve y arbolitos con luces
    var s = '<svg viewBox="0 0 360 172" height="172" preserveAspectRatio="xMidYMax slice" style="top:0" aria-hidden="true"><circle cx="318" cy="52" r="17" fill="#fff6d0"/>';
    [[30, 60], [84, 78], [150, 88], [214, 72], [270, 92], [340, 100]].forEach(function (e, i) { s += '<circle class="luz" style="animation-delay:-' + i * .4 + 's" cx="' + e[0] + '" cy="' + e[1] + '" r="1.800" fill="#fff"/>'; });
    s += '<path d="M0 140Q70 112 150 138T300 128T360 136V172H0z" fill="#c9dcf5"/>';
    [[52, 160, 1.15], [310, 162, 1.35]].forEach(function (a) {
      s += '<g transform="translate(' + a[0] + ' ' + a[1] + ') scale(' + a[2] + ')"><path d="M-4 0h8v-9h-8z" fill="#7a4a22"/><path d="M0-66L14-46H7L20-28H11L26-8H-26L-11-28H-20L-7-46H-14z" fill="#1f7a43"/><path d="M0-76l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="#ffd23f" class="luz"/>';
      [[-6, -48], [6, -42], [-10, -31], [2, -28], [12, -30], [-17, -12], [-5, -14], [8, -13], [18, -11]].forEach(function (l, i) { s += '<circle class="luz" style="animation-delay:-' + i * .23 + 's" cx="' + l[0] + '" cy="' + l[1] + '" r="2.600" fill="' + COLORES[i % 5] + '"/>'; });
      s += '</g>';
    });
    return s + '<path d="M0 158Q90 142 180 156T360 152V172H0z" fill="#fff"/></svg>';
  }
  function fuegos() {
    var s = '<svg viewBox="0 0 360 172" height="172" preserveAspectRatio="xMidYMid slice" style="top:0" aria-hidden="true">';
    [[60, 70, 30], [300, 62, 34], [180, 100, 26], [110, 118, 20], [250, 116, 22]].forEach(function (f, n) {
      s += '<g class="chispa" style="animation-delay:-' + n * .55 + 's" stroke="' + COLORES[n] + '" stroke-width="3" stroke-linecap="round">';
      for (var i = 0; i < 12; i++) { var a = i * Math.PI / 6, c = Math.cos(a), d = Math.sin(a); s += '<path d="M' + (f[0] + c * f[2] * .4).toFixed(1) + ' ' + (f[1] + d * f[2] * .4).toFixed(1) + 'L' + (f[0] + c * f[2]).toFixed(1) + ' ' + (f[1] + d * f[2]).toFixed(1) + '"/>'; }
      s += '</g>';
    });
    return s + '</svg>';
  }

  // La nieve cae siempre (es blanca y no tapa la planilla). Los papelitos, solo al entrar.
  var turno = 0;
  function llover(tipo, colores) {
    var mio = ++turno, c = document.getElementById('lluvia');
    if (c) c.remove();
    if (!tipo || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    c = document.createElement('canvas'); c.id = 'lluvia'; c.setAttribute('aria-hidden', 'true');
    document.body.append(c);
    var g = c.getContext('2d'), nieve = tipo === 'nieve', copos = [], antes = 0, inicio = performance.now();
    function medir() { c.width = innerWidth; c.height = innerHeight; }
    medir(); addEventListener('resize', medir);
    for (var i = 0; i < (nieve ? 45 : 60); i++) copos.push({ x: Math.random(), y: nieve ? Math.random() * c.height : -Math.random() * c.height, r: nieve ? 1.2 + Math.random() * 2.4 : 3 + Math.random() * 3, v: nieve ? 22 + Math.random() * 38 : 150 + Math.random() * 130, f: Math.random() * 6, k: colores[i % colores.length] });
    function pintar(t) {
      if (mio !== turno) return;
      if (!nieve && t - inicio > 6500) { c.remove(); return; }
      requestAnimationFrame(pintar);
      if (t - antes < 32) return;   // 30 cuadros por segundo alcanzan
      var paso = Math.min(t - antes, 100) / 1000; antes = t;
      g.clearRect(0, 0, c.width, c.height);
      copos.forEach(function (p) {
        p.y += p.v * paso;
        if (p.y > c.height + 8) { if (!nieve) return; p.y = -8; p.x = Math.random(); }
        var x = p.x * c.width + Math.sin(t / 900 + p.f) * 12;
        g.fillStyle = nieve ? 'rgba(255,255,255,.85)' : p.k;
        if (nieve) { g.beginPath(); g.arc(x, p.y, p.r, 0, 7); g.fill(); }
        else { g.save(); g.translate(x, p.y); g.rotate(t / 260 + p.f); g.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); g.restore(); }
      });
    }
    requestAnimationFrame(pintar);
  }

  var puesta = null;
  // Pone la decoración del día adentro de "lugar". Llamarla de nuevo no la reinicia si la fecha festiva es la misma.
  function poner(lugar, dia) {
    dia = (location.search.match(/[?&]dia=(\d{4}-\d\d-\d\d)/) || [])[1] || dia;
    var clave = temaDe(dia), t = TEMAS[clave];
    if (clave === puesta) return;
    puesta = clave;
    lugar.textContent = '';
    llover(t && t.papel, t && t.celeste ? CELESTE : COLORES);
    if (!t) return;
    if (!document.getElementById('estiloFiesta')) { var e = document.createElement('style'); e.id = 'estiloFiesta'; e.textContent = ESTILO; document.head.append(e); }
    var s = document.createElement('section'), titulo = document.createElement('h2');
    s.id = 'fiesta'; s.className = t.noche ? 'noche' : t.sobrio ? 'sobrio' : '';
    s.style.background = 'linear-gradient(' + t.cielo.join(',') + ')';
    s.innerHTML = (clave === 'navidad' ? paisajeNavidad() : '') + (t.fuegos ? fuegos() : '') + (t.guirnalda ? guirnalda() : '');
    titulo.textContent = t.titulo; s.append(titulo);
    function dibujo(texto, clase, dentro) { var x = document.createElement('i'); x.textContent = texto; x.className = clase; x.setAttribute('aria-hidden', 'true'); dentro.append(x); return x; }
    if (t.caen) for (var i = 0, l = letras(t.caen); i < 9; i++) {
      var x = dibujo(l[i % l.length], 'cae', s);
      x.style.left = 3 + i * 11 + '%'; x.style.animationDuration = 5 + i * 37 % 5 + 's'; x.style.animationDelay = -(i * 1.7) + 's';
    }
    if (t.cruza) dibujo(t.cruza, 'cruza', s).style.fontStyle = 'normal';
    var base = document.createElement('div'); base.className = 'base';
    letras(t.base).forEach(function (b, n) { dibujo(b, '', base).style.animationDelay = -n * .35 + 's'; });
    s.append(base);
    lugar.append(s);
  }
  return { poner: poner, temaDe: temaDe };
})();
