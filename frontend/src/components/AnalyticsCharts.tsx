import React, { useMemo } from "react";
import { LeadRecord } from "../lib/types";

/**
 * Diagonal-hatched SVG trend chart echoing the coastal slate-mist reference.
 * Driven strictly by real LeadRecord dates/scores from the API (zero mock numbers).
 */
export function HatchedLeadChart({
  leads,
  calloutLabel,
  calloutSub,
}: {
  leads: LeadRecord[];
  calloutLabel: string;
  calloutSub: string;
}) {
  const series = useMemo(() => {
    const sorted = leads
      .slice()
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

    if (sorted.length === 0) return [];

    // Plot lead scores in arrival order so even single-day demo seeds show a real curve
    return sorted.slice(-12).map((lead, idx) => ({
      id: lead.id,
      value: lead.score,
      label: lead.name.split(" ")[0] || `#${idx + 1}`,
      date: new Date(lead.createdAt).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      }),
    }));
  }, [leads]);

  const W = 560;
  const H = 200;
  const PAD_X = 28;
  const PAD_TOP = 24;
  const PAD_BOT = 34;
  const plotW = W - PAD_X * 2;
  const plotH = H - PAD_TOP - PAD_BOT;

  const points = series.map((d, i) => {
    const x =
      series.length === 1
        ? PAD_X + plotW / 2
        : PAD_X + (i / (series.length - 1)) * plotW;
    const y = PAD_TOP + plotH - (Math.max(0, Math.min(100, d.value)) / 100) * plotH;
    return { ...d, x, y };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(PAD_TOP + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(PAD_TOP + plotH).toFixed(1)} Z`
      : "";

  const ticks = [0, 50, 100];

  return (
    <div className="relative w-full">
      {points.length === 0 ? (
        <div
          className="flex h-48 items-center justify-center rounded-[var(--radius-md)] text-xs"
          style={{
            backgroundColor: "var(--surface-subtle)",
            color: "var(--ink-muted)",
          }}
        >
          No leads yet to plot
        </div>
      ) : (
        <>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="block h-auto w-full"
            role="img"
            aria-label="Lead score curve across recent records"
          >
            <defs>
              <pattern
                id="slateHatch"
                width="7"
                height="7"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="7"
                  stroke="var(--chart-hatch)"
                  strokeWidth="2"
                />
              </pattern>
            </defs>

            {ticks.map((t) => {
              const y = PAD_TOP + plotH - (t / 100) * plotH;
              return (
                <g key={t}>
                  <line
                    x1={PAD_X}
                    x2={W - PAD_X}
                    y1={y}
                    y2={y}
                    stroke="var(--chart-grid)"
                    strokeDasharray="3 4"
                  />
                  <text
                    x={W - PAD_X + 6}
                    y={y + 4}
                    fontSize="10"
                    fill="var(--ink-muted)"
                    fontFamily="var(--font-sans)"
                  >
                    {t}
                  </text>
                </g>
              );
            })}

            {areaPath && <path d={areaPath} fill="url(#slateHatch)" />}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke="var(--chart-stroke)"
                strokeWidth="1.5"
                strokeOpacity="0.6"
              />
            )}

            {points.map((p) => (
              <g key={p.id}>
                <circle cx={p.x} cy={p.y} r="3.2" fill="var(--ink)" />
                <text
                  x={p.x}
                  y={H - 10}
                  textAnchor="middle"
                  fontSize="10"
                  fill="var(--ink-muted)"
                  fontFamily="var(--font-sans)"
                >
                  {p.label}
                </text>
              </g>
            ))}
          </svg>

          {/* Subtle frosted callout chip matching reference */}
          <div
            className="glass-tile pointer-events-none hidden px-4 py-2.5 sm:block"
            style={{
              position: "absolute",
              top: "26px",
              right: "52px",
            }}
          >
            <div
              className="tabular-nums text-sm font-semibold"
              style={{ color: "var(--ink)" }}
            >
              {calloutLabel}
            </div>
            <div className="text-xs" style={{ color: "var(--ink-muted)" }}>
              {calloutSub}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Semicircle arc gauge echoing the reference's Session Duration ring.
 * Displays the real average score (0-100) across current filtered leads.
 */
export function ScoreArcGauge({
  averageScore,
  leadCount,
}: {
  averageScore: number;
  leadCount: number;
}) {
  const clamped = Math.max(0, Math.min(100, averageScore));
  const R = 78;
  const CX = 110;
  const CY = 104;
  const circumference = Math.PI * R;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const tierLabel =
    leadCount === 0
      ? "No data"
      : clamped >= 70
      ? "Qualified avg"
      : clamped >= 40
      ? "Follow-up avg"
      : "New avg";

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-full max-w-[230px]">
        <svg
          viewBox="0 0 220 120"
          className="block w-full"
          role="img"
          aria-label={`Average lead score ${clamped} out of 100`}
        >
          <path
            d={`M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY}`}
            fill="none"
            stroke="var(--chart-grid)"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path
            d={`M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY}`}
            fill="none"
            stroke="var(--ink)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>

        <div
          className="flex flex-col items-center"
          style={{
            position: "absolute",
            insetInline: 0,
            bottom: "10px",
          }}
        >
          <span
            className="mb-1 rounded-full px-2.5 py-0.5 text-xs font-medium"
            style={{
              backgroundColor: "var(--accent)",
              color: "var(--ink-inverse)",
            }}
          >
            {tierLabel}
          </span>
          <span className="display-figure text-4xl">
            {leadCount === 0 ? "0" : clamped.toFixed(1)}
          </span>
          <span className="mt-0.5 text-xs" style={{ color: "var(--ink-muted)" }}>
            out of 100 across {leadCount} lead{leadCount === 1 ? "" : "s"}
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * Thin rounded vertical bars echoing the reference's Page Views chart.
 * Uses real leadsBySource / leadsByCampaign counts.
 */
export function VerticalBarChart({
  items,
  highlightNote,
}: {
  items: Array<{ label: string; count: number }>;
  highlightNote?: string;
}) {
  const max = Math.max(...items.map((i) => i.count), 1);

  if (items.length === 0) {
    return (
      <div
        className="flex h-36 items-center justify-center rounded-[var(--radius-md)] text-xs"
        style={{
          backgroundColor: "var(--surface-subtle)",
          color: "var(--ink-muted)",
        }}
      >
        No source counts yet
      </div>
    );
  }

  return (
    <div className="relative pt-2">
      {highlightNote && (
        <div
          className="glass-tile mb-3 inline-block px-3.5 py-1.5 text-xs font-medium sm:mb-0"
          style={{ color: "var(--ink)" }}
        >
          {highlightNote}
        </div>
      )}

      <div className="mt-4 flex h-36 items-end justify-around gap-4 px-2">
        {items.map((item, idx) => {
          const pct = Math.max((item.count / max) * 100, 10);
          return (
            <div
              key={item.label}
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
            >
              <span
                className="tabular-nums text-xs font-medium"
                style={{ color: "var(--ink-secondary)" }}
              >
                {item.count}
              </span>
              <div
                className="flex w-full max-w-[28px] flex-1 items-end overflow-hidden rounded-full"
                style={{ backgroundColor: "var(--chart-grid)" }}
              >
                <div
                  className="bar-fill w-full rounded-full"
                  style={{
                    transformOrigin: "bottom center",
                    transform: `scaleY(${pct / 100})`,
                    backgroundColor:
                      idx === 0 ? "var(--chart-bar)" : "var(--chart-bar-muted)",
                  }}
                />
              </div>
              <span
                className="w-full truncate text-center text-xs"
                style={{ color: "var(--ink-muted)" }}
                title={item.label}
              >
                {item.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
