import { NextResponse } from "next/server";
import { session } from "@/lib/partner";
import { rest, secretRpc } from "@/lib/server";
import { LEVELS, RUBRIC, personaById, scenarioById, type Level } from "@/lib/practice";
import { CARTESIA_VERSION, SAMPLE_RATE, TTS_MODEL, VOICES, agentToken, callAgent, cartesiaKey, coachVariables, ownerVariables } from "@/lib/practiceAgents";
import { MIN_BUDGET } from "@/lib/site";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Sales call practice for approved Authorized Sales Partners and the active reps on their teams, and for DSP Connect
 * staff signed in to the back office (to try it and coach). Nobody else. Staff runs are scored but never saved.
 *
 *   tts   { text, voice }                                        → audio/mpeg (model answers read aloud)
 *   call  { mode: "owner", scenario, persona, level }             → { agent, token, rate } to open a role play
 *         { mode: "coach", scenario, persona, level, turns }        the same, for the coach that scores it
 *   save  { scenario, persona, level, turns, parts, feedback }    → { id, score, parts, feedback }
 *   list  {}                                                      → { rows } a partner's and their team's, or a rep's own
 */
const MAX_TURNS = 30;
type Turn = { role: "seller" | "owner"; text: string };
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
const clean = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);

// Best-effort limit per session: each call creates two Cartesia agents and runs a voice model.
const PER_HOUR = 30;
const used = new Map<string, number[]>();

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try { body = (await req.json()) as Record<string, unknown>; } catch { return fail("Bad request."); }
  const action = String(body.action ?? "");

  const s = await session();
  const partner = /^[0-9a-f]{64}$/.test(s) && (await secretRpc<boolean>("practice_allowed", { p_session: s }).catch(() => false));
  let staff = false;
  if (!partner) {
    const jwt = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
    if (jwt) {
      const r = await rest("rpc/am_i_staff", { method: "POST", body: "{}", jwt }).catch(() => null);
      staff = !!r && r.ok && (await r.json()) === true;
    }
  }
  if (!partner && !staff) return fail("Practice is for approved Sales Partners and their teams.", 403);
  const who = partner ? s : `staff:${(req.headers.get("authorization") || "").slice(-24)}`;

  try {
    if (action === "list") {
      const rows = partner ? await secretRpc<unknown[]>("practice_list", { p_session: s }).catch(() => []) : [];
      return NextResponse.json({ rows });
    }

    if (action === "tts") {
      const key = cartesiaKey();
      if (!key) return fail("Voice isn't switched on yet.", 503);
      const voice = VOICES[String(body.voice ?? "valerie") as keyof typeof VOICES] ?? VOICES.valerie;
      const text = clean(body.text, 900).replace(/\bDSP\b/g, "D-S-P");
      if (!text) return fail("Nothing to say.");
      const r = await fetch("https://api.cartesia.ai/tts/bytes", {
        method: "POST", signal: AbortSignal.timeout(30000),
        headers: { "X-API-Key": key, Authorization: `Bearer ${key}`, "Cartesia-Version": CARTESIA_VERSION, "Content-Type": "application/json" },
        body: JSON.stringify({ model_id: TTS_MODEL, transcript: text, voice: { mode: "id", id: voice }, language: "en", output_format: { container: "mp3", sample_rate: 44100, bit_rate: 128000 } }),
      });
      if (!r.ok) { console.error("practice: tts", r.status, (await r.text()).slice(0, 200)); return fail("The voice didn't load. Try again.", 502); }
      return new Response(r.body, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
    }

    const scenario = scenarioById(String(body.scenario ?? ""));
    const persona = personaById(String(body.persona ?? ""));
    const level = (Object.keys(LEVELS) as Level[]).find((l) => l === body.level) ?? "normal";
    const turns = (Array.isArray(body.turns) ? body.turns : []).slice(0, MAX_TURNS)
      .map((t: { role?: string; text?: string }) => ({ role: t.role === "owner" ? "owner" : "seller", text: clean(t.text, 1200) }) as Turn)
      .filter((t: Turn) => t.text);
    if (!scenario || !persona) return fail("Choose an objection and a business owner.");

    if (action === "call") {
      if (!cartesiaKey()) return fail("Voice practice isn't switched on yet. Check back soon.", 503);
      const now = Date.now();
      const mine = (used.get(who) || []).filter((t) => now - t < 3_600_000);
      if (mine.length >= PER_HOUR) return fail("You've practiced a lot this hour. Take a short break and try again.", 429);
      used.set(who, [...mine, now]);
      if (body.mode === "coach") {
        if (!turns.some((t) => t.role === "seller")) return fail("Say something in the role play first.");
        const transcript = turns.map((t) => `${t.role === "seller" ? "PARTNER" : persona.owner.toUpperCase()}: ${t.text}`).join("\n");
        const voice = persona.voice === "steve" ? "valerie" : "steve"; // the coach never sounds like the owner
        const [agent, token] = await Promise.all([callAgent("coach", voice, coachVariables(scenario.id, persona.id, level, transcript)), agentToken()]);
        return NextResponse.json({ agent, token, rate: SAMPLE_RATE });
      }
      const [agent, token] = await Promise.all([callAgent("owner", persona.voice, ownerVariables(scenario.id, persona.id, level, MIN_BUDGET)), agentToken()]);
      return NextResponse.json({ agent, token, rate: SAMPLE_RATE });
    }

    if (action === "save") {
      if (!turns.some((t) => t.role === "seller")) return fail("Nothing to score yet.");
      const raw = (body.parts ?? {}) as Record<string, unknown>;
      const parts: Record<string, number> = Object.fromEntries(RUBRIC.map((r) => [r.id, Math.max(0, Math.min(r.points, Math.round(Number(raw[r.id] ?? 0)) || 0))]));
      // The rules score is decided here, not by the coach's judgment: a rule counts as broken only when the coach
      // quotes words the partner really said. No real quote means full marks; a real one caps the score at 5.
      const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9$ ]+/g, " ").replace(/\s+/g, " ").trim();
      const said = norm(turns.filter((t) => t.role === "seller").map((t) => t.text).join(" "));
      const quote = norm(clean(raw.broken, 400));
      const broken = quote.length >= 8 && said.includes(quote);
      const rulesMax = RUBRIC.find((r) => r.id === "rules")!.points;
      parts.rules = broken ? Math.min(parts.rules, 5) : rulesMax;
      const score = Object.values(parts).reduce((a, b) => a + b, 0);
      const fb = (body.feedback ?? {}) as Record<string, unknown>;
      const list = (v: unknown) => (Array.isArray(v) ? v : []).slice(0, 3).map((x) => clean(x, 300)).filter(Boolean);
      // Models sometimes leave stray quote marks or tags at the end of a line.
      const tidy = (v: unknown, n: number) => {
        let x = clean(v, n).replace(/[>\\\s]+$/g, "");
        if ((x.match(/"/g) || []).length % 2) x = x.replace(/"$/, "").replace(/^"/, "");
        return x.trim();
      };
      const feedback = { worked: list(fb.worked).map((x) => tidy(x, 300)), missed: list(fb.missed).map((x) => tidy(x, 300)), better: tidy(fb.better, 900), summary: tidy(fb.summary, 300) };
      let id: string | null = null;
      if (partner) try {
        id = await secretRpc<string>("practice_save", {
          p_session: s, p_scenario: scenario.id, p_persona: persona.id, p_level: level,
          p_score: score, p_parts: parts, p_feedback: feedback, p_turns: turns,
        });
      } catch (e) { console.error("practice: save failed", e); }
      return NextResponse.json({ id, saved: !!id, score, parts, feedback, broken: broken ? clean(raw.broken, 400) : "" });
    }

    return fail("Unknown action.");
  } catch (e) {
    console.error("practice failed", e);
    return fail("Something went wrong. Try again in a moment.", 500);
  }
}
