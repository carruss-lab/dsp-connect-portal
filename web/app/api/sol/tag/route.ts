import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { agencyOf } from "@/lib/agencyClient";
import { secretRpc } from "@/lib/server";
import { siteOrigin } from "@/lib/site";
import { GUIDES } from "@/lib/tagGuide";
import { tagState } from "@/lib/tagService";

export const maxDuration = 60;

// Sol's connector: Intercom's AI agent calls this, with a secret, for the person it is talking to. It answers in
// plain fields Sol can read back: where their tracking tag stands, the install steps for their website builder,
// and (with check) whether the tag is on their site now. Only ever about the paying client with that email.
function allowed(req: Request) {
  const want = process.env.SOL_CONNECTOR_SECRET || "";
  const got = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (want.length < 24 || got.length !== want.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

// A fixed test address for checking the connection from Intercom. It is not a client and reads nothing from the
// database: it answers with the fictional example client, every field filled in, so the connector can be tested
// (and its fields mapped) before the first real client exists. The tag below is a harmless sample, not a real tag.
const TEST_EMAIL = "sol-test@getdspconnect.com";
function sample(check: boolean, lang: "en" | "es") {
  const g = GUIDES.WordPress;
  return {
    is_client: true, sample: true, status: "ready_to_install",
    say: "SAMPLE DATA for testing the connection, not a real client. Their tag is ready. First reassure them: nothing here can break their website, and it can be undone. Then give ONE step at a time from steps, wait for them to say it is done, and after the last step call this again with check true.",
    language: lang, business: "Saguaro Smile Studio (example)", website: "https://example.com", website_builder: "WordPress", guide_for: g.name[lang],
    tag_seen_on_website: check, website_could_be_opened: true,
    intro: g.intro[lang], undo: g.undo[lang], tag: '<script async src="https://example.com/sample-tag.js"></script>',
    steps: g.steps.map((st, i) => ({ number: i + 1, of: g.steps.length, title: st.title[lang], what_to_do: st.body[lang].replace(/with the button on this page/i, "from this conversation").replace(/con el botón de esta página/i, "desde esta conversación") })),
    if_someone_else_runs_their_website: "Offer to write a short message with the tag and these steps that they can forward to that person.",
    ...(check ? { checked_now: true, found_now: true, if_not_found: "Common and nothing is wrong: ask them to confirm they saved (and published, if their builder asks), wait a minute, then check again. After two failed checks, hand to the team." } : {}),
    setup_page: `${siteOrigin()}${lang === "es" ? "/es" : ""}/setup`,
  };
}

export async function POST(req: Request) {
  if (!allowed(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return NextResponse.json({ is_client: false, say: "No email was given, so nothing can be looked up. Ask the person to write from the email on their account." });
  if (email === TEST_EMAIL) return NextResponse.json(sample(b.check === true || b.check === "true", b.language === "es" ? "es" : "en"));
  try {
    const lead = await secretRpc<string | null>("client_by_email", { p_email: email });
    if (!lead || (await agencyOf(lead))) return NextResponse.json({ is_client: false, say: "This email has no paid account with us. Do not discuss tag installation; answer as for any other visitor." });
    const s = await tagState(lead, { fresh: b.check === true || b.check === "true" });
    if (!s) return NextResponse.json({ is_client: false, say: "This email has no paid account with us." });
    const lang = b.language === "es" || s.lang === "es" ? "es" : "en";
    const g = GUIDES[s.guide];
    const page = `${siteOrigin()}${lang === "es" ? "/es" : ""}/welcome?id=${lead}#tag`;
    const status = s.placed || s.found ? "installed" : !s.website ? "no_website_on_file" : !s.hasTag ? "tag_not_ready" : !g.selfServe ? "team_will_arrange" : "ready_to_install";
    const say: Record<typeof status, string> = {
      installed: "Their tracking tag is on their website and the Tracking placed step is done. Tell them there is nothing more to do.",
      no_website_on_file: "We do not have their website address. Ask them for it and tell them to add it on their setup page; do not give install steps yet.",
      tag_not_ready: "Their tag is still being prepared by our team. Tell them they will be told by email and in their Slack channel when it is ready. Do not give install steps yet.",
      team_will_arrange: "Their website builder has no safe place for a site-wide tag. Tell them they do not need to do anything and hand the conversation to the team.",
      ready_to_install: "Their tag is ready. First reassure them: nothing here can break their website, and it can be undone. Then give ONE step at a time from steps, wait for them to say it is done, and after the last step call this again with check true.",
    };
    return NextResponse.json({
      is_client: true, status, say: say[status], language: lang, business: s.business, website: s.website,
      website_builder: s.platform || "unknown", guide_for: g.name[lang], tag_seen_on_website: s.found || s.seen, website_could_be_opened: s.reachable,
      ...(status === "ready_to_install" ? {
        intro: g.intro[lang], undo: g.undo[lang], tag: s.snippet,
        steps: g.steps.map((st, i) => ({ number: i + 1, of: g.steps.length, title: st.title[lang], what_to_do: st.body[lang].replace(/with the button on this page/i, "from this conversation").replace(/con el botón de esta página/i, "desde esta conversación") })),
        if_someone_else_runs_their_website: "Offer to write a short message with the tag and these steps that they can forward to that person.",
      } : {}),
      ...(b.check ? { checked_now: true, found_now: s.found, if_not_found: s.reachable ? "Common and nothing is wrong: ask them to confirm they saved (and published, if their builder asks), wait a minute, then check again. After two failed checks, hand to the team." : "Their website could not be opened just now. Try again in a minute; if it keeps failing, hand to the team." } : {}),
      setup_page: page,
    });
  } catch (err) {
    console.error("sol tag failed", err);
    return NextResponse.json({ error: "failed", say: "The lookup failed. Apologise briefly and hand the conversation to the team." }, { status: 500 });
  }
}
