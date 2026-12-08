import { VIDEOS, forLang, type Video } from "./videos";

// What each announcement shows: a short screen recording of the feature at the top, then screenshots, sample
// ads and videos made for that announcement only. The business in them is Saguaro Smile Studio, a fictional
// dental practice we use as a demo client; the pages say so. Files live in /public/news/<slug>/.

type T = { en: string; es: string };
export type NewsMedia =
  | { kind: "image"; src: string; w: number; h: number; alt: T; cap: T; half?: boolean }
  | { kind: "clip"; src: string; poster: string; w: number; h: number; seconds: number; name: T; cap: T }
  | { kind: "youtube"; video: Video; lang?: "es"; cap: T };
export type NewsVisuals = { hero: Extract<NewsMedia, { kind: "clip" }>; items: NewsMedia[]; og: string; /** Replaces DEMO_NOTE when the business shown is not the demo client. */ note?: T };

const BLOB = "https://dd1i7xitwfeh3eiq.public.blob.vercel-storage.com/sample-ads";
const SPOT = {
  en: `${BLOB}/f14a225f-f2af-4894-b98f-e459f3f4885c/spot-15-mx14rzsj-u97cDzf7I9IyLWbc51xQjVSWzVWPO4.mp4`,
  es: `${BLOB}/4aaf593f-3d01-47cf-a594-e9dab5571b3c/spot-15-mx14lsh3-j1KXrCBNEv0f0JtNZAForxOeRgvWgo.mp4`,
};
const img = (slug: string, name: string, w: number, h: number, alt: T, cap: T, half = false): NewsMedia => ({ kind: "image", src: `/news/${slug}/${name}.webp`, w, h, alt, cap, half });
const clip = (slug: string, name: string, seconds: number, n: T, cap: T): NewsVisuals["hero"] =>
  ({ kind: "clip", src: `/news/${slug}/${name}.mp4`, poster: `/news/${slug}/${name}.jpg`, w: 1280, h: 720, seconds, name: n, cap });

export const DEMO_NOTE: T = {
  en: "Shown with Saguaro Smile Studio, a fictional dental practice we use as a demo client.",
  es: "Se muestra con Saguaro Smile Studio, un consultorio dental ficticio que usamos como cliente de demostración.",
};

const P = "free-ad-planner", S = "meet-sol", E = "advertising-in-spanish", R = "sales-partner-program", A = "ad-plans-in-chatgpt-claude-perplexity";

export const VISUALS: Record<string, NewsVisuals> = {
  [A]: {
    og: `/news/${A}/og.jpg`,
    note: {
      en: "Shown with The Black Executive Journal, a business owned by the DSP Connect founder, in Claude. The owner’s email is blurred.",
      es: "Se muestra con The Black Executive Journal, un negocio del fundador de DSP Connect, en Claude. El correo del dueño está difuminado.",
    },
    hero: { kind: "clip", src: `/news/${A}/demo.mp4`, poster: `/news/${A}/demo.jpg`, w: 1280, h: 720, seconds: 82,
      name: { en: "DSP Connect inside Claude, start to finish", es: "DSP Connect dentro de Claude, de principio a fin" },
      cap: { en: "From adding the connector to your ad plan, sample ads, TV commercial and launch. Play it below with narration.", es: "Desde agregar el conector hasta su plan, los anuncios de muestra, el comercial de TV y el lanzamiento. Véalo abajo con narración (en inglés)." } },
    items: [
      { kind: "clip", src: `/news/${A}/demo.mp4`, poster: `/news/${A}/demo.jpg`, w: 1280, h: 720, seconds: 82,
        name: { en: "The full demo, with narration", es: "La demostración completa, con narración (en inglés)" },
        cap: { en: "Press play, with sound.", es: "Dele play, con sonido." } },
      img(A, "plan", 1280, 720, { en: "An ad plan in a Claude chat, with channels, budget split and the job of each channel", es: "Un plan de anuncios en un chat de Claude, con canales, reparto del presupuesto y la función de cada canal" },
        { en: "The plan comes back in the chat in about 30 seconds.", es: "El plan llega al chat en unos 30 segundos." }, true),
      img(A, "sample-ads", 1280, 720, { en: "Sample banner ads designed in the business’s own brand", es: "Banners de muestra diseñados con la marca del negocio" },
        { en: "Sample banners in every standard size, from the business’s own website.", es: "Banners de muestra en todos los tamaños estándar, a partir del sitio web del negocio." }, true),
      img(A, "launch", 1280, 720, { en: "Claude asking the owner to agree to the terms and refund policy before launch", es: "Claude pide al dueño aceptar los términos y la política de reembolsos antes de lanzar" },
        { en: "Launching starts with the owner agreeing to the terms. Nothing is charged in the chat.", es: "Lanzar empieza con el dueño aceptando los términos. No se cobra nada en el chat." }),
    ],
  },
  [P]: {
    og: `/news/${P}/og.jpg`,
    hero: clip(P, "walkthrough", 37, { en: "The free ad planner, start to finish", es: "El planificador de anuncios gratis, de principio a fin" },
      { en: "Enter a website and a budget. The plan comes back with what we learned from the site, a channel mix and sample ads in the business’s own brand.", es: "Escriba un sitio web y un presupuesto. El plan llega con lo que aprendimos del sitio, una mezcla de canales y anuncios de muestra con la marca del negocio." }),
    items: [
      img(P, "form", 1600, 1000, { en: "The free ad planner form asking for a website, business name, area and starting budget", es: "El formulario del planificador pide sitio web, nombre del negocio, zona y presupuesto inicial" },
        { en: "Four details. No card, no call.", es: "Cuatro datos. Sin tarjeta y sin llamadas." }),
      img(P, "plan", 1600, 1000, { en: "An ad plan for a dental practice in Phoenix, with what was learned from its website", es: "Un plan de anuncios para un consultorio dental en Phoenix, con lo aprendido de su sitio web" },
        { en: "The plan reads the website to learn what the business sells, who buys, where they are and what counts as a result.", es: "El plan lee el sitio web para saber qué vende el negocio, quién compra, dónde y qué cuenta como resultado." }),
      img(P, "channels", 1600, 1000, { en: "A $2,000 budget split across streaming TV, native, display and retargeting", es: "Un presupuesto de $2,000 repartido entre TV por streaming, native, display y retargeting" },
        { en: "Every dollar of the starting budget, split by channel, with the reason for each one.", es: "Cada dólar del presupuesto inicial, repartido por canal, con la razón de cada uno." }),
      img(P, "sample-ads", 1600, 1000, { en: "Sample banner ads in six standard sizes, designed in the business’s own brand", es: "Banners de muestra en seis tamaños estándar, con la marca del negocio" },
        { en: "Sample banners in six standard sizes, designed from the business’s own logo, colors and photos.", es: "Banners de muestra en seis tamaños estándar, diseñados con el logotipo, los colores y las fotos del negocio." }),
      { kind: "clip", src: SPOT.en, poster: "/samples/saguaro-smile/en-spot.webp", w: 960, h: 540, seconds: 15,
        name: { en: "A 15-second sample commercial", es: "Un comercial de muestra de 15 segundos" },
        cap: { en: "The 15-second sample commercial the planner made for the demo business. Press play, with sound.", es: "El comercial de muestra de 15 segundos que el planificador hizo para el negocio de demostración. Dele play, con sonido." } },
      { kind: "youtube", video: VIDEOS.plannerOwners, cap: { en: "How to get your plan, in under two minutes.", es: "Cómo obtener su plan, en menos de dos minutos." } },
    ],
  },
  [S]: {
    og: `/news/${S}/og.jpg`,
    hero: clip(S, "tag-walkthrough", 23, { en: "Sol walks a first-time advertiser through the tracking tag", es: "Sol guía a un anunciante primerizo con la etiqueta de seguimiento" },
      { en: "One small step at a time, written for the website’s own builder. At the end Sol checks the public website and ticks “Tracking placed”.", es: "Un paso pequeño a la vez, escrito para el creador del sitio web. Al final Sol revisa el sitio público y marca “Seguimiento instalado”." }),
    items: [
      img(S, "ask-sol", 1600, 1000, { en: "Ask Sol starter questions next to the chat on getdspconnect.com", es: "Preguntas de inicio de Sol junto al chat en getdspconnect.com" },
        { en: "Starter questions sit next to the chat, so one tap gets an answer from Sol.", es: "Las preguntas de inicio están junto al chat, así que un toque basta para que Sol responda." }),
      img(S, "tag-start", 1600, 671, { en: "Sol’s tag guide telling the owner that nothing here can break their website", es: "La guía de Sol le dice al dueño que nada de esto puede dañar su sitio web" },
        { en: "It opens with what every owner wants to hear. Nothing here can break your website.", es: "Empieza con lo que todo dueño quiere oír. Nada de esto puede dañar su sitio web." }),
      img(S, "tag-step", 1600, 782, { en: "Step 3 of 5 in Google Tag Manager, pasting the tag", es: "Paso 3 de 5 en Google Tag Manager, pegar la etiqueta" },
        { en: "One step on the screen at a time, with how to undo it.", es: "Un paso a la vez en pantalla, con cómo deshacerlo." }),
      img(S, "tag-done", 1600, 365, { en: "Sol confirms it can see the tag and ticks Tracking placed", es: "Sol confirma que ve la etiqueta y marca Seguimiento instalado" },
        { en: "Sol reads the public website, finds the tag and ticks the step.", es: "Sol lee el sitio web público, encuentra la etiqueta y marca el paso." }),
      img(S, "chat", 800, 1562, { en: "Illustration of a chat where Sol guides a client through placing a tracking tag", es: "Ilustración de un chat en el que Sol guía a un cliente para instalar la etiqueta" },
        { en: "An illustration of the same help in the chat. Sol never asks for a password.", es: "Una ilustración de la misma ayuda en el chat. Sol nunca pide contraseñas." }, true),
      img(S, "slack", 1120, 604, { en: "Illustration of Sol in a client’s private Slack channel", es: "Ilustración de Sol en el canal privado de Slack de un cliente" },
        { en: "An illustration of the client’s private Slack channel, where Sol passes ad changes to our team and says where setup stands.", es: "Una ilustración del canal privado de Slack del cliente, donde Sol pasa los cambios de anuncios a nuestro equipo y dice cómo va la configuración." }, true),
    ],
  },
  [E]: {
    og: `/news/${E}/og.jpg`,
    hero: clip(E, "recorrido", 37, { en: "The free ad planner in Spanish", es: "El planificador de anuncios gratis, en español" },
      { en: "The whole planner works in Spanish, including the form, the plan, the channel mix and sample ads written in Spanish.", es: "Todo el planificador funciona en español, incluidos el formulario, el plan, la mezcla de canales y anuncios de muestra escritos en español." }),
    items: [
      img(E, "home", 1600, 1000, { en: "The DSP Connect home page in Spanish", es: "La página principal de DSP Connect en español" },
        { en: "The whole site in Spanish at getdspconnect.com/es.", es: "Todo el sitio en español en getdspconnect.com/es." }),
      img(E, "plan", 1600, 1000, { en: "An ad plan written in Spanish for a dental practice in Phoenix", es: "Un plan de anuncios escrito en español para un consultorio dental en Phoenix" },
        { en: "The plan is written in Spanish, not translated after the fact.", es: "El plan se escribe en español, no se traduce después." }),
      img(E, "channels", 1600, 1000, { en: "The channel mix in Spanish", es: "La mezcla de canales en español" },
        { en: "The same channel mix and budget split, in Spanish.", es: "La misma mezcla de canales y reparto del presupuesto, en español." }),
      img(E, "sample-ads", 1600, 1000, { en: "Spanish-language sample banner ads", es: "Banners de muestra en español" },
        { en: "Sample banners written in Spanish, with a $99 new patient offer.", es: "Banners de muestra escritos en español, con una oferta de $99 para pacientes nuevos." }),
      { kind: "clip", src: SPOT.es, poster: "/samples/saguaro-smile/es-spot.webp", w: 960, h: 540, seconds: 15,
        name: { en: "A 15-second sample commercial in Spanish", es: "Un comercial de muestra de 15 segundos en español" },
        cap: { en: "A 15-second sample commercial with a Spanish voice-over. Press play, with sound.", es: "Un comercial de muestra de 15 segundos con voz en español. Dele play, con sonido." } },
      { kind: "youtube", video: VIDEOS.owners, lang: "es", cap: { en: "Our explainer video, in Spanish.", es: "Nuestro video explicativo, en español." } },
    ],
  },
  [R]: {
    og: `/news/${R}/og.jpg`,
    hero: clip(R, "prospect-prep", 20, { en: "Prospect prep in the partner portal", es: "Preparación de prospectos en el portal de socios" },
      { en: "Enter a business owner’s website before a conversation. Sol gives you what they do, what to ask, talking points, objections and a follow-up email.", es: "Escriba el sitio web de un dueño de negocio antes de hablar con él. Sol le da qué hace, qué preguntar, qué decir, objeciones y un correo de seguimiento." }),
    items: [
      img(R, "how-you-get-paid", 1600, 684, { en: "How Sales Partners earn 7% of qualified ad spend, held 7 days and paid daily through Stripe", es: "Cómo los Socios de Ventas ganan el 7% del gasto publicitario calificado, retenido 7 días y pagado a diario por Stripe" },
        { en: "How commission works. The example is arithmetic, not a promise of earnings.", es: "Cómo funciona la comisión. El ejemplo es aritmética, no una promesa de ingresos." }),
      img(R, "prospect-prep", 1600, 3160, { en: "Sol’s prospect prep for a dental practice with questions, talking points, objections and a follow-up email", es: "La preparación de Sol para un consultorio dental con preguntas, puntos, objeciones y correo de seguimiento" },
        { en: "A full prep for one business, ready in about 30 seconds. Nothing is sent to the owner.", es: "Una preparación completa para un negocio, lista en unos 30 segundos. No se le envía nada al dueño." }, true),
      img(R, "partners-page", 1600, 1000, { en: "The DSP Connect Sales Partner Program page", es: "La página del Programa de Socios de Ventas de DSP Connect" },
        { en: "Apply at getdspconnect.com/partners.", es: "Inscríbase en getdspconnect.com/es/partners." }, true),
      { kind: "youtube", video: VIDEOS.partners, cap: { en: "The Sales Partner Program in under two minutes.", es: "El Programa de Socios de Ventas en menos de dos minutos." } },
      { kind: "youtube", video: VIDEOS.plannerPartners, cap: { en: "How partners hand a business owner a plan in 30 seconds.", es: "Cómo los socios le dan un plan a un dueño de negocio en 30 segundos." } },
    ],
  },
};

export const visualsFor = (slug: string) => VISUALS[slug];
export const ytFor = (m: Extract<NewsMedia, { kind: "youtube" }>, lang: "en" | "es") => forLang(m.video, m.lang || lang);
