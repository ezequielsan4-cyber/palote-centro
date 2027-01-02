// Inicio del encargado: de 20 a 3 aparece el acceso a la foto del día para mandarle al jefe (Matias 01-01).
(function () {
  var franjas = document.getElementById('franjas');
  if (!franjas || document.getElementById('fotoDia')) return;
  var a = document.createElement('a'), st = document.createElement('style');
  a.id = 'fotoDia'; a.href = '/palote-centro/foto-dia/'; a.hidden = true;
  a.innerHTML = '<span aria-hidden="true">📸</span><b>Foto del día para tu jefe</b><small>Lista para mandar por WhatsApp</small>';
  st.textContent = '#fotoDia{display:grid;grid-template-columns:auto 1fr;column-gap:10px;align-items:center;margin:8px 0 0;padding:10px 14px;border-radius:16px;background:linear-gradient(135deg,#6d0f36,#e8506e);color:#fff;text-decoration:none}#fotoDia[hidden]{display:none}#fotoDia span{grid-row:span 2;font-size:28px}#fotoDia b{font-size:16px}#fotoDia small{font-size:13px;color:#ffd6e3}';
  document.head.append(st); franjas.after(a);
  function ver() { var h = Number(new Date().toLocaleString('en-GB', { timeZone: 'America/Argentina/Buenos_Aires', hour: '2-digit', hour12: false })); a.hidden = !(h >= 20 || h < 3); }
  ver(); setInterval(ver, 60000);
})();
