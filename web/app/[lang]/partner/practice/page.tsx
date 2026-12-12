import type { Metadata } from "next";
import Image from "next/image";
import NextLink from "next/link";
import Practice from "@/components/partner/Practice";
import StaffPractice from "@/components/partner/StaffPractice";
import { loadPortal } from "@/lib/partner";
import VideoEmbed from "@/components/VideoEmbed";
import { VIDEOS } from "@/lib/videos";
import { getLang } from "@/lib/lang";
import { localePath, tr } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  return { title: tr(await getLang())("Sales call practice", "Práctica de llamadas de venta"), robots: { index: false, follow: false } };
}
export const dynamic = "force-dynamic";

const OPEN = ["admitted", "active"];

// Sales call practice, inside the partner portal. Approved Sales Partners and the active reps on their teams, plus
// DSP Connect staff signed in to the back office (checked in the browser and again by the API on every call).
// Not linked from any public page, not in the sitemap, and never indexed.
export default async function PracticePage() {
  const lang = await getLang(); const t = tr(lang);
  const portal = await loadPortal();
  if (!portal) return (
    <main className="wrap narrow stack g24" style={{ padding: "40px 32px 80px", maxWidth: 920 }}>
      <NextLink href="/admin" className="small">← Back office</NextLink>
      <h1 className="h1" style={{ fontSize: "clamp(30px,4vw,42px)" }}>Sales call practice</h1>
      <StaffPractice signIn={localePath("/partner", lang)} />
    </main>
  );
  const allowed = portal.role === "owner" ? OPEN.includes(portal.partner.status) : OPEN.includes(portal.company.status);
  const name = portal.role === "owner" ? portal.partner.name : portal.member.name;
  return (
    <>
      <header className="header"><div className="wrap">
        <span className="brand"><Image src="/logo.png" alt="" width={30} height={30} />DSP Connect</span>
        <span className="small" style={{ flexGrow: 1 }}>{t("Sales Partner portal", "Portal del Socio de Ventas")}</span>
        <span className="small">{name}</span>
      </div></header>
      <main className="wrap narrow stack g24" style={{ padding: "40px 32px 80px", maxWidth: 920 }}>
        <a href={localePath("/partner", lang)} className="small">← {t("Back to your portal", "Volver a su portal")}</a>
        <div className="stack g12">
          <div className="eyebrow">{t("Training", "Capacitación")}</div>
          <h1 className="h1" style={{ fontSize: "clamp(30px,4vw,42px)" }}>{t("Sales call practice", "Práctica de llamadas de venta")}</h1>
          <p className="lead" style={{ maxWidth: 720 }}>{t(
            "Learn the objections business owners raise, hear a strong answer, then practice out loud with an owner who pushes back. A coach scores every role play out of 100 and coaches you on what to improve.",
            "Aprenda las objeciones que plantean los dueños de negocios, escuche una buena respuesta y practique en voz alta con un dueño que pone resistencia. Un coach califica cada práctica sobre 100 y lo orienta sobre qué mejorar.")}</p>
        </div>
        {allowed && (
          <details className="card stack g12">
            <summary style={{ cursor: "pointer", fontWeight: 600 }}>{t("Watch a real practice call first (3:41)", "Vea primero una práctica real (3:41, en inglés)")}</summary>
            <div style={{ marginTop: 12 }}><VideoEmbed id={VIDEOS.practice.id} title={VIDEOS.practice.title} poster={VIDEOS.practice.poster} /></div>
          </details>
        )}
        {allowed
          ? <Practice es={lang === "es"} />
          // Not approved yet: staff signed in to the back office in this browser still get in; anyone else is told when it opens.
          : <StaffPractice signIn={localePath("/partner", lang)} notYet={t(
              "Practice opens as soon as your partnership is approved, once your agreement is signed and Stripe has verified your payout account.",
              "La práctica se abre en cuanto se apruebe su asociación, cuando su acuerdo esté firmado y Stripe haya verificado su cuenta de pagos.")} />}
      </main>
    </>
  );
}
