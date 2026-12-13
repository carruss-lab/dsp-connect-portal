import type { Metadata } from "next";
import { Footer, Header } from "@/components/Chrome";
import SurveyForm from "@/components/SurveyForm";
import { ID, JsonLd, pageGraph, pageMeta } from "@/lib/seo";
import { CREDIT_PCT, MIN_BUDGET } from "@/lib/site";
import { MIN_CREDIT, TERMS } from "@/lib/survey";
import { getLang } from "@/lib/lang";
import { tr } from "@/lib/i18n";

// The Small Business Advertising Survey (2026-12-13): four questions, always open, free ad credit for answering.
const PATH = "/survey";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang(); const t = tr(lang);
  return pageMeta({
    lang, path: PATH,
    title: t("Small Business Advertising Survey: $150 in Free Advertising", "Encuesta de publicidad para pequeñas empresas: $150 en publicidad gratis"),
    description: t(`Answer four questions about how your business finds customers and get ${CREDIT_PCT}% of your ad budget as free advertising with DSP Connect: $${MIN_CREDIT} on the $${MIN_BUDGET} minimum.`,
      `Responda cuatro preguntas sobre cómo su negocio consigue clientes y reciba el ${CREDIT_PCT}% de su presupuesto en publicidad gratis con DSP Connect: $${MIN_CREDIT} sobre el mínimo de $${MIN_BUDGET}.`),
  });
}

export default async function Survey() {
  const lang = await getLang(); const t = tr(lang);
  const description = t("A four-question survey of how small businesses find customers. Answers are reported every quarter, only as totals.", "Una encuesta de cuatro preguntas sobre cómo las pequeñas empresas consiguen clientes. Las respuestas se publican cada trimestre, solo como totales.");
  const graph = pageGraph({ lang, path: PATH, name: t("Small Business Advertising Survey", "Encuesta de publicidad para pequeñas empresas"), description, trail: [[t("Home", "Inicio"), "/"], [t("Survey", "Encuesta"), PATH]], about: [ID.ads, ID.org] });
  return (
    <>
      <JsonLd data={graph} />
      <Header />
      <main>
        <section className="hero" style={{ paddingBottom: 48 }}>
          <div className="wrap narrow stack g24">
            <div className="eyebrow">{t("Small Business Advertising Survey", "Encuesta de publicidad para pequeñas empresas")}</div>
            <h1 className="h1">{t(`Your Business. Your Audience. $${MIN_CREDIT} in Free Advertising.`, `Su negocio. Su audiencia. $${MIN_CREDIT} en publicidad gratis.`)}</h1>
            <p className="lead">{t(
              `Tell us how your business finds customers today. Four questions, about a minute. You get ${CREDIT_PCT}% of your ad budget as free advertising when you open your DSP Connect account: $${MIN_CREDIT} on the $${MIN_BUDGET} minimum, more on larger budgets.`,
              `Cuéntenos cómo su negocio consigue clientes hoy. Cuatro preguntas, más o menos un minuto. Recibe el ${CREDIT_PCT}% de su presupuesto de anuncios en publicidad gratis cuando abra su cuenta de DSP Connect: $${MIN_CREDIT} sobre el mínimo de $${MIN_BUDGET}, más con presupuestos mayores.`)}</p>
            <p className="small">{t("4 questions · free ad credit · results published quarterly as totals only", "4 preguntas · crédito de publicidad gratis · resultados publicados cada trimestre, solo como totales")}</p>
            <div className="card"><SurveyForm /></div>
          </div>
        </section>
        <section className="section band" aria-labelledby="why-h">
          <div className="wrap narrow stack g16">
            <h2 id="why-h" className="h2">{t("Why we ask", "Por qué preguntamos")}</h2>
            <p className="p">{t(
              "Every quarter, DSP Connect publishes the Small Business Advertising report: how small businesses get their customers, what holds them back, how sure they are their ads pay off and what keeps them off streaming TV. Your answers add to it. We never publish a name, email or business, only totals.",
              "Cada trimestre, DSP Connect publica el informe de publicidad para pequeñas empresas: cómo consiguen sus clientes, qué las frena, qué tan seguras están de que su publicidad funciona y qué las aleja de la TV por streaming. Sus respuestas forman parte de él. Nunca publicamos un nombre, correo o negocio, solo totales.")}</p>
          </div>
        </section>
        <section className="section" aria-labelledby="terms-h">
          <div className="wrap narrow stack g16">
            <h2 id="terms-h" className="h3">{t("Offer terms", "Términos de la oferta")}</h2>
            <ul className="list small">{TERMS[lang === "es" ? "es" : "en"].map((x) => <li key={x}>{x}</li>)}</ul>
            <p className="small">{t("No monthly platform fee. Our fee is included in the price of your ads. Advertising can't guarantee results.", "Sin tarifa mensual de plataforma. Nuestra tarifa está incluida en el precio de sus anuncios. La publicidad no puede garantizar resultados.")}</p>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
