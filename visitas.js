// Anota qué pantallas abrió hoy el encargado en este celular (solo la dirección y la hora). Con eso "Mis tareas" tilda sola las de "ver" y "revisar".
// Lo cargan el inicio y mis-tareas/. No sale del celular.
(function () {
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('#encargado a[href], a.ir[href]'), v, dia, ahora = new Date(), zona = { timeZone: 'America/Argentina/Buenos_Aires' };
    if (!a) return;
    try {
      dia = ahora.toLocaleDateString('en-CA', zona);
      v = JSON.parse(localStorage.getItem('palote_visitas'));
      if (!v || v.dia !== dia) v = { dia: dia, rutas: {} };
      v.rutas[new URL(a.href).pathname] = ahora.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: zona.timeZone });
      localStorage.setItem('palote_visitas', JSON.stringify(v));
    } catch (x) {}
  }, true);
})();
