"use client";
import Link from "@/components/Link";
import { useLang } from "@/lib/useLang";

// The site-wide section about the sample ads every ad plan now comes with: banners in six sizes and a 15-second
// commercial (the 30-second one is made after funding), designed in the business's own brand. One version per audience (owners, Sales Partners,
// agencies). The picture is drawn in CSS (sizes and a video frame), not a real business's ads.

type Audience = "owners" | "partners" | "agencies";

const COPY = {
  owners: {
    en: {
      eyebrow: "Sample ads, free with your plan",
      title: "See your ads before you spend a dollar.",
      lead: "Your free ad plan now comes with sample ads designed for your business from your website: your logo, your colors, your fonts and your own photos. Not a template.",
      points: [
        "Banner ads in the 6 standard sizes, in three different design directions.",
        "A 15-second streaming TV commercial, cut from real stock footage, with the narration script underneath.",
        "Once your account is open and funded, we also make your 30-second commercial, your final commercials get music and the voice you choose, and you approve every ad before it runs.",
        "As a client, you can choose to get fresh ads every month or every quarter.",
      ],
      cta: "Get your plan and sample ads",
      note: "Samples are watermarked previews. One set per business.",
    },
    es: {
      eyebrow: "Anuncios de muestra, gratis con su plan",
      title: "Vea sus anuncios antes de gastar un dólar.",
      lead: "Su plan de anuncios gratis ahora incluye anuncios de muestra diseñados para su negocio a partir de su sitio web: su logotipo, sus colores, sus tipografías y sus propias fotos. No es una plantilla.",
      points: [
        "Anuncios de banner en los 6 tamaños estándar, en tres direcciones de diseño distintas.",
        "Un comercial de 15 segundos para TV por streaming, hecho con imágenes reales de archivo, con el guion de la narración debajo.",
        "Cuando su cuenta esté abierta y con fondos, también hacemos su comercial de 30 segundos, sus comerciales finales llevan música y la voz que usted elija, y usted aprueba cada anuncio antes de que salga.",
        "Como cliente, puede elegir recibir anuncios nuevos cada mes o cada trimestre.",
      ],
      cta: "Obtenga su plan y sus anuncios de muestra",
      note: "Las muestras son vistas previas con marca de agua. Un juego por negocio.",
    },
  },
  partners: {
    en: {
      eyebrow: "New in your sales tool",
      title: "Show owners their own ads in the first meeting.",
      lead: "Every plan from your planner link now comes with sample ads designed in the owner's own brand, from their website: their logo, colors, fonts and photos.",
      points: [
        "Banner ads in 6 sizes, in three design directions, ready in about 2½ minutes.",
        "A 15-second streaming TV commercial with real footage, and the narration script underneath. The 30-second version comes once they fund.",
        "Nothing to design or explain: the owner sees what their campaign would look like, on their phone or yours.",
        "The samples are watermarked and can't be downloaded. The final ads come once they open and fund their account.",
      ],
      cta: "See the free ad planner",
      note: "Never promise results. The ads are samples of how they'd look, not a prediction of what they'll do.",
    },
    es: {
      eyebrow: "Nuevo en su herramienta de ventas",
      title: "Muéstrele al dueño sus propios anuncios en la primera reunión.",
      lead: "Cada plan de su enlace del planificador ahora incluye anuncios de muestra diseñados con la marca del dueño, a partir de su sitio web: su logotipo, sus colores, sus tipografías y sus fotos.",
      points: [
        "Anuncios de banner en 6 tamaños, en tres direcciones de diseño, listos en unos 2 minutos y medio.",
        "Un comercial de 15 segundos para TV por streaming con imágenes reales, y el guion de la narración debajo. La versión de 30 segundos llega cuando agrega fondos.",
        "Nada que diseñar ni explicar: el dueño ve cómo se vería su campaña, en su teléfono o en el suyo.",
        "Las muestras llevan marca de agua y no se pueden descargar. Los anuncios finales llegan cuando abre su cuenta y le agrega fondos.",
      ],
      cta: "Ver el planificador de anuncios gratis",
      note: "Nunca prometa resultados. Los anuncios muestran cómo se verían, no predicen lo que lograrán.",
    },
  },
  agencies: {
    en: {
      eyebrow: "Creative in the pitch",
      title: "Pitch with the prospect's ads already made.",
      lead: "Every plan now comes with sample ads designed in the prospect's own brand, from their website: their logo, colors, fonts and photos, in three design directions.",
      points: [
        "Banner ads in the 6 standard sizes, so the display and retargeting lines of the plan have creative behind them.",
        "A 15-second streaming TV commercial with real stock footage and a narration script; the 30-second cut comes once the account is funded.",
        "Walk into the meeting with a plan and the creative, instead of a deck about what you could make.",
        "Watermarked samples; the final ads are produced once the account is open and funded.",
      ],
      cta: "Try it on your next prospect",
      note: "",
    },
    es: {
      eyebrow: "Creatividad en la presentación",
      title: "Presente con los anuncios del prospecto ya hechos.",
      lead: "Cada plan ahora incluye anuncios de muestra diseñados con la marca del prospecto, a partir de su sitio web: su logotipo, sus colores, sus tipografías y sus fotos, en tres direcciones de diseño.",
      points: [
        "Anuncios de banner en los 6 tamaños estándar, para que las líneas de display y retargeting del plan tengan creatividad detrás.",
        "Un comercial de 15 segundos para TV por streaming con imágenes reales de archivo y un guion de narración; la versión de 30 segundos llega cuando la cuenta tiene fondos.",
        "Llegue a la reunión con un plan y la creatividad, en lugar de una presentación sobre lo que podría hacer.",
        "Muestras con marca de agua; los anuncios finales se producen cuando la cuenta esté abierta y con fondos.",
      ],
      cta: "Pruébelo con su próximo prospecto",
      note: "",
    },
  },
} as const;

// The six sizes drawn to true scale against one another (1500 px = full width), tall ones first, then the wide ones.
const SIZE_ROWS: [number, number][][] = [[[300, 600], [160, 600], [300, 250]], [[970, 250], [320, 50]], [[728, 90]]];

function Picture({ es }: { es: boolean }) {
  const mark = es ? "MUESTRA" : "SAMPLE";
  return (
    <div className="sap-pic" aria-hidden="true">
      <div className="sap-video">
        <span className="sap-wm">{mark}</span>
        <span className="sap-play" />
        <span className="sap-len"><b>15s</b></span>
        <span className="sap-bar"><i /></span>
      </div>
      <div className="sap-sizes">
        {SIZE_ROWS.map((row, r) => (
          <div key={r} className="sap-row">
            {row.map(([w, h]) => (
              <figure key={`${w}x${h}`} style={{ width: `${(w / 1500) * 100}%` }}>
                <div className="sap-size" style={{ aspectRatio: `${w} / ${h}` }} />
                <figcaption>{w}×{h}</figcaption>
              </figure>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function SampleAdsPromo({ audience, id = "sample-ads", href = "/planner", band = false }: { audience: Audience; id?: string; href?: string; band?: boolean }) {
  const lang = useLang();
  const c = COPY[audience][lang === "es" ? "es" : "en"];
  return (
    <section id={id} className={`section${band ? " band" : ""}`} aria-labelledby={`${id}-h`} style={{ scrollMarginTop: 70 }}>
      <div className="wrap" style={{ display: "flex", flexWrap: "wrap-reverse", gap: 48, alignItems: "center" }}>
        <div style={{ flex: "1 1 460px", minWidth: 0 }}><Picture es={lang === "es"} /></div>
        <div className="stack g16" style={{ flex: "1 1 380px", minWidth: 0 }}>
          <div className="eyebrow">{c.eyebrow}</div>
          <h2 id={`${id}-h`} className="h2">{c.title}</h2>
          <p className="p" style={{ fontSize: 16 }}>{c.lead}</p>
          <ul className="list" style={{ fontSize: 15 }}>{c.points.map((p) => <li key={p}>{p}</li>)}</ul>
          <Link className="btn btn-blue" href={href} style={{ alignSelf: "flex-start" }}>{c.cta}</Link>
          {c.note ? <p className="small">{c.note}</p> : null}
        </div>
      </div>
    </section>
  );
}
