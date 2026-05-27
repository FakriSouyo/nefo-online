// Bundles the Electron preload script with esbuild.
// The preload runs in an isolated world so it must not import from the
// renderer or main entry trees. (Design §Main Build, §IPC Boundary.)
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const watch = process.argv.includes('--watch');

/** @type {import('esbuild').BuildOptions} */
const options = {
  entryPoints: [path.join(root, 'src/preload/index.ts')],
  outfile: path.join(root, 'dist-electron/preload/index.js'),
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node20',
  sourcemap: true,
  logLevel: 'info',
  external: ['electron'],
  alias: {
    '@shared': path.join(root, 'src/shared'),
  },
};

if (watch) {
  const ctx = await (await import('esbuild')).context(options);
  await ctx.watch();
  console.log('[build-preload] watching for changes…');
} else {
  await build(options);
}
