"use client";
import { useRef } from "react";
import Link from "@/components/Link";
import type { CaseCard } from "@/lib/caseStudies";
import { useT } from "@/lib/useLang";

/** One case study as a card: industry, the number it leads with, the headline, and a link to its own page. */
export function CaseStudyCard({ c }: { c: CaseCard }) {
  const t = useT();
  return (
    <Link href={`/case-studies/${c.slug}`} className="cs-card" aria-label={c.headline}>
      <span className="eyebrow">{c.industry}</span>
      <span className="cs-stat">{c.stat}</span>
      <span className="cs-statlabel">{c.statLabel}</span>
      <span className="cs-head">{c.headline}</span>
      <span className="cs-more">{t("Read the case study", "Leer el caso")} <span aria-hidden="true">→</span></span>
    </Link>
  );
}

/**
 * The case study slider for the home, Sales Partner and planner pages: a row of cards that scrolls sideways
 * (swipe on a phone, arrows on a computer), each opening its own case study, plus a link to all of them.
 */
export default function CaseStudySlider({ cards, title, lead, id = "case-studies" }: { cards: CaseCard[]; title: string; lead?: string; id?: string }) {
  const t = useT();
  const track = useRef<HTMLDivElement>(null);
  const move = (dir: 1 | -1) => {
    const el = track.current; if (!el) return;
    const card = el.querySelector<HTMLElement>(".cs-card");
    el.scrollBy({ left: dir * ((card?.offsetWidth || 320) + 16), behavior: "smooth" });
  };
  return (
    <section id={id} className="section cs-slider" aria-labelledby={`${id}-h`} style={{ scrollMarginTop: 70 }}>
      <div className="wrap stack g24">
        <div className="cs-top">
          <div className="stack g12" style={{ maxWidth: 680 }}>
            <div className="eyebrow">{t("Case studies", "Casos de éxito")}</div>
            <h2 id={`${id}-h`} className="h2">{title}</h2>
            {lead && <p className="p" style={{ fontSize: 16 }}>{lead}</p>}
          </div>
          <div className="cs-arrows">
            <button type="button" className="btn btn-line" onClick={() => move(-1)} aria-label={t("Previous case studies", "Casos anteriores")}>←</button>
            <button type="button" className="btn btn-line" onClick={() => move(1)} aria-label={t("Next case studies", "Casos siguientes")}>→</button>
          </div>
        </div>
        <div className="cs-track" ref={track} role="list">
          {cards.map((c) => <div role="listitem" key={c.slug}><CaseStudyCard c={c} /></div>)}
        </div>
        <p className="small"><Link href="/case-studies">{t("See all case studies →", "Ver todos los casos →")}</Link></p>
      </div>
    </section>
  );
}
