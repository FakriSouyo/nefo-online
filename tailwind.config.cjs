/* eslint-env node */
/**
 * Tailwind config for the renderer.
 *
 * Registers daisyUI with a single custom theme `nefo` (Req 25.1) using the
 * NEFO blue / white palette from design §Build and Packaging. The palette
 * mirrors `src/renderer/styles/nefo-theme.ts`; any change to one MUST be
 * reflected in the other.
 *
 * Component code MUST consume these tokens (e.g. `bg-primary`, `text-base-100`)
 * rather than inline hex/rgb/hsl/named colors — see the `no-restricted-syntax`
 * rule in `.eslintrc.cjs`.
 */
const NEFO_THEME = {
  primary: '#1784cb',
  'primary-content': '#ffffff',
  secondary: '#0f5f99',
  accent: '#38bdf8',
  neutral: '#0f172a',
  'base-100': '#ffffff',
  'base-200': '#f8fbff',
  'base-300': '#e6f2fb',
  info: '#0ea5e9',
  success: '#22c55e',
  warning: '#f59e0b',
  error: '#ef4444',
};

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/renderer/**/*.{ts,tsx,html}'],
  theme: {
    extend: {},
  },
  plugins: [require('daisyui')],
  daisyui: {
    themes: [
      {
        nefo: NEFO_THEME,
      },
    ],
    logs: false,
  },
};
