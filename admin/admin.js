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
      // ----- Profesores (demostración; igual lógica que Codigo.gs) -----
      case "profesores": return { ok: true, lista: (x.profes || []).map(function (p, i) { return Object.assign({ fila: i }, p); }) };
      case "guardarProfesor":
        if (!d.nombre) return { ok: false, error: "Escribe el nombre del profesor." };
        if (!(+d.tarifa > 0)) return { ok: false, error: "Escribe la tarifa por hora." };
        x.profes = x.profes || [];
        var dp = { nombre: d.nombre, dni: d.dni || "", celular: d.celular || "", cursos: d.cursos || "", tarifa: +d.tarifa, estado: d.estado === "Inactivo" ? "Inactivo" : "Activo" };
        if (d.codigo) { var pe = x.profes.filter(function (p) { return p.codigo === d.codigo; })[0]; if (!pe) return { ok: false, error: "Ese profesor ya no existe." }; Object.assign(pe, dp); guardar(x); return { ok: true, mensaje: "Datos de " + d.nombre + " actualizados." }; }
        var mx = 0; x.profes.forEach(function (p) { mx = Math.max(mx, parseInt(p.codigo.slice(1), 10)); });
        dp.codigo = "P" + ("00" + (mx + 1)).slice(-3); x.profes.push(dp); guardar(x);
        return { ok: true, codigo: dp.codigo, mensaje: "Profesor registrado con el código " + dp.codigo + "." };
      case "clase":
        var pc = (x.profes || []).filter(function (p) { return p.codigo === d.profesor; })[0];
        if (!pc) return { ok: false, error: "Elige un profesor." };
        var hs = Math.round(+d.horas * 100) / 100; if (!(hs > 0 && hs <= 12)) return { ok: false, error: "Las horas van de 0.25 a 12." };
        x.clases = x.clases || [];
        var mc = Math.round(hs * pc.tarifa * 100) / 100;
        x.clases.push({ fecha: d.fecha, profesor: pc.codigo, nombre: pc.nombre, ciclo: d.ciclo, curso: d.curso, horas: hs, tarifa: pc.tarifa, monto: mc }); guardar(x);
        return { ok: true, mensaje: "Clase registrada: " + pc.nombre + " · " + d.curso + " · " + hs + " h = " + soles(mc) + "." };
      case "clases":
        return { ok: true, lista: (x.clases || []).map(function (c, i) { return Object.assign({ fila: i }, c); })
          .filter(function (c) { return (!d.fecha || c.fecha === d.fecha) && (!d.mes || c.fecha.slice(0, 7) === d.mes) && (!d.profesor || c.profesor === d.profesor); }).reverse() };
      case "borrarClase":
        var cb = (x.clases || [])[d.fila];
        if (!cb || cb.profesor !== d.profesor || cb.fecha !== d.fecha || cb.horas !== +d.horas) return { ok: false, error: "La lista cambió. Vuelve a abrirla." };
        x.clases.splice(d.fila, 1); guardar(x); return { ok: true };
      case "planilla":
        var mp = /^\d{4}-\d{2}$/.test(d.mes || "") ? d.mes : mes;
        var ms = (x.clases || []).map(function (c) { return c.fecha.slice(0, 7); }).concat([mp]).filter(function (v, i, a) { return a.indexOf(v) === i; }).sort();
        var pp = {}; (x.pagosProf || []).forEach(function (p) { if (p.mes === mp) pp[p.profesor] = (pp[p.profesor] || 0) + p.monto; });
        var pl = {}; (x.profes || []).forEach(function (p) { pl[p.codigo] = { codigo: p.codigo, nombre: p.nombre, tarifa: p.tarifa, estado: p.estado, celular: p.celular, horas: 0, monto: 0, clases: 0, porCurso: {} }; });
        (x.clases || []).filter(function (c) { return c.fecha.slice(0, 7) === mp; }).forEach(function (c) {
          var q = pl[c.profesor]; if (!q) return; q.horas += c.horas; q.monto += c.monto; q.clases++; q.porCurso[c.curso] = (q.porCurso[c.curso] || 0) + c.horas; });
        return { ok: true, mes: mp, meses: ms, lista: Object.keys(pl).map(function (k) { var q = pl[k]; q.pagado = pp[k] || 0; q.monto = Math.round(q.monto * 100) / 100; q.saldo = Math.round((q.monto - q.pagado) * 100) / 100; return q; })
          .filter(function (q) { return q.clases || q.pagado || q.estado === "Activo"; }).sort(function (a, b) { return b.monto - a.monto; }) };
      // Marcación docente (demostración): la clave del QR del local es "demo"
      case "qrDocente":
        var u = location.href.replace(/admin\/.*$/, "") + "#/docente?s=demo";
        return { ok: true, url: u, img: "https://quickchart.io/qr?size=600&margin=2&text=" + encodeURIComponent(u) };
      case "enlaceProfesor":
        var pq = (x.profes || []).filter(function (p) { return p.codigo === d.profesor; })[0];
        if (!pq) return { ok: false, error: "Ese profesor no existe." };
        if (!pq.token || d.nueva) { pq.token = Math.random().toString(36).slice(2, 12); guardar(x); }
        return { ok: true, url: location.href.replace(/admin\/.*$/, "") + "#/docente?p=" + pq.codigo + "&t=" + pq.token, nombre: pq.nombre, celular: pq.celular };
      case "marcaciones":
        var fm = d.fecha || hoy();
        return { ok: true, lista: (x.marcas || []).map(function (m, i) { return Object.assign({ fila: i }, m); }).filter(function (m) { return m.fecha === fm || m.estado !== "Cerrada"; }).reverse() };
      case "cerrarMarca":
        var mk = (x.marcas || [])[d.fila];
        if (!mk || mk.profesor !== d.profesor || mk.estado === "Cerrada") return { ok: false, error: "Esa marcación ya no está abierta." };
        var am = function (h) { var q = String(h).split(":"); return +q[0] * 60 + (+q[1] || 0); };
        if (am(d.salida) <= am(mk.entrada)) return { ok: false, error: "La salida debe ser después de la entrada (" + mk.entrada + ")." };
        var us = [0, 0]; (x.marcas || []).forEach(function (o) { if (o !== mk && o.profesor === mk.profesor && o.fecha === mk.fecha && o.estado === "Cerrada" && mk.ciclo !== "Ciclo Universitario") { us[0] += o.manana; us[1] += o.tarde; } });
        var rr = { manana: 0, tarde: 0 }, e0 = am(mk.entrada), s0 = am(d.salida);
        if (mk.ciclo === "Ciclo Universitario") rr.tarde = s0 - e0;
        else [[470, 780, 280], [900, 1065, 150]].forEach(function (t, i) { rr[i ? "tarde" : "manana"] = Math.min(Math.max(0, Math.min(s0, t[1]) - Math.max(e0, t[0])), Math.max(0, t[2] - us[i])); });
        var hh = Math.round((rr.manana + rr.tarde) / 60 * 100) / 100, pr = (x.profes || []).filter(function (p) { return p.codigo === mk.profesor; })[0];
        Object.assign(mk, { salida: d.salida, manana: rr.manana, tarde: rr.tarde, horas: hh, estado: "Cerrada", nota: "Cerrada por secretaría" });
        if (hh > 0 && pr) { x.clases = x.clases || []; x.clases.push({ fecha: mk.fecha, profesor: pr.codigo, nombre: pr.nombre, ciclo: mk.ciclo, curso: mk.curso, horas: hh, tarifa: pr.tarifa, monto: Math.round(hh * pr.tarifa * 100) / 100 }); }
        guardar(x); return { ok: true, mensaje: "Marcación cerrada: " + hh + " h." };
      case "pagoProfesor":
        if (!(+d.monto > 0)) return { ok: false, error: "El monto no es válido." };
        x.pagosProf = x.pagosProf || []; x.pagosProf.push({ fecha: hoy(), profesor: d.profesor, mes: d.mes, monto: Math.round(+d.monto * 100) / 100, metodo: d.metodo }); guardar(x);
        return { ok: true, mensaje: "Pago de " + soles(d.monto) + " registrado (" + d.mes + ")." };
      case "salon":
        var gr = function (c) { return c === "Ciclo Escolar" || c === "Ciclo Universitario" ? c : "Ciclo Preuniversitario"; };
        var prev = {}; (x.notas || []).forEach(function (n) { if (n.evaluacion === d.evaluacion && n.fecha === d.fecha) prev[n.codigo] = n.nota; });
        return { ok: true, lista: (x.alumnos || []).filter(function (a) { var e = a.estado || "Activo"; return (e === "Activo" || e === "Deuda") && gr(a.ciclo || C.CICLO) === d.grupo; })
          .map(function (a) { return { codigo: a.codigo, nombre: a.apellidos + ", " + a.nombres, nota: prev.hasOwnProperty(a.codigo) ? prev[a.codigo] : "" }; })
          .sort(function (p, q) { return p.nombre.localeCompare(q.nombre, "es"); }) };
      case "notasLote":
        x.notas = x.notas || []; var corr = 0;
        (d.notas || []).forEach(function (n) {
          var ya = x.notas.filter(function (z) { return z.codigo === n.codigo && z.evaluacion === d.evaluacion && z.fecha === d.fecha; })[0];
          if (ya) { ya.nota = n.nota; ya.sobre = d.sobre; ya.curso = d.curso; corr++; }
          else x.notas.push({ codigo: n.codigo, fecha: d.fecha, evaluacion: d.evaluacion, curso: d.curso, nota: n.nota, sobre: d.sobre });
        });
        guardar(x); return { ok: true, mensaje: (d.notas || []).length + " notas guardadas" + (corr ? " (" + corr + " corregidas)" : "") + " · " + d.evaluacion + " · sobre " + d.sobre + "." };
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
      case "metas":
        // Demostración: los mismos números iniciales que la hoja «Metas» del sistema real
        var M = x.metas || [["2027-01", "Ciclo Preuniversitario", 12310, 220], ["2027-01", "Ciclo Escolar", 4500, 210], ["2027-01", "Ciclo Universitario", 1200, 200], ["2027-02", "Ciclo Preuniversitario", 12120, 230]];
        var grupo = function (c) { return c === "Ciclo Escolar" || c === "Ciclo Universitario" ? c : "Ciclo Preuniversitario"; };
        var meses = M.map(function (m) { return m[0]; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).sort();
        var mesSel = meses.indexOf(d.mes) >= 0 ? d.mes : (meses.filter(function (v) { return v >= mes; })[0] || meses[meses.length - 1]);
        var cnt = {}, cic = {};
        (x.alumnos || []).forEach(function (a) { var g = grupo(a.ciclo || C.CICLO); cic[a.codigo] = g; var c = cnt[g] = cnt[g] || { activos: 0, pendientes: 0 };
          if ((a.estado || "Activo") === "Activo" || a.estado === "Deuda") c.activos++; else if (a.estado === "Pendiente de pago") c.pendientes++; });
        // Cada pago cuenta para el mes que cubre (el anterior a su vencimiento), igual que en Codigo.gs
        var cubre = function (p) { var v = String(p.vence || "").match(/^(\d{4})-(\d{2})/); if (!v) return String(p.fecha).slice(0, 7); var y = +v[1], m = +v[2] - 1; if (!m) { m = 12; y--; } return y + "-" + ("0" + m).slice(-2); };
        var cob = {}; (x.pagos || []).forEach(function (p) { if (cubre(p) === mesSel && cic[p.codigo]) cob[cic[p.codigo]] = (cob[cic[p.codigo]] || 0) + Number(p.monto); });
        return { ok: true, meses: meses, mes: mesSel, lista: M.filter(function (m) { return m[0] === mesSel; }).map(function (m) {
          var c = cnt[m[1]] || { activos: 0, pendientes: 0 }, meta = Math.ceil(m[2] / m[3]);
          return { grupo: m[1], costo: m[2], pension: m[3], meta: meta, activos: c.activos, pendientes: c.pendientes, faltan: Math.max(0, meta - c.activos), ingresoEstimado: c.activos * m[3], cobrado: cob[m[1]] || 0 };
        }) };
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
      '<a href="#inscritos"><span>👥</span>Ver inscritos</a><a href="#notas"><span>📝</span>Subir notas</a>' +
      '<a href="#metas"><span>🎯</span>Metas de alumnos</a><a href="#dinero"><span>💰</span>Metas de dinero</a></div>';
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

  // ---------- Metas del presupuesto (hoja «Metas») ----------
  var MESES_N = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  function nombreMes(m) { var p = String(m).split("-"); return p.length === 2 ? MESES_N[+p[1] - 1] + " " + p[0] : m; }
  // Carga las metas del mes y las pinta con la función de cada pestaña (alumnos o dinero)
  function cargarMetas(titulo, pintar, mes) {
    app.innerHTML = '<div class="metas-cab"><h2 id="t-metas">' + titulo + '</h2><span id="sel-mes"></span></div><div id="metas" class="metas"><p class="vacio">Cargando…</p></div>';
    api("metas", { mes: mes || "" }).then(function (r) {
      if (!r.ok) throw new Error(r.error);
      if (!r.lista.length) { $("#metas").innerHTML = '<p class="vacio">Escribe el costo y la pensión de cada ciclo en la hoja «Metas» de Google Sheets.</p>'; return; }
      $("#t-metas").textContent = titulo + " · " + nombreMes(r.mes);
      if (r.meses.length > 1) {
        $("#sel-mes").innerHTML = '<select id="mes-meta" aria-label="Mes">' + r.meses.map(function (m) { return '<option value="' + esc(m) + '"' + (m === r.mes ? " selected" : "") + ">" + esc(nombreMes(m)) + "</option>"; }).join("") + "</select>";
        $("#mes-meta").addEventListener("change", function () { cargarMetas(titulo, pintar, this.value); });
      }
      $("#metas").innerHTML = pintar(r);
    }).catch(function (e) { $("#metas").innerHTML = msg("error", e.message || "Sin conexión."); });
  }
  // Barra horizontal: segmentos [{clase, valor, texto}] y una marca de meta; escala = el mayor entre la meta y la suma
  function barra(segmentos, meta, etiqueta) {
    var suma = segmentos.reduce(function (t, s) { return t + s.valor; }, 0), escala = Math.max(meta, suma) || 1;
    return '<div class="meta-barra" role="img" aria-label="' + esc(etiqueta) + '">' + segmentos.filter(function (s) { return s.valor > 0; }).map(function (s) {
      return '<span class="seg ' + s.clase + '" style="width:' + (s.valor / escala * 100) + '%" title="' + esc(s.texto) + '"></span>';
    }).join("") + '<i class="marca-meta" style="left:' + (meta / escala * 100) + '%" title="Meta"></i></div>';
  }

  // Pestaña 🎯 Metas: alumnos que pagaron frente a los que hacen falta
  vistas.metas = function (mes) {
    cargarMetas("🎯 Metas de alumnos", function (r) {
      var tA = 0, tM = 0;
      return '<p class="metas-leyenda"><span class="ley pagado"></span>Pagaron <span class="ley porconf"></span>Pago por confirmar <span class="ley-meta">│</span> Meta</p>' +
        r.lista.map(function (x) {
          var ok = x.activos >= x.meta; tA += x.activos; tM += x.meta;
          return '<div class="meta-ciclo' + (ok ? " cumplida" : "") + '"><div class="meta-fila"><b>' + esc(x.grupo) + '</b><span class="meta-num"><strong>' + x.activos + "</strong> de " + x.meta + " alumnos</span></div>" +
            barra([{ clase: "pagado", valor: x.activos, texto: "Pagaron: " + x.activos }, { clase: "porconf", valor: x.pendientes, texto: "Por confirmar: " + x.pendientes }], x.meta,
              x.grupo + ": " + x.activos + " de " + x.meta + " alumnos") +
            '<div class="meta-estado">' + (ok ? '<span class="txt-ok">✔ Meta cumplida' + (x.activos > x.meta ? " · " + (x.activos - x.meta) + " sobre la meta" : "") + "</span>"
              : '<span class="faltan">Faltan <b>' + x.faltan + "</b> alumno" + (x.faltan === 1 ? "" : "s") + "</span>" + (x.pendientes ? " <small>(" + x.pendientes + " por confirmar pago)</small>" : "")) + "</div>" +
            '<small class="meta-det">Meta = costo ' + soles(x.costo) + " ÷ pensión " + soles(x.pension) + "</small></div>";
        }).join("") +
        '<div class="meta-total"><div class="meta-fila"><b>Todos los ciclos</b><span class="meta-num"><strong>' + tA + "</strong> de " + tM + " alumnos</span></div>" +
        barra([{ clase: "pagado", valor: tA, texto: "Pagaron: " + tA }], tM, "Total: " + tA + " de " + tM + " alumnos") +
        '<small class="meta-det">' + (tA >= tM ? "✔ Todas las metas suman lo necesario." : "Faltan " + (tM - tA) + " alumnos en total.") + "</small></div>";
    }, mes);
  };

  // Soles sin céntimos para que las cifras grandes quepan en el celular
  function soles0(n) { return "S/ " + Math.round(Number(n || 0)).toLocaleString("es-PE"); }
  // Pestaña 💰 Dinero: lo cobrado frente al costo del mes (presupuesto)
  vistas.dinero = function (mes) {
    cargarMetas("💰 Metas de dinero", function (r) {
      var t = { costo: 0, cobrado: 0, estimado: 0 };
      return '<p class="metas-leyenda"><span class="ley cobrado"></span>Cobrado <span class="ley porconf"></span>Por cobrar a los activos <span class="ley-meta">│</span> Costo del mes</p>' +
        r.lista.map(function (x) {
          var porCobrar = Math.max(0, x.ingresoEstimado - x.cobrado), ok = x.cobrado >= x.costo;
          t.costo += x.costo; t.cobrado += x.cobrado; t.estimado += Math.max(x.ingresoEstimado, x.cobrado);
          return '<div class="meta-ciclo' + (ok ? " cumplida" : "") + '"><div class="meta-fila"><b>' + esc(x.grupo) + '</b><span class="meta-num"><strong>' + soles0(x.cobrado) + "</strong> de " + soles0(x.costo) + "</span></div>" +
            barra([{ clase: "cobrado", valor: x.cobrado, texto: "Cobrado: " + soles0(x.cobrado) }, { clase: "porconf", valor: porCobrar, texto: "Por cobrar: " + soles0(porCobrar) }], x.costo,
              x.grupo + ": cobrado " + soles0(x.cobrado) + " de " + soles0(x.costo)) +
            '<div class="meta-estado">' + (ok ? '<span class="txt-ok">✔ Costo cubierto' + (x.cobrado > x.costo ? " · sobran " + soles0(x.cobrado - x.costo) : "") + "</span>"
              : '<span class="faltan">Faltan <b>' + soles0(x.costo - x.cobrado) + "</b></span>") + "</div>" +
            '<small class="meta-det">Si pagan todos los activos (' + x.activos + " × " + soles0(x.pension) + "): " + soles0(x.ingresoEstimado) +
              (x.ingresoEstimado >= x.costo ? " → cubre el costo" : " → aún faltarían " + soles0(x.costo - x.ingresoEstimado)) + "</small></div>";
        }).join("") +
        '<div class="meta-total"><div class="meta-fila"><b>Todos los ciclos</b><span class="meta-num"><strong>' + soles0(t.cobrado) + "</strong> de " + soles0(t.costo) + "</span></div>" +
        barra([{ clase: "cobrado", valor: t.cobrado, texto: "Cobrado: " + soles0(t.cobrado) }, { clase: "porconf", valor: Math.max(0, t.estimado - t.cobrado), texto: "Por cobrar: " + soles0(Math.max(0, t.estimado - t.cobrado)) }], t.costo, "Total cobrado " + soles0(t.cobrado) + " de " + soles0(t.costo)) +
        '<small class="meta-det">' + (t.cobrado >= t.costo ? "✔ Lo cobrado cubre el costo del mes." : "Faltan " + soles0(t.costo - t.cobrado) + " por cobrar para cubrir el costo del mes.") + "</small></div>" +
        '<p class="meta-nota">«Cobrado» suma los pagos registrados para ese mes (hoja Pagos): el primer pago cuenta para el mes de inicio y cada renovación para el mes que cubre.</p>';
    }, mes);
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
  // Notas de todo el salón de una vez: se elige la evaluación, se carga la lista y se escribe
  // cuántas respondió bien cada alumno (1 punto por pregunta). Volver a guardar corrige, no duplica.
  var GRUPOS = ["Ciclo Preuniversitario", "Ciclo Escolar", "Ciclo Universitario"];
  vistas.notas = function () {
    var g0 = localStorage.getItem("llr_admin_grupo") || "Ciclo Preuniversitario", n0 = localStorage.getItem("llr_admin_preg") || "60";
    app.innerHTML = '<h2>📝 Notas del salón</h2><form id="f-ev" class="tarjeta">' +
      '<label for="n-eval">Evaluación</label><input id="n-eval" maxlength="60" placeholder="Ej.: Simulacro 1" value="' + esc(localStorage.getItem("llr_admin_eval") || "") + '">' +
      '<div class="fila2"><div><label for="n-fecha">Fecha</label><input id="n-fecha" type="date" value="' + hoy() + '"></div>' +
      '<div><label for="n-preg">N.° de preguntas</label><input id="n-preg" type="number" min="1" max="500" inputmode="numeric" value="' + esc(n0) + '"></div></div>' +
      '<div class="fila2"><div><label for="n-grupo">Ciclo</label><select id="n-grupo">' + GRUPOS.map(function (g) { return "<option" + (g === g0 ? " selected" : "") + ">" + g + "</option>"; }).join("") + "</select></div>" +
      '<div><label for="n-curso">Curso</label><select id="n-curso">' + CURSOS.map(function (c) { return "<option>" + c + "</option>"; }).join("") + "</select></div></div>" +
      '<p class="ayuda-notas">1 punto por pregunta correcta: el puntaje va de 0 al número de preguntas.</p>' +
      '<button class="btn btn-naranja mt" type="submit">Cargar lista de alumnos</button></form><div id="salon"></div>';
    $("#f-ev").addEventListener("submit", function (e) {
      e.preventDefault();
      var ev = { evaluacion: $("#n-eval").value.trim(), fecha: $("#n-fecha").value, sobre: Math.round(+$("#n-preg").value), grupo: $("#n-grupo").value, curso: $("#n-curso").value };
      if (!ev.evaluacion) return ($("#salon").innerHTML = msg("error", "Escribe el nombre de la evaluación."));
      if (!(ev.sobre >= 1)) return ($("#salon").innerHTML = msg("error", "Escribe el número de preguntas."));
      localStorage.setItem("llr_admin_eval", ev.evaluacion); localStorage.setItem("llr_admin_grupo", ev.grupo); localStorage.setItem("llr_admin_preg", String(ev.sobre));
      $("#salon").innerHTML = '<p class="vacio">Cargando alumnos…</p>';
      api("salon", ev).then(function (r) {
        if (!r.ok) throw new Error(r.error);
        pintarSalon(ev, r.lista);
      }).catch(function (x) { $("#salon").innerHTML = msg("error", x.message || "Sin conexión."); });
    });
  };
  function pintarSalon(ev, lista) {
    if (!lista.length) { $("#salon").innerHTML = '<p class="vacio">No hay alumnos activos en ' + esc(ev.grupo) + ".</p>"; return; }
    $("#salon").innerHTML = '<div class="salon-cab"><b>' + esc(ev.evaluacion) + "</b> · " + esc(bonita(ev.fecha)) + " · sobre " + ev.sobre + "</div>" +
      '<input id="n-buscar" type="search" placeholder="Buscar alumno por nombre o código">' +
      '<details class="pegar"><summary>📋 Pegar desde Excel</summary><p>Copia dos columnas de Excel (código y puntaje) y pégalas aquí:</p>' +
      '<textarea id="n-pegar" rows="4" placeholder="2027011234	45&#10;2027015678	38"></textarea><button type="button" class="btn btn-azul" id="b-pegar">Llenar la lista</button><div id="m-pegar"></div></details>' +
      '<div class="salon">' + lista.map(function (a, i) {
        return '<label class="alumno-nota' + (a.nota !== "" ? " lleno" : "") + '" data-q="' + esc((a.nombre + " " + a.codigo).toLowerCase()) + '"><span><b>' + esc(a.nombre) + "</b><small>" + esc(a.codigo) + "</small></span>" +
          '<input class="inp-nota" type="number" min="0" max="' + ev.sobre + '" step="1" inputmode="numeric" enterkeyhint="next" data-cod="' + esc(a.codigo) + '" data-i="' + i + '" value="' + esc(a.nota) + '" aria-label="Puntaje de ' + esc(a.nombre) + '"><em>/ ' + ev.sobre + "</em></label>";
      }).join("") + "</div>" +
      '<div class="barra-guardar"><span id="n-cuenta"></span><button class="btn btn-naranja" type="button" id="b-guardar">Guardar notas</button></div><div id="m-notas"></div>';
    var inputs = Array.prototype.slice.call(app.querySelectorAll(".inp-nota"));
    var contar = function () {
      var llenos = inputs.filter(function (x) { return x.value !== ""; }), malos = llenos.filter(function (x) { return !(+x.value >= 0 && +x.value <= ev.sobre && Math.round(+x.value) === +x.value); });
      inputs.forEach(function (x) { x.closest(".alumno-nota").classList.toggle("lleno", x.value !== ""); x.closest(".alumno-nota").classList.toggle("malo", malos.indexOf(x) >= 0); });
      var prom = llenos.length ? llenos.reduce(function (t, x) { return t + +x.value; }, 0) / llenos.length : 0;
      $("#n-cuenta").innerHTML = "<b>" + llenos.length + "</b> de " + inputs.length + (llenos.length ? " · promedio " + (Math.round(prom * 10) / 10) + " / " + ev.sobre : "") + (malos.length ? ' · <span class="txt-error">' + malos.length + " fuera de rango</span>" : "");
      return { llenos: llenos, malos: malos };
    };
    inputs.forEach(function (x, i) {
      x.addEventListener("input", contar);
      // Enter pasa al siguiente alumno visible
      x.addEventListener("keydown", function (e) {
        if (e.key !== "Enter") return; e.preventDefault();
        for (var k = i + 1; k < inputs.length; k++) if (!inputs[k].closest(".alumno-nota").hidden) { inputs[k].focus(); inputs[k].select(); return; }
        $("#b-guardar").focus();
      });
    });
    $("#n-buscar").addEventListener("input", function () {
      var q = this.value.trim().toLowerCase();
      Array.prototype.forEach.call(app.querySelectorAll(".alumno-nota"), function (l) { l.hidden = !!q && l.getAttribute("data-q").indexOf(q) < 0; });
    });
    $("#b-pegar").addEventListener("click", function () {
      var porCod = {}, desconocidos = [], llenados = 0;
      inputs.forEach(function (x) { porCod[x.getAttribute("data-cod")] = x; });
      $("#n-pegar").value.split(/\r?\n/).forEach(function (linea) {
        var p = linea.trim().split(/[\t;, ]+/); if (p.length < 2) return;
        var inp = porCod[p[0]]; if (!inp) { desconocidos.push(p[0]); return; }
        inp.value = p[1].replace(",", "."); llenados++;
      });
      contar();
      $("#m-pegar").innerHTML = msg(desconocidos.length ? "error" : "ok", llenados + " puntajes llenados." + (desconocidos.length ? " No están en esta lista: " + desconocidos.slice(0, 6).join(", ") + (desconocidos.length > 6 ? "…" : "") : ""));
    });
    $("#b-guardar").addEventListener("click", function () {
      var c = contar(), m = $("#m-notas");
      if (c.malos.length) return (m.innerHTML = msg("error", "Hay puntajes fuera de 0 a " + ev.sobre + " (marcados en rojo)."));
      if (!c.llenos.length) return (m.innerHTML = msg("error", "Escribe al menos un puntaje."));
      if (c.llenos.length < inputs.length && !confirm("Faltan " + (inputs.length - c.llenos.length) + " alumnos sin puntaje. ¿Guardar los que están?")) return;
      var b = this; b.disabled = true; m.innerHTML = msg("ok", "Guardando…");
      api("notasLote", { evaluacion: ev.evaluacion, fecha: ev.fecha, curso: ev.curso, sobre: ev.sobre,
        notas: c.llenos.map(function (x) { return { codigo: x.getAttribute("data-cod"), nota: +x.value }; }) }).then(function (r) {
        b.disabled = false; m.innerHTML = msg(r.ok ? "ok" : "error", r.ok ? "✔ " + r.mensaje + " Los alumnos ya las ven en su Área." : r.error);
      }).catch(function (x) { b.disabled = false; m.innerHTML = msg("error", x.message || "Sin conexión."); });
    });
    contar();
  }

  // ---------- Profesores: registrar clases, planilla del mes y lista de profesores ----------
  var subProf = "clase";
  vistas.profesores = function () {
    app.innerHTML = '<h2>🏫 Profesores</h2><div class="segmento seg4">' +
      [["clase", "Registrar clase"], ["marcas", "Marcaciones"], ["planilla", "Planilla"], ["lista", "Profesores"]].map(function (s) {
        return '<button type="button" data-s="' + s[0] + '"' + (s[0] === subProf ? ' class="activo"' : "") + ">" + s[1] + "</button>";
      }).join("") + '</div><div id="prof"><p class="vacio">Cargando…</p></div>';
    Array.prototype.forEach.call(app.querySelectorAll(".segmento button"), function (b) {
      b.addEventListener("click", function () { subProf = b.getAttribute("data-s"); vistas.profesores(); });
    });
    ({ clase: profClase, marcas: profMarcas, planilla: profPlanilla, lista: profLista })[subProf]();
  };

  // Marcaciones con QR: el QR de la academia, lo marcado en el día y cerrar a mano las que quedaron abiertas
  function profMarcas(fecha) {
    fecha = fecha || hoy();
    $("#prof").innerHTML = '<div class="tarjeta qr-docente"><b>📷 QR de la academia</b><p>Imprímelo y pégalo en la entrada. Los profesores lo escanean con su celular para marcar entrada y salida.</p>' +
      '<button class="btn btn-azul" type="button" id="b-qr">Ver / imprimir QR</button><div id="qr-caja"></div></div>' +
      '<div class="metas-cab"><h3>Marcaciones</h3><input id="m-fecha" type="date" value="' + esc(fecha) + '" aria-label="Fecha"></div><div id="marcas"><p class="vacio">Cargando…</p></div>';
    $("#m-fecha").addEventListener("change", function () { profMarcas(this.value); });
    $("#b-qr").addEventListener("click", function () { mostrarQr(false); });
    api("marcaciones", { fecha: fecha }).then(function (r) {
      if (!r.ok) throw new Error(r.error);
      $("#marcas").innerHTML = r.lista.length ? r.lista.map(function (m) {
        var abierta = m.estado === "Abierta" || m.estado === "Sin salida";
        return '<div class="persona"><div class="cab"><div><b>' + esc(m.nombre) + "</b><small>" + esc(m.curso) + " · " + esc(m.ciclo) + (m.fecha !== fecha ? " · " + esc(bonita(m.fecha)) : "") + "</small>" +
          "<small>Entrada <b>" + esc(m.entrada) + "</b> · Salida <b>" + esc(m.salida || "—") + "</b>" + (m.estado === "Cerrada" ? " · <b>" + esc(m.horas) + " h</b> pagadas" : "") + "</small>" +
          (m.nota ? '<small class="txt-alerta">' + esc(m.nota) + "</small>" : "") + '</div><span class="estado ' + (m.estado === "Cerrada" ? "Activo" : m.estado === "Abierta" ? "Pendiente" : "Deuda") + '">' + esc(m.estado) + "</span></div>" +
          (abierta ? '<div class="acciones"><input class="hora-cierre" type="time" aria-label="Hora de salida"><button class="btn-pagar-prof cerrar-marca" type="button" data-fila="' + m.fila + '" data-prof="' + esc(m.profesor) + '">Cerrar con esta hora</button></div>' : "") + "</div>";
      }).join("") : '<p class="vacio">No hay marcaciones este día.</p>';
      Array.prototype.forEach.call(app.querySelectorAll(".cerrar-marca"), function (b) {
        b.addEventListener("click", function () {
          var h = b.parentNode.querySelector(".hora-cierre").value;
          if (!h) return alert("Escribe la hora de salida.");
          api("cerrarMarca", { fila: b.getAttribute("data-fila"), profesor: b.getAttribute("data-prof"), salida: h, quien: localStorage.getItem("llr_admin_quien") || "" })
            .then(function (x) { alert(x.ok ? x.mensaje : x.error); profMarcas(fecha); });
        });
      });
    }).catch(function (e) { $("#marcas").innerHTML = msg("error", e.message || "Sin conexión."); });
  }
  function mostrarQr(nueva) {
    $("#qr-caja").innerHTML = '<p class="vacio">Generando…</p>';
    api("qrDocente", { nueva: nueva }).then(function (r) {
      if (!r.ok) throw new Error(r.error);
      $("#qr-caja").innerHTML = '<img class="qr-img" src="' + esc(r.img) + '" alt="QR de marcación docente">' +
        '<div class="acciones"><button class="btn-pagar-prof" type="button" id="b-imprimir">🖨 Imprimir</button><button class="reset" type="button" id="b-nuevo-qr">Cambiar QR</button></div>' +
        '<small class="qr-nota">Si cambias el QR, el anterior deja de funcionar y tendrás que imprimir el nuevo.</small>';
      $("#b-imprimir").addEventListener("click", function () {
        var w = window.open("", "_blank");
        w.document.write('<html><head><title>QR docentes</title></head><body style="font-family:Arial;text-align:center;padding:30px"><h1 style="color:#0E2A47">Centro Educativo Luna La Rosa</h1>' +
          '<h2>Marcación de profesores</h2><img src="' + r.img + '" style="width:80%;max-width:520px"><p style="font-size:20px">Escanea con la cámara de tu celular para marcar <b>entrada</b> y <b>salida</b>.</p></body></html>');
        w.document.close(); setTimeout(function () { w.print(); }, 500);
      });
      $("#b-nuevo-qr").addEventListener("click", function () { if (confirm("¿Cambiar el QR? El que está impreso dejará de funcionar.")) mostrarQr(true); });
    }).catch(function (e) { $("#qr-caja").innerHTML = msg("error", e.message || "Sin conexión."); });
  }
  function opcionesProf(lista, sel) {
    return lista.filter(function (p) { return p.estado === "Activo"; }).map(function (p) {
      return '<option value="' + esc(p.codigo) + '"' + (p.codigo === sel ? " selected" : "") + ">" + esc(p.nombre) + " · " + soles(p.tarifa) + "/h</option>";
    }).join("");
  }

  // Registrar clase: profesor, fecha, ciclo, curso y horas → monto = horas × tarifa
  function profClase() {
    api("profesores").then(function (r) {
      if (!r.ok) throw new Error(r.error);
      var activos = r.lista.filter(function (p) { return p.estado === "Activo"; });
      if (!activos.length) { $("#prof").innerHTML = '<p class="vacio">Primero registra a los profesores en <b>Profesores</b>.</p>'; return; }
      var p0 = localStorage.getItem("llr_admin_prof") || activos[0].codigo, f0 = localStorage.getItem("llr_admin_fclase") || hoy();
      $("#prof").innerHTML = '<form id="f-clase" class="tarjeta">' +
        '<label for="c-prof">Profesor</label><select id="c-prof">' + opcionesProf(r.lista, p0) + "</select>" +
        '<div class="fila2"><div><label for="c-fecha">Fecha</label><input id="c-fecha" type="date" value="' + esc(f0) + '"></div>' +
        '<div><label for="c-ciclo">Ciclo</label><select id="c-ciclo">' + GRUPOS.map(function (g) { return "<option>" + g + "</option>"; }).join("") + "</select></div></div>" +
        '<label for="c-curso">Curso</label><input id="c-curso" list="l-cursos" maxlength="60" placeholder="Ej.: Álgebra"><datalist id="l-cursos"></datalist>' +
        '<label for="c-horas">Horas dictadas</label><div class="horas"><input id="c-horas" type="number" min="0.25" max="12" step="0.25" inputmode="decimal" placeholder="1.5">' +
        [1, 1.5, 2, 3].map(function (h) { return '<button type="button" class="chip-h" data-h="' + h + '">' + h + " h</button>"; }).join("") + "</div>" +
        '<div class="monto-clase" id="c-monto"></div><div id="m-clase"></div><button class="btn btn-naranja mt" type="submit" id="b-clase">Registrar clase</button></form>' +
        '<h3 id="t-dia"></h3><div id="clases-dia"></div>';
      var porCod = {}; r.lista.forEach(function (p) { porCod[p.codigo] = p; });
      var calc = function () {
        var p = porCod[$("#c-prof").value], h = +$("#c-horas").value;
        $("#l-cursos").innerHTML = String(p && p.cursos || "").split(/[,;]/).map(function (c) { return c.trim() ? '<option value="' + esc(c.trim()) + '">' : ""; }).join("");
        $("#c-monto").innerHTML = p && h > 0 ? h + " h × " + soles(p.tarifa) + " = <b>" + soles(Math.round(h * p.tarifa * 100) / 100) + "</b>" : "";
      };
      var cargarDia = function () {
        var f = $("#c-fecha").value; $("#t-dia").textContent = "Clases del " + bonita(f);
        api("clases", { fecha: f }).then(function (x) {
          if (!x.ok) throw new Error(x.error);
          var tot = x.lista.reduce(function (t, c) { return t + c.monto; }, 0);
          $("#clases-dia").innerHTML = x.lista.length ? x.lista.map(function (c) {
            return '<div class="compra"><div><b>' + esc(c.nombre) + "</b><small>" + esc(c.curso) + " · " + esc(c.ciclo) + " · " + c.horas + " h × " + soles(c.tarifa) + "</small></div>" +
              '<div class="monto">' + soles(c.monto) + '<button class="reset borrar-clase" type="button" data-fila="' + c.fila + '" data-prof="' + esc(c.profesor) + '" data-fecha="' + esc(c.fecha) + '" data-horas="' + c.horas + '">Borrar</button></div></div>';
          }).join("") + '<div class="total"><span>Total del día</span><b>' + soles(tot) + "</b></div>" : '<p class="vacio">No hay clases registradas este día.</p>';
          Array.prototype.forEach.call(app.querySelectorAll(".borrar-clase"), function (b) {
            b.addEventListener("click", function () {
              if (!confirm("¿Borrar esta clase?")) return;
              api("borrarClase", { fila: b.getAttribute("data-fila"), profesor: b.getAttribute("data-prof"), fecha: b.getAttribute("data-fecha"), horas: b.getAttribute("data-horas") })
                .then(function (y) { if (!y.ok) alert(y.error); cargarDia(); });
            });
          });
        }).catch(function (e) { $("#clases-dia").innerHTML = msg("error", e.message || "Sin conexión."); });
      };
      $("#c-prof").addEventListener("change", calc); $("#c-horas").addEventListener("input", calc);
      $("#c-fecha").addEventListener("change", cargarDia);
      Array.prototype.forEach.call(app.querySelectorAll(".chip-h"), function (b) { b.addEventListener("click", function () { $("#c-horas").value = b.getAttribute("data-h"); calc(); }); });
      $("#f-clase").addEventListener("submit", function (e) {
        e.preventDefault();
        var d = { profesor: $("#c-prof").value, fecha: $("#c-fecha").value, ciclo: $("#c-ciclo").value, curso: $("#c-curso").value.trim(), horas: $("#c-horas").value, quien: localStorage.getItem("llr_admin_quien") || "" }, m = $("#m-clase");
        if (!d.curso) return (m.innerHTML = msg("error", "Escribe el curso."));
        if (!(+d.horas > 0 && +d.horas <= 12)) return (m.innerHTML = msg("error", "Escribe las horas (por ejemplo 1.5)."));
        localStorage.setItem("llr_admin_prof", d.profesor); localStorage.setItem("llr_admin_fclase", d.fecha);
        var b = $("#b-clase"); b.disabled = true; m.innerHTML = msg("ok", "Guardando…");
        api("clase", d).then(function (x) {
          b.disabled = false; m.innerHTML = msg(x.ok ? "ok" : "error", x.ok ? "✔ " + x.mensaje : x.error);
          if (x.ok) { $("#c-curso").value = ""; $("#c-horas").value = ""; calc(); cargarDia(); }
        }).catch(function (x) { b.disabled = false; m.innerHTML = msg("error", x.message || "Sin conexión."); });
      });
      calc(); cargarDia();
    }).catch(function (e) { $("#prof").innerHTML = msg("error", e.message || "Sin conexión."); });
  }

  // Planilla del mes: horas y monto de cada profesor, lo pagado y el saldo; desde aquí se registra el pago
  function profPlanilla(mes) {
    api("planilla", { mes: mes || "" }).then(function (r) {
      if (!r.ok) throw new Error(r.error);
      var t = r.lista.reduce(function (a, p) { a.horas += p.horas; a.monto += p.monto; a.pagado += p.pagado; return a; }, { horas: 0, monto: 0, pagado: 0 });
      $("#prof").innerHTML = '<div class="metas-cab"><h3>Planilla de ' + esc(nombreMes(r.mes)) + '</h3><select id="mes-plan" aria-label="Mes">' +
        r.meses.map(function (m) { return '<option value="' + esc(m) + '"' + (m === r.mes ? " selected" : "") + ">" + esc(nombreMes(m)) + "</option>"; }).join("") + "</select></div>" +
        '<div class="kpis"><div class="kpi"><b>' + (Math.round(t.horas * 100) / 100) + '</b><span>horas dictadas</span></div><div class="kpi"><b>' + soles(t.monto) + '</b><span>total a pagar</span></div>' +
        '<div class="kpi"><b>' + soles(t.pagado) + '</b><span>ya pagado</span></div><div class="kpi' + (t.monto - t.pagado > 0.004 ? " alerta" : "") + '"><b>' + soles(t.monto - t.pagado) + "</b><span>por pagar</span></div></div>" +
        (r.lista.length ? r.lista.map(function (p) {
          var cursos = Object.keys(p.porCurso).map(function (c) { return esc(c) + " " + (Math.round(p.porCurso[c] * 100) / 100) + " h"; }).join(" · ");
          var estado = p.monto === 0 ? "" : p.saldo <= 0.004 ? '<span class="estado Activo">Pagado</span>' : p.pagado > 0 ? '<span class="estado Deuda">Pago parcial</span>' : '<span class="estado Pendiente">Por pagar</span>';
          return '<div class="persona"><div class="cab"><div><b>' + esc(p.nombre) + "</b><small>" + p.horas + " h en " + p.clases + " clase" + (p.clases === 1 ? "" : "s") + " · tarifa " + soles(p.tarifa) + "/h</small>" +
            (cursos ? "<small>" + cursos + "</small>" : "") + '<small>Ganado <b>' + soles(p.monto) + "</b> · pagado " + soles(p.pagado) + (p.saldo > 0.004 ? ' · <b class="txt-error">saldo ' + soles(p.saldo) + "</b>" : "") + "</small></div>" + estado + "</div>" +
            '<div class="acciones"><button class="reset ver-clases" type="button" data-cod="' + esc(p.codigo) + '">Ver clases</button>' +
            (p.saldo > 0.004 ? '<button class="btn-pagar-prof" type="button" data-cod="' + esc(p.codigo) + '" data-saldo="' + p.saldo + '">💵 Registrar pago</button>' : "") +
            (p.celular ? '<a class="wa" href="https://wa.me/51' + esc(String(p.celular).replace(/\D/g, "")) + "?text=" + encodeURIComponent("Hola " + p.nombre.split(" ")[0] + ", tu planilla de " + nombreMes(r.mes) + ": " + p.horas + " horas, total " + soles(p.monto) + ".") + '" target="_blank" rel="noopener">WhatsApp</a>' : "") +
            '</div><div class="det-clases"></div></div>';
        }).join("") : '<p class="vacio">No hay profesores ni clases en este mes.</p>');
      $("#mes-plan").addEventListener("change", function () { profPlanilla(this.value); });
      Array.prototype.forEach.call(app.querySelectorAll(".ver-clases"), function (b) {
        b.addEventListener("click", function () {
          var caja = b.closest(".persona").querySelector(".det-clases");
          if (caja.innerHTML) { caja.innerHTML = ""; return; }
          caja.innerHTML = '<p class="vacio">Cargando…</p>';
          api("clases", { mes: r.mes, profesor: b.getAttribute("data-cod") }).then(function (x) {
            caja.innerHTML = x.lista.length ? '<table class="tabla-clases"><tr><th>Fecha</th><th>Curso</th><th>Horas</th><th>Monto</th></tr>' + x.lista.slice().reverse().map(function (c) {
              return "<tr><td>" + esc(bonita(c.fecha)) + "</td><td>" + esc(c.curso) + "</td><td>" + c.horas + "</td><td>" + soles(c.monto) + "</td></tr>";
            }).join("") + "</table>" : '<p class="vacio">Sin clases en este mes.</p>';
          });
        });
      });
      Array.prototype.forEach.call(app.querySelectorAll(".btn-pagar-prof"), function (b) {
        b.addEventListener("click", function () {
          var caja = b.closest(".persona").querySelector(".det-clases");
          caja.innerHTML = '<div class="form-pago"><div class="fila2"><div><label>Monto (S/)</label><input class="pp-monto" type="number" step="0.01" inputmode="decimal" value="' + b.getAttribute("data-saldo") + '"></div>' +
            '<div><label>Método</label><select class="pp-metodo"><option>Efectivo</option><option>Yape</option><option>Plin</option><option>Transferencia</option></select></div></div>' +
            '<label>N.° de operación (opcional)</label><input class="pp-op" maxlength="30"><button class="btn btn-naranja mt pp-guardar" type="button">Guardar pago</button><div class="pp-msg"></div></div>';
          caja.querySelector(".pp-guardar").addEventListener("click", function () {
            var g = this; g.disabled = true;
            api("pagoProfesor", { profesor: b.getAttribute("data-cod"), mes: r.mes, monto: caja.querySelector(".pp-monto").value, metodo: caja.querySelector(".pp-metodo").value,
              operacion: caja.querySelector(".pp-op").value.trim(), quien: localStorage.getItem("llr_admin_quien") || "" }).then(function (x) {
              if (!x.ok) { g.disabled = false; caja.querySelector(".pp-msg").innerHTML = msg("error", x.error); return; }
              alert(x.mensaje); profPlanilla(r.mes);
            }).catch(function (e) { g.disabled = false; caja.querySelector(".pp-msg").innerHTML = msg("error", e.message || "Sin conexión."); });
          });
        });
      });
    }).catch(function (e) { $("#prof").innerHTML = msg("error", e.message || "Sin conexión."); });
  }

  // Lista de profesores: agregar y editar (nombre, DNI, celular, cursos, tarifa por hora, estado)
  function profLista() {
    api("profesores").then(function (r) {
      if (!r.ok) throw new Error(r.error);
      var form = function (p) {
        p = p || {};
        return '<form class="tarjeta f-profe" data-cod="' + esc(p.codigo || "") + '"><h3 style="margin-top:0">' + (p.codigo ? "Editar " + esc(p.codigo) : "Nuevo profesor") + "</h3>" +
          '<label>Nombres y apellidos</label><input class="fp-nombre" maxlength="80" value="' + esc(p.nombre || "") + '">' +
          '<div class="fila2"><div><label>Tarifa por hora (S/)</label><input class="fp-tarifa" type="number" min="1" step="0.5" inputmode="decimal" value="' + esc(p.tarifa || "") + '" placeholder="20"></div>' +
          '<div><label>Estado</label><select class="fp-estado"><option' + (p.estado !== "Inactivo" ? " selected" : "") + ">Activo</option><option" + (p.estado === "Inactivo" ? " selected" : "") + ">Inactivo</option></select></div></div>" +
          '<div class="fila2"><div><label>DNI</label><input class="fp-dni" inputmode="numeric" maxlength="8" value="' + esc(p.dni || "") + '"></div>' +
          '<div><label>Celular</label><input class="fp-cel" inputmode="numeric" maxlength="9" value="' + esc(p.celular || "") + '"></div></div>' +
          '<label>Cursos que dicta (separados por coma)</label><input class="fp-cursos" maxlength="200" value="' + esc(p.cursos || "") + '" placeholder="Álgebra, Aritmética">' +
          '<div class="fp-msg"></div><button class="btn btn-naranja mt" type="submit">' + (p.codigo ? "Guardar cambios" : "Registrar profesor") + "</button></form>";
      };
      $("#prof").innerHTML = form() + "<h3>Profesores registrados</h3>" + (r.lista.length ? r.lista.map(function (p) {
        return '<div class="persona"><div class="cab"><div><b>' + esc(p.nombre) + "</b><small>" + esc(p.codigo) + " · " + soles(p.tarifa) + " por hora" + (p.celular ? " · " + esc(p.celular) : "") + "</small>" +
          (p.cursos ? "<small>" + esc(p.cursos) + "</small>" : "") + '</div><span class="estado ' + (p.estado === "Activo" ? "Activo" : "Retirado") + '">' + esc(p.estado) + "</span></div>" +
          '<div class="acciones"><button class="reset editar-prof" type="button" data-cod="' + esc(p.codigo) + '">Editar</button>' +
          '<button class="btn-pagar-prof enlace-prof" type="button" data-cod="' + esc(p.codigo) + '">📱 Enviar enlace de marcación</button></div><div class="edit-prof"></div></div>';
      }).join("") : '<p class="vacio">Todavía no hay profesores.</p>');
      var porCod = {}; r.lista.forEach(function (p) { porCod[p.codigo] = p; });
      var activar = function (f) {
        f.addEventListener("submit", function (e) {
          e.preventDefault();
          var d = { codigo: f.getAttribute("data-cod"), nombre: f.querySelector(".fp-nombre").value.trim(), tarifa: f.querySelector(".fp-tarifa").value, estado: f.querySelector(".fp-estado").value,
            dni: f.querySelector(".fp-dni").value.trim(), celular: f.querySelector(".fp-cel").value.trim(), cursos: f.querySelector(".fp-cursos").value.trim() };
          var m = f.querySelector(".fp-msg");
          if (!d.nombre) return (m.innerHTML = msg("error", "Escribe el nombre."));
          if (!(+d.tarifa > 0)) return (m.innerHTML = msg("error", "Escribe la tarifa por hora."));
          m.innerHTML = msg("ok", "Guardando…");
          api("guardarProfesor", d).then(function (x) { if (!x.ok) return (m.innerHTML = msg("error", x.error)); alert(x.mensaje); profLista(); })
            .catch(function (x) { m.innerHTML = msg("error", x.message || "Sin conexión."); });
        });
      };
      activar(app.querySelector(".f-profe"));
      Array.prototype.forEach.call(app.querySelectorAll(".editar-prof"), function (b) {
        b.addEventListener("click", function () {
          var caja = b.closest(".persona").querySelector(".edit-prof");
          if (caja.innerHTML) { caja.innerHTML = ""; return; }
          caja.innerHTML = form(porCod[b.getAttribute("data-cod")]); activar(caja.querySelector("form"));
        });
      });
      // Enlace personal de marcación: el profesor lo abre una vez en su celular (WhatsApp o copiar)
      Array.prototype.forEach.call(app.querySelectorAll(".enlace-prof"), function (b) {
        b.addEventListener("click", function () {
          var caja = b.closest(".persona").querySelector(".edit-prof");
          caja.innerHTML = '<p class="vacio">Preparando enlace…</p>';
          var pintarEnlace = function (nueva) {
            api("enlaceProfesor", { profesor: b.getAttribute("data-cod"), nueva: nueva }).then(function (x) {
              if (!x.ok) throw new Error(x.error);
              var texto = "Hola " + x.nombre.split(" ")[0] + ", este es tu enlace de marcación de Luna La Rosa. Ábrelo UNA vez en tu celular: " + x.url +
                " . Luego, al llegar y al salir de cada clase, escanea el QR de la academia con la cámara.";
              caja.innerHTML = '<div class="form-pago"><small>Enlace personal (no lo compartas con otros):</small><input class="enlace-txt" readonly value="' + esc(x.url) + '">' +
                '<div class="acciones">' + (x.celular ? '<a class="wa" target="_blank" rel="noopener" href="https://wa.me/51' + esc(String(x.celular).replace(/\D/g, "")) + "?text=" + encodeURIComponent(texto) + '">Enviar por WhatsApp</a>' : "") +
                '<button class="reset copiar-enlace" type="button">Copiar</button><button class="reset nuevo-enlace" type="button">Cambiar enlace</button></div>' +
                (x.celular ? "" : '<small class="txt-alerta">Este profesor no tiene celular registrado: copia el enlace y envíaselo.</small>') + "</div>";
              caja.querySelector(".copiar-enlace").addEventListener("click", function () { var i = caja.querySelector(".enlace-txt"); i.select(); try { navigator.clipboard.writeText(i.value); } catch (e) { document.execCommand("copy"); } this.textContent = "Copiado ✔"; });
              caja.querySelector(".nuevo-enlace").addEventListener("click", function () { if (confirm("¿Cambiar el enlace? El anterior dejará de funcionar en el celular del profesor.")) pintarEnlace(true); });
            }).catch(function (e) { caja.innerHTML = msg("error", e.message || "Sin conexión."); });
          };
          pintarEnlace(false);
        });
      });
    }).catch(function (e) { $("#prof").innerHTML = msg("error", e.message || "Sin conexión."); });
  }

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
  var PARA = [["Ciclo Universitario", "Ciclo Universitario"], ["Ciclo Escolar", "Ciclo Escolar"], ["Ciclo Preuniversitario", "Ciclo Preuniversitario (Verano y Regular)"], ["Todos", "Todos los alumnos"]];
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
    Array.prototype.forEach.call(document.querySelectorAll(".tabs a"), function (a) { a.classList.toggle("activo", a.getAttribute("data-t") === t); if (a.getAttribute("data-t") === t && a.scrollIntoView) a.scrollIntoView({ inline: "center", block: "nearest" }); });
    vistas[t](); window.scrollTo(0, 0);
  }
  function arrancar() { $("#tabs").hidden = false; $("#salir").hidden = false; enrutar(); }
  $("#salir").addEventListener("click", function () { if (confirm("¿Cerrar sesión en este celular?")) { localStorage.removeItem(CLAVE_SESION); pintarLogin(); } });
  $("#demo").hidden = !DEMO;
  window.addEventListener("hashchange", enrutar);
  if ("serviceWorker" in navigator) {
    // updateViaCache "none": el celular siempre revisa si hay un sw.js nuevo; cuando lo hay, la app se recarga una vez con lo nuevo
    var habiaControl = !!navigator.serviceWorker.controller, recargado = false;
    navigator.serviceWorker.addEventListener("controllerchange", function () { if (habiaControl && !recargado) { recargado = true; location.reload(); } });
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(function (reg) { reg.update(); }).catch(function () { /* sin modo sin conexión */ });
  }
  if (sesion()) arrancar(); else pintarLogin();
})();
