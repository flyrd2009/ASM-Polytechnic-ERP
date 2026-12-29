import React from "react";

export function BrandPrismLogo({ size = 40, className = "" }) {
  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 ${className}`}
      style={{ width: size, height: size }}
    >
      <img
        src="/asm-logo-mark.png"
        alt="ASM Polytechnic, Mathura"
        width={size}
        height={size}
        className="asm-logo-light w-full h-full object-contain select-none"
        draggable={false}
      />
      <img
        src="/asm-logo-mark-dark.png"
        alt="ASM Polytechnic, Mathura"
        width={size}
        height={size}
        className="asm-logo-dark w-full h-full object-contain select-none"
        draggable={false}
      />
    </span>
  );
}

export function AsmLogoFull({ height = 42, className = "" }) {
  return (
    <span className={`inline-flex items-center shrink-0 ${className}`}>
      <img
        src="/asm-logo-full.png"
        alt="ASM Polytechnic Mathura (1695) - Empowering Quality Education"
        style={{ height: `${height}px`, width: "auto", maxWidth: "100%" }}
        className="asm-logo-light object-contain select-none"
        draggable={false}
      />
      <img
        src="/asm-logo-full-dark.png"
        alt="ASM Polytechnic Mathura (1695) - Empowering Quality Education"
        style={{ height: `${height}px`, width: "auto", maxWidth: "100%" }}
        className="asm-logo-dark object-contain select-none"
        draggable={false}
      />
    </span>
  );
}

const ICON_PATHS = {
  dashboard: (active) =>
    active ? (
      <>
        <rect x="3.5" y="3.5" width="7" height="7" rx="2.2" fill="currentColor" stroke="none" />
        <rect x="13.5" y="3.5" width="7" height="7" rx="2.2" fill="currentColor" stroke="none" opacity="0.82" />
        <rect x="3.5" y="13.5" width="7" height="7" rx="2.2" fill="currentColor" stroke="none" opacity="0.82" />
        <rect x="13.5" y="13.5" width="7" height="7" rx="2.2" fill="currentColor" stroke="none" opacity="0.68" />
      </>
    ) : (
      <>
        <rect x="3.5" y="3.5" width="7" height="7" rx="2.2" />
        <rect x="13.5" y="3.5" width="7" height="7" rx="2.2" />
        <rect x="3.5" y="13.5" width="7" height="7" rx="2.2" />
        <rect x="13.5" y="13.5" width="7" height="7" rx="2.2" />
      </>
    ),
  pie: () => (
    <>
      <path d="M21 12A9 9 0 1 1 12 3v9h9Z" />
      <path d="M15 3.5A9 9 0 0 1 20.5 9H15V3.5Z" />
    </>
  ),
  wallet: () => (
    <>
      <rect x="3" y="6" width="18" height="13" rx="3" />
      <path d="M16 12.5h5" />
      <circle cx="16.5" cy="12.5" r="0.8" fill="currentColor" stroke="none" />
      <path d="M6.5 6V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v1" />
    </>
  ),
  settings: () => (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 .92-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51.92H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
    </>
  ),
  logout: () => (
    <>
      <path d="M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3" />
      <path d="M16 17l5-5-5-5" />
      <path d="M21 12H9" />
    </>
  ),
  search: () => (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.8-3.8" />
    </>
  ),
  bell: () => (
    <>
      <path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8Z" />
      <path d="M10.5 20a1.8 1.8 0 0 0 3 0" />
    </>
  ),
  chevronDown: () => <path d="M6 9l6 6 6-6" />,
  chevronRight: () => <path d="M9 6l6 6-6 6" />,
  chevronLeft: () => <path d="M15 6l-6 6 6 6" />,
  plus: () => (
    <>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </>
  ),
  plusCircle: () => (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v8" />
      <path d="M8 12h8" />
    </>
  ),
  card: () => (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
      <path d="M3 10h18" />
      <path d="M7 14.5h4" />
    </>
  ),
  download: () => (
    <>
      <path d="M12 4v11" />
      <path d="M8 11l4 4 4-4" />
      <path d="M5 19h14" />
    </>
  ),
  users: () => (
    <>
      <circle cx="9.5" cy="8.5" r="3" />
      <path d="M4 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5" />
      <circle cx="16.5" cy="9.5" r="2.2" />
      <path d="M16 14c2.4.2 4 1.8 4 4.2" />
    </>
  ),
  graduation: () => (
    <>
      <path d="M2.5 9.5L12 5l9.5 4.5L12 14 2.5 9.5Z" />
      <path d="M6.5 11.5v4.3c0 1.3 2.5 2.7 5.5 2.7s5.5-1.4 5.5-2.7v-4.3" />
      <path d="M21 10.5V16" />
    </>
  ),
  checkSquare: () => (
    <>
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <path d="M8.5 12.2l2.5 2.5 4.8-5.2" />
    </>
  ),
  book: () => (
    <>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v16H6.5A2.5 2.5 0 0 0 4 21.5v-16Z" />
      <path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H19" />
    </>
  ),
  syllabus: () => (
    <>
      <path d="M6 3.5h9l4 4v13H6a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2Z" />
      <path d="M8.5 11h7" />
      <path d="M8.5 15h5" />
    </>
  ),
  leave: () => (
    <>
      <rect x="4" y="5" width="16" height="15" rx="3" />
      <path d="M8.5 3v4" />
      <path d="M15.5 3v4" />
      <path d="M8.5 12h7" />
      <path d="M8.5 15.5h4.5" />
    </>
  ),
  calendar: () => (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
      <path d="M3.5 9.5h17" />
      <path d="M8.5 3v3.5" />
      <path d="M15.5 3v3.5" />
    </>
  ),
  gallery: () => (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
      <circle cx="9" cy="10" r="1.5" />
      <path d="M4.5 17.5l4.8-4.5 3.7 3.5 2.5-2.3 4 3.3" />
    </>
  ),
  notice: () => (
    <>
      <path d="M4 13.5V10a1 1 0 0 1 1-1h3l8-4v14l-8-4H5a1 1 0 0 1-1-1.5Z" />
      <path d="M8.5 15l1.2 4.5" />
      <path d="M19 9.5a3.5 3.5 0 0 1 0 5" />
    </>
  ),
  trending: () => (
    <>
      <path d="M4 17l5-5 4 3.5 7-7.5" />
      <path d="M15.5 8H20v4.5" />
    </>
  ),
  award: () => (
    <>
      <circle cx="12" cy="9.5" r="5" />
      <path d="M9.2 13.8L8 20.5l4-2 4 2-1.2-6.7" />
    </>
  ),
  library: () => (
    <>
      <path d="M3.5 9L12 4l8.5 5H3.5Z" />
      <path d="M6 10v7" />
      <path d="M10 10v7" />
      <path d="M14 10v7" />
      <path d="M18 10v7" />
      <path d="M3.5 19.5h17" />
    </>
  ),
  shield: () => (
    <>
      <path d="M12 3.5l7.5 3v5.4c0 4.6-3.1 7.6-7.5 9.1-4.4-1.5-7.5-4.5-7.5-9.1V6.5L12 3.5Z" />
      <path d="M9 12l2 2 4-4" />
    </>
  ),
  user: () => (
    <>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 19.5c0-3.3 3.1-5.5 7-5.5s7 2.2 7 5.5" />
    </>
  ),
  palette: () => (
    <>
      <path d="M12 3.5a8.5 8.5 0 1 0 0 17 2.2 2.2 0 0 0 2.2-2.2c0-.6-.2-1.1-.6-1.5-.4-.4-.6-.9-.6-1.4a2 2 0 0 1 2-2h2.2a3.3 3.3 0 0 0 3.3-3.3C20.5 6.4 16.7 3.5 12 3.5Z" />
      <circle cx="8" cy="11" r="1" fill="currentColor" stroke="none" />
      <circle cx="10.5" cy="7.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="15" cy="8" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  sun: () => (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4" />
    </>
  ),
  moon: () => <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" />,
  menu: () => (
    <>
      <path d="M4 7h16" />
      <path d="M4 12h16" />
      <path d="M4 17h11" />
    </>
  ),
  x: () => (
    <>
      <path d="M6 6l12 12" />
      <path d="M18 6L6 18" />
    </>
  ),
  reset: () => (
    <>
      <path d="M4 12a8 8 0 1 1 2.3 5.6" />
      <path d="M4 7v5h5" />
    </>
  ),
};

export function Icon({ name = "dashboard", size = 20, active = false, strokeWidth = 1.65, className = "" }) {
  const renderer = ICON_PATHS[name] || ICON_PATHS.dashboard;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {renderer(active)}
    </svg>
  );
}