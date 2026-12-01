"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CHAT_SESSION_KEY } from "@/components/AuthProvider";
import { Icon } from "@/components/Icon";
import { useLanguage } from "@/components/LanguageProvider";
import { AppearanceControl } from "@/components/ThemeProvider";
import { entrySoundEnabled, setEntrySoundEnabled } from "@/lib/entry-sound";
import { usePanchangCity } from "@/lib/panchang-city";

/**
 * Settings groups (design v3, You · Settings): Language, Appearance, Welcome
 * sound, Panchang city and, when signed in, Delete all conversations. Authored in English and
 * Hindi together.
 */
export default function AccountSettings({ signedIn }: { signedIn: boolean }) {
  const { lang, setLang } = useLanguage();
  const tr = (en: string, hi: string) => (lang === "hi" ? hi : en);
  const { city, isDefault } = usePanchangCity();
  const [stage, setStage] = useState<"idle" | "confirming" | "deleting" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const [welcomeSound, setWelcomeSound] = useState(true);

  useEffect(() => {
    setWelcomeSound(entrySoundEnabled());
  }, []);

  async function deleteAll() {
    setStage("deleting");
    setError(null);
    try {
      const res = await fetch("/api/chat/sessions?all=1", { method: "DELETE" });
      if (!res.ok) throw new Error();
      try {
        // Madhav would otherwise try to reopen a conversation that's gone.
        localStorage.removeItem(CHAT_SESSION_KEY);
      } catch {
        /* storage denied */
      }
      setStage("done");
    } catch {
      setError(tr("Couldn’t delete them. Try again.", "हटाई नहीं जा सकीं। फिर कोशिश करें।"));
      setStage("confirming");
    }
  }

  return (
    <section className="mt-12 space-y-6" aria-labelledby="settings-heading">
      <h2 id="settings-heading" className="t-section">
        {tr("Settings", "सेटिंग्स")}
      </h2>

      <div className="space-y-3">
        <h3 className="t-label">{tr("Language", "भाषा")}</h3>
        <div className="segmented" role="radiogroup" aria-label={tr("Language", "भाषा")}>
          {(["en", "hi"] as const).map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={lang === l}
              onClick={() => setLang(l)}
            >
              {l === "en" ? "English" : "हिन्दी"}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="t-label">{tr("Appearance", "रूप-रंग")}</h3>
        <AppearanceControl lang={lang} />
        <p className="t-caption">
          {tr("System follows your device: night after dark, morning paper by day.", "सिस्टम आपके डिवाइस के साथ चलता है: अँधेरे में रात, दिन में सुबह का कागज़।")}
        </p>
      </div>

      <div className="space-y-3">
        <h3 className="t-label">{tr("Welcome sound", "स्वागत ध्वनि")}</h3>
        <div className="segmented" role="radiogroup" aria-label={tr("Welcome sound", "स्वागत ध्वनि")}>
          {([true, false] as const).map((on) => (
            <button
              key={String(on)}
              type="button"
              role="radio"
              aria-checked={welcomeSound === on}
              onClick={() => {
                setEntrySoundEnabled(on);
                setWelcomeSound(on);
              }}
            >
              {on ? tr("On", "चालू") : tr("Off", "बंद")}
            </button>
          ))}
        </div>
        <p className="t-caption">
          {tr(
            "A soft bell when you open MindKshetra, once per visit.",
            "MindKshetra खोलने पर एक हल्की घंटी, हर बार आने पर एक ही बार।"
          )}
        </p>
      </div>

      <div className="space-y-3">
        <h3 className="t-label">{tr("Practice", "अभ्यास")}</h3>
        <div className="list-group">
          <Link href="/panchang/city" className="row">
            <span className="icon-tile">
              <Icon name="pin" size={20} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="t-body block">{tr("Panchang city", "पंचांग शहर")}</span>
              <span className="t-caption block">
                {lang === "hi" ? city.nameHi ?? city.name : city.name}
                {isDefault ? tr(" · the default sky", " · डिफ़ॉल्ट आकाश") : ""}
              </span>
            </span>
            <Icon name="chevronRight" size={20} color="var(--text-muted)" />
          </Link>
        </div>
      </div>

      {signedIn ? (
        <div className="space-y-3">
          <h3 className="t-label">{tr("Privacy and data", "निजता और डेटा")}</h3>
          <div className="list-group">
            <Link href="/privacy" className="row">
              <span className="icon-tile">
                <Icon name="shield" size={20} />
              </span>
              <span className="t-body flex-1">{tr("Privacy", "निजता")}</span>
              <Icon name="chevronRight" size={20} color="var(--text-muted)" />
            </Link>
            {stage === "done" ? (
              <div className="row" role="status">
                <span className="icon-tile">
                  <Icon name="check" size={20} />
                </span>
                <span className="t-body flex-1">
                  {tr("Your conversations with Madhav are deleted.", "माधव के साथ आपकी बातचीत हटा दी गई।")}
                </span>
              </div>
            ) : stage === "idle" ? (
              <button type="button" className="row w-full text-left" onClick={() => setStage("confirming")}>
                <span className="icon-tile !bg-transparent !text-[var(--danger)]">
                  <Icon name="trash" size={20} />
                </span>
                <span className="t-body flex-1 !text-[var(--danger)]">
                  {tr("Delete all conversations", "सारी बातचीत हटाएँ")}
                </span>
              </button>
            ) : (
              <div className="space-y-3 px-4 py-4">
                <p className="t-head">{tr("Delete all conversations?", "सारी बातचीत हटाएँ?")}</p>
                <p className="t-body2 text-[var(--text-soft)]">
                  {tr(
                    "Every conversation with Madhav is removed from your account. Saved verses and reflections stay. This can’t be undone.",
                    "माधव के साथ हर बातचीत आपके खाते से हट जाएगी। सहेजे श्लोक और चिंतन बने रहेंगे। इसे वापस नहीं किया जा सकता।"
                  )}
                </p>
                {error ? (
                  <p className="t-caption !text-[var(--danger)]" role="alert">
                    {error}
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    className="btn btn-danger"
                    disabled={stage === "deleting"}
                    onClick={() => void deleteAll()}
                  >
                    {stage === "deleting" ? tr("Deleting…", "हटाया जा रहा है…") : tr("Delete all", "सब हटाएँ")}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={stage === "deleting"}
                    onClick={() => {
                      setStage("idle");
                      setError(null);
                    }}
                  >
                    {tr("Keep them", "रहने दें")}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
