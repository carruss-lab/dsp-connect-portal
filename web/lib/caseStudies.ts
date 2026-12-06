// DSP Connect case studies: real 2025 campaigns, client names withheld. Figures come from the campaign
// reports; anything the client told us directly is marked as client-reported. No campaign budgets are shown,
// only per-result costs. One record per case study, in English and Spanish, used by the hub page,
// each case study's own page and the slider on the home, Sales Partner and planner pages.
import { localePath, type Lang } from "./i18n";
import { ID, SITE_URL } from "./seo";

type Text = { en: string; es: string };
type Row = { label: Text; value: Text };

export type CaseStudy = {
  slug: string;
  industry: Text;
  stat: Text; // the one number the card leads with
  statLabel: Text;
  headline: Text;
  dek: Text; // one-sentence summary under the headline
  location: Text;
  channels: Text;
  timeframe: Text;
  challenge: Text;
  why: Text;
  did: { en: string[]; es: string[] };
  results: Row[];
  resultsHead?: [Text, Text, Text]; // a comparison table: label column, then two campaigns
  compare?: { label: Text; a: Text; b: Text }[];
  note?: Text;
  means: Text;
};

const T = (en: string, es: string): Text => ({ en, es });
const R = (label: Text, value: Text): Row => ({ label, value });

export const CASE_STUDIES: CaseStudy[] = [
  {
    slug: "restaurant-mothers-day-roas",
    industry: T("Restaurant", "Restaurante"),
    stat: T("Nearly 10x", "Casi 10x"),
    statLabel: T("return on ad spend", "retorno de la inversión en anuncios"),
    headline: T("Nearly 10x return on ad spend, and Mother's Day reservations from 2 to 32",
      "Casi 10 veces el retorno de la inversión en anuncios, y reservas del Día de las Madres de 2 a 32"),
    dek: T("Every $1 this family-owned breakfast and lunch restaurant put into streaming TV and digital audio brought back nearly $10 in extra Mother's Day sales.",
      "Cada $1 que este restaurante familiar de desayunos y almuerzos invirtió en TV por streaming y audio digital trajo casi $10 en ventas extra el Día de las Madres."),
    location: T("Southern Arizona", "Sur de Arizona"),
    channels: T("Streaming TV (CTV) and digital audio, with retargeting", "TV por streaming (CTV) y audio digital, con retargeting"),
    timeframe: T("4 days, May 2025", "4 días, mayo de 2025"),
    challenge: T("The year before, this restaurant took just 2 reservations for Mother's Day, one of the biggest days of the year for a breakfast spot. It needed local families to think of it first, and it had only a few days to make that happen.",
      "El año anterior, este restaurante recibió apenas 2 reservas para el Día de las Madres, uno de los días más fuertes del año para un lugar de desayunos. Necesitaba que las familias de la zona pensaran primero en él, y tenía solo unos días para lograrlo."),
    why: T("Programmatic geo-targeting lets a single-location restaurant run TV and audio ads only in the neighborhoods around it, only on the days that matter. No wasted reach across the whole state, and no long-term contract.",
      "La geosegmentación programática permite que un restaurante de un solo local ponga anuncios de TV y audio solo en los vecindarios a su alrededor, y solo en los días que importan. Sin alcance desperdiciado en todo el estado y sin contrato a largo plazo."),
    did: {
      en: [
        "Ran a TV spot on streaming apps like Roku, Tubi and Peacock, geo-targeted to 9 areas around the restaurant, so only nearby households saw it.",
        "Ran the same story as a digital audio ad on music and radio streaming apps, geo-targeted to the same local area.",
        "Followed listeners afterward with banner ads that sent them to the restaurant's website.",
        "Kept the whole push to Thursday through Sunday of Mother's Day weekend.",
      ],
      es: [
        "Pusimos un comercial en aplicaciones de streaming como Roku, Tubi y Peacock, geosegmentado a 9 zonas alrededor del restaurante, para que solo lo vieran los hogares cercanos.",
        "Contamos la misma historia como anuncio de audio digital en aplicaciones de música y radio por streaming, geosegmentado a la misma zona.",
        "Seguimos después a quienes escucharon el anuncio con banners que los llevaban al sitio web del restaurante.",
        "Concentramos todo de jueves a domingo del fin de semana del Día de las Madres.",
      ],
    },
    results: [
      R(T("Return on ad spend", "Retorno de la inversión en anuncios"), T("Nearly 10x on Sunday alone (client-reported sales)", "Casi 10x solo el domingo (ventas reportadas por el cliente)")),
      R(T("Mother's Day reservations", "Reservas del Día de las Madres"), T("32, up from 2 the year before (16x)", "32, contra 2 el año anterior (16x)")),
      R(T("Revenue, both weekend days", "Ingresos, los dos días del fin de semana"), T("Doubled, and the restaurant turned people away (client-reported)", "Se duplicaron, y el restaurante tuvo que rechazar clientes (reportado por el cliente)")),
      R(T("Ad cost per reservation", "Costo en anuncios por reserva"), T("About $13", "Unos $13")),
      R(T("Local reach", "Alcance local"), T("4,321 households on streaming TV and 2,004 audio listeners", "4,321 hogares en TV por streaming y 2,004 oyentes de audio")),
    ],
    note: T("The owner's reaction: tears, and a request for a monthly campaign the next day.", "La reacción de la dueña: lágrimas, y al día siguiente pidió una campaña mensual."),
    means: T("You don't need a national budget to be on TV. If you have a big day coming, a holiday, a grand opening or a sale, a short, geo-targeted streaming TV and audio push can fill the room.",
      "No necesita un presupuesto nacional para salir en TV. Si se acerca un día importante, un día festivo, una gran apertura o una venta, una campaña corta y geosegmentada de TV por streaming y audio puede llenar su local."),
  },
  {
    slug: "restaurant-streaming-tv-reach",
    industry: T("Restaurant", "Restaurante"),
    stat: T("About 5¢", "Unos 5¢"),
    statLabel: T("per local household reached", "por hogar local alcanzado"),
    headline: T("TV reach for about a nickel a household", "Alcance en TV por unos cinco centavos por hogar"),
    dek: T("A neighborhood restaurant got its commercial in front of 4,321 local households on the same streaming apps the big chains use.",
      "Un restaurante de barrio puso su comercial frente a 4,321 hogares de la zona en las mismas aplicaciones de streaming que usan las grandes cadenas."),
    location: T("Southern Arizona", "Sur de Arizona"),
    channels: T("Streaming TV (CTV)", "TV por streaming (CTV)"),
    timeframe: T("4 days, May 2025", "4 días, mayo de 2025"),
    challenge: T("Traditional local TV means buying a whole broadcast area, paying for viewers miles away, and committing to weeks of airtime. For a single-location restaurant, most of that money reaches people who will never visit.",
      "La TV local tradicional obliga a comprar toda una zona de transmisión, pagar por televidentes a kilómetros de distancia y comprometerse a semanas de tiempo al aire. Para un restaurante de un solo local, la mayor parte de ese dinero llega a gente que nunca lo va a visitar."),
    why: T("Streaming TV is bought household by household. With geo-targeting, we could pick the exact neighborhoods around the restaurant, show the ad only there, and stop the moment the goal was met.",
      "La TV por streaming se compra hogar por hogar. Con la geosegmentación pudimos elegir los vecindarios exactos alrededor del restaurante, mostrar el anuncio solo ahí y detenerlo en cuanto se cumplió la meta."),
    did: {
      en: [
        "Placed the restaurant's commercial across 25 streaming apps and channels, including Roku Channel, Tubi, Peacock, Sling TV, Samsung TV Plus and LG Channels.",
        "Geo-targeted delivery to 9 local areas around the restaurant, so no money went to viewers outside its trade area.",
        "Kept each home to about 3 views over the weekend, enough to be remembered without wearing out the welcome.",
      ],
      es: [
        "Pusimos el comercial del restaurante en 25 aplicaciones y canales de streaming, entre ellos Roku Channel, Tubi, Peacock, Sling TV, Samsung TV Plus y LG Channels.",
        "Geosegmentamos la entrega a 9 zonas alrededor del restaurante, para que nada se gastara en televidentes fuera de su área de clientes.",
        "Mantuvimos cada hogar en unas 3 vistas durante el fin de semana, lo suficiente para ser recordado sin cansar.",
      ],
    },
    results: [
      R(T("Cost per household reached", "Costo por hogar alcanzado"), T("About 5 cents", "Unos 5 centavos")),
      R(T("Local households reached", "Hogares locales alcanzados"), T("4,321", "4,321")),
      R(T("Viewers who watched to the end", "Televidentes que lo vieron completo"), T("98.45%", "98.45%")),
      R(T("Average times each home saw the ad", "Veces promedio que cada hogar vio el anuncio"), T("About 3 over the weekend", "Unas 3 durante el fin de semana")),
      R(T("Total ad views", "Vistas totales del anuncio"), T("12,614", "12,614")),
    ],
    note: T("A follow-up awareness run later in the summer held the same quality: 98.66% of viewers watched to the end.",
      "Una campaña de reconocimiento más adelante en el verano mantuvo la misma calidad: el 98.66% de los televidentes lo vio completo."),
    means: T("Streaming TV ads usually can't be skipped, and nearly everyone watches them all the way through. For a few cents per home, a local business can sit in the same ad break as national brands, on the big screen in its customers' living rooms.",
      "Los anuncios de TV por streaming por lo general no se pueden saltar, y casi todos los ven completos. Por unos centavos por hogar, un negocio local puede estar en la misma pausa comercial que las marcas nacionales, en la pantalla grande de la sala de sus clientes."),
  },
  {
    slug: "restaurant-digital-audio",
    industry: T("Restaurant", "Restaurante"),
    stat: T("97%", "97%"),
    statLabel: T("heard the full ad (benchmark: 90%)", "escuchó el anuncio completo (referencia: 90%)"),
    headline: T("Ads people actually listened to", "Anuncios que la gente sí escuchó"),
    dek: T("97% of the people who heard this restaurant's audio ad listened all the way to the end, well above the 90% industry benchmark.",
      "El 97% de quienes oyeron el anuncio de audio de este restaurante lo escuchó hasta el final, muy por encima de la referencia de la industria del 90%."),
    location: T("Southern Arizona", "Sur de Arizona"),
    channels: T("Digital audio with retargeting banners", "Audio digital con banners de retargeting"),
    timeframe: T("4 days, May 2025", "4 días, mayo de 2025"),
    challenge: T("Traditional radio covers a whole metro area and is hard to measure. A small business pays for every listener in range and rarely knows who actually heard the ad.",
      "La radio tradicional cubre toda un área metropolitana y es difícil de medir. Un negocio pequeño paga por cada oyente al alcance y casi nunca sabe quién escuchó de verdad el anuncio."),
    why: T("Digital audio plays your ad on the music and radio streaming apps people already use in the car, at work and at home. Every play is counted, every listener is local, and you can see exactly how much of the ad they heard.",
      "El audio digital pone su anuncio en las aplicaciones de música y radio por streaming que la gente ya usa en el auto, en el trabajo y en casa. Cada reproducción se cuenta, cada oyente es local y usted ve exactamente cuánto del anuncio escucharon."),
    did: {
      en: [
        "Ran the restaurant's Mother's Day message on streaming music and radio apps, geo-targeted to the surrounding area so every play reached a potential local diner.",
        "Paired it with banner ads that followed listeners online afterward, so anyone interested could tap straight through.",
      ],
      es: [
        "Pusimos el mensaje del Día de las Madres en aplicaciones de música y radio por streaming, geosegmentado a la zona del restaurante para que cada reproducción llegara a un posible cliente local.",
        "Lo acompañamos con banners que siguieron después a los oyentes en internet, para que cualquier interesado pudiera entrar con un toque.",
      ],
    },
    results: [
      R(T("Listeners who heard the full ad", "Oyentes que escucharon el anuncio completo"), T("97.05% (benchmark: 90%)", "97.05% (referencia: 90%)")),
      R(T("Local listeners reached", "Oyentes locales alcanzados"), T("2,004", "2,004")),
      R(T("Cost per local listener reached", "Costo por oyente local alcanzado"), T("About 10 cents", "Unos 10 centavos")),
      R(T("Click rate on follow-up banners", "Tasa de clics en los banners"), T("0.51% (benchmark: 0.2% to 0.5%)", "0.51% (referencia: 0.2% a 0.5%)")),
      R(T("Total ad plays", "Reproducciones totales"), T("10,667", "10,667")),
    ],
    means: T("Audio reaches customers when their eyes are busy and their ears are free. With digital audio you pay for real local listeners, and you can prove they heard you.",
      "El audio llega a los clientes cuando tienen los ojos ocupados y los oídos libres. Con el audio digital usted paga por oyentes locales reales y puede comprobar que lo escucharon."),
  },
  {
    slug: "b2b-podcast-vs-streaming-audio",
    industry: T("B2B marketing services", "Servicios de marketing B2B"),
    stat: T("3x", "3x"),
    statLabel: T("the click rate, at 44% less per click", "la tasa de clics, con 44% menos por clic"),
    headline: T("Podcast vs. streaming audio, tested on our own business", "Pódcast contra audio por streaming, probado en nuestro propio negocio"),
    dek: T("When we ran the same offer side by side, podcast ads earned 3x the click rate of streaming audio at 44% less per click.",
      "Cuando pusimos la misma oferta lado a lado, los anuncios en pódcast lograron 3 veces la tasa de clics del audio por streaming, con 44% menos por clic."),
    location: T("Austin, Texas", "Austin, Texas"),
    channels: T("Podcast audio vs. streaming audio, both with retargeting", "Audio en pódcast contra audio por streaming, ambos con retargeting"),
    timeframe: T("March 2025", "Marzo de 2025"),
    challenge: T("We recommend digital audio to clients, so we put our own money behind it first. The question every B2B owner asks: should my audio ad run on music and radio streams, or inside podcasts?",
      "Recomendamos el audio digital a nuestros clientes, así que primero invertimos nuestro propio dinero. La pregunta que se hace todo dueño de un negocio B2B: ¿mi anuncio de audio debe ir en música y radio por streaming, o dentro de pódcasts?"),
    why: T("Programmatic lets you run two versions at once, in the same city, over the same weeks, and compare the results line by line. No guessing.",
      "La programática permite correr dos versiones a la vez, en la misma ciudad y en las mismas semanas, y comparar los resultados línea por línea. Sin adivinar."),
    did: {
      en: [
        "Launched two campaigns in Austin at the same time: one on streaming music and radio, one on business podcasts.",
        "Geo-targeted both to the Austin metro area.",
        "Added follow-up banner ads to both, so interested listeners could click through.",
      ],
      es: [
        "Lanzamos dos campañas en Austin al mismo tiempo: una en música y radio por streaming y otra en pódcasts de negocios.",
        "Geosegmentamos ambas al área metropolitana de Austin.",
        "Agregamos banners de seguimiento a las dos, para que los oyentes interesados pudieran hacer clic.",
      ],
    },
    results: [],
    resultsHead: [T("What we measured", "Lo que medimos"), T("Streaming audio", "Audio por streaming"), T("Podcast audio", "Audio en pódcast")],
    compare: [
      { label: T("Click rate", "Tasa de clics"), a: T("0.53%", "0.53%"), b: T("1.57% (3x higher)", "1.57% (3 veces más)") },
      { label: T("Cost per click", "Costo por clic"), a: T("$3.94", "$3.94"), b: T("$2.21 (44% lower)", "$2.21 (44% menos)") },
      { label: T("Listeners who heard the full ad", "Oyentes que escucharon el anuncio completo"), a: T("79.5%", "79.5%"), b: T("100%", "100%") },
    ],
    means: T("If you sell to other businesses, podcasts put your message in front of people who chose to listen to business content, and they listen all the way through. That's a finding we proved with our own budget before recommending it to anyone else.",
      "Si le vende a otros negocios, los pódcasts ponen su mensaje frente a personas que eligieron escuchar contenido de negocios, y lo escuchan completo. Es un resultado que comprobamos con nuestro propio presupuesto antes de recomendarlo a nadie."),
  },
  {
    slug: "b2b-second-market-expansion",
    industry: T("B2B marketing services", "Servicios de marketing B2B"),
    stat: T("16% lower", "16% menos"),
    statLabel: T("cost per click in the second city", "costo por clic en la segunda ciudad"),
    headline: T("Taking a campaign to a second city, and doing better", "Llevar una campaña a una segunda ciudad, y que rinda más"),
    dek: T("When we moved our streaming audio campaign from Austin to Dallas, the click rate rose 36% and the cost per click fell 16%.",
      "Cuando llevamos nuestra campaña de audio por streaming de Austin a Dallas, la tasa de clics subió 36% y el costo por clic bajó 16%."),
    location: T("Austin, then Dallas, Texas", "Austin y luego Dallas, Texas"),
    channels: T("Streaming audio with retargeting", "Audio por streaming con retargeting"),
    timeframe: T("March to May 2025", "Marzo a mayo de 2025"),
    challenge: T("Expanding into a new market usually means starting over: new research, new guesswork, new wasted spend while you figure out what works.",
      "Entrar a un mercado nuevo suele significar empezar de cero: nueva investigación, más suposiciones y más dinero desperdiciado mientras descubre qué funciona."),
    why: T("Every programmatic campaign leaves a detailed record of who listened, how long and who clicked. That record travels with you, so the second market starts where the first one left off.",
      "Cada campaña programática deja un registro detallado de quién escuchó, por cuánto tiempo y quién hizo clic. Ese registro viaja con usted, así que el segundo mercado empieza donde terminó el primero."),
    did: {
      en: [
        "Took what we learned from the Austin streaming campaign and launched a fresh streaming audio campaign geo-targeted to the Dallas market.",
        "Kept follow-up banner ads running so listeners could click through.",
        "Compared Dallas month one against Austin month one.",
      ],
      es: [
        "Tomamos lo aprendido en la campaña de streaming de Austin y lanzamos una nueva campaña de audio por streaming geosegmentada al mercado de Dallas.",
        "Mantuvimos los banners de seguimiento para que los oyentes pudieran hacer clic.",
        "Comparamos el primer mes en Dallas con el primer mes en Austin.",
      ],
    },
    results: [],
    resultsHead: [T("What we measured", "Lo que medimos"), T("Austin (first market)", "Austin (primer mercado)"), T("Dallas (second market)", "Dallas (segundo mercado)")],
    compare: [
      { label: T("Click rate", "Tasa de clics"), a: T("0.53%", "0.53%"), b: T("0.72% (+36%)", "0.72% (+36%)") },
      { label: T("Cost per click", "Costo por clic"), a: T("$3.94", "$3.94"), b: T("$3.32 (16% lower)", "$3.32 (16% menos)") },
      { label: T("Listeners who heard the full ad", "Oyentes que escucharon el anuncio completo"), a: T("79.5%", "79.5%"), b: T("83.9%", "83.9%") },
    ],
    means: T("If you're opening a second location or selling into a new city, you don't have to pay to relearn everything. Your first campaign's data makes the next one cheaper and sharper from day one.",
      "Si va a abrir un segundo local o venderle a una ciudad nueva, no tiene que pagar por aprender todo otra vez. Los datos de su primera campaña hacen que la siguiente sea más barata y precisa desde el primer día."),
  },
  {
    slug: "b2b-zip-code-geo-targeting",
    industry: T("B2B marketing services", "Servicios de marketing B2B"),
    stat: T("$1.74", "$1.74"),
    statLabel: T("per click with zip code geo-targeting", "por clic con geosegmentación por código postal"),
    headline: T("Zip code geo-targeting cut cost per click to $1.74", "La geosegmentación por código postal bajó el costo por clic a $1.74"),
    dek: T("Narrowing our podcast ads from a whole metro area to hand-picked zip codes produced our best audio results of the year: a 2.67% click rate at $1.74 per click.",
      "Reducir nuestros anuncios en pódcast de toda un área metropolitana a códigos postales elegidos a mano dio nuestros mejores resultados de audio del año: 2.67% de clics a $1.74 por clic."),
    location: T("Dallas, Texas", "Dallas, Texas"),
    channels: T("Podcast audio with retargeting, zip code geo-targeted", "Audio en pódcast con retargeting, geosegmentado por código postal"),
    timeframe: T("October 2025", "Octubre de 2025"),
    challenge: T("City-wide targeting reaches plenty of people, but many of them are nowhere near your ideal customer. Every one of them still costs money.",
      "Segmentar toda una ciudad llega a mucha gente, pero buena parte no se parece en nada a su cliente ideal. Y cada uno de ellos igual cuesta dinero."),
    why: T("Programmatic geo-targeting can aim audio ads at specific zip codes, so your budget goes only to the neighborhoods where your best customers live and work.",
      "La geosegmentación programática puede dirigir los anuncios de audio a códigos postales específicos, para que su presupuesto vaya solo a los vecindarios donde viven y trabajan sus mejores clientes."),
    did: {
      en: [
        "Took our best performer, podcast audio, and rebuilt it for Dallas around a hand-picked list of zip codes instead of the full metro area.",
        "Kept follow-up banner ads on for anyone who wanted to learn more.",
      ],
      es: [
        "Tomamos nuestro mejor canal, el audio en pódcast, y lo rehicimos para Dallas con una lista de códigos postales elegidos a mano en lugar de toda el área metropolitana.",
        "Mantuvimos los banners de seguimiento para quien quisiera saber más.",
      ],
    },
    results: [],
    resultsHead: [T("What we measured", "Lo que medimos"), T("Metro-wide podcast ads (Austin)", "Pódcast en toda el área (Austin)"), T("Zip code podcast ads (Dallas)", "Pódcast por código postal (Dallas)")],
    compare: [
      { label: T("Click rate", "Tasa de clics"), a: T("1.45% to 1.57%", "1.45% a 1.57%"), b: T("2.67%", "2.67%") },
      { label: T("Cost per click", "Costo por clic"), a: T("$2.21", "$2.21"), b: T("$1.74 (21% lower)", "$1.74 (21% menos)") },
      { label: T("Listeners who heard the full ad", "Oyentes que escucharon el anuncio completo"), a: T("99.8% to 100%", "99.8% a 100%"), b: T("99.9%", "99.9%") },
    ],
    note: T("Compared with our first streaming audio test in March, cost per click fell 56%. The zip code campaign also ran in a different city than the metro-wide ones, so the market played a part alongside the tighter targeting.",
      "Frente a nuestra primera prueba de audio por streaming en marzo, el costo por clic bajó 56%. La campaña por código postal también corrió en una ciudad distinta a las de toda el área, así que el mercado influyó junto con la segmentación más precisa."),
    means: T("You know which neighborhoods your best customers come from. Zip code geo-targeting lets you spend there and nowhere else, so every dollar works harder.",
      "Usted sabe de qué vecindarios vienen sus mejores clientes. La geosegmentación por código postal le permite invertir ahí y en ningún otro lugar, para que cada dólar rinda más."),
  },
  {
    slug: "b2b-podcast-attention",
    industry: T("B2B marketing services", "Servicios de marketing B2B"),
    stat: T("99.8%+", "99.8%+"),
    statLabel: T("of every podcast ad heard", "de cada anuncio en pódcast escuchado"),
    headline: T("Podcast ads that got heard, start to finish", "Anuncios en pódcast que se escucharon de principio a fin"),
    dek: T("Across three podcast campaigns and more than 18,000 ad plays, listeners heard 99.8% to 100% of every ad.",
      "En tres campañas en pódcast y más de 18,000 reproducciones, los oyentes escucharon entre el 99.8% y el 100% de cada anuncio."),
    location: T("Austin and Dallas, Texas", "Austin y Dallas, Texas"),
    channels: T("Podcast audio with retargeting", "Audio en pódcast con retargeting"),
    timeframe: T("March to November 2025", "Marzo a noviembre de 2025"),
    challenge: T("Most ads get scrolled past, muted or skipped. Business owners pay for \"impressions\" that nobody actually took in.",
      "La mayoría de los anuncios se pasan de largo, se silencian o se saltan. Los dueños de negocios pagan por \"impresiones\" que en realidad nadie vio ni escuchó."),
    why: T("Podcast ads play inside shows people chose to listen to, often through headphones. Programmatic placement puts your ad in the right shows, geo-targeted to your market, and reports exactly how much of it each listener heard.",
      "Los anuncios en pódcast suenan dentro de programas que la gente eligió escuchar, muchas veces con audífonos. La compra programática pone su anuncio en los programas indicados, geosegmentado a su mercado, y reporta exactamente cuánto escuchó cada oyente."),
    did: {
      en: [
        "Placed our ads in podcasts, including business shows, across three campaigns in two Texas markets.",
        "Measured listen-through on every play, alongside clicks from follow-up banner ads.",
      ],
      es: [
        "Pusimos nuestros anuncios en pódcasts, entre ellos programas de negocios, en tres campañas en dos mercados de Texas.",
        "Medimos cuánto se escuchó cada reproducción, junto con los clics de los banners de seguimiento.",
      ],
    },
    results: [],
    resultsHead: [T("Campaign", "Campaña"), T("Heard the full ad", "Escucharon el anuncio completo"), T("Click rate", "Tasa de clics")],
    compare: [
      { label: T("Austin, March", "Austin, marzo"), a: T("100%", "100%"), b: T("1.57%", "1.57%") },
      { label: T("Austin, July to August", "Austin, julio a agosto"), a: T("99.8%", "99.8%"), b: T("1.45%", "1.45%") },
      { label: T("Dallas (zip code geo-targeted), October", "Dallas (geosegmentado por código postal), octubre"), a: T("99.9%", "99.9%"), b: T("2.67%", "2.67%") },
    ],
    note: T("For comparison, the industry benchmark for full listens is 90%, and for click rate it's 0.2% to 0.5%.",
      "Como referencia, el estándar de la industria para escuchas completas es 90%, y para la tasa de clics, de 0.2% a 0.5%."),
    means: T("Attention is the most expensive thing in advertising. With podcast ads, you're not hoping someone noticed: you know they heard your whole message.",
      "La atención es lo más caro en la publicidad. Con los anuncios en pódcast no espera que alguien lo haya notado: sabe que escuchó su mensaje completo."),
  },
  {
    slug: "audio-retargeting-website-visits",
    industry: T("Restaurant and B2B services", "Restaurante y servicios B2B"),
    stat: T("About $2.71", "Unos $2.71"),
    statLabel: T("per website visit from retargeting", "por visita al sitio web con retargeting"),
    headline: T("Retargeting turned listeners into website visitors", "El retargeting convirtió a los oyentes en visitantes del sitio web"),
    dek: T("Following audio listeners online with banner ads drove 505 website visits at about $2.71 per visit, with the best click rate more than 5 times the top of the industry benchmark.",
      "Seguir a los oyentes en internet con banners generó 505 visitas al sitio web a unos $2.71 por visita, con la mejor tasa de clics más de 5 veces por encima del límite alto de la referencia de la industria."),
    location: T("Southern Arizona and Texas", "Sur de Arizona y Texas"),
    channels: T("Digital audio and retargeting banners", "Audio digital y banners de retargeting"),
    timeframe: T("March to November 2025", "Marzo a noviembre de 2025"),
    challenge: T("Audio builds awareness, but a listener in the car can't click a radio ad. By the time they're at a screen, most have forgotten your name.",
      "El audio da a conocer su marca, pero un oyente en el auto no puede hacer clic en un anuncio de radio. Para cuando está frente a una pantalla, la mayoría ya olvidó su nombre."),
    why: T("Programmatic retargeting remembers who heard your ad. When those same people browse the web later, your banner shows up, giving them a one-tap way to visit your site while the ad is still fresh.",
      "El retargeting programático recuerda quién escuchó su anuncio. Cuando esas mismas personas navegan después por internet, aparece su banner y les da una forma de visitar su sitio con un toque, mientras el anuncio sigue fresco."),
    did: {
      en: [
        "Turned on banner retargeting for all six audio campaigns, for the restaurant and for our own B2B business.",
        "Served those banners only to people who had already heard the audio ad inside each campaign's geo-targeted area.",
        "Counted each person who clicked only once, so every visit is a real, unique person.",
      ],
      es: [
        "Activamos el retargeting con banners en las seis campañas de audio, del restaurante y de nuestro propio negocio B2B.",
        "Mostramos esos banners solo a quienes ya habían escuchado el anuncio dentro de la zona geosegmentada de cada campaña.",
        "Contamos una sola vez a cada persona que hizo clic, para que cada visita sea una persona real y única.",
      ],
    },
    results: [
      R(T("Unique website visits from retargeting banners", "Visitas únicas al sitio web desde los banners"), T("505", "505")),
      R(T("Cost per visit (audio and banners combined)", "Costo por visita (audio y banners juntos)"), T("About $2.71", "Unos $2.71")),
      R(T("Click rate, podcast campaigns", "Tasa de clics, campañas en pódcast"), T("1.45% to 2.67%", "1.45% a 2.67%")),
      R(T("Click rate, other audio campaigns", "Tasa de clics, otras campañas de audio"), T("0.51% to 0.72%", "0.51% a 0.72%")),
      R(T("Industry benchmark click rate", "Tasa de clics de referencia de la industria"), T("0.2% to 0.5%", "0.2% a 0.5%")),
    ],
    note: T("Every campaign met or beat the benchmark. The best, at 2.67%, ran more than 5 times above its top end.",
      "Todas las campañas igualaron o superaron la referencia. La mejor, con 2.67%, estuvo más de 5 veces por encima de su límite alto."),
    means: T("Hearing your ad is step one; visiting your site is step two. Retargeting connects the two, so the people you already reached come back when they're ready to act.",
      "Escuchar su anuncio es el primer paso; visitar su sitio es el segundo. El retargeting une los dos, para que las personas que ya alcanzó regresen cuando estén listas para actuar."),
  },
];

/** A case study's text in one language, for the cards and pages. */
export function caseStudyFor(c: CaseStudy, lang: Lang) {
  const p = (x: Text) => x[lang];
  return {
    slug: c.slug, industry: p(c.industry), stat: p(c.stat), statLabel: p(c.statLabel), headline: p(c.headline), dek: p(c.dek),
    location: p(c.location), channels: p(c.channels), timeframe: p(c.timeframe), challenge: p(c.challenge), why: p(c.why),
    did: c.did[lang], results: c.results.map((r) => [p(r.label), p(r.value)] as [string, string]),
    resultsHead: c.resultsHead?.map(p) as [string, string, string] | undefined,
    compare: c.compare?.map((r) => [p(r.label), p(r.a), p(r.b)] as [string, string, string]),
    note: c.note ? p(c.note) : undefined, means: p(c.means),
  };
}

export type CaseCard = Pick<ReturnType<typeof caseStudyFor>, "slug" | "industry" | "stat" | "statLabel" | "headline">;
export const caseCards = (lang: Lang): CaseCard[] =>
  CASE_STUDIES.map((c) => { const x = caseStudyFor(c, lang); return { slug: x.slug, industry: x.industry, stat: x.stat, statLabel: x.statLabel, headline: x.headline }; });
export const caseStudyBySlug = (slug: string) => CASE_STUDIES.find((c) => c.slug === slug);

// ─── Structured data ──────────────────────────────────────────────────────────────────────────────
// Each case study is an Article published by DSP Connect about its advertising service. Pages that show the
// slider list the case studies as an ItemList, so search engines and AI assistants can find each one.

export const CASE_STUDIES_PUBLISHED = "2026-12-06";
const caseUrl = (slug: string, lang: Lang) => SITE_URL + localePath(`/case-studies/${slug}`, lang);

export function caseStudyNode(c: CaseStudy, lang: Lang): Record<string, unknown> {
  const x = caseStudyFor(c, lang);
  const url = caseUrl(c.slug, lang);
  return {
    "@type": "Article", "@id": `${url}#article`, url, mainEntityOfPage: { "@id": `${url}#webpage` },
    headline: x.headline, description: x.dek, articleSection: lang === "es" ? "Casos de éxito" : "Case studies",
    inLanguage: lang === "es" ? "es-US" : "en-US", datePublished: CASE_STUDIES_PUBLISHED, dateModified: CASE_STUDIES_PUBLISHED,
    author: { "@id": ID.org }, publisher: { "@id": ID.org }, about: [{ "@id": ID.ads }],
    keywords: [x.industry, x.channels, lang === "es" ? "publicidad programática" : "programmatic advertising", lang === "es" ? "geosegmentación" : "geo-targeting"].join(", "),
    image: `${SITE_URL}/og`,
  };
}

/** The case studies as a list, for the hub page and every page that shows the slider. */
export function caseStudyListNode(lang: Lang, pageUrl: string): Record<string, unknown> {
  return {
    "@type": "ItemList", "@id": `${pageUrl}#case-studies`, name: lang === "es" ? "Casos de éxito de DSP Connect" : "DSP Connect case studies",
    numberOfItems: CASE_STUDIES.length,
    itemListElement: CASE_STUDIES.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.headline[lang], url: caseUrl(c.slug, lang) })),
  };
}
