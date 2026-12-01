import { buildFactView, timeCertaintyOf } from "@/lib/astrology/facts";
import { CLAIMS, type ClaimId } from "@/lib/astrology/fusion/claims";
import {
  METHOD_LABELS,
  RULES,
  needsExactTime,
  type Rule,
} from "@/lib/astrology/fusion/rules";
import { labelFor, scoreClaim } from "@/lib/astrology/fusion/score";
import type {
  ChartPayload,
  ClaimEvidence,
  FusedClaim,
  PlanetId,
} from "@/lib/astrology/types";

/** Bump when rules, weights or the maths change. Not part of the chart cache key. */
export const FUSION_VERSION = "1.0.0";

/** Reliability for evidence that rests on a fact sitting on a ±2-minute boundary. */
const BORDERLINE_RELIABILITY = 0.5;

const OFF_VALUES = new Set(["0", "false", "off", "no"]);

/**
 * On by default (it is not a user-generated-content surface). ASTRO_FUSION=off
 * switches agreements off everywhere without a deploy.
 */
export function fusionEnabled(): boolean {
  const raw = process.env.ASTRO_FUSION;
  return raw == null || !OFF_VALUES.has(raw.trim().toLowerCase());
}

type Fired = {
  rule: Rule;
  evidence: ClaimEvidence;
  keyPlanets: PlanetId[];
  reliability: number;
};

export function evaluateRules(chart: ChartPayload, rules: Rule[] = RULES): {
  fired: Fired[];
  locked: Array<{ rule: Rule; needs: "needs_time" | "needs_exact_time" }>;
} {
  const fv = buildFactView(chart);
  const fired: Fired[] = [];
  const locked: Array<{ rule: Rule; needs: "needs_time" | "needs_exact_time" }> = [];

  for (const rule of rules) {
    const missing = rule.requires.filter((k) => !fv.fixed(k));
    if (missing.length > 0) {
      locked.push({
        rule,
        needs: missing.some(needsExactTime) ? "needs_exact_time" : "needs_time",
      });
      continue;
    }
    const hit = rule.evaluate(fv);
    if (!hit) continue;
    const sensitive = rule.requires.some((k) => fv.borderline(k));
    fired.push({
      rule,
      keyPlanets: hit.keyPlanets,
      reliability: sensitive ? BORDERLINE_RELIABILITY : 1,
      evidence: {
        ruleId: rule.id,
        family: rule.family,
        method: METHOD_LABELS[rule.layer],
        explain: hit.explain,
        ...(sensitive ? { sensitive: true } : {}),
      },
    });
  }
  return { fired, locked };
}

export function buildClaims(chart: ChartPayload, rules: Rule[] = RULES): FusedClaim[] {
  const { fired, locked } = evaluateRules(chart, rules);
  const dasha = buildFactView(chart).dashaLords();

  const claimIds = Array.from(new Set(rules.map((r) => r.claimId))) as ClaimId[];
  const out: FusedClaim[] = [];

  for (const claimId of claimIds) {
    const def = CLAIMS[claimId];
    const mine = fired.filter((f) => f.rule.claimId === claimId);
    const scored = scoreClaim(
      mine.map((f) => ({
        family: f.rule.family,
        weight: f.rule.weight,
        reliability: f.reliability,
        direction: f.rule.direction,
      }))
    );
    const supports = mine.filter((f) => f.rule.direction === "support");
    const keyPlanets = Array.from(new Set(supports.flatMap((f) => f.keyPlanets)));
    const activeNow = Boolean(
      dasha &&
        (keyPlanets.includes(dasha.maha) ||
          (dasha.antar != null && keyPlanets.includes(dasha.antar)))
    );

    // One locked row per method, not per rule: the sheet says what is missing.
    const lockedRows = new Map<string, FusedClaim["locked"][number]>();
    for (const l of locked) {
      if (l.rule.claimId !== claimId) continue;
      const key = `${l.rule.layer}:${l.needs}`;
      if (!lockedRows.has(key)) {
        lockedRows.set(key, {
          ruleId: l.rule.id,
          method: METHOD_LABELS[l.rule.layer],
          needs: l.needs,
        });
      }
    }

    out.push({
      claimId,
      domain: def.domain,
      kind: def.kind,
      title: def.title,
      score: scored.score,
      label: labelFor(scored.score, scored.supportFamilies.length),
      families: scored.supportFamilies as FusedClaim["families"],
      supports: supports.map((f) => f.evidence),
      opposes: mine.filter((f) => f.rule.direction === "oppose").map((f) => f.evidence),
      locked: Array.from(lockedRows.values()),
      keyPlanets,
      activeNow,
    });
  }

  return out.sort((a, b) => b.score - a.score);
}

/** Claims worth showing: not hidden. */
export function visibleClaims(claims: FusedClaim[] | undefined, domain?: string): FusedClaim[] {
  return (claims ?? []).filter(
    (c) => c.label !== "hidden" && (domain == null || c.domain === domain)
  );
}

export { timeCertaintyOf };
