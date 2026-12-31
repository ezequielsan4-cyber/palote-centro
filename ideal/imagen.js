// Dibuja el pedido de un proveedor como una foto de planilla para mandar por WhatsApp: solo el título PALOTE CENTRO, los productos y las cantidades a pedir.
// imagenPedido({ filas: [[producto, cantidad]] }) → promesa con el JPG
window.imagenPedido = (function () {
  var LETRA = 'Roboto, "Segoe UI", Arial, sans-serif', ANCHO = 1080, X = 40;
  var COLS = [['PRODUCTO', 640, 'left'], ['CANTIDAD', 360, 'center']];

  return function (d) {
    var FILA = 58, ARRIBA = 130, CAB = 60, alto = ARRIBA + CAB + d.filas.length * FILA + 40, c = document.createElement('canvas'), g = c.getContext('2d'), y, x;
    c.width = ANCHO; c.height = alto;
    function texto(t, x, y, tam, color, peso, ancho, alin) {
      t = String(t); g.textAlign = alin || 'center';
      do { g.font = (peso || 700) + ' ' + tam + 'px ' + LETRA; tam--; } while (ancho && tam > 13 && g.measureText(t).width > ancho);
      g.fillStyle = color; g.fillText(t, x, y);
    }
    function caja(x, y, an, al, color) { g.fillStyle = color; g.fillRect(x, y, an, al); }
    g.textBaseline = 'middle';
    caja(0, 0, ANCHO, alto, '#fff');
    texto('PALOTE CENTRO', ANCHO / 2, 68, 56, '#5c0a2e', 800);

    var anchoT = COLS.reduce(function (s, k) { return s + k[1]; }, 0);
    y = ARRIBA; x = X;
    caja(X, y, anchoT, CAB, '#1e7145');
    COLS.forEach(function (k) { texto(k[0], x + k[1] / 2, y + CAB / 2 + 1, 24, '#fff', 700, k[1] - 10); x += k[1]; });
    y += CAB;
    d.filas.forEach(function (f, n) {
      caja(X, y, anchoT, FILA, n % 2 ? '#f3f6f4' : '#fff');
      x = X;
      COLS.forEach(function (k, j) {
        texto(f[j], k[2] === 'left' ? x + 16 : x + k[1] / 2, y + FILA / 2 + 1, 24, j ? '#5c0a2e' : '#1b2430', 700, k[1] - 30, k[2]);
        x += k[1];
      });
      y += FILA;
    });
    // Líneas de la grilla, como en Sheets
    g.strokeStyle = '#b7c2bb'; g.lineWidth = 1.5;
    g.strokeRect(X, ARRIBA, anchoT, y - ARRIBA);
    for (var ly = ARRIBA + CAB; ly < y; ly += FILA) { g.beginPath(); g.moveTo(X, ly); g.lineTo(X + anchoT, ly); g.stroke(); }
    g.beginPath(); g.moveTo(X + COLS[0][1], ARRIBA); g.lineTo(X + COLS[0][1], y); g.stroke();

    return new Promise(function (bien) { c.toBlob(bien, 'image/jpeg', .92); });
  };
})();
