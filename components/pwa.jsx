"use client";
import { useState, useSyncExternalStore } from "react";
import Image from "next/image";
import * as Dialog from "@radix-ui/react-dialog";
import { Icon } from "@/components/icons";
import { APP_KEY, SESSION_KEY } from "@/lib/utils";

/* ---------- service worker ---------- */
export function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  if (process.env.NODE_ENV !== "production") {
    // A worker left over from a production run would serve stale files during development.
    navigator.serviceWorker.getRegistrations().then(list => list.forEach(r => r.unregister()));
    return;
  }
  navigator.serviceWorker.register(`/sw.js?v=${process.env.NEXT_PUBLIC_BUILD_ID}`, { scope: "/", updateViaCache: "none" }).catch(() => {});
}

/* ---------- install state ---------- */
// The new app window starts without this tab's visit: hand it over, so the app opens the results directly.
// (iPhone and Mac Safari keep app storage apart; there the app asks for the link once instead.)
function keepForApp() { try { const visit = sessionStorage.getItem(SESSION_KEY); if (visit && JSON.parse(visit).token) localStorage.setItem(APP_KEY, visit); } catch { /* private mode */ } }

// Chrome, Edge and Android fire `beforeinstallprompt`; it can come before React mounts, so listen at module load.
let deferred = null, installed = false, snap = null;
const listeners = new Set();
const SERVER = { canPrompt: false, manual: null, standalone: false };
function compute() {
  const standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const ua = navigator.userAgent;
  const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const macSafari = !ios && /Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Edg|OPR|Firefox/.test(ua);
  const firefox = /Firefox|FxiOS/.test(ua), android = /Android/i.test(ua);
  const done = standalone || installed;
  // Safari and Firefox have no install prompt: those users get step-by-step instructions instead.
  const manual = done || deferred ? null : ios ? "ios" : macSafari ? "mac" : firefox ? (android ? "android" : "firefox") : null;
  return { canPrompt: !!deferred && !done, manual, standalone };
}
const emit = () => { snap = compute(); listeners.forEach(l => l()); };
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; emit(); });
  window.addEventListener("appinstalled", () => { keepForApp(); deferred = null; installed = true; emit(); });
}
const subscribe = l => { listeners.add(l); return () => listeners.delete(l); };
export const useInstall = () => useSyncExternalStore(subscribe, () => (snap ??= compute()), () => SERVER);

async function promptInstall() {
  if (!deferred) return false;
  const e = deferred;
  keepForApp(); // before the app window opens
  e.prompt();
  const { outcome } = await e.userChoice;
  deferred = null;
  if (outcome === "accepted") installed = true;
  else try { localStorage.removeItem(APP_KEY); } catch { /* private mode */ }
  emit();
  return outcome === "accepted";
}

/* ---------- online state ---------- */
const subscribeOnline = l => { window.addEventListener("online", l); window.addEventListener("offline", l); return () => { window.removeEventListener("online", l); window.removeEventListener("offline", l); }; };
export const useOnline = () => useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);

/* ---------- "later" on the mobile install card: hide it for a week ---------- */
const LATER_KEY = "quasar-install-later";
const WEEK = 7 * 24 * 3600 * 1000;
const laterListeners = new Set();
const subscribeLater = l => { laterListeners.add(l); return () => laterListeners.delete(l); };
const readLater = () => { try { return Date.now() - Number(localStorage.getItem(LATER_KEY) || 0) < WEEK; } catch { return false; } };
const setLater = () => { try { localStorage.setItem(LATER_KEY, String(Date.now())); } catch { /* private mode */ } laterListeners.forEach(l => l()); };
const useLater = () => useSyncExternalStore(subscribeLater, readLater, () => true);

/* ---------- UI ---------- */
function useInstallAction(t, toast) {
  const install = useInstall();
  const [guide, setGuide] = useState(false);
  const available = install.canPrompt || !!install.manual;
  const start = async () => {
    if (install.canPrompt) { if (await promptInstall()) toast(t("install.done")); }
    else setGuide(true);
  };
  const dialog = guide && <InstallGuide mode={install.manual} t={t} close={() => setGuide(false)} />;
  return { available, start, dialog };
}

/** Sidebar button (desktop and tablet landscape). */
export function InstallButton({ t, toast }) {
  const { available, start, dialog } = useInstallAction(t, toast);
  if (!available) return null;
  return <><button className="side-link" onClick={start}><Icon name="download" /> {t("install.btn")}</button>{dialog}</>;
}

/** Card at the top of the overview on phones and tablets, where there is no sidebar. */
export function InstallCard({ t, toast }) {
  const { available, start, dialog } = useInstallAction(t, toast);
  const later = useLater();
  if (!available || later) return dialog || null;
  return (
    <>
      <div className="card install-card">
        <Image className="app-ic" src="/icons/icon-192.png" alt="" width={48} height={48} />
        <div className="body"><div className="t">{t("install.title")}</div><div className="s">{t("install.body")}</div></div>
        <div className="acts">
          <button className="btn ghost sm" onClick={setLater}>{t("install.later")}</button>
          <button className="btn sm primary" onClick={start}><Icon name="download" /> {t("install.short")}</button>
        </div>
      </div>
      {dialog}
    </>
  );
}

function Rich({ s }) {
  return s.split(/<b>(.*?)<\/b>/g).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part));
}
function InstallGuide({ mode, t, close }) {
  const steps = {
    mac: [["file", "install.mac.1"], ["plusSquare", "install.mac.2"]],
    ios: [["share", "install.ios.1"], ["plusSquare", "install.ios.2"], ["check", "install.ios.3"]],
    android: [["more", "install.android.1"], ["plusSquare", "install.android.2"]],
    firefox: [["info", "install.firefox.1"], ["ext", "install.firefox.2"], ["download", "install.firefox.3"]],
  }[mode] ?? [];
  return (
    <Dialog.Root open onOpenChange={v => { if (!v) close(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay">
          <Dialog.Content className="modal">
            <div className="modal-h">
              <Image src="/icons/icon-192.png" alt="" className="app-ic" width={40} height={40} />
              <div><Dialog.Title asChild><h2>{t(`install.${mode}.title`)}</h2></Dialog.Title><Dialog.Description asChild><p>{t("install.body")}</p></Dialog.Description></div>
              <Dialog.Close className="x" aria-label={t("btn.close")}><Icon name="x" /></Dialog.Close>
            </div>
            <div className="modal-b">
              <ol className="install-steps">
                {steps.map(([ic, key], i) => <li key={key}><span className="n">{i + 1}</span><span><Rich s={t(key)} /></span><Icon name={ic} /></li>)}
              </ol>
            </div>
            <div className="modal-f"><Dialog.Close className="btn primary">{t("install.ok")}</Dialog.Close></div>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Shown on every page while the device is offline. */
export function OfflineNote({ t }) {
  const online = useOnline();
  return online ? null : <div className="demo-note offline-note" role="status"><Icon name="info" /> {t("offline.note")}</div>;
}
