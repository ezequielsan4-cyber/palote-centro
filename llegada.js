// Aviso en el inicio para los chicos: "Registrá tu turno en Tareas" hasta que se sacan la selfie y tocan Llegué (pedido de Matias, 1/1/2027).
// Sale cuando le toca trabajar (desde media hora antes del turno) o, si el celular no sabe quién es, durante el turno que esté abierto.
// Se va solo cuando Tareas contesta que ya marcó Llegué en ese turno (puente.js guarda palote_llegada con la fecha y el turno). No sale al encargado.
(function () {
  var ZONA = 'America/Argentina/Buenos_Aires', ANTES = 30 * 60000, caja;
  function leer(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function json(k) { try { return JSON.parse(leer(k)); } catch (e) { return null; } }
  function hoy() { return new Date().toLocaleDateString('en-CA', { timeZone: ZONA }); }
  function sinTilde(t) { return String(t || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }

  // El turno de esta persona que está por empezar o en curso: { dia, clave }
  function miTurno() {
    var H = window.Horarios, ahora = Date.now(), yo = (leer('palote_soy_tareas') || leer('palote_soy') || '').trim().toLowerCase().split(' ')[0], n, dias, t;
    if (!H) return null;
    if (yo) {
      n = (H.nombres() || []).filter(function (x) { return x.toLowerCase().split(' ')[0] === yo; })[0];
      if (n) {
        dias = [hoy(), H.sumar(hoy(), -1)];
        for (var i = 0; i < dias.length; i++) {
          var r = H.leToca(n, dias[i]);
          if (r && r.clave && ahora >= H.empieza(dias[i], r.clave) - ANTES && ahora < H.termina(dias[i], r.clave)) return { dia: dias[i], clave: r.clave };
        }
        return null;   // hoy no le toca ahora: no molesta
      }
    }
    t = H.turnoEn(ahora);
    return t && !t.cerrado ? { dia: t.dia, clave: t.clave } : null;
  }
  function yaLlego(t) {
    var l = json('palote_llegada'), p = l && String(l.id || '').split('|');
    return !!(p && p[0] === t.dia.replace(/-/g, '') && sinTilde(p[1]) === sinTilde(t.clave));
  }
  function pintar() {
    var t = !(leer('palote_encargado') === '1') && miTurno(), ver = !!(t && !yaLlego(t));
    if (!ver) { if (caja) caja.hidden = true; return; }
    if (!caja) {
      var nav = document.querySelector('main > nav'); if (!nav) return;
      caja = document.createElement('a'); caja.id = 'registrar'; caja.href = '/palote-centro/tareas/';
      nav.parentNode.insertBefore(caja, nav);
      var e = document.createElement('style');
      e.textContent = '#registrar{display:flex;align-items:center;gap:12px;margin:calc(8 * var(--u, 1px)) 0 2px;padding:12px 14px;border-radius:18px;background:linear-gradient(135deg,#2fc46f,#0f7a45);color:#fff;text-decoration:none;box-shadow:0 6px 18px rgba(15,122,69,.35);animation:regLate 1.8s infinite}' +
        '#registrar>i{font-style:normal;font-size:30px}#registrar span{flex:1;min-width:0}#registrar b{display:block;font-size:18px;line-height:1.2}#registrar small{display:block;font-size:14px;line-height:1.3;opacity:.95}#registrar em{flex:none;font-style:normal;font-weight:800;padding:8px 12px;border-radius:12px;background:#fff;color:#0f7a45}' +
        '#registrar[hidden]{display:none}@keyframes regLate{50%{box-shadow:0 0 0 6px rgba(47,196,111,.25),0 6px 18px rgba(15,122,69,.35)}}@media (prefers-reduced-motion: reduce){#registrar{animation:none}}';
      document.head.appendChild(e);
    }
    var H = window.Horarios, nom = (H && H.TURNOS[t.clave] && H.TURNOS[t.clave].nombre) || 'tu turno', yo = (leer('palote_soy') || '').trim().split(' ')[0];
    caja.innerHTML = '<i>👋</i><span><b>' + (yo ? yo + ', registrá' : 'Registrá') + ' tu turno</b><small>Entrá a Tareas, sacate la selfie y tocá Llegué (' + nom.toLowerCase() + ').</small></span><em>Ir ›</em>';
    caja.hidden = false;
  }
  function arrancar() { pintar(); setInterval(pintar, 60000); document.addEventListener('visibilitychange', function () { if (!document.hidden) pintar(); }); addEventListener('pageshow', pintar); document.addEventListener('palote-encargado', pintar); addEventListener('palote-soy', pintar); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar); else arrancar();
})();
