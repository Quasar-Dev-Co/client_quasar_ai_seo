import translations from "@/data/translations.json";

/** Weeks per period; the backend sends whole 7-day blocks, so 1 month = 28 days. */
export const periods = { "1m": 4, "3m": 13, "6m": 26 };
const locale = lang => (lang === "nl" ? "nl-NL" : "en-GB");

export const text = (lang, key, vars = {}) => Object.entries(vars).reduce((s, [k, v]) => s.replaceAll("{" + k + "}", String(v)), translations[lang]?.[key] ?? translations.nl[key] ?? key);
export const localized = (lang, value) => (typeof value === "object" && value !== null ? value[lang] ?? value.nl : value ?? "");
/** Number with exactly `d` decimals, as the original prototype formats it; missing values show as a dash. */
export const display = (lang, n, d = 0) => (n == null ? "—" : new Intl.NumberFormat(locale(lang), { maximumFractionDigits: d, minimumFractionDigits: d }).format(n));
/** Accepts 2026-12, 2026-12-20 and full timestamps. */
export const dateLabel = (lang, date, opts = { day: "numeric", month: "short", year: "numeric" }) =>
  new Intl.DateTimeFormat(locale(lang), opts).format(new Date(date.length === 7 ? date + "-15T12:00:00Z" : date.length === 10 ? date + "T12:00:00Z" : date));
export const localeOf = locale;
export const initials = name => name.split(/\s+/).filter(w => /^[A-Za-z]/.test(w)).slice(0, 2).map(w => w[0].toUpperCase()).join("") || "W";
export const domainOf = url => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
export const daysAgo = n => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

/** Numbers for the chosen period. AI figures come from the monthly report and are always about 28 days. */
export function getStats(site, period) {
  const g = site.google?.totals[period];
  return {
    seen: g?.now.seen, seenPrev: g?.prev?.seen, visits: g?.now.visits, visitsPrev: g?.prev?.visits,
    ai: site.ai?.now, aiPrev: site.ai?.prev,
    // Live from Google Analytics when that is connected, otherwise from the report.
    chatgpt: site.chatgpt?.[period] ?? (site.ai?.chatgpt ? { now: site.ai.chatgpt[0], prev: site.ai.chatgpt[1] } : null),
  };
}
/** The last weeks of a weekly series that fall in the chosen period. */
export const inWindow = (arr, period) => arr.slice(-periods[period]);
