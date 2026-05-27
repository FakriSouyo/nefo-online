// Bundles the Electron main process entry with esbuild.
// Externalized native/electron-only modules are resolved at runtime against
// the unpacked node_modules. (Design §Main Build.)
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const watch = process.argv.includes('--watch');

/** @type {import('esbuild').BuildOptions} */
const options = {
  entryPoints: [path.join(root, 'src/main/index.ts')],
  outfile: path.join(root, 'dist-electron/main/index.js'),
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node20',
  sourcemap: true,
  logLevel: 'info',
  external: [
    'electron',
    '@prisma/client',
    '.prisma/client',
    '@prisma/internals',
    '@prisma/migrate',
    '@prisma/prisma-schema-wasm',
    'argon2',
    'node-thermal-printer',
    'electron-pos-printer',
    'pdf-lib',
  ],
  alias: {
    '@shared': path.join(root, 'src/shared'),
  },
};

if (watch) {
  const ctx = await (await import('esbuild')).context(options);
  await ctx.watch();
  console.log('[build-main] watching for changes…');
} else {
  await build(options);
}
