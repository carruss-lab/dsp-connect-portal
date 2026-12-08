import type { Metadata } from "next";
import Link from "@/components/Link";
import { Footer, Header } from "@/components/Chrome";
import { ANSWERS, answerFor } from "@/lib/answers";
import { JsonLd, pageGraph, pageMeta } from "@/lib/seo";
import { getLang } from "@/lib/lang";
import { tr } from "@/lib/i18n";

const DESC = {
  en: "Straight answers to what business owners ask about streaming TV ads, commercials, costs and ad plans.",
  es: "Respuestas directas a lo que preguntan los dueños de negocio sobre anuncios en TV por streaming, comerciales, costos y planes de anuncios.",
};
export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  return pageMeta({ title: tr(lang)("Advertising questions, answered", "Preguntas de publicidad, respondidas"), description: DESC[lang], path: "/answers", lang });
}

export default async function AnswersHub() {
  const lang = await getLang(); const t = tr(lang);
  const list = ANSWERS.map((a) => answerFor(a, lang));
  return (
    <>
      <JsonLd data={pageGraph({ lang, path: "/answers", type: "CollectionPage", name: t("Advertising questions, answered", "Preguntas de publicidad, respondidas"), description: DESC[lang], trail: [[t("Home", "Inicio"), "/"], [t("Answers", "Respuestas"), "/answers"]], items: list.map((a) => ({ name: a.q, path: `/answers/${a.slug}` })) })} />
      <Header />
      <main className="wrap narrow stack g32" style={{ padding: "64px 32px 80px" }}>
        <div className="stack g12" style={{ maxWidth: 680 }}>
          <div className="eyebrow">{t("Answers", "Respuestas")}</div>
          <h1 className="h1" style={{ fontSize: "clamp(32px,4.4vw,46px)" }}>{t("Advertising questions, answered.", "Preguntas de publicidad, respondidas.")}</h1>
          <p className="lead">{DESC[lang]}</p>
        </div>
        <div className="stack g12">
          {list.map((a) => (
            <Link key={a.slug} className="linkrow" href={`/answers/${a.slug}`}>
              <span>{a.q}</span><span aria-hidden="true" style={{ color: "var(--blue)" }}>→</span>
            </Link>
          ))}
        </div>
      </main>
      <Footer />
    </>
  );
}
