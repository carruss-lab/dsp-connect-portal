/**
 * A live voice call to a Cartesia managed agent from the browser: the microphone streams up as 16-bit PCM, the
 * agent's speech plays back as it arrives, and finished turns and client tool calls are reported to the page.
 * Protocol: wss://api.cartesia.ai/v1/agents/websocket/{agent} (session_create → session_ready → audio_input …).
 *
 * Works the same on every browser that has a microphone:
 * - The audio engine is unlocked inside the tap or click (unlockAudio), because iPhone and iPad keep sound off
 *   until a page starts it from a user gesture, and keep it off for good if it starts later, after network calls.
 * - The audio engine runs at the device's own sample rate (Firefox can't mix rates), and the code converts to and
 *   from the 24 kHz the agent speaks.
 * - The microphone tap is a static file (/practice-tap.js), not a blob, so strict browsers load it.
 */
export type CallSetup = { agent: string; token: string; rate: number };
export type CallEvents = {
  onReady?: () => void;
  onTurn?: (role: "user" | "assistant", text: string) => void;
  onSpeaking?: (who: "user" | "assistant" | null) => void;
  onTool?: (name: string, params: Record<string, unknown>) => void;
  onEnd?: (reason: string) => void;
};

type AudioCtor = typeof AudioContext;
const Ctor = (): AudioCtor | undefined =>
  typeof window === "undefined" ? undefined : (window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext);

/** True when this browser can hold a voice call at all. */
export const voiceSupported = () =>
  typeof window !== "undefined" && window.isSecureContext && !!navigator.mediaDevices?.getUserMedia && !!Ctor() && typeof AudioWorkletNode !== "undefined";

/**
 * Call this synchronously inside the tap or click that starts a call, before any await. It creates and starts the
 * audio engine while the browser still counts it as the person's own action.
 */
export function unlockAudio(): AudioContext {
  const C = Ctor()!;
  // iPhone: play through the speaker while recording, and ignore the silent switch.
  try { (navigator as unknown as { audioSession?: { type: string } }).audioSession!.type = "play-and-record"; } catch { /* older iOS */ }
  const ctx = new C();
  void ctx.resume().catch(() => null);
  // A silent blip, started during the gesture, keeps Safari's audio unlocked for the rest of the call.
  const b = ctx.createBuffer(1, 1, ctx.sampleRate), n = ctx.createBufferSource();
  n.buffer = b; n.connect(ctx.destination); n.start(0);
  return ctx;
}

/** Asks for the microphone. Must follow a tap or click; returns the stream or throws the browser's error. */
export function getMic() {
  return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
}

function toBase64(i16: Int16Array) {
  const u8 = new Uint8Array(i16.buffer, i16.byteOffset, i16.byteLength);
  let s = "";
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return btoa(s);
}
function fromBase64(b64: string) {
  const bin = atob(b64);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Int16Array(u8.buffer, 0, u8.length >> 1);
}

export async function startCall(setup: CallSetup, ctx: AudioContext, stream: MediaStream, ev: CallEvents) {
  const rate = setup.rate;
  if (ctx.state !== "running") await ctx.resume().catch(() => null);
  await ctx.audioWorklet.addModule("/practice-tap.js");
  const src = ctx.createMediaStreamSource(stream);
  const tap = new AudioWorkletNode(ctx, "dsp-tap");
  src.connect(tap);
  // Some browsers only run a worklet whose output goes somewhere; a muted gain keeps the mic out of the speaker.
  const mute = ctx.createGain(); mute.gain.value = 0; tap.connect(mute); mute.connect(ctx.destination);

  const ws = new WebSocket(`wss://api.cartesia.ai/v1/agents/websocket/${encodeURIComponent(setup.agent)}?cartesia_version=2026-08-14&access_token=${encodeURIComponent(setup.token)}`);
  let ready = false, ended = false, nextAt = 0;
  const playing = new Set<AudioBufferSourceNode>();

  // Microphone: device rate → 24 kHz, sent every ~40 ms.
  const step = ctx.sampleRate / rate;
  let carry = new Float32Array(0), pos = 0;
  const outChunk = Math.round(rate * 0.04);
  let out = new Int16Array(outChunk), o = 0;
  tap.port.onmessage = (e: MessageEvent<Float32Array>) => {
    if (!ready || ws.readyState !== WebSocket.OPEN) return;
    const buf = new Float32Array(carry.length + e.data.length);
    buf.set(carry); buf.set(e.data, carry.length);
    while (pos + 1 < buf.length) {
      const i = Math.floor(pos), f = pos - i;
      const v = Math.max(-1, Math.min(1, buf[i] * (1 - f) + buf[i + 1] * f));
      out[o++] = v < 0 ? v * 0x8000 : v * 0x7fff;
      if (o === outChunk) { ws.send(JSON.stringify({ type: "audio_input", audio: toBase64(out) })); out = new Int16Array(outChunk); o = 0; }
      pos += step;
    }
    const keep = Math.floor(pos);
    carry = buf.slice(keep); pos -= keep;
  };

  const clearPlayback = () => { playing.forEach((s) => { try { s.stop(); } catch { /* already stopped */ } }); playing.clear(); nextAt = 0; };
  // Agent speech: 24 kHz buffers; the audio engine converts them to the device rate as they play.
  const play = (b64: string) => {
    const i16 = fromBase64(b64);
    if (!i16.length) return;
    const buf = ctx.createBuffer(1, i16.length, rate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < i16.length; i++) ch[i] = i16[i] / 0x8000;
    const node = ctx.createBufferSource();
    node.buffer = buf; node.connect(ctx.destination);
    const at = Math.max(ctx.currentTime + 0.03, nextAt);
    node.start(at); nextAt = at + buf.duration;
    playing.add(node);
    node.onended = () => { playing.delete(node); if (!playing.size) ev.onSpeaking?.(null); };
    ev.onSpeaking?.("assistant");
  };

  const finish = (reason: string) => {
    if (ended) return;
    ended = true;
    try { tap.port.onmessage = null; src.disconnect(); tap.disconnect(); } catch { /* fine */ }
    stream.getTracks().forEach((t) => t.stop());
    // Let the last words finish playing before closing the audio.
    setTimeout(() => { void ctx.close().catch(() => null); }, Math.max(0, (nextAt - ctx.currentTime) * 1000) + 200);
    ev.onEnd?.(reason);
  };

  ws.onopen = () => ws.send(JSON.stringify({ type: "session_create", audio: { input_format: `pcm_${rate}` } }));
  ws.onmessage = (m) => {
    let e: Record<string, unknown>;
    try { e = JSON.parse(String(m.data)); } catch { return; }
    switch (e.type) {
      case "session_ready": ready = true; ev.onReady?.(); break;
      case "audio_output": play(String(e.audio ?? "")); break;
      case "audio_output_clear": clearPlayback(); ev.onSpeaking?.("user"); break;
      case "turn_started": if (e.role === "user") ev.onSpeaking?.("user"); break;
      case "turn_ended": if (!e.ignored && String(e.text ?? "").trim()) ev.onTurn?.(e.role === "user" ? "user" : "assistant", String(e.text).trim()); break;
      case "client_tool_call": ev.onTool?.(String(e.tool_name ?? ""), (e.parameters ?? {}) as Record<string, unknown>); break;
      case "error": if (e.fatal) finish(String(e.message ?? "The call dropped.")); else console.warn("agent:", e.message); break;
    }
  };
  ws.onerror = () => finish("The call couldn't connect. Check your internet and try again.");
  ws.onclose = () => finish("ended");

  return { stop: () => { try { ws.close(); } catch { /* closed */ } finish("ended"); } };
}
