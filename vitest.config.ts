import { defineConfig } from 'vitest/config';
import path from 'node:path';

/**
 * Root Vitest config.
 *
 * Multi-project layout lives in `vitest.workspace.ts`. This root config is
 * responsible only for shared resolver options (the `@shared` alias mirrors
 * the renderer's tsconfig path mapping) and for the default selection used
 * when `vitest run` is invoked without `--project`.
 *
 * The three logical layers (design §Testing Strategy) are:
 *
 *   - **unit**         — pure functions, validators, single-service methods
 *                        with the database mocked. Fast and deterministic.
 *   - **property**     — fast-check "for all" invariants from design
 *                        §Correctness Properties. Each file lives next to
 *                        the code it tests and is named `*.property.test.ts`.
 *                        Property suites need a longer timeout because
 *                        100+ runs of a generator can take a while.
 *   - **integration**  — IPC → Service → Prisma round trips against a
 *                        temporary on-disk SQLite. Files are named
 *                        `*.integration.test.ts` and also need a longer
 *                        timeout for migrations and printer backends.
 */
const sharedAliases = {
  '@shared': path.resolve(__dirname, 'src/shared'),
};

const baseInclude = ['src/**/*.test.ts', 'src/**/*.test.tsx'];
const propertyInclude = ['src/**/*.property.test.ts'];
const integrationInclude = ['src/**/*.integration.test.ts'];
const baseExclude = [
  '**/node_modules/**',
  '**/dist/**',
  '**/dist-electron/**',
  '**/dist-renderer/**',
  '**/dist-types/**',
];

export default defineConfig({
  resolve: { alias: sharedAliases },
  test: {
    include: baseInclude,
    exclude: [...baseExclude, ...propertyInclude, ...integrationInclude],
    testTimeout: 5_000,
    // The unit suite is empty in Phase 1 — tests roll in alongside the
    // services they cover. Don't fail the default `vitest run` over it.
    passWithNoTests: true,
  },
});
