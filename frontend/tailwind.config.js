/** @type {import('tailwindcss').Config} */
export default {
  future: {
    hoverOnlyWhenSupported: true,
  },
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: 'var(--color-bg-canvas)',
        surface: 'var(--color-bg-surface)',
        subtle: 'var(--color-bg-subtle)',
        inverse: {
          DEFAULT: 'var(--color-bg-inverse)',
          elevated: 'var(--color-bg-inverse-elevated)',
          border: 'var(--color-border-inverse)',
        },
        ink: {
          primary: 'var(--color-text-primary)',
          secondary: 'var(--color-text-secondary)',
          muted: 'var(--color-text-muted)',
          inverse: 'var(--color-text-inverse)',
          'inverse-muted': 'var(--color-text-inverse-muted)',
        },
        line: {
          subtle: 'var(--color-border-subtle)',
          input: 'var(--color-border-input)',
        },
        accent: {
          solid: 'var(--color-accent-solid)',
          hover: 'var(--color-accent-hover)',
          subtle: 'var(--color-accent-subtle)',
          text: 'var(--color-accent-text)',
        },
        gold: {
          solid: 'var(--color-gold-solid)',
          hover: 'var(--color-gold-hover)',
          onDark: 'var(--color-gold-on-dark)',
          subtle: 'var(--color-gold-subtle)',
        },
        status: {
          'success-bg': 'var(--color-status-success-bg)',
          'success-text': 'var(--color-status-success-text)',
          'warning-bg': 'var(--color-status-warning-bg)',
          'warning-text': 'var(--color-status-warning-text)',
          'danger-bg': 'var(--color-status-danger-bg)',
          'danger-text': 'var(--color-status-danger-text)',
        },
      },
      fontFamily: {
        display: ['"Barlow Condensed"', 'sans-serif'],
        sans: ['"DM Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        surface: '0 0 0 1px rgba(16, 23, 41, 0.08), 0 1px 2px rgba(16, 23, 41, 0.05)',
        elevated: '0 0 0 1px rgba(16, 23, 41, 0.08), 0 10px 28px -8px rgba(9, 17, 38, 0.16)',
        drawer: '-12px 0 32px -12px rgba(9, 17, 38, 0.28)',
      },
    },
  },
  plugins: [],
};
