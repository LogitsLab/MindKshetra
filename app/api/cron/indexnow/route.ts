import { NextResponse, type NextRequest } from "next/server";
import { DAILY_INDEXNOW_PATHS, submitToIndexNow } from "@/lib/indexnow";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

function authorizeCron(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const auth = request.headers.get("authorization") || "";
  return auth === `Bearer ${secret}`;
}

/**
 * Daily IndexNow ping for the pages that change every day.
 * Schedule: 01:10 IST = 19:40 UTC → vercel.json cron "40 19 * * *". The
 * verse of the day rolls over at IST midnight and these pages revalidate
 * hourly, so an hour's margin lets the new render exist before engines are
 * asked to fetch it. The margin also covers Hobby-plan crons, which may fire
 * anywhere within their scheduled hour.
 *
 * Off production this answers ok with `skipped: "not-production"` and sends
 * nothing (lib/indexnow.ts). A rejected submission answers 502 so the cron
 * log shows it; the pages themselves are unaffected either way.
 */
export async function GET(request: NextRequest) {
  if (!authorizeCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await submitToIndexNow(DAILY_INDEXNOW_PATHS);
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}
