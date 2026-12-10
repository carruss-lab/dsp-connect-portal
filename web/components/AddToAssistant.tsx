"use client";
import { useState } from "react";
import { useLang } from "@/lib/useLang";
import { tr } from "@/lib/i18n";
import { trackStep } from "@/lib/analytics";

// "Add DSP Connect to your AI assistant": one card per assistant. Cursor and VS Code install from a link in one
// click. Claude, ChatGPT and Perplexity have no install-by-link for a connector that isn't in their directory yet,
// so the card copies the address and opens the right settings page. When a directory approves the listing, set its
// LISTING_* address below and that card links straight to the listing instead.

const MCP = "https://getdspconnect.com/api/mcp";
const MCP_CHATGPT = "https://getdspconnect.com/api/mcp?client=chatgpt";
const LISTING_CLAUDE = ""; // e.g. the Claude directory page once approved
const LISTING_CHATGPT = ""; // e.g. the ChatGPT app page once approved

const b64 = (s: string) => btoa(s);
const CURSOR = `cursor://anysphere.cursor-deeplink/mcp/install?name=dsp-connect&config=${encodeURIComponent(b64(JSON.stringify({ url: MCP })))}`;
const VSCODE = `vscode:mcp/install?${encodeURIComponent(JSON.stringify({ name: "dsp-connect", type: "http", url: MCP }))}`;

type Card = { key: string; name: string; href: string; copy?: string; steps: { en: string; es: string }; oneClick?: boolean };

const CARDS: Card[] = [
  { key: "claude", name: "Claude", href: LISTING_CLAUDE || "https://claude.ai/settings/connectors", copy: LISTING_CLAUDE ? undefined : MCP,
    steps: LISTING_CLAUDE ? { en: "Opens DSP Connect in Claude’s directory. Click Connect.", es: "Abre DSP Connect en el directorio de Claude. Haga clic en Connect." }
      : { en: "Opens Claude’s connector settings with the address copied. Choose Add custom connector and paste.", es: "Abre la configuración de conectores de Claude con la dirección copiada. Elija Add custom connector y péguela." } },
  { key: "chatgpt", name: "ChatGPT", href: LISTING_CHATGPT || "https://chatgpt.com/#settings/Connectors", copy: LISTING_CHATGPT ? undefined : MCP_CHATGPT,
    steps: LISTING_CHATGPT ? { en: "Opens DSP Connect in ChatGPT. Click Connect.", es: "Abre DSP Connect en ChatGPT. Haga clic en Connect." }
      : { en: "Opens ChatGPT settings with the address copied. Under Apps, turn on developer mode, create an app and paste.", es: "Abre la configuración de ChatGPT con la dirección copiada. En Apps, active el modo de desarrollador, cree una app y péguela." } },
  { key: "perplexity", name: "Perplexity", href: "https://www.perplexity.ai/", copy: MCP,
    steps: { en: "Opens Perplexity with the address copied. In Settings, Connectors, add a custom connector with no sign-in and paste.", es: "Abre Perplexity con la dirección copiada. En Settings, Connectors, agregue un conector personalizado sin inicio de sesión y péguela." } },
  { key: "cursor", name: "Cursor", href: CURSOR, oneClick: true, steps: { en: "Installs DSP Connect in Cursor in one click.", es: "Instala DSP Connect en Cursor con un clic." } },
  { key: "vscode", name: "VS Code", href: VSCODE, oneClick: true, steps: { en: "Installs DSP Connect in VS Code in one click.", es: "Instala DSP Connect en VS Code con un clic." } },
];

export default function AddToAssistant() {
  const lang = useLang(); const t = tr(lang);
  const [copied, setCopied] = useState<string | null>(null);
  async function copy(text: string, key: string) {
    try { await navigator.clipboard.writeText(text); setCopied(key); setTimeout(() => setCopied(null), 2500); } catch {}
  }
  return (
    <section id="add" className="stack g16" aria-labelledby="add-h" style={{ scrollMarginTop: 96 }}>
      <h2 id="add-h" className="h2" style={{ fontSize: 24 }}>{t("Add DSP Connect to your AI assistant", "Agregue DSP Connect a su asistente de IA")}</h2>
      <div className="stack g8" style={{ padding: 16, border: "1px solid var(--line)", borderRadius: 8, background: "var(--ground, #F6F8FB)" }}>
        <span className="small" style={{ margin: 0 }}>{t("Connector address · no sign-in", "Dirección del conector · sin inicio de sesión")}</span>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <code style={{ fontSize: 15, padding: "8px 12px", background: "#fff", border: "1px solid var(--line)", borderRadius: 6, overflowWrap: "anywhere" }}>{MCP}</code>
          <button type="button" className="btn btn-ink" onClick={() => { copy(MCP, "addr"); trackStep("mcp_copy", "address"); }}>{copied === "addr" ? t("Copied", "Copiada") : t("Copy", "Copiar")}</button>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
        {CARDS.map((c) => (
          <a key={c.key} href={c.href} target={c.oneClick ? undefined : "_blank"} rel="noopener" className="linkrow"
            style={{ flexDirection: "column", alignItems: "flex-start", justifyContent: "flex-start", padding: 16, gap: 6, minHeight: 0 }}
            onClick={() => { if (c.copy) copy(c.copy, c.key); trackStep("mcp_add", c.key); }}>
            <span style={{ fontWeight: 700, fontSize: 16 }}>{c.oneClick ? t(`Add to ${c.name}`, `Agregar a ${c.name}`) : t(`Open ${c.name}`, `Abrir ${c.name}`)} <span aria-hidden="true" style={{ color: "var(--blue)" }}>→</span></span>
            <span className="small" style={{ margin: 0, fontWeight: 400 }}>{copied === c.key ? t("Address copied. Paste it in the next screen.", "Dirección copiada. Péguela en la siguiente pantalla.") : c.steps[lang]}</span>
          </a>
        ))}
      </div>
      <p className="small" style={{ margin: 0 }}>{t("Then ask: “Make me an ad plan for my business.” The plan and sample ads are free.", "Luego pida: “Hazme un plan de anuncios para mi negocio.” El plan y los anuncios de muestra son gratis.")}</p>
    </section>
  );
}
