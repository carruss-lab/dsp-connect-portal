import type { ReactElement } from "react";
import type { BannerCopy } from "./creative";

// The banner layouts. Satori (next/og) draws them, so only flexbox and absolute positioning are used.
// Three looks, each adapting to the six standard sizes: photo, split (colour panel + photo), and type (no photo).

export type Art = {
  w: number; h: number; variant: number; copy: BannerCopy; short: string; name: string;
  logo: string | null; photo: string | null; colors: string[]; serif: boolean; watermark: boolean; lang: "en" | "es";
};

type RGB = [number, number, number];
const rgb = (h: string): RGB => { const x = h.replace("#", ""); return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16)) as RGB; };
const hex = (c: RGB) => "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const lum = (h: string) => { const [r, g, b] = rgb(h).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const mix = (a: string, b: string, t: number) => { const [p, q] = [rgb(a), rgb(b)]; return hex([0, 1, 2].map((i) => p[i] + (q[i] - p[i]) * t) as RGB); };
const rgba = (h: string, a: number) => { const [r, g, b] = rgb(h); return `rgba(${r},${g},${b},${a})`; };
const onColor = (bg: string) => (contrast(bg, "#ffffff") >= 3.2 ? "#ffffff" : "#111418");

/** Brand colours, made usable: a deep primary for panels and a button colour that stands out from it. */
export function palette(colors: string[]) {
  let primary = colors[0] || "#1F3A5F";
  if (contrast(primary, "#ffffff") < 3.2) primary = mix(primary, "#000000", 0.35); // too light to carry white text
  const second = colors.find((c, i) => i > 0 && contrast(c, primary) >= 2.2);
  const button = second || (contrast("#ffffff", primary) > 4 ? "#ffffff" : "#111418");
  return { primary, deep: mix(primary, "#000000", 0.45), tint: mix(primary, "#ffffff", 0.9), button, buttonText: onColor(button), ink: "#111418" };
}

type Kind = "box" | "tall" | "narrow" | "wide" | "strip" | "tiny";
const kindOf = (w: number, h: number): Kind => (h <= 60 ? "tiny" : h <= 100 ? "strip" : w / h > 2.5 ? "wide" : h / w > 3 ? "narrow" : h / w > 1.5 ? "tall" : "box");
const SIZES: Record<Kind, { pad: number; logo: number; head: number; line: number; cta: number }> = {
  box: { pad: 16, logo: 30, head: 25, line: 13, cta: 13 },
  tall: { pad: 24, logo: 44, head: 38, line: 17, cta: 17 },
  narrow: { pad: 12, logo: 30, head: 22, line: 12, cta: 12 },
  wide: { pad: 24, logo: 40, head: 36, line: 16, cta: 16 },
  strip: { pad: 12, logo: 40, head: 22, line: 12, cta: 14 },
  tiny: { pad: 8, logo: 30, head: 14, line: 11, cta: 11 },
};

export function bannerFonts(serif: boolean) {
  return { head: serif ? "Playfair" : "Montserrat", body: "Inter" };
}

function Logo({ src, name, size, onDark, font, maxW }: { src: string | null; name: string; size: number; onDark: boolean; font: string; maxW?: number }) {
  if (src) {
    // Logos sit on a white chip when the background is coloured, so any logo stays readable.
    return (
      <div style={{ display: "flex", alignItems: "center", background: onDark ? "#ffffff" : "transparent", borderRadius: Math.round(size * 0.2), padding: onDark ? `${Math.round(size * 0.14)}px ${Math.round(size * 0.24)}px` : 0, alignSelf: "flex-start" }}>
        <img src={src} height={size} style={{ height: size, maxWidth: Math.min(size * 5, (maxW || size * 5) - Math.round(size * 0.5)), objectFit: "contain" }} />
      </div>
    );
  }
  return <div style={{ display: "flex", fontFamily: font, fontWeight: 800, fontSize: Math.round(size * 0.62), color: onDark ? "#ffffff" : "#111418", letterSpacing: -0.3, maxWidth: maxW }}>{name}</div>;
}

function Button({ text, bg, fg, size, font }: { text: string; bg: string; fg: string; size: number; font: string }) {
  return (
    <div style={{ display: "flex", alignSelf: "flex-start", background: bg, color: fg, fontFamily: font, fontWeight: 600, fontSize: size, padding: `${Math.round(size * 0.55)}px ${Math.round(size * 1.1)}px`, borderRadius: Math.round(size * 0.45), whiteSpace: "nowrap" }}>
      {text}
    </div>
  );
}

function Watermark({ w, h, lang }: { w: number; h: number; lang: "en" | "es" }) {
  const label = lang === "es" ? "MUESTRA" : "SAMPLE";
  const step = Math.max(90, Math.round(Math.min(w, h) * 0.55));
  const fs = Math.max(11, Math.round(Math.min(w, h) * 0.11));
  const marks: ReactElement[] = [];
  for (let y = -step; y < h + step; y += Math.round(step * 0.75)) {
    for (let x = -step; x < w + step; x += step) {
      marks.push(<div key={`${x}-${y}`} style={{ position: "absolute", left: x + ((y / step) % 2 ? step / 2 : 0), top: y, display: "flex", fontFamily: "Montserrat", fontWeight: 800, fontSize: fs, color: "rgba(255,255,255,0.24)", letterSpacing: 2, transform: "rotate(-24deg)", textShadow: "0 0 2px rgba(0,0,0,0.35)" }}>{label}</div>);
    }
  }
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: w, height: h, display: "flex" }}>
      {marks}
      <div style={{ position: "absolute", right: 0, bottom: 0, display: "flex", background: "rgba(17,20,24,0.78)", color: "#ffffff", fontFamily: "Inter", fontWeight: 600, fontSize: Math.max(8, Math.min(11, Math.round(h * 0.05))), padding: "2px 6px", borderTopLeftRadius: 4 }}>
        {lang === "es" ? "Muestra · DSP Connect" : "Sample · DSP Connect"}
      </div>
    </div>
  );
}

/** How many lines a text wraps to at a font size (average glyph width as a share of the size). */
function lines(text: string, fs: number, cw: number, width: number) {
  let n = 1, cur = 0;
  const space = fs * cw * 0.6;
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const ww = word.length * fs * cw;
    if (ww > width) return 99;
    if (cur === 0) cur = ww;
    else if (cur + space + ww <= width) cur += space + ww;
    else { n++; cur = ww; }
  }
  return n;
}
/** The largest headline size (up to `base`) that fits the box. */
function fit(text: string, base: number, width: number, height: number, cw: number, lh = 1.1, min = 10) {
  for (let fs = base; fs > min; fs--) if (lines(text, fs, cw, width) * fs * lh <= height) return fs;
  return min;
}

export function Banner(a: Art) {
  const { w, h, copy } = a;
  const kind = kindOf(w, h);
  const z = SIZES[kind];
  const pal = palette(a.colors);
  const f = bannerFonts(a.serif);
  const headCw = a.serif ? 0.53 : 0.62, bodyCw = 0.53;
  // With a photo: photo (0), split (1), type (2). Without one: colour block (3), type (2), type on a brand tint (4).
  const variant = a.photo ? a.variant % 3 : [3, 2, 4][a.variant % 3];
  const headline = kind === "tiny" ? a.short : copy.headline;
  const btnH = Math.round(z.cta * 2.2);
  const gap = Math.round(z.pad * 0.7);

  /** Headline + supporting line sized to a text box; the line is dropped when there isn't room for it. */
  const textBlock = (tw: number, th: number, color: string, sub: string, allowLine = true) => {
    let lineFs = z.line, lineH = 0;
    const wantLine = allowLine && kind !== "tiny" && kind !== "strip" && !!copy.line;
    if (wantLine) { const n = lines(copy.line, lineFs, bodyCw, tw); lineH = n <= 3 ? Math.ceil(n * lineFs * 1.3) + Math.round(gap * 0.5) : 0; }
    let headFs = fit(headline, z.head, tw, th - lineH, headCw, 1.08, 12);
    let showLine = wantLine && lineH > 0;
    // A cramped headline matters more than the supporting line.
    if (showLine && headFs < z.head * 0.7) { headFs = fit(headline, z.head, tw, th, headCw, 1.08, 12); showLine = false; lineFs = 0; }
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: Math.round(gap * 0.5), width: tw }}>
        <div style={{ display: "flex", fontFamily: f.head, fontWeight: 800, fontSize: headFs, lineHeight: 1.08, letterSpacing: a.serif ? 0 : -0.4, color }}>{headline}</div>
        {showLine ? <div style={{ display: "flex", fontFamily: f.body, fontWeight: 400, fontSize: lineFs, lineHeight: 1.3, color: sub }}>{copy.line}</div> : null}
      </div>
    );
  };
  const btn = <Button text={copy.cta} bg={pal.button} fg={pal.buttonText} size={z.cta} font={f.body} />;
  const btnDark = <Button text={copy.cta} bg={pal.primary} fg={onColor(pal.primary)} size={z.cta} font={f.body} />;
  const logoH = (size: number, chip: boolean) => size + (chip && a.logo ? Math.round(size * 0.28) : 0);
  const inner = w - 2 * z.pad;

  let body: ReactElement;
  if (kind === "tiny" || kind === "strip") {
    // One row: logo, headline, button.
    const light = variant === 2 || variant === 4;
    const bg = light ? pal.tint : pal.primary;
    const lsize = Math.round(z.logo * (kind === "tiny" ? 0.7 : 0.8));
    const logoW = Math.min(a.logo ? lsize * 3.2 : copy.headline.length * 0, Math.round(w * 0.24));
    const btnW = Math.round(copy.cta.length * z.cta * 0.56 + z.cta * 2.2);
    const tw = w - 2 * z.pad - (a.logo ? logoW + z.pad : 0) - btnW - z.pad;
    const fs = fit(headline, z.head, tw, h - 8, headCw, 1.1, 10);
    body = (
      <div style={{ display: "flex", width: w, height: h, background: bg, alignItems: "center", padding: `0 ${z.pad}px`, gap: z.pad }}>
        {a.logo ? <div style={{ display: "flex", width: logoW, justifyContent: "flex-start" }}><Logo src={a.logo} name={a.name} size={lsize} onDark={!light} font={f.head} maxW={logoW} /></div> : null}
        <div style={{ display: "flex", width: tw, fontFamily: f.head, fontWeight: 800, fontSize: fs, color: light ? pal.primary : onColor(bg), lineHeight: 1.1 }}>{headline}</div>
        <div style={{ display: "flex", alignItems: "center" }}>{light ? btnDark : btn}</div>
      </div>
    );
  } else if (variant === 0 && a.photo) {
    // Photo: full-bleed picture, brand colour fading in behind the words.
    const wide = kind === "wide";
    const tw = wide ? Math.round(w * 0.58) - 2 * z.pad : inner;
    const th = h - 2 * z.pad - logoH(z.logo, true) - btnH - 2 * gap;
    body = (
      <div style={{ display: "flex", width: w, height: h, position: "relative" }}>
        <img src={a.photo} width={w} height={h} style={{ position: "absolute", left: 0, top: 0, width: w, height: h, objectFit: "cover" }} />
        <div style={{ position: "absolute", left: 0, top: 0, width: w, height: h, display: "flex", backgroundImage: wide ? `linear-gradient(90deg, ${rgba(pal.deep, 0.95)} 0%, ${rgba(pal.deep, 0.85)} 48%, ${rgba(pal.deep, 0)} 78%)` : `linear-gradient(0deg, ${rgba(pal.deep, 0.96)} 0%, ${rgba(pal.deep, 0.82)} 52%, ${rgba(pal.deep, 0.08)} 100%)` }} />
        <div style={{ position: "absolute", left: 0, top: 0, width: wide ? Math.round(w * 0.58) : w, height: h, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: z.pad }}>
          <Logo src={a.logo} name={a.name} size={z.logo} onDark font={f.head} maxW={tw} />
          <div style={{ display: "flex", flexDirection: "column", gap }}>{textBlock(tw, th, "#ffffff", "rgba(255,255,255,0.88)")}{btn}</div>
        </div>
      </div>
    );
  } else if (variant === 1 && a.photo) {
    // Split: a solid brand panel with the words, the photo beside or above it.
    const side = kind === "wide";
    const ph = side ? h : Math.round(h * (kind === "box" ? 0.34 : 0.38));
    const pw = side ? Math.round(w * 0.42) : w;
    const lsize = Math.round(z.logo * (kind === "box" ? 0.72 : 0.85));
    const tw = side ? w - pw - 2 * z.pad : inner;
    const th = (side ? h : h - ph) - 2 * z.pad - logoH(lsize, true) - btnH - 2 * gap;
    const fg = onColor(pal.primary);
    body = (
      <div style={{ display: "flex", flexDirection: side ? "row-reverse" : "column", width: w, height: h, background: pal.primary, position: "relative" }}>
        <img src={a.photo} width={pw} height={ph} style={{ width: pw, height: ph, objectFit: "cover" }} />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: side ? w - pw : w, height: side ? h : h - ph, padding: z.pad }}>
          <Logo src={a.logo} name={a.name} size={lsize} onDark font={f.head} maxW={tw} />
          <div style={{ display: "flex", flexDirection: "column", gap }}>{textBlock(tw, th, fg, fg === "#ffffff" ? "rgba(255,255,255,0.86)" : "rgba(17,20,24,0.75)", kind !== "box")}{btn}</div>
        </div>
        <div style={{ position: "absolute", display: "flex", left: side ? w - pw - 5 : 0, top: side ? 0 : ph - 4, width: side ? 5 : w, height: side ? h : 4, background: pal.button }} />
      </div>
    );
  } else {
    // Colour block (3, no photo on the site), type on white (2) or on a brand tint (4).
    const block = variant === 3;
    const bg = variant === 4 ? pal.tint : "#ffffff";
    const wide = kind === "wide";
    const bar = Math.round(z.pad * 0.35);
    const tw = wide ? Math.round(w * 0.56) : inner;
    const th = wide ? h - 2 * z.pad - btnH - gap : h - 2 * z.pad - logoH(z.logo, block) - btnH - 3 * gap - bar;
    const headColor = block ? "#ffffff" : pal.primary;
    body = (
      <div style={{ display: "flex", flexDirection: wide ? "row" : "column", alignItems: wide ? "center" : "flex-start", justifyContent: "space-between", width: w, height: h, padding: z.pad, position: "relative",
        ...(block ? { backgroundImage: `linear-gradient(135deg, ${pal.primary} 0%, ${pal.deep} 100%)` } : { background: bg }),
        ...(!block ? (wide ? { borderLeft: `${bar}px solid ${pal.primary}` } : { borderTop: `${bar}px solid ${pal.primary}` }) : {}) }}>
        {!block ? <div style={{ position: "absolute", display: "flex", right: -Math.round(Math.min(w, h) * 0.25), bottom: -Math.round(Math.min(w, h) * 0.25), width: Math.round(Math.min(w, h) * 0.8), height: Math.round(Math.min(w, h) * 0.8), borderRadius: 9999, background: rgba(pal.primary, 0.07) }} /> : null}
        <Logo src={a.logo} name={a.name} size={z.logo} onDark={block} font={f.head} maxW={wide ? Math.round(w * 0.3) : inner} />
        <div style={{ display: "flex", flexDirection: "column", gap }}>
          {textBlock(tw, th, headColor, block ? "rgba(255,255,255,0.86)" : "#3B4452")}
          {block ? btn : btnDark}
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", width: w, height: h, position: "relative", overflow: "hidden", background: "#ffffff", border: "1px solid rgba(0,0,0,0.08)" }}>
      {body}
      {a.watermark ? <Watermark w={w} h={h} lang={a.lang} /> : null}
    </div>
  );
}
