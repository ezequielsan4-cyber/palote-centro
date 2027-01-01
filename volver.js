// Barra "Menú Palote Centro" que va arriba de cada app (Stock, Recepción, Tareas, Vencimientos y Cambiar PIN).
// Si queda algo sin guardar, avisa antes de salir.
(function () {
  // Clima en vivo y modo noche para las apps del equipo (clima.js decide si corre)
  if (!window.paloteClima) { var cl = document.createElement('script'); cl.src = '/palote-centro/clima.js'; (document.head || document.documentElement).appendChild(cl); }
  // Protocolo de emergencia (emergencia.js): el aviso rojo cuando Matias lo activa
  if (!window.paloteEmergencia) { var em = document.createElement('script'); em.src = '/palote-centro/emergencia.js'; (document.head || document.documentElement).appendChild(em); }

  var GUARDA = /guardar|enviar|save|upload|subir|cambiar|actualizar|poner|quitar|eliminar|appFoto$/i;   // funciones que escriben en la planilla
  var escribio = false, guardando = 0;

  function anotar(e) { if (!e.target.matches('[type=password], [type=search], #nombreEmpleado, #pin')) escribio = true; }   // el ingreso y los buscadores no cuentan
  document.addEventListener('input', anotar, true);
  document.addEventListener('change', anotar, true);

  // Mira los pedidos a la planilla: lo escrito cuenta como guardado cuando ella contesta que sí
  var pedir = window.fetch;
  window.fetch = function (url, op) {
    var respuesta = pedir.apply(this, arguments), funcion = '';
    try { funcion = JSON.parse(op.body).f; } catch (e) {}
    if (!GUARDA.test(funcion)) return respuesta;
    guardando++;
    escribio = false;
    respuesta.then(function (r) { return r.clone().json(); })
      .then(function (r) { if (!r.ok) escribio = true; }, function () { if (!window.paloteRed || !window.paloteRed.guarda(funcion)) escribio = true; })
      .then(function () { guardando--; });
    return respuesta;
  };

  // Cantidades del conteo que todavía no se subieron
  function pendientes() {
    var t = '';
    try { Object.keys(localStorage).sort().forEach(function (k) { if (k.indexOf('palote_pendientes_') === 0) t += k + localStorage.getItem(k); }); } catch (e) {}
    return t;
  }
  var alAbrir = pendientes();

  function sinGuardar() {
    var boleta = document.getElementById('pBoleta'), listo = document.getElementById('pListo'), tareas = document.getElementById('st');
    if (boleta) return !boleta.hidden || !listo.hidden || guardando > 0;   // Recepción: boleta a medio cargar o sin terminar de mandar
    var p = pendientes();
    return escribio || guardando > 0 || (p !== '' && p !== alAbrir) || (!!tareas && /guardando|sin conexi/i.test(tareas.textContent));
  }

  window.paloteGuardado = function () { escribio = false; };   // sinred.js: quedó guardado en el celular
  window.paloteSinGuardar = sinGuardar;   // lo mira franco.js antes de tapar la pantalla

  function irAlMenu() { location.replace('/palote-centro/'); }

  function armar() {
    var estilo = document.createElement('style');
    estilo.textContent =
      '#pcBarra{display:block;box-sizing:border-box;width:100%;margin:0;border:0;border-bottom:1px solid rgba(255,255,255,.22);border-radius:0;padding:calc(10px + env(safe-area-inset-top)) 16px 10px;min-height:44px;text-align:left;font:600 15px/24px Roboto,"Segoe UI",Arial,sans-serif;color:#fff;background:var(--cab,var(--red,var(--b,#5c0a2e)));cursor:pointer}' +
      '#pcBarra svg{width:20px;height:20px;vertical-align:-5px;margin-right:6px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}' +
      '#pcAviso{box-sizing:border-box;width:calc(100% - 40px);max-width:360px;border:0;border-radius:18px;padding:22px;background:#fff;color:#2b0616;font:16px/1.4 Roboto,"Segoe UI",Arial,sans-serif}' +
      '#pcAviso::backdrop{background:rgba(0,0,0,.55)}' +
      '#pcAviso b{display:block;font-size:19px;margin-bottom:6px}#pcAviso p{margin:0 0 16px}' +
      '#pcAviso button{display:block;box-sizing:border-box;width:100%;min-height:48px;margin:8px 0 0;border:1px solid #5c0a2e;border-radius:12px;font:700 16px Roboto,"Segoe UI",Arial,sans-serif;background:#fff;color:#5c0a2e}' +
      '#pcAviso button.si{background:#5c0a2e;color:#fff}' +
      'body[data-p="pantallaPin"] main{min-height:calc(100dvh - 45px)!important}';
    document.head.appendChild(estilo);
    ['sinred', 'franco', 'bloqueo', 'entradas'].forEach(function (n) {
      var s = document.createElement('script');
      s.src = '/palote-centro/' + n + '.js';
      document.head.appendChild(s);
    });

    var barra = document.createElement('button');
    barra.id = 'pcBarra';
    barra.type = 'button';
    barra.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Menú Palote Centro';
    document.body.insertBefore(barra, document.body.firstChild);

    var aviso = document.createElement('dialog');
    aviso.id = 'pcAviso';
    aviso.innerHTML = '<b>¿Volver al menú?</b><p>Puede haber algo sin guardar y se puede perder.</p><button type="button" class="si">Quedarme acá</button><button type="button">Volver al menú</button>';
    document.body.appendChild(aviso);
    var botones = aviso.querySelectorAll('button');
    botones[0].onclick = function () { aviso.close(); };
    botones[1].onclick = irAlMenu;
    barra.onclick = function () { if (sinGuardar()) aviso.showModal(); else irAlMenu(); };
  }

  if (document.body && document.readyState !== 'loading') armar();
  else document.addEventListener('DOMContentLoaded', armar);
})();
