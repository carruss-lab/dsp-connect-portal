// The Small Business Advertising Survey (owner decisions 2026-12-13): four pain-point questions, always open.
// (The budget question was dropped by the owner and replaced by the confidence and streaming TV questions.)
// Answers feed the quarterly Small Business Advertising Intelligence Report (counted only in aggregate, and only
// for people who leave "Count my answers" ticked). Finishing it earns the free ad credit (CREDIT_PCT of what the
// business pays when it opens its account, unlocked at half spent). The answer values saved are the English ones,
// so a quarter's report counts both languages together.
import { CREDIT_PCT, MIN_BUDGET } from "./site";

export type Question = { id: "acquire" | "obstacle" | "confidence" | "ctv_barrier"; en: string; es: string; options: [string, string][] };

export const QUESTIONS: Question[] = [
  {
    id: "acquire",
    en: "How does your business currently acquire most of its customers?",
    es: "¿Cómo consigue su negocio la mayoría de sus clientes hoy?",
    options: [
      ["Referrals and word of mouth", "Referencias y recomendaciones"],
      ["Google/search advertising", "Anuncios en Google o buscadores"],
      ["Social media advertising", "Anuncios en redes sociales"],
      ["Traditional media", "Medios tradicionales"],
      ["A combination of channels", "Una combinación de canales"],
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
    `Minimum paid ad budget: $${MIN_BUDGET}.`,
    "The credit is added once you have spent half of what you paid, and is used after your paid budget.",
    "One credit per business. Not redeemable for cash and not transferable.",
    "If you are refunded, any credit not yet used is cancelled.",
    "We may change or end this offer for future survey answers at any time; credits already earned are honored.",
  ],
  es: [
    "Responda la encuesta de cuatro preguntas y abra su cuenta de DSP Connect con el mismo correo dentro de 90 días.",
    `Su crédito es el ${CREDIT_PCT}% del presupuesto de anuncios que pague al abrir su cuenta ($${MIN_CREDIT} sobre el mínimo de $${MIN_BUDGET}). Sin tope.`,
    `Presupuesto de anuncios pagado mínimo: $${MIN_BUDGET}.`,
    "El crédito se agrega cuando haya invertido la mitad de lo que pagó, y se usa después de su presupuesto pagado.",
    "Un crédito por negocio. No se canjea por dinero y no es transferible.",
    "Si recibe un reembolso, se cancela el crédito que no se haya usado.",
    "Podemos cambiar o terminar esta oferta para respuestas futuras en cualquier momento; los créditos ya ganados se respetan.",
  ],
};
