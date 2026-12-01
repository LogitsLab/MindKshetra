"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/Icon";
import { useLanguage } from "@/components/LanguageProvider";
import type { DictKey } from "@/lib/i18n/dictionary";
import { SIGN_LABELS, nakshatraLabel } from "@/lib/astrology/signs";
import type {
  ChartPayload,
  FusedClaim,
  SignId,
} from "@/lib/astrology/types";

/**
 * "What this chart can show" — the birth-time group on the chart overview —
 * and "What the chart agrees on" with its Why sheet. Both read only what the
 * engine computed (chart.timeCertainty, chart.claims); nothing is guessed here.
 */

function fill(text: string, vars: Record<string, string | number>): string {
  return Object.entries(vars).reduce(
    (out, [k, v]) => out.split(`{${k}}`).join(String(v)),
    text
  );
}

export function TimeCertaintyPanel({
  chart,
  onAddTime,
}: {
  chart: ChartPayload;
  /** Opens the birth details; shown as the screen's one brass button. */
  onAddTime?: () => void;
}) {
  const { t, lang } = useLanguage();
  const tc = chart.timeCertainty;
  if (!tc) return null;

  if (tc.precision === "exact") {
    const kpEdge = tc.facts["kp.cusp.7"]?.borderline;
    const d9Edge = tc.facts["d9.lagna"]?.borderline;
    if (!kpEdge && !d9Edge) return null;
    return (
      <div className="banner !items-start">
        <Icon name="info" size={18} />
        <div className="space-y-1 text-[14px] leading-5">
          {kpEdge ? <p>{t("astroTcBorderlineKp")}</p> : null}
          {d9Edge ? <p>{t("astroTcBorderlineD9")}</p> : null}
        </div>
      </div>
    );
  }

  const fixed = (k: string) => tc.facts[k]?.status === "fixed";
  const moonSign = chart.overview.moonSign as SignId;
  const nak = tc.facts["moon.nakshatra"];
  const nakMove =
    nak?.status === "varies" && nak.transitions && nak.transitions.length === 1
      ? nak.transitions[0]
      : null;
  const months =
    tc.dashaDateSpreadDays != null
      ? Math.max(1, Math.round(tc.dashaDateSpreadDays / 30.44))
      : null;

  const known: string[] = [t("astroTcKnownSigns")];
  if (fixed("moon.sign")) {
    known.push(fill(t("astroTcKnownMoon"), { sign: SIGN_LABELS[moonSign]?.[lang] ?? moonSign }));
  }
  if (fixed("dasha.lords") && fixed("dasha.dates")) known.push(t("astroTcKnownDasha"));

  const locked: string[] = [];
  if (!fixed("lagna")) locked.push(t("astroTcLockLagna"));
  if (!fixed("d9.lagna")) locked.push(t("astroTcLockD9"));
  locked.push(t("astroTcLockKp"));
  if (!fixed("moon.sign")) locked.push(t("astroTcLockMoon"));
  if (!fixed("dasha.lords")) locked.push(t("astroTcLockDasha"));
  else if (!fixed("dasha.dates") && months != null) {
    locked.push(fill(t("astroTcDashaRange"), { months }));
  }

  return (
    <section className="space-y-3" aria-labelledby="tc-title">
      <h2 id="tc-title" className="t-section">
        {t("astroTcTitle")}
      </h2>
      {tc.precision === "approx" ? (
        <p className="t-caption">
          {fill(t("astroTcWindow"), {
            start: tc.window.startLocal,
            end: tc.window.endLocal,
          })}
        </p>
      ) : null}
      <div className="list-group">
        {known.map((line) => (
          <div key={line} className="row">
            <span className="icon-tile">
              <Icon name="check" size={18} />
            </span>
            <span className="t-body2 min-w-0 flex-1">{line}</span>
          </div>
        ))}
        {locked.map((line) => (
          <div key={line} className="row">
            <span className="icon-tile">
              <Icon name="lock" size={18} />
            </span>
            <span className="t-body2 min-w-0 flex-1 text-[var(--text-soft)]">{line}</span>
          </div>
        ))}
      </div>
      {nakMove ? (
        <p className="t-body2 text-[var(--text-soft)]">
          {fill(t("astroTcMoonMove"), {
            a: nakshatraLabel(nakMove.from, lang),
            b: nakshatraLabel(nakMove.to, lang),
            time: nakMove.atLocal,
          })}
        </p>
      ) : null}
      {onAddTime ? (
        <button type="button" className="btn btn-primary" onClick={onAddTime}>
          {t("astroTcAddTime")}
        </button>
      ) : null}
    </section>
  );
}

export function AgreementsList({
  claims,
  domain,
}: {
  claims: FusedClaim[] | undefined;
  domain: string;
}) {
  const { t, lang } = useLanguage();
  const [open, setOpen] = useState<FusedClaim | null>(null);
  const all = (claims ?? []).filter((c) => c.domain === domain);
  if (all.length === 0) return null;
  const shown = all.filter((c) => c.label !== "hidden").slice(0, 3);
  // When nothing reaches agreement, the Why sheet of the strongest claim
  // still tells people what is locked and why.
  const lockedOnly = shown.length === 0 ? all.find((c) => c.locked.length > 0) : null;

  return (
    <section className="space-y-3">
      <h3 className="t-head">{t("astroAgreeTitle")}</h3>
      {shown.length === 0 ? (
        <div className="list-group">
          <div className="row">
            <span className="icon-tile">
              <Icon name="info" size={18} />
            </span>
            <span className="t-body2 min-w-0 flex-1 text-[var(--text-soft)]">
              {t("astroAgreeNone")}
            </span>
            {lockedOnly ? (
              <button type="button" className="btn-text" onClick={() => setOpen(lockedOnly)}>
                {t("astroAgreeWhy")}
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="list-group">
          {shown.map((c) => (
            <button
              key={c.claimId}
              type="button"
              className="row w-full text-left"
              onClick={() => setOpen(c)}
              aria-haspopup="dialog"
            >
              <span className="min-w-0 flex-1">
                <span className="t-body block">{c.title[lang]}</span>
                <span className="t-caption block">
                  {t(`astroAgree_${c.label}` as DictKey)}
                  {c.activeNow ? ` · ${t("astroAgreeActive")}` : ""}
                </span>
              </span>
              <span className="t-label text-[var(--brass-soft)]">{t("astroAgreeWhy")}</span>
            </button>
          ))}
        </div>
      )}
      {open ? <ClaimWhySheet claim={open} onClose={() => setOpen(null)} /> : null}
    </section>
  );
}

export function ClaimWhySheet({
  claim,
  onClose,
}: {
  claim: FusedClaim;
  onClose: () => void;
}) {
  const { t, lang } = useLanguage();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Portal to <body>: the chart sections animate (a new stacking context), so
  // an in-place sheet would sit under the tab bar and the Ask Madhav badge.
  // Above both, the scrim covers them, as the design asks for sheets.
  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="why-title"
    >
      <button
        type="button"
        className="absolute inset-0 bg-[var(--scrim)]"
        aria-label={t("astroSheetClose")}
        onClick={onClose}
      />
      <div className="relative max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-[28px] bg-[var(--field)] px-5 pb-8 pt-3 sm:rounded-[28px]">
        <div className="mx-auto mb-4 h-[5px] w-10 rounded-full bg-[var(--line)] sm:hidden" aria-hidden />
        <div className="flex items-start gap-3">
          <h2 id="why-title" className="t-title min-w-0 flex-1">
            {claim.title[lang]}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 flex-none items-center justify-center"
            aria-label={t("astroSheetClose")}
          >
            <Icon name="close" size={20} />
          </button>
        </div>
        {claim.label !== "hidden" ? (
          <p className="t-caption mt-1">
            {t(`astroAgree_${claim.label}` as DictKey)}
            {claim.activeNow ? ` · ${t("astroAgreeActive")}` : ""}
          </p>
        ) : null}

        {claim.supports.length ? (
          <EvidenceGroup title={t("astroAgreeSupports")} items={claim.supports} lang={lang} sensitiveLabel={t("astroAgreeSensitive")} />
        ) : null}
        {claim.opposes.length ? (
          <EvidenceGroup title={t("astroAgreeOpposes")} items={claim.opposes} lang={lang} sensitiveLabel={t("astroAgreeSensitive")} />
        ) : null}
        {claim.locked.length ? (
          <div className="mt-6">
            <h3 className="t-label">{t("astroAgreeLocked")}</h3>
            <div className="list-group mt-2">
              {claim.locked.map((l) => (
                <div key={l.ruleId} className="row">
                  <span className="icon-tile">
                    <Icon name="lock" size={18} />
                  </span>
                  <span className="t-body2 min-w-0 flex-1">
                    {l.method[lang]} ·{" "}
                    {l.needs === "needs_exact_time" ? t("astroAgreeNeedsExact") : t("astroAgreeNeedsTime")}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}
        <p className="t-caption mt-6">{t("astroAgreeFooter")}</p>
      </div>
    </div>,
    document.body
  );
}

function EvidenceGroup({
  title,
  items,
  lang,
  sensitiveLabel,
}: {
  title: string;
  items: FusedClaim["supports"];
  lang: "en" | "hi";
  sensitiveLabel: string;
}) {
  return (
    <div className="mt-6">
      <h3 className="t-label">{title}</h3>
      <div className="list-group mt-2">
        {items.map((e) => (
          <div key={e.ruleId} className="row !items-start">
            <span className="min-w-0 flex-1">
              <span className="t-caption block">
                {e.method[lang]}
                {e.sensitive ? ` · ${sensitiveLabel}` : ""}
              </span>
              <span className="t-body2 block">{e.explain[lang]}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
