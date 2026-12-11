/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'rgb(var(--fb-bg) / <alpha-value>)',
        surface: 'rgb(var(--fb-surface) / <alpha-value>)',
        'surface-2': 'rgb(var(--fb-surface-2) / <alpha-value>)',
        ink: 'rgb(var(--fb-ink) / <alpha-value>)',
        muted: 'rgb(var(--fb-muted) / <alpha-value>)',
        line: 'rgb(var(--fb-line) / <alpha-value>)',
        primary: 'rgb(var(--fb-primary) / <alpha-value>)',
        'primary-ink': 'rgb(var(--fb-primary-ink) / <alpha-value>)',
        accent: 'rgb(var(--fb-accent) / <alpha-value>)',
        'accent-soft': 'rgb(var(--fb-accent-soft) / <alpha-value>)',
        'accent-ink': 'rgb(var(--fb-accent-ink) / <alpha-value>)',
        success: 'rgb(var(--fb-success) / <alpha-value>)',
        warning: 'rgb(var(--fb-warning) / <alpha-value>)',
        danger: 'rgb(var(--fb-danger) / <alpha-value>)',
        lapis: '#1C5D75',
        papyrus: '#F3E5CC',
        tea: '#B66A2C',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        arabic: ['Cairo', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 12px 34px -18px rgba(18, 55, 54, .35)',
        lift: '0 22px 50px -22px rgba(18, 55, 54, .42)',
        glow: '0 12px 36px -12px rgba(217, 122, 43, .38)',
      },
      borderRadius: {
        '4xl': '2rem',
        '5xl': '2.75rem',
      },
      keyframes: {
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-7px)' } },
        steam: {
          '0%': { transform: 'translateY(8px) scaleX(.8)', opacity: '0' },
          '20%': { opacity: '.75' },
          '100%': { transform: 'translateY(-52px) scaleX(1.35) rotate(6deg)', opacity: '0' },
        },
        ripple: {
          '0%': { transform: 'scale(.25)', opacity: '.85' },
          '100%': { transform: 'scale(1.6)', opacity: '0' },
        },
        trayIn: {
          '0%': { transform: 'translateY(90px) scale(.92)', opacity: '0' },
          '100%': { transform: 'translateY(0) scale(1)', opacity: '1' },
        },
        popIn: { '0%': { transform: 'scale(.9)', opacity: '0' }, '100%': { transform: 'scale(1)', opacity: '1' } },
        wobble: { '0%,100%': { transform: 'rotate(-3deg)' }, '50%': { transform: 'rotate(3deg)' } },
        shimmer: { '0%': { backgroundPosition: '-180% 0' }, '100%': { backgroundPosition: '180% 0' } },
      },
      animation: {
        float: 'float 4.5s ease-in-out infinite',
        steam: 'steam 2.8s ease-out infinite',
        ripple: 'ripple .9s ease-out forwards',
        'tray-in': 'trayIn .65s cubic-bezier(.2,.9,.25,1) both',
        'pop-in': 'popIn .3s ease-out both',
        wobble: 'wobble 1.4s ease-in-out infinite',
        shimmer: 'shimmer 2.5s linear infinite',
      },
    },
  },
  plugins: [],
};
