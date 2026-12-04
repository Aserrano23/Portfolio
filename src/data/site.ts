// Datos y textos del sitio. Todo el copy comercial vive aquí:
// para cambiar un mensaje se edita este archivo, no hace falta tocar los componentes.

export const SITE = {
  name: "AsDev",
  legalName: "Adrián Serrano — AsDev",
  url: "https://asdev.es",
  claim: "Software de gestión a medida para negocios",
  email: "adrian@asdev.es",
  phone: "624181206",
  phoneIntl: "+34624181206",
  whatsapp: "https://wa.me/34624181206",
  city: "Benicàssim, Castellón",
  formAction: "https://usebasin.com/f/f043f1b3f374",
  social: {
    linkedin: "https://www.linkedin.com/in/adrian-serrano-castillo-90149712a",
    github: "https://github.com/Aserrano23",
    instagram: "https://instagram.com/adrianserrano23",
    telegram: "https://t.me/Aserrano23",
  },
};

export const NAV = [
  { label: "Servicios", href: "/servicios" },
  { label: "Digitalización", href: "/digitalizacion" },
  { label: "Proyectos", href: "/proyectos" },
  { label: "Blog", href: "/blog" },
];

/* ---------------------------------------------------------------- */

export const SINTOMAS = [
  "Las citas te entran por WhatsApp a las once de la noche y las apuntas donde puedes.",
  "Tu base de clientes es un Excel que solo entiendes tú.",
  "Probaste un programa del sector y acabaste adaptándote tú a él.",
  "Cada semana se te escapa algún hueco, algún aviso o alguna factura.",
];

export const SERVICIOS = [
  {
    icon: "calendar",
    href: null as string | null,
    title: "Software de gestión a medida",
    desc:
      "Agenda, ficha de cliente, historial, avisos y cobros en un solo sitio, montados sobre tu forma de trabajar y no sobre la de un programa genérico.",
    bullets: ["Multiusuario con permisos", "Tu marca y tu vocabulario", "Datos exportables siempre"],
  },
  {
    icon: "clock",
    href: null as string | null,
    title: "Reservas online",
    desc:
      "Tus clientes reservan solos, a cualquier hora, y reciben recordatorio automático. Menos llamadas, menos huecos vacíos y menos ausencias.",
    bullets: ["Disponibilidad real por profesional", "Recordatorios por email, SMS o WhatsApp", "Enlace propio o integrado en tu web"],
  },
  {
    icon: "globe",
    href: "/webs" as string | null,
    title: "Webs que traen clientes",
    desc:
      "No un folleto bonito: un formulario que filtra lo que no te interesa, presupuesto orientativo, tus reseñas de Google y una agenda detrás.",
    bullets: ["Formulario que cualifica al cliente", "Reseñas y galería de trabajos", "Panel para ver y gestionar lo que entra"],
  },
  {
    icon: "link",
    href: "/digitalizacion" as string | null,
    title: "Integraciones y automatismos",
    desc:
      "Para que la información deje de copiarse a mano entre WhatsApp, el Excel, el TPV, la agenda y la gestoría.",
    bullets: ["Facturación y cobros", "Avisos automáticos", "Informes de lo que de verdad miras"],
  },
];

export const SECTORES = [
  {
    title: "Clínicas y centros de salud",
    desc: "Fisioterapia, osteopatía, podología, psicología, nutrición. Agenda por profesional, historial y recordatorios.",
    href: "/clinicas",
    destacado: false,
  },
  {
    title: "Centros deportivos",
    desc: "Reserva de clases, control de plazas, bonos y seguimiento de socios.",
    href: null,
    destacado: false,
  },
  {
    title: "Servicios a domicilio",
    desc: "Limpiezas, reformas, mantenimiento, instalaciones. Presupuestos, visitas de valoración y partes de trabajo.",
    href: null,
    destacado: false,
  },
  {
    title: "Estética y bienestar",
    desc: "Peluquerías, uñas, centros de estética. Reservas, servicios, bonos y ficha de cliente.",
    href: null,
    destacado: false,
  },
  {
    title: "Comercio y talleres",
    desc: "Presupuestos, órdenes de trabajo, avisos al cliente y control de lo que entra y sale.",
    href: null,
    destacado: false,
  },
  {
    title: "Academias y formación",
    desc: "Matrículas, grupos, horarios, cuotas y comunicación con las familias.",
    href: null,
    destacado: false,
  },
];


export const PROCESO = [
  {
    n: "1",
    title: "Llamada de 30 minutos",
    desc: "Me cuentas cómo trabajas hoy y qué se te está atascando. Gratis y sin compromiso. Si creo que no te hace falta un desarrollo a medida, te lo digo en esa misma llamada.",
  },
  {
    n: "2",
    title: "Propuesta cerrada por escrito",
    desc: "Alcance detallado, precio fijo y plazo fijo. Sabes exactamente qué entra, qué no entra y cuánto cuesta antes de comprometer un euro.",
  },
  {
    n: "3",
    title: "Desarrollo con entregas semanales",
    desc: "Cada semana ves avances reales y puedes probarlos. Nada de desaparecer dos meses y volver con una sorpresa.",
  },
  {
    n: "4",
    title: "Puesta en marcha y garantía",
    desc: "Migración de tus datos, formación para ti y tu equipo, y tres meses de garantía sobre lo entregado.",
  },
];

export const PRECIOS = [
  {
    title: "Web que capta clientes",
    desc: "Web corporativa, galería de trabajos, reseñas, formulario que cualifica y panel para gestionar lo que entra.",
    plazo: "2-3 semanas",
  },
  {
    title: "Reservas online y agenda",
    desc: "Reserva autónoma para tus clientes, disponibilidad real por profesional y recordatorios automáticos.",
    plazo: "3-5 semanas",
  },
  {
    title: "Software de gestión completo",
    desc: "Todo lo anterior más ficha de cliente, historial, cobros, informes y usuarios con permisos.",
    plazo: "6-8 semanas",
    destacado: true,
  },
];

// Condiciones que sí conviene decir en abierto: son confianza, no precio.
export const CONDICIONES = [
  "Precio cerrado por escrito antes de empezar. Si no cambia el alcance, no cambia el precio.",
  "Pago 50 % al inicio y 50 % a la entrega.",
  "Tres meses de garantía sobre lo entregado.",
  "Sin cuota obligatoria. El mantenimiento es opcional y el alojamiento va a precio de coste.",
];

export const FAQ = [
  {
    q: "¿Por qué a medida y no un programa del sector de 30 € al mes?",
    a: "Si un programa del sector te encaja, cómpralo: te va a salir más barato y te lo diré yo mismo en la primera llamada. Esto tiene sentido cuando ya has probado uno y te falta algo, cuando tu forma de trabajar no cabe en el molde, o cuando pagar una cuota cada mes durante diez años sale más caro que hacerlo una vez.",
  },
  {
    q: "¿Me quedo atado a una cuota mensual?",
    a: "No. El desarrollo se paga una vez y el software es tuyo. El mantenimiento es opcional y, si no lo quieres, cualquier cambio posterior se presupuesta aparte. Lo único que sí tiene coste recurrente es el alojamiento, y te lo paso a precio de coste, sin margen.",
  },
  {
    q: "¿De quién son los datos y el código?",
    a: "Tuyos. Los datos son de tu negocio y te los puedes llevar exportados cuando quieras. Una vez abonado el proyecto dispones del código fuente y de los derechos de uso y explotación de lo desarrollado para ti, con la salvedad de las librerías y servicios de terceros, que se rigen por sus propias licencias. Y te entrego la documentación para que otro programador pueda continuarlo.",
  },
  {
    q: "Eres uno solo. ¿Qué pasa si desapareces?",
    a: "Es la pregunta correcta y te la respondo con hechos, no con promesas: el alojamiento puede ir a tu nombre, los datos son exportables en formatos estándar, el código está documentado y usa tecnologías comunes. Si mañana no estoy, cualquier desarrollador puede coger el proyecto donde lo dejé.",
  },
  {
    q: "¿Trabajas solo en Castellón?",
    a: "Estoy en Benicàssim y trabajo con toda España. Las reuniones son por videollamada y funcionan igual de bien; si estás por la zona, nos vemos en persona cuando haga falta.",
  },
  {
    q: "Manejo datos de salud. ¿Cómo queda el RGPD?",
    a: "El software incorpora las medidas técnicas desde el diseño: acceso por usuario y rol, protección de credenciales, copias de seguridad y medidas de protección de la información. El responsable del tratamiento sigue siendo tu negocio, como pasa también con cualquier programa que contrates, y firmamos los documentos de tratamiento de datos que correspondan. Lo que no incluyo es asesoramiento jurídico ni certificación normativa: eso lo lleva tu asesor.",
  },
];

/* ---------------------------------------------------------------- */

export type Proyecto = {
  name: string;
  kind: string;
  year?: string;
  web3?: boolean;
  desc: string;
  work: string[];
  url?: string;
  img?: string;
  tag?: "producto" | "cliente" | "archivo";
};

// NOTA Adrián: los años son una estimación mía. Confírmalos o bórralos: el campo
// `year` es opcional y la tarjeta no lo muestra si falta.
export const PROYECTOS_PRINCIPALES: Proyecto[] = [
  {
    name: "Esmalta",
    kind: "SaaS propio · Uñas y estética",
    year: "2026",
    desc: "Plataforma de gestión para profesionales de las uñas. En producción y con clientas pagando.",
    work: ["Producto completo", "Reservas y agenda", "Suscripciones y cobros"],
    url: "https://esmalta.es",
    img: "/assets/images/proyectos/esmalta.jpg",
    tag: "producto",
  },
  {
    name: "WodTeam",
    kind: "SaaS propio · Entrenamiento funcional",
    year: "2024",
    desc: "Plataforma para centros de entrenamiento funcional e híbrido: gestión, reservas de clase y comunidad de atletas.",
    work: ["Reservas y listas de espera", "Pagos y suscripciones", "Entrenamientos y comunidad"],
    url: "https://wodteam.com",
    img: "/assets/images/proyectos/wodteam.jpg",
    tag: "producto",
  },
  {
    name: "Infinitum Salud",
    kind: "Cliente · Psicología y nutrición, Castellón",
    desc: "Llevo la web de este centro de salud con mantenimiento mensual: rediseños, contenido y los cambios que pide el equipo.",
    work: ["Mantenimiento mensual", "Rediseño de secciones", "Blog y contenido"],
    url: "https://infinitumsalud.es",
    img: "/assets/images/proyectos/infinitumsalud.jpg",
    tag: "cliente",
  },
  {
    name: "HY MOVE",
    kind: "Cliente · Entrenamiento funcional, Castellón",
    year: "2025",
    desc: "Centro de entrenamiento funcional e híbrido. Web completa con reserva de clase online y la clase de prueba como gancho de captación.",
    work: ["Web corporativa", "Reserva de clase online", "Captación de la clase de prueba"],
    url: "https://hymove.es",
    img: "/assets/images/proyectos/hymove.jpg",
    tag: "cliente",
  },
  {
    name: "The Box Castellón",
    kind: "Cliente · Box de crosstraining, Castellón",
    year: "2024",
    desc: "Web para un box de crosstraining, con reserva de clase online para captar nuevos socios.",
    work: ["Web corporativa", "Reserva de clase online", "Horarios y tarifas"],
    url: "https://theboxcastellon.com",
    img: "/assets/images/proyectos/theboxcastellon.jpg",
    tag: "cliente",
  },
  {
    name: "Barrio Santo Ink",
    kind: "Cliente · Estudio de tatuaje y barbería, Castellón",
    desc: "Estudio de tatuaje, piercing, láser y barbería. Web con las áreas del estudio, galería de trabajos y contacto.",
    work: ["Web corporativa", "Galería de trabajos", "Áreas del estudio y contacto"],
    url: "https://barriosantoink.com",
    img: "/assets/images/barriosantoink.png",
    tag: "cliente",
  },
];

export const PROYECTOS_ARCHIVO: Proyecto[] = [
  {
    name: "Cryptospace",
    kind: "Proyecto propio · Cofundador y CTO",
    desc: "Comunidad cripto de Castellón que cofundé y donde ejercí de CTO: eventos presenciales, formación sobre blockchain y desarrollo del producto.",
    work: ["Cofundador y CTO", "Web y contratos inteligentes", "Formación y eventos"],
    img: "/assets/images/cryptospace.png",
    tag: "archivo",
    web3: true,
  },
  {
    name: "Aloha DeFi",
    kind: "En empresa · Web3 y contratos inteligentes",
    desc: "Token propio y un sistema de sobres del que salían los personajes jugables de S.U.R.F. Invaders.",
    work: ["Contratos de apertura con aleatoriedad", "Interfaz de sobres", "Integración web3"],
    img: "/assets/images/alohadefi.png",
    tag: "archivo",
    web3: true,
  },
  {
    name: "S.U.R.F. Invaders",
    kind: "En empresa · Juego web con recompensas",
    desc: "El juego de la misma compañía que Aloha DeFi: clasificación por puntuación y recompensas al cerrar cada periodo.",
    work: ["Trabajo sobre el juego", "Clasificación y recompensas", "Personajes de Aloha"],
    img: "/assets/images/surfInvaders.png",
    tag: "archivo",
    web3: true,
  },
  {
    name: "888HongBao",
    kind: "En empresa · Desarrollo completo",
    desc: "Los sobres rojos de la tradición china, con fondos sobre la red Tron.",
    work: ["Contratos inteligentes sobre Tron", "Interfaz completa", "Animaciones de apertura"],
    img: "/assets/images/888hongbao.png",
    tag: "archivo",
    web3: true,
  },
  {
    name: "zkMakers",
    kind: "En empresa · Interfaz",
    desc: "Plataforma de pools de liquidez.",
    work: ["Interfaz completa"],
    img: "/assets/images/zkmakers.png",
    tag: "archivo",
    web3: true,
  },
  {
    name: "Onboard",
    kind: "En empresa · Interfaz",
    desc: "Compra de tokens de una red cripto con tarjeta, sin pasar por un exchange.",
    work: ["Interfaz completa"],
    img: "/assets/images/onboard.png",
    tag: "archivo",
    web3: true,
  },
  {
    name: "Secretos de Asia",
    kind: "Cliente · Retiros y publicaciones",
    desc: "Web corporativa para una clienta que organiza retiros y publica libros sobre ayurveda.",
    work: ["Web corporativa completa", "Formularios de contacto"],
    img: "/assets/images/secretosdeasia.png",
    tag: "archivo",
  },
];
