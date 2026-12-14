import Image from "next/image";
import Link from "@/components/Link";
import { AskSol } from "@/components/Grow";
import { MIN_BUDGET, SETUP_DAYS } from "@/lib/site";
import { tr, type Lang } from "@/lib/i18n";

// The free path into DSP Connect (plan, demo, Sol) and Sol's own section, shared by the home, industry and
// comparison pages so the offer reads the same everywhere. Wording follows the Meet Sol announcement:
// only what Sol does today. No promised results.

type Where = "home" | "industry" | "compare";

/** Plan, demo, Sol: the three things anyone can try before paying or talking to us. */
export function FreePath({ lang, where, industry, who, whoEs, bare }: { lang: Lang; where: Where; industry?: string; who?: string; whoEs?: string; bare?: boolean }) {
  const t = tr(lang);
  // No empty "?industry=" on the comparison pages: it made a duplicate of the home page for search engines.
  const demo = where !== "home" && industry ? `/?industry=${encodeURIComponent(industry)}#market` : "/#market";
  const plan = industry ? `/planner?industry=${encodeURIComponent(industry)}#top` : "/planner#top";
  const title = where === "compare" ? t("Try DSP Connect before you decide.", "Pruebe DSP Connect antes de decidir.") : t("Try all of it before you talk to anyone.", "Pruébelo todo antes de hablar con nadie.");
  const sub = where === "compare"
    ? t("You don't have to take this page's word for it. Run your own business through it.", "No tiene que creerle a esta página. Pruébelo con su propio negocio.")
    : t("Big platforms start with a sales call. We start with your campaign.", "Las grandes plataformas empiezan con una llamada de ventas. Nosotros empezamos con su campaña.");
  const q = who
    ? { en: `Is streaming TV and online advertising a good fit for my ${who}?`, es: `¿La publicidad en TV por streaming y en internet le conviene a mi ${whoEs || who}?` }
    : { en: "What would advertising cost for my business?", es: "¿Cuánto me costaría anunciar mi negocio?" };
  return (
    <section className={bare ? "" : "section"} aria-labelledby={`path-${where}`} style={{ padding: bare ? 0 : "64px 0" }}>
      <div className={bare ? "stack g32" : "wrap stack g32"}>
        <div className="stack g12" style={{ maxWidth: 680 }}>
          <h2 id={`path-${where}`} className="h2">{title}</h2>
          <p className="p" style={{ fontSize: 16 }}>{sub}</p>
        </div>
        <div className="grid cols-3" style={{ gap: 32 }}>
          <div className="path-card">
            <div className="num">01</div>
            <h3 className="h3">{t("Your ad plan, free", "Su plan de anuncios, gratis")}</h3>
            <p className="p" style={{ fontSize: 14 }}>{t(
              "Enter your website. In about 30 seconds you get the channels, the budget split in dollars, who to reach and how results are counted. Sample banners and a 15-second commercial in your brand follow a few minutes later.",
              "Escriba su sitio web. En unos 30 segundos recibe los canales, el reparto del presupuesto en dólares, a quién llegar y cómo se cuentan los resultados. Unos minutos después llegan banners de muestra y un comercial de 15 segundos con su marca.")}</p>
            <Link className="go" href={plan}>{t("Get your free ad plan →", "Obtenga su plan gratis →")}</Link>
          </div>
          <div className="path-card">
            <div className="num">02</div>
            <h3 className="h3">{t("The account itself", "La cuenta misma")}</h3>
            <p className="p" style={{ fontSize: 14 }}>{t(
              "Open a demo account set up for your industry and area. Build the campaign from your plan and click through every screen you would use. No card.",
              "Abra una cuenta de demostración configurada para su industria y su zona. Arme la campaña a partir de su plan y recorra cada pantalla que usaría. Sin tarjeta.")}</p>
            <Link className="go" href={demo}>{t("Open the demo →", "Abrir la demo →")}</Link>
          </div>
          <div className="path-card">
            <div className="num">03</div>
            <h3 className="h3">{t("Sol, at any hour", "Sol, a cualquier hora")}</h3>
            <p className="p" style={{ fontSize: 14 }}>{t(
              "Ask what it costs, whether it fits your business, or what any line in your plan means. Sol, our AI advertising assistant, answers in seconds, day or night, in English or Spanish.",
              "Pregunte cuánto cuesta, si le conviene a su negocio o qué significa cualquier línea de su plan. Sol, nuestro asistente de publicidad con IA, responde en segundos, de día o de noche, en inglés o en español.")}</p>
            <span className="go"><AskSol q={q} where={`path-${where}`} label={t("Ask Sol a question →", "Hágale una pregunta a Sol →")} /></span>
          </div>
        </div>
        <div className="card" style={{ background: "var(--ground)", border: 0, display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center", justifyContent: "space-between" }}>
          <p className="p" style={{ margin: 0, flex: "1 1 360px" }}>
            <b style={{ color: "var(--ink)" }}>{t("Ready when you are.", "Listo cuando usted lo esté.")}</b>{" "}
            {t(`Open your account online from a $${MIN_BUDGET} ad budget. We set it up, and you are live within ${SETUP_DAYS} days.`,
              `Abra su cuenta en línea desde un presupuesto de $${MIN_BUDGET}. Nosotros la configuramos y usted está activo en ${SETUP_DAYS} días.`)}
          </p>
          <Link className="btn btn-line" href={industry ? `/open-account?industry=${encodeURIComponent(industry)}` : "/open-account"}>{t("Open your account", "Abra su cuenta")}</Link>
        </div>
      </div>
    </section>
  );
}

/** Sol, positioned as what it is: one assistant for the whole campaign, not a help widget. */
export function SolSection({ lang, where, compact }: { lang: Lang; where: Where; compact?: boolean }) {
  const t = tr(lang);
  const COLS: [string, string][] = [
    [t("Before you pay", "Antes de pagar"), t(
      "What it costs, how it works and whether it fits your business. Sol walks you through your free plan line by line, and through the demo account.",
      "Cuánto cuesta, cómo funciona y si le conviene a su negocio. Sol le explica su plan gratis línea por línea, y la cuenta de demostración.")],
    [t("During setup", "Durante la configuración"), t(
      "Only the next step, never the whole list. Sol guides you through adding your tracking tag one small step at a time, checks your website and ticks it off. It never asks for your password.",
      "Solo el siguiente paso, nunca la lista completa. Sol le guía para agregar su etiqueta de seguimiento un paso pequeño a la vez, revisa su sitio web y lo marca como hecho. Nunca le pide su contraseña.")],
    [t("Once you are live", "Con sus anuncios activos"), t(
      "Want new wording, a new offer or an answer about your campaign? Tell Sol. It takes changes to our team, and nothing new runs until you approve it.",
      "¿Quiere un texto nuevo, una oferta nueva o una respuesta sobre su campaña? Dígaselo a Sol. Lleva los cambios a nuestro equipo, y nada nuevo sale hasta que usted lo apruebe.")],
  ];
  return (
    <section className={`section${compact ? "" : " band"}`} aria-labelledby={`sol-${where}`} style={{ padding: compact ? "56px 0" : "72px 0" }}>
      <div className="wrap stack g32">
        <div className="stack g12" style={{ maxWidth: 720 }}>
          <div className="eyebrow sol-mark"><Image src="/sol.png" alt="" width={24} height={24} />{t("Sol · AI advertising assistant", "Sol · asistente de publicidad con IA")}</div>
          <h2 id={`sol-${where}`} className="h2">{t("Sol takes you from first question to live campaign.", "Sol le acompaña desde la primera pregunta hasta su campaña activa.")}</h2>
          <p className="p" style={{ fontSize: 16 }}>{t(
            "Sol works in the website chat, by email and in your private Slack channel, 24 hours a day. It knows where your setup stands, so it tells you what matters now, not everything at once.",
            "Sol trabaja en el chat del sitio web, por correo y en su canal privado de Slack, las 24 horas. Sabe cómo va su configuración, así que le dice lo que importa ahora, no todo a la vez.")}</p>
        </div>
        <div className="grid cols-3" style={{ gap: 32 }}>
          {COLS.map(([h, d]) => <div className="step stack g8" key={h}><h3 className="h3">{h}</h3><p className="p" style={{ fontSize: 14 }}>{d}</p></div>)}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center" }}>
          <AskSol look="btn" where={`sol-${where}`} q={{ en: "Where would I start with my business?", es: "¿Por dónde empezaría con mi negocio?" }} label={t("Ask Sol a question", "Hágale una pregunta a Sol")} />
          <p className="small" style={{ margin: 0, flex: "1 1 320px" }}>{t(
            "Sol never promises results or tells you to spend more. When something needs a person, it hands you to our team with the details, so you never repeat yourself.",
            "Sol nunca promete resultados ni le dice que gaste más. Cuando algo necesita a una persona, le pasa a nuestro equipo con los detalles, para que no tenga que repetir nada.")}{" "}
            <Link href="/news/meet-sol">{t("Read the announcement", "Lea el anuncio")}</Link></p>
        </div>
      </div>
    </section>
  );
}
