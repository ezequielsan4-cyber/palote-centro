// Notificación al celular del encargado cuando una heladera está fuera de temperatura, aunque la app esté cerrada.
// La muestra sw.js. La envía AvisoHeladeras.gs (proyecto de Recepción) y los celulares activados los guarda Vistos.gs (Vencimientos), con el PIN.
(function () {
  var RECEPCION = 'https://script.google.com/macros/s/AKfycbykNsgRUDYXt5M4Bw-X0j9CjLofR3PIsxN_coDiJec_tK4oBUV7SzKaqi2DMw0sWm_WqA/exec';
  var hay = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

  function recepcion(f, a) {
    return fetch(RECEPCION, { method: 'POST', credentials: 'omit', body: JSON.stringify({ f: f, a: a }) }).catch(function () { throw new Error('No hay conexión. Probá de nuevo.'); })
      .then(function (r) { return r.json(); }).then(function (r) { if (!r.ok) throw new Error(r.error); return r.r; });
  }
  function registro() { return navigator.serviceWorker.register('/palote-centro/sw.js', { scope: '/palote-centro/' }).then(function () { return navigator.serviceWorker.ready; }); }
  function actual() { return hay ? navigator.serviceWorker.getRegistration('/palote-centro/').then(function (r) { return r ? r.pushManager.getSubscription() : null; }) : Promise.resolve(null); }
  function bytes(t) { t = atob(t.replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(t, function (c) { return c.charCodeAt(0); }); }

  // pedir(funcion, datos) manda a Vencimientos con el PIN
  function boton(caja, pedir) {
    var estado = document.createElement('p'), si = document.createElement('button'), no = document.createElement('button');
    estado.setAttribute('role', 'status'); si.type = no.type = 'button'; si.className = 'claro'; no.className = 'apagar'; no.textContent = 'Desactivar en este celular';
    caja.replaceChildren(estado, si, no);
    function pintar(texto) {
      return actual().then(function (s) {
        var activo = s && Notification.permission === 'granted' && marcado() === s.endpoint;
        caja.dataset.activo = activo ? 'si' : 'no'; no.hidden = !activo; si.hidden = !hay || Notification.permission === 'denied'; si.disabled = no.disabled = false;
        si.textContent = activo ? 'Probar notificación' : '🔔 Activar notificaciones'; si.onclick = activo ? probar : activar; no.onclick = apagar;
        estado.textContent = texto || (!hay ? 'Este navegador no puede recibir notificaciones. Abrí la app en Chrome.' : Notification.permission === 'denied' ? '🔕 Las notificaciones están bloqueadas. Mantené apretado el ícono de la app, tocá Información (ⓘ) > Notificaciones, permitilas y volvé a entrar.' : activo ? '🔔 Notificaciones activadas en este celular.' : 'Que te avise al celular si una heladera está fuera de temperatura, aunque la app esté cerrada.');
      });
    }
    function hacer(texto, tarea) {
      si.disabled = no.disabled = true; estado.textContent = texto;
      return tarea().then(pintar, function (e) { return pintar('❌ ' + e.message); });
    }
    function activar() {
      hacer('⏳ Activando... Si te pregunta, tocá Permitir.', function () {
        return Notification.requestPermission().then(function (p) {
          if (p !== 'granted') throw new Error('Falta tocar Permitir');
          return Promise.all([registro(), recepcion('clavePush', [])]);
        }).then(function (l) {
          return l[0].pushManager.getSubscription().then(function (s) { return s ? s.unsubscribe() : null; }).then(function () { return l[0].pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(l[1]) }); });
        }).then(function (s) { return pedir('activarCelular', [s.endpoint]).then(function () { marcar(s.endpoint); return '✅ Activadas. Tocá Probar notificación para ver cómo llega.'; }); });
      });
    }
    function probar() { hacer('⏳ Enviando...', function () { return actual().then(function (s) { return recepcion('probarAviso', [s.endpoint]); }).then(function () { return '✅ Enviada. Te tiene que llegar en unos segundos; si querés, cerrá la app para verla.'; }); }); }
    function apagar() {
      hacer('⏳ Desactivando...', function () {
        return actual().then(function (s) { return s ? pedir('sacarCelular', [s.endpoint]).then(function () { return s.unsubscribe(); }) : null; }).then(function () { marcar(''); return 'Listo, este celular no recibe más notificaciones.'; });
      });
    }
    return pintar();
  }
  function marcado() { try { return localStorage.getItem('avisos_celular') || ''; } catch (e) { return ''; } }
  function marcar(d) { try { if (d) localStorage.setItem('avisos_celular', d); else localStorage.removeItem('avisos_celular'); } catch (e) {} }

  // Google a veces le cambia la dirección al celular: si pasó, se guarda la nueva sin molestar
  function revisar(pedir) {
    if (!hay || !marcado() || Notification.permission !== 'granted') return;
    actual().then(function (s) {
      if (s && s.endpoint === marcado()) return;
      return Promise.all([registro(), s || recepcion('clavePush', [])]).then(function (l) { return s || l[0].pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(l[1]) }); })
        .then(function (n) { return pedir('activarCelular', [n.endpoint]).then(function () { marcar(n.endpoint); }); });
    }).catch(function () {});
  }
  // Al marcar OK, saca la notificación que haya quedado
  function limpiar() { if (hay) navigator.serviceWorker.getRegistration('/palote-centro/').then(function (r) { return r && r.getNotifications ? r.getNotifications({ tag: 'heladeras' }) : []; }).then(function (l) { l.forEach(function (n) { n.close(); }); }).catch(function () {}); }

  window.paloteAvisos = { boton: boton, revisar: revisar, limpiar: limpiar };
})();
