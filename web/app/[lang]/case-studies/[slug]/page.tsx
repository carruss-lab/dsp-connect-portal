import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "@/components/Link";
import { Footer, Header, TalkBand } from "@/components/Chrome";
import CaseStudySlider from "@/components/CaseStudySlider";
import { CASE_STUDIES, CASE_STUDIES_PUBLISHED, caseCards, caseStudyBySlug, caseStudyFor, caseStudyNode } from "@/lib/caseStudies";
import { ID, JsonLd, pageGraph, pageMeta } from "@/lib/seo";
import { asLang, tr } from "@/lib/i18n";

export const dynamicParams = false;
export function generateStaticParams() {
  return CASE_STUDIES.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/case-studies/[slug]">): Promise<Metadata> {
  const { slug, lang: l } = await params; const lang = asLang(l);
  const c = caseStudyBySlug(slug);
  if (!c) return {};
  const x = caseStudyFor(c, lang);
  return pageMeta({ lang, title: x.headline, description: x.dek, path: `/case-studies/${c.slug}`, type: "article",
    ogTitle: `${x.headline} | ${tr(lang)("DSP Connect case study", "Caso de éxito de DSP Connect")}` });
}

export default async function CaseStudyPage({ params }: PageProps<"/[lang]/case-studies/[slug]">) {
  const { slug, lang: l } = await params; const lang = asLang(l); const t = tr(lang);
  const c = caseStudyBySlug(slug);
  if (!c) notFound();
  const x = caseStudyFor(c, lang);
  const path = `/case-studies/${c.slug}`;
  const others = caseCards(lang).filter((o) => o.slug !== c.slug);
  const META: [string, string][] = [
    [t("Industry", "Industria"), x.industry], [t("Location", "Ubicación"), x.location],
    [t("Channels", "Canales"), x.channels], [t("Timeframe", "Periodo"), x.timeframe],
  ];
  return (
    <>
      <JsonLd data={pageGraph({
        lang, path, name: x.headline, description: x.dek, about: [ID.ads], modified: new Date(`${CASE_STUDIES_PUBLISHED}T12:00:00Z`),
        trail: [[t("Home", "Inicio"), "/"], [t("Case studies", "Casos de éxito"), "/case-studies"], [x.headline, path]],
        main: caseStudyNode(c, lang),
      })} />
      <Header />
      <main>
        <article className="wrap narrow stack g32" style={{ padding: "56px 32px 72px" }}>
          <p className="small"><Link href="/case-studies">← {t("All case studies", "Todos los casos")}</Link></p>
          <header className="stack g16">
            <div className="eyebrow">{t("Case study", "Caso de éxito")} · {x.industry}</div>
            <h1 className="h1" style={{ fontSize: "clamp(30px,4.2vw,44px)", maxWidth: 900 }}>{x.headline}</h1>
            <p className="lead" style={{ maxWidth: 760, fontWeight: 600, color: "var(--ink)" }}>{x.dek}</p>
          </header>
          <dl className="cs-meta">
            {META.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>

          <section className="stack g12" style={{ maxWidth: 760 }}>
            <h2 className="h3" style={{ fontSize: 20 }}>{t("The challenge", "El reto")}</h2>
            <p className="p" style={{ fontSize: 16 }}>{x.challenge}</p>
          </section>
          <section className="stack g12" style={{ maxWidth: 760 }}>
            <h2 className="h3" style={{ fontSize: 20 }}>{t("Why programmatic", "Por qué programática")}</h2>
            <p className="p" style={{ fontSize: 16 }}>{x.why}</p>
          </section>
          <section className="stack g12" style={{ maxWidth: 760 }}>
            <h2 className="h3" style={{ fontSize: 20 }}>{t("What DSP Connect did", "Lo que hizo DSP Connect")}</h2>
            <ul className="list" style={{ fontSize: 16 }}>{x.did.map((d) => <li key={d}>{d}</li>)}</ul>
          </section>

          <section className="stack g16">
            <h2 className="h3" style={{ fontSize: 20 }}>{t("The results", "Los resultados")}</h2>
            <div className="cs-tablewrap">
              <table className="cs-table">
                {x.compare && x.resultsHead ? (
                  <>
                    <thead><tr>{x.resultsHead.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
                    <tbody>{x.compare.map(([k, a, b]) => <tr key={k}><th scope="row" style={{ background: "transparent", color: "var(--ink)", fontSize: 15, fontWeight: 500 }}>{k}</th><td>{a}</td><td>{b}</td></tr>)}</tbody>
                  </>
                ) : (
                  <>
                    <thead><tr><th scope="col">{t("What we measured", "Lo que medimos")}</th><th scope="col">{t("Result", "Resultado")}</th></tr></thead>
                    <tbody>{x.results.map(([k, v]) => <tr key={k}><th scope="row" style={{ background: "transparent", color: "var(--ink)", fontSize: 15, fontWeight: 500 }}>{k}</th><td>{v}</td></tr>)}</tbody>
                  </>
                )}
              </table>
            </div>
            {x.note && <p className="p" style={{ maxWidth: 760 }}>{x.note}</p>}
          </section>

          <section className="card stack g12" style={{ background: "var(--ground)" }}>
            <h2 className="h3" style={{ fontSize: 20 }}>{t("What it means for your business", "Lo que significa para su negocio")}</h2>
            <p className="p" style={{ fontSize: 16 }}>{x.means}</p>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 8 }}>
              <Link className="btn btn-blue" href="/planner#top">{t("Get your free ad plan", "Obtenga su plan gratis")}</Link>
              <Link className="btn btn-line" href="/#market">{t("See the demo", "Ver la demo")}</Link>
            </div>
          </section>

          <p className="small" style={{ maxWidth: 760 }}>{t(
            "Client name withheld. Figures come from the 2025 campaign reports; anything the client told us directly is marked as client-reported. Results vary by business and market, and advertising can't guarantee results.",
            "Se omite el nombre del cliente. Las cifras vienen de los reportes de campaña de 2025; lo que el cliente nos dijo directamente se marca como reportado por el cliente. Los resultados varían según el negocio y el mercado, y la publicidad no puede garantizar resultados.")}</p>
        </article>
        <CaseStudySlider id="more-case-studies" cards={others} title={t("More case studies", "Más casos de éxito")} />
        <TalkBand />
      </main>
      <Footer />
    </>
  );
}
