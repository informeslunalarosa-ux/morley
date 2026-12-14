// =============================================================
//  CONFIGURACIÓN DEL SITIO — Centro Educativo Luna La Rosa
//  Este es el ÚNICO archivo que necesitas editar para publicar.
// =============================================================
window.MORLEY_CONFIG = {
  // 1) Pega aquí la URL de tu Web App de Google Apps Script
  //    (termina en /exec). Mientras esté vacía, el sitio funciona
  //    en "modo demostración" y guarda todo solo en este navegador.
  API_URL: "https://script.google.com/macros/s/AKfycbzytbvUpJyFl9Q8QzokfVUO5cbGEQcUeqZBueP5_UiWwqUbPqkwTRTe7l34zGD11Uckag/exec",

  // 2) Datos de contacto
  WHATSAPP: "51933746807",          // código de país + número, sin + ni espacios
  TELEFONO: "933 746 807",
  CORREO: "informes.lunalarosa@gmail.com",
  DIRECCION: "Azángaro, Puno",      // cuando tengas el local, pon la dirección completa
  // Redes sociales: vacías ("") no se muestran; pega el enlace cuando las crees
  FACEBOOK: "",
  TIKTOK: "",
  INSTAGRAM: "",

  // 3) Ciclo actual
  CICLO: "Ciclo Verano Intensivo 2027",
  INICIO_CLASES: "4 de enero de 2027",
  INICIO_CICLO: "2027-01-04",       // el carnet del 1.er mes vence el mismo día del mes siguiente (4 de febrero)
  // Código de alumno = prefijo del ciclo + últimos 4 dígitos del DNI (igual que en apps-script/Codigo.gs)
  PREFIJOS: { "Ciclo Preuniversitario": "202701", "Ciclo Escolar": "202702", "Ciclo Universitario": "202703" },

  // 4) Pago de la matrícula (igual que en apps-script/Codigo.gs)
  MATRICULA: 30,
  MATRICULA_GRATIS: true,           // true mientras haya promoción: solo se paga el primer mes
  YAPE_NUMERO: "",                  // número de Yape/Plin para pagar; vacío = se pide por WhatsApp
  YAPE_TITULAR: ""                  // nombre que aparece en Yape/Plin
};
