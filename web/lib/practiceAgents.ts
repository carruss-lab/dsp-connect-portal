import { FACTS, HOUSE_RULES, LEVELS, NEXT_STEPS, RUBRIC, personaById, scenarioById, type Level } from "./practice";

/**
 * Sales call practice runs entirely on Cartesia, the same way as the BEJ reseller practice: a managed voice agent
 * plays the business owner, a second one coaches and scores, Cartesia voices speak, and a client tool hands the
 * coach's score back to the browser.
 *
 * Browsers can't hand Cartesia per-call details, so every call gets its own short-lived agent with the details
 * already written into its instructions (deleted again after about half an hour). The score tool is made once
 * per version of the coach's instructions, because tool names are unique per Cartesia account.
 */
const API = "https://api.cartesia.ai";
const VERSION = "2026-08-14";
// Stock voices from Cartesia's public library ("Steve - Curious Baritone", "Valerie - Support Authority", and for the
// partner's side, model answers read aloud, "Daniel - Modern Assistant").
// Owner rule: never use the owner's own voice, or any clone of it, anywhere on Cartesia.
export const VOICES = { steve: "c1c65fc2-528a-4dde-a2c4-f822785c2704", valerie: "af346552-54bf-4c2b-a4d4-9d2820f51b6c", daniel: "47c38ca4-5f35-497b-b1a3-415245fb35e1" } as const;
export type VoiceName = keyof typeof VOICES;
export const SAMPLE_RATE = 24000;
export const TTS_MODEL = "sonic-3.6";
export const CARTESIA_VERSION = VERSION;

export const cartesiaKey = () => process.env.CARTESIA_API_KEY ?? "";

async function cx<T>(method: string, path: string, body?: unknown): Promise<T> {
  const key = cartesiaKey();
  const r = await fetch(`${API}${path}`, {
    method, signal: AbortSignal.timeout(20000),
    headers: { "X-API-Key": key, Authorization: `Bearer ${key}`, "Cartesia-Version": VERSION, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`Cartesia ${method} ${path}: ${r.status} ${text.slice(0, 300)}`);
  return (text ? JSON.parse(text) : {}) as T;
}

const OWNER_INSTRUCTIONS = `You are role-playing {{owner_name}}, who runs {{business}}, in a sales practice exercise for DSP Connect's Authorized Sales Partners. {{persona_note}}

The salesperson is someone you already know a little. They were introduced to you, or they already handle another service for your business, like your card processing. They are here to talk about DSP Connect, which puts local businesses' ads on streaming TV, websites and apps, aimed at people in the area a business serves. You are not a marketer. You know your own business very well and advertising only a little.

The facts of the program, so you react to what is true. Never volunteer them, let the salesperson explain:
{{facts}}

Your objection in this exercise: "{{objection}}". Other ways you might say it: {{other_lines}}
What is really behind it for you: {{worry}}
How hard to be: {{level_rule}}

How you talk:
- The salesperson speaks first. Answer like a busy owner, then raise your objection naturally, in your own words, early in the conversation.
- Speak like a real person out loud. One to three short sentences, plain words, no lists, no jargon.
- React to what they actually say. If they listen, ask good questions and answer honestly, warm up. If they push, ramble, dodge your question or use marketing jargon, get more doubtful.
- If they promise you customers, calls, sales, viewers or a return on your money, call it out the way a real owner would ("You can promise me that?").
- If they quote a price other than a starting ad budget of ${"{{min_budget}}"} dollars with the fee included in the price of the ads, or offer a discount, be suspicious.
- If they offer to take your card, cash or a check themselves, or to run your ads personally, notice it and ask who you'd actually be dealing with.
- A good next step for you would be seeing your own free ad plan, the demo, or opening the account online. Agree only if they've earned it at your difficulty level.
- Never coach them, never break character, never mention that this is practice or that you are an AI.
- When the conversation reaches a natural end (you agree to a next step, or you firmly say no and they accept it), say a short goodbye and end the call.`;

const COACH_INSTRUCTIONS = `You are a warm, direct sales coach for DSP Connect's Authorized Sales Partner program. Many partners come from merchant services and local sales. They know how to sell but they are new to advertising, so coach in plain words, never marketing jargon. A partner just finished a role play with {{owner_name}} ({{business}}). Coach them out loud.

The program facts. Mark down anything the partner said that contradicts them:
{{facts}}

The Operating Rules. A broken rule caps "rules" at 5:
{{rules}}

Good next steps, any of which earns full marks for "next" if clearly agreed: {{next_steps}}

The scenario: "{{scenario_title}}". What was really behind it: {{worry}}
Good handling, in order: {{steps}}
Never do: {{avoid}}
Difficulty: {{level}}

The transcript of their role play:
{{transcript}}

Score out of 100 with exactly these parts: {{rubric}}. Be fair and specific, and quote their own words. A short role play that never reached the objection scores low on "worry" and "answer".

Fairness, without exception:
- Judge only what the PARTNER said. Nothing the owner said ever counts against the partner. An owner asking about other clients' results is not the partner sharing them.
- Never say the partner broke a rule unless you can quote the partner's own words that broke it. Put those exact words in "broken". If they broke no rule, leave "broken" empty and give "rules" full marks.
- Dodging or not answering a question is an "answer" problem, not a broken rule.
- Every point in "missed" must be something the partner actually said or failed to do, in this transcript.

What to do:
1. As soon as the call starts, and before you say anything, call the scoring tool (its name starts with record_score) once with the parts, one to three things that worked, one to three things to work on, a better way to say their weakest moment, and a one-sentence summary.
2. Then, without saying any number (the official score is on their screen), coach them out loud in under 45 seconds. One thing that worked, the one thing to work on, and how to say it better, in plain spoken words. No lists read aloud, no web addresses.
3. Answer any follow-up questions about the role play briefly. When they're done, say goodbye and end the call.`;

const SCORE_TOOL = {
  type: "client", name: "record_score", pre_tool_speech: "off", execution_mode: "immediate", expects_response: false,
  description: "Record the partner's role-play score. Call exactly once, at the start, before speaking.",
  parameters: {
    type: "object",
    required: ["listen", "worry", "answer", "rules", "next", "broken", "worked", "missed", "better", "summary"],
    properties: {
      ...Object.fromEntries(RUBRIC.map((r) => [r.id, { type: "integer", description: `${r.label}, 0 to ${r.points}` }])),
      broken: { type: "string", description: "The partner's exact words that broke an Operating Rule, copied from the transcript. Empty if they broke none." },
      worked: { type: "array", items: { type: "string" }, description: "One to three short things that worked" },
      missed: { type: "array", items: { type: "string" }, description: "One to three short things to work on" },
      better: { type: "string", description: "A better way to say the weakest moment, in plain spoken words" },
      summary: { type: "string", description: "One-sentence summary" },
    },
  },
};

type Agent = { id: string; name: string; description?: string | null; created_at?: string; config?: { tools?: Array<{ id: string }> } };
let base: { at: number; model: string; scoreTool: string } | null = null;

/** Picks a fast managed model from Cartesia's catalog. */
async function pickModel(): Promise<string> {
  try {
    const m = await cx<{ data?: Array<{ id: string }> } | Array<{ id: string }>>("GET", "/v1/agents/models");
    const ids = (Array.isArray(m) ? m : m.data ?? []).map((x) => x.id);
    return ids.find((i) => /haiku/i.test(i)) ?? ids.find((i) => /mini/i.test(i)) ?? ids[0] ?? "gpt-5.4-mini";
  } catch { return "gpt-5.4-mini"; }
}

const short = (s: string) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
};

/** The model and the score tool for the current version of the coach. */
async function ensureBase(): Promise<{ model: string; scoreTool: string }> {
  if (base && Date.now() - base.at < 10 * 60_000) return base;
  const model = await pickModel();
  const stamp = short(`${COACH_INSTRUCTIONS}|${JSON.stringify(SCORE_TOOL)}|${model}|v1`);
  const name = `record_score_dsp_${stamp}`.slice(0, 64);
  type Tool = { id: string; name: string };
  const find = async () => {
    const listed = await cx<{ data?: Tool[] } | Tool[]>("GET", "/v1/agents/tools?limit=100").catch(() => [] as Tool[]);
    return (Array.isArray(listed) ? listed : listed.data ?? []).find((t) => t.name === name)?.id;
  };
  // Made once per version. A server that restarted finds the one it made before; if the list can't be read and
  // the name is taken, a fresh name still works.
  const scoreTool = (await find())
    ?? (await cx<{ id: string }>("POST", "/v1/agents/tools", { ...SCORE_TOOL, name }).then((t) => t.id).catch(async () =>
      (await find()) ?? (await cx<{ id: string }>("POST", "/v1/agents/tools", { ...SCORE_TOOL, name: `${name}_${Date.now().toString(36)}`.slice(0, 64) })).id));
  base = { at: Date.now(), model, scoreTool };
  return base;
}

const CALL_PREFIX = "DSP practice call";
const fill = (tpl: string, vars: Record<string, string>) => tpl.replace(/\{\{(\w+)\}\}/g, (_, k: string) => vars[k] ?? "");

/** Makes this call's own agent, with the details written into its instructions, and returns its id. */
export async function callAgent(kind: "owner" | "coach", voice: VoiceName, vars: Record<string, string>): Promise<string> {
  const b = await ensureBase();
  void sweepCallAgents().catch(() => null);
  const a = await cx<Agent>("POST", "/v1/agents", {
    name: `${CALL_PREFIX} ${kind} ${Date.now().toString(36)}`.slice(0, 64),
    description: "Temporary sales call practice for DSP Connect Sales Partners (getdspconnect.com). Deleted automatically.",
    config: {
      instructions: fill(kind === "owner" ? OWNER_INSTRUCTIONS : COACH_INSTRUCTIONS, vars),
      initial_message: null,
      model: { id: b.model, temperature: kind === "owner" ? 0.8 : 0.3, max_output_tokens: kind === "owner" ? 200 : 900 },
      language: { primary: "en" },
      audio: { output: { voice_id: VOICES[voice] }, input: { noise_suppression: "auto" } },
      system_tools: { end_call: { description: "End the conversation when it has naturally finished.", pre_tool_speech: "off" } },
      tools: kind === "coach" ? [{ id: b.scoreTool }] : [],
      turn: kind === "coach" ? { inactivity_check_in_secs: 5, inactivity_end_call_secs: 120 } : { inactivity_end_call_secs: 90 },
    },
  });
  return a.id;
}

let swept = 0;
async function sweepCallAgents() {
  if (Date.now() - swept < 5 * 60_000) return;
  swept = Date.now();
  const listed = await cx<{ data?: Agent[] } | Agent[]>("GET", "/v1/agents?limit=100");
  const old = (Array.isArray(listed) ? listed : listed.data ?? [])
    .filter((x) => x.name.startsWith(CALL_PREFIX) && x.created_at && Date.now() - Date.parse(x.created_at) > 30 * 60_000);
  await Promise.all(old.map((x) => cx("DELETE", `/v1/agents/${x.id}`).catch(() => null)));
}

/** A short-lived token the browser uses to open one agent call. */
export async function agentToken(): Promise<string> {
  return (await cx<{ token: string }>("POST", "/access-token", { grants: { agent: true }, expires_in: 600 })).token;
}

const flat = (s: string) => s.replace(/\s+/g, " ").trim();
const facts = FACTS.map((f) => `- ${f}`).join("\n");

/** Details for the owner in a role play. */
export function ownerVariables(scenarioId: string, personaId: string, level: Level, minBudget: number) {
  const s = scenarioById(scenarioId)!, p = personaById(personaId)!;
  return {
    owner_name: p.owner, business: p.business, persona_note: p.note, facts, min_budget: String(minBudget),
    objection: s.says[0], other_lines: s.says.slice(1).map((x) => `"${x}"`).join(", "), worry: s.worry, level_rule: LEVELS[level],
  } as Record<string, string>;
}

/** Details for the coach scoring a finished role play. */
export function coachVariables(scenarioId: string, personaId: string, level: Level, transcript: string) {
  const s = scenarioById(scenarioId)!, p = personaById(personaId)!;
  return {
    owner_name: p.owner, business: p.business, scenario_title: s.title, worry: s.worry, level, facts,
    rules: HOUSE_RULES.map((r) => `- ${r}`).join("\n"),
    next_steps: NEXT_STEPS.map((x, i) => `${i + 1}. ${x}`).join(" "),
    steps: s.steps.map((x, i) => `${i + 1}. ${x}`).join(" "),
    avoid: flat(s.avoid.join(" ")),
    rubric: RUBRIC.map((r) => `${r.id} (${r.label}) out of ${r.points}`).join("; "),
    transcript: transcript.slice(0, 6000),
  } as Record<string, string>;
}
