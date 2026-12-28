// Aviso al cajero cuando su último cierre de caja dio con diferencia. Lo llama puente.js cuando entra a Tareas con su PIN.
// Muestra solo lo suyo y sin importes: la planilla (AvisoCierre.gs) controla el PIN. Sin conexión o si algo falla, no muestra nada.
(function () {
  var URL_APP = 'https://script.google.com/macros/s/AKfycbyvsWO52OXnhhgAKl9dRHUgiiPRYHQ9U2uEckssgEblSapCAhSx1cUePQkAiH30Op8kTQ/exec', andando = false;
  function pedir(f, a) {
    return fetch(URL_APP, { method: 'POST', credentials: 'omit', body: JSON.stringify({ f: f, a: a }) }).then(function (r) { return r.json(); }).then(function (r) { if (!r.ok) throw new Error(r.error); return r.r; });
  }
  function crear(e, t, c) { var x = document.createElement(e); if (t) x.textContent = t; if (c) x.className = c; return x; }
  function cuando(c, hoy) {
    var dias = Math.round((Date.parse(hoy) - Date.parse(c.fecha)) / 864e5), t = c.turno.toLowerCase();
    var dia = dias === 0 ? 'hoy' : dias === 1 ? 'ayer' : 'el ' + new Date(c.fecha + 'T12:00:00Z').toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', timeZone: 'UTC' }).replace(',', '');
    return dia + ' (turno ' + t + ')';
  }

  window.paloteAvisoCierre = function (quien, pin) {
    if (andando) return;
    andando = true;
    pedir('avisoCierre', [quien, pin]).then(function (d) { if (d.cierres.length) mostrar(quien, pin, d); else andando = false; }).catch(function () { andando = false; });
  };

  function mostrar(quien, pin, d) {
    var v = crear('dialog'), estilo = crear('style'), n = quien.trim().split(/\s+/)[0], nombre = n.charAt(0).toUpperCase() + n.slice(1).toLowerCase(), lista = crear('ul'), b = crear('button', 'Entendido'), uno = d.cierres.length === 1;
    v.id = 'avisoCierre'; v.setAttribute('aria-labelledby', 'avisoCierreT');
    estilo.textContent = '#avisoCierre{box-sizing:border-box;width:calc(100% - 28px);max-width:420px;max-height:calc(100dvh - 28px);overflow:auto;padding:22px 20px;border:0;border-radius:20px;background:#fff;color:#2b0616;font:16px/1.45 Roboto,"Segoe UI",Arial,sans-serif}#avisoCierre::backdrop{background:rgba(43,6,22,.75)}' +
      '#avisoCierre i{display:block;font:48px/1 Roboto,Arial,sans-serif;text-align:center}#avisoCierre h2{margin:10px 0 12px;font-size:22px;line-height:1.25;text-align:center;color:#6d1a2b}#avisoCierre p{margin:0 0 12px}#avisoCierre ul{margin:0 0 14px;padding:12px 14px 12px 32px;border-radius:12px;background:#fff3d6}#avisoCierre li{margin:4px 0}' +
      '#avisoCierre small{display:block;margin-bottom:14px;font-size:14px;color:#6b4a58}#avisoCierre button{display:block;width:100%;min-height:54px;margin:0;border:0;border-radius:14px;background:#6d1a2b;color:#fff;font:700 18px Roboto,"Segoe UI",Arial,sans-serif}';
    var t = crear('h2', nombre + ', ' + (uno ? 'tu cierre de caja no dio bien' : 'tus últimos cierres de caja no dieron bien')); t.id = 'avisoCierreT';
    v.append(estilo, crear('i', '💵'), t);
    d.cierres.forEach(function (c) { v.append(crear('p', 'El cierre ' + cuando(c, d.hoy).replace(/^(hoy|ayer)/, 'de $1').replace(/^el /, 'del ') + ' tuvo diferencia en ' + c.mal.join(' y en ') + '.')); });
    v.append(crear('p', 'Hoy, cuando cierres la caja, poné más atención:'));
    ['Contá el efectivo dos veces antes de rendir.', 'Fijate que el total del posnet sea el mismo que el de tarjetas en la caja.', 'Si algo no te da, avisale a Mati antes de irte.'].forEach(function (x) { lista.append(crear('li', x)); });
    v.append(lista, crear('small', 'Este aviso lo ves solo vos. Si te parece que hay un error, hablalo con Mati.'), b);
    b.type = 'button';
    v.addEventListener('cancel', function (e) { e.preventDefault(); });
    b.addEventListener('click', function () {
      v.close(); v.remove(); andando = false;
      pedir('vistoCierre', [quien, pin, d.cierres.map(function (c) { return c.clave; })]).catch(function () {});   // si no llegó, se lo vuelve a mostrar la próxima vez
    });
    document.body.append(v); v.showModal();
  }
})();
