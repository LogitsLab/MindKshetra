/**
 * Who else is making sound. The background flute steps aside while any other
 * audio or video plays (verse narration, a chapter, a japa chant, a sleep
 * track, a video) or the browser is speaking a verse, and comes back after.
 *
 * Players across the site create their own <audio> elements, many of them
 * never attached to the page, so instead of wiring each one this watches
 * HTMLMediaElement.play() and speechSynthesis.speak() once, globally. The
 * flute's own element is excluded.
 */

type Listener = (busy: boolean) => void;

/** How long the quiet must last before the flute comes back. */
export const SETTLE_MS = 1500;

const playing = new Set<HTMLMediaElement>();
const listeners = new Set<Listener>();
let speaking = false;
let speechPoll: ReturnType<typeof setInterval> | null = null;
let installed = false;
let own: HTMLMediaElement | null = null;

const holds = new Set<symbol>();

function busy(): boolean {
  playing.forEach((el) => {
    if (el.paused || el.ended || el.muted || el.volume === 0) playing.delete(el);
  });
  return playing.size > 0 || speaking || holds.size > 0;
}

let settle: ReturnType<typeof setTimeout> | null = null;
let last = false;

/**
 * Busy is reported at once; "quiet again" only after a short settle, so a
 * chapter playing verse after verse does not let the flute in between them.
 */
function emit() {
  const b = busy();
  if (settle) {
    clearTimeout(settle);
    settle = null;
  }
  if (b) {
    if (!last) {
      last = true;
      listeners.forEach((l) => l(true));
    }
    return;
  }
  if (!last) return;
  settle = setTimeout(() => {
    settle = null;
    if (busy()) return;
    last = false;
    listeners.forEach((l) => l(false));
  }, SETTLE_MS);
}

function track(el: HTMLMediaElement) {
  if (el === own || playing.has(el)) return;
  playing.add(el);
  const done = () => {
    playing.delete(el);
    el.removeEventListener("pause", done);
    el.removeEventListener("ended", done);
    el.removeEventListener("emptied", done);
    el.removeEventListener("error", done);
    emit();
  };
  el.addEventListener("pause", done);
  el.addEventListener("ended", done);
  el.addEventListener("emptied", done);
  el.addEventListener("error", done);
  emit();
}

function install() {
  if (installed || typeof window === "undefined") return;
  installed = true;

  const proto = window.HTMLMediaElement?.prototype;
  if (proto) {
    const play = proto.play;
    proto.play = function patchedPlay(this: HTMLMediaElement, ...args: []) {
      const p = play.apply(this, args);
      // Count it only once it really starts (autoplay can be refused).
      Promise.resolve(p)
        .then(() => track(this))
        .catch(() => undefined);
      return p;
    };
  }

  const synth = window.speechSynthesis;
  if (synth) {
    const speak = synth.speak.bind(synth);
    synth.speak = (u: SpeechSynthesisUtterance) => {
      speaking = true;
      emit();
      if (!speechPoll) {
        speechPoll = setInterval(() => {
          if (!synth.speaking && !synth.pending) {
            speaking = false;
            if (speechPoll) clearInterval(speechPoll);
            speechPoll = null;
            emit();
          }
        }, 400);
      }
      speak(u);
    };
  }
}

/**
 * For a player that plays several clips with gaps (a chapter): hold the
 * flute aside for the whole listen. Call the returned release when done.
 */
export function holdOtherAudio(): () => void {
  const id = Symbol("hold");
  holds.add(id);
  emit();
  return () => {
    if (holds.delete(id)) emit();
  };
}

/** Mark the flute's own element so it never counts as "something else". */
export function setOwnMedia(el: HTMLMediaElement | null) {
  own = el;
  if (el) playing.delete(el);
}

/** Calls back with true while other sound plays, false once it stops. */
export function onOtherAudio(cb: Listener): () => void {
  install();
  listeners.add(cb);
  cb(last);
  return () => {
    listeners.delete(cb);
  };
}
