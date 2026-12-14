"use client";
import Link from "@/components/Link";
import { useLang } from "@/lib/useLang";

// The site-wide section about the sample ads every ad plan now comes with: banners in six sizes and a 15-second
// commercial (the 30-second one is made after funding), designed in the business's own brand. One version per audience (owners, Sales Partners,
// agencies). The picture is real studio output for a fictional dental practice.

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

// Real output of the ad studio, for Saguaro Smile Studio (the fictional dental practice used in our videos):
// the 15-second commercial and the six banner sizes, shown at true scale against one another (1100 px = full width).
const SIZE_ROWS: [number, number][][] = [[[300, 600], [160, 600], [300, 250], [320, 50]], [[970, 250]], [[728, 90]]];

// The 15-second commercials themselves (silent previews, as owners see them before funding).
const BLOB = "https://dd1i7xitwfeh3eiq.public.blob.vercel-storage.com/sample-ads";
const SPOT = {
  en: `${BLOB}/f14a225f-f2af-4894-b98f-e459f3f4885c/spot-15-mx14rzsj-u97cDzf7I9IyLWbc51xQjVSWzVWPO4.mp4`,
  es: `${BLOB}/4aaf593f-3d01-47cf-a594-e9dab5571b3c/spot-15-mx14lsh3-j1KXrCBNEv0f0JtNZAForxOeRgvWgo.mp4`,
} as const;

/** One fictional business's watermarked banners in all six sizes, at true scale against one another. */
export function BannerGrid({ dir, es }: { dir: string; es: boolean }) {
  const L = es ? "es" : "en";
  return (
    <div className="sap-sizes">
      {SIZE_ROWS.map((row, r) => (
        <div key={r} className="sap-row">
          {row.map(([w, h]) => (
            <div key={`${w}x${h}`} className="sap-ad" style={{ width: `${(w / 1100) * 100}%` }}>
              <img src={`/samples/${dir}/${L}-${w}x${h}.webp`} alt={es ? `Banner de muestra de ${w} por ${h}` : `Sample banner, ${w} by ${h}`} width={w} height={h} loading="lazy" />
              <span>{w}×{h}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** The sample commercial and banners for the fictional dental practice, as shown on the survey page and the promo. */
export function SamplePicture({ es }: { es: boolean }) {
  const L = es ? "es" : "en";
  const src = (name: string) => `/samples/saguaro-smile/${L}-${name}.webp`;
  return (
    <figure className="sap-pic">
      <div className="sap-video">
        <video src={SPOT[L]} poster={src("spot")} controls muted playsInline preload="none" width={960} height={540}
          aria-label={es ? "Comercial de muestra de 15 segundos" : "15-second sample commercial"} />
        <span className="sap-len" aria-hidden="true"><b>{es ? "Comercial · 15 s" : "Commercial · 15s"}</b></span>
      </div>
      <BannerGrid dir="saguaro-smile" es={es} />
      <figcaption className="small">{es ? "Muestras reales de nuestro estudio para un consultorio dental ficticio." : "Real samples from our ad studio, for a fictional dental practice."}</figcaption>
    </figure>
  );
}

export default function SampleAdsPromo({ audience, id = "sample-ads", href = "/planner", band = false }: { audience: Audience; id?: string; href?: string; band?: boolean }) {
  const lang = useLang();
  const c = COPY[audience][lang === "es" ? "es" : "en"];
  return (
    <section id={id} className={`section${band ? " band" : ""}`} aria-labelledby={`${id}-h`} style={{ scrollMarginTop: 70 }}>
      <div className="wrap" style={{ display: "flex", flexWrap: "wrap-reverse", gap: 48, alignItems: "center" }}>
        <div style={{ flex: "1 1 460px", minWidth: 0 }}><SamplePicture es={lang === "es"} /></div>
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
