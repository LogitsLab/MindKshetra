import { describe, expect, it } from "vitest";
import { ENTRY_SOUND_SRC, entrySoundAllowedOn } from "@/lib/entry-sound";
import { existsSync } from "node:fs";
import { join } from "node:path";

describe("entry sound", () => {
  it("plays on reading and browsing pages", () => {
    for (const p of ["/", "/explore", "/sloka/47", "/astrology", "/panchang", "/madhav", "/account"]) {
      expect(entrySoundAllowedOn(p)).toBe(true);
    }
  });

  it("stays quiet on sessions, Care, admin and auth", () => {
    for (const p of ["/care", "/care/helplines", "/sadhana", "/japa/om", "/pranayama", "/meditation", "/meditation/3", "/delete-account", "/admin", "/auth/callback"]) {
      expect(entrySoundAllowedOn(p)).toBe(false);
    }
  });

  it("does not treat a lookalike prefix as quiet", () => {
    expect(entrySoundAllowedOn("/careers")).toBe(true);
  });

  it("points at a file that ships", () => {
    expect(existsSync(join(process.cwd(), "public", ENTRY_SOUND_SRC))).toBe(true);
  });
});
