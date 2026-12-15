import { inferredTags } from "@/lib/retrieve";

/**
 * Core teaching verses per theme, offered beside the retrieved ones.
 *
 * Retrieval ranks by tag and token overlap, so a message about grief tends to
 * surface Arjuna's lament in chapter 1 (tagged grief) rather than Krishna's
 * answer to it in chapter 2. Madhav's reply is built around one verse — the
 * verse has to be a teaching. These are the verses a teacher would reach for
 * first; Madhav still chooses among everything on the shelf.
 *
 * Every ref is checked against the verse data in test/madhav-anchors.test.ts.
 */
export const THEME_ANCHORS: Record<string, string[]> = {
  anxiety_fear: ["2.47", "6.5", "18.66", "2.56"],
  grief_loss: ["2.11", "2.13", "2.22", "2.14"],
  anger: ["2.62", "2.63", "16.21", "5.26"],
  confusion_decision: ["2.7", "3.35", "18.63", "2.31"],
  overwhelm_burnout: ["2.48", "6.17", "2.14", "3.19"],
  loneliness: ["6.30", "9.29", "6.29"],
  guilt: ["4.36", "9.30", "18.66"],
  jealousy_comparison: ["3.35", "12.13", "18.47"],
  low_self_worth: ["6.5", "6.40", "2.3", "9.22"],
  duty_responsibility: ["3.8", "3.19", "18.47", "2.47"],
  purpose_meaning: ["3.35", "18.46", "4.38"],
  attachment_desire: ["2.62", "3.37", "2.70", "2.71"],
  detachment: ["2.48", "5.10", "2.71"],
  courage: ["2.3", "2.37", "18.58"],
  equanimity: ["2.14", "2.48", "6.7", "12.13"],
  control_of_mind: ["6.26", "6.34", "6.35", "6.6"],
  success_ambition: ["2.47", "3.19", "18.46"],
  relationships_conflict: ["12.13", "6.9", "12.15", "5.18"],
  gratitude_contentment: ["2.70", "12.19"],
  devotion_surrender: ["18.66", "9.22", "9.26", "12.8"],
  action_without_attachment: ["2.47", "3.19", "5.10", "2.48"],
  impermanence_mortality: ["2.14", "2.20", "2.22", "2.27"],
  discipline_habit: ["6.16", "6.17", "6.5", "3.8"],
  ego_pride: ["3.27", "13.8", "16.4"],
  hope: ["9.31", "6.40", "18.58", "9.22"],
  unmotivated: ["3.8", "2.3", "6.5"],
};

/**
 * Up to `limit` anchor refs for the themes this message names, interleaved
 * across its first two themes so a message about anger AND regret gets both.
 */
export function anchorRefsFor(query: string, limit = 3): string[] {
  const themes = inferredTags(query).filter((t) => THEME_ANCHORS[t]).slice(0, 2);
  const lists = themes.map((t) => THEME_ANCHORS[t]);
  const out: string[] = [];
  for (let i = 0; out.length < limit && lists.some((l) => i < l.length); i += 1) {
    for (const l of lists) {
      const ref = l[i];
      if (ref && !out.includes(ref) && out.length < limit) out.push(ref);
    }
  }
  return out;
}
