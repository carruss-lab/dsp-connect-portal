import { generateText, Output } from "ai";
import { z } from "zod";
import { ATTEMPTS } from "./planner";
import { CHANNELS, channelName, type ChannelKey } from "./plan";
import type { Signals } from "./scan";
import { FEE_LINE, FEE_LINE_ES, objectionsFor } from "./salesKit";
import { MIN_BUDGET, SETUP_DAYS } from "./site";

// Sol's prospect prep for Sales Partners: reads a prospect's public website and gets the partner ready for the
// conversation. Written for someone who has never sold advertising. Same standing rules as everything else:
// no promised results, the fee line exact, never name the technology, never advise spending more, never offer a call
// with DSP Connect, never offer that the partner personally runs the campaigns (DSP Connect runs them).

const KEYS = Object.keys(CHANNELS) as [ChannelKey, ...ChannelKey[]];
const schema = z.object({
  business: z.string().describe("The business's name as its website gives it."),
  sells: z.string().describe("What they sell, in under 10 words."),
  customer: z.string().describe("Who buys it and where, in one sentence."),
  noticed: z.array(z.string()).describe("3 to 5 short facts you saw on their website that matter for advertising. Facts only."),
  channels: z.array(z.object({ key: z.enum(KEYS), why: z.string().describe("One plain sentence: what this channel is for, for this business. Not what it will deliver.") })).describe("The 2 or 3 channels that fit best."),
  opener: z.string().describe("One or two sentences the partner can say to open, mentioning something specific from the website."),
  questions: z.array(z.string()).describe("3 or 4 questions to ask the owner before explaining anything."),
  points: z.array(z.string()).describe("3 to 5 talking points tied to this business, each one or two plain sentences."),
  objections: z.array(z.object({ q: z.string(), a: z.string() })).describe("The 2 or 3 objections this owner is most likely to raise, with an honest answer in the partner's voice."),
  followup: z.object({ subject: z.string(), body: z.string().describe("A short follow-up email in the partner's voice, under 140 words. Use the literal placeholders {plan_link} and {demo_link} once each. End with {my_name}.") }),
});
export type Prep = z.infer<typeof schema> & { siteRead: boolean; by: string };

const SYSTEM = `You are Sol, DSP Connect's assistant. You prepare an Authorized Sales Partner for a conversation with a local business owner. The partner may never have sold advertising before, so write plainly: short sentences, no jargon, no marketing language.

What DSP Connect is: programmatic advertising (streaming TV, local radio, online video, display, native and retargeting ads on apps, websites and streaming TV) open to any business. Accounts start from a $${MIN_BUDGET} ad budget with no long-term contract. DSP Connect sets up the account, tracking, ads and audience, runs the campaigns, and ads are live within ${SETUP_DAYS} days of payment. The owner has their own login to see everything. The owner pays DSP Connect directly on its website. The partner's tools: a free ad planner that writes a plan from the owner's website, and a demo account with sample data.

Rules you must follow, without exception:
- Use only what the website and the details below say. Never invent facts about the business. If you are unsure, turn it into a question for the owner.
- Never predict, estimate or promise results: no leads, sales, calls, clicks, views, rates, costs per result or return. Say what something is for, never what it will deliver.
- On price, say only: accounts start from a $${MIN_BUDGET} ad budget, and "${FEE_LINE}" in exactly those words. Never mention margins or markups.
- Never advise a budget above the starting budget, and never suggest spending more or adding money.
- Never name any ad platform, ad technology company, exchange or vendor.
- Never offer a call, meeting or consultation with DSP Connect, and never offer that the partner will personally run the campaigns. DSP Connect runs them.
- Do not criticise the business or its website. Do not comment on its competitors.
- The partner speaks for themselves ("I"), not as DSP Connect.`;
const SPANISH = `\n\nWrite every field in neutral US Spanish, addressing people as "usted". The fee line in Spanish is exactly: "${FEE_LINE_ES}". Keep the placeholders {plan_link}, {demo_link} and {my_name} as they are.`;

function brief(website: string, s: Signals | null) {
  if (!s?.reachable) return `Website: ${website}\nThe website could not be read. Say so in "noticed" (one item only), keep everything general, and lean on questions.`;
  const yes = (b: boolean) => (b ? "yes" : "no");
  return [
    `Website: ${s.url}`, `Page title: ${s.title}`, `Meta description: ${s.description}`,
    `Online store: ${yes(s.ecommerce)}. Prices seen: ${s.prices.join(", ") || "none"}. Phone link: ${yes(s.phone)}. Forms: ${yes(s.forms)}. Online booking: ${yes(s.booking)}. Video on site: ${yes(s.video)}.`,
    `Advertising tags already on the site: Google tag ${yes(s.tags.googleTag)}, Meta pixel ${yes(s.tags.metaPixel)}, TikTok pixel ${yes(s.tags.tiktokPixel)}. (A tag suggests they already advertise there.)`,
    `Locations in the site's structured data: ${s.locations.join("; ") || "none"}. Business types: ${s.schemaTypes.join(", ") || "none"}. Social profiles linked: ${s.socials.join(", ") || "none"}.`,
    `Other pages read: ${s.pages.map((p) => `${p.url} (${p.title})`).join("; ") || "none"}.`,
    `Headings: ${s.headings.join(" | ")}`, `Text from the site:\n${s.text}`,
  ].join("\n");
}

// A last check on what the model wrote. Anything that reads like a promise, an upsell or a call offer is not shown.
const BAD = /\b(guarantee[ds]?|garantiza\w*|you (will|'ll) (get|see|receive)|will (generate|deliver|drive|double|triple|increase)|ROI|ROAS|return on ad spend|\d+\s?(%|percent|por ciento)|\d+x\b|book a call|schedule a call|agend[ae]r? una llamada|programar una llamada|we(?:'ll| will) manage|raise (your|the) budget|increase (your|the) budget|aument(e|ar) (su|el) presupuesto|trade desk|dv360|stackadapt|simpli\.fi|xandr|amazon dsp)\b/i;
const safe = (p: Prep) => !BAD.test(JSON.stringify({ ...p, noticed: [] }));

const trim = (s: unknown, max: number) => String(s || "").replace(/\s+/g, " ").trim().slice(0, max);
function tidy(p: z.infer<typeof schema>, s: Signals | null, by: string): Prep {
  const seen = new Set<string>();
  return {
    business: trim(p.business, 120), sells: trim(p.sells, 120), customer: trim(p.customer, 240),
    noticed: p.noticed.map((n) => trim(n, 200)).filter(Boolean).slice(0, 5),
    channels: p.channels.filter((c) => c.key in CHANNELS && !seen.has(c.key) && seen.add(c.key)).map((c) => ({ key: c.key, why: trim(c.why, 240) })).slice(0, 3),
    opener: trim(p.opener, 400), questions: p.questions.map((q) => trim(q, 200)).filter(Boolean).slice(0, 4),
    points: p.points.map((q) => trim(q, 320)).filter(Boolean).slice(0, 5),
    objections: p.objections.map((o) => ({ q: trim(o.q, 160), a: trim(o.a, 420) })).filter((o) => o.q && o.a).slice(0, 3),
    followup: { subject: trim(p.followup.subject, 120), body: String(p.followup.body || "").trim().slice(0, 1400) },
    siteRead: !!s?.reachable, by,
  };
}

/** Prep from rules alone: used when the model is unavailable or wrote something the rules do not allow. */
export function rulePrep(website: string, s: Signals | null, lang: "en" | "es"): Prep {
  const es = lang === "es";
  const host = (() => { try { return new URL(/^https?:/.test(website) ? website : `https://${website}`).hostname.replace(/^www\./, ""); } catch { return website; } })();
  const name = (s?.title || host).split(/[|\-–—:]/)[0].trim().slice(0, 80) || host;
  const keys: ChannelKey[] = s?.ecommerce ? ["display", "retargeting", "video"] : s?.video ? ["ctv", "display"] : ["display", "ctv"];
  const why: Record<ChannelKey, [string, string]> = {
    ctv: ["Puts the business on streaming TV in the area it serves, to be known locally.", "Pone al negocio en TV por streaming en la zona que atiende, para que lo conozcan localmente."],
    radio: ["Plays an audio ad on local radio stations people stream, music apps and podcasts, so people nearby remember the name.", "Pone un anuncio de audio en emisoras locales que la gente escucha en línea, apps de música y podcasts, para que la gente de la zona recuerde el nombre."],
    video: ["Shows a short video on apps and websites, to explain what they offer.", "Muestra un video corto en aplicaciones y sitios web, para explicar lo que ofrecen."],
    display: ["Banner ads on apps and websites people in their area already use, linking to their website.", "Anuncios de banner en aplicaciones y sitios web que la gente de su zona ya usa, con enlace a su sitio web."],
    native: ["Ads that sit inside articles and feeds, for reaching people who are reading about the topic.", "Anuncios dentro de artículos y feeds, para llegar a personas que están leyendo sobre el tema."],
    retargeting: ["Shows ads again to people who already visited their website.", "Vuelve a mostrar anuncios a personas que ya visitaron su sitio web."],
  };
  const noticed = !s?.reachable ? [es ? "No pudimos leer el sitio web, así que esta preparación es general." : "We could not read the website, so this prep is general."] : [
    s.ecommerce ? (es ? "Venden en línea desde su sitio web." : "They sell online from their website.") : "",
    s.booking ? (es ? "Aceptan reservas o citas en línea." : "They take bookings or appointments online.") : "",
    s.phone ? (es ? "Su sitio tiene un enlace para llamar." : "Their site has a tap-to-call phone link.") : "",
    s.tags.metaPixel || s.tags.googleTag ? (es ? "Su sitio ya tiene etiquetas de publicidad, así que probablemente ya anuncian en buscadores o redes sociales." : "Their site already has advertising tags, so they probably already advertise on search or social.") : (es ? "No vimos etiquetas de publicidad en su sitio." : "We saw no advertising tags on their site."),
    s.locations[0] ? (es ? `Ubicación en su sitio: ${s.locations[0]}.` : `Location on their site: ${s.locations[0]}.`) : "",
  ].filter(Boolean);
  const kit = objectionsFor(lang);
  return {
    business: name, sells: (s?.description || "").slice(0, 110), customer: "", noticed,
    channels: keys.map((k) => ({ key: k, why: why[k][es ? 1 : 0] })),
    opener: es ? `Estuve viendo el sitio web de ${name}. ¿Puedo hacerle un par de preguntas sobre cómo llegan hoy sus clientes?` : `I was looking at the ${name} website. Can I ask you a couple of questions about how customers find you today?`,
    questions: es ? ["¿Qué le gustaría tener más: llamadas, reservas, visitas a la tienda o ventas en línea?", "¿Qué zonas atiende?", "¿Dónde se anuncia hoy, y qué le funciona?", "¿Cómo sabe hoy de dónde viene un cliente nuevo?"]
      : ["What do you want more of: calls, bookings, store visits or online sales?", "Which areas do you serve?", "Where do you advertise today, and what is working?", "How do you know today where a new customer came from?"],
    points: es ? [
      `Sus anuncios pueden aparecer en TV por streaming, aplicaciones y sitios web, dirigidos a la zona que usted atiende.`,
      `Las cuentas empiezan con un presupuesto de anuncios de $${MIN_BUDGET}. ${FEE_LINE_ES} No hay contrato a largo plazo.`,
      `DSP Connect hace la configuración (cuenta, seguimiento, anuncios y audiencia) y sus anuncios salen en ${SETUP_DAYS} días después del pago.`,
      "El planificador gratis escribe un plan de anuncios desde su sitio web en unos 30 segundos; lo hacemos juntos ahora.",
    ] : [
      "Your ads can appear on streaming TV, apps and websites, aimed at the area you serve.",
      `Accounts start from a $${MIN_BUDGET} ad budget. ${FEE_LINE} There is no long-term contract.`,
      `DSP Connect does the setup (account, tracking, ads and audience) and your ads are live within ${SETUP_DAYS} days of payment.`,
      "The free planner writes an ad plan from your website in about 30 seconds; we can make it together now.",
    ],
    objections: [kit[0], kit[3], kit[2]].filter(Boolean),
    followup: es
      ? { subject: `El plan de anuncios para ${name}`, body: `Hola,\n\nGracias por su tiempo hoy. Como le comenté, aquí puede crear gratis un plan de anuncios desde su sitio web, en unos 30 segundos: {plan_link}\n\nY aquí puede ver una cuenta de demostración con datos de ejemplo: {demo_link}\n\nLas cuentas empiezan con un presupuesto de anuncios de $${MIN_BUDGET}. ${FEE_LINE_ES}\n\nSi tiene preguntas, respóndame a este correo.\n\n{my_name}` }
      : { subject: `The ad plan for ${name}`, body: `Hi,\n\nThank you for your time today. As I mentioned, you can make a free ad plan from your website here, in about 30 seconds: {plan_link}\n\nAnd here is a demo account with sample data to look around: {demo_link}\n\nAccounts start from a $${MIN_BUDGET} ad budget. ${FEE_LINE}\n\nIf you have questions, just reply to this email.\n\n{my_name}` },
    siteRead: !!s?.reachable, by: "rules",
  };
}

export async function writePrep(website: string, s: Signals | null, lang: "en" | "es"): Promise<Prep> {
  const deadline = Date.now() + 45_000;
  for (const { label, model } of ATTEMPTS) {
    const left = deadline - Date.now();
    if (left < 10_000) break;
    try {
      const { output } = await generateText({
        model, system: lang === "es" ? SYSTEM + SPANISH : SYSTEM, prompt: `Prepare the partner for this prospect.\n\n${brief(website, s)}`,
        output: Output.object({ schema }), maxOutputTokens: 3000, maxRetries: 1, abortSignal: AbortSignal.timeout(Math.min(35_000, left)),
      });
      const prep = tidy(output as z.infer<typeof schema>, s, label);
      if (prep.channels.length && prep.points.length && /\{plan_link\}/.test(prep.followup.body) && safe(prep)) return prep;
      console.error("prospect prep rejected by the rules check", label);
      break;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("prospect prep model failed", label, msg.slice(0, 300));
      if (!label.startsWith("anthropic-direct/") && !/free tier|no_providers|not have access|not found|unsupported/i.test(msg)) break;
    }
  }
  return rulePrep(website, s, lang);
}

export const prepChannelName = (k: ChannelKey, lang: "en" | "es") => channelName(k, lang);
