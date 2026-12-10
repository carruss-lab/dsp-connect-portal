import type { Lang } from "./i18n";
import { EXCHANGES, MIN_BUDGET, PARTNER_PCT, SETUP_DAYS } from "./site";

// Announcements from DSP Connect: one page each at /news/<slug> (Spanish at /es/news/<slug>), listed at /news,
// in the sitemap, the RSS feed (/feed.xml), llms.txt and llms-full.txt. Each is written for what people actually
// search for: business owners looking at streaming TV and online advertising, and sales reps looking for
// commission-only advertising work. Same rules as every page: no promised results, the fee line exactly,
// never name the technology provider, never offer a call.

export type NewsBody = {
  /** Browser tab title: 56 characters or fewer (" | DSP Connect" is added). */
  title: string;
  /** The headline on the page. */
  headline: string;
  /** Search and sharing description: 70 to 160 characters. */
  description: string;
  /** Two lines under the headline, as in a press release. */
  deck: [string, string];
  /** The opening sentence after the date: "DSP Connect today ...". */
  opening: string;
  lead: string;
  sections: { h: string; p?: string[]; list?: string[] }[];
  faq: [string, string][];
  cta: [string, string][];
  /** Search phrases this page answers (used as keywords in its structured data). */
  keywords: string[];
};
/** `date` is the release day (Phoenix time): the page goes live that day and not before. `product` is the page it announces. */
export type NewsPost = { slug: string; date: string; audience: "owners" | "partners" | "everyone"; product: string; en: NewsBody; es: NewsBody };

const FEE = "No monthly platform fee. Our fee is included in the price of your ads.";
const FEE_ES = "Sin cuota mensual de plataforma. Nuestra tarifa está incluida en el precio de sus anuncios.";

export const NEWS: NewsPost[] = [
  {
    slug: "ad-plans-in-chatgpt-claude-perplexity",
    date: "2026-12-07",
    product: "/answers/dsp-connect-in-chatgpt-claude-perplexity",
    audience: "owners",
    en: {
      title: "Make your ad plan in ChatGPT, Claude or Perplexity",
      headline: "DSP Connect brings free ad plans, sample ads and TV commercials into ChatGPT, Claude, Perplexity and AI agents",
      description: "Ask your AI assistant for an ad plan and DSP Connect writes it from your website, with sample ads and a 15-second TV commercial in your brand.",
      deck: ["Business owners can now ask ChatGPT, Claude, Perplexity or their own AI agent for a streaming TV ad plan and get it in the chat, written from their website.", "Each plan comes with sample ads and a 15-second commercial in the business’s own brand, and in Claude and Perplexity the owner can open their account and launch from the same conversation."],
      opening: "DSP Connect today opened its ad planner to AI assistants and agents, so a business owner can get a free streaming TV and online advertising plan, sample ads and a TV commercial without leaving the chat they already use.",
      lead: "More business owners now start with an AI assistant when they want to know how to advertise. Ask yours for an ad plan and DSP Connect reads your website and writes one for your business, the same plan our free ad planner makes at getdspconnect.com/planner, for businesses of any size.",
      sections: [
        { h: "What you can do from the chat", list: [
          `Make a free ad plan and strategy: which channels fit (streaming TV, online video, display, native and retargeting), how to split your budget in dollars from $${MIN_BUDGET}, who to reach, the ads you need and how results are counted.`,
          "See your sample ads: banner ads in 6 sizes in three design directions and a 15-second streaming TV commercial, designed from your website with your logo, colors and photos.",
          "Launch your campaign in Claude, Perplexity and other assistants that support it: after you agree to our terms, it opens your account with your plan attached and gives you a secure payment link to pay your starting ad budget yourself.",
        ] },
        { h: "Works where you already ask", p: [
          "DSP Connect runs as an MCP connector, the open standard AI assistants use to work with outside services. It works in Claude, ChatGPT and Perplexity, and in any AI agent built on MCP, so an assistant working for you can make the plan and bring back your sample ads.",
          "No sign-in is needed. Add DSP Connect with the address https://getdspconnect.com/api/mcp, then ask for an ad plan. Step-by-step setup for each assistant is at getdspconnect.com/answers/dsp-connect-in-chatgpt-claude-perplexity.",
        ] },
        { h: "You stay in charge of every decision", p: [
          "Nothing is charged in the chat. Agreeing to the terms and paying stay with you, on the payment page itself. In ChatGPT, you open your account from your plan page on our website.",
          `Once your account is funded, your ads are live within ${SETUP_DAYS} days, and you approve every ad before it runs. ${FEE}`,
        ] },
        { h: "The same plan, wherever you make it", p: [
          "A plan made in a chat is saved to your email and carries into your account, the same as one made on our website. You can open it, change it, see it in the demo account or ask Sol, our AI advertising assistant, about it any time.",
        ] },
        { h: "In English and Spanish", p: ["Ask in Spanish and the plan, the sample ads and the emails come in Spanish."] },
        { h: "A starting plan, not a forecast", p: ["The plan never predicts clicks, leads or sales, and advertising can't guarantee results. It shows where your ads would run, who they would reach and how results would be counted."] },
      ],
      faq: [
        ["How do I make an ad plan in ChatGPT, Claude or Perplexity?", "Add DSP Connect as a connector or app with the address https://getdspconnect.com/api/mcp (in ChatGPT, https://getdspconnect.com/api/mcp?client=chatgpt), then ask for an ad plan with your website and email. Setup steps are at getdspconnect.com/answers/dsp-connect-in-chatgpt-claude-perplexity."],
        ["Is it free?", "Yes. The connector, the plan and one set of sample ads are free. You only pay when you choose to fund your ad budget."],
        ["Can my AI agent do this for me?", "Yes. Any agent that supports MCP can make the plan and fetch your sample ads. Agreeing to the terms and paying stay with you."],
        ["Do I need an account?", "No. You give your website and email, and the plan is saved to your email."],
        ["Can I get a TV commercial this way?", "Yes. Every plan comes with a 15-second sample commercial in your brand. Your final commercials, with music and the voice you choose, are made once your account is funded."],
        ["How much does it cost to launch?", `Accounts start from a $${MIN_BUDGET} ad budget. ${FEE}`],
      ],
      cta: [["Set it up in your AI assistant", "/answers/dsp-connect-in-chatgpt-claude-perplexity#add"], ["Get your free ad plan", "/planner"]],
      keywords: ["ad plan in ChatGPT", "advertising plan with Claude", "Perplexity advertising plan", "AI ad planner", "make a TV commercial with AI assistant", "streaming TV ads for small business", "MCP advertising connector", "AI agent advertising", "free ad plan for my business"],
    },
    es: {
      title: "Haga su plan de anuncios en ChatGPT, Claude o Perplexity",
      headline: "DSP Connect lleva planes de anuncios, anuncios de muestra y comerciales de TV gratis a ChatGPT, Claude, Perplexity y agentes de IA",
      description: "Pida un plan de anuncios a su asistente de IA y DSP Connect lo escribe a partir de su sitio web, con anuncios de muestra y un comercial con su marca.",
      deck: ["Los dueños de negocio ya pueden pedir a ChatGPT, Claude, Perplexity o a su propio agente de IA un plan de anuncios en TV por streaming y recibirlo en el chat, escrito a partir de su sitio web.", "Cada plan incluye anuncios de muestra y un comercial de 15 segundos con la marca del negocio, y en Claude y Perplexity el dueño puede abrir su cuenta y lanzar desde la misma conversación."],
      opening: "DSP Connect abrió hoy su planificador de anuncios a los asistentes y agentes de IA, para que un dueño de negocio reciba un plan gratis de publicidad en TV por streaming y en internet, anuncios de muestra y un comercial de TV sin salir del chat que ya usa.",
      lead: "Cada vez más dueños de negocio empiezan con un asistente de IA cuando quieren saber cómo anunciarse. Pida al suyo un plan de anuncios y DSP Connect lee su sitio web y escribe uno para su negocio, el mismo plan que hace nuestro planificador gratis en getdspconnect.com/es/planner, para negocios de cualquier tamaño.",
      sections: [
        { h: "Lo que puede hacer desde el chat", list: [
          `Hacer un plan y una estrategia de anuncios gratis: qué canales le convienen (TV por streaming, video en línea, display, native y retargeting), cómo repartir su presupuesto en dólares desde $${MIN_BUDGET}, a quién llegar, qué anuncios necesita y cómo se cuentan los resultados.`,
          "Ver sus anuncios de muestra: banners en 6 tamaños en tres estilos de diseño y un comercial de 15 segundos para TV por streaming, diseñados a partir de su sitio web con su logotipo, sus colores y sus fotos.",
          "Lanzar su campaña en Claude, Perplexity y otros asistentes que lo permiten: después de aceptar nuestros términos, abre su cuenta con su plan y le da un enlace de pago seguro para que usted pague su presupuesto inicial.",
        ] },
        { h: "Funciona donde usted ya pregunta", p: [
          "DSP Connect funciona como conector MCP, el estándar abierto que usan los asistentes de IA para trabajar con otros servicios. Funciona en Claude, ChatGPT y Perplexity, y en cualquier agente de IA hecho con MCP, para que un asistente que trabaja para usted haga el plan y le traiga sus anuncios de muestra.",
          "No hace falta iniciar sesión. Agregue DSP Connect con la dirección https://getdspconnect.com/api/mcp y pida un plan de anuncios. Los pasos para cada asistente están en getdspconnect.com/es/answers/dsp-connect-in-chatgpt-claude-perplexity.",
        ] },
        { h: "Usted decide cada paso", p: [
          "No se cobra nada en el chat. Aceptar los términos y pagar quedan en sus manos, en la propia página de pago. En ChatGPT, usted abre su cuenta desde la página de su plan en nuestro sitio.",
          `Cuando su cuenta tiene fondos, sus anuncios están activos en ${SETUP_DAYS} días, y usted aprueba cada anuncio antes de que salga. ${FEE_ES}`,
        ] },
        { h: "El mismo plan, donde lo haga", p: [
          "Un plan hecho en un chat se guarda en su correo y pasa a su cuenta, igual que uno hecho en nuestro sitio. Puede abrirlo, cambiarlo, verlo en la cuenta de demostración o preguntarle a Sol, nuestro asistente de publicidad con IA, cuando quiera.",
        ] },
        { h: "En inglés y en español", p: ["Pregunte en español y el plan, los anuncios de muestra y los correos llegan en español."] },
        { h: "Un plan inicial, no un pronóstico", p: ["El plan nunca predice clics, contactos ni ventas, y la publicidad no puede garantizar resultados. Muestra dónde se mostrarían sus anuncios, a quién llegarían y cómo se contarían los resultados."] },
      ],
      faq: [
        ["¿Cómo hago un plan de anuncios en ChatGPT, Claude o Perplexity?", "Agregue DSP Connect como conector o app con la dirección https://getdspconnect.com/api/mcp (en ChatGPT, https://getdspconnect.com/api/mcp?client=chatgpt) y pida un plan de anuncios con su sitio web y su correo."],
        ["¿Es gratis?", "Sí. El conector, el plan y un juego de anuncios de muestra son gratis. Solo paga si decide fondear su presupuesto de anuncios."],
        ["¿Mi agente de IA puede hacerlo por mí?", "Sí. Cualquier agente que acepte MCP puede hacer el plan y traer sus anuncios de muestra. Aceptar los términos y pagar quedan en sus manos."],
        ["¿Necesito una cuenta?", "No. Usted da su sitio web y su correo, y el plan se guarda en su correo."],
        ["¿Cuánto cuesta lanzar?", `Las cuentas empiezan con un presupuesto de anuncios de $${MIN_BUDGET}. ${FEE_ES}`],
      ],
      cta: [["Configúrelo en su asistente de IA", "/answers/dsp-connect-in-chatgpt-claude-perplexity#add"], ["Reciba su plan de anuncios gratis", "/planner"]],
      keywords: ["plan de anuncios en ChatGPT", "plan de publicidad con Claude", "planificador de anuncios con IA", "comercial de TV con asistente de IA", "publicidad en TV por streaming para pequeños negocios"],
    },
  },
  {
    slug: "free-ad-planner",
    date: "2026-12-01",
    product: "/planner",
    audience: "owners",
    en: {
      title: "Free ad plan for your business, from your website",
      headline: "DSP Connect launches a free ad planner that turns your website into a streaming TV ad plan in about 30 seconds",
      description: `Enter your website and get a free ad plan for streaming TV, online video, display, native and retargeting, split for your budget from $${MIN_BUDGET}.`,
      deck: [`Business owners enter their website and get a starting ad plan across streaming TV, online video, display, native and retargeting, split for their budget.`, `Each plan comes with sample ads designed in the business’s own brand, including banner ads in 6 sizes and a 15-second streaming TV commercial.`],
      opening: `DSP Connect today launched its free ad planner, which reads a business’s website and writes a starting streaming TV and programmatic advertising plan for that business in about 30 seconds, with sample ads in the business’s own brand.`,
      lead: "Most business owners have never been shown what streaming TV and programmatic advertising would look like for their own business. Now you can see it before you spend anything. Enter your website at getdspconnect.com/planner and the free ad planner writes a starting ad plan for your business in about 30 seconds.",
      sections: [
        { h: "What your free ad plan includes", list: [
          "What we learned from your website, including what you sell, who buys it, where they are and what they do on your site.",
          "The main goal for your first campaign, whether that is awareness, website visits or conversions.",
          `A channel mix across streaming TV (connected TV), online video, display, native and retargeting, split in dollars for the budget you choose, from $${MIN_BUDGET}.`,
          "Who your ads reach, which ads you need, and how results are counted.",
          "Your first 30 days, and the questions to confirm before launch.",
        ] },
        { h: "Sample ads in your own brand", p: [
          "With your plan, we design sample ads from your website using your logo, colors, fonts and your own photos, including banner ads in 6 standard sizes and a 15-second streaming TV commercial. You see what your campaign could look like within minutes.",
          "They are watermarked samples. Your final ads and the 30-second commercial are made once your account is open and funded, and you approve each one before it runs.",
        ] },
        { h: "How much does streaming TV advertising cost?", p: [
          `Accounts start from a $${MIN_BUDGET} ad budget, and you choose how much. ${FEE} There is no long-term contract, and unspent budget is refunded if you cancel, less the payment processing fee.`,
          "The planner splits exactly the budget you enter. It never tells you to spend more.",
        ] },
        { h: "From plan to live ads", p: [
          `Press "Open your account with this plan" and everything carries over into sign-up. After you pay, your setup page shows your plan with your answers already filled in. Confirm it in about three minutes, change anything you like before launch, and your ads are live within ${SETUP_DAYS} days of payment. We set up the account, tracking, ads and audience for you.`,
        ] },
        { h: "Where your ads can run", p: [
          `DSP Connect buys ads programmatically across ${EXCHANGES} ad exchanges, the same way large brands buy media. Your plan can put your business on streaming TV apps watched on household TVs, in online video, on websites and apps as display and native ads, and in front of people who already visited your website.`,
          "Every channel in the plan comes with the reason it fits your business, the role it plays and the kind of ad it needs, so you understand the plan without an advertising background.",
        ] },
        { h: "Built for businesses that have never advertised this way", p: [
          "You do not need a commercial, a media buyer or an agency. The planner starts from the website you already have, and we design the ads, set up the account and tracking, and launch the campaign for you.",
          "Before you open an account you can explore the demo account and see every screen you would use, from the dashboard to automatic rules that keep your campaign on track.",
        ] },
        { h: "In English and Spanish", p: ["At getdspconnect.com/es/planner the plan and the sample ads are written in Spanish."] },
        { h: "A starting plan, not a forecast", p: ["The plan never predicts clicks, leads or sales, and advertising can't guarantee results. It shows where your ads would run, who they would reach and how results would be counted, so you can decide with the facts in front of you."] },
      ],
      faq: [
        ["Is the ad planner really free?", "Yes. There is no card and no account. You give your email so we can send you your plan."],
        ["How long does it take?", "About 30 seconds for the plan. The sample ads follow a few minutes later, and we email you when they are ready."],
        ["What do you do with my website?", "We read the public pages of your website once to write the plan. We do not change anything on your site."],
        ["Can I advertise on streaming TV with a small budget?", `Yes. Accounts start from a $${MIN_BUDGET} ad budget. With a smaller budget the plan pairs streaming TV with a channel that sends people to your website, so the budget works for your goal.`],
        ["Is this the same kind of advertising big brands buy?", `Yes. DSP Connect buys ads on streaming TV, apps and websites across ${EXCHANGES} ad exchanges, the same kind of programmatic buying big brands do, without the enterprise contract.`],
        ["What is streaming TV (CTV) advertising?", "Streaming TV, also called connected TV or CTV, is advertising that plays on TV apps watched on a household's TV screen. Unlike traditional TV, it can be bought for a specific area and audience, with a budget a local business can afford."],
        ["What is programmatic advertising?", "Programmatic advertising is buying ad space through automated auctions across many websites, apps and streaming services at once, aimed at the people you want to reach. It is how large brands buy most of their digital ads."],
        ["Do I need a TV commercial already?", "No. The planner makes a 15-second sample commercial from your website, and once your account is open we make your final commercial for you to approve."],
        ["How fast can my ads be live?", `Your ads are live within ${SETUP_DAYS} days of payment. We set up the account, tracking, ads and audience for you.`],
        ["Can I change the plan?", "Yes. Your plan is a starting point. You can change the budget, channels and answers before launch, and change your ads once they are live."],
      ],
      cta: [["Get your free ad plan", "/planner"], ["See the demo", "/#market"]],
      keywords: ["free ad plan", "free advertising plan for my business", "streaming TV advertising for small business", "what is CTV advertising", "local TV advertising cost", "CTV advertising cost", "how much does streaming TV advertising cost", "programmatic advertising for small business", "free advertising plan", "connected TV ads for local business"],
    },
    es: {
      title: "Plan de anuncios gratis para su negocio",
      headline: "DSP Connect lanza un planificador gratis que convierte su sitio web en un plan de anuncios en TV por streaming",
      description: `Escriba su sitio web y reciba gratis un plan de anuncios para TV por streaming, video, display, native y retargeting, para su presupuesto desde $${MIN_BUDGET}.`,
      deck: [`Los dueños de negocio escriben su sitio web y reciben un plan de anuncios inicial para TV por streaming, video en línea, display, native y retargeting, repartido para su presupuesto.`, `Cada plan incluye anuncios de muestra diseñados con la marca del negocio, incluidos banners en 6 tamaños y un comercial de 15 segundos para TV por streaming.`],
      opening: `DSP Connect lanzó hoy su planificador de anuncios gratis, que lee el sitio web de un negocio y escribe en unos 30 segundos un plan inicial de publicidad en TV por streaming y publicidad programática, con anuncios de muestra con la marca del negocio.`,
      lead: "A la mayoría de los dueños de negocio nunca les han mostrado cómo se vería la publicidad en TV por streaming y la publicidad programática para su propio negocio. Ahora puede verlo antes de gastar nada. Escriba su sitio web en getdspconnect.com/es/planner y el planificador escribe un plan de anuncios inicial para su negocio en unos 30 segundos.",
      sections: [
        { h: "Qué incluye su plan de anuncios gratis", list: [
          "Lo que aprendimos de su sitio web, como qué vende, quién lo compra, dónde están y qué hacen en su sitio.",
          "La meta principal de su primera campaña, ya sea reconocimiento, visitas al sitio web o conversiones.",
          `Una mezcla de canales entre TV por streaming (TV conectada), video en línea, display, native y retargeting, repartida en dólares para el presupuesto que usted elija, desde $${MIN_BUDGET}.`,
          "A quién llegan sus anuncios, qué anuncios necesita y cómo se cuentan los resultados.",
          "Sus primeros 30 días y las preguntas que hay que confirmar antes del lanzamiento.",
        ] },
        { h: "Anuncios de muestra con su propia marca", p: [
          "Con su plan diseñamos anuncios de muestra a partir de su sitio web, con su logotipo, sus colores, sus fuentes y sus propias fotos, incluidos anuncios de banner en 6 tamaños estándar y un comercial de 15 segundos para TV por streaming.",
          "Son muestras con marca de agua. Sus anuncios finales y el comercial de 30 segundos se hacen cuando su cuenta está abierta y con fondos, y usted aprueba cada uno antes de que salga.",
        ] },
        { h: "¿Cuánto cuesta anunciarse en TV por streaming?", p: [
          `Las cuentas empiezan con un presupuesto de anuncios de $${MIN_BUDGET}, y usted elige cuánto. ${FEE_ES} No hay contrato a largo plazo, y si cancela se le reembolsa el presupuesto no gastado, menos la tarifa de procesamiento de pago.`,
          "El planificador reparte exactamente el presupuesto que usted escribe. Nunca le dice que gaste más.",
        ] },
        { h: "Dónde pueden salir sus anuncios", p: [
          `DSP Connect compra anuncios de forma programática en más de ${EXCHANGES.replace("+", "")} bolsas de anuncios, como lo hacen las grandes marcas. Su plan puede poner su negocio en aplicaciones de TV por streaming que se ven en el televisor de casa, en video en línea, en sitios web y aplicaciones con anuncios de display y native, y frente a quienes ya visitaron su sitio web.`,
          "Cada canal del plan explica por qué le sirve a su negocio, qué papel cumple y qué tipo de anuncio necesita, para que entienda el plan sin saber de publicidad.",
        ] },
        { h: "Hecho para negocios que nunca se han anunciado así", p: [
          "No necesita un comercial, un comprador de medios ni una agencia. El planificador empieza con el sitio web que ya tiene, y nosotros diseñamos los anuncios, configuramos la cuenta y el seguimiento, y lanzamos la campaña por usted.",
          "Antes de abrir una cuenta puede recorrer la cuenta de demostración y ver cada pantalla que usaría, desde el panel hasta las reglas automáticas que mantienen su campaña en camino.",
        ] },
        { h: "Del plan a los anuncios activos", p: [
          `Presione "Abra su cuenta con este plan" y todo pasa al registro. Después de pagar, su página de configuración muestra su plan con sus respuestas ya llenas. Confírmelo en unos tres minutos, cambie lo que quiera antes del lanzamiento, y sus anuncios están activos en ${SETUP_DAYS} días después del pago. Nosotros configuramos la cuenta, el seguimiento, los anuncios y la audiencia.`,
        ] },
        { h: "Un plan inicial, no un pronóstico", p: ["El plan nunca predice clics, contactos ni ventas, y la publicidad no puede garantizar resultados. Muestra dónde se mostrarían sus anuncios, a quién llegarían y cómo se contarían los resultados."] },
      ],
      faq: [
        ["¿El planificador de anuncios es gratis?", "Sí. No pide tarjeta ni cuenta. Usted nos da su correo para enviarle su plan."],
        ["¿Cuánto tarda?", "Unos 30 segundos para el plan. Los anuncios de muestra llegan unos minutos después, y le avisamos por correo."],
        ["¿Qué hacen con mi sitio web?", "Leemos una vez las páginas públicas de su sitio para escribir el plan. No cambiamos nada en su sitio."],
        ["¿Puedo anunciarme en TV por streaming con un presupuesto pequeño?", `Sí. Las cuentas empiezan con un presupuesto de anuncios de $${MIN_BUDGET}. Con un presupuesto menor, el plan combina la TV por streaming con un canal que lleva a la gente a su sitio web.`],
        ["¿Qué es la publicidad en TV por streaming (CTV)?", "La TV por streaming, también llamada TV conectada o CTV, es publicidad que se reproduce en las aplicaciones de TV que se ven en el televisor de casa. A diferencia de la TV tradicional, se puede comprar para una zona y un público específicos, con un presupuesto al alcance de un negocio local."],
        ["¿Necesito tener un comercial de TV?", "No. El planificador hace un comercial de muestra de 15 segundos con su sitio web, y cuando su cuenta está abierta hacemos su comercial final para que usted lo apruebe."],
        ["¿Qué tan rápido salen mis anuncios?", `Sus anuncios están activos en ${SETUP_DAYS} días después del pago. Nosotros configuramos la cuenta, el seguimiento, los anuncios y la audiencia.`],
      ],
      cta: [["Reciba su plan de anuncios gratis", "/planner"], ["Ver la demostración", "/#market"]],
      keywords: ["plan de anuncios gratis", "publicidad en TV por streaming para pequeños negocios", "cuánto cuesta anunciarse en TV por streaming", "publicidad programática para negocios", "anuncios en TV conectada"],
    },
  },
  {
    slug: "meet-sol",
    date: "2026-12-01",
    product: "/",
    audience: "everyone",
    en: {
      title: "Meet Sol, the AI assistant for your ad campaign",
      headline: "DSP Connect introduces Sol, an AI assistant that guides business owners through every step of their ad campaign",
      description: "Sol is DSP Connect's AI advertising assistant. It guides business owners from their first question through setup and launch to a live campaign, at any hour.",
      deck: [`Sol guides business owners through their whole campaign, from the first question and the free ad plan to setup, launch and changes once ads are live.`, `It works in the website chat, by email and in each client’s private Slack channel, at any hour, and it helps Sales Partners prepare for every prospect.`],
      opening: `DSP Connect today introduced Sol, an AI advertising assistant that guides business owners through every step of an ad campaign, and supports the independent Sales Partners who introduce them.`,
      lead: "The big advertising platforms built assistants for trained media buyers. Sol is built for business owners who have never run an ad campaign, and it stays with them from the first question to a live campaign. Sol works in the chat on our website, by email and in each client's private Slack channel, at any hour of the day.",
      sections: [
        { h: "Before you spend anything", p: [
          "Ask Sol what streaming TV and online advertising cost, how they work and whether they fit your business, and get a straight answer in seconds. Starter questions next to the chat button get you going with one tap.",
          "Sol knows the free ad plan made from your website and talks you through it, from the channel mix to the budget split and the sample ads. It also shows you the demo account, so you can see every screen before you open an account.",
        ] },
        { h: "Through setup and launch", p: [
          "Sol knows where your setup stands and tells you only the next step, from confirming your plan to joining your private Slack channel with our team.",
          "The step most new advertisers worry about is adding a tracking tag to their website. Sol walks you through it one small step at a time, with steps written for WordPress, Shopify, Wix, Squarespace, Webflow, BigCommerce or Google Tag Manager. Nothing you paste can break your site, and it can be undone. Sol then checks your website and ticks \"Tracking placed\" for you, or writes the message for the person who looks after your website. Sol never asks for your website login or password.",
        ] },
        { h: "While your campaign runs", list: [
          "Answers about where your budget stands, from your own account.",
          "Changes to your ads, from new wording to a new offer. Sol takes your request to our team, and you approve every new or changed ad before it runs.",
          "Plain explanations of what each channel in your campaign does and how to read your results.",
          "A direct line to our team. When something needs a person, Sol passes it on with the details, so you never repeat yourself.",
        ] },
        { h: "For Sales Partners", p: ["In the partner portal, \"Prepare for a prospect\" reads a business's website and gives a partner the questions to ask, talking points, the objections to expect and a follow-up email with their own links. Sol also guides partners through onboarding and answers questions about payouts, commission and their clients' campaigns."] },
        { h: "What Sol will never do", list: [
          "Promise results. Advertising can't guarantee results.",
          "Tell you to spend more or add money.",
          "Ask for your website password.",
          "Keep you from a person. When something needs our team, Sol passes it on.",
        ] },
        { h: "Languages", p: ["Sol answers in English and Spanish. Portuguese and French are next."] },
      ],
      faq: [
        ["What does Sol help with?", "Your whole campaign. Sol answers questions before you start, talks you through your free ad plan, guides you through setup and your tracking tag, and once your ads are live it handles change requests and explains your campaign."],
        ["Is Sol a person?", "No. Sol is an AI assistant. Our team is behind it and steps in whenever something needs a person."],
        ["When is Sol available?", "At any hour, every day."],
        ["Where can I talk to Sol?", "In the chat on getdspconnect.com, by email, and in your private Slack channel once you are a client."],
        ["Do I need to know anything about advertising?", "No. Sol is written for business owners who have never run an ad campaign."],
      ],
      cta: [["Ask Sol on our website", "/"], ["Get your free ad plan", "/planner"]],
      keywords: ["AI advertising assistant for small business", "AI assistant for ad campaigns", "help running a streaming TV ad campaign", "small business advertising help", "how to add a tracking pixel to my website", "advertising help for first-time advertisers"],
    },
    es: {
      title: "Conozca a Sol, el asistente de IA para su campaña",
      headline: "DSP Connect presenta a Sol, un asistente de IA que guía a los dueños de negocio en cada paso de su campaña",
      description: "Sol es el asistente de publicidad con IA de DSP Connect. Guía a los dueños de negocio desde la primera pregunta hasta una campaña activa, a cualquier hora.",
      deck: [`Sol guía a los dueños de negocio en toda su campaña, desde la primera pregunta y el plan de anuncios gratis hasta la configuración, el lanzamiento y los cambios con los anuncios activos.`, `Funciona en el chat del sitio web, por correo y en el canal privado de Slack de cada cliente, a cualquier hora, y ayuda a los Socios de Ventas a prepararse para cada prospecto.`],
      opening: `DSP Connect presentó hoy a Sol, un asistente de publicidad con IA que guía a los dueños de negocio en cada paso de una campaña de anuncios y apoya a los Socios de Ventas independientes que los presentan.`,
      lead: "Las grandes plataformas de publicidad crearon asistentes para compradores de medios con experiencia. Sol está hecho para dueños de negocio que nunca han hecho una campaña de anuncios, y los acompaña desde la primera pregunta hasta una campaña activa. Sol funciona en el chat de nuestro sitio web, por correo y en el canal privado de Slack de cada cliente, a cualquier hora.",
      sections: [
        { h: "Antes de gastar nada", p: [
          "Pregúntele a Sol cuánto cuesta la publicidad en TV por streaming y en línea, cómo funciona y si es para su negocio, y reciba una respuesta clara en segundos.",
          "Sol conoce el plan de anuncios gratis hecho con su sitio web y se lo explica, desde la mezcla de canales hasta el reparto del presupuesto y los anuncios de muestra. También le muestra la cuenta de demostración, para que vea cada pantalla antes de abrir una cuenta.",
        ] },
        { h: "Durante la configuración y el lanzamiento", p: [
          "Sol sabe cómo va su configuración y le dice solo el siguiente paso, desde confirmar su plan hasta unirse a su canal privado de Slack con nuestro equipo.",
          "El paso que más preocupa es agregar una etiqueta de seguimiento a su sitio web. Sol le guía un paso pequeño a la vez, con pasos escritos para WordPress, Shopify, Wix, Squarespace, Webflow, BigCommerce o Google Tag Manager. Nada de lo que pegue puede dañar su sitio, y se puede deshacer. Luego Sol revisa su sitio web y marca \"Seguimiento instalado\" por usted, o escribe el mensaje para la persona que se encarga de su sitio. Sol nunca le pide la contraseña de su sitio web.",
        ] },
        { h: "Mientras su campaña está activa", list: [
          "Respuestas sobre cómo va su presupuesto, con los datos de su propia cuenta.",
          "Cambios a sus anuncios, desde un texto nuevo hasta una oferta nueva. Sol lleva su pedido a nuestro equipo, y usted aprueba cada anuncio nuevo o cambiado antes de que salga.",
          "Explicaciones claras de lo que hace cada canal de su campaña y de cómo leer sus resultados.",
          "Una línea directa con nuestro equipo. Cuando algo necesita a una persona, Sol lo pasa con los detalles, para que no tenga que repetir nada.",
        ] },
        { h: "Para Socios de Ventas", p: ["En el portal de socios, \"Prepárese para un prospecto\" lee el sitio web de un negocio y le da al socio las preguntas, los puntos para la conversación, las objeciones que puede esperar y un correo de seguimiento con sus propios enlaces. Sol también guía a los socios en su incorporación y responde sobre pagos, comisiones y las campañas de sus clientes."] },
        { h: "Lo que Sol nunca hará", list: [
          "Prometer resultados. La publicidad no puede garantizar resultados.",
          "Decirle que gaste más o que agregue dinero.",
          "Pedirle la contraseña de su sitio web.",
          "Alejarle de una persona. Cuando algo necesita a nuestro equipo, Sol lo pasa.",
        ] },
        { h: "Idiomas", p: ["Sol responde en inglés y en español. Siguen el portugués y el francés."] },
      ],
      faq: [
        ["¿Con qué ayuda Sol?", "Con toda su campaña. Sol responde antes de empezar, le explica su plan de anuncios gratis, le guía en la configuración y la etiqueta de seguimiento, y con los anuncios activos gestiona sus pedidos de cambios y le explica su campaña."],
        ["¿Sol es una persona?", "No. Sol es un asistente de inteligencia artificial. Nuestro equipo está detrás y responde cuando algo necesita a una persona."],
        ["¿Cuándo está disponible Sol?", "A cualquier hora, todos los días."],
        ["¿Dónde puedo hablar con Sol?", "En el chat de getdspconnect.com, por correo y en su canal privado de Slack cuando ya es cliente."],
      ],
      cta: [["Pregúntele a Sol", "/"], ["Reciba su plan de anuncios gratis", "/planner"]],
      keywords: ["asistente de publicidad con IA", "asistente de IA para campañas de anuncios", "ayuda con publicidad para pequeños negocios", "cómo instalar un píxel de seguimiento en mi sitio web"],
    },
  },
  {
    slug: "advertising-in-spanish",
    date: "2026-12-08",
    product: "/es",
    audience: "owners",
    en: {
      title: "Programmatic advertising in Spanish, start to finish",
      headline: "DSP Connect now works in Spanish from start to finish, with Portuguese and French next",
      description: "Spanish-speaking business owners and Sales Partners can now plan, sign up, set up and get support entirely in Spanish. Portuguese and French are next.",
      deck: [`Every page, the free ad planner, sign-up, setup, every email and Sol now work in Spanish.`, `Portuguese and French are next.`],
      opening: `DSP Connect today announced that business owners and Sales Partners can now use the service entirely in Spanish, from their first ad plan to live ads, with Portuguese and French to follow.`,
      lead: "Advertising should not depend on the language you run your business in. Every public page of DSP Connect now has a Spanish version at getdspconnect.com/es, written in neutral US Spanish.",
      sections: [
        { h: "What works in Spanish", list: [
          "Every page of the website, including the industry pages and comparisons.",
          "The free ad planner, which writes your plan and your sample ads in Spanish.",
          "Opening your account and paying, your setup page and your campaign brief.",
          "Every email we send you.",
          "Sol, our assistant, in the chat, by email and in Slack.",
          "Videos recorded in Spanish, with their own playlist.",
          "For Sales Partners, the portal, the sales kit, the training and the agreement (a Spanish translation; the English version controls).",
        ] },
        { h: "What stays in English", p: ["The ad platform's own screens are in English. Everything around them, including setup, support and every message from us, is in Spanish."] },
        { h: "Portuguese and French are next", p: ["We are adding Portuguese and French next, starting with Sol and the questions you can ask Sol on our website."] },
      ],
      faq: [
        ["How do I switch to Spanish?", "Use the \"Español\" link at the top of any page, or go straight to getdspconnect.com/es."],
        ["Can my ads be in Spanish?", "Yes. A plan made in Spanish gets Spanish sample ads, and your final ads are made in the language you choose."],
        ["Is the Sales Partner Agreement available in Spanish?", "Yes, as a translation for reference. The English version is the one that controls."],
      ],
      cta: [["Ver el sitio en español", "/es"], ["Plan de anuncios gratis", "/es/planner"]],
      keywords: ["advertising in Spanish", "Spanish language advertising platform", "publicidad en español para negocios", "Hispanic business advertising", "streaming TV ads in Spanish"],
    },
    es: {
      title: "Publicidad programática en español, de principio a fin",
      headline: "DSP Connect ya funciona en español de principio a fin, y siguen el portugués y el francés",
      description: "Los dueños de negocio y Socios de Ventas hispanohablantes ya pueden planear, registrarse, configurar y recibir ayuda en español. Siguen el portugués y el francés.",
      deck: [`Cada página, el planificador de anuncios gratis, el registro, la configuración, cada correo y Sol ya funcionan en español.`, `Siguen el portugués y el francés.`],
      opening: `DSP Connect anunció hoy que los dueños de negocio y los Socios de Ventas ya pueden usar el servicio completamente en español, desde su primer plan de anuncios hasta sus anuncios activos, y que siguen el portugués y el francés.`,
      lead: "La publicidad no debería depender del idioma en que maneja su negocio. Cada página pública de DSP Connect tiene ahora una versión en español en getdspconnect.com/es, en español neutro de Estados Unidos.",
      sections: [
        { h: "Lo que funciona en español", list: [
          "Cada página del sitio web, incluidas las páginas por industria y las comparaciones.",
          "El planificador de anuncios gratis, que escribe su plan y sus anuncios de muestra en español.",
          "Abrir su cuenta y pagar, su página de configuración y el resumen de su campaña.",
          "Cada correo que le enviamos.",
          "Sol, nuestro asistente, en el chat, por correo y en Slack.",
          "Videos grabados en español, con su propia lista de reproducción.",
          "Para Socios de Ventas, el portal, el kit de ventas, la capacitación y el acuerdo (una traducción; rige la versión en inglés).",
        ] },
        { h: "Lo que sigue en inglés", p: ["Las pantallas de la plataforma de publicidad están en inglés. Todo lo demás, la configuración, la ayuda y cada mensaje nuestro, está en español."] },
        { h: "Siguen el portugués y el francés", p: ["Vamos a agregar el portugués y el francés, empezando por Sol y las preguntas que puede hacerle a Sol en nuestro sitio web."] },
      ],
      faq: [
        ["¿Cómo cambio al español?", "Use el enlace \"Español\" arriba en cualquier página, o vaya directo a getdspconnect.com/es."],
        ["¿Mis anuncios pueden estar en español?", "Sí. Un plan hecho en español recibe anuncios de muestra en español, y sus anuncios finales se hacen en el idioma que usted elija."],
      ],
      cta: [["Ver el sitio en español", "/"], ["Plan de anuncios gratis", "/planner"]],
      keywords: ["publicidad en español", "publicidad programática en español", "anuncios en TV por streaming en español", "publicidad para negocios hispanos"],
    },
  },
  {
    slug: "sales-partner-program",
    date: "2026-12-10",
    product: "/partners",
    audience: "partners",
    en: {
      title: "Sell advertising on commission as a Sales Partner",
      headline: `Sell streaming TV advertising to local businesses and earn ${PARTNER_PCT}% of their ad spend, paid daily`,
      description: `ISOs, merchant-services agents and independent reps can sell programmatic advertising, earn ${PARTNER_PCT}% of clients' qualified ad spend, paid daily, and build a team.`,
      deck: [`ISOs, merchant-services agents and independent reps earn ${PARTNER_PCT}% of their clients’ qualified ad spend, paid daily through Stripe, with residuals.`, `Free to join, with automatic approval, sales teams of up to 50 reps, and Sol to help prepare for every prospect.`],
      opening: `DSP Connect today opened its Authorized Sales Partner program to independent sales agents, ISOs and merchant-services agents who want to offer streaming TV and programmatic advertising to the local businesses they already serve.`,
      lead: "Local businesses already trust the people who sell them payment processing, phones and software. The DSP Connect Authorized Sales Partner program lets those people offer streaming TV and programmatic advertising as an independent sales agent, without becoming an agency or running any campaigns.",
      sections: [
        { h: "How it works", p: ["You introduce business owners. DSP Connect sets up and runs their advertising. The client pays DSP Connect directly at our published prices, so you never handle money or carry billing risk. You are an independent sales partner, not a reseller."] },
        { h: "What you earn, and for how long", p: [
          `${PARTNER_PCT}% of each client's qualified ad spend, held for 7 days and then paid daily through Stripe, for as long as the client's account is open. Residuals continue after a partnership ends, unless it is ended for cause.`,
          "It is commission only. It is free to join, with no salary, no draw and no guaranteed income.",
        ] },
        { h: "How to join", list: [
          "Apply at getdspconnect.com/partners, as an individual or a company.",
          "Sign the Authorized Sales Partner Agreement online.",
          "Verify your payout account with Stripe. You are approved automatically once both are done.",
          "Finish the short training, 14 lessons of about two minutes each.",
        ] },
        { h: "Build a sales team", p: ["Add up to 50 reps in your partner portal. Each rep gets their own sign-in and links and sees only their own clients. Every client is credited to you, you see which rep brought each one, and all commission is paid to you."] },
        { h: "Your tools", list: [
          "Your own links to open an account, the demo and the free ad planner. A plan made from your planner link credits you, even if the owner signs up later on another device.",
          "Sample ads in each prospect's own brand, made with their plan, so they see their campaign in the first meeting.",
          "\"Prepare for a prospect\" with Sol. Enter a business's website and get questions to ask, talking points, likely objections and a follow-up email with your links.",
          "A sales kit with emails and a call script, and a printable leave-behind with your own QR code.",
          "Each client's setup progress, spend and your commission, in one place.",
        ] },
        { h: "The rules that protect your clients", list: [
          "Never promise results. Advertising can't guarantee results.",
          "Never advise a client to spend more.",
          "No bulk email or cold outreach. Our templates are for people who already know you.",
        ] },
      ],
      faq: [
        ["Do I need advertising experience?", "No. If you can talk to a business owner about getting more customers, the training, the demo and Sol cover the rest."],
        ["Is there a cost to join?", "No. There is no fee to apply or to join."],
        ["What do my clients pay?", `Accounts start from a $${MIN_BUDGET} ad budget. ${FEE} There is no long-term contract.`],
        ["How often am I paid?", "Daily through Stripe, once each day's commission has passed its 7-day hold."],
        ["Can I do this alongside merchant services or another sales job?", "Yes. The program is built for people who already call on local businesses and want another product to offer them."],
      ],
      cta: [["Become a Sales Partner", "/partners"], ["See the demo", "/#market"]],
      keywords: ["independent sales agent advertising", "sell advertising on commission", "commission only sales advertising", "residual income sales", "ISO side income", "merchant services agent additional product", "become an advertising sales agent", "sell streaming TV advertising"],
    },
    es: {
      title: "Venda publicidad por comisión como Socio de Ventas",
      headline: `Venda publicidad en TV por streaming a negocios locales y gane el ${PARTNER_PCT}% de su gasto en anuncios, pagado a diario`,
      description: `ISOs, agentes de servicios para comercios y representantes independientes pueden vender publicidad programática y ganar el ${PARTNER_PCT}% del gasto de sus clientes, a diario.`,
      deck: [`ISOs, agentes de servicios para comercios y representantes independientes ganan el ${PARTNER_PCT}% del gasto calificado de sus clientes, pagado a diario por Stripe, con residuales.`, `Unirse es gratis, con aprobación automática, equipos de hasta 50 representantes y Sol para preparar cada prospecto.`],
      opening: `DSP Connect abrió hoy su programa de Socios de Ventas Autorizados a agentes de ventas independientes, ISOs y agentes de servicios para comercios que quieren ofrecer publicidad en TV por streaming y publicidad programática a los negocios locales que ya atienden.`,
      lead: "Los negocios locales ya confían en las personas que les venden procesamiento de pagos, teléfonos y software. El programa de Socios de Ventas Autorizados de DSP Connect les permite ofrecer publicidad en TV por streaming y publicidad programática como agentes de ventas independientes, sin ser una agencia ni manejar campañas.",
      sections: [
        { h: "Cómo funciona", p: ["Usted presenta a los dueños de negocio. DSP Connect configura y maneja su publicidad. El cliente le paga directamente a DSP Connect a nuestros precios publicados, así que usted nunca maneja dinero ni asume riesgo de cobro. Usted es un socio de ventas independiente, no un revendedor."] },
        { h: "Cuánto gana y por cuánto tiempo", p: [
          `El ${PARTNER_PCT}% del gasto calificado en anuncios de cada cliente, retenido 7 días y luego pagado a diario por Stripe, mientras la cuenta del cliente esté abierta. Los residuales continúan después de terminar la sociedad, salvo que se termine por causa justificada.`,
          "Es solo por comisión. Unirse es gratis, sin salario, sin anticipo y sin ingresos garantizados.",
        ] },
        { h: "Cómo unirse", list: [
          "Solicite su ingreso en getdspconnect.com/es/partners, como persona o como empresa.",
          "Firme en línea el Acuerdo de Socio de Ventas Autorizado.",
          "Verifique su cuenta de pagos con Stripe. Se le aprueba automáticamente cuando ambos pasos están hechos.",
          "Termine la capacitación corta, 14 lecciones de unos dos minutos.",
        ] },
        { h: "Arme un equipo de ventas", p: ["Agregue hasta 50 representantes en su portal. Cada uno tiene su propio acceso y sus propios enlaces, y solo ve sus propios clientes. Cada cliente se le acredita a usted, y toda la comisión se le paga a usted."] },
        { h: "Sus herramientas", list: [
          "Sus propios enlaces para abrir una cuenta, la demostración y el planificador de anuncios gratis, que le acredita aunque el dueño se registre después en otro dispositivo.",
          "Anuncios de muestra con la marca de cada prospecto, hechos con su plan.",
          "\"Prepárese para un prospecto\" con Sol, con preguntas, puntos para la conversación, objeciones y un correo de seguimiento con sus enlaces.",
          "Un kit de ventas, un guion para la llamada y una hoja informativa imprimible con su código QR.",
        ] },
        { h: "Las reglas que protegen a sus clientes", list: [
          "Nunca prometa resultados. La publicidad no puede garantizar resultados.",
          "Nunca aconseje a un cliente gastar más.",
          "Nada de correos masivos ni contacto en frío.",
        ] },
      ],
      faq: [
        ["¿Necesito experiencia en publicidad?", "No. Si puede hablar con un dueño de negocio sobre conseguir más clientes, la capacitación, la demostración y Sol cubren el resto."],
        ["¿Cuesta unirse?", "No. No hay ninguna tarifa para solicitar ni para unirse."],
        ["¿Qué pagan mis clientes?", `Las cuentas empiezan con un presupuesto de anuncios de $${MIN_BUDGET}. ${FEE_ES} No hay contrato a largo plazo.`],
        ["¿Cada cuánto me pagan?", "A diario por Stripe, cuando la comisión de cada día cumple su retención de 7 días."],
      ],
      cta: [["Hágase Socio de Ventas", "/partners"], ["Ver la demostración", "/#market"]],
      keywords: ["agente de ventas independiente publicidad", "vender publicidad por comisión", "ingresos residuales ventas", "trabajo de ventas solo por comisión", "vender publicidad en TV por streaming"],
    },
  },
];

/** Today in Phoenix, as YYYY-MM-DD. */
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Phoenix" });
/** Released: its day has come. A release scheduled for later stays hidden everywhere until then. */
// Preview builds show every announcement, so they can be read and checked before their day.
export const isOut = (n: NewsPost) => process.env.VERCEL_ENV === "preview" || n.date <= today();
export const newsBySlug = (slug: string) => NEWS.find((n) => n.slug === slug);
export const newsFor = (n: NewsPost, lang: Lang): NewsBody => (lang === "es" ? n.es : n.en);
/** Newest first. */
export const newsSorted = () => NEWS.filter(isOut).sort((a, b) => b.date.localeCompare(a.date));
/** "December 1, 2026" / "1 de diciembre de 2026". */
export const newsDay = (date: string, lang: Lang) => new Date(`${date}T12:00:00Z`).toLocaleDateString(lang === "es" ? "es-US" : "en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

export const ABOUT = {
  en: `DSP Connect is a programmatic advertising service that opens streaming TV, apps and websites to any business from a $${MIN_BUDGET} ad budget, without an enterprise contract. Ads run across ${EXCHANGES} ad exchanges, and DSP Connect sets up the account, tracking, ads and audience so ads are live within ${SETUP_DAYS} days of payment. ${FEE} Business owners, agencies and independent Sales Partners use DSP Connect in English and Spanish. DSP Connect is a service of Influence Crafters LLC. Learn more at getdspconnect.com.`,
  es: `DSP Connect es un servicio de publicidad programática que abre la TV por streaming, las aplicaciones y los sitios web a cualquier negocio desde un presupuesto de anuncios de $${MIN_BUDGET}, sin contrato empresarial. Los anuncios se muestran en ${EXCHANGES} exchanges de anuncios, y DSP Connect configura la cuenta, el seguimiento, los anuncios y la audiencia para que estén activos en ${SETUP_DAYS} días después del pago. ${FEE_ES} Dueños de negocio, agencias y Socios de Ventas independientes usan DSP Connect en inglés y en español. DSP Connect es un servicio de Influence Crafters LLC. Más información en getdspconnect.com/es.`,
};

/** The whole announcement as plain text: for structured data (articleBody), the RSS feed and llms-full.txt. */
export function newsText(n: NewsPost, lang: Lang): string {
  const b = newsFor(n, lang);
  return [`${newsDay(n.date, lang)}. ${b.opening}`, b.lead,
    ...b.sections.map((x) => [x.h, ...(x.p || []), ...(x.list || []).map((l) => `- ${l}`)].join("\n")),
    ...b.faq.map(([q, a]) => `${q}\n${a}`)].join("\n\n");
}
