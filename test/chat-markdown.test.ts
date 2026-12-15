import { describe, expect, it } from "vitest";
import { inlineSegments } from "@/components/ChatMarkdown";

const flat = (t: string) => inlineSegments(t).map((s) => `${s.kind}:${s.text}`);

describe("ChatMarkdown inline emphasis", () => {
  it("draws bold, italic, and bold that contains an asterisk", () => {
    expect(flat("a **bold** word")).toEqual(["text:a ", "bold:bold", "text: word"]);
    expect(flat("it was *her*. Your mother.")).toEqual(["text:it was ", "italic:her", "text:. Your mother."]);
    expect(flat("**the *right* act** now")).toEqual(["bold:the right act", "text: now"]);
    expect(flat("**मन** शांत *रखो*")).toEqual(["bold:मन", "text: शांत ", "italic:रखो"]);
  });

  it("hides a ** still waiting for its pair while a reply streams", () => {
    expect(flat("your right is **to the act")).toEqual(["text:your right is to the act"]);
  });

  it("leaves a lone asterisk and plain text alone", () => {
    expect(flat("5 * 3 = 15")).toEqual(["text:5 * 3 = 15"]);
    expect(flat("plain words")).toEqual(["text:plain words"]);
  });
});
