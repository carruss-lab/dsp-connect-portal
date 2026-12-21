import type { Metadata } from "next";
import Script from "next/script";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import { Analytics } from "@vercel/analytics/next";
import Intercom from "@/components/Intercom";
import SolPrompts from "@/components/SolPrompts";
import NewsBar from "@/components/NewsBar";
import { NEWS } from "@/lib/news";
import { SITE_URL } from "@/lib/seo";
import "../globals.css";
import { lang as rootLang } from "next/root-params";
import LanguageHint from "@/components/LanguageHint";

// Google Analytics runs on the live site only, so test visits do not count.
const GA_ID = process.env.VERCEL_ENV === "production" ? "G-EW1FDG4CE8" : "";
const META_PIXEL_ID = process.env.VERCEL_ENV === "production" ? "1205785158686266" : "";

// PartnerStack: records which partner link a visitor came from, so their sign-up and payments are credited.
const PARTNERSTACK = `(function(){var gs=document.createElement("script");gs.src="https://get.getdspconnect.com/pr/js";gs.type="text/javascript";gs.async=true;gs.onload=gs.onreadystatechange=function(){var rs=this.readyState;if(rs&&rs!=="complete"&&rs!=="loaded")return;try{growsumo._initialize("pk_R4Vzb2YOLhyQSCiQFbeUilKCs7ACDmwL",["join.getdspconnect.com","dspconnect.partnerlinks.io","get.getdspconnect.com"]);if(typeof growsumoInit==="function"){growsumoInit();}}catch(e){}};var s=document.getElementsByTagName("script")[0];s.parentNode.insertBefore(gs,s);})();`;

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const es = (await params).lang === "es";
  return {
    title: {
      default: es ? "DSP Connect | Publicidad programática sin contrato empresarial" : "DSP Connect | Enterprise programmatic advertising, without the enterprise contract",
      template: "%s | DSP Connect",
    },
    description: es
      ? "TV por streaming, apps y sitios web en más de 50 exchanges, para cualquier negocio desde $750. Lo configuramos por usted, activo en 14 días. Sin contrato."
      : "Streaming TV, apps and websites across 50+ ad exchanges, open to any business from a $750 ad budget. Set up for you, live within 14 days. No contract.",
    metadataBase: new URL(SITE_URL),
    openGraph: { type: "website", siteName: "DSP Connect", locale: es ? "es_US" : "en_US", images: [{ url: "/og", width: 1200, height: 630, alt: es ? "DSP Connect. Configuración hecha por nosotros." : "DSP Connect. Done-for-you setup." }] },
    twitter: { card: "summary_large_image", images: ["/og"] },
  };
}

export function generateStaticParams() { return [{ lang: "en" }, { lang: "es" }]; }
export const dynamicParams = false;

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const lang = (await rootLang()) === "es" ? "es" : "en";
  return (
    <html lang={lang}>
      <head>
        <script id="partnerstack" dangerouslySetInnerHTML={{ __html: PARTNERSTACK }} />
      </head>
      <body>
        <NewsBar items={NEWS.map((n) => ({ slug: n.slug, date: n.date, en: n.en.title, es: n.es.title }))} />
        {children}
        <LanguageHint />
        <Intercom />
        <SolPrompts />
        <Analytics />
        {GA_ID && (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
            <Script id="ga" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_ID}');`}
            </Script>
          </>
        )}
        {META_PIXEL_ID && (
          <Script id="meta-pixel" strategy="afterInteractive">
            {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${META_PIXEL_ID}');fbq('track','PageView');`}
          </Script>
        )}
      </body>
    </html>
  );
}
