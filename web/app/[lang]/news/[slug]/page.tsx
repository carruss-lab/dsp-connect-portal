import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "@/components/Link";
import { Footer, Header } from "@/components/Chrome";
import { ABOUT, NEWS, isOut, newsBySlug, newsDay, newsFor, newsText, type NewsPost } from "@/lib/news";
import { ID, JsonLd, PARTNER_PROGRAM, SITE_URL, pageGraph, pageMeta } from "@/lib/seo";
import { SUPPORT_EMAIL } from "@/lib/site";
import { asLang, localePath, tr, type Lang } from "@/lib/i18n";
import { NewsGallery, NewsHero } from "@/components/NewsVisuals";
import { visualsFor, ytFor, type NewsMedia, type NewsVisuals } from "@/lib/newsMedia";
import { videoNode } from "@/lib/videos";

// One announcement, written as a press release: date, headline, two deck lines, the news in one sentence,
// then the detail, questions, "About DSP Connect" and a media contact. A release dated later is not shown
// until its day (checked again every hour).
export const revalidate = 3600;
export const dynamicParams = false;
export function generateStaticParams() { return NEWS.map((n) => ({ slug: n.slug })); }

const ABOUT_NODE = (n: NewsPost) => n.audience === "partners" ? ID.partner : ID.ads;

/** The announcement's pictures and videos as structured data, so search engines and assistants can show them. */
function mediaGraph(v: NewsVisuals | undefined, n: NewsPost, lang: Lang, url: string) {
  if (!v) return { image: [{ "@type": "ImageObject", url: `${SITE_URL}/og`, width: 1200, height: 630 }] };
  const abs = (s: string) => (s.startsWith("http") ? s : SITE_URL + s);
  const clip = (m: Extract<NewsMedia, { kind: "clip" }>, i: number) => ({
    "@type": "VideoObject", "@id": `${url}#clip-${i}`, name: m.name[lang], description: m.cap[lang], thumbnailUrl: [abs(m.poster)], contentUrl: abs(m.src),
    uploadDate: `${n.date}T07:00:00-07:00`, duration: `PT${m.seconds}S`, width: m.w, height: m.h, inLanguage: lang === "es" ? "es-US" : "en-US", publisher: { "@id": ID.org }, isFamilyFriendly: true,
  });
  const clips = [v.hero, ...v.items].filter((m): m is Extract<NewsMedia, { kind: "clip" }> => m.kind === "clip");
  return {
    image: [
      { "@type": "ImageObject", url: abs(v.og), width: 1200, height: 630, representativeOfPage: true },
      ...v.items.filter((m): m is Extract<NewsMedia, { kind: "image" }> => m.kind === "image").map((m) => ({ "@type": "ImageObject", url: abs(m.src), width: m.w, height: m.h, caption: m.cap[lang], description: m.alt[lang] })),
    ],
    video: [
      ...clips.map(clip),
      ...v.items.filter((m): m is Extract<NewsMedia, { kind: "youtube" }> => m.kind === "youtube").map((m) => { const y = ytFor(m, lang); const node = videoNode(y, `/news/${n.slug}`, `yt-${y.id}`, lang); return m.lang === "es" ? { ...node, inLanguage: "es-US" } : node; }),
    ],
  };
}

export async function generateMetadata({ params }: PageProps<"/[lang]/news/[slug]">): Promise<Metadata> {
  const { slug, lang: l } = await params; const lang = asLang(l);
  const n = newsBySlug(slug);
  if (!n || !isOut(n)) return { robots: { index: false } };
  const b = newsFor(n, lang);
  const v = visualsFor(n.slug);
  const m = pageMeta({ title: b.title, description: b.description, path: `/news/${n.slug}`, ogTitle: b.headline.length <= 90 ? b.headline : b.title, type: "article", lang, image: v ? SITE_URL + v.og : undefined });
  return { ...m, keywords: b.keywords, alternates: { ...m.alternates, types: { "application/rss+xml": "/feed.xml" } },
    openGraph: { ...m.openGraph, type: "article", publishedTime: `${n.date}T07:00:00-07:00`, authors: ["DSP Connect"], section: "News" } as Metadata["openGraph"] };
}

export default async function NewsPage({ params }: PageProps<"/[lang]/news/[slug]">) {
  const { slug, lang: l } = await params; const lang: Lang = asLang(l); const t = tr(lang);
  const n = newsBySlug(slug);
  if (!n || !isOut(n)) notFound();
  const b = newsFor(n, lang);
  const url = `${SITE_URL}${localePath(`/news/${n.slug}`, lang)}`;
  const day = newsDay(n.date, lang);
  const v = visualsFor(n.slug);
  const others = NEWS.filter((x) => x.slug !== n.slug && isOut(x));
  return (
    <>
      <JsonLd data={pageGraph({
        lang, path: `/news/${n.slug}`, name: b.headline, description: b.description, modified: new Date(`${n.date}T12:00:00Z`),
        trail: [[t("Home", "Inicio"), "/"], [t("News", "Noticias"), "/news"], [b.title, `/news/${n.slug}`]], faq: b.faq,
        about: [ABOUT_NODE(n)], nodes: n.audience === "partners" ? [PARTNER_PROGRAM] : [],
        main: {
          "@type": "NewsArticle", "@id": `${url}#article`, url, mainEntityOfPage: { "@id": `${url}#webpage` },
          headline: b.headline.length <= 110 ? b.headline : b.title, alternativeHeadline: b.headline.length <= 110 ? b.title : b.headline, description: b.description, abstract: b.deck.join(" "),
          datePublished: `${n.date}T07:00:00-07:00`, dateModified: `${n.date}T07:00:00-07:00`, dateline: day,
          inLanguage: lang === "es" ? "es-US" : "en-US", articleSection: t("Announcements", "Anuncios"), keywords: b.keywords.join(", "),
          author: { "@id": ID.org }, publisher: { "@id": ID.org }, copyrightHolder: { "@id": ID.org }, sourceOrganization: { "@id": ID.org },
          about: { "@id": ABOUT_NODE(n) }, isAccessibleForFree: true,
          ...mediaGraph(v, n, lang, url),
          articleBody: newsText(n, lang),
          ...(n.product !== "/" ? { mentions: [{ "@type": "WebPage", url: SITE_URL + localePath(n.product.replace(/^\/es(?=\/|$)/, "") || "/", lang) }] } : {}),
          speakable: { "@type": "SpeakableSpecification", cssSelector: ["#news-h", "#news-deck", "#news-opening"] },
        },
      })} />
      <Header />
      <main className="wrap narrow stack g32" style={{ padding: "56px 32px 80px", maxWidth: 820 }}>
        <article className="stack g32" aria-labelledby="news-h">
          <header className="stack g16">
            <div className="eyebrow"><Link href="/news">{t("News", "Noticias")}</Link> · <time dateTime={n.date}>{day}</time></div>
            <h1 id="news-h" className="h1" style={{ fontSize: "clamp(30px,4.2vw,44px)" }}>{b.headline}</h1>
            <div id="news-deck" className="stack g8">{b.deck.map((d) => <p key={d} className="lead" style={{ fontStyle: "italic", margin: 0 }}>{d}</p>)}</div>
          </header>
          {v && <NewsHero v={v} lang={lang} />}
          <p id="news-opening" className="p" style={{ fontSize: 17 }}><b>{day}</b> · {b.opening}</p>
          <p className="p" style={{ fontSize: 17 }}>{b.lead}</p>
          {v && <NewsGallery v={v} lang={lang} />}
          {b.sections.map((x) => (
            <section key={x.h} className="stack g12">
              <h2 className="h2" style={{ fontSize: 24 }}>{x.h}</h2>
              {(x.p || []).map((p) => <p key={p} className="p" style={{ fontSize: 16 }}>{p}</p>)}
              {x.list && <ul className="stack g8" style={{ margin: 0, paddingLeft: 22 }}>{x.list.map((li) => <li key={li} className="p" style={{ fontSize: 16 }}>{li}</li>)}</ul>}
            </section>
          ))}
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            {b.cta.map(([label, href], i) => <Link key={href + label} className={i === 0 ? "btn btn-blue" : "btn btn-line"} href={href}>{label}</Link>)}
          </div>
          <section className="stack g16" aria-labelledby="news-faq">
            <h2 id="news-faq" className="h2" style={{ fontSize: 24 }}>{t("Questions", "Preguntas")}</h2>
            {b.faq.map(([q, a]) => (
              <div key={q} className="stack g8"><h3 className="h3" style={{ fontSize: 17 }}>{q}</h3><p className="p" style={{ fontSize: 16 }}>{a}</p></div>
            ))}
          </section>
          <section className="card stack g8" style={{ background: "var(--ground)" }} aria-labelledby="news-about">
            <h2 id="news-about" className="h3" style={{ fontSize: 17 }}>{t("About DSP Connect", "Acerca de DSP Connect")}</h2>
            <p className="p" style={{ fontSize: 14 }}>{ABOUT[lang]}</p>
            <p className="small">{t("Media contact", "Contacto para medios")}: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. {t("Advertising can't guarantee results.", "La publicidad no puede garantizar resultados.")}</p>
          </section>
        </article>
        {others.length > 0 && (
          <nav className="stack g12" aria-label={t("More news", "Más noticias")}>
            <h2 className="h3" style={{ fontSize: 18 }}>{t("More from DSP Connect", "Más de DSP Connect")}</h2>
            {others.map((o) => <Link key={o.slug} href={`/news/${o.slug}`}>{newsFor(o, lang).headline}</Link>)}
          </nav>
        )}
      </main>
      <Footer />
    </>
  );
}
