import { NextResponse } from "next/server";
import { isUuid, rest } from "@/lib/server";
import { allLinks, demoChannel, ensureSubjectChannel, inviteExternal, postWin, setupWorkspace, slackOn } from "@/lib/slack";

export const maxDuration = 120;

// Staff only: the back office's Slack controls.
export async function POST(req: Request) {
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
  if (!jwt) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  try {
    const staff = await rest("rpc/am_i_staff", { method: "POST", body: "{}", jwt });
    if (!staff.ok || (await staff.json()) !== true) return NextResponse.json({ error: "Staff only." }, { status: 403 });
    const b = (await req.json().catch(() => ({}))) as { action?: string; subject?: string; text?: string; email?: string };
    if (!slackOn()) return NextResponse.json({ on: false, links: [], lines: ["Slack is not connected yet: add SLACK_BOT_TOKEN in Vercel and redeploy."] });
    const need = () => (b.subject && isUuid(b.subject) ? b.subject : null);
    let lines: string[] = [];
    if (b.action === "setup") lines = await setupWorkspace();
    else if (b.action === "demo") lines = await demoChannel();
    else if (b.action === "create") {
      const id = need(); if (!id) return NextResponse.json({ error: "Unknown account." }, { status: 400 });
      const link = await ensureSubjectChannel(id);
      lines = [link ? `#${link.channel_name} is ready.` : "Could not create the channel. A client needs to have paid first."];
    } else if (b.action === "invite") {
      const id = need(); if (!id) return NextResponse.json({ error: "Unknown account." }, { status: 400 });
      const email = typeof b.email === "string" && /^\S+@\S+\.\S+$/.test(b.email.trim()) ? b.email.trim() : undefined;
      const out = await inviteExternal(id, email);
      lines = [out.ok ? `Invitation to #${out.channel} sent${email ? " to " + email : ""}. They join from the email Slack sends them.` : `Slack did not send the invitation (${out.error}).`];
    } else if (b.action === "win") {
      const id = need(); if (!id || !b.text?.trim()) return NextResponse.json({ error: "Write the win first." }, { status: 400 });
      const out = await postWin(id, b.text);
      lines = [out.ok ? `Posted in ${out.where.join(", ")}.` : "Could not post the win."];
    }
    return NextResponse.json({ on: true, links: await allLinks(), lines });
  } catch (err) {
    console.error("admin slack failed", err);
    return NextResponse.json({ error: "Slack did not answer. Nothing was lost; try again." }, { status: 500 });
  }
}
