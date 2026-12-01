import type { TobPrecision } from "@/lib/astrology/types";

/**
 * Birth-time precision: one place that turns whatever a client sent into a
 * consistent { tob, tobUnknown, tobPrecision, tobWindowMinutes }.
 *
 * Older clients (and store builds of the app) send only `tob` + `tobUnknown`.
 * They keep working: tobUnknown true → unknown, false → exact.
 */

export type NormalizedBirthTime = {
  tob: string | null;
  tobUnknown: boolean;
  tobPrecision: TobPrecision;
  tobWindowMinutes: number | null;
};

/** Part-of-day chips are 4-hour blocks: ±120 minutes around the middle. */
export const PART_OF_DAY_HALF_MINUTES = 120;
/** "Around a time…" means ±30 minutes. */
export const AROUND_HALF_MINUTES = 30;

const MIN_WINDOW = 5;
const MAX_WINDOW = 295; // 59 × 5, the most the stored encoding can carry

const TOB_RE = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

function validTob(tob: unknown): string | null {
  if (typeof tob !== "string") return null;
  const t = tob.trim();
  return TOB_RE.test(t) ? t : null;
}

function hhmm(tob: string): string {
  return tob.slice(0, 5);
}

export function normalizeBirthTime(input: {
  tob?: unknown;
  tobUnknown?: unknown;
  tobPrecision?: unknown;
  tobWindowMinutes?: unknown;
}): NormalizedBirthTime {
  const tob = validTob(input.tob);
  const precision =
    input.tobPrecision === "exact" ||
    input.tobPrecision === "approx" ||
    input.tobPrecision === "unknown"
      ? input.tobPrecision
      : null;

  if (precision === "approx") {
    if (!tob) return unknown();
    const raw = Number(input.tobWindowMinutes);
    const w = Number.isFinite(raw) && raw > 0 ? raw : PART_OF_DAY_HALF_MINUTES;
    return {
      tob: hhmm(tob),
      tobUnknown: true,
      tobPrecision: "approx",
      tobWindowMinutes: Math.round(Math.min(MAX_WINDOW, Math.max(MIN_WINDOW, w))),
    };
  }
  if (precision === "unknown") return unknown();
  if (precision === "exact") {
    return tob
      ? { tob, tobUnknown: false, tobPrecision: "exact", tobWindowMinutes: null }
      : unknown();
  }

  // Legacy body: only tob + tobUnknown.
  if (Boolean(input.tobUnknown) || !tob) return unknown();
  return { tob, tobUnknown: false, tobPrecision: "exact", tobWindowMinutes: null };
}

/**
 * A member PATCH may carry only some birth-time fields. A body that names a
 * precision, or none of the legacy flag, keeps the stored precision and
 * window for anything it leaves out (moving an approx time keeps its window).
 * A body with tobUnknown but no precision comes from a client that can't
 * express a window, and is read the legacy way.
 */
export function mergeBirthTimePatch(
  stored: NormalizedBirthTime,
  body: { tob?: unknown; tobUnknown?: unknown; tobPrecision?: unknown; tobWindowMinutes?: unknown }
): NormalizedBirthTime {
  const touched =
    body.tob !== undefined ||
    body.tobUnknown !== undefined ||
    body.tobPrecision !== undefined ||
    body.tobWindowMinutes !== undefined;
  if (!touched) return stored;

  const legacy = body.tobPrecision === undefined && body.tobUnknown !== undefined;
  const tobPrecision = body.tobPrecision ?? (legacy ? undefined : stored.tobPrecision);
  return normalizeBirthTime({
    tob: body.tob !== undefined ? body.tob : stored.tob,
    tobUnknown: body.tobUnknown !== undefined ? body.tobUnknown : stored.tobUnknown,
    tobPrecision,
    tobWindowMinutes:
      body.tobWindowMinutes !== undefined
        ? body.tobWindowMinutes
        : stored.tobPrecision === "approx"
          ? stored.tobWindowMinutes
          : undefined,
  });
}

function unknown(): NormalizedBirthTime {
  return { tob: null, tobUnknown: true, tobPrecision: "unknown", tobWindowMinutes: null };
}

/**
 * Stored form, with no schema change: `astrology_members` already has
 * `tob time` and `tob_unknown boolean`.
 *
 *   exact   → tob = the time,            tob_unknown = false
 *   unknown → tob = null,                tob_unknown = true
 *   approx  → tob = HH:MM:SS,            tob_unknown = true
 *             HH:MM is the middle of the window; SS is the half-width in units
 *             of 5 minutes (06 → ±30 min, 24 → ±2 h).
 *
 * Older app builds read tob_unknown = true as "time unknown" and ignore tob, so
 * an approx row degrades to unknown for them rather than to a wrong exact time.
 */
export function encodeBirthTimeForDb(n: NormalizedBirthTime): {
  tob: string | null;
  tob_unknown: boolean;
} {
  if (n.tobPrecision === "exact" && n.tob) {
    return { tob: n.tob.length === 5 ? `${n.tob}:00` : n.tob, tob_unknown: false };
  }
  if (n.tobPrecision === "approx" && n.tob) {
    const units = Math.min(59, Math.max(1, Math.round((n.tobWindowMinutes ?? PART_OF_DAY_HALF_MINUTES) / 5)));
    return { tob: `${hhmm(n.tob)}:${String(units).padStart(2, "0")}`, tob_unknown: true };
  }
  return { tob: null, tob_unknown: true };
}

export function decodeBirthTimeFromDb(
  tob: string | null,
  tobUnknown: boolean
): NormalizedBirthTime {
  const t = tob ? String(tob).slice(0, 8) : null;
  if (!tobUnknown) {
    return t
      ? { tob: t, tobUnknown: false, tobPrecision: "exact", tobWindowMinutes: null }
      : unknown();
  }
  if (!t || !TOB_RE.test(t)) return unknown();
  const units = Number(t.slice(6, 8) || "0");
  return {
    tob: `${hhmm(t)}:00`,
    tobUnknown: true,
    tobPrecision: "approx",
    tobWindowMinutes: units > 0 ? units * 5 : AROUND_HALF_MINUTES,
  };
}
