# QuasarAISEO Client Portal

The client portal of Quasar AI SEO: clients see how their website is found in Google and in AI answers.

## Start
```bash
npm install
npm run dev
```
Open http://localhost:3000. For a production build use npm run build, then npm run start.

If a production build ever shows a plain serif font instead of IBM Plex Sans, the Webpack build cache is stale: delete the `.next` folder and build again.

## Backend
The portal uses the backend of the main app: `quasar-ai-seo-backend`, folder `src/modules/portal` (API under `/api/portal`). Put its address in `.env.local`, then rebuild:
```
NEXT_PUBLIC_API_URL=https://api.seo.quasarasoft.com
```
On the backend, `PORTAL_URL` must be the address of this website; it is used in invite links and to allow this site to call the API.

Clients get an invite link from the Team page. The team signs in with their super user account of the main app.

## Stack
### Windows compiler compatibility

Development and production builds use Webpack with a matching SWC WebAssembly fallback. Windows Application Control on this machine blocks the native SWC binary. `npm install` runs `scripts/prepare-swc.cjs` to place the fallback in Next.js's expected directory. Security settings are unchanged. A native compiler warning may still appear before the fallback loads. If dependencies are installed with scripts disabled, run `node scripts/prepare-swc.cjs` before building.

Next.js, React, Redux Toolkit + React Redux, Chart.js, Radix Dialog, Lucide icons and the IBM Plex Sans font via `next/font`.

### Design
The UI follows the main app (quasaraiseo): IBM Plex Sans, neutral surfaces, flat cards, magenta `#D11F76`, light and dark theme. All colours are variables at the top of `app/globals.css`; charts read them too.

### Screen sizes
The layout is checked on phones (320–430 px), tablets in portrait (768 px) and landscape (1024 px), laptops (1280–1440 px) and large screens (1920 px, 2560 px). Below 960 px the sidebar becomes a bottom navigation bar. From 1600 px the content area widens to 1320 px, and from 2200 px to 1560 px with larger charts. The rules are in the "responsive tuning" block at the end of `app/globals.css`.

## Install as an app (PWA)
The portal can be installed on phones, tablets and computers and opens in its own window.
- **Chrome, Edge, Android:** an "Installeer als app" button appears at the bottom of the sidebar, plus a card on the overview page on phones and tablets. "Later" hides the card for a week.
- **iPhone, iPad and Safari on Mac:** these browsers have no install prompt, so the same button shows the steps (Share → Add to Home Screen, or File → Add to Dock).
- **Offline:** after the first visit, every page and its files are cached. Without a connection the app still opens and shows the last saved numbers, with a notice at the top.

Files involved:
- `app/manifest.js` — the web app manifest (name, colours, icons, shortcuts, store-style screenshots)
- `public/sw.js` — the service worker. Pages load from the network first and fall back to the cache; build files load from the cache. Every build gets a new cache.
- `components/pwa.jsx` — registration, the install button, card and iPhone guide, and the offline notice
- `scripts/generate-pwa-icons.cjs` — builds `public/icons/*`, `app/icon.png` and `app/apple-icon.png` from `public/assets/icon.png`. Run `node scripts/generate-pwa-icons.cjs` after replacing that logo (a 1024×1024 source gives the sharpest icons).
- `public/screenshots/` — shown by Chrome and Android in the install window. Retake them after big design changes.

The service worker runs only in production (`npm run build` then `npm run start`) and needs HTTPS, except on localhost. In development it is switched off on purpose, so that stale cached files never get in the way.

## Routes
Every page of a website has the website's id from the database in its address (`<id>` below). Older addresses without it, like `/results`, open the chosen website's page.
- /<id> — overview, report, KPI cards, charts
- /<id>/results — Google and GEO results
- /<id>/content — scheduled / published content, approval by the client
- /<id>/fixes — SEO improvement history and detail
- /<id>/comments — questions and requests between client and team
- /websites — website switcher
- /team — websites, client logins, reports, improvements, articles and goals (team only)
- /login: for visitors without a link — no sign-in, a form to leave their details (an enquiry for the team)
- /sign-in, /set-password: password sign-in for the team (not linked anywhere)

## Data
Google numbers, ChatGPT visitors and articles are live. AI-answer figures come from the monthly report that the team adds. The last numbers are kept in the browser, so the app also opens without internet.

## Project layout
app/ — routing, the original stylesheet, favicon, app icon and web app manifest
components/ — app shell (dashboard), views, icons, chart and the PWA pieces
features/ — Redux slice and store
data/ — bilingual translations
lib/ — formatting, metrics and a class-name helper
public/assets/ — original logos
public/icons/, public/screenshots/ — app icons and install screenshots
public/sw.js — service worker
scripts/ — SWC fallback setup and the icon generator
