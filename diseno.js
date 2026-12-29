// Los tres diseños del menú del encargado: Tu día, Favoritos y Sala de control. Se turnan solos, uno por día, o queda fijo el que él elija
// (botón Cambiar diseño, abajo de todo). No cambia ningún link: usa los mismos botones de index.html y les agrega arriba lo importante (#vista).
// Estilos en diseno.css. Los datos salen de las mismas funciones que las pantallas; solo lee.
(function () {
  var VENCIMIENTOS = 'https://script.google.com/macros/s/AKfycbyvsWO52OXnhhgAKl9dRHUgiiPRYHQ9U2uEckssgEblSapCAhSx1cUePQkAiH30Op8kTQ/exec';
  var ZONA = 'America/Argentina/Buenos_Aires', RAIZ = '/palote-centro/';
  var ORDEN = ['dia', 'favoritos', 'control'], PRIMERO = '2026-12-28';   // ese día tocó Tu día, y siguen en orden
  var NOMBRE = { dia: 'Tu día', favoritos: 'Favoritos', control: 'Sala de control', siempre: 'El menú de antes' };
  var FAVORITOS = ['pagos', 'mis-tareas', 'heladeras', 'cierre', 'tareas', 'precios', 'vencimientos'];
  var CAJA = 'CENTRO (MATIAS)', VALE = 1800000, CADA = 120000;   // los datos guardados se muestran hasta media hora; al volver al menú se piden de nuevo a los 2 minutos
  var main = document.querySelector('main'), menu = document.getElementById('encargado'), vista, abajo, elegir, D = {}, pedidoEn = 0, ordenando = false, elegido = '';

  function leer(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function guardar(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function json(k, no) { try { return JSON.parse(leer(k)) || no; } catch (e) { return no; } }
  function hoy() { return new Date().toLocaleDateString('en-CA', { timeZone: ZONA }); }
  function hora() { return Number(new Date().toLocaleTimeString('es-AR', { hour: '2-digit', hourCycle: 'h23', timeZone: ZONA })); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function pesos(n) { return (n < 0 ? '-' : '') + '$ ' + String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+$)/g, '.'); }
  function grados(n) { return String(n).replace('.', ','); }
  function unos(n, uno, varios) { return n + ' ' + (n === 1 ? uno : varios); }
  function lindo(t) { return String(t || '').toLowerCase().replace(/(^|[\s(])\S/g, function (l) { return l.toUpperCase(); }); }
  function esEncargado() { return !menu.hidden; }

  function deHoy() { var n = Math.round((Date.parse(hoy()) - Date.parse(PRIMERO)) / 864e5) % 3; return ORDEN[(n + 3) % 3]; }
  function cual() { var f = leer('palote_diseno'); return NOMBRE[f] ? f : deHoy(); }

  // ---------- Los datos ----------
  // Cada respuesta que llega al menú se resume acá. Las que index.html ya pide se aprovechan; las demás se piden según el diseño.
  var RESUMIR = {
    verPagos: function (d) {
      D.pagos = { saldo: d.saldo, hoy: d.porPagar.filter(function (p) { return p.estado === 'HOY'; }).map(function (p) { return { n: lindo(p.proveedor || p.concepto), m: Number(p.final) || Number(p.estimado) || 0, caja: !p.desde || p.desde === CAJA }; }).sort(function (a, b) { return b.m - a.m; }) };
    },
    verMisTareas: function (d) {
      var v = json('palote_visitas', {}), l;
      if (d.hoy !== hoy()) return;
      v = v.dia === d.hoy ? v.rutas : {};
      l = d.tareas.filter(function (t) { return t.toca && t.cada === 'DIA'; });
      var quedan = l.filter(function (t) { return !t.hecha && !(t.alAbrir && !t.destildada && v[RAIZ + t.abre.toLowerCase() + '/']); });
      D.tareas = { libre: d.libre, total: l.length, quedan: quedan.map(function (t) { return { t: t.tarea, h: t.hora || '' }; }).sort(function (a, b) { return (a.h || '99') < (b.h || '99') ? -1 : 1; }) };
    },
    verTemperaturas: function (d) {
      D.heladeras = d.heladeras.map(function (h) { var u = h.ultima, sin = h.sinVer.filter(function (v) { return v.que === 'MAL'; })[0]; return { n: lindo(h.nombre).replace('Lacteos', 'Lácteos').replace('Sanguches', 'Sánguches'), rota: h.rota, min: h.min, max: h.max, g: u ? u.grados : null, mal: !!(u && u.mal), hora: u ? u.hora : '', aviso: sin ? { g: sin.grados, h: sin.hora } : null, mirar: h.sinVer.length }; });
    },
    verCierresCaja: function (d) { var c = d.cierres.filter(function (x) { return x.estado !== 'ANULADO'; })[0]; D.cierre = c ? { turno: c.turno, fecha: c.fecha, dif: c.efectivo, estado: c.estado } : {}; },
    verResumen: function (d) {
      D.equipo = d.equipo.error ? null : d.equipo.lugares.map(function (l) { var t = l.total + l.totalFotos; return { fecha: l.fecha, turno: l.turno, puesto: l.puesto, quien: lindo(l.quien), total: t, hechas: l.empezado ? t - l.sinHacer.length - l.fotosFaltan.length : 0, hora: l.hora, empezado: l.empezado, enviado: l.informe === 'ENVIADO' }; });
      if (!d.vencimientos.error) D.vencen = d.vencimientos.lista.length;
    },
    verPrecios: function (d) { D.precios = d.boletas.reduce(function (s, b) { return s + b.sinVer.length; }, 0); },
    verAvisos: function (d) { D.avisos = { n: d.nuevos, u: d.urgentes }; },
    verCobros: function (d) { D.cobros = d.equipo.filter(function (p) { return p.proximo && p.proximo.fecha <= hoy(); }).length; },
    verInsumos: function (d) { D.insumos = d.insumos.concat(d.fiambre || []).filter(function (i) { return i.pedir; }).length; },
    verCruce: function (d) { D.cruce = d.merma.length + d.pendientes.length; }
  };
  var PIDE = { dia: ['verPagos', 'verCierresCaja'], favoritos: ['verPagos', 'verCierresCaja', 'verResumen'], control: ['verPagos', 'verCierresCaja', 'verResumen'] }, PARTE = { verPagos: 'pagos', verCierresCaja: 'cierre', verResumen: 'equipo' };

  function recibir(f, d) {
    if (!RESUMIR[f] || !d) return;
    try { RESUMIR[f](d); if (D.fallo) delete D.fallo[f]; guardar('palote_vista', JSON.stringify({ t: Date.now(), dia: hoy(), d: D })); } catch (e) { return; }
    pintar();
  }
  function pedir(obliga) {
    var pin = leer('pinVenc'), pide = PIDE[cual()];
    if (!esEncargado() || !pin || !pide || !window.paloteRed || (!obliga && Date.now() - pedidoEn < CADA)) return;
    pedidoEn = Date.now();
    pide.forEach(function (f) {
      window.paloteRed.pedir('vencimientos', VENCIMIENTOS, f, f === 'verCierresCaja' ? [pin] : [pin, hoy()]).catch(function () { (D.fallo = D.fallo || {})[f] = true; pintar(); });
    });
  }
  // Mira pasar lo que pide index.html, sin pedirlo dos veces
  window.addEventListener('load', function () {
    if (!window.paloteRed) return;
    var original = window.paloteRed.pedir;
    window.paloteRed.pedir = function (app, url, f, a) { var p = original(app, url, f, a); p.then(function (d) { if (esEncargado()) recibir(f, d); }, function () {}); return p; };
    pedir();
  });
  function falta(f) { return D[PARTE[f]] ? '' : D.fallo && D.fallo[f] ? 'No se pudo leer' : 'Leyendo...'; }

  // ---------- Piezas ----------
  function boton(clave) { return menu.querySelector('a[href^="' + RAIZ + clave + '/"]:not(.ficha):not(.fila):not(.dato)'); }
  function dibujo(clave) { var b = boton(clave), s = b && b.querySelector('svg'); return s ? '<span class="ico" style="' + esc(b.getAttribute('style') || COLOR[clave] || '') + '">' + s.outerHTML + '</span>' : ''; }
  var COLOR = { 'mis-tareas': '--a:#e9f7ef;--b:#0f5c36', avisos: '--a:#ffe9b0;--b:#7d1030', cobros: '--a:#bfe8d0;--b:#0b4f2d' };
  // El logo del proveedor, si la pantalla Pagos ya los dejó guardados en este celular
  function logo(nombre) {
    var l = json('logosProveedores', {}), limpio = function (t) { return t.toUpperCase().normalize('NFD').replace(/[^A-Z0-9 ]/g, '').replace(/\s+/g, ' ').trim(); }, n = limpio(nombre), k;
    if (/PANELLA|PEPSI/.test(n)) n = 'QUILPE';
    k = n && Object.keys(l).filter(function (x) { var y = limpio(x.replace(/\.\w+$/, '')); return y === n || (y.length > 3 && n.length > 3 && (y.indexOf(n) === 0 || n.indexOf(y) === 0)); })[0];
    return k && /^data:image\//.test(l[k]) ? '<img src="' + esc(l[k]) + '" alt="">' : '';
  }
  function suma() { return D.pagos.hoy.reduce(function (s, p) { return s + p.m; }, 0); }
  function pagosHoy() { return !D.pagos ? falta('verPagos') : D.pagos.hoy.length ? pesos(suma()) : 'Nada hoy'; }
  function textoCierre() {
    var c = D.cierre, t;
    if (!c || !c.turno) return '';
    t = { 'MAÑANA': 'La mañana', TARDE: 'La tarde', NOCHE: 'La noche' }[c.turno] || 'El último turno';
    return c.estado === 'ESPERA' ? 'Al cierre de ' + t.toLowerCase() + ' le falta algo por cargar.' : t + (Math.round(c.dif) ? ' cerró con ' + pesos(c.dif) + ' de diferencia en efectivo.' : ' cerró sin diferencia en efectivo.');
  }
  function difCierre() { var c = D.cierre; return !c ? falta('verCierresCaja') : !c.turno ? 'Sin datos' : c.estado === 'ESPERA' || c.dif == null ? 'Falta cargar' : pesos(c.dif); }

  // ---------- 1. Tu día ----------
  // Lo primero: hasta tres cosas, de lo más urgente a lo que puede esperar. En su día libre, solo lo que está mal de verdad.
  function loPrimero() {
    var l = [], libre = D.tareas && D.tareas.libre;
    (D.heladeras || []).forEach(function (h) { if (h.aviso) l.push({ i: dibujo('heladeras'), t: h.n + ' a ' + grados(h.aviso.g) + ' grados', s: (h.aviso.g > h.max ? 'Máximo ' + h.max : 'Mínimo ' + h.min) + '°, leída ' + h.aviso.h, b: 'Ver', k: 'heladeras' }); });
    if (D.avisos && D.avisos.u) l.push({ i: dibujo('avisos'), t: unos(D.avisos.u, 'aviso urgente', 'avisos urgentes'), s: 'Lo mandó el equipo', b: 'Ver', k: 'avisos' });
    if (libre) return l.slice(0, 3);
    var p = D.pagos ? D.pagos.hoy : [];
    if (p.length === 1) l.push({ i: logo(p[0].n) || dibujo('pagos'), t: 'Pagar a ' + p[0].n, s: (p[0].m ? pesos(p[0].m) : 'Sin importe') + ', para hoy', b: 'Pagar', k: 'pagos', fuerte: 1 });
    else if (p.length) l.push({ i: logo(p[0].n) || dibujo('pagos'), t: 'Pagar ' + p.length + ' boletas', s: p.map(function (x) { return x.n; }).join(', '), b: 'Pagar', k: 'pagos', fuerte: 1 });
    if (D.cierre && D.cierre.estado === 'ESPERA') l.push({ i: dibujo('cierre'), t: 'Completar el cierre de caja', s: textoCierre(), b: 'Ver', k: 'cierre' });
    if (D.tareas) D.tareas.quedan.slice(0, 3).forEach(function (t) { l.push({ i: dibujo('mis-tareas'), t: t.t, s: t.h ? 'A las ' + t.h : 'Para hoy', b: 'Abrir', k: 'mis-tareas' }); });
    if (D.insumos) l.push({ i: dibujo('insumos'), t: 'Pedir ' + unos(D.insumos, 'insumo', 'insumos'), s: 'Bandejas, panes o fiambre', b: 'Ver', k: 'insumos' });
    if (D.precios) l.push({ i: dibujo('precios'), t: unos(D.precios, 'precio subió', 'precios subieron'), s: 'En las últimas boletas', b: 'Ver', k: 'precios' });
    return l.slice(0, 3);
  }
  function pintarDia() {
    var h = hora(), p = D.pagos, t = D.tareas, frase = [], caja, queda, l = loPrimero(), fecha = document.getElementById('fecha').textContent;
    if (t && t.libre) frase.push('Hoy es tu día libre.');
    else if (p && t) frase.push('Hoy ' + (p.hoy.length || t.quedan.length ? 'tenés ' + [p.hoy.length && unos(p.hoy.length, 'pago', 'pagos'), t.quedan.length && unos(t.quedan.length, 'tarea', 'tareas')].filter(Boolean).join(' y ') + '.' : 'no te queda nada pendiente.'));
    if (textoCierre()) frase.push(textoCierre());
    var html = '<div class="hero"><img class="agua" src="logo.png" alt=""><div class="cuando">' + esc(fecha) + '</div><h2>' + (h < 5 || h >= 20 ? 'Buenas noches' : h < 13 ? 'Buen día' : 'Buenas tardes') + ', Matias</h2><p>' + esc(frase.join(' ') || 'Leyendo tu día...') + '</p>';
    if (p) {
      caja = p.hoy.filter(function (x) { return x.caja; }).reduce(function (s, x) { return s + x.m; }, 0); queda = p.saldo - caja;
      html += '<a class="dato saldo" href="' + RAIZ + 'pagos/"><small>' + (caja ? queda < 0 ? 'Para pagar todo te faltan' : 'Después de pagar te quedan' : 'Tenés en efectivo') + '</small><b>' + pesos(caja ? Math.abs(queda) : p.saldo) + '</b><i class="barra"><i style="width:' + (p.saldo > 0 ? Math.min(100, caja / p.saldo * 100) : caja ? 100 : 0) + '%"></i></i><span><span>Pagás en efectivo ' + pesos(caja) + '</span><span>Tenés ' + pesos(p.saldo) + '</span></span></a>';
    } else html += '<a class="dato saldo" href="' + RAIZ + 'pagos/"><small>Efectivo</small><b>' + falta('verPagos') + '</b><i class="barra"></i><span>&nbsp;</span></a>';
    html += '</div><div class="primero"><h2>Lo primero</h2>' + (l.map(function (x) { return '<a class="fila" href="' + RAIZ + x.k + '/">' + x.i + '<span><b>' + esc(x.t) + '</b><small>' + esc(x.s) + '</small></span><em' + (x.fuerte ? ' class="fuerte"' : '') + '>' + x.b + '</em></a>'; }).join('') || '<p class="nada">' + (D.pagos || D.tareas ? 'Nada urgente por ahora.' : 'Leyendo...') + '</p>') + '</div>';
    return html;
  }

  // ---------- 2. Favoritos ----------
  function clavesDe() { var l = json('palote_favoritos', null); return Array.isArray(l) && l.length === 7 && l.every(function (k) { return boton(k); }) ? l : FAVORITOS; }
  function claveDe(a) { return a.getAttribute('href').replace(RAIZ, '').split('/')[0]; }
  function turnoAhora() { var H = window.Horarios; return H ? H.turnoEn(Date.now()) : null; }
  function lugares() { var t = turnoAhora(); return t && !t.cerrado && D.equipo ? D.equipo.filter(function (l) { return l.quien && l.fecha === t.dia && (l.turno === t.clave || t.junto.some(function (j) { return j.clave === l.turno; })); }) : []; }
  function dato(k) {   // [grande, chico]
    var l, h, n;
    if (k === 'pagos') return [pagosHoy(), D.pagos ? D.pagos.hoy.length ? unos(D.pagos.hoy.length, 'pago', 'pagos') + ' para hoy' : 'Efectivo ' + pesos(D.pagos.saldo) : 'Pagos de hoy'];
    if (k === 'mis-tareas') return !D.tareas ? ['Leyendo...', 'Lo tuyo de hoy'] : D.tareas.libre ? ['Día libre', 'Hoy no tenés tareas'] : [D.tareas.quedan.length ? (D.tareas.quedan.length === 1 ? 'Queda 1' : 'Quedan ' + D.tareas.quedan.length) : 'Todo hecho', D.tareas.total - D.tareas.quedan.length + ' de ' + D.tareas.total + ' hechas'];
    if (k === 'heladeras') { if (!D.heladeras) return ['Leyendo...', 'Temperaturas']; h = D.heladeras.filter(function (x) { return x.aviso; }); n = D.heladeras.filter(function (x) { return x.mirar; }).length; return h.length ? [h[0].n + ' ' + grados(h[0].aviso.g) + '°', h.length > 1 ? 'Y ' + (h.length - 1) + ' más fuera de lo normal' : 'Fuera de lo normal'] : [n ? unos(n, 'para mirar', 'para mirar') : 'Todo bien', n ? 'Falta foto o lectura' : 'Temperaturas']; }
    if (k === 'cierre') return [difCierre(), D.cierre && D.cierre.turno ? 'Diferencia, ' + { 'MAÑANA': 'mañana', TARDE: 'tarde', NOCHE: 'noche' }[D.cierre.turno] : 'Último cierre'];
    if (k === 'tareas') { l = lugares(); return !D.equipo ? [falta('verResumen'), 'Turno de ahora'] : l.length ? [l.reduce(function (s, x) { return s + x.hechas; }, 0) + ' de ' + l.reduce(function (s, x) { return s + x.total; }, 0), l.map(function (x) { return x.quien; }).join(' y ')] : ['Sin turno', 'Ahora no hay nadie']; }
    if (k === 'precios') return D.precios == null ? ['Leyendo...', 'Subas en las boletas'] : [D.precios ? unos(D.precios, 'suba', 'subas') : 'Sin subas', D.precios ? 'Sin ver' : 'Todo visto'];
    if (k === 'vencimientos') return D.vencen == null ? [falta('verResumen'), 'Próximos 7 días'] : [D.vencen ? unos(D.vencen, 'vence', 'vencen') : 'Ninguno', 'Próximos 7 días'];
    if (k === 'insumos') return D.insumos == null ? ['Leyendo...', 'Bandejas y panes'] : [D.insumos ? D.insumos + ' por pedir' : 'Al día', 'Bandejas y panes'];
    if (k === 'avisos') return !D.avisos ? ['Leyendo...', 'Del equipo'] : [D.avisos.n ? unos(D.avisos.n, 'nuevo', 'nuevos') : 'Sin nuevos', D.avisos.u ? unos(D.avisos.u, 'urgente', 'urgentes') : 'Del equipo'];
    if (k === 'cobros') return D.cobros == null ? ['Leyendo...', 'Pagos al equipo'] : [D.cobros ? D.cobros + ' por pagar' : 'Al día', 'Pagos al equipo'];
    if (k === 'resumen') return D.cruce ? [unos(D.cruce, 'aviso', 'avisos'), 'Vencimientos y stock'] : ['Ver el día', 'Todo el local'];
    return ['Abrir', ''];
  }
  function pintarFavoritos() {
    var l = clavesDe();
    menu.querySelectorAll('.grupo > a, #franjas > a').forEach(function (a) { a.classList.toggle('enficha', l.indexOf(claveDe(a)) >= 0); a.classList.toggle('marcada', ordenando && elegido === claveDe(a)); });
    main.classList.toggle('ordenando', ordenando);
    return '<div class="ordenar"><span role="status">' + (!ordenando ? 'Tus favoritos' : elegido ? 'Ahora tocá el lugar donde va' : 'Tocá el que querés mover') + '</span><button type="button" data-hace="ordenar">' + (ordenando ? 'Listo' : 'Ordenar') + '</button></div><div class="fichas">' + l.map(function (k) {
      var b = boton(k), d = dato(k);
      return '<a class="ficha' + (ordenando && elegido === k ? ' marcada' : '') + '" href="' + esc(b.getAttribute('href')) + '" style="' + esc(b.getAttribute('style') || COLOR[k] || '') + '"><span class="que">' + dibujo(k) + '<span>' + esc(b.querySelector('b').textContent) + '</span></span><span class="cuanto"><b>' + esc(d[0]) + '</b><small>' + esc(d[1]) + '</small></span></a>';
    }).join('') + '</div>';
  }
  function mover(k) {
    var l = clavesDe().slice(), i = l.indexOf(k), j = l.indexOf(elegido);
    if (!elegido || elegido === k) { elegido = elegido ? '' : k; return pintar(); }
    if (i < 0 && j < 0) { elegido = k; return pintar(); }   // los dos están abajo: cambia la elección
    if (i >= 0) l[i] = elegido;
    if (j >= 0) l[j] = k;
    elegido = '';
    guardar('palote_favoritos', JSON.stringify(l));
    pintar();
  }
  // En window y antes que nadie: mientras ordena, tocar un botón no abre la pantalla ni la cuenta como vista (visitas.js)
  window.addEventListener('click', function (e) {
    var a = ordenando && e.target.closest && e.target.closest('#encargado .ficha, #encargado .grupo > *, #franjas > a, #cobraHoy');
    if (!a) return;
    e.preventDefault(); e.stopPropagation();
    if (a.getAttribute('href') && a.id !== 'cobraHoy') mover(claveDe(a));
  }, true);

  // ---------- 3. Sala de control ----------
  function pintarControl() {
    var H = window.Horarios, ahora = Date.now(), t = turnoAhora(), html = '', l = lugares(), p;
    if (t) {
      html += '<div class="turnos">' + Object.keys(H.TURNOS).map(function (c) {
        var de = H.empieza(t.dia, c), a = H.termina(t.dia, c), va = Math.max(0, Math.min(1, (ahora - de) / (a - de))), n = c.charAt(0) + c.slice(1).toLowerCase(), corre = va > 0 && va < 1;
        return '<div class="' + (corre ? 'corre' : va === 1 ? 'fue' : '') + '">' + (corre ? '<i style="width:' + va * 100 + '%"></i>' : '') + '<b>' + n + '</b><small>' + esc(H.turnoDe(t.dia, c).horas) + '</small></div>';
      }).join('') + '</div>';
      if (!l.length && !t.cerrado && (p = H.planillaDe(t.dia))) l = [t].concat(t.junto).reduce(function (s, x) { return s.concat(H.gente(p, x.dia, x.clave)); }, []).filter(function (g) { return g.nombre; }).map(function (g) { return { quien: g.nombre, puesto: g.puesto, sin: true }; });
    }
    html += '<div class="gente">' + (l.map(function (x) {
      return '<a class="dato" href="' + RAIZ + 'resumen/"><span class="quien2"><i>' + esc(x.quien.charAt(0)) + '</i><span><b>' + esc(x.quien) + '</b><small>' + ({ CAJERO: 'Caja', FIAMBRERIA: 'Fiambrería' }[x.puesto] || esc(x.puesto)) + '</small></span></span>' +
        '<strong>' + (x.sin ? '-' : x.hechas) + '<small>' + (x.sin ? '' : ' de ' + x.total) + '</small></strong><i class="barra"><i style="width:' + (x.sin || !x.total ? 0 : x.hechas / x.total * 100) + '%"></i></i><small>' + (x.sin ? falta('verResumen') || 'Sin datos' : x.enviado ? 'Terminó y envió' : x.empezado ? 'Último avance ' + esc(x.hora) : 'Todavía no cargó nada') + '</small></a>';
    }).join('') || '<p class="nada">' + (t && t.cerrado ? 'El local está cerrado.' : falta('verResumen') || 'Sin datos del turno.') + '</p>') + '</div>';
    var hs = D.heladeras, mal = (hs || []).filter(function (h) { return h.aviso; });
    html += '<a class="dato frio" href="' + RAIZ + 'heladeras/"><span class="titulo"><b>Heladeras</b><small>' + (!hs ? 'Leyendo...' : mal.length ? esc(mal[0].n) + ' estuvo a ' + grados(mal[0].aviso.g) + '°' : 'Última lectura') + '</small></span><span class="tubos">' + (hs || []).map(function (h) {
      var sin = h.g == null, alto = sin ? 0 : h.mal ? 94 : Math.max(10, Math.min(80, 80 * (h.g - h.min) / (h.max - h.min)));
      return '<span class="' + (h.rota ? 'rota' : h.mal ? 'mal' : '') + '"><b>' + (h.rota ? 'Rota' : sin ? '-' : grados(h.g) + '°') + '</b><i><i style="height:' + (h.rota ? 0 : alto) + '%"></i></i><small>' + esc(h.n) + '</small></span>';
    }).join('') + '</span></a>';
    html += '<div class="plata"><a class="dato" href="' + RAIZ + 'pagos/"><small>Pagos de hoy</small><b>' + pagosHoy() + '</b></a><a class="dato" href="' + RAIZ + 'pagos/"><small>Efectivo</small><b>' + (D.pagos ? pesos(D.pagos.saldo) : falta('verPagos')) + '</b></a><a class="dato" href="' + RAIZ + 'cierre/"><small>Dif. último cierre</small><b>' + difCierre() + '</b></a></div>';
    return html;
  }

  // ---------- Armado ----------
  function pintar() {
    var c = cual();
    if (!esEncargado() || !vista || c === 'siempre') return;
    var html = c === 'dia' ? pintarDia() : c === 'favoritos' ? pintarFavoritos() : pintarControl();
    if (vista._html !== html) { vista.innerHTML = html; vista._html = html; }
  }
  function aplicar() {
    var c = cual(), si = esEncargado(), g;
    if (!si) { main.removeAttribute('data-diseno'); main.classList.remove('verapps', 'ordenando'); ordenando = false; D = {}; pedidoEn = 0; if (vista) { vista.innerHTML = ''; vista._html = ''; } if (abajo) abajo.hidden = true; return; }
    if (!vista) {
      vista = document.createElement('div'); vista.id = 'vista'; menu.insertBefore(vista, document.getElementById('franjas'));
      abajo = document.createElement('div'); abajo.id = 'abajo';
      abajo.innerHTML = '<button type="button" data-hace="apps" aria-expanded="false">Apps del equipo</button><a href="' + RAIZ + 'entradas/">Quién entró</a><button type="button" data-hace="elegir">Cambiar diseño</button>';
      menu.appendChild(abajo);
      g = json('palote_vista', null);
      if (g && g.dia === hoy() && Date.now() - g.t < VALE) { D = g.d || {}; delete D.fallo; }
    }
    abajo.hidden = false;
    if (c === 'siempre') main.removeAttribute('data-diseno'); else main.setAttribute('data-diseno', c);
    vista.hidden = c === 'siempre';
    if (c !== 'favoritos') { ordenando = false; elegido = ''; main.classList.remove('ordenando'); menu.querySelectorAll('.enficha, .marcada').forEach(function (a) { a.classList.remove('enficha', 'marcada'); }); }
    pintar();
    pedir();
  }
  function abrirElegir() {
    var fijo = NOMBRE[leer('palote_diseno')] ? leer('palote_diseno') : '';
    if (!elegir) { elegir = document.createElement('dialog'); elegir.id = 'elegirDiseno'; elegir.setAttribute('aria-label', 'Diseño del menú'); document.body.appendChild(elegir); elegir.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) { if (e.target === elegir) elegir.close(); return; }
      if (b.dataset.pone != null) { guardar('palote_diseno', b.dataset.pone || null); pedidoEn = 0; aplicar(); window.scrollTo(0, 0); }
      elegir.close();
    }); }
    elegir.innerHTML = '<h2>Diseño del menú</h2>' + [''].concat(ORDEN, 'siempre').map(function (k) { return '<button type="button" data-pone="' + k + '" aria-pressed="' + (k === fijo) + '"><b>' + (k ? NOMBRE[k] : 'Uno distinto cada día') + '</b><small>' + (k ? k === 'siempre' ? 'Como estaba, sin cambios' : 'Dejarlo fijo' : 'Hoy toca ' + NOMBRE[deHoy()]) + '</small></button>'; }).join('') + '<button type="button" class="cerrar">Cerrar</button>';
    elegir.showModal();
  }
  menu.addEventListener('click', function (e) {
    var b = e.target.closest('[data-hace]'), que = b && b.dataset.hace;
    if (que === 'ordenar') { ordenando = !ordenando; elegido = ''; pintar(); }
    if (que === 'elegir') abrirElegir();
    if (que === 'apps') { b.setAttribute('aria-expanded', main.classList.toggle('verapps')); if (main.classList.contains('verapps')) document.querySelector('main > nav').scrollIntoView({ block: 'end' }); }
  });
  document.addEventListener('palote-encargado', aplicar);   // lo manda index.html al entrar o salir de encargado
  function volver() { if (esEncargado() && !document.hidden) { aplicar(); } }
  window.addEventListener('pageshow', volver);
  document.addEventListener('visibilitychange', volver);
  setInterval(function () { if (!document.hidden && esEncargado() && !ordenando) { pintar(); if (Date.now() - pedidoEn > 300000) pedir(true); } }, 60000);   // con el menú abierto en la compu, se pone al día solo
  document.addEventListener('DOMContentLoaded', pintar);   // ya está horarios.js
})();
