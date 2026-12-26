// Logo de Palote que se desarma y se vuelve a armar. Se usa poniendo <img class="logoAnimado" src="/palote-centro/logo.png"> y cargando este archivo.
// Cada pieza es un recorte del mismo logo.png. Sin animación (o si el celular las tiene apagadas) queda el logo entero.
// Con la clase "quieto" en <body> el logo queda armado y sin moverse.
(function () {
  // Recortes sobre el logo de 400 x 400: x, y, ancho, alto y contorno. Primero P a l o t e, después el carrito, las líneas y MINIMARKET
  var PIEZAS = [
    [0,168,119,185,'89,0 73,0 65,2 49,9 40,16 32,18 28,26 12,42 0,62 0,72 7,78 15,76 23,64 21,105 11,100 4,105 3,113 12,123 20,127 22,173 25,181 30,184 38,183 43,176 44,130 58,127 80,114 98,95 112,69 118,43 117,27 111,14 104,7'],
    [110,217,70,85,'32,2 18,10 9,20 0,41 0,66 7,76 17,78 25,74 39,58 46,74 53,81 59,84 64,84 68,81 69,74 64,68 60,47 60,29 54,21 59,15 59,9 55,3 49,0'],
    [177,150,76,192,'19,0 13,5 10,11 3,56 0,98 0,132 2,150 8,169 13,178 27,190 41,191 53,185 63,172 72,149 75,134 71,131 62,132 56,152 49,166 44,171 35,171 29,160 25,146 23,122 25,69 34,10 28,1'],
    [238,203,52,84,'30,0 17,0 6,7 0,19 4,20 4,30 0,31 3,38 3,71 1,79 11,79 12,81 15,80 22,83 27,82 39,73 46,61 51,42 49,21 43,9 38,4'],
    [251,141,143,172,'138,8 131,6 112,9 73,19 73,9 71,5 65,0 59,0 55,2 51,8 50,26 15,38 2,46 0,56 4,62 16,63 49,46 44,161 51,170 59,171 67,163 73,36 102,28 134,23 138,21 142,15'],
    [331,189,70,80,'38,0 30,0 16,10 8,21 1,39 0,53 5,69 11,75 21,79 30,78 38,74 48,64 54,55 61,38 69,27 69,22 67,20 59,20 39,53 31,60 24,60 22,49 30,46 37,40 43,32 49,18 46,6'],
    [111,0,147,98,'2,47 0,61 4,66 11,67 16,64 20,48 27,35 41,22 51,17 64,14 88,16 100,21 108,27 116,36 122,47 125,58 125,71 121,72 118,76 122,94 129,97 143,92 146,88 142,82 142,53 133,31 119,14 108,6 95,0 47,0 36,5 27,11 14,24'],
    [168,16,47,43,'2,4 0,10 3,33 9,41 15,42 38,39 45,34 46,28 44,24 39,21 20,23 18,6 14,1 7,0'],
    [113,53,116,89,'111,76 111,69 107,64 112,61 114,54 111,49 104,46 109,36 115,9 107,0 48,6 42,8 38,12 36,18 30,16 7,19 0,25 1,33 6,37 27,35 44,67 49,71 54,71 51,78 53,83 59,88 66,88 72,83 74,76 70,69 72,68 92,66 89,74 91,78 99,84 106,82'],
    [61,97,55,58,'51,0 43,0 17,25 0,50 3,57 10,57 28,31 44,15 53,9 54,4'],
    [276,81,60,51,'1,4 0,8 4,13 25,25 38,36 49,49 54,50 58,47 59,42 56,37 36,18 8,0'],
    [71,321,30,31,'3,0 0,4 0,8 4,14 19,30 26,30 29,26 28,21 9,0'],
    [336,288,27,37,'21,0 16,1 13,4 0,29 6,36 13,32 26,6'],
    [102,353,19,18,'7,0 1,5 0,10 3,15 12,17 17,13 18,6 14,1'],
    [119,361,29,28,'9,0 6,2 0,17 2,20 18,27 22,24 28,10 26,7 22,5 17,6 15,2'],
    [145,372,17,23,'11,0 4,3 0,13 1,19 5,22 11,19 16,6'],
    [160,376,24,25,'5,1 0,15 1,20 6,23 10,22 12,24 18,24 21,20 23,11 22,5 17,2 13,3 8,0'],
    [184,381,15,20,'6,0 1,6 0,17 1,19 12,19 14,4 12,1'],
    [200,381,26,20,'23,2 20,0 16,0 13,3 9,1 2,2 0,5 1,19 24,19 25,11'],
    [229,377,22,24,'9,0 3,2 1,5 0,20 2,23 8,23 11,20 17,21 21,17 15,5'],
    [249,370,23,25,'13,0 6,1 0,6 5,21 9,24 19,20 22,16 19,11 19,5'],
    [268,358,26,27,'14,0 9,2 8,5 4,5 0,10 7,24 10,26 23,20 25,17 24,13 18,10 18,4'],
    [287,347,24,25,'10,0 5,3 0,10 8,22 13,24 20,20 23,14 18,10 16,4'],
    [302,334,23,24,'11,0 1,8 0,12 5,17 9,16 16,23 21,19 22,15 17,10 17,3'],
    [322,325,19,19,'7,0 2,3 0,10 4,16 10,18 17,13 18,6 14,1']
  ];
  var CSS =
    '.lpArmado{position:relative;aspect-ratio:1;pointer-events:none}.lpArmado i{position:absolute;display:block;background-repeat:no-repeat}' +
    '@media (prefers-reduced-motion:no-preference){body:not(.quieto) .lpArmado i{animation:lpDesarma 8s calc(var(--n)*45ms - 7.1s) infinite both}}' +
    '@keyframes lpDesarma{' +
    '0%{transform:translate(var(--x),var(--y)) rotate(var(--r)) scale(.8);animation-timing-function:cubic-bezier(.2,.9,.3,1.25)}' +
    '11%,76%{transform:none;animation-timing-function:ease-in-out}' +
    '78%{transform:rotate(-5deg)}80%{transform:rotate(5deg)}82%{transform:none;animation-timing-function:cubic-bezier(.5,0,.6,1)}' +
    '91%,100%{transform:translate(var(--x),var(--y)) rotate(var(--r)) scale(.8)}}';

  function armar(img) {
    var caja = document.createElement('div');
    caja.className = img.className + ' lpArmado';
    caja.setAttribute('role', 'img');
    caja.setAttribute('aria-label', img.alt);
    PIEZAS.forEach(function (p, n) {
      var i = document.createElement('i'), s = i.style, dx = p[0] + p[2] / 2 - 200, dy = p[1] + p[3] / 2 - 200;
      s.left = p[0] / 4 + '%'; s.top = p[1] / 4 + '%'; s.width = p[2] / 4 + '%'; s.height = p[3] / 4 + '%';
      s.backgroundImage = 'url("' + img.src + '")';
      s.backgroundSize = 40000 / p[2] + '% ' + 40000 / p[3] + '%';
      s.backgroundPosition = 100 * p[0] / (400 - p[2]) + '% ' + 100 * p[1] / (400 - p[3]) + '%';
      s.clipPath = 'polygon(' + p[4].split(' ').map(function (q) { q = q.split(','); return 100 * q[0] / p[2] + '% ' + 100 * q[1] / p[3] + '%'; }).join() + ')';
      // Las letras grandes se abren para los costados, la flecha y las agujas dan una vuelta, el carrito se va y lo demás se dispersa
      var mov = n < 6 ? [dx * 0.42, n % 2 ? 22 : -18, (n % 2 ? 1 : -1) * (40 + n * 12)] : n < 8 ? [0, 0, 360] : n === 8 ? [-85, 8, -20] : [dx * 0.3, -Math.abs(dy) * 0.06, n % 2 ? 120 : -120];
      s.setProperty('--x', Math.round(mov[0]) + 'px');
      s.setProperty('--y', Math.round(mov[1]) + 'px');
      s.setProperty('--r', mov[2] + 'deg');
      s.setProperty('--n', n < 6 ? n : n % 7);
      caja.appendChild(i);
    });
    img.replaceWith(caja);
  }

  function empezar() {
    var estilo = document.createElement('style');
    estilo.textContent = CSS;
    document.head.appendChild(estilo);
    document.querySelectorAll('img.logoAnimado').forEach(function (img) {
      // Espera a tener el dibujo, así nunca queda un hueco
      if (img.complete && img.naturalWidth) armar(img); else img.addEventListener('load', function () { armar(img); });
    });
  }
  if (document.readyState !== 'loading') empezar(); else document.addEventListener('DOMContentLoaded', empezar);
})();
