"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useLang } from "@/lib/useLang";
import { localePath } from "@/lib/i18n";

type Audience = "prospect" | "setup" | "live" | "partner";
type Ask = { en: string; es: string; pt: string; fr: string; href?: string };
type Shown = "en" | "es" | "pt" | "fr";

// Starter questions shown beside the chat button, so nobody has to think of what to ask Sol.
// Each opens the chat with the question already written. Different for visitors, clients and Sales Partners.
const ASKS: Record<Audience, Ask[]> = {
  prospect: [
    { en: "What does it cost?", es: "¿Cuánto cuesta?", pt: "Quanto custa?", fr: "Combien ça coûte ?" },
    { en: "How does it work?", es: "¿Cómo funciona?", pt: "Como funciona?", fr: "Comment ça marche ?" },
    { en: "Is this right for my business?", es: "¿Es para mi negocio?", pt: "Isso serve para o meu negócio?", fr: "Est-ce adapté à mon entreprise ?" },
    { en: "Make my free ad plan", es: "Crear mi plan de anuncios gratis", pt: "Criar meu plano de anúncios grátis", fr: "Créer mon plan publicitaire gratuit", href: "/planner" },
  ],
  setup: [
    { en: "Where does my setup stand?", es: "¿Cómo va mi configuración?", pt: "Como está a minha configuração?", fr: "Où en est ma configuration ?" },
    { en: "Help me install my tracking tag", es: "Ayúdeme a instalar mi etiqueta de seguimiento", pt: "Me ajude a instalar minha tag de rastreamento", fr: "Aidez-moi à installer ma balise de suivi" },
    { en: "How do I join my Slack channel?", es: "¿Cómo me uno a mi canal de Slack?", pt: "Como entro no meu canal do Slack?", fr: "Comment rejoindre mon canal Slack ?" },
  ],
  live: [
    { en: "How is my budget doing?", es: "¿Cómo va mi presupuesto?", pt: "Como está o meu orçamento?", fr: "Où en est mon budget ?" },
    { en: "I want to change my ads", es: "Quiero cambiar mis anuncios", pt: "Quero mudar meus anúncios", fr: "Je veux modifier mes annonces" },
    { en: "How do I read my results?", es: "¿Cómo leo mis resultados?", pt: "Como leio meus resultados?", fr: "Comment lire mes résultats ?" },
  ],
  partner: [
    { en: "Help me prepare for a prospect", es: "Ayúdeme a prepararme para un prospecto", pt: "Me ajude a me preparar para um cliente em potencial", fr: "Aidez-moi à préparer un rendez-vous prospect" },
    { en: "How do I get paid?", es: "¿Cómo me pagan?", pt: "Como eu recebo?", fr: "Comment suis-je payé ?" },
    { en: "Where do my clients stand?", es: "¿Cómo van mis clientes?", pt: "Como estão meus clientes?", fr: "Où en sont mes clients ?" },
  ],
};

type IC = ((...a: unknown[]) => void) & { booted?: boolean };
const ic = () => (typeof window === "undefined" ? undefined : (window as unknown as { Intercom?: IC }).Intercom);

/** A page that knows who is looking (the client setup page, the partner portal) says so with this. */
export function SolAudience({ value }: { value: Audience }) {
  useEffect(() => { document.documentElement.dataset.sol = value; return () => { delete document.documentElement.dataset.sol; }; }, [value]);
  return null;
}

const UI: Record<Shown, { label: string; ask: string; close: string }> = {
  en: { label: "Questions you can ask Sol", ask: "Ask Sol", close: "Close" },
  es: { label: "Preguntas que puede hacerle a Sol", ask: "Pregúntele a Sol", close: "Cerrar" },
  pt: { label: "Perguntas que você pode fazer ao Sol", ask: "Pergunte ao Sol", close: "Fechar" },
  fr: { label: "Questions à poser à Sol", ask: "Demandez à Sol", close: "Fermer" },
};
/** The site is in English and Spanish. Until Portuguese and French pages exist, a visitor whose browser is set to
 *  Portuguese or French sees the starter questions in that language on the English pages; Sol answers in it. */
function shownFor(lang: "en" | "es"): Shown {
  if (lang === "es") return "es";
  try { const b = (navigator.language || "").toLowerCase(); if (b.startsWith("pt")) return "pt"; if (b.startsWith("fr")) return "fr"; } catch {}
  return "en";
}

export default function SolPrompts() {
  const lang = useLang();
  const [shown, setShown] = useState<Shown>("en");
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
        setShown(shownFor(lang));
        setAud(told && told in ASKS ? told : /^\/partner(\/|$)/.test(bare) ? "partner" : /^\/welcome(\/|$)/.test(bare) ? "setup" : "prospect");
      } else if (++tries > 40) clearInterval(timer);
    }, 500);
    return () => clearInterval(timer);
  }, [path, lang]);

  if (!aud) return null;
  const close = () => { try { sessionStorage.setItem("sol_prompts_off", "1"); } catch {} setAud(null); };
  // Intercom has a known bug: the first showNewMessage after the Messenger loads (or after it was opened before)
  // opens the chat without the question. Asking again a moment later fills it in, so we ask three times in the
  // first second and a half; each call writes the same text, so a visitor never sees anything doubled.
  const ask = (q: string) => {
    close();
    ic()?.("showNewMessage", q);
    for (const ms of [450, 1300]) setTimeout(() => ic()?.("showNewMessage", q), ms);
  };
  return (
    <aside className="sol-prompts" aria-label={UI[shown].label} lang={shown}>
      <div className="sol-head">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/sol.png" alt="" width={28} height={28} />
        <b>{UI[shown].ask}</b>
        <button type="button" onClick={close} aria-label={UI[shown].close}>×</button>
      </div>
      <div className="sol-list">
        {ASKS[aud].map((a) => a.href
          ? <a key={a.en} href={localePath(a.href, lang)} onClick={close}>{a[shown]}</a>
          : <button type="button" key={a.en} onClick={() => ask(a[shown])}>{a[shown]}</button>)}
      </div>
    </aside>
  );
}
