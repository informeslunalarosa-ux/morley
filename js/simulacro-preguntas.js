// =============================================================
//  SIMULACRO VIRTUAL DE ADMISIÓN — Luna La Rosa
//
//  El alumno elige un EXAMEN (por año) y su CARRERA. La carrera
//  define el área, y el área define qué preguntas le salen.
//
//  CÓMO AGREGAR UN EXAMEN: copia la plantilla que está al final del
//  archivo (dentro de "examenes"), cambia sus datos y pega las preguntas.
//  Cada pregunta:
//    curso:     nombre del curso, por ejemplo "Álgebra"
//    areas:     "todas" o una lista: ["ingenierias"], ["biomedicas", "sociales"]…
//    enunciado: el texto de la pregunta
//    imagen:    (opcional) archivo dentro de la carpeta img/simulacro/, por ejemplo "2008-p12.png"
//    opciones:  las 5 alternativas, en orden A, B, C, D, E
//    correcta:  la letra correcta: "A", "B", "C", "D" o "E"
//    solucion:  (opcional) explicación que se muestra al calificar
// =============================================================
window.LLR_SIMULACRO = {
  titulo: "Simulacro Virtual de Admisión",
  aviso: "Simulacro gratuito, con fines de práctica.",

  areas: {
    ingenierias: "Ciencias Físicas e Ingenierías",
    biomedicas: "Ciencias Biomédicas",
    sociales: "Ciencias Sociales"
  },

  // Carreras que aparecen en la lista. Puedes agregar o quitar.
  carreras: {
    biomedicas: ["Agronomía", "Biología", "Ciencias de la Nutrición", "Enfermería", "Farmacia y Bioquímica",
      "Medicina Humana", "Medicina Veterinaria y Zootecnia", "Obstetricia", "Odontología"],
    ingenierias: ["Arquitectura", "Física", "Ingeniería Agroindustrial", "Ingeniería Ambiental", "Ingeniería Civil",
      "Ingeniería de Minas", "Ingeniería de Sistemas", "Ingeniería Eléctrica", "Ingeniería Electrónica",
      "Ingeniería Geológica", "Ingeniería Industrial", "Ingeniería Mecánica", "Ingeniería Metalúrgica",
      "Ingeniería Química", "Matemáticas", "Química"],
    sociales: ["Administración", "Antropología", "Ciencias de la Comunicación", "Contabilidad", "Derecho",
      "Economía", "Educación", "Historia", "Literatura", "Psicología", "Sociología", "Trabajo Social",
      "Turismo y Hotelería"]
  },

  // ---------- Ponderación UNA Puno (prospecto de admisión) ----------
  // Cada respuesta correcta vale 10 × ponderación de su asignatura. Con la distribución oficial
  // de 60 preguntas, el máximo es 3000 en cada área.  [cantidad de preguntas, ponderación]
  ponderacionUNA: {
    biomedicas: {
      "Aritmética": [3, 3.331], "Álgebra": [3, 3.202], "Geometría": [3, 3.301], "Trigonometría": [3, 3.404],
      "Física": [3, 5.505], "Química": [5, 6.623], "Biología y Anatomía": [6, 7.816], "Psicología y Filosofía": [4, 4.006],
      "Geografía": [2, 2.800], "Historia": [2, 3.302], "Educación Cívica": [2, 3.571], "Economía": [2, 3.406],
      "Comunicación": [4, 3.302], "Literatura": [2, 2.805], "Razonamiento Matemático": [6, 7.201], "Razonamiento Verbal": [6, 7.201],
      "Inglés": [2, 4.087], "Quechua y aimara": [2, 4.087]
    },
    sociales: {
      "Aritmética": [3, 3.331], "Álgebra": [3, 3.185], "Geometría": [2, 3.120], "Trigonometría": [2, 3.120],
      "Física": [2, 2.302], "Química": [2, 2.404], "Biología y Anatomía": [2, 2.504], "Psicología y Filosofía": [4, 4.807],
      "Geografía": [4, 4.907], "Historia": [4, 5.805], "Educación Cívica": [4, 6.576], "Economía": [4, 4.607],
      "Comunicación": [4, 6.090], "Literatura": [4, 4.300], "Razonamiento Matemático": [6, 7.203], "Razonamiento Verbal": [6, 7.603],
      "Inglés": [2, 4.087], "Quechua y aimara": [2, 4.087]
    },
    ingenierias: {
      "Aritmética": [4, 5.201], "Álgebra": [4, 5.202], "Geometría": [4, 5.303], "Trigonometría": [4, 5.404],
      "Física": [4, 5.905], "Química": [4, 5.406], "Biología y Anatomía": [2, 3.177], "Psicología y Filosofía": [4, 3.802],
      "Geografía": [2, 2.576], "Historia": [2, 3.701], "Educación Cívica": [2, 3.101], "Economía": [2, 3.502],
      "Comunicación": [4, 3.352], "Literatura": [2, 2.501], "Razonamiento Matemático": [6, 7.603], "Razonamiento Verbal": [6, 7.103],
      "Inglés": [2, 4.087], "Quechua y aimara": [2, 4.087]
    }
  },
  // A qué asignatura de la UNA corresponde cada curso de nuestras preguntas
  cursoUNA: {
    "Aritmética": "Aritmética", "Álgebra": "Álgebra", "Geometría": "Geometría", "Geometría Analítica": "Geometría",
    "Trigonometría": "Trigonometría", "Física": "Física", "Química": "Química", "Biología": "Biología y Anatomía",
    "Anatomía": "Biología y Anatomía", "Psicología": "Psicología y Filosofía", "Filosofía": "Psicología y Filosofía",
    "Geografía": "Geografía", "Historia del Perú": "Historia", "Historia": "Historia", "Educación Cívica": "Educación Cívica",
    "Economía": "Economía", "Lenguaje": "Comunicación", "Comunicación": "Comunicación", "Literatura": "Literatura",
    "Razonamiento Matemático": "Razonamiento Matemático", "Razonamiento Verbal": "Razonamiento Verbal",
    "Inglés": "Inglés", "Quechua": "Quechua y aimara", "Aimara": "Quechua y aimara"
  },

  examenes: [
  {
    id: "llr-2027",
    nombre: "Simulacro Luna La Rosa 2027",
    anio: 2027,
    minutos: 40,
    fuente: "Preguntas originales del Centro Educativo Luna La Rosa.",
    preguntas: [
    // ---------- Aptitud: comunes a todas las áreas ----------
    { curso: "Razonamiento Matemático", areas: "todas",
      enunciado: "¿Qué número continúa en la sucesión 2; 6; 12; 20; 30; …?",
      opciones: ["40", "42", "44", "36", "48"], correcta: 1,
      solucion: "Las diferencias son 4, 6, 8, 10; la siguiente es 12. Entonces 30 + 12 = 42." },
    { curso: "Razonamiento Matemático", areas: "todas",
      enunciado: "Tres obreros terminan una obra en 12 días. Si trabajan al mismo ritmo, ¿en cuántos días la terminarán cuatro obreros?",
      opciones: ["8", "9", "10", "16", "6"], correcta: 1,
      solucion: "Es proporcionalidad inversa: 3 × 12 = 4 × d, entonces d = 36 ÷ 4 = 9 días." },
    { curso: "Razonamiento Matemático", areas: "todas",
      enunciado: "Ana es mayor que Beto, Carla es menor que Beto y Dina es mayor que Ana. ¿Quién es la persona menor?",
      opciones: ["Ana", "Beto", "Carla", "Dina", "No se puede determinar"], correcta: 2,
      solucion: "Ordenando de mayor a menor: Dina > Ana > Beto > Carla. La menor es Carla." },
    { curso: "Razonamiento Matemático", areas: "todas",
      enunciado: "¿Cuánto es el 20 % del 30 % de 500?",
      opciones: ["15", "30", "60", "150", "300"], correcta: 1,
      solucion: "30 % de 500 = 150; 20 % de 150 = 30." },
    { curso: "Razonamiento Verbal", areas: "todas",
      enunciado: "Elige el sinónimo de EFÍMERO.",
      opciones: ["eterno", "pasajero", "valioso", "oscuro", "firme"], correcta: 1,
      solucion: "Efímero significa que dura poco tiempo: pasajero." },
    { curso: "Razonamiento Verbal", areas: "todas",
      enunciado: "Elige el antónimo de LOCUAZ.",
      opciones: ["hablador", "callado", "alegre", "sabio", "veloz"], correcta: 1,
      solucion: "Locuaz es quien habla mucho; su opuesto es callado." },
    { curso: "Razonamiento Verbal", areas: "todas",
      enunciado: "CARPINTERO es a MADERA como ESCULTOR es a:",
      opciones: ["cincel", "mármol", "museo", "estatua", "arte"], correcta: 1,
      solucion: "La relación es oficio y material que trabaja: el carpintero trabaja la madera y el escultor, el mármol." },
    { curso: "Razonamiento Verbal", areas: "todas",
      enunciado: "Completa la oración: «A pesar de su ________, logró terminar la carrera».",
      opciones: ["cansancio", "entusiasmo", "triunfo", "velocidad", "preparación"], correcta: 0,
      solucion: "«A pesar de» introduce un obstáculo; el único que lo es: cansancio." },

    // ---------- Matemática: Ingenierías y Biomédicas ----------
    { curso: "Aritmética", areas: ["ingenierias", "biomedicas"],
      enunciado: "¿Cuál es el mínimo común múltiplo de 12 y 18?",
      opciones: ["6", "36", "72", "216", "24"], correcta: 1,
      solucion: "12 = 2² × 3 y 18 = 2 × 3². MCM = 2² × 3² = 36." },
    { curso: "Aritmética", areas: ["ingenierias", "biomedicas"],
      enunciado: "Una mochila cuesta S/ 80 y tiene un descuento del 15 %. ¿Cuánto se paga?",
      opciones: ["S/ 65", "S/ 68", "S/ 72", "S/ 12", "S/ 70"], correcta: 1,
      solucion: "15 % de 80 = 12. Se paga 80 − 12 = S/ 68." },
    { curso: "Álgebra", areas: ["ingenierias", "biomedicas"],
      enunciado: "Si 2x + 5 = 17, ¿cuál es el valor de x?",
      opciones: ["5", "6", "7", "11", "8"], correcta: 1,
      solucion: "2x = 17 − 5 = 12, entonces x = 6." },
    { curso: "Álgebra", areas: ["ingenierias", "biomedicas"],
      enunciado: "El desarrollo de (x + 3)² es:",
      opciones: ["x² + 9", "x² + 3x + 9", "x² + 6x + 9", "x² + 6x + 6", "2x + 6"], correcta: 2,
      solucion: "Binomio al cuadrado: x² + 2(x)(3) + 3² = x² + 6x + 9." },

    // ---------- Ingenierías ----------
    { curso: "Álgebra", areas: ["ingenierias"],
      enunciado: "¿Cuál es la suma de las raíces de la ecuación x² − 5x + 6 = 0?",
      opciones: ["5", "−5", "6", "−6", "1"], correcta: 0,
      solucion: "Las raíces son 2 y 3 (pues x² − 5x + 6 = (x − 2)(x − 3)). Su suma es 5." },
    { curso: "Geometría", areas: ["ingenierias"],
      enunciado: "Un triángulo tiene 10 cm de base y 6 cm de altura. ¿Cuál es su área?",
      opciones: ["60 cm²", "30 cm²", "16 cm²", "36 cm²", "15 cm²"], correcta: 1,
      solucion: "Área = (base × altura) ÷ 2 = (10 × 6) ÷ 2 = 30 cm²." },
    { curso: "Geometría", areas: ["ingenierias"],
      enunciado: "¿Cuánto suman los ángulos internos de un pentágono?",
      opciones: ["360°", "540°", "720°", "180°", "900°"], correcta: 1,
      solucion: "Suma = 180° × (n − 2) = 180° × 3 = 540°." },
    { curso: "Trigonometría", areas: ["ingenierias"],
      enunciado: "¿Cuál es el valor de sen 30°?",
      opciones: ["1/2", "√3/2", "√2/2", "1", "0"], correcta: 0,
      solucion: "En el triángulo notable de 30° y 60°, sen 30° = 1/2." },
    { curso: "Física", areas: ["ingenierias"],
      enunciado: "Un auto viaja a 72 km/h. ¿Cuál es su rapidez en m/s?",
      opciones: ["20 m/s", "72 m/s", "7,2 m/s", "36 m/s", "25 m/s"], correcta: 0,
      solucion: "72 km/h × (1000 m ÷ 3600 s) = 20 m/s." },
    { curso: "Física", areas: ["ingenierias"],
      enunciado: "Sobre un cuerpo de 5 kg actúa una fuerza que le produce una aceleración de 4 m/s². ¿Cuál es el valor de la fuerza?",
      opciones: ["9 N", "20 N", "1,25 N", "1 N", "45 N"], correcta: 1,
      solucion: "Segunda ley de Newton: F = m × a = 5 × 4 = 20 N." },
    { curso: "Física", areas: ["ingenierias"],
      enunciado: "Se suelta una piedra desde el reposo. ¿Qué rapidez tiene después de 3 s? (g = 10 m/s²)",
      opciones: ["3 m/s", "10 m/s", "30 m/s", "45 m/s", "90 m/s"], correcta: 2,
      solucion: "En caída libre desde el reposo: v = g × t = 10 × 3 = 30 m/s." },

    // ---------- Química: Ingenierías y Biomédicas ----------
    { curso: "Química", areas: ["ingenierias", "biomedicas"],
      enunciado: "¿Cuál es el número atómico del oxígeno?",
      opciones: ["6", "7", "8", "16", "12"], correcta: 2,
      solucion: "El oxígeno tiene 8 protones: su número atómico es 8 (16 es su número de masa más común)." },

    // ---------- Biomédicas ----------
    { curso: "Biología", areas: ["biomedicas"],
      enunciado: "¿En qué organelo se realiza la respiración celular?",
      opciones: ["ribosoma", "mitocondria", "lisosoma", "aparato de Golgi", "vacuola"], correcta: 1,
      solucion: "La mitocondria produce la mayor parte del ATP de la célula mediante la respiración celular." },
    { curso: "Biología", areas: ["biomedicas"],
      enunciado: "¿Qué molécula contiene la información genética de los seres vivos?",
      opciones: ["ATP", "ADN", "glucosa", "almidón", "colesterol"], correcta: 1,
      solucion: "El ADN (ácido desoxirribonucleico) guarda la información genética." },
    { curso: "Biología", areas: ["biomedicas"],
      enunciado: "¿Cuál es la función principal de los glóbulos rojos?",
      opciones: ["defender al cuerpo de infecciones", "coagular la sangre", "transportar oxígeno", "producir hormonas", "digerir alimentos"], correcta: 2,
      solucion: "Los glóbulos rojos contienen hemoglobina, que transporta el oxígeno a los tejidos." },
    { curso: "Biología", areas: ["biomedicas"],
      enunciado: "¿Cómo se llama el proceso por el que las plantas producen glucosa usando la luz del sol?",
      opciones: ["respiración", "fermentación", "fotosíntesis", "transpiración", "digestión"], correcta: 2,
      solucion: "En la fotosíntesis, las plantas usan luz, agua y CO₂ para producir glucosa y liberar oxígeno." },
    { curso: "Química", areas: ["biomedicas"],
      enunciado: "¿Cuántos moles hay en 36 g de agua (H₂O)? (Masas atómicas: H = 1, O = 16)",
      opciones: ["1", "2", "3", "18", "36"], correcta: 1,
      solucion: "Masa molar del agua = 2(1) + 16 = 18 g/mol. Moles = 36 ÷ 18 = 2." },
    { curso: "Química", areas: ["biomedicas"],
      enunciado: "Una solución tiene pH = 3. Esa solución es:",
      opciones: ["básica", "neutra", "ácida", "salina", "alcalina"], correcta: 2,
      solucion: "Un pH menor que 7 indica una solución ácida." },
    { curso: "Física", areas: ["biomedicas"],
      enunciado: "¿Cuál es la unidad de presión en el Sistema Internacional?",
      opciones: ["newton", "joule", "pascal", "watt", "kelvin"], correcta: 2,
      solucion: "La presión se mide en pascales (1 Pa = 1 N/m²)." },

    // ---------- Sociales ----------
    { curso: "Historia del Perú", areas: ["sociales"],
      enunciado: "¿Quién proclamó la independencia del Perú el 28 de julio de 1821?",
      opciones: ["Simón Bolívar", "José de San Martín", "Túpac Amaru II", "Ramón Castilla", "Antonio José de Sucre"], correcta: 1,
      solucion: "José de San Martín proclamó la independencia en Lima el 28 de julio de 1821." },
    { curso: "Historia del Perú", areas: ["sociales"],
      enunciado: "¿Quién encabezó la gran rebelión de 1780 contra el dominio colonial en el Cusco?",
      opciones: ["Manco Inca", "Túpac Amaru II", "Juan Santos Atahualpa", "Mateo Pumacahua", "Atahualpa"], correcta: 1,
      solucion: "José Gabriel Condorcanqui, Túpac Amaru II, inició la rebelión en noviembre de 1780." },
    { curso: "Historia del Perú", areas: ["sociales"],
      enunciado: "¿Qué batalla de 1824 selló la independencia del Perú y de Sudamérica?",
      opciones: ["Junín", "Ayacucho", "Pichincha", "Arica", "Tarapacá"], correcta: 1,
      solucion: "La batalla de Ayacucho, el 9 de diciembre de 1824, puso fin al dominio español." },
    { curso: "Geografía", areas: ["sociales"],
      enunciado: "¿Cuál es el lago navegable más alto del mundo, que el Perú comparte con Bolivia?",
      opciones: ["Junín", "Titicaca", "Parinacochas", "Arapa", "Poopó"], correcta: 1,
      solucion: "El lago Titicaca, a unos 3 810 m de altitud, es el lago navegable más alto del mundo." },
    { curso: "Geografía", areas: ["sociales"],
      enunciado: "¿Cuál es el río más caudaloso del mundo, que nace en territorio peruano?",
      opciones: ["Nilo", "Amazonas", "Ucayali", "Marañón", "Misisipi"], correcta: 1,
      solucion: "El Amazonas es el río más caudaloso del mundo y nace en los Andes del Perú." },
    { curso: "Economía", areas: ["sociales"],
      enunciado: "Si la oferta de un producto aumenta y la demanda se mantiene igual, su precio tiende a:",
      opciones: ["subir", "bajar", "mantenerse", "duplicarse", "desaparecer"], correcta: 1,
      solucion: "Con más oferta y la misma demanda hay exceso de producto, y el precio tiende a bajar." },
    { curso: "Economía", areas: ["sociales"],
      enunciado: "¿Cuál es la finalidad principal del Banco Central de Reserva del Perú?",
      opciones: ["recaudar impuestos", "preservar la estabilidad monetaria", "aprobar el presupuesto nacional", "administrar las pensiones", "dictar las leyes"], correcta: 1,
      solucion: "Según la Constitución, la finalidad del BCRP es preservar la estabilidad monetaria." },
    { curso: "Lenguaje", areas: ["sociales"],
      enunciado: "¿Cuál de estas palabras es esdrújula?",
      opciones: ["árbol", "canción", "cántaro", "café", "fácil"], correcta: 2,
      solucion: "Cán-ta-ro lleva el acento en la antepenúltima sílaba: es esdrújula." },
    { curso: "Lenguaje", areas: ["sociales"],
      enunciado: "En la oración «Los alumnos estudian para el examen», el núcleo del sujeto es:",
      opciones: ["Los", "alumnos", "estudian", "examen", "para"], correcta: 1,
      solucion: "El sujeto es «Los alumnos» y su núcleo es el sustantivo «alumnos»." },
    { curso: "Literatura", areas: ["sociales"],
      enunciado: "¿Quién escribió el poemario «Los heraldos negros»?",
      opciones: ["José María Arguedas", "César Vallejo", "Ricardo Palma", "Mario Vargas Llosa", "Ciro Alegría"], correcta: 1,
      solucion: "«Los heraldos negros», fechado en 1918, es el primer poemario de César Vallejo." },
    { curso: "Literatura", areas: ["sociales"],
      enunciado: "¿Quién escribió la novela «Los ríos profundos»?",
      opciones: ["Ciro Alegría", "José María Arguedas", "Abraham Valdelomar", "César Vallejo", "Clorinda Matto de Turner"], correcta: 1,
      solucion: "«Los ríos profundos» (1958) es la novela más conocida de José María Arguedas." },
    { curso: "Educación Cívica", areas: ["sociales"],
      enunciado: "Según la Constitución Política del Perú, ¿por cuántos años se elige al Presidente de la República?",
      opciones: ["4", "5", "6", "3", "10"], correcta: 1,
      solucion: "El mandato presidencial dura cinco años (artículo 112 de la Constitución)." }
    ]
  },

  // =============================================================
  //  BIOMÉDICAS N.° 1 — preguntas originales (versión imprimible:
  //  simulacros/biomedicas-01.tex / .pdf). Fórmulas entre $ … $.
  // =============================================================
  {
    id: "llr-bio-01",
    nombre: "Simulacro Biomédicas N.° 1",
    anio: 2027,
    minutos: 50,
    fuente: "Preguntas originales del Centro Educativo Luna La Rosa.",
    // PDF para descargar (opcional): el examen se ofrece al inicio y el solucionario al terminar
    pdfExamen: "pdf/biomedicas-01-examen.pdf",
    pdfSolucionario: "pdf/biomedicas-01-solucionario.pdf",
    // Textos de lectura: las preguntas los usan con  lectura: "TEXTO1"
    lecturas: {
      TEXTO1: "Texto 1. El sentido común nos dice que el Sol gira alrededor de la Tierra: basta mirar el cielo al amanecer y al atardecer. Durante siglos, esa evidencia pareció suficiente. La ciencia, en cambio, no se conforma con lo que parece evidente: compara observaciones, mide, formula hipótesis y las pone a prueba. Por eso, a veces llega a conclusiones que contradicen la experiencia cotidiana. Esto no significa que el sentido común sea inútil, pues nos permite actuar con rapidez en la vida diaria. Pero cuando queremos saber por qué ocurren las cosas, necesitamos un método que corrija los errores de nuestras primeras impresiones.",
      TEXTO2: "Texto 2. Cada vez que aparece una tecnología nueva, surgen voces que anuncian el fin del trabajo humano. Ocurrió con las máquinas de vapor y con las computadoras, y hoy ocurre con la inteligencia artificial. Es cierto que muchas tareas desaparecen; sin embargo, la historia muestra que también nacen ocupaciones que antes nadie imaginaba. El desafío no está en detener la tecnología, sino en preparar a las personas para aprovecharla. Una sociedad que invierte en educación convierte la amenaza en oportunidad."
    },
    preguntas: [
    { curso: "Educación Cívica", areas: ["biomedicas"],
      enunciado: "Según la Constitución Política del Perú, indica si cada afirmación es verdadera (V) o falsa (F):",
      items: ["Toda persona tiene derecho a la inviolabilidad de su domicilio.",
        "Nadie puede ser detenido sino por mandamiento escrito y motivado del juez, o por las autoridades policiales en caso de flagrante delito.",
        "El voto es voluntario para todos los ciudadanos.",
        "La pena de muerte puede aplicarse a cualquier delito grave."],
      opciones: ["VFVF", "VVFF", "FVFV", "VVVF", "FFVV"], correcta: "B",
      solucion: "I (V, art. 2 inc. 9) y II (V, art. 2 inc. 24-f). III es falsa: el voto es obligatorio hasta los 70 años. IV es falsa: la Constitución la limita a traición a la patria en caso de guerra y a terrorismo." },
    { curso: "Educación Cívica", areas: ["biomedicas"],
      enunciado: "Según la Declaración Universal de Derechos Humanos, la instrucción elemental será:",
      opciones: ["Optativa", "Técnica", "Obligatoria", "Privada", "Pagada"], correcta: "C",
      solucion: "El artículo 26 de la Declaración Universal establece que la instrucción elemental será obligatoria." },

    { curso: "Razonamiento Verbal", areas: ["biomedicas"], lectura: "TEXTO1",
      enunciado: "La idea principal del texto 1 es:",
      opciones: ["La ciencia corrige, mediante un método, las primeras impresiones del sentido común.", "El sentido común es inútil para conocer el mundo.", "El Sol gira alrededor de la Tierra.", "La experiencia cotidiana siempre es engañosa.", "La ciencia y el sentido común llegan a las mismas conclusiones."], correcta: "A",
      solucion: "El texto contrapone el sentido común con la ciencia y concluye que se necesita un método que corrija las primeras impresiones." },
    { curso: "Razonamiento Verbal", areas: ["biomedicas"], lectura: "TEXTO1",
      enunciado: "Según el texto 1, el sentido común:",
      opciones: ["Es siempre engañoso.", "Reemplaza al método científico.", "Explica por qué ocurren las cosas.", "Es útil para actuar con rapidez en la vida diaria.", "Fue abandonado hace siglos."], correcta: "D",
      solucion: "El autor afirma que el sentido común «nos permite actuar con rapidez en la vida diaria»." },
    { curso: "Razonamiento Verbal", areas: ["biomedicas"], lectura: "TEXTO1",
      enunciado: "En el texto 1, la expresión «no se conforma» puede reemplazarse por:",
      opciones: ["No se apresura", "No se contenta", "No se equivoca", "No se interesa", "No se adapta"], correcta: "B",
      solucion: "Conformarse significa contentarse con algo: «no se conforma» equivale a «no se contenta»." },
    { curso: "Razonamiento Verbal", areas: ["biomedicas"], lectura: "TEXTO1",
      enunciado: "Del texto 1 se infiere que una conclusión científica:",
      opciones: ["Siempre confirma la experiencia cotidiana.", "No necesita observaciones.", "Es definitiva e inmutable.", "Es menos útil que el sentido común.", "Puede contradecir lo que percibimos a simple vista."], correcta: "E",
      solucion: "El texto dice que la ciencia «a veces llega a conclusiones que contradicen la experiencia cotidiana»." },

    { curso: "Razonamiento Verbal", areas: ["biomedicas"], lectura: "TEXTO2",
      enunciado: "Frente a la tecnología, el autor del texto 2 asume una posición:",
      opciones: ["Pesimista y alarmista", "Indiferente", "Optimista y realista", "Hostil", "Nostálgica"], correcta: "C",
      solucion: "Reconoce que hay tareas que desaparecen (realista), pero confía en que la educación convierte la amenaza en oportunidad (optimista)." },
    { curso: "Razonamiento Verbal", areas: ["biomedicas"], lectura: "TEXTO2",
      enunciado: "La afirmación de que la tecnología acabará con el trabajo humano es una idea que el autor:",
      opciones: ["Defiende con firmeza", "Cuestiona con ejemplos históricos", "Acepta sin reservas", "Ignora por completo", "Atribuye a los científicos"], correcta: "B",
      solucion: "La presenta como un temor repetido y la cuestiona con los ejemplos del vapor y las computadoras." },
    { curso: "Razonamiento Verbal", areas: ["biomedicas"], lectura: "TEXTO2",
      enunciado: "Según el texto 2, para que la tecnología sea una oportunidad, la clave es:",
      opciones: ["Detener su avance", "Prohibir la inteligencia artificial", "La educación de las personas", "Reducir las horas de trabajo", "Volver a las máquinas de vapor"], correcta: "C",
      solucion: "«Una sociedad que invierte en educación convierte la amenaza en oportunidad»." },
    { curso: "Razonamiento Verbal", areas: ["biomedicas"], lectura: "TEXTO2",
      enunciado: "Es incompatible con el texto 2 afirmar que:",
      opciones: ["La tecnología crea ocupaciones nuevas.", "Muchas tareas desaparecen con la tecnología.", "La educación ayuda a aprovechar la tecnología.", "Ninguna tarea desaparecerá con la inteligencia artificial.", "El temor al fin del trabajo es antiguo."], correcta: "D",
      solucion: "El texto admite que «muchas tareas desaparecen»; decir que ninguna desaparecerá lo contradice." },

    { curso: "Razonamiento Matemático", areas: ["biomedicas"],
      enunciado: "Un terreno triangular cuyos lados miden 45, 75 y 90 metros se va a cercar con alambre sujeto a estacas equidistantes, separadas lo más posible y con una estaca en cada vértice. ¿Cuántas estacas se usarán en total?",
      opciones: ["12", "13", "14", "15", "16"], correcta: "C",
      solucion: "La separación máxima es $\\mathrm{MCD}(45,75,90)=15$ m. En un contorno cerrado, el número de estacas es $\\dfrac{45+75+90}{15}=14$." },
    { curso: "Razonamiento Matemático", areas: ["biomedicas"],
      enunciado: "Rosa iba a regalar S/ 900 a cada uno de sus sobrinos. Uno de ellos no aceptó el regalo y lo que le correspondía se repartió en partes iguales entre los demás, que recibieron S/ 1 080 cada uno. ¿Cuántos sobrinos recibieron dinero?",
      opciones: ["4", "5", "6", "7", "8"], correcta: "B",
      solucion: "Si eran $n$ sobrinos: $900n = 1080(n-1) \\Rightarrow 180n = 1080 \\Rightarrow n = 6$. Recibieron dinero $6-1=5$." },
    { curso: "Razonamiento Matemático", areas: ["biomedicas"],
      enunciado: "Ana, Beto, Ciro y Dina usan lentes oscuros. Uno de ellos tiene ojos verdes, los demás tienen ojos negros y solo una de estas afirmaciones es falsa:",
      items: ["Ana: «Yo tengo ojos verdes».", "Beto: «Ana no tiene ojos verdes».", "Ciro: «Beto tiene ojos verdes».", "Dina: «Yo no tengo ojos verdes»."],
      itemsSinNumero: true,
      enunciado2: "¿Quién tiene los ojos verdes?",
      opciones: ["Ciro", "Ana", "Dina", "Beto", "No se puede determinar"], correcta: "D",
      solucion: "Ana y Beto se contradicen, así que la falsa está entre ellos. Si Ana miente, Beto y Ciro dicen la verdad: Beto tiene ojos verdes. Si mintiera Beto, Ana tendría ojos verdes y Ciro también mentiría: habría dos falsas." },
    { curso: "Razonamiento Matemático", areas: ["biomedicas"],
      enunciado: "El director de una escuela gasta su presupuesto así: los $\\tfrac{3}{5}$ en libros, $\\tfrac{1}{4}$ del resto en refrigerios y $\\tfrac{1}{3}$ del nuevo resto en útiles. Si le quedan S/ 60, ¿cuánto gastó en libros?",
      opciones: ["S/ 150", "S/ 120", "S/ 200", "S/ 240", "S/ 180"], correcta: "E",
      solucion: "Queda $\\tfrac{2}{3}\\cdot\\tfrac{3}{4}\\cdot\\tfrac{2}{5}P = \\tfrac{1}{5}P = 60$, así que $P = 300$. En libros: $\\tfrac{3}{5}\\cdot 300 = 180$." },
    { curso: "Razonamiento Matemático", areas: ["biomedicas"],
      enunciado: "En la sucesión $\\tfrac{1}{3};\\ 2;\\ \\tfrac{2}{3};\\ 4;\\ 1;\\ 6;\\ \\tfrac{4}{3};\\ x;\\ y$, halla $x + y$.",
      opciones: ["$\\tfrac{29}{3}$", "$9$", "$10$", "$\\tfrac{31}{3}$", "$\\tfrac{26}{3}$"], correcta: "A",
      solucion: "Son dos sucesiones intercaladas: $\\tfrac13, \\tfrac23, 1, \\tfrac43, \\tfrac53$ (suma $\\tfrac13$) y $2, 4, 6, 8$ (suma 2). Entonces $x = 8$, $y = \\tfrac53$ y $x+y = \\tfrac{29}{3}$." },
    { curso: "Razonamiento Matemático", areas: ["biomedicas"],
      enunciado: "Para determinar la edad de Carla se tiene la siguiente información:",
      items: ["Carla tiene la cuarta parte de la edad de su padre.", "Hace 6 años, el padre de Carla tenía 30 años."],
      enunciado2: "Para responder:",
      opciones: ["La información I es suficiente.", "La información II es suficiente.", "Cada información, por separado, es suficiente.", "Es necesario emplear ambas informaciones.", "La información brindada es insuficiente."], correcta: "D",
      solucion: "Con II, el padre tiene 36 años; con I, Carla tiene $36 \\div 4 = 9$. Se necesitan ambas." },
    { curso: "Razonamiento Matemático", areas: ["biomedicas"],
      enunciado: "En una encuesta a 150 personas se obtuvo: 50 son adultos mayores, 70 son jóvenes y 80 son mujeres; de estas mujeres, 20 son adultas mayores y 40 son jóvenes. ¿Cuántos varones no son jóvenes ni adultos mayores?",
      opciones: ["20", "15", "10", "25", "30"], correcta: "C",
      solucion: "Varones: 70. Varones adultos mayores: $50-20=30$; varones jóvenes: $70-40=30$. Varones de otra edad: $70-30-30=10$." },

    { curso: "Geometría", areas: ["biomedicas"],
      enunciado: "En un triángulo rectángulo, la hipotenusa mide 20 m y la suma de los catetos es 28 m. Halla la longitud de la proyección del cateto menor sobre la hipotenusa.",
      opciones: ["12,8 m", "7,2 m", "6 m", "9,6 m", "8 m"], correcta: "B",
      solucion: "$a+b=28$ y $a^2+b^2=400 \\Rightarrow ab=\\dfrac{28^2-400}{2}=192$: los catetos son 12 y 16. Proyección del menor: $\\dfrac{12^2}{20}=7{,}2$ m." },
    { curso: "Álgebra", areas: ["biomedicas"],
      enunciado: "La diferencia entre $A$ y $B$ es directamente proporcional a $C^2$ e inversamente proporcional a $D$. Cuando $A$ es el cuádruple de $B$ y $C = 3$, se tiene $D = 6$. ¿Cuánto vale $D$ cuando $A$ es el triple de $B$ y $C = 2$?",
      opciones: ["6", "8", "$\\tfrac{3}{2}$", "4", "9"], correcta: "D",
      solucion: "$\\dfrac{(A-B)D}{C^2}=k$. Primer caso: $\\dfrac{3B\\cdot 6}{9}=2B$. Segundo caso: $\\dfrac{2B\\cdot D}{4}=2B \\Rightarrow D=4$." },
    { curso: "Álgebra", areas: ["biomedicas"],
      enunciado: "Mario tiene $t$ años y la edad de Lucía es $p$ veces la de Mario. ¿Dentro de cuántos años la edad de Lucía será $q$ veces la de Mario?",
      opciones: ["$\\dfrac{t(q-p)}{q-1}$", "$\\dfrac{p(q-1)}{t-1}$", "$\\dfrac{t(p-q)}{q-1}$", "$\\dfrac{q(p-t)}{t-1}$", "$\\dfrac{p(t-q)}{t-1}$"], correcta: "C",
      solucion: "Hoy Lucía tiene $pt$. Dentro de $x$ años: $pt + x = q(t+x) \\Rightarrow x(1-q) = qt - pt \\Rightarrow x = \\dfrac{t(p-q)}{q-1}$." },
    { curso: "Álgebra", areas: ["biomedicas"],
      enunciado: "Indica si cada proposición es verdadera (V) o falsa (F), con $x \\in \\mathbb{R}$:",
      items: ["Si $3^x = 81$, entonces $x = 4$.", "Si $x^3 = 2^3$, entonces $x = 2$.", "Si $x^4 = 3^4$, entonces $x = 3$."],
      opciones: ["VFV", "VVF", "FVV", "VVV", "FFV"], correcta: "B",
      solucion: "I: $3^4=81$, V. II: en los reales, $x^3=8$ solo se cumple con $x=2$, V. III: $x^4=81$ se cumple con $x=3$ y con $x=-3$, F." },
    { curso: "Trigonometría", areas: ["biomedicas"],
      enunciado: "El dominio de la función $y = \\operatorname{arcsen}(3x)$ es:",
      opciones: ["$]-1;\\,1[$", "$[-1;\\,1]$", "$\\left[-\\tfrac{1}{3};\\,\\tfrac{1}{3}\\right]$", "$\\left]-\\tfrac{1}{3};\\,\\tfrac{1}{3}\\right[$", "$\\left[-\\tfrac{\\pi}{2};\\,\\tfrac{\\pi}{2}\\right]$"], correcta: "C",
      solucion: "Debe cumplirse $-1 \\le 3x \\le 1$, es decir, $-\\tfrac13 \\le x \\le \\tfrac13$." },
    { curso: "Filosofía", areas: ["biomedicas"],
      enunciado: "La disciplina filosófica que estudia los principios de la moral y la conducta humana es la:",
      opciones: ["Lógica", "Estética", "Epistemología", "Ontología", "Ética"], correcta: "E",
      solucion: "La ética es la rama de la filosofía que estudia la moral y la conducta humana." }
    ]
  }

  // ---------- PLANTILLA PARA UN EXAMEN NUEVO ----------
  // 1) Borra las dos barras "//" del inicio de cada línea de abajo.
  // 2) Pon una coma después de la llave "}" que cierra el examen anterior.
  // 3) Cambia los datos y agrega las preguntas que quieras.
  //
  // {
  //   id: "unsa-ordinario-2008-1",
  //   nombre: "Ordinario 2008 – I Fase",
  //   anio: 2008,
  //   minutos: 120,
  //   fuente: "Preguntas del Examen Ordinario 2008 – I Fase de la Universidad Nacional de San Agustín de Arequipa. Uso gratuito con fines de práctica, con autorización de la UNSA.",
  //   preguntas: [
  //     { curso: "Biología", areas: ["biomedicas", "ingenierias"],
  //       enunciado: "Escribe aquí la pregunta",
  //       opciones: ["alternativa A", "alternativa B", "alternativa C", "alternativa D", "alternativa E"],
  //       correcta: "B",
  //       solucion: "Explicación opcional" }
  //   ]
  // }
  ]
};
