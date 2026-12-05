import { NextRequest } from "next/server";
import { afterEach, describe, expect, it } from "vitest";
import { activeSection, isHomePath, SECTIONS } from "@/components/Nav";
import {
  AUTH_LANDING_PATH,
  RETURN_TO_KEY,
  isInternalPath,
  rememberReturnTo,
  safeNextPath,
  takeReturnTo,
} from "@/lib/auth/redirects";
import { middleware } from "@/middleware";

function fakeStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? (m.get(k) as string) : null),
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
  };
}

describe("where sign-in lands", () => {
  afterEach(() => {
    delete (globalThis as { sessionStorage?: unknown }).sessionStorage;
  });

  it("lands on Today when the callback has no next", () => {
    expect(AUTH_LANDING_PATH).toBe("/today");
    expect(safeNextPath(null)).toBe("/today");
    expect(safeNextPath("")).toBe("/today");
  });

  it("keeps an internal next and refuses other origins", () => {
    expect(safeNextPath("/astrology")).toBe("/astrology");
    expect(safeNextPath("/account?intent=save-chart")).toBe("/account?intent=save-chart");
    for (const bad of ["//evil.example", "/\\evil.example", "https://evil.example", "evil"]) {
      expect(isInternalPath(bad), bad).toBe(false);
      expect(safeNextPath(bad), bad).toBe("/today");
    }
  });

  it("goes back to the page that sent someone to sign in, once", () => {
    (globalThis as { sessionStorage?: unknown }).sessionStorage = fakeStorage();
    expect(takeReturnTo()).toBeNull();
    rememberReturnTo("/astrology");
    expect(takeReturnTo()).toBe("/astrology");
    expect(takeReturnTo()).toBeNull();
  });

  it("drops a remembered page that isn't ours", () => {
    const storage = fakeStorage();
    (globalThis as { sessionStorage?: unknown }).sessionStorage = storage;
    rememberReturnTo("//evil.example");
    expect(storage.getItem(RETURN_TO_KEY)).toBeNull();
    storage.setItem(RETURN_TO_KEY, "//evil.example");
    expect(takeReturnTo()).toBeNull();
    expect(storage.getItem(RETURN_TO_KEY)).toBeNull();
  });

  it("survives storage being off", () => {
    (globalThis as { sessionStorage?: unknown }).sessionStorage = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    };
    expect(() => rememberReturnTo("/astrology")).not.toThrow();
    expect(takeReturnTo()).toBeNull();
  });

  it("sends a stray ?code= to the callback with next=/today", async () => {
    const res = await middleware(
      new NextRequest("https://mindkshetra.in/?code=abc", { headers: { host: "mindkshetra.in" } })
    );
    const to = new URL(res.headers.get("location") ?? "");
    expect(to.pathname).toBe("/auth/callback");
    expect(to.searchParams.get("code")).toBe("abc");
    expect(to.searchParams.get("next")).toBe("/today");
  });
});

describe("header tabs", () => {
  it("Today is its own page and the wordmark is home", () => {
    expect(SECTIONS.find((s) => s.key === "today")?.href).toBe("/today");
    expect(activeSection("/today")).toBe("today");
    expect(activeSection("/")).toBeNull();
    expect(isHomePath("/")).toBe(true);
    expect(isHomePath("/welcome")).toBe(true);
    expect(isHomePath("/today")).toBe(false);
    expect(isHomePath("/explore")).toBe(false);
  });

  it("keeps the other sections where they were", () => {
    expect(activeSection("/sloka/47")).toBe("gita");
    expect(activeSection("/meditation/3")).toBe("practice");
    expect(activeSection("/panchang")).toBe("jyotish");
    expect(activeSection("/madhav")).toBe("madhav");
  });
});
