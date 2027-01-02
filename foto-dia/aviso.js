// Inicio del encargado: acceso chico a la foto del día para el jefe (Matias 02-01: no en grande, la manda solo algunos días).
// De 20 a 3 aparece como un link discreto; el resto del día también se llega desde Resumen del día.
(function () {
  var franjas = document.getElementById('franjas');
  if (!franjas || document.getElementById('fotoDia')) return;
  var a = document.createElement('a'), st = document.createElement('style');
  a.id = 'fotoDia'; a.href = '/palote-centro/foto-dia/'; a.hidden = true;
  a.textContent = '📸 Foto del día';
  st.textContent = '#fotoDia{display:inline-block;margin:6px 0 0;padding:4px 10px;border:1px solid currentColor;border-radius:14px;font-size:13px;opacity:.75;color:inherit;text-decoration:none}#fotoDia[hidden]{display:none}';
  document.head.append(st); franjas.after(a);
  function ver() { var h = Number(new Date().toLocaleString('en-GB', { timeZone: 'America/Argentina/Buenos_Aires', hour: '2-digit', hour12: false })); a.hidden = !(h >= 20 || h < 3); }
  ver(); setInterval(ver, 60000);
})();
