"use client";
import { Provider } from "react-redux";
import { useEffect, useState } from "react";
import { APP_KEY, SESSION_KEY, STORAGE_KEY as KEY, isInstalledApp } from "@/lib/utils";
import { makeStore, hydrate, load, persisted } from "@/features/portal";

const FRESH_MS = 60_000;
// Security: only the emailed link opens a website's results. The visit is kept in this tab only
// (sessionStorage), so a new tab, window or browser start shows /enquiries again. Language, theme
// and period are just preferences and stay in localStorage. The installed app is the exception: it
// keeps the visit (APP_KEY), because an app has no email link to open it with each time.
const prefsOf = ({ lang, theme, period }) => ({ lang, theme, period });

export function Providers({ children }) {
  const [store] = useState(makeStore);
  useEffect(() => {
    let saved = {};
    try {
      // Never the login from localStorage: older versions kept it there for 30 days.
      let visit = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "{}");
      if (!visit.token && isInstalledApp()) visit = JSON.parse(localStorage.getItem(APP_KEY) || "{}");
      saved = { ...prefsOf(JSON.parse(localStorage.getItem(KEY) || "{}")), ...visit };
      localStorage.removeItem("quasar-portal-v1"); // the prototype's sample data
    } catch { /* unreadable storage: start fresh */ }

    // Load when someone signs in or chooses another website, and again when they come back to the tab.
    let user = null, siteId = null, at = 0;
    const refresh = () => { at = Date.now(); store.dispatch(load()); };
    const sync = () => {
      const state = store.getState().portal;
      document.documentElement.lang = state.lang;
      document.documentElement.classList.toggle("dark", state.theme === "dark");
      try {
        const kept = persisted(state);
        localStorage.setItem(KEY, JSON.stringify(prefsOf(kept)));
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(kept));
        if (isInstalledApp()) {
          if (kept.token) localStorage.setItem(APP_KEY, JSON.stringify(kept));
          else localStorage.removeItem(APP_KEY); // the link ended: the app shows /enquiries too
        }
      } catch { /* private mode */ }
      const now = state.token ? state.user.id : null;
      // The first load picks a website itself (from none to one); that is not a new choice.
      const wanted = now && (now !== user || (siteId && state.siteId && state.siteId !== siteId));
      user = now;
      siteId = state.siteId;
      if (wanted) refresh();
    };
    const unsubscribe = store.subscribe(sync);
    store.dispatch(hydrate(saved));

    const signedInNow = () => !!store.getState().portal.token;
    const onVisible = () => { if (!document.hidden && signedInNow() && Date.now() - at > FRESH_MS) refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", refreshIfSignedIn);
    function refreshIfSignedIn() { if (signedInNow()) refresh(); }
    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", refreshIfSignedIn);
    };
  }, [store]);
  return <Provider store={store}>{children}</Provider>;
}
