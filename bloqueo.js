// Opciones cerradas para el equipo: se ven en el inicio con un candado, pero no se abren, tampoco por el link directo.
// Para habilitar una, sacarla de CERRADAS (vacía = {} abre todas) y publicar. El encargado con su clave guardada entra igual.
// Lo cargan el inicio y volver.js. No borra nada: los conteos sin subir quedan en el celular.
(function () {
  var CERRADAS = { '/stock-palote/': 'Stock', '/palote-centro/horarios/': 'Horarios' };

  function leer(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function esEncargado() { return leer('palote_encargado') === '1' && !!(leer('palote_panel_tareas') || leer('pinVenc')); }
  function carpeta(ruta) { return ruta.replace(/index\.html$/, '').replace(/\/?$/, '/'); }

  function cartel(nombre, adentro) {
    if (document.getElementById('cerrada')) return;
    var d = document.createElement('dialog'), s = document.createElement('style');
    d.id = 'cerrada';
    s.textContent = '#cerrada{box-sizing:border-box;border:0;padding:28px 24px;background:#fff;color:#2b0616;font:17px/1.45 Roboto,"Segoe UI",Arial,sans-serif;text-align:center;width:calc(100% - 40px);max-width:360px;border-radius:20px}#cerrada::backdrop{background:rgba(43,6,22,.7)}' +
      '#cerrada.toda{width:100%;height:100%;max-width:none;max-height:none;margin:0;border-radius:0;background:linear-gradient(#5c0a2e,#8a2350);color:#fff}#cerrada.toda[open]{display:flex}#cerrada>div{margin:auto;width:100%;max-width:340px}' +
      '#cerrada i{display:block;font-size:56px;line-height:1.2;font-style:normal}#cerrada h2{margin:8px 0;font-size:24px;line-height:1.2;color:inherit;outline:0}#cerrada p{margin:0 0 18px;color:inherit}' +
      '#cerrada button{box-sizing:border-box;width:100%;min-height:50px;margin:0;border:0;border-radius:12px;background:#5c0a2e;color:#fff;font:700 17px Roboto,"Segoe UI",Arial,sans-serif}#cerrada.toda button{background:#fff;color:#5c0a2e}';
    d.innerHTML = '<div><i aria-hidden="true">🔒</i><h2 tabindex="-1" autofocus></h2><p></p><button type="button"></button></div>';
    d.querySelector('h2').textContent = nombre + ' está cerrado por ahora';
    d.querySelector('p').textContent = leer('palote_encargado') === '1' ? 'Para abrirlo vos, entrá primero a cualquier panel con tu PIN de encargado.' : 'El encargado avisa cuando se vuelva a habilitar.';
    d.querySelector('button').textContent = adentro ? 'Volver al menú' : 'Entendido';
    d.className = adentro ? 'toda' : '';
    d.prepend(s);
    function salir() { if (adentro) location.replace('/palote-centro/'); else { d.close(); d.remove(); } }
    d.querySelector('button').onclick = salir;
    d.addEventListener('cancel', function (e) { e.preventDefault(); salir(); });
    if (adentro) { d.addEventListener('close', function () { d.showModal(); }); document.documentElement.style.overflow = 'hidden'; }
    document.body.appendChild(d);
    d.showModal();
  }

  // En el inicio: candado en la tarjeta y, si la tocan, el aviso
  function tarjetas() {
    document.querySelectorAll('nav a').forEach(function (a) {
      var nombre = CERRADAS[carpeta(new URL(a.href).pathname)];
      if (!nombre) return;
      var sub = a.querySelector('.sub');
      function pintar() {
        a.classList.toggle('cerrada', !esEncargado());
        sub.textContent = esEncargado() ? '🔒 Cerrado al equipo' : '🔒 Cerrado por ahora';
      }
      a.addEventListener('click', function (e) { if (!esEncargado()) { e.preventDefault(); cartel(nombre, false); } });
      var soy = document.getElementById('soy');
      if (soy) soy.addEventListener('click', pintar);
      window.addEventListener('pageshow', pintar);
      pintar();
    });
  }

  function arrancar() {
    var aca = CERRADAS[carpeta(location.pathname)];
    if (aca && !esEncargado()) cartel(aca, true);
    else if (carpeta(location.pathname) === '/palote-centro/') tarjetas();
  }
  if (document.readyState !== 'loading') arrancar(); else document.addEventListener('DOMContentLoaded', arrancar);
})();
