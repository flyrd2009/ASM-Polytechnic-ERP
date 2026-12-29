/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx}",
  ],
  // Disable unused features for smaller CSS
  corePlugins: {
    // Disable preflight since we have our own reset
    preflight: false,
  },
  theme: {
    extend: {
      // Custom colors using CSS variables for theming
      colors: {
        brand: {
          primary: 'var(--brand-primary)',
          'primary-dark': 'var(--brand-primary-dark)',
          header: 'var(--brand-header-bg)',
          'header-text': 'var(--brand-header-text)',
        },
        erp: {
          card: 'var(--card-bg)',
          border: 'var(--card-border)',
          'border-hover': 'var(--card-border-hover)',
          page: 'var(--page-bg)',
          sidebar: 'var(--sidebar-bg)',
          'sidebar-border': 'var(--sidebar-border)',
          input: 'var(--input-border)',
          'input-focus': 'var(--input-border-focus)',
          'input-bg': 'var(--input-bg)',
          'text-primary': 'var(--text-primary)',
          'text-secondary': 'var(--text-secondary)',
          'text-muted': 'var(--text-muted)',
        },
      },
      // Custom spacing scale
      spacing: {
        '18': '4.5rem',
        '88': '22rem',
        '128': '32rem',
      },
      // Custom border radius
      borderRadius: {
        'card': 'var(--card-radius)',
        'card-sm': 'var(--card-radius-sm)',
      },
      // Custom box shadows
      boxShadow: {
        'card': 'var(--card-shadow)',
        'card-hover': 'var(--card-shadow-hover)',
        'card-active': 'var(--card-shadow-active)',
        'focus': 'var(--focus-ring)',
      },
      // Custom transitions
      transitionDuration: {
        'fast': '120ms',
        'base': '180ms',
        'slow': '250ms',
      },
      transitionTimingFunction: {
        'ease': 'ease',
      },
      // Font family using system fonts for performance
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
      },
      // Animation keyframes
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'slide-up': {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-down': {
          '0%': { opacity: '0', transform: 'translateY(-10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'scale-in': {
          '0%': { opacity: '0', transform: 'scale(0.95)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        'spin': {
          'to': { transform: 'rotate(360deg)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 150ms ease-out',
        'slide-up': 'slide-up 200ms ease-out',
        'slide-down': 'slide-down 150ms ease-out',
        'scale-in': 'scale-in 150ms ease-out',
        'spin': 'spin 1s linear infinite',
      },
    },
  },
  plugins: [],
  // Safari 15.4+ supports modern CSS, so we can use modern features
  future: {
    hoverOnlyWhenSupported: true,
  },
};