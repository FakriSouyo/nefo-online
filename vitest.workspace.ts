import { defineWorkspace } from 'vitest/config';
import path from 'node:path';

/**
 * Vitest workspace — three logical projects (design §Testing Strategy):
 *
 *   - `unit`        — fast pure-function tests in `*.test.ts` / `*.test.tsx`
 *                     (excluding the property and integration variants).
 *   - `property`    — fast-check property tests in `*.property.test.ts` with
 *                     a longer timeout (100+ runs of a generator can exceed
 *                     the default 5s budget).
 *   - `integration` — IPC → Service → Prisma round trips in
 *                     `*.integration.test.ts` against a temporary on-disk
 *                     SQLite. Migrations and printer backends are slow, so
 *                     these get the most generous timeout.
 *
 * Splitting per-project configs keeps layer-specific timeouts from leaking
 * into the unit suite and lets a CI job target a single layer with
 * `vitest --project property` (or via the `test:property` npm script).
 */

const sharedAliases = {
  '@shared': path.resolve(__dirname, 'src/shared'),
};

const baseExclude = [
  '**/node_modules/**',
  '**/dist/**',
  '**/dist-electron/**',
  '**/dist-renderer/**',
  '**/dist-types/**',
];

const propertyInclude = ['src/**/*.property.test.ts'];
const integrationInclude = ['src/**/*.integration.test.ts'];
const unitInclude = ['src/**/*.test.ts', 'src/**/*.test.tsx'];

export default defineWorkspace([
  {
    resolve: { alias: sharedAliases },
    test: {
      name: 'unit',
      environment: 'node',
      include: unitInclude,
      exclude: [...baseExclude, ...propertyInclude, ...integrationInclude],
      testTimeout: 5_000,
      // Phase 1 has no unit tests yet — most ship in later phases. Keep
      // the suite green so the CI green-light isn't gated on tests we
      // haven't written yet.
      passWithNoTests: true,
    },
  },
  {
    resolve: { alias: sharedAliases },
    test: {
      name: 'property',
      environment: 'node',
      include: propertyInclude,
      exclude: baseExclude,
      testTimeout: 30_000,
      hookTimeout: 30_000,
      passWithNoTests: true,
    },
  },
  {
    resolve: { alias: sharedAliases },
    test: {
      name: 'integration',
      environment: 'node',
      include: integrationInclude,
      exclude: baseExclude,
      testTimeout: 60_000,
      hookTimeout: 60_000,
      passWithNoTests: true,
    },
  },
]);
