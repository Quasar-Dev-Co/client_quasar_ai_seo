"use client";
import { Fragment, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import * as Dialog from "@radix-ui/react-dialog";
import { cn } from "@/lib/utils";
import { daysAgo, domainOf, initials, inWindow, localeOf, periods } from "@/lib/data";
import { approve, addThread, load, markRead, reply, setStatus, setSite, setOpenThread } from "@/features/portal";
import { PushCard } from "@/components/notify";
import { Icon } from "@/components/icons";
import { ComboChart } from "@/components/chart";
import { pagePath } from "@/lib/paths";

/* ---------- small components ---------- */
/** Renders a translation that marks emphasis with <b>…</b>, without injecting HTML. */
function Rich({ s }) {
  return s.split(/<b>(.*?)<\/b>/g).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : <Fragment key={i}>{part}</Fragment>));
}
function Delta({ c, now, prev }) {
  if (now == null || !prev) return null;
  const r = Math.round(((now - prev) / prev) * 1000) / 10;
  const txt = `${r > 0 ? "+" : r < 0 ? "−" : ""}${c.nf(Math.abs(r), Math.abs(r) < 20 && !Number.isInteger(r) ? 1 : 0)}%`;
  const cls = r > 0.05 ? "good" : r < -0.05 ? "bad" : "flat";
  return <div className="kd"><span className={"delta " + cls}>{r ? <Icon name={r > 0 ? "up" : "down"} /> : null}{txt}</span><span>{c.t("vs.prev")}</span></div>;
}
function HelpBtn({ c, id, text }) {
  return (
    <button type="button" className="help-btn" data-help aria-label={c.t("help")} aria-expanded={c.help?.id === id}
      onClick={() => c.setHelp(h => (h?.id === id ? null : { id, text }))}><Icon name="info" /></button>
  );
}
const HelpPop = ({ c, ids }) => (c.help && ids.includes(c.help.id) ? <div className="help-pop" role="tooltip">{c.help.text}</div> : null);
function Kpi({ c, id, label, now, prev, ic, help, note }) {
  return (
    <div className="card kpi">
      <div className="kpi-label"><Icon name={ic} /> <span>{label}</span>{help && <HelpBtn c={c} id={id} text={help} />}</div>
      <div className="kpi-val">{c.nf(now)}</div>
      <Delta c={c} now={now} prev={prev} />
      {note && <div className="kpi-note">{note}</div>}
      <HelpPop c={c} ids={[id]} />
    </div>
  );
}
const CardH = ({ title, sub, right }) => <div className="card-h"><div><h3>{title}</h3>{sub && <div className="sub">{sub}</div>}</div>{right}</div>;
const Badge = ({ c, s, cls }) => <span className={"badge " + (cls || s)}>{c.t("status." + s)}</span>;
const ExtLink = ({ c, url, children }) => <a className="ext" href={url} target="_blank" rel="noopener noreferrer" title={c.t("con.open")}>{children}<Icon name="ext" /></a>;
function Cmp({ c, now, prev }) {
  const cls = now > prev ? "good" : now < prev ? "bad" : "flat";
  return <span className={"cmp " + cls}><span className="old">{c.nf(prev)}</span><Icon name="arrowR" /><b>{c.nf(now)}</b></span>;
}
const DateBox = ({ c, date }) => <div className="datebox"><b>{c.fd(date, { day: "numeric" })}</b><span>{c.fd(date, { month: "short" })}</span></div>;
const SeasonNote = ({ children }) => <p className="foot-note season"><Icon name="info" /> {children}</p>;
const AllLink = ({ c, to }) => <Link className="btn ghost sm" href={to}>{c.t("btn.all")} <Icon name="chev" /></Link>;

/** Shown instead of a chart when Google is not connected, or did not answer. */
const NoGoogle = ({ c }) => (
  <div className="empty">{c.t(c.site.connected.google ? "google.wait" : "google.none")}
    {c.site.connected.google && <div className="mt"><button className="btn sm" onClick={() => c.dispatch(load())}>{c.t("load.retry")}</button></div>}
  </div>
);
function GscChart({ c, id }) {
  const { site, period, lang, t } = c;
  if (!site.google) return <NoGoogle c={c} />;
  const weeks = inWindow(site.google.weeks, period);
  return <ComboChart variant="gsc" locale={localeOf(lang)} ariaLabel={t(id)}
    labels={weeks.map(w => c.fd(w.start, { day: "numeric", month: "short" }))}
    bars={weeks.map(w => w.seen)} barLabel={t("series.seen")}
    line={weeks.map(w => w.visits)} lineLabel={t("series.visits")} pointRadius={periods[period] <= 4 ? 4 : 0} />;
}

/* ---------- Overview ---------- */
export function Overview(c) {
  const { site, t, l, nf, fd, stats: k, period } = c;
  const done = site.fixes.filter(i => i.status === "fixed").slice(0, 5);
  const next = site.scheduled.filter(x => x.date >= daysAgo(0)).slice(0, 3);
  const month = site.google?.totals["1m"], report = site.reports.find(r => r.file), note = site.reports[0]?.note;
  const growth = month?.prev?.seen ? Math.round((month.now.seen / month.prev.seen - 1) * 100) : 0;
  return (
    <>
      {(growth > 0 || report) && (
        <div className="card lead">
          <div>
            <h2>{t(growth > 0 ? "hero.title" : "hero.ready")}</h2>
            {growth > 0 && <div className="lead-big"><b>+{nf(growth)}%</b><span>{t("hero.big")}</span></div>}
          </div>
          {report && <a className="btn primary" href={report.file} target="_blank" rel="noopener noreferrer"><Icon name="file" /> {t("hero.btn")}</a>}
        </div>
      )}
      <div className="grid g-3 kpis mt">
        <Kpi c={c} id="seen" label={t("kpi.seen")} now={k.seen} prev={k.seenPrev} ic="eye" help={t("kpi.seen.help")} />
        <Kpi c={c} id="visits" label={t("kpi.visits")} now={k.visits} prev={k.visitsPrev} ic="mouse" help={t("kpi.visits.help")} />
        <Kpi c={c} id="ai" label={t("kpi.ai")} now={k.ai} prev={k.aiPrev} ic="sparkles" help={t("kpi.ai.help")}
          note={site.ai ? t("kpi.ai.per", { date: fd(site.ai.date, { day: "numeric", month: "short" }) }) : t("kpi.ai.none")} />
      </div>
      <div className="card mt">
        <CardH title={t("chart.title")} sub={t("chart.sub")} />
        <GscChart c={c} id="chart.title" />
        {site.google && <SeasonNote>{period !== "1m" && note ? l(note) : t("chart.src1m")}</SeasonNote>}
      </div>
      <div className="grid g-2 mt">
        <div className="card">
          <CardH title={t("done.title")} right={<AllLink c={c} to={pagePath(c.state.siteId, "fixes")} />} />
          {done.length ? <ul className="checklist">{done.map(i => <li key={i.id}><Icon name="check" /><span>{l(i.title)}</span></li>)}</ul> : <div className="empty-s">{t("done.empty")}</div>}
        </div>
        <div className="card">
          <CardH title={t("next.title")} right={<AllLink c={c} to={pagePath(c.state.siteId, "content")} />} />
          <div>
            {next.length === 0 && <div className="empty-s">{t("next.empty")}</div>}
            {next.map(x => <div key={x.id} className="li"><DateBox c={c} date={x.date} /><div className="body"><div className="t">{x.title}</div><div className="s">{t("kind." + x.kind)}</div></div></div>)}
          </div>
          {site.goals.impr && <div className="goal-line"><Icon name="target" /><span><Rich s={t("next.goal", { n: nf(site.goals.impr) })} /></span></div>}
        </div>
      </div>
    </>
  );
}

const AI_NAMES = { chatgpt: "ChatGPT", google_ai: "Google AI", perplexity: "Perplexity", gemini: "Gemini" };

/** Questions the team asked AI platforms: how often the client was named, and the latest checks. */
function AiChecks({ c }) {
  const { site, t, nf, fd, period } = c, geo = site.geo, now = geo.periods[period];
  const nameOf = p => AI_NAMES[p] ?? t("geo.other");
  return (
    <div className="card mt">
      <CardH title={t("geo.title")} sub={t("geo.sub", { name: site.name })} />
      {now.checks === 0 && <p className="foot-note">{t("geo.none")}</p>}
      <div>
        {now.platforms.map(p => (
          <div key={p.platform} className="topic">
            <span className="tn">{nameOf(p.platform)}</span>
            <span className="tc"><span>{t("geo.of", { n: nf(p.mentions), total: nf(p.checks) })}</span><b>{percent(nf, p.rate)}</b></span>
          </div>
        ))}
      </div>
      <h3 className="sec-h">{t("geo.latest")}</h3>
      <div className="table-wrap">
        <table className="tbl">
          <thead><tr><th>{t("geo.col.q")}</th><th>{t("geo.col.ai")}</th><th>{t("geo.col.res")}</th><th className="num hide-s">{t("geo.col.date")}</th></tr></thead>
          <tbody>
            {geo.latest.map(x => (
              <tr key={x.id}>
                <td className="q">
                  {x.query}
                  {x.excerpt && <div className="foot-note">{x.excerpt}</div>}
                  {x.citedUrl && /^https?:\/\//i.test(x.citedUrl) && <div className="foot-note"><ExtLink c={c} url={x.citedUrl}>{t("geo.page")}</ExtLink></div>}
                </td>
                <td>{nameOf(x.platform)}</td>
                <td><span className={"pill mini " + (x.mentioned ? "yes" : "no")}><Icon name={x.mentioned ? "check" : "clock"} />{t(x.mentioned ? "ai.leg.yes" : "ai.leg.no")}{x.position ? `, ${t("geo.place", { n: x.position })}` : ""}</span></td>
                <td className="num hide-s">{fd(x.at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
const percent = (nf, n) => nf(n, Number.isInteger(n) ? 0 : 1) + "%";

/* ---------- Results ---------- */
export function Results(c) {
  const [tab, setTab] = useState("google");
  const { site, stats: k, t, l, nf, fd, period, lang } = c;
  const tabs = (
    <div className="seg tabs" role="tablist">
      {[["google", "search", "res.tab.google"], ["ai", "sparkles", "res.tab.ai"]].map(([id, ic, key]) => (
        <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}><Icon name={ic} /> {t(key)}</button>
      ))}
    </div>
  );

  if (tab === "google") {
    const g = site.google, path = url => decodeURI(url.replace(/^https?:\/\/[^/]+/, "")).replace(/^\/|\/$/g, "").replace(/[-/]/g, " ");
    if (!g) return <>{tabs}<div className="card mt"><CardH title={t("g.title")} /><NoGoogle c={c} /></div></>;
    return (
      <>
        {tabs}
        <div className="card mt">
          <CardH title={t("g.title")} sub={t("chart.sub")} />
          <div className="mini-stats">
            <div><span className="kpi-label"><Icon name="eye" /> {t("kpi.seen")}</span><b>{nf(k.seen)}</b><Delta c={c} now={k.seen} prev={k.seenPrev} /></div>
            <div><span className="kpi-label"><Icon name="mouse" /> {t("kpi.visits")}</span><b>{nf(k.visits)}</b><Delta c={c} now={k.visits} prev={k.visitsPrev} /></div>
          </div>
          <div className="mt"><GscChart c={c} id="g.title" /></div>
          {period !== "1m" && site.reports[0]?.note && <SeasonNote>{l(site.reports[0].note)}</SeasonNote>}
        </div>
        <div className="card mt" style={{ position: "relative" }}>
          <CardH title={t("g.kw")} sub={t("g.kw.cmp")} />
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr>
                <th>{t("g.col.kw")}</th>
                <th className="num">{t("g.col.spot")} <HelpBtn c={c} id="spot" text={t("g.spot.help")}/></th>
                <th className="num">{t("g.col.visits")}</th><th className="num hide-s">{t("g.col.seen")}</th>
              </tr></thead>
              <tbody>
                {g.keywords.map(x => (
                  <tr key={x.keyword}>
                    <td className="q">{x.keyword}</td>
                    <td className="num"><span className={cn("spot", x.position < 3.5 && "top")}>{nf(Math.round(x.position))}</span></td>
                    <td className="num"><Cmp c={c} now={x.now.visits} prev={x.prev.visits} /></td>
                    <td className="num hide-s"><Cmp c={c} now={x.now.seen} prev={x.prev.seen} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="foot-note">{t("g.kw.note")}</p>
          <HelpPop c={c} ids={["spot"]} />
        </div>
        <div className="grid g-2 res2 mt">
          <div className="card">
            <CardH title={t("g.pages")} sub={t("g.pages.sub")} />
            <div className="table-wrap">
              <table className="tbl">
                <thead><tr><th>{t("g.col.page")}</th><th className="num">{t("g.col.visits")}</th><th className="num hide-s">{t("g.col.seen")}</th></tr></thead>
                <tbody>
                  {g.pages.map(p => (
                    <tr key={p.url}>
                      <td className="q"><ExtLink c={c} url={p.url}>{path(p.url) || "Homepage"}</ExtLink></td>
                      <td className="num">{nf(p.visits)}</td><td className="num hide-s">{nf(p.seen)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="card">
            <CardH title={t("g.months")} sub={t("g.months.sub")} />
            <ComboChart className="chart-box sm" locale={localeOf(lang)} ariaLabel={t("g.months")}
              labels={g.months.map(m => fd(m.month, { month: "short" }))} bars={g.months.map(m => m.seen)} barLabel={t("series.seen")}
              line={g.months.map(m => m.visits)} lineLabel={t("series.visits")} />
          </div>
        </div>
        <p className="foot-note">{t("foot.src")}</p>
      </>
    );
  }

  /* AI (GEO) tab */
  const ai = site.ai, gpt = k.chatgpt, aiPages = ai?.pages ?? [], home = aiPages[0], goal = site.goals.ai;
  const geo = site.geo, checked = geo?.periods[period];
  const aiWeeks = inWindow(ai?.weekly ?? [], period), reportDate = ai && fd(ai.date);
  const cell = (label, r) => {
    const st = !r ? "none" : r[0] === "no" ? "no" : "yes";
    return <div className={"pill " + st}><Icon name={st === "yes" ? "check" : st === "no" ? "clock" : "minus"} /><span><b>{label}</b>{r ? l(r[1]) : t("ai.leg.none")}</span></div>;
  };
  return (
    <>
      {tabs}
      <div className="card mt" style={{ position: "relative" }}>
        <CardH title={t("ai.title")} />
        <p className="intro">{t("ai.intro")}</p>
        <div className={"mini-stats" + (geo && ai ? "" : " three")}>
          {checked && <div><span className="kpi-label"><Icon name="target" /> {t("geo.rate")} <HelpBtn c={c} id="geo-r" text={t("geo.rate.help")}/></span><b>{checked.checks ? percent(nf, checked.rate) : "—"}</b><span className="foot-note">{t("geo.of", { n: nf(checked.mentions), total: nf(checked.checks) })}</span></div>}
          {(ai || !geo) && <div><span className="kpi-label"><Icon name="sparkles" /> {t("kpi.ai")} <HelpBtn c={c} id="ai-k" text={t("kpi.ai.help")}/></span><b>{nf(k.ai)}</b><Delta c={c} now={k.ai} prev={k.aiPrev} /></div>}
          {gpt && <div><span className="kpi-label"><Icon name="chat" /> {t("ai.k.gpt")} <HelpBtn c={c} id="ai-gpt" text={t("ai.k.gpt.help")}/></span><b>{nf(gpt.now)}</b><Delta c={c} now={gpt.now} prev={gpt.prev} /></div>}
          {home && <div><span className="kpi-label"><Icon name="home" /> {t("ai.k.home")} <HelpBtn c={c} id="ai-home" text={t("ai.k.home.help")}/></span><b>{nf(home.now)}</b><Delta c={c} now={home.now} prev={home.prev} /></div>}
        </div>
        {aiWeeks.length > 0 && <>
          <ComboChart className="chart-box sm mt" locale={localeOf(lang)} ariaLabel={t("ai.chart")}
            labels={aiWeeks.map(w => fd(w.start, { day: "numeric", month: "short" }))}
            bars={aiWeeks.map(w => w.value)} barLabel={t("series.ai")} barColor="--chart-ai" />
          <p className="foot-note">{t("ai.chart.sub", { date: reportDate })}</p>
        </>}
        {!ai && !geo && <p className="foot-note">{t("ai.none")}</p>}
        <HelpPop c={c} ids={["geo-r", "ai-k", "ai-gpt", "ai-home"]} />
      </div>
      {geo && <AiChecks c={c} />}
      {ai?.checks?.length > 0 && (
        <div className="card mt">
          <CardH title={t("ai.check", { name: site.name })} sub={t("ai.check.sub")} />
          <div>
            {ai.checks.map(q => (
              <div key={q.question} className="qblock"><div className="qq">“{q.question}”</div>
                <div className="pills">{cell(t("ai.col.aio"), q.aio)}{cell(t("ai.col.gpt"), q.gpt)}{cell(t("ai.col.google"), q.google)}</div>
              </div>
            ))}
          </div>
          <div className="legend-row">
            <span className="pill yes mini"><Icon name="check" />{t("ai.leg.yes")}</span>
            <span className="pill no mini"><Icon name="clock" />{t("ai.leg.no")}</span>
            <span className="pill none mini"><Icon name="minus" />{t("ai.leg.none")}</span>
          </div>
        </div>
      )}
      <div className="grid g-2 res2 mt">
        {aiPages.length > 0 && (
          <div className="card">
            <CardH title={t("ai.pages")} sub={t("ai.pages.sub")} />
            <div>
              {aiPages.map(p => (
                <div key={p.title} className="li">
                  <div className="body"><div className="t">{p.url ? <ExtLink c={c} url={p.url}>{p.title}</ExtLink> : p.title}</div></div>
                  <Cmp c={c} now={p.now} prev={p.prev} />{p.prev === 0 && <span className="badge review">{t("ai.new")}</span>}
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="card">
          <CardH title={t("ai.plan")} />
          <ul className="checklist">{[1, 2, 3].map(x => <li key={x}><Icon name="check" /><span>{t("ai.plan." + x)}</span></li>)}</ul>
          {goal && <div className="goal-line"><Icon name="target" /><span><Rich s={t("ai.goal", { n: nf(goal) })} /></span></div>}
        </div>
      </div>
      <p className="foot-note">{t("foot.src")}</p>
    </>
  );
}

/* ---------- Content ---------- */
export function Content(c) {
  const { site, t, fd, fm, period, dispatch, isTeam, openRequest, toast } = c;
  const [tab, setTab] = useState(site.scheduled.length ? "scheduled" : "published");
  const [busy, setBusy] = useState(null);
  const from = daysAgo(periods[period] * 7);
  const pub = (site.published ?? []).filter(p => p.date >= from);
  const ok = async x => {
    setBusy(x.id);
    try { await dispatch(approve(site.id, x.id)); toast(t("con.approved")); } catch { toast(t("err.generic")); }
    setBusy(null);
  };
  const months = Object.groupBy(pub, p => p.date.slice(0, 7));
  const empty = <div className="empty">{t("con.empty")}</div>;
  return (
    <>
      <p className="summary"><Rich s={t("con.summary", { p: pub.length, s: site.scheduled.length })} /></p>
      <div className="seg tabs" role="tablist">
        {[["scheduled", "con.scheduled", site.scheduled.length], ["published", "con.published", pub.length]].map(([id, key, n]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>{t(key)} <span className="n">{n}</span></button>
        ))}
      </div>
      <div className="card clist mt">
        {tab === "scheduled"
          ? site.scheduled.length ? site.scheduled.map(x => {
            const st = x.status;
            return (
              <div key={x.id} className="crow">
                <DateBox c={c} date={x.date} />
                <div className="body">
                  <div className="t">{x.title}</div><div className="s">{t("kind." + x.kind)}{x.link && <ExtLink c={c} url={x.link}>{t("con.read")}</ExtLink>}</div>
                  {st === "review" && !isTeam && (
                    <div className="row-actions">
                      <button className="btn sm primary" disabled={busy === x.id} onClick={() => ok(x)}><Icon name="check" /> {t("con.approve")}</button>
                      <button className="btn sm" onClick={() => openRequest({ title: x.title, type: "comment", linked: true })}><Icon name="chat" /> {t("con.comment")}</button>
                    </div>
                  )}
                </div>
                <Badge c={c} s={st} />
              </div>
            );
          }) : empty
          : pub.length ? Object.keys(months).sort().reverse().map(m => (
            <Fragment key={m}>
              <div className="month-h">{fm(m)}</div>
              {months[m].map(p => (
                <div key={p.id} className="crow">
                  <a className="thumb" href={p.url} target="_blank" rel="noopener noreferrer" tabIndex={-1} aria-hidden="true">
                    {/* eslint-disable-next-line @next/next/no-img-element -- thumbnails come straight from the client's own WordPress site */}
                    {p.image ? <img src={p.image} alt="" loading="lazy" /> : <Icon name="news" />}
                  </a>
                  <div className="body"><div className="t"><ExtLink c={c} url={p.url}>{p.title}</ExtLink></div><div className="s">{fd(p.date, { day: "numeric", month: "long" })} · {t("kind." + p.kind)}</div></div>
                </div>
              ))}
            </Fragment>
          )) : site.connected.posts && !site.published ? <div className="empty">{t("con.wait")}</div> : empty}
      </div>
    </>
  );
}

/* ---------- Improvements ---------- */
/** Google's own limits for "good" and "needs improvement". */
const speedLevel = (value, good, ok) => (value <= good ? "good" : value <= ok ? "ok" : "bad");
function SpeedCard({ c }) {
  const { site, t, nf, fd } = c, now = site.speed?.now, prev = site.speed?.previous;
  if (!now) return (
    <div className="card speed-card">
      <CardH title={t("fix.speed")} right={<span className="badge open">{t("fix.speed.badge")}</span>} />
      <p>{t("fix.speed.body")}</p>
      <div className="speed-steps"><span><Icon name="clock" /> {t("fix.speed.1")}</span><span><Icon name="target" /> {t("fix.speed.2")}</span><span><Icon name="eye" /> {t("fix.speed.3")}</span></div>
    </div>
  );
  const parts = [
    ["clock", "fix.speed.1", nf(now.lcpMs / 1000, 1) + " s", speedLevel(now.lcpMs, 2500, 4000)],
    ["target", "fix.speed.2", nf(now.tbtMs) + " ms", speedLevel(now.tbtMs, 200, 600)],
    ["eye", "fix.speed.3", nf(now.cls, 2), speedLevel(now.cls, .1, .25)],
  ];
  const level = speedLevel(100 - now.score, 10, 50);
  const mark = (lv, shift) => <span className={"pill mini speed-" + lv}>{t("fix.speed." + lv + (shift && lv === "bad" ? "Shift" : ""))}</span>;
  return (
    <div className="card speed-card">
      <CardH title={t("fix.speed")} right={mark(level)} />
      <p><b className="speed-score">{nf(now.score)}</b> {t("fix.speed.of")}</p>
      <div>
        {parts.map(([ic, key, value, lv]) => (
          <div key={key} className="topic"><span className="tn"><Icon name={ic} /> {t(key)}</span><span className="tc"><b>{value}</b>{mark(lv, ic === "eye")}</span></div>
        ))}
      </div>
      <p className="foot-note">{t("fix.speed.by", { date: fd(now.at) })}{prev && <><br />{t("fix.speed.prev", { n: nf(prev.score), date: fd(prev.at) })}</>}</p>
    </div>
  );
}

export function Improvements(c) {
  const { site, t, l, fd, fm, openRequest } = c, fixes = site.fixes;
  const [open, setOpen] = useState(null);
  const busy = fixes.filter(i => i.status !== "fixed"), done = fixes.filter(i => i.status === "fixed");
  const cats = [...new Set(fixes.map(i => i.category))];
  const dateTxt = i => (i.status === "fixed" ? t("fix.fixedIn", { date: fm(i.fixedOn) }) : t("fix.foundOn", { date: fm(i.foundOn) }));
  const item = i => {
    const isOpen = open === i.id, ok = i.status === "fixed";
    return (
      <div key={i.id} className={cn("fix", isOpen && "open-x")}>
        <button className="fix-h" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : i.id)}>
          <span className={cn("fix-ic", ok ? "ok" : "busy")}><Icon name={ok ? "check" : "clock"} /></span>
          <span className="fix-main"><span className="fix-t">{l(i.title)}</span><span className="fix-tag">{t("cat." + i.category)}</span></span>
          <span className="fix-d">{ok ? fm(i.fixedOn) : <Badge c={c} s={i.status} />}</span><Icon name="chevD" className="chev" />
        </button>
        <div className="fix-b">
          {i.was && i.now && (
            <div className="ba">
              <div className="box was"><div className="k">{t("fix.was")}</div>{l(i.was)}</div>
              <div className="arrow"><Icon name="arrowR" /></div>
              <div className={cn("box now", !ok && "pending")}><div className="k">{t(ok ? "fix.now" : "fix.plan")}</div>{l(i.now)}</div>
            </div>
          )}
          {i.impact && <div className="fix-why"><b>{t("fix.why")}:</b> {l(i.impact)}</div>}
          <div className="fix-foot">
            <span><Icon name={ok ? "check" : "clock"} /> {dateTxt(i)}</span>
            <button className="btn ghost sm" onClick={() => openRequest({ title: l(i.title), type: "question", linked: true })}><Icon name="chat" /> {t("fix.ask")}</button>
          </div>
        </div>
      </div>
    );
  };
  return (
    <>
      <div className="grid g-2 tiles">
        <div className="card tile"><span className="fix-ic ok"><Icon name="check" /></span><div><b>{done.length}</b>{t("fix.done")}</div></div>
        <div className="card tile"><span className="fix-ic busy"><Icon name="clock" /></span><div><b>{busy.length}</b>{t("fix.busy")}</div></div>
      </div>
      <p className="foot-note">{t("updated", { date: fd(site.updated) })}</p>
      <div className="grid g-2 res2 mt">
        <div className="card">
          <CardH title={t("fix.topics")} />
          <div>
            {cats.length ? cats.map(cat => {
              const d = done.filter(i => i.category === cat).length, b = busy.filter(i => i.category === cat).length;
              return (
                <div key={cat} className="topic"><span className="tn">{t("cat." + cat)}</span>
                  <span className="tc">{d > 0 && <span className="pill yes mini"><Icon name="check" />{d}</span>}{b > 0 && <span className="pill no mini"><Icon name="clock" />{b}</span>}</span>
                </div>
              );
            }) : <div className="empty-s">{t("fix.empty")}</div>}
          </div>
        </div>
        <SpeedCard c={c} />
      </div>
      {busy.length > 0 && <><h2 className="sec-h">{t("fix.busy")}</h2><div className="fixes">{busy.map(item)}</div></>}
      {done.length > 0 && <><h2 className="sec-h">{t("fix.done")}</h2><div className="fixes">{done.map(item)}</div></>}
    </>
  );
}

/* ---------- Questions ---------- */
const TYPE_IC = { update: "pencil", question: "help", comment: "chat" };
const useVisible = () => useSyncExternalStore(
  on => { document.addEventListener("visibilitychange", on); return () => document.removeEventListener("visibilitychange", on); },
  () => document.visibilityState === "visible", () => true);
function Thread({ c, x }) {
  const { site, t, fd, dispatch, state, toast, myRole, typing, sendTyping } = c;
  const [draft, setDraft] = useState(""), [busy, setBusy] = useState(false);
  const open = state.openThread === x.id, lm = x.messages.at(-1);
  const visible = useVisible(), endRef = useRef(null);
  // Read while open and on screen: the other side sees "Seen".
  useEffect(() => { if (open && visible && lm) dispatch(markRead(site.id, x.id)); }, [open, visible, lm?.id, site.id, x.id, dispatch]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (open) endRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [open, x.messages.length]);
  const myRead = myRole === "team" ? x.seenByTeam : x.seenByClient, theirRead = myRole === "team" ? x.seenByClient : x.seenByTeam;
  const unread = lm && lm.from !== myRole && (!myRead || myRead < lm.at);
  const seen = lm && lm.from === myRole && theirRead && theirRead >= lm.at;
  const otherTyping = typing?.threadId === x.id && typing.from !== myRole;
  const run = async (action, done) => {
    if (busy) return;
    setBusy(true);
    try { await dispatch(action); done?.(); } catch (e) { toast(t(e.status === 0 ? "err.offline" : "err.generic")); }
    setBusy(false);
  };
  const send = e => {
    e.preventDefault();
    if (draft.trim()) run(reply(site.id, x.id, draft.trim()), () => setDraft(""));
  };
  const who = m => (m.from === "team" ? t("com.team") : m.name === state.user.name ? t("com.you") : m.name);
  return (
    <div className={cn("thread", open && "open-x")}>
      <button className="thread-h" aria-expanded={open} onClick={() => dispatch(setOpenThread(open ? null : x.id))}>
        <div className="ic"><Icon name={TYPE_IC[x.type] || "chat"} /></div>
        <div className="body"><div className="t">{x.title}{unread && <span className="new-dot">{t("chat.new")}</span>}</div><div className="s">{lm?.text}</div></div>
        <Badge c={c} s={x.status} />
      </button>
      <div className="thread-b">
        {x.linked && <div className="linked-note">{t("com.linked", { t: x.linked })}</div>}
        <div className="msgs">
          {x.messages.map(m => (
            <div key={m.id} className={"msg " + m.from}>
              {m.from === "team"
                ? <span className="mark"><Image src="/assets/mark.png" alt="" width={24} height={24} /></span>
                : <div className="avatar sm">{initials(m.name)}</div>}
              <div><div className="who">{who(m)} · {fd(m.at, { day: "numeric", month: "short" })}</div><div className="bubble">{m.text}</div></div>
            </div>
          ))}
          {seen && <div className="seen"><Icon name="check" /> {t("chat.seen")}</div>}
          {otherTyping && <div className="typing" role="status"><span className="dots"><i /><i /><i /></span> {typing.from === "team" ? t("chat.typing.team") : t("chat.typing.client", { name: typing.name })}</div>}
          <div ref={endRef} />
        </div>
        <form className="reply" onSubmit={send}>
          <textarea rows={1} value={draft} onChange={e => { setDraft(e.target.value); if (e.target.value) sendTyping(x.id); }} placeholder={t("com.replyPh")} aria-label={t("com.replyPh")}
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form.requestSubmit(); } }} />
          <button className="btn primary" type="submit" disabled={busy} aria-label={t("btn.send")}><Icon name="send" /></button>
        </form>
        <div className="thread-actions">
          {x.status === "done"
            ? <button className="btn sm" disabled={busy} onClick={() => run(setStatus(site.id, x.id, "progress"))}>{t("com.reopen")}</button>
            : <button className="btn sm" disabled={busy} onClick={() => run(setStatus(site.id, x.id, "done"))}><Icon name="check" /> {t("com.done")}</button>}
        </div>
      </div>
    </div>
  );
}
export function Questions(c) {
  const { site, t, openRequest, isTeam, dispatch, toast } = c;
  // Opened from a notification or an email: show that question.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("thread");
    if (id && site.threads.some(x => x.id === id)) dispatch(setOpenThread(id));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const last = x => x.messages.at(-1)?.at ?? "";
  const list = site.threads.slice().sort((a, b) => (a.status === "done") - (b.status === "done") || last(b).localeCompare(last(a)));
  return (
    <>
      {!isTeam && <PushCard t={t} dispatch={dispatch} toast={toast} />}
      <button className="btn primary big-btn" onClick={() => openRequest({})}><Icon name="plus" /> {t("com.new")}</button>
      {list.length ? <div className="threads mt">{list.map(x => <Thread key={x.id} c={c} x={x} />)}</div> : <div className="card empty mt">{t("com.empty")}</div>}
    </>
  );
}

/* ---------- New question / request modal ---------- */
export function RequestModal(c) {
  const { request, close, t, site, dispatch, router, toast, isTeam } = c;
  const [kind, setKind] = useState(request.type || "question");
  const [title, setTitle] = useState(request.title || "");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const msgRef = useRef(null);
  const submit = async e => {
    e.preventDefault();
    if (busy) return;
    if (!title.trim() || !msg.trim()) { setErr(t("com.required")); return; }
    setBusy(true);
    try {
      await dispatch(addThread(site.id, { type: kind, title: title.trim(), text: msg.trim(), linked: request.linked ? request.title : null }));
      close();
      router.push(pagePath(site.id, "comments"));
      toast(t(isTeam ? "team.saved" : "com.sent"));
    } catch (e2) {
      setErr(t(e2.status === 0 ? "err.offline" : "err.generic"));
      setBusy(false);
    }
  };
  return (
    <Dialog.Root open onOpenChange={v => { if (!v) close(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay">
          <Dialog.Content className="modal" onOpenAutoFocus={e => { e.preventDefault(); if (window.innerWidth > 640) msgRef.current?.focus(); }}>
            <div className="modal-h">
              <div><Dialog.Title asChild><h2>{t("com.modal.title")}</h2></Dialog.Title><Dialog.Description asChild><p>{t("com.modal.sub")}</p></Dialog.Description></div>
              <Dialog.Close className="x" aria-label={t("btn.close")}><Icon name="x" /></Dialog.Close>
            </div>
            <form onSubmit={submit}>
              <div className="modal-b">
                {request.linked && <div className="linked-note">{t("com.linked", { t: request.title })}</div>}
                <div className="field"><label>{t("com.f.type")}</label>
                  <div className="radio-cards" role="radiogroup">
                    {["update", "question", "comment"].map(ty => (
                      <Fragment key={ty}>
                        <input type="radio" name="type" id={"ty-" + ty} value={ty} checked={kind === ty} onChange={() => setKind(ty)} />
                        <label htmlFor={"ty-" + ty}><Icon name={TYPE_IC[ty]} />{t("com.type." + ty)}</label>
                      </Fragment>
                    ))}
                  </div>
                </div>
                <div className="field"><label htmlFor="f-title">{t("com.f.title")}</label><input id="f-title" maxLength={120} placeholder={t("com.f.titlePh")} value={title} onChange={e => setTitle(e.target.value)} /></div>
                <div className="field"><label htmlFor="f-msg">{t("com.f.msg")}</label><textarea id="f-msg" ref={msgRef} placeholder={t("com.f.msgPh")} value={msg} onChange={e => setMsg(e.target.value)} /></div>
                <div className="form-err" role="alert">{err}</div>
              </div>
              <div className="modal-f">
                <button type="button" className="btn" onClick={close}>{t("btn.cancel")}</button>
                <button className="btn primary" type="submit" disabled={busy}><Icon name="send" /> {t("btn.send")}</button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/* ---------- Websites ---------- */
export function Websites({ site, sites, dispatch, router, t, nf }) {
  return (
    <div className="grid g-3">
      {sites.map(p => (
        <button key={p.id} className={cn("card site-card", p.id === site?.id && "current")} onClick={() => { dispatch(setSite(p.id)); router.push(pagePath(p.id)); }}>
          <div className="top"><div className="avatar site lg">{initials(p.name)}</div><div style={{ minWidth: 0 }}><div className="n">{p.name}</div><div className="d">{domainOf(p.url)}</div></div></div>
          <div className="score">{nf(p.seen)}<small>{t("kpi.seen")} · 28 d</small></div>
        </button>
      ))}
    </div>
  );
}
