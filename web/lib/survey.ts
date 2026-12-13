// The Small Business Advertising Survey (owner decisions 2026-12-13): four pain-point questions, always open.
// (The budget question was dropped by the owner and replaced by the confidence and streaming TV questions.)
// Answers feed the quarterly Small Business Advertising Intelligence Report (counted only in aggregate, and only
// for people who leave "Count my answers" ticked). Finishing it earns the free ad credit (CREDIT_PCT of what the
// business pays when it opens its account, unlocked at half spent). The answer values saved are the English ones,
// so a quarter's report counts both languages together.
import { CREDIT_PCT, MIN_BUDGET } from "./site";

export type Question = { id: "acquire" | "obstacle" | "confidence" | "ctv_barrier"; en: string; es: string; options: [string, string][];
  /** Pick up to this many, ranked by the order tapped (owner decision 2026-12-13: Q1 allows up to 3). */
  rank?: number; hint?: [string, string] };

export const QUESTIONS: Question[] = [
  {
    id: "acquire",
    en: "How does your business currently acquire most of its customers?",
    es: "¿Cómo consigue su negocio la mayoría de sus clientes hoy?",
    rank: 3,
    hint: ["Pick up to 3, in order of importance. Tap your biggest source first.", "Elija hasta 3, en orden de importancia. Toque primero su fuente principal."],
    options: [
      ["Referrals and word of mouth", "Referencias y recomendaciones"],
      ["Google/search advertising", "Anuncios en Google o buscadores"],
      ["Social media advertising", "Anuncios en redes sociales"],
      ["Traditional media", "Medios tradicionales"],
      ["Little to no paid advertising", "Poca o ninguna publicidad pagada"],
    ],
  },
  {
    id: "obstacle",
    en: "What is your biggest obstacle to acquiring more customers?",
    es: "¿Cuál es su mayor obstáculo para conseguir más clientes?",
    options: [
      ["Advertising costs", "El costo de la publicidad"],
      ["Reaching the right audience", "Llegar a la audiencia correcta"],
      ["Generating qualified leads", "Conseguir prospectos calificados"],
      ["Measuring advertising performance", "Medir los resultados de la publicidad"],
      ["Not knowing where to advertise", "No saber dónde anunciarse"],
    ],
  },
  {
    id: "confidence",
    en: "How confident are you that your advertising is actually paying off?",
    es: "¿Qué tan seguro está de que su publicidad realmente está dando resultados?",
    options: [
      ["Very confident", "Muy seguro"],
      ["Somewhat confident", "Algo seguro"],
      ["Not really", "No mucho"],
      ["No idea", "No tengo idea"],
    ],
  },
  {
    id: "ctv_barrier",
    en: "What's held you back from advertising on streaming TV?",
    es: "¿Qué le ha impedido anunciarse en TV por streaming?",
    options: [
      ["Too expensive", "Es muy caro"],
      ["Too complicated", "Es muy complicado"],
      ["Didn't know I could", "No sabía que podía"],
      ["Not sure it would work", "No estoy seguro de que funcione"],
    ],
  },
];

export const validAnswer = (id: Question["id"], v: string) => QUESTIONS.find((q) => q.id === id)!.options.some(([en]) => en === v);

/** The credit on the minimum budget, for headlines: $150 on $750. */
export const MIN_CREDIT = Math.round((MIN_BUDGET * CREDIT_PCT) / 100);

/** The offer's terms, shown on the survey page and its result. */
export const TERMS = {
  en: [
    "Answer the four-question survey, then open your DSP Connect account with the same email within 90 days.",
    `Your credit is ${CREDIT_PCT}% of the ad budget you pay when you open your account ($${MIN_CREDIT} on the $${MIN_BUDGET} minimum). No cap.`,
    `The minimum paid ad budget is $${MIN_BUDGET}.`,
    "The credit is added once you have spent half of what you paid, and is used after your paid budget.",
    "One credit per business. Not redeemable for cash and not transferable.",
    "If you are refunded, any credit not yet used is cancelled.",
    "We may change or end this offer for future survey answers at any time; credits already earned are honored.",
  ],
  es: [
    "Responda la encuesta de cuatro preguntas y abra su cuenta de DSP Connect con el mismo correo dentro de 90 días.",
    `Su crédito es el ${CREDIT_PCT}% del presupuesto de anuncios que pague al abrir su cuenta ($${MIN_CREDIT} sobre el mínimo de $${MIN_BUDGET}). Sin tope.`,
    `El presupuesto de anuncios pagado mínimo es de $${MIN_BUDGET}.`,
    "El crédito se agrega cuando haya invertido la mitad de lo que pagó, y se usa después de su presupuesto pagado.",
    "Un crédito por negocio. No se canjea por dinero y no es transferible.",
    "Si recibe un reembolso, se cancela el crédito que no se haya usado.",
    "Podemos cambiar o terminar esta oferta para respuestas futuras en cualquier momento; los créditos ya ganados se respetan.",
  ],
};

// ---- The scorecard (ScoreApp-style): an instant Ad Confidence Score and insights written for each answer. ----
// The score measures how clearly a business can see where its customers come from and whether its advertising works.
// It never predicts results. Q4 (streaming TV) is not scored; it shapes the streaming TV insight.
const POINTS: Partial<Record<Question["id"], Record<string, number>>> = {
  acquire: { "Google/search advertising": 22, "Social media advertising": 22, "Traditional media": 15, "Referrals and word of mouth": 10, "Little to no paid advertising": 0 },
  obstacle: { "Advertising costs": 20, "Reaching the right audience": 15, "Generating qualified leads": 15, "Measuring advertising performance": 5, "Not knowing where to advertise": 5 },
  confidence: { "Very confident": 40, "Somewhat confident": 25, "Not really": 10, "No idea": 0 },
};
const MAX = 90;

/** Single answers by question; for a ranked question the value is the first pick, and `acquire_ranked` holds all picks in order. */
export type Answers = Record<Question["id"], string> & { acquire_ranked?: string[] };

export function score(a: Answers): number {
  // Q1 scores the top pick, plus 5 for each further channel they rely on (a spread is clearer than one source), up to 30.
  const extra = Math.max(0, (a.acquire_ranked?.length || 1) - 1) * 5;
  const got = (Object.keys(POINTS) as Question["id"][]).reduce((n, k) => n + (k === "acquire" ? Math.min(30, (POINTS.acquire![a.acquire] ?? 0) + extra) : (POINTS[k]![a[k]] ?? 0)), 0);
  return Math.round((got / MAX) * 100);
}

export type Tier = { key: "strong" | "middle" | "low"; en: string; es: string; summary: [string, string] };
export function tier(s: number): Tier {
  if (s >= 70) return { key: "strong", en: "Strong foundation", es: "Base sólida", summary: [
    "You know where your customers come from and you can see what's working. The opportunity now is reach, putting your business in front of more of the right people.",
    "Sabe de dónde vienen sus clientes y puede ver lo que funciona. La oportunidad ahora es el alcance, llegar a más de las personas correctas."] };
  if (s >= 40) return { key: "middle", en: "Room to sharpen", es: "Hay espacio para mejorar", summary: [
    "Some of your advertising is working, but you can't fully see which part. Clearer tracking and better targeting would let every dollar do more.",
    "Parte de su publicidad funciona, pero no puede ver bien cuál. Un mejor seguimiento y una segmentación más precisa harían rendir más cada dólar."] };
  return { key: "low", en: "Flying blind", es: "Sin visibilidad", summary: [
    "Right now it's hard to tell where your customers come from or whether advertising is paying off. That's common, and it's the easiest place to make progress.",
    "Hoy es difícil saber de dónde vienen sus clientes o si la publicidad da resultado. Es muy común, y es donde más fácil se avanza."] };
}

/** One insight per answer: what it usually means, and what to do about it. */
const INSIGHTS: Record<string, [string, string]> = {
  // Q1
  "Referrals and word of mouth": ["Referrals are your best customers, but you can't turn them up when you need more. Advertising to people who look like them makes that growth something you control.", "Las referencias le traen a sus mejores clientes, pero no puede aumentarlas cuando necesita más. Anunciarse a personas parecidas a ellos le da control sobre ese crecimiento."],
  "Google/search advertising": ["Search catches people who are already looking. Streaming TV and video reach the much larger group who would buy but haven't searched yet.", "Los buscadores captan a quienes ya están buscando. La TV por streaming y el video llegan al grupo mucho más grande que compraría pero aún no ha buscado."],
  "Social media advertising": ["Social ads compete with everyone else's feed. Streaming TV puts you on the biggest screen in the house, where your ad is the only thing on.", "Los anuncios en redes compiten con todo lo demás. La TV por streaming lo pone en la pantalla más grande de la casa, donde su anuncio es lo único que se ve."],
  "Traditional media": ["Streaming TV keeps the reach of TV and radio, and adds what they can't. You can target by area and audience, and count what happened after people saw your ad.", "La TV por streaming conserva el alcance de la TV y la radio y agrega lo que ellas no pueden. Puede segmentar por zona y audiencia, y contar lo que pasó después de ver su anuncio."],
  "Little to no paid advertising": ["You're starting with a clean slate, which means no wasted spend to undo. A small, well-targeted start shows you quickly what your customers respond to.", "Empieza desde cero, sin gasto desperdiciado que corregir. Un comienzo pequeño y bien dirigido le muestra rápido a qué responden sus clientes."],
  // Q2
  "Advertising costs": ["Cost usually hurts most when ads reach the wrong people. Narrow targeting by area, age and interest means you pay to reach the people who could actually buy.", "El costo duele más cuando los anuncios llegan a las personas equivocadas. Segmentar por zona, edad e intereses hace que pague por llegar a quienes realmente pueden comprar."],
  "Reaching the right audience": ["Write down who your best customers are. Where do they live, how old are they, what do they watch and read? Most ad platforms can target all of that, but only if you know it first.", "Escriba quiénes son sus mejores clientes. ¿Dónde viven, qué edad tienen, qué ven y leen? La mayoría de las plataformas de anuncios pueden segmentar todo eso, pero solo si usted lo sabe primero."],
  "Generating qualified leads": ["Quality comes from who you reach and what you ask them to do. A clear offer, shown only to the right audience, filters out people who were never going to buy.", "La calidad viene de a quién llega y qué les pide hacer. Una oferta clara, mostrada solo a la audiencia correcta, filtra a quienes nunca iban a comprar."],
  "Measuring advertising performance": ["If you can't measure it, you can't improve it. Setting up tracking on your website before anything runs means every campaign tells you what it did.", "Si no lo puede medir, no lo puede mejorar. Configurar el seguimiento en su sitio antes de empezar hace que cada campaña le diga lo que logró."],
  "Not knowing where to advertise": ["Start with where your best customers already spend their time, not with where everyone else advertises. Then test one or two channels at a time, so you can tell which one is working.", "Empiece por dónde pasan el tiempo sus mejores clientes, no por dónde se anuncian todos. Luego pruebe uno o dos canales a la vez, para saber cuál funciona."],
  // Q3
  "Very confident": ["You already measure what matters, which puts you ahead of most businesses. You're ready to test new channels and judge them on the same numbers.", "Ya mide lo que importa, y eso lo pone por delante de la mayoría. Está listo para probar canales nuevos y juzgarlos con los mismos números."],
  "Somewhat confident": ["\"Somewhat\" usually means some channels are tracked and some aren't. Closing that gap is the fastest way to stop spending on what doesn't work.", "\"Algo\" suele significar que algunos canales se miden y otros no. Cerrar esa brecha es la forma más rápida de dejar de gastar en lo que no funciona."],
  "Not really": ["You're not alone. Many owners can't tell which ads bring customers. Start by putting tracking on your website, so every channel is judged on what happened after people saw the ad.", "No es el único. Muchos dueños no saben qué anuncios les traen clientes. Empiece por poner seguimiento en su sitio web, para juzgar cada canal por lo que pasó después de ver el anuncio."],
  "No idea": ["That's the most honest answer, and the most common. The first step isn't spending more. It's being able to see what happens after someone sees your ad.", "Es la respuesta más honesta, y la más común. El primer paso no es gastar más, sino poder ver qué pasa después de que alguien ve su anuncio."],
  // Q4
  "Too expensive": ["Streaming TV used to need big contracts. Today it can be bought in small amounts and aimed at one city or zip code, so a test doesn't have to be a big bet.", "La TV por streaming antes requería grandes contratos. Hoy se puede comprar en montos pequeños y dirigir a una sola ciudad o código postal, así que una prueba no tiene que ser una gran apuesta."],
  "Too complicated": ["It has more moving parts than a social post. You need a short video, an audience, an area and tracking. Get those four right and the rest is mostly setup.", "Tiene más partes que una publicación en redes. Necesita un video corto, una audiencia, una zona y el seguimiento. Si esas cuatro están bien, lo demás es casi todo configuración."],
  "Didn't know I could": ["Most small businesses don't. Ads on the streaming apps people watch on their TVs can be aimed at a single area and audience, the same way online ads are.", "La mayoría de las pequeñas empresas no lo sabe. Los anuncios en las apps de streaming que la gente ve en su TV se pueden dirigir a una sola zona y audiencia, igual que los anuncios en internet."],
  "Not sure it would work": ["Fair question, and no one can promise it will. The honest way to find out is a small, tracked test in one area, judged on what happened after people saw the ad.", "Buena pregunta, y nadie puede prometer que funcione. La forma honesta de saberlo es una prueba pequeña y medida en una zona, juzgada por lo que pasó después de ver el anuncio."],
};

export function insights(a: Answers, lang: "en" | "es"): { q: string; answer: string; lines: string[]; text: string }[] {
  return QUESTIONS.map((q) => {
    const label = (v: string) => { const o = q.options.find(([en]) => en === v); return o ? (lang === "es" ? o[1] : o[0]) : v; };
    const i = INSIGHTS[a[q.id]];
    const picks = q.rank && a.acquire_ranked?.length ? a.acquire_ranked : null;
    const lines = picks && picks.length > 1 ? picks.map((v, n) => `${n + 1}. ${label(v)}`) : [label(a[q.id])];
    return { q: lang === "es" ? q.es : q.en, answer: lines.join(", "), lines, text: i ? i[lang === "es" ? 1 : 0] : "" };
  });
}

// ---- How you compare (owner decision 2026-12-13: show a benchmark from day one). ----
// Until the Small Business Ad Confidence Index has enough answers of its own, each result is compared with published
// research, named on the page. Only real, sourced figures; never a made-up percentile.
export const BENCH_SOURCES: [string, string] = [
  "Sources. Constant Contact, Small Business Now report, 2025, a survey of 2,500 small businesses. PYMNTS Intelligence, SMB Growth Report, 2025.",
  "Fuentes. Constant Contact, informe Small Business Now, 2025, encuesta a 2,500 pequeñas empresas. PYMNTS Intelligence, SMB Growth Report, 2025.",
];

export function benchmarks(a: Answers, lang: "en" | "es"): string[] {
  const es = lang === "es"; const out: string[] = [];
  if (a.confidence === "Very confident") out.push(es
    ? "Está en el grupo de arriba. Solo el 18% de los dueños de pequeñas empresas se siente muy seguro de su marketing, frente al 27% del año anterior."
    : "You're in the top group. Only 18% of small business owners feel very confident in their marketing, down from 27% the year before.");
  else if (a.confidence === "Somewhat confident") out.push(es
    ? "Está en buena compañía. Solo el 18% de los dueños de pequeñas empresas se siente muy seguro de su marketing, así que la mayoría está donde usted está o más abajo."
    : "You're in good company. Only 18% of small business owners feel very confident in their marketing, so most are where you are or lower.");
  else if (a.confidence) out.push(es
    ? "No es el único. Solo el 18% de los dueños de pequeñas empresas se siente muy seguro de su marketing, frente al 27% del año anterior."
    : "You're not alone. Only 18% of small business owners feel very confident in their marketing, down from 27% the year before.");
  if ((a.acquire_ranked || [a.acquire]).includes("Referrals and word of mouth")) out.push(es
    ? "El 63% de las pequeñas empresas que están ganando clientes dice que las recomendaciones son clave para su crecimiento. Usted está en la mayoría."
    : "63% of growing small businesses say word of mouth is key to winning new customers. You're in the majority.");
  if (a.obstacle === "Measuring advertising performance" || a.obstacle === "Not knowing where to advertise" || a.confidence === "No idea") out.push(es
    ? "El 23% de los dueños de pequeñas empresas dice que su mayor frustración es no saber qué está dando resultados."
    : "23% of small business owners say their biggest frustration is not knowing what's driving results.");
  return out;
}
