import { useEffect } from "react";
import { useGlassTheme } from "../context/GlassThemeContext";
import { Icon } from "./GlassIcons";

export default function ThemeCustomizer() {
  const {
    theme,
    presets,
    customizerOpen,
    setCustomizerOpen,
    updateTheme,
    applyPreset,
    toggleMode,
    toggleRail,
    resetTheme,
  } = useGlassTheme();

  useEffect(() => {
    if (!customizerOpen) return;
    function onKey(e) {
      if (e.key === "Escape") setCustomizerOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [customizerOpen, setCustomizerOpen]);

  if (!customizerOpen) return null;

  const colorFields = [
    { key: "primary", label: "Primary Accent" },
    { key: "secondary", label: "Secondary Blue" },
    { key: "tertiary", label: "Glow Blush" },
    { key: "accent", label: "Highlight Warm" },
    { key: "canvas", label: "Canvas Backdrop" },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      style={{ background: "rgba(15, 23, 42, 0.22)", backdropFilter: "blur(4px)" }}
      onClick={() => setCustomizerOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Theme Customizer"
    >
      <div
        className="glass-popover h-full w-full max-w-sm m-0 sm:m-3 sm:h-[calc(100%-24px)] p-5 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b" style={{ borderColor: "var(--glass-surface-border)" }}>
          <div className="flex items-center gap-2.5">
            <span
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{
                background: "linear-gradient(135deg, rgba(var(--glass-primary-rgb),0.28), rgba(var(--glass-secondary-rgb),0.28))",
                color: "var(--glass-primary)",
              }}
            >
              <Icon name="palette" size={18} />
            </span>
            <div>
              <h3 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>Theme Customizer</h3>
              <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>Live Glassmorphism Studio</p>
            </div>
          </div>
          <button type="button" onClick={() => setCustomizerOpen(false)} className="glass-icon-btn w-8 h-8" aria-label="Close">
            <Icon name="x" size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-4 space-y-5 pr-1">
          {/* Light / Dark Quick Switch */}
          <div className="flex items-center justify-between gap-2 p-3 rounded-2xl" style={{ background: "rgba(var(--glass-primary-rgb), 0.08)" }}>
            <div>
              <div className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>Appearance Mode</div>
              <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                {theme.mode === "dark" ? "Frosted Dark Glass" : "Warm Daylight Glass"}
              </div>
            </div>
            <button type="button" onClick={toggleMode} className="glass-qa-btn py-2 px-3 text-xs">
              <Icon name={theme.mode === "dark" ? "sun" : "moon"} size={15} />
              <span>{theme.mode === "dark" ? "Light" : "Dark"}</span>
            </button>
          </div>

          {/* Curated Presets */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider mb-2.5" style={{ color: "var(--text-muted)" }}>
              Theme Presets
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {presets.map((p) => {
                const active = theme.presetId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p.id)}
                    className="p-2.5 rounded-2xl text-left transition-all cursor-pointer"
                    style={{
                      background: active
                        ? "linear-gradient(135deg, rgba(var(--glass-primary-rgb),0.22), rgba(var(--glass-secondary-rgb),0.18))"
                        : "rgba(var(--glass-surface-rgb), 0.45)",
                      border: active
                        ? "1.5px solid var(--glass-primary)"
                        : "1px solid var(--glass-surface-border)",
                    }}
                  >
                    <div className="flex items-center gap-1.5 mb-2">
                      {[p.primary, p.secondary, p.tertiary, p.accent].map((c, idx) => (
                        <span key={idx} className="w-4 h-4 rounded-full border border-white/70" style={{ background: c }} />
                      ))}
                    </div>
                    <div className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>{p.name}</div>
                    <div className="text-[10px]" style={{ color: "var(--text-muted)" }}>{p.tagline}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Color Pickers */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider mb-2.5" style={{ color: "var(--text-muted)" }}>
              Custom Colors
            </div>
            <div className="space-y-2">
              {colorFields.map((field) => (
                <label
                  key={field.key}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl cursor-pointer"
                  style={{ background: "rgba(var(--glass-surface-rgb), 0.35)", border: "1px solid var(--glass-surface-border)" }}
                >
                  <span className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>{field.label}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] uppercase" style={{ color: "var(--text-muted)" }}>
                      {theme[field.key]}
                    </span>
                    <input
                      type="color"
                      value={theme[field.key]}
                      onChange={(e) => updateTheme({ [field.key]: e.target.value })}
                      className="w-7 h-7 rounded-lg cursor-pointer border-0 bg-transparent p-0"
                    />
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Glass Optics Sliders */}
          <div className="space-y-3">
            <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
              Glass Optics
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span style={{ color: "var(--text-secondary)" }}>Frosted Blur</span>
                <span className="font-mono" style={{ color: "var(--text-muted)" }}>{theme.blur}px</span>
              </div>
              <input
                type="range"
                min={8}
                max={36}
                step={1}
                value={theme.blur}
                onChange={(e) => updateTheme({ blur: Number(e.target.value) })}
                className="w-full accent-orange-400"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span style={{ color: "var(--text-secondary)" }}>Card Opacity</span>
                <span className="font-mono" style={{ color: "var(--text-muted)" }}>{Math.round(theme.opacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.35}
                max={0.92}
                step={0.01}
                value={theme.opacity}
                onChange={(e) => updateTheme({ opacity: Number(e.target.value) })}
                className="w-full accent-orange-400"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span style={{ color: "var(--text-secondary)" }}>Corner Radius</span>
                <span className="font-mono" style={{ color: "var(--text-muted)" }}>{theme.radius}px</span>
              </div>
              <input
                type="range"
                min={12}
                max={30}
                step={1}
                value={theme.radius}
                onChange={(e) => updateTheme({ radius: Number(e.target.value) })}
                className="w-full accent-orange-400"
              />
            </div>
          </div>

          {/* Layout Toggles */}
          <div className="space-y-2">
            <label className="flex items-center justify-between px-3 py-2.5 rounded-xl cursor-pointer" style={{ background: "rgba(var(--glass-surface-rgb), 0.35)" }}>
              <span className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>Ambient Pastel Glow Orbs</span>
              <input
                type="checkbox"
                checked={theme.showOrbs}
                onChange={(e) => updateTheme({ showOrbs: e.target.checked })}
                className="w-4 h-4 accent-orange-400"
              />
            </label>

            <button type="button" onClick={toggleRail} className="glass-qa-btn w-full py-2.5 text-xs">
              <span>{theme.railExpanded ? "Switch to Compact Icon Rail" : "Expand Sidebar Labels"}</span>
            </button>
          </div>
        </div>

        <div className="pt-3 border-t flex items-center justify-between gap-2" style={{ borderColor: "var(--glass-surface-border)" }}>
          <button type="button" onClick={resetTheme} className="glass-qa-btn py-2 px-3 text-xs flex-1">
            <Icon name="reset" size={14} />
            <span>Reset Default</span>
          </button>
          <button type="button" onClick={() => setCustomizerOpen(false)} className="erp-btn erp-btn-primary py-2 px-4 text-xs font-semibold">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}