import type { FusedClaim, LifeArea } from "@/lib/astrology/types";

/**
 * Claim registry. Titles are written in English and Hindi together, as tendencies
 * rather than verdicts. "Denial" never appears: it exists only as internal
 * opposition, and pressure claims are worded as patience, steps or boundaries.
 */
export type ClaimDef = {
  domain: LifeArea;
  kind: FusedClaim["kind"];
  title: { en: string; hi: string };
};

export const CLAIMS = {
  marriage_supported: {
    domain: "marriage",
    kind: "support",
    title: {
      en: "Partnership has real support in this chart.",
      hi: "इस कुंडली में साझेदारी को ठोस सहारा है।",
    },
  },
  marriage_network: {
    domain: "marriage",
    kind: "support",
    title: {
      en: "A close partnership is likely to come through your wider circle: friends, work or community.",
      hi: "घनिष्ठ साझेदारी के आपके बड़े दायरे से आने की संभावना है: मित्र, काम या समुदाय।",
    },
  },
  marriage_non_linear: {
    domain: "marriage",
    kind: "pressure",
    title: {
      en: "Relationships may unfold in steps; clear boundaries help.",
      hi: "रिश्ते धीरे-धीरे, चरणों में खुल सकते हैं; स्पष्ट सीमाएँ मदद करती हैं।",
    },
  },
} satisfies Record<string, ClaimDef>;

export type ClaimId = keyof typeof CLAIMS;
