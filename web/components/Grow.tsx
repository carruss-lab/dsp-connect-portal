"use client";
import { useState } from "react";
import { useLang } from "@/lib/useLang";
import { localePath, tr } from "@/lib/i18n";
import { trackStep } from "@/lib/analytics";

// The two ways into the product from any page: the free ad planner (one field, the website) and Sol.

/** One field and a button. Sends the visitor to the planner with their website (and industry) already filled in. */
export function WebsiteStart({ where, industry, dark }: { where: string; industry?: string; dark?: boolean }) {
  const lang = useLang(); const t = tr(lang);
  const [site, setSite] = useState("");
  function go(e: React.FormEvent) {
    e.preventDefault();
    const w = site.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
    if (!w) return;
    trackStep("planner_start", where);
    const q = new URLSearchParams({ website: w.slice(0, 300), ...(industry ? { industry } : {}) });
    window.location.href = `${localePath("/planner", lang)}?${q.toString()}#top`;
  }
  return (
    <form onSubmit={go} className="start-form" aria-label={t("Get your free ad plan", "Obtenga su plan de anuncios gratis")}>
      <label htmlFor={`start-${where}`} className="sr-only">{t("Your website", "Su sitio web")}</label>
      <input id={`start-${where}`} className="input" name="website" required inputMode="url" autoComplete="url" value={site} onChange={(e) => setSite(e.target.value)}
        placeholder={t("yourbusiness.com", "sunegocio.com")} style={dark ? { borderColor: "transparent" } : undefined} />
      <button className={dark ? "btn btn-white" : "btn btn-blue"} type="submit">{t("Get my free ad plan", "Obtener mi plan gratis")}</button>
    </form>
  );
}

type IC = ((...a: unknown[]) => void) & { booted?: boolean };
const ic = () => (typeof window === "undefined" ? undefined : (window as unknown as { Intercom?: IC }).Intercom);

/** Opens the chat with Sol, with a first question already written. Falls back to the Sol announcement if the chat is not loaded. */
export function AskSol({ q, where, label, look = "link" }: { q: { en: string; es: string }; where: string; label?: string; look?: "link" | "btn" | "white" }) {
  const lang = useLang(); const t = tr(lang);
  const text = q[lang];
  function open() {
    trackStep("sol_open", where);
    const f = ic();
    if (!f) { window.location.href = localePath("/news/meet-sol", lang); return; }
    // Intercom sometimes opens the first message box empty; asking again a moment later fills it in.
    f("showNewMessage", text);
    for (const ms of [450, 1300]) setTimeout(() => ic()?.("showNewMessage", text), ms);
  }
  const cls = look === "btn" ? "btn btn-line" : look === "white" ? "btn btn-line on-dark" : "linkbtn";
  return <button type="button" className={cls} onClick={open}>{label || t("Ask Sol", "Pregúntele a Sol")}</button>;
}
