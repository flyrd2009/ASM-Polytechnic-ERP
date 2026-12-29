# ASM Polytechnic ERP — Liquid Glass Design Specification

**Subject**: Engineering polytechnic — precision, optics, material science, calibration  
**Audience**: Students (18-22), faculty, administrators, parents  
**Primary Job**: Academic operations — attendance, grades, fees, scheduling, communication  

---

## Design Concept: "Optical Bench"

A liquid glass interface that behaves like **precision optical components** — lenses, prisms, beam splitters — on an optical bench. Each UI element has **refractive index**, **focal depth**, and **material thickness**. Light bends through layers. Depth is not decorative — it encodes information hierarchy.

> "Glass is not a surface. It's a volume with refractive properties."

---

## Color System: Optical Materials

### Base Palette (4 values + semantic)

| Token | Light Mode | Dark Mode | Optical Reference |
|-------|------------|-----------|-------------------|
| `--medium-absolute` | `#061021` | `#F7FAFD` | Optical bench black / clean room white |
| `--medium-substrate` | `#F0F5FA` | `#0A192F` | Fused silica substrate |
| `--medium-coating` | `#FFFFFF` | `#112B4D` | Anti-reflective coating |
| `--medium-fluid` | `rgba(67, 97, 206, 0.08)` | `rgba(99, 128, 217, 0.12)` | Index-matching fluid |

### Brand: Precision Indigo + Calibration Cyan

```css
/* Primary: Laser-line indigo (633nm HeNe reference) */
--laser-primary: #3751B2;        /* 500 */
--laser-primary-dim: #2D4396;    /* 600 */
--laser-primary-bright: #4361CE; /* 400 */

/* Accent: Calibration cyan (488nm Argon reference) */
--calibration-cyan: #18A8A8;     /* 500 */
--calibration-cyan-dim: #149090; /* 600 */
--calibration-cyan-bright: #3CD8D8; /* 400 */
```

### Semantic (Optical Signaling)

| State | Light | Dark | Meaning |
|-------|-------|------|---------|
| `--signal-pass` | `#065F46` | `#6EE7B7` | Green laser — aligned |
| `--signal-warn` | `#92400E` | `#FDE047` | Yellow laser — drift |
| `--signal-fail` | `#991B1B` | `#FCA5A5` | Red laser — out of spec |
| `--signal-info` | `#312E81` | `#A5B4FC` | Blue laser — reference |

---

## Refractive Layer System

Each layer has a **refractive index (IOR)** and **thickness**. Higher IOR = more visual weight = higher hierarchy.

| Layer | IOR | Thickness | Blur | Use Case |
|-------|-----|-----------|------|----------|
| `vacuum` | 1.000 | 0px | none | Page background — absolute reference |
| `air` | 1.0003 | 1px | `blur(4px)` | Dividers, hairlines |
| `coating` | 1.38 | 2px | `blur(8px)` | Cards, panels — AR coating |
| `glass` | 1.52 | 4px | `blur(16px)` | Modals, dropdowns — BK7 glass |
| `fluid` | 1.47 | 6px | `blur(24px)` | Overlays, toasts — index-matching oil |
| `lens` | 1.65 | 8px | `blur(32px)` | Critical modals — flint glass |
| `prism` | 1.75 | 12px | `blur(48px)` | Full-screen takeover — dispersive |

**CSS Variable Mapping:**

```css
:root {
  /* Layer definitions */
  --layer-vacuum-bg: var(--medium-substrate);
  --layer-vacuum-border: transparent;
  --layer-vacuum-blur: 0;
  --layer-vacuum-shadow: none;

  --layer-air-bg: rgba(255,255,255,0.02);
  --layer-air-border: rgba(6,16,33,0.04);
  --layer-air-blur: blur(4px);
  --layer-air-shadow: 0 1px 2px rgba(6,16,33,0.02);

  --layer-coating-bg: rgba(255,255,255,0.72);
  --layer-coating-border: rgba(6,16,33,0.06);
  --layer-coating-blur: blur(12px) saturate(150%);
  --layer-coating-shadow: 0 2px 8px rgba(6,16,33,0.04), inset 0 1px 0 rgba(255,255,255,0.6);

  --layer-glass-bg: rgba(255,255,255,0.88);
  --layer-glass-border: rgba(6,16,33,0.08);
  --layer-glass-blur: blur(20px) saturate(180%);
  --layer-glass-shadow: 0 8px 24px rgba(6,16,33,0.08), 0 2px 6px rgba(6,16,33,0.04), inset 0 1px 0 rgba(255,255,255,0.8);

  --layer-fluid-bg: rgba(255,255,255,0.94);
  --layer-fluid-border: rgba(67,97,206,0.1);
  --layer-fluid-blur: blur(28px) saturate(200%);
  --layer-fluid-shadow: 0 16px 48px rgba(6,16,33,0.12), inset 0 1px 0 rgba(255,255,255,0.9);

  --layer-lens-bg: rgba(255,255,255,0.97);
  --layer-lens-border: rgba(67,97,206,0.15);
  --layer-lens-blur: blur(36px) saturate(220%);
  --layer-lens-shadow: 0 24px 64px rgba(6,16,33,0.16), inset 0 1px 0 rgba(255,255,255,0.95);

  --layer-prism-bg: rgba(255,255,255,0.99);
  --layer-prism-border: rgba(67,97,206,0.2);
  --layer-prism-blur: blur(56px) saturate(250%);
  --layer-prism-shadow: 0 32px 96px rgba(6,16,33,0.2);
}
```

**Dark mode inverses opacity, not hue:**

```css
[data-theme-mode="dark"] {
  --layer-coating-bg: rgba(10,25,47,0.72);
  --layer-coating-border: rgba(148,163,184,0.06);
  --layer-coating-shadow: 0 2px 8px rgba(0,0,0,0.25), inset 0 1px 0 rgba(255,255,255,0.04);
  /* ... etc */
}
```

---

## Typography: Optical Character Recognition

### Font Pair: **Space Grotesk** (UI) + **JetBrains Mono** (Data)

| Role | Font | Weight | Optical Reference |
|------|------|--------|-------------------|
| Display (page titles, hero numbers) | Space Grotesk | 600/700 | Laser-engraved label |
| UI (buttons, labels, navigation) | Space Grotesk | 400/500/600 | Machine-readable UI |
| Data (IDs, codes, metrics, tables) | JetBrains Mono | 400/500 | OCR-B / technical readout |
| Body (descriptions, help text) | Space Grotesk | 400 | Technical manual |

### Type Scale (Modular: 4px base × 1.25 ratio)

| Token | Size | Line Height | Letter Spacing | Use |
|-------|------|-------------|----------------|-----|
| `--text-2xs` | 10px | 1.4 | +0.02em | Metadata, timestamps |
| `--text-xs` | 11px | 1.4 | +0.01em | Badges, captions |
| `--text-sm` | 13px | 1.5 | 0 | Labels, secondary |
| `--text-base` | 15px | 1.6 | 0 | Body, inputs |
| `--text-lg` | 17px | 1.55 | -0.01em | Emphasis |
| `--text-xl` | 21px | 1.45 | -0.01em | Card titles |
| `--text-2xl` | 26px | 1.35 | -0.02em | Section headers |
| `--text-3xl` | 34px | 1.25 | -0.02em | Page titles |
| `--text-4xl` | 44px | 1.15 | -0.03em | Hero metrics |
| `--text-metric` | 56px | 1.05 | -0.04em | Dashboard KPIs (mono) |

---

## Layout: Optical Bench Grid

**Base unit**: 4px (λ/4 wavefront precision reference)  
**Major grid**: 32px (8× base) — component rhythm  
**Optical rail**: 128px (32× base) — page sections

### Alignment: **Left-optical** (not center)

All content aligns to a **single optical axis** at 32px from left viewport edge.  
Sidebar sits on its own rail. Content rail begins at 320px (collapsed: 96px).

```
|← 32px →|← 256px sidebar →|← 32px →|← content rail (max 1280px) →|
  margin       rail              gap         optical axis
```

### Spacing Tokens

```css
:root {
  --space-1: 4px;   --space-5: 20px;  --space-9: 36px;  --space-13: 52px;
  --space-2: 8px;   --space-6: 24px;  --space-10: 40px; --space-14: 56px;
  --space-3: 12px;  --space-7: 28px;  --space-11: 44px; --space-15: 64px;
  --space-4: 16px;  --space-8: 32px;  --space-12: 48px; --space-16: 72px;
  /* Semantic aliases */
  --gap-element: var(--space-3);   /* 12px */
  --gap-group: var(--space-5);     /* 20px */
  --gap-section: var(--space-8);   /* 32px */
  --gap-page: var(--space-10);     /* 40px */
  --pad-card: var(--space-5);      /* 20px */
  --pad-card-dense: var(--space-4); /* 16px */
  --pad-modal: var(--space-6);     /* 24px */
}
```

---

## Component Anatomy: Optical Components

### 1. Substrate Card (Default Content Container)

```css
.optical-card {
  background: var(--layer-coating-bg);
  backdrop-filter: var(--layer-coating-blur);
  -webkit-backdrop-filter: var(--layer-coating-blur);
  border: 1px solid var(--layer-coating-border);
  border-radius: 12px;  /* Not rounded — chamfered */
  box-shadow: var(--layer-coating-shadow);
  padding: var(--pad-card);
  /* Chromatic aberration hint on focus */
  transition: box-shadow 200ms ease, border-color 200ms ease;
}
.optical-card:focus-within {
  box-shadow: var(--layer-coating-shadow), 0 0 0 2px rgba(67,97,206,0.15);
  border-color: rgba(67,97,206,0.3);
}
```

**Variants:**
- `.optical-card--dense` → `--pad-card-dense`, `--layer-air` border
- `.optical-card--elevated` → `--layer-glass` (interactive panels)
- `.optical-card--fluid` → `--layer-fluid` (dragging, hover preview)

### 2. Lens Modal (Overlays)

```css
.optical-lens {
  background: var(--layer-lens-bg);
  backdrop-filter: var(--layer-lens-blur);
  -webkit-backdrop-filter: var(--layer-lens-blur);
  border: 1px solid var(--layer-lens-border);
  border-radius: 16px;
  box-shadow: var(--layer-lens-shadow);
  /* Entrance: scale from 0.96 + blur 40px → 0 */
  animation: lens-enter 280ms cubic-bezier(0.2, 0.8, 0.2, 1);
}
@keyframes lens-enter {
  from { opacity: 0; transform: scale(0.96); filter: blur(40px); }
  to { opacity: 1; transform: scale(1); filter: blur(0); }
}
```

### 3. Prism Full-Screen (Critical Flows)

```css
.optical-prism {
  background: var(--layer-prism-bg);
  backdrop-filter: var(--layer-prism-blur);
  -webkit-backdrop-filter: var(--layer-prism-blur);
  /* Rainbow caustic on top edge */
  background-image: linear-gradient(90deg, 
    var(--laser-primary), var(--calibration-cyan), 
    var(--signal-pass), var(--signal-warn), var(--signal-fail)
  );
  background-size: 300% 3px;
  background-position: 0 0;
  background-repeat: no-repeat;
  animation: prism-drift 8s linear infinite;
}
@keyframes prism-drift {
  to { background-position: 100% 0; }
}
```

### 4. Beam Input (Form Fields)

```css
.optical-input {
  background: var(--layer-coating-bg);
  backdrop-filter: var(--layer-coating-blur);
  border: 1px solid var(--layer-coating-border);
  border-radius: 8px;
  padding: 10px 14px;
  font-family: 'Space Grotesk', sans-serif;
  font-size: var(--text-base);
  color: var(--medium-absolute);
  transition: all 120ms ease;
}
.optical-input:focus {
  outline: none;
  border-color: var(--laser-primary);
  box-shadow: 0 0 0 3px rgba(67,97,206,0.12), var(--layer-coating-shadow);
  background: var(--layer-glass-bg);  /* Thickens on focus */
}
.optical-input::placeholder { color: rgba(6,16,33,0.35); }
```

### 5. Laser Button (Primary Actions)

```css
.optical-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px 24px;
  font-family: 'Space Grotesk', sans-serif;
  font-size: var(--text-sm);
  font-weight: 600;
  border-radius: 8px;
  border: none;
  cursor: pointer;
  position: relative;
  overflow: hidden;
  /* Coherent beam effect */
  background: linear-gradient(135deg, var(--laser-primary), var(--laser-primary-dim));
  color: white;
  box-shadow: 
    0 2px 8px rgba(55,81,178,0.35),
    inset 0 1px 0 rgba(255,255,255,0.2);
  transition: all 100ms ease;
}
.optical-btn::before {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, transparent 40%, rgba(255,255,255,0.15) 50%, transparent 60%);
  transform: translateX(-100%);
  transition: transform 400ms ease;
}
.optical-btn:hover::before { transform: translateX(100%); }
.optical-btn:active { transform: scale(0.98); }
.optical-btn:focus-visible { outline: 2px solid var(--laser-primary); outline-offset: 2px; }
```

**Variants:**
- `.optical-btn--calibration` → cyan gradient (secondary)
- `.optical-btn--signal-fail` → red gradient (destructive)
- `.optical-btn--coating` → `--layer-glass` bg, laser text (ghost)

### 6. Interference Table (Data Display)

```css
.optical-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-family: 'JetBrains Mono', monospace;
  font-size: var(--text-sm);
}
.optical-table th {
  background: var(--layer-air-bg);
  backdrop-filter: var(--layer-air-blur);
  padding: 10px 14px;
  text-align: left;
  font-weight: 600;
  font-size: var(--text-2xs);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: rgba(6,16,33,0.5);
  border-bottom: 1px solid var(--layer-air-border);
}
.optical-table td {
  padding: 10px 14px;
  border-bottom: 1px solid var(--layer-air-border);
  background: transparent;  /* Inherits card bg */
  transition: background 100ms ease;
}
.optical-table tbody tr:hover td {
  background: rgba(67,97,206,0.03);  /* Beam highlight */
}
.optical-table tbody tr:last-child td { border-bottom: none; }
```

### 7. Diffraction Badge (Status)

```css
.optical-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  font-family: 'Space Grotesk', sans-serif;
  font-size: var(--text-2xs);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  border-radius: 6px;
  /* Diffraction grating lines */
  background-image: repeating-linear-gradient(
    45deg,
    transparent,
    transparent 2px,
    rgba(255,255,255,0.1) 2px,
    rgba(255,255,255,0.1) 4px
  );
}
.optical-badge--pass { background: var(--signal-pass); color: white; }
.optical-badge--warn { background: var(--signal-warn); color: white; }
.optical-badge--fail { background: var(--signal-fail); color: white; }
.optical-badge--info { background: var(--signal-info); color: white; }
```

---

## Motion: Coherent Optics

| Interaction | Duration | Easing | Optical Analogy |
|-------------|----------|--------|-----------------|
| Layer entrance (modal, dropdown) | 280ms | `cubic-bezier(0.2, 0.8, 0.2, 1)` | Lens focusing |
| Layer exit | 180ms | `cubic-bezier(0.4, 0, 0.2, 1)` | Defocusing |
| Hover state change | 100ms | `ease-out` | Index shift |
| Focus ring bloom | 120ms | `ease-out` | Coherence buildup |
| Button beam sweep | 400ms | `ease` | Pulse propagation |
| Prism caustic drift | 8s | `linear` | Dispersion |
| Page load stagger | 400ms total | cascaded 60ms | Beam alignment sequence |

**Reduced motion**: All animations → 0.01ms except prism drift (paused).

---

## Responsive: Adaptive Optics

| Breakpoint | Sidebar | Content Rail | Grid |
|------------|---------|--------------|------|
| `< 640px` | Drawer (layer-fluid) | Full width, 16px margins | 4px base |
| `640-1024px` | Collapsed (96px) | 32px margins | 4px base |
| `> 1024px` | Expanded (280px) | 32px margins, max 1280px | 4px base |

---

## Accessibility: Calibration Standards

- **Contrast**: All text ≥ 4.5:1 on layer backgrounds (tested per layer)
- **Focus**: 2px laser-primary ring, 2px offset — visible on all layers
- **Motion**: `prefers-reduced-motion` disables all but prism drift
- **Color-blind**: Semantic states use shape + label, not color alone
- **High contrast mode**: Layers become opaque, borders 2px

---

## Implementation Order

1. **Tokens** — CSS custom properties for layers, colors, type, spacing
2. **Base** — Reset, fonts, scrollbar, selection, focus-visible
3. **Layers** — Utility classes: `.layer-vacuum` through `.layer-prism`
4. **Components** — Card, Input, Button, Table, Badge, Modal, Dropdown
5. **Layout** — Sidebar, Header, Page template, Grid utilities
6. **Pages** — Login, Dashboard (admin/student), Settings, Forms
7. **Polish** — Caustics, beam sweeps, interference patterns, stagger

---

## Design Decisions Log

| Decision | Rationale |
|----------|-----------|
| Space Grotesk + JetBrains Mono | Technical, legible, distinct personalities — not generic Inter/Roboto |
| Left-optical alignment | Engineering drawings align to reference edge; reinforces "optical bench" |
| IOR-based layer system | Glassmorphism with physics — depth means something |
| No emoji anywhere | Optical components use symbols/glyphs, not emoji |
| Monospace for all data | IDs, codes, metrics are read like instrument readouts |
| Chamfered (12px) not rounded | Machined parts have chamfers; rounded is molded plastic |
| Prism caustic only on critical flows | Dispersion = attention; don't disperse everywhere |
| Single laser primary + calibration cyan | Two wavelengths = coherent system; more = noise |
| 4px base grid | λ/4 precision reference — subtle engineering humor |

---

## Anti-Patterns to Avoid

❌ Glass on glass on glass (muddy, illegible)  
❌ Uniform 16-20px radius on everything (molded plastic look)  
❌ Emoji as icons (consumer app signal)  
❌ ALL CAPS labels (default tell)  
❌ Gradient washes as decoration (no optical basis)  
❌ Centered layouts (optical bench is left-referenced)  
❌ Soft shadows everywhere (rgba(0,0,0,0.1) is not a material)  
❌ Card grids as default layout (information density > card count)

---

## Quality Gates

- [ ] All text ≥ 4.5:1 on every layer in both modes
- [ ] Focus visible on every interactive element
- [ ] `prefers-reduced-motion` respected
- [ ] No horizontal scroll at 375px
- [ ] Layer boundaries clear in high-contrast mode
- [ ] Prism caustic only on 2-3 critical flows
- [ ] No emoji in production build
- [ ] JetBrains Mono for every ID/code/metric