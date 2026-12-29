// La cuenta del Pedido ideal, aparte de la pantalla para poder probarla sola.
(function (yo) {
  // Lo que usan los fiambreros (pantalla Insumos) con su código de XRP. solo: no se vende suelto, así que lo que queda sale de esa cuenta y no de XRP
  var INSUMOS = {
    'Bandeja 615 (larga)': [3598, true], 'Bandeja 618 (corta)': [8142, true], 'Pan francés': [9774, true], 'Pan pebete': [3614, true], 'Pan de miga blanco': [3617, true], 'Pan de miga negro': [3618, true],
    'Pan de pancho queso': [3878, false], 'Pan chip queso': [3457, false], 'Pan baguette con semillas': [3456, false],
    Paleta: [10289, true], 'Salame milán': [9541, true], 'Queso danbo': [6880, false], 'Salame crespón': [3335, false], Mortadela: [6453, false], Bondiola: [3325, false]
  };
  var MUCHO = 45;   // días: si lo que se pide dura más que esto, se avisa
  var PLURAL = { unidad: 'unidades', pack: 'packs', 'cajón': 'cajones', bulto: 'bultos', caja: 'cajas', lata: 'latas', 'cartón': 'cartones', paquete: 'paquetes' };
  var BEBIDA = /^(GASEOSA|AGUA|CERVEZA|JUGO(?! EN POLVO)|ISOTONICA|BEBIDA|ENERGIZANTE|VINO|VODKA|LECHE|YOGURT?|FRIZZE|FERNET|LICOR)\b/;

  // Cómo se llama lo que trae varias unidades. Los ingresos de XRP dicen de a cuántas entra, no si es pack o cajón: eso sale del nombre.
  function forma(nombre, n) {
    if (/^(GASEOSA|CERVEZA|AGUA)\b/.test(nombre) && /VIDRIO|RETORNABLE/.test(nombre)) return 'cajón';
    if (/^FACTURAS/.test(nombre)) return 'lata';
    if (/^CIGARRI/.test(nombre) && n === 10) return 'cartón';
    return BEBIDA.test(nombre) ? 'pack' : 'bulto';
  }
  // Bebida sin una cantidad clara en los ingresos: si las parecidas del mismo proveedor y tamaño vienen casi todas igual, se supone lo mismo y se marca con ?
  function tamano(nombre) { var m = /(\d+(?:[.,]\d+)?) ?(ML|CM|CC|L|LTS?)\b/.exec(nombre); return m && BEBIDA.test(nombre) ? nombre.split(' ')[0] + ' ' + (/VIDRIO|RETORNABLE/.test(nombre) ? 'V ' : '') + Number(m[1].replace(',', '.')) * (m[2][0] === 'L' ? 1000 : 1) : ''; }
  function suponer(items) {
    var g = {};
    items.forEach(function (i) { var t = tamano(i.nombre); if (t && !i.puesto && i.bulto > 1) { g[t] = g[t] || {}; g[t][i.bulto] = (g[t][i.bulto] || 0) + 1; } });
    items.forEach(function (i) {
      var t = !i.puesto && !i.kg && !(i.bulto > 1) && g[tamano(i.nombre)], total = 0, n = 0;
      if (!t) return;
      Object.keys(t).forEach(function (k) { total += t[k]; if (!n || t[k] > t[n]) n = Number(k); });
      if (t[n] >= 2 && t[n] / total >= 0.75) { i.bulto = n; i.forma = forma(i.nombre, n); i.duda = true; }
    });
  }

  // d = verIdeal; insumos = verInsumos o null si no se pudo leer
  function preparar(d, insumos) {
    var usa = {};
    if (insumos) (insumos.insumos || []).concat(insumos.fiambre || []).forEach(function (x) { var c = INSUMOS[x.nombre]; if (c) usa[c[0]] = { porDia: x.promedio || 0, queda: x.queda, solo: c[1], bulto: x.paquete, kg: x.kg }; });
    return { provs: d.provs.map(function (p) {
      return { nombre: p.nombre, dias: p.dias, puesto: p.puesto, mas: p.mas, llego: p.llego, items: p.items.map(function (r) {
        var i = { cod: r[0], nombre: r[1], hay: r[2] < 0 && r[3] ? r[3] : redondo(r[2] + r[3]), llego: r[3], porDia: r[4], kg: !!r[5], bulto: r[6], costo: r[7], puesto: !!r[8], forma: r[8] || '' }, u = usa[i.cod];
        if (u) {
          i.uso = true; i.kg = !!u.kg; i.porDia += u.porDia;
          if (u.solo) { i.porDia = u.porDia; if (u.queda !== null && u.queda !== undefined) { i.hay = u.queda; i.llego = 0; } }   // esa cuenta ya tiene lo que llegó por boleta
          if (u.bulto > 1 && !i.puesto) { i.bulto = u.bulto; i.forma = 'paquete'; }
        }
        if (!i.puesto) { if (i.kg && !i.forma) i.bulto = 1; i.forma = i.bulto > 1 ? i.forma || forma(i.nombre, i.bulto) : 'unidad'; i.duda = !p.nombre && !i.kg; }
        return i;
      }).filter(function (i) { return i.porDia > 0; }) };
    }).filter(function (p) { suponer(p.items); return p.items.length; }).sort(function (a, b) { return !a.nombre - !b.nombre || (a.nombre < b.nombre ? -1 : 1); }) };
  }

  function redondo(n) { return Math.round(n * 1000) / 1000; }

  function hay(i) { return Math.max(0, i.conte === undefined ? i.hay : i.conte); }

  // Cuánto pedir para que alcance hasta la próxima entrega. n: packs, cajones o bultos (o unidades si viene suelto); u: unidades en total; mucho: cuántos días dura, si es demasiado
  function pedir(i, dias, mas) {
    var h = hay(i), falta = i.porDia * dias * (mas ? 1.2 : 1) - h, b = i.bulto > 1 ? i.bulto : 1, n, d;
    if (!(falta > 0.001) || (h > 0 && falta < (i.kg ? 0.25 : 0.5))) return { n: 0, u: 0 };
    n = b > 1 ? Math.ceil(falta / b - 1e-9) : i.kg ? Math.ceil(falta * 2 - 1e-6) / 2 : Math.ceil(falta - 1e-6);
    d = Math.round((h + n * b) / i.porDia);
    return b > 1 && d > MUCHO && d > dias ? { n: n, u: n * b, mucho: d } : { n: n, u: n * b };
  }
  // "2 packs de 6", "1 cajón de 8", "3 unidades", "2,5 kg"
  function decir(i, n, numero) { return numero(n) + ' ' + (i.kg && !(i.bulto > 1) ? 'kg' : (n === 1 ? i.forma : PLURAL[i.forma] || i.forma) + (i.bulto > 1 ? ' de ' + i.bulto : '')); }
  yo.PedidoIdeal = { preparar: preparar, pedir: pedir, hay: hay, decir: decir, plural: function (f) { return PLURAL[f] || f; } };
})(typeof window === 'undefined' ? module.exports : window);
