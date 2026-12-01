"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useLang } from "@/lib/useLang";
import { localePath, tr } from "@/lib/i18n";

type Audience = "prospect" | "setup" | "live" | "partner";
type Ask = { en: string; es: string; href?: string };

// Starter questions shown beside the chat button, so nobody has to think of what to ask Sol.
// Each opens the chat with the question already written. Different for visitors, clients and Sales Partners.
const ASKS: Record<Audience, Ask[]> = {
  prospect: [
    { en: "What does it cost?", es: "¿Cuánto cuesta?" },
    { en: "How does it work?", es: "¿Cómo funciona?" },
    { en: "Is this right for my business?", es: "¿Es para mi negocio?" },
    { en: "Make my free ad plan", es: "Crear mi plan de anuncios gratis", href: "/planner" },
  ],
  setup: [
    { en: "Where does my setup stand?", es: "¿Cómo va mi configuración?" },
    { en: "Help me install my tracking tag", es: "Ayúdeme a instalar mi etiqueta de seguimiento" },
    { en: "How do I join my Slack channel?", es: "¿Cómo me uno a mi canal de Slack?" },
  ],
  live: [
    { en: "How is my budget doing?", es: "¿Cómo va mi presupuesto?" },
    { en: "I want to change my ads", es: "Quiero cambiar mis anuncios" },
    { en: "How do I read my results?", es: "¿Cómo leo mis resultados?" },
  ],
  partner: [
    { en: "Help me prepare for a prospect", es: "Ayúdeme a prepararme para un prospecto" },
    { en: "How do I get paid?", es: "¿Cómo me pagan?" },
    { en: "Where do my clients stand?", es: "¿Cómo van mis clientes?" },
  ],
};

type IC = ((...a: unknown[]) => void) & { booted?: boolean };
const ic = () => (typeof window === "undefined" ? undefined : (window as unknown as { Intercom?: IC }).Intercom);

/** A page that knows who is looking (the client setup page, the partner portal) says so with this. */
export function SolAudience({ value }: { value: Audience }) {
  useEffect(() => { document.documentElement.dataset.sol = value; return () => { delete document.documentElement.dataset.sol; }; }, [value]);
  return null;
}

export default function SolPrompts() {
  const lang = useLang(); const t = tr(lang);
  const path = usePathname() || "/";
  const [aud, setAud] = useState<Audience | null>(null);

  useEffect(() => {
    let off = false; try { off = sessionStorage.getItem("sol_prompts_off") === "1"; } catch {}
    if (off) return;
    let tries = 0; let hooked = false;
    const timer = setInterval(() => {
      const f = ic();
      if (f?.booted) {
        if (!hooked) { hooked = true; f("onShow", () => setAud(null)); }
        clearInterval(timer);
        const told = document.documentElement.dataset.sol as Audience | undefined;
        const bare = path.replace(/^\/(en|es)(?=\/|$)/, "") || "/";
        setAud(told && told in ASKS ? told : /^\/partner(\/|$)/.test(bare) ? "partner" : /^\/welcome(\/|$)/.test(bare) ? "setup" : "prospect");
      } else if (++tries > 40) clearInterval(timer);
    }, 500);
    return () => clearInterval(timer);
  }, [path]);

  if (!aud) return null;
  const close = () => { try { sessionStorage.setItem("sol_prompts_off", "1"); } catch {} setAud(null); };
  const ask = (q: string) => { close(); ic()?.("showNewMessage", q); };
  return (
    <aside className="sol-prompts" aria-label={t("Questions you can ask Sol", "Preguntas que puede hacerle a Sol")}>
      <div className="sol-head">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/sol.png" alt="" width={28} height={28} />
        <b>{t("Ask Sol", "Pregúntele a Sol")}</b>
        <button type="button" onClick={close} aria-label={t("Close", "Cerrar")}>×</button>
      </div>
      <div className="sol-list">
        {ASKS[aud].map((a) => a.href
          ? <a key={a.en} href={localePath(a.href, lang)} onClick={close}>{a[lang]}</a>
          : <button type="button" key={a.en} onClick={() => ask(a[lang])}>{a[lang]}</button>)}
      </div>
    </aside>
  );
}
