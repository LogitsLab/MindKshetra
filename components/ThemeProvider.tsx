"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  THEME_STORAGE_KEY,
  resolveTheme,
  type Theme,
  type ThemePreference,
} from "@/lib/theme";

type ThemeContextValue = {
  /** The theme in effect. */
  theme: Theme;
  /** System (default), Light or Dark — Settings › Appearance. */
  preference: ThemePreference;
  setPreference: (p: ThemePreference) => void;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

/**
 * Same key the anti-flash script in app/layout.tsx reads. It lives in lib/theme
 * rather than here because a server component cannot read a constant out of a
 * "use client" module — see the note there.
 */
const STORAGE_KEY = THEME_STORAGE_KEY;

function readPreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === "light" || stored === "dark" ? stored : "system";
  } catch {
    return "system";
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>("system");
  const [prefersLight, setPrefersLight] = useState(false);
  // The blocking init script has already set data-theme. Until the stored
  // preference and the system scheme are read here, the defaults above would
  // resolve to night, so nothing is written before then (no flash on a
  // light system).
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    setPreferenceState(readPreference());
    const mq = window.matchMedia?.("(prefers-color-scheme: light)");
    setSettled(true);
    if (!mq) return;
    setPrefersLight(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersLight(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  const theme = resolveTheme(preference, prefersLight);

  useEffect(() => {
    if (!settled) return;
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme, settled]);

  const setPreference = useCallback((p: ThemePreference) => {
    setPreferenceState(p);
    try {
      localStorage.setItem(STORAGE_KEY, p);
    } catch {
      /* private mode: keep it for this visit */
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setPreference(theme === "dark" ? "light" : "dark");
  }, [theme, setPreference]);

  const value = useMemo(
    () => ({ theme, preference, setPreference, toggleTheme }),
    [theme, preference, setPreference, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}

/** Appearance: System · Light · Dark (a segmented control). */
export function AppearanceControl({ lang }: { lang: "en" | "hi" }) {
  const { preference, setPreference } = useTheme();
  const opts: { value: ThemePreference; en: string; hi: string }[] = [
    { value: "system", en: "System", hi: "सिस्टम" },
    { value: "light", en: "Light", hi: "हल्का" },
    { value: "dark", en: "Dark", hi: "गहरा" },
  ];
  return (
    <div className="segmented" role="radiogroup" aria-label={lang === "hi" ? "रूप-रंग" : "Appearance"}>
      {opts.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={preference === o.value}
          onClick={() => setPreference(o.value)}
        >
          {lang === "hi" ? o.hi : o.en}
        </button>
      ))}
    </div>
  );
}

/** Kept for older call sites: flips between light and dark. */
export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--text-soft)] hover:text-[var(--text)]"
      aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
    >
      {theme === "dark" ? "☀" : "☾"}
    </button>
  );
}
