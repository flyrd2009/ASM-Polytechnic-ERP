// ASM Polytechnic ERP - Premium Design System
// Modern, beautiful, cohesive theme with depth & personality

// ============================================
// CORE DESIGN TOKENS
// ============================================

// Sophisticated neutral palette with subtle warmth
const NEUTRALS_LIGHT = {
  // Deep slate with blue undertones for sophistication
  950: '#061021',
  900: '#0B172A',
  800: '#13243E',
  700: '#1E3456',
  600: '#2D4A74',
  500: '#446A9C',
  400: '#6B8FC2',
  300: '#9DB4E0',
  200: '#CFDCEE',
  150: '#E3EDF7',
  100: '#F0F5FA',
  50: '#F7FAFD',
  0: '#FFFFFF',
};

const NEUTRALS_DARK = {
  950: '#020610',
  900: '#050E1C',
  800: '#0A192F',
  700: '#112B4D',
  600: '#1A3D6E',
  500: '#275A94',
  400: '#3A7AC5',
  300: '#5A94D8',
  200: '#8AB5E8',
  150: '#B8D0F0',
  100: '#E3EDF7',
  50: '#F0F5FA',
  0: '#FFFFFF',
};

// Brand palette - Sophisticated indigo-blue with teal accent
const BRAND = {
  primary: {
    900: '#1E2A5E',
    800: '#25367A',
    700: '#2D4396',
    600: '#3751B2',
    500: '#4361CE',    // Main brand
    400: '#6380D9',
    300: '#92A8E6',
    200: '#C1D0F2',
    100: '#E5EAF9',
    50: '#F2F4FC',
  },
  accent: {
    // Teal accent for highlights, success states
    900: '#0D3D3D',
    800: '#115050',
    700: '#146868',
    600: '#188080',
    500: '#1C9898',    // Main accent
    400: '#3AB6B6',
    300: '#66D4D4',
    200: '#9FE1E1',
    100: '#CFEFEF',
    50: '#E7F7F7',
  },
  warning: {
    500: '#F59E0B',
    100: '#FEF3C7',
  },
  danger: {
    500: '#EF4444',
    100: '#FEE2E2',
  },
};

// Semantic colors
const SEMANTIC_LIGHT = {
  success: { bg: '#ECFDF5', border: '#A7F3D0', text: '#065F46', icon: '#10B981' },
  warning: { bg: '#FFFAEB', border: '#FDE68A', text: '#92400E', icon: '#F59E0B' },
  danger: { bg: '#FEF2F2', border: '#FECACA', text: '#991B1B', icon: '#EF4444' },
  info: { bg: '#EEF2FF', border: '#C7D2FE', text: '#312E81', icon: '#4F46E5' },
};

const SEMANTIC_DARK = {
  success: { bg: '#062B1B', border: '#064E3B', text: '#6EE7B7', icon: '#34D399' },
  warning: { bg: '#2B1F00', border: '#4B3400', text: '#FDE047', icon: '#FBBF24' },
  danger: { bg: '#2B0B0B', border: '#4B1616', text: '#FCA5A5', icon: '#F87171' },
  info: { bg: '#0B0F2E', border: '#1E1E4E', text: '#A5B4FC', icon: '#818CF8' },
};

// ============================================
// GLASSMORPHISM LAYERS (Light)
// ============================================
const GLASS_LIGHT = {
  // Layer 1: Subtle veil - backgrounds, overlays
  veil: {
    bg: 'rgba(255, 255, 255, 0.35)',
    border: 'rgba(148, 163, 184, 0.12)',
    shadow: '0 2px 8px rgba(6, 16, 33, 0.04)',
    backdrop: 'blur(8px) saturate(150%)',
  },
  // Layer 2: Surface - cards, panels
  surface: {
    bg: 'rgba(255, 255, 255, 0.65)',
    border: 'rgba(148, 163, 184, 0.18)',
    shadow: '0 4px 20px rgba(6, 16, 33, 0.06), 0 1px 3px rgba(6, 16, 33, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.4)',
    backdrop: 'blur(16px) saturate(180%)',
    highlight: 'inset 0 1px 0 rgba(255, 255, 255, 0.5)',
  },
  // Layer 3: Elevated - modals, dropdowns, important cards
  elevated: {
    bg: 'rgba(255, 255, 255, 0.85)',
    border: 'rgba(255, 255, 255, 0.4)',
    shadow: '0 12px 40px rgba(6, 16, 33, 0.10), 0 4px 16px rgba(6, 16, 33, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.5)',
    backdrop: 'blur(24px) saturate(200%)',
    highlight: 'inset 0 1px 0 rgba(255, 255, 255, 0.6)',
  },
  // Layer 4: Modal - highest elevation
  modal: {
    bg: 'rgba(255, 255, 255, 0.95)',
    border: 'rgba(255, 255, 255, 0.6)',
    shadow: '0 24px 72px rgba(6, 16, 33, 0.18), 0 8px 24px rgba(6, 16, 33, 0.10), inset 0 1px 0 rgba(255, 255, 255, 0.7)',
    backdrop: 'blur(32px) saturate(200%)',
    highlight: 'inset 0 1px 0 rgba(255, 255, 255, 0.8)',
  },
  // Input layer
  input: {
    bg: 'rgba(255, 255, 255, 0.55)',
    border: 'rgba(148, 163, 184, 0.25)',
    borderFocus: 'rgba(67, 97, 206, 0.5)',
    shadowFocus: '0 0 0 3px rgba(67, 97, 206, 0.12)',
    backdrop: 'blur(12px) saturate(180%)',
  },
  // Header layer
  header: {
    bg: 'rgba(255, 255, 255, 0.72)',
    border: 'rgba(148, 163, 184, 0.15)',
    shadow: '0 2px 16px rgba(6, 16, 33, 0.05)',
    backdrop: 'blur(20px) saturate(180%)',
  },
  // Sidebar layer
  sidebar: {
    bg: 'rgba(255, 255, 255, 0.68)',
    border: 'rgba(148, 163, 184, 0.15)',
    shadow: '0 0 24px rgba(6, 16, 33, 0.04)',
    backdrop: 'blur(20px) saturate(180%)',
  },
};

// ============================================
// GLASSMORPHISM LAYERS (Dark)
// ============================================
const GLASS_DARK = {
  veil: {
    bg: 'rgba(5, 14, 28, 0.45)',
    border: 'rgba(148, 163, 184, 0.08)',
    shadow: '0 2px 8px rgba(0, 0, 0, 0.2)',
    backdrop: 'blur(8px) saturate(150%)',
  },
  surface: {
    bg: 'rgba(10, 23, 46, 0.65)',
    border: 'rgba(148, 163, 184, 0.12)',
    shadow: '0 4px 20px rgba(0, 0, 0, 0.25), 0 1px 3px rgba(0, 0, 0, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.04)',
    backdrop: 'blur(16px) saturate(180%)',
    highlight: 'inset 0 1px 0 rgba(255, 255, 255, 0.05)',
  },
  elevated: {
    bg: 'rgba(15, 30, 58, 0.82)',
    border: 'rgba(148, 163, 184, 0.15)',
    shadow: '0 12px 40px rgba(0, 0, 0, 0.35), 0 4px 16px rgba(0, 0, 0, 0.25), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
    backdrop: 'blur(24px) saturate(200%)',
    highlight: 'inset 0 1px 0 rgba(255, 255, 255, 0.08)',
  },
  modal: {
    bg: 'rgba(20, 38, 70, 0.95)',
    border: 'rgba(148, 163, 184, 0.18)',
    shadow: '0 24px 72px rgba(0, 0, 0, 0.5), 0 8px 24px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.1)',
    backdrop: 'blur(32px) saturate(200%)',
    highlight: 'inset 0 1px 0 rgba(255, 255, 255, 0.12)',
  },
  input: {
    bg: 'rgba(5, 20, 40, 0.75)',
    border: 'rgba(148, 163, 184, 0.18)',
    borderFocus: 'rgba(99, 128, 217, 0.5)',
    shadowFocus: '0 0 0 3px rgba(99, 128, 217, 0.15)',
    backdrop: 'blur(12px) saturate(180%)',
  },
  header: {
    bg: 'rgba(5, 14, 28, 0.82)',
    border: 'rgba(148, 163, 184, 0.1)',
    shadow: '0 2px 16px rgba(0, 0, 0, 0.2)',
    backdrop: 'blur(20px) saturate(180%)',
  },
  sidebar: {
    bg: 'rgba(5, 14, 28, 0.88)',
    border: 'rgba(148, 163, 184, 0.1)',
    shadow: '0 0 24px rgba(0, 0, 0, 0.2)',
    backdrop: 'blur(20px) saturate(180%)',
  },
};

// ============================================
// THEME GENERATOR
// ============================================
function generateTheme(mode = 'light') {
  const N = mode === 'light' ? NEUTRALS_LIGHT : NEUTRALS_DARK;
  const G = mode === 'light' ? GLASS_LIGHT : GLASS_DARK;
  const S = mode === 'light' ? SEMANTIC_LIGHT : SEMANTIC_DARK;
  const isLight = mode === 'light';

  return {
    id: mode,
    name: mode === 'light' ? 'Light' : 'Dark',
    // Brand
    brandPrimary: BRAND.primary[500],
    brandPrimaryDark: BRAND.primary[600],
    brandPrimaryLight: BRAND.primary[100],
    brandPrimaryHover: BRAND.primary[600],
    brandPrimaryActive: BRAND.primary[700],
    brandPrimaryRgb: '67, 97, 206',
    brandAccent: BRAND.accent[500],
    brandAccentRgb: '28, 152, 152',
    focusRing: BRAND.primary[500] + '33',

    // Header
    headerText: '#FFFFFF',
    headerBg: isLight ? `rgba(67, 97, 206, 0.9)` : `rgba(67, 97, 206, 0.95)`,
    headerBgGlass: isLight ? `rgba(67, 97, 206, 0.85)` : `rgba(67, 97, 206, 0.8)`,
    sidebarBg: isLight ? G.sidebar.bg : G.sidebar.bg,

    // Glass layers
    glassVeilBg: G.veil.bg,
    glassVeilBorder: G.veil.border,
    glassVeilShadow: G.veil.shadow,
    glassVeilBackdrop: G.veil.backdrop,

    glassSurfaceBg: G.surface.bg,
    glassSurfaceBorder: G.surface.border,
    glassSurfaceShadow: G.surface.shadow,
    glassSurfaceBackdrop: G.surface.backdrop,
    glassSurfaceHighlight: G.surface.highlight,

    glassElevatedBg: G.elevated.bg,
    glassElevatedBorder: G.elevated.border,
    glassElevatedShadow: G.elevated.shadow,
    glassElevatedBackdrop: G.elevated.backdrop,
    glassElevatedHighlight: G.elevated.highlight,

    glassModalBg: G.modal.bg,
    glassModalBorder: G.modal.border,
    glassModalShadow: G.modal.shadow,
    glassModalBackdrop: G.modal.backdrop,
    glassModalHighlight: G.modal.highlight,

    glassInputBg: G.input.bg,
    glassInputBorder: G.input.border,
    glassInputBorderFocus: G.input.borderFocus,
    glassInputShadowFocus: G.input.shadowFocus,
    glassInputBackdrop: G.input.backdrop,

    glassHeaderBg: G.header.bg,
    glassHeaderBorder: G.header.border,
    glassHeaderShadow: G.header.shadow,
    glassHeaderBackdrop: G.header.backdrop,

    // Text
    textPrimary: isLight ? N[900] : N[50],
    textSecondary: isLight ? N[600] : N[300],
    textMuted: isLight ? N[400] : N[500],
    textOnPrimary: '#FFFFFF',
    textInverse: isLight ? N[900] : N[50],

    // Backgrounds
    pageBg: isLight ? N[100] : N[900],
    pageBgSecondary: isLight ? N[150] : N[800],
    pageBgTertiary: isLight ? N[200] : N[700],
    cardBg: isLight ? N[0] : N[800],
    surfaceBg: isLight ? N[50] : N[800],

    // Semantic
    successBg: S.success.bg,
    successBorder: S.success.border,
    successText: S.success.text,
    successIcon: S.success.icon,
    warningBg: S.warning.bg,
    warningBorder: S.warning.border,
    warningText: S.warning.text,
    warningIcon: S.warning.icon,
    dangerBg: S.danger.bg,
    dangerBorder: S.danger.border,
    dangerText: S.danger.text,
    dangerIcon: S.danger.icon,
    infoBg: S.info.bg,
    infoBorder: S.info.border,
    infoText: S.info.text,
    infoIcon: S.info.icon,

    // Overlays
    overlayBg: isLight ? 'rgba(6, 16, 33, 0.35)' : 'rgba(0, 0, 0, 0.6)',
    modalBackdrop: isLight ? 'rgba(6, 16, 33, 0.55)' : 'rgba(0, 0, 0, 0.7)',

    // Border radius
    radiusSm: '8px',
    radiusMd: '12px',
    radiusLg: '16px',
    radiusXl: '20px',
    radius2xl: '28px',
    radiusFull: '9999px',

    // Layout
    sidebarWidth: '280px',
    sidebarCollapsedWidth: '84px',
    headerHeight: '72px',
    contentMaxWidth: '1680px',
    pagePadding: '28px',
    cardPadding: '24px',
    sectionGap: '28px',
    elementGap: '14px',

    // Typography
    fontFamily: "'Plus Jakarta Sans', 'Inter', 'Segoe UI', sans-serif",
    scaleDisplay: '40px',
    scaleH1: '30px',
    scaleH2: '24px',
    scaleH3: '20px',
    scaleH4: '17px',
    scaleBody: '15px',
    scaleSmall: '13px',
    scaleCaption: '11px',
    scaleButton: '14px',
    scaleInput: '15px',
    scaleTable: '14px',
    lineHeightTight: 1.25,
    lineHeightNormal: 1.55,
    lineHeightRelaxed: 1.75,

    // Component dimensions
    btnHeight: '44px',
    btnHeightSm: '32px',
    btnHeightXs: '26px',
    btnHeightLg: '52px',
    btnRadius: '12px',
    btnPaddingX: '20px',
    inputHeight: '46px',
    inputRadius: '12px',
    inputPaddingX: '14px',
    cardRadius: '20px',
    tableHeaderHeight: '48px',
    tableRowHeight: '56px',
    modalRadius: '24px',
    modalMaxWidth: '680px',

    // Animation
    animFast: '120ms ease',
    animNormal: '200ms ease',
    animSlow: '320ms ease',
    animSpring: '280ms cubic-bezier(0.34, 1.56, 0.64, 1)',
    hoverTransform: 'translateY(-2px)',
    hoverTransformStrong: 'translateY(-4px)',

    // Shadows (CSS box-shadow format)
    shadowSm: isLight
      ? '0 1px 2px rgba(6, 16, 33, 0.04)'
      : '0 1px 2px rgba(0, 0, 0, 0.2)',
    shadowMd: isLight
      ? '0 4px 12px rgba(6, 16, 33, 0.06), 0 1px 3px rgba(6, 16, 33, 0.04)'
      : '0 4px 12px rgba(0, 0, 0, 0.25), 0 1px 3px rgba(0, 0, 0, 0.2)',
    shadowLg: isLight
      ? '0 12px 28px rgba(6, 16, 33, 0.08), 0 4px 12px rgba(6, 16, 33, 0.05)'
      : '0 12px 28px rgba(0, 0, 0, 0.3), 0 4px 12px rgba(0, 0, 0, 0.25)',
    shadowXl: isLight
      ? '0 20px 48px rgba(6, 16, 33, 0.10), 0 8px 16px rgba(6, 16, 33, 0.06)'
      : '0 20px 48px rgba(0, 0, 0, 0.35), 0 8px 16px rgba(0, 0, 0, 0.3)',
  };
}

// Generate both themes
export const THEME_LIGHT = generateTheme('light');
export const THEME_DARK = generateTheme('dark');

// Available brand color presets
export const BRAND_PRESETS = [
  { id: 'indigo-blue', name: 'Indigo Blue', primary: '#4361CE', accent: '#1C9898' },
  { id: 'blue-teal', name: 'Blue Teal', primary: '#2563EB', accent: '#0D9488' },
  { id: 'violet-indigo', name: 'Violet Indigo', primary: '#7C3AED', accent: '#0891B2' },
  { id: 'emerald-teal', name: 'Emerald Teal', primary: '#059669', accent: '#0D9488' },
  { id: 'slate-blue', name: 'Slate Blue', primary: '#475569', accent: '#0891B2' },
  { id: 'rose-indigo', name: 'Rose Indigo', primary: '#E11D48', accent: '#7C3AED' },
  { id: 'amber-slate', name: 'Amber Slate', primary: '#D97706', accent: '#475569' },
];

export const DEFAULT_THEME_ID = 'indigo-blue';
export const THEME_MODES = [
  { id: 'light', name: 'Light', icon: '☀️' },
  { id: 'dark', name: 'Dark', icon: '🌙' },
  { id: 'system', name: 'System', icon: '💻' },
];

// Component design tokens
export const COMPONENT_TOKENS = {
  button: {
    height: '44px',
    heightSm: '32px',
    heightXs: '26px',
    heightLg: '52px',
    radius: '12px',
    paddingX: '20px',
    fontSize: '14px',
    fontWeight: 600,
  },
  input: {
    height: '46px',
    radius: '12px',
    paddingX: '14px',
    fontSize: '15px',
    fontWeight: 500,
  },
  card: {
    radius: '20px',
    padding: '24px',
  },
  table: {
    headerHeight: '48px',
    rowHeight: '56px',
  },
  modal: {
    radius: '24px',
    maxWidth: '680px',
  },
  radius: {
    sm: '8px',
    md: '12px',
    lg: '16px',
    xl: '20px',
    '2xl': '28px',
    full: '9999px',
  },
  spacing: {
    base: '4px',
    scale: [0, 4, 8, 12, 14, 16, 20, 24, 28, 32, 40, 48, 56, 64],
    pagePadding: '28px',
    cardPadding: '24px',
    sectionGap: '28px',
    elementGap: '14px',
  },
  typography: {
    fontFamily: "'Plus Jakarta Sans', 'Inter', 'Segoe UI', sans-serif",
    scale: {
      display: '40px',
      h1: '30px',
      h2: '24px',
      h3: '20px',
      h4: '17px',
      body: '15px',
      small: '13px',
      caption: '11px',
      button: '14px',
      input: '15px',
      table: '14px',
    },
    fontWeights: {
      regular: 400,
      medium: 500,
      semibold: 600,
      bold: 700,
    },
    lineHeight: {
      tight: 1.25,
      normal: 1.55,
      relaxed: 1.75,
    },
  },
  animation: {
    fast: '120ms ease',
    normal: '200ms ease',
    slow: '320ms ease',
    spring: '280ms cubic-bezier(0.34, 1.56, 0.64, 1)',
    hoverTransform: 'translateY(-2px)',
    hoverTransformStrong: 'translateY(-4px)',
  },
  layout: {
    sidebarWidth: '280px',
    sidebarCollapsedWidth: '84px',
    headerHeight: '72px',
    contentMaxWidth: '1680px',
    pagePadding: '28px',
    mobileBreakpoint: '900px',
  },
  glassmorphism: {
    enabled: true,
    blur: {
      subtle: '8px',
      medium: '16px',
      strong: '24px',
      modal: '32px',
    },
    opacity: {
      light: 0.65,
      dark: 0.65,
      strong: 0.85,
    },
    borderWidth: '1px',
    highlight: 'inset 0 1px 0 rgba(255, 255, 255, 0.4)',
  },
};

export function getTheme(mode) {
  return mode === 'dark' ? THEME_DARK : THEME_LIGHT;
}

export function hexToRgb(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `${r}, ${g}, ${typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")}`;
}