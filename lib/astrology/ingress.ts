import { calcPlanetLongitude } from "@/lib/astrology/swe";
import { SIGNS } from "@/lib/astrology/signs";
import type { PlanetId, SignId } from "@/lib/astrology/types";

/**
 * The next sign change (gochar) of each slow-enough planet: where it is now
 * and when it moves on, by sidereal (Lahiri) sign, from the Swiss Ephemeris.
 * The Moon is left out (it changes sign every two and a half days).
 *
 * Each planet is stepped forward at a pace finer than its quickest possible
 * motion near a station, then the change is bisected to under a minute.
 * Rahu uses the true node, as charts here do; the true node wobbles, so a
 * crossing only counts once Rahu stays across it for two weeks. Ketu is
 * always opposite Rahu.
 */
export type IngressPlanet = Exclude<PlanetId, "moon" | "ascendant">;

export type Ingress = {
  planet: IngressPlanet;
  sign: SignId;
  nextSign: SignId;
  /** ISO instant (UTC) of the sign change. */
  at: string;
  /**
   * The change is backward, into the sign behind (vakri), as when Jupiter
   * slips back while retrograde. Always true for Rahu and Ketu.
   */
  retrograde: boolean;
};

type Stepped = Exclude<IngressPlanet, "ketu">;

const PLAN: Record<Stepped, { stepDays: number; horizonDays: number }> = {
  sun: { stepDays: 1, horizonDays: 40 },
  mercury: { stepDays: 0.5, horizonDays: 200 },
  venus: { stepDays: 1, horizonDays: 300 },
  mars: { stepDays: 1, horizonDays: 400 },
  jupiter: { stepDays: 2, horizonDays: 500 },
  saturn: { stepDays: 2, horizonDays: 1200 },
  rahu: { stepDays: 1, horizonDays: 700 },
};

const ORDER: IngressPlanet[] = [
  "sun",
  "mercury",
  "venus",
  "mars",
  "jupiter",
  "saturn",
  "rahu",
  "ketu",
];

const NODE_SETTLE_DAYS = 14;
const DAY_MS = 86_400_000;
const JD_UNIX_EPOCH = 2_440_587.5;

function signIndexAt(jdUt: number, planet: Stepped): number {
  return Math.floor(calcPlanetLongitude(jdUt, planet).longitude / 30) % 12;
}

function jdToIso(jdUt: number): string {
  return new Date(Math.round((jdUt - JD_UNIX_EPOCH) * DAY_MS)).toISOString();
}

function dateToJd(date: Date): number {
  return date.getTime() / DAY_MS + JD_UNIX_EPOCH;
}

/** First jd after `fromJd` where the planet's sign is no longer `start`. */
function nextChange(
  fromJd: number,
  planet: Stepped,
  start: number
): number | null {
  const { stepDays, horizonDays } = PLAN[planet];
  let prev = fromJd;
  for (let t = fromJd + stepDays; t <= fromJd + horizonDays; t += stepDays) {
    if (signIndexAt(t, planet) !== start) {
      let lo = prev;
      let hi = t;
      for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        if (signIndexAt(mid, planet) === start) lo = mid;
        else hi = mid;
      }
      return hi;
    }
    prev = t;
  }
  return null;
}

/** Rahu's crossing once it holds for NODE_SETTLE_DAYS. */
function settledNodeChange(fromJd: number, start: number): number | null {
  let from = fromJd;
  const limit = fromJd + PLAN.rahu.horizonDays;
  while (from < limit) {
    const at = nextChange(from, "rahu", start);
    if (at == null) return null;
    let backAt: number | null = null;
    for (let d = 1; d <= NODE_SETTLE_DAYS; d++) {
      if (signIndexAt(at + d, "rahu") === start) backAt = at + d;
    }
    if (backAt == null) return at;
    from = backAt;
  }
  return null;
}

export function nextIngresses(now: Date = new Date()): Ingress[] {
  const jd = dateToJd(now);
  const out: Ingress[] = [];
  let rahu: Ingress | null = null;

  for (const planet of ORDER) {
    if (planet === "ketu") continue;
    const { longitude } = calcPlanetLongitude(jd, planet);
    const start = Math.floor(longitude / 30) % 12;
    const at =
      planet === "rahu"
        ? settledNodeChange(jd, start)
        : nextChange(jd, planet, start);
    if (at == null) continue;
    const next = signIndexAt(at + 1e-4, planet);
    const ingress: Ingress = {
      planet,
      sign: SIGNS[start],
      nextSign: SIGNS[next],
      at: jdToIso(at),
      retrograde: next === (start + 11) % 12,
    };
    out.push(ingress);
    if (planet === "rahu") rahu = ingress;
  }

  if (rahu) {
    out.push({
      ...rahu,
      planet: "ketu",
      sign: SIGNS[(SIGNS.indexOf(rahu.sign) + 6) % 12],
      nextSign: SIGNS[(SIGNS.indexOf(rahu.nextSign) + 6) % 12],
    });
  }

  return out.sort((a, b) => a.at.localeCompare(b.at));
}
