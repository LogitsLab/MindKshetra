import { useEffect, useRef, useSyncExternalStore, type RefObject } from "react";

/**
 * Modal questions: one at a time, and how each holds the keyboard.
 *
 * Two can want the screen at once (a first visit's flute question and
 * Today's offer to sign in, say). Two aria-modal dialogs would stack their
 * scrims and fight over focus, so a dialog shows only while it holds the
 * slot; one that finds it taken waits and shows when it frees.
 */

let holder: string | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((listener) => listener());
}

export function modalSlotHolder(): string | null {
  return holder;
}

/** Take the slot if it is free (or already ours). */
export function claimModalSlot(id: string): boolean {
  if (holder !== null && holder !== id) return false;
  if (holder !== id) {
    holder = id;
    emit();
  }
  return true;
}

export function releaseModalSlot(id: string): void {
  if (holder !== id) return;
  holder = null;
  emit();
}

export function subscribeModalSlot(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** True while this dialog may show: it wants to, and it holds the slot. */
export function useModalSlot(id: string, want: boolean): boolean {
  const current = useSyncExternalStore(subscribeModalSlot, modalSlotHolder, () => null);
  useEffect(() => {
    if (want) claimModalSlot(id);
    else releaseModalSlot(id);
  }, [id, want, current]);
  useEffect(() => () => releaseModalSlot(id), [id]);
  return want && current === id;
}

/**
 * While a modal question is open: focus starts on `initial`, Tab stays
 * inside `card`, Escape calls `onEscape`, the page behind doesn't scroll,
 * and focus goes back where it was when it closes.
 */
export function useDialogFocus(
  card: RefObject<HTMLElement | null>,
  initial: RefObject<HTMLElement | null>,
  onEscape: () => void
): void {
  const escape = useRef(onEscape);
  escape.current = onEscape;

  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    initial.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        escape.current();
        return;
      }
      if (e.key !== "Tab" || !card.current) return;
      const items = Array.from(
        card.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")
      );
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      if (!card.current.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      root.style.overflow = overflow;
      before?.focus();
    };
  }, [card, initial]);
}
