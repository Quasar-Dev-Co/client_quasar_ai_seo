"use client";
import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { daysAgo, domainOf, initials } from "@/lib/data";
import { call, load, setSite } from "@/features/portal";
import { Icon } from "@/components/icons";
import { FormModal } from "@/components/form-modal";
import { pagePath } from "@/lib/paths";

/* The Team page: only for super users of the main Quasar AI SEO app. */

const CATS = ["indexing", "content", "links", "geo", "speed"];
const KINDS = ["article", "region", "story"];
const both = (nl, en) => (nl?.trim() ? { nl: nl.trim(), en: en?.trim() || undefined } : null);

function Row({ title, sub, badge, children }) {
  return (
    <div className="crow">
      <div className="body"><div className="t">{title}</div>{sub && <div className="s">{sub}</div>}</div>
      {badge}<div className="row-btns">{children}</div>
    </div>
  );
}
const Mini = ({ ic, label, ...props }) => <button type="button" className="btn sm" title={label} aria-label={label} {...props}><Icon name={ic} /></button>;
const Head = ({ title, sub, onAdd, add }) => (
  <div className="card-h"><div><h3>{title}</h3>{sub && <div className="sub">{sub}</div>}</div>{onAdd && <button className="btn sm primary" onClick={onAdd}><Icon name="plus" /> {add}</button>}</div>
);

export function Team(c) {
  const { t, dispatch, router, toast, fd } = c;
  const [data, setData] = useState(null), [problem, setProblem] = useState("");
  const [options, setOptions] = useState(null), [form, setForm] = useState(null), [managed, setManaged] = useState(null);
  const [link, setLink] = useState(null);

  const send = useCallback((path, method, body) => dispatch(call("/team" + path, { method, body })), [dispatch]);
  const refresh = useCallback(() => send("/overview").then(d => { setData(d); setProblem(""); }, e => setProblem(e.message)), [send]);
  useEffect(() => { refresh(); }, [refresh]);

  /** Runs a change; returns the error text for a form, or shows it when there is no form. */
  const change = async (path, method, body, done) => {
    try {
      const result = await send(path, method, body);
      await refresh();
      dispatch(load());
      if (done) done(result); else toast(t("team.saved"));
    } catch (e) { return e.message; }
  };
  const getOptions = async () => {
    if (options) return options;
    toast(t("team.asking"));
    try { const o = await send("/options"); setOptions(o); return o; } catch (e) { toast(e.message); return null; }
  };
  const showLink = client => r => { setLink({ ...client, link: r.link, emailed: r.emailed }); toast(t("team.saved")); };

  if (!data) return <div className="card empty">{problem || t("load.busy")}</div>;
  const siteChoices = data.sites.filter(s => s.active).map(s => [s.slug, s.name]);

  const addSite = async () => {
    const o = await getOptions();
    if (!o) return;
    const used = new Set(data.sites.map(s => s.wordpressSiteId));
    const free = o.wordpress.filter(w => !used.has(w.id));
    setForm({
      title: t("team.site.add"), sub: t("team.site.addSub"), initial: { wp: free[0]?.id ?? "" },
      fields: [
        { k: "wp", label: t("team.site.wp"), type: "select", options: [...free.map(w => [w.id, `${w.name} (${domainOf(w.url)})`]), ["", t("team.site.other")]] },
        { k: "name", label: t("team.site.name"), placeholder: t("team.site.namePh") },
        { k: "url", label: t("team.site.url"), placeholder: "https://" },
      ],
      onSubmit: v => {
        const wp = o.wordpress.find(w => w.id === v.wp);
        return change("/sites", "POST", { name: v.name?.trim() || wp?.name || "", url: v.url?.trim() || wp?.url || "", wordpressSiteId: wp?.id });
      },
    });
  };
  const addClient = () => setForm({
    title: t("team.client.add"), sub: t("team.client.addSub"), initial: { lang: "nl", sites: siteChoices.length === 1 ? [siteChoices[0][0]] : [], email: "" },
    fields: [
      { k: "name", label: t("team.client.name"), required: true }, { k: "email", label: t("auth.email"), type: "email", required: true },
      { k: "sites", label: t("team.client.sites"), type: "checks", options: siteChoices },
      { k: "lang", label: t("lang.switch"), type: "select", options: [["nl", "Nederlands"], ["en", "English"]] },
    ],
    onSubmit: v => change("/clients", "POST", { ...v, sendEmail: false }, r => showLink({ id: r.id, name: v.name, email: v.email })(r)),
  });
  const editClient = u => setForm({
    title: u.name, sub: u.email, initial: { name: u.name, sites: u.sites },
    fields: [{ k: "name", label: t("team.client.name"), required: true }, { k: "sites", label: t("team.client.sites"), type: "checks", options: siteChoices }],
    onSubmit: v => change(`/clients/${u.id}`, "PATCH", v),
  });
  const run = async (...args) => { const e = await change(...args); if (e) toast(e); };
  const copy = async () => { try { await navigator.clipboard.writeText(link.link); toast(t("team.link.copied")); } catch { /* the link is on screen to copy by hand */ } };

  return (
    <>
      <div className="card">
        <Head title={t("team.sites")} onAdd={addSite} add={t("team.site.add")} />
        <div className="clist-plain">
          {data.sites.length === 0 && <div className="empty-s">{t("team.sites.empty")}</div>}
          {data.sites.map(s => (
            <Row key={s.id} title={s.name} sub={[domainOf(s.url), s.waitingForClient > 0 && t("team.waitClient", { n: s.waitingForClient }), !s.gscSiteUrl && t("team.noGoogle")].filter(Boolean).join(" · ")}
              badge={!s.active ? <span className="badge low">{t("team.off")}</span> : s.waitingForUs > 0 && <span className="badge new">{t("team.waitUs", { n: s.waitingForUs })}</span>}>
              {s.active && <Mini ic="eye" label={t("team.open")} onClick={() => { dispatch(setSite(s.id)); router.push(pagePath(s.id, s.waitingForUs ? "comments" : "overview")); }} />}
              <button className={cn("btn sm", managed === s.slug && "primary")} onClick={() => setManaged(m => (m === s.slug ? null : s.slug))}><Icon name="pencil" /> {t("team.manage")}</button>
            </Row>
          ))}
        </div>
      </div>

      {managed && data.sites.some(s => s.slug === managed) && <Manage key={managed} slug={managed} {...{ c, send, setForm, getOptions, refreshAll: refresh }} />}

      <div className="card mt">
        <Head title={t("team.clients")} sub={t("team.clients.sub")} onAdd={siteChoices.length ? addClient : null} add={t("team.client.add")} />
        {link && (
          <div className="invite">
            <b>{t("team.link.title", { name: link.name })}</b><span>{link.emailed ? t("team.link.emailed", { email: link.email }) : t("team.link.sub")}</span>
            <code>{link.link}</code>
            <div className="row-actions">
              <button className="btn sm primary" onClick={copy}><Icon name="share" /> {t("team.link.copy")}</button>
              {!link.emailed && <button className="btn sm" onClick={() => run(`/clients/${link.id}/invite`, "POST", { sendEmail: true }, r => { showLink(link)(r); if (!r.emailed) toast(t("team.link.failed")); })}><Icon name="send" /> {t("team.link.email", { email: link.email })}</button>}
              <button className="btn sm ghost" onClick={() => setLink(null)}>{t("btn.close")}</button>
            </div>
          </div>
        )}
        <div className="clist-plain">
          {data.clients.length === 0 && <div className="empty-s">{t("team.clients.empty")}</div>}
          {data.clients.map(u => (
            <Row key={u.id} title={u.name} sub={[u.email, u.sites.map(id => data.sites.find(s => s.slug === id)?.name).join(", ") || t("team.client.noSites"), u.lastLoginAt && t("team.client.last", { date: fd(u.lastLoginAt) })].filter(Boolean).join(" · ")}
              badge={<span className={"badge " + (!u.active ? "low" : u.ready ? "done" : "new")}>{t(!u.active ? "team.off" : u.ready ? "team.client.ready" : "team.client.invited")}</span>}>
              <Mini ic="pencil" label={t("btn.edit")} onClick={() => editClient(u)} />
              {u.active && <button className="btn sm" onClick={() => run(`/clients/${u.id}/invite`, "POST", { sendEmail: false }, showLink(u))}>{t("team.client.link")}</button>}
              <button className="btn sm" onClick={() => run(`/clients/${u.id}`, "PATCH", { active: !u.active })}>{t(u.active ? "team.turnOff" : "team.turnOn")}</button>
            </Row>
          ))}
        </div>
      </div>
      {form && <FormModal t={t} close={() => setForm(null)} {...form} />}
    </>
  );
}

/* ---------- One website: reports, improvements, articles, goals, connections ---------- */
function Manage({ c, slug, send, setForm, getOptions, refreshAll }) {
  const { t, l, nf, fd, toast, dispatch } = c;
  const [d, setD] = useState(null), [tab, setTab] = useState("reports"), [sure, setSure] = useState(null);
  const path = `/sites/${slug}`;
  const refresh = useCallback(() => send(path).then(setD, e => toast(e.message)), [send, path, toast]);
  useEffect(() => { refresh(); }, [refresh]);
  const change = async (sub, method, body) => {
    try { await send(path + sub, method, body); await Promise.all([refresh(), refreshAll()]); dispatch(load()); toast(t("team.saved")); } catch (e) { return e.message; }
  };
  if (!d) return <div className="card mt empty">{t("load.busy")}</div>;

  /** First click asks, second click deletes. */
  const del = sub => (sure === sub
    ? <button className="btn sm danger" onClick={async () => { setSure(null); const e = await change(sub, "DELETE"); if (e) toast(e); }}>{t("btn.sure")}</button>
    : <Mini ic="x" label={t("btn.delete")} onClick={() => setSure(sub)} />);

  const reportForm = r => setForm({
    title: t("team.rep.add"), sub: t("team.rep.addSub"),
    initial: { reportDate: r?.reportDate ?? daysAgo(0), titleNl: r?.title?.nl ?? "", titleEn: r?.title?.en ?? "", aiNow: r?.ai?.now ?? "", aiPrev: r?.ai?.prev ?? "" },
    fields: [
      { k: "reportDate", label: t("team.rep.date"), type: "date", required: true }, { k: "file", label: t("team.rep.file"), type: "file" },
      { k: "titleNl", label: t("team.f.title") + " (NL)", half: true }, { k: "titleEn", label: t("team.f.title") + " (EN)", half: true },
      { k: "aiNow", label: t("team.rep.aiNow"), type: "number", half: true }, { k: "aiPrev", label: t("team.rep.aiPrev"), type: "number", half: true },
    ],
    onSubmit: v => { const body = new FormData(); for (const [k, x] of Object.entries(v)) if (x) body.set(k, x); return change("/reports", "POST", body); },
  });
  const fixForm = f => setForm({
    title: t(f ? "btn.edit" : "team.fix.add"),
    initial: {
      category: f?.category ?? "content", status: f?.status ?? "progress", foundOn: f?.foundOn ?? daysAgo(0), fixedOn: f?.fixedOn ?? "",
      ...Object.fromEntries(["title", "was", "now", "impact"].flatMap(k => [[k + "Nl", f?.[k]?.nl ?? ""], [k + "En", f?.[k]?.en ?? ""]])),
    },
    fields: [
      { k: "titleNl", label: t("team.f.title") + " (NL)", required: true, half: true }, { k: "titleEn", label: t("team.f.title") + " (EN)", half: true },
      { k: "category", label: t("team.fix.cat"), type: "select", options: CATS.map(x => [x, t("cat." + x)]), half: true },
      { k: "status", label: "Status", type: "select", options: ["open", "progress", "fixed"].map(x => [x, t("status." + x)]), half: true },
      ...[["was", "fix.was"], ["now", "fix.now"], ["impact", "fix.why"]].flatMap(([k, key]) => [
        { k: k + "Nl", label: t(key) + " (NL)", type: "textarea", half: true }, { k: k + "En", label: t(key) + " (EN)", type: "textarea", half: true }]),
      { k: "foundOn", label: t("team.fix.found"), type: "date", required: true, half: true }, { k: "fixedOn", label: t("team.fix.fixed"), type: "date", half: true },
    ],
    onSubmit: v => change("/fixes" + (f ? "/" + f.id : ""), f ? "PUT" : "POST", {
      category: v.category, status: v.status, foundOn: v.foundOn, fixedOn: v.fixedOn || null,
      title: both(v.titleNl, v.titleEn), was: both(v.wasNl, v.wasEn), now: both(v.nowNl, v.nowEn), impact: both(v.impactNl, v.impactEn),
    }),
  });
  const contentForm = x => setForm({
    title: t(x ? "btn.edit" : "team.con.add"), sub: t("team.con.sub"),
    initial: { title: x?.title ?? "", kind: x?.kind ?? "article", status: x?.status ?? "planned", publishOn: x?.publishOn ?? daysAgo(0), link: x?.link ?? "", wpPostId: String(x?.wpPostId ?? "") },
    fields: [
      d.drafts.length > 0 && { k: "wpPostId", label: t("team.con.draft"), type: "select", options: [["", t("team.con.noDraft")], ...d.drafts.map(p => [String(p.wpPostId), p.title])] },
      { k: "title", label: t("team.f.title"), placeholder: d.drafts.length ? t("team.con.titlePh") : undefined },
      { k: "kind", label: t("team.con.kind"), type: "select", options: KINDS.map(k => [k, t("kind." + k)]), half: true },
      { k: "status", label: "Status", type: "select", options: ["planned", "writing", "review", "scheduled"].map(k => [k, t(k === "review" ? "team.con.review" : "status." + k)]), half: true },
      { k: "publishOn", label: t("team.con.date"), type: "date", required: true, half: true }, { k: "link", label: t("team.con.link"), placeholder: "https://", half: true },
    ],
    onSubmit: v => change("/content" + (x ? "/" + x.id : ""), x ? "PUT" : "POST", {
      ...v, title: v.title.trim() || d.drafts.find(p => String(p.wpPostId) === v.wpPostId)?.title || "", wpPostId: v.wpPostId ? Number(v.wpPostId) : null,
    }),
  });
  const goalForm = () => setForm({
    title: t("team.goals"), sub: t("team.goals.sub"), initial: d.goals,
    fields: [["impr", "kpi.seen"], ["clicks", "kpi.visits"], ["ai", "kpi.ai"]].map(([k, key]) => ({ k, label: t(key), type: "number" })),
    onSubmit: v => change("/goals", "PUT", Object.fromEntries(["impr", "clicks", "ai"].map(k => [k, Number(v[k]) || null]))),
  });
  const connectForm = async () => {
    const o = await getOptions();
    if (!o) return;
    const s = d.site, none = ["", t("team.con.none")];
    setForm({
      title: s.name, initial: { name: s.name, gscSiteUrl: s.gscSiteUrl ?? "", gaPropertyId: s.gaPropertyId ?? "", wordpressSiteId: s.wordpressSiteId ?? "" },
      fields: [
        { k: "name", label: t("team.site.name"), required: true },
        { k: "gscSiteUrl", label: "Google Search Console", type: "select", options: [none, ...o.searchConsole.map(x => [x, x])] },
        { k: "gaPropertyId", label: "Google Analytics", type: "select", options: [none, ...o.analytics.map(x => [x.id, `${x.name}${x.urls[0] ? ` (${domainOf(x.urls[0])})` : ""}`])] },
        { k: "wordpressSiteId", label: "WordPress", type: "select", options: [none, ...o.wordpress.map(x => [x.id, `${x.name} (${domainOf(x.url)})`])] },
      ],
      onSubmit: v => change("", "PATCH", v),
    });
  };

  const tabs = { reports: d.reports.length, fixes: d.fixes.length, content: d.content.length, settings: null };
  return (
    <div className="card mt">
      <div className="card-h"><div className="manage-h"><div className="avatar site sm">{initials(d.site.name)}</div><h3>{d.site.name}</h3></div></div>
      <div className="seg tabs team-tabs" role="tablist">
        {Object.entries(tabs).map(([id, n]) => <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => { setTab(id); setSure(null); }}>{t("team.tab." + id)} {n !== null && <span className="n">{n}</span>}</button>)}
      </div>
      <div className="clist-plain mt">
        {tab === "reports" && <>
          <button className="btn sm primary" onClick={() => reportForm()}><Icon name="plus" /> {t("team.rep.add")}</button>
          {d.reports.map(r => (
            <Row key={r.id} title={l(r.title) || t("team.rep.one", { date: fd(r.reportDate) })} sub={[fd(r.reportDate), r.ai?.now != null && `${t("kpi.ai")}: ${nf(r.ai.now)}`].filter(Boolean).join(" · ")}>
              {r.file && <a className="btn sm" href={r.file} target="_blank" rel="noopener noreferrer"><Icon name="file" /> PDF</a>}
              <Mini ic="pencil" label={t("btn.edit")} onClick={() => reportForm(r)} />{del("/reports/" + r.id)}
            </Row>
          ))}
        </>}
        {tab === "fixes" && <>
          <button className="btn sm primary" onClick={() => fixForm()}><Icon name="plus" /> {t("team.fix.add")}</button>
          {d.fixes.map(f => <Row key={f.id} title={l(f.title)} sub={t("cat." + f.category)} badge={<span className={"badge " + f.status}>{t("status." + f.status)}</span>}><Mini ic="pencil" label={t("btn.edit")} onClick={() => fixForm(f)} />{del("/fixes/" + f.id)}</Row>)}
        </>}
        {tab === "content" && <>
          <button className="btn sm primary" onClick={() => contentForm()}><Icon name="plus" /> {t("team.con.add")}</button>
          {d.content.map(x => (
            <Row key={x.id} title={x.title} sub={[fd(x.publishOn), t("kind." + x.kind), x.approvedAt && t("team.con.approved", { name: x.approvedBy, date: fd(x.approvedAt) })].filter(Boolean).join(" · ")}
              badge={<span className={"badge " + (x.approvedAt ? "done" : x.status)}>{t(x.status === "review" ? (x.approvedAt ? "team.con.ok" : "team.con.review") : "status." + x.status)}</span>}>
              <Mini ic="pencil" label={t("btn.edit")} onClick={() => contentForm(x)} />{del("/content/" + x.id)}
            </Row>
          ))}
        </>}
        {tab === "settings" && <>
          <Row title={t("team.goals")} sub={[["impr", "kpi.seen"], ["clicks", "kpi.visits"], ["ai", "kpi.ai"]].map(([k, key]) => `${t(key)}: ${nf(d.goals[k])}`).join(" · ")}><Mini ic="pencil" label={t("btn.edit")} onClick={goalForm} /></Row>
          <Row title={t("team.connect")} sub={`Search Console: ${d.site.gscSiteUrl ?? "—"} · Analytics: ${d.site.gaPropertyId ?? "—"} · WordPress: ${d.site.wordpressSiteId ? t("team.connected") : "—"}`}><Mini ic="pencil" label={t("btn.edit")} onClick={connectForm} /></Row>
          <Row title={t("team.show")} sub={t(d.site.active ? "team.show.on" : "team.show.off")}><button className="btn sm" onClick={async () => { const e = await change("", "PATCH", { active: !d.site.active }); if (e) toast(e); }}>{t(d.site.active ? "team.turnOff" : "team.turnOn")}</button></Row>
        </>}
      </div>
    </div>
  );
}
