import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { AUTH_LANDING_PATH } from "@/lib/auth/redirects";
import { configuredSiteOrigin, isProductionHost } from "@/lib/site";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Authorization, Content-Type, Accept, X-Requested-With",
  "Access-Control-Max-Age": "86400",
};

function withCors(response: NextResponse, isApi: boolean): NextResponse {
  if (!isApi) return response;
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    response.headers.set(key, value);
  }
  return response;
}

/**
 * Every non-production host — mind-dev, Vercel preview URLs, the
 * mindkshetra.vercel.app alias — serves a full copy of the site with
 * self-referencing canonicals. Vercel only adds `X-Robots-Tag: noindex` to
 * per-deployment URLs, not to custom aliases, so mind-dev was indexable.
 * Keyed on the request host at runtime, so it holds however the build's env
 * was set. The Host / X-Forwarded-Host headers are read rather than
 * `nextUrl.hostname`, which can report the server's own hostname instead of
 * the one the visitor asked for — and a wrong answer here would noindex the
 * production site.
 */
function requestHostname(request: NextRequest): string {
  const raw =
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    request.nextUrl.hostname;
  return raw.split(",")[0].trim().replace(/:\d+$/, "").toLowerCase();
}

function finalize(
  response: NextResponse,
  request: NextRequest,
  isApi: boolean
): NextResponse {
  if (!isProductionHost(requestHostname(request))) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return withCors(response, isApi);
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * CSRF guard for cookie-authenticated API writes. `Access-Control-Allow-Origin:
 * *` blocks credentialed cross-origin *fetch*, but a cross-site HTML form can
 * still POST text/plain JSON with the session cookies attached. Reject writes
 * that arrive with sb-* cookies, no Bearer header, and cross-site evidence.
 * Same-origin browser fetches and Bearer mobile clients are untouched; so are
 * cookie-less callers (cron, curl), which carry no session to forge.
 */
function isCrossSiteCookieWrite(request: NextRequest): boolean {
  if (SAFE_METHODS.has(request.method)) return false;
  if (request.headers.get("authorization")?.toLowerCase().startsWith("bearer ")) {
    return false;
  }
  const hasAuthCookies = request.cookies
    .getAll()
    .some((c) => c.name.startsWith("sb-"));
  if (!hasAuthCookies) return false;

  if (request.headers.get("sec-fetch-site") === "cross-site") return true;

  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host !== request.nextUrl.host;
  } catch {
    return true;
  }
}

export async function middleware(request: NextRequest) {
  const isApi = request.nextUrl.pathname.startsWith("/api/");

  if (isApi && request.method === "OPTIONS") {
    return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
  }

  if (isApi && isCrossSiteCookieWrite(request)) {
    return finalize(
      NextResponse.json({ error: "Cross-site request rejected" }, { status: 403 }),
      request,
      true
    );
  }

  // Supabase Site URL misconfig lands PKCE ?code= on localhost even when
  // OAuth started on production (verifier cookie is on the prod host).
  // `/auth/native` is the mobile AuthSession return — do not steal its code
  // into the web cookie exchange (the PKCE verifier lives in the app).
  const authCode = request.nextUrl.searchParams.get("code");
  const isNativeAuthReturn = request.nextUrl.pathname.startsWith("/auth/native");
  if (
    authCode &&
    !isApi &&
    !isNativeAuthReturn &&
    !request.nextUrl.pathname.startsWith("/auth/callback")
  ) {
    const isLocalHost = ["localhost", "127.0.0.1"].includes(
      request.nextUrl.hostname
    );
    const hasVerifier = request.cookies
      .getAll()
      .some((c) => c.name.includes("code-verifier"));

    if (isLocalHost && !hasVerifier) {
      const dest = new URL("/auth/callback", configuredSiteOrigin());
      request.nextUrl.searchParams.forEach((value, key) => {
        dest.searchParams.set(key, value);
      });
      if (!dest.searchParams.has("next")) {
        dest.searchParams.set("next", AUTH_LANDING_PATH);
      }
      return NextResponse.redirect(dest);
    }

    const callback = request.nextUrl.clone();
    callback.pathname = "/auth/callback";
    if (!callback.searchParams.has("next")) {
      callback.searchParams.set("next", AUTH_LANDING_PATH);
    }
    return NextResponse.redirect(callback);
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    return finalize(NextResponse.next(), request, isApi);
  }

  // No Supabase auth cookies (sb-*) means there is no session to refresh —
  // skip the network round-trip that otherwise taxed every guest page click.
  const hasAuthCookies = request.cookies
    .getAll()
    .some((c) => c.name.startsWith("sb-"));
  if (!hasAuthCookies) {
    return finalize(NextResponse.next(), request, isApi);
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  // Cookie session refresh for web. Bearer mobile clients skip cookies.
  if (!request.headers.get("authorization")?.toLowerCase().startsWith("bearer ")) {
    await supabase.auth.getUser();
  }

  return finalize(response, request, isApi);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
