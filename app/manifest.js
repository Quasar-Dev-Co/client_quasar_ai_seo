// Web app manifest (served at /manifest.webmanifest): makes the portal installable as an app.
export default function manifest() {
  return {
    id: "/",
    name: "QuasarAISEO Visibility",
    short_name: "QuasarAISEO",
    description: "Klantportaal voor uw zichtbaarheid in Google en AI-antwoorden: resultaten, content, verbeteringen en vragen.",
    lang: "nl",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    // A link from the email opens in the app that is already open, instead of a second window.
    launch_handler: { client_mode: ["navigate-existing", "auto"] },
    orientation: "any",
    background_color: "#F5F7F9",
    theme_color: "#D11F76",
    categories: ["business", "productivity"],
    prefer_related_applications: false,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    screenshots: [
      { src: "/screenshots/wide.png", sizes: "1280x800", type: "image/png", form_factor: "wide", label: "Overzicht op desktop" },
      { src: "/screenshots/narrow.png", sizes: "390x844", type: "image/png", form_factor: "narrow", label: "Overzicht op mobiel" },
    ],
    shortcuts: [
      { name: "Resultaten", short_name: "Resultaten", url: "/results", icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }] },
      { name: "Content", short_name: "Content", url: "/content", icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }] },
      { name: "Vragen", short_name: "Vragen", url: "/comments", icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }] },
    ],
  };
}
