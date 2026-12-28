// Dibuja una planilla de horarios como foto, con el formato de la que se imprime. La usan "Ver foto completa" y "Compartir por WhatsApp".
window.imagenPlanilla = (function () {
  var DIAS = ['LUNES', 'MARTES', 'MIÉRCOLES', 'JUEVES', 'VIERNES', 'SÁBADO', 'DOMINGO'], LETRA = 'Roboto, "Segoe UI", Arial, sans-serif';
  // título, renglón de los días, segunda fila, texto del título
  var COLORES = { 'MAÑANA': ['#f7b500', '#fbd05f', '#fff6df', '#2e2000'], 'TARDE': ['#f26a12', '#f9a56d', '#fdece3', '#2b0d00'], 'NOCHE': ['#16315a', '#3d5680', '#e9ecf4', '#fff'], 'REFUERZO': ['#07645c', '#2c867d', '#fff', '#fff'] };
  var ANCHO = 1080, X = 24, NOMBRE = 156, COL = (ANCHO - 2 * X - NOMBRE) / 7;

  function logo() {
    return new Promise(function (bien) {
      var i = new Image();
      i.onload = function () {
        var c = document.createElement('canvas'), g = c.getContext('2d');
        c.width = c.height = 220;
        g.drawImage(i, 0, 0, 220, 220);
        g.globalCompositeOperation = 'source-in'; g.fillStyle = '#5c0a2e'; g.fillRect(0, 0, 220, 220);
        bien(c);
      };
      i.onerror = function () { bien(null); };
      i.src = '/palote-centro/logo.png';
    });
  }
  function corta(d) { return d.slice(8) + '/' + d.slice(5, 7); }

  // Devuelve una promesa con el JPG. mio: nombre en mayúsculas para marcar en amarillo (o vacío)
  return function (p, mio) {
    var H = window.Horarios;
    return logo().then(function (marca) {
      var c = document.createElement('canvas'), g = c.getContext('2d'), y = 0;
      function texto(t, x, y, tam, color, peso, ancho) {
        do { g.font = (peso || 700) + ' ' + tam + 'px ' + LETRA; tam--; } while (ancho && tam > 12 && g.measureText(t).width > ancho);
        g.fillStyle = color; g.fillText(t, x, y);
      }
      function caja(x, y, an, al, color) { g.fillStyle = color; g.fillRect(x, y, an, al); }
      c.width = ANCHO; c.height = 1700;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      caja(0, 0, ANCHO, c.height, '#fff');
      if (marca) g.drawImage(marca, ANCHO / 2 - 110, 10);
      texto('SUCURSAL CENTRO', ANCHO / 2, 252, 26, '#1b2440');
      texto('PLANILLA DE HORARIOS DEL PERSONAL', ANCHO / 2, 300, 38, '#111');
      caja(ANCHO / 2 - 230, 330, 460, 50, '#16315a');
      texto('HORARIO DEL ' + corta(p.desde) + ' AL ' + corta(p.hasta), ANCHO / 2, 356, 28, '#fff');
      y = 412;
      ['MAÑANA', 'TARDE', 'NOCHE', 'REFUERZO'].forEach(function (clave) {
        var T = H.TURNOS[clave], k = COLORES[clave], filas = p.filas.filter(function (f) { return f[0] === clave; }), alto = 54 + 48 + filas.length * 60;
        caja(X, y, ANCHO - 2 * X, alto, '#c9ced8');
        caja(X, y, ANCHO - 2 * X, 54, k[0]);
        texto(T ? T.nombre.toUpperCase() + ' (' + T.horas.replace(' a ', ':00 A ') + ':00 HS)' : 'REFUERZO', ANCHO / 2, y + 28, 30, k[3]);
        y += 54;
        caja(X, y, ANCHO - 2 * X, 47, k[1]);
        DIAS.forEach(function (d, n) { texto(d, X + NOMBRE + COL * (n + .5), y + 24, 20, k[3]); });
        y += 48;
        filas.forEach(function (f, n) {
          var fondo = n ? k[2] : '#fff', quien = T ? H.titular(f) : f[1];
          caja(X + 1, y, NOMBRE - 2, 59, fondo);
          texto(f[1], X + NOMBRE / 2, y + 30, 21, '#1b2440', 700, NOMBRE - 12);
          f.slice(2).forEach(function (v, d) {
            var libre = v === 'FRANCO', suyo = mio && (libre || !T ? quien : v) === mio, x = X + NOMBRE + COL * d;
            caja(x, y, COL - 1, 59, libre ? '#37b15c' : suyo ? '#ffe600' : fondo);
            if (suyo) { g.strokeStyle = '#5c0a2e'; g.lineWidth = 4; g.strokeRect(x + 2, y + 2, COL - 5, 55); }
            texto(T || libre ? v : H.TURNOS[v].horas.toUpperCase(), x + COL / 2, y + 30, 21, libre ? '#04220e' : '#1b2440', libre || suyo ? 700 : 500, COL - 12);
          });
          y += 60;
        });
        y += 28;
      });
      H.especiales(p.desde, p.hasta).forEach(function (e) {
        caja(X, y - 14, ANCHO - 2 * X, 44, '#ffd23f');
        texto(DIAS[H.semana(e.dia)] + ' ' + corta(e.dia) + ': ' + e.nota, ANCHO / 2, y + 9, 24, '#3d2a00', 700, ANCHO - 2 * X - 20);
        y += 52;
      });
      texto('Asegúrese de respetar los horarios asignados. Ante cualquier eventualidad, avisar con anticipación.', ANCHO / 2, y + 22, 20, '#4a5268', 400);
      var final = document.createElement('canvas');   // recortada al alto justo
      final.width = ANCHO; final.height = y + 56;
      final.getContext('2d').drawImage(c, 0, 0);
      return new Promise(function (bien) { final.toBlob(bien, 'image/jpeg', .92); });
    });
  };
})();
