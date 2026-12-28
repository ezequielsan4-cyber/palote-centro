// Palote Centro sin internet. Guarda en el celular lo que se carga y lo manda solo, en orden, cuando vuelve la conexión.
// Lo usan las apps (puente.js y la portada de Recepción), Cierre de caja y los paneles; también corre en sw.js para enviar con la app cerrada.
// Base del celular: cola = lo que falta enviar, lecturas = lo último que contestó cada planilla, ids = foto guardada acá -> foto ya subida.
(function (yo) {
  if (yo.paloteRed) { yo.paloteRed.instalar(); return; }   // la app se escribe sobre la portada: solo hay que volver a poner los avisos

  var enPagina = typeof document !== 'undefined', nativo = yo.fetch.bind(yo), HORA = 3600000, INTENTOS = 4, base = null, ultimoOk = 0, sinRed = false;
  var URLS = {
    tareas: 'https://script.google.com/macros/s/AKfycbyfN1qPSYJtqyH3oU8-DzAPR2FXJsUo1XF7VY0PLvSQCiBOa8ZfjAkGsHT0gfAIfIskBg/exec',
    vencimientos: 'https://script.google.com/macros/s/AKfycbyvsWO52OXnhhgAKl9dRHUgiiPRYHQ9U2uEckssgEblSapCAhSx1cUePQkAiH30Op8kTQ/exec',
    produccion: 'https://script.google.com/macros/s/AKfycbxGlZlTP8-Xjh2SHB72od4alH3ZVN746YAk2vkn5f3UIO3Gt27NH1tiep6CY-rkYJRu/exec',
    recepcion: 'https://script.google.com/macros/s/AKfycbykNsgRUDYXt5M4Bw-X0j9CjLofR3PIsxN_coDiJec_tK4oBUV7SzKaqi2DMw0sWm_WqA/exec'
  };

  // ---------- Base de datos del celular ----------
  function abrir() {
    if (!base) base = new Promise(function (bien, mal) {
      var p = indexedDB.open('palote_red', 1);
      p.onupgradeneeded = function () {
        p.result.createObjectStore('cola', { keyPath: 'n', autoIncrement: true });
        ['lecturas', 'ids', 'borradores'].forEach(function (t) { p.result.createObjectStore(t); });
      };
      p.onsuccess = function () { p.result.onclose = function () { base = null; }; bien(p.result); };
      p.onerror = function () { base = null; mal(p.error); };
    });
    return base;
  }
  function db(tabla, modo, hacer) {
    return abrir().then(function (b) {
      return new Promise(function (bien, mal) {
        var t = b.transaction(tabla, modo), p = hacer(t.objectStore(tabla));
        t.oncomplete = function () { bien(p && p.result); };
        t.onerror = t.onabort = function () { mal(t.error || new Error('No hay lugar en el celular para guardar')); };
      });
    });
  }
  function traer(t, k) { return db(t, 'readonly', function (s) { return s.get(k); }); }
  function poner(t, k, v) { return db(t, 'readwrite', function (s) { return v == null ? s.delete(k) : s.put(v, k); }); }
  function cola() { return db('cola', 'readonly', function (s) { return s.getAll(); }); }
  function sacar(n) { return db('cola', 'readwrite', function (s) { return s.delete(n); }); }
  function cambiar(x) { return db('cola', 'readwrite', function (s) { return s.put(x); }); }
  function vivos(l, app) { return l.filter(function (x) { return !x.rechazo && (!app || x.app === app); }); }

  // La clave de cada lectura va cifrada: puede llevar un PIN
  function clave(app, f, a) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([app, f, a]))).then(function (h) {
      return f + '|' + Array.from(new Uint8Array(h)).map(function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    });
  }

  // ---------- Conexión ----------
  function falla(texto) { var e = new Error(texto || 'No hay internet. Probá de nuevo cuando vuelva la conexión.'); e.sinRed = true; return e; }
  function conTope(fetchar, url, op, ms) {
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, ms);
    return fetchar(url, Object.assign({ signal: c.signal }, op)).then(function (r) { return r.text(); }).then(function (x) { clearTimeout(t); return x; }, function () { clearTimeout(t); throw falla(); });
  }
  // El celular puede estar conectado a un wifi sin internet: se comprueba con un pedido mínimo
  function hayRed() {
    if (yo.navigator.onLine === false) return Promise.resolve(estado(false));
    if (Date.now() - ultimoOk < 20000) return Promise.resolve(true);
    return conTope(nativo, '/palote-centro/icon-192.png?red=' + Date.now(), { method: 'HEAD', cache: 'no-store' }, 6000).then(function () { ultimoOk = Date.now(); return estado(true); }, function () { return estado(false); });
  }
  function estado(hay) { if (!hay) ultimoOk = 0; if (sinRed === hay) { sinRed = !hay; pintar(); } return hay; }
  // propio: true para los envíos de la cola, que no tienen que contar como algo que la persona está guardando
  function llamar(url, cuerpo, propio, ms) {
    return conTope(propio ? nativo : function (u, o) { return yo.fetch(u, o); }, url, { method: 'POST', credentials: 'omit', body: JSON.stringify(cuerpo) }, ms || 90000).then(function (t) {
      var r;
      try { r = JSON.parse(t); } catch (e) { throw falla('Google no respondió bien. Probá de nuevo en un minuto.'); }
      ultimoOk = Date.now(); estado(true);
      return r;
    });
  }
  function llamarApp(url, f, a, propio) {
    return llamar(url, { f: f, a: a }, propio).then(function (r) { if (!r.ok) throw new Error(r.error || 'Error de la planilla'); return r.r; });
  }

  // ---------- Hora de Argentina (siempre 3 horas detrás de UTC) ----------
  function aca(dias) { return new Date(Date.now() - 3 * HORA + (dias || 0) * 24 * HORA); }
  function pegada(d) { return d.toISOString().slice(0, 10).replace(/-/g, ''); }                      // 20261227
  function barras(d) { return d.toISOString().slice(0, 10).split('-').reverse().join('/'); }         // 27/12/2026

  // ---------- Lo que se escribe: qué se junta, qué contesta la pantalla mientras no hay internet y cómo se toma la respuesta al enviarlo ----------
  // c = clave (lo nuevo reemplaza a lo viejo), quita = claves que ya no hacen falta, r = respuesta para la pantalla,
  // fin(respuesta, a, intentos) = '' si quedó bien o el motivo por el que no entró, mal(error, a, intentos) = lo mismo cuando la planilla da error
  function nada() { return ''; }
  var ESCRIBE = {
    'tareas.saveProgress': { que: 'Tareas: planilla del turno', c: function (a) { return 'borrador|' + a[0].id; }, r: function () { return { ok: false, msg: '📴 Guardado en el celular' }; },
      fin: function (r) { return r.ok || /enviado/i.test(r.msg) ? '' : r.msg; } },
    'tareas.uploadPhoto': { que: 'Tareas: foto', c: function (a) { return 'foto|' + a[0].id + '|' + a[1]; }, r: function () { return { ok: true, url: '' }; }, fin: nada },
    'tareas.quitarFoto': { que: 'Tareas: quitar foto', quita: function (a) { return ['foto|' + a[0].id + '|' + a[1]]; }, r: function () { return { ok: true }; }, fin: nada },
    'tareas.enviarInforme': { que: 'Tareas: informe del turno', c: function (a) { return 'enviar|' + a[0].id; }, quita: function (a) { return ['borrador|' + a[0].id]; },
      r: function () { return { ok: false, msg: '📴 El informe quedó guardado en este celular. Se envía solo cuando vuelva internet.' }; },
      fin: function (r) { return r.ok || /ya fue enviado/i.test(r.msg) ? '' : r.msg; } },
    'vencimientos.guardarVencimiento': { que: 'Vencimiento', r: function () { return {}; },
      fin: function (r, a) { return !r || !r.duplicado || r.quien === a[0].empleado ? '' : a[0].producto + ' con esa fecha ya lo había cargado ' + (r.quien || 'otra persona') + '.'; } },
    'vencimientos.enviarAvisos': { que: 'Aviso para Mati', r: function () { return { guardado: true, espera: true }; }, fin: nada },
    'vencimientos.avisarCobro': { que: 'Aviso de cobro', c: function (a) { return 'cobro|' + a.slice(0, 3).join('|'); }, r: function () { return { espera: true }; }, fin: nada },
    'vencimientos.yaCobre': { que: 'Ya cobré', c: function (a) { return 'yacobre|' + a.slice(0, 2).join('|'); }, r: function () { return { espera: true }; }, fin: nada },
    'produccion.appGuardarFoto': { que: 'Producción: foto de la balanza', foto: true },
    'produccion.appAvance': { que: '', c: function (a) { return 'avance|' + a[0].nombre + '|' + a[0].fecha; }, r: function () { return true; }, fin: nada, mal: nada },
    'produccion.appGuardar': { que: 'Producción del turno', c: function (a) { return 'guardar|' + a[0].nombre + '|' + a[0].fecha; }, quita: function (a) { return ['avance|' + a[0].nombre + '|' + a[0].fecha]; },
      r: function () { return { guardado: true }; }, fin: nada,
      mal: function (e, a, intentos) {
        if (/ya cargaste/i.test(e) && intentos) return '';   // había llegado y se cortó la respuesta
        if (!/cerró a las/i.test(e)) return null;
        // El turno cerró antes de que volviera internet: entra como avance y la planilla la autoguarda
        return llamarApp(URLS.produccion, 'appAvance', [Object.assign({ paso: 'enviar' }, a[0])], true).then(function (ok) { return ok ? '' : e; });
      } },
    'recepcion.appFoto': { que: 'Recepción: foto', foto: true },
    'recepcion.appGuardar': { que: 'Recepción de mercadería', c: function (a) { return 'guardar|' + a[0].id; }, r: function () { return { ok: true }; }, fin: function (r) { return r.duplicada || ''; } },
    'recepcion.anotarVisor': { que: 'Temperatura de heladera', c: function (a) { return 'visor|' + a[0].id + '|' + a[0].etiqueta + '|' + a[0].momento; }, r: function () { return true; }, fin: nada },
    'recepcion.anotarLleno': { que: 'Verdulería y jugos: lo que falta', c: function (a) { return 'lleno|' + a[0].id + '|' + a[0].sector; }, r: function () { return true; }, fin: nada },
    // Cierre de caja: la planilla no reconoce un cierre repetido, así que se manda una sola vez
    'cierre.enviar': { que: 'Cierre de caja', unaVez: true, fin: nada }
  };

  // ---------- La cola ----------
  // Las fotos guardadas acá se nombran "LOCAL:..."; al subirlas se cambia ese nombre por el verdadero en todo lo que venga después
  function conFotos(a) {
    var t = JSON.stringify(a), hay = t.match(/LOCAL:[\w-]+/g);
    if (!hay) return Promise.resolve({ a: a, falta: false });
    return Promise.all(hay.map(function (k) { return traer('ids', k); })).then(function (ids) {
      hay.forEach(function (k, i) { if (ids[i]) t = t.split(k).join(ids[i]); });
      return { a: JSON.parse(t), falta: ids.some(function (x) { return !x; }) };
    });
  }

  function encolar(app, url, f, a, crudo) {
    var e = ESCRIBE[app + '.' + f], c = e.c ? e.c(a) : '', fuera = (e.quita ? e.quita(a) : []).concat(c || []), id = e.foto ? 'LOCAL:' + crypto.randomUUID() : '';
    return cola().then(function (l) {
      var mios = vivos(l, app), envio = f === 'saveProgress' && mios.filter(function (x) { return x.c === 'enviar|' + a[0].id; })[0];
      if (envio) { envio.a = a; return cambiar(envio); }   // siguió tocando después de mandar el informe: sale con lo último
      return db('cola', 'readwrite', function (s) {
        mios.forEach(function (x) { if (x.c && fuera.indexOf(x.c) >= 0) s.delete(x.n); });
        return s.add({ app: app, url: url, f: f, a: a, c: c, id: id, crudo: crudo || false, t: Date.now(), intentos: 0, rechazo: '' });
      });
    }).then(function () {
      if (yo.paloteGuardado) yo.paloteGuardado();
      pintar(); avisarSw();
      return id || (e.r ? e.r(a) : null);
    });
  }

  // Manda todo en orden. Un solo envío a la vez, aunque haya varias pantallas abiertas. Devuelve cuántos quedan de esa app.
  function vaciar(app) {
    return yo.navigator.locks.request('palote_red', function () {
      return cola().then(function (l) {
        if (!vivos(l).length) return 0;
        return hayRed().then(function (hay) {
          if (!hay) return;
          var frenadas = {};
          return vivos(l).reduce(function (antes, x) {
            return antes.then(function () { return frenadas[x.app] || sinRed ? null : mandar(x.n).then(function (sigue) { if (!sigue) frenadas[x.app] = true; pintar(); }); });
          }, Promise.resolve());
        });
      });
    }).then(function () { return cola(); }).then(function (l) { pintar(); return vivos(l, app).length; });
  }

  // Un envío. Devuelve true si ya se puede seguir con el próximo de esa app.
  function mandar(n) {
    return traer('cola', n).then(function (x) {
      if (!x || x.rechazo) return true;
      var e = ESCRIBE[x.app + '.' + x.f], antes = x.intentos;
      function rechazar(motivo) { x.rechazo = String(motivo); return cambiar(x).then(function () { return true; }); }
      return conFotos(x.a).then(function (c) {
        x.intentos++;
        return cambiar(x).then(function () { return x.crudo ? llamar(x.url, x.a[0], true, 240000).then(function (r) { if (!r.ok) throw new Error(r.error || 'No se pudo cargar'); return r; }) : llamarApp(x.url, x.f, c.a, true); })
          .then(function (r) {
            if (e.foto) return poner('ids', x.id, r).then(function () { return ''; });
            return e.fin(r, c.a, antes);
          })
          .then(function (motivo) { return motivo ? rechazar(motivo) : sacar(x.n).then(function () { return true; }); })
          .catch(function (error) {
            if (error.sinRed) {
              if (e.unaVez) return rechazar('Se cortó internet mientras se enviaba. Fijate si aparece en Cierres enviados antes de reintentar.');
              x.intentos = Math.max(antes, 1);   // un corte no gasta intentos
              return cambiar(x).then(function () { return false; });
            }
            return Promise.resolve(e.mal ? e.mal(error.message, c.a, antes) : null).then(function (motivo) {
              if (motivo === '') return sacar(x.n).then(function () { return true; });
              if (motivo || e.unaVez || /PIN/.test(error.message) || x.intentos >= INTENTOS) return rechazar(motivo || error.message);
              return false;
            }, function () { return false; });
          });
      });
    });
  }

  // ---------- Lo que se lee ----------
  var GUARDABLE = /^(get|mis|miInforme|miCobro|ver|listar|logos|planillaHoy|archivo|panel(Login|Informes|Detalle)|app(Inicio|Estado|Productos|Logos|Panel|Resumen))/;
  var DEL_ENCARGADO = /^(ver(?!ificarPin)|listar|planillaHoy|archivo|panel|app(Panel|Resumen))/;

  function guardarLectura(app, f, a, r) {
    if (!GUARDABLE.test(f) || r == null || r.ok === false || r.bloqueado) return Promise.resolve();
    return clave(app, f, a).then(function (k) { return poner('lecturas', k, { t: Date.now(), r: r, encargado: DEL_ENCARGADO.test(f) }); })
      .then(function () {
        if (app === 'tareas' && f === 'getPlanilla') return poner('lecturas', 'plan|' + a[1] + '|' + a[2], { t: Date.now(), r: r.plan }).then(function () { return poner('lecturas', 'estado|' + r.id, { t: Date.now(), r: r.estado, enviado: r.enviado }); });
        if (app === 'produccion' && f === 'appInicio') return poner('lecturas', 'produccion.inicio', { t: Date.now(), r: r });
        if (app === 'recepcion' && f === 'appInicio') return poner('lecturas', 'recepcion.inicio', { t: Date.now(), r: r });
      }).catch(function () {});   // sin lugar en el celular: la app sigue igual, solo que sin copia
  }

  // Lo que se puede armar en el celular cuando no hay internet
  var ARMAR = {
    'tareas.getPlanilla': function (a) {
      var quien = a[0], turno = a[1], puesto = a[2], hoy = pegada(aca()), ayer = pegada(aca(-1)), hora = aca().getUTCHours();
      function id(f) { return [f, quien, turno, puesto].join('|'); }
      return Promise.all([traer('lecturas', 'plan|' + turno + '|' + puesto), traer('lecturas', 'estado|' + id(ayer)), cola(), clave('tareas', 'getConfig', []).then(function (k) { return traer('lecturas', k); })]).then(function (x) {
        if (!x[0]) return null;
        var t = (x[3] && x[3].r.turnos[turno]) || {}, deAyer = x[1] && x[1].r && !x[1].enviado && hora + 24 < (t.limiteHs || 0);
        var f = turno === 'Noche' && hora < 12 || deAyer ? ayer : hoy, esp = x[3] && x[3].r.especiales;
        t = Object.assign({}, t, esp && esp[f] && esp[f][turno]);   // días con otros horarios
        if (f === hoy && t.inicio != null && hora < t.inicio - 3) return { bloqueado: true, msg: 'El turno de la ' + turno.toLowerCase() + ' todavía no se puede empezar.' };
        return traer('lecturas', 'estado|' + id(f)).then(function (e) {
          var enviando = vivos(x[2], 'tareas').some(function (y) { return y.c === 'enviar|' + id(f); });
          return { id: id(f), fecha: f.slice(6) + '/' + f.slice(4, 6) + '/' + f.slice(0, 4), plan: x[0].r, estado: e ? e.r : null, enviado: enviando || !!(e && e.enviado), vencido: false };
        });
      });
    },
    'produccion.appInicio': function () {
      return traer('lecturas', 'produccion.inicio').then(function (g) { return g && turnosDeHoy(g.r); });
    },
    'produccion.appEstado': function (a) {
      return Promise.all([traer('lecturas', 'produccion.inicio'), cola(), clave('produccion', 'appEstado', a).then(function (k) { return traer('lecturas', k); })]).then(function (x) {
        if (!x[0]) return null;
        var d = turnosDeHoy(x[0].r), f = d.fechaTurno[a[1]] || d.fecha;
        if (d.abiertos[f + '|' + a[1]] === false) return { cerrado: true, fecha: f, cierre: d.cierres[a[1]] };
        var p = vivos(x[1], 'produccion').filter(function (y) { return y.c === 'guardar|' + a[0] + '|' + f; })[0];
        if (p) return { hecho: true, hora: new Date(p.t - 3 * HORA).toISOString().slice(11, 16), turno: p.a[0].turno, fecha: f };
        return x[2] && x[2].r.hecho && x[2].r.fecha === f ? x[2].r : { hecho: false, fecha: f };
      });
    },
    // Junta lo que lleva cada sanguche; se bajó de a uno en preparar()
    'produccion.appListaCorte': function (a) {
      var cods = Object.keys(a[0] || {});
      return Promise.all(cods.map(function (c) { return traer('lecturas', 'corte|' + c); })).then(function (l) {
        if (l.some(function (x) { return !x; })) return null;
        var t = {};
        l.forEach(function (x) { x.r.forEach(function (i) { t[i.insumo] = { insumo: i.insumo, unidad: i.unidad }; }); });
        return Object.keys(t).sort().map(function (k) { return t[k]; });
      });
    },
    'produccion.appLeerBalanza': function () { return Promise.resolve({ error: 'Sin internet no se puede leer la balanza. La foto quedó guardada: escribí el peso a mano.' }); },
    'recepcion.appInicio': function () {
      return Promise.all([traer('lecturas', 'recepcion.inicio'), cola()]).then(function (x) {
        if (!x[0]) return null;
        var r = Object.assign({}, x[0].r), ahora = Date.now();
        var mios = vivos(x[1], 'recepcion').filter(function (y) { return y.f === 'appGuardar'; }).reverse().map(function (y) {
          var d = y.a[0]; return { ok: d.estado === 'completo', prov: d.prov, hora: new Date(d.hora - 3 * HORA).toISOString().slice(11, 16), quien: d.recibio, numero: d.numero + ' · sin enviar', falto: d.falto, total: (d.calc || {}).pagar || 0, control: [] };
        });
        r.hoy = mios.concat(barras(new Date(x[0].t - 3 * HORA)) === barras(aca()) ? r.hoy || [] : []);
        r.ahora = ahora;
        return r;
      });
    },
    'recepcion.appLeer': function () { return Promise.resolve({ error: 'Sin internet no se puede leer la boleta. La foto quedó guardada.' }); }
  };

  // Los turnos abiertos y la fecha de cada uno, con los horarios de cierre que mandó la planilla ("16:00", "08:00 del día siguiente")
  function turnosDeHoy(d) {
    var hoy = barras(aca()), ayer = barras(aca(-1)), hora = aca().toISOString().slice(11, 16), r = Object.assign({}, d, { fecha: hoy, ayer: ayer, fechaTurno: {}, abiertos: {} });
    d.turnos.forEach(function (t) {
      var c = String((d.cierres || {})[t] || '23:59'), sigue = /siguiente/.test(c), h = c.slice(0, 5);
      r.abiertos[hoy + '|' + t] = sigue || hora < h;
      r.abiertos[ayer + '|' + t] = sigue && hora < h;
      r.fechaTurno[t] = r.abiertos[ayer + '|' + t] ? ayer : hoy;
    });
    return r;
  }

  var viejo = 0;   // hora de los datos guardados que se están mostrando
  function guardada(app, f, a) {
    var armar = ARMAR[app + '.' + f];
    return Promise.resolve(armar ? armar(a) : clave(app, f, a).then(function (k) { return traer('lecturas', k); }).then(function (g) { if (g) { viejo = g.t; pintar(); return g.r; } return null; }))
      .then(function (r) { if (r == null) throw falla(); return r; });
  }

  // Tareas: si acá hay algo más nuevo que todavía no salió, manda lo del celular
  function alDia(app, f, a, r) {
    if (app !== 'tareas' || f !== 'getPlanilla' || !r || !r.id) return r;
    return cola().then(function (l) {
      var p = vivos(l, app).filter(function (x) { return x.c === 'borrador|' + r.id || x.c === 'enviar|' + r.id; });
      p.forEach(function (x) { r.estado = x.a[1]; if (x.f === 'enviarInforme') r.enviado = true; });
      return r;
    });
  }

  // ---------- Lo que usan las apps ----------
  function pedir(app, url, f, a) {
    var e = ESCRIBE[app + '.' + f];
    return Promise.resolve(f === 'saveProgress' || f === 'enviarInforme' ? poner('lecturas', 'estado|' + a[0].id, { t: Date.now(), r: a[1] }).catch(function () {}) : null)
      .then(cola).then(function (l) { return e && vivos(l, app).length ? vaciar(app) : 0; })   // lo nuevo no puede salir antes que lo que espera
      .then(function (quedan) {
        if (quedan) return encolar(app, url, f, a);
        return hayRed().then(function (hay) {
          if (!hay) throw falla();
          return conFotos(a);
        }).then(function (c) {
          if (e && c.falta) return encolar(app, url, f, a);
          return llamarApp(url, f, c.a).then(function (r) {
            if (e) return f === 'enviarInforme' && r.ok ? poner('lecturas', 'estado|' + a[0].id, { t: Date.now(), r: a[1], enviado: true }).then(function () { return r; }) : r;
            viejo = 0;
            return guardarLectura(app, f, a, r).then(function () { return alDia(app, f, a, r); });
          });
        }).catch(function (error) {
          if (!error.sinRed) throw error;
          estado(false);
          return e ? encolar(app, url, f, a) : guardada(app, f, a).catch(function () { throw error; });
        });
      });
  }

  // Cierre de caja: con internet se manda como siempre; sin internet queda en la cola
  function cierre(url, cuerpo) {
    return hayRed().then(function (hay) { return hay ? { encolado: false } : encolar('cierre', url, 'enviar', [cuerpo], true).then(function () { return { encolado: true }; }); });
  }

  // Al salir de encargado se borran los datos de los paneles que quedaron en el celular
  function olvidar() {
    return db('lecturas', 'readwrite', function (s) { s.openCursor().onsuccess = function (ev) { var c = ev.target.result; if (!c) return; if (c.value.encargado) c.delete(); c.continue(); }; }).catch(function () {});
  }

  // ---------- Dejar todo listo para cuando no haya internet ----------
  function hojear(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function anotar(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function enFila(l, hacer) { return l.reduce(function (p, x) { return p.then(function () { return hacer(x); }).catch(function (e) { if (e && e.sinRed) throw e; }); }, Promise.resolve()); }
  function bajar(app, f, a) { return llamarApp(URLS[app], f, a, true).then(function (r) { return guardarLectura(app, f, a, r).then(function () { return r; }); }); }

  function cortes(d) {
    return enFila(d.variedades || [], function (v) {
      return traer('lecturas', 'corte|' + v.cod).then(function (g) {
        if (g && Date.now() - g.t < 72 * HORA) return;
        var uno = {}; uno[v.cod] = 1;
        return llamarApp(URLS.produccion, 'appListaCorte', [uno], true).then(function (r) { return poner('lecturas', 'corte|' + v.cod, { t: Date.now(), r: r }); });
      });
    });
  }
  // Lo que no se miró en un mes
  function limpiar() {
    db('lecturas', 'readwrite', function (s) { s.openCursor().onsuccess = function (ev) { var c = ev.target.result; if (!c) return; if (Date.now() - c.value.t > 720 * HORA) c.delete(); c.continue(); }; }).catch(function () {});
  }
  // Lo llama el inicio: baja las pantallas y las listas que este celular todavía no tiene. Una vez cada 12 horas.
  function preparar() {
    if (Date.now() - Number(hojear('palote_preparado')) < 12 * HORA) return Promise.resolve();
    return hayRed().then(function (hay) {
      if (!hay) return;
      limpiar();
      if ('serviceWorker' in navigator) navigator.serviceWorker.register('/recepcion-palote/sw.js').catch(function () {});
      return enFila(['tareas', 'vencimientos', 'produccion'], function (app) {
        return hojear('palote_app_' + app) ? null : llamarApp(URLS[app], 'pagina', [], true).then(function (h) { if (/<body/i.test(h)) anotar('palote_app_' + app, h); });
      }).then(function () {
        return hojear('palote_recepcion_app') ? null : conTope(nativo, URLS.recepcion + '?app=1&v=', { credentials: 'omit' }, 60000).then(function (t) { if (JSON.parse(t).html) anotar('palote_recepcion_app', t); }).catch(function () {});
      }).then(function () { return enFila([['tareas', 'getConfig'], ['vencimientos', 'getCatalogo'], ['recepcion', 'appInicio']], function (x) { return bajar(x[0], x[1], []); }); })
        .then(function () { return bajar('produccion', 'appInicio', []); }).then(cortes)
        .then(function () { anotar('palote_preparado', Date.now()); });
    }).catch(function () {});
  }
  // Tareas: al entrar, guarda la lista de cada turno y puesto
  function planes(quien, pin) {
    return clave('tareas', 'getConfig', []).then(function (k) { return traer('lecturas', k); }).then(function (g) {
      var l = [];
      if (g) Object.keys(g.r.turnos).forEach(function (t) { g.r.puestos.forEach(function (p) { l.push([quien, t, p, pin]); }); });
      return enFila(l, function (a) {
        return traer('lecturas', 'plan|' + a[1] + '|' + a[2]).then(function (p) { return p && Date.now() - p.t < 12 * HORA ? null : bajar('tareas', 'getPlanilla', a); });
      });
    }).catch(function () {});
  }

  // Android manda lo pendiente aunque la app esté cerrada
  function avisarSw() {
    if (!enPagina || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.getRegistration('/palote-centro/').then(function (r) { if (r && r.sync) return r.sync.register('palote_red'); }).catch(function () {});
  }

  // ---------- Avisos en pantalla ----------
  var tira = null, habia = 0, ventana = null, listoHasta = 0;
  function pintar() {
    if (!enPagina || !document.body) return;
    cola().then(function (l) {
      var malos = l.filter(function (x) { return x.rechazo; }), n = vivos(l).filter(function (x) { return x.f !== 'appAvance'; }).length;
      if (habia && !n && !malos.length && !sinRed) { listoHasta = Date.now() + 5000; setTimeout(pintar, 5100); }
      habia = n;
      var cosas = n === 1 ? '1 cosa' : n + ' cosas', texto = '';
      if (sinRed) texto = '📴 Sin internet. ' + (n ? cosas + (n === 1 ? ' guardada en el celular, se envía sola' : ' guardadas en el celular, se envían solas') + ' al volver.' : viejo ? 'Son los datos de las ' + new Date(viejo - 3 * HORA).toISOString().slice(11, 16) + '.' : 'Se guarda en el celular.');
      else if (malos.length) texto = '⚠️ ' + (malos.length === 1 ? 'Hay algo que no se pudo enviar' : 'Hay ' + malos.length + ' cosas que no se pudieron enviar') + '. Tocá para ver.';
      else if (n) texto = '⏳ Enviando lo que quedó guardado: ' + cosas + '.';
      else if (Date.now() < listoHasta) texto = '✅ Volvió internet y ya se envió todo.';
      if (!texto) { if (tira) tira.remove(); tira = null; return; }
      if (!tira || !tira.isConnected) {
        tira = document.createElement('button');
        tira.id = 'pcRed'; tira.type = 'button'; tira.setAttribute('role', 'status');
        tira.onclick = function () { cola().then(function (q) { if (q.some(function (x) { return x.rechazo; })) mostrarMalos(); else vaciar(); }); };
        var barra = document.getElementById('pcBarra');
        if (barra) barra.after(tira); else document.body.insertBefore(tira, document.body.firstChild);
      }
      var enInicio = location.pathname === '/palote-centro/' || location.pathname === '/palote-centro/index.html';
      tira.style.cssText = 'display:block;box-sizing:border-box;width:100%;margin:0;border:0;border-radius:0;padding:8px 16px;min-height:0;text-align:left;font:600 14px/1.35 Roboto,"Segoe UI",Arial,sans-serif;letter-spacing:0;text-transform:none;box-shadow:0 2px 6px rgba(0,0,0,.25);z-index:70;top:0;left:0;position:' + (enInicio ? 'fixed' : 'sticky') +
        ';color:' + (malos.length && !sinRed ? '#fff;background:#b3261e' : texto[0] === '✅' ? '#fff;background:#1e7a46' : '#2b1a00;background:#ffd36b');
      if (tira.textContent !== texto) tira.textContent = texto;
    }).catch(function () {});
  }

  function mostrarMalos() {
    if (ventana) ventana.remove();
    ventana = document.createElement('dialog');
    ventana.style.cssText = 'box-sizing:border-box;width:calc(100% - 32px);max-width:420px;border:0;border-radius:18px;padding:20px;background:#fff;color:#2b0616;font:16px/1.4 Roboto,"Segoe UI",Arial,sans-serif';
    function boton(texto, hacer) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = texto; b.onclick = hacer;
      b.style.cssText = 'display:block;box-sizing:border-box;width:100%;min-height:46px;margin:8px 0 0;border:1px solid #5c0a2e;border-radius:12px;background:#fff;color:#5c0a2e;font:700 15px Roboto,Arial,sans-serif'; return b;
    }
    function linea(e, t) { var x = document.createElement(e); x.textContent = t; x.style.margin = '0 0 4px'; return x; }
    cola().then(function (l) {
      ventana.append(linea('h2', 'No se pudo enviar'));
      l.filter(function (x) { return x.rechazo; }).forEach(function (x) {
        var c = document.createElement('section'), d = (x.a && x.a[0]) || {}, cuando = new Date(x.t - 3 * HORA).toISOString();
        c.style.cssText = 'border-top:1px solid #ddd;padding:12px 0';
        c.append(linea('b', ESCRIBE[x.app + '.' + x.f].que + [d.prov, d.producto, d.nombre].filter(Boolean).map(function (t) { return ' · ' + t; }).join('')), linea('p', barras(new Date(x.t - 3 * HORA)) + ' ' + cuando.slice(11, 16)), linea('p', x.rechazo));
        c.append(boton('Enviar igual', function () {
          if (/^(recepcion|vencimientos)$/.test(x.app) && !x.id) { d.igual = true; d.forzar = true; }
          x.rechazo = ''; x.intentos = 0;
          cambiar(x).then(function () { ventana.close(); return vaciar(); });
        }), boton('Descartar', function () { if (confirm('¿Descartar? No se va a enviar y se borra de este celular.')) sacar(x.n).then(function () { c.remove(); pintar(); if (!ventana.querySelector('section')) ventana.close(); }); }));
        ventana.append(c);
      });
      ventana.append(boton('Cerrar', function () { ventana.close(); }));
      document.body.append(ventana); ventana.showModal();
    });
  }

  // La app se escribe sobre la portada y eso borra los avisos de la ventana: por eso se puede llamar de nuevo
  function instalar() {
    yo.addEventListener('online', function () { ultimoOk = 0; vaciar().then(function () { return hayRed(); }); });
    yo.addEventListener('offline', function () { estado(false); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) vaciar(); });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pintar); else pintar();
  }

  // Lo último que contestó la planilla a ese mismo pedido, sin salir a internet. Falla si no hay nada guardado.
  function ultima(app, f, a) {
    return clave(app, f, a).then(function (k) { return traer('lecturas', k); }).then(function (g) { if (!g) throw falla(); return g.r; });
  }

  yo.paloteRed = {
    pedir: pedir, ultima: ultima, cierre: cierre, preparar: preparar, planes: planes, olvidar: olvidar, vaciar: vaciar, instalar: enPagina ? instalar : function () {},
    guarda: function (f) { return Object.keys(ESCRIBE).some(function (k) { return k.split('.')[1] === f; }); },
    borrador: function (k, v) { return arguments.length > 1 ? poner('borradores', k, v) : traer('borradores', k); }
  };
  if (enPagina) {
    instalar();
    hayRed().then(function (hay) { if (hay) vaciar(); });
    setInterval(function () { if (document.hidden) return; if (sinRed) { hayRed().then(function (hay) { if (hay) vaciar(); }); } else if (habia) vaciar(); }, 20000);
  }
})(self);
