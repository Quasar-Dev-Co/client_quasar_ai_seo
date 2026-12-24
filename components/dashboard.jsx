"use client";
import { Fragment, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { cn } from "@/lib/utils";
import { text, localized, display, dateLabel, domainOf, getStats, initials } from "@/lib/data";
import { byLink, call, changeLang, load, refreshThreads, setPeriod, setSite, signedIn, signedOut, toggleTheme } from "@/features/portal";
import { useLiveQuestions } from "@/lib/realtime";
import { authError, MIN_PASSWORD } from "@/components/auth";
import { FormModal } from "@/components/form-modal";
import { Icon } from "@/components/icons";
import { InstallButton, InstallCard, OfflineNote, registerServiceWorker, useOnline } from "@/components/pwa";
import { Overview, Results, Content, Improvements, Questions, Websites, RequestModal } from "@/components/views";
import { Team } from "@/components/team";
import { NO_ACCESS_URL, OTHER_PAGES, pagePath } from "@/lib/paths";

// The sidebar, in the same groups-with-a-hint layout as the main app. Phones show the first five as a bottom bar.
const NAV = [["overview", "home"], ["results", "chart", "numbers"], ["content", "news", "work"], ["fixes", "wrench", "work"], ["comments", "chat", "contact"]];
const TEAM_NAV = [["websites", "grid", "manage"], ["team", "users", "manage"]];
const PAGES = { overview: Overview, results: Results, content: Content, fixes: Improvements, comments: Questions, websites: Websites, team: Team };
const WITHOUT_SITE = OTHER_PAGES;
const noop = () => () => {};
const useHour = () => useSyncExternalStore(noop, () => new Date().getHours(), () => 12);

export function Dashboard({ section, siteKey }) {
  const state = useSelector(s => s.portal), dispatch = useDispatch(), router = useRouter();
  const { lang, period, siteId, hydrated, token, user, sites, problem, theme } = state;
  const chosen = sites.find(s => s.id === siteId), site = state.pages[siteId];
  const isTeam = user?.role === "team", visitor = byLink(user);
  const href = id => pagePath(siteId, id);
  const nav = isTeam ? [...NAV, ...TEAM_NAV] : NAV;
  const groupOf = id => [...NAV, ...TEAM_NAV].find(x => x[0] === id)?.[2];
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [request, setRequest] = useState(null);
  const [pop, setPop] = useState(null);
  const [help, setHelp] = useState(null);
  const [toastState, setToastState] = useState({ msg: "", show: false });
  const toastTimer = useRef(null);
  const hour = useHour(), online = useOnline();

  const t = (key, vars) => text(lang, key, vars);
  const openCount = site?.threads.filter(c => c.status !== "done").length ?? 0;
  const reviewCount = site?.scheduled.filter(x => x.status === "review").length ?? 0;
  const count = id => (id === "comments" ? openCount : id === "content" ? reviewCount : 0);

  const toast = useCallback(msg => {
    setToastState({ msg, show: true });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastState(s => ({ ...s, show: false })), 3000);
  }, []);

  // Close pop-ups the way the original does: any outside click, Escape, or a resize.
  useEffect(() => {
    const onClick = e => {
      if (!e.target.closest("[data-help]")) setHelp(null);
      if (!e.target.closest(".pop, .site-btn, .user-btn")) setPop(null);
    };
    const onKey = e => { if (e.key === "Escape") { setPop(null); setHelp(null); } };
    const onResize = () => setPop(null);
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => { document.removeEventListener("click", onClick); document.removeEventListener("keydown", onKey); window.removeEventListener("resize", onResize); };
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  // Live questions: fetch them again when one changes, and say so when the other side wrote.
  const myRole = isTeam ? "team" : "client";
  const live = useRef({});
  useEffect(() => { live.current = { siteId, section, t, myRole, openThread: state.openThread, token }; });
  const onThread = useCallback(event => {
    const { siteId: current, section: page, t: tr, myRole: me, openThread } = live.current;
    if (!current || (event.kind !== "reconnect" && event.siteId !== current)) return;
    dispatch(refreshThreads(current)).then(threads => {
      if (event.kind !== "message" && event.kind !== "new") return;
      const last = threads.find(x => x.id === event.threadId)?.messages.at(-1);
      if (!last || last.from === me) return;
      if (page !== "comments" || openThread !== event.threadId || document.hidden) {
        toast(last.from === "team" ? tr("chat.newFromTeam") : tr("chat.newFromClient", { name: last.name }));
      }
    }).catch(() => {});
  }, [dispatch, toast]);
  const { typing, sendTyping } = useLiveQuestions(token, onThread);
  // A tap on a notification while the portal is open: go to that message.
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return undefined;
    const onMessage = e => {
      if (e.data?.type !== "open") return;
      if (live.current.token) router.push(e.data.url); else window.location.href = e.data.open || e.data.url;
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [router]);
  useEffect(() => { registerServiceWorker(); }, []);
  // Only for people who are signed in; the Team page only for the team.
  useEffect(() => {
    if (hydrated && !token) {
      // No working link: nothing to see here.
      router.replace(state.linkEnded ? NO_ACCESS_URL + "?ended=1" : NO_ACCESS_URL);
    } else if (user && !isTeam && section === "team") router.replace(pagePath(siteId));
  }, [hydrated, token, user, isTeam, section, router, state.linkEnded, siteId]);
  // The website in the address is the one shown. No id, or one this person may not see: go to the chosen website's address.
  useEffect(() => {
    if (!hydrated || !token || WITHOUT_SITE.includes(section)) return;
    const allowed = sites.some(s => s.id === siteKey);
    if (siteKey && (allowed || !state.known)) { if (siteKey !== siteId) dispatch(setSite(siteKey)); }
    else if (state.known && siteId) router.replace(pagePath(siteId, section));
  }, [hydrated, token, section, siteKey, siteId, sites, state.known, dispatch, router]);

  const togglePop = (kind, width) => e => {
    const r = e.currentTarget.getBoundingClientRect(), w = Math.min(width, window.innerWidth - 24);
    const left = kind === "user" ? Math.max(12, r.right - w) : Math.min(r.left, window.innerWidth - w - 12);
    setPop(p => (p?.kind === kind ? null : { kind, width: w, left, top: r.bottom + 6 }));
  };
  const chooseSite = id => {
    dispatch(setSite(id));
    setPop(null);
    router.push(pagePath(id, WITHOUT_SITE.includes(section) ? "overview" : section));
  };

  const ctx = {
    state, site, sites, isTeam, lang, period, dispatch, router, hour,
    t, l: v => localized(lang, v), nf: (v, d) => display(lang, v, d), fd: (v, o) => dateLabel(lang, v, o), fm: v => dateLabel(lang, v, { month: "long", year: "numeric" }),
    stats: site && getStats(site, period), openRequest: setRequest, toast, help, setHelp,
    myRole, typing, sendTyping,
  };

  const changePassword = async ({ current, password, again }) => {
    if (password.length < MIN_PASSWORD) return t("auth.short", { n: MIN_PASSWORD });
    if (password !== again) return t("auth.same");
    try { dispatch(signedIn(await dispatch(call("/auth/change-password", { method: "POST", body: { current, password } })))); toast(t("auth.changed")); } catch (e) { return authError(t, e, "auth.current.bad"); }
  };

  const siteBtn = id => (
    <button className="site-btn" id={id} aria-haspopup="listbox" aria-expanded={pop?.kind === "sites"} aria-label={t("sites.switch")} onClick={togglePop("sites", 300)}>
      <div className="avatar site">{initials(chosen?.name ?? user?.name ?? "")}</div>
      <div className="meta"><div className="name">{chosen?.name ?? user?.name}</div><div className="domain">{chosen ? domainOf(chosen.url) : user?.email}</div></div>
      <Icon name="chevD" />
    </button>
  );
  const langSeg = (
    <div className="seg lang" role="group" aria-label={t("lang.switch")}>
      {["nl", "en"].map(x => <button key={x} className={lang === x ? "on" : ""} aria-pressed={lang === x} onClick={() => dispatch(changeLang(x))}>{x.toUpperCase()}</button>)}
    </div>
  );
  const themeLabel = t(theme === "dark" ? "theme.light" : "theme.dark");
  const greeting = t(hour < 12 ? "greet.morning" : hour < 18 ? "greet.afternoon" : "greet.evening");
  const title = section === "overview" && site ? `${greeting}, ${site.name}` : t("nav." + section);
  const Page = PAGES[section] || Overview, report = site?.reports.find(r => r.file);
  const ready = site || WITHOUT_SITE.includes(section);
  // Nothing to show yet: still loading, no website, or the backend did not answer.
  const waiting = (
    <div className="card empty" role="status">
      <p>{t(problem === "offline" ? "err.offline" : problem ? "err.generic" : chosen ? "load.first" : !state.known ? "load.busy" : isTeam ? "load.noneTeam" : "load.none")}</p>
      {problem && <button className="btn sm" onClick={() => dispatch(load())}>{t("load.retry")}</button>}
    </div>
  );

  return (
    <>
      <title>{`${section !== "team" && chosen?.name || t("nav." + section)} · QuasarAISEO Visibility`}</title>
      <div className={cn("app", !token && "loading")}>
        <aside className="sidebar" aria-label={lang === "nl" ? "Navigatie" : "Navigation"}>
          <Link className="brand" href={href("overview")}>
            <span className="mark"><Image src="/assets/mark.png" alt="" width={24} height={24} priority /></span>
            <span><b>Quasar AI SEO</b><small>{t("brand.tag")}</small></span>
          </Link>
          <div className="side-site">{siteBtn("siteBtn")}</div>
          <nav className="nav">
            {nav.map(([id, ic, group], i) => (
              <Fragment key={id}>
                {group && group !== nav[i - 1][2] && <p className="nav-label">{t("group." + group)}</p>}
                <Link href={href(id)} className={section === id ? "active" : ""} aria-current={section === id ? "page" : undefined}>
                  <Icon name={ic} /><span className="nav-t"><b>{t("nav." + id)}</b><small>{t("hint." + id)}</small></span>{count(id) > 0 && <span className="count">{count(id)}</span>}
                </Link>
              </Fragment>
            ))}
          </nav>
          <div className="sidebar-foot">
            {report && <a className="side-link" href={report.file} target="_blank" rel="noopener noreferrer"><Icon name="file" /> {t("hero.btn")}</a>}
            <InstallButton t={t} toast={toast} />
            <div className="side-user">
              <div className="avatar">{initials(user?.name ?? "")}</div>
              <div><div className="n">{user?.name}</div><div className="d">{user?.email}</div></div>
              {!visitor && <button className="icon-btn exit" title={t("auth.logout")} aria-label={t("auth.logout")} onClick={() => dispatch(signedOut())}><Icon name="logout" /></button>}
            </div>
          </div>
        </aside>
        <div className="main">
          <header className="topbar">
            <div className="mobile-head">{siteBtn("siteBtnM")}</div>
            <div className="crumb">{groupOf(section) && <>{t("group." + groupOf(section))} / </>}<b>{t("nav." + section)}</b></div>
            <div className="top-actions">
              {langSeg}
              <button className="icon-btn" title={themeLabel} aria-label={themeLabel} onClick={() => dispatch(toggleTheme())}><Icon name={theme === "dark" ? "sun" : "moon"} /></button>
              <button className="user-btn" aria-haspopup="menu" aria-expanded={pop?.kind === "user"} aria-label={t("user.menu")} onClick={togglePop("user", 250)}>
                <span className="avatar sm">{initials(user?.name ?? "")}</span><Icon name="chevD" />
              </button>
            </div>
          </header>
          <main id="view" className="view" tabIndex={-1}>
            <OfflineNote t={t} />
            {section === "overview" && hydrated && <InstallCard t={t} toast={toast} />}
            {problem && site && online && <div className="demo-note" role="status"><Icon name="info" /> {t(problem === "offline" ? "err.offline" : "err.generic")}</div>}
            <header className="page-h">
              <div><h1>{title}</h1><p>{t("sub." + section)}{section === "overview" && site && <> · {t("updated", { date: dateLabel(lang, site.updated) })}</>}</p></div>
              {site && ["overview", "results", "content"].includes(section) && (
                <div className="page-actions">
                  <div className="seg period" role="group" aria-label={t("period.label")}>
                    {["1m", "3m", "6m"].map(p => <button key={p} className={period === p ? "on" : ""} aria-pressed={period === p} onClick={() => dispatch(setPeriod(p))}>{t("period." + p)}</button>)}
                  </div>
                </div>
              )}
            </header>
            {!token ? null : ready ? <Page key={section + (WITHOUT_SITE.includes(section) ? "" : siteId)} {...ctx} /> : waiting}
          </main>
        </div>
      </div>

      <nav className={cn("bottomnav", !token && "loading")} aria-label={lang === "nl" ? "Navigatie mobiel" : "Mobile navigation"}>
        {NAV.map(([id, ic]) => (
          <Link key={id} href={href(id)} className={section === id ? "active" : ""} aria-current={section === id ? "page" : undefined}>
            <Icon name={ic} /><span>{t("nav." + id)}</span>{count(id) > 0 && <i className="dot" />}
          </Link>
        ))}
      </nav>

      {pop?.kind === "sites" && (
        <div className="pop" role="listbox" style={{ width: pop.width, left: pop.left, top: pop.top }}>
          {sites.map(p => (
            <button key={p.id} className={cn("opt", p.id === siteId && "on")} role="option" aria-selected={p.id === siteId} onClick={() => chooseSite(p.id)}>
              <div className="avatar site sm">{initials(p.name)}</div>
              <div><div className="n">{p.name}</div><div className="d">{domainOf(p.url)}</div></div>
              {p.id === siteId && <Icon name="check" />}
            </button>
          ))}
          {sites.length > 0 && <hr />}
          <Link className="opt" href="/websites" onClick={() => setPop(null)}><Icon name="grid" /><div>{t("nav.websites")}</div></Link>
        </div>
      )}
      {pop?.kind === "user" && (
        <div className="pop" role="menu" style={{ width: pop.width, left: pop.left, top: pop.top }}>
          <div className="pop-h"><div className="n">{user?.name}</div><div className="d">{user?.email}</div></div>
          <div className="lang-row"><span>{t("lang.switch")}</span>{langSeg}</div>
          {isTeam && <Link className="opt" role="menuitem" href="/team" onClick={() => setPop(null)}><Icon name="users" /><div>{t("nav.team")}</div></Link>}
          {!isTeam && !visitor && <button className="opt" role="menuitem" onClick={() => { setPop(null); setPasswordOpen(true); }}><Icon name="key" /><div>{t("auth.change")}</div></button>}
          {!visitor && <button className="opt exit" role="menuitem" onClick={() => { setPop(null); dispatch(signedOut()); }}><Icon name="logout" /><div>{t("auth.logout")}</div></button>}
        </div>
      )}

      {request && site && <RequestModal key={(request.type || "") + ":" + (request.title || "")} request={request} close={() => setRequest(null)} {...ctx} />}

      {passwordOpen && <FormModal t={t} title={t("auth.change")} close={() => setPasswordOpen(false)} onSubmit={changePassword} fields={[
        { k: "current", label: t("auth.current"), type: "password", autoComplete: "current-password", required: true },
        { k: "password", label: t("auth.new"), type: "password", autoComplete: "new-password", required: true },
        { k: "again", label: t("auth.again"), type: "password", autoComplete: "new-password", required: true },
      ]} />}

      <div className={cn("toast", toastState.show && "show")} role="status" aria-live="polite">
        {toastState.msg && <><Icon name="check" /><span>{toastState.msg}</span></>}
      </div>
    </>
  );
}
