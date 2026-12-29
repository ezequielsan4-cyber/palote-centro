// Texto del ingreso de caja, en la pantalla Cierre de caja: un renglón por cierre con el efectivo real, ✅ si coincide con lo que rindió el cajero o ❌ con el motivo.
// Los datos los da IngresosCaja.gs (Vencimientos) con el PIN de encargado. Usa las ayudas de encargado.js.
(function () {
  var E = window.Encargado, crear = E.crear, caja = document.getElementById('ingresos'), cuerpo = document.getElementById('ingresosCuerpo'), pedir, d = null, dias = {}, MOTIVOS = ['Rotación', 'Dinero mal contado'], MANDADO = 'palote_ingresos_hasta';
  function pin() { try { return localStorage.getItem('pinVenc') || ''; } catch (e) { return ''; } }
  function nombre(t) { return t ? t.charAt(0) + t.slice(1).toLowerCase() : 'sin nombre'; }
  function corta(f) { return f.slice(8, 10) + '/' + f.slice(5, 7); }
  function mal(c) { return c.real !== null && c.rendido !== null && Math.abs(c.real - c.rendido) > d.limite; }
  function elegidos() { return d.cierres.filter(function (c) { return dias[c.fecha]; }); }
  function fechas() { return d.cierres.map(function (c) { return c.fecha; }).filter(function (f, i, l) { return l.indexOf(f) === i; }); }

  function renglon(c) {
    return '+' + E.plata(c.real) + ' Ingreso caja ' + nombre(c.cajero) + ' turno ' + c.turno.toLowerCase() + ' ' + corta(c.fecha) + (c.rendido === null ? '' : mal(c)
      ? ' ❌ (Rindió ' + E.plata(c.rendido) + ' y tenía ' + E.plata(c.real) + (c.motivo ? ': ' + c.motivo.charAt(0).toLowerCase() + c.motivo.slice(1) : '') + ')' : ' ✅');
  }
  function armar(sobrante) {
    var l = elegidos().filter(function (c) { return c.real !== null; }), antes = '', t = '', total = sobrante;
    l.forEach(function (c) { t += (t ? (c.fecha === antes ? '\n\n' : '\n\n\n') : '') + renglon(c); antes = c.fecha; total += c.real; });
    return t + (t ? '\n\n\n' : '') + (sobrante ? 'Sobrante ' + E.plata(sobrante) + '\n\n' : '') + 'Total ' + E.plata(Math.round(total * 100) / 100);
  }

  // Motivo de una diferencia: queda guardado para la próxima vez
  function motivo(c, listo) {
    var x = crear('fieldset', '', 'motivo'), otro = crear('input'), aviso = crear('p', '', 'dice'), propio = c.motivo && MOTIVOS.indexOf(c.motivo) < 0;
    x.append(crear('legend', '❌ ' + nombre(c.cajero) + ', ' + corta(c.fecha) + ' ' + c.turno.toLowerCase() + ': ¿por qué?'));
    function guardar(m) {
      if (m === c.motivo) return;
      x.disabled = true; aviso.textContent = 'Guardando...';
      pedir('guardarMotivoEfectivo', [pin(), c.clave, m]).then(function (r) { c.motivo = r; listo(); }, function (e) { x.disabled = false; aviso.textContent = '❌ ' + e.message; });
    }
    MOTIVOS.forEach(function (m) { var b = crear('button', m, c.motivo === m ? 'si' : ''); b.type = 'button'; b.setAttribute('aria-pressed', c.motivo === m); b.addEventListener('click', function () { guardar(m); }); x.append(b); });
    otro.type = 'text'; otro.maxLength = 60; otro.placeholder = 'Otro motivo'; otro.setAttribute('aria-label', 'Otro motivo'); otro.enterKeyHint = 'done'; if (propio) otro.value = c.motivo;
    otro.addEventListener('change', function () { if (otro.value.trim() || propio) guardar(otro.value.trim()); });
    otro.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); otro.blur(); } });
    aviso.setAttribute('role', 'status'); x.append(otro, aviso);
    return x;
  }

  function pintar() {
    var l = elegidos(), faltan = l.filter(function (c) { return c.real === null; }), chips = crear('div', '', 'dias'), campo = crear('input'), rot = crear('label', 'Sobrante que ya había en la caja'), texto = crear('textarea'), copiar = crear('button', '📋 Copiar'), mandar = crear('button', '📲 Mandar por WhatsApp', 'verde'), aviso = crear('p', '', 'dice'), primero = l.length ? l[0].fecha : '';
    cuerpo.replaceChildren();
    if (!d.cierres.length) return cuerpo.append(crear('p', 'No hay cierres de los últimos días.'));
    chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', 'Días que entran en el texto');
    fechas().slice(-6).forEach(function (f) {
      var b = crear('button', E.largo(f).split(' ')[0] + ' ' + corta(f), dias[f] ? 'si' : ''); b.type = 'button'; b.setAttribute('aria-pressed', !!dias[f]);
      b.addEventListener('click', function () { dias[f] = !dias[f]; pintar(); }); chips.append(b);
    });
    cuerpo.append(crear('p', 'Tocá los días que entran:', 'nota'), chips);
    if (!l.length) return;
    if (faltan.length) cuerpo.append(crear('p', '⚠️ No entra en el texto porque falta el EFECTIVO REAL: ' + faltan.map(function (c) { return nombre(c.cajero) + ' ' + corta(c.fecha) + ' ' + c.turno.toLowerCase(); }).join(', ') + '.', 'falta1'));
    l.filter(mal).forEach(function (c) { cuerpo.append(motivo(c, pintar)); });

    campo.type = 'text'; campo.inputMode = 'decimal'; campo.autocomplete = 'off'; campo.maxLength = 16; campo.placeholder = '$';
    var s = Math.floor((d.sobrante[primero] || 0) / 100) * 100;   // redondeado para abajo a $100, como lo escribe Matias
    if (s > 0) campo.value = E.plata(s);
    E.campoPlata(campo); rot.append(campo);
    texto.setAttribute('aria-label', 'Texto del ingreso de caja'); texto.spellcheck = false; aviso.setAttribute('role', 'status');
    function escribir() {
      var n = campo.value.trim() ? E.numero(campo.value) : 0;
      aviso.textContent = isNaN(n) ? '❌ Revisá el sobrante' : '';
      if (isNaN(n)) return;
      texto.value = armar(n); texto.style.height = 'auto'; texto.style.height = texto.scrollHeight + 4 + 'px';
    }
    campo.addEventListener('input', escribir);
    function listo(m) { aviso.textContent = m; try { localStorage.setItem(MANDADO, l[l.length - 1].clave.split('|')[0]); } catch (e) {} }
    copiar.type = mandar.type = 'button';
    copiar.addEventListener('click', function () {
      navigator.clipboard.writeText(texto.value).then(function () { listo('✅ Copiado'); }, function () { texto.select(); aviso.textContent = '❌ No se pudo copiar solo. Dejé el texto marcado: copialo desde ahí.'; });
    });
    mandar.hidden = !navigator.share;
    mandar.addEventListener('click', function () { navigator.share({ text: texto.value }).then(function () { listo('✅ Listo'); }, function (e) { if (e.name !== 'AbortError') aviso.textContent = '❌ No se pudo abrir WhatsApp. Usá Copiar.'; }); });
    cuerpo.append(rot, crear('p', 'Sale del flujo de caja. Podés cambiarlo.', 'nota'), texto, copiar, mandar, aviso);
    escribir();   // ya en la pantalla, para medir el alto
  }

  function traer() {
    if (!d) cuerpo.replaceChildren(crear('p', 'Cargando...'));
    pedir('verIngresos', [pin()]).then(function (r) {
      var primera = !d, hasta = '', f;
      d = r;
      if (primera) {   // arranca con los días que todavía no mandó; si no hay ninguno, con el último
        try { hasta = localStorage.getItem(MANDADO) || ''; } catch (e) {}
        f = fechas(); f.filter(function (x) { return hasta && x > hasta; }).concat(f.slice(-1)).forEach(function (x) { dias[x] = true; });
      }
      pintar();
    }).catch(function (e) { if (!d) cuerpo.replaceChildren(crear('p', '❌ ' + e.message)); });
  }
  window.ingresosDeCaja = function (p) {
    pedir = p;
    caja.addEventListener('toggle', function () { if (caja.open) traer(); });
    document.addEventListener('efectivoGuardado', function () { if (caja.open) traer(); });
  };
})();
