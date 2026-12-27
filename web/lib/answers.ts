// Answers to the questions business owners ask search engines and AI assistants (ChatGPT, Claude, Perplexity,
// Gemini) about TV and online advertising. Each one is its own page at /answers/<slug>, in English and Spanish,
// written so the first sentence answers the question: that is the sentence an assistant quotes.
// Only what is true and on the site: figures come from lib/site.ts and the case studies, never estimates.
import { EXCHANGES, MIN_BUDGET, SETUP_DAYS } from "./site";
import type { Lang } from "./i18n";

type Text = { en: string; es: string };
const T = (en: string, es: string): Text => ({ en, es });

export type Answer = {
  slug: string;
  /** The question as an owner would type it. Also the page title. */
  q: Text;
  /** One or two sentences that answer it outright. */
  short: Text;
  /** Short sections: [heading, paragraphs]. */
  body: { h: Text; p: Text[] }[];
  /** Follow-up questions on the same page (also the page's FAQ structured data). */
  faq: [Text, Text][];
  /** Related case studies by slug. */
  cases?: string[];
};

export const ANSWERS: Answer[] = [
  {
    slug: "how-much-do-streaming-tv-ads-cost",
    q: T("How much do streaming TV ads cost for a small business?", "¿Cuánto cuestan los anuncios en TV por streaming para un negocio pequeño?"),
    short: T(
      `With DSP Connect, a small business can start streaming TV (CTV) ads from a $${MIN_BUDGET} ad budget, with no monthly platform fee and no long-term contract. Streaming TV is bought household by household, so you pay to reach the homes in your area, not a whole broadcast market.`,
      `Con DSP Connect, un negocio pequeño puede empezar con anuncios en TV por streaming (CTV) desde un presupuesto de $${MIN_BUDGET}, sin cuota mensual de plataforma y sin contrato a largo plazo. La TV por streaming se compra hogar por hogar, así que paga por llegar a los hogares de su zona, no a todo un mercado de transmisión.`),
    body: [
      { h: T("What the budget pays for", "Qué paga el presupuesto"), p: [
        T(`Your ad budget buys ad views on streaming TV apps, plus online video, banner and native ads if your plan includes them. Our fee is included in the price of your ads, so there is no separate platform charge. The account, tracking, audience and ad review are set up for you, and ads go live within ${SETUP_DAYS} days of payment.`,
          `Su presupuesto compra vistas de sus anuncios en aplicaciones de TV por streaming, y también video en línea, banners y anuncios nativos si su plan los incluye. Nuestra tarifa está incluida en el precio de sus anuncios, así que no hay un cobro aparte de plataforma. La cuenta, el seguimiento, la audiencia y la revisión de anuncios se configuran por usted, y los anuncios salen en ${SETUP_DAYS} días desde el pago.`),
      ] },
      { h: T("What a small budget can reach", "Hasta dónde llega un presupuesto pequeño"), p: [
        T("In one of our case studies, a neighborhood restaurant put its commercial in front of 4,321 local households across 25 streaming apps, including Roku Channel, Tubi and Peacock, for about 5 cents a household. Results depend on your area, audience and offer, and advertising can't guarantee them.",
          "En uno de nuestros casos, un restaurante de barrio puso su comercial frente a 4,321 hogares de la zona en 25 aplicaciones de streaming, entre ellas Roku Channel, Tubi y Peacock, por unos 5 centavos por hogar. Los resultados dependen de su zona, su audiencia y su oferta, y la publicidad no puede garantizarlos."),
      ] },
      { h: T("See your own numbers first", "Vea primero sus propios números"), p: [
        T("The free ad planner reads your website and splits the budget you choose across channels, in dollars, with the reason for each. It takes about 30 seconds and needs no card.",
          "El planificador de anuncios gratis lee su sitio web y reparte el presupuesto que usted elija entre canales, en dólares, con la razón de cada uno. Tarda unos 30 segundos y no pide tarjeta."),
      ] },
    ],
    faq: [
      [T("Is there a monthly fee?", "¿Hay una cuota mensual?"), T("No. There is no monthly platform fee. Our fee is included in the price of your ads.", "No. No hay cuota mensual de plataforma. Nuestra tarifa está incluida en el precio de sus anuncios.")],
      [T("Can I stop any time?", "¿Puedo parar cuando quiera?"), T("Yes. There is no long-term contract. Unspent ad budget is refunded, less the payment processing fee.", "Sí. No hay contrato a largo plazo. El presupuesto no invertido se reembolsa, menos la comisión de procesamiento del pago.")],
    ],
    cases: ["restaurant-streaming-tv-reach", "restaurant-mothers-day-roas"],
  },
  {
    slug: "how-to-advertise-on-streaming-tv",
    q: T("How do I get my business on streaming TV?", "¿Cómo pongo mi negocio en la TV por streaming?"),
    short: T(
      `You need a video ad, a way to buy streaming TV ad space, and a target area. DSP Connect handles all three: it plans the campaign from your website, makes your commercial, and runs it on streaming TV apps across ${EXCHANGES} ad exchanges, live within ${SETUP_DAYS} days of payment.`,
      `Necesita un anuncio en video, una forma de comprar espacio en TV por streaming y una zona a la cual llegar. DSP Connect se encarga de las tres cosas: planea la campaña a partir de su sitio web, hace su comercial y lo pone en aplicaciones de TV por streaming a través de ${EXCHANGES} exchanges de anuncios, activo en ${SETUP_DAYS} días desde el pago.`),
    body: [
      { h: T("The steps", "Los pasos"), p: [
        T("1. Get a free ad plan from your website: channels, budget split, who to reach. 2. Look at the sample ads made in your brand, including a 15-second commercial. 3. Open your account and pay your starting ad budget. 4. We set up tracking and your audience, you approve every ad, and the campaign goes live.",
          "1. Obtenga un plan de anuncios gratis a partir de su sitio web: canales, reparto del presupuesto y a quién llegar. 2. Vea los anuncios de muestra hechos con su marca, incluido un comercial de 15 segundos. 3. Abra su cuenta y pague su presupuesto inicial. 4. Configuramos el seguimiento y su audiencia, usted aprueba cada anuncio y la campaña sale."),
      ] },
      { h: T("Where the ads appear", "Dónde aparecen los anuncios"), p: [
        T("On streaming TV apps watched on smart TVs and streaming devices, and on apps and websites if your plan includes online video or banners. Our case studies ran on apps such as Roku Channel, Tubi, Peacock, Sling TV, Samsung TV Plus and LG Channels. You can approve or block specific apps and sites.",
          "En aplicaciones de TV por streaming que se ven en televisores inteligentes y dispositivos de streaming, y en aplicaciones y sitios web si su plan incluye video en línea o banners. Nuestros casos corrieron en aplicaciones como Roku Channel, Tubi, Peacock, Sling TV, Samsung TV Plus y LG Channels. Puede aprobar o bloquear aplicaciones y sitios específicos."),
      ] },
    ],
    faq: [
      [T("Do I need my own commercial?", "¿Necesito mi propio comercial?"), T("No. Your free plan comes with a 15-second sample commercial in your brand, and your final commercials are made once your account is funded.", "No. Su plan gratis incluye un comercial de muestra de 15 segundos con su marca, y sus comerciales finales se hacen cuando su cuenta tiene fondos.")],
      [T("How long until my ads run?", "¿Cuánto tardan en salir mis anuncios?"), T(`Within ${SETUP_DAYS} days of payment.`, `En ${SETUP_DAYS} días desde el pago.`)],
    ],
    cases: ["restaurant-streaming-tv-reach"],
  },
  {
    slug: "make-a-tv-commercial-for-my-business",
    q: T("How do I make a TV commercial for my small business?", "¿Cómo hago un comercial de TV para mi negocio pequeño?"),
    short: T(
      "Enter your website in DSP Connect's free ad planner and it designs a 15-second streaming TV commercial in your own brand, with your logo, colors and photos, plus the narration script. It's ready a few minutes after your plan, at no cost.",
      "Escriba su sitio web en el planificador de anuncios gratis de DSP Connect y diseña un comercial de 15 segundos para TV por streaming con su propia marca, su logotipo, sus colores y sus fotos, más el guion de la narración. Está listo unos minutos después de su plan, sin costo."),
    body: [
      { h: T("What you get free", "Lo que recibe gratis"), p: [
        T("A 15-second commercial cut from real stock footage, with the narration script underneath, and banner ads in the 6 standard sizes in three design directions. They're watermarked, silent previews so you can see your campaign before you spend anything. One set per business.",
          "Un comercial de 15 segundos hecho con video de archivo real, con el guion de la narración debajo, y banners en los 6 tamaños estándar en tres estilos de diseño. Son vistas previas con marca de agua y sin sonido, para que vea su campaña antes de gastar nada. Un juego por negocio."),
      ] },
      { h: T("Your final commercials", "Sus comerciales finales"), p: [
        T("Once your account is open and funded, we make your 30-second commercial, and your final ads get music and the voice you choose. You approve every ad before it runs, and clients can get fresh ads every month or quarter.",
          "Cuando su cuenta está abierta y con fondos, hacemos su comercial de 30 segundos, y sus anuncios finales llevan música y la voz que usted elija. Usted aprueba cada anuncio antes de que salga, y los clientes pueden recibir anuncios nuevos cada mes o cada trimestre."),
      ] },
    ],
    faq: [
      [T("Do I need to film anything?", "¿Tengo que grabar algo?"), T("No. The commercial is built from your website's brand and photos and real stock footage.", "No. El comercial se hace con la marca y las fotos de su sitio web y video de archivo real.")],
      [T("Where does the commercial run?", "¿Dónde sale el comercial?"), T("On streaming TV apps and online video, targeted to the area and audience in your plan.", "En aplicaciones de TV por streaming y video en línea, dirigido a la zona y la audiencia de su plan.")],
    ],
  },
  {
    slug: "free-advertising-plan-for-my-business",
    q: T("Where can I get a free advertising plan for my business?", "¿Dónde consigo un plan de publicidad gratis para mi negocio?"),
    short: T(
      `DSP Connect's free ad planner writes one from your website in about 30 seconds: which channels fit (streaming TV, local radio, online video, display, native and retargeting), how to split your budget in dollars from $${MIN_BUDGET}, who to reach, the ads you need and how results are counted. No card and no call.`,
      `El planificador de anuncios gratis de DSP Connect escribe uno a partir de su sitio web en unos 30 segundos: qué canales le convienen (TV por streaming, radio local, video en línea, display, nativos y retargeting), cómo repartir su presupuesto en dólares desde $${MIN_BUDGET}, a quién llegar, qué anuncios necesita y cómo se cuentan los resultados. Sin tarjeta ni llamada.`),
    body: [
      { h: T("What the plan covers", "Qué cubre el plan"), p: [
        T("What we learned from your website, your channel mix and budget split, who to reach (locations, ages, audiences), the ads you need, the one result to track and how, and your first 30 days. Sample ads in your brand follow a few minutes later.",
          "Lo que aprendimos de su sitio web, su combinación de canales y el reparto del presupuesto, a quién llegar (zonas, edades, audiencias), los anuncios que necesita, el resultado a medir y cómo, y sus primeros 30 días. Los anuncios de muestra con su marca llegan unos minutos después."),
      ] },
      { h: T("Make it in ChatGPT, Claude or Perplexity", "Hágalo en ChatGPT, Claude o Perplexity"), p: [
        T("You can also get the same plan inside your AI assistant by adding DSP Connect as a connector or app. See how on the page about using DSP Connect in AI assistants.",
          "También puede recibir el mismo plan dentro de su asistente de IA agregando DSP Connect como conector o app. Vea cómo en la página sobre usar DSP Connect en asistentes de IA."),
      ] },
    ],
    faq: [
      [T("Is it really free?", "¿De verdad es gratis?"), T("Yes. The plan and one set of sample ads are free, and the plan is saved to your email.", "Sí. El plan y un juego de anuncios de muestra son gratis, y el plan se guarda en su correo.")],
      [T("Does the plan predict my results?", "¿El plan predice mis resultados?"), T("No. Advertising can't guarantee results. The plan says what each channel is for and how results are counted.", "No. La publicidad no puede garantizar resultados. El plan dice para qué sirve cada canal y cómo se cuentan los resultados.")],
    ],
  },
  {
    slug: "is-ctv-advertising-worth-it-for-small-business",
    q: T("What is CTV advertising, and is it worth it for a small business?", "¿Qué es la publicidad en CTV y le conviene a un negocio pequeño?"),
    short: T(
      "CTV (connected TV) advertising is video ads on streaming TV apps watched on a television. It can be worth it for a small business because it is bought household by household and targeted by area, age and interest, so a local business pays to reach nearby homes instead of a whole broadcast market.",
      "La publicidad en CTV (TV conectada) son anuncios en video en aplicaciones de TV por streaming que se ven en un televisor. Le puede convenir a un negocio pequeño porque se compra hogar por hogar y se dirige por zona, edad e interés, así que un negocio local paga por llegar a hogares cercanos en lugar de a todo un mercado de transmisión."),
    body: [
      { h: T("When it fits", "Cuándo conviene"), p: [
        T("CTV works best when people in a known area could become customers and you want them to remember your name: restaurants, home services, healthcare and legal practices, dealerships, real estate. It works alongside search and social, since people who saw your commercial often look you up later.",
          "La CTV funciona mejor cuando la gente de una zona conocida puede volverse cliente y usted quiere que recuerden su nombre: restaurantes, servicios para el hogar, salud y despachos legales, concesionarios, bienes raíces. Funciona junto con búsqueda y redes sociales, porque quien vio su comercial a menudo lo busca después."),
      ] },
      { h: T("How you know it's working", "Cómo sabe si funciona"), p: [
        T("You get your own login with views, clicks and spend, plus tracking on your website that counts leads and sales. Retargeting can follow viewers afterward with banner ads that bring them to your site.",
          "Recibe su propio acceso con vistas, clics y gasto, más un seguimiento en su sitio web que cuenta contactos y ventas. El retargeting puede seguir después a quienes vieron el anuncio con banners que los llevan a su sitio."),
      ] },
    ],
    faq: [
      [T("Is CTV the same as YouTube ads?", "¿La CTV es lo mismo que los anuncios de YouTube?"), T("No. CTV means streaming TV apps on a television. Online video on phones and computers is a separate channel your plan can include.", "No. CTV son aplicaciones de TV por streaming en un televisor. El video en línea en teléfonos y computadoras es un canal aparte que su plan puede incluir.")],
      [T("What's the minimum budget?", "¿Cuál es el presupuesto mínimo?"), T(`$${MIN_BUDGET} to start.`, `$${MIN_BUDGET} para empezar.`)],
    ],
    cases: ["restaurant-mothers-day-roas", "restaurant-streaming-tv-reach"],
  },
  {
    slug: "programmatic-advertising-for-small-business",
    q: T("Can a small business use programmatic advertising?", "¿Un negocio pequeño puede usar publicidad programática?"),
    short: T(
      `Yes. Programmatic advertising buys ad space automatically across many apps, websites and streaming TV services at once. Platforms like The Trade Desk usually start with a negotiated contract, but DSP Connect opens the same kind of buying to any business from a $${MIN_BUDGET} ad budget, with the account set up for you.`,
      `Sí. La publicidad programática compra espacios de anuncios automáticamente en muchas aplicaciones, sitios web y servicios de TV por streaming a la vez. Plataformas como The Trade Desk suelen empezar con un contrato negociado, pero DSP Connect abre el mismo tipo de compra a cualquier negocio desde un presupuesto de $${MIN_BUDGET}, con la cuenta configurada por usted.`),
    body: [
      { h: T("What you don't have to do", "Lo que no tiene que hacer"), p: [
        T(`You don't need to learn ad software. We set up the account, tracking, ads and audience within ${SETUP_DAYS} days, and automatic rules drop the apps and sites that aren't performing and move budget to the ones that are.`,
          `No necesita aprender a usar software de anuncios. Configuramos la cuenta, el seguimiento, los anuncios y la audiencia en ${SETUP_DAYS} días, y reglas automáticas quitan las aplicaciones y sitios que no rinden y pasan el presupuesto a los que sí.`),
      ] },
    ],
    faq: [
      [T("What is a DSP?", "¿Qué es un DSP?"), T("A demand-side platform: the software that buys programmatic ads. DSP Connect runs it for you.", "Una plataforma del lado de la demanda: el software que compra anuncios programáticos. DSP Connect lo maneja por usted.")],
      [T("Which ad formats can I run?", "¿Qué formatos puedo usar?"), T("Video, banner and native ads, on streaming TV, apps and websites.", "Anuncios en video, banner y nativos, en TV por streaming, aplicaciones y sitios web.")],
    ],
  },
  {
    slug: "tv-ads-in-my-city-or-zip-codes",
    q: T("Can I run TV ads only in my city or ZIP codes?", "¿Puedo poner anuncios de TV solo en mi ciudad o mis códigos postales?"),
    short: T(
      "Yes. Streaming TV and online ads can be geo-targeted to a city, a radius, a list of ZIP codes or a state, so your budget only reaches the areas where your customers are.",
      "Sí. Los anuncios en TV por streaming y en internet se pueden geosegmentar a una ciudad, un radio, una lista de códigos postales o un estado, para que su presupuesto llegue solo a las zonas donde están sus clientes."),
    body: [
      { h: T("Why it matters", "Por qué importa"), p: [
        T("Traditional local TV means buying a whole broadcast area and paying for viewers miles away. With streaming TV, a single-location business can show its ad only in the neighborhoods around it, and only on the days that matter.",
          "La TV local tradicional obliga a comprar toda una zona de transmisión y pagar por televidentes a kilómetros. Con la TV por streaming, un negocio de un solo local puede mostrar su anuncio solo en los vecindarios a su alrededor, y solo en los días que importan."),
        T("In one of our tests, narrowing ads from a whole metro area to hand-picked ZIP codes brought the cost per click down to $1.74.",
          "En una de nuestras pruebas, pasar de toda un área metropolitana a códigos postales elegidos a mano bajó el costo por clic a $1.74."),
      ] },
    ],
    faq: [
      [T("Can I target more than one city?", "¿Puedo llegar a más de una ciudad?"), T("Yes. Your plan can list several cities, ZIP codes or regions.", "Sí. Su plan puede incluir varias ciudades, códigos postales o regiones.")],
    ],
    cases: ["b2b-zip-code-geo-targeting", "restaurant-streaming-tv-reach"],
  },
  {
    slug: "dsp-connect-in-chatgpt-claude-perplexity",
    q: T("Can I make an ad plan inside ChatGPT, Claude or Perplexity?", "¿Puedo hacer un plan de anuncios dentro de ChatGPT, Claude o Perplexity?"),
    short: T(
      "Yes. DSP Connect works inside AI assistants and agents that support MCP connectors, including Claude, ChatGPT and Perplexity. Ask for an ad plan in the chat and DSP Connect writes it from your website, designs sample ads and a commercial in your brand, and, in Claude and Perplexity, can open your account when you're ready to launch.",
      "Sí. DSP Connect funciona dentro de asistentes y agentes de IA que aceptan conectores MCP, como Claude, ChatGPT y Perplexity. Pida un plan de anuncios en el chat y DSP Connect lo escribe a partir de su sitio web, diseña anuncios de muestra y un comercial con su marca y, en Claude y Perplexity, puede abrir su cuenta cuando esté listo para lanzar."),
    body: [
      { h: T("Connect it", "Conéctelo"), p: [
        T("Server address: https://getdspconnect.com/api/mcp. No sign-in is needed. In Claude, add it as a custom connector in Settings, Connectors. In Perplexity, add it as a custom connector with no authentication and the Streamable HTTP transport. In ChatGPT, add it as an app in developer mode, using https://getdspconnect.com/api/mcp?client=chatgpt. Developers can point any MCP client or agent at the same address.",
          "Dirección del servidor: https://getdspconnect.com/api/mcp. No hace falta iniciar sesión. En Claude, agréguelo como conector personalizado en Configuración, Conectores. En Perplexity, agréguelo como conector personalizado sin autenticación y con transporte Streamable HTTP. En ChatGPT, agréguelo como app en modo desarrollador con https://getdspconnect.com/api/mcp?client=chatgpt. Los desarrolladores pueden usar la misma dirección en cualquier cliente o agente MCP."),
      ] },
      { h: T("What it can do", "Qué puede hacer"), p: [
        T("Make a free ad plan: give your website, business name, email, industry, area and budget. Get the sample ads: banners in 6 sizes and a 15-second commercial, a few minutes after the plan. Launch the campaign (Claude, Perplexity and other MCP clients): after you agree to the terms, it opens your account and gives you a secure Stripe link to pay your starting budget yourself. In ChatGPT, you open your account from your plan page instead.",
          "Hacer un plan de anuncios gratis: dé su sitio web, nombre del negocio, correo, industria, zona y presupuesto. Ver los anuncios de muestra: banners en 6 tamaños y un comercial de 15 segundos, unos minutos después del plan. Lanzar la campaña (Claude, Perplexity y otros clientes MCP): después de aceptar los términos, abre su cuenta y le da un enlace seguro de Stripe para que usted pague su presupuesto inicial. En ChatGPT, abre su cuenta desde la página de su plan."),
        T("Try asking: \"Make me an ad plan for my roofing company in Mesa, budget $2,000.\" or \"I want a TV commercial for my restaurant.\"",
          "Pruebe a pedir: \"Hazme un plan de anuncios para mi empresa de techos en Mesa, presupuesto de $2,000.\" o \"Quiero un comercial de TV para mi restaurante.\""),
      ] },
      { h: T("Your data", "Sus datos"), p: [
        T("The connector receives only what you give it for the plan. Your plan is saved to your email and handled under our privacy policy, the same as a plan made on this site. Nothing is charged in the chat: payment happens only on Stripe's page.",
          "El conector recibe solo lo que usted le da para el plan. Su plan se guarda en su correo y se maneja según nuestra política de privacidad, igual que un plan hecho en este sitio. No se cobra nada en el chat: el pago ocurre solo en la página de Stripe."),
      ] },
    ],
    faq: [
      [T("Can my AI agent do this for me?", "¿Mi agente de IA puede hacerlo por mí?"), T("Yes. Any agent that supports MCP can make the plan and fetch the sample ads. Agreeing to the terms and paying stay with you.", "Sí. Cualquier agente que acepte MCP puede hacer el plan y traer los anuncios de muestra. Aceptar los términos y pagar quedan en sus manos.")],
      [T("Does it cost anything to connect?", "¿Cuesta algo conectarlo?"), T("No. The connector, the plan and the sample ads are free.", "No. El conector, el plan y los anuncios de muestra son gratis.")],
    ],
  },
];

export const answerBySlug = (slug: string) => ANSWERS.find((a) => a.slug === decodeURIComponent(slug));

/** An answer in one language. */
export function answerFor(a: Answer, lang: Lang) {
  const p = (t: Text) => t[lang];
  return {
    slug: a.slug, q: p(a.q), short: p(a.short),
    body: a.body.map((s) => ({ h: p(s.h), p: s.p.map(p) })),
    faq: a.faq.map(([q, x]) => [p(q), p(x)] as [string, string]),
    cases: a.cases || [],
  };
}
