// Every page of a website has that website's id from the database in its address: /<id>, /<id>/results, ...
// So a link always opens the same website, after a reload, in another tab or on another device.
export const SITE_PAGES = ["overview", "results", "content", "fixes", "comments"];
export const OTHER_PAGES = ["websites", "team"]; // not about one website

const UID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUid = value => UID.test(value ?? "");

/** The address of a page; without a website id only the pages that are not about one website. */
export function pagePath(siteId, section = "overview") {
  if (OTHER_PAGES.includes(section) || !siteId) return section === "overview" ? "/" : "/" + section;
  return "/" + siteId + (section === "overview" ? "" : "/" + section);
}

/** Where to go after signing in: the page that was asked for, if it is one of ours. */
export function nextPath() {
  const next = new URLSearchParams(window.location.search).get("next") || "/";
  return next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/";
}

/** People without a working link have nothing to see here: they go to Enquiries in the main dashboard. */
export const NO_ACCESS_URL = (process.env.NEXT_PUBLIC_MAIN_APP_URL || "https://seo.quasarasoft.com").replace(/\/+$/, "") + "/enquiries";
