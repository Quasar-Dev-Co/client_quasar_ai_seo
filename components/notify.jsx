"use client";
// Push notifications: the customer turns them on once per device, and then gets a notification
// when the team answers, also when the portal is closed. Needs the service worker (public/sw.js);
// on iPhone and iPad only in the installed app (iOS 16.4 and later).
import { useCallback, useEffect, useState } from "react";
import { call } from "@/features/portal";
import { Icon } from "@/components/icons";
import { useInstall } from "@/components/pwa";

const supported = () => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const isIos = () => typeof navigator !== "undefined" && (/iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

function keyBytes(base64url) {
  const raw = atob(base64url.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (base64url.length % 4)) % 4));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

/** The service worker, once it is running (it is only registered in the live build). */
async function worker() {
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return null;
  return reg.active ? reg : navigator.serviceWorker.ready;
}

export function PushCard({ t, dispatch, toast }) {
  const { standalone } = useInstall();
  // "unknown" until checked; then off, on, denied, ios (install first) or none (not possible here)
  const [state, setState] = useState("unknown");
  const [busy, setBusy] = useState(false);

  const check = useCallback(async () => {
    if (!supported()) return setState(isIos() && !standalone ? "ios" : "none");
    if (Notification.permission === "denied") return setState("denied");
    const reg = await worker().catch(() => null);
    if (!reg) return setState("none");
    const sub = await reg.pushManager.getSubscription().catch(() => null);
    if (!sub) return setState("off");
    // This browser has a subscription; it counts if it belongs to this customer.
    const { on } = await dispatch(call("/push/subscriptions/check", { method: "POST", body: { endpoint: sub.endpoint } })).catch(() => ({ on: false }));
    setState(on ? "on" : "off");
  }, [dispatch, standalone]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the browser's notification state once it is known
  useEffect(() => { check(); }, [check]);

  const turnOn = async () => {
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") { setState(permission === "denied" ? "denied" : "off"); return; }
      const reg = await worker();
      if (!reg) throw new Error("no service worker");
      const { publicKey } = await dispatch(call("/push/key"));
      let sub = await reg.pushManager.getSubscription();
      // A subscription made with another key cannot receive our messages.
      if (sub && sub.options?.applicationServerKey && btoa(String.fromCharCode(...new Uint8Array(sub.options.applicationServerKey))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") !== publicKey) {
        await sub.unsubscribe(); sub = null;
      }
      sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
      await dispatch(call("/push/subscriptions", { method: "POST", body: sub.toJSON() }));
      setState("on");
      toast(t("push.turnedOn"));
    } catch {
      toast(t("push.failed"));
    } finally {
      setBusy(false);
    }
  };

  const turnOff = async () => {
    setBusy(true);
    try {
      const sub = await (await worker())?.pushManager.getSubscription();
      if (sub) {
        await dispatch(call("/push/subscriptions", { method: "DELETE", body: { endpoint: sub.endpoint } })).catch(() => {});
        await sub.unsubscribe();
      }
      setState("off");
      toast(t("push.turnedOff"));
    } finally {
      setBusy(false);
    }
  };

  if (state === "unknown" || state === "none") return null;
  if (state === "on") {
    return (
      <div className="push-note" role="status">
        <Icon name="bell" /> <span>{t("push.on")}</span>
        <button className="btn ghost sm" disabled={busy} onClick={turnOff}>{t("push.offBtn")}</button>
      </div>
    );
  }
  return (
    <div className="card push-card">
      <div className="push-ic"><Icon name="bell" /></div>
      <div className="push-text">
        <b>{t("push.title")}</b>
        <p>{t(state === "ios" ? "push.ios" : state === "denied" ? "push.denied" : "push.body")}</p>
      </div>
      {state === "off" && <button className="btn primary" disabled={busy} onClick={turnOn}><Icon name="bell" /> {t("push.btn")}</button>}
      {state === "denied" && <button className="btn" disabled={busy} onClick={check}>{t("load.retry")}</button>}
    </div>
  );
}
