import type { Metadata } from "next";
import { Footer, Header } from "@/components/Chrome";
import SurveyForm from "@/components/SurveyForm";
import { SamplePicture } from "@/components/SampleAdsPromo";
import { ID, JsonLd, pageGraph, pageMeta } from "@/lib/seo";
import { TERMS } from "@/lib/survey";
import { getLang } from "@/lib/lang";
import { tr } from "@/lib/i18n";

// The Small Business Advertising Survey (2026-12-13): four questions, always open, free ad credit for answering.
const PATH = "/survey";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang(); const t = tr(lang);
  return pageMeta({
    lang, path: PATH,
    title: t("How Does Your Advertising Stack Up? Get Your Ad Confidence Score", "¿Cómo se compara su publicidad? Reciba su puntuación de confianza publicitaria"),
    description: t("Four quick questions, about 60 seconds. Get your Ad Confidence Score out of 100 and advice for each of your answers. Free.",
      "Cuatro preguntas rápidas, unos 60 segundos. Reciba su puntuación de confianza publicitaria sobre 100 y consejos para cada respuesta. Gratis."),
  });
}

export default async function Survey() {
  const lang = await getLang(); const t = tr(lang);
  const description = t("Four questions, an instant Ad Confidence Score and advice for each answer. Answers are also reported every quarter, only as totals.", "Cuatro preguntas, una puntuación de confianza publicitaria al instante y consejos para cada respuesta. Las respuestas también se publican cada trimestre, solo como totales.");
  const graph = pageGraph({ lang, path: PATH, name: t("Small Business Ad Confidence Index", "Índice de confianza publicitaria de las pequeñas empresas"), description, trail: [[t("Home", "Inicio"), "/"], [t("Scorecard", "Tarjeta"), PATH]], about: [ID.ads, ID.org] });
  return (
    <>
      <JsonLd data={graph} />
      <Header />
      <main>
        <section className="hero" style={{ paddingBottom: 48 }}>
          <div className="wrap" style={{ display: "flex", flexWrap: "wrap", gap: 48, alignItems: "flex-start" }}>
          <div className="stack g24" style={{ flex: "1 1 520px", minWidth: 0 }}>
            <div className="eyebrow">{t("Small Business Ad Confidence Index", "Índice de confianza publicitaria de las pequeñas empresas")}</div>
            <h1 className="h1" style={{ fontSize: "clamp(30px, 3.6vw, 46px)" }}>{t("Take 60 seconds to get your Ad Confidence Score, plus a sample streaming TV commercial and ad plan built from your website.", "Tome 60 segundos para obtener su puntuación de confianza publicitaria, además de un comercial de muestra para TV por streaming y un plan de anuncios hechos a partir de su sitio web.")}</h1>
            <p className="lead">{t("Four quick questions. Your plan and sample ads are free.", "Cuatro preguntas rápidas. Su plan y sus anuncios de muestra son gratis.")}</p>
            <div className="card"><SurveyForm /></div>
          </div>
          <div className="stack g12" style={{ flex: "1 1 380px", minWidth: 0 }}>
            <div className="small mono">{t("What your sample ads look like", "Así se ven sus anuncios de muestra")}</div>
            <SamplePicture es={lang === "es"} />
          </div>
          </div>
        </section>
        <section className="section band" aria-labelledby="why-h">
          <div className="wrap narrow stack g16">
            <h2 id="why-h" className="h2">{t("Why we ask", "Por qué preguntamos")}</h2>
            <p className="p">{t(
              "Every quarter, DSP Connect publishes the Small Business Ad Confidence Index. It shows how small businesses get their customers, what holds them back, how sure they are their ads pay off and what keeps them off streaming TV. Your answers add to it. We never publish a name, email or business, only totals.",
              "Cada trimestre, DSP Connect publica el Índice de confianza publicitaria de las pequeñas empresas. Muestra cómo consiguen sus clientes, qué las frena, qué tan seguras están de que su publicidad funciona y qué las aleja de la TV por streaming. Sus respuestas forman parte de él. Nunca publicamos un nombre, correo o negocio, solo totales.")}</p>
          </div>
        </section>
        <section className="section" aria-labelledby="terms-h">
          <div className="wrap narrow stack g16">
            <details>
              <summary id="terms-h" className="h3" style={{ cursor: "pointer" }}>{t("Advertising credit terms", "Términos de los créditos de publicidad")}</summary>
              <ul className="list small" style={{ marginTop: 12 }}>{TERMS[lang === "es" ? "es" : "en"].map((x) => <li key={x}>{x}</li>)}</ul>
            </details>
            <p className="small">{t("No monthly platform fee. Our fee is included in the price of your ads. Advertising can't guarantee results.", "Sin tarifa mensual de plataforma. Nuestra tarifa está incluida en el precio de sus anuncios. La publicidad no puede garantizar resultados.")}</p>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
