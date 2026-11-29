import { NextResponse } from "next/server";
import { notifyTeam } from "@/lib/email";
import { syncPerson } from "@/lib/intercom";
import { applyPlanEdit, planSummary, type Plan, type PlanEdit } from "@/lib/plan";
import { bodyLang } from "@/lib/reqLang";
import { isUuid, secretRpc } from "@/lib/server";
import { siteOrigin } from "@/lib/site";

export const maxDuration = 120;

type Status = { email: string; business: string | null; name: string | null; live_at: string | null; intake_at: string | null; strategy_id: string | null; plan: Plan | null };

// A paying client changes the ad plan they made, from their private setup page, any time before launch.
// The team is emailed the before and after, and loads the change into the campaign.
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const lang = bodyLang(b); const es = lang === "es";
  const lead = typeof b.lead === "string" ? b.lead.trim() : "";
  const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });
  if (!isUuid(lead)) return bad(es ? "Este enlace no es válido. Use el enlace de su correo de pago." : "This link is not valid. Please use the link in your payment email.");
  try {
    const st = await secretRpc<Status | null>("client_status", { p_lead: lead });
    if (!st?.plan || !st.strategy_id) return bad(es ? "No encontramos un plan de anuncios para esta cuenta." : "We could not find an ad plan for this account.", 404);
    if (st.live_at) return bad(es ? "Sus anuncios ya están activos. Para cambiar algo, responda a cualquiera de nuestros correos o use el chat." : "Your ads are already live. To change something, reply to any of our emails or use the chat.", 409);
    const next = applyPlanEdit(st.plan, b as PlanEdit, lang);
    if (!next) return bad(es ? "Elija al menos un canal y dele una parte del presupuesto." : "Choose at least one channel and give it a share of the budget.");
    const ok = await secretRpc<boolean>("client_plan_update", { p_lead: lead, p_plan: next });
    if (!ok) return bad(es ? "No pudimos guardar el cambio. Inténtelo de nuevo o responda a nuestro correo." : "We could not save that change. Please try again, or reply to our email.", 500);
    await Promise.all([
      notifyTeam("plan_edit", {
        Business: st.business, email: st.email, Before: planSummary(st.plan), After: planSummary(next),
        Where: next.targeting.locations.join(", "), Ages: next.targeting.ages, "Counts as a result": next.tracking.action, "Their note": next.clientNote || "",
        Status: st.intake_at ? "They had already confirmed their plan: update the campaign you are building." : "Not confirmed yet: they still need to send the answers on their setup page.",
        ad_plan: `${siteOrigin()}/planner?plan=${st.strategy_id}`,
      }),
      syncPerson({ email: st.email, name: st.name, role: "client", extra: { ad_plan_summary: planSummary(next) } }),
    ]).catch((err) => console.error("plan edit follow-up failed", err));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("plan edit failed", err);
    return bad(es ? "No pudimos guardar el cambio. Inténtelo de nuevo o responda a nuestro correo." : "We could not save that change. Please try again, or reply to our email.", 500);
  }
}
