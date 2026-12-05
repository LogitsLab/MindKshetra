import { describe, expect, it } from "vitest";
import {
  HINDI_TWIN_ROUTES,
  hasHindiTwin,
  isHindiPath,
  languageAlternates,
  localizeHref,
  pathLang,
  toEnglishPath,
  toHindiPath,
  twinPath,
} from "@/lib/i18n-routes";

describe("Hindi paths", () => {
  it("recognises /hi and everything under it, and nothing else", () => {
    expect(isHindiPath("/hi")).toBe(true);
    expect(isHindiPath("/hi/sloka/94")).toBe(true);
    expect(isHindiPath("/")).toBe(false);
    expect(isHindiPath("/hindi")).toBe(false);
    expect(isHindiPath("/history")).toBe(false);
    expect(pathLang("/hi/explore")).toBe("hi");
    expect(pathLang("/explore")).toBe("en");
  });

  it("maps between the two languages, root included", () => {
    expect(toHindiPath("/")).toBe("/hi");
    expect(toHindiPath("/sloka/94")).toBe("/hi/sloka/94");
    expect(toHindiPath("/hi/sloka/94")).toBe("/hi/sloka/94");
    expect(toEnglishPath("/hi")).toBe("/");
    expect(toEnglishPath("/hi/sloka/94")).toBe("/sloka/94");
    expect(toEnglishPath("/madhav")).toBe("/madhav");
  });
});

describe("twin detection", () => {
  it("knows every public content page that has a Hindi twin", () => {
    for (const path of [
      "/",
      "/explore",
      "/explore/2",
      "/sloka/94",
      "/mood",
      "/mood/anxious",
      "/panchang",
      "/verse-of-the-day",
    ]) {
      expect(hasHindiTwin(path), path).toBe(true);
    }
  });

  it("leaves pages without a twin alone", () => {
    for (const path of [
      "/madhav",
      "/today",
      "/account",
      "/favorites",
      "/panchang/calendar",
      "/panchang/city",
      "/explore/2/extra",
      "/sloka",
      "/hi/sloka/94",
    ]) {
      expect(hasHindiTwin(path), path).toBe(false);
    }
  });

  it("keeps planned twins in the list but off until their pages exist", () => {
    const planned = ["/gita-jayanti", "/theme", "/theme/[slug]"];
    for (const pattern of planned) {
      expect(HINDI_TWIN_ROUTES.some((r) => r.pattern === pattern), pattern).toBe(true);
    }
    expect(hasHindiTwin("/theme/karma")).toBe(
      HINDI_TWIN_ROUTES.find((r) => r.pattern === "/theme/[slug]")!.live
    );
  });

  it("finds the same page in the other language", () => {
    expect(twinPath("/sloka/94", "hi")).toBe("/hi/sloka/94");
    expect(twinPath("/", "hi")).toBe("/hi");
    expect(twinPath("/hi/sloka/94", "en")).toBe("/sloka/94");
    expect(twinPath("/hi", "en")).toBe("/");
    expect(twinPath("/sloka/94", "en")).toBe("/sloka/94");
    expect(twinPath("/madhav", "hi")).toBeNull();
  });
});

describe("localizeHref", () => {
  it("prefixes twinned pages in Hindi, keeping query and hash", () => {
    expect(localizeHref("/sloka/94", "hi")).toBe("/hi/sloka/94");
    expect(localizeHref("/", "hi")).toBe("/hi");
    expect(localizeHref("/explore?focus=search", "hi")).toBe("/hi/explore?focus=search");
    expect(localizeHref("/sloka/12#reflection", "hi")).toBe("/hi/sloka/12#reflection");
    expect(localizeHref("/mood/anxious", "hi")).toBe("/hi/mood/anxious");
  });

  it("changes nothing in English", () => {
    expect(localizeHref("/sloka/94", "en")).toBe("/sloka/94");
    expect(localizeHref("/", "en")).toBe("/");
  });

  it("leaves pages without a twin, external, hash and already-Hindi links alone", () => {
    for (const href of [
      "/madhav",
      "/madhav?new=1&sloka=94",
      "/panchang/city",
      "/account",
      "https://github.com/LogitsLab/MindKshetra",
      "//example.com/sloka/1",
      "#chapters",
      "mailto:hello@example.com",
      "/hi/sloka/94",
    ]) {
      expect(localizeHref(href, "hi"), href).toBe(href);
    }
  });
});

describe("languageAlternates", () => {
  it("lists both versions with x-default on English", () => {
    expect(languageAlternates("/sloka/94")).toEqual({
      en: "/sloka/94",
      hi: "/hi/sloka/94",
      "x-default": "/sloka/94",
    });
    expect(languageAlternates("/")).toEqual({ en: "/", hi: "/hi", "x-default": "/" });
    expect(languageAlternates("/mood", (p) => `https://x.test${p}`)).toEqual({
      en: "https://x.test/mood",
      hi: "https://x.test/hi/mood",
      "x-default": "https://x.test/mood",
    });
  });
});
