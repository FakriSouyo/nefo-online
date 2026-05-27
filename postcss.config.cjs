/* eslint-env node */
/**
 * PostCSS pipeline for the renderer build.
 *
 * Vite picks this config up from the repository root regardless of the
 * `root: src/renderer` setting in `vite.config.ts`, so Tailwind compiles
 * `src/renderer/styles/tailwind.css` correctly.
 */
module.exports = {
  plugins: {
    tailwindcss: { config: './tailwind.config.cjs' },
    autoprefixer: {},
  },
};
