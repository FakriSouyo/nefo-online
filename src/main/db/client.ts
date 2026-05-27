/**
 * Singleton PrismaClient for Main_Process services.
 *
 * Services receive the client through constructor injection (design
 * §Service Catalogue), but the client itself is a process-wide singleton so
 * the underlying SQLite handle is reused across services and across IPC
 * calls. `Database_Service.init()` calls `getPrismaClient()` after migrations
 * have been applied; subsequent callers reuse the same instance.
 *
 * The DATABASE_URL must be set in `process.env` before the first call —
 * `Database_Service.init()` is responsible for that wiring (design
 * §First-Launch Migration in Production).
 *
 * @see design.md §Folder Structure (`src/main/db/client.ts`)
 */
import { PrismaClient } from '@prisma/client';

let client: PrismaClient | undefined;

/**
 * Returns the lazily-initialized PrismaClient singleton. Repeated calls
 * return the same instance.
 *
 * @throws if `process.env.DATABASE_URL` is not set when the client is
 *   constructed for the first time. `Database_Service.init()` must run
 *   before any service touches the database.
 */
export function getPrismaClient(): PrismaClient {
  if (client === undefined) {
    if (!process.env['DATABASE_URL']) {
      throw new Error(
        '[nefo-pos] DATABASE_URL must be set before constructing PrismaClient. ' +
          'Database_Service.init() should run first.',
      );
    }
    client = new PrismaClient();
  }
  return client;
}

/**
 * Disconnects the underlying database connection. Called from the Electron
 * `before-quit` hook so the SQLite write-ahead log is flushed cleanly.
 *
 * Safe to call multiple times; subsequent calls are no-ops.
 */
export async function disconnectPrismaClient(): Promise<void> {
  if (client !== undefined) {
    await client.$disconnect();
    client = undefined;
  }
}

/**
 * Replaces the singleton with a caller-provided instance. Test-only — used
 * by integration tests that point the client at a temporary database file.
 *
 * @internal
 */
export function setPrismaClientForTesting(next: PrismaClient | undefined): void {
  client = next;
}
