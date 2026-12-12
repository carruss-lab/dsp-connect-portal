"use client";
import { useEffect, useRef, useState } from "react";
import { getMic, startCall, unlockAudio, voiceSupported, type CallSetup } from "@/components/partner/AgentCall";
import { GROUPS, HOUSE_RULES, LEVELS, NEXT_STEPS, PERSONAS, RUBRIC, SCENARIOS, personaById, scenarioById, type Group, type Level, type Scenario } from "@/lib/practice";

/**
 * Sales call practice in the partner portal: a library of objections with coaching and a model answer read aloud,
 * a live voice role play against a business owner, and a score with coaching for every run. Approved Sales Partners
 * and their reps only (the page and the API both check).
 */
type Turn = { role: "seller" | "owner"; text: string };
type Feedback = { worked: string[]; missed: string[]; better: string; summary: string };
type Result = { score: number; parts: Record<string, number>; feedback: Feedback; saved?: boolean; broken?: string };
type Row = { id: string; name: string; mine: boolean; scenario: string; persona: string; level: Level; score: number; created_at: string; parts: Record<string, number>; feedback: Feedback };

// Staff signed in to the back office send their sign-in token; partners and reps are known by their portal cookie.
let staffToken = "";
async function api<T>(action: string, extra: Record<string, unknown> = {}, raw = false): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (staffToken) headers.Authorization = `Bearer ${staffToken}`;
  const res = await fetch("/api/partner/practice", { method: "POST", headers, body: JSON.stringify({ action, ...extra }) });
  if (!res.ok) { const j = await res.json().catch(() => ({})); throw new Error((j as { error?: string }).error ?? "Something went wrong."); }
  return (raw ? res.blob() : res.json()) as Promise<T>;
}

/** Plays a line in a Cartesia voice. Resolves when it finishes, or quietly if voice fails (the text is on screen). */
let current: HTMLAudioElement | null = null;
// A tiny silent clip played inside the tap unlocks the element on iPhone, so the real line can play after the fetch.
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
async function say(text: string, voice: "steve" | "valerie" | "daniel") {
  current?.pause();
  const a = new Audio();
  a.setAttribute("playsinline", "");
  a.src = SILENCE; void a.play().catch(() => null);
  current = a;
  try {
    const blob = await api<Blob>("tts", { text, voice }, true);
    if (current !== a) return;
    a.src = URL.createObjectURL(blob);
    await new Promise<void>((done) => { a.onended = () => done(); a.onerror = () => done(); a.play().catch(() => done()); });
  } catch { /* voice is optional */ }
}
const stopVoice = () => current?.pause();
const scenarioName = (id: string) => scenarioById(id)?.title ?? id;
const personaName = (id: string) => { const p = personaById(id); return p ? `${p.owner}, ${p.business}` : id; };
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const ORDER: Group[] = ["price", "proof", "fit", "trust", "timing", "closing"];

export default function Practice({ es, token }: { es: boolean; token?: string }) {
  // Set before any call: every call starts from a tap, after this has run.
  useEffect(() => { staffToken = token ?? ""; }, [token]);
  const [tab, setTab] = useState<"library" | "play" | "scores">("library");
  const [pick, setPick] = useState<string>(SCENARIOS[0].id);
  return (
    <div className="stack g24">
      {token && <p className="note" style={{ background: "var(--chip)" }}>You&rsquo;re in as DSP Connect staff. Everything works the same as for a partner, but your scores aren&rsquo;t saved.</p>}
      {es && <p className="note" style={{ background: "var(--chip)" }}>La práctica por voz está en inglés por ahora. Los escenarios en español llegarán pronto.</p>}
      <div role="tablist" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {([["library", "Objections"], ["play", "Role play"], ["scores", "Scores"]] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={`btn ${tab === k ? "btn-ink" : "btn-line"}`} onClick={() => { stopVoice(); setTab(k); }}>{l}</button>
        ))}
      </div>
      {tab === "library" && <Library onPractice={(id) => { setPick(id); setTab("play"); }} />}
      {tab === "play" && <RolePlay initial={pick} />}
      {tab === "scores" && (token ? <p className="note" style={{ background: "var(--ground)" }}>Staff runs aren&rsquo;t saved. Partners see their own and their team&rsquo;s scores here.</p> : <Scores />)}
    </div>
  );
}

/* ------------------------------------------------ Objection library ------------------------------------------------ */
function Library({ onPractice }: { onPractice: (id: string) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const hear = async (s: Scenario) => { setPlaying(s.id); await say(s.model, "daniel"); setPlaying(null); };
  return (
    <div className="stack g24">
      <section className="card stack g12" style={{ background: "var(--ground)", border: 0 }}>
        <h2 className="h3">The rules for every answer</h2>
        <ul className="list">{HOUSE_RULES.map((r) => <li key={r}>{r}</li>)}</ul>
        <h3 className="h3" style={{ fontSize: 15, marginTop: 8 }}>Every conversation ends with one next step</h3>
        <ol className="list">{NEXT_STEPS.map((r) => <li key={r}>{r}</li>)}</ol>
      </section>
      {ORDER.map((g) => (
        <section key={g} className="stack g8">
          <h2 className="h3">{GROUPS[g]}</h2>
          <div className="stack g8">
            {SCENARIOS.filter((s) => s.group === g).map((s) => (
              <div key={s.id} className="card" style={{ padding: 0 }}>
                <button type="button" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? null : s.id)}
                  style={{ all: "unset", cursor: "pointer", display: "flex", gap: 10, alignItems: "center", padding: "16px 20px", width: "calc(100% - 40px)", fontWeight: 600 }}>
                  <span aria-hidden="true" style={{ display: "inline-block", width: 12, transform: open === s.id ? "rotate(90deg)" : "none", transition: "transform .15s" }}>›</span>
                  &ldquo;{s.title}&rdquo;
                </button>
                {open === s.id && (
                  <div className="stack g12" style={{ padding: "0 20px 20px 42px" }}>
                    <p className="p" style={{ margin: 0 }}><b>You might hear</b> {s.says.map((x) => `“${x}”`).join(" · ")}</p>
                    <p className="p" style={{ margin: 0 }}><b>What&rsquo;s behind it</b> {s.worry}</p>
                    <div><b className="p">How to handle it</b><ol className="list" style={{ marginTop: 4 }}>{s.steps.map((x) => <li key={x}>{x}</li>)}</ol></div>
                    <div><b className="p">Never</b><ul className="list" style={{ marginTop: 4 }}>{s.avoid.map((x) => <li key={x}>{x}</li>)}</ul></div>
                    <div style={{ background: "var(--ground)", borderRadius: 8, padding: "14px 16px" }}>
                      <b className="p">A strong answer</b><p className="p" style={{ margin: "6px 0 0" }}>{s.model}</p>
                    </div>
                    <p className="p" style={{ margin: 0 }}><b>Then ask</b> {s.ask}</p>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <button className="btn btn-line" onClick={() => (playing === s.id ? (stopVoice(), setPlaying(null)) : hear(s))}>{playing === s.id ? "Stop" : "▶ Hear it"}</button>
                      <button className="btn btn-blue" onClick={() => { stopVoice(); onPractice(s.id); }}>Practice this one</button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

/* ------------------------------------------------ Voice role play ------------------------------------------------ */
type Phase = "setup" | "connecting" | "owner" | "between" | "coach" | "done";
type MicState = "granted" | "denied" | "prompt" | "unknown";

function RolePlay({ initial }: { initial: string }) {
  const [scenario, setScenario] = useState(initial);
  const [persona, setPersona] = useState(PERSONAS[0].id);
  const [level, setLevel] = useState<Level>("normal");
  const [phase, setPhase] = useState<Phase>("setup");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [coachTalk, setCoachTalk] = useState<Turn[]>([]);
  const [speaking, setSpeaking] = useState<"user" | "assistant" | null>(null);
  const [err, setErr] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const call = useRef<{ stop: () => void } | null>(null);
  const turnsRef = useRef<Turn[]>([]);
  const s = scenarioById(scenario)!;
  const p = personaById(persona)!;
  // The role play only mounts in the browser (after a tab is chosen), so this can be read straight away.
  const [canTalk] = useState(() => typeof window === "undefined" || voiceSupported());
  const [mic, setMic] = useState<MicState>("unknown");
  // Watch the microphone permission, so the page knows before Start and notices the moment it's switched on.
  useEffect(() => {
    let st: PermissionStatus | null = null;
    navigator.permissions?.query({ name: "microphone" as PermissionName }).then((q) => {
      st = q; setMic(q.state as MicState);
      q.onchange = () => setMic(q.state as MicState);
    }).catch(() => setMic("unknown"));
    return () => { if (st) st.onchange = null; };
  }, []);
  /** Turns a microphone error into the right message: blocked, missing, or in use by another app. */
  const micFailed = (e: unknown) => {
    const name = e instanceof Error ? e.name : "";
    if (name === "NotFoundError" || name === "OverconstrainedError") { setErr("No microphone was found. Plug in a headset or use your phone, then try again."); return; }
    if (name === "NotReadableError" || name === "AbortError") { setErr("Another app is using your microphone. Close it (a video call, for example) and try again."); return; }
    setMic("denied");
  };
  const askMic = async () => {
    setErr("");
    try { const t = await getMic(); t.getTracks().forEach((x) => x.stop()); setMic("granted"); return true; }
    catch (e) { micFailed(e); return false; }
  };

  useEffect(() => () => call.current?.stop(), []);

  // Called straight from the tap: the audio engine is unlocked first (iPhone needs that inside the tap), then the
  // browser's own microphone prompt, then the call opens.
  const open = async (mode: "owner" | "coach") => {
    setErr("");
    const ctx = unlockAudio();
    let stream: MediaStream;
    try { stream = await getMic(); } catch (e) { void ctx.close().catch(() => null); micFailed(e); throw new Error(""); }
    setMic("granted");
    let setup: CallSetup;
    try { setup = await api<CallSetup>("call", { mode, scenario, persona, level, turns: turnsRef.current }); }
    catch (e) { stream.getTracks().forEach((t) => t.stop()); void ctx.close().catch(() => null); throw e; }
    call.current = await startCall(setup, ctx, stream, {
      onReady: () => setPhase(mode),
      onSpeaking: setSpeaking,
      onTurn: (role, text) => {
        if (mode === "owner") {
          const t: Turn = { role: role === "user" ? "seller" : "owner", text };
          turnsRef.current = [...turnsRef.current, t]; setTurns(turnsRef.current);
        } else setCoachTalk((c) => [...c, { role: role === "user" ? "seller" : "owner", text }]);
      },
      onTool: async (name, params) => {
        if (mode !== "coach" || !name.startsWith("record_score")) return;
        try {
          const saved = await api<Result>("save", { scenario, persona, level, turns: turnsRef.current, parts: params,
            feedback: { worked: params.worked, missed: params.missed, better: params.better, summary: params.summary } });
          setResult(saved);
        } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
      },
      onEnd: (reason) => {
        call.current = null; setSpeaking(null);
        if (reason !== "ended") setErr(reason);
        setPhase(mode === "owner" ? "between" : "done");
      },
    });
  };

  const start = async () => {
    call.current?.stop(); turnsRef.current = []; setTurns([]); setCoachTalk([]); setResult(null); setPhase("connecting");
    try { await open("owner"); } catch (e) { setPhase("setup"); if (e instanceof Error && e.message) setErr(e.message); }
  };
  const hangUp = () => call.current?.stop();
  const coach = async () => {
    if (!turnsRef.current.some((t) => t.role === "seller")) { setErr("Say something to the owner first."); return; }
    setPhase("connecting");
    try { await open("coach"); } catch (e) { setPhase("between"); if (e instanceof Error && e.message) setErr(e.message); }
  };
  const reset = () => { call.current?.stop(); setPhase("setup"); setTurns([]); setCoachTalk([]); setResult(null); setErr(""); };

  if (!canTalk) return <p className="note" style={{ background: "var(--ground)" }}>Voice practice needs an up-to-date browser with a microphone, like Chrome, Safari, Edge or Firefox on a phone or computer. Update your browser, or open this page on your phone.</p>;

  if (phase === "setup") return (
    <section className="card stack g16">
      <h2 className="h3">Set up a role play</h2>
      <p className="p" style={{ margin: 0 }}>A live voice conversation with a business owner you already know a little. You speak first, they answer in their own voice, and you can interrupt like a real conversation. Use headphones in a busy room. Afterwards a coach scores you out of 100 and talks you through it.</p>
      <div className="field"><label htmlFor="pp-s">The objection</label>
        <select id="pp-s" className="input" value={scenario} onChange={(e) => setScenario(e.target.value)}>
          {ORDER.map((g) => <optgroup key={g} label={GROUPS[g]}>{SCENARIOS.filter((x) => x.group === g).map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</optgroup>)}
        </select></div>
      <div className="field"><label htmlFor="pp-p">Who you&rsquo;re talking to</label>
        <select id="pp-p" className="input" value={persona} onChange={(e) => setPersona(e.target.value)}>
          {PERSONAS.map((x) => <option key={x.id} value={x.id}>{x.owner}, {x.business}</option>)}
        </select></div>
      <p className="small" style={{ margin: 0 }}>{p.note}</p>
      <div className="field"><span className="label">How hard</span>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{(Object.keys(LEVELS) as Level[]).map((l) => (
          <button key={l} type="button" className={`btn ${level === l ? "btn-ink" : "btn-line"}`} style={{ minHeight: 38 }} aria-pressed={level === l} onClick={() => setLevel(l)}>{cap(l)}</button>
        ))}</div>
        <span className="small">{LEVELS[level]}</span></div>
      <div className="stack g8">
        <div><button className="btn btn-blue" onClick={start}>Start the role play</button></div>
        {mic !== "granted" && mic !== "denied" && <p className="small" style={{ margin: 0 }}>Your browser will ask to use your microphone. Choose <b>Allow</b>.</p>}
      </div>
      {mic === "denied" && <MicHelp onRetry={askMic} />}
      {err && <p className="note note-err" role="alert">{err}</p>}
    </section>
  );

  const bubble = (t: Turn, i: number, who: string) => (
    <div key={i} style={{ alignSelf: t.role === "seller" ? "flex-end" : "flex-start", maxWidth: "85%", background: t.role === "seller" ? "var(--ink)" : "var(--ground)", color: t.role === "seller" ? "#fff" : "var(--ink)", borderRadius: 12, padding: "10px 14px", fontSize: 15, lineHeight: 1.5 }}>
      <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 2 }}>{t.role === "seller" ? "You" : who}</div>{t.text}
    </div>
  );
  const live = phase === "owner" || phase === "coach";
  const first = p.owner.split(/[ ,]/)[0] === "Dr." ? p.owner.split(",")[0] : p.owner.split(/[ ,]/)[0];
  return (
    <section className="card stack g16">
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "flex-start" }}>
        <div><h2 className="h3" style={{ margin: 0 }}>&ldquo;{s.title}&rdquo;</h2><div className="small">{p.owner}, {p.business} · {level}</div></div>
        <button className="btn btn-line" style={{ minHeight: 36 }} onClick={reset}>Start over</button>
      </div>
      <div className="stack g8" aria-live="polite" style={{ display: "flex", flexDirection: "column" }}>{turns.map((t, i) => bubble(t, i, first))}</div>
      {phase === "connecting" && <p className="small" style={{ margin: 0 }}>Connecting…</p>}
      {phase === "owner" && <p className="note note-ok" style={{ margin: 0 }}>{speaking === "assistant" ? `${first} is talking…` : turns.length ? "Your turn. Just talk." : `You're on. Say hello to ${first} and say why you stopped by.`}</p>}
      {phase === "owner" && <div><button className="btn btn-ink" onClick={hangUp}>End the conversation</button></div>}
      {phase === "between" && <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><button className="btn btn-blue" onClick={coach}>Get my score and coaching</button><button className="btn btn-line" onClick={start}>Try it again</button></div>}

      {(phase === "coach" || phase === "done" || coachTalk.length > 0) && <h3 className="h3" style={{ margin: "8px 0 0" }}>Coaching</h3>}
      {phase === "coach" && !coachTalk.length && <p className="note note-ok" style={{ margin: 0 }}>Your coach is reviewing the conversation. Ask &ldquo;How did I do?&rdquo;</p>}
      <div className="stack g8" style={{ display: "flex", flexDirection: "column" }}>{coachTalk.map((t, i) => bubble(t, i, "Coach"))}</div>
      {phase === "coach" && <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}><span className="small">Ask anything about how it went, then end when you&rsquo;re done.</span><button className="btn btn-line" style={{ minHeight: 36 }} onClick={hangUp}>End coaching</button></div>}
      {result && <ScoreCard r={result} />}
      {result && result.saved === false && <p className="small" style={{ margin: 0 }}>This score couldn&rsquo;t be saved to your history this time.</p>}
      {phase === "done" && !result && <p className="note note-err" style={{ margin: 0 }}>The coach didn&rsquo;t record a score this time. Press Get my score.</p>}
      {phase === "done" && <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{!result && <button className="btn btn-blue" onClick={coach}>Get my score</button>}<button className="btn btn-blue" onClick={start}>Try it again</button><button className="btn btn-line" onClick={reset}>Pick another</button></div>}
      {live && <p className="small" style={{ margin: 0 }}>Your microphone is on while the call is open.</p>}
      {err && <p className="note note-err" role="alert">{err}</p>}
    </section>
  );
}

/** Shown when the browser has the microphone blocked for this site: plain steps for the device they're on. */
function MicHelp({ onRetry }: { onRetry: () => Promise<boolean> }) {
  const [tries, setTries] = useState(0);
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
  const iphone = /iPhone|iPad|iPod/.test(ua), android = /Android/.test(ua), mac = /Macintosh/.test(ua);
  const safari = /Safari/.test(ua) && !/Chrome|CriOS|Edg/.test(ua);
  const steps = iphone
    ? ["Open the Settings app on your phone.", `Scroll down and tap ${/CriOS/.test(ua) ? "Chrome" : "Safari"}.`, "Tap Microphone and choose Allow (or Ask).", "Come back here and tap Check again."]
    : android
      ? ["Tap the icon to the left of the web address at the top.", "Tap Permissions, then Microphone, and choose Allow.", "Tap Check again below."]
      : safari
        ? ["In the Safari menu at the top of your screen, choose Settings for This Website.", "Next to Microphone, choose Allow.", "Click Check again below."]
        : ["Click the icon to the left of the web address at the top of this window.", "Find Microphone and switch it on (Allow).", "Click Check again below. If your browser asks you to reload the page, do that."];
  return (
    <div className="stack g8" role="alert" style={{ background: "#FFF4D6", border: "1px solid #E0C36A", borderRadius: 8, padding: "14px 16px" }}>
      <b className="p">Your microphone is turned off for this site</b>
      <span className="p">The role play is a spoken conversation, so it needs your microphone. Here&rsquo;s how to turn it on.</span>
      <ol className="list">{steps.map((x) => <li key={x}>{x}</li>)}</ol>
      {mac && !iphone && <span className="small">Still blocked? Your Mac may be blocking the browser. Open System Settings, then Privacy &amp; Security, then Microphone, and switch your browser on.</span>}
      <div><button className="btn btn-ink" onClick={async () => { if (!(await onRetry())) setTries((n) => n + 1); }}>Check again</button></div>
      {tries > 0 && <span className="note note-err">Still blocked ({tries}). Reload this page after changing the setting{mac ? ", and check your Mac's System Settings above" : ""}. If it still won&rsquo;t turn on, open this page in a new browser window and try there.</span>}
    </div>
  );
}

function ScoreCard({ r }: { r: Result }) {
  return (
    <div className="stack g12" style={{ background: "var(--ground)", borderRadius: 10, padding: 20 }}>
      <div style={{ fontSize: 44, fontWeight: 800, lineHeight: 1 }}>{r.score}<span style={{ fontSize: 18, color: "var(--muted)", fontWeight: 600 }}> / 100</span></div>
      {r.feedback.summary && <p className="p" style={{ margin: 0 }}>{r.feedback.summary}</p>}
      <div className="stack g8">{RUBRIC.map((x) => (
        <div key={x.id} style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 14 }}><span>{x.label}</span><b>{r.parts[x.id] ?? 0} / {x.points}</b></div>
      ))}</div>
      {r.broken && <div className="note note-err"><b>Operating Rule broken</b> You said &ldquo;{r.broken}&rdquo;</div>}
      {r.feedback.worked.length > 0 && <div><b className="p">What worked</b><ul className="list" style={{ marginTop: 4 }}>{r.feedback.worked.map((x) => <li key={x}>{x}</li>)}</ul></div>}
      {r.feedback.missed.length > 0 && <div><b className="p">What to work on</b><ul className="list" style={{ marginTop: 4 }}>{r.feedback.missed.map((x) => <li key={x}>{x}</li>)}</ul></div>}
      {r.feedback.better && <div><b className="p">Try saying it this way</b><p className="p" style={{ margin: "4px 0 0" }}>{r.feedback.better}</p></div>}
    </div>
  );
}

/* ------------------------------------------------ Scores ------------------------------------------------ */
function Scores() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => { api<{ rows: Row[] }>("list").then((r) => setRows(r.rows ?? [])).catch((e) => { setErr(e.message); setRows([]); }); }, []);
  if (!rows) return <p className="small">Loading…</p>;
  if (err) return <p className="note note-err">{err}</p>;
  if (!rows.length) return <p className="note" style={{ background: "var(--ground)" }}>No role plays yet. Your scores show here after your first one.</p>;
  const mine = rows.filter((r) => r.mine), others = rows.filter((r) => !r.mine);
  const avg = (l: Row[]) => (l.length ? Math.round(l.reduce((n, r) => n + r.score, 0) / l.length) : 0);
  const day = (d: string) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const people = Object.values(others.reduce<Record<string, { name: string; n: number; total: number; best: number }>>((acc, r) => {
    const a = (acc[r.name] ??= { name: r.name || "Team member", n: 0, total: 0, best: 0 });
    a.n++; a.total += r.score; a.best = Math.max(a.best, r.score); return acc;
  }, {}));
  return (
    <div className="stack g24">
      {mine.length > 0 && <section className="card stack g12">
        <h2 className="h3">Your role plays</h2>
        <p className="small" style={{ margin: 0 }}>{mine.length} done · average {avg(mine)} · best {Math.max(...mine.map((r) => r.score))}</p>
        <div className="stack g8">{mine.map((r) => (
          <div key={r.id} style={{ borderTop: "1px solid var(--line)", paddingTop: 10 }}>
            <button type="button" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)} style={{ all: "unset", cursor: "pointer", display: "block", width: "100%" }}>
              <span style={{ display: "block", fontWeight: 700 }}>{r.score} · &ldquo;{scenarioName(r.scenario)}&rdquo;</span>
              <span className="small">{personaName(r.persona)} · {r.level} · {day(r.created_at)}</span>
            </button>
            {open === r.id && <div style={{ marginTop: 10 }}><ScoreCard r={{ score: r.score, parts: r.parts, feedback: r.feedback }} /></div>}
          </div>
        ))}</div>
      </section>}
      {others.length > 0 && <section className="card stack g12">
        <h2 className="h3">Your team</h2>
        <div className="tablebox"><table>
          <thead><tr><th scope="col">Name</th><th scope="col">Role plays</th><th scope="col">Average</th><th scope="col">Best</th></tr></thead>
          <tbody>{people.map((p) => <tr key={p.name}><th scope="row">{p.name}</th><td>{p.n}</td><td>{Math.round(p.total / p.n)}</td><td>{p.best}</td></tr>)}</tbody>
        </table></div>
        <div className="stack g8">{others.slice(0, 50).map((r) => (
          <div key={r.id} className="small" style={{ display: "flex", justifyContent: "space-between", gap: 12, borderTop: "1px solid var(--line)", paddingTop: 8 }}>
            <span>{r.name || "Team member"} · &ldquo;{scenarioName(r.scenario)}&rdquo; · {r.level}</span><span><b style={{ color: "var(--ink)" }}>{r.score}</b> · {day(r.created_at)}</span>
          </div>
        ))}</div>
      </section>}
    </div>
  );
}
