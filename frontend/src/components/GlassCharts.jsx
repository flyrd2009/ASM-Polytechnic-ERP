import { useState, useId } from "react";

function niceMax(val) {
  const safe = Math.max(10, Number(val) || 0);
  const mag = Math.pow(10, Math.floor(Math.log10(safe)));
  const norm = safe / mag;
  let step = 10;
  if (norm <= 1.2) step = 1.2;
  else if (norm <= 2) step = 2;
  else if (norm <= 4) step = 4;
  else if (norm <= 5) step = 5;
  else if (norm <= 8) step = 8;
  return Math.ceil(step * mag);
}

function defaultTickFormat(v, isCurrency = false) {
  const num = Number(v) || 0;
  if (isCurrency) {
    if (num >= 100000) return "\u20B9" + (num / 100000).toFixed(1) + "L";
    if (num >= 1000) return "\u20B9" + (num / 1000).toFixed(0) + "k";
    return "\u20B9" + num.toFixed(0);
  }
  if (num >= 1000) return (num / 1000).toFixed(1) + "k";
  return String(Math.round(num));
}

// Smooth Catmull-Rom to cubic Bezier with vertical clamping so curves never dip below baseline
function buildSmoothPath(points, minY, maxY) {
  if (!points.length) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  const clampY = (y) => Math.max(minY, Math.min(maxY, y));
  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? i : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = clampY(p1.y + (p2.y - p0.y) / 6);
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = clampY(p2.y - (p3.y - p1.y) / 6);

    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

export function GlassAreaChart({
  labels = [],
  series = [],
  isCurrency = false,
  height = 220,
}) {
  const uid = useId().replace(/:/g, "");
  const [hoverIdx, setHoverIdx] = useState(null);

  const W = 620;
  const H = 220;
  const padL = isCurrency ? 56 : 40;
  const padR = 16;
  const padT = 16;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const allVals = series.flatMap((s) => s.data || []);
  const maxVal = niceMax(Math.max(...allVals, 1));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(maxVal * t));

  const xAt = (i) => {
    if (labels.length <= 1) return padL + plotW / 2;
    return padL + (i / (labels.length - 1)) * plotW;
  };
  const yAt = (v) => padT + plotH - (Math.max(0, Number(v) || 0) / maxVal) * plotH;

  const plotted = series.map((s) => {
    const pts = labels.map((_, i) => ({ x: xAt(i), y: yAt(s.data?.[i] || 0), val: Number(s.data?.[i] || 0) }));
    const linePath = buildSmoothPath(pts, padT, padT + plotH);
    const areaPath = pts.length
      ? `${linePath} L ${pts[pts.length - 1].x.toFixed(2)} ${(padT + plotH).toFixed(2)} L ${pts[0].x.toFixed(2)} ${(padT + plotH).toFixed(2)} Z`
      : "";
    return { ...s, pts, linePath, areaPath };
  });

  function handleMove(e) {
    if (!labels.length) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * W;
    let nearest = 0;
    let bestDist = Infinity;
    for (let i = 0; i < labels.length; i++) {
      const dist = Math.abs(xAt(i) - relX);
      if (dist < bestDist) {
        bestDist = dist;
        nearest = i;
      }
    }
    setHoverIdx(nearest);
  }

  return (
    <div className="relative w-full" style={{ minHeight: height }}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto block select-none"
        onMouseMove={handleMove}
        onMouseLeave={() => setHoverIdx(null)}
        role="img"
      >
        <defs>
          {plotted.map((s, idx) => (
            <linearGradient key={idx} id={`areaGrad-${uid}-${idx}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity="0.48" />
              <stop offset="85%" stopColor={s.color} stopOpacity="0.06" />
              <stop offset="100%" stopColor={s.color} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>

        {/* Soft Y-axis gridlines & ticks */}
        {ticks.map((tick, idx) => {
          const y = yAt(tick);
          return (
            <g key={idx}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="var(--text-muted)" strokeOpacity="0.12" strokeDasharray="3 4" />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10.5" fill="var(--text-muted)">
                {defaultTickFormat(tick, isCurrency)}
              </text>
            </g>
          );
        })}

        {/* Area fills */}
        {plotted.map((s, idx) => (
          <path key={`a-${idx}`} d={s.areaPath} fill={`url(#areaGrad-${uid}-${idx})`} />
        ))}

        {/* Smooth strokes */}
        {plotted.map((s, idx) => (
          <path
            key={`l-${idx}`}
            d={s.linePath}
            fill="none"
            stroke={s.color}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}

        {/* X labels */}
        {labels.map((lbl, i) => (
          <text
            key={i}
            x={xAt(i)}
            y={H - 8}
            textAnchor="middle"
            fontSize="10.5"
            fill={hoverIdx === i ? "var(--text-primary)" : "var(--text-muted)"}
            fontWeight={hoverIdx === i ? "600" : "400"}
          >
            {lbl}
          </text>
        ))}

        {/* Hover guide + active glowing nodes */}
        {hoverIdx !== null && labels[hoverIdx] !== undefined && (
          <g>
            <line
              x1={xAt(hoverIdx)}
              y1={padT}
              x2={xAt(hoverIdx)}
              y2={padT + plotH}
              stroke="var(--glass-primary)"
              strokeOpacity="0.45"
              strokeWidth="1.2"
              strokeDasharray="3 3"
            />
            {plotted.map((s, idx) => {
              const p = s.pts[hoverIdx];
              if (!p) return null;
              return (
                <g key={idx}>
                  <circle cx={p.x} cy={p.y} r="7" fill={s.color} opacity="0.28" />
                  <circle cx={p.x} cy={p.y} r="3.8" fill={s.color} stroke="#ffffff" strokeWidth="1.5" />
                </g>
              );
            })}
          </g>
        )}
      </svg>

      {hoverIdx !== null && labels[hoverIdx] !== undefined && (
        <div
          className="glass-chart-tooltip"
          style={{
            top: 8,
            left: hoverIdx > labels.length * 0.55 ? undefined : `${Math.min(72, (xAt(hoverIdx) / W) * 100 + 2)}%`,
            right: hoverIdx > labels.length * 0.55 ? `${Math.min(72, ((W - xAt(hoverIdx)) / W) * 100 + 2)}%` : undefined,
          }}
        >
          <div className="font-bold mb-1">{labels[hoverIdx]}</div>
          {plotted.map((s, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full" style={{ background: s.color }} />
              <span style={{ color: "var(--text-secondary)" }}>{s.name}:</span>
              <span className="font-semibold">
                {isCurrency ? "\u20B9" + Number(s.pts[hoverIdx]?.val || 0).toLocaleString("en-IN") : s.pts[hoverIdx]?.val || 0}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function GlassBarChart({
  labels = [],
  values = [],
  isCurrency = false,
  height = 220,
  unitLabel = "Value",
}) {
  const uid = useId().replace(/:/g, "");
  const [hoverIdx, setHoverIdx] = useState(null);

  const W = 620;
  const H = 220;
  const padL = isCurrency ? 56 : 40;
  const padR = 14;
  const padT = 16;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxVal = niceMax(Math.max(...values, 1));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(maxVal * t));
  const count = Math.max(1, labels.length);
  const slotW = plotW / count;
  const barW = Math.min(34, Math.max(14, slotW * 0.52));
  const yAt = (v) => padT + plotH - (Math.max(0, Number(v) || 0) / maxVal) * plotH;

  return (
    <div className="relative w-full" style={{ minHeight: height }}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block select-none" role="img">
        <defs>
          <linearGradient id={`barGrad-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--glass-secondary, #8bc6ff)" stopOpacity="0.95" />
            <stop offset="52%" stopColor="var(--glass-tertiary, #f7b8d0)" stopOpacity="0.72" />
            <stop offset="100%" stopColor="var(--glass-primary, #ff9f7a)" stopOpacity="0.88" />
          </linearGradient>
        </defs>

        {ticks.map((tick, idx) => {
          const y = yAt(tick);
          return (
            <g key={idx}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="var(--text-muted)" strokeOpacity="0.12" strokeDasharray="3 4" />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10.5" fill="var(--text-muted)">
                {defaultTickFormat(tick, isCurrency)}
              </text>
            </g>
          );
        })}

        {labels.map((lbl, i) => {
          const val = Math.max(0, Number(values[i]) || 0);
          const barH = Math.max(val > 0 ? 6 : 2, (val / maxVal) * plotH);
          const x = padL + i * slotW + (slotW - barW) / 2;
          const y = padT + plotH - barH;
          const isHovered = hoverIdx === i;

          return (
            <g
              key={i}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              style={{ cursor: "pointer" }}
            >
              <rect
                x={x - 6}
                y={padT}
                width={barW + 12}
                height={plotH}
                fill="transparent"
              />
              <rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx="8"
                fill={`url(#barGrad-${uid})`}
                opacity={hoverIdx === null || isHovered ? (val > 0 ? 0.96 : 0.25) : 0.52}
                style={{
                  filter: isHovered ? "drop-shadow(0 6px 14px rgba(var(--glass-secondary-rgb), 0.45))" : "none",
                  transition: "opacity 0.18s ease, filter 0.18s ease",
                }}
              />
              <text
                x={x + barW / 2}
                y={H - 8}
                textAnchor="middle"
                fontSize="10.5"
                fill={isHovered ? "var(--text-primary)" : "var(--text-muted)"}
                fontWeight={isHovered ? "600" : "400"}
              >
                {lbl}
              </text>
            </g>
          );
        })}
      </svg>

      {hoverIdx !== null && labels[hoverIdx] !== undefined && (
        <div
          className="glass-chart-tooltip"
          style={{
            top: 8,
            left: hoverIdx > count * 0.55 ? undefined : `${Math.min(72, ((padL + hoverIdx * slotW) / W) * 100 + 4)}%`,
            right: hoverIdx > count * 0.55 ? `${Math.min(72, ((W - (padL + hoverIdx * slotW)) / W) * 100 + 2)}%` : undefined,
          }}
        >
          <div className="font-bold">{labels[hoverIdx]}</div>
          <div className="mt-0.5 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ background: "var(--glass-secondary)" }} />
            <span style={{ color: "var(--text-secondary)" }}>{unitLabel}:</span>
            <span className="font-semibold">
              {isCurrency ? "\u20B9" + Number(values[hoverIdx] || 0).toLocaleString("en-IN") : values[hoverIdx] || 0}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export function GlassDonutChart({
  segments = [],
  centerLabel = "Total",
  size = 148,
}) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const total = segments.reduce((acc, s) => acc + Math.max(0, Number(s.value) || 0), 0);
  const r = 46;
  const stroke = 21;
  const circ = 2 * Math.PI * r;
  let cumulative = 0;

  const activeSeg = hoverIdx !== null ? segments[hoverIdx] : null;

  return (
    <div className="flex flex-wrap items-center justify-center sm:justify-between gap-4">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
          <circle
            cx="60"
            cy="60"
            r={r}
            fill="none"
            stroke="var(--text-muted)"
            strokeOpacity="0.12"
            strokeWidth={stroke}
          />
          {total > 0 &&
            segments.map((seg, idx) => {
              const val = Math.max(0, Number(seg.value) || 0);
              if (val === 0) return null;
              const frac = val / total;
              const segLen = Math.max(0, frac * circ - 2);
              const offset = -cumulative * circ;
              cumulative += frac;
              const isDim = hoverIdx !== null && hoverIdx !== idx;
              return (
                <circle
                  key={idx}
                  cx="60"
                  cy="60"
                  r={r}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={hoverIdx === idx ? stroke + 3 : stroke}
                  strokeDasharray={`${segLen} ${circ}`}
                  strokeDashoffset={offset}
                  opacity={isDim ? 0.42 : 0.92}
                  style={{ transition: "all 0.2s ease", cursor: "pointer" }}
                  onMouseEnter={() => setHoverIdx(idx)}
                  onMouseLeave={() => setHoverIdx(null)}
                />
              );
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-2">
          <div className="text-lg font-bold leading-tight tabular-nums" style={{ color: "var(--text-primary)" }}>
            {activeSeg ? activeSeg.value : total}
          </div>
          <div className="text-[10px] font-medium truncate max-w-[74px]" style={{ color: "var(--text-muted)" }}>
            {activeSeg ? activeSeg.label : centerLabel}
          </div>
        </div>
      </div>

      <div className="flex-1 min-w-[120px] space-y-2">
        {segments.map((seg, idx) => {
          const pct = total > 0 ? Math.round((Math.max(0, Number(seg.value) || 0) / total) * 100) : 0;
          return (
            <div
              key={idx}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              className="flex items-center justify-between gap-2 text-xs cursor-pointer rounded-lg px-1.5 py-0.5 transition-colors"
              style={{
                background: hoverIdx === idx ? "rgba(var(--glass-primary-rgb), 0.10)" : "transparent",
              }}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: seg.color }} />
                <span className="truncate" style={{ color: "var(--text-secondary)" }}>{seg.label}</span>
              </span>
              <span className="font-semibold tabular-nums" style={{ color: "var(--text-primary)" }}>
                {seg.value} <span className="text-[10px] font-normal" style={{ color: "var(--text-muted)" }}>({pct}%)</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}