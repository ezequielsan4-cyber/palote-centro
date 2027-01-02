// Dibuja el informe de heladeras para el técnico (datos de informeHeladeras en Temperaturas.gs de Vencimientos).
// imagenTecnico(d) → promesa con el JPG. Solo temperaturas: sin nombres del equipo ni tareas.
window.imagenTecnico = (function () {
  var LETRA = 'Roboto, "Segoe UI", Arial, sans-serif', AN = 1080, M = 32, TOPE = 9000;
  var C = { tinta: '#1f1a1c', suave: '#6b5f64', linea: '#e6dfe2', fondo: '#ffffff', cab: '#1a3f6b', banda: '#e4f2e8', mal: '#c0281c', malF: '#ffe6e2', aviso: '#9a5b00', avisoF: '#fff1d6', ok: '#0e7a45', okF: '#dff5e8', gris: '#efeaec' };
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  function g(n) { return n === null || n === undefined ? '—' : (Math.round(n * 10) / 10).toFixed(1).replace('.', ',').replace('-', '−') + '°'; }
  function dm(f) { return f.slice(8, 10) + '/' + f.slice(5, 7); }
  function dma(f) { return dm(f) + '/' + f.slice(0, 4); }
  function cuando(t) { return dm(t) + ' ' + t.slice(11, 16); }
  function largo(f) { return new Date(f + 'T12:00:00Z').toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).replace(',', ''); }
  function duracion(m) { if (m < 60) return m + ' min'; var h = Math.floor(m / 60), r = m % 60; return h + ' h' + (r ? ' ' + r + ' min' : ''); }
  function plural(n, uno, varios) { return n + ' ' + (n === 1 ? uno : varios); }

  function titulo(d) {
    if (d.periodo === 'DIA') return 'Informe diario · ' + largo(d.desde);
    if (d.periodo === 'SEMANA') return 'Informe semanal · del ' + dma(d.desde) + ' al ' + dma(d.hasta);
    var mes = MESES[+d.desde.slice(5, 7) - 1] + ' ' + d.desde.slice(0, 4);
    return 'Informe mensual · ' + mes.charAt(0).toUpperCase() + mes.slice(1) + (d.hasta === d.hoy ? ' (hasta el ' + dm(d.hasta) + ')' : '');
  }
  function estado(u) {
    if (!u.lecturas && !u.dudosas.length) return ['Sin lecturas', C.gris, C.suave];
    if (u.fuera) return [u.rota ? 'Siempre fuera de lo normal' : plural(u.veces.length, 'vez fuera de lo normal', 'veces fuera de lo normal'), C.malF, C.mal];
    if (u.dudosas.length) return ['Lecturas a confirmar', C.avisoF, C.aviso];
    return ['Dentro de lo normal', C.okF, C.ok];
  }

  return function (d) {
    var c = document.createElement('canvas'); c.width = AN; c.height = TOPE;
    var x = c.getContext('2d'), y = 0;
    function letra(peso, tam) { x.font = (peso || 400) + ' ' + tam + 'px ' + LETRA; }
    function texto(t, px, py, peso, tam, color, ancho) {
      letra(peso, tam); x.fillStyle = color || C.tinta;
      var palabras = String(t).split(' '), renglon = '', alto = Math.round(tam * 1.32), n = 0;
      palabras.forEach(function (p) {
        var prueba = renglon ? renglon + ' ' + p : p;
        if (ancho && x.measureText(prueba).width > ancho && renglon) { x.fillText(renglon, px, py + n * alto); n++; renglon = p; } else renglon = prueba;
      });
      if (renglon) { x.fillText(renglon, px, py + n * alto); n++; }
      return n * alto;
    }
    function etiqueta(t, px, py, fondo, color) { letra(700, 24); var an = x.measureText(t).width + 28; x.fillStyle = fondo; redondo(px - an, py - 30, an, 42, 21); x.fill(); x.fillStyle = color; x.fillText(t, px - an + 14, py); return an; }
    function redondo(a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }

    x.fillStyle = C.fondo; x.fillRect(0, 0, AN, TOPE);
    x.textBaseline = 'alphabetic';
    // Cabecera
    x.fillStyle = C.cab; x.fillRect(0, 0, AN, 150);
    texto('Palote Centro · Temperaturas de heladeras', M, 62, 700, 40, '#fff');
    texto(titulo(d), M, 112, 400, 29, '#dbe8f7', AN - 2 * M);
    y = 196;
    y += texto('Armado el ' + dma(d.hoy) + ' a las ' + d.hora + '. Son las lecturas de las fotos de los termómetros que sacan en cada turno.', M, y, 400, 24, C.suave, AN - 2 * M);
    if (d.primera && d.desde < d.primera) y += texto('Hay lecturas desde el ' + dma(d.primera) + ': antes de esa fecha no hay datos.', M, y + 4, 700, 24, C.aviso, AN - 2 * M) + 4;
    var malas = d.unidades.filter(function (u) { return u.fuera; }).length, dudas = d.unidades.reduce(function (s, u) { return s + u.dudosas.length; }, 0);
    y += 14;
    y += texto((malas ? plural(malas, 'equipo tuvo', 'equipos tuvieron') + ' lecturas fuera de lo normal' : 'Todos los equipos estuvieron dentro de lo normal') + (dudas ? ' · ' + plural(dudas, 'lectura a confirmar', 'lecturas a confirmar') : '') + '.', M, y + 10, 700, 28, malas ? C.mal : C.ok, AN - 2 * M) + 18;

    d.unidades.forEach(function (u) {
      var y0 = y, e = estado(u), A = AN - 2 * M - 40, L = M + 20;
      y += 20;
      // título y estado
      texto(u.nombre, L, y + 34, 700, 32);
      etiqueta(e[0], AN - M - 20, y + 34, e[1], e[2]);
      y += 46;
      y += texto('Normal: ' + g(u.min) + ' a ' + g(u.max) + (u.rota ? ' · En la app está anotada como rota' : ''), L, y + 26, 400, 24, C.suave, A) + 8;
      // números
      var cols = [['Mínima', g(u.minT)], ['Promedio', g(u.prom)], ['Máxima', g(u.maxT)], ['Lecturas', String(u.lecturas)]], w = A / 4;
      cols.forEach(function (k, i) {
        texto(k[0], L + i * w, y + 26, 400, 22, C.suave);
        var fuera = i < 3 && u.lecturas && (i === 0 ? u.minT < u.min : i === 2 ? u.maxT > u.max : u.prom < u.min || u.prom > u.max);
        texto(k[1], L + i * w, y + 66, 700, 36, fuera ? C.mal : C.tinta);
      });
      y += 86;
      if (u.ultima) {
        var tu = 'Última lectura: ' + cuando(u.ultima.t) + ', ' + g(u.ultima.grados) + (u.ultima.duda ? ' (a confirmar)' : u.ultima.fuera ? ' · fuera de lo normal' : ' · normal');
        y += texto(tu, L, y + 26, 700, 24, u.ultima.fuera && !u.ultima.duda ? C.mal : C.tinta, A) + 6;
      }
      // veces fuera de lo normal
      if (u.fuera) {
        if (u.rota && u.fuera === u.lecturas) y += texto('Estuvo fuera de lo normal en las ' + u.lecturas + ' lecturas del período.', L, y + 26, 400, 24, C.tinta, A) + 6;
        else {
          y += texto('Cuándo estuvo fuera de lo normal', L, y + 28, 700, 24, C.tinta, A) + 4;
          u.veces.slice(0, 10).forEach(function (v) {
            var t = '• ' + cuando(v.desde) + ': llegó a ' + g(v.peor) + (v.lecturas > 1 ? ' (' + v.lecturas + ' lecturas seguidas)' : '') + '. ';
            t += v.volvio ? 'Volvió a ' + g(v.volvioA) + ' el ' + cuando(v.volvio) + ' (' + duracion(v.minutos) + ' después).' : 'Todavía no hay una lectura que muestre que volvió a lo normal.';
            y += texto(t, L, y + 26, 400, 23, C.tinta, A) + 2;
          });
          if (u.veces.length > 10) y += texto('y ' + (u.veces.length - 10) + ' veces más.', L, y + 26, 400, 23, C.suave, A);
        }
      }
      if (u.dudosas.length) {
        y += 6;
        u.dudosas.slice(0, 6).forEach(function (f) { y += texto('• A confirmar: ' + cuando(f.t) + ', ' + g(f.grados) + ' (' + String(f.porque).replace(/(-?\d+(\.\d)?)°/, function (m, n) { return g(+n); }) + '). No entra en los números.', L, y + 26, 400, 23, C.aviso, A) + 2; });
      }
      if (u.sinLecturas.length) y += texto('Sin lecturas: ' + u.sinLecturas.map(dm).join(', ') + '.', L, y + 30, 400, 23, C.suave, A) + 6;
      // tendencia: una barra por día del mínimo al máximo, con el promedio, sobre la franja normal
      if (d.periodo !== 'DIA') {
        var dias = u.dias, n = dias.length, alto = 150, top = y + 26, conDatos = dias.filter(function (z) { return z.n; });
        if (conDatos.length) {
          var lo = Math.min(u.min, Math.min.apply(null, conDatos.map(function (z) { return z.min; }))), hi = Math.max(u.max, Math.max.apply(null, conDatos.map(function (z) { return z.max; })));
          lo -= 1; hi += 1;
          var Y = function (v) { return top + alto - (v - lo) / (hi - lo) * alto; }, paso = A / n;
          x.fillStyle = C.banda; x.fillRect(L, Y(u.max), A, Y(u.min) - Y(u.max));
          dias.forEach(function (z, i) {
            var cx = L + paso * (i + .5);
            if (z.n) {
              x.strokeStyle = z.fuera ? C.mal : C.cab; x.lineWidth = Math.max(4, Math.min(14, paso * .35)); x.lineCap = 'round';
              var y1 = Y(z.max), y2 = Y(z.min); if (y2 - y1 < 12) { var mm = (y1 + y2) / 2; y1 = mm - 6; y2 = mm + 6; }
              x.beginPath(); x.moveTo(cx, y1); x.lineTo(cx, y2); x.stroke();
              x.fillStyle = '#fff'; x.beginPath(); x.arc(cx, Y(z.prom), Math.max(2.5, Math.min(4.5, paso * .12)), 0, 7); x.fill();
            } else if (!z.antes) { letra(400, 18); x.fillStyle = z.dudas ? C.aviso : C.suave; x.textAlign = 'center'; x.fillText(z.dudas ? 'a conf.' : 's/d', cx, top + alto - 4); x.textAlign = 'left'; }
            if (n <= 10 || i % Math.ceil(n / 10) === 0 || i === n - 1) { letra(400, 18); x.fillStyle = C.suave; x.textAlign = 'center'; x.fillText(dm(z.d), cx, top + alto + 24); x.textAlign = 'left'; }
          });
          y = top + alto + 34;
          var t = u.tendencia;
          if (t !== null && t !== undefined) y += texto('Tendencia: ' + (Math.abs(t) < .5 ? 'el promedio se mantuvo parejo' : 'el promedio ' + (t > 0 ? 'subió ' : 'bajó ') + g(Math.abs(t)).replace('°', '') + '° de la primera a la segunda mitad del período') + '.', L, y + 22, 400, 22, C.suave, A) + 4;
        }
      }
      y += 20;
      x.strokeStyle = C.linea; x.lineWidth = 2; redondo(M, y0, AN - 2 * M, y - y0, 18); x.stroke();
      y += 18;
    });
    y += texto((d.periodo !== 'DIA' ? 'La franja verde es lo normal de cada equipo. Las barras van de la mínima a la máxima de cada día; el punto blanco es el promedio. "s/d" es un día sin lecturas y "a conf." un día con lecturas a confirmar. ' : '') + 'Las lecturas a confirmar no se usan en mínimas, máximas ni promedios.', M, y + 20, 400, 21, C.suave, AN - 2 * M) + 30;
    var fin = document.createElement('canvas'); fin.width = AN; fin.height = Math.min(y, TOPE);
    fin.getContext('2d').drawImage(c, 0, 0);
    return new Promise(function (bien) { fin.toBlob(bien, 'image/jpeg', .92); });
  };
})();
