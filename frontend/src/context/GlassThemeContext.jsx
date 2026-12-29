import { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";

const STORAGE_KEY = "asm_erp_glass_theme_v3";

export const GLASS_PRESETS = [
  {
    id: "pastel-glass",
    name: "Pastel Glass",
    tagline: "Warm Cream Match",
    mode: "light",
    primary: "#ff9f7a",
    secondary: "#8bc6ff",
    tertiary: "#f7b8d0",
    accent: "#ffe09e",
    canvas: "#faf3ec",
    opacity: 0.62,
    blur: 22,
    radius: 22,
  },
  {
    id: "ocean-breeze",
    name: "Ocean Breeze",
    tagline: "Crisp Sky Frost",
    mode: "light",
    primary: "#38bdf8",
    secondary: "#818cf8",
    tertiary: "#5eead4",
    accent: "#bae6fd",
    canvas: "#f1f6fc",
    opacity: 0.64,
    blur: 22,
    radius: 22,
  },
  {
    id: "sunset-peach",
    name: "Sunset Peach",
    tagline: "Vibrant Coral",
    mode: "light",
    primary: "#fb923c",
    secondary: "#f472b6",
    tertiary: "#fbbf24",
    accent: "#fed7aa",
    canvas: "#fcf3eb",
    opacity: 0.60,
    blur: 24,
    radius: 24,
  },
  {
    id: "emerald-mint",
    name: "Emerald Mint",
    tagline: "Calm Sage Glass",
    mode: "light",
    primary: "#10b981",
    secondary: "#38bdf8",
    tertiary: "#a7f3d0",
    accent: "#fde68a",
    canvas: "#f1f8f5",
    opacity: 0.64,
    blur: 22,
    radius: 22,
  },
  {
    id: "lavender-mist",
    name: "Lavender Mist",
    tagline: "Soft Pearl Violet",
    mode: "light",
    primary: "#8b5cf6",
    secondary: "#60a5fa",
    tertiary: "#f472b6",
    accent: "#ddd6fe",
    canvas: "#f6f3fc",
    opacity: 0.62,
    blur: 22,
    radius: 22,
  },
  {
    id: "midnight-glass",
    name: "Midnight Glass",
    tagline: "Frosted Dark Mode",
    mode: "dark",
    primary: "#10b981",
    secondary: "#38bdf8",
    tertiary: "#8b5cf6",
    accent: "#f59e0b",
    canvas: "#0b1120",
    opacity: 0.56,
    blur: 24,
    radius: 22,
  },
];

export const DEFAULT_GLASS_THEME = {
  presetId: "midnight-dark",
  mode: "dark",
  primary: "#ff9f7a",
  secondary: "#8bc6ff",
  tertiary: "#f7b8d0",
  accent: "#ffe09e",
  canvas: "#0f172a",
  opacity: 0.62,
  blur: 22,
  radius: 22,
  showOrbs: true,
  railExpanded: false,
};

function hexToRgb(hex) {
  const clean = String(hex || "").replace("#", "").trim();
  const full = clean.length === 3
    ? clean.split("").map((c) => c + c).join("")
    : clean.padEnd(6, "0").slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return "255, 159, 122";
  return `${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}`;
}

function readStoredTheme() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_GLASS_THEME;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_GLASS_THEME, ...(parsed && typeof parsed === "object" ? parsed : {}) };
  } catch {
    return DEFAULT_GLASS_THEME;
  }
}

function applyThemeToDom(theme) {
  const root = document.documentElement;
  const isDark = theme.mode === "dark";
  root.setAttribute("data-glass-mode", isDark ? "dark" : "light");
  root.setAttribute("data-theme", isDark ? "dark" : "light");
  root.classList.toggle("dark", isDark);

  root.style.setProperty("--glass-primary", theme.primary);
  root.style.setProperty("--glass-primary-rgb", hexToRgb(theme.primary));
  root.style.setProperty("--glass-secondary", theme.secondary);
  root.style.setProperty("--glass-secondary-rgb", hexToRgb(theme.secondary));
  root.style.setProperty("--glass-tertiary", theme.tertiary);
  root.style.setProperty("--glass-tertiary-rgb", hexToRgb(theme.tertiary));
  root.style.setProperty("--glass-accent", theme.accent);
  root.style.setProperty("--glass-accent-rgb", hexToRgb(theme.accent));
  root.style.setProperty("--glass-canvas", theme.canvas);
  root.style.setProperty("--glass-opacity", String(theme.opacity));
  root.style.setProperty("--glass-opacity-strong", String(Math.min(0.95, Number(theme.opacity) + 0.16)));
  root.style.setProperty("--glass-blur", `${theme.blur}px`);
  root.style.setProperty("--glass-radius", `${theme.radius}px`);
  root.style.setProperty("--glass-surface-rgb", isDark ? "18, 28, 48" : "255, 255, 255");
  root.style.setProperty("--glass-border-rgb", "255, 255, 255");
  root.style.setProperty("--glass-border-alpha", isDark ? "0.18" : "0.82");
  root.style.setProperty("--text-primary", isDark ? "#f8fafc" : "#1e242b");
  root.style.setProperty("--text-secondary", isDark ? "#cbd5e1" : "#475569");
  root.style.setProperty("--text-muted", isDark ? "#94a3b8" : "#64748b");
  root.style.setProperty("--bg-primary", theme.canvas);
  root.style.setProperty("--bg-secondary", isDark ? "rgba(18, 28, 48, 0.80)" : "rgba(255, 255, 255, 0.72)");
  root.style.setProperty("--card-bg", isDark ? "rgba(18, 28, 48, 0.72)" : "rgba(255, 255, 255, 0.62)");
  root.style.setProperty("--glass-surface-bg", isDark ? "rgba(18, 28, 48, 0.72)" : "rgba(255, 255, 255, 0.62)");
  root.style.setProperty("--glass-surface-border", isDark ? "rgba(255, 255, 255, 0.18)" : "rgba(255, 255, 255, 0.82)");
}

const GlassThemeContext = createContext(null);

export function GlassThemeProvider({ children }) {
  const [theme, setTheme] = useState(readStoredTheme);
  const [customizerOpen, setCustomizerOpen] = useState(false);

  useEffect(() => {
    applyThemeToDom(theme);
    const raf = requestAnimationFrame(() => applyThemeToDom(theme));
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(theme));
    } catch {
      // ignore storage quota errors
    }
    return () => cancelAnimationFrame(raf);
  }, [theme]);

  const updateTheme = useCallback((patch) => {
    setTheme((prev) => ({ ...prev, ...patch, presetId: patch.presetId ?? "custom" }));
  }, []);

  const applyPreset = useCallback((presetId) => {
    const preset = GLASS_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setTheme((prev) => ({
      ...prev,
      presetId: preset.id,
      mode: preset.mode,
      primary: preset.primary,
      secondary: preset.secondary,
      tertiary: preset.tertiary,
      accent: preset.accent,
      canvas: preset.canvas,
      opacity: preset.opacity,
      blur: preset.blur,
      radius: preset.radius,
    }));
  }, []);

  const toggleMode = useCallback(() => {
    setTheme((prev) => {
      if (prev.mode === "dark") {
        const p = GLASS_PRESETS[0];
        return { ...prev, presetId: p.id, mode: "light", canvas: p.canvas, opacity: p.opacity };
      }
      const d = GLASS_PRESETS.find((x) => x.id === "midnight-glass");
      return { ...prev, presetId: d.id, mode: "dark", canvas: d.canvas, opacity: d.opacity };
    });
  }, []);

  const toggleRail = useCallback(() => {
    setTheme((prev) => ({ ...prev, railExpanded: !prev.railExpanded }));
  }, []);

  const resetTheme = useCallback(() => {
    setTheme(DEFAULT_GLASS_THEME);
  }, []);

  const value = useMemo(
    () => ({
      theme,
      presets: GLASS_PRESETS,
      customizerOpen,
      setCustomizerOpen,
      updateTheme,
      applyPreset,
      toggleMode,
      toggleRail,
      resetTheme,
    }),
    [theme, customizerOpen, updateTheme, applyPreset, toggleMode, toggleRail, resetTheme]
  );

  return <GlassThemeContext.Provider value={value}>{children}</GlassThemeContext.Provider>;
}

export function useGlassTheme() {
  const ctx = useContext(GlassThemeContext);
  if (!ctx) {
    return {
      theme: DEFAULT_GLASS_THEME,
      presets: GLASS_PRESETS,
      customizerOpen: false,
      setCustomizerOpen: () => {},
      updateTheme: () => {},
      applyPreset: () => {},
      toggleMode: () => {},
      toggleRail: () => {},
      resetTheme: () => {},
    };
  }
  return ctx;
}