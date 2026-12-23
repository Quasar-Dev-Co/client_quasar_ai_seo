"use client";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { cn } from "@/lib/utils";
import { request } from "@/lib/api";
import { text } from "@/lib/data";
import { nextPath } from "@/lib/paths";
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

export function Login() {
  const { lang, token } = useSelector(s => s.portal), dispatch = useDispatch(), router = useRouter();
  const t = key => text(lang, key);
  const [mode, setMode] = useState("login"); // login, forgot, sent
  useEffect(() => { if (token) router.replace(nextPath()); }, [token, router]);

  const login = useForm(async body => {
    try { dispatch(signedIn(await request("/auth/login", { method: "POST", body }))); } catch (e) { return authError(t, e, "auth.wrong"); }
  });
  const forgot = useForm(async body => {
    try { await request("/auth/forgot", { method: "POST", body }); setMode("sent"); } catch (e) { return authError(t, e, "auth.email.bad"); }
  });
  const form = mode === "login" ? login : forgot;
  const back = <button type="button" className="btn ghost sm" onClick={() => setMode("login")}>{t("auth.back")}</button>;

  if (mode === "sent") return <AuthCard title={t("auth.sent.title")} sub={t("auth.sent.body")}>{back}</AuthCard>;
  return (
    <AuthCard title={t(mode === "login" ? "auth.login.title" : "auth.forgot.title")} sub={t(mode === "login" ? "auth.login.sub" : "auth.forgot.sub")}>
      <form key={mode} onSubmit={form.onSubmit}>
        <EmailField t={t} />
        {mode === "login" && <PasswordField t={t} name="password" label={t("auth.password")} autoComplete="current-password"
          extra={<button type="button" className="btn ghost" onClick={() => setMode("forgot")}>{t("auth.forgot.link")}</button>} />}
        <div className="form-err" role="alert">{form.error}</div>
        <button className="btn primary" type="submit" disabled={form.busy}>{t(form.busy ? "auth.busy" : mode === "login" ? "auth.login.btn" : "auth.forgot.btn")} <Icon name="arrowR" /></button>
      </form>
      {mode === "forgot" && back}
    </AuthCard>
  );
}

/**
 * For everyone who opens the portal without a link: there is nothing to see, but they can leave their
 * details. The team gets them by email and under Enquiries in the main dashboard. `ended`: their link stopped working.
 */
export function NoAccess({ ended = false }) {
  const { lang, token } = useSelector(s => s.portal), router = useRouter();
  const t = (key, vars) => text(lang, key, vars);
  const [sentTo, setSentTo] = useState("");
  useEffect(() => { if (token && !ended) router.replace(nextPath()); }, [token, ended, router]);
  const form = useForm(async body => {
    try {
      await request("/enquiries", { method: "POST", body: { ...body, lang } });
      setSentTo(String(body.email).trim());
    } catch (e) { return e.status === 429 ? t("enq.slow") : authError(t, e, "auth.email.bad"); }
  });

  if (sentTo) return <AuthCard title={t("enq.sent.title")} sub={t("enq.sent.body", { email: sentTo })} />;
  return (
    <AuthCard title={t(ended ? "open.bad.title" : "enq.title")} sub={t(ended ? "enq.ended.sub" : "enq.sub")}>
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
export function OpenLink() {
  const { lang } = useSelector(s => s.portal), dispatch = useDispatch(), router = useRouter();
  const t = key => text(lang, key);
  const token = useSyncExternalStore(subscribeHash, () => window.location.hash.slice(1), () => null);
  const [problem, setProblem] = useState(null); // "bad": the link has ended, "offline": try again
  const open = useCallback(() => request("/auth/open", { method: "POST", body: { token } }).then(
    login => { dispatch(signedIn(login)); router.replace("/"); },
    e => setProblem(e.status === 400 ? "bad" : "offline"),
  ), [token, dispatch, router]);
  useEffect(() => { if (token) open(); }, [token, open]);

  if (token === "" || problem === "bad") return <NoAccess ended />;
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
  if (token.length < 20) return <AuthCard title={t("auth.set.title")} sub={t("auth.link.bad")}><Link className="btn ghost sm" href="/sign-in">{t("auth.back")}</Link></AuthCard>;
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
