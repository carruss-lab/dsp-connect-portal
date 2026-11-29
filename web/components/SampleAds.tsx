"use client";
import { useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/useLang";
import { tr } from "@/lib/i18n";

// The sample ads for an ad plan: a set of banners in the business's own brand, and the scripts (later the
// video) of a 15-second commercial; the 30-second one is shown as a script and made once the account is funded. Everything here is a watermarked preview that can't be
// downloaded; the final files are made once the account is open and funded.

type Banner = { w: number; h: number; v: number; name: string; src: string };
type Spot = { seconds: 15 | 30; scenes: { onscreen: string; say: string }[] };
type Video = { seconds: 15 | 30; status: "queued" | "rendering" | "ready" | "failed"; url?: string; started?: number; eta?: number; retried?: boolean; stale?: boolean };
type Queue = { ahead: number; email: boolean } | null;
type View = { ready: boolean; status: string; queue?: Queue; started: number | null; eta: number; looks: { v: number; name: string; idea: string }[]; banners: Banner[]; spots: Spot[]; videos: Video[] };
const EMPTY: View = { ready: false, status: "none", started: null, eta: 150, looks: [], banners: [], spots: [], videos: [] };
const block = (e: React.SyntheticEvent) => e.preventDefault();

function Countdown({ from, label }: { from: number; label: string }) {
  const [left, setLeft] = useState(from);
  useEffect(() => { setLeft(from); const t = setInterval(() => setLeft((x) => Math.max(0, x - 1)), 1000); return () => clearInterval(t); }, [from]);
  const m = Math.floor(left / 60), s = left % 60;
  return (
    <div className="sa-wait" role="status" aria-live="polite">
      <span className="sa-spin" aria-hidden="true" />
      <span>{label}</span>
      <b className="mono">{left > 0 ? `${m}:${String(s).padStart(2, "0")}` : "…"}</b>
    </div>
  );
}

export default function SampleAds({ id, mode = "plan" }: { id: string; mode?: "plan" | "assets" }) {
  const lang = useLang(); const t = tr(lang);
  const [view, setView] = useState<View | null>(null);
  const [err, setErr] = useState("");
  const [look, setLook] = useState(0);
  const asked = useRef(false);
  const videosAsked = useRef(false);

  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      try {
        const r = await fetch(`/api/creative?id=${id}`, { cache: "no-store" });
        let v: View = r.ok ? await r.json() : EMPTY;
        if (!live) return;
        if (v.status === "none" && !asked.current) {
          asked.current = true;
          const p = await fetch("/api/creative", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
          if (!live) return;
          if (!p.ok) { setErr(t("We could not make your sample ads just now. Refresh the page to try again.", "No pudimos crear sus anuncios de muestra en este momento. Actualice la página para intentarlo de nuevo.")); return; }
          v = await p.json();
        }
        // Once the banners are ready, start the 15-second commercial (made once per business). Before funding
        // there is no 30-second video: its script is shown, and it's produced once the account is funded.
        if (v.ready && v.spots.length && !videosAsked.current) {
          videosAsked.current = true;
          for (const sec of v.spots.map((x) => x.seconds).filter((x) => x === 15)) {
            const have = v.videos.find((x) => x.seconds === sec);
            if (!have || have.stale || (have.status === "failed" && !have.retried)) {
              const r = await fetch("/api/creative/video", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, seconds: sec }) }).catch(() => null);
              const j = r?.ok ? await r.json() : null;
              if (j?.video) v = { ...v, videos: [...v.videos.filter((x) => x.seconds !== sec), j.video] };
            }
          }
          if (!live) return;
        }
        setView(v);
        // Keep checking while the studio is designing, or a commercial is still being made.
        if (!v.ready || v.videos.some((x) => x.seconds === 15 && (x.status === "rendering" || x.status === "queued"))) timer = setTimeout(poll, v.queue?.email ? 15000 : 5000);
      } catch { if (live) timer = setTimeout(poll, 8000); }
    };
    poll();
    return () => { live = false; if (timer) clearTimeout(timer); };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (err) return <p className="note note-err" role="alert">{err}</p>;
  // Waiting in the studio line: when it's long, we email the ads instead of asking the owner to wait here.
  const wait = (minutes: number) => t(`about ${minutes} minutes`, `unos ${minutes} minutos`);
  const eta = (ahead: number) => Math.max(5, Math.ceil(((ahead + 1) / 2) * 3) + 3);
  if (view && !view.ready && view.status === "queued") {
    const ahead = view.queue?.ahead ?? 0;
    return (
      <div className="sa-making">
        <div className="sa-wait" role="status" aria-live="polite">
          <span className="sa-spin" aria-hidden="true" />
          <span>{view.queue?.email
            ? t("Our ad studio is busy designing ads for other businesses right now. We'll email you your sample ads as soon as they're ready.", "Nuestro estudio está ocupado diseñando anuncios para otros negocios en este momento. Le enviaremos sus anuncios de muestra por correo en cuanto estén listos.")
            : t("Your sample ads are next in line at our ad studio. Stand by.", "Sus anuncios de muestra son los siguientes en nuestro estudio. Un momento.")}</span>
        </div>
        <p className="small">{view.queue?.email
          ? t(`That usually takes ${wait(eta(ahead))}. You can close this page: the email has your banners and a link to see everything, including your 15-second commercial. Or keep it open and they'll appear here.`, `Normalmente tarda ${wait(eta(ahead))}. Puede cerrar esta página: el correo trae sus banners y un enlace para ver todo, incluido su comercial de 15 segundos. O déjela abierta y aparecerán aquí.`)
          : t("We design every set by hand from your brand, a couple at a time, so each one gets full attention. You can keep reading your plan.", "Diseñamos cada juego a mano a partir de su marca, de pocos en pocos, para que cada uno reciba toda la atención. Puede seguir leyendo su plan.")}</p>
      </div>
    );
  }
  if (!view || !view.ready) {
    const left = view?.started ? Math.max(10, Math.round((view.started + view.eta * 1000 - Date.now()) / 1000)) : view?.eta || 150;
    return (
      <div className="sa-making">
        <Countdown from={left} label={t("Our ad studio is designing your sample ads from your website. Stand by.", "Nuestro estudio está diseñando sus anuncios de muestra a partir de su sitio web. Un momento.")} />
        <p className="small">{t("We study your brand (logo, colors, fonts and photos), set three creative directions, design every banner size by hand and review each one. You can keep reading your plan; they appear here when ready.", "Estudiamos su marca (logotipo, colores, tipografías y fotos), definimos tres direcciones creativas, diseñamos cada tamaño de banner y revisamos cada uno. Puede seguir leyendo su plan; aparecerán aquí cuando estén listos.")}</p>
      </div>
    );
  }

  const looks = view.looks;
  const cur = looks.find((l) => l.v === look) || looks[0];
  const shown = view.banners.filter((b) => b.v === cur?.v);

  if (mode === "assets") {
    return (
      <div className="sa-assets" onContextMenu={block}>
        {view.banners.filter((b) => b.v === (looks[0]?.v ?? 0)).map((b) => (
          <figure key={b.src} className="sa-asset">
            <div className="sa-frame" style={{ aspectRatio: `${b.w} / ${b.h}`, maxWidth: Math.min(b.w, 320) }}>
              <img src={b.src} alt={`${b.name} sample banner`} width={b.w} height={b.h} draggable={false} loading="lazy" onContextMenu={block} onDragStart={block} />
              <span className="sa-guard" aria-hidden="true" />
            </div>
            <figcaption>{b.w} × {b.h}</figcaption>
          </figure>
        ))}
      </div>
    );
  }

  return (
    <div className="sa" onContextMenu={block}>
      <p className="pv-p">{t("Designed for your business from your website: your logo, your colors, your fonts and your own photos. They're watermarked samples; the final ads are made once your account is open and funded, and you approve every ad before it runs.", "Diseñados para su negocio a partir de su sitio web: su logotipo, sus colores, sus tipografías y sus propias fotos. Son muestras con marca de agua; los anuncios finales se hacen cuando su cuenta esté abierta y con fondos, y usted aprueba cada anuncio antes de que salga.")}</p>

      <div className="sa-head">
        <h4>{t("Banner ads", "Anuncios de banner")} <span className="small">{t("6 standard sizes", "6 tamaños estándar")}</span></h4>
        {looks.length > 1 && (
          <div className="sa-looks" role="tablist" aria-label={t("Designs", "Diseños")}>
            {looks.map((l, i) => <button key={l.v} type="button" role="tab" aria-selected={l.v === cur?.v} data-on={l.v === cur?.v || undefined} onClick={() => setLook(l.v)}>{l.name || `${t("Design", "Diseño")} ${i + 1}`}</button>)}
          </div>
        )}
      </div>
      {cur?.idea ? <p className="small sa-idea">{cur.idea}</p> : null}
      <div className="sa-grid">
        {shown.map((b) => (
          <figure key={b.src} className={`sa-item sa-${b.w > b.h * 2.5 ? "wide" : b.h > b.w * 1.5 ? "tall" : "box"}`}>
            <div className="sa-frame" style={{ aspectRatio: `${b.w} / ${b.h}`, maxWidth: b.w }}>
              <img src={b.src} alt={`${b.name} sample banner, ${b.w} by ${b.h}`} width={b.w} height={b.h} draggable={false} loading="lazy" onContextMenu={block} onDragStart={block} />
              <span className="sa-guard" aria-hidden="true" />
            </div>
            <figcaption>{b.name} · {b.w} × {b.h}</figcaption>
          </figure>
        ))}
      </div>

      {view.spots.length > 0 && (
        <>
          <div className="sa-head" style={{ marginTop: 28 }}>
            <h4>{t("Streaming TV and video commercials", "Comerciales para TV por streaming y video")}</h4>
          </div>
          <div className="sa-spots">
            {view.spots.map((s) => {
              const v = view.videos.find((x) => x.seconds === s.seconds);
              return (
                <div key={s.seconds} className="sa-spot">
                  <div className="sa-spot-top"><b>{s.seconds} {t("seconds", "segundos")}</b><span className="small">{t("Sample", "Muestra")}</span></div>
                  {s.seconds === 30 ? (
                    <p className="sa-later small">{t("Your 30-second commercial is produced once your account is open and funded, with music and the voice you choose. Here's the script it will follow.", "Su comercial de 30 segundos se produce cuando su cuenta esté abierta y con fondos, con música y la voz que usted elija. Este es el guion que seguirá.")}</p>
                  ) : v?.status === "ready" && v.url ? (
                    <div className="sa-video">
                      <video src={v.url} controls playsInline preload="metadata" controlsList="nodownload noplaybackrate noremoteplayback" disablePictureInPicture onContextMenu={block} />
                    </div>
                  ) : v?.status === "queued" ? (
                    <div className="sa-wait" role="status" aria-live="polite">
                      <span className="sa-spin" aria-hidden="true" />
                      <span>{view.queue?.email
                        ? t("Your commercial is in line at our studio. We'll email you when it's ready.", "Su comercial está en fila en nuestro estudio. Le avisaremos por correo cuando esté listo.")
                        : t("Your commercial is next in line. Stand by.", "Su comercial es el siguiente. Un momento.")}</span>
                    </div>
                  ) : v?.status === "rendering" || !v ? (
                    <Countdown from={Math.max(5, Math.round(((v?.started || Date.now()) + (v?.eta || 150) * 1000 - Date.now()) / 1000))} label={t("Your commercial is being made. Stand by.", "Su comercial se está creando. Un momento.")} />
                  ) : (
                    <p className="small">{t("We couldn't finish this preview. Your final commercial is produced in full once your account is open.", "No pudimos terminar esta vista previa. Su comercial final se produce completo cuando su cuenta esté abierta.")}</p>
                  )}
                  <div className="sa-script">
                    <div className="sa-script-h">{t("What the narration will say", "Lo que dirá la narración")}</div>
                    <ol>
                      {s.scenes.map((x, i) => (
                        <li key={i}><span className="sa-onscreen">{x.onscreen}</span>{x.say ? <span>“{x.say}”</span> : null}</li>
                      ))}
                    </ol>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="small" style={{ marginTop: 12 }}>{t("The preview is silent: footage, your brand and on-screen text. Music and the voiceover come with your final commercials: once your account is open and funded, you choose the voice and we produce the 15- and 30-second versions with full audio.", "La vista previa no tiene sonido: imágenes, su marca y texto en pantalla. La música y la voz llegan con sus comerciales finales: cuando su cuenta esté abierta y con fondos, usted elige la voz y producimos las versiones de 15 y 30 segundos con audio completo.")}</p>
        </>
      )}
      <p className="small" style={{ marginTop: 8 }}>{t("Once you're a client, you can also choose to get fresh ads every month or every quarter.", "Cuando sea cliente, también puede elegir recibir anuncios nuevos cada mes o cada trimestre.")}</p>
    </div>
  );
}
