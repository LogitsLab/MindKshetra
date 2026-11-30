/**
 * The theme storage key, in a module with no "use client" directive.
 *
 * That is the whole point of this file. The constant used to live in
 * ThemeProvider, and importing it into the server-rendered root layout looked
 * fine and typechecked cleanly — but a value imported from a "use client"
 * module into a server component arrives as a client-reference PROXY, not the
 * value. `JSON.stringify(THEME_STORAGE_KEY)` produced `{}`, so the anti-flash
 * script shipped as `localStorage.getItem({})` and silently did nothing.
 *
 * A plain module is readable from both sides, so the script that reads the key
 * and the provider that writes it stay provably in step.
 */
export const THEME_STORAGE_KEY = "mindkshetra-theme";

export type Theme = "dark" | "light";
/** Settings → Appearance. "system" (the default) follows the device. */
export type ThemePreference = Theme | "system";

/**
 * The blocking script the root layout inlines, so `data-theme` is correct
 * before first paint rather than after hydration.
 *
 * Design v3: appearance follows the device by default. An explicit "light" or
 * "dark" wins; nothing stored (or "system") reads prefers-color-scheme, and
 * night stays the fallback where the browser reports nothing.
 *
 * Built here rather than in layout.tsx so it can be asserted in a test — the
 * failure mode is a script that parses, runs, throws nothing, and quietly does
 * the wrong thing, which no typecheck or lint will ever catch.
 */
export function themeInitScript(): string {
  return `(function(){try{var t=localStorage.getItem(${JSON.stringify(
    THEME_STORAGE_KEY
  )});var l=t==="light"||((t===null||t==="system")&&typeof matchMedia==="function"&&matchMedia("(prefers-color-scheme: light)").matches);document.documentElement.setAttribute("data-theme",l?"light":"dark")}catch(e){}})()`;
}

export function resolveTheme(pref: ThemePreference, prefersLight: boolean): Theme {
  if (pref === "light" || pref === "dark") return pref;
  return prefersLight ? "light" : "dark";
}
