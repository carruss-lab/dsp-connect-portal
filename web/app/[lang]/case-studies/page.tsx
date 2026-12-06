import type { Metadata } from "next";
import Link from "@/components/Link";
import { Footer, Header, TalkBand } from "@/components/Chrome";
import { CaseStudyCard } from "@/components/CaseStudySlider";
import { CASE_STUDIES, caseCards, caseStudyListNode, caseStudyNode } from "@/lib/caseStudies";
import { ID, JsonLd, SITE_URL, pageGraph, pageMeta } from "@/lib/seo";
import { getLang } from "@/lib/lang";
import { localePath, tr, type Lang } from "@/lib/i18n";

const PATH = "/case-studies";
const DESC = {
  en: "Real results from programmatic streaming TV (CTV), digital audio, geo-targeting and retargeting campaigns for a restaurant and a B2B services business, from return on ad spend to cost per click.",
  es: "Resultados reales de campañas programáticas de TV por streaming (CTV), audio digital, geosegmentación y retargeting para un restaurante y un negocio de servicios B2B.",
};
const title = (lang: Lang) => tr(lang)("Case studies: programmatic advertising results", "Casos de éxito: resultados de publicidad programática");

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  return pageMeta({ lang, title: title(lang), description: DESC[lang], path: PATH });
}

export default async function CaseStudies() {
  const lang = await getLang(); const t = tr(lang);
  const cards = caseCards(lang);
  const url = `${SITE_URL}${localePath(PATH, lang)}`;
  const list = caseStudyListNode(lang, url);
  return (
    <>
      <JsonLd data={pageGraph({
        lang, path: PATH, type: "CollectionPage", name: title(lang), description: DESC[lang], about: [ID.ads],
        trail: [[t("Home", "Inicio"), "/"], [t("Case studies", "Casos de éxito"), PATH]],
        main: list, nodes: CASE_STUDIES.map((c) => caseStudyNode(c, lang)),
      })} />
      <Header />
      <main>
        <section className="wrap stack g32" style={{ padding: "64px 32px 80px" }}>
          <div className="stack g16" style={{ maxWidth: 760 }}>
            <div className="eyebrow">{t("Case studies", "Casos de éxito")}</div>
            <h1 className="h1" style={{ fontSize: "clamp(32px,4.4vw,46px)" }}>{t("Real campaigns. Real results.", "Campañas reales. Resultados reales.")}</h1>
            <p className="lead">{t(
              "Streaming TV, digital audio, geo-targeting and retargeting, run for a family restaurant and for our own B2B business. Each story shows what the business needed, what we did, and what came back.",
              "TV por streaming, audio digital, geosegmentación y retargeting, para un restaurante familiar y para nuestro propio negocio B2B. Cada historia muestra qué necesitaba el negocio, qué hicimos y qué resultados trajo.")}</p>
          </div>
          <div className="cs-grid" role="list">
            {cards.map((c) => <div role="listitem" key={c.slug}><CaseStudyCard c={c} /></div>)}
          </div>
          <p className="small" style={{ maxWidth: 760 }}>{t(
            "Every campaign was planned, bought and managed by DSP Connect. Client names are withheld. Figures come from 2025 campaign reports; anything the client told us directly is marked as client-reported. Results vary by business and market, and advertising can't guarantee results.",
            "Cada campaña fue planeada, comprada y administrada por DSP Connect. Los nombres de los clientes se omiten. Las cifras vienen de los reportes de campaña de 2025; lo que el cliente nos dijo directamente se marca como reportado por el cliente. Los resultados varían según el negocio y el mercado, y la publicidad no puede garantizar resultados.")}</p>
          <p className="small">{t("Want numbers like these for your business?", "¿Quiere cifras así para su negocio?")} <Link href="/planner#top">{t("Get your free ad plan →", "Obtenga su plan gratis →")}</Link></p>
        </section>
        <TalkBand />
      </main>
      <Footer />
    </>
  );
}
