import VideoEmbed from "./VideoEmbed";
import { DEMO_NOTE, ytFor, type NewsMedia, type NewsVisuals } from "@/lib/newsMedia";
import type { Lang } from "@/lib/i18n";

// The pictures and videos on an announcement: a looping screen recording at the top, then a gallery.
// Images open full size in a new tab; our own videos play inline; YouTube loads only when played.

const fig: React.CSSProperties = { margin: 0, display: "flex", flexDirection: "column", gap: 8 };
const frame: React.CSSProperties = { borderRadius: 14, overflow: "hidden", border: "1px solid var(--line)", background: "#0B1220", boxShadow: "0 18px 44px rgba(10,18,32,.12)" };

export function NewsHero({ v, lang }: { v: NewsVisuals; lang: Lang }) {
  const h = v.hero;
  return (
    <figure style={fig} id="news-film">
      <div style={frame}>
        <video src={h.src} poster={h.poster} width={h.w} height={h.h} autoPlay muted loop playsInline preload="metadata" aria-label={h.name[lang]}
          style={{ display: "block", width: "100%", height: "auto" }} />
      </div>
      <figcaption className="small"><b>{h.name[lang]}.</b> {h.cap[lang]}</figcaption>
    </figure>
  );
}

function Item({ m, lang }: { m: NewsMedia; lang: Lang }) {
  if (m.kind === "image") {
    const tall = m.h > m.w * 1.1;
    return (
      <figure style={{ ...fig, gridColumn: m.half ? undefined : "1 / -1" }}>
        <a href={m.src} target="_blank" rel="noopener" style={{ ...frame, background: "#fff", display: "block", maxHeight: tall ? 720 : undefined, overflowY: tall ? "auto" : "hidden" }} aria-label={`${m.alt[lang]} (${lang === "es" ? "abrir en tamaño completo" : "open full size"})`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={m.src} alt={m.alt[lang]} width={m.w} height={m.h} loading="lazy" decoding="async" style={{ display: "block", width: "100%", height: "auto" }} />
        </a>
        <figcaption className="small">{m.cap[lang]}</figcaption>
      </figure>
    );
  }
  if (m.kind === "clip") return (
    <figure style={{ ...fig, gridColumn: "1 / -1" }}>
      <div style={frame}>
        <video src={m.src} poster={m.poster} width={m.w} height={m.h} controls playsInline preload="none" aria-label={m.name[lang]} style={{ display: "block", width: "100%", height: "auto" }} />
      </div>
      <figcaption className="small"><b>{m.name[lang]}.</b> {m.cap[lang]}</figcaption>
    </figure>
  );
  const y = ytFor(m, lang);
  return (
    <figure style={{ ...fig, gridColumn: "1 / -1" }}>
      <VideoEmbed id={y.id} title={y.title} poster={y.poster} />
      <figcaption className="small"><b>{y.title}.</b> {m.cap[lang]}</figcaption>
    </figure>
  );
}

export function NewsGallery({ v, lang }: { v: NewsVisuals; lang: Lang }) {
  return (
    <section className="stack g16" aria-labelledby="news-see">
      <h2 id="news-see" className="h2" style={{ fontSize: 24 }}>{lang === "es" ? "Véalo" : "See it"}</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 28 }}>
        {v.items.map((m) => <Item key={m.kind === "youtube" ? m.video.id : m.src} m={m} lang={lang} />)}
      </div>
      <p className="small">{(v.note || DEMO_NOTE)[lang]}</p>
    </section>
  );
}
