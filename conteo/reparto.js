// Reparto del conteo: qué proveedor cuenta cada uno. Nadie repite hasta que se contaron todos, y cuando un proveedor vuelve, le toca a otra persona.
// pieza = { id, nombre, parte, orden (su lugar en la fila: primero el que hace más que no se cuenta), fecha, conto, veces: { PERSONA: n } }
// lugar = { id: 'fecha|turno|puesto', fecha, turno, puesto, quien, alterna (le toca por el día por medio) }
(function () {
  function cuenta(l, porTurno) { return porTurno === 'DOS' || l.alterna; }
  function enOrden(piezas) { return piezas.slice().sort(function (a, b) { return a.orden - b.orden; }); }

  function semana(f) { return Math.floor((Date.parse(f) / 864e5 + 3) / 7); }   // de lunes a domingo

  function completar(piezas, lugares, plan, libres) {
    var de = {}, veces = {};
    piezas.forEach(function (p) { de[p.id] = p; veces[p.id] = Object.assign({}, p.veces); });
    // Lo que ya está anotado para los próximos días cuenta como si ya le hubiera tocado
    var usados = {};   // proveedor: fechas en las que ya le toca a alguien
    function anotar(id, f) { (usados[id] = usados[id] || []).push(f); }
    function lejos(p, f) { return Math.min.apply(null, usados[p.id].map(function (u) { return Math.abs(Date.parse(f) - Date.parse(u)) / 864e5; })); }
    lugares.forEach(function (l) { var id = plan[l.id]; if (id && !l.hecho && !l.paso) { anotar(id, l.fecha); if (l.quien) veces[id][l.quien] = (veces[id][l.quien] || 0) + 1; } });
    libres.forEach(function (l) {
      var quedan = enOrden(piezas).filter(function (p) { return !usados[p.id]; });
      if (!quedan.length) {   // ya se repartieron todos: empieza otra vuelta, primero el que queda más lejos de otro conteo suyo
        quedan = enOrden(piezas).filter(function (p) {   // nunca a menos de 7 días del anterior ni dos veces en la misma semana: antes queda el turno libre
          return usados[p.id].every(function (u) { return u < l.fecha ? Date.parse(l.fecha) - Date.parse(u) >= 7 * 864e5 : semana(u) !== semana(l.fecha); });
        }).sort(function (a, b) { return lejos(b, l.fecha) - lejos(a, l.fecha) || a.orden - b.orden; });
        if (!quedan.length) return;
      }
      // De los primeros de la fila, el que esa persona contó menos veces. En empate, el que está primero.
      var n = function (p) { return (l.quien && veces[p.id][l.quien]) || 0; }, elegido = quedan.slice(0, 6).reduce(function (a, b) { return n(b) < n(a) ? b : a; });
      plan[l.id] = elegido.id; anotar(elegido.id, l.fecha);
      if (l.quien) veces[elegido.id][l.quien] = n(elegido) + 1;
    });
    return plan;
  }

  function duracion(piezas, porTurno) {
    var dias = Math.ceil(piezas / (porTurno === 'DOS' ? 6 : 3));
    return 'Son ' + piezas + ' conteos: así se cuenta todo en unos ' + dias + ' días.';
  }

  var R = { cuenta: cuenta, enOrden: enOrden, completar: completar, duracion: duracion };
  if (typeof window !== 'undefined') window.Reparto = R; else module.exports = R;
})();
