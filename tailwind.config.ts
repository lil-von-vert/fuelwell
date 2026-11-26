import type { Config } from 'tailwindcss';

const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: v('bg'),
        surface: v('surface'),
        subtle: v('subtle'),
        line: { DEFAULT: v('line'), strong: v('line-strong') },
        good: { DEFAULT: v('good'), soft: v('good-soft') },
        carbs: v('carbs'),
        fat: v('fat'),
        protein: v('protein'),
        fiber: v('fiber'),
        ink: v('ink'),
        button: v('button'),
        gold: { DEFAULT: v('gold'), soft: v('gold-soft') },
        muted: v('muted'),
        faint: v('faint'),
        brand: { DEFAULT: v('brand'), soft: v('brand-soft'), ink: v('brand-ink') },
        water: { DEFAULT: v('water'), soft: v('water-soft') },
        move: { DEFAULT: v('move'), soft: v('move-soft') },
        score: { DEFAULT: v('score'), soft: v('score-soft') },
        warn: { DEFAULT: v('warn'), soft: v('warn-soft') },
        danger: { DEFAULT: v('danger'), soft: v('danger-soft') },
      },
      fontFamily: { sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
      borderRadius: { xl: '0.875rem', '2xl': '1.125rem', '3xl': '1.5rem' },
      boxShadow: {
        card: '0 1px 2px rgb(16 24 40 / 0.03), 0 4px 14px -6px rgb(16 24 40 / 0.06)',
        pop: '0 16px 40px -10px rgb(16 24 40 / 0.28)',
      },
      keyframes: {
        'fade-up': { from: { opacity: '0', transform: 'translateY(6px)' }, to: { opacity: '1', transform: 'none' } },
      },
      animation: { 'fade-up': 'fade-up .28s ease-out both' },
    },
  },
  plugins: [],
} satisfies Config;
