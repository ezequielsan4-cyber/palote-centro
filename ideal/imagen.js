// Dibuja el pedido ideal de un proveedor como una foto de planilla (título PALOTE CENTRO), para mandar por WhatsApp.
// imagenPedido({ proveedor, fecha, dias, mas, filas: [[producto, hay, vende, viene, pedir, unidades, costo]], total }) → promesa con el JPG
window.imagenPedido = (function () {
  var LETRA = 'Roboto, "Segoe UI", Arial, sans-serif', ANCHO = 1240, X = 24;
  // Columnas: título, ancho, alineación
  var COLS = [['PRODUCTO', 400, 'left'], ['HAY', 110, 'center'], ['VENDE', 130, 'center'], ['VIENE POR', 150, 'center'], ['PEDIR', 170, 'center'], ['UNIDADES', 120, 'center'], ['COSTO', 112, 'right']];

  function logo() {
    return new Promise(function (bien) {
      var i = new Image();
      i.onload = function () { bien(i); };
      i.onerror = function () { bien(null); };
      i.src = '/palote-centro/logo.png';
    });
  }

  return function (d) {
    return logo().then(function (marca) {
      var FILA = 52, alto = 250 + 56 + d.filas.length * FILA + 150, c = document.createElement('canvas'), g = c.getContext('2d'), y;
      c.width = ANCHO; c.height = alto;
      function texto(t, x, y, tam, color, peso, ancho, alin) {
        t = String(t); g.textAlign = alin || 'center';
        do { g.font = (peso || 700) + ' ' + tam + 'px ' + LETRA; tam--; } while (ancho && tam > 13 && g.measureText(t).width > ancho);
        g.fillStyle = color; g.fillText(t, x, y);
      }
      function caja(x, y, an, al, color) { g.fillStyle = color; g.fillRect(x, y, an, al); }
      g.textBaseline = 'middle';
      caja(0, 0, ANCHO, alto, '#fff');

      // Encabezado
      if (marca) g.drawImage(marca, X + 6, 18, 120, 120);
      texto('PALOTE CENTRO', ANCHO / 2, 62, 52, '#5c0a2e', 800);
      texto('PEDIDO IDEAL · ' + d.proveedor.toUpperCase(), ANCHO / 2, 118, 34, '#111', 700, ANCHO - 320);
      caja(ANCHO / 2 - 330, 150, 660, 46, '#5c0a2e');
      texto(d.fecha + ' · Llega cada ' + d.dias + (d.dias === 1 ? ' día' : ' días') + (d.mas ? ' · +20%' : ''), ANCHO / 2, 174, 24, '#fff', 700, 640);
      texto(d.filas.length + (d.filas.length === 1 ? ' producto para pedir' : ' productos para pedir'), ANCHO / 2, 222, 22, '#4a3540', 500);

      // Planilla
      y = 250;
      var x = X, anchoT = COLS.reduce(function (s, k) { return s + k[1]; }, 0);
      caja(X, y, anchoT, 56, '#1e7145');
      COLS.forEach(function (k) { texto(k[0], x + k[1] / 2, y + 29, 20, '#fff', 700, k[1] - 10); x += k[1]; });
      y += 56;
      d.filas.forEach(function (f, n) {
        caja(X, y, anchoT, FILA, n % 2 ? '#f3f6f4' : '#fff');
        x = X;
        COLS.forEach(function (k, j) {
          var v = f[j], px = k[2] === 'left' ? x + 12 : k[2] === 'right' ? x + k[1] - 12 : x + k[1] / 2;
          texto(v, px, y + FILA / 2 + 1, j === 0 ? 21 : 22, j === 4 ? '#5c0a2e' : '#1b2430', j === 0 || j === 4 ? 700 : 500, k[1] - 22, k[2]);
          x += k[1];
        });
        y += FILA;
      });
      // Líneas de la grilla, como en Sheets
      g.strokeStyle = '#b7c2bb'; g.lineWidth = 1.5;
      g.strokeRect(X, 250, anchoT, y - 250);
      for (var ly = 306; ly < y; ly += FILA) { g.beginPath(); g.moveTo(X, ly); g.lineTo(X + anchoT, ly); g.stroke(); }
      x = X; COLS.slice(0, -1).forEach(function (k) { x += k[1]; g.beginPath(); g.moveTo(x, 250); g.lineTo(x, y); g.stroke(); });

      // Total
      y += 18;
      caja(X, y, anchoT, 56, '#fbeef2');
      texto(d.total || 'Sin costo cargado en XRP', X + anchoT - 16, y + 28, 24, '#5c0a2e', 700, anchoT - 32, 'right');
      y += 74;
      texto('Hay = stock de XRP o lo contado · Vende = promedio por día · Costo al último costo de XRP, sin IVA', ANCHO / 2, y, 17, '#6b4a58', 400, ANCHO - 2 * X);
      y += 34;

      var final = document.createElement('canvas');   // recortada al alto justo
      final.width = ANCHO; final.height = y;
      final.getContext('2d').drawImage(c, 0, 0);
      return new Promise(function (bien) { final.toBlob(bien, 'image/jpeg', .92); });
    });
  };
})();
