/**
 * Where people go after signing in.
 *
 * A completed sign-in lands on Today. The sign-in links leave `next` off the
 * callback URL so Supabase's redirect allow-list can match `…/auth/callback`
 * exactly; the callback then sends everyone to this landing.
 *
 * A flow that sends someone to sign in (saving a chart, say) remembers its
 * page for this tab, and the landing takes them back to it once.
 */

export const AUTH_LANDING_PATH = "/today";

export const RETURN_TO_KEY = "mindkshetra-return-to";

/** A path on this site, never another origin ("//host", "/\host"). */
export function isInternalPath(path: string | null | undefined): path is string {
  return (
    typeof path === "string" &&
    path.startsWith("/") &&
    !path.startsWith("//") &&
    !path.startsWith("/\\")
  );
}

/** The callback's `next`, or the landing when it is missing or not ours. */
export function safeNextPath(raw: string | null | undefined): string {
  return isInternalPath(raw) ? raw : AUTH_LANDING_PATH;
}

/** Remember a page to come back to after signing in, for this tab. */
export function rememberReturnTo(path: string): void {
  if (!isInternalPath(path)) return;
  try {
    sessionStorage.setItem(RETURN_TO_KEY, path);
  } catch {
    /* storage off: they land on Today instead */
  }
}

/** The remembered page, once: reading it clears it. */
export function takeReturnTo(): string | null {
  try {
    const path = sessionStorage.getItem(RETURN_TO_KEY);
    if (path === null) return null;
    sessionStorage.removeItem(RETURN_TO_KEY);
    return isInternalPath(path) ? path : null;
  } catch {
    return null;
  }
}
