import { NextRequest, NextResponse } from "next/server";
import { nextIngresses } from "@/lib/astrology/ingress";
import { clientKey, rateLimit } from "@/lib/rateLimit";
import { redisGet, redisSet } from "@/lib/redis";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/astrology/ingresses — the next sign change of each planet but the
 * Moon (sidereal, Lahiri; Rahu by the true node), soonest first. The same for
 * everyone, so it is cached by the hour. Informational only.
 */
const CACHE_TTL_SEC = 3 * 3600;

export async function GET(request: NextRequest) {
  const rl = await rateLimit(`ingresses:${clientKey(request)}`, 60, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const now = new Date();
  const hour = now.toISOString().slice(0, 13);
  const cacheKey = `astro:ingresses:v1:${hour}`;
  const headers = { "Cache-Control": "public, max-age=3600" };

  try {
    const cached = await redisGet(cacheKey);
    if (cached) return NextResponse.json(JSON.parse(cached), { headers });

    const payload = { asOf: now.toISOString(), ingresses: nextIngresses(now) };
    await redisSet(cacheKey, JSON.stringify(payload), CACHE_TTL_SEC);
    return NextResponse.json(payload, { headers });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Ingresses failed";
    console.error("[astrology/ingresses]", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
