/** @type {import('tailwindcss').Config} */
export default {
  content:  ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        /* ChargeX brand tokens — aligned with Customer Portal */
        chargex: {
          red: '#DC2626',
          yellow: '#FDE047',
          darkred: '#B91C1C',
          black: '#0F0F0F',
        },
        brand: {
          50:  '#fff5f5',
          100: '#ffe3e3',
          200: '#ffbdbd',
          300: '#ff8787',
          400: '#f95959',
          500: '#DC2626',
          600: '#DC2626',
          700: '#B91C1C',
          800: '#7d1218',
          900: '#5f0e12',
        },
        /* Theme-aware surfaces via CSS variables (see index.css) */
        surface: {
          950: 'rgb(var(--surface-950) / <alpha-value>)',
          900: 'rgb(var(--surface-900) / <alpha-value>)',
          850: 'rgb(var(--surface-850) / <alpha-value>)',
          800: 'rgb(var(--surface-800) / <alpha-value>)',
          750: 'rgb(var(--surface-750) / <alpha-value>)',
          700: 'rgb(var(--surface-700) / <alpha-value>)',
          650: 'rgb(var(--surface-650) / <alpha-value>)',
          600: 'rgb(var(--surface-600) / <alpha-value>)',
        },
        content: {
          DEFAULT: 'rgb(var(--content) / <alpha-value>)',
          muted: 'rgb(var(--content-muted) / <alpha-value>)',
          subtle: 'rgb(var(--content-subtle) / <alpha-value>)',
          inverse: 'rgb(var(--content-inverse) / <alpha-value>)',
        },
        accent: {
          200: '#c9ced2',
          300: '#d1d5d9',
          400: '#A3A9AE',
          500: '#7f8589',
          600: '#5B5A5F',
          700: '#44434a',
          800: '#3a3a40',
        },
      },
      boxShadow: {
        'soft': 'var(--shadow-soft)',
        'glow': '0 0 20px -5px rgba(220, 38, 38, 0.4)',
        'glow-sm': '0 0 10px -2px rgba(220, 38, 38, 0.3)',
        'glow-lg': '0 0 30px -5px rgba(220, 38, 38, 0.5)',
        'card': 'var(--shadow-card)',
        'card-hover': '0 8px 30px -5px rgba(0, 0, 0, 0.5), 0 4px 12px -2px rgba(0, 0, 0, 0.3)',
        'elevated': '0 10px 40px -10px rgba(0, 0, 0, 0.5)',
        'brand': '0 4px 20px -5px rgba(220, 38, 38, 0.4)',
        'brand-hover': '0 6px 25px -5px rgba(185, 28, 28, 0.5)',
        'input': '0 0 0 3px rgba(220, 38, 38, 0.15)',
        'input-focus': '0 0 0 4px rgba(220, 38, 38, 0.25)',
      },
      animation: {
        // ── Enhanced Animation System ──────────────────────────────────────
        'pulse-slow':    'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'pulse-brand':   'pulseBrand 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'fade-in':       'fadeIn 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
        'fade-in-up':    'fadeInUp 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
        'fade-in-down':  'fadeInDown 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
        'slide-up':      'slideUp 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
        'slide-down':    'slideDown 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
        'slide-right':   'slideRight 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
        'scale-in':      'scaleIn 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
        'bounce-soft':   'bounceSoft 0.5s cubic-bezier(0.68, -0.55, 0.265, 1.55)',
        'shimmer':       'shimmer 2s linear infinite',
        'spin-slow':     'spin 3s linear infinite',
        'count-up':      'countUp 0.6s cubic-bezier(0.16, 1, 0.3, 1)',
        'float':         'float 3s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        fadeInUp: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        fadeInDown: {
          '0%': { opacity: '0', transform: 'translateY(-10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(16px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideDown: {
          '0%': { opacity: '0', transform: 'translateY(-8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideRight: {
          '0%': { opacity: '0', transform: 'translateX(-8px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.95)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        bounceSoft: {
          '0%, 100%': { transform: 'scale(1)' },
          '50%': { transform: 'scale(1.05)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        pulseBrand: {
          '0%, 100%': { opacity: '1', boxShadow: '0 0 0 0 rgba(220, 38, 38, 0.4)' },
          '50%': { opacity: '0.9', boxShadow: '0 0 0 8px rgba(220, 38, 38, 0)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-6px)' },
        },
      },
      backgroundImage: {
        'grid-pattern': "url(\"data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32' width='32' height='32' fill='none' stroke='rgb(148 163 184 / 0.04)'%3e%3cpath d='M0 .5H31.5V32'/%3e%3c/svg%3e\")",
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'gradient-conic': 'conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))',
        'shimmer': 'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.08) 50%, transparent 100%)',
      },
      transitionTimingFunction: {
        'premium': 'cubic-bezier(0.16, 1, 0.3, 1)',
        'bounce-soft': 'cubic-bezier(0.68, -0.55, 0.265, 1.55)',
      },
      transitionDuration: {
        '250': '250ms',
        '350': '350ms',
        '400': '400ms',
      },
    },
  },
  plugins: [
    function({ addComponents, addUtilities }) {
      // ── Premium UI Utilities ─────────────────────────────────────────
      addUtilities({
        '.text-shadow': {
          'text-shadow': '0 2px 4px rgba(0, 0, 0, 0.3)',
        },
        '.text-shadow-sm': {
          'text-shadow': '0 1px 2px rgba(0, 0, 0, 0.2)',
        },
        '.text-gradient-brand': {
          'background': 'linear-gradient(135deg, #DC2626 0%, #B91C1C 100%)',
          '-webkit-background-clip': 'text',
          '-webkit-text-fill-color': 'transparent',
          'background-clip': 'text',
        },
        '.bg-gradient-premium': {
          'background': 'linear-gradient(145deg, rgb(var(--surface-800) / 0.9) 0%, rgb(var(--surface-900) / 0.95) 100%)',
        },
        '.bg-gradient-card': {
          'background': 'linear-gradient(145deg, rgb(var(--surface-700) / 0.5) 0%, rgb(var(--surface-800) / 0.8) 100%)',
        },
        '.backdrop-blur-premium': {
          'backdrop-filter': 'blur(20px) saturate(180%)',
          '-webkit-backdrop-filter': 'blur(20px) saturate(180%)',
        },
      });
    },
  ],
};
