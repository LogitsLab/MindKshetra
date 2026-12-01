/**
 * The Ask Madhav launcher (design D3): a portrait circle that opens a small
 * card with a greeting, two starters and a question box. Pure helpers here so
 * the links and copy can be tested without mounting the component.
 */

export type Lang = "en" | "hi";

/** localStorage: set once the card has opened by itself for this browser. */
export const ASK_MADHAV_GREETED_KEY = "mindkshetra-ask-madhav-greeted";

/** How long a first visit waits before the greeting opens on its own. */
export const ASK_MADHAV_GREET_DELAY_MS = 4000;

export const ASK_MADHAV_COPY = {
  en: {
    open: "Ask Madhav",
    replying: "Madhav is replying",
    hello: "Parth, I am Madhav.",
    sub: "What’s on your mind today?",
    placeholder: "Or ask anything…",
    send: "Send",
    close: "Close",
    hint: "Tap again to open the chat.",
  },
  hi: {
    open: "माधव से पूछें",
    replying: "माधव उत्तर दे रहे हैं",
    hello: "पार्थ, मैं माधव हूँ।",
    sub: "आज आपके मन में क्या है?",
    placeholder: "या कुछ भी पूछें…",
    send: "भेजें",
    close: "बंद करें",
    hint: "बातचीत खोलने के लिए फिर से दबाएँ।",
  },
} as const;

/** A new conversation, optionally opening with a question Madhav answers. */
export function madhavHref(prompt?: string): string {
  const q = prompt?.trim();
  return q ? `/madhav?new=1&prompt=${encodeURIComponent(q)}` : "/madhav?new=1";
}

/** The verse id when the page is a verse, else null. */
export function verseIdFrom(pathname: string): string | null {
  return pathname.match(/^\/sloka\/(\d+)(?:\/|$)/)?.[1] ?? null;
}

export type Starter = { key: string; label: string; href: string };

/**
 * Two starters. The first eases a heavy mind; the second is about the verse
 * on screen when there is one, and today's verse otherwise.
 */
export function askMadhavStarters(pathname: string, lang: Lang): Starter[] {
  const hi = lang === "hi";
  const anxious: Starter = {
    key: "anxious",
    label: hi ? "मन बेचैन है" : "I’m anxious",
    href: madhavHref(
      hi
        ? "मेरा मन बेचैन है। मुझे शांत होने में मदद करें।"
        : "I’m feeling anxious. Help me find some calm."
    ),
  };
  const verseId = verseIdFrom(pathname);
  const second: Starter = verseId
    ? {
        key: "this-verse",
        label: hi ? "इस श्लोक के बारे में" : "About this verse",
        href: `/madhav?new=1&sloka=${verseId}`,
      }
    : { key: "today-verse", label: hi ? "आज का श्लोक" : "Today’s verse", href: "/verse-of-the-day" };
  return [anxious, second];
}
