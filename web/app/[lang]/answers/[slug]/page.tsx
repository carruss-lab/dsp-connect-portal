import type { Metadata } from "next";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { Footer, Header, TalkBand } from "@/components/Chrome";
import { WebsiteStart } from "@/components/Grow";
import AddToAssistant from "@/components/AddToAssistant";
import { ANSWERS, answerBySlug, answerFor } from "@/lib/answers";
import { caseCards } from "@/lib/caseStudies";
import { ID, JsonLd, pageGraph, pageMeta } from "@/lib/seo";
import { MIN_BUDGET, SETUP_DAYS } from "@/lib/site";
import { asLang, tr } from "@/lib/i18n";

export const dynamicParams = false;
export function generateStaticParams() {
  return ANSWERS.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/answers/[slug]">): Promise<Metadata> {
  const { slug, lang: l } = await params; const lang = asLang(l);
  const base = answerBySlug(slug);
  if (!base) return {};
  const a = answerFor(base, lang);
  return pageMeta({ title: a.q, description: a.short.slice(0, 300), path: `/answers/${a.slug}`, type: "article", lang });
}

export default async function AnswerPage({ params }: PageProps<"/[lang]/answers/[slug]">) {
  const { slug, lang: l } = await params; const lang = asLang(l); const t = tr(lang);
  const base = answerBySlug(slug);
  if (!base) notFound();
  const a = answerFor(base, lang);
  const cases = caseCards(lang).filter((c) => a.cases.includes(c.slug));
  const more = ANSWERS.filter((x) => x.slug !== a.slug).map((x) => answerFor(x, lang));
  return (
    <>
      <JsonLd data={pageGraph({
        lang, path: `/answers/${a.slug}`, name: a.q, description: a.short,
        trail: [[t("Home", "Inicio"), "/"], [t("Answers", "Respuestas"), "/answers"], [a.q, `/answers/${a.slug}`]],
        // The page's own question first, so search engines and assistants read the direct answer.
        faq: [[a.q, a.short], ...a.faq], about: [ID.ads],
      })} />
      <Header />
      <main>
        <article className="wrap narrow stack g24" style={{ padding: "64px 32px 48px", maxWidth: 820 }}>
          <div className="eyebrow"><Link href="/answers">{t("Answers", "Respuestas")}</Link></div>
          <h1 className="h1" style={{ fontSize: "clamp(30px,4vw,42px)" }}>{a.q}</h1>
          <p className="lead">{a.short}</p>
          {a.slug === "dsp-connect-in-chatgpt-claude-perplexity" && <AddToAssistant />}
          {a.body.map((s) => (
            <section className="stack g12" key={s.h}>
              <h2 className="h2" style={{ fontSize: 24 }}>{s.h}</h2>
              {s.p.map((p) => <p className="p" key={p.slice(0, 40)}>{p}</p>)}
            </section>
          ))}
          {cases.length > 0 && (
            <section className="stack g12">
              <h2 className="h2" style={{ fontSize: 24 }}>{t("From our case studies", "De nuestros casos de éxito")}</h2>
              <div className="stack g8">
                {cases.map((c) => (
                  <Link key={c.slug} className="linkrow" href={`/case-studies/${c.slug}`}>
                    <span><b>{c.stat}</b> {c.statLabel}. {c.headline}</span><span aria-hidden="true" style={{ color: "var(--blue)" }}>→</span>
                  </Link>
                ))}
              </div>
            </section>
          )}
          <section className="stack g12">
            <p className="p" style={{ fontWeight: 600, color: "var(--ink)", margin: 0 }}>{t("Get your free ad plan, sample ads and commercial from your website.", "Reciba su plan de anuncios, anuncios de muestra y comercial gratis a partir de su sitio web.")}</p>
            <WebsiteStart where={`answer-${a.slug}`} />
            <p className="small" style={{ margin: 0 }}>{t(`Free, no card. Accounts from $${MIN_BUDGET}, live within ${SETUP_DAYS} days, no monthly platform fee.`, `Gratis, sin tarjeta. Cuentas desde $${MIN_BUDGET}, activas en ${SETUP_DAYS} días, sin cuota mensual de plataforma.`)}</p>
          </section>
          {a.faq.length > 0 && (
            <section className="stack g12">
              <h2 className="h2" style={{ fontSize: 24 }}>{t("Related questions", "Preguntas relacionadas")}</h2>
              <div>{a.faq.map(([q, x]) => <div className="faq stack g8" key={q}><h3 className="h3" style={{ fontSize: 16 }}>{q}</h3><p className="p">{x}</p></div>)}</div>
            </section>
          )}
          <section className="stack g12">
            <h2 className="h2" style={{ fontSize: 20 }}>{t("More answers", "Más respuestas")}</h2>
            <div className="stack g8">
              {more.map((x) => <Link key={x.slug} href={`/answers/${x.slug}`}>{x.q}</Link>)}
            </div>
          </section>
        </article>
        <TalkBand />
      </main>
      <Footer />
    </>
  );
}
