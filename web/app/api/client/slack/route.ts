import { NextResponse } from "next/server";
import { bodyLang } from "@/lib/reqLang";
import { isUuid } from "@/lib/server";
import { inviteExternal, linkOf, slackOn } from "@/lib/slack";

export const maxDuration = 60;

// A paying client asks for their private Slack channel from their setup page. Slack emails them the invitation.
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const es = bodyLang(b) === "es";
  const lead = typeof b.lead === "string" ? b.lead.trim() : "";
  const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });
  if (!isUuid(lead) || !slackOn()) return bad(es ? "Esto no está disponible ahora. Use el chat de esta página." : "This is not available right now. Please use the chat on this page.");
  try {
    const have = await linkOf(lead);
    if (have?.invited_at && Date.now() - Date.parse(have.invited_at) < 10 * 60000) return NextResponse.json({ ok: true, again: true });
    const out = await inviteExternal(lead, undefined, { only: "client" });
    if (!out.ok) return bad(es ? "No pudimos enviar la invitación. Escríbanos por el chat y la enviamos nosotros." : "We could not send the invitation. Tell us in the chat and we will send it ourselves.", 500);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("client slack failed", err);
    return bad(es ? "No pudimos enviar la invitación. Escríbanos por el chat y la enviamos nosotros." : "We could not send the invitation. Tell us in the chat and we will send it ourselves.", 500);
  }
}
