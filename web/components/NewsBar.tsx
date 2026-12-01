"use client";
import { useEffect, useState } from "react";
import { useLang } from "@/lib/useLang";
import { localePath } from "@/lib/i18n";

type Item = { slug: string; date: string; en: string; es: string };

/** A thin bar above the header announcing the newest release for two weeks after its day, on every page.
 *  Runs in the browser so a scheduled release appears on its day without a new build. Dismissed per release. */
export default function NewsBar({ items }: { items: Item[] }) {
  const lang = useLang();
  const [show, setShow] = useState<Item | null>(null);
  useEffect(() => {
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Phoenix" });
    const cutoff = new Date(Date.parse(today) - 14 * 86400000).toISOString().slice(0, 10);
    const n = items.filter((i) => i.date <= today && i.date >= cutoff).sort((a, b) => b.date.localeCompare(a.date))[0];
    let gone = false; try { gone = !!n && localStorage.getItem(`news_bar_${n.slug}`) === "1"; } catch {}
    if (n && !gone && !location.pathname.endsWith(`/news/${n.slug}`)) Promise.resolve().then(() => setShow(n));
  }, [items]);
  if (!show) return null;
  const close = () => { try { localStorage.setItem(`news_bar_${show.slug}`, "1"); } catch {} setShow(null); };
  return (
    <div className="news-bar" role="region" aria-label={lang === "es" ? "Novedad" : "New"}>
      <a href={localePath(`/news/${show.slug}`, lang)}><b>{lang === "es" ? "Nuevo" : "New"}</b> · {show[lang]} <span aria-hidden="true">→</span></a>
      <button type="button" onClick={close} aria-label={lang === "es" ? "Cerrar" : "Close"}>×</button>
    </div>
  );
}
