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
    const b = (await req.json().catch(() => ({}))) as { action?: string; subject?: string; text?: string; email?: string; name?: string; business?: string; key?: string };
    if (!slackOn()) return NextResponse.json({ on: false, links: [], lines: ["Slack is not connected yet: add SLACK_BOT_TOKEN in Vercel and redeploy."] });
    const need = () => (b.subject && isUuid(b.subject) ? b.subject : null);
    // Only approved Sales Partners and approved agencies may have a channel (paying clients are checked in lib/slack).
    const approved = async (id: string): Promise<boolean> => {
      const p = await rest(`partners?id=eq.${id}&select=status`, { jwt }).then((r) => (r.ok ? r.json() : [])).catch(() => []);
      if (p[0]) return ["invited", "admitted", "active"].includes(p[0].status);
      const l = await rest(`leads?id=eq.${id}&select=kind,agency_approved_at`, { jwt }).then((r) => (r.ok ? r.json() : [])).catch(() => []);
      return !!l[0] && l[0].kind === "agency" && !!l[0].agency_approved_at;
    };
    let lines: string[] = [];
    if (b.action === "setup") lines = await setupWorkspace();
    else if (b.action === "demo") lines = await demoChannel();
    else if (b.action === "create") {
      const id = need(); if (!id) return NextResponse.json({ error: "Unknown account." }, { status: 400 });
      const link = await ensureSubjectChannel(id, { approved: await approved(id) });
      lines = [link ? `#${link.channel_name} is ready.` : "No channel was created. Only paying clients, approved Sales Partners and approved agencies get one."];
    } else if (b.action === "invite") {
      const id = need(); if (!id) return NextResponse.json({ error: "Unknown account." }, { status: 400 });
      const email = typeof b.email === "string" && /^\S+@\S+\.\S+$/.test(b.email.trim()) ? b.email.trim() : undefined;
      const out = await inviteExternal(id, email, { approved: await approved(id) });
      lines = [out.ok ? `Invitation to #${out.channel} sent${email ? " to " + email : ""}. They join from the email Slack sends them.` : `Slack did not send the invitation (${out.error}).`];
    } else if (b.action === "add_agency") {
      // An agency PartnerStack has approved, added by hand with its PartnerStack partner key, so its clients' updates reach it.
      const email = (b.email || "").trim().toLowerCase(), key = (b.key || "").trim().slice(0, 80), business = (b.business || "").trim().slice(0, 160), name = (b.name || "").trim().slice(0, 120);
      if (!/^\S+@\S+\.\S+$/.test(email) || !business) return NextResponse.json({ error: "Enter the agency's name and email." }, { status: 400 });
      const r = await rest("leads", { method: "POST", jwt, headers: { Prefer: "return=representation" }, body: JSON.stringify({ kind: "agency", email, name: name || null, business, agency_key: key || null, agency_approved_at: new Date().toISOString(), source: "back office: approved agency" }) });
      if (!r.ok) console.error("add agency failed", r.status, await r.text());
      lines = [r.ok ? `${business} added as an approved agency${key ? ` with partner key ${key}` : " (no partner key yet: its clients' updates are held until you add one)"}. Reload to see it in the list.` : "Could not add the agency."];
    } else if (b.action === "approve_agency") {
      const id = need(); if (!id) return NextResponse.json({ error: "Unknown account." }, { status: 400 });
      const key = (b.key || "").trim().slice(0, 80);
      const r = await rest(`leads?id=eq.${id}&kind=eq.agency`, { method: "PATCH", jwt, headers: { Prefer: "return=representation" }, body: JSON.stringify({ agency_approved_at: new Date().toISOString(), ...(key ? { agency_key: key } : {}) }) });
      const rows = r.ok ? await r.json() : [];
      lines = [rows.length ? "Marked as an approved agency. You can create their channel now." : "Could not mark this agency as approved."];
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
