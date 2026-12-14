/* =============================================================
   Centro Educativo Luna La Rosa — sitio web (sin frameworks)
   Rutas: #/  #/academia  #/ciclos  #/ingresantes  #/matricula
          #/alumnos (área de alumnos)  #/escaner (personal)
   ============================================================= */
(function () {
  "use strict";
  var C = window.MORLEY_CONFIG || {};
  var MODO_DEMO = !C.API_URL;
  var app = document.getElementById("app");

  // ---------- utilidades ----------
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function $(sel, raiz) { return (raiz || document).querySelector(sel); }
  function waLink(texto) {
    return "https://wa.me/" + C.WHATSAPP + "?text=" + encodeURIComponent(texto || "Hola, deseo informes sobre el Centro Educativo Luna La Rosa");
  }
  function edad(fechaISO) {
    var n = new Date(fechaISO + "T00:00:00"), h = new Date();
    var e = h.getFullYear() - n.getFullYear();
    var m = h.getMonth() - n.getMonth();
    if (m < 0 || (m === 0 && h.getDate() < n.getDate())) e--;
    return e;
  }
  function dos(n) { return ("0" + n).slice(-2); }
  function fechaLocal(d) { d = d || new Date(); return d.getFullYear() + "-" + dos(d.getMonth() + 1) + "-" + dos(d.getDate()); }
  function horaLocal(d) { d = d || new Date(); return dos(d.getHours()) + ":" + dos(d.getMinutes()) + ":" + dos(d.getSeconds()); }
  function qrUrl(texto) {
    return "https://quickchart.io/qr?size=300&margin=1&text=" + encodeURIComponent(texto);
  }

  // Código: prefijo del ciclo (202701 preuniversitario, 202702 escolar, 202703 universitario) + últimos 4 dígitos del DNI; si ya lo tiene otro alumno, se suma 1.
  // (El servidor aplica la misma regla y es quien decide el código final.)
  function generarCodigo(dni, ocupados, ciclo) {
    var base = parseInt(dni.slice(-4), 10), prefijo = (C.PREFIJOS || {})[grupoCiclo(ciclo || C.CICLO)] || "202701";
    for (var i = 0; i < 10000; i++) {
      var n = (base + i) % 10000;
      var cod = prefijo + ("000" + n).slice(-4);
      if (!ocupados[cod]) return cod;
    }
    throw new Error("No hay códigos libres");
  }
  function tokenAleatorio() {
    var a = new Uint8Array(6); crypto.getRandomValues(a);
    return Array.prototype.map.call(a, function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
  }

  // ---------- Racha (igual que en apps-script/Codigo.gs) ----------
  function calcularRacha(diasClase, asistio, hoy) {
    var actual = 0, mejor = 0, corrida = 0;
    diasClase.forEach(function (d) { if (asistio[d]) { corrida++; if (corrida > mejor) mejor = corrida; } else corrida = 0; });
    for (var i = diasClase.length - 1; i >= 0; i--) {
      if (asistio[diasClase[i]]) actual++;
      else if (diasClase[i] === hoy && actual === 0) continue;   // hoy todavía puede llegar
      else break;
    }
    return { actual: actual, mejor: mejor };
  }
  function semanaDe(iso) {
    var p = iso.split("-"), f = new Date(+p[0], +p[1] - 1, +p[2]), lunes = new Date(f.getFullYear(), f.getMonth(), f.getDate() - ((f.getDay() + 6) % 7));
    return Math.round((lunes - new Date(2024, 0, 1)) / 604800000);
  }
  function rachaSimulacros(fechas, hoy) {
    var semanas = {}; fechas.forEach(function (f) { semanas[semanaDe(f)] = true; });
    var s = semanaDe(hoy), n = 0;
    if (!semanas[s]) s--;
    while (semanas[s]) { n++; s--; }
    return n;
  }

  // ---------- API (real o demostración) ----------
  var api = {
    llamar: function (accion, datos) {
      if (MODO_DEMO) return demo[accion](datos);
      // text/plain evita la verificación CORS previa con Apps Script
      return fetch(C.API_URL, {
        method: "POST",
        body: JSON.stringify(Object.assign({ accion: accion }, datos))
      }).then(function (r) { return r.json(); });
    }
  };

  var demo = {
    _leer: function () { return JSON.parse(localStorage.getItem("morley_demo") || '{"alumnos":[],"asistencia":[],"notas":[]}'); },
    _guardar: function (db) { localStorage.setItem("morley_demo", JSON.stringify(db)); },
    registrar: function (d) {
      var db = this._leer();
      var previo = db.alumnos.filter(function (a) { return a.dni === d.dni; })[0];
      if (previo) return Promise.resolve({ ok: false, error: "Este DNI ya está matriculado con el código " + previo.codigo + "." });
      var ocupados = {}; db.alumnos.forEach(function (a) { ocupados[a.codigo] = true; });
      var codigo = generarCodigo(d.dni, ocupados, d.ciclo);
      var token = tokenAleatorio(), monto = montoMatricula(d.ciclo);
      // En demostración no se guarda el PDF del DNI (ocupa mucho); la foto y la captura sí, para probar la app de administrativos
      var reg = Object.assign({}, d, { codigo: codigo, token: token, fecha: new Date().toISOString(), estado: "Pendiente de pago", monto: monto.toFixed(2), dniPdf: d.dniPdf ? "(PDF recibido)" : "" });
      db.alumnos.push(reg);
      try { this._guardar(db); } catch (e) { reg.comprobante = ""; this._guardar(db); }
      return Promise.resolve({ ok: true, pendiente: true, codigo: codigo, nombre: d.nombres + " " + d.apellidos, correo: d.correo, monto: monto, metodoPago: d.metodoPago });
    },
    // Área de alumnos (demostración: la contraseña se guarda sin cifrar en este navegador; el servidor real la cifra)
    _datos: function (db, a) {
      var dias = {}; db.asistencia.forEach(function (r) { dias[r.fecha] = true; });
      return {
        ok: true, debeCambiar: !a.clave,
        alumno: { codigo: a.codigo, nombres: a.nombres, apellidos: a.apellidos, area: a.area, grado: a.grado, carrera: a.carrera, ciclo: a.ciclo || C.CICLO, vence: a.vence || "" }, inicioCiclo: C.INICIO_CICLO,
        materiales: (db.materiales || []).filter(function (m) { return m.para === "Todos" || m.para === grupoCiclo(a.ciclo || C.CICLO); }).slice().reverse(),
        asistencias: db.asistencia.filter(function (r) { return r.codigo === a.codigo; }),
        diasClase: Object.keys(dias).length,
        notas: db.notas.filter(function (r) { return r.codigo === a.codigo; }),
        racha: this._racha(db, a.codigo)
      };
    },
    _racha: function (db, codigo) {
      var hoy = fechaLocal(), dias = {}, porAlumno = {};
      (db.asistencia || []).forEach(function (r) { dias[r.fecha] = true; (porAlumno[r.codigo] = porAlumno[r.codigo] || {})[r.fecha] = true; });
      var diasClase = Object.keys(dias).sort(), mia = calcularRacha(diasClase, porAlumno[codigo] || {}, hoy);
      var sims = (db.simulacros || []).filter(function (s) { return s.codigo === codigo; });
      var yo = (db.alumnos || []).filter(function (x) { return x.codigo === codigo; })[0] || {}, grupo = grupoCiclo(yo.ciclo || C.CICLO);
      var ranking = (db.alumnos || []).filter(function (x) { return (x.estado || "Activo") === "Activo" && grupoCiclo(x.ciclo || C.CICLO) === grupo; }).map(function (x) {
        return { codigo: x.codigo, nombre: String(x.nombres).split(" ")[0] + " " + String(x.apellidos || "").charAt(0) + ".", racha: calcularRacha(diasClase, porAlumno[x.codigo] || {}, hoy).actual };
      }).sort(function (x, y) { return y.racha - x.racha; });
      var puesto = 0; ranking.forEach(function (r, i) { if (r.codigo === codigo) puesto = i + 1; });
      return { actual: mia.actual, mejor: mia.mejor, asistidos: Object.keys(porAlumno[codigo] || {}).length, diasClase: diasClase.length,
        simulacros: sims.length, semanasSimulacro: rachaSimulacros(sims.map(function (s) { return s.fecha; }), hoy),
        ranking: ranking.slice(0, 10).map(function (r) { return { nombre: r.nombre, racha: r.racha, yo: r.codigo === codigo }; }), puesto: puesto, total: ranking.length };
    },
    guardarSimulacro: function (d) {
      var db = this._leer(), a = this._deSesion(db, d);
      if (!a) return Promise.resolve(this._vencida);
      db.simulacros = db.simulacros || []; db.simulacros.push({ codigo: a.codigo, fecha: fechaLocal(), examen: d.examen, nota: d.nota });
      this._guardar(db); return Promise.resolve({ ok: true });
    },
    _deSesion: function (db, d) {
      var s = (db.sesiones || {})[d.sesion];
      return s === d.codigo ? db.alumnos.filter(function (x) { return x.codigo === d.codigo; })[0] : null;
    },
    _vencida: { ok: false, sesionVencida: true, error: "Tu sesión terminó. Vuelve a ingresar con tu código y contraseña." },
    login: function (d) {
      var db = this._leer();
      var a = db.alumnos.filter(function (x) { return x.codigo === d.codigo; })[0];
      if (!a || d.clave !== (a.clave || a.dni)) return Promise.resolve({ ok: false, error: "Código o contraseña incorrectos." });
      if (a.estado === "Pendiente de pago") return Promise.resolve({ ok: false, error: "Tu pago todavía está en verificación. Cuando secretaría lo confirme te enviaremos tu carnet y podrás ingresar." });
      var sesion = tokenAleatorio() + tokenAleatorio();
      db.sesiones = db.sesiones || {}; db.sesiones[sesion] = a.codigo; this._guardar(db);
      return Promise.resolve(Object.assign({ sesion: sesion }, this._datos(db, a)));
    },
    consultar: function (d) {
      var db = this._leer(), a = this._deSesion(db, d);
      return Promise.resolve(a ? this._datos(db, a) : this._vencida);
    },
    // Solo en demostración: con código + DNI la contraseña vuelve a ser el DNI (en el sistema real lo hace la academia desde la hoja)
    restablecerDemo: function (d) {
      var db = this._leer();
      var a = db.alumnos.filter(function (x) { return x.codigo === d.codigo && x.dni === d.dni; })[0];
      if (!a) return Promise.resolve({ ok: false, error: "En este navegador no hay un alumno con ese código y DNI." });
      delete a.clave; this._guardar(db);
      return Promise.resolve({ ok: true });
    },
    cambiarClave: function (d) {
      var db = this._leer(), a = this._deSesion(db, d);
      if (!a) return Promise.resolve(this._vencida);
      if (!d.nueva || d.nueva.length < 6) return Promise.resolve({ ok: false, error: "La contraseña debe tener al menos 6 caracteres." });
      if (d.nueva === a.dni) return Promise.resolve({ ok: false, error: "La contraseña no puede ser tu DNI." });
      if (a.clave && d.actual !== a.clave) return Promise.resolve({ ok: false, error: "Tu contraseña actual no es correcta." });
      a.clave = d.nueva; this._guardar(db);
      return Promise.resolve({ ok: true, mensaje: "Contraseña guardada." });
    },
    reenviarCarnet: function () {
      return Promise.resolve({ ok: true, mensaje: "En modo demostración no se envían correos." });
    },
    inscribirCicloCero: function (d) {
      var db = this._leer();
      db.cicloCero = db.cicloCero || [];
      db.cicloCero.push(Object.assign({ fecha: new Date().toISOString() }, d));
      this._guardar(db);
      return Promise.resolve({ ok: true });
    },
    inscribirUniversitario: function (d) {
      var db = this._leer();
      db.universitarios = db.universitarios || [];
      db.universitarios.push(Object.assign({ fecha: new Date().toISOString() }, d));
      this._guardar(db);
      return Promise.resolve({ ok: true });
    },
    // Marcación docente (demostración: misma lógica que Codigo.gs; la clave del QR del local es "demo").
    // Para probar horas, window.__horaDemo = "08:00" fija la hora.
    docente: function (d) {
      var db = this._leer(), hoy = fechaLocal(), hora = window.__horaDemo || horaLocal().slice(0, 5);
      var p = (db.profes || []).filter(function (x) { return x.codigo === d.p && x.token && x.token === d.t; })[0];
      if (!p) return Promise.resolve({ ok: false, sinEnlace: true, error: "Este celular no está registrado. Pide a secretaría tu enlace de profesor." });
      var enLocal = d.s === "demo", op = d.op || "estado", aviso = "";
      if (op !== "estado" && !enLocal) return Promise.resolve({ ok: false, error: "Escanea el QR de la academia para marcar." });
      db.marcas = db.marcas || []; db.clases = db.clases || [];
      db.marcas.forEach(function (m) { if (m.profesor === p.codigo && m.estado === "Abierta" && m.fecha < hoy) { m.estado = "Sin salida"; m.nota = "No marcó salida"; } });
      var abierta = db.marcas.filter(function (m) { return m.profesor === p.codigo && m.estado === "Abierta"; })[0];
      if (op === "salida" || op === "cambiar") {
        if (!abierta) return Promise.resolve({ ok: false, error: "No tienes una entrada abierta." });
        var usados = [0, 0];
        db.marcas.forEach(function (x) { if (x !== abierta && x.profesor === p.codigo && x.fecha === abierta.fecha && x.estado === "Cerrada" && grupoCiclo(x.ciclo) !== CICLO_UNIV) { usados[0] += x.manana; usados[1] += x.tarde; } });
        var r = minutosDocente(abierta.ciclo, abierta.entrada, hora, usados), horas = Math.round((r.manana + r.tarde) / 60 * 100) / 100, total = aMinutos(hora) - aMinutos(abierta.entrada);
        Object.assign(abierta, { salida: hora, manana: r.manana, tarde: r.tarde, horas: horas, estado: "Cerrada",
          nota: grupoCiclo(abierta.ciclo) !== CICLO_UNIV && total > r.manana + r.tarde ? "Se contaron " + (r.manana + r.tarde) + " de " + total + " min (horario o máximo del turno)." : "" });
        if (horas > 0) db.clases.push({ fecha: abierta.fecha, profesor: p.codigo, nombre: p.nombre, ciclo: abierta.ciclo, curso: abierta.curso, horas: horas, tarifa: p.tarifa, monto: Math.round(horas * p.tarifa * 100) / 100 });
        aviso = "Salida " + hora + " · " + abierta.curso + ": " + horas + " h." + (abierta.nota ? " " + abierta.nota : ""); abierta = null;
      }
      if (op === "entrada" || op === "cambiar") {
        if (abierta) return Promise.resolve({ ok: false, error: "Ya tienes una entrada abierta (" + abierta.curso + " desde las " + abierta.entrada + "). Marca tu salida primero." });
        if (!d.curso) return Promise.resolve({ ok: false, error: "Elige el curso que vas a dictar." });
        db.marcas.push({ fecha: hoy, profesor: p.codigo, nombre: p.nombre, ciclo: d.ciclo, curso: d.curso, entrada: hora, salida: "", manana: 0, tarde: 0, horas: 0, estado: "Abierta", nota: "" });
        aviso = (aviso ? aviso + " " : "") + "Entrada " + hora + " · " + d.curso + ".";
      }
      this._guardar(db);
      var hoyM = db.marcas.filter(function (m) { return m.profesor === p.codigo && m.fecha === hoy; }), ab = hoyM.filter(function (m) { return m.estado === "Abierta"; })[0];
      return Promise.resolve({ ok: true, mensaje: aviso, nombre: p.nombre, codigo: p.codigo, enLocal: enLocal, hora: hora, fecha: hoy,
        cursos: String(p.cursos || "").split(/[,;]/).map(function (c) { return c.trim(); }).filter(Boolean),
        abierta: ab ? { curso: ab.curso, ciclo: ab.ciclo, entrada: ab.entrada } : null, hoy: hoyM });
    },
    asistencia: function (d) {
      var db = this._leer();
      var cod = d.codigo, tok = d.token;
      var a = db.alumnos.filter(function (x) { return x.codigo === cod; })[0];
      if (a && !d.manual && a.token !== tok) return Promise.resolve({ ok: false, error: "El QR no coincide con el carnet registrado." });
      if (a && (a.estado || "Activo") !== "Activo") return Promise.resolve({ ok: false, error: "Alumno en estado: " + a.estado + ". Derivar a secretaría." });
      if (a && a.vence && fechaLocal() > a.vence) return Promise.resolve({ ok: false, error: "Carnet vencido el " + a.vence.split("-").reverse().join("/") + ": debe renovar su pago en secretaría." });
      // Sin sistema de Google: un carnet que no está en este equipo se acepta igual, marcado "sin verificar".
      var hoy = fechaLocal();
      var ya = db.asistencia.some(function (r) { return r.codigo === cod && r.fecha === hoy; });
      if (!ya) db.asistencia.push({ codigo: cod, fecha: hoy, hora: horaLocal().slice(0, 5) });
      this._guardar(db);
      return Promise.resolve({ ok: true, nombre: a ? a.nombres + " " + a.apellidos : "", codigo: cod, repetido: ya, sinVerificar: !a });
    }
  };

  // ---------- secciones reutilizables ----------
  var artePortada =
    // Logo B «luna que abraza»
    '<figure class="hero-arte"><svg viewBox="0 0 220 200" aria-hidden="true">' +
    '<defs><mask id="llr-hueco-hero" maskUnits="userSpaceOnUse" x="0" y="0" width="220" height="200"><rect width="220" height="200" fill="#fff"/><circle cx="136" cy="98" r="84" fill="#000"/></mask></defs>' +
    '<circle cx="104" cy="104" r="92" fill="#F5821F" mask="url(#llr-hueco-hero)"/>' +
    '<path d="M84 68 V146 H122" fill="none" stroke="currentColor" stroke-width="18" stroke-linejoin="round" stroke-linecap="round"/>' +
    '<path d="M144 146 V68 H162 Q184 68 184 91 Q184 114 162 114 H144 M162 114 L184 146" fill="none" stroke="currentColor" stroke-width="18" stroke-linejoin="round" stroke-linecap="round"/></svg>' +
    '<figcaption><q>Pon todo lo que hagas en manos del SEÑOR, y tus planes tendrán éxito.</q><cite>Proverbios 16:3 (NTV)</cite></figcaption></figure>';

  function cabezaPagina(titulo, sub) {
    return '<section class="pagina-cabeza"><div class="contenedor"><h1>' + titulo + "</h1><p>" + sub + "</p></div></section>";
  }

  // Escudos: si existe assets/universidades/<id>.png se muestra; si no, un escudo provisional con la sigla.
  var UNIVERSIDADES = [
    // temario: enlace oficial al temario o a la página de admisión (cámbialo por el PDF del año cuando salga)
    // examen: próximo examen general. ok:true = fecha oficial confirmada; ok:false = fecha estimada, por confirmar.
    // Actualiza estas fechas cada vez que la universidad publique su cronograma.
    { id: "unap", sigla: "UNAP", nombre: "Universidad Nacional del Altiplano", lugar: "Puno", temario: "https://admision.unap.edu.pe/",
      examen: { tipo: "Examen General 2027", fecha: "Marzo de 2027", ok: false } },
    { id: "unaj", sigla: "UNAJ", nombre: "Universidad Nacional de Juliaca", lugar: "Juliaca", temario: "https://admision.unaj.edu.pe/",
      examen: { tipo: "Examen General 2027", fecha: "Marzo de 2027", ok: false } },
    { id: "unsa", sigla: "UNSA", nombre: "Universidad Nacional de San Agustín", lugar: "Arequipa", temario: "https://admision.unsa.edu.pe/",
      examen: { tipo: "Ordinario II Fase 2027", fecha: "14 de marzo de 2027", ok: true } },
    { id: "uni", sigla: "UNI", nombre: "Universidad Nacional de Ingeniería", lugar: "Lima", temario: "https://admision.uni.edu.pe/temario",
      examen: { tipo: "Ordinario 2027-1", fecha: "Febrero de 2027", ok: false } }
  ];
  function escudoProvisional(sigla) {
    return '<svg viewBox="0 0 100 120" aria-hidden="true"><path d="M50 4 L94 18 V58 C94 88 74 106 50 116 C26 106 6 88 6 58 V18 Z" fill="#0E2A47"/>' +
      '<path d="M50 12 L86 23 V58 C86 83 70 98 50 107 C30 98 14 83 14 58 V23 Z" fill="none" stroke="#F2C14E" stroke-width="2.5"/>' +
      '<text x="50" y="66" text-anchor="middle" font-family="Montserrat,Arial,sans-serif" font-weight="800" font-size="' + (sigla.length > 3 ? 19 : 24) + '" fill="#fff">' + esc(sigla) + "</text></svg>";
  }
  function seccionUniversidades() {
    return '<section class="seccion universidades"><div class="contenedor">' +
      '<div class="titulo-centro"><span class="etiqueta">Nuestras metas</span><h2>Te preparamos para ingresar a</h2></div>' +
      '<div class="escudos">' + UNIVERSIDADES.map(function (u) {
        return '<div class="escudo"><div class="escudo-img" data-sigla="' + esc(u.sigla) + '"><img src="assets/universidades/' + u.id + '.png" alt="Escudo de la ' + esc(u.nombre) + '"></div>' +
          "<span>" + esc(u.nombre) + "<br>" + esc(u.lugar) + "</span>" +
          '<div class="prox-examen"><small>Próximo examen</small><b>' + esc(u.examen.fecha) + "</b><em>" + esc(u.examen.tipo) + "</em>" +
          '<i class="' + (u.examen.ok ? "conf" : "est") + '">' + (u.examen.ok ? "Fecha oficial" : "Por confirmar") + "</i></div>" +
          '<a class="temario" href="' + esc(u.temario) + '" target="_blank" rel="noopener">📄 Ver temario de admisión</a></div>';
      }).join("") + "</div>" +
      '<p class="nota-fechas">Fechas revisadas el 11 de diciembre de 2026. Confirma siempre en la página oficial de cada universidad.</p>' +
      '<div class="aviso-uni"><p><strong>¿Ya estás en la universidad?</strong> Recuerda nuestro <strong>Ciclo Universitario</strong> de reforzamiento para tus cursos, parciales y finales.</p>' +
      '<a class="btn btn-azul" href="#/ciclos?ver=ciclo-universitario">Ver ciclo universitario</a></div>' + bloqueCicloCero() + "</div></section>";
  }
  function bloqueCicloCero() {
    return '<div class="ciclo-cero"><div class="cero-num" aria-hidden="true">0</div><div class="cero-texto">' +
      '<span class="etiqueta">Ciclo Cero</span><h3>¿Sientes que tu nivel es cero? No te preocupes.</h3>' +
      "<p>Aquí nos preocupamos por que aprendas e ingreses. Con nuestro <strong>Ciclo Cero</strong> empiezas desde las bases y llegas preparado al examen de admisión.</p></div>" +
      '<div class="cero-botones"><a class="btn btn-naranja" href="#/ciclo-cero">Quiero empezar desde cero</a>' +
      '<a class="btn btn-borde-azul" href="' + waLink("Hola, deseo informes sobre el Ciclo Cero del Centro Educativo Luna La Rosa") + '" target="_blank" rel="noopener">Pedir informes</a></div></div>';
  }

  // Ciclo Cero: datos de la página #/ciclo-cero (cámbialos aquí)
  var CERO = {
    precio: "S/ 250", periodo: "por mes",
    cursos: [["Matemáticas", ["Aritmética", "Álgebra", "Geometría", "Trigonometría", "Razonamiento Matemático"]],
      ["Letras", ["Lenguaje", "Razonamiento Verbal"]], ["Ciencias", ["Física", "Química", "Biología"]]],
    grados: ["4.° de secundaria", "5.° de secundaria", "Egresado"],
    duraciones: ["4 semanas", "8 semanas", "Aún no lo sé"],
    horarios: ["Mañana", "Tarde", "Noche"],
    modalidades: ["Presencial", "Virtual"]
  };

  // (se registra como vistas["/ciclo-cero"] junto a la ruta /ciclos)
  function vistaCicloCero() {
    var todos = [];
    CERO.cursos.forEach(function (g) { todos = todos.concat(g[1]); });
    app.innerHTML = cabezaPagina("Ciclo Cero", "¿Sientes que tu nivel es cero? Aquí empiezas desde las bases y llegas preparado al examen de admisión.") +
      '<section class="pagina"><div class="contenedor">' +
      '<div class="univ-info">' +
      '<div class="univ-dato precio-univ"><small>Inversión</small><strong>' + CERO.precio + "</strong><p>" + CERO.periodo + "</p></div>" +
      '<div class="univ-dato"><small>¿Para quién?</small><strong>4.° y 5.° de secundaria y egresados</strong><p>Para quienes sienten que les falta base.</p></div>' +
      '<div class="univ-dato"><small>Duración</small><strong>4 u 8 semanas</strong><p>Según tu nivel. Al terminar pasas al Ciclo Verano o al Ciclo Regular.</p></div>' +
      '<div class="univ-dato"><small>Horario</small><strong>Mañana, tarde o noche</strong><p>Elige el turno que te acomode.</p></div>' +
      '<div class="univ-dato"><small>Modalidad</small><strong>Presencial o virtual</strong><p>Tú eliges cómo llevar tus clases.</p></div>' +
      "</div>" +
      "<h2>¿Cómo te acompañamos?</h2>" +
      '<div class="cero-pasos">' +
      '<div><b>1</b><h4>Evaluación de diagnóstico</h4><p>Al inicio vemos en qué nivel estás en cada curso.</p></div>' +
      '<div><b>2</b><h4>Grupos pequeños</h4><p>Clases con pocos alumnos, para que el profesor te atienda de verdad.</p></div>' +
      '<div><b>3</b><h4>Tutoría personalizada</h4><p>Un tutor sigue tu avance y refuerza lo que más te cuesta.</p></div></div>' +
      "<h2>Cursos</h2>" +
      '<div class="univ-cursos">' + CERO.cursos.map(function (g) {
        return '<div class="univ-curso"><h4>' + esc(g[0]) + "</h4>" + g[1].map(function (c) { return "<span>" + esc(c) + "</span>"; }).join("") + "</div>";
      }).join("") + "</div>" +
      '<form class="formulario" id="form-cero" novalidate><h2 style="margin-top:0">Inscríbete en el Ciclo Cero</h2>' +
      "<fieldset><legend>Tus datos</legend><div class=\"campos\">" +
      campo("z-nombres", "Nombres", input("z-nombres", "text", 'autocomplete="given-name"')) +
      campo("z-apellidos", "Apellidos", input("z-apellidos", "text", 'autocomplete="family-name"')) +
      campo("z-dni", "DNI", input("z-dni", "text", 'inputmode="numeric" maxlength="8"'), { error: "El DNI debe tener 8 dígitos." }) +
      campo("z-celular", "Celular (WhatsApp)", input("z-celular", "tel", 'inputmode="numeric" maxlength="9"'), { error: "Ingresa un celular de 9 dígitos que empiece en 9." }) +
      campo("z-correo", "Correo electrónico", input("z-correo", "email", 'autocomplete="email"'), { error: "Ingresa un correo válido." }) +
      campo("z-grado", "Grado", select("z-grado", CERO.grados)) +
      campo("z-colegio", "Colegio de procedencia", input("z-colegio", "text"), { ancho: true }) +
      "</div></fieldset>" +
      "<fieldset><legend>Tus clases</legend>" +
      '<div class="campo ancho" id="c-z-cursos"><label>¿Qué cursos te cuestan más? (elige uno o más)</label><div class="checks-cursos">' +
      todos.map(function (c) { return '<label><input type="checkbox" class="z-curso" value="' + esc(c) + '"> ' + esc(c) + "</label>"; }).join("") +
      '</div><span class="error">Elige al menos un curso.</span></div>' +
      '<div class="campos">' +
      campo("z-duracion", "Duración", select("z-duracion", CERO.duraciones)) +
      campo("z-horario", "Horario", select("z-horario", CERO.horarios)) +
      campo("z-modalidad", "Modalidad", select("z-modalidad", CERO.modalidades)) +
      "</div></fieldset>" +
      "<fieldset><legend>Padre, madre o apoderado</legend><div class=\"campos\">" +
      campo("z-apoderado", "Nombre completo", input("z-apoderado", "text"), { ayuda: "Obligatorio si eres de 4.° o 5.° de secundaria." }) +
      campo("z-celApoderado", "Celular", input("z-celApoderado", "tel", 'inputmode="numeric" maxlength="9"'), { error: "Ingresa un celular de 9 dígitos que empiece en 9." }) +
      campo("z-comentario", "Comentario (opcional)", '<textarea id="z-comentario" maxlength="300" placeholder="Por ejemplo: quiero postular a Medicina en la UNA y me cuesta Química."></textarea>', { ancho: true }) +
      "</div></fieldset>" +
      '<label class="check"><input type="checkbox" id="z-consentimiento"> <span>Autorizo al Centro Educativo Luna La Rosa a usar estos datos solo para mi inscripción y para coordinar mis clases, según la Ley N.º 29733 de Protección de Datos Personales.</span></label>' +
      '<div id="msg-cero"></div><button class="btn btn-naranja" type="submit" id="btn-cero" style="width:100%;margin-top:12px">Enviar inscripción</button>' +
      "</form></div></section>";
    $("#form-cero").addEventListener("submit", enviarCicloCero);
  }

  function enviarCicloCero(ev) {
    ev.preventDefault();
    var f = ev.target, val = function (id) { return $("#" + id).value.trim(); };
    var d = { nombres: val("z-nombres"), apellidos: val("z-apellidos"), dni: val("z-dni"), celular: val("z-celular"), correo: val("z-correo").toLowerCase(),
      grado: val("z-grado"), colegio: val("z-colegio"), duracion: val("z-duracion"), horario: val("z-horario"), modalidad: val("z-modalidad"),
      apoderado: val("z-apoderado"), celApoderado: val("z-celApoderado"), comentario: val("z-comentario"),
      cursos: Array.prototype.filter.call(f.querySelectorAll(".z-curso"), function (c) { return c.checked; }).map(function (c) { return c.value; }) };
    var err = {}, escolar = d.grado && d.grado !== "Egresado";
    ["nombres", "apellidos", "grado", "colegio", "duracion", "horario", "modalidad"].forEach(function (k) { if (!d[k]) err["z-" + k] = true; });
    if (!/^\d{8}$/.test(d.dni)) err["z-dni"] = true;
    if (!/^9\d{8}$/.test(d.celular)) err["z-celular"] = true;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.correo)) err["z-correo"] = true;
    if (!d.cursos.length) err["z-cursos"] = true;
    if (escolar && !d.apoderado) err["z-apoderado"] = true;
    if ((escolar || d.celApoderado) && !/^9\d{8}$/.test(d.celApoderado)) err["z-celApoderado"] = true;
    Array.prototype.forEach.call(f.querySelectorAll(".campo"), function (c) { c.classList.remove("invalido"); });
    Object.keys(err).forEach(function (k) { var c = $("#c-" + k); if (c) c.classList.add("invalido"); });
    var msg = $("#msg-cero"), acepta = $("#z-consentimiento").checked;
    if (Object.keys(err).length || !acepta) {
      msg.innerHTML = '<div class="mensaje error">Revisa los campos marcados' + (acepta ? "" : " y acepta el uso de datos") + ".</div>";
      var primero = f.querySelector(".invalido input, .invalido select"); if (primero) primero.focus();
      return;
    }
    var btn = $("#btn-cero"); btn.disabled = true; btn.textContent = "Enviando…"; msg.innerHTML = "";
    api.llamar("inscribirCicloCero", d).then(function (r) {
      if (!r.ok) throw new Error(r.error || "No se pudo enviar la inscripción.");
      var texto = "Hola, me inscribí en el Ciclo Cero de Luna La Rosa. Soy " + d.nombres + " " + d.apellidos + " (" + d.grado + "). Cursos que más me cuestan: " +
        d.cursos.join(", ") + ". Duración: " + d.duracion + ". Horario: " + d.horario + ". Modalidad: " + d.modalidad + ".";
      app.innerHTML = cabezaPagina("¡Inscripción recibida!", "Ciclo Cero · Centro Educativo Luna La Rosa") +
        '<section class="pagina"><div class="contenedor exito">' +
        "<h2>¡Bienvenido, " + esc(d.nombres) + "!</h2>" +
        "<p>Recibimos tu inscripción en el <b>Ciclo Cero</b> (" + esc(d.duracion) + " · " + esc(d.horario) + " · " + esc(d.modalidad) + ").</p>" +
        "<p>Te escribiremos por WhatsApp al <b>" + esc(d.celular) + "</b> para coordinar tu <b>evaluación de diagnóstico</b>, el inicio de clases y el pago (" + CERO.precio + " " + CERO.periodo + ").</p>" +
        (MODO_DEMO ? '<div class="mensaje ok">Modo demostración: la inscripción se guardó solo en este navegador.</div>' : "") +
        '<p><a class="btn btn-naranja" href="' + waLink(texto) + '" target="_blank" rel="noopener">Escribirnos ahora por WhatsApp</a></p></div></section>';
      window.scrollTo(0, 0);
    }).catch(function (e) {
      msg.innerHTML = '<div class="mensaje error">' + esc(e.message || "Error de conexión.") + "</div>";
      btn.disabled = false; btn.textContent = "Enviar inscripción";
    });
  }
  var ICONOS = {
    beca: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M16 4h16l-4 14h-8z" fill="#1BA39C"/><circle cx="24" cy="30" r="13" fill="#F2C14E"/><circle cx="24" cy="30" r="8.5" fill="none" stroke="#0E2A47" stroke-width="2.5"/><path d="M24 25.5l1.6 3.2 3.5.5-2.5 2.4.6 3.5-3.2-1.7-3.2 1.7.6-3.5-2.5-2.4 3.5-.5z" fill="#0E2A47"/></svg>',
    instituto: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M4 18L24 7l20 11z" fill="#F5821F"/><rect x="8" y="20" width="32" height="4" fill="#fff"/><rect x="10" y="25" width="5" height="13" fill="#fff"/><rect x="21.5" y="25" width="5" height="13" fill="#fff"/><rect x="33" y="25" width="5" height="13" fill="#fff"/><rect x="6" y="39" width="36" height="4" rx="1" fill="#1BA39C"/></svg>'
  };
  function seccionCaminos() {
    var becas = ["Beca 18", "Beca Generación del Bicentenario", "Beca Docente", "Otras becas del PRONABEC"];
    var institutos = ["ISPP Pedro Vilcapaza · Azángaro", "Institutos y escuelas de deporte", "Otros institutos superiores"];
    function chips(l) { return '<ul class="chips">' + l.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>"; }
    return '<section class="caminos"><div class="contenedor">' +
      '<div class="titulo-centro"><span class="etiqueta" style="color:#7fd6cf">Más allá de la universidad</span><h2>Más caminos para tu futuro</h2>' +
      "<p>Tu meta puede ser una beca o un instituto. También te preparamos para eso.</p></div>" +
      '<div class="caminos-rejilla">' +
        '<article class="camino"><div class="camino-icono">' + ICONOS.beca + '</div><h3>Preparación para becas</h3>' +
        "<p>Te preparamos para el examen y te orientamos con los requisitos y el expediente, paso a paso.</p>" + chips(becas) +
        '<a class="btn btn-naranja" href="' + waLink("Hola, deseo informes sobre la preparación para becas en Luna La Rosa") + '" target="_blank" rel="noopener">Quiero una beca</a></article>' +
        '<article class="camino"><div class="camino-icono">' + ICONOS.instituto + '</div><h3>Preparación para institutos</h3>' +
        "<p>Preparación para el examen de admisión de institutos pedagógicos, de deporte y otros institutos superiores.</p>" + chips(institutos) +
        '<a class="btn btn-borde" href="' + waLink("Hola, deseo informes sobre la preparación para institutos en Luna La Rosa") + '" target="_blank" rel="noopener">Pedir informes</a></article>' +
      "</div>" +
      '<div class="integral"><div class="integral-anillo" aria-hidden="true"><span>50/50</span></div><div><h3>Formación integral para escolares</h3>' +
      "<p>En nuestros repasos de primaria y secundaria, la mitad del tiempo es académico y la otra mitad es deporte. Mente y cuerpo crecen juntos.</p></div>" +
      '<a class="btn btn-borde" href="#/ciclos">Ver repasos escolares</a></div>' +
      "</div></section>";
  }
  function activarEscudos() {
    Array.prototype.forEach.call(document.querySelectorAll(".escudo-img img"), function (img) {
      function cambiar() { var c = img.parentNode; if (c) c.innerHTML = escudoProvisional(c.getAttribute("data-sigla")); }
      if (img.complete && img.naturalWidth === 0) cambiar(); else img.addEventListener("error", cambiar);
    });
  }

  function seccionSimulacro() {
    if (!window.LLR_SIMULACRO) return "";
    return '<section class="seccion sim-banner"><div class="contenedor sim-banner-in">' +
      '<div><span class="etiqueta">Gratis · ' + window.LLR_SIMULACRO.examenes.length + (window.LLR_SIMULACRO.examenes.length === 1 ? " examen" : " exámenes") + '</span><h2>¿Cuánto sacarías hoy en el examen de admisión?</h2>' +
      "<p>Da nuestro simulacro virtual desde tu celular: elige el examen y tu carrera, responde y recibe tu nota de 0 a 20 con la revisión de cada pregunta.</p></div>" +
      '<a class="btn btn-naranja" href="#/simulacro">Dar el simulacro</a></div></section>';
  }

  function seccionAcademia() {
    var items = [
      ["01", "Docentes exigentes", "Profesores con experiencia en exámenes de admisión de la UNA Puno, UNAJ, UNSA y UNI. Saben qué preguntan, cómo lo preguntan y cómo resolverlo rápido."],
      ["02", "Material propio", "Separatas y bancos de preguntas hechos por nuestros docentes, ordenados tema por tema según el temario de cada universidad."],
      ["03", "Simulacros cada semana", "Exámenes tipo admisión con ranking. Mides tu avance, corriges a tiempo y el día del examen llegas sin nervios."],
      ["04", "Grupos reducidos", "Aulas de hasta 25 alumnos por área. Aquí el profesor sabe tu nombre, conoce tus dudas y no te deja atrás."],
      ["05", "Padres informados", "Carnet con QR para registrar cada ingreso y reportes de asistencia y notas por correo. Tu familia sabe cómo vas y te acompaña."],
      ["06", "Cerca de casa", "Prepárate sin pagar cuarto, comida ni pasajes a otra ciudad. Ahorras dinero y aprovechas cada hora para estudiar."]
    ];
    return '<section class="seccion"><div class="contenedor">' +
      '<div class="titulo-centro"><span class="etiqueta">Nuestra propuesta</span><h2>¿Por qué Luna La Rosa?</h2>' +
      "<p>Ingresar no se trata solo de estudiar más, sino de estudiar mejor. En Luna La Rosa unimos docentes exigentes, material propio y simulacros constantes para que llegues al examen seguro de lo que sabes. <strong>Tu ingreso es nuestra meta.</strong></p></div>" +
      '<div class="rejilla rejilla-3">' + items.map(function (i) {
        return '<div class="tarjeta tarjeta-centro"><div class="tarjeta-icono">' + i[0] + "</div><h3>" + i[1] + "</h3><p>" + i[2] + "</p></div>";
      }).join("") + "</div>" +
      '<div class="propuesta-cierre"><p>Cada año, miles de jóvenes postulan y solo los mejor preparados ingresan. <strong>Que el próximo ingresante seas tú.</strong></p>' +
      '<a class="btn btn-naranja" href="#/matricula">Separa tu vacante</a></div></div></section>';
  }

  // Mensualidad de cada ciclo: la usan las tarjetas de Ciclos y el pago de la matrícula (igual que CONFIG.PRECIOS en Codigo.gs)
  var CICLO_ESCOLAR = "Ciclo Escolar";   // este ciclo tiene su propio formulario de inscripción y su carnet muestra el grado
  var CICLO_UNIV = "Ciclo Universitario"; // solo acceso al Área de alumnos (materiales y notas), sin carnet ni asistencia
  // Grupos para materiales y ranking: Verano Intensivo y Regular forman «Preuniversitario» (igual que grupoDe en Codigo.gs)
  // Horario docente (igual que TURNOS y minutosContados en Codigo.gs): solo para Preuniversitario y Escolar
  var TURNOS_DOCENTE = [{ inicio: "07:50", fin: "13:00", maximo: 280 }, { inicio: "15:00", fin: "17:45", maximo: 150 }];
  function aMinutos(h) { var p = String(h).split(":"); return (+p[0]) * 60 + (+p[1] || 0); }
  function minutosDocente(ciclo, entrada, salida, usados) {
    var e = aMinutos(entrada), s = aMinutos(salida), r = { manana: 0, tarde: 0 };
    if (!(s > e)) return r;
    if (grupoCiclo(ciclo) === CICLO_UNIV) { r.tarde = Math.min(s - e, 720); return r; }
    TURNOS_DOCENTE.forEach(function (t, i) {
      var dentro = Math.max(0, Math.min(s, aMinutos(t.fin)) - Math.max(e, aMinutos(t.inicio)));
      r[i ? "tarde" : "manana"] = Math.min(dentro, Math.max(0, t.maximo - (usados ? usados[i] : 0)));
    });
    return r;
  }
  function grupoCiclo(c) { return c === CICLO_ESCOLAR || c === CICLO_UNIV ? c : "Ciclo Preuniversitario"; }
  var PRECIO_CICLO = {}; PRECIO_CICLO[C.CICLO] = 220; PRECIO_CICLO["Ciclo Regular"] = 250; PRECIO_CICLO["Ciclo Escolar"] = 210;
  function montoMatricula(ciclo) { return PRECIO_CICLO[ciclo] + (C.MATRICULA_GRATIS ? 0 : (C.MATRICULA || 0)); }

  function seccionCiclos() {
    var ciclos = [
      { n: C.CICLO, d: "Del " + C.INICIO_CLASES + " hasta el examen general de la UNA Puno (marzo). Unas 10 semanas.", p: "S/ " + PRECIO_CICLO[C.CICLO], antes: "S/ 250", s: "/ mes", l: ["Para egresados y 5.° de secundaria", "Lunes a viernes + simulacro los sábados", "Enfoque por área: Ingenierías, Sociales y Biomédicas"], dest: true },
      { n: "Ciclo Regular", d: "Abril a julio. Preparación completa.", p: "S/ " + PRECIO_CICLO["Ciclo Regular"], s: "/ mes", l: ["Todo el temario de las universidades", "Simulacros semanales con ranking", "Reporte semanal del avance"] },
      { n: "Ciclo Escolar", d: "Para toda la secundaria, de 1.° a 5.° grado.", p: "S/ " + PRECIO_CICLO["Ciclo Escolar"], antes: "S/ 240", s: "/ mes", l: ["Horario mañana", "Refuerzo a nivel preuniversitario", "Taller de deportes", "Uso de herramientas de inteligencia artificial"] }
    ];
    return '<section class="seccion seccion-gris"><div class="contenedor">' +
      '<div class="titulo-centro"><span class="etiqueta">Preuniversitario</span><h2>Elige tu ciclo</h2><p>Matrícula: S/ 30.</p></div>' + bloqueCicloCero() +
      '<div class="rejilla rejilla-3 ciclos-principales">' + ciclos.map(function (c) {
        return '<div class="tarjeta ciclo' + (c.dest ? " destacado" : "") + '"><h3>' + esc(c.n) + "</h3><p>" + esc(c.d) + "</p>" + (c.antes ? '<div class="precio-antes"><s>' + c.antes + '</s> <span class="oferta">Oferta</span></div>'
            : '<div class="precio-antes vacio" aria-hidden="true"><s>S/ 000</s> <span class="oferta">Oferta</span></div>') +
          '<div class="precio">' + c.p + " <small>" + c.s + "</small></div>" +
          (c.grados ? '<div class="grados"><b>Grados de secundaria</b><div>' + c.grados.map(function (g) { return "<span>" + g + "</span>"; }).join("") + "</div></div>" : "") + "<ul>" +
          c.l.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + '</ul><a class="btn ' + (c.dest ? "btn-naranja" : "btn-azul") + '" href="#/matricula?ciclo=' + encodeURIComponent(c.n) + '">Inscribirme</a></div>';
      }).join("") + "</div>" + otrosServicios() + "</div></section>";
  }

  // Ciclo Universitario: datos que usan la tarjeta y la página #/universitario
  var UNIV = {
    precio: "S/ 200", periodo: "por mes",
    cursos: [["Cálculo", ["Cálculo I", "Cálculo II", "Cálculo III"]], ["Física", ["Física I", "Física II", "Física III"]],
      ["Matemática", ["Matemática I", "Matemática II", "Matemática III"]], ["Estadística", ["Estadística I", "Estadística II", "Estadística III"]]],
    universidades: ["UNA Puno", "UNSA", "UNMSM", "UNI", "UCSM", "UCSP", "UNAJ", "Otra"],
    modalidades: ["Virtual", "Presencial"],
    horarios: ["Noches (2 horas)", "A consultar"]
  };

  function otrosServicios() {
    var lista = [
      { n: "Ciclo Universitario", id: "ciclo-universitario", d: "Clases de reforzamiento y clases prácticas para estudiantes universitarios.", p: "S/ 200", s: "/ mes",
        cursos: UNIV.cursos.map(function (k) { return [k[0], "I, II y III"]; }), inscribir: "#/universitario",
        l: ["Virtual o presencial", "2 horas por las noches, o a consultar"] },
      { n: "Repaso Secundaria", d: "Refuerzo escolar de 1.° a 5.° de secundaria, con formación integral.", mitad: true, l: ["Matemática, Comunicación y Ciencias", "Apoyo para los exámenes del colegio", "Deporte y actividad física guiada"] },
      { n: "Repaso Primaria", d: "Refuerzo escolar de 1.° a 6.° de primaria, con formación integral.", mitad: true, l: ["Matemática, Comunicación y comprensión lectora", "Hábitos de estudio", "Deporte y juegos para crecer sanos"] }
    ];
    return '<div class="titulo-centro otros-titulo"><span class="etiqueta">Otros servicios</span><h3>También te acompañamos en</h3></div>' +
      '<div class="rejilla rejilla-3">' + lista.map(function (c) {
        return '<div class="tarjeta ciclo servicio"' + (c.id ? ' id="' + c.id + '"' : "") + "><h3>" + esc(c.n) + "</h3><p>" + esc(c.d) + '</p><div class="precio">' + (c.p ? c.p + " <small>" + c.s + "</small>" : "Consultar") + "</div>" +
          (c.mitad ? '<div class="mitades" aria-label="50 % académico y 50 % deporte"><span class="m-aca">50 % Académico</span><span class="m-dep">50 % Deporte</span></div>' : "") +
          (c.cursos ? '<div class="uni-cursos"><b>Cursos</b>' + c.cursos.map(function (k) { return "<span><strong>" + esc(k[0]) + "</strong> " + esc(k[1]) + "</span>"; }).join("") + "</div>" : "") + '<ul>' +
          c.l.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" +
          (c.inscribir ? '<a class="btn btn-naranja" href="' + c.inscribir + '">Inscribirme</a>' : "") +
          '<a class="btn btn-borde-azul" href="' + waLink("Hola, deseo informes sobre el " + c.n + " del Centro Educativo Luna La Rosa") + '" target="_blank" rel="noopener">Pedir informes</a></div>';
      }).join("") + "</div>";
  }

  function seccionIngresantes() {
    var celdas = ""; for (var i = 0; i < 100; i++) celdas += "<div></div>";
    return '<section class="seccion"><div class="contenedor">' +
      '<div class="titulo-centro"><span class="etiqueta">Muro de ingresantes</span><h2>100 espacios esperan un nombre</h2>' +
      "<p>Cada alumno que ingrese a la universidad tendrá su lugar dorado en este muro.</p></div>" +
      '<div class="muro" aria-hidden="true">' + celdas + '</div><p class="muro-texto">¿Quién será el primero?</p>' +
      '<blockquote class="versiculo"><p>«Lo hago para que todos los que vean este milagro comprendan lo que significa: que el SEÑOR es quien lo ha hecho; el Santo de Israel lo ha creado.»</p><cite>Isaías 41:20 (NTV)</cite></blockquote></div></section>';
  }

  function bandaCTA() {
    return '<section class="banda"><div class="contenedor banda-in"><div><h2>Inscripciones abiertas</h2><p style="margin:.3em 0 0">' + esc(C.CICLO) + " · Inicio " + esc(C.INICIO_CLASES) + '</p></div>' +
      '<a class="btn btn-azul" href="#/matricula">Inscripción online</a></div></section>';
  }

  // ---------- vistas ----------
  var vistas = {};

  vistas["/"] = function () {
    app.innerHTML =
      '<section class="hero"><div class="contenedor hero-in"><div>' +
      '<p class="hero-nombre">Centro Educativo <strong>Luna La Rosa</strong></p>' +
      "<h1>Aquí también <span>se ingresa.</span></h1>" +
      "<p>Prepárate para la universidad con docentes exigentes, material propio, simulacros cada semana y seguimiento de cerca.</p>" +
      '<blockquote class="hero-frase"><p>«La suerte solo favorece a la mente preparada.»</p><cite>Louis Pasteur</cite></blockquote>' +
      '<p class="hero-asegura">¡Asegura tu ingreso!</p>' +
      '<div class="hero-acciones"><a class="btn btn-naranja" href="#/matricula">Inscripción online</a>' +
      '<a class="btn btn-borde" href="' + waLink() + '" target="_blank" rel="noopener">Deseo informes</a></div></div>' + artePortada + "</div>" +
      '<svg class="hero-ola" viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 40 Q360 0 720 30 T1440 20 V60 H0Z" fill="currentColor"/></svg></section>' +
      '<div class="contenedor cifras"><div class="cifras-in">' +
      '<div class="cifra"><strong>+50</strong><span>universidades objetivo</span></div>' +
      '<div class="cifra"><strong>25</strong><span>alumnos máx. por aula</span></div>' +
      '<div class="cifra"><strong>1</strong><span>simulacro cada semana</span></div>' +
      '<div class="cifra"><strong>100 %</strong><span>material propio</span></div></div></div>' +
      seccionSimulacro() + seccionUniversidades() + seccionCaminos() + seccionAcademia() + seccionCiclos() + seccionIngresantes() + bandaCTA();
    activarEscudos();
  };
  vistas["/academia"] = function () { app.innerHTML = cabezaPagina("Academia", "Quiénes somos y cómo te preparamos.") + seccionAcademia() + bandaCTA(); };
  vistas["/ciclo-cero"] = vistaCicloCero;
  vistas["/ciclos"] = function () {
    app.innerHTML = cabezaPagina("Ciclos", "Horarios, inicio y precios.") + seccionCiclos() + bandaCTA();
    // #/ciclos?ver=<id> lleva directo a una tarjeta (por ejemplo, el Ciclo Universitario)
    var m = location.hash.match(/[?&]ver=([\w-]+)/), el = m && document.getElementById(m[1]);
    if (el) setTimeout(function () { el.scrollIntoView({ behavior: "smooth", block: "center" }); el.classList.add("resaltar"); }, 60);
  };
  vistas["/ingresantes"] = function () { app.innerHTML = cabezaPagina("Ingresantes", "Los que demostraron que aquí también se ingresa.") + seccionIngresantes() + bandaCTA(); };

  // ----- Universidades (pestañas) -----
  // Datos generales. Las fechas y modalidades cambian cada año: confírmalas siempre en la página oficial.
  var UNIS_PESTANAS = [
    { id: "unap", sigla: "UNA", nombre: "Universidad Nacional del Altiplano", ciudad: "Puno", fundacion: 1856,
      web: "https://admision.unap.edu.pe/",
      examen: "Examen general por áreas: Ingenierías, Biomédicas y Sociales. Evalúa razonamiento verbal y matemático, y conocimientos según el área.",
      proximo: "Marzo de 2027 (por confirmar)",
      nota: "Es la universidad más cercana para los jóvenes de Azángaro: ingresar aquí significa estudiar sin salir de la región." },
    { id: "unsa", sigla: "UNSA", nombre: "Universidad Nacional de San Agustín de Arequipa", ciudad: "Arequipa", fundacion: 1828,
      web: "https://admision.unsa.edu.pe/",
      examen: "Examen por áreas: Ingenierías, Biomédicas y Sociales. Evalúa aptitud académica y conocimientos según el área.",
      proximo: "Ordinario II Fase: 14 de marzo de 2027",
      nota: "Una de las universidades con más postulantes del sur del país." },
    { id: "unmsm", sigla: "UNMSM", nombre: "Universidad Nacional Mayor de San Marcos", ciudad: "Lima", fundacion: 1551,
      web: "https://admision.unmsm.edu.pe/",
      examen: "Examen de admisión por áreas académicas (salud, ciencias básicas, ingenierías, económico-empresariales y humanidades). Evalúa habilidades y conocimientos.",
      proximo: "Por confirmar: revisa el cronograma oficial",
      nota: "La universidad más antigua de América: uno de los exámenes más exigentes del Perú." },
    { id: "uni", sigla: "UNI", nombre: "Universidad Nacional de Ingeniería", ciudad: "Lima", fundacion: 1876,
      web: "https://admision.uni.edu.pe/",
      examen: "Examen de admisión con pruebas de aptitud académica y humanidades, matemática, y física y química.",
      proximo: "Ordinario 2027-1: febrero de 2027 (por confirmar)",
      nota: "El examen con mayor nivel en matemática y física: exige una preparación especial." }
  ];
  vistas["/universidades"] = function () {
    var elegida = (location.hash.split("?u=")[1] || "unap").split("&")[0];
    if (!UNIS_PESTANAS.some(function (u) { return u.id === elegida; })) elegida = "unap";
    app.innerHTML = cabezaPagina("Universidades", "Conoce el examen de admisión de cada universidad y prepárate para el tuyo.") +
      '<section class="pagina"><div class="contenedor uni-pagina">' +
      '<div class="uni-tabs" role="tablist" aria-label="Universidades">' + UNIS_PESTANAS.map(function (u) {
        var sel = u.id === elegida;
        return '<button type="button" role="tab" class="uni-tab' + (sel ? " activa" : "") + '" id="tab-' + u.id + '" aria-selected="' + sel + '" aria-controls="panel-' + u.id + '" tabindex="' + (sel ? 0 : -1) + '" data-u="' + u.id + '">' + esc(u.sigla) + "</button>";
      }).join("") + "</div>" +
      UNIS_PESTANAS.map(function (u) {
        return '<div class="uni-panel" role="tabpanel" id="panel-' + u.id + '" aria-labelledby="tab-' + u.id + '"' + (u.id === elegida ? "" : " hidden") + ">" +
          '<div class="uni-cabeza"><div class="escudo-img uni-escudo" data-sigla="' + esc(u.sigla.split(" ")[0]) + '"><img src="assets/universidades/' + u.id + '.png" alt="Escudo de la ' + esc(u.nombre) + '"></div>' +
          "<div><h2>" + esc(u.nombre) + "</h2><p>" + esc(u.ciudad) + " · Fundada en " + u.fundacion + "</p></div></div>" +
          '<div class="uni-datos">' +
          '<div class="tarjeta"><h3>El examen</h3><p>' + esc(u.examen) + "</p></div>" +
          '<div class="tarjeta"><h3>Próximo examen</h3><p class="uni-fecha">' + esc(u.proximo) + '</p><p class="uni-aviso">Confirma siempre la fecha en la página oficial.</p></div>' +
          "</div>" +
          '<p class="uni-nota">' + esc(u.nota) + "</p>" +
          '<div class="uni-acciones"><a class="btn btn-azul" href="' + esc(u.web) + '" target="_blank" rel="noopener">Página oficial de admisión ↗</a>' +
          '<a class="btn btn-naranja" href="#/simulacro">Practicar en el simulacro</a>' +
          '<a class="btn btn-borde-azul" href="' + waLink("Hola, quiero prepararme para el examen de la " + u.sigla + " en Luna La Rosa") + '" target="_blank" rel="noopener">Quiero prepararme para la ' + esc(u.sigla) + "</a></div>" +
          "</div>";
      }).join("") +
      '<p class="nota-fechas">Información general revisada en diciembre de 2026. Las fechas, vacantes y modalidades cambian cada año: revisa el prospecto oficial de cada universidad.</p>' +
      "</div></section>" + bandaCTA();
    activarEscudos();
    var tabs = Array.prototype.slice.call(app.querySelectorAll(".uni-tab"));
    function mostrar(id, enfocar) {
      tabs.forEach(function (t) {
        var sel = t.getAttribute("data-u") === id;
        t.classList.toggle("activa", sel); t.setAttribute("aria-selected", sel); t.tabIndex = sel ? 0 : -1;
        document.getElementById("panel-" + t.getAttribute("data-u")).hidden = !sel;
        if (sel && enfocar) t.focus();
      });
      history.replaceState(null, "", "#/universidades?u=" + id);
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { mostrar(t.getAttribute("data-u")); });
      t.addEventListener("keydown", function (e) {
        var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (d) { e.preventDefault(); mostrar(tabs[(i + d + tabs.length) % tabs.length].getAttribute("data-u"), true); }
      });
    });
  };

  // ----- matrícula -----
  var DISTRITOS = ["Azángaro", "Achaya", "Arapa", "Asillo", "Caminaca", "Chupa", "José Domingo Choquehuanca", "Muñani", "Potoni", "Samán", "San Antón", "San José", "San Juan de Salinas", "Santiago de Pupuja", "Tirapata", "Otro"];
  function opciones(lista) { return '<option value="">Selecciona…</option>' + lista.map(function (x) { return "<option>" + esc(x) + "</option>"; }).join(""); }
  function campo(id, etiqueta, html, extra) {
    extra = extra || {};
    return '<div class="campo' + (extra.ancho ? " ancho" : "") + '" id="c-' + id + '"><label for="' + id + '">' + etiqueta + "</label>" + html +
      (extra.ayuda ? '<span class="ayuda">' + extra.ayuda + "</span>" : "") + '<span class="error">' + (extra.error || "Completa este campo.") + "</span></div>";
  }
  function input(id, tipo, attrs) { return '<input id="' + id + '" name="' + id + '" type="' + tipo + '" ' + (attrs || "") + ">"; }
  function select(id, lista) { return '<select id="' + id + '" name="' + id + '">' + opciones(lista) + "</select>"; }

  // Archivos de la matrícula (se guardan aquí hasta enviar el formulario)
  var archivosMatricula = { foto: "", dniPdf: "", comprobante: "" };
  function leerDataUrl(archivo) {
    return new Promise(function (ok, mal) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = mal; r.readAsDataURL(archivo); });
  }
  function cargarImagen(url) { return new Promise(function (ok, mal) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = mal; i.src = url; }); }
  // Foto tamaño carnet: recorta al centro en proporción 3:4 y la deja en 300 × 400 px
  function fotoCarnet(archivo) {
    return leerDataUrl(archivo).then(cargarImagen).then(function (img) {
      var k = 3 / 4, w = img.width, h = img.height, sw = w, sh = h, sx = 0, sy = 0;
      if (w / h > k) { sw = h * k; sx = (w - sw) / 2; } else { sh = w / k; sy = (h - sh) / 4; }
      var c = document.createElement("canvas"); c.width = 300; c.height = 400;
      c.getContext("2d").drawImage(img, sx, sy, sw, sh, 0, 0, 300, 400);
      return c.toDataURL("image/jpeg", 0.85);
    });
  }
  // Captura del pago: máximo 1280 px, JPEG
  function achicarImagen(archivo) {
    return leerDataUrl(archivo).then(cargarImagen).then(function (img) {
      var k = Math.min(1, 1280 / Math.max(img.width, img.height));
      var c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL("image/jpeg", 0.75);
    });
  }
  function soles(n) { return "S/ " + Number(n).toFixed(2); }
  function textoPago(ciclo, metodo) {
    var monto = montoMatricula(ciclo);
    var detalle = C.MATRICULA_GRATIS ? "¡Matrícula gratis por promoción! Solo pagas el primer mes (" + soles(PRECIO_CICLO[ciclo]) + ")."
      : "Matrícula " + soles(C.MATRICULA) + " + primer mes " + soles(PRECIO_CICLO[ciclo]) + ".";
    var como = metodo === "Efectivo" ? "Paga en efectivo en secretaría. Tu matrícula se activará cuando registremos tu pago."
      : (C.YAPE_NUMERO ? "Paga con " + metodo + " al número <b>" + esc(C.YAPE_NUMERO) + "</b>" + (C.YAPE_TITULAR ? " (" + esc(C.YAPE_TITULAR) + ")" : "") + " y sube la captura del pago."
        : 'Escríbenos por <a href="' + waLink("Hola, quiero pagar mi matrícula con " + metodo + ". ¿A qué número pago?") + '" target="_blank" rel="noopener">WhatsApp</a> para darte el número de ' + metodo + ', paga y sube aquí la captura.');
    return '<div class="total-pago"><span>Total a pagar hoy</span><b>' + soles(monto) + "</b></div><p class=\"pago-detalle\">" + detalle + "</p><p class=\"pago-detalle\">" + como + "</p>";
  }

  vistas["/matricula"] = function () {
    archivosMatricula = { foto: "", dniPdf: "", comprobante: "" };
    // #/matricula?ciclo=Ciclo%20Escolar abre el formulario escolar; sin parámetro (o con otro ciclo), el preuniversitario
    var mc = location.hash.match(/[?&]ciclo=([^&]+)/), pedido = mc ? decodeURIComponent(mc[1]) : "";
    var escolar = pedido === CICLO_ESCOLAR;
    var ciclos = Object.keys(PRECIO_CICLO).filter(function (c) { return escolar ? c === CICLO_ESCOLAR : c !== CICLO_ESCOLAR; });
    var academicos = escolar
      ? campo("colegio", "Colegio donde estudia", input("colegio", "text")) +
        campo("grado", "Grado que cursa", select("grado", ["1.° de secundaria", "2.° de secundaria", "3.° de secundaria", "4.° de secundaria", "5.° de secundaria"]))
      : campo("colegio", "Colegio de procedencia", input("colegio", "text")) +
        campo("grado", "Grado", select("grado", ["1.° de secundaria", "2.° de secundaria", "3.° de secundaria", "4.° de secundaria", "5.° de secundaria", "Egresado"])) +
        campo("area", "Área", select("area", ["Ingenierías", "Sociales", "Biomédicas"]), { ayuda: "Elige el área de la carrera a la que postulas." }) +
        campo("universidad", "Universidad a la que postulas", select("universidad", ["UNA Puno", "UNAJ Juliaca", "UNSA Arequipa", "UNI Lima", "UNSAAC Cusco", "Beca 18 u otra beca", "Instituto (pedagógico, de deporte u otro)", "Otra"])) +
        campo("carrera", "Carrera a la que postulas", input("carrera", "text"), { ancho: true });
    app.innerHTML = cabezaPagina(escolar ? "Inscripción · Ciclo Escolar" : "Inscripción · Ciclo Preuniversitario",
        escolar ? "Para escolares de 1.° a 5.° de secundaria. Completa los datos del estudiante y de su apoderado, sube su foto y su DNI, y registra el pago. Cuando lo confirmemos te enviaremos su carnet con foto y QR."
          : "Completa tus datos, sube tu foto y tu DNI, y registra tu pago. Cuando confirmemos el pago te enviaremos tu carnet con foto y QR.") +
      '<section class="pagina"><div class="contenedor">' +
      '<p class="cambiar-form">' + (escolar ? '¿Te preparas para la universidad? <a href="#/matricula">Inscríbete en un ciclo preuniversitario</a>'
        : '¿Estás en el colegio y buscas refuerzo escolar? <a href="#/matricula?ciclo=' + encodeURIComponent(CICLO_ESCOLAR) + '">Inscríbete en el Ciclo Escolar</a>') + "</p>" +
      '<form class="formulario" id="form-matricula" novalidate>' +
      "<fieldset><legend>Datos del estudiante</legend><div class=\"campos\">" +
      campo("nombres", "Nombres", input("nombres", "text", 'autocomplete="given-name"')) +
      campo("apellidos", "Apellidos", input("apellidos", "text", 'autocomplete="family-name"')) +
      campo("dni", "DNI", input("dni", "text", 'inputmode="numeric" maxlength="8"'), { error: "El DNI debe tener 8 dígitos." }) +
      campo("fechaNacimiento", "Fecha de nacimiento", input("fechaNacimiento", "date")) +
      campo("celular", "Celular", input("celular", "tel", 'inputmode="numeric" maxlength="9"'), { error: "Ingresa un celular de 9 dígitos que empiece en 9." }) +
      campo("distrito", "Distrito donde vives", select("distrito", DISTRITOS)) +
      campo("correo", "Correo electrónico", input("correo", "email", 'autocomplete="email"'), { ayuda: "Aquí llegará tu carnet virtual.", error: "Ingresa un correo válido." }) +
      campo("correo2", "Confirma tu correo", input("correo2", "email", 'autocomplete="off"'), { error: "Los correos no coinciden." }) +
      "</div></fieldset>" +
      "<fieldset><legend>Datos académicos</legend><div class=\"campos\">" +
      academicos +
      "</div></fieldset>" +
      "<fieldset><legend>Datos del padre, madre o apoderado</legend><div class=\"campos\">" +
      campo("apoderado", "Nombre completo", input("apoderado", "text"), { ayuda: escolar ? "Obligatorio." : "Obligatorio si el estudiante es menor de 18 años." }) +
      campo("celApoderado", "Celular", input("celApoderado", "tel", 'inputmode="numeric" maxlength="9"'), { error: "Ingresa un celular de 9 dígitos que empiece en 9." }) +
      campo("comoSeEntero", "¿Cómo te enteraste de Luna La Rosa?", select("comoSeEntero", ["Facebook", "TikTok", "Instagram", "Radio", "Simulacro gratuito", "Un amigo o familiar", "En mi colegio", "Afiche o volante", "Otro"]), { ancho: true }) +
      "</div></fieldset>" +
      "<fieldset><legend>Foto y DNI</legend><div class=\"campos\">" +
      '<div class="campo" id="c-foto"><label for="foto">Foto tamaño carnet</label><label class="subir"><input id="foto" type="file" accept="image/*">📷 Elegir foto</label>' +
      '<span class="ayuda">De frente, fondo claro, sin lentes oscuros. Saldrá en tu carnet.</span><img id="prev-foto" class="prev-foto" hidden alt="Tu foto"><span class="error">Sube tu foto tamaño carnet.</span></div>' +
      '<div class="campo" id="c-dniPdf"><label for="dniPdf">DNI en PDF (ambas caras)</label><label class="subir"><input id="dniPdf" type="file" accept="application/pdf">📄 Elegir PDF</label>' +
      '<span class="ayuda" id="nombre-dni">Máximo 4 MB.</span><span class="error">Sube el PDF de tu DNI (máximo 4 MB).</span></div>' +
      "</div></fieldset>" +
      "<fieldset><legend>Ciclo y pago</legend><div class=\"campos\">" +
      campo("ciclo", "Ciclo", '<select id="ciclo" name="ciclo">' + ciclos.map(function (c) { return "<option value=\"" + esc(c) + "\"" + (c === pedido ? " selected" : "") + ">" + esc(c) + " — " + soles(PRECIO_CICLO[c]) + " al mes</option>"; }).join("") + "</select>") +
      campo("metodoPago", "¿Cómo pagarás?", '<select id="metodoPago" name="metodoPago"><option>Yape</option><option>Plin</option><option>Transferencia</option><option>Efectivo</option></select>') +
      '<div class="campo ancho" id="info-pago"></div>' +
      '<div class="campo" id="c-comprobante"><label for="comprobante">Captura del pago (Yape, Plin o transferencia)</label><label class="subir"><input id="comprobante" type="file" accept="image/*">🧾 Elegir captura</label>' +
      '<img id="prev-comprobante" class="prev-comprobante" hidden alt="Captura del pago"><span class="error">Sube la captura de tu pago.</span></div>' +
      campo("operacion", "N.° de operación (opcional)", input("operacion", "text", 'maxlength="30" inputmode="numeric"'), { ayuda: "Aparece en la constancia de Yape o Plin." }) +
      "</div></fieldset>" +
      '<label class="check"><input type="checkbox" id="consentimiento"> <span>Autorizo al Centro Educativo Luna La Rosa a usar estos datos solo para la matrícula, el control de asistencia y el envío de reportes académicos, según la Ley N.º 29733 de Protección de Datos Personales.</span></label>' +
      '<label class="check" id="fila-autorizacion"><input type="checkbox" id="autorizacion"> <span>Si el estudiante es menor de edad: declaro ser su padre, madre o apoderado y autorizo su matrícula.</span></label>' +
      '<div id="msg-form"></div>' +
      '<button class="btn btn-naranja" type="submit" id="btn-enviar" style="width:100%;margin-top:12px">Enviar matrícula</button>' +
      "</form></div></section>";
    var pintarPago = function () {
      var m = $("#metodoPago").value;
      $("#info-pago").innerHTML = textoPago($("#ciclo").value, m);
      $("#c-comprobante").style.display = m === "Efectivo" ? "none" : "";
      $("#c-operacion").style.display = m === "Efectivo" ? "none" : "";
    };
    $("#ciclo").addEventListener("change", pintarPago); $("#metodoPago").addEventListener("change", pintarPago); pintarPago();
    $("#foto").addEventListener("change", function () {
      var f = this.files[0]; if (!f) return;
      fotoCarnet(f).then(function (url) { archivosMatricula.foto = url; var p = $("#prev-foto"); p.src = url; p.hidden = false; $("#c-foto").classList.remove("invalido"); })
        .catch(function () { alert("No se pudo leer la foto. Prueba con otra imagen."); });
    });
    $("#dniPdf").addEventListener("change", function () {
      var f = this.files[0]; if (!f) return;
      if (f.type !== "application/pdf" || f.size > 4 * 1024 * 1024) { archivosMatricula.dniPdf = ""; $("#c-dniPdf").classList.add("invalido"); return; }
      leerDataUrl(f).then(function (url) { archivosMatricula.dniPdf = url; $("#nombre-dni").textContent = "✔ " + f.name; $("#c-dniPdf").classList.remove("invalido"); });
    });
    $("#comprobante").addEventListener("change", function () {
      var f = this.files[0]; if (!f) return;
      achicarImagen(f).then(function (url) { archivosMatricula.comprobante = url; var p = $("#prev-comprobante"); p.src = url; p.hidden = false; $("#c-comprobante").classList.remove("invalido"); })
        .catch(function () { alert("No se pudo leer la captura. Prueba con otra imagen."); });
    });
    $("#form-matricula").addEventListener("submit", enviarMatricula);
  };

  // ----- Ciclo Universitario: información e inscripción -----
  vistas["/universitario"] = function () {
    var todos = [];
    UNIV.cursos.forEach(function (g) { todos = todos.concat(g[1]); });
    app.innerHTML = cabezaPagina("Ciclo Universitario", "Clases de reforzamiento y clases prácticas para estudiantes universitarios.") +
      '<section class="pagina"><div class="contenedor">' +
      '<p class="cambiar-form">¿Ya eres alumno del Ciclo Universitario? <a href="#/alumnos">Entra al Área de alumnos</a> para ver tus libros y materiales.</p>' +
      '<div class="univ-info">' +
      '<div class="univ-dato precio-univ"><small>Inversión</small><strong>' + UNIV.precio + "</strong><p>" + UNIV.periodo + "</p></div>" +
      '<div class="univ-dato"><small>Modalidad</small><strong>Virtual o presencial</strong><p>Tú eliges cómo llevar tus clases.</p></div>' +
      '<div class="univ-dato"><small>Horario</small><strong>2 horas por las noches</strong><p>O el horario que coordinemos contigo.</p></div>' +
      '<div class="univ-dato"><small>Clases</small><strong>Reforzamiento y práctica</strong><p>Teoría clara y muchos ejercicios para tus prácticas, parciales y finales.</p></div>' +
      '<div class="univ-dato"><small>Universidades</small><strong>UNA, UNSA, UNMSM, UNI, UCSM, UCSP y más</strong><p>Seguimos el sílabo de tu universidad.</p></div>' +
      "</div>" +
      "<h2>Cursos</h2>" +
      '<div class="univ-cursos">' + UNIV.cursos.map(function (g) {
        return '<div class="univ-curso"><h4>' + esc(g[0]) + "</h4>" + g[1].map(function (c) { return "<span>" + esc(c) + "</span>"; }).join("") + "</div>";
      }).join("") + "</div>" +
      '<form class="formulario" id="form-univ" novalidate><h2 style="margin-top:0">Inscríbete</h2>' +
      "<fieldset><legend>Tus datos</legend><div class=\"campos\">" +
      campo("u-nombres", "Nombres", input("u-nombres", "text", 'autocomplete="given-name"')) +
      campo("u-apellidos", "Apellidos", input("u-apellidos", "text", 'autocomplete="family-name"')) +
      campo("u-dni", "DNI", input("u-dni", "text", 'inputmode="numeric" maxlength="8"'), { error: "El DNI debe tener 8 dígitos." }) +
      campo("u-celular", "Celular (WhatsApp)", input("u-celular", "tel", 'inputmode="numeric" maxlength="9"'), { error: "Ingresa un celular de 9 dígitos que empiece en 9." }) +
      campo("u-correo", "Correo electrónico", input("u-correo", "email", 'autocomplete="email"'), { error: "Ingresa un correo válido.", ancho: true }) +
      "</div></fieldset>" +
      "<fieldset><legend>Tu universidad</legend><div class=\"campos\">" +
      campo("u-universidad", "Universidad", select("u-universidad", UNIV.universidades)) +
      campo("u-carrera", "Carrera", input("u-carrera", "text")) +
      campo("u-semestre", "Ciclo o semestre que cursas", select("u-semestre", ["1.°", "2.°", "3.°", "4.°", "5.°", "6.°", "7.°", "8.°", "9.°", "10.°"])) +
      "</div></fieldset>" +
      "<fieldset><legend>Tus clases</legend>" +
      '<div class="campo ancho" id="c-u-cursos"><label>Cursos que quieres llevar (elige uno o más)</label><div class="checks-cursos">' +
      todos.map(function (c) { return '<label><input type="checkbox" class="u-curso" value="' + esc(c) + '"> ' + esc(c) + "</label>"; }).join("") +
      '</div><span class="error">Elige al menos un curso.</span></div>' +
      '<div class="campos">' +
      campo("u-modalidad", "Modalidad", select("u-modalidad", UNIV.modalidades)) +
      campo("u-horario", "Horario", select("u-horario", UNIV.horarios)) +
      campo("u-comentario", "Comentario (opcional)", '<textarea id="u-comentario" maxlength="300" placeholder="Por ejemplo: tengo parcial de Cálculo II en dos semanas."></textarea>', { ancho: true }) +
      "</div></fieldset>" +
      '<label class="check"><input type="checkbox" id="u-consentimiento"> <span>Autorizo al Centro Educativo Luna La Rosa a usar estos datos solo para mi inscripción y para coordinar mis clases, según la Ley N.º 29733 de Protección de Datos Personales.</span></label>' +
      '<div id="msg-univ"></div><button class="btn btn-naranja" type="submit" id="btn-univ" style="width:100%;margin-top:12px">Enviar inscripción</button>' +
      "</form></div></section>";
    $("#form-univ").addEventListener("submit", enviarUniversitario);
  };

  function enviarUniversitario(ev) {
    ev.preventDefault();
    var f = ev.target, val = function (id) { return $("#" + id).value.trim(); };
    var d = { nombres: val("u-nombres"), apellidos: val("u-apellidos"), dni: val("u-dni"), celular: val("u-celular"), correo: val("u-correo").toLowerCase(),
      universidad: val("u-universidad"), carrera: val("u-carrera"), semestre: val("u-semestre"), modalidad: val("u-modalidad"), horario: val("u-horario"), comentario: val("u-comentario"),
      cursos: Array.prototype.filter.call(f.querySelectorAll(".u-curso"), function (c) { return c.checked; }).map(function (c) { return c.value; }) };
    var err = {};
    ["nombres", "apellidos", "universidad", "carrera", "semestre", "modalidad", "horario"].forEach(function (k) { if (!d[k]) err["u-" + k] = true; });
    if (!/^\d{8}$/.test(d.dni)) err["u-dni"] = true;
    if (!/^9\d{8}$/.test(d.celular)) err["u-celular"] = true;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.correo)) err["u-correo"] = true;
    if (!d.cursos.length) err["u-cursos"] = true;
    Array.prototype.forEach.call(f.querySelectorAll(".campo"), function (c) { c.classList.remove("invalido"); });
    Object.keys(err).forEach(function (k) { var c = $("#c-" + k); if (c) c.classList.add("invalido"); });
    var msg = $("#msg-univ"), acepta = $("#u-consentimiento").checked;
    if (Object.keys(err).length || !acepta) {
      msg.innerHTML = '<div class="mensaje error">Revisa los campos marcados' + (acepta ? "" : " y acepta el uso de datos") + ".</div>";
      var primero = f.querySelector(".invalido input, .invalido select"); if (primero) primero.focus();
      return;
    }
    var btn = $("#btn-univ"); btn.disabled = true; btn.textContent = "Enviando…"; msg.innerHTML = "";
    api.llamar("inscribirUniversitario", d).then(function (r) {
      if (!r.ok) throw new Error(r.error || "No se pudo enviar la inscripción.");
      var texto = "Hola, me inscribí en el Ciclo Universitario de Luna La Rosa. Soy " + d.nombres + " " + d.apellidos + " (" + d.universidad + ", " + d.carrera +
        "). Cursos: " + d.cursos.join(", ") + ". Modalidad: " + d.modalidad + ". Horario: " + d.horario + ".";
      app.innerHTML = cabezaPagina("¡Inscripción recibida!", "Ciclo Universitario · Centro Educativo Luna La Rosa") +
        '<section class="pagina"><div class="contenedor exito">' +
        "<h2>Gracias, " + esc(d.nombres) + ".</h2>" +
        "<p>Recibimos tu inscripción para: <b>" + esc(d.cursos.join(", ")) + "</b> · " + esc(d.modalidad) + " · " + esc(d.horario) + ".</p>" +
        // Ciclo Universitario («solo acceso»): al confirmar el pago, secretaría le da su código del Área de alumnos
        '<div class="pasos-matricula"><div class="paso hecho"><b>1</b>Inscripción enviada</div>' +
        "<div class=\"paso\"><b>2</b>Coordinamos tu horario por WhatsApp y pagas " + UNIV.precio + " " + UNIV.periodo + "</div>" +
        "<div class=\"paso\"><b>3</b><span>Te enviamos a <strong>" + esc(d.correo) + "</strong> tu código para el Área de alumnos</span></div></div>" +
        "<p>Te escribiremos por WhatsApp al <b>" + esc(d.celular) + "</b>. Cuando confirmemos tu pago, entra al <b>Área de alumnos</b> con tu código y tu <b>DNI</b> como primera contraseña: ahí encontrarás los <b>libros, prácticas y videos</b> de tus cursos.</p>" +
        (MODO_DEMO ? '<div class="mensaje ok">Modo demostración: la inscripción se guardó solo en este navegador.</div>' : "") +
        '<p><a class="btn btn-naranja" href="' + waLink(texto) + '" target="_blank" rel="noopener">Escribirnos ahora por WhatsApp</a> ' +
        '<a class="btn btn-borde-azul" href="#/alumnos">Ir al Área de alumnos</a></p></div></section>';
      window.scrollTo(0, 0);
    }).catch(function (e) {
      msg.innerHTML = '<div class="mensaje error">' + esc(e.message || "Error de conexión.") + "</div>";
      btn.disabled = false; btn.textContent = "Enviar inscripción";
    });
  }

  function validar(d) {
    var errores = {};
    var escolar = d.ciclo === CICLO_ESCOLAR;
    (escolar ? ["nombres", "apellidos", "fechaNacimiento", "distrito", "colegio", "grado", "comoSeEntero"]
      : ["nombres", "apellidos", "fechaNacimiento", "distrito", "colegio", "grado", "area", "universidad", "carrera", "comoSeEntero"]).forEach(function (k) { if (!d[k]) errores[k] = true; });
    if (!/^\d{8}$/.test(d.dni)) errores.dni = true;
    if (!/^9\d{8}$/.test(d.celular)) errores.celular = true;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.correo)) errores.correo = true;
    if (d.correo !== d.correo2) errores.correo2 = true;
    var menor = escolar || (d.fechaNacimiento && edad(d.fechaNacimiento) < 18);
    if (menor && !d.apoderado) errores.apoderado = true;
    if ((menor || d.celApoderado) && !/^9\d{8}$/.test(d.celApoderado)) errores.celApoderado = true;
    if (!archivosMatricula.foto) errores.foto = true;
    if (!archivosMatricula.dniPdf) errores.dniPdf = true;
    if (d.metodoPago !== "Efectivo" && !archivosMatricula.comprobante) errores.comprobante = true;
    return { errores: errores, menor: menor };
  }

  function enviarMatricula(ev) {
    ev.preventDefault();
    var f = ev.target, d = {};
    Array.prototype.forEach.call(f.querySelectorAll("input[name],select[name]"), function (el) { d[el.name] = el.value.trim(); });
    d.correo = d.correo.toLowerCase(); d.correo2 = d.correo2.toLowerCase();
    var v = validar(d), msg = $("#msg-form");
    Array.prototype.forEach.call(f.querySelectorAll(".campo"), function (c) { c.classList.remove("invalido"); });
    Object.keys(v.errores).forEach(function (k) { var c = $("#c-" + k); if (c) c.classList.add("invalido"); });
    var problemas = Object.keys(v.errores).length;
    if (!$("#consentimiento").checked) problemas++;
    if (v.menor && !$("#autorizacion").checked) problemas++;
    if (problemas) {
      msg.innerHTML = '<div class="mensaje error">Revisa los campos marcados' +
        (!$("#consentimiento").checked ? " y acepta el uso de datos" : "") +
        (v.menor && !$("#autorizacion").checked ? " y la autorización del apoderado (el estudiante es menor de edad)" : "") + ".</div>";
      var primero = f.querySelector(".invalido input, .invalido select"); if (primero) primero.focus();
      return;
    }
    delete d.correo2;
    if (d.metodoPago === "Efectivo") d.operacion = "";
    d.foto = archivosMatricula.foto; d.dniPdf = archivosMatricula.dniPdf; d.comprobante = d.metodoPago === "Efectivo" ? "" : archivosMatricula.comprobante;
    var btn = $("#btn-enviar"); btn.disabled = true; btn.textContent = "Enviando… (puede tardar unos segundos)";
    msg.innerHTML = "";
    api.llamar("registrar", d).then(function (r) {
      if (!r.ok) throw new Error(r.error || "No se pudo completar la inscripción.");
      mostrarExito(r);
    }).catch(function (e) {
      msg.innerHTML = '<div class="mensaje error">' + esc(e.message || "Error de conexión. Intenta otra vez.") + "</div>";
      btn.disabled = false; btn.textContent = "Enviar matrícula";
    });
  }

  // Matrícula recibida: queda pendiente hasta que secretaría confirme el pago
  function mostrarExito(r) {
    var efectivo = r.metodoPago === "Efectivo";
    var texto = "Hola, me matriculé en Luna La Rosa. Mi código es " + r.codigo + " (" + r.nombre + "). " +
      (efectivo ? "Voy a pagar " + soles(r.monto) + " en efectivo." : "Ya pagué " + soles(r.monto) + " con " + r.metodoPago + " y subí la captura.");
    app.innerHTML = cabezaPagina("¡Matrícula recibida!", "Ya casi eres parte de la Generación Luna La Rosa.") +
      '<section class="pagina"><div class="contenedor exito">' +
      "<p>Tu código de alumno es:</p><div class=\"codigo-grande\">" + esc(r.codigo) + "</div>" +
      '<div class="pasos-matricula"><div class="paso hecho"><b>1</b>Datos, foto y DNI enviados</div>' +
      '<div class="paso ' + (efectivo ? "" : "hecho") + '"><b>2</b>' + (efectivo ? "Paga " + soles(r.monto) + " en secretaría" : "Pago de " + soles(r.monto) + " enviado") + "</div>" +
      '<div class="paso"><b>3</b>Confirmamos tu pago y te enviamos tu carnet con foto y QR</div></div>' +
      (MODO_DEMO ? '<div class="mensaje ok">Modo demostración: en el sistema real te llegará un correo a ' + esc(r.correo) + ". El pago se confirma desde la app de administrativos.</div>"
        : '<div class="mensaje ok">Te enviamos un correo a <strong>' + esc(r.correo) + "</strong> con tu código. Cuando confirmemos el pago te llegará tu carnet.</div>") +
      "<p>Con tu código entrarás al <b>Área de alumnos</b> cuando tu pago esté confirmado. La primera vez, tu contraseña es tu <b>DNI</b>.</p>" +
      '<p><a class="btn btn-naranja" href="' + waLink(texto) + '" target="_blank" rel="noopener">Avisar por WhatsApp</a></p></div></section>';
    window.scrollTo(0, 0);
  }

  // ----- área de alumnos (código + contraseña; la primera contraseña es el DNI) -----
  var CLAVE_SESION = "llr_sesion";
  function sesionAlumno() { try { return JSON.parse(sessionStorage.getItem(CLAVE_SESION) || "null"); } catch (e) { return null; } }
  function guardarSesion(s) { if (s) sessionStorage.setItem(CLAVE_SESION, JSON.stringify(s)); else sessionStorage.removeItem(CLAVE_SESION); }
  function simulacrosExclusivos() {
    var S = window.LLR_SIMULACRO; if (!S) return [];
    return S.examenes.filter(function (e) { return e.acceso === "alumnos"; }).sort(function (a, b) { return b.anio - a.anio; });
  }
  function msgHtml(tipo, texto) { return '<div class="mensaje ' + tipo + '">' + esc(texto) + "</div>"; }
  function ojo(id) { return '<label class="ver-clave"><input type="checkbox" data-para="' + id + '"> Mostrar contraseña</label>'; }
  function activarOjos() {
    Array.prototype.forEach.call(app.querySelectorAll(".ver-clave input"), function (c) {
      c.addEventListener("change", function () { c.getAttribute("data-para").split(",").forEach(function (id) { $("#" + id).type = c.checked ? "text" : "password"; }); });
    });
  }

  vistas["/alumnos"] = function () {
    var s = sesionAlumno();
    if (!s) return pintarLogin();
    app.innerHTML = cabezaPagina("Área de alumnos", "Tus notas, tu asistencia y tus simulacros exclusivos.") +
      '<section class="pagina"><div class="contenedor" id="panel-alumno"><div class="mensaje ok">Cargando tus datos…</div></div></section>';
    api.llamar("consultar", { codigo: s.codigo, sesion: s.sesion }).then(function (r) {
      if (r.sesionVencida) { guardarSesion(null); return pintarLogin(r.error); }
      if (!r.ok) throw new Error(r.error);
      if (r.debeCambiar) return pintarPrimeraClave(s);
      pintarPanel(r, s);
    }).catch(function (e) { $("#panel-alumno").innerHTML = msgHtml("error", e.message || "Error de conexión."); });
  };

  function pintarLogin(aviso, opc) {
    opc = opc || {};   // opc.destino: ruta a la que ir al entrar; opc.titulo / opc.sub: cabecera de la página
    app.innerHTML = cabezaPagina(opc.titulo || "Área de alumnos", opc.sub || "Solo para alumnos matriculados en Luna La Rosa.") +
      '<section class="pagina"><div class="contenedor alumno-login">' +
      '<form class="formulario" id="form-login" novalidate><h2>Ingresar</h2>' +
      (aviso ? msgHtml("error", aviso) : "") +
      '<div class="campos">' +
      campo("l-codigo", "Código de alumno", input("l-codigo", "text", 'inputmode="numeric" maxlength="10" autocomplete="username" placeholder="2027010000"')) +
      campo("l-clave", "Contraseña", input("l-clave", "password", 'autocomplete="current-password" maxlength="64"')) +
      "</div>" + ojo("l-clave") +
      '<p class="nota-login">¿Es tu primera vez? Tu contraseña es tu <b>DNI</b>. Al entrar te pediremos crear una nueva.</p>' +
      '<div id="msg-login"></div><button class="btn btn-naranja" type="submit" style="width:100%;margin-top:8px">Ingresar</button>' +
      '<p class="nota-login">¿Olvidaste tu contraseña? Escríbenos por <a href="' + waLink("Hola, olvidé mi contraseña del Área de alumnos. Mi código es: ") + '" target="_blank" rel="noopener">WhatsApp</a> y la restablecemos.</p>' +
      (MODO_DEMO ? '<details class="demo-reset"><summary>Modo demostración: restablecer mi contraseña con mi DNI</summary>' +
        '<p class="nota-login">Escribe tu código arriba y tu DNI aquí. Tu contraseña volverá a ser tu DNI.</p>' +
        '<div class="demo-reset-fila">' + input("r-dni", "text", 'inputmode="numeric" maxlength="8" placeholder="DNI"') +
        '<button class="btn btn-azul" type="button" id="btn-reset-demo">Restablecer</button></div><div id="msg-reset"></div></details>' : "") +
      "</form>" +
      '<aside class="alumno-beneficios"><h3>¿Aún no eres alumno?</h3><p>Al matricularte en Luna La Rosa tienes acceso a:</p><ul>' +
      "<li>Simulacros exclusivos tipo admisión, además de los simulacros libres.</li><li>Libros, prácticas y videos de tu ciclo.</li><li>Tus notas y tu asistencia, al día.</li><li>Tu carnet virtual con QR.</li></ul>" +
      '<a class="btn btn-azul" href="#/matricula">Inscripción online</a></aside></div></section>';
    activarOjos();
    if (MODO_DEMO) $("#btn-reset-demo").addEventListener("click", function () {
      var codigo = $("#l-codigo").value.trim(), dni = $("#r-dni").value.trim(), m = $("#msg-reset");
      if (!/^\d{10}$/.test(codigo) || !/^\d{8}$/.test(dni)) { m.innerHTML = msgHtml("error", "Escribe tu código (10 dígitos) arriba y tu DNI (8 dígitos) aquí."); return; }
      demo.restablecerDemo({ codigo: codigo, dni: dni }).then(function (r) {
        m.innerHTML = r.ok ? msgHtml("ok", "Listo: ahora tu contraseña es tu DNI. Ingresa con ella y crea una nueva.") : msgHtml("error", r.error);
        if (r.ok) $("#l-clave").value = "";
      });
    });
    $("#form-login").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var codigo = $("#l-codigo").value.trim(), clave = $("#l-clave").value, msg = $("#msg-login");
      if (!/^\d{10}$/.test(codigo)) { msg.innerHTML = msgHtml("error", "El código de alumno tiene 10 dígitos."); return; }
      if (!clave) { msg.innerHTML = msgHtml("error", "Escribe tu contraseña."); return; }
      msg.innerHTML = msgHtml("ok", "Ingresando…");
      api.llamar("login", { codigo: codigo, clave: clave }).then(function (r) {
        if (!r.ok) throw new Error(r.error);
        var s = { codigo: codigo, sesion: r.sesion, nombre: r.alumno.nombres };
        guardarSesion(s);
        if (r.debeCambiar) pintarPrimeraClave(s, opc.destino); else if (opc.destino) irA(opc.destino); else pintarPanel(r, s);
      }).catch(function (e) { msg.innerHTML = msgHtml("error", e.message || "Error de conexión."); });
    });
  }

  function formClave(conActual) {
    return '<div class="campos">' +
      (conActual ? campo("c-actual", "Contraseña actual", input("c-actual", "password", 'autocomplete="current-password" maxlength="64"')) : "") +
      campo("c-nueva", "Nueva contraseña", input("c-nueva", "password", 'autocomplete="new-password" maxlength="64"'), { ayuda: "Mínimo 6 caracteres. No uses tu DNI." }) +
      campo("c-repite", "Repite la nueva contraseña", input("c-repite", "password", 'autocomplete="new-password" maxlength="64"')) +
      "</div>" + ojo((conActual ? "c-actual," : "") + "c-nueva,c-repite") + '<div id="msg-clave"></div>';
  }
  function enviarClave(s, alTerminar) {
    var nueva = $("#c-nueva").value, actual = $("#c-actual") ? $("#c-actual").value : "", msg = $("#msg-clave");
    if (nueva.length < 6) { msg.innerHTML = msgHtml("error", "La contraseña debe tener al menos 6 caracteres."); return; }
    if (nueva !== $("#c-repite").value) { msg.innerHTML = msgHtml("error", "Las dos contraseñas no coinciden."); return; }
    msg.innerHTML = msgHtml("ok", "Guardando…");
    api.llamar("cambiarClave", { codigo: s.codigo, sesion: s.sesion, actual: actual, nueva: nueva }).then(function (r) {
      if (r.sesionVencida) { guardarSesion(null); return pintarLogin(r.error); }
      if (!r.ok) throw new Error(r.error);
      alTerminar(msg);
    }).catch(function (e) { msg.innerHTML = msgHtml("error", e.message || "Error de conexión."); });
  }

  // ----- Racha: incentivo solo para alumnos (asistencia seguida, simulacros, medallas y ranking) -----
  var MEDALLAS = [
    { id: "a3", ico: "🔥", nombre: "Encendido", texto: "3 días seguidos", ok: function (r) { return r.mejor >= 3; } },
    { id: "a5", ico: "⚡", nombre: "Constante", texto: "5 días seguidos", ok: function (r) { return r.mejor >= 5; } },
    { id: "a10", ico: "🚀", nombre: "Imparable", texto: "10 días seguidos", ok: function (r) { return r.mejor >= 10; } },
    { id: "a20", ico: "🏅", nombre: "Leyenda", texto: "20 días seguidos", ok: function (r) { return r.mejor >= 20; } },
    { id: "a30", ico: "🌕", nombre: "Luna llena", texto: "30 días seguidos", ok: function (r) { return r.mejor >= 30; } },
    { id: "s1", ico: "📝", nombre: "Primer simulacro", texto: "Rinde 1 simulacro", ok: function (r) { return r.simulacros >= 1; } },
    { id: "s5", ico: "📚", nombre: "Practicante", texto: "Rinde 5 simulacros", ok: function (r) { return r.simulacros >= 5; } },
    { id: "s10", ico: "🎯", nombre: "Maratonista", texto: "Rinde 10 simulacros", ok: function (r) { return r.simulacros >= 10; } },
    { id: "top", ico: "🏆", nombre: "Podio", texto: "Top 3 del ranking", ok: function (r) { return r.puesto > 0 && r.puesto <= 3 && r.actual > 0; } }
  ];
  var METAS = [3, 5, 10, 20, 30];
  function seccionRacha(r) {
    var meta = METAS.filter(function (m) { return m > r.actual; })[0];
    var progreso = meta ? Math.round(r.actual / meta * 100) : 100;
    var ganadas = MEDALLAS.filter(function (m) { return m.ok(r); }).length;
    var frase = r.actual === 0 ? "Empieza hoy tu racha: ven a clases y regístrate con tu carnet."
      : r.actual >= 10 ? "¡Estás imparable! No la rompas." : "¡Vas muy bien! Mañana suma un día más.";
    return '<div class="racha">' +
      '<div class="racha-top"><div class="racha-fuego' + (r.actual ? " viva" : "") + '"><span>🔥</span><b>' + r.actual + "</b></div>" +
        '<div class="racha-texto"><h3>' + (r.actual === 1 ? "1 día seguido" : r.actual + " días seguidos") + " asistiendo</h3><p>" + frase + "</p>" +
        '<div class="racha-barra"><i style="width:' + progreso + '%"></i></div>' +
        "<small>" + (meta ? "Te faltan " + (meta - r.actual) + (meta - r.actual === 1 ? " día" : " días") + " para la medalla de " + meta + " días" : "¡Llegaste a la meta máxima!") +
        " · Récord: " + r.mejor + (r.mejor === 1 ? " día" : " días") + "</small></div></div>" +
      '<div class="racha-mini"><div><b>📝 ' + r.semanasSimulacro + "</b>" + (r.semanasSimulacro === 1 ? "semana seguida" : "semanas seguidas") + " con simulacro</div>" +
        "<div><b>" + r.simulacros + "</b>simulacros rendidos</div><div><b>" + ganadas + " / " + MEDALLAS.length + "</b>medallas</div>" +
        "<div><b>" + (r.puesto ? r.puesto + "°" : "—") + "</b>de " + r.total + " en el ranking</div></div>" +
      '<h4>Medallas</h4><div class="medallas">' + MEDALLAS.map(function (m) {
        var si = m.ok(r);
        return '<div class="medalla' + (si ? " ganada" : "") + '" title="' + esc(m.texto) + '"><span>' + (si ? m.ico : "🔒") + "</span><b>" + esc(m.nombre) + "</b><small>" + esc(m.texto) + "</small></div>";
      }).join("") + "</div>" +
      (r.ranking && r.ranking.length ? '<h4>Ranking de rachas</h4><ol class="ranking">' + r.ranking.map(function (x, i) {
        return '<li class="' + (x.yo ? "yo" : "") + '"><span class="pos">' + (["🥇", "🥈", "🥉"][i] || (i + 1) + ".") + "</span><span>" + esc(x.nombre) + (x.yo ? " (tú)" : "") + "</span><b>🔥 " + x.racha + "</b></li>";
      }).join("") + "</ol>" : "") +
      '<p class="racha-nota">La racha cuenta los días de clase seguidos en que registras tu ingreso con el carnet. Si faltas un día de clase, vuelve a empezar. Los simulacros cuentan cuando los rindes con tu sesión iniciada.</p></div>';
  }

  // Calendario de asistencia por mes (como el reporte en PDF): días asistidos en verde
  var MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
  function calendariosAsistencia(asis, inicio) {
    var hoy = fechaLocal(), si = {};
    asis.forEach(function (x) { si[x.fecha] = true; if (x.fecha < inicio) inicio = x.fecha; });
    var fin = asis.reduce(function (m, x) { return x.fecha > m ? x.fecha : m; }, hoy < inicio ? inicio : hoy);
    var f = new Date(+inicio.slice(0, 4), +inicio.slice(5, 7) - 1, 1), ult = new Date(+fin.slice(0, 4), +fin.slice(5, 7) - 1, 1), html = "";
    while (f <= ult) {
      var y = f.getFullYear(), m = f.getMonth(), dias = new Date(y, m + 1, 0).getDate(), celdas = "";
      for (var v = 0; v < f.getDay(); v++) celdas += '<span class="vacio"></span>';
      for (var d = 1; d <= dias; d++) {
        var iso = y + "-" + dos(m + 1) + "-" + dos(d);
        celdas += '<span class="' + (si[iso] ? "asistio" : (iso < inicio || iso > hoy) ? "fuera" : "") + '">' + d + "</span>";
      }
      html += '<div class="cal"><h4>' + MESES[m] + " de " + y + '</h4><div class="cal-grid">' +
        ["D", "L", "M", "X", "J", "V", "S"].map(function (x) { return '<b class="dn">' + x + "</b>"; }).join("") + celdas + "</div></div>";
      f.setMonth(m + 1);
    }
    return '<div class="calendarios">' + html + "</div>";
  }

  function tarjetasExclusivos(exs) {
    return exs.length ? '<div class="exclusivos">' + exs.map(function (e) {
      return '<div class="exclusivo"><span class="exclusivo-tag">Exclusivo</span><b>' + esc(e.nombre) + "</b><small>" + e.preguntas.length + " preguntas · " + e.minutos + " minutos</small>" +
        '<a class="btn btn-naranja" href="#/simulacro?examen=' + encodeURIComponent(e.id) + '">Rendir simulacro</a></div>';
    }).join("") + "</div>"
      : '<p class="exclusivos-vacio">Muy pronto publicaremos aquí simulacros exclusivos para alumnos. Mientras tanto, practica con los <a href="#/simulacro">simulacros libres</a>.</p>';
  }

  // ----- pestaña «Simulacros exclusivos para alumnos» -----
  // Cada simulacro exclusivo lleva "universidad": "UNAP" o "UNSA" en su .json. «Otros» aún no tiene simulacros (etiqueta «Pronto»).
  var EXCL_TABS = [
    { id: "unap", sigla: "UNAP", nombre: "Universidad Nacional del Altiplano · Puno" },
    { id: "unsa", sigla: "UNSA", nombre: "Universidad Nacional de San Agustín · Arequipa" },
    { id: "otros", sigla: "Otros", nombre: "Otras universidades", pronto: true }
  ];
  function pintarExclusivosDe(id) {
    var t = EXCL_TABS.filter(function (x) { return x.id === id; })[0] || EXCL_TABS[0];
    Array.prototype.forEach.call(app.querySelectorAll(".excl-tabs .uni-tab"), function (b) {
      var on = b.getAttribute("data-u") === t.id; b.classList.toggle("activa", on); b.setAttribute("aria-selected", on);
    });
    var exs = simulacrosExclusivos().filter(function (e) { return String(e.universidad || "").toUpperCase() === t.sigla.toUpperCase(); });
    $("#excl-contenido").innerHTML = '<h3 style="margin:18px 0 6px">' + esc(t.nombre) + "</h3>" +
      (t.pronto ? '<p class="exclusivos-vacio"><b>Muy pronto.</b> Estamos preparando simulacros exclusivos de otras universidades (UNMSM, UNI, UNAJ y más). Mientras tanto, practica con los de la UNAP y la UNSA.</p>'
        : exs.length ? tarjetasExclusivos(exs)
        : '<p class="exclusivos-vacio">Muy pronto publicaremos aquí simulacros exclusivos de la ' + esc(t.sigla) + '. Mientras tanto, practica con los <a href="#/simulacro">simulacros libres</a>.</p>');
  }

  vistas["/exclusivos"] = function () {
    var s = sesionAlumno();
    if (!s) return pintarLogin(null, { destino: "#/exclusivos", titulo: "Simulacros exclusivos para alumnos",
      sub: "Ingresa con tu código y tu contraseña para ver los simulacros que preparamos solo para ti." });
    app.innerHTML = cabezaPagina("Simulacros exclusivos para alumnos", "Hola, " + esc(s.nombre || "alumno") + ". Estos simulacros tipo admisión son solo para alumnos de Luna La Rosa.") +
      '<section class="pagina"><div class="contenedor">' +
      '<div class="panel-cab" style="margin-bottom:8px"><p style="margin:0;color:var(--gris)">Elige un simulacro, luego tu carrera, y empieza cuando estés listo.</p>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn btn-borde-azul" href="#/alumnos">Mi Área de alumnos</a><button class="btn btn-borde-azul" id="btn-salir-ex" type="button">Cerrar sesión</button></div></div>' +
      '<div class="uni-tabs excl-tabs" role="tablist">' + EXCL_TABS.map(function (t) {
        return '<button class="uni-tab" type="button" role="tab" data-u="' + t.id + '">' + esc(t.sigla) + (t.pronto ? ' <span class="tag-pronto">Pronto</span>' : "") + "</button>";
      }).join("") + "</div>" +
      '<div id="excl-contenido"></div>' +
      '<p style="margin-top:14px"><a href="#/simulacro">Ver también los simulacros libres →</a></p></div></section>';
    $("#btn-salir-ex").addEventListener("click", function () { guardarSesion(null); vistas["/exclusivos"](); window.scrollTo(0, 0); });
    Array.prototype.forEach.call(app.querySelectorAll(".excl-tabs .uni-tab"), function (b) {
      b.addEventListener("click", function () { pintarExclusivosDe(b.getAttribute("data-u")); });
    });
    var m = location.hash.match(/[?&]u=(\w+)/);
    pintarExclusivosDe(m ? m[1] : "unap");
  };

  // Va a una ruta aunque ya sea la actual (asignar el mismo hash no dispara hashchange)
  function irA(ruta) { if (location.hash === ruta) enrutar(); else location.hash = ruta; }

  function pintarPrimeraClave(s, destino) {
    app.innerHTML = cabezaPagina("Área de alumnos", "Bienvenido, " + esc(s.nombre || "") + ".") +
      '<section class="pagina"><div class="contenedor"><form class="formulario" id="form-primera" novalidate style="max-width:560px">' +
      "<h2>Crea tu contraseña</h2><p>Por seguridad, la primera vez debes cambiar tu DNI por una contraseña propia. La usarás cada vez que ingreses.</p>" +
      formClave(false) + '<button class="btn btn-naranja" type="submit" style="width:100%;margin-top:8px">Guardar y entrar</button></form></div></section>';
    activarOjos();
    $("#form-primera").addEventListener("submit", function (ev) {
      ev.preventDefault();
      enviarClave(s, function () { if (destino) irA(destino); else vistas["/alumnos"](); });
    });
  }

  // Materiales del ciclo (links que la academia sube desde la app de administrativos), agrupados por curso
  var ICONO_MATERIAL = { Libro: "📘", PDF: "📄", Video: "🎬", "Práctica": "✏️", Otro: "🔗" };
  function seccionMateriales(lista, ciclo) {
    lista = lista.filter(function (m) { return /^https?:\/\//i.test(m.enlace || ""); });
    var cab = '<h3 class="mat-titulo">📚 Materiales · ' + esc(grupoCiclo(ciclo)) + "</h3>";
    if (!lista.length) return cab + '<p class="mat-vacio">Aún no hay materiales para tu ciclo. Aquí aparecerán los libros, prácticas y videos que suba la academia.</p>';
    var orden = [], porCurso = {};
    lista.forEach(function (m) { var c = m.curso || "General"; if (!porCurso[c]) { porCurso[c] = []; orden.push(c); } porCurso[c].push(m); });
    return cab + '<div class="materiales">' + orden.map(function (c) {
      return '<div class="mat-curso"><h4>' + esc(c) + " <small>" + porCurso[c].length + "</small></h4><ul>" + porCurso[c].map(function (m) {
        return '<li><a href="' + esc(m.enlace) + '" target="_blank" rel="noopener noreferrer"><span class="mat-ic" aria-hidden="true">' + (ICONO_MATERIAL[m.tipo] || "🔗") + "</span>" +
          "<span><b>" + esc(m.titulo) + "</b><small>" + esc(m.tipo || "Enlace") + (m.fecha ? " · " + esc(String(m.fecha).split("-").reverse().join("/")) : "") + "</small></span></a></li>";
      }).join("") + "</ul></div>";
    }).join("") + "</div>";
  }

  function pintarPanel(r, s) {
    var a = r.alumno, asis = r.asistencias || [], notas = r.notas || [];
    var pct = r.diasClase ? Math.round(asis.length / r.diasClase * 100) : null;
    // Puntaje sobre su máximo (las notas antiguas sin «sobre» son de 0 a 20). Promedio: «45.5 / 60» si todas tienen el mismo máximo; si no, en %.
    notas.forEach(function (n) { n.nota = Number(String(n.nota).replace(",", ".")) || 0; n.sobre = Number(n.sobre) || 20; });
    var prom = null;
    if (notas.length) {
      var pctProm = notas.reduce(function (t, n) { return t + n.nota / n.sobre; }, 0) / notas.length;
      prom = notas.every(function (n) { return n.sobre === notas[0].sobre; }) ? (Math.round(pctProm * notas[0].sobre * 10) / 10) + " / " + notas[0].sobre : Math.round(pctProm * 100) + " %";
    }
    var exs = simulacrosExclusivos(), ciclo = a.ciclo || C.CICLO, univ = ciclo === CICLO_UNIV;
    app.innerHTML = cabezaPagina("Área de alumnos", "Hola, " + esc(a.nombres) + ". Este espacio es solo para ti.") +
      '<section class="pagina"><div class="contenedor panel-alumno">' +
      '<div class="panel-cab"><div><h2>' + esc(a.nombres + " " + a.apellidos) + '</h2><p style="color:var(--gris);margin:0">' + esc(["Código " + a.codigo, ciclo === CICLO_ESCOLAR ? a.grado : univ ? a.carrera : a.area, ciclo].filter(Boolean).join(" · ")) + "</p>" +
      (a.vence && !univ ? '<span class="vence-carnet' + (fechaLocal() > a.vence ? " vencido" : "") + '">Carnet ' + (fechaLocal() > a.vence ? "vencido el " : "vigente hasta el ") + esc(a.vence.split("-").reverse().join("/")) + "</span>" : "") + "</div>" +
      '<button class="btn btn-borde-azul" id="btn-salir" type="button">Cerrar sesión</button></div>' +
      // Ciclo Universitario: solo materiales y notas (no tiene carnet, asistencia ni simulacros de admisión)
      (univ ? seccionMateriales(r.materiales || [], ciclo) :
        (r.racha ? seccionRacha(r.racha) : "") +
        '<div class="resumen"><div><strong>' + asis.length + "</strong>días asistidos</div><div><strong>" + (pct == null ? "—" : pct + " %") + "</strong>asistencia</div><div><strong>" + (prom || "—") + "</strong>promedio</div></div>" +
        seccionMateriales(r.materiales || [], ciclo) +
        '<h3>Simulacros exclusivos para alumnos</h3>' + tarjetasExclusivos(exs) +
        '<p style="margin-top:10px"><a href="#/exclusivos">Ir a la pestaña de simulacros exclusivos →</a></p>') +
      "<h3>Notas</h3>" + (notas.length ? '<table class="tabla"><thead><tr><th>Fecha</th><th>Evaluación</th><th>Curso</th><th>Puntaje</th></tr></thead><tbody>' +
        notas.map(function (n) { return "<tr><td>" + esc(String(n.fecha).split("-").reverse().join("/")) + "</td><td>" + esc(n.evaluacion) + "</td><td>" + esc(n.curso) + "</td><td><strong>" + esc(Math.round(n.nota * 10) / 10) + "</strong> / " + esc(n.sobre) + "</td></tr>"; }).join("") + "</tbody></table>"
        : "<p>Aún no hay notas registradas.</p>") +
      (univ ? "" : '<h3 style="margin-top:28px">Asistencia</h3>' + calendariosAsistencia(asis, r.inicioCiclo || C.INICIO_CICLO) +
        '<p style="font-size:.85rem;color:var(--gris)"><span class="punto-verde"></span> Asistió · los días en blanco no asistió o no hubo clases.</p>') +
      '<div class="panel-extras"><details class="panel-clave"><summary>Cambiar mi contraseña</summary><form id="form-clave" novalidate>' + formClave(true) +
      '<button class="btn btn-azul" type="submit">Guardar contraseña</button></form></details>' +
      (univ ? "" : '<p><button class="btn btn-azul" id="btn-reenviar" type="button">Reenviar mi carnet al correo</button> <span id="msg-reenviar"></span></p>') + "</div>" +
      "</div></section>";
    activarOjos();
    $("#btn-salir").addEventListener("click", function () { guardarSesion(null); pintarLogin(); window.scrollTo(0, 0); });
    $("#form-clave").addEventListener("submit", function (ev) {
      ev.preventDefault();
      enviarClave(s, function (msg) { msg.innerHTML = msgHtml("ok", "Listo, tu contraseña se cambió."); $("#form-clave").reset(); });
    });
    if ($("#btn-reenviar")) $("#btn-reenviar").addEventListener("click", function () {
      var b = this; b.disabled = true;
      api.llamar("reenviarCarnet", { codigo: s.codigo, sesion: s.sesion }).then(function (x) {
        $("#msg-reenviar").textContent = x.ok ? (x.mensaje || "Listo, revisa tu correo.") : (x.error || "No se pudo enviar.");
      }).catch(function () { $("#msg-reenviar").textContent = "Error de conexión."; }).then(function () { b.disabled = false; });
    });
  }

  // ----- escáner de ingreso (personal) -----
  var lector = null;
  function cargarScript(src, global) {
    return new Promise(function (ok, mal) {
      if (window[global]) return ok();
      var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = mal; document.head.appendChild(s);
    });
  }

  // Registro de ingresos guardado en este celular (para el Excel). Google Sheets sigue siendo el registro oficial.
  var CLAVE_INGRESOS = "llr_ingresos";
  function leerIngresos() {
    try { return JSON.parse(localStorage.getItem(CLAVE_INGRESOS) || "[]"); } catch (e) { return []; }
  }
  function guardarIngreso(x) {
    var l = leerIngresos(); l.push(x);
    localStorage.setItem(CLAVE_INGRESOS, JSON.stringify(l));
  }
  function esIngresoValido(x) { return x.resultado.indexOf("Rechazado") !== 0 && x.resultado.indexOf("Error") !== 0; }

  function pintarIngresos() {
    var caja = $("#tabla-ingresos"); if (!caja) return;
    var hoy = fechaLocal();
    var lista = leerIngresos().filter(function (x) { return x.fecha === hoy; }).reverse();
    var unicos = {};
    lista.forEach(function (x) { if (esIngresoValido(x)) unicos[x.codigo] = true; });
    $("#ing-total").textContent = Object.keys(unicos).length + " alumnos";
    caja.innerHTML = lista.length
      ? '<table class="tabla tabla-ingresos"><thead><tr><th>Hora</th><th>Código</th><th>Alumno</th><th>Resultado</th></tr></thead><tbody>' +
        lista.map(function (x) {
          return '<tr class="' + (esIngresoValido(x) ? "" : "fila-error") + '"><td>' + esc(x.hora.slice(0, 5)) + "</td><td>" + esc(x.codigo) + "</td><td>" + esc(x.alumno || "—") + "</td><td>" + esc(x.resultado) + "</td></tr>";
        }).join("") + "</tbody></table>"
      : '<p class="sin-ingresos">Todavía no hay ingresos registrados hoy en este celular.</p>';
  }

  function descargarExcel(soloHoy) {
    var hoy = fechaLocal();
    var lista = leerIngresos().filter(function (x) { return !soloHoy || x.fecha === hoy; });
    if (!lista.length) { alert(soloHoy ? "Hoy todavía no hay ingresos registrados en este celular." : "Este celular todavía no tiene ingresos registrados."); return; }
    cargarScript("https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js", "XLSX").then(function () {
      var X = window.XLSX;
      var filas = lista.map(function (x) {
        return { "Fecha": x.fecha, "Hora": x.hora, "Código": x.codigo, "Alumno": x.alumno || "", "Registro": x.tipo, "Resultado": x.resultado };
      });
      var hoja = X.utils.json_to_sheet(filas, { header: ["Fecha", "Hora", "Código", "Alumno", "Registro", "Resultado"] });
      hoja["!cols"] = [{ wch: 12 }, { wch: 10 }, { wch: 13 }, { wch: 34 }, { wch: 10 }, { wch: 40 }];

      // Resumen: días con ingreso por alumno
      var porAlumno = {};
      lista.forEach(function (x) {
        if (!esIngresoValido(x)) return;
        var p = porAlumno[x.codigo] || (porAlumno[x.codigo] = { alumno: x.alumno || "", dias: {} });
        if (x.alumno) p.alumno = x.alumno;
        p.dias[x.fecha] = true;
      });
      var resumen = Object.keys(porAlumno).sort().map(function (c) {
        return { "Código": c, "Alumno": porAlumno[c].alumno, "Días con ingreso": Object.keys(porAlumno[c].dias).length };
      });
      var hoja2 = X.utils.json_to_sheet(resumen, { header: ["Código", "Alumno", "Días con ingreso"] });
      hoja2["!cols"] = [{ wch: 13 }, { wch: 34 }, { wch: 16 }];

      var libro = X.utils.book_new();
      X.utils.book_append_sheet(libro, hoja, "Ingresos");
      X.utils.book_append_sheet(libro, hoja2, "Resumen por alumno");
      X.writeFile(libro, "asistencia-luna-la-rosa-" + (soloHoy ? hoy : "completo-al-" + hoy) + ".xlsx");
    }).catch(function () { alert("No se pudo preparar el Excel. Revisa tu conexión a internet e inténtalo otra vez."); });
  }
  // ----- Marcación docente: el profesor escanea el QR de la academia con su celular -----
  // Enlace personal (una sola vez): #/docente?p=P001&t=<clave>  → queda guardado en este celular.
  // QR de la academia: #/docente?s=<clave del local>            → permite marcar entrada y salida.
  var CLAVE_DOCENTE = "llr_docente", CLAVE_QR_LOCAL = "llr_qr_docente";
  vistas["/docente"] = function () {
    var q = {}; (location.hash.split("?")[1] || "").split("&").forEach(function (kv) { var p = kv.split("="); if (p[0]) q[p[0]] = decodeURIComponent(p[1] || ""); });
    if (q.p && q.t) localStorage.setItem(CLAVE_DOCENTE, JSON.stringify({ p: q.p, t: q.t }));
    if (q.s) sessionStorage.setItem(CLAVE_QR_LOCAL, JSON.stringify({ s: q.s, ts: Date.now() }));
    if (q.p || q.t || q.s) history.replaceState(null, "", "#/docente");   // no dejar las claves en la barra de direcciones
    var yo = null, local = null;
    try { yo = JSON.parse(localStorage.getItem(CLAVE_DOCENTE) || "null"); } catch (e) { /* nada */ }
    try { local = JSON.parse(sessionStorage.getItem(CLAVE_QR_LOCAL) || "null"); } catch (e) { /* nada */ }
    if (local && Date.now() - local.ts > 30 * 60000) { sessionStorage.removeItem(CLAVE_QR_LOCAL); local = null; }   // el QR vale 30 min
    app.innerHTML = cabezaPagina("Marcación docente", "Registra tu entrada y salida de cada clase.") + '<section class="pagina"><div class="contenedor docente" id="docente"><p>Cargando…</p></div></section>';
    var caja = $("#docente");
    if (!yo) {
      caja.innerHTML = '<div class="mensaje error">Este celular aún no está registrado como profesor.</div><p>Pide a secretaría tu <b>enlace de profesor</b> por WhatsApp y ábrelo una vez en este celular. Después solo tendrás que escanear el QR de la academia.</p>';
      return;
    }
    var llamar = function (op, extra) { return api.llamar("docente", Object.assign({ op: op, p: yo.p, t: yo.t, s: local ? local.s : "" }, extra || {})); };
    var pintar = function (r, aviso) {
      if (!r.ok) {
        if (r.sinEnlace) localStorage.removeItem(CLAVE_DOCENTE);
        caja.innerHTML = '<div class="mensaje error">' + esc(r.error) + "</div>" + (aviso ? "" : '<p><button class="btn btn-azul" type="button" id="d-reint">Volver a intentar</button></p>');
        if ($("#d-reint")) $("#d-reint").addEventListener("click", function () { vistas["/docente"](); });
        return;
      }
      var ciclo0 = localStorage.getItem("llr_docente_ciclo") || "Ciclo Preuniversitario";
      var eleccion = '<div class="campo"><label>Curso que vas a dictar</label><div class="chips-curso">' + (r.cursos.length ? r.cursos.map(function (c, i) {
          return '<label class="chip-curso"><input type="radio" name="d-curso" value="' + esc(c) + '"' + (r.cursos.length === 1 && i === 0 ? " checked" : "") + "><span>" + esc(c) + "</span></label>"; }).join("")
          : '<input id="d-curso-txt" maxlength="60" placeholder="Escribe el curso">') + "</div></div>" +
        '<div class="campo"><label for="d-ciclo">Ciclo</label><select id="d-ciclo">' + ["Ciclo Preuniversitario", "Ciclo Escolar", "Ciclo Universitario"].map(function (c) {
          return "<option" + (c === ciclo0 ? " selected" : "") + ">" + c + "</option>"; }).join("") + "</select></div>";
      caja.innerHTML = (aviso ? '<div class="mensaje ok">' + esc(aviso) + "</div>" : "") +
        '<div class="docente-cab"><div><small>Profesor</small><b>' + esc(r.nombre) + '</b></div><div class="reloj"><small>Hora</small><b>' + esc(r.hora) + "</b></div></div>" +
        (!r.enLocal ? '<div class="mensaje aviso-local">📷 Para marcar, <b>escanea el QR de la academia</b> con la cámara de este celular.</div>' : "") +
        (r.abierta
          ? '<div class="clase-abierta"><span class="punto-vivo"></span><div><small>Dictando desde las ' + esc(r.abierta.entrada) + "</small><b>" + esc(r.abierta.curso) + "</b><small>" + esc(r.abierta.ciclo) + "</small></div></div>" +
            (r.enLocal ? '<button class="btn btn-naranja btn-grande" type="button" id="d-salida">⏹ Marcar salida</button>' +
              '<details class="cambiar-curso"><summary>¿Pasas a dictar otro curso?</summary>' + eleccion + '<button class="btn btn-azul" type="button" id="d-cambiar">Cambiar de curso (marca salida y nueva entrada)</button></details>' : "")
          : (r.enLocal ? eleccion + '<button class="btn btn-naranja btn-grande" type="button" id="d-entrada">▶ Marcar entrada</button>' : "")) +
        '<div id="d-msg"></div><h3>Hoy</h3>' + (r.hoy.length ? '<table class="tabla"><thead><tr><th>Curso</th><th>Entrada</th><th>Salida</th><th>Horas</th></tr></thead><tbody>' + r.hoy.map(function (m) {
          return "<tr><td>" + esc(m.curso) + "<small class=\"d-ciclo\">" + esc(m.ciclo) + "</small>" + (m.nota ? '<small class="d-nota">' + esc(m.nota) + "</small>" : "") + "</td><td>" + esc(m.entrada) + "</td><td>" + esc(m.salida || "—") + "</td><td>" + (m.estado === "Cerrada" ? esc(m.horas) : esc(m.estado)) + "</td></tr>";
        }).join("") + "</tbody></table>" : "<p>Aún no hay marcaciones hoy.</p>") +
        '<p class="d-reglas">Preuniversitario y Escolar: cuentan las horas entre 7:50 y 13:00 (máximo 4 h 40 min) y entre 15:00 y 17:45 (máximo 2 h 30 min).</p>';
      var elegido = function () {
        var rb = caja.querySelector('input[name="d-curso"]:checked'), tx = $("#d-curso-txt");
        return { curso: rb ? rb.value : tx ? tx.value.trim() : "", ciclo: $("#d-ciclo") ? $("#d-ciclo").value : "" };
      };
      var accion = function (op, boton) {
        var extra = {};
        if (op !== "salida") {
          extra = elegido();
          if (!extra.curso) { $("#d-msg").innerHTML = '<div class="mensaje error">Elige el curso.</div>'; return; }
          localStorage.setItem("llr_docente_ciclo", extra.ciclo);
        }
        boton.disabled = true; boton.textContent = "Registrando…";
        llamar(op, extra).then(function (x) { if (x.ok) pintar(x, x.mensaje); else { $("#d-msg").innerHTML = '<div class="mensaje error">' + esc(x.error) + "</div>"; boton.disabled = false; boton.textContent = "Intentar de nuevo"; } })
          .catch(function () { $("#d-msg").innerHTML = '<div class="mensaje error">Sin conexión. Intenta otra vez.</div>'; boton.disabled = false; boton.textContent = "Intentar de nuevo"; });
      };
      if ($("#d-entrada")) $("#d-entrada").addEventListener("click", function () { accion("entrada", this); });
      if ($("#d-salida")) $("#d-salida").addEventListener("click", function () { if (confirm("¿Marcar tu salida de " + r.abierta.curso + " ahora?")) accion("salida", this); });
      if ($("#d-cambiar")) $("#d-cambiar").addEventListener("click", function () { accion("cambiar", this); });
    };
    llamar("estado").then(function (r) { pintar(r); }).catch(function () { pintar({ ok: false, error: "Sin conexión. Revisa tu internet." }); });
  };

  vistas["/escaner"] = function (aviso) {
    var pin = sessionStorage.getItem("morley_pin") || "";
    app.innerHTML = cabezaPagina("Control de ingreso", "Solo para el personal. Escanea el QR del carnet para registrar la asistencia.") +
      '<section class="pagina"><div class="contenedor escaner">' +
      '<form class="formulario" id="form-pin" style="' + (pin ? "display:none" : "") + '">' +
      (typeof aviso === "string" ? '<div class="mensaje error">' + esc(aviso) + "</div>" : "") +
      '<div class="campo"><label for="pin">PIN del escáner</label><input id="pin" type="password" inputmode="numeric"></div>' +
      '<button class="btn btn-naranja" style="width:100%;margin-top:14px">Entrar</button></form>' +
      '<div id="zona-escaner" style="' + (pin ? "" : "display:none") + '"><div id="lector"></div><div id="resultado-escaneo"></div>' +
      '<form id="form-manual" class="formulario" style="margin-top:20px;padding:20px"><div class="campo"><label for="manual">¿Sin cámara? Escribe el código del alumno</label><input id="manual" inputmode="numeric" maxlength="10"></div>' +
      '<button class="btn btn-azul" style="width:100%;margin-top:12px">Registrar ingreso</button></form>' +
      '<div class="ingresos"><div class="ingresos-cab"><h3>Ingresos de hoy</h3><span id="ing-total" class="ing-total"></span></div>' +
      '<div class="ingresos-acciones"><button class="btn btn-naranja" id="xls-hoy" type="button">Descargar Excel de hoy</button>' +
      '<button class="btn btn-azul" id="xls-todo" type="button">Excel de todos los días</button></div>' +
      '<div id="tabla-ingresos"></div>' +
      '<p class="nota-ingresos">Esta lista y el Excel se guardan en este celular. ' + (MODO_DEMO ? "Sin el sistema de Google configurado, los carnets se aceptan sin verificar." : "El registro oficial queda en la hoja «Asistencia» de Google Sheets.") +
      ' <button class="enlace" id="borrar-ingresos" type="button">Borrar los registros de este celular</button></p></div>' +
      '<p style="text-align:center"><button class="btn btn-borde" style="color:var(--azul);box-shadow:inset 0 0 0 2px var(--azul)" id="salir">Cerrar sesión</button></p></div></div></section>';
    $("#form-pin").addEventListener("submit", function (e) {
      e.preventDefault(); sessionStorage.setItem("morley_pin", $("#pin").value.trim()); vistas["/escaner"]();
    });
    $("#salir").addEventListener("click", function () { sessionStorage.removeItem("morley_pin"); detenerLector(); vistas["/escaner"](); });
    $("#form-manual").addEventListener("submit", function (e) {
      e.preventDefault(); var c = $("#manual").value.trim(); if (!/^\d{10}$/.test(c)) return mostrarEscaneo({ ok: false, error: "El código tiene 10 dígitos." });
      registrarIngreso({ codigo: c, manual: true }); $("#manual").value = "";
    });
    $("#xls-hoy").addEventListener("click", function () { descargarExcel(true); });
    $("#xls-todo").addEventListener("click", function () { descargarExcel(false); });
    $("#borrar-ingresos").addEventListener("click", function () {
      if (!confirm("¿Borrar todos los ingresos guardados en este celular? Descarga antes el Excel si lo necesitas. Esto no borra nada de Google Sheets.")) return;
      localStorage.removeItem(CLAVE_INGRESOS); pintarIngresos();
    });
    pintarIngresos();
    if (pin) iniciarLector();
  };
  function mostrarEscaneo(r) {
    var z = $("#resultado-escaneo"); if (!z) return;
    z.className = "resultado-escaneo " + (r.ok ? "ok" : "error");
    z.innerHTML = r.ok ? "<strong>" + esc(r.nombre || "Alumno no registrado en este celular") + "</strong>" + esc(r.codigo) + " · " +
        (r.repetido ? "Ya registró su ingreso hoy" : r.sinVerificar ? "Ingreso registrado (sin verificar)" : "Ingreso registrado ✔")
      : "<strong>Acceso no válido</strong>" + esc(r.error || "");
    if (navigator.vibrate) navigator.vibrate(r.ok ? 120 : [80, 60, 80]);
  }
  function anotarIngreso(datos, resultado, nombre, codigo) {
    var ahora = new Date();
    guardarIngreso({ fecha: fechaLocal(ahora), hora: horaLocal(ahora), codigo: codigo || datos.codigo, alumno: nombre || "",
      tipo: datos.manual ? "Manual" : "QR", resultado: resultado });
    pintarIngresos();
  }
  function registrarIngreso(datos) {
    datos.pin = sessionStorage.getItem("morley_pin") || "";
    return api.llamar("asistencia", datos).then(function (r) {
      // PIN equivocado: se apaga la cámara y se vuelve a pedir el PIN (si no, seguiría escaneando sin registrar nada)
      if (r.error === "PIN incorrecto") {
        sessionStorage.removeItem("morley_pin"); detenerLector();
        vistas["/escaner"]("El PIN no es correcto. Escribe el PIN del escáner (el que se puso en la hoja con «Luna La Rosa → Cambiar PIN del escáner»).");
        return;
      }
      mostrarEscaneo(r);
      anotarIngreso(datos, r.ok ? (r.repetido ? "Ya había ingresado hoy" : r.sinVerificar ? "Ingreso registrado (sin verificar)" : "Ingreso registrado")
        : "Rechazado: " + (r.error || ""), r.nombre, r.codigo);
    }).catch(function () {
      mostrarEscaneo({ ok: false, error: "Error de conexión. Quedó anotado solo en este celular." });
      anotarIngreso(datos, "Error de conexión: no se guardó en Google");
    });
  }
  function iniciarLector() {
    cargarScript("https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js", "Html5Qrcode").then(function () {
      if (!$("#lector")) return;
      lector = new window.Html5Qrcode("lector");
      var ocupado = false;
      lector.start({ facingMode: "environment" }, { fps: 10, qrbox: 230 }, function (texto) {
        if (ocupado) return; ocupado = true;
        var p = texto.split("|");
        var prom = (p.length === 3 && p[0] === "LLR") ? registrarIngreso({ codigo: p[1], token: p[2] })
          : Promise.resolve(mostrarEscaneo({ ok: false, error: "Este QR no es un carnet Luna La Rosa." }));
        prom.then(function () { setTimeout(function () { ocupado = false; }, 2500); });
      }).catch(function () {
        mostrarEscaneo({ ok: false, error: "No se pudo abrir la cámara. Da permiso al navegador o usa el código manual." });
      });
    }).catch(function () { mostrarEscaneo({ ok: false, error: "No se pudo cargar el lector. Revisa tu conexión." }); });
  }
  function detenerLector() { if (lector) { try { lector.stop(); } catch (e) { /* ya detenido */ } lector = null; } }

  // ---------- enrutador ----------
  function enrutar() {
    detenerLector();
    var ruta = (location.hash.replace(/^#/, "") || "/").split("?")[0];
    (vistas[ruta] || vistas["/"])();
    Array.prototype.forEach.call(document.querySelectorAll(".nav a"), function (a) { a.classList.toggle("activo", a.getAttribute("data-ruta") === ruta); });
    $("#nav").classList.remove("abierto"); $("#menu-btn").setAttribute("aria-expanded", "false");
    $("#wa-flotante").style.display = (ruta === "/escaner" || ruta === "/simulacro" || ruta === "/docente") ? "none" : "";
    window.scrollTo(0, 0);
  }

  // ---------- arranque ----------
  $("#menu-btn").addEventListener("click", function () {
    var n = $("#nav"); n.classList.toggle("abierto"); this.setAttribute("aria-expanded", n.classList.contains("abierto"));
  });
  $("#aviso-demo").hidden = !MODO_DEMO;
  $("#top-ciclo").textContent = C.CICLO + " · Inscripciones abiertas";
  $("#top-tel").textContent = "📞 " + C.TELEFONO; $("#top-tel").href = "tel:+51" + String(C.TELEFONO).replace(/\D/g, "");
  // Redes sociales: solo se muestran las que tienen enlace en config.js
  [["#top-fb", C.FACEBOOK], ["#top-tt", C.TIKTOK], ["#top-ig", C.INSTAGRAM]].forEach(function (r) {
    if (r[1]) $(r[0]).href = r[1]; else $(r[0]).hidden = true;
  });
  $("#pie-dir").textContent = C.DIRECCION; $("#pie-tel").textContent = "Celular: " + C.TELEFONO; $("#pie-correo").textContent = C.CORREO;
  $("#anio").textContent = new Date().getFullYear();
  $("#wa-flotante").href = waLink();
  // Módulos extra (por ejemplo, js/simulacro.js) registran sus propias páginas aquí
  (window.LLR_PLUGINS || []).forEach(function (p) { p({ vistas: vistas, esc: esc, cabezaPagina: cabezaPagina, waLink: waLink, app: app, C: C, api: api }); });
  window.addEventListener("hashchange", enrutar);
  enrutar();
})();
