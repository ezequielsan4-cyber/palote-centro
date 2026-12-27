// Guarda solo lo que se está cargando en Vencimientos (con sus fotos) y las fotos de una boleta de Recepción, por si se cierra la app a mitad.
// Va al final de la pantalla de cada app: usa sus mismas variables.
(function () {
  var red = window.paloteRed, ultimo = null;
  if (!red) return;
  function cada(sacar, clave) {
    setInterval(function () {
      var d; try { d = sacar(); } catch (e) { return; }
      var h = d ? JSON.stringify(d, function (k, v) { return typeof v === 'string' && v.length > 500 ? v.length + v.slice(-40) : v; }) : '';
      if (h === ultimo) return;
      ultimo = h;
      red.borrador(clave, d ? { t: Date.now(), d: d } : null).catch(function () {});
    }, 1200);
  }

  if (document.getElementById('boxFrente') && MODO !== 'encargado') {
    var CAMPOS = ['vence', 'cantidad', 'ubicacion', 'ubicacionOtro'];
    red.borrador('vencimientos').catch(function () {}).then(function (g) {
      if (g && Date.now() - g.t < 12 * 3600000 && !elegido && !fotoFrente && !fotoFecha && !fotoCodigo) {
        var d = g.d;
        elegido = d.elegido; fotoCodigo = d.fotoCodigo; codigoLeido = d.codigoLeido; fotoFrente = d.fotoFrente; fotoFecha = d.fotoFecha;
        CAMPOS.forEach(function (c) { document.getElementById(c).value = d[c]; });
        document.getElementById('ubicacionOtro').classList.toggle('oculto', d.ubicacion !== 'Otro');
        [['boxFrente', fotoFrente], ['boxFecha', fotoFecha]].forEach(function (x) { if (x[1]) { var i = new Image(); i.src = x[1]; document.getElementById(x[0]).replaceChildren(i); } });
        pintarElegido();
        document.getElementById('sinCodigo').checked = d.sinCodigo;
        if (elegido || fotoCodigo) verificar();
        msg('msgP', 'Seguís con el producto que habías empezado a cargar.', 'ok');
      }
      cada(function () {
        var d = { elegido: elegido, fotoCodigo: fotoCodigo, codigoLeido: codigoLeido, fotoFrente: fotoFrente, fotoFecha: fotoFecha, sinCodigo: document.getElementById('sinCodigo').checked };
        CAMPOS.forEach(function (c) { d[c] = document.getElementById(c).value; });
        return elegido || fotoCodigo || fotoFrente || fotoFecha || d.vence || d.cantidad ? d : null;
      }, 'vencimientos');
    });
  }

  if (document.getElementById('pBoleta') && typeof borrador === 'function') {
    red.borrador('recepcion').catch(function () {}).then(function (g) {
      var b = guardado('rec_borrador');
      if (g && b && b.id === g.d.id && !E) {   // la app pregunta "Seguir" o "Descartar": al seguir toma estas fotos
        E = { id: b.id };
        fotosE = g.d.fotos.map(function (f) { return Object.assign({ prom: null }, f); });
        borrador();
      }
      cada(function () {
        if (!E || !E.bols) { if (g && guardado('rec_borrador')) throw 0; return null; }   // todavía no tocó Seguir: no cambia nada
        var fs = fotosE.filter(function (f) { return f.data; });
        return fs.length && (guardado('rec_borrador') || {}).id === E.id ? { id: E.id, fotos: fs.map(function (f) { return { url: f.url, data: f.data, control: f.control, b: f.b }; }) } : null;
      }, 'recepcion');
    });
  }
})();
