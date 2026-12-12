/* =============================================================
   Luna La Rosa — App de administrativos (instalable en el celular)
   Pestañas: Inicio · Escáner · Inscritos · Notas · Compras
   Usa el mismo Apps Script que la web (acción "admin") y entra con el PIN de administrativos.
   Sin API_URL funciona en modo demostración con los datos guardados en este navegador.
   ============================================================= */
(function () {
  "use strict";
  var C = window.MORLEY_CONFIG || {};
  var DEMO = !C.API_URL;
  var app = document.getElementById("app");
  var CLAVE_SESION = "llr_admin_sesion";
  var lector = null;

  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function hoy() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function soles(n) { return "S/ " + Number(n || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function msg(tipo, t) { return '<div class="msg ' + tipo + '">' + esc(t) + "</div>"; }
  function sesion() { return localStorage.getItem(CLAVE_SESION) || ""; }

  // ---------- conexión (real o demostración) ----------
  function api(op, datos) {
    datos = Object.assign({ op: op, sesion: sesion() }, datos || {});
    var p = DEMO ? Promise.resolve(demo(datos)) :
      fetch(C.API_URL, { method: "POST", body: JSON.stringify(Object.assign({ accion: "admin" }, datos)) }).then(function (r) { return r.json(); });
    return p.then(function (r) {
      if (r && r.sesionVencida) { localStorage.removeItem(CLAVE_SESION); pintarLogin(r.error); throw new Error(r.error); }
      return r;
    });
  }

  // Demostración: mismos datos que la web (morley_demo en este navegador)
  function db() { return JSON.parse(localStorage.getItem("morley_demo") || '{"alumnos":[],"asistencia":[],"notas":[]}'); }
  function guardar(x) { localStorage.setItem("morley_demo", JSON.stringify(x)); }
  // Demostración: mensualidades y cálculo del vencimiento (igual que en Codigo.gs)
  var PRECIOS = {}; PRECIOS[C.CICLO] = 220; PRECIOS["Ciclo Regular"] = 250; PRECIOS["Ciclo Escolar"] = 210; PRECIOS["Ciclo Universitario"] = 200;
  function sumarMes(s) { var p = s.split("-"), f = new Date(+p[0], +p[1], 1), d = Math.min(+p[2], new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate()); f.setDate(d); return f.getFullYear() + "-" + ("0" + (f.getMonth() + 1)).slice(-2) + "-" + ("0" + f.getDate()).slice(-2); }
  function nuevoVencimiento(actual) { var v = sumarMes(actual || C.INICIO_CICLO || hoy()); while (v <= hoy()) v = sumarMes(v); return v; }
  function bonita(s) { return s ? s.split("-").reverse().join("/") : ""; }
  var LISTAS = { alumnos: { clave: "alumnos", estados: ["Pendiente de pago", "Activo", "Deuda", "Retirado"], def: "Activo" },
    universitarios: { clave: "universitarios", estados: ["Nuevo", "Contactado", "Pagó", "No continúa"], def: "Nuevo" },
    cero: { clave: "cicloCero", estados: ["Nuevo", "Contactado", "Pagó", "No continúa"], def: "Nuevo" } };
  function demo(d) {
    var x = db(), mes = hoy().slice(0, 7);
    if (d.op === "login") return d.pin === "123456" ? { ok: true, sesion: "demo" } : { ok: false, error: "PIN incorrecto. En demostración es 123456." };
    if (d.sesion !== "demo") return { ok: false, sesionVencida: true, error: "Vuelve a ingresar con el PIN." };
    switch (d.op) {
      case "resumen":
        var al = x.alumnos || [];
        return { ok: true, asistenciasHoy: (x.asistencia || []).filter(function (a) { return a.fecha === hoy(); }).length,
          activos: al.filter(function (a) { return (a.estado || "Activo") === "Activo"; }).length, deuda: al.filter(function (a) { return a.estado === "Deuda"; }).length,
          pendientesPago: al.filter(function (a) { return a.estado === "Pendiente de pago"; }).length,
          vencidos: al.filter(function (a) { return (a.estado || "Activo") === "Activo" && a.vence && a.vence < hoy(); }).length,
          univNuevos: (x.universitarios || []).filter(function (a) { return (a.estado || "Nuevo") === "Nuevo"; }).length,
          ceroNuevos: (x.cicloCero || []).filter(function (a) { return (a.estado || "Nuevo") === "Nuevo"; }).length,
          comprasMes: (x.compras || []).filter(function (c) { return c.fecha.slice(0, 7) === mes; }).reduce(function (t, c) { return t + Number(c.monto); }, 0) };
      case "listar":
        var L = LISTAS[d.hoja], filas = x[L.clave] || [];
        return { ok: true, estados: L.estados, lista: filas.map(function (f, i) {
          var o = { fila: i, nombre: f.nombres + " " + f.apellidos, dni: f.dni, celular: f.celular, estado: f.estado || L.def, fecha: (f.fecha || "").slice(0, 10) };
          if (d.hoja === "alumnos") {
            o.codigo = f.codigo; o.detalle = (f.ciclo || C.CICLO) + " · " + (f.area || "") + " · " + (f.carrera || "") + " · Apoderado: " + (f.apoderado || "—");
            o.vence = f.vence || ""; o.vencido = !!(f.vence && f.vence < hoy()); o.foto = f.foto || ""; o.dniPdf = f.dniPdf || "";
            o.pago = { metodo: f.metodoPago || "", monto: f.monto || "", operacion: f.operacion || "", comprobante: f.comprobante || "" };
            o.mensualidad = PRECIOS[f.ciclo || C.CICLO] || "";
          }
          else if (d.hoja === "universitarios") { o.detalle = [f.universidad, f.carrera, f.semestre, (f.cursos || []).join(", "), f.modalidad, f.horario].join(" · "); o.acceso = f.acceso || ""; }
          else o.detalle = [f.grado, (f.cursos || []).join(", "), f.duracion, f.horario, f.modalidad, "Apoderado: " + (f.apoderado || "—")].join(" · ");
          return o;
        }).reverse() };
      case "estado": x[LISTAS[d.hoja].clave][d.fila].estado = d.estado; guardar(x); return { ok: true };
      case "pago":
        var pa = (x.alumnos || []).filter(function (z) { return z.codigo === d.codigo; })[0];
        if (!pa) return { ok: false, error: "No existe ese código." };
        var primero = pa.estado === "Pendiente de pago" || !pa.vence;
        if (!(+d.monto > 0)) return { ok: false, error: "El monto no es válido." };
        pa.vence = nuevoVencimiento(primero ? "" : pa.vence); pa.estado = "Activo";
        x.pagos = x.pagos || []; x.pagos.push({ fecha: hoy(), codigo: pa.codigo, concepto: primero ? "Matrícula y primer mes" : "Mensualidad", monto: d.monto, metodo: d.metodo, vence: pa.vence });
        guardar(x);
        return { ok: true, vence: pa.vence, mensaje: (primero ? "Matrícula activada" : "Mes renovado") + ": el carnet de " + pa.nombres + " vence el " + bonita(pa.vence) + ". (En demostración no se envía el carnet por correo.)" };
      case "restablecer":
        var a = (x.alumnos || []).filter(function (z) { return z.codigo === d.codigo; })[0];
        if (!a) return { ok: false, error: "No existe ese código." };
        delete a.clave; guardar(x); return { ok: true, mensaje: "La contraseña de " + a.nombres + " vuelve a ser su DNI." };
      case "nota":
        var b = (x.alumnos || []).filter(function (z) { return z.codigo === d.codigo; })[0];
        if (!b) return { ok: false, error: "No existe ese código en este celular." };
        x.notas.push({ codigo: d.codigo, fecha: d.fecha, evaluacion: d.evaluacion, curso: d.curso, nota: d.nota }); guardar(x);
        return { ok: true, mensaje: "Nota guardada para " + b.nombres + " " + b.apellidos + "." };
      case "asistencia":
        var c = (x.alumnos || []).filter(function (z) { return z.codigo === d.codigo; })[0];
        if (!c) return { ok: false, error: "El código no existe." };
        if (!d.manual && c.token !== d.token) return { ok: false, error: "El QR no coincide con el carnet registrado." };
        if ((c.estado || "Activo") !== "Activo") return { ok: false, error: "Alumno en estado: " + c.estado + ". Derivar a secretaría." };
        if (c.vence && hoy() > c.vence) return { ok: false, error: "Carnet vencido el " + bonita(c.vence) + ": debe renovar su pago en secretaría." };
        var ya = x.asistencia.some(function (r) { return r.codigo === d.codigo && r.fecha === hoy(); });
        if (!ya) { x.asistencia.push({ codigo: d.codigo, fecha: hoy(), hora: new Date().toTimeString().slice(0, 5) }); guardar(x); }
        return { ok: true, repetido: ya, nombre: c.nombres + " " + c.apellidos, codigo: d.codigo };
      case "compra":
        x.compras = x.compras || [];
        x.compras.push({ fecha: d.fecha, descripcion: d.descripcion, categoria: d.categoria, monto: Number(d.monto).toFixed(2), metodo: d.metodo, foto: d.foto || "", quien: d.quien });
        try { guardar(x); } catch (e) { x.compras.pop(); x.compras.push({ fecha: d.fecha, descripcion: d.descripcion, categoria: d.categoria, monto: Number(d.monto).toFixed(2), metodo: d.metodo, foto: "", quien: d.quien }); guardar(x); }
        return { ok: true, mensaje: "Compra registrada." };
      case "compras":
        var cs = (x.compras || []).slice(-40).reverse();
        return { ok: true, lista: cs, totalMes: (x.compras || []).filter(function (z) { return z.fecha.slice(0, 7) === mes; }).reduce(function (t, z) { return t + Number(z.monto); }, 0) };
      case "accesoUniv":
        var u = (x.universitarios || [])[d.fila];
        if (!u) return { ok: false, error: "Esa inscripción no existe." };
        x.alumnos = x.alumnos || [];
        var ex = x.alumnos.filter(function (z) { return z.dni === u.dni && z.ciclo === "Ciclo Universitario"; })[0];
        if (!ex) {
          var base = parseInt(String(u.dni).slice(-4), 10) || 0, cod;
          for (var k = 0; k < 10000; k++) { cod = ((C.PREFIJOS || {})["Ciclo Universitario"] || "202703") +("000" + ((base + k) % 10000)).slice(-4); if (!x.alumnos.some(function (z) { return z.codigo === cod; })) break; }
          ex = { codigo: cod, fecha: new Date().toISOString(), nombres: u.nombres, apellidos: u.apellidos, dni: u.dni, celular: u.celular, correo: u.correo,
            grado: u.semestre, universidad: u.universidad, carrera: u.carrera, estado: "Activo", ciclo: "Ciclo Universitario", token: "" };
          x.alumnos.push(ex);
        }
        u.acceso = ex.codigo; u.estado = "Pagó"; guardar(x);
        return { ok: true, codigo: ex.codigo, mensaje: "Acceso creado: código " + ex.codigo + ", contraseña = su DNI. (En demostración no se envía el correo.)" };
      case "material":
        if (!d.titulo) return { ok: false, error: "Escribe el título." };
        if (!/^https?:\/\/\S+$/i.test(d.enlace || "")) return { ok: false, error: "El enlace debe empezar con https://" };
        x.materiales = x.materiales || [];
        x.materiales.push({ fecha: hoy(), para: d.para, curso: d.curso || "General", titulo: d.titulo, enlace: d.enlace, tipo: d.tipo, quien: d.quien });
        guardar(x); return { ok: true, mensaje: "Material publicado para " + d.para + "." };
      case "materiales":
        return { ok: true, lista: (x.materiales || []).map(function (m, i) { return Object.assign({ fila: i }, m); }).reverse() };
      case "borrarMaterial":
        var mt = (x.materiales || [])[d.fila];
        if (!mt || mt.enlace !== d.enlace) return { ok: false, error: "Ese material ya no existe." };
        x.materiales.splice(d.fila, 1); guardar(x); return { ok: true, mensaje: "Material borrado." };
    }
    return { ok: false, error: "Operación no válida." };
  }

  // ---------- ingreso con PIN ----------
  function pintarLogin(aviso) {
    detenerLector();
    $("#tabs").hidden = true; $("#salir").hidden = true;
    app.innerHTML = '<div class="login"><img src="../assets/icono.svg" alt=""><h2>Administración</h2><p style="color:var(--gris)">Solo para el personal de Luna La Rosa.</p>' +
      (aviso ? msg("error", aviso) : "") +
      '<form id="f-login"><label for="pin">PIN de administrativos</label><input id="pin" type="password" inputmode="numeric" maxlength="10" autocomplete="off">' +
      '<div id="m-login"></div><button class="btn btn-naranja mt" type="submit">Entrar</button></form></div>';
    $("#pin").focus();
    $("#f-login").addEventListener("submit", function (e) {
      e.preventDefault();
      var m = $("#m-login"); m.innerHTML = msg("ok", "Verificando…");
      api("login", { pin: $("#pin").value.trim() }).then(function (r) {
        if (!r.ok) { m.innerHTML = msg("error", r.error); return; }
        localStorage.setItem(CLAVE_SESION, r.sesion); arrancar();
      }).catch(function () { m.innerHTML = msg("error", "Sin conexión. Revisa tu internet."); });
    });
  }

  // ---------- Inicio ----------
  var vistas = {};
  vistas.inicio = function () {
    app.innerHTML = "<h2>Resumen de hoy</h2><div id='kpis'><p class='vacio'>Cargando…</p></div>" +
      '<div class="accesos"><a href="#escaner"><span>📷</span>Registrar asistencia</a><a href="#compras"><span>🧾</span>Registrar compra</a>' +
      '<a href="#inscritos"><span>👥</span>Ver inscritos</a><a href="#notas"><span>📝</span>Subir notas</a></div>';
    api("resumen").then(function (r) {
      if (!r.ok) throw new Error(r.error);
      $("#kpis").innerHTML = '<div class="kpis">' +
        '<div class="kpi"><b>' + r.asistenciasHoy + "</b><span>asistencias hoy</span></div>" +
        '<div class="kpi"><b>' + r.activos + "</b><span>alumnos activos</span></div>" +
        '<div class="kpi' + (r.pendientesPago ? " alerta" : "") + '"><b>' + (r.pendientesPago || 0) + "</b><span>pagos por confirmar</span></div>" +
        '<div class="kpi' + (r.vencidos ? " alerta" : "") + '"><b>' + (r.vencidos || 0) + "</b><span>carnets vencidos</span></div>" +
        '<div class="kpi' + (r.deuda ? " alerta" : "") + '"><b>' + r.deuda + "</b><span>alumnos con deuda</span></div>" +
        '<div class="kpi' + (r.univNuevos + r.ceroNuevos ? " alerta" : "") + '"><b>' + (r.univNuevos + r.ceroNuevos) + "</b><span>inscripciones por contactar</span></div>" +
        '<div class="kpi" style="grid-column:1/-1"><b>' + soles(r.comprasMes) + "</b><span>gastado en compras este mes</span></div></div>";
    }).catch(function (e) { $("#kpis").innerHTML = msg("error", e.message || "Sin conexión."); });
  };

  // ---------- Escáner ----------
  vistas.escaner = function () {
    app.innerHTML = "<h2>Asistencia</h2><div id='lector'></div><div id='res'></div>" +
      '<form id="f-manual" class="tarjeta mt"><label for="manual">¿No lee el QR? Escribe el código</label>' +
      '<div class="fila2"><input id="manual" inputmode="numeric" maxlength="10" placeholder="2027010000"><button class="btn btn-azul" type="submit">Registrar</button></div></form>';
    $("#f-manual").addEventListener("submit", function (e) {
      e.preventDefault(); var c = $("#manual").value.trim();
      if (!/^\d{10}$/.test(c)) return resultado({ ok: false, error: "El código tiene 10 dígitos." });
      registrar({ codigo: c, manual: true }); $("#manual").value = "";
    });
    cargar("https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js", "Html5Qrcode").then(function () {
      if (!$("#lector")) return;
      lector = new window.Html5Qrcode("lector"); var ocupado = false;
      lector.start({ facingMode: "environment" }, { fps: 10, qrbox: 220 }, function (t) {
        if (ocupado) return; ocupado = true;
        var p = t.split("|");
        var prom = (p.length === 3 && p[0] === "LLR") ? registrar({ codigo: p[1], token: p[2] }) : Promise.resolve(resultado({ ok: false, error: "Este QR no es un carnet Luna La Rosa." }));
        prom.then(function () { setTimeout(function () { ocupado = false; }, 2500); });
      }).catch(function () { resultado({ ok: false, error: "No se pudo abrir la cámara. Da permiso o usa el código manual." }); });
    }).catch(function () { resultado({ ok: false, error: "No se pudo cargar el lector. Revisa tu conexión." }); });
  };
  function registrar(d) {
    return api("asistencia", d).then(resultado).catch(function (e) { resultado({ ok: false, error: e.message || "Sin conexión." }); });
  }
  function resultado(r) {
    var z = $("#res"); if (!z) return;
    z.innerHTML = '<div class="resultado ' + (r.ok ? "ok" : "error") + '">' + (r.ok ? "<strong>" + esc(r.nombre) + "</strong>" + esc(r.codigo) + " · " + (r.repetido ? "Ya registró su ingreso hoy" : "Ingreso registrado ✔")
      : "<strong>No válido</strong>" + esc(r.error || "")) + "</div>";
    if (navigator.vibrate) navigator.vibrate(r.ok ? 120 : [80, 60, 80]);
  }
  function cargar(src, global) {
    return new Promise(function (ok, mal) {
      if (window[global]) return ok();
      var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = mal; document.head.appendChild(s);
    });
  }
  function detenerLector() { if (lector) { try { lector.stop(); } catch (e) { /* ya detenido */ } lector = null; } }

  // ---------- Inscritos ----------
  var listaActual = "alumnos";
  vistas.inscritos = function () {
    app.innerHTML = '<h2>Inscritos</h2><div class="segmento">' +
      [["alumnos", "Alumnos"], ["universitarios", "Universitario"], ["cero", "Ciclo Cero"]].map(function (s) {
        return '<button type="button" data-l="' + s[0] + '"' + (s[0] === listaActual ? ' class="activo"' : "") + ">" + s[1] + "</button>";
      }).join("") + '</div><input id="buscar" type="search" placeholder="Buscar por nombre, DNI o código"><div id="lista" class="mt"><p class="vacio">Cargando…</p></div>';
    Array.prototype.forEach.call(app.querySelectorAll(".segmento button"), function (b) {
      b.addEventListener("click", function () { listaActual = b.getAttribute("data-l"); vistas.inscritos(); });
    });
    api("listar", { hoja: listaActual }).then(function (r) {
      if (!r.ok) throw new Error(r.error);
      var pintar = function () {
        var q = $("#buscar").value.trim().toLowerCase();
        var l = r.lista.filter(function (p) { return !q || (p.nombre + " " + p.dni + " " + (p.codigo || "")).toLowerCase().indexOf(q) >= 0; });
        $("#lista").innerHTML = l.length ? l.map(function (p) {
          var pend = p.estado === "Pendiente de pago";
          return '<div class="persona"><div class="cab"><div><b>' + esc(p.nombre) + "</b><small>" + (p.codigo ? "Código " + esc(p.codigo) + " · " : "") + "DNI " + esc(p.dni) + " · " + esc(p.fecha || "") + "</small>" +
            "<small>" + esc(p.detalle || "") + "</small>" +
            (p.vence ? '<small class="' + (p.vencido ? "txt-error" : "txt-ok") + '">Carnet ' + (p.vencido ? "vencido el " : "vence el ") + esc(bonita(p.vence)) + "</small>" : "") +
            (p.pago && (p.pago.metodo || p.pago.monto) && pend ? '<small class="txt-alerta">Pago declarado: ' + esc(p.pago.metodo) + " · S/ " + esc(p.pago.monto) + (p.pago.operacion ? " · Op. " + esc(p.pago.operacion) : "") + "</small>" : "") +
            '</div><span class="estado ' + esc(String(p.estado).split(" ")[0]) + '">' + esc(p.estado) + "</span></div>" +
            (p.codigo ? '<div class="docs">' +
              (p.foto ? (p.foto.indexOf("data:") === 0 ? '<img class="mini-foto" src="' + esc(p.foto) + '" alt="Foto">' : '<a href="' + esc(p.foto) + '" target="_blank" rel="noopener">📷 Foto</a>') : "") +
              (p.dniPdf ? (p.dniPdf.indexOf("http") === 0 ? '<a href="' + esc(p.dniPdf) + '" target="_blank" rel="noopener">📄 DNI</a>' : "<span>📄 DNI recibido</span>") : '<span class="txt-error">Sin DNI</span>') +
              (p.pago && p.pago.comprobante ? (p.pago.comprobante.indexOf("data:") === 0 ? '<img class="mini-foto" src="' + esc(p.pago.comprobante) + '" alt="Captura del pago">' : '<a href="' + esc(p.pago.comprobante) + '" target="_blank" rel="noopener">🧾 Captura del pago</a>') : "") +
              '</div><button class="btn-pago ' + (pend ? "confirmar" : "") + '" type="button" data-cod="' + esc(p.codigo) + '" data-monto="' + esc(pend ? p.pago.monto : p.mensualidad) + '" data-metodo="' + esc(pend ? p.pago.metodo : "Efectivo") + '" data-op="' + esc(pend ? p.pago.operacion : "") + '">' +
              (pend ? "✔ Confirmar pago y enviar carnet" : "💵 Registrar pago del mes") + "</button>" : "") +
            // Ciclo Universitario: cuando paga, se le da código y contraseña para el Área de alumnos (sin carnet)
            (listaActual === "universitarios" ? (p.acceso ? '<small class="txt-ok acceso-ok">🔑 Tiene acceso al Área de alumnos · código <b>' + esc(p.acceso) + "</b></small>"
              : '<button class="btn-pago confirmar btn-acceso" type="button" data-fila="' + p.fila + '">🔑 Pagó: dar acceso al Área de alumnos</button>') : "") +
            '<div class="acciones"><select data-fila="' + p.fila + '">' + r.estados.map(function (e) { return "<option" + (e === p.estado ? " selected" : "") + ">" + esc(e) + "</option>"; }).join("") + "</select>" +
            (p.celular ? '<a class="wa" href="https://wa.me/51' + esc(String(p.celular).replace(/\D/g, "")) + '" target="_blank" rel="noopener">WhatsApp</a>' : "") +
            (p.codigo ? '<button class="reset" type="button" data-cod="' + esc(p.codigo) + '">Contraseña = DNI</button>' : "") + "</div></div>";
        }).join("") : '<p class="vacio">No hay inscritos' + (q ? " con esa búsqueda" : " todavía") + ".</p>";
        Array.prototype.forEach.call(app.querySelectorAll(".acciones select"), function (s) {
          s.addEventListener("change", function () {
            api("estado", { hoja: listaActual, fila: s.getAttribute("data-fila"), estado: s.value }).then(function (x) {
              if (!x.ok) return alert(x.error);
              var et = s.closest(".persona").querySelector(".estado"); et.textContent = s.value; et.className = "estado " + s.value.split(" ")[0];
              r.lista.forEach(function (p) { if (String(p.fila) === s.getAttribute("data-fila")) p.estado = s.value; });
            });
          });
        });
        Array.prototype.forEach.call(app.querySelectorAll(".btn-acceso"), function (b) {
          b.addEventListener("click", function () {
            if (!confirm("¿Confirmas que pagó? Se le creará su código del Área de alumnos (contraseña = su DNI) y se le enviará por correo.")) return;
            b.disabled = true; b.textContent = "Creando acceso…";
            api("accesoUniv", { fila: b.getAttribute("data-fila") }).then(function (x) {
              alert(x.ok ? x.mensaje : x.error); vistas.inscritos();
            }).catch(function (e) { alert(e.message || "Sin conexión."); b.disabled = false; });
          });
        });
        // Pago: formulario corto dentro de la tarjeta (método, monto y n.° de operación)
        Array.prototype.forEach.call(app.querySelectorAll(".btn-pago:not(.btn-acceso)"), function (b) {
          b.addEventListener("click", function () {
            var caja = b.nextElementSibling;
            if (caja && caja.classList.contains("form-pago")) { caja.remove(); return; }
            var metodos = ["Efectivo", "Yape", "Plin", "Transferencia"], m0 = b.getAttribute("data-metodo") || "Efectivo";
            b.insertAdjacentHTML("afterend", '<div class="form-pago"><div class="fila2"><div><label>Monto (S/)</label><input class="fp-monto" type="number" step="0.01" inputmode="decimal" value="' + esc(b.getAttribute("data-monto")) + '"></div>' +
              '<div><label>Método</label><select class="fp-metodo">' + metodos.map(function (x) { return "<option" + (x === m0 ? " selected" : "") + ">" + x + "</option>"; }).join("") + "</select></div></div>" +
              '<label>N.° de operación (opcional)</label><input class="fp-op" maxlength="30" value="' + esc(b.getAttribute("data-op")) + '">' +
              '<button class="btn btn-naranja mt fp-guardar" type="button">Guardar pago</button><div class="fp-msg"></div></div>');
            var f = b.nextElementSibling;
            f.querySelector(".fp-guardar").addEventListener("click", function () {
              var g = this; g.disabled = true; f.querySelector(".fp-msg").innerHTML = msg("ok", "Guardando y enviando el carnet…");
              api("pago", { codigo: b.getAttribute("data-cod"), monto: f.querySelector(".fp-monto").value, metodo: f.querySelector(".fp-metodo").value,
                operacion: f.querySelector(".fp-op").value.trim(), quien: localStorage.getItem("llr_admin_quien") || "" }).then(function (x) {
                if (!x.ok) { g.disabled = false; f.querySelector(".fp-msg").innerHTML = msg("error", x.error); return; }
                alert(x.mensaje); vistas.inscritos();
              }).catch(function (e) { g.disabled = false; f.querySelector(".fp-msg").innerHTML = msg("error", e.message || "Sin conexión."); });
            });
          });
        });
        Array.prototype.forEach.call(app.querySelectorAll(".reset"), function (b) {
          b.addEventListener("click", function () {
            if (!confirm("¿La contraseña de este alumno vuelve a ser su DNI?")) return;
            api("restablecer", { codigo: b.getAttribute("data-cod") }).then(function (x) { alert(x.ok ? x.mensaje : x.error); });
          });
        });
      };
      $("#buscar").addEventListener("input", pintar); pintar();
    }).catch(function (e) { $("#lista").innerHTML = msg("error", e.message || "Sin conexión."); });
  };

  // ---------- Notas ----------
  var CURSOS = ["General (simulacro)", "Aritmética", "Álgebra", "Geometría", "Trigonometría", "Razonamiento Matemático", "Física", "Química", "Biología",
    "Lenguaje", "Razonamiento Verbal", "Literatura", "Historia", "Geografía", "Economía", "Psicología y Filosofía", "Educación Cívica", "Inglés"];
  vistas.notas = function () {
    app.innerHTML = '<h2>Subir una nota</h2><form id="f-nota" class="tarjeta">' +
      '<label for="n-cod">Código del alumno</label><input id="n-cod" inputmode="numeric" maxlength="10" placeholder="2027010000">' +
      '<div class="fila2"><div><label for="n-fecha">Fecha</label><input id="n-fecha" type="date" value="' + hoy() + '"></div>' +
      '<div><label for="n-nota">Nota (0 a 20)</label><input id="n-nota" type="number" min="0" max="20" step="0.5" inputmode="decimal"></div></div>' +
      '<label for="n-eval">Evaluación</label><input id="n-eval" placeholder="Simulacro 1" value="' + esc(localStorage.getItem("llr_admin_eval") || "") + '">' +
      '<label for="n-curso">Curso</label><select id="n-curso">' + CURSOS.map(function (c) { return "<option>" + c + "</option>"; }).join("") + "</select>" +
      '<div id="m-nota"></div><button class="btn btn-naranja mt" type="submit">Guardar nota</button></form>' +
      '<p style="color:var(--gris);font-size:.85rem">Consejo: la evaluación se recuerda, así puedes subir las notas de todo el salón seguidas.</p>';
    $("#f-nota").addEventListener("submit", function (e) {
      e.preventDefault();
      var d = { codigo: $("#n-cod").value.trim(), fecha: $("#n-fecha").value, nota: $("#n-nota").value, evaluacion: $("#n-eval").value.trim(), curso: $("#n-curso").value }, m = $("#m-nota");
      if (!/^\d{10}$/.test(d.codigo)) return (m.innerHTML = msg("error", "El código tiene 10 dígitos."));
      if (d.nota === "" || +d.nota < 0 || +d.nota > 20) return (m.innerHTML = msg("error", "La nota va de 0 a 20."));
      if (!d.evaluacion) return (m.innerHTML = msg("error", "Escribe el nombre de la evaluación."));
      localStorage.setItem("llr_admin_eval", d.evaluacion);
      m.innerHTML = msg("ok", "Guardando…");
      api("nota", d).then(function (r) {
        m.innerHTML = msg(r.ok ? "ok" : "error", r.ok ? r.mensaje : r.error);
        if (r.ok) { $("#n-cod").value = ""; $("#n-nota").value = ""; $("#n-cod").focus(); }
      }).catch(function (x) { m.innerHTML = msg("error", x.message || "Sin conexión."); });
    });
  };

  // ---------- Compras ----------
  var CATEGORIAS = ["Materiales y útiles", "Impresiones y copias", "Limpieza", "Servicios (luz, agua, internet)", "Alquiler", "Publicidad", "Mantenimiento", "Equipos", "Pago a personal", "Otros"];
  var METODOS = ["Efectivo", "Yape", "Plin", "Transferencia", "Tarjeta"];
  vistas.compras = function () {
    var foto = "";
    app.innerHTML = '<h2>Registrar una compra</h2><form id="f-compra" class="tarjeta">' +
      '<label for="c-desc">¿Qué se compró?</label><input id="c-desc" maxlength="200" placeholder="Ej.: 2 millares de hojas bond">' +
      '<div class="fila2"><div><label for="c-monto">Precio total (S/)</label><input id="c-monto" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0.00"></div>' +
      '<div><label for="c-fecha">Fecha</label><input id="c-fecha" type="date" value="' + hoy() + '"></div></div>' +
      '<div class="fila2"><div><label for="c-cat">Categoría</label><select id="c-cat">' + CATEGORIAS.map(function (c) { return "<option>" + c + "</option>"; }).join("") + "</select></div>" +
      '<div><label for="c-met">Pagado con</label><select id="c-met">' + METODOS.map(function (c) { return "<option>" + c + "</option>"; }).join("") + "</select></div></div>" +
      '<label>Foto de la factura, boleta o Yape</label><label class="foto-btn"><input id="c-foto" type="file" accept="image/*" capture="environment">📷 Tomar o elegir foto</label><img id="c-prev" class="foto-prev" hidden alt="Comprobante">' +
      '<label for="c-quien">Registrado por</label><input id="c-quien" maxlength="60" placeholder="Tu nombre" value="' + esc(localStorage.getItem("llr_admin_quien") || "") + '">' +
      '<div id="m-compra"></div><button class="btn btn-naranja mt" type="submit" id="b-compra">Guardar compra</button></form>' +
      '<h3>Compras registradas</h3><div id="compras"><p class="vacio">Cargando…</p></div>';
    $("#c-foto").addEventListener("change", function () {
      var f = this.files[0]; if (!f) return;
      comprimir(f).then(function (url) { foto = url; var p = $("#c-prev"); p.src = url; p.hidden = false; })
        .catch(function () { $("#m-compra").innerHTML = msg("error", "No se pudo leer la foto. Prueba con otra."); });
    });
    $("#f-compra").addEventListener("submit", function (e) {
      e.preventDefault();
      var d = { descripcion: $("#c-desc").value.trim(), monto: $("#c-monto").value, fecha: $("#c-fecha").value, categoria: $("#c-cat").value, metodo: $("#c-met").value, quien: $("#c-quien").value.trim(), foto: foto }, m = $("#m-compra");
      if (!d.descripcion) return (m.innerHTML = msg("error", "Escribe qué se compró."));
      if (!(+d.monto > 0)) return (m.innerHTML = msg("error", "Escribe el precio total."));
      if (!foto && !confirm("¿Guardar sin foto del comprobante?")) return;
      localStorage.setItem("llr_admin_quien", d.quien);
      var b = $("#b-compra"); b.disabled = true; m.innerHTML = msg("ok", "Guardando…");
      api("compra", d).then(function (r) {
        b.disabled = false;
        if (!r.ok) return (m.innerHTML = msg("error", r.error));
        vistas.compras(); $("#m-compra").innerHTML = msg("ok", "Compra registrada ✔");
      }).catch(function (x) { b.disabled = false; m.innerHTML = msg("error", x.message || "Sin conexión."); });
    });
    api("compras").then(function (r) {
      if (!r.ok) throw new Error(r.error);
      $("#compras").innerHTML = '<div class="total"><span>Gastado este mes</span><b>' + soles(r.totalMes) + "</b></div>" +
        (r.lista.length ? r.lista.map(function (c) {
          return '<div class="compra"><div><b>' + esc(c.descripcion) + "</b><small>" + esc(c.fecha) + " · " + esc(c.categoria) + " · " + esc(c.metodo) + (c.quien ? " · " + esc(c.quien) : "") + "</small>" +
            (c.foto ? '<a href="' + esc(c.foto) + '" target="_blank" rel="noopener">Ver comprobante</a>' : "<small>Sin foto</small>") + '</div><div class="monto">' + soles(c.monto) + "</div></div>";
        }).join("") : '<p class="vacio">Todavía no hay compras registradas.</p>');
    }).catch(function (e) { $("#compras").innerHTML = msg("error", e.message || "Sin conexión."); });
  };
  // ---------- Materiales (links que ven los alumnos en su Área, según su ciclo) ----------
  var PARA = [["Ciclo Universitario", "Ciclo Universitario"], ["Ciclo Escolar", "Ciclo Escolar"], ["Preuniversitario", "Preuniversitario (Verano y Regular)"], ["Todos", "Todos los alumnos"]];
  var TIPOS = ["Libro", "PDF", "Video", "Práctica", "Otro"];
  var ICONOS = { Libro: "📘", PDF: "📄", Video: "🎬", "Práctica": "✏️", Otro: "🔗" };
  vistas.materiales = function () {
    var para0 = localStorage.getItem("llr_admin_para") || "Ciclo Universitario";
    app.innerHTML = '<h2>Subir un material</h2><form id="f-mat" class="tarjeta">' +
      '<label for="m-para">¿Para quiénes?</label><select id="m-para">' + PARA.map(function (p) { return '<option value="' + p[0] + '"' + (p[0] === para0 ? " selected" : "") + ">" + p[1] + "</option>"; }).join("") + "</select>" +
      '<div class="fila2"><div><label for="m-curso">Curso</label><input id="m-curso" maxlength="60" placeholder="Ej.: Cálculo I" value="' + esc(localStorage.getItem("llr_admin_curso") || "") + '"></div>' +
      '<div><label for="m-tipo">Tipo</label><select id="m-tipo">' + TIPOS.map(function (t) { return "<option>" + t + "</option>"; }).join("") + "</select></div></div>" +
      '<label for="m-titulo">Título</label><input id="m-titulo" maxlength="150" placeholder="Ej.: Cálculo de una variable – Stewart">' +
      '<label for="m-enlace">Enlace (link)</label><input id="m-enlace" type="url" inputmode="url" placeholder="https://drive.google.com/…">' +
      '<p style="color:var(--gris);font-size:.82rem;margin:.3em 0 0">Si es de Google Drive, compártelo como «Cualquier persona con el enlace puede ver».</p>' +
      '<div id="m-msg"></div><button class="btn btn-naranja mt" type="submit" id="b-mat">Publicar material</button></form>' +
      '<h3>Materiales publicados</h3><div class="segmento" id="filtro-mat">' + [["", "Todos"]].concat(PARA.slice(0, 3).map(function (p) { return [p[0], p[0].replace("Ciclo ", "")]; })).map(function (p, i) {
        return '<button type="button" data-p="' + p[0] + '"' + (i === 0 ? ' class="activo"' : "") + ">" + p[1] + "</button>"; }).join("") + '</div><div id="mats" class="mt"><p class="vacio">Cargando…</p></div>';
    $("#f-mat").addEventListener("submit", function (e) {
      e.preventDefault();
      var d = { para: $("#m-para").value, curso: $("#m-curso").value.trim(), tipo: $("#m-tipo").value, titulo: $("#m-titulo").value.trim(), enlace: $("#m-enlace").value.trim(), quien: localStorage.getItem("llr_admin_quien") || "" }, m = $("#m-msg");
      if (!d.titulo) return (m.innerHTML = msg("error", "Escribe el título."));
      if (!/^https?:\/\/\S+$/i.test(d.enlace)) return (m.innerHTML = msg("error", "Pega el enlace completo (empieza con https://)."));
      localStorage.setItem("llr_admin_para", d.para); localStorage.setItem("llr_admin_curso", d.curso);
      var b = $("#b-mat"); b.disabled = true; m.innerHTML = msg("ok", "Publicando…");
      api("material", d).then(function (r) {
        b.disabled = false;
        if (!r.ok) return (m.innerHTML = msg("error", r.error));
        vistas.materiales(); $("#m-msg").innerHTML = msg("ok", r.mensaje + " ✔ Ya lo ven los alumnos.");
      }).catch(function (x) { b.disabled = false; m.innerHTML = msg("error", x.message || "Sin conexión."); });
    });
    api("materiales").then(function (r) {
      if (!r.ok) throw new Error(r.error);
      var filtro = "";
      var pintar = function () {
        var l = r.lista.filter(function (x) { return !filtro || x.para === filtro || x.para === "Todos"; });
        $("#mats").innerHTML = l.length ? l.map(function (x) {
          return '<div class="compra"><div><b>' + (ICONOS[x.tipo] || "🔗") + " " + esc(x.titulo) + "</b><small>" + esc(x.para) + " · " + esc(x.curso || "General") + " · " + esc(x.fecha || "") + "</small>" +
            '<a href="' + esc(/^https?:/i.test(x.enlace) ? x.enlace : "#") + '" target="_blank" rel="noopener noreferrer">Abrir enlace</a></div>' +
            '<button class="reset borrar-mat" type="button" data-fila="' + x.fila + '" data-enlace="' + esc(x.enlace) + '">Borrar</button></div>';
        }).join("") : '<p class="vacio">Todavía no hay materiales' + (filtro ? " para este ciclo" : "") + ".</p>";
        Array.prototype.forEach.call(app.querySelectorAll(".borrar-mat"), function (b) {
          b.addEventListener("click", function () {
            if (!confirm("¿Borrar este material? Los alumnos dejarán de verlo.")) return;
            api("borrarMaterial", { fila: b.getAttribute("data-fila"), enlace: b.getAttribute("data-enlace") }).then(function (x) {
              if (!x.ok) alert(x.error); vistas.materiales();
            }).catch(function (e) { alert(e.message || "Sin conexión."); });
          });
        });
      };
      Array.prototype.forEach.call(app.querySelectorAll("#filtro-mat button"), function (b) {
        b.addEventListener("click", function () {
          filtro = b.getAttribute("data-p");
          Array.prototype.forEach.call(app.querySelectorAll("#filtro-mat button"), function (o) { o.classList.toggle("activo", o === b); });
          pintar();
        });
      });
      pintar();
    }).catch(function (e) { $("#mats").innerHTML = msg("error", e.message || "Sin conexión."); });
  };

  // Reduce la foto (máx. 1280 px, JPEG) para que suba rápido con datos móviles
  function comprimir(archivo) {
    return new Promise(function (ok, mal) {
      var lector = new FileReader();
      lector.onerror = mal;
      lector.onload = function () {
        var img = new Image();
        img.onerror = mal;
        img.onload = function () {
          var max = 1280, k = Math.min(1, max / Math.max(img.width, img.height));
          var c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          ok(c.toDataURL("image/jpeg", 0.72));
        };
        img.src = lector.result;
      };
      lector.readAsDataURL(archivo);
    });
  }

  // ---------- navegación ----------
  function enrutar() {
    detenerLector();
    if (!sesion()) return pintarLogin();
    var t = location.hash.replace("#", "") || "inicio"; if (!vistas[t]) t = "inicio";
    Array.prototype.forEach.call(document.querySelectorAll(".tabs a"), function (a) { a.classList.toggle("activo", a.getAttribute("data-t") === t); });
    vistas[t](); window.scrollTo(0, 0);
  }
  function arrancar() { $("#tabs").hidden = false; $("#salir").hidden = false; enrutar(); }
  $("#salir").addEventListener("click", function () { if (confirm("¿Cerrar sesión en este celular?")) { localStorage.removeItem(CLAVE_SESION); pintarLogin(); } });
  $("#demo").hidden = !DEMO;
  window.addEventListener("hashchange", enrutar);
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function () { /* sin modo sin conexión */ });
  if (sesion()) arrancar(); else pintarLogin();
})();
