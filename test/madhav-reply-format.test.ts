import { describe, expect, it } from "vitest";
import {
  hasMadhavSections,
  madhavReplyAsProse,
  normalizeReplyMarkdown,
  parseMadhavReply,
  serializeMadhavReply,
  stepItems,
  toProse,
  withoutPartialMarker,
} from "@/lib/madhav/reply-format";

const REPLY = `Parth, the review is still sitting unopened, and the waiting is heavier than the work.

[[STORY]]
Riya stood at the office door, phone in hand, the review email unopened.

She had done the work. The verdict was not hers to write.

[[VERSE 2.47]]
Krishna tells Arjuna that his right is to the action, **never to its fruit**. For you, the review is the fruit.

[[STEPS]]
- Open the email before lunch.
- Write one line you will improve next quarter.

[[CLOSE]]
The work was yours. Let the verdict be theirs.`;

describe("parseMadhavReply", () => {
  it("splits the three parts and the framing lines", () => {
    const s = parseMadhavReply(REPLY);
    expect(s.map((x) => x.kind)).toEqual(["lead", "story", "verse", "steps", "close"]);
    expect(s[2].ref).toBe("2.47");
    expect(s[1].text.startsWith("Riya stood")).toBe(true);
    expect(s[1].text).toContain("\n\nShe had done the work.");
    expect(s[3].text).toContain("- Open the email");
  });

  it("accepts loose markers: lower case, a colon, inline text, Hindi body", () => {
    const s = parseMadhavReply("[[story]] रिया दरवाज़े पर खड़ी थी।\n[[Verse: 2:47]] कर्म पर अधिकार है।\n[[steps]]\n1. आज ईमेल खोलें");
    expect(s.map((x) => x.kind)).toEqual(["story", "verse", "steps"]);
    expect(s[1].ref).toBe("2.47");
    expect(stepItems(s[2].text)).toEqual(["आज ईमेल खोलें"]);
  });

  it("reads a reply without markers as one plain message", () => {
    const s = parseMadhavReply("Thank you, Parth. Go gently tonight.");
    expect(s).toEqual([{ kind: "lead", text: "Thank you, Parth. Go gently tonight." }]);
    expect(hasMadhavSections("Thank you")).toBe(false);
  });

  it("never shows half a marker while streaming", () => {
    for (const tail of ["[", "[[", "[[VER", "[[VERSE 2.4", "[[VERSE 2.47]"]) {
      const s = parseMadhavReply(`[[STORY]]\nRiya waited.\n\n${tail}`, { streaming: true });
      expect(s.map((x) => x.kind)).toEqual(["story"]);
      expect(s[0].text).toBe("Riya waited.");
    }
    expect(withoutPartialMarker("a [b] c")).toBe("a [b] c");
  });

  it("does not label a part before its first words arrive", () => {
    const s = parseMadhavReply("[[STORY]]\nRiya waited.\n[[VERSE 2.47]]\n", { streaming: true });
    expect(s.map((x) => x.kind)).toEqual(["story"]);
  });
});

describe("toProse", () => {
  it("gives older apps one readable message that still names the verse", () => {
    const prose = toProse(parseMadhavReply(REPLY), "en");
    expect(prose).not.toContain("[[");
    expect(prose).toContain("Gita 2.47 — Krishna tells Arjuna");
    expect(prose).toContain("- Open the email before lunch.\n- Write one line");
    expect(prose.split("\n\n").length).toBeGreaterThanOrEqual(5);
  });

  it("names the verse in Hindi for a Hindi reply", () => {
    expect(madhavReplyAsProse("[[VERSE 2.47]]\nकर्म पर तुम्हारा अधिकार है।")).toBe(
      "गीता 2.47 — कर्म पर तुम्हारा अधिकार है।"
    );
  });

  it("grows only at the end while a reply streams, so it can be sent as deltas", () => {
    let sent = "";
    for (let i = 1; i <= REPLY.length; i += 7) {
      const prose = toProse(parseMadhavReply(REPLY.slice(0, i), { streaming: true }), "en");
      expect(prose.startsWith(sent)).toBe(true);
      sent = prose;
    }
  });
});

describe("serializeMadhavReply", () => {
  it("round-trips the canonical form", () => {
    const s = parseMadhavReply(REPLY);
    expect(parseMadhavReply(serializeMadhavReply(s))).toEqual(s);
  });

  it("turns a verse with no valid ref into plain text", () => {
    const out = serializeMadhavReply([
      { kind: "story", text: "Riya waited." },
      { kind: "verse", text: "Do the work." },
    ]);
    expect(out).toBe("[[STORY]]\nRiya waited.\n\nDo the work.");
  });
});

describe("normalizeReplyMarkdown", () => {
  it("drops the asterisks that showed up raw in chat", () => {
    expect(normalizeReplyMarkdown("it was *her*. Your mother.")).toBe("it was her. Your mother.");
    expect(normalizeReplyMarkdown("the planet that *is* your career")).toBe("the planet that is your career");
    expect(normalizeReplyMarkdown("a **bold** word")).toBe("a **bold** word");
    expect(normalizeReplyMarkdown("**restructuring and re-anchoring** year")).toBe(
      "**restructuring and re-anchoring** year"
    );
    expect(normalizeReplyMarkdown("__strong__")).toBe("**strong**");
    expect(normalizeReplyMarkdown("## Heading")).toBe("Heading");
    expect(normalizeReplyMarkdown("ends with **half")).toBe("ends with half");
    expect(normalizeReplyMarkdown("- a step\n* another")).toBe("- a step\n* another");
    expect(normalizeReplyMarkdown("**मन** शांत *रखो*")).toBe("**मन** शांत रखो");
  });
});
