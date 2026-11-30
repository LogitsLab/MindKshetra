/** The day's sun line and the moon phase glyph (design v3, Today). */

export function SunArc({
  sunriseIso,
  sunsetIso,
  riseLabel,
  setLabel,
  width = 350,
}: {
  sunriseIso: string | null;
  sunsetIso: string | null;
  riseLabel: string | null;
  setLabel: string | null;
  width?: number;
}) {
  const now = Date.now();
  const rise = sunriseIso ? Date.parse(sunriseIso) : NaN;
  const set = sunsetIso ? Date.parse(sunsetIso) : NaN;
  let t = 0.5;
  if (Number.isFinite(rise) && Number.isFinite(set) && set > rise) t = (now - rise) / (set - rise);
  const up = t >= 0 && t <= 1;
  const tt = Math.min(1, Math.max(0, t));
  const x0 = 52;
  const x1 = 298;
  const mid = 175;
  const bx = (1 - tt) * (1 - tt) * x0 + 2 * (1 - tt) * tt * mid + tt * tt * x1;
  const by = (1 - tt) * (1 - tt) * 30 + 2 * (1 - tt) * tt * -6 + tt * tt * 30;
  return (
    <div className="relative h-[38px]" style={{ width: "100%", maxWidth: width }}>
      <svg width="100%" height="38" viewBox="0 0 350 38" fill="none" aria-hidden="true" preserveAspectRatio="none" className="block">
        <path d="M52 30 Q175 -6 298 30" stroke="rgba(246,243,236,0.28)" strokeWidth="1.2" strokeDasharray="2 5" />
        <path d="M0 30 H350" stroke="rgba(246,243,236,0.18)" strokeWidth="1" />
        {up ? (
          <>
            <circle cx={bx} cy={by} r="9" fill="rgba(233,205,106,0.25)" />
            <circle cx={bx} cy={by} r="4" fill="#e9cd6a" />
          </>
        ) : null}
      </svg>
      <span className="absolute bottom-[10px] left-0 text-[13px] leading-[18px] text-[var(--on-media-muted)]">{riseLabel ?? "—"}</span>
      <span className="absolute bottom-[10px] right-0 text-[13px] leading-[18px] text-[var(--on-media-muted)]">{setLabel ?? "—"}</span>
    </div>
  );
}

export function MoonPhase({
  tithiIndex,
  size = 22,
  stroke = "rgba(246,243,236,0.82)",
  fill = "#f6f3ec",
}: {
  tithiIndex?: number | null;
  size?: number;
  stroke?: string;
  fill?: string;
}) {
  const t = tithiIndex && tithiIndex >= 1 && tithiIndex <= 30 ? tithiIndex : 15;
  const waxing = t <= 15;
  const f = waxing ? t / 15 : (30 - t) / 15;
  const rx = Math.max(0.01, 8 * Math.abs(1 - 2 * f)).toFixed(2);
  const d = waxing
    ? `M12 4a8 8 0 0 1 0 16a${rx} 8 0 0 ${f < 0.5 ? 0 : 1} 0 -16z`
    : `M12 4a8 8 0 0 0 0 16a${rx} 8 0 0 ${f < 0.5 ? 1 : 0} 0 -16z`;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flex: "none" }}>
      <circle cx="12" cy="12" r="8" fill="none" stroke={stroke} strokeWidth="1.2" />
      {f > 0.02 ? <path d={d} fill={fill} opacity="0.92" /> : null}
    </svg>
  );
}
