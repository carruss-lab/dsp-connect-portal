import { SITE_URL } from "./seo";

// The fictional client whose sample banners are shown on each industry page (real ad studio output; the images
// live in public/samples/<dir>/{en,es}-WxH.webp). Used by the page, its structured data and llms.txt.
export const SAMPLE_SIZES: [number, number][] = [[300, 250], [728, 90], [160, 600], [300, 600], [320, 50], [970, 250]];
export const INDUSTRY_SAMPLES: Record<string, { dir: string; en: [string, string]; es: [string, string] }> = {
  healthcare: { dir: "saguaro-smile", en: ["Saguaro Smile Studio", "a dental practice in Phoenix"], es: ["Saguaro Smile Studio", "un consultorio dental en Phoenix"] },
  legal: { dir: "copperline-law", en: ["Copperline Family Law", "a family law firm in Mesa"], es: ["Copperline Family Law", "un bufete de derecho familiar en Mesa"] },
  "financial-services": { dir: "tallwood-retirement", en: ["Tallwood Retirement Partners", "a retirement planning firm in Scottsdale"], es: ["Tallwood Retirement Partners", "una firma de planificación de jubilación en Scottsdale"] },
  automotive: { dir: "sunvale-motors", en: ["Sunvale Motors", "a used car dealership in Chandler"], es: ["Sunvale Motors", "un concesionario de autos usados en Chandler"] },
  "real-estate": { dir: "palo-verde-homes", en: ["Palo Verde Home Group", "a real estate team in Gilbert"], es: ["Palo Verde Home Group", "un equipo inmobiliario en Gilbert"] },
  "home-services": { dir: "northpeak-air", en: ["Northpeak Air & Plumbing", "an AC and plumbing company in Glendale"], es: ["Northpeak Air & Plumbing", "una empresa de aire acondicionado y plomería en Glendale"] },
  franchise: { dir: "juniper-juice", en: ["Juniper Juice Co.", "a juice bar brand with 7 locations"], es: ["Juniper Juice Co.", "una marca de jugos con 7 locales"] },
  hospitality: { dir: "casa-pima", en: ["Casa Pima Resort", "a boutique resort in Tucson"], es: ["Casa Pima Resort", "un resort boutique en Tucson"] },
  political: { dir: "riverbend-parks", en: ["Yes on Prop 14", "a local ballot measure campaign"], es: ["Sí a la Prop 14", "la campaña de una medida local"] },
};


/** The industry page's sample banners as ImageObjects, for its structured data. */
export function sampleImages(slug: string, lang: "en" | "es") {
  const s = INDUSTRY_SAMPLES[slug];
  if (!s) return [];
  const [name, what] = lang === "es" ? s.es : s.en;
  return SAMPLE_SIZES.map(([w, h]) => ({
    "@type": "ImageObject", contentUrl: `${SITE_URL}/samples/${s.dir}/${lang}-${w}x${h}.webp`, width: w, height: h, encodingFormat: "image/webp", inLanguage: lang === "es" ? "es-US" : "en-US",
    name: lang === "es" ? `Banner de muestra de ${w}×${h} para ${name}` : `Sample ${w}×${h} banner ad for ${name}`,
    caption: lang === "es" ? `Anuncio de muestra de nuestro estudio para ${name} (${what}), un cliente ficticio.` : `Sample ad from our ad studio for ${name} (${what}), a fictional client.`,
  }));
}
