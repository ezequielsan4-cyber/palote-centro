// Bloqueo por franco: en el día libre de quien usa este celular tapa la app con "Estás de franco" y no deja elegir nada.
// Se tapa desde las 0 de su franco (o una hora después de salir, si venía de la noche) hasta una hora antes de su próximo turno.
// Lo cargan el inicio y volver.js (o sea, todas las apps). El encargado no se bloquea y puede habilitar a alguien con su PIN.
(function () {
  var HORA = 3600000, PERMISO = 'palote_franco_ok', BAJADO = 'palote_horarios_bajados', DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  var VENCIMIENTOS = 'https://script.google.com/macros/s/AKfycbyvsWO52OXnhhgAKl9dRHUgiiPRYHQ9U2uEckssgEblSapCAhSx1cUePQkAiH30Op8kTQ/exec';
  var H, cartel = null, cerrado = null, reloj = 0;

  function leer(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function guardar(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function simple(t) { return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }

  // El nombre del ingreso con PIN a Tareas vale más que el elegido a mano en Horarios
  function persona() {
    var n = simple(leer('palote_soy_tareas') || leer('palote_soy') || ''), l = H.nombres();
    return n && (l.filter(function (x) { return simple(x) === n; })[0] || l.filter(function (x) { return simple(x) === n.split(' ')[0]; })[0]) || '';
  }
  // Encargado: activó sus paneles y este celular ya tiene una clave suya que la planilla aceptó
  function esEncargado() { return leer('palote_encargado') === '1' && !!(leer('palote_panel_tareas') || leer('pinVenc')); }

  // El franco que corre en ese momento: { hasta, vuelve: { dia, clave } } o null
  function francoDe(quien, ms) {
    var hoy = H.diaDe(ms);
    if (!H.planillaDe(hoy)) return null;
    for (var n = -1; n < 1; n++) {
      var dia = H.sumar(hoy, n), x = H.leToca(quien, dia), desde = Date.parse(dia) + 3 * HORA, hasta = desde + 24 * HORA, vuelve = null, k, t, d;
      if (!x || !x.franco) continue;
      t = H.leToca(quien, H.sumar(dia, -1));
      if (t && t.clave) desde = Math.max(desde, H.termina(H.sumar(dia, -1), t.clave) + HORA);
      for (k = 1; k < 8 && !vuelve; k++) {
        d = H.sumar(dia, k); t = H.leToca(quien, d);
        if (t && t.clave) vuelve = { dia: d, clave: t.clave };
      }
      if (vuelve && vuelve.dia === H.sumar(dia, 1)) hasta = H.empieza(vuelve.dia, vuelve.clave) - HORA;
      if (desde <= ms && ms < hasta) return { hasta: vuelve ? H.empieza(vuelve.dia, vuelve.clave) - HORA : hasta, vuelve: vuelve };
    }
    return null;
  }

  function permitido(quien, ms) {
    try { var p = JSON.parse(leer(PERMISO)); return p.quien === quien && ms < p.hasta; } catch (e) { return false; }
  }

  function mirar() {
    var ms = Date.now(), quien = H.todas() ? persona() : '', f = quien && !esEncargado() && !permitido(quien, ms) ? francoDe(quien, ms) : null;
    if (!f) return destapar();
    if (!cartel && window.paloteSinGuardar && window.paloteSinGuardar()) return;   // que termine lo que tiene a medio cargar
    tapar(quien, f);
  }

  function destapar() {
    clearInterval(reloj); reloj = 0;
    if (!cartel) return;
    var c = cartel;
    cartel = null; cerrado = null;
    c.close(); c.remove();
    document.documentElement.style.overflow = '';
  }

  function tapar(quien, f) {
    var clave = quien + f.hasta;
    if (cerrado === clave) return;
    destapar();
    cerrado = clave;
    if (!document.getElementById('estiloFranco')) {
      var s = document.createElement('style');
      s.id = 'estiloFranco';
      s.textContent = '#franco{box-sizing:border-box;position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;border:0;padding:32px 24px;overflow:auto;background:linear-gradient(#5c0a2e,#8a2350);color:#fff;font:18px/1.45 Roboto,"Segoe UI",Arial,sans-serif;text-align:center}' +
        '#franco[open]{display:flex;flex-direction:column}#franco>div{margin:auto;width:100%;max-width:380px}#franco i{display:block;font-size:84px;line-height:1.1;font-style:normal;transform-origin:50% 90%;animation:fcoMecer 3.500s ease-in-out infinite}' +
        '#franco h2{margin:14px 0 8px;font-size:29px;line-height:1.2;color:#fff;outline:0}#franco p{margin:0 0 14px;color:#fff}#franco .vuelve{padding:14px;border-radius:16px;background:#fff;color:#2b0616}#franco .vuelve b{display:block;font-size:21px}' +
        '#franco button{box-sizing:border-box;width:100%;min-height:50px;margin:0;border:0;border-radius:12px;background:#fff;color:#5c0a2e;font:700 17px Roboto,"Segoe UI",Arial,sans-serif}#franco button.link{margin-top:22px;background:none;color:#ffd9e6;font-size:15px;text-decoration:underline;text-underline-offset:4px}' +
        '#franco form{display:grid;gap:10px;margin-top:22px;text-align:left}#franco input{box-sizing:border-box;width:100%;min-height:50px;margin-top:6px;border:0;border-radius:12px;padding:0 14px;background:#fff;color:#2b0616;font:22px Roboto,Arial,sans-serif}#franco [hidden]{display:none!important}' +
        '@keyframes fcoMecer{50%{transform:rotate(6deg)}}@media(prefers-reduced-motion:reduce){#franco i{animation:none}}';
      document.head.appendChild(s);
    }
    cartel = document.createElement('dialog');
    cartel.id = 'franco';
    cartel.innerHTML = '<div><i aria-hidden="true">🌴</i><h2 tabindex="-1" autofocus></h2><p>Hoy la app está cerrada para vos. ¡A descansar!</p><p class="vuelve"></p>' +
      '<button type="button" class="link">Habilitar con el PIN del encargado</button>' +
      '<form hidden autocomplete="off"><label>PIN del encargado<input type="password" inputmode="numeric" autocomplete="off" required></label><button>Habilitar</button><p role="status"></p></form></div>';
    cartel.querySelector('h2').textContent = quien + ', estás de franco';
    var v = cartel.querySelector('.vuelve'), abrir = cartel.querySelector('.link'), form = cartel.querySelector('form');
    if (f.vuelve) {
      var T = H.turnoDe(f.vuelve.dia, f.vuelve.clave), b = document.createElement('b');
      b.textContent = T.emoji + ' ' + DIAS[H.semana(f.vuelve.dia)] + ' ' + f.vuelve.dia.slice(8) + '/' + f.vuelve.dia.slice(5, 7) + ', de ' + T.horas;
      v.append('Volvés a trabajar el', b, 'La app se abre sola una hora antes.');
    } else v.textContent = 'La app se abre sola cuando termine tu franco.';
    abrir.onclick = function () { abrir.hidden = true; form.hidden = false; form.querySelector('input').focus(); };
    form.onsubmit = function (e) { e.preventDefault(); habilitar(form, quien, f.hasta); };
    var este = cartel;
    cartel.addEventListener('cancel', function (e) { e.preventDefault(); });
    cartel.addEventListener('close', function () { if (este === cartel) este.showModal(); });   // el botón Atrás no lo saca
    document.body.appendChild(cartel);
    document.documentElement.style.overflow = 'hidden';
    cartel.showModal();
    reloj = setInterval(mirar, 20000);
  }

  // El PIN lo controla la planilla de Vencimientos, con el mismo bloqueo a los 5 errores. Se pide un cierre que no existe:
  // si contesta que no lo encuentra, el PIN estaba bien. No se guarda en este celular.
  function habilitar(form, quien, hasta) {
    var campo = form.querySelector('input'), boton = form.querySelector('button'), aviso = form.querySelector('p');
    boton.disabled = true; aviso.textContent = 'Revisando...';
    fetch(VENCIMIENTOS, { method: 'POST', credentials: 'omit', body: JSON.stringify({ f: 'fotosCierre', a: [0, campo.value] }) })
      .then(function (r) { return r.json(); }).then(function (r) {
        if (!/no encuentro ese cierre/i.test(r.error || '')) { aviso.textContent = '❌ ' + (r.error || 'No se pudo revisar el PIN.'); return; }
        guardar(PERMISO, JSON.stringify({ quien: quien, hasta: hasta }));
        destapar();
      }).catch(function () { aviso.textContent = 'No hay conexión. Probá de nuevo.'; })
      .then(function () { campo.value = ''; boton.disabled = false; });
  }

  // Revisa con lo guardado y baja la planilla como mucho cada 10 minutos (cada minuto si está bloqueado), por si la cambiaron
  function revisar() {
    if (document.hidden) return;
    mirar();
    if (Date.now() - Number(leer(BAJADO)) < (cartel ? 1 : 10) * 60000 && H.todas()) return;
    guardar(BAJADO, Date.now());
    H.traer().then(mirar).catch(function () {});
  }
  function arrancar() {
    H = window.Horarios;
    revisar();
    document.addEventListener('visibilitychange', revisar);
    window.addEventListener('pageshow', function (e) { if (e.persisted) revisar(); });
  }
  function listo() {
    if (window.Horarios) return arrancar();
    var s = document.createElement('script');
    s.src = '/palote-centro/horarios.js'; s.onload = arrancar;
    document.head.appendChild(s);
  }
  if (document.readyState !== 'loading') listo(); else document.addEventListener('DOMContentLoaded', listo);
})();
