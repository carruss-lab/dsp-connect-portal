import { NextResponse } from "next/server";
import { isUuid, secretRpc } from "@/lib/server";
import { checkTag } from "@/lib/scan";
import { guideFor } from "@/lib/tagGuide";
import { internal, post, slackOn } from "@/lib/slack";
import { runNotices } from "@/lib/notices";

export const maxDuration = 60;

type Row = { email: string; business: string | null; lang: string | null; website: string | null; snippet: string | null; platform: string | null; checked_at: string | null; found_at: string | null; step_tracking_at: string | null; live_at: string | null };

// Sol's tag install guide, for a paying client's setup page. Reads the client's public website (never a login),
// says which builder it uses, hands back their tag, and reports whether the tag is on the site yet.
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const lead = typeof b.lead === "string" ? b.lead.trim() : "";
  if (!isUuid(lead)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  try {
    const row = await secretRpc<Row | null>("client_tag_get", { p_lead: lead });
    if (!row) return NextResponse.json({ error: "not_found" }, { status: 404 });
    const snippet = (row.snippet || "").trim() || null;
    const base = { website: row.website, snippet, hasTag: !!snippet, placed: !!row.step_tracking_at, seen: !!row.found_at };
    if (!row.website) return NextResponse.json({ ...base, reachable: false, platform: row.platform, guide: guideFor(row.platform, false), found: !!row.found_at, where: null });
    // A check is a real visit to their website: no more than one every 15 seconds per client.
    if (row.checked_at && Date.now() - Date.parse(row.checked_at) < 15_000 && b.fresh !== true)
      return NextResponse.json({ ...base, reachable: true, platform: row.platform, guide: guideFor(row.platform, false), found: !!row.found_at, where: null, recent: true });
    const c = await checkTag(row.website, snippet);
    const first = await secretRpc<boolean>("client_tag_checked", { p_lead: lead, p_platform: c.platform || "", p_found: c.found }).catch(() => false);
    if (first) {
      // The first time the tag is seen, "Tracking placed" is ticked (in the database call above). The client gets their
      // usual step email, which is also posted in their Slack channel, and the team is told so they can confirm it counts.
      await runNotices({ lead }).catch((err) => console.error("tag step notice failed", err));
      const team = slackOn() ? await internal("setup") : null;
      if (team) await post(team, `Tracking placed by Sol: ${row.business || row.email}`, `Sol found the tag on ${row.website}${c.where === "tag_manager" ? " (through their Google Tag Manager)" : ""} and ticked “Tracking placed”. Check it is counting in the ad platform; untick the step in the back office if it is not.`).catch(() => null);
    }
    return NextResponse.json({ ...base, seen: base.seen || c.found, reachable: c.reachable, platform: c.platform || row.platform, guide: guideFor(c.platform || row.platform, c.tagManager), found: c.found || !!row.found_at, where: c.where });
  } catch (err) {
    console.error("client tag failed", err);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
