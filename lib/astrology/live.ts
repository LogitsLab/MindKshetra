import { buildAllVerdicts } from "@/lib/astrology/blend";
import { refreshCurrentDasha } from "@/lib/astrology/dasha";
import {
  FUSION_VERSION,
  buildClaims,
  fusionEnabled,
  visibleClaims,
} from "@/lib/astrology/fusion";
import type { BlendedVerdict, ChartPayload } from "@/lib/astrology/types";

/**
 * Everything on a chart that depends on the report date or on the rule
 * library, rebuilt on every read.
 *
 * Verdicts used to be built once at cast time and cached with the chart, while
 * the dasha "now" was refreshed on read — so after an antardasha boundary the
 * verdicts described the old period and dashaNow the new one. Claims live here
 * too, so a rule change ships without invalidating every cached chart.
 */
export function refreshDerived(
  chart: ChartPayload,
  asOfDate: string
): ChartPayload {
  refreshCurrentDasha(chart, asOfDate);
  chart.verdicts = buildAllVerdicts(chart, chart.kp?.significators ?? null);
  attachClaims(chart);
  return chart;
}

export function attachClaims(chart: ChartPayload): ChartPayload {
  if (!fusionEnabled()) {
    delete chart.claims;
    delete chart.fusionVersion;
    return chart;
  }
  chart.claims = buildClaims(chart);
  chart.fusionVersion = FUSION_VERSION;
  chart.verdicts.blended = chart.verdicts.blended.map((b) =>
    withClaimConfidence(b, chart)
  );
  return chart;
}

const LABEL_CONFIDENCE: Record<string, BlendedVerdict["confidence"]> = {
  several: "high",
  two: "high",
  one: "medium",
};

/**
 * Areas with agreements take their confidence from them, so older app builds
 * (which rank by blended.confidence) get the better ranking without an update.
 * Areas without rules yet keep the blend's own confidence.
 */
function withClaimConfidence(
  b: BlendedVerdict,
  chart: ChartPayload
): BlendedVerdict {
  const top = visibleClaims(chart.claims, b.lifeArea).find(
    (c) => c.kind === "support"
  );
  if (!top) return b;
  return {
    ...b,
    confidence: LABEL_CONFIDENCE[top.label] ?? b.confidence,
    notes: [...b.notes, `agreement:${top.claimId}:${top.label}`],
  };
}
