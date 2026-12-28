// Opciones cerradas para el equipo: se ven en el inicio con un candado, pero no se abren, tampoco por el link directo.
// Stock se abre solo a quien le toca contar ese día (tocaContar). Sacarla de CERRADAS la abre a todos. El encargado con su clave guardada entra igual.
// Lo cargan el inicio y volver.js. No borra nada: los conteos sin subir quedan en el celular.
(function () {
  var CERRADAS = { '/stock-palote/': 'Stock' };

  function leer(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function esEncargado() { return leer('palote_encargado') === '1' && !!(leer('palote_panel_tareas') || leer('pinVenc')); }
  function carpeta(ruta) { return ruta.replace(/index\.html$/, '').replace(/\/?$/, '/'); }

  // Producción es de fiambrería: no entra quien en la planilla de Horarios está solo en caja. El refuerzo hace los dos puestos y entra.
  // Si el celular no tiene nombre o no hay planilla, no se cierra: primero está que un fiambrero pueda cargar.
  var FIAMBRERIA = '/palote-centro/produccion/';
  function simple(t) { return (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().split(' ')[0]; }
  function enCaja() {
    var H = window.Horarios, yo = simple(leer('palote_soy_tareas') || leer('palote_soy')), p, puestos;
    if (!yo || !H || !H.todas() || esEncargado()) return false;
    p = H.planillaDe(H.turnoEn(Date.now()).dia) || H.todas()[H.todas().length - 1];
    puestos = p ? p.filas.filter(function (f) { return simple(f[0] === 'REFUERZO' ? f[1] : H.titular(f)) === yo; }).map(function (f) { return f[0] === 'REFUERZO' ? 'REFUERZO' : f[1]; }) : [];
    return puestos.length > 0 && puestos.every(function (x) { return x === 'CAJERO'; });
  }
  function conHorarios(listo) {
    function seguir() { listo(); if (!window.Horarios.todas()) window.Horarios.traer().then(listo).catch(function () {}); }
    if (window.Horarios) return seguir();
    var s = document.createElement('script');
    s.src = '/palote-centro/horarios.js'; s.onload = seguir; document.head.appendChild(s);
  }

  // Stock: entra quien cuenta ese día (pedido del 27-12). En cada turno cuenta uno solo, un día fiambrería y al otro caja, y fiambrería
  // de la mañana cuenta siempre. Misma regla que conteo_dia.gs (Stock) y ConteoStock.gs (Tareas): ahí se controla de verdad qué le toca.
  // Los días que el encargado organiza en Conteo de stock mandan sobre el día por medio: los trae traerOrganizado.
  // Devuelve true, false o 'sin nombre'. Sin planilla de horarios deja pasar: la app de Stock muestra solo lo suyo.
  var URL_TAREAS = 'https://script.google.com/macros/s/AKfycbyfN1qPSYJtqyH3oU8-DzAPR2FXJsUo1XF7VY0PLvSQCiBOa8ZfjAkGsHT0gfAIfIskBg/exec', organizado = null;
  function traerOrganizado() {   // { '2026-12-31': ['MANANA|FIAMB', 'TARDE|CAJER', 'NOCHE|NOMBRE'] }
    if (!organizado) organizado = fetch(URL_TAREAS, { method: 'POST', credentials: 'omit', body: JSON.stringify({ f: 'conteoOrganizado', a: [] }) }).then(function (r) { return r.json(); })
      .then(function (r) { if (r.ok) { try { localStorage.setItem('palote_conteo', JSON.stringify(r.r)); } catch (e) {} } }).catch(function () {});
    return organizado;
  }
  function organizados() { try { return JSON.parse(leer('palote_conteo')) || {}; } catch (e) { return {}; } }

  function tocaContar() {
    var H = window.Horarios, yo = simple(leer('palote_soy_tareas') || leer('palote_soy')), ahora = Date.now(), hora, hoy;
    if (!yo) return 'sin nombre';
    if (!H || !H.todas()) return true;
    var nombre = H.nombres().filter(function (n) { n = simple(n); return n.length > 2 && yo.length > 2 && (n.indexOf(yo) === 0 || yo.indexOf(n) === 0); })[0];
    if (!nombre) return true;
    hora = new Date(ahora - 3 * 3600000).getUTCHours(); hoy = H.diaDe(ahora);
    function toca(dia, soloNoche) {
      if (dia < '2026-12-28') return false;
      var r = H.leToca(nombre, dia), par = Math.floor(Date.parse(dia) / 86400000) % 2 === 0;
      if (!r || r.franco || (soloNoche && r.clave !== 'NOCHE')) return false;
      if (r.clave === 'MAÑANA' && r.puesto === 'Fiambrería') return true;
      var aMano = organizados()[dia], turno = r.clave.replace('Ñ', 'N');
      if (aMano) return aMano.some(function (x) { var p = x.split('|'), q = simple(p[1]); return p[0] === turno && (p[1] === (r.puesto === 'Caja' ? 'CAJER' : r.puesto === 'Fiambrería' ? 'FIAMB' : '') || simple(nombre).indexOf(q) === 0); });
      return r.puesto === (par ? 'Fiambrería' : 'Caja');
    }
    return (hora < 9 && toca(H.sumar(hoy, -1), true)) || (hora >= 6 && toca(hoy, false));
  }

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
    if (nombre === FIAMBRERIA) {
      d.querySelector('h2').textContent = 'Producción es solo para fiambrería';
      d.querySelector('p').textContent = 'En la planilla de horarios estás en caja. Si este celular lo usa otra persona, que entre primero a Tareas con su PIN.';
    }
    if (nombre === 'Stock' && leer('palote_encargado') !== '1') {
      var sin = tocaContar() === 'sin nombre';
      d.querySelector('h2').textContent = sin ? 'Primero entrá a Tareas' : 'Hoy no te toca contar';
      d.querySelector('p').textContent = sin ? 'Entrá una vez a Tareas con tu nombre y tu PIN, así Stock sabe qué te toca contar.' : 'El encargado organiza quién cuenta en cada turno. Cuando te toque a vos, se abre solo.';
    }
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

  // En el inicio: candado en la tarjeta de Stock para quien no cuenta hoy
  function tarjetas() {
    document.querySelectorAll('nav a').forEach(function (a) {
      var nombre = CERRADAS[carpeta(new URL(a.href).pathname)];
      if (!nombre) return;
      var sub = a.querySelector('.sub'), texto = sub.textContent;
      function cerrada() { return !esEncargado() && tocaContar() !== true; }
      function pintar() {
        a.classList.toggle('cerrada', cerrada());
        sub.textContent = !cerrada() ? texto : tocaContar() ? '🔒 Entrá a Tareas' : '🔒 Hoy no te toca';
      }
      a.addEventListener('click', function (e) { if (cerrada()) { e.preventDefault(); cartel(nombre, false); } });
      document.addEventListener('palote-encargado', pintar);
      window.addEventListener('pageshow', pintar);
      conHorarios(pintar); traerOrganizado().then(pintar);
    });
  }

  // En el inicio: la tarjeta de Producción con candado para quien está en caja
  function tarjetaProduccion() {
    var a = document.querySelector('nav a[href="' + FIAMBRERIA + '"]'), sub = a && a.querySelector('.sub'), texto = sub && sub.textContent;
    if (!a) return;
    function pintar() { var no = enCaja(); a.classList.toggle('cerrada', no); sub.textContent = no ? '🔒 Solo fiambrería' : texto; }
    a.addEventListener('click', function (e) { if (enCaja()) { e.preventDefault(); cartel(FIAMBRERIA, false); } });
    document.addEventListener('palote-encargado', pintar);
    window.addEventListener('pageshow', pintar);
    conHorarios(pintar);
  }

  function arrancar() {
    var aca = CERRADAS[carpeta(location.pathname)];
    if (aca) { if (!esEncargado()) { var ver = function () { if (tocaContar() !== true) cartel(aca, true); else { var d = document.getElementById('cerrada'); if (d) location.reload(); } }; conHorarios(ver); traerOrganizado().then(function () { if (window.Horarios) ver(); }); } }
    else if (carpeta(location.pathname) === '/palote-centro/') { tarjetas(); tarjetaProduccion(); }
    else if (carpeta(location.pathname) === FIAMBRERIA && !/[?&]encargado/.test(location.search)) conHorarios(function () { if (enCaja()) cartel(FIAMBRERIA, true); });
  }
  if (document.readyState !== 'loading') arrancar(); else document.addEventListener('DOMContentLoaded', arrancar);
})();
