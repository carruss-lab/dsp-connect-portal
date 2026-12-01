import { secretRpc } from "./server";
import { checkTag } from "./scan";
import { guideFor, type GuideKey } from "./tagGuide";
import { internal, post, slackOn } from "./slack";
import { runNotices } from "./notices";

// One place that knows where a paying client's tracking tag stands. Used by their setup page and by Sol
// (Intercom's AI agent, through the connector) so both always say the same thing.

type Row = { email: string; business: string | null; lang: string | null; website: string | null; snippet: string | null; platform: string | null; checked_at: string | null; found_at: string | null; step_tracking_at: string | null; live_at: string | null };
export type TagState = {
  email: string; business: string | null; lang: "en" | "es"; website: string | null; snippet: string | null; hasTag: boolean; placed: boolean; seen: boolean;
  reachable: boolean; platform: string | null; guide: GuideKey; found: boolean; where: "page" | "tag_manager" | null; recent?: boolean;
};

/**
 * Reads the client's public website (never a login), says which builder it uses and whether their tag is on it.
 * The first time the tag is seen, "Tracking placed" is ticked, the client gets their step email (also posted in
 * their Slack channel) and the team is told. `fresh` forces a new visit to their site; otherwise one every 15 seconds.
 */
export async function tagState(lead: string, opts: { fresh?: boolean } = {}): Promise<TagState | null> {
  const row = await secretRpc<Row | null>("client_tag_get", { p_lead: lead });
  if (!row) return null;
  const snippet = (row.snippet || "").trim() || null;
  const base = { email: row.email, business: row.business, lang: (row.lang === "es" ? "es" : "en") as "en" | "es", website: row.website, snippet, hasTag: !!snippet, placed: !!row.step_tracking_at, seen: !!row.found_at };
  if (!row.website) return { ...base, reachable: false, platform: row.platform, guide: guideFor(row.platform, false), found: !!row.found_at, where: null };
  if (row.checked_at && Date.now() - Date.parse(row.checked_at) < 15_000 && !opts.fresh)
    return { ...base, reachable: true, platform: row.platform, guide: guideFor(row.platform, false), found: !!row.found_at, where: null, recent: true };
  const c = await checkTag(row.website, snippet);
  const first = await secretRpc<boolean>("client_tag_checked", { p_lead: lead, p_platform: c.platform || "", p_found: c.found }).catch(() => false);
  if (first) {
    await runNotices({ lead }).catch((err) => console.error("tag step notice failed", err));
    const team = slackOn() ? await internal("setup") : null;
    if (team) await post(team, `Tracking placed by Sol: ${row.business || row.email}`, `Sol found the tag on ${row.website}${c.where === "tag_manager" ? " (through their Google Tag Manager)" : ""} and ticked “Tracking placed”. Check it is counting in the ad platform; untick the step in the back office if it is not.`).catch(() => null);
  }
  return { ...base, placed: base.placed || first, seen: base.seen || c.found, reachable: c.reachable, platform: c.platform || row.platform, guide: guideFor(c.platform || row.platform, c.tagManager), found: c.found || !!row.found_at, where: c.where };
}
