"use client";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { cn, isInstalledApp } from "@/lib/utils";
import { request } from "@/lib/api";
import { text } from "@/lib/data";
import { NO_ACCESS_URL, SITE_PAGES, isUid, nextPath, pagePath } from "@/lib/paths";
import { changeLang, signedIn, toggleTheme } from "@/features/portal";
import { Icon } from "@/components/icons";

export const MIN_PASSWORD = 10;
/** Backend messages are in English; people signing in see their own language. */
export const authError = (t, error, wrong) =>
  t(error.status === 0 ? "err.offline" : error.status === 429 ? "auth.slow" : [400, 401].includes(error.status) ? wrong : "err.generic");

const Brand = () => <div className="auth-brand"><span className="mark"><Image src="/assets/mark.png" alt="" width={28} height={28} priority /></span><span>Quasar<em>AISEO</em></span></div>;
const POINTS = [["search", "google"], ["sparkles", "ai"], ["news", "content"], ["chat", "contact"]];

/** The split screen of the main app: what the portal does on the left (desktop only), the form on the right. */
function AuthCard({ title, sub, children }) {
  const { lang, theme, hydrated } = useSelector(s => s.portal), dispatch = useDispatch();
  const t = key => text(lang, key), themeLabel = t(theme === "dark" ? "theme.light" : "theme.dark");
  return (
    <div className={cn("auth", !hydrated && "loading")}>
      <title>{`${title} · QuasarAISEO Visibility`}</title>
      <aside className="auth-panel">
        <Brand />
        <div className="auth-pitch">
          <h2>{t("pitch.title")} <b>{t("pitch.title2")}</b></h2>
          <p>{t("pitch.sub")}</p>
          <ul className="auth-points">
            {POINTS.map(([ic, k]) => <li key={k}><span><Icon name={ic} /></span><div><b>{t(`pitch.${k}`)}</b>{t(`pitch.${k}.sub`)}</div></li>)}
          </ul>
        </div>
      </aside>
      <main className="auth-main">
        <div className="auth-tools">
          <div className="seg lang" role="group" aria-label={t("lang.switch")}>
            {["nl", "en"].map(x => <button key={x} type="button" className={lang === x ? "on" : ""} aria-pressed={lang === x} onClick={() => dispatch(changeLang(x))}>{x.toUpperCase()}</button>)}
          </div>
          <button type="button" className="icon-btn" title={themeLabel} aria-label={themeLabel} onClick={() => dispatch(toggleTheme())}><Icon name={theme === "dark" ? "sun" : "moon"} /></button>
        </div>
        <Brand />
        <div className="auth-card">
          <h1>{title}</h1>
          {sub && <p>{sub}</p>}
          {children}
        </div>
      </main>
    </div>
  );
}

function EmailField({ t }) {
  return (
    <div className="field"><label htmlFor="a-email">{t("auth.email")}</label>
      <div className="auth-input"><Icon name="mail" /><input id="a-email" name="email" type="email" autoComplete="username" placeholder={t("auth.email.ph")} required /></div>
    </div>
  );
}
/** A password field with a button to show what was typed; `extra` goes next to the label. */
function PasswordField({ t, name, label, autoComplete, extra }) {
  const [shown, setShown] = useState(false), id = "a-" + name;
  return (
    <div className="field"><div className="field-top"><label htmlFor={id}>{label}</label>{extra}</div>
      <div className="auth-input"><Icon name="lock" /><input id={id} name={name} type={shown ? "text" : "password"} autoComplete={autoComplete} required />
        <button type="button" aria-pressed={shown} aria-label={t("auth.show")} title={t("auth.show")} onClick={() => setShown(!shown)}><Icon name={shown ? "eyeOff" : "eye"} /></button>
      </div>
    </div>
  );
}

function useForm(submit) {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const onSubmit = async e => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const problem = await submit(Object.fromEntries(new FormData(e.currentTarget)));
    if (problem) setError(problem);
    setBusy(false);
  };
  return { busy, error, onSubmit };
}

/**
 * For everyone who opens the portal without a link: there is nothing to see, but they can leave their
 * details. The team gets them by email and under Enquiries in the main dashboard. `?ended=1`: their link stopped working.
 */
export function NoAccess() {
  const { lang, token } = useSelector(s => s.portal), router = useRouter();
  const ended = useSyncExternalStore(() => () => {}, () => new URLSearchParams(window.location.search).has("ended"), () => false);
  const t = (key, vars) => text(lang, key, vars);
  const [sentTo, setSentTo] = useState("");
  // In the installed app there is no email link to tap: the customer pastes it once.
  const app = useSyncExternalStore(() => () => {}, isInstalledApp, () => false);
  const [linkError, setLinkError] = useState("");
  useEffect(() => { if (token && !ended) router.replace(nextPath()); }, [token, ended, router]);
  const openPasted = e => {
    e.preventDefault();
    const secret = String(new FormData(e.currentTarget).get("link") || "").trim().split("#")[1] || "";
    if (!/^[\w-]+\.[\w-]{20,}$/.test(secret)) return setLinkError(t("app.link.bad"));
    // A full page load, so /open reads the secret after the # straight away.
    window.location.assign(new URL("/open#" + secret, window.location.origin).href);
  };
  const form = useForm(async body => {
    try {
      await request("/enquiries", { method: "POST", body: { ...body, lang } });
      setSentTo(String(body.email).trim());
    } catch (e) { return e.status === 429 ? t("enq.slow") : authError(t, e, "auth.email.bad"); }
  });

  if (sentTo) return <AuthCard title={t("enq.sent.title")} sub={t("enq.sent.body", { email: sentTo })} />;
  return (
    <AuthCard title={t(app ? "app.title" : ended ? "open.bad.title" : "enq.title")} sub={t(app ? "app.sub" : ended ? "enq.ended.sub" : "enq.sub")}>
      {app && <>
        <form onSubmit={openPasted}>
          <div className="field"><label htmlFor="e-link">{t("app.link")}</label>
            <div className="auth-input"><Icon name="key" /><input id="e-link" name="link" type="url" inputMode="url" autoComplete="off" required placeholder={t("app.link.ph")} onChange={() => setLinkError("")} /></div>
          </div>
          <div className="form-err" role="alert">{linkError}</div>
          <button className="btn primary" type="submit">{t("app.link.btn")} <Icon name="arrowR" /></button>
        </form>
        <p className="auth-or">{t("app.or")}</p>
      </>}
      <form onSubmit={form.onSubmit}>
        <div className="field"><label htmlFor="e-name">{t("enq.name")}</label>
          <div className="auth-input"><Icon name="user" /><input id="e-name" name="name" autoComplete="name" maxLength={120} placeholder={t("enq.name.ph")} /></div>
        </div>
        <EmailField t={t} />
        <div className="field"><label htmlFor="e-site">{t("enq.website")}</label>
          <div className="auth-input"><Icon name="globe" /><input id="e-site" name="website" autoComplete="url" maxLength={255} placeholder={t("enq.website.ph")} /></div>
        </div>
        <div className="field"><label htmlFor="e-msg">{t("enq.message")}</label>
          <textarea id="e-msg" name="message" rows={3} maxLength={2000} placeholder={t("enq.message.ph")} />
        </div>
        {/* Never seen by people; bots fill it in and are ignored. */}
        <input className="hp" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" />
        <div className="form-err" role="alert">{form.error}</div>
        <button className="btn primary" type="submit" disabled={form.busy}>{t(form.busy ? "auth.busy" : "enq.btn")} <Icon name="send" /></button>
      </form>
    </AuthCard>
  );
}

const subscribeHash = cb => { window.addEventListener("hashchange", cb); return () => window.removeEventListener("hashchange", cb); };

/** Opened from the link in the results email: no login. The secret is after the #, like the password links. */
/** Where a link goes: /open?to=comments&thread=<id> (from an email or notification) opens that page; otherwise the start page. */
function target(user) {
  const q = new URLSearchParams(window.location.search), to = q.get("to"), thread = q.get("thread");
  if (!user?.siteId || !SITE_PAGES.includes(to)) return "/";
  return pagePath(user.siteId, to) + (to === "comments" && isUid(thread) ? `?thread=${thread}` : "");
}

export function OpenLink() {
  const { lang } = useSelector(s => s.portal), dispatch = useDispatch(), router = useRouter();
  const t = key => text(lang, key);
  const token = useSyncExternalStore(subscribeHash, () => window.location.hash.slice(1), () => null);
  const [problem, setProblem] = useState(null); // "bad": the link has ended, "offline": try again
  const open = useCallback(() => request("/auth/open", { method: "POST", body: { token } }).then(
    login => { dispatch(signedIn(login)); router.replace(target(login.user)); },
    e => setProblem(e.status === 400 ? "bad" : "offline"),
  ), [token, dispatch, router]);
  useEffect(() => { if (token) open(); }, [token, open]);
  // No link, or one that ended: nothing to see here.
  const ended = token === "" || problem === "bad";
  useEffect(() => { if (ended) router.replace(NO_ACCESS_URL + "?ended=1"); }, [ended, router]);

  if (ended) return <AuthCard title={t("open.title")} sub={t("auth.busy")} />;
  if (problem) return <AuthCard title={t("open.title")} sub={t("err.offline")}><button type="button" className="btn primary" onClick={() => { setProblem(null); open(); }}>{t("load.retry")}</button></AuthCard>;
  return <AuthCard title={t("open.title")} sub={t("auth.busy")} />;
}

/** Opened from an invite or "forgot password" email. The token is after the #, so it never reaches a server log. */
export function SetPassword() {
  const { lang } = useSelector(s => s.portal), dispatch = useDispatch(), router = useRouter();
  const t = (key, vars) => text(lang, key, vars);
  const token = useSyncExternalStore(subscribeHash, () => window.location.hash.slice(1), () => "");
  const form = useForm(async ({ password, again }) => {
    if (password.length < MIN_PASSWORD) return t("auth.short", { n: MIN_PASSWORD });
    if (password !== again) return t("auth.same");
    try {
      dispatch(signedIn(await request("/auth/set-password", { method: "POST", body: { token, password } })));
      router.replace("/");
    } catch (e) { return authError(t, e, "auth.link.bad"); }
  });
  if (token.length < 20) return <AuthCard title={t("auth.set.title")} sub={t("auth.link.bad")}><a className="btn ghost sm" href={NO_ACCESS_URL}>{t("auth.back")}</a></AuthCard>;
  return (
    <AuthCard title={t("auth.set.title")} sub={t("auth.set.sub", { n: MIN_PASSWORD })}>
      <form onSubmit={form.onSubmit}>
        <PasswordField t={t} name="password" label={t("auth.new")} autoComplete="new-password" />
        <PasswordField t={t} name="again" label={t("auth.again")} autoComplete="new-password" />
        <div className="form-err" role="alert">{form.error}</div>
        <button className="btn primary" type="submit" disabled={form.busy}><Icon name="check" /> {t(form.busy ? "auth.busy" : "auth.set.btn")}</button>
      </form>
    </AuthCard>
  );
}
