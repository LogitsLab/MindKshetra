import type { ChartPayload, PlanetId } from "@/lib/astrology/types";

/**
 * eng/E6 — verify the chart voice against ground truth.
 *
 * The teaching voice cannot be checked: "duty that feels heavy is still duty" is
 * not falsifiable. The READING voice can, because every claim it makes is about
 * a chart we computed and still hold in memory. So the half of the reply that is
 * checkable is the half that was previously enforced only by a line in a prompt
 * saying "never invent planets, houses, degrees, yogas or dasha dates".
 *
 *   "Saturn holds your tenth house"  ──▶  chart.planets.find(saturn).house === 10 ?
 *   "your Jupiter period"            ──▶  is Jupiter actually a current dasha lord?
 *   "Mars in Leo"                    ──▶  chart.planets.find(mars).sign === "leo" ?
 *
 * Deliberately CONSERVATIVE. A false positive here deletes a true sentence from
 * a user's reading, which is worse than letting an unusual phrasing through. So
 * it only flags a claim when it can positively identify both the subject and the
 * assertion, and stays silent on anything ambiguous.
 */

const PLANET_WORDS: Record<string, PlanetId> = {
  sun: "sun",
  moon: "moon",
  mars: "mars",
  mercury: "mercury",
  jupiter: "jupiter",
  venus: "venus",
  saturn: "saturn",
  rahu: "rahu",
  ketu: "ketu",
};

const ORDINAL_HOUSE: Record<string, number> = {
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6,
  seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12,
  "1st": 1, "2nd": 2, "3rd": 3, "4th": 4, "5th": 5, "6th": 6,
  "7th": 7, "8th": 8, "9th": 9, "10th": 10, "11th": 11, "12th": 12,
};

export type ChartClaim = {
  kind: "house" | "sign" | "dasha" | "ascendant";
  planet: PlanetId;
  claimed: string;
  actual: string | null;
  ok: boolean;
  sentence: string;
};

export type VerifyResult = {
  claims: ChartClaim[];
  violations: ChartClaim[];
  /** Text with unverifiable sentences removed. Equals input when all claims hold. */
  text: string;
};

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function planetIn(sentence: string): PlanetId | null {
  const lower = sentence.toLowerCase();
  for (const [word, id] of Object.entries(PLANET_WORDS)) {
    if (new RegExp(`\\b${word}\\b`).test(lower)) return id;
  }
  return null;
}

/**
 * BUG B fix — how many DISTINCT planets a sentence names.
 *
 * The old code extracted only the FIRST planet, so "Mars and Venus sit in Leo"
 * was verified as if it were purely a Mars claim: a false Venus claim rode
 * through untouched, and (worse) a sentence could be wrongly attributed. Rather
 * than mis-attribute, we count the planets and — when there is more than one —
 * skip verification for that sentence entirely (see verifyChartClaims). That is
 * the conservative choice this module already prefers: never delete or "verify"
 * a sentence we cannot pin unambiguously to a single subject.
 */
function planetCount(sentence: string): number {
  const lower = sentence.toLowerCase();
  const seen = new Set<PlanetId>();
  for (const [word, id] of Object.entries(PLANET_WORDS)) {
    if (new RegExp(`\\b${word}\\b`).test(lower)) seen.add(id);
  }
  return seen.size;
}

/**
 * BUG A fix — a present-tense cue that turns a dasha mention into an assertion
 * that the planet is running RIGHT NOW.
 *
 * The astrology-chat prompt (lib/astrology/predictions.ts) explicitly asks the
 * model to discuss upcoming/past dasha windows ("you may briefly preview that
 * shift in nearTerm"). So "your upcoming Venus dasha will bring change" is a
 * CORRECT statement about a future window, not a claim that Venus is the current
 * lord. We only treat a dasha mention as a checkable "is this the current lord?"
 * claim when the sentence asserts the present.
 */
function assertsCurrentDasha(sentence: string): boolean {
  return /\b(now|current|currently|running|present|ongoing)\b/i.test(sentence);
}

function houseIn(sentence: string): number | null {
  const lower = sentence.toLowerCase();
  for (const [word, n] of Object.entries(ORDINAL_HOUSE)) {
    if (new RegExp(`\\b${word}\\s+house\\b`).test(lower)) return n;
  }
  const m = lower.match(/\bhouse\s+(\d{1,2})\b/);
  if (m) {
    const n = Number(m[1]);
    if (n >= 1 && n <= 12) return n;
  }
  return null;
}

function signIn(sentence: string, signs: string[]): string | null {
  const lower = sentence.toLowerCase();
  for (const s of signs) {
    if (new RegExp(`\\b${s}\\b`).test(lower)) return s;
  }
  return null;
}

function currentDashaLords(chart: ChartPayload): Set<string> {
  const out = new Set<string>();
  const ov = chart.overview as unknown as Record<string, { lord?: string } | null>;
  for (const key of ["currentMaha", "currentAntar", "currentPratyantar"]) {
    const lord = ov?.[key]?.lord;
    if (lord) out.add(String(lord).toLowerCase());
  }
  return out;
}

/**
 * @param strip when true, sentences containing a violated claim are removed.
 *   Dropping the sentence is preferred over annotating it: an inline correction
 *   ("actually Saturn is in your 6th") makes the product argue with itself in
 *   front of the user.
 */
export function verifyChartClaims(
  text: string,
  chart: ChartPayload,
  strip = true
): VerifyResult {
  const claims: ChartClaim[] = [];
  const signs = Array.from(
    new Set(chart.planets.map((p) => String(p.sign).toLowerCase()))
  );
  const allSigns = [
    "aries", "taurus", "gemini", "cancer", "leo", "virgo",
    "libra", "scorpio", "sagittarius", "capricorn", "aquarius", "pisces",
  ];
  const dashaLords = currentDashaLords(chart);
  // Facts that don't hold across the possible birth window can't be claimed at
  // all: a noon-cast ascendant or house "matches" the chart only because the
  // chart is a guess. Charts from before engine 2.3 have no timeCertainty, and
  // fall back to the old tobUnknown flag.
  const known = (key: string) =>
    chart.timeCertainty
      ? chart.timeCertainty.facts[key]?.status === "fixed"
      : !chart.tobUnknown || key.startsWith("planet.");
  const lagnaKnown = known("lagna");

  for (const sentence of splitSentences(text)) {
    if (!lagnaKnown && /\b(ascendant|lagna|rising sign)\b/i.test(sentence) && signIn(sentence, allSigns)) {
      claims.push({
        kind: "ascendant",
        planet: "ascendant",
        claimed: signIn(sentence, allSigns) ?? "",
        actual: null,
        ok: false,
        sentence,
      });
      continue;
    }

    const planet = planetIn(sentence);
    if (!planet) continue;

    // BUG B fix — a sentence naming more than one planet (e.g. "Mars and Venus
    // sit in Leo") cannot be unambiguously attributed to a single subject with
    // the single-planet extractor below, so we would either miss the second
    // planet's claim or mis-attribute it. Skip verification entirely rather than
    // risk deleting a true sentence on a wrong attribution.
    if (planetCount(sentence) > 1) continue;

    const pos = chart.planets.find((p) => p.id === planet);

    const house = houseIn(sentence);
    if (house !== null) {
      const actual = pos?.house ?? null;
      claims.push({
        kind: "house",
        planet,
        claimed: String(house),
        actual: actual === null ? null : String(actual),
        // A house claim needs an ascendant that holds across the birth window.
        ok: !lagnaKnown ? false : actual === null ? true : actual === house,
        sentence,
      });
    }

    const sign = signIn(sentence, allSigns);
    if (sign !== null) {
      const actual = pos ? String(pos.sign).toLowerCase() : null;
      claims.push({
        kind: "sign",
        planet,
        claimed: sign,
        actual,
        ok:
          planet === "moon" && !known("moon.sign")
            ? false
            : actual === null
              ? true
              : actual === sign,
        sentence,
      });
    }

    if (/\b(dasha|period|mahadasha|antardasha)\b/i.test(sentence)) {
      // BUG A fix — do NOT flag every planet+dasha mention as "must be a current
      // lord". The prompt (lib/astrology/predictions.ts) asks the model to
      // discuss upcoming/past dasha windows, so "your upcoming Venus dasha will
      // bring change" is legitimate even though Venus is not a current lord.
      //
      // The check is meaningful ONLY for sentences that assert the PRESENT
      // (now/current/running/…). A past/future-tense mention is left unverified
      // and therefore kept.
      //
      // Note on chart.dasha.tree: every one of the nine grahas appears somewhere
      // in a complete Vimshottari sequence, so "is this planet in the dasha
      // tree?" is true for all of them and cannot distinguish a current lord
      // from any other. It is therefore NOT usable to validate a present-tense
      // claim — only the actual current lords can. Hence we check current lords.
      if (assertsCurrentDasha(sentence)) {
        const isCurrent = dashaLords.has(planet);
        claims.push({
          kind: "dasha",
          planet,
          claimed: "current dasha lord",
          actual: Array.from(dashaLords).join(",") || null,
          // Only flag when we positively know the current lords and this planet
          // is absent from them.
          ok: !known("dasha.lords")
            ? false
            : dashaLords.size === 0
              ? true
              : isCurrent,
          sentence,
        });
      }
    }
  }

  const violations = claims.filter((c) => !c.ok);

  let out = text;
  if (strip && violations.length > 0) {
    const bad = new Set(violations.map((v) => v.sentence));
    out = splitSentences(text)
      .filter((s) => !bad.has(s))
      .join(" ")
      .trim();
    for (const v of violations) {
      console.warn(
        `[chart-verify] dropped an unverifiable ${v.kind} claim: ` +
          `${v.planet} claimed ${v.claimed}, chart says ${v.actual ?? "unknown"}`
      );
    }
  }

  return { claims, violations, text: out };
}

/** Signal for TODOS G3 — how often the chart voice makes checkable claims. */
export function verificationSummary(r: VerifyResult): string {
  if (r.claims.length === 0) return "no checkable claims";
  return `${r.claims.length - r.violations.length}/${r.claims.length} claims verified`;
}
