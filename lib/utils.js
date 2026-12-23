import { clsx } from "clsx";
/** Everything the app remembers in the browser: login, language, theme and the last numbers. */
export const STORAGE_KEY = "quasar-portal-v2";
/** A link visit, kept in this browser tab only (sessionStorage). */
export const SESSION_KEY = STORAGE_KEY + "-session";
/** The same, kept by the installed app (localStorage). Browser tabs never read it, so they still need the link. */
export const APP_KEY = STORAGE_KEY + "-app";
/** Running as an installed app (desktop, Mac, iPhone, Android), not in a browser tab. */
export const isInstalledApp = () =>
  typeof window !== "undefined" &&
  (["standalone", "minimal-ui", "window-controls-overlay"].some(mode => window.matchMedia(`(display-mode: ${mode})`).matches) || window.navigator.standalone === true);
export const cn = (...inputs) => clsx(inputs);
