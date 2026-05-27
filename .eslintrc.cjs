/* eslint-env node */
/**
 * Root ESLint config.
 *
 * Process-boundary enforcement (design §Folder Structure):
 *   - `src/renderer` MUST NOT import from `src/main` or `src/preload`.
 *   - `src/main`     MUST NOT import from `src/renderer` or `src/preload`.
 *   - `src/preload`  MUST NOT import from `src/main` or `src/renderer`.
 *   - All three MAY import from `src/shared`.
 *
 * The rules are expressed as `no-restricted-imports` patterns plus per-folder
 * overrides. They cover both relative imports (`../main/...`) and the
 * `@main`/`@renderer`/`@preload` aliases if they ever get added.
 */
const RESTRICTED = {
  renderer: [
    {
      group: ['**/src/main/**', '../main/*', '../../main/*', '../../../main/*'],
      message: 'Renderer code must not import from src/main. Use the IPC bridge (window.nefo.*).',
    },
    {
      group: ['**/src/preload/**', '../preload/*', '../../preload/*', '../../../preload/*'],
      message: 'Renderer code must not import from src/preload. Use window.nefo.*.',
    },
    {
      group: ['electron', 'fs', 'fs/*', 'node:fs', 'node:fs/*', 'path', 'node:path', 'child_process', 'node:child_process'],
      message: 'Renderer code must not import Node/Electron APIs directly. Use window.nefo.*.',
    },
  ],
  main: [
    {
      group: ['**/src/renderer/**', '../renderer/*', '../../renderer/*', '../../../renderer/*'],
      message: 'Main code must not import from src/renderer.',
    },
    {
      group: ['**/src/preload/**', '../preload/*', '../../preload/*', '../../../preload/*'],
      message: 'Main code must not import from src/preload.',
    },
  ],
  preload: [
    {
      group: ['**/src/main/**', '../main/*', '../../main/*', '../../../main/*'],
      message: 'Preload code must not import from src/main.',
    },
    {
      group: ['**/src/renderer/**', '../renderer/*', '../../renderer/*', '../../../renderer/*'],
      message: 'Preload code must not import from src/renderer.',
    },
  ],
};

/**
 * Inline-color guard for renderer component code (Req 25.1, 25.2).
 *
 * Component code MUST express colors through daisyUI/Tailwind theme tokens
 * (`bg-primary`, `text-base-100`, etc.) rather than literal hex / rgb / hsl /
 * named CSS colors. This keeps the `nefo` theme as the single source of
 * truth and lets future themes swap in without code changes.
 *
 * The rule targets string literals because that is where inline colors land
 * in JSX/TS (`style={{ color: '#1784cb' }}`, `className="text-[#1784cb]"`,
 * `borderColor: 'red'`). The theme palette files in `src/renderer/styles/**`
 * are exempt — they are the one allowed home for raw color literals.
 */
const NAMED_CSS_COLORS =
  'aqua|aquamarine|azure|beige|bisque|black|blue|blueviolet|brown|burlywood|' +
  'cadetblue|chartreuse|chocolate|coral|cornflowerblue|cornsilk|crimson|cyan|' +
  'darkblue|darkcyan|darkgoldenrod|darkgray|darkgrey|darkgreen|darkkhaki|' +
  'darkmagenta|darkolivegreen|darkorange|darkorchid|darkred|darksalmon|' +
  'darkseagreen|darkslateblue|darkslategray|darkslategrey|darkturquoise|' +
  'darkviolet|deeppink|deepskyblue|dimgray|dimgrey|dodgerblue|firebrick|' +
  'floralwhite|forestgreen|fuchsia|gainsboro|ghostwhite|gold|goldenrod|gray|' +
  'grey|green|greenyellow|honeydew|hotpink|indianred|indigo|ivory|khaki|' +
  'lavender|lavenderblush|lawngreen|lemonchiffon|lightblue|lightcoral|' +
  'lightcyan|lightgoldenrodyellow|lightgray|lightgrey|lightgreen|lightpink|' +
  'lightsalmon|lightseagreen|lightskyblue|lightslategray|lightslategrey|' +
  'lightsteelblue|lightyellow|lime|limegreen|linen|magenta|maroon|' +
  'mediumaquamarine|mediumblue|mediumorchid|mediumpurple|mediumseagreen|' +
  'mediumslateblue|mediumspringgreen|mediumturquoise|mediumvioletred|' +
  'midnightblue|mintcream|mistyrose|moccasin|navajowhite|navy|oldlace|olive|' +
  'olivedrab|orange|orangered|orchid|palegoldenrod|palegreen|paleturquoise|' +
  'palevioletred|papayawhip|peachpuff|peru|pink|plum|powderblue|purple|' +
  'rebeccapurple|red|rosybrown|royalblue|saddlebrown|salmon|sandybrown|' +
  'seagreen|seashell|sienna|silver|skyblue|slateblue|slategray|slategrey|' +
  'snow|springgreen|steelblue|tan|teal|thistle|tomato|turquoise|violet|' +
  'wheat|white|whitesmoke|yellow|yellowgreen';

const INLINE_COLOR_SYNTAX = [
  {
    selector: "Literal[value=/#(?:[0-9A-Fa-f]{3,4}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})(?![0-9A-Za-z])/]",
    message:
      'Inline hex colors are not allowed in renderer components. Use the daisyUI `nefo` theme tokens (e.g. `bg-primary`, `text-base-100`) defined in src/renderer/styles/nefo-theme.ts.',
  },
  {
    selector: "Literal[value=/(?:^|[^A-Za-z])(?:rgb|hsl)a?\\s*\\(/]",
    message:
      'Inline rgb()/rgba()/hsl()/hsla() colors are not allowed in renderer components. Use the daisyUI `nefo` theme tokens defined in src/renderer/styles/nefo-theme.ts.',
  },
  {
    selector: `Literal[value=/^(?:${NAMED_CSS_COLORS})$/i]`,
    message:
      'Inline CSS named colors are not allowed in renderer components. Use the daisyUI `nefo` theme tokens defined in src/renderer/styles/nefo-theme.ts.',
  },
];

module.exports = {
  root: true,
  parser: '@typescript-eslint/parser',
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
    ecmaFeatures: { jsx: true },
  },
  env: {
    es2022: true,
  },
  plugins: ['@typescript-eslint', 'react', 'react-hooks'],
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'plugin:react/recommended',
    'plugin:react-hooks/recommended',
    'prettier',
  ],
  settings: {
    react: { version: 'detect' },
  },
  rules: {
    'react/react-in-jsx-scope': 'off',
    '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
  },
  overrides: [
    {
      files: ['src/renderer/**/*.{ts,tsx}'],
      env: { browser: true },
      rules: {
        'no-restricted-imports': ['error', { patterns: RESTRICTED.renderer }],
        'no-restricted-syntax': ['error', ...INLINE_COLOR_SYNTAX],
      },
    },
    {
      // Theme palette files are the single source of truth for color
      // literals; they are exempt from the inline-color guard above.
      files: ['src/renderer/styles/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-syntax': 'off',
      },
    },
    {
      files: ['src/main/**/*.{ts,tsx}'],
      env: { node: true },
      rules: {
        'no-restricted-imports': ['error', { patterns: RESTRICTED.main }],
      },
    },
    {
      files: ['src/preload/**/*.{ts,tsx}'],
      env: { node: true, browser: true },
      rules: {
        'no-restricted-imports': ['error', { patterns: RESTRICTED.preload }],
      },
    },
    {
      files: ['scripts/**/*.{js,mjs,cjs}', '*.config.{js,cjs,mjs,ts}', 'vite.config.ts'],
      env: { node: true },
    },
  ],
  ignorePatterns: ['dist', 'dist-electron', 'dist-renderer', 'dist-types', 'node_modules', 'prisma/migrations'],
};
