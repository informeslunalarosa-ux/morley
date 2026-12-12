/* =============================================================
   Simulacro virtual de admisión — Luna La Rosa
   Ruta: #/simulacro. Exámenes, carreras y preguntas: js/simulacro-preguntas.js
   Flujo: elegir examen + carrera → todas las preguntas en una página
          con cronómetro → "Calificar examen" → nota y revisión.
   ============================================================= */
(function () {
  "use strict";
  var LETRAS = ["A", "B", "C", "D", "E"];
  var CLAVE = "llr_simulacro_resultados";

  window.LLR_PLUGINS = window.LLR_PLUGINS || [];
  window.LLR_PLUGINS.push(function (ctx) {
    var S = window.LLR_SIMULACRO, esc = ctx.esc, app = ctx.app;
    var est = null, reloj = null;

    function detener() { if (reloj) { clearInterval(reloj); reloj = null; } window.onbeforeunload = null; }
    window.addEventListener("hashchange", function () { if (location.hash.indexOf("#/simulacro") !== 0) { detener(); est = null; } });

    // "B" o 1 → 1
    function indiceCorrecta(c) { return typeof c === "number" ? c : LETRAS.indexOf(String(c).trim().toUpperCase()); }
    // Simulacros con acceso: "alumnos" solo aparecen con la sesión del Área de alumnos iniciada
    function sesion() { try { return JSON.parse(sessionStorage.getItem("llr_sesion") || "null"); } catch (e) { return null; } }
    function esExclusivo(e) { return e.acceso === "alumnos"; }
    function examenes() {
      var conSesion = !!sesion();
      return S.examenes.filter(function (e) { return conSesion || !esExclusivo(e); })
        .sort(function (a, b) { return (esExclusivo(b) - esExclusivo(a)) || (b.anio - a.anio); });
    }
    function examenPedido() { var m = location.hash.match(/[?&]examen=([^&]+)/); return m ? decodeURIComponent(m[1]) : ""; }
    function bannerAlumnos() {
      var s = sesion(), n = S.examenes.filter(esExclusivo).length;
      if (s) return '<div class="sim-alumno"><b>Hola, ' + esc(s.nombre || "alumno") + ".</b> " +
        (n ? "Como alumno de Luna La Rosa, también ves los simulacros marcados como <b>exclusivos</b>." : "Pronto tendrás aquí simulacros exclusivos para alumnos.") +
        ' <a href="#/alumnos">Ir a mi Área de alumnos</a></div>';
      return '<div class="sim-mas"><div><b>¿Quieres más simulacros?</b><p>Los alumnos matriculados en Luna La Rosa tienen simulacros exclusivos tipo admisión, además de estos simulacros libres.</p></div>' +
        '<div class="sim-mas-botones"><a class="btn btn-azul" href="#/alumnos">Ingresar al Área de alumnos</a><a class="btn btn-naranja" href="#/matricula">Matricúlate</a></div></div>';
    }
    function examenPorId(id) { return S.examenes.filter(function (e) { return e.id === id; })[0]; }
    function areaDeCarrera(c) { var r = null; Object.keys(S.carreras).forEach(function (a) { if (S.carreras[a].indexOf(c) >= 0) r = a; }); return r; }
    function preguntasDe(ex, area) {
      return ex.preguntas.filter(function (p) { return p.areas === "todas" || p.areas.indexOf(area) >= 0; });
    }
    function reloj2(seg) {
      seg = Math.max(0, seg); var h = Math.floor(seg / 3600), m = Math.floor(seg % 3600 / 60), s = seg % 60;
      return (h ? h + ":" + ("0" + m).slice(-2) : m) + ":" + ("0" + s).slice(-2);
    }
    function historial() { try { return JSON.parse(localStorage.getItem(CLAVE) || "[]"); } catch (e) { return []; } }
    // Fórmulas $ … $ con KaTeX (si cargó)
    function formulas() {
      if (window.renderMathInElement) window.renderMathInElement(app, { delimiters: [{ left: "$", right: "$", display: false }], throwOnError: false });
    }
    // Enunciado completo: lectura (si corresponde), texto, afirmaciones I, II, III… y texto final
    function textoLectura(ex, p) { return p.lectura && ex.lecturas ? (ex.lecturas[p.lectura] || "") : ""; }
    function cuerpoPregunta(ex, p, n, conLectura) {
      var lec = conLectura ? textoLectura(ex, p) : "";
      return (lec ? '<div class="sim-lectura">' + esc(lec) + "</div>" : "") +
        '<p class="sim-enunciado"><b>' + n + ".</b> " + subrayado(esc(p.enunciado)) + "</p>" +
        (p.items ? (p.itemsSinNumero ? '<ul class="sim-items">' : '<ol class="sim-items" type="I">') +
          p.items.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + (p.itemsSinNumero ? "</ul>" : "</ol>") : "") +
        (p.imagen ? '<img class="sim-img" src="img/simulacro/' + esc(p.imagen) + '" alt="Figura de la pregunta ' + n + '">' : "") +
        (p.enunciado2 ? '<p class="sim-enunciado">' + subrayado(esc(p.enunciado2)) + "</p>" : "");
    }
    // __palabra__ en el enunciado = palabra subrayada
    function subrayado(html) { return html.replace(/__(.+?)__/g, "<u>$1</u>");
    }

    // ---------- 1. Elegir examen y carrera ----------
    function inicio() {
      detener(); est = null;
      var previo = historial().slice(-1)[0];
      app.innerHTML = ctx.cabezaPagina(esc(S.titulo), esc(S.aviso)) +
        '<section class="pagina"><div class="contenedor sim">' + bannerAlumnos() +
        '<form class="formulario sim-inicio" id="sim-form" novalidate>' +
        '<div class="campo"><label for="sim-examen">Selecciona el examen</label><select id="sim-examen">' +
        examenes().map(function (e) { return '<option value="' + esc(e.id) + '">' + (esExclusivo(e) ? "★ " : "") + esc(e.nombre) + (esExclusivo(e) ? " (exclusivo para alumnos)" : "") + "</option>"; }).join("") + "</select></div>" +
        '<div class="campo" id="c-sim-carrera"><label for="sim-carrera">Selecciona la carrera a la que postulas</label><select id="sim-carrera"><option value="">Selecciona…</option>' +
        Object.keys(S.areas).map(function (a) {
          return '<optgroup label="' + esc(S.areas[a]) + '">' + S.carreras[a].map(function (c) { return "<option>" + esc(c) + "</option>"; }).join("") + "</optgroup>";
        }).join("") + '</select><span class="error">Elige tu carrera para armar tu examen.</span></div>' +
        '<div id="sim-info" class="sim-info"></div>' +
        '<div class="sim-indicaciones"><b>Indicaciones</b><ul>' +
        "<li>Controla tu tiempo: el examen se califica solo cuando se acaba.</li>" +
        "<li>Cada pregunta tiene 5 alternativas y una sola es correcta.</li>" +
        "<li>Revisa que hayas marcado todas las preguntas antes de presionar <b>Calificar examen</b>.</li></ul></div>" +
        (previo ? '<p class="sim-previo">Tu último intento: <b>' + previo.nota + "/20</b> · " + esc(previo.examen || "") + " · " + esc(previo.carrera || "") + "</p>" : "") +
        '<button class="btn btn-naranja" type="submit" style="width:100%">Empezar el examen</button></form></div></section>';
      var selEx = document.getElementById("sim-examen"), selCa = document.getElementById("sim-carrera");
      function info() {
        var ex = examenPorId(selEx.value), area = areaDeCarrera(selCa.value);
        document.getElementById("sim-info").innerHTML = ex ?
          "<p><b>" + esc(ex.nombre) + "</b> · " + ex.minutos + " minutos" +
          (area ? " · " + preguntasDe(ex, area).length + " preguntas para " + esc(S.areas[area]) : "") + "</p><p class=\"sim-fuente\">" + esc(ex.fuente || "") + "</p>" +
          (ex.pdfExamen ? '<a class="sim-pdf" href="' + esc(ex.pdfExamen) + '" download><span class="pdf-tag">PDF</span>Descargar este examen en PDF <small>(para imprimir, sin respuestas)</small></a>' : "") : "";
      }
      selEx.addEventListener("change", info); selCa.addEventListener("change", function () { document.getElementById("c-sim-carrera").classList.remove("invalido"); info(); });
      // #/simulacro?examen=<id> (desde el Área de alumnos) deja ese examen elegido
      var pedido = examenPedido();
      if (pedido && examenes().some(function (e) { return e.id === pedido; })) selEx.value = pedido;
      info();
      document.getElementById("sim-form").addEventListener("submit", function (e) {
        e.preventDefault();
        if (!selCa.value) { document.getElementById("c-sim-carrera").classList.add("invalido"); selCa.focus(); return; }
        var ex = examenPorId(selEx.value), area = areaDeCarrera(selCa.value);
        if (!preguntasDe(ex, area).length) { alert("Este examen todavía no tiene preguntas para " + S.areas[area] + "."); return; }
        empezar(ex, selCa.value, area);
      });
    }

    // ---------- 2. Examen: todas las preguntas en una página ----------
    function empezar(ex, carrera, area) {
      var ps = preguntasDe(ex, area);
      est = { ex: ex, carrera: carrera, area: area, preguntas: ps, resp: ps.map(function () { return null; }),
        inicio: Date.now(), fin: Date.now() + ex.minutos * 60000 };
      window.onbeforeunload = function () { return "Tienes un examen en curso."; };
      app.innerHTML =
        '<div class="sim-barra"><div class="contenedor sim-barra-in">' +
        '<span class="sim-reloj-caja">⏱ <b id="sim-reloj"></b></span>' +
        '<span class="sim-progreso"><b id="sim-cuenta">0</b> de ' + ps.length + " respondidas</span>" +
        '<button class="btn btn-naranja sim-terminar" id="sim-calificar" type="button">Calificar examen</button></div></div>' +
        '<section class="pagina sim-examen"><div class="contenedor sim">' +
        '<div class="sim-cabecera"><h1>' + esc(ex.nombre) + "</h1><p>" + esc(S.areas[area]) + " · " + esc(carrera) + "</p></div>" +
        ps.map(function (p, i) {
          var nuevaLectura = p.lectura && (i === 0 || ps[i - 1].lectura !== p.lectura);
          return '<article class="sim-pregunta" id="sim-p' + i + '"><div class="sim-meta"><span class="sim-curso">' + esc(p.curso) + "</span><span>Pregunta " + (i + 1) + "</span></div>" +
            cuerpoPregunta(ex, p, i + 1, nuevaLectura) +
            '<div class="sim-opciones">' + p.opciones.map(function (o, j) {
              return '<label class="sim-opcion"><input type="radio" name="p' + i + '" value="' + j + '"><span class="sim-letra">' + LETRAS[j] + "</span><span>" + esc(o) + "</span></label>";
            }).join("") + "</div></article>";
        }).join("") +
        '<button class="btn btn-naranja" id="sim-calificar2" type="button" style="width:100%;margin-top:8px">Calificar examen</button>' +
        "</div></section>";
      Array.prototype.forEach.call(app.querySelectorAll(".sim-opcion input"), function (inp) {
        inp.addEventListener("change", function () {
          est.resp[Number(inp.name.slice(1))] = Number(inp.value);
          document.getElementById("sim-cuenta").textContent = est.resp.filter(function (r) { return r !== null; }).length;
          inp.closest(".sim-pregunta").classList.add("respondida");
        });
      });
      ["sim-calificar", "sim-calificar2"].forEach(function (id) {
        document.getElementById(id).addEventListener("click", function () {
          var falta = est.resp.indexOf(null);
          if (falta >= 0) {
            var n = est.resp.filter(function (r) { return r === null; }).length;
            if (!confirm("Te faltan " + n + " preguntas por responder (la primera es la " + (falta + 1) + "). ¿Calificar igual?")) {
              var el = document.getElementById("sim-p" + falta); el.scrollIntoView({ behavior: "smooth", block: "center" }); el.classList.add("pendiente");
              setTimeout(function () { el.classList.remove("pendiente"); }, 1800);
              return;
            }
          } else if (!confirm("¿Calificar tu examen?")) return;
          terminar(false);
        });
      });
      reloj = setInterval(tic, 1000); tic();
      formulas();
      window.scrollTo(0, 0);
    }
    function tic() {
      if (!est) return;
      var quedan = Math.round((est.fin - Date.now()) / 1000);
      var el = document.getElementById("sim-reloj");
      if (el) { el.textContent = reloj2(quedan); el.classList.toggle("poco", quedan <= 300); }
      if (quedan <= 0) terminar(true);
    }

    // ---------- Puntaje ponderado UNA Puno ----------
    // Cada correcta vale 10 × ponderación de su asignatura (según el área). Como nuestros exámenes no
    // siempre tienen la distribución oficial de 60 preguntas, el resultado se escala a 3000.
    function puntajeUNA(e) {
      var tabla = S.ponderacionUNA && S.ponderacionUNA[e.area];
      if (!tabla) return null;
      var filas = {}, obt = 0, max = 0;
      e.preguntas.forEach(function (p, i) {
        var asig = (S.cursoUNA || {})[p.curso] || p.curso, t = tabla[asig];
        if (!t) return;
        var f = filas[asig] || (filas[asig] = { n: 0, ok: 0, peso: t[1] });
        f.n++; max += 10 * t[1];
        if (e.resp[i] === indiceCorrecta(p.correcta)) { f.ok++; obt += 10 * t[1]; }
      });
      if (!max) return null;
      return { tabla: tabla, filas: filas, obt: obt, max: max, escalado: obt / max * 3000 };
    }
    function num(x, d) { return x.toLocaleString("es-PE", { minimumFractionDigits: d, maximumFractionDigits: d }); }
    function bloqueUNA(e) {
      var u = puntajeUNA(e);
      if (!u) return "";
      var asigs = Object.keys(u.tabla).filter(function (a) { return u.filas[a]; });
      return '<div class="sim-una"><div class="sim-una-cab"><div><small>Puntaje estimado</small><b>UNA Puno</b></div>' +
        '<div class="sim-una-num"><b>' + num(u.escalado, 2) + "</b><span>/ 3 000</span></div></div>" +
        '<table class="tabla"><thead><tr><th>Asignatura</th><th>Correctas</th><th>Ponderación</th><th>Puntaje</th></tr></thead><tbody>' +
        asigs.map(function (a) {
          var f = u.filas[a];
          return "<tr><td>" + esc(a) + "</td><td>" + f.ok + " de " + f.n + "</td><td>" + num(f.peso, 3) + "</td><td>" + num(f.ok * 10 * f.peso, 2) + "</td></tr>";
        }).join("") +
        '</tbody></table><p class="sim-una-nota">Cada respuesta correcta vale 10 × la ponderación de su asignatura en ' + esc(S.areas[e.area]) +
        ", según el prospecto de la UNA Puno. Obtuviste " + num(u.obt, 2) + " de " + num(u.max, 2) + " puntos posibles en este simulacro" +
        (Math.abs(u.max - 3000) > 0.5 ? "; como su distribución de preguntas no es igual a la oficial, el puntaje se escala a 3 000." : ".") + "</p></div>";
    }

    // ---------- 3. Resultados ----------
    function terminar(porTiempo) {
      if (!est) return;
      detener();
      var e = est; est = null;
      var correctas = 0, incorrectas = 0, blanco = 0, porCurso = {};
      e.preguntas.forEach(function (p, i) {
        var c = porCurso[p.curso] || (porCurso[p.curso] = { ok: 0, total: 0 }); c.total++;
        if (e.resp[i] === null) blanco++;
        else if (e.resp[i] === indiceCorrecta(p.correcta)) { correctas++; c.ok++; }
        else incorrectas++;
      });
      var nota = Math.round(correctas / e.preguntas.length * 20 * 10) / 10;
      var usado = Math.min(e.ex.minutos * 60, Math.round((Date.now() - e.inicio) / 1000));
      var h = historial(); h.push({ fecha: new Date().toLocaleDateString("es-PE"), examen: e.ex.nombre, carrera: e.carrera, area: e.area, nota: nota });
      localStorage.setItem(CLAVE, JSON.stringify(h.slice(-20)));
      // Alumno con sesión: el resultado se guarda en el sistema y suma a su racha de simulacros
      var ses = sesion();
      if (ses && ctx.api) ctx.api.llamar("guardarSimulacro", { codigo: ses.codigo, sesion: ses.sesion, examen: e.ex.nombre, nota: nota, correctas: correctas, total: e.preguntas.length })
        .catch(function () { /* sin conexión: queda solo en este celular */ });
      var mensaje = nota >= 16 ? "¡Excelente! Vas por muy buen camino." : nota >= 11 ? "Buen nivel. Con práctica constante puedes asegurar tu vacante." : "Todavía hay mucho por reforzar. Con una buena preparación, se puede.";
      var texto = "Saqué " + nota + "/20 en el simulacro «" + e.ex.nombre + "» (" + e.carrera + ") de Luna La Rosa. ¿Te animas?";
      app.innerHTML = ctx.cabezaPagina("Tu resultado", esc(e.ex.nombre) + " · " + esc(e.carrera) + (porTiempo ? " · Se acabó el tiempo" : "")) +
        '<section class="pagina"><div class="contenedor sim">' +
        '<div class="sim-nota"><div class="sim-nota-num"><b>' + nota + "</b><span>/20</span></div><p>" + mensaje + "</p></div>" +
        '<div class="resumen"><div><strong>' + correctas + "</strong>correctas</div><div><strong>" + incorrectas + "</strong>incorrectas</div><div><strong>" + blanco + "</strong>en blanco</div></div>" +
        '<p class="sim-tiempo">Tiempo usado: ' + reloj2(usado) + " de " + reloj2(e.ex.minutos * 60) + "</p>" +
        bloqueUNA(e) +
        "<h3>Por curso</h3><table class=\"tabla\"><thead><tr><th>Curso</th><th>Correctas</th></tr></thead><tbody>" +
        Object.keys(porCurso).map(function (k) { return "<tr><td>" + esc(k) + "</td><td>" + porCurso[k].ok + " de " + porCurso[k].total + "</td></tr>"; }).join("") + "</tbody></table>" +
        '<div class="sim-cta"><p><b>¿Quieres prepararte en serio?</b> En Luna La Rosa hay un simulacro tipo admisión cada semana, con ranking y docentes que te explican cada pregunta.</p>' +
        '<a class="btn btn-naranja" href="#/matricula">Inscríbete</a> <a class="btn btn-azul" href="https://wa.me/?text=' + encodeURIComponent(texto + " " + location.href.split("#")[0] + "#/simulacro") + '" target="_blank" rel="noopener">Compartir por WhatsApp</a> ' +
        '<button class="btn btn-borde-azul" id="sim-otra" type="button">Dar otro examen</button></div>' +
        (e.ex.pdfSolucionario || e.ex.pdfExamen ? '<div class="sim-descargas"><b>Descargas</b>' +
          (e.ex.pdfSolucionario ? '<a class="sim-pdf" href="' + esc(e.ex.pdfSolucionario) + '" download><span class="pdf-tag">PDF</span>Solucionario en PDF <small>(clave y solución de cada pregunta)</small></a>' : "") +
          (e.ex.pdfExamen ? '<a class="sim-pdf" href="' + esc(e.ex.pdfExamen) + '" download><span class="pdf-tag">PDF</span>Examen en PDF <small>(sin respuestas, para volver a practicar)</small></a>' : "") + "</div>" : "") +
        "<h3>Revisa tus respuestas</h3>" + e.preguntas.map(function (p, i) {
          var r = e.resp[i], k = indiceCorrecta(p.correcta), ok = r === k;
          return '<div class="sim-rev ' + (r === null ? "blanco" : ok ? "bien" : "mal") + '"><div class="sim-meta"><span class="sim-curso">' + esc(p.curso) + "</span><span>" + (i + 1) + ". " + (r === null ? "En blanco" : ok ? "Correcta ✔" : "Incorrecta ✘") + "</span></div>" +
            (textoLectura(e.ex, p) ? '<details class="sim-ver-lectura"><summary>Ver el texto de lectura</summary>' + esc(textoLectura(e.ex, p)) + "</details>" : "") +
            cuerpoPregunta(e.ex, p, i + 1, false) +
            (r !== null && !ok ? '<p class="sim-tu">Tu respuesta: ' + LETRAS[r] + ") " + esc(p.opciones[r]) + "</p>" : "") +
            '<p class="sim-ok">Respuesta correcta: ' + LETRAS[k] + ") " + esc(p.opciones[k]) + "</p>" +
            (p.solucion ? '<p class="sim-sol">' + esc(p.solucion) + "</p>" : "") + "</div>";
        }).join("") +
        (e.ex.fuente ? '<p class="sim-fuente">' + esc(e.ex.fuente) + "</p>" : "") + "</div></section>";
      document.getElementById("sim-otra").addEventListener("click", inicio);
      formulas();
      window.scrollTo(0, 0);
    }

    ctx.vistas["/simulacro"] = inicio;
  });
})();
