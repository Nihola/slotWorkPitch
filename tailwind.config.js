/**
 * Design tokens. Theme-dependent values (surfaces, borders, accessible text colours) are CSS variables set in src/index.css,
 * so one class works in light and dark mode. Accent colours are fixed.
 */
const v = name => `rgb(var(--${name}) / <alpha-value>)`
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  // Hover styles only on devices that can hover, so taps on phones don't leave cards stuck "hovered"
  future: { hoverOnlyWhenSupported: true },
  theme: { extend: {
    fontFamily: { sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'] },
    colors: {
      ink: '#0B1030', brand: '#3B5BFF', violet: '#7C4DFF', mint: '#14B87E', lav: '#F3F2FF',
      // surfaces
      canvas: v('canvas'), surface: v('surface'), raised: v('raised'), line: v('line'), 'line-strong': v('line-strong'),
      // accessible foregrounds and fills (WCAG AA in both themes)
      muted: 'var(--muted)', brandfg: 'var(--brandfg)', mintfg: 'var(--mintfg)', amberfg: 'var(--amberfg)', redfg: 'var(--redfg)', cyanfg: 'var(--cyanfg)', skyfg: 'var(--skyfg)', violetfg: 'var(--violetfg)',
      mintfill: 'var(--mintfill)', amberfill: 'var(--amberfill)', redfill: 'var(--redfill)',
    },
    borderRadius: { '4xl': '2rem' },
    boxShadow: {
      soft: '0 1px 2px rgb(11 16 48 / .04), 0 4px 16px -4px rgb(11 16 48 / .08)',
      lift: '0 2px 4px rgb(11 16 48 / .05), 0 16px 32px -8px rgb(11 16 48 / .16)',
      glow: '0 8px 28px -6px rgb(59 91 255 / .55)',
    },
    transitionTimingFunction: { spring: 'cubic-bezier(.2,.9,.3,1.2)', out: 'cubic-bezier(.16,1,.3,1)' },
    keyframes: {
      'fade-up': { from: { opacity: '0', transform: 'translateY(12px)' }, to: { opacity: '1', transform: 'none' } },
      'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
      'scale-in': { from: { opacity: '0', transform: 'scale(.96)' }, to: { opacity: '1', transform: 'none' } },
      'toast-in': { from: { opacity: '0', transform: 'translateY(16px) scale(.96)' }, to: { opacity: '1', transform: 'none' } },
      shimmer: { from: { backgroundPosition: '200% 0' }, to: { backgroundPosition: '-200% 0' } },
      float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-8px)' } },
      'draw-check': { from: { strokeDashoffset: '24' }, to: { strokeDashoffset: '0' } },
      blob: { '0%,100%': { transform: 'translate(0,0) scale(1)' }, '33%': { transform: 'translate(30px,-20px) scale(1.08)' }, '66%': { transform: 'translate(-20px,20px) scale(.95)' } },
    },
    animation: {
      'fade-up': 'fade-up .5s cubic-bezier(.16,1,.3,1) both',
      'fade-in': 'fade-in .4s ease-out both',
      'scale-in': 'scale-in .25s cubic-bezier(.16,1,.3,1) both',
      'toast-in': 'toast-in .35s cubic-bezier(.2,.9,.3,1.2) both',
      float: 'float 6s ease-in-out infinite',
      'draw-check': 'draw-check .4s .1s ease-out both',
      blob: 'blob 18s ease-in-out infinite',
    },
  } },
  plugins: [],
}
