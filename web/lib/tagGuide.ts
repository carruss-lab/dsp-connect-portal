import type { Lang } from "./i18n";

// Sol's tag install guide: where the tracking tag goes on each website builder, one small step at a time.
// Menu names are the builders' own. When a builder renames a menu, change it here only.

export type GuideKey = "tag_manager" | "Shopify" | "WordPress" | "Wix" | "Squarespace" | "Webflow" | "BigCommerce" | "GoDaddy" | "other";
type Text = { en: string; es: string };
export type Guide = {
  /** How the builder is named to the client. */
  name: Text;
  /** One line before the steps: how long it takes and what plan it needs, if any. */
  intro: Text;
  steps: { title: Text; body: Text }[];
  /** How to take it back out. Shown before they start, so nobody is afraid to begin. */
  undo: Text;
  /** False when the builder has no safe place for a site-wide tag: the team arranges it with them instead. */
  selfServe: boolean;
};

const PASTE: Text = { en: "Copy your tag with the button on this page, then paste it in the box.", es: "Copie su etiqueta con el botón de esta página y péguela en el recuadro." };

export const GUIDES: Record<GuideKey, Guide> = {
  tag_manager: {
    name: { en: "Google Tag Manager", es: "Google Tag Manager" },
    intro: { en: "Your website already uses Google Tag Manager, which is the safest place for a tag: it sits apart from your pages, and every change can be rolled back. About five minutes.", es: "Su sitio web ya usa Google Tag Manager, que es el lugar más seguro para una etiqueta: está separado de sus páginas y cada cambio se puede revertir. Unos cinco minutos." },
    steps: [
      { title: { en: "Open Tag Manager", es: "Abra Tag Manager" }, body: { en: "Go to tagmanager.google.com, sign in, and click the container for your website.", es: "Vaya a tagmanager.google.com, inicie sesión y haga clic en el contenedor de su sitio web." } },
      { title: { en: "Start a new tag", es: "Cree una etiqueta nueva" }, body: { en: "Click Tags, then New. Name it “DSP Connect”. Click Tag Configuration and choose Custom HTML.", es: "Haga clic en Etiquetas y luego en Nueva. Póngale el nombre “DSP Connect”. Haga clic en Configuración de la etiqueta y elija HTML personalizado." } },
      { title: { en: "Paste your tag", es: "Pegue su etiqueta" }, body: PASTE },
      { title: { en: "Choose where it runs", es: "Elija dónde se activa" }, body: { en: "Click Triggering, choose All Pages, then click Save.", es: "Haga clic en Activación, elija All Pages (Todas las páginas) y luego haga clic en Guardar." } },
      { title: { en: "Publish", es: "Publique" }, body: { en: "Click Submit at the top right, then Publish. Nothing changes on your website until you do this.", es: "Haga clic en Enviar, arriba a la derecha, y luego en Publicar. Nada cambia en su sitio web hasta que lo haga." } },
    ],
    undo: { en: "To undo it: open Versions in Tag Manager and publish the version from before, or delete the “DSP Connect” tag and publish.", es: "Para deshacerlo: abra Versiones en Tag Manager y publique la versión anterior, o borre la etiqueta “DSP Connect” y publique." },
    selfServe: true,
  },
  Shopify: {
    name: { en: "Shopify", es: "Shopify" },
    intro: { en: "Your store runs on Shopify. The tag goes in one place in your theme. About five minutes.", es: "Su tienda funciona con Shopify. La etiqueta va en un solo lugar de su tema. Unos cinco minutos." },
    steps: [
      { title: { en: "Open your theme's code", es: "Abra el código de su tema" }, body: { en: "In your Shopify admin go to Online Store, then Themes. Next to your current theme click the three dots, then Edit code.", es: "En su panel de Shopify vaya a Tienda online y luego a Temas. Junto a su tema actual haga clic en los tres puntos y luego en Editar código." } },
      { title: { en: "Open theme.liquid", es: "Abra theme.liquid" }, body: { en: "In the list on the left, under Layout, click theme.liquid.", es: "En la lista de la izquierda, en Layout (Diseño), haga clic en theme.liquid." } },
      { title: { en: "Paste your tag", es: "Pegue su etiqueta" }, body: { en: "Find the line that says </head> (use Ctrl+F or Cmd+F). Click just before it, press Enter to make an empty line, and paste your tag there.", es: "Busque la línea que dice </head> (use Ctrl+F o Cmd+F). Haga clic justo antes, presione Enter para dejar una línea vacía y pegue ahí su etiqueta." } },
      { title: { en: "Save", es: "Guarde" }, body: { en: "Click Save at the top right. That is all.", es: "Haga clic en Guardar, arriba a la derecha. Eso es todo." } },
    ],
    undo: { en: "To undo it: open theme.liquid again, delete the lines you pasted and save. Shopify also keeps older versions of the file you can go back to.", es: "Para deshacerlo: abra theme.liquid de nuevo, borre las líneas que pegó y guarde. Shopify también conserva versiones anteriores del archivo a las que puede volver." },
    selfServe: true,
  },
  WordPress: {
    name: { en: "WordPress", es: "WordPress" },
    intro: { en: "Your website runs on WordPress. A free plugin gives you a box to paste the tag in, so you never touch your theme. About five minutes.", es: "Su sitio web funciona con WordPress. Un plugin gratuito le da un recuadro para pegar la etiqueta, así no toca su tema. Unos cinco minutos." },
    steps: [
      { title: { en: "Add the plugin", es: "Agregue el plugin" }, body: { en: "In your WordPress dashboard go to Plugins, then Add New. Search for “WPCode”, click Install Now, then Activate. If you already have a header and footer code plugin, use that one.", es: "En su panel de WordPress vaya a Plugins y luego a Añadir nuevo. Busque “WPCode”, haga clic en Instalar ahora y luego en Activar. Si ya tiene un plugin para código de encabezado y pie, use ese." } },
      { title: { en: "Open Header & Footer", es: "Abra Header & Footer" }, body: { en: "In the left menu click Code Snippets, then Header & Footer.", es: "En el menú de la izquierda haga clic en Code Snippets y luego en Header & Footer." } },
      { title: { en: "Paste your tag", es: "Pegue su etiqueta" }, body: { en: "Copy your tag with the button on this page and paste it in the Header box.", es: "Copie su etiqueta con el botón de esta página y péguela en el recuadro Header." } },
      { title: { en: "Save", es: "Guarde" }, body: { en: "Click Save Changes. If your site uses a caching plugin, clear its cache so the change shows.", es: "Haga clic en Save Changes (Guardar cambios). Si su sitio usa un plugin de caché, vacíe la caché para que se vea el cambio." } },
    ],
    undo: { en: "To undo it: delete what you pasted from the Header box and save.", es: "Para deshacerlo: borre lo que pegó en el recuadro Header y guarde." },
    selfServe: true,
  },
  Wix: {
    name: { en: "Wix", es: "Wix" },
    intro: { en: "Your website runs on Wix. Wix has a Custom Code setting for this; your site needs to be published with your own domain connected. About five minutes.", es: "Su sitio web funciona con Wix. Wix tiene un ajuste de Código personalizado para esto; su sitio debe estar publicado y con su propio dominio conectado. Unos cinco minutos." },
    steps: [
      { title: { en: "Open Custom Code", es: "Abra Código personalizado" }, body: { en: "In your Wix dashboard go to Settings. In the “Development & integrations” section, click Custom Code.", es: "En su panel de Wix vaya a Ajustes. En la sección “Desarrollo e integraciones”, haga clic en Código personalizado." } },
      { title: { en: "Add the code", es: "Agregue el código" }, body: { en: "Click “+ Add Custom Code” at the top right. Copy your tag with the button on this page and paste it in the box. Name it “DSP Connect”.", es: "Haga clic en “+ Agregar código personalizado”, arriba a la derecha. Copie su etiqueta con el botón de esta página y péguela en el recuadro. Póngale el nombre “DSP Connect”." } },
      { title: { en: "Choose where it goes", es: "Elija dónde va" }, body: { en: "Under “Add Code to Pages” choose All pages. Under “Place Code in” choose Head.", es: "En “Agregar código a las páginas” elija Todas las páginas. En “Colocar código en” elija Head." } },
      { title: { en: "Apply", es: "Aplique" }, body: { en: "Click Apply. That is all.", es: "Haga clic en Aplicar. Eso es todo." } },
    ],
    undo: { en: "To undo it: go back to Custom Code and delete the “DSP Connect” entry, or switch it off.", es: "Para deshacerlo: vuelva a Código personalizado y borre la entrada “DSP Connect”, o desactívela." },
    selfServe: true,
  },
  Squarespace: {
    name: { en: "Squarespace", es: "Squarespace" },
    intro: { en: "Your website runs on Squarespace. It has a Code Injection setting for this, which Squarespace includes on some plans only. If you do not see it, tell Sol and we will find another way. About three minutes.", es: "Su sitio web funciona con Squarespace. Tiene un ajuste de Inyección de código para esto, que Squarespace incluye solo en algunos planes. Si no lo ve, avísele a Sol y buscamos otra forma. Unos tres minutos." },
    steps: [
      { title: { en: "Open Code Injection", es: "Abra Inyección de código" }, body: { en: "In your Squarespace site open Website, then Pages. Scroll to the bottom of the pages list, click Custom Code, then Code Injection. (On some sites it is under Settings, then Advanced.)", es: "En su sitio de Squarespace abra Sitio web y luego Páginas. Baje hasta el final de la lista de páginas, haga clic en Código personalizado y luego en Inyección de código. (En algunos sitios está en Ajustes y luego Avanzado.)" } },
      { title: { en: "Paste your tag", es: "Pegue su etiqueta" }, body: { en: "Copy your tag with the button on this page and paste it in the Header box.", es: "Copie su etiqueta con el botón de esta página y péguela en el recuadro Header (Encabezado)." } },
      { title: { en: "Save", es: "Guarde" }, body: { en: "Click Save. That is all.", es: "Haga clic en Guardar. Eso es todo." } },
    ],
    undo: { en: "To undo it: delete what you pasted from the Header box and save.", es: "Para deshacerlo: borre lo que pegó en el recuadro Header y guarde." },
    selfServe: true,
  },
  Webflow: {
    name: { en: "Webflow", es: "Webflow" },
    intro: { en: "Your website runs on Webflow. The tag goes in your site's Custom Code setting, which needs a paid site plan. About three minutes.", es: "Su sitio web funciona con Webflow. La etiqueta va en el ajuste Custom Code de su sitio, que requiere un plan de sitio de pago. Unos tres minutos." },
    steps: [
      { title: { en: "Open Custom Code", es: "Abra Custom Code" }, body: { en: "Open your site's Settings in Webflow and click the Custom Code tab.", es: "Abra los ajustes (Settings) de su sitio en Webflow y haga clic en la pestaña Custom Code." } },
      { title: { en: "Paste your tag", es: "Pegue su etiqueta" }, body: { en: "Copy your tag with the button on this page and paste it in the Head Code box. Click Save Changes.", es: "Copie su etiqueta con el botón de esta página y péguela en el recuadro Head Code. Haga clic en Save Changes." } },
      { title: { en: "Publish", es: "Publique" }, body: { en: "Click Publish and publish to your live domain. Nothing changes on your website until you do this.", es: "Haga clic en Publish y publique en su dominio. Nada cambia en su sitio web hasta que lo haga." } },
    ],
    undo: { en: "To undo it: delete what you pasted from the Head Code box, save and publish again.", es: "Para deshacerlo: borre lo que pegó en el recuadro Head Code, guarde y publique de nuevo." },
    selfServe: true,
  },
  BigCommerce: {
    name: { en: "BigCommerce", es: "BigCommerce" },
    intro: { en: "Your store runs on BigCommerce. Its Script Manager is made for this. About five minutes.", es: "Su tienda funciona con BigCommerce. Su Script Manager está hecho para esto. Unos cinco minutos." },
    steps: [
      { title: { en: "Open Script Manager", es: "Abra Script Manager" }, body: { en: "In your BigCommerce control panel go to Storefront, then Script Manager, and click Create a Script.", es: "En su panel de BigCommerce vaya a Storefront, luego a Script Manager, y haga clic en Create a Script." } },
      { title: { en: "Set where it runs", es: "Indique dónde se activa" }, body: { en: "Name it “DSP Connect”. Placement: Head. Location: All pages. Script category: Analytics. Script type: Script.", es: "Póngale el nombre “DSP Connect”. Placement: Head. Location: All pages. Script category: Analytics. Script type: Script." } },
      { title: { en: "Paste your tag", es: "Pegue su etiqueta" }, body: PASTE },
      { title: { en: "Save", es: "Guarde" }, body: { en: "Click Save. That is all.", es: "Haga clic en Save. Eso es todo." } },
    ],
    undo: { en: "To undo it: open Script Manager and delete the “DSP Connect” script.", es: "Para deshacerlo: abra Script Manager y borre el script “DSP Connect”." },
    selfServe: true,
  },
  GoDaddy: {
    name: { en: "GoDaddy Website Builder", es: "el creador de sitios de GoDaddy" },
    intro: { en: "Your website was made with GoDaddy's website builder, which has no place for a tag that runs on every page. You do not need to do anything here: tell Sol and our team will arrange it with you.", es: "Su sitio web se hizo con el creador de sitios de GoDaddy, que no tiene un lugar para una etiqueta que funcione en todas las páginas. No necesita hacer nada aquí: avísele a Sol y nuestro equipo lo coordina con usted." },
    steps: [],
    undo: { en: "", es: "" },
    selfServe: false,
  },
  other: {
    name: { en: "your website", es: "su sitio web" },
    intro: { en: "We could not tell which website builder you use, so here is the general way. If someone else looks after your website, send them the tag with the button below instead.", es: "No pudimos identificar con qué creador de sitios trabaja, así que aquí va la forma general. Si otra persona se encarga de su sitio web, mejor envíele la etiqueta con el botón de abajo." },
    steps: [
      { title: { en: "Find where header code goes", es: "Busque dónde va el código de encabezado" }, body: { en: "In your website's settings look for “Custom code”, “Header code”, “Code injection” or “Tracking code”. It is usually under Settings or Advanced.", es: "En los ajustes de su sitio web busque “Código personalizado”, “Código de encabezado”, “Inyección de código” o “Código de seguimiento”. Suele estar en Ajustes o Avanzado." } },
      { title: { en: "Paste your tag", es: "Pegue su etiqueta" }, body: { en: "Copy your tag with the button on this page and paste it in the header box, so it loads on every page. If you edit the pages' code yourself, it goes just before </head>.", es: "Copie su etiqueta con el botón de esta página y péguela en el recuadro de encabezado, para que cargue en todas las páginas. Si usted edita el código de las páginas, va justo antes de </head>." } },
      { title: { en: "Save and publish", es: "Guarde y publique" }, body: { en: "Save, and publish if your builder asks you to.", es: "Guarde, y publique si su creador de sitios se lo pide." } },
    ],
    undo: { en: "To undo it: delete what you pasted and save.", es: "Para deshacerlo: borre lo que pegó y guarde." },
    selfServe: true,
  },
};

/** Which guide fits: Tag Manager first when the site already has it (the safest route), otherwise the builder's own. */
export function guideFor(platform: string | null, tagManager: boolean): GuideKey {
  if (tagManager) return "tag_manager";
  return platform && platform in GUIDES ? (platform as GuideKey) : "other";
}

/** The whole guide as plain text, for the "send this to my web person" email. */
export function guideText(key: GuideKey, lang: Lang, snippet: string, business: string): string {
  const g = GUIDES[key];
  const es = lang === "es";
  const head = es
    ? `Hola,\n\nNecesito agregar una etiqueta de seguimiento al sitio web de ${business || "mi negocio"}, en todas las páginas, dentro del <head>. Solo cuenta las visitas y los resultados de nuestros anuncios; no cambia nada de lo que se ve.`
    : `Hi,\n\nI need one tracking tag added to the ${business || "my business"} website, on every page, inside the <head>. It only counts the visits and results our ads produce; it changes nothing people see.`;
  const steps = g.selfServe && g.steps.length ? `\n\n${es ? "Pasos para" : "Steps for"} ${g.name[lang]}:\n${g.steps.map((s, i) => `${i + 1}. ${s.title[lang]}: ${s.body[lang]}`).join("\n")}` : "";
  const tag = `\n\n${es ? "La etiqueta" : "The tag"}:\n\n${snippet}`;
  const end = es ? "\n\n¿Me avisa cuando esté lista? Gracias." : "\n\nCould you tell me when it is on? Thank you.";
  return head + steps + tag + end;
}
