import type { Metadata } from "next";
import Link from "@/components/Link";
import { Footer, Header } from "@/components/Chrome";
import { newsDay, newsFor, newsSorted } from "@/lib/news";
import { JsonLd, pageGraph, pageMeta } from "@/lib/seo";
import { getLang } from "@/lib/lang";
import { tr } from "@/lib/i18n";
import { visualsFor } from "@/lib/newsMedia";

export const revalidate = 3600;

const COPY = {
  en: { title: "News from DSP Connect", desc: "Announcements from DSP Connect on new features for business owners advertising on streaming TV, apps and websites, and for our independent Sales Partners." },
  es: { title: "Noticias de DSP Connect", desc: "Anuncios de DSP Connect con novedades para dueños de negocio que se anuncian en TV por streaming, aplicaciones y sitios web, y para nuestros Socios de Ventas." },
};
export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const m = pageMeta({ title: COPY[lang].title, description: COPY[lang].desc, path: "/news", lang });
  return { ...m, alternates: { ...m.alternates, types: { "application/rss+xml": "/feed.xml" } } };
}

export default async function News() {
  const lang = await getLang(); const t = tr(lang);
  const list = newsSorted();
  return (
    <>
      <JsonLd data={pageGraph({
        lang, path: "/news", type: "CollectionPage", name: COPY[lang].title, description: COPY[lang].desc,
        trail: [[t("Home", "Inicio"), "/"], [t("News", "Noticias"), "/news"]],
        items: list.map((n) => ({ name: newsFor(n, lang).headline, path: `/news/${n.slug}` })),
        modified: list[0] ? new Date(`${list[0].date}T12:00:00Z`) : undefined,
      })} />
      <Header />
      <main className="wrap narrow stack g32" style={{ padding: "56px 32px 80px", maxWidth: 860 }}>
        <section className="stack g12">
          <div className="eyebrow">{t("News", "Noticias")}</div>
          <h1 className="h1" style={{ fontSize: "clamp(30px,4.2vw,44px)" }}>{COPY[lang].title}</h1>
          <p className="lead">{COPY[lang].desc}</p>
          <p className="small"><a href="/feed.xml">RSS</a></p>
        </section>
        {list.length === 0
          ? <p className="p">{t("Our first announcement is coming soon.", "Nuestro primer anuncio llega pronto.")}</p>
          : <ol className="stack g16" style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {list.map((n) => { const b = newsFor(n, lang); const v = visualsFor(n.slug); return (
              <li key={n.slug} className="card stack g8">
                {v && <Link href={`/news/${n.slug}`} aria-hidden tabIndex={-1} style={{ display: "block", borderRadius: 12, overflow: "hidden", border: "1px solid var(--line)", marginBottom: 4 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={v.og} alt="" width={1200} height={630} loading="lazy" style={{ display: "block", width: "100%", height: "auto" }} />
                </Link>}
                <div className="eyebrow"><time dateTime={n.date}>{newsDay(n.date, lang)}</time></div>
                <h2 className="h3" style={{ fontSize: 20 }}><Link href={`/news/${n.slug}`}>{b.headline}</Link></h2>
                <p className="p" style={{ fontSize: 15 }}>{b.description}</p>
              </li>
            ); })}
          </ol>}
      </main>
      <Footer />
    </>
  );
}
