import { NextResponse } from "next/server";
import { isUuid, secretRpc } from "@/lib/server";
import { checkTag } from "@/lib/scan";
import { guideFor } from "@/lib/tagGuide";
import { internal, linkOf, post, slackOn } from "@/lib/slack";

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
    if (first && slackOn()) {
      // Tell the team once, and say it in the client's own channel so they hear it from us.
      const team = await internal("setup");
      if (team) await post(team, `Tracking tag seen: ${row.business || row.email}`, `Sol found the tag on ${row.website}${c.where === "tag_manager" ? " (through their Google Tag Manager)" : ""}. Check it is counting in the ad platform, then tick “Tracking placed” in the back office.`).catch(() => null);
      const mine = await linkOf(lead);
      if (mine) await post(mine.channel_id, "", row.lang === "es" ? ":white_check_mark: Ya vemos su etiqueta de seguimiento en su sitio web. No necesita hacer nada más con ella; nuestro equipo confirma que está contando." : ":white_check_mark: We can see your tracking tag on your website. There is nothing more for you to do with it; our team is confirming that it counts.").catch(() => null);
    }
    return NextResponse.json({ ...base, seen: base.seen || c.found, reachable: c.reachable, platform: c.platform || row.platform, guide: guideFor(c.platform || row.platform, c.tagManager), found: c.found || !!row.found_at, where: c.where });
  } catch (err) {
    console.error("client tag failed", err);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
