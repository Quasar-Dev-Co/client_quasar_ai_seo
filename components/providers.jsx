"use client";
import { Provider } from "react-redux";
import { useEffect, useState } from "react";
import { STORAGE_KEY as KEY } from "@/lib/utils";
import { makeStore, hydrate, load, persisted, signedOut } from "@/features/portal";

const FRESH_MS = 60_000;

export function Providers({ children }) {
  const [store] = useState(makeStore);
  useEffect(() => {
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(KEY) || "{}");
      localStorage.removeItem("quasar-portal-v1"); // the prototype's sample data
    } catch { /* unreadable storage: start fresh */ }

    // Load when someone signs in or chooses another website, and again when they come back to the tab.
    let user = null, siteId = null, at = 0;
    const refresh = () => { at = Date.now(); store.dispatch(load()); };
    const sync = () => {
      const state = store.getState().portal;
      document.documentElement.lang = state.lang;
      document.documentElement.classList.toggle("dark", state.theme === "dark");
      try { localStorage.setItem(KEY, JSON.stringify(persisted(state))); } catch { /* private mode */ }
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
    // Signing out in one tab signs out the others.
    const onStorage = e => { if (e.key === KEY && signedInNow() && !JSON.parse(e.newValue || "{}").token) store.dispatch(signedOut()); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", refreshIfSignedIn);
    window.addEventListener("storage", onStorage);
    function refreshIfSignedIn() { if (signedInNow()) refresh(); }
    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", refreshIfSignedIn);
      window.removeEventListener("storage", onStorage);
    };
  }, [store]);
  return <Provider store={store}>{children}</Provider>;
}
