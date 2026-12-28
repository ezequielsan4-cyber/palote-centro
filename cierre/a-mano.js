// Cierre de caja cargado a mano: aparece solo cuando el lector de fotos no pudo leer los tickets. Las dos fotos se mandan igual.
// Lo revisa y lo guarda FOTO TICKET (revisarMano_). Usa las ayudas de encargado.js.
(function () {
  var E = window.Encargado, crear = E.crear, LIMITE = 2;   // el total del posnet y la suma pueden diferir en centavos
  var PARTES = [
    ['🧾 Del ticket de caja', [['ingresos_fondos', 'Efectivo: Apertura'], ['egresos_fondos', 'Efectivo: Retiro'], ['ventas_efectivo', 'Efectivo: Venta'], ['efectivo_rendido', 'Efectivo: Rendición'], ['posnet_caja', 'Tarjetas de crédito: Venta']]],
    ['💳 Del ticket de posnet', [['point_debito', 'Débito'], ['point_credito', 'Crédito'], ['point_qr', 'Código QR'], ['point_prepaga', 'Prepaga'], ['posnet_posnet', 'TOTAL']]]
  ];
  var SI_HAY = [['ventas_cta_cte', 'Personas Palote: Venta'], ['rendicion_cta_cte', 'Personas Palote: Rendición'], ['ventas_rappi', 'Rappi: Venta'], ['notas_credito', 'Notas de crédito']];
  var MEDIOS = ['point_debito', 'point_credito', 'point_qr', 'point_prepaga'];

  // El turno que acaba de cerrar, con la misma regla de la planilla
  function sugerido() {
    var d = new Date(), m = d.getHours() * 60 + d.getMinutes(), t = m <= 120 ? 'TARDE' : m <= 540 ? 'NOCHE' : m <= 1020 ? 'MAÑANA' : 'TARDE';
    if (m <= 540) d.setDate(d.getDate() - 1);
    return { fecha: d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2), turno: t };
  }

  // donde: dónde se dibuja. cajeros: los nombres que ya mandaron cierres. mandar(datos, pisar): devuelve una promesa.
  window.cierreAMano = function (donde, cajeros, mandar) {
    var f = crear('form', '', 'efectivo aMano'), campos = {}, s = sugerido(), aviso = crear('p', '', 'dice'), suma = crear('p', '', 'dif'), b = crear('button', 'Guardar el cierre'), fecha = crear('input'), turno = crear('select'), cajero = crear('input'), lista = crear('datalist'), mas = crear('details'), pisar = false;
    function rotulo(texto, c) { var l = crear('label', texto); l.append(c); return l; }
    function plata(x) {
      var c = crear('input'); c.type = 'text'; c.inputMode = 'decimal'; c.autocomplete = 'off'; c.maxLength = 16; c.placeholder = '$';
      E.campoPlata(c); campos[x[0]] = { c: c, que: x[1] };
      return rotulo(x[1], c);
    }
    function valor(k) { var t = campos[k].c.value.trim(); return t ? E.numero(t) : null; }

    fecha.type = 'date'; fecha.value = s.fecha; fecha.required = true;
    ['MAÑANA', 'TARDE', 'NOCHE'].forEach(function (t) { var o = crear('option', t.charAt(0) + t.slice(1).toLowerCase()); o.value = t; turno.append(o); }); turno.value = s.turno;
    lista.id = 'cajerosAMano'; cajeros.forEach(function (n) { var o = crear('option'); o.value = n; lista.append(o); });
    cajero.setAttribute('list', lista.id); cajero.autocomplete = 'off'; cajero.maxLength = 40; cajero.autocapitalize = 'words';
    suma.setAttribute('role', 'status'); aviso.setAttribute('role', 'status');
    f.append(crear('h3', '✍️ Cargar los importes a mano'), crear('p', 'Copialos de los dos tickets. Si algo no figura, poné 0. Las fotos se guardan igual.', 'nota'), rotulo('Fecha en que empezó el turno', fecha), rotulo('Turno', turno), rotulo('Cajero', cajero), lista);
    PARTES.forEach(function (p) { f.append(crear('h4', p[0])); p[1].forEach(function (x) { f.append(plata(x)); }); });
    f.append(suma); mas.append(crear('summary', 'Personas Palote, Rappi y notas de crédito')); SI_HAY.forEach(function (x) { mas.append(plata(x)); });
    f.append(mas, aviso, b);

    function mirar() {
      var v = MEDIOS.map(valor), t = valor('posnet_posnet'), d;
      pisar = false; b.textContent = 'Guardar el cierre'; aviso.textContent = ''; suma.textContent = '';
      if (t === null || isNaN(t) || v.some(function (n) { return n === null || isNaN(n); })) return;
      d = v.reduce(function (a, n) { return a + n; }, 0);
      suma.classList.toggle('pasa', Math.abs(d - t) > LIMITE);
      suma.textContent = Math.abs(d - t) > LIMITE ? 'Ojo: los medios suman ' + E.plata(d) + ' y el TOTAL dice ' + E.plata(t) + '. Revisalos.' : '✅ Los medios suman el TOTAL';
    }
    f.addEventListener('input', mirar);
    f.addEventListener('submit', function (e) {
      var d = { fecha: fecha.value, turno: turno.value, cajero: cajero.value.trim() }, falta;
      e.preventDefault();
      if (!d.cajero) { aviso.textContent = '❌ Escribí el nombre del cajero'; return cajero.focus(); }
      Object.keys(campos).forEach(function (k) {
        var n = valor(k), opcional = SI_HAY.some(function (x) { return x[0] === k; });
        if (n === null && opcional) return;
        if (n === null || isNaN(n)) falta = falta || campos[k]; else d[k] = n;
      });
      if (falta) { if (mas.contains(falta.c)) mas.open = true; aviso.textContent = '❌ Revisá el importe de ' + falta.que; return falta.c.focus(); }
      f.inert = true; b.disabled = true; aviso.textContent = '⏳ Guardando...';
      mandar(d, pisar).catch(function (e) {
        f.inert = false; b.disabled = false; aviso.textContent = '❌ ' + e.message;
        if (!e.yaEsta) return;
        pisar = true; b.textContent = 'Sí, reemplazar ese cierre'; aviso.textContent = '⚠️ ' + e.message + ' Fijate la fecha y el turno. ¿Lo reemplazo con estos importes?';
      });
    });
    donde.replaceChildren(f);
    f.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
})();
