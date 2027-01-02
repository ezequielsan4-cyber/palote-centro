// Dibuja la foto del día para el jefe (datos de verFotoDia en Resumen.gs de Vencimientos): asistencia, tareas, temperaturas y avisos.
// imagenFotoDia(d) → promesa con el JPG. Los turnos que no cuentan (cerraron antes) salen en gris, nunca como falta.
window.imagenFotoDia = (function () {
  var LETRA = 'Roboto, "Segoe UI", Arial, sans-serif', AN = 1080, M = 28, P = 28;
  var PUESTO = { CAJERO: ['💵', 'Caja'], FIAMBRERIA: ['🥓', 'Fiambrería'] }, TURNO = { 'MAÑANA': 'mañana', TARDE: 'tarde', NOCHE: 'noche' };
  var HEL = { GASEOSAS: ['🥤', 'Gaseosas'], CERVEZA: ['🍺', 'Cerveza'], JUGOS: ['🧃', 'Jugos'], HELADOS: ['🍦', 'Helados'], LACTEOS: ['🥛', 'Lácteos'], FIAMBRES: ['🥓', 'Fiambres'], SANGUCHES: ['🥪', 'Sánguches'] };
  var TAG = { ok: ['#dff5e8', '#0e7a45'], mal: ['#ffe3df', '#c0281c'], aviso: ['#fff1d6', '#9a5b00'], gris: ['#efe8eb', '#6b5a61'] };

  function nom(t) { t = String(t || ''); return t ? t.charAt(0) + t.slice(1).toLowerCase() : 'Sin asignar'; }
  function num(n) { return (Math.round(n * 10) / 10).toString().replace('.', ','); }
  function largo(f) { return new Date(f + 'T12:00:00Z').toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).replace(',', ''); }
  function corto(f) { return f.slice(8, 10) + '/' + f.slice(5, 7) + '/' + f.slice(0, 4); }
  function cuantos(n, uno, varios) { return n + ' ' + (n === 1 ? uno : varios); }
  function turnoDe(l, d) { return l.fecha !== d.fecha && l.turno === 'NOCHE' ? 'noche de ayer' : 'turno ' + TURNO[l.turno] + (l.momento === 'ahora' ? ' (en curso)' : ''); }
  // La noche de esa fecha entra aunque siga en curso: sus avisos nunca quedan afuera
  function enCurso(d) { return lista(d.equipo).some(function (l) { return l.momento === 'ahora' || l.momento === 'recien'; }); }
  function lista(x) { return x && !x.error ? x : []; }

  // Cada renglón: [emoji, título, detalle, [texto de la etiqueta, color]]
  function asistencia(d) {
    var A = lista(d.asistencia), r = [];
    lista(d.equipo).forEach(function (l) {
      if (l.momento === 'antes') return;
      var p = PUESTO[l.puesto] || ['👤', l.puesto], a = A.filter(function (x) { return x.fecha === l.fecha && x.turno === l.turno && x.puesto === l.puesto; })[0];
      var t = nom(l.quien) + ' · ' + p[1];
      if (a) r.push([p[0], nom(a.quien) + ' · ' + p[1], 'Marcó Llegué ' + a.llego + ' (entraba ' + a.inicio + ') · ' + turnoDe(l, d), a.tarde > 10 ? [a.tarde + ' min tarde', 'mal'] : ['A horario', 'ok']]);
      else if (l.sinTareas) r.push([p[0], t, 'Cerraron antes por las fiestas · ' + turnoDe(l, d), ['No cuenta', 'gris']]);
      else r.push([p[0], t, 'No marcó Llegué en Tareas · ' + turnoDe(l, d), ['Sin marcar', 'aviso']]);
    });
    return r;
  }
  function tareas(d) {
    return lista(d.equipo).filter(function (l) { return l.momento !== 'antes'; }).map(function (l) {
      var p = PUESTO[l.puesto] || ['👤', l.puesto], t = nom(l.quien) + ' · ' + p[1], q = turnoDe(l, d);
      if (l.sinTareas) return [p[0], t, 'Cerraron a las 20: este turno no lleva tareas · ' + q, ['No cuenta', 'gris']];
      if (l.sinAcceso) return [p[0], t, 'Todavía no tenía acceso a Tareas · ' + q, ['No cuenta', 'gris']];
      if (l.informe === 'ENVIADO') {
        var falta = [];
        if (l.sinHacer) falta.push(cuantos(l.sinHacer, 'tarea sin hacer', 'tareas sin hacer'));
        if (l.fotosFaltan) falta.push(cuantos(l.fotosFaltan, 'foto faltante', 'fotos faltantes'));
        return [p[0], t, 'Enviado ' + l.hora + ' · ' + (falta.length ? falta.join(', ') : 'todo hecho') + ' · ' + q, falta.length ? ['Revisar', 'aviso'] : ['Completo', 'ok']];
      }
      if (l.momento === 'ahora') return [p[0], t, (l.empezado ? (l.total - l.sinHacer) + ' de ' + cuantos(l.total, 'tarea marcada', 'tareas marcadas') + ' hasta ahora' : 'Todavía no abrió las tareas') + ' · ' + q, ['En curso', 'gris']];
      if (l.momento === 'recien') return [p[0], t, 'Terminó hace poco, el informe puede estar por llegar · ' + q, ['Por llegar', 'gris']];
      if (l.empezado) return [p[0], t, 'Empezó las tareas y no envió el informe · ' + q, ['No envió', 'mal']];
      return [p[0], t, 'No cargó las tareas · ' + q, ['No envió', 'mal']];
    });
  }
  function avisos(d) {
    var r = lista(d.avisos).map(function (a) { return ['⚠️', a.que.charAt(0).toUpperCase() + a.que.slice(1) + ': ' + num(a.grados) + '°', 'Lo marcó ' + nom(a.quien) + (a.hora ? ' a las ' + a.hora : ''), ['Aviso', 'mal']]; });
    if (!r.length && !(d.avisos && d.avisos.error)) r.push(['❄️', 'Sin avisos de temperatura', 'La app no marcó ningún aviso en las fotos' + (enCurso(d) ? ' hasta ahora' : ''), ['Sin avisos', 'ok']]);
    return r;
  }

  return function (d) {
    var c = document.createElement('canvas'), g = c.getContext('2d');
    var A = asistencia(d), T = tareas(d), W = avisos(d), H = lista(d.temperaturas).sort(function (a, b) { return Object.keys(HEL).indexOf(a.heladera) - Object.keys(HEL).indexOf(b.heladera); });
    var FILA = 86, CAB = 62, TOP = 300, FILA_H = 96, filasH = Math.ceil(H.length / 2);
    // [título, aclaración, renglones o null para las temperaturas, alto]
    var secciones = [['👥 Asistencia', '', A], ['✅ Tareas y fotos', 'sin tu evaluación todavía', T], ['🌡️ Temperaturas', 'lo más bajo y lo más alto', null], ['🚨 Avisos', '', W]]
      .map(function (s) { s[3] = s[2] === null ? (H.length ? CAB + filasH * FILA_H + 16 : 0) : (s[2].length ? CAB + s[2].length * FILA + 16 : 0); return s; })
      .filter(function (s) { return s[3]; });
    var total = TOP + 22 + secciones.reduce(function (n, s) { return n + s[3] + 22; }, 0) + 60;
    c.width = AN; c.height = total;
    g.textBaseline = 'middle';

    function texto(t, x, y, tam, color, peso, ancho, alin) {
      t = String(t); g.textAlign = alin || 'left';
      do { g.font = (peso || 400) + ' ' + tam + 'px ' + LETRA; tam--; } while (ancho && tam > 14 && g.measureText(t).width > ancho);
      g.fillStyle = color; g.fillText(t, x, y);
    }
    function redondo(x, y, an, al, r, color) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + an, y, x + an, y + al, r); g.arcTo(x + an, y + al, x, y + al, r); g.arcTo(x, y + al, x, y, r); g.arcTo(x, y, x + an, y, r); g.closePath(); g.fillStyle = color; g.fill(); }
    function etiqueta(e, xDer, y) {
      var k = TAG[e[1]]; g.font = '700 25px ' + LETRA; var an = g.measureText(e[0]).width + 30;
      redondo(xDer - an, y - 21, an, 42, 21, k[0]); texto(e[0], xDer - an / 2, y + 1, 25, k[1], 700, 0, 'center');
      return an;
    }

    g.fillStyle = '#f7eef2'; g.fillRect(0, 0, AN, total);
    var grad = g.createLinearGradient(0, 0, AN, TOP);
    grad.addColorStop(0, '#6d0f36'); grad.addColorStop(.6, '#b3194f'); grad.addColorStop(1, '#e8506e');
    g.fillStyle = grad; g.beginPath(); g.moveTo(0, 0); g.lineTo(AN, 0); g.lineTo(AN, TOP - 52); g.arcTo(AN, TOP, AN - 52, TOP, 52); g.lineTo(52, TOP); g.arcTo(0, TOP, 0, TOP - 52, 52); g.closePath(); g.fill();
    texto('PALOTE CENTRO', P + 16, 66, 60, '#fff', 800);
    texto('Resumen del día · ' + largo(d.fecha) + (enCurso(d) ? ' · la noche sigue en curso' : ''), P + 16, 122, 30, '#ffd6e3', 600, AN - 2 * P - 32);
    var L = lista(d.equipo), enviados = L.filter(function (l) { return l.informe === 'ENVIADO' && !l.sinTareas; }).length;
    var cuentan = L.filter(function (l) { return !l.sinTareas && !l.sinAcceso && (l.momento === 'paso' || l.informe === 'ENVIADO'); }).length, lecturas = H.reduce(function (s, h) { return s + h.lecturas; }, 0), nav = lista(d.avisos).length;
    var kpi = [[enviados + ' de ' + cuentan, 'informes enviados'], [String(lecturas), 'temperaturas leídas'], [String(nav), nav === 1 ? 'aviso de heladera' : 'avisos de heladera']];
    var kan = (AN - 2 * P - 32 - 2 * 16) / 3;
    kpi.forEach(function (k, i) { var x = P + 16 + i * (kan + 16); redondo(x, 162, kan, 104, 26, 'rgba(255,255,255,.16)'); texto(k[0], x + 20, 198, 46, '#fff', 800, kan - 40); texto(k[1], x + 20, 242, 23, '#ffe3ec', 600, kan - 40); });

    var y = TOP + 22;
    secciones.forEach(function (s) {
      redondo(M, y, AN - 2 * M, s[3], 36, '#fff');
      texto(s[0], M + P, y + 38, 34, '#2b0616', 800);
      if (s[1]) texto(s[1], AN - M - P, y + 40, 24, '#7a4a5e', 600, 420, 'right');
      var z = y + CAB;
      if (s[2] === null) {
        var an = (AN - 2 * M - 2 * P - 16) / 2;
        H.forEach(function (h, i) {
          var e = HEL[h.heladera] || ['🧊', nom(h.heladera)], x = M + P + (i % 2) * (an + 16), zz = z + Math.floor(i / 2) * FILA_H;
          redondo(x, zz, an, 84, 26, '#cfe6fb'); redondo(x + 3, zz + 3, an - 6, 78, 24, '#f4f9ff');
          texto(e[0] + ' ' + e[1], x + 20, zz + 28, 30, '#2b0616', 700, an - 40);
          texto(num(h.min) + '° a ' + num(h.max) + '° · ' + cuantos(h.lecturas, 'lectura', 'lecturas'), x + 20, zz + 60, 24, '#4d5b6b', 600, an - 40);
        });
      } else s[2].forEach(function (f, i) {
        var fy = z + i * FILA + FILA / 2;
        if (i) { g.fillStyle = '#f3e2e9'; g.fillRect(M + P, z + i * FILA, AN - 2 * M - 2 * P, 2); }
        texto(f[0], M + P + 26, fy, 44, '#000', 400, 0, 'center');
        var an2 = etiqueta(f[3], AN - M - P, fy);
        texto(f[1], M + P + 70, fy - 16, 31, '#2b0616', 700, AN - 2 * M - 2 * P - 90 - an2);
        texto(f[2], M + P + 70, fy + 20, 24, '#7a4a5e', 400, AN - 2 * M - 2 * P - 90 - an2);
      });
      y += s[3] + 22;
    });
    var faltan = ['equipo', 'asistencia', 'temperaturas', 'avisos'].filter(function (k) { return d[k] && d[k].error; });
    texto((faltan.length ? 'No se pudo leer: ' + faltan.join(', ') + ' · ' : '') + 'Armado por la app de Palote Centro · ' + corto(d.fecha) + (d.hoy || enCurso(d) ? ' · datos de las ' + d.hora : ''), AN / 2, y + 16, 23, '#7a4a5e', 600, AN - 80, 'center');
    return new Promise(function (bien) { c.toBlob(bien, 'image/jpeg', .92); });
  };
})();
