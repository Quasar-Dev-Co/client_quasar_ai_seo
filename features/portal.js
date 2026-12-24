import { configureStore, createSlice } from "@reduxjs/toolkit";
import { request } from "@/lib/api";

/** Came in with a link from the main dashboard: no account, one website. */
export const byLink = user => !!user?.siteId;

const initialState = {
  lang: "nl", theme: "light", period: "1m", siteId: null, openThread: null, hydrated: false,
  token: null, user: null, sites: [],
  known: false, // the list of websites has been loaded
  pages: {}, // everything the backend sent, per website
  linkEnded: false,
  problem: null, // why the last load failed: "offline" or "error"
};

const slice = createSlice({
  name: "portal",
  initialState,
  reducers: {
    hydrate: (state, { payload: p }) => {
      if (["nl", "en"].includes(p.lang)) state.lang = p.lang;
      if (["1m", "3m", "6m"].includes(p.period)) state.period = p.period;
      if (p.theme === "dark") state.theme = "dark";
      if (p.token && p.user) Object.assign(state, { token: p.token, user: p.user, siteId: p.siteId ?? null, sites: p.sites ?? [], pages: p.pages ?? {} });
      state.hydrated = true;
    },
    setLang: (s, a) => { s.lang = a.payload; },
    toggleTheme: s => { s.theme = s.theme === "dark" ? "light" : "dark"; },
    setPeriod: (s, a) => { s.period = a.payload; },
    setSite: (s, a) => { s.siteId = a.payload; s.openThread = null; s.problem = null; },
    setOpenThread: (s, a) => { s.openThread = a.payload; },
    signedIn: (s, { payload: { token, user } }) => {
      if (s.user?.id !== user.id) Object.assign(s, { siteId: null, sites: [], pages: {}, openThread: null });
      Object.assign(s, { token, user, problem: null, linkEnded: false });
      if (user.lang) s.lang = user.lang;
    },
    // Someone who came with a link has no login to go back to; they see that the link has ended.
    signedOut: s => ({ ...initialState, lang: s.lang, theme: s.theme, period: s.period, hydrated: true, linkEnded: byLink(s.user) }),
    gotMe: (s, { payload: { user, sites } }) => {
      s.user = user;
      s.sites = sites;
      s.known = true;
      if (!sites.some(x => x.id === s.siteId)) s.siteId = sites[0]?.id ?? null;
      for (const id of Object.keys(s.pages)) if (!sites.some(x => x.id === id)) delete s.pages[id];
      s.problem = null;
    },
    gotPage: (s, { payload }) => { s.pages[payload.id] = payload; s.problem = null; },
    gotThreads: (s, { payload: { siteId, threads } }) => { if (s.pages[siteId]) s.pages[siteId].threads = threads; },
    failed: (s, a) => { s.problem = a.payload; },
  },
});

export const { hydrate, toggleTheme, setPeriod, setSite, setOpenThread, signedIn, signedOut } = slice.actions;
const { gotMe, gotPage, gotThreads, failed, setLang } = slice.actions;
export const makeStore = () => configureStore({ reducer: { portal: slice.reducer } });

/** The part of the state kept in this tab (sessionStorage): the login, and the last numbers for when there is no internet. Preferences also go to localStorage (components/providers.jsx). */
export const persisted = ({ lang, theme, period, siteId, token, user, sites, pages }) =>
  ({ lang, theme, period, siteId, token, user, sites, pages: pages[siteId] ? { [siteId]: pages[siteId] } : {} });

// ─── Talking to the backend ───

/** A request with the login attached. Signs out when the login is no longer valid. */
export const call = (path, options) => async (dispatch, getState) => {
  const { token } = getState().portal;
  try {
    return await request(path, { ...options, token });
  } catch (error) {
    if (error.status === 401 && getState().portal.token === token) dispatch(signedOut());
    throw error;
  }
};

/** Get the list of websites and the page of the chosen one. */
export const load = () => async (dispatch, getState) => {
  const { token } = getState().portal;
  const current = () => getState().portal.token === token; // not signed out in the meantime
  try {
    const me = await dispatch(call("/me"));
    if (!current()) return;
    dispatch(gotMe(me));
    const { siteId } = getState().portal;
    const page = siteId && await dispatch(call(`/sites/${siteId}`));
    if (page && current()) dispatch(gotPage(page));
  } catch (error) {
    if (current()) dispatch(failed(error.status === 0 ? "offline" : "error"));
  }
};

export const changeLang = lang => (dispatch, getState) => {
  dispatch(setLang(lang));
  // Remembered on the server too, for the language of emails.
  if (getState().portal.user?.role === "client") dispatch(call("/me", { method: "PATCH", body: { lang } })).catch(() => {});
};

export const approve = (siteId, id) => async dispatch => {
  await dispatch(call(`/sites/${siteId}/content/${id}/approve`, { method: "POST" }));
  await dispatch(load());
};

const threads = (siteId, path, method, body) => async dispatch => {
  const result = await dispatch(call(`/sites/${siteId}/threads${path}`, { method, body }));
  dispatch(gotThreads({ siteId, threads: result.threads }));
  return result;
};
export const addThread = (siteId, thread) => async dispatch => {
  const { id } = await dispatch(threads(siteId, "", "POST", thread));
  dispatch(setOpenThread(id));
};
export const reply = (siteId, id, text) => threads(siteId, `/${id}/messages`, "POST", { text });
export const setStatus = (siteId, id, status) => threads(siteId, `/${id}`, "PATCH", { status });

// ─── Live chat ───

/** The questions again, after a live update (lib/realtime.js). */
export const refreshThreads = siteId => async dispatch => {
  const { threads } = await dispatch(call(`/sites/${siteId}/threads`));
  dispatch(gotThreads({ siteId, threads }));
  return threads;
};
/** This person has read the question: the other side sees "Seen". */
export const markRead = (siteId, id) => dispatch => dispatch(call(`/sites/${siteId}/threads/${id}/read`, { method: "POST" })).catch(() => {});
