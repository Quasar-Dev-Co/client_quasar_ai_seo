// A new id per build: the service worker is registered as /sw.js?v=<id>, so each deploy refreshes the offline cache.
const buildId = process.env.NEXT_PUBLIC_BUILD_ID || Date.now().toString(36);

// /login and /sign-in are gone: anyone who opens them goes to Enquiries in the main dashboard.
const NO_ACCESS_URL = (process.env.NEXT_PUBLIC_MAIN_APP_URL || "https://seo.quasarasoft.com").replace(/\/+$/, "") + "/enquiries";

const config = {
  reactStrictMode: true,
  async redirects() {
    return ["/login", "/sign-in"].map(source => ({ source, destination: NO_ACCESS_URL, permanent: false }));
  },
  env: { NEXT_PUBLIC_BUILD_ID: buildId },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};
export default config;
