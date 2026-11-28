"use client";
import { useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/useLang";
import { tr } from "@/lib/i18n";

// The sample ads for an ad plan: a set of banners in the business's own brand, and the scripts (later the
// videos) of a 15- and a 30-second commercial. Everything here is a watermarked preview that can't be
// downloaded; the final files are made once the account is open and funded.

type Banner = { w: number; h: number; v: number; name: string; src: string };
type Spot = { seconds: 15 | 30; scenes: { onscreen: string; say: string }[] };
type Video = { seconds: 15 | 30; status: "rendering" | "ready" | "failed"; url?: string; started?: number; eta?: number };
type View = { ready: boolean; banners: Banner[]; spots: Spot[]; videos: Video[] };

const ADS_SECONDS = 25;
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

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const r = await fetch(`/api/creative?id=${id}`);
        const v: View = r.ok ? await r.json() : { ready: false, banners: [], spots: [], videos: [] };
        if (!live) return;
        setView(v);
        if (!v.ready && !asked.current) {
          asked.current = true;
          const p = await fetch("/api/creative", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
          if (!live) return;
          if (p.ok) setView(await p.json()); else setErr(t("We could not make your sample ads just now. Refresh the page to try again.", "No pudimos crear sus anuncios de muestra en este momento. Actualice la página para intentarlo de nuevo."));
        }
      } catch { if (live) setErr(t("We could not load your sample ads.", "No pudimos cargar sus anuncios de muestra.")); }
    })();
    return () => { live = false; };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (err) return <p className="note note-err" role="alert">{err}</p>;
  if (!view || !view.ready) return <Countdown from={ADS_SECONDS} label={t("Making your sample ads from your website. Stand by.", "Estamos creando sus anuncios de muestra a partir de su sitio web. Un momento.")} />;

  const looks = [...new Set(view.banners.map((b) => b.v))];
  const shown = view.banners.filter((b) => b.v === look);

  if (mode === "assets") {
    return (
      <div className="sa-assets" onContextMenu={block}>
        {view.banners.filter((b) => b.v === 0).map((b) => (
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
      <p className="pv-p">{t("We made these from your website: your logo, your colours and your own photos. They're watermarked samples; the final ads are made once your account is open and funded, and you approve every ad before it runs.", "Los hicimos a partir de su sitio web: su logotipo, sus colores y sus propias fotos. Son muestras con marca de agua; los anuncios finales se hacen cuando su cuenta esté abierta y con fondos, y usted aprueba cada anuncio antes de que salga.")}</p>

      <div className="sa-head">
        <h4>{t("Banner ads", "Anuncios de banner")} <span className="small">{t("6 standard sizes", "6 tamaños estándar")}</span></h4>
        {looks.length > 1 && (
          <div className="sa-looks" role="tablist" aria-label={t("Designs", "Diseños")}>
            {looks.map((v) => <button key={v} type="button" role="tab" aria-selected={v === look} data-on={v === look || undefined} onClick={() => setLook(v)}>{t("Design", "Diseño")} {v + 1}</button>)}
          </div>
        )}
      </div>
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
                  {v?.status === "ready" && v.url ? (
                    <div className="sa-video">
                      <video src={v.url} controls playsInline preload="metadata" controlsList="nodownload noplaybackrate noremoteplayback" disablePictureInPicture onContextMenu={block} />
                    </div>
                  ) : v?.status === "rendering" ? (
                    <Countdown from={Math.max(5, Math.round(((v.started || Date.now()) + (v.eta || 90) * 1000 - Date.now()) / 1000))} label={t("Your commercial is being made. Stand by.", "Su comercial se está creando. Un momento.")} />
                  ) : null}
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
          <p className="small" style={{ marginTop: 12 }}>{t("Previews have music and on-screen text only. The voiceover comes with your final commercials: once your account is open and funded, you choose the voice and we produce them with full audio.", "Las vistas previas solo tienen música y texto en pantalla. La voz llega con sus comerciales finales: cuando su cuenta esté abierta y con fondos, usted elige la voz y los producimos con audio completo.")}</p>
        </>
      )}
      <p className="small" style={{ marginTop: 8 }}>{t("Once you're a client, you can also choose to get fresh ads every month or every quarter.", "Cuando sea cliente, también puede elegir recibir anuncios nuevos cada mes o cada trimestre.")}</p>
    </div>
  );
}
