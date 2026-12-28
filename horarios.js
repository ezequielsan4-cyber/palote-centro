// Horarios del personal: quién está de turno, quién sigue y cuánto falta. Los nombres vienen de la planilla (hoja PLANILLA PERSONAL
// de TAREAS PALOTE CENTRO); acá no hay ninguno escrito. Lo usa /palote-centro/horarios/.
window.Horarios = (function () {
  var URL_TAREAS = 'https://script.google.com/macros/s/AKfycbyfN1qPSYJtqyH3oU8-DzAPR2FXJsUo1XF7VY0PLvSQCiBOa8ZfjAkGsHT0gfAIfIskBg/exec';
  var GUARDADO = 'palote_horarios', HORA = 3600000, DIA = 24 * HORA;
  var TURNOS = {
    'MAÑANA': { nombre: 'Turno mañana', horas: '07 a 15', emoji: '☀️', clase: 'manana', empieza: 7 },
    'TARDE': { nombre: 'Turno tarde', horas: '15 a 23', emoji: '🌇', clase: 'tarde', empieza: 15 },
    'NOCHE': { nombre: 'Turno noche', horas: '23 a 07', emoji: '🌙', clase: 'noche', empieza: 23 }
  };
  // Días con otros horarios (los mismos que ESPECIALES en Código.gs de Tareas y ESPECIALES_ en Resumen.gs). dura = horas del turno.
  var ESPECIALES = {
    '2026-12-31': { nota: 'mañana 7 a 15, tarde 12 a 20, noche 14 a 20. Se cierra a las 20', 'TARDE': { horas: '12 a 20', empieza: 12, dura: 8 }, 'NOCHE': { horas: '14 a 20', empieza: 14, dura: 6 } },
    '2027-01-01': { nota: 'se abre a las 12. Mañana 12 a 15, tarde 15 a 23, noche 23 a 7', 'MAÑANA': { horas: '12 a 15', empieza: 12, dura: 3 } }
  };
  var planillas = null;
  try { planillas = JSON.parse(localStorage.getItem(GUARDADO)); } catch (e) {}

  function pedir(funcion, datos) {
    return fetch(URL_TAREAS, { method: 'POST', credentials: 'omit', body: JSON.stringify({ f: funcion, a: datos }) })
      .catch(function () { throw new Error('No hay conexión. Probá de nuevo.'); })
      .then(function (r) { return r.text(); })
      .then(function (t) {
        var r;
        try { r = JSON.parse(t); } catch (e) { throw new Error('Google no respondió bien. Probá de nuevo en un minuto.'); }
        if (!r.ok) throw new Error(r.error || 'Error de la planilla');
        return r.r;
      });
  }
  function quedarse(l) {
    planillas = l;
    try { localStorage.setItem(GUARDADO, JSON.stringify(l)); } catch (e) {}
    return l;
  }

  // Los días van como "2026-12-26". Argentina está siempre 3 horas detrás de UTC.
  function diaDe(ms) { return new Date(ms - 3 * HORA).toISOString().slice(0, 10); }
  function sumar(dia, n) { return new Date(Date.parse(dia) + n * DIA).toISOString().slice(0, 10); }
  function semana(dia) { return (new Date(dia).getUTCDay() + 6) % 7; }   // 0 = lunes
  function lindo(n) { return n.toLowerCase().replace(/(^|\s)\S/g, function (l) { return l.toUpperCase(); }); }

  // Turno que corre en ese momento. El de la noche es del día en que empezó: a las 2 del sábado trabaja la noche del viernes.
  // Si hay varios a la vez (31/12) es el que empezó primero y los demás van en junto. Con el local cerrado, el que viene y cerrado: true.
  // fin = próximo momento en que cambia algo: sale un turno o entra otro.
  function turnoEn(ms) {
    var hoy = diaDe(ms), ahora = cerca(hoy).filter(function (t) { return t.desde <= ms && ms < t.hasta; }), sigue = proximo(ms);
    if (!ahora.length) return { clave: sigue.clave, dia: sigue.dia, fin: sigue.desde, cerrado: true, junto: [] };
    return { clave: ahora[0].clave, dia: ahora[0].dia, junto: ahora.slice(1), fin: ahora.reduce(function (f, t) { return Math.min(f, t.hasta); }, sigue.desde) };
  }
  // El primer turno que empieza después de ese momento
  function proximo(ms) { return cerca(diaDe(ms)).filter(function (t) { return t.desde > ms; })[0]; }
  function cerca(hoy) {
    var l = [];
    [-1, 0, 1].forEach(function (n) { var d = sumar(hoy, n); Object.keys(TURNOS).forEach(function (c) { l.push({ clave: c, dia: d, desde: empieza(d, c), hasta: termina(d, c) }); }); });
    return l.sort(function (a, b) { return a.desde - b.desde; });
  }
  // El turno con los horarios de ese día
  function turnoDe(dia, clave) { return Object.assign({ dura: 8 }, TURNOS[clave], (ESPECIALES[dia] || {})[clave]); }
  // Los días con otros horarios entre dos fechas: [{ dia, nota }]
  function especiales(desde, hasta) { return Object.keys(ESPECIALES).filter(function (d) { return desde <= d && d <= hasta; }).map(function (d) { return { dia: d, nota: ESPECIALES[d].nota }; }); }

  function planillaDe(dia) {
    return (planillas || []).filter(function (p) { return p.desde <= dia && dia <= p.hasta; }).pop() || null;
  }
  function titular(fila) {
    var n = {}, mejor = '';
    fila.slice(2).forEach(function (v) { if (v !== 'FRANCO') { n[v] = (n[v] || 0) + 1; if (!mejor || n[v] > n[mejor]) mejor = v; } });
    return mejor;
  }

  // Quién trabaja: el refuerzo entra en el puesto que tiene franco ese día
  function gente(p, dia, clave) {
    var d = semana(dia) + 2, ref = p.filas.filter(function (f) { return f[0] === 'REFUERZO' && f[d] === clave; })[0];
    var lista = p.filas.filter(function (f) { return f[0] === clave; }).map(function (f) {
      var x = { puesto: f[1] === 'CAJERO' ? 'Caja' : 'Fiambrería', nombre: f[d], cubre: '' };
      if (f[d] === 'FRANCO') { x.nombre = ''; x.cubre = lindo(titular(f)); if (ref) { x.nombre = ref[1]; ref = null; } }
      x.nombre = lindo(x.nombre);
      return x;
    });
    if (ref) lista.push({ puesto: 'Refuerzo', nombre: lindo(ref[1]), cubre: '' });
    return lista;
  }
  function francos(p, dia) {
    var d = semana(dia) + 2;
    return p.filas.filter(function (f) { return f[d] === 'FRANCO'; }).map(function (f) { return lindo(f[0] === 'REFUERZO' ? f[1] : titular(f)); });
  }

  // Qué le toca a una persona ese día: { clave, puesto, cubre }, { franco: true } o null si no figura
  function leToca(nombre, dia) {
    var p = planillaDe(dia), r = null;
    if (!p) return null;
    Object.keys(TURNOS).forEach(function (c) { gente(p, dia, c).forEach(function (g) { if (g.nombre === nombre && !r) r = { clave: c, puesto: g.puesto, cubre: g.cubre }; }); });
    return r || (francos(p, dia).indexOf(nombre) >= 0 ? { franco: true } : null);
  }
  function empieza(dia, clave) { return Date.parse(dia) + (turnoDe(dia, clave).empieza + 3) * HORA; }
  function termina(dia, clave) { return empieza(dia, clave) + turnoDe(dia, clave).dura * HORA; }
  function nombres() {
    var l = [];
    (planillas || []).slice(-2).forEach(function (p) { p.filas.forEach(function (f) { var n = lindo(f[0] === 'REFUERZO' ? f[1] : titular(f)); if (n && l.indexOf(n) < 0) l.push(n); }); });
    return l.sort();
  }

  return {
    leToca: leToca, empieza: empieza, termina: termina, turnoDe: turnoDe, proximo: proximo, especiales: especiales, nombres: nombres,
    TURNOS: TURNOS, turnoEn: turnoEn, planillaDe: planillaDe, gente: gente, francos: francos, titular: titular, semana: semana, sumar: sumar, diaDe: diaDe, lindo: lindo,
    todas: function () { return planillas; },
    traer: function () { return pedir('verHorarios', []).then(quedarse); },
    guardar: function (plan, clave) { return pedir('guardarHorarios', [plan, clave]).then(quedarse); },
    empleados: function () { return pedir('getConfig', []).then(function (c) { return c.empleados.map(function (e) { return e.nombre || e; }); }); }
  };
})();
