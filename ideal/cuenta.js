// La cuenta del Pedido ideal, aparte de la pantalla para poder probarla sola.
(function (yo) {
  // Lo que usan los fiambreros (pantalla Insumos) con su código de XRP. solo: no se vende suelto, así que lo que queda sale de esa cuenta y no de XRP
  var INSUMOS = {
    'Bandeja 615 (larga)': [3598, true], 'Bandeja 618 (corta)': [8142, true], 'Pan francés': [9774, true], 'Pan pebete': [3614, true], 'Pan de miga blanco': [3617, true], 'Pan de miga negro': [3618, true],
    'Pan de pancho queso': [3878, false], 'Pan chip queso': [3457, false], 'Pan baguette con semillas': [3456, false],
    Paleta: [10289, true], 'Salame milán': [9541, true], 'Queso danbo': [6880, false], 'Salame crespón': [3335, false], Mortadela: [6453, false], Bondiola: [3325, false]
  };
  var MUCHO = 45;   // días: un bulto que dura más que esto no se redondea

  // d = verIdeal; insumos = verInsumos o null si no se pudo leer
  function preparar(d, insumos) {
    var usa = {};
    if (insumos) (insumos.insumos || []).concat(insumos.fiambre || []).forEach(function (x) { var c = INSUMOS[x.nombre]; if (c) usa[c[0]] = { porDia: x.promedio || 0, queda: x.queda, solo: c[1], bulto: x.paquete, kg: x.kg }; });
    return { provs: d.provs.map(function (p) {
      return { nombre: p.nombre, dias: p.dias, puesto: p.puesto, mas: p.mas, llego: p.llego, items: p.items.map(function (r) {
        var i = { cod: r[0], nombre: r[1], hay: r[2] < 0 && r[3] ? r[3] : redondo(r[2] + r[3]), llego: r[3], porDia: r[4], kg: !!r[5], bulto: r[6], costo: r[7] }, u = usa[i.cod];
        if (u) {
          i.uso = true; i.kg = !!u.kg; i.porDia += u.porDia;
          if (u.solo) { i.porDia = u.porDia; if (u.queda !== null && u.queda !== undefined) { i.hay = u.queda; i.llego = 0; } }   // esa cuenta ya tiene lo que llegó por boleta
          if (u.bulto > 1) i.bulto = u.bulto;
        }
        return i;
      }).filter(function (i) { return i.porDia > 0; }) };
    }).filter(function (p) { return p.items.length; }).sort(function (a, b) { return !a.nombre - !b.nombre || (a.nombre < b.nombre ? -1 : 1); }) };
  }

  function redondo(n) { return Math.round(n * 1000) / 1000; }

  // Cuánto pedir para que alcance hasta la próxima entrega. suelto: el bulto dura demasiado y no se redondeó
  function pedir(i, dias, mas) {
    var hay = Math.max(0, i.hay), falta = i.porDia * dias * (mas ? 1.2 : 1) - hay, n, b;
    if (!(falta > 0.001) || (hay > 0 && falta < (i.kg ? 0.25 : 0.5))) return { n: 0 };
    n = i.kg ? Math.ceil(falta * 2 - 1e-6) / 2 : Math.ceil(falta - 1e-6);
    if (!(i.bulto > 1)) return { n: n };
    b = Math.ceil(n / i.bulto - 1e-9) * i.bulto;
    return b > n && b / i.porDia > MUCHO ? { n: n, suelto: true } : { n: b };
  }
  yo.PedidoIdeal = { preparar: preparar, pedir: pedir };
})(typeof window === 'undefined' ? module.exports : window);
