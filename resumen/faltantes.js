// Qué tareas y qué fotos faltaron, por sector. Lo usan el Resumen del día y el Ranking.
(function () {
  var crear = window.Encargado.crear, COMO = { 'A MEDIAS': 'a medias', 'NO HECHA': 'marcó que no la hizo', 'SIN MARCAR': 'sin marcar' };
  function lista(titulo, cosas, texto) {
    var c = crear('div'), sectores = {}, ul = crear('ul');
    cosas.forEach(function (x) { (sectores[x.sector] = sectores[x.sector] || []).push(texto(x)); });
    c.append(crear('b', titulo + ' (' + cosas.length + ')'));
    Object.keys(sectores).forEach(function (s) { var li = crear('li', s); sectores[s].forEach(function (t) { li.append(crear('small', t)); }); ul.append(li); });
    c.append(ul);
    return c;
  }
  // l: { sinHacer, fotosFaltan, notas }
  window.faltantes = function (caja, l, borrador) {
    if (l.sinHacer.length) caja.append(lista(borrador ? '🧹 Tareas sin marcar' : '🧹 Tareas sin hacer o a medias', l.sinHacer, function (t) { return t.tarea + ' · ' + COMO[t.estado]; }));
    if (l.fotosFaltan.length) caja.append(lista('📷 Fotos que faltaron', l.fotosFaltan, function (f) { return f.foto + (!f.faltan || !f.faltan.length ? '' : f.faltan.length === 3 ? ': no sacó ninguna de las tres' : ': faltó ' + f.faltan.join(' y ')); }));
    l.notas.forEach(function (n) { caja.append(crear('p', '💬 Dejó escrito en ' + n.sector + ': ' + n.texto)); });
  };
})();
