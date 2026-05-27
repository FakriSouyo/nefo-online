/**
 * NEFO daisyUI theme palette.
 *
 * Single source of truth for the renderer (TypeScript side). The same values
 * are mirrored in `tailwind.config.cjs` because Tailwind's config is CommonJS
 * and cannot `require` a `.ts` module without an extra loader. Any change here
 * MUST be reflected in `tailwind.config.cjs`.
 *
 * See design.md §Build and Packaging.
 *
 * Identity: NEFO blue (#1784cb) on white (Req 25.1, 25.2).
 */
export const nefoTheme = {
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
} as const;

export type NefoThemeKey = keyof typeof nefoTheme;
export type NefoThemePalette = typeof nefoTheme;
