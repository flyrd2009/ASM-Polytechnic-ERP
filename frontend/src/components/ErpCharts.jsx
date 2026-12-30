import React from "react";

export function ErpBarChart({
  items = [],
  maxValue = null,
  height = 150,
  horizontal = false,
  ariaLabel = "Bar chart",
}) {
  const safe = Array.isArray(items) ? items : [];
  const computedMax =
    maxValue ??
    Math.max(
      1,
      ...safe.flatMap((it) =>
        Array.isArray(it.series) ? it.series.map((s) => Number(s.value) || 0) : [Number(it.value) || 0]
      )
    );

  if (horizontal) {
    return (
      <div className="space-y-2.5" role="img" aria-label={ariaLabel}>
        {safe.map((it) => {
          const val = Number(it.value) || 0;
          const pct = Math.max(0, Math.min(100, (val / computedMax) * 100));
          return (
            <div key={it.label} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="truncate pr-2" style={{ color: "var(--text-primary)" }}>{it.label}</span>
                <span className="font-semibold shrink-0" style={{ color: "var(--text-secondary)" }}>
                  {it.displayValue ?? val}
                </span>
              </div>
              <div
                className="w-full h-2.5 rounded-full overflow-hidden"
                style={{ backgroundColor: "rgba(148,163,184,0.18)" }}
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${pct}%`, backgroundColor: it.color || "var(--success-text)" }}
                />
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="w-full" role="img" aria-label={ariaLabel}>
      <div className="flex items-end gap-3" style={{ height }}>
        {safe.map((it) => {
          const series = Array.isArray(it.series)
            ? it.series
            : [{ label: it.label, value: Number(it.value) || 0, color: it.color || "var(--success-text)" }];
          return (
            <div key={it.label} className="flex-1 min-w-0 h-full flex flex-col justify-end items-center gap-1.5">
              <div className="w-full h-full flex items-end justify-center gap-1">
                {series.map((s, idx) => {
                  const pct = Math.max(0, Math.min(100, ((Number(s.value) || 0) / computedMax) * 100));
                  return (
                    <div
                      key={`${it.label}-${idx}`}
                      title={`${s.label || it.label}: ${s.value}`}
                      className="flex-1 max-w-[26px] rounded-t-md transition-all duration-300"
                      style={{
                        height: `${Math.max(pct, (Number(s.value) || 0) > 0 ? 6 : 0)}%`,
                        backgroundColor: s.color || "var(--success-text)",
                      }}
                    />
                  );
                })}
              </div>
              <span className="text-[10px] truncate w-full text-center" style={{ color: "var(--text-muted)" }}>
                {it.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ErpTrendChart({
  points = [],
  height = 140,
  threshold = null,
  strokeColor = "var(--success-text)",
  ariaLabel = "Trend chart",
}) {
  const safe = Array.isArray(points) ? points : [];
  if (!safe.length) {
    return <p className="text-xs py-6 text-center" style={{ color: "var(--text-muted)" }}>No trend data.</p>;
  }

  const w = 420;
  const h = height;
  const padX = 24;
  const padY = 18;
  const vals = safe.map((p) => Number(p.value) || 0);
  const maxV = Math.max(1, threshold ?? 0, ...vals);
  const minV = 0;

  const coords = safe.map((p, i) => {
    const x = safe.length === 1 ? w / 2 : padX + (i / (safe.length - 1)) * (w - padX * 2);
    const y = h - padY - (((Number(p.value) || 0) - minV) / (maxV - minV || 1)) * (h - padY * 2);
    return { x, y, label: p.label, value: Number(p.value) || 0 };
  });

  const linePts = coords.map((c) => `${c.x},${c.y}`).join(" ");
  const areaPts = `${coords[0].x},${h - padY} ${linePts} ${coords[coords.length - 1].x},${h - padY}`;
  const threshY =
    threshold !== null
      ? h - padY - ((Number(threshold) - minV) / (maxV - minV || 1)) * (h - padY * 2)
      : null;

  return (
    <div className="w-full" role="img" aria-label={ariaLabel}>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full" style={{ height }}>
        {threshY !== null && (
          <line
            x1={padX}
            x2={w - padX}
            y1={threshY}
            y2={threshY}
            stroke="var(--warning-text)"
            strokeDasharray="4 4"
            strokeWidth="1.2"
          />
        )}
        <polygon points={areaPts} fill={strokeColor} opacity="0.14" />
        <polyline
          points={linePts}
          fill="none"
          stroke={strokeColor}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coords.map((c) => (
          <g key={c.label}>
            <circle cx={c.x} cy={c.y} r="3.5" fill={strokeColor} />
            <text
              x={c.x}
              y={h - 3}
              textAnchor="middle"
              fontSize="10"
              fill="var(--text-muted)"
            >
              {c.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function ErpHeatmapStrip({ cells = [], ariaLabel = "Attendance heatmap" }) {
  const safe = Array.isArray(cells) ? cells : [];
  const colorFor = (status) => {
    const k = String(status || "").toLowerCase();
    if (k === "present") return "var(--success-text)";
    if (k === "absent") return "var(--danger-text)";
    if (k === "leave") return "var(--warning-text)";
    if (k === "holiday") return "rgba(148,163,184,0.45)";
    return "rgba(148,163,184,0.16)";
  };

  return (
    <div className="flex flex-wrap gap-1.5" role="img" aria-label={ariaLabel}>
      {safe.map((cell, i) => (
        <div
          key={cell.date || i}
          title={`${cell.date || i}: ${cell.status || "none"}`}
          className="w-6 h-6 rounded-md flex items-center justify-center text-[10px] font-medium"
          style={{
            backgroundColor: colorFor(cell.status),
            color: cell.status ? "#ffffff" : "var(--text-muted)",
            border: "1px solid var(--glass-surface-border)",
          }}
        >
          {cell.day ?? i + 1}
        </div>
      ))}
    </div>
  );
}
