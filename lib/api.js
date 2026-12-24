// The portal's backend is part of quasar-ai-seo-backend (src/modules/portal). Set its address in
// .env.local on this PC, and in the hosting settings for the live site.
export const API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL || "https://api.seo.quasarasoft.com").replace(/\/+$/, "");
const API = API_ORIGIN + "/api/portal";

/** Error.status is the HTTP status, or 0 when the backend could not be reached. */
export async function request(path, { method = "GET", body, token } = {}) {
  const form = typeof FormData !== "undefined" && body instanceof FormData;
  const fail = (message, status) => Object.assign(new Error(message), { status });
  let res;
  try {
    res = await fetch(API + path, {
      method,
      headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && !form && { "Content-Type": "application/json" }) },
      body: form ? body : body && JSON.stringify(body),
    });
  } catch {
    throw fail("The server cannot be reached.", 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw fail(data?.message || "Something went wrong.", res.status);
  return data;
}
