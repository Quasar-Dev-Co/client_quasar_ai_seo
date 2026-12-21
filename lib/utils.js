import { clsx } from "clsx";
/** Everything the app remembers in the browser: login, language, theme and the last numbers. */
export const STORAGE_KEY = "quasar-portal-v2";
export const cn = (...inputs) => clsx(inputs);
