# Project memory — client_quasar_ai_seo

The shared memory for this project: what it is, what has been done, every decision and why, and what comes next.
**Every agent (Claude or other) should read this first, and add to it at the end of a work session** (see "How to keep this memory" at the bottom).

> Public repository: never write passwords, keys, tokens, IP-specific access details client names or client secrets in this file.
> Server access details live in `docs/SERVER_PRIVATE.md`, which is git-ignored and exists only on the owner's PC.

---

## 1. What this is

- **Product:** the client portal of **QuasarAISEO** (GitHub org: Quasar-Dev-Co). Clients log in to see how their website is found in Google and in AI answers (GEO): results, content being published for them, SEO fixes, and a place to ask questions.
- **Variant of the main app `quasaraiseo`:** same backend (`quasar-ai-seo-backend`), same database and same storage.
- **Languages:** Dutch (default) and English, switchable in the UI. All UI texts are in `data/translations.json` (nl + en, same keys).
- **Status (2026-12-21):** login, live data, questions, approvals, reports and a Team page all work against the backend, tested on the owner's PC. Live at https://portal.quasarasoft.com since 2026-12-22.

## 2. Where things are

| What | Where |
|---|---|
| This project (the one to work in) | `C:\Users\infop\Desktop\client_quasar_ai_seo` → GitHub `Quasar-Dev-Co/client_quasar_ai_seo` (public) |
| Previous working copy (source of this copy, kept as is) | `C:\Users\infop\Desktop\QuasarAISEO Client Portal` |
| Design reference | The main app `C:\Users\infop\Desktop\quasaraiseo` (`app/globals.css`, `components/dashboard/`, `components/auth/`). The old prototype `QuasarAISEO-Visibility` is no longer the reference. |
| **Backend** | `C:\Users\infop\Desktop\quasar-ai-seo-backend\src\modules\portal\` (API under `/api/portal`, switched on by two lines in `src/app.ts`) |
| Server + database details | `docs/SERVER_PRIVATE.md` (private, git-ignored) |

## 3. Tech stack and environment

- **Next.js 16.5.3 (App Router)**, React 19, Redux Toolkit + React Redux, Chart.js 4.6, Radix Dialog, IBM Plex Sans via `next/font`. Plain CSS (no Tailwind).
- **Read `AGENTS.md`:** this Next.js version differs from older training data — read the guide in `node_modules/next/dist/docs/` before writing Next.js code.
- **Windows machine with Application Control:** the native SWC compiler is blocked, so builds use Webpack (`next dev --webpack`, `next build --webpack`) and the SWC WebAssembly fallback. `npm install` runs `scripts/prepare-swc.cjs` to put it in place. A "native compiler" warning before the fallback loads is normal.
- Node 26, npm 11. `sharp` is available (used by the icon script).
- **Commands:** `npm run dev` (http://localhost:3000), `npm run build`, `npm run start`, `npm run lint` (must stay at 0 warnings).
- **Known trap:** if a production build shows a serif font instead of IBM Plex Sans, the Webpack cache in `.next` is stale (font class hash in HTML ≠ CSS). Fix: delete `.next`, build again. Happened once on 2026-12-19.
- Local test port used so far: 3124. Stop servers you start (by PID), never others.

## 4. Code map

- `app/layout.jsx` — font, metadata (incl. Apple web-app tags), theme colour, and a tiny script that sets the dark theme before the first paint.
- `app/page.jsx`, `app/[section]/page.jsx`, `app/[section]/[page]/page.jsx` — routes. Every page of a website has its database id (`PortalSite.id`) in the address: `/<id>` (overview), `/<id>/results`, `/<id>/content`, `/<id>/fixes`, `/<id>/comments`. `/websites` and `/team` have no id. Old addresses (`/`, `/results`, …) and ids the person may not see move to the chosen website's address. Not signed in → `/login?next=<address>`, back there after signing in. Helpers in `lib/paths.js`.
- `app/globals.css` — all styles, rewritten 2026-12-21. Colours are variables at the top; `html.dark` overrides them for the dark theme.
- `app/manifest.js` — web app manifest (served at `/manifest.webmanifest`).
- `components/dashboard.jsx` — app shell: sidebar, topbar, period + language switches, site switcher popover, bottom nav (mobile), toast, request modal; registers the service worker.
- `components/views.jsx` — all pages: Overview, Results (Google / AI tabs), Content (scheduled / published), Improvements (fixes), Questions (threads), Websites, RequestModal.
- `components/chart.jsx` — Chart.js combo chart with the original options (`beginAtZero: true` is required — Chart.js 4.6 otherwise starts mixed bar charts above 0).
- `components/icons.jsx` — `<Icon name="…" />` over **Lucide** (`lucide-react`, the same icons as the main app). Add a name to the list there to use a new icon.
- `components/pwa.jsx` — service-worker registration (production only; unregisters in dev), install button/card, iPhone/Mac install guide, offline notice.
- `components/providers.jsx` — Redux provider; saves login, choices and the last numbers of the chosen website in `localStorage` (`quasar-portal-v2`); loads data on sign-in, website switch and return to the tab.
- `components/auth.jsx` — `/login` (with "forgot password") and `/set-password#<token>` (invite and reset links).
- `components/team.jsx` — `/team`, only for super users of the main app: websites, client logins, reports, improvements, articles, goals, connections. `components/form-modal.jsx` — the pop-up form it uses.
- `features/portal.js` — Redux slice and all calls to the backend. `lib/api.js` — the fetch helper; address from `NEXT_PUBLIC_API_URL`.
- `lib/data.js` — number/date formatting per language, `getStats`.
- `data/translations.json` — all UI texts. `data/snapshot.json` and `data/reports/` — the prototype's client data, already imported; git-ignored, not used by the site.
- `db/` — the first database design, only on the owner's PC (not in git). **Not used any more**, see §8.
- `public/sw.js` — service worker. `public/icons/`, `public/screenshots/` — PWA icons and install screenshots. `public/assets/` — logos (reports are in the backend's storage).
- `scripts/prepare-swc.cjs` — SWC fallback. `scripts/generate-pwa-icons.cjs` — builds all icons from `public/assets/icon.png`.

## 5. Design rules (decided by the owner)

- **The UI follows the main app quasaraiseo** (owner, 2026-12-21; this replaces "match the prototype"): IBM Plex Sans, neutral grey surfaces, flat cards with a thin border and no shadow, magenta `#D11F76` for buttons, links and the active item, violet `#7A48ED` only as hover of filled buttons. No gradients on pages, no gradient text, no capital-letter labels.
- Frame: sidebar 264 px with groups and a short hint under each item, 56 px top bar with breadcrumb, language, theme and account menu, page title with one sentence. Phones and tablets keep the bottom bar.
- Light and dark theme; light is the default. Use the variables, never fixed colours in components.
- Charts: blue bars (seen) and a magenta line (visitors), colours from the `--chart-…` variables.
- **Must work on every device:** phones (320–430 px), tablets portrait (768) and landscape (1024), PC (1280–1440), big PC (1920, 2560). Below 960 px the sidebar becomes a bottom nav. From 1600 px content widens to 1320 px; from 2200 px to 1560 px. Checked with an automated overflow test over 8 pages × 9 sizes (72 combinations, all clean).
- **Must be installable as an app (PWA)** with offline support — see §7.

## 6. History (what was done, in order)

### 2026-12-19 — review of the original Next.js migration
Full check of the project the owner already had: build OK, all routes 200, `/nope` 404, translations complete, `npm audit` 0 vulnerabilities, report PDF vs data compared.
Findings then: purple bar in mobile nav, hydration flash, missing demo empty states, hard-coded texts, dropdown not closing on outside click, toast not auto-closing, no favicon, "(demo) (demo)" label, page names derived from slugs, a −31.4 % red delta on 3 months, keywords/top pages ignoring the chosen period, and small differences between the report and the weekly sums (labelled in the UI).

### 2026-12-19 — redesign to match the original prototype
Owner: "I need full design match … so many gradients, match it."
- Replaced Tailwind + shadcn components + Recharts + lucide with the prototype's own CSS (ported verbatim), icon set and Chart.js settings. Removed packages: recharts, lucide-react, class-variance-authority, tailwind-merge, @radix-ui/react-slot, tailwindcss, @tailwindcss/postcss, postcss.
- Views rebuilt with the prototype's markup. Restored bold text in 7 translation keys; added `chart.src1m`, `ai.est6m`, `fix.empty`.
- Fixed: chart y-axis starting at 0 (`beginAtZero`), popover closes on outside click/Escape/resize, toast closes after 3 s, loading state hidden until hydrated (no flash), favicon/apple icon.
- Verified side by side with the prototype (desktop + 375 px mobile): matching.

### 2026-12-19 — responsive pass + PWA
Owner: "proper UI on all devices (PC, big PC, mobile, tab) and a proper PWA install setup."
- Responsive fixes: 320 px Results tab overflow; tablet-portrait title/period row and compact bottom nav; wider layout on big screens.
- PWA: manifest (name "QuasarAISEO Visibility", short "QuasarAISEO", standalone, theme `#5B21E6`, shortcuts Resultaten/Content/Vragen, screenshots), icon set incl. maskable and Apple icon, service worker with offline cache, install button (sidebar) + install card (overview, ≤960 px, "Later" hides 7 days), iPhone/iPad and Mac Safari step-by-step guide, offline notice, security headers in `next.config.mjs`.
- Verified in real headless Chrome over the DevTools protocol: SW active, 6 pages + ~33 files cached, Chrome installability errors: none, every page opens offline, in-app navigation works offline, iPhone guide renders.
- Note: the Claude desktop app's built-in browser blocks service workers ("unknown error when fetching the script") — test PWA features in real Chrome, not there.
- Found and fixed a production-only font bug (stale `.next` cache, see §3).

### 2026-12-19/20 — server and database
Set up on the owner's own server. Details are in `docs/SERVER_PRIVATE.md`.

### 2026-12-20 — moved to this folder
Project copied (without `node_modules`/`.next`) from `QuasarAISEO Client Portal` into this git repository; `npm ci` run here; this memory written.

### 2026-12-21 — backend, login and Team page
Owner: the portal is a variant of quasaraiseo; write its backend inside quasar-ai-seo-backend, use the same database and storage, and break nothing there.
- Backend: one new folder `src/modules/portal/` + two lines in `app.ts`. Ten new tables, all named `Portal…`, create themselves; no existing table changed. Database backup made on the server first.
- Live data from what the main app already connects: Search Console (all totals, charts, keywords, pages), Analytics (ChatGPT visitors), WordPress (online and scheduled posts). Cached in `PortalCache` (6 h / 12 h / 1 h). AI-answer figures come from the monthly report, because Google offers no API for them.
- Two kinds of login: clients (`PortalUser`, invited with a link, see only their own websites) and team (super users of the main app, same password). Portal logins do not work in the main app, nor the other way round.
- First client imported (report PDF, AI figures, 10 improvements, goals). Sample questions, sample schedule and the demo website were left out.
- Texts that were only true for the first client or November were made general. The fake automatic reply is gone.
- Tested: 60+ backend checks (client separation, roles, links, uploads, approvals), every page at 320/390/768/1280 px, and a second real website.

### 2026-12-21 — new design, following the main app
Owner: take the design of quasaraiseo and use it in the client portal.
- New stylesheet, page frame, split sign-in screen, account menu and dark theme. Functions and data did not change.
- Install screenshots retaken with made-up data (no client data in this public repo).
- Checked with a pretend backend: all pages at 320 to 1440 px in Dutch and English, both themes, text contrast.

### 2026-12-21 — links that open without a login
Owner: make a link in the main dashboard, email it to the customer, the customer opens it and sees everything, no login.
- Main dashboard: page `/client-links` (admins only). It makes a link for one customer and one website, emails or copies it, shows if it was opened, and turns it off. A website that is not in the portal yet is added automatically.
- Portal: `/open#<id>.<secret>` (`OpenLink` in `components/auth.jsx`). `byLink(user)` in `features/portal.js` marks these visitors: no password, sign-out or install buttons. An ended link leads back to `/open` with a clear message.
- Backend: `portal.links.ts` (`/api/client-links` for admins, `POST /api/portal/auth/open`), table `PortalLink`. The secret is calculated from the id, not stored. On/off and end date are checked on every request.
- These visitors can do what a client with a login can (ask questions, approve articles), for that one website only.
- Emails are refused while `PORTAL_URL` is a localhost address. Logins with a password still work as before.

### 2026-12-22 — website id in every address
Owner: links must always carry the website's id from the database.
- Addresses are now `/<PortalSite.id>/<page>` (see §4). The backend's `/me` and `/sites/:key` use that id; the slug still works for older copies of the portal.
- Tested in a browser: link → `/<id>`, every menu link, reload, old `/content`, an unknown id, `/team` for a client, `/<id>/nope` (404), signed out → login with `next`.

### 2026-12-22 — Lucide icons
Owner: the icons looked bad; use Lucide like the main app. `components/icons.jsx` now maps every name to a Lucide icon, so no page changed. Checked: every page uses only Lucide icons, none empty or broken, phone size fits.

### 2026-12-23 — No sign-in for visitors: enquiries
Owner: someone without a link must not see a login, only that there is nothing for them, with a way to leave their email; it goes to our mailbox and to an Enquiries section in the main dashboard. `/login` now shows `NoAccess` (`components/auth.jsx`): name, email, website, message, plus a hidden bot field. An ended link (`/open`) shows the same form. Password sign-in for the team moved to `/sign-in`, linked from nowhere. Backend: `POST /api/portal/enquiries` (`portal.enquiries.ts`). Checked: form saves, thank-you page, deleted link ends the session right away, `/sign-in` still works.

### 2026-12-23 — No portal pages for people without a link
Owner changed it the same day: no form and no sign-in at all. `/login` and `/sign-in` redirect (next.config.mjs) to Enquiries in the main dashboard (`NO_ACCESS_URL` in `lib/paths.js`, `NEXT_PUBLIC_MAIN_APP_URL`, default https://seo.quasarasoft.com). Visitors without a session, and links that ended (`/open`), go there too. The backend enquiry endpoint stays but the portal no longer uses it.
Then corrected the same day: the owner wants it on the portal, not the dashboard. `/`, `/login` and `/sign-in` go to the portal's own `/enquiries` page (message + form, `NoAccess`); an ended link goes to `/enquiries?ended=1`. Someone with a working link who opens `/enquiries` is sent back to their results.

### 2026-12-23 — Only the emailed link opens results
Owner: opening portal.quasarasoft.com went straight into a website because the link visit was remembered for 30 days in localStorage. Now the login and cached numbers live in sessionStorage (this tab only, `components/providers.jsx`); only language, theme and period stay in localStorage, and an old saved login there is ignored. New tab, window or browser start: /enquiries. Checked: link opens, reload and other pages in that tab work, new tab at / or at /<id>/results goes to /enquiries. An installed app (PWA) needs the link each time too.

### 2026-12-23 — Install as an app on every device
Owner: a perfect PWA for desktop, Mac, iPhone and Android. Link customers now see "Install as app" too (it was hidden for them). Install help per device: Chrome/Edge/Android use the browser prompt; iPhone/iPad (Safari and Chrome), Mac Safari, Android Firefox and desktop Firefox get steps (`components/pwa.jsx`, `install.*` texts). The installed app keeps the link visit in localStorage under `quasar-portal-v2-app` (`lib/utils.js` APP_KEY, read only when `isInstalledApp()`), so it opens the results without the email each time; browser tabs never read it, so they still need the link. On Chrome/Edge/Android the visit is handed to the app at install. iPhone and Mac Safari keep app storage apart, so there the app shows "Open your results" with a box to paste the email link once (`NoAccess` in `components/auth.jsx`). When the link ends, the app forgets it and shows /enquiries. Manifest: `launch_handler` navigate-existing, so an email link opens in the open app window. The service worker caches /enquiries and /open (not /login, which is gone). Checked: install button for a link customer, simulated install hands the visit over, a browser tab still goes to /enquiries, app mode shows the paste box, a wrong link is refused, the real link opens the results.

### 2026-12-26 — AI answer checks and approval
- Results → AI answers also shows the questions the team asked AI platforms (`site.geo`): mention rate, per platform, latest checks. It stands next to the monthly report's figures, and the "nothing yet" text shows only when there is neither.
- These checks (table `GeoResult`) and technical fixes can be added by an AI app through the backend's MCP server. They are drafts until someone approves them under Client approvals in the main dashboard; the portal API returns approved ones only.

### 2026-12-26 — Website speed on Improvements
- The speed card shows the newest approved Google PageSpeed test (`site.speed`, table `PortalSpeed`) and the score before it; without a test it says "Not measured yet". Tests are started by an AI app through MCP (`measure_speed`) and approved in the main dashboard.

## 7. PWA facts to keep in mind

- Service worker runs **only in production** and only over **HTTPS** (localhost excepted). The site's real domain needs HTTPS for "install as app" to appear.
- `public/sw.js` is registered as `/sw.js?v=<build id>`; each build gets a fresh cache and old caches are deleted. Pages: network first, cache fallback. `/_next/static`, images, icons: cache first. RSC requests are not cached.
- Icons come from a 256 px logo, so 512 px icons are slightly soft. With a 1024×1024 logo: replace `public/assets/icon.png`, run `node scripts/generate-pwa-icons.cjs`.
- Retake `public/screenshots/wide.png` (1280×800) and `narrow.png` (390×844) after big design changes.

## 8. Database design

Tables in the main app's database, defined in `portal.tables.ts` of the backend. Texts for clients are `{"nl": "...", "en": "..."}`.
- `PortalSite` (links a website to its WordPress site, Search Console and Analytics property), `PortalUser`, `PortalMember` (which client sees which website).
- `PortalReport` (PDF + AI figures), `PortalFix` (with `approval`, and `pending` for a change that waits), `GeoResult` (AI answer checks, with `approval`), `PortalGoal`, `PortalContent` (planned articles with approval), `PortalThread` + `PortalMessage`, `PortalCache`.
- The older separate database `client_quasar_ai_seo` (`db/schema.sql`) is empty and unused.

## 9. Rules for agents working here

1. **Never put passwords, keys or connection strings in chat, code, commits or this file.** Secrets live only in the root-only credentials file on the server, in `.env.local` (git-ignored) and in Vercel's environment variables. When output could contain a secret, mask it before showing it.
2. Use the SSH key for server work; never type or ask for the root password.
3. Do not commit or push unless the owner asks. The repo is **public**.
4. Read `node_modules/next/dist/docs/` before writing Next.js code (see `AGENTS.md`).
5. Keep the design in line with the main app (§5); put style changes in `globals.css`.
6. Keep `npm run lint` at 0 warnings and `npm run build` green; verify UI changes in a browser at phone, tablet and desktop sizes.
7. The owner writes short, informal messages and wants the work done, not long instructions: do the steps yourself where you can, explain briefly, and only hand over what truly needs them (typing their own passwords, paid actions, account settings).

## 10. Open items / next steps

- [ ] Server security items: see `docs/SERVER_PRIVATE.md`.
- [ ] Nightly database backups (pg_dump + cron, keep N days, ideally a copy off the server).
- [x] Backend, login, per-client access, data import (2026-12-21).
- [x] Live (2026-12-22): https://portal.quasarasoft.com on Vercel (`NEXT_PUBLIC_API_URL=https://api.seo.quasarasoft.com`), backend on the VPS with `PORTAL_URL` set, Client links page live in the main dashboard.
- [ ] Optional: `PORTAL_TEAM_EMAIL` on the backend, for an email on every new question.
- [ ] Speed tests need a free Google PageSpeed key (`GOOGLE_PAGESPEED_API_KEY`) in the backend's `.env` on the server.
- [ ] A 1024×1024 logo for sharper app icons.

## How to keep this memory

At the end of each work session, add a dated entry under §6 (what changed and why, in a few lines), update §10 (tick off / add items), and fix anything in other sections that is no longer true. Keep secrets out. If a fact concerns server access, put it in `docs/SERVER_PRIVATE.md` instead.
