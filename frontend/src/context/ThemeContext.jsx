import { createContext, useContext, useEffect, useState, useMemo } from 'react';
import { getTheme, DEFAULT_THEME_ID, THEME_MODES, BRAND_PRESETS } from '../theme';

const ThemeContext = createContext(null);
const THEME_STORAGE_KEY = 'asm_erp_theme_v3';
const MODE_STORAGE_KEY = 'asm_erp_theme_mode_v3';

export function hexToRgb(hex) {
  if (!hex || typeof hex !== 'string' || !hex.startsWith('#') || hex.length < 7) {
    return '67, 97, 206';
  }
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `${r}, ${g}, ${typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")}`;
}

function applyTheme(theme, mode, preset) {
  const root = document.documentElement;
  const primary = preset?.primary || theme.brandPrimary;
  const primaryDark = preset?.primaryDark || theme.brandPrimaryDark;
  const accent = preset?.accent || theme.brandAccent;
  const primaryRgb = hexToRgb(primary);
  const accentRgb = hexToRgb(accent);

  // Brand
  root.style.setProperty('--brand-primary', primary);
  root.style.setProperty('--brand-primary-dark', primaryDark);
  root.style.setProperty('--brand-primary-light', `rgba(${primaryRgb}, 0.14)`);
  root.style.setProperty('--brand-primary-hover', primaryDark);
  root.style.setProperty('--brand-primary-active', primaryDark);
  root.style.setProperty('--brand-primary-rgb', primaryRgb);
  root.style.setProperty('--brand-accent', accent);
  root.style.setProperty('--brand-accent-rgb', accentRgb);
  root.style.setProperty('--focus-ring', `rgba(${primaryRgb}, 0.25)`);

  // Header & Sidebar
  root.style.setProperty('--header-text', theme.headerText);
  root.style.setProperty('--header-bg', theme.headerBg);
  root.style.setProperty('--header-bg-glass', theme.headerBgGlass);
  root.style.setProperty('--sidebar-bg', theme.sidebarBg);

  // Glass layers
  root.style.setProperty('--glass-veil-bg', theme.glassVeilBg);
  root.style.setProperty('--glass-veil-border', theme.glassVeilBorder);
  root.style.setProperty('--glass-veil-shadow', theme.glassVeilShadow);
  root.style.setProperty('--glass-veil-backdrop', theme.glassVeilBackdrop);

  root.style.setProperty('--glass-surface-bg', theme.glassSurfaceBg);
  root.style.setProperty('--glass-surface-border', theme.glassSurfaceBorder);
  root.style.setProperty('--glass-surface-shadow', theme.glassSurfaceShadow);
  root.style.setProperty('--glass-surface-backdrop', theme.glassSurfaceBackdrop);

  root.style.setProperty('--glass-elevated-bg', theme.glassElevatedBg);
  root.style.setProperty('--glass-elevated-border', theme.glassElevatedBorder);
  root.style.setProperty('--glass-elevated-shadow', theme.glassElevatedShadow);
  root.style.setProperty('--glass-elevated-backdrop', theme.glassElevatedBackdrop);

  root.style.setProperty('--glass-modal-bg', theme.glassModalBg);
  root.style.setProperty('--glass-modal-border', theme.glassModalBorder);
  root.style.setProperty('--glass-modal-shadow', theme.glassModalShadow);
  root.style.setProperty('--glass-modal-backdrop', theme.glassModalBackdrop);

  root.style.setProperty('--glass-input-bg', theme.glassInputBg);
  root.style.setProperty('--glass-input-border', theme.glassInputBorder);
  root.style.setProperty('--glass-input-border-focus', `rgba(${primaryRgb}, 0.6)`);
  root.style.setProperty('--glass-input-shadow-focus', `0 0 0 3px rgba(${primaryRgb}, 0.15)`);

  root.style.setProperty('--glass-header-bg', theme.glassHeaderBg);
  root.style.setProperty('--glass-header-border', theme.glassHeaderBorder);
  root.style.setProperty('--glass-header-shadow', theme.glassHeaderShadow);
  root.style.setProperty('--glass-header-backdrop', theme.glassHeaderBackdrop);

  // Text
  root.style.setProperty('--text-primary', theme.textPrimary);
  root.style.setProperty('--text-secondary', theme.textSecondary);
  root.style.setProperty('--text-muted', theme.textMuted);
  root.style.setProperty('--text-on-primary', theme.textOnPrimary);
  root.style.setProperty('--text-inverse', theme.textInverse);

  // Backgrounds
  root.style.setProperty('--page-bg', theme.pageBg);
  root.style.setProperty('--page-bg-secondary', theme.pageBgSecondary);
  root.style.setProperty('--page-bg-tertiary', theme.pageBgTertiary);
  root.style.setProperty('--card-bg', theme.cardBg);
  root.style.setProperty('--surface-bg', theme.surfaceBg);

  // Semantic
  root.style.setProperty('--success-bg', theme.successBg);
  root.style.setProperty('--success-border', theme.successBorder);
  root.style.setProperty('--success-text', theme.successText);
  root.style.setProperty('--warning-bg', theme.warningBg);
  root.style.setProperty('--warning-border', theme.warningBorder);
  root.style.setProperty('--warning-text', theme.warningText);
  root.style.setProperty('--danger-bg', theme.dangerBg);
  root.style.setProperty('--danger-border', theme.dangerBorder);
  root.style.setProperty('--danger-text', theme.dangerText);
  root.style.setProperty('--info-bg', theme.infoBg);
  root.style.setProperty('--info-border', theme.infoBorder);
  root.style.setProperty('--info-text', theme.infoText);

  // Overlays
  root.style.setProperty('--overlay-bg', theme.overlayBg);
  root.style.setProperty('--modal-backdrop', theme.modalBackdrop);

  // Component aliases
  root.style.setProperty('--brand-page-bg', theme.pageBg);
  root.style.setProperty('--brand-sidebar-bg', theme.sidebarBg);
  root.style.setProperty('--brand-header-bg', theme.headerBg);
  root.style.setProperty('--brand-header-bg-glass', theme.glassHeaderBg);
  root.style.setProperty('--brand-card-bg', theme.cardBg);
  root.style.setProperty('--glass-bg', theme.glassSurfaceBg);
  root.style.setProperty('--glass-bg-strong', theme.glassElevatedBg);
  root.style.setProperty('--glass-border', theme.glassSurfaceBorder);
  root.style.setProperty('--glass-border-strong', theme.glassElevatedBorder);
  root.style.setProperty('--glass-shadow', theme.glassSurfaceShadow);
  root.style.setProperty('--glass-shadow-modal', theme.glassModalShadow);
  root.style.setProperty('--input-bg', theme.glassInputBg);
  root.style.setProperty('--input-border', theme.glassInputBorder);
  root.style.setProperty('--input-border-focus', `rgba(${primaryRgb}, 0.6)`);

  const resolvedMode = mode === 'system'
      ? (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : mode;
    root.setAttribute('data-theme-mode', resolvedMode);
    root.setAttribute('data-theme', resolvedMode);
    root.setAttribute('data-glass-mode', resolvedMode);
    root.classList.toggle('dark', resolvedMode === 'dark');
}

function getEffectiveMode(mode) {
  if (mode === 'system') {
    try {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  }
  return mode;
}

export function ThemeProvider({ children }) {
  const [themeId, setThemeId] = useState(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) || DEFAULT_THEME_ID;
    } catch {
      return DEFAULT_THEME_ID;
    }
  });

  const [mode, setMode] = useState(() => {
    try {
      return localStorage.getItem(MODE_STORAGE_KEY) || 'dark';
    } catch {
      return 'system';
    }
  });

  const [effectiveMode, setEffectiveMode] = useState(() =>
    getEffectiveMode(localStorage.getItem(MODE_STORAGE_KEY) || 'dark')
  );

  const themes = useMemo(
    () =>
      BRAND_PRESETS.map((p) => ({
        ...p,
        primaryDark: p.primary,
      })),
    []
  );

  const activePreset = useMemo(
    () => themes.find((t) => t.id === themeId) || themes[0],
    [themes, themeId]
  );

  const theme = useMemo(() => {
    const base = getTheme(effectiveMode);
    return {
      ...base,
      brandPrimary: activePreset.primary,
      brandAccent: activePreset.accent,
    };
  }, [effectiveMode, activePreset]);

  useEffect(() => {
    const newEffectiveMode = getEffectiveMode(mode);
    setEffectiveMode(newEffectiveMode);

    if (mode !== 'system') return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e) => setEffectiveMode(e.matches ? 'dark' : 'light');
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, [mode]);

  useEffect(() => {
    applyTheme(theme, effectiveMode, activePreset);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, themeId);
      localStorage.setItem(MODE_STORAGE_KEY, mode);
    } catch {
      // storage unavailable
    }
  }, [themeId, mode, theme, effectiveMode, activePreset]);

  const value = useMemo(
    () => ({
      themeId,
      setThemeId,
      themes,
      mode,
      setMode,
      effectiveMode,
      themeModes: THEME_MODES,
      theme,
    }),
    [themeId, themes, mode, effectiveMode, theme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}