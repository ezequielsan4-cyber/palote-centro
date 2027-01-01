// Protocolo de emergencia para el equipo (pedido de Matias, 1/1/2027).
// - Botón "🚨 Emergencia" en el inicio: cualquiera puede abrir los pasos de cada protocolo cuando quiera.
// - Cuando Matias activa uno desde el panel de Tareas, en todas las apps del equipo aparece arriba un aviso rojo que no se puede cerrar
//   hasta que él lo desactiva, y se abre solo la primera vez. Los tildes de cada paso quedan en ese celular, para esa emergencia.
// El estado lo guarda la app de Tareas (getEmergencia / panelEmergencia en Código.gs). Lo carga volver.js en cada app y el inicio directamente.
(function () {
  if (window.paloteEmergencia) return;
  window.paloteEmergencia = true;
  var TAREAS = 'https://script.google.com/macros/s/AKfycbyfN1qPSYJtqyH3oU8-DzAPR2FXJsUo1XF7VY0PLvSQCiBOa8ZfjAkGsHT0gfAIfIskBg/exec';
  var GUARDA = 'palote_emergencia', CADA = 60000, inicio = /\/palote-centro\/(index\.html)?$/.test(location.pathname);

  var P = window.PALOTE_PROTOCOLOS = {
    luz: {
      emoji: '⚡', titulo: 'Corte de luz', color: '#ffcf4a',
      frase: 'Con calma: primero cuidar el frío y la caja.',
      pasos: [
        ['🕐', 'Anotá la hora del corte', 'Tocá "Anotar hora" acá abajo. Sirve para saber cuánto aguantó el frío.', 'hora'],
        ['📲', 'Avisale a Matias', 'Mandale un WhatsApp o llamalo con la hora del corte. Si en 10 minutos no contesta, probá de nuevo.'],
        ['🚫', 'No abras heladeras ni freezers', 'Cerradas aguantan unas 4 horas, y un freezer lleno hasta un día. Pegá un cartel de "No abrir" y vendé lo que está afuera.'],
        ['🔌', 'Desenchufá lo delicado', 'Computadora, máquina de fiambre, horno y microondas, para que no se quemen cuando vuelva la luz. Dejá una lámpara enchufada para darte cuenta cuando vuelve.'],
        ['💵', 'Cuidá la caja', 'Cajón cerrado y nunca la dejes sola. El posnet puede andar con batería y datos; si no anda, cobrá en efectivo o transferencia y anotá cada venta en un papel (producto y monto).'],
        ['🔦', 'Si está oscuro', 'Usá la linterna del celular y dejá cerrado el depósito. Si no se puede atender seguro, cerrá la puerta y esperá lo que diga Matias.'],
        ['📸', 'A las 2 horas sin luz', 'Sacá foto del termómetro de cada heladera y freezer y mandásela a Matias.'],
        ['✅', 'Cuando vuelva la luz', 'Anotá la hora, enchufá de a un equipo por vez, mirá las temperaturas a la media hora y cargá las ventas anotadas. Si los helados están blandos, seguí el protocolo de freezer.', 'vuelve']
      ]
    },
    freezer: {
      emoji: '🍦', titulo: 'Falla de freezer', color: '#6cc8ff',
      frase: 'Rápido: los helados son lo primero que se pierde.',
      pasos: [
        ['📸', 'Foto del termómetro y la hora', 'Si marca más de -15° o los helados están blandos, es emergencia. Tocá "Anotar hora".', 'hora'],
        ['📲', 'Avisale a Matias ya', 'Mandale la foto por WhatsApp o llamalo.'],
        ['🔍', 'Revisá lo simple', 'Que esté enchufado, la tapa bien cerrada, que no haya hielo trabando la tapa y que la perilla no se haya movido.'],
        ['🧊', '1ª opción: hacé lugar', 'Acomodá el freezer de hielo y el de rebozados para hacer espacio, y pasá primero los helados, después el resto de los congelados.'],
        ['⚡', 'Pasá todo rápido', 'Abrí las tapas lo menos posible. Lo que ya se derritió y perdió la forma no se vende: separalo y avisale a Matias.'],
        ['🚚', '2ª opción: a Palote Llama', 'Si no entra todo, se manda a Palote sucursal Llama. Poné los productos en cajas o conservadoras, anotá qué va y cuánto, y coordiná con Matias quién lo lleva.'],
        ['🪧', 'Cartel de "No usar"', 'Pegalo en el freezer que falla. No lo desenchufes ni lo vacíes del todo sin que Matias diga.'],
        ['📝', 'Anotá lo que se movió', 'Qué producto, cuánto, a dónde (hielo, rebozados o Llama) y a qué hora. Mandale la lista a Matias.']
      ]
    }
  };

  function leer(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function guardar(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function json(k) { try { return JSON.parse(leer(k)); } catch (e) { return null; } }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function hhmm(ms) { return new Date(ms).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Argentina/Buenos_Aires' }); }
  function encargado() { return /encargado/i.test(location.search) || !!document.querySelector('link[href$="/palote-centro/encargado.css"]') || (inicio && leer('palote_encargado') === '1'); }

  var estilo = document.createElement('style');
  estilo.textContent =
    '#pcEmBanda{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 6px);z-index:2147483100;display:flex;align-items:center;gap:10px;padding:10px 14px;border:0;border-radius:16px;background:#d7192d;color:#fff;font:700 15px/1.25 Roboto,"Segoe UI",Arial,sans-serif;text-align:left;box-shadow:0 6px 20px rgba(160,0,20,.45);animation:pcEmLate 1.4s infinite}' +
    '#pcEmBanda b{font-size:22px}#pcEmBanda span{flex:1}#pcEmBanda small{display:block;font-weight:500;font-size:13px;opacity:.95}' +
    '@keyframes pcEmLate{50%{box-shadow:0 0 0 7px rgba(215,25,45,.25),0 6px 20px rgba(160,0,20,.45)}}' +
    'body.pcEmHay{padding-top:76px!important}' +
    '.pcEmInicio #pcEmBanda{top:calc(env(safe-area-inset-top) + 8px)}' +
    '#pcEmVer{position:fixed;inset:0;z-index:2147483200;overflow:auto;background:#1a0408;color:#fff;font:16px/1.4 Roboto,"Segoe UI",Arial,sans-serif;padding:calc(env(safe-area-inset-top) + 14px) 16px calc(env(safe-area-inset-bottom) + 24px)}' +
    '#pcEmVer .tope{display:flex;align-items:center;justify-content:space-between;gap:10px}#pcEmVer .tope button{width:auto!important;flex:none;border:0;border-radius:12px;min-height:44px;padding:0 16px;background:rgba(255,255,255,.14);color:#fff;font:700 15px Roboto,Arial,sans-serif}' +
    '#pcEmVer h2{margin:10px 0 2px;font-size:26px;line-height:1.15}#pcEmVer .frase{margin:0 0 6px;color:#ffd0d6;font-weight:600}' +
    '#pcEmVer .activa{display:inline-block;margin:4px 0 8px;padding:4px 10px;border-radius:999px;background:#d7192d;font-size:13px;font-weight:700;animation:pcEmLate 1.4s infinite}' +
    '#pcEmVer .nota{margin:6px 0 10px;padding:10px 12px;border-radius:12px;background:rgba(255,207,74,.16);color:#ffe7a6;font-weight:600}' +
    '#pcEmVer ol{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:8px}' +
    '#pcEmVer li{display:grid;grid-template-columns:44px 1fr;gap:10px;padding:12px;border-radius:16px;background:rgba(255,255,255,.07);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.08)}' +
    '#pcEmVer li>i{font-style:normal;display:grid;place-items:center;width:44px;height:44px;border-radius:14px;background:rgba(255,255,255,.1);font-size:24px}' +
    '#pcEmVer li b{display:block;font-size:17px}#pcEmVer li p{margin:3px 0 0;color:#f2dfe2;font-size:14.5px}' +
    '#pcEmVer li .acc{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}#pcEmVer li .acc button{width:auto!important;border:0;border-radius:10px;min-height:40px;padding:0 12px;background:rgba(255,255,255,.14);color:#fff;font:700 14px Roboto,Arial,sans-serif}' +
    '#pcEmVer li.hecho{background:rgba(47,196,111,.16);box-shadow:inset 0 0 0 1.5px rgba(47,196,111,.6)}#pcEmVer li.hecho .listo{background:#2fc46f;color:#06301a}' +
    '#pcEmVer .elegir{display:grid;gap:10px;margin-top:14px}#pcEmVer .elegir button{width:100%;display:flex;align-items:center;gap:14px;padding:16px;border:0;border-radius:18px;background:rgba(255,255,255,.08);color:#fff;text-align:left;font:700 18px Roboto,Arial,sans-serif}' +
    '#pcEmVer .elegir button i{font-style:normal;font-size:32px}#pcEmVer .elegir small{display:block;font-size:14px;font-weight:500;color:#f2dfe2}' +
    '#pcEmBoton{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:44px;margin-top:8px;border:2px solid #ff5b6b;border-radius:16px;background:rgba(215,25,45,.16);color:#fff;font:700 16px Roboto,"Segoe UI",Arial,sans-serif}';

  var estado = json(GUARDA + '_estado');   // { tipo, desde, nota }
  function tildes(e) { return json(GUARDA + '_tildes_' + (e ? e.tipo + e.desde : 'libre')) || {}; }
  function tildar(e, k, v) { var t = tildes(e); t[k] = v; guardar(GUARDA + '_tildes_' + (e ? e.tipo + e.desde : 'libre'), JSON.stringify(t)); }

  function verProtocolo(tipo) {
    var p = P[tipo], e = estado && estado.tipo === tipo ? estado : null, t = tildes(e), v = document.getElementById('pcEmVer');
    if (!v) { v = document.createElement('div'); v.id = 'pcEmVer'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); document.body.appendChild(v); }
    v.innerHTML = '<div class="tope"><strong>🚨 Protocolo de emergencia</strong><button type="button" data-em="cerrar">Cerrar</button></div>' +
      '<h2>' + p.emoji + ' ' + esc(p.titulo) + '</h2><p class="frase">' + esc(p.frase) + '</p>' +
      (e ? '<span class="activa">Activado por Matias a las ' + hhmm(e.desde) + '</span>' : '') + (e && e.nota ? '<div class="nota">📝 Matias: ' + esc(e.nota) + '</div>' : '') +
      '<ol>' + p.pasos.map(function (s, i) {
        var k = 'p' + i, hecho = t[k], extra = s[3] && t[k + 'h'] ? ' · ' + (s[3] === 'vuelve' ? 'volvió' : 'anotada') + ' a las ' + t[k + 'h'] : '';
        return '<li class="' + (hecho ? 'hecho' : '') + '"><i>' + s[0] + '</i><div><b>' + (i + 1) + '. ' + esc(s[1]) + esc(extra) + '</b><p>' + esc(s[2]) + '</p><div class="acc">' +
          (s[3] ? '<button type="button" data-em="hora" data-k="' + k + '">🕐 ' + (s[3] === 'vuelve' ? 'Volvió la luz' : 'Anotar hora') + '</button>' : '') +
          '<button type="button" class="listo" data-em="listo" data-k="' + k + '">' + (hecho ? '✓ Hecho' : 'Marcar hecho') + '</button></div></div></li>';
      }).join('') + '</ol>';
    v.dataset.tipo = tipo; v.hidden = false; document.documentElement.style.overflow = 'hidden';
  }
  function verElegir() {
    var v = document.getElementById('pcEmVer');
    if (!v) { v = document.createElement('div'); v.id = 'pcEmVer'; v.setAttribute('role', 'dialog'); document.body.appendChild(v); }
    v.innerHTML = '<div class="tope"><strong>🚨 Protocolo de emergencia</strong><button type="button" data-em="cerrar">Cerrar</button></div><h2>¿Qué pasa?</h2><p class="frase">Elegí y seguí los pasos. Ante la duda, avisale a Matias.</p><div class="elegir">' +
      Object.keys(P).map(function (k) { return '<button type="button" data-em="ver" data-tipo="' + k + '"><i>' + P[k].emoji + '</i><span>' + esc(P[k].titulo) + '<small>' + esc(P[k].frase) + '</small></span></button>'; }).join('') + '</div>';
    v.hidden = false; document.documentElement.style.overflow = 'hidden';
  }
  function cerrar() { var v = document.getElementById('pcEmVer'); if (v) v.hidden = true; document.documentElement.style.overflow = ''; if (estado) guardar(GUARDA + '_visto', estado.tipo + estado.desde); }

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-em], #pcEmBanda, #pcEmBoton');
    if (!b) return;
    var v = document.getElementById('pcEmVer'), tipo = v && v.dataset.tipo, e = estado && estado.tipo === tipo ? estado : null;
    if (b.id === 'pcEmBanda') return verProtocolo(estado.tipo);
    if (b.id === 'pcEmBoton') return estado ? verProtocolo(estado.tipo) : verElegir();
    var que = b.dataset.em;
    if (que === 'cerrar') cerrar();
    if (que === 'ver') verProtocolo(b.dataset.tipo);
    if (que === 'listo') { tildar(e, b.dataset.k, !tildes(e)[b.dataset.k]); verProtocolo(tipo); }
    if (que === 'hora') { tildar(e, b.dataset.k + 'h', hhmm(Date.now())); tildar(e, b.dataset.k, true); verProtocolo(tipo); }
  });

  function pintar() {
    if (!document.body) return;
    var banda = document.getElementById('pcEmBanda'), hay = !!(estado && P[estado.tipo]) && !encargado();
    document.body.classList.toggle('pcEmHay', hay); document.body.classList.toggle('pcEmInicio', inicio);
    if (!hay) { if (banda) banda.remove(); return; }
    var p = P[estado.tipo];
    if (!banda) { banda = document.createElement('button'); banda.type = 'button'; banda.id = 'pcEmBanda'; document.body.appendChild(banda); }
    banda.innerHTML = '<b>🚨</b><span>EMERGENCIA: ' + esc(p.titulo) + '<small>Matias lo activó a las ' + hhmm(estado.desde) + '. Tocá para ver qué hacer.</small></span><b>' + p.emoji + '</b>';
    if (leer(GUARDA + '_visto') !== estado.tipo + estado.desde && !document.getElementById('pcEmVer')) { verProtocolo(estado.tipo); if (navigator.vibrate) navigator.vibrate([400, 150, 400]); }   // se abre sola hasta que la cierran una vez
  }
  function botonInicio() {   // en el inicio de los chicos, abajo de las apps
    if (!inicio || document.getElementById('pcEmBoton')) return;
    var nav = document.querySelector('main > nav'); if (!nav) return;
    var b = document.createElement('button'); b.type = 'button'; b.id = 'pcEmBoton'; b.innerHTML = '🚨 Emergencia: corte de luz o freezer';
    nav.parentNode.insertBefore(b, nav.nextSibling);
    document.addEventListener('palote-encargado', function () { b.hidden = encargado(); });
    b.hidden = encargado();
  }
  function consultar() {
    if (document.hidden) return;
    fetch(TAREAS, { method: 'POST', credentials: 'omit', body: JSON.stringify({ f: 'getEmergencia', a: [] }) }).then(function (r) { return r.json(); }).then(function (r) {
      if (!r || r.ok === false) return;
      estado = r.r && r.r.tipo ? r.r : null;
      guardar(GUARDA + '_estado', estado ? JSON.stringify(estado) : null);
      pintar();
    }).catch(function () {});
  }
  function arrancar() {
    if (!document.body) return setTimeout(arrancar, 50);
    document.head.appendChild(estilo);
    botonInicio(); pintar(); consultar();
    setInterval(consultar, CADA);
    document.addEventListener('visibilitychange', consultar);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar); else arrancar();
  window.paloteEmergenciaPrueba = function (tipo, nota) { estado = tipo ? { tipo: tipo, desde: Date.now(), nota: nota || '' } : null; pintar(); };
})();
