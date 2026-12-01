import type { ClaimLabel } from "@/lib/astrology/types";

/**
 * Agreement maths for multi-method claims (port of the AstroFusion idea, with
 * its three scoring faults fixed — see claude/astrology-fusion-plan.md §1, §5).
 *
 *   per evidence      p = min(0.95, 0.5 × weight × reliability)
 *   within a family   s = 1 − (1 − p_max) × Π_others (1 − 0.5 × p)
 *   across families   S = 1 − (1 − s_max) × Π_others (1 − 0.6 × s)
 *   opposition        O built the same way; net = S × (1 − 0.6 × O)
 *
 * "Strongest plus discounted others" is provably monotone: adding agreeing
 * evidence can never lower the score, and adding opposition can never raise
 * it. (The prototype's ×0.78 redundancy on the whole sum could lower a claim
 * when a second method agreed weakly.) The score is an internal agreement
 * measure, never shown, and not a probability.
 */

export const EVIDENCE_SCALE = 0.5;
export const WITHIN_FAMILY_DISCOUNT = 0.5;
export const ACROSS_FAMILY_DISCOUNT = 0.6;
export const OPPOSITION_WEIGHT = 0.6;
const P_CAP = 0.95;

export type ScoredEvidence = {
  family: string;
  weight: number;
  reliability: number;
  direction: "support" | "oppose";
};

/** 1 − (1 − max) × Π_others (1 − discount × p), over positive values. */
export function combineStrongestPlus(values: number[], discount: number): number {
  const ps = values.filter((v) => v > 0).sort((a, b) => b - a);
  if (ps.length === 0) return 0;
  let rest = 1 - ps[0];
  for (let i = 1; i < ps.length; i++) rest *= 1 - discount * ps[i];
  return 1 - rest;
}

function strength(evidence: ScoredEvidence[], direction: "support" | "oppose"): {
  value: number;
  families: string[];
} {
  const byFamily = new Map<string, number[]>();
  for (const e of evidence) {
    if (e.direction !== direction) continue;
    const p = Math.min(P_CAP, Math.max(0, EVIDENCE_SCALE * e.weight * e.reliability));
    const list = byFamily.get(e.family) ?? [];
    list.push(p);
    byFamily.set(e.family, list);
  }
  const familyStrengths = Array.from(byFamily.values()).map((ps) =>
    combineStrongestPlus(ps, WITHIN_FAMILY_DISCOUNT)
  );
  return {
    value: combineStrongestPlus(familyStrengths, ACROSS_FAMILY_DISCOUNT),
    families: Array.from(byFamily.keys()).sort(),
  };
}

export function scoreClaim(evidence: ScoredEvidence[]): {
  score: number;
  support: number;
  opposition: number;
  supportFamilies: string[];
} {
  const s = strength(evidence, "support");
  const o = strength(evidence, "oppose");
  const net = s.value * (1 - OPPOSITION_WEIGHT * o.value);
  return {
    score: Math.round(1000 * net) / 10,
    support: Math.round(1000 * s.value) / 10,
    opposition: Math.round(1000 * o.value) / 10,
    supportFamilies: s.families,
  };
}

/**
 * The words people see. Gated by the number of independent families as well
 * as the score: one tradition at full strength still reads as one method, not
 * as broad agreement.
 */
export function labelFor(score: number, familyCount: number): ClaimLabel {
  if (score < 25 || familyCount === 0) return "hidden";
  if (familyCount >= 3 && score >= 60) return "several";
  if (familyCount >= 2 && score >= 45) return "two";
  return "one";
}
