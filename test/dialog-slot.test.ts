import { afterEach, describe, expect, it } from "vitest";
import {
  claimModalSlot,
  modalSlotHolder,
  releaseModalSlot,
  subscribeModalSlot,
} from "@/lib/dialog";

describe("one dialog at a time", () => {
  afterEach(() => {
    const holder = modalSlotHolder();
    if (holder) releaseModalSlot(holder);
  });

  it("gives the slot to the first that asks and makes the next wait", () => {
    expect(claimModalSlot("flute")).toBe(true);
    expect(claimModalSlot("today-sign-in")).toBe(false);
    expect(modalSlotHolder()).toBe("flute");
    expect(claimModalSlot("flute")).toBe(true);
  });

  it("only the holder can free it", () => {
    claimModalSlot("flute");
    releaseModalSlot("today-sign-in");
    expect(modalSlotHolder()).toBe("flute");
    releaseModalSlot("flute");
    expect(modalSlotHolder()).toBeNull();
    expect(claimModalSlot("today-sign-in")).toBe(true);
  });

  it("tells waiting dialogs when it changes hands", () => {
    const seen: (string | null)[] = [];
    const stop = subscribeModalSlot(() => seen.push(modalSlotHolder()));
    claimModalSlot("flute");
    claimModalSlot("flute");
    claimModalSlot("today-sign-in");
    releaseModalSlot("flute");
    stop();
    claimModalSlot("today-sign-in");
    expect(seen).toEqual(["flute", null]);
  });
});
