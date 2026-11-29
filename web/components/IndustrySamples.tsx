import Link from "@/components/Link";
import { BannerGrid } from "@/components/SampleAdsPromo";
import type { Lang } from "@/lib/i18n";
import { INDUSTRY_SAMPLES as SAMPLES } from "@/lib/industrySamples";

// Banner samples on each industry page: real output of our ad studio for a fictional business in that industry,
// made from a logo, colours and stock photos we gave it. Banners only (no commercial) on these pages.

export default function IndustrySamples({ slug, lang }: { slug: string; lang: Lang }) {
  const s = SAMPLES[slug];
  if (!s) return null;
  const es = lang === "es";
  const [name, what] = es ? s.es : s.en;
  return (
    <section className="section band" aria-labelledby="ind-samples-h">
      <div className="wrap stack g24">
        <div className="stack g12" style={{ maxWidth: 760 }}>
          <div className="eyebrow">{es ? "Anuncios de muestra" : "Sample ads"}</div>
          <h2 id="ind-samples-h" className="h2">{es ? "Banners que hicimos para un negocio como el suyo." : "Banner ads we made for a business like yours."}</h2>
          <p className="p">
            {es
              ? <>Estas son muestras reales de nuestro estudio de anuncios para <b>{name}</b> ({what}), un cliente ficticio: diseñadas a partir de su logotipo, sus colores y sus fotos, en los 6 tamaños estándar. Su plan de anuncios gratis incluye un juego hecho con su propia marca.</>
              : <>These are real samples from our ad studio for <b>{name}</b>, a fictional client ({what}): designed from its logo, colors and photos, in the 6 standard sizes. Your free ad plan comes with a set made in your own brand.</>}
          </p>
        </div>
        <figure className="sap-pic" style={{ maxWidth: 1100 }}>
          <BannerGrid dir={s.dir} es={es} />
          <figcaption className="small">{es ? "Cliente ficticio. Muestras con marca de agua, como las ve el dueño antes de abrir su cuenta." : "Fictional client. Watermarked samples, as an owner sees them before opening an account."}</figcaption>
        </figure>
        <Link className="btn btn-blue" href="/planner" style={{ alignSelf: "flex-start" }}>{es ? "Obtenga su plan y sus anuncios de muestra" : "Get your plan and sample ads"}</Link>
      </div>
    </section>
  );
}
