"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import EmptyState from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import SlokaCard from "@/components/SlokaCard";
import { useLanguage } from "@/components/LanguageProvider";
import { SEARCH_SUGGESTIONS } from "@/lib/sloka-utils";
import type { Sloka } from "@/lib/types";

type SearchPayload = {
  results: Sloka[];
  nearest?: Sloka[];
  didYouMean?: string[];
};

type Props = {
  /** "pill": only the search field (design v3 header); results render via <ExploreSearchResults>. */
  variant?: "pill" | "full";
  query?: string;
  onQueryChange?: (q: string) => void;
  onActiveChange?: (active: boolean) => void;
};

export default function ExploreSearch({
  variant = "full",
  query: controlledQuery,
  onQueryChange,
  onActiveChange,
}: Props) {
  const { t, lang } = useLanguage();
  const searchParams = useSearchParams();
  const initialQ = searchParams.get("q") ?? "";
  const [ownQuery, setOwnQuery] = useState(initialQ);
  const query = controlledQuery ?? ownQuery;
  const setQuery = (q: string) => (onQueryChange ? onQueryChange(q) : setOwnQuery(q));
  const [results, setResults] = useState<Sloka[]>([]);
  const [nearest, setNearest] = useState<Sloka[]>([]);
  const [didYouMean, setDidYouMean] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fromUrl = searchParams.get("q") ?? "";
    if (onQueryChange) onQueryChange(fromUrl);
    else setOwnQuery(fromUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    onActiveChange?.(Boolean(query.trim()));
  }, [query, onActiveChange]);

  useEffect(() => {
    if (variant === "pill") return;
    const q = query.trim();
    if (!q) {
      setResults([]);
      setNearest([]);
      setDidYouMean([]);
      return;
    }

    const handle = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/slokas?q=${encodeURIComponent(q)}`);
        if (!res.ok) throw new Error("Search failed");
        const data = (await res.json()) as SearchPayload | Sloka[];
        if (Array.isArray(data)) {
          setResults(data);
          setNearest([]);
          setDidYouMean([]);
        } else {
          setResults(data.results ?? []);
          setNearest(data.nearest ?? []);
          setDidYouMean(data.didYouMean ?? []);
        }
      } catch {
        setResults([]);
        setNearest([]);
        setDidYouMean([]);
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => clearTimeout(handle);
  }, [query, variant]);

  if (variant === "pill") {
    return (
      <label className="field !rounded-[26px] w-full lg:w-[320px]">
        <Icon name="search" size={20} color="var(--text-muted)" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={lang === "hi" ? "श्लोक, शब्द, भावनाएँ खोजें" : "Search verses, words, feelings"}
          aria-label={t("searchLabel")}
        />
      </label>
    );
  }

  return (
    <div className={controlledQuery !== undefined ? "" : "mt-8"}>
      {controlledQuery === undefined ? (
        <>
          <label className="t-label block">{t("searchLabel")}</label>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            className="field mt-2 w-full"
          />
        </>
      ) : null}

      {!query.trim() && controlledQuery === undefined && (
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="w-full text-[0.65rem] uppercase tracking-[0.16em] text-[var(--text-muted)]">
            {t("tryThemes")}
          </span>
          {SEARCH_SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setQuery(s)}
              className="chip chip-sm"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {query.trim() && (
        <div className="mt-6">
          <p className="mb-3 text-sm text-[var(--text-muted)]">
            {loading
              ? t("searching")
              : `${results.length} ${
                  results.length === 1 ? t("result") : t("results")
                }`}
          </p>
          {!loading && results.length > 0 && (
            <div className="grid gap-3">
              {results.map((sloka) => (
                <SlokaCard key={sloka.id} sloka={sloka} />
              ))}
            </div>
          )}
          {!loading && results.length === 0 && (
            <div className="space-y-4">
              <EmptyState
                title={t("noSearchResults")}
                body={t("searchEmptyHint")}
              />

              {didYouMean.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="w-full text-[0.65rem] uppercase tracking-[0.16em] text-[var(--text-muted)]">
                    {t("didYouMean")}
                  </span>
                  {didYouMean.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => setQuery(term)}
                      className="chip chip-sm is-selected"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              )}

              {nearest.length > 0 && (
                <div className="space-y-3">
                  <p className="text-sm text-[var(--text-muted)]">
                    {t("nearestVerses")}
                  </p>
                  <div className="grid gap-3">
                    {nearest.map((sloka) => (
                      <SlokaCard key={sloka.id} sloka={sloka} />
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {SEARCH_SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setQuery(s)}
                    className="chip chip-sm"
                  >
                    {s}
                  </button>
                ))}
                <Link
                  href="#chapters"
                  className="chip chip-sm text-[var(--brass-soft)]"
                >
                  {t("browseChapters")}
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
