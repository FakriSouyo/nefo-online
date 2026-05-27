/**
 * BootingScreen — loading indicator shown while Database_Service initializes.
 *
 * Per Req 1.5, the application MUST display a loading indicator and MUST
 * NOT display the Login or Initial_Setup_Flow page while the database is
 * being opened or migrated. Main process routing (task 1.8) parks the
 * renderer on `/booting` until `Database_Service.init()` resolves.
 *
 * This screen is intentionally pure-presentational and does not invoke any
 * IPC channel — the database may not be ready yet.
 *
 * @see design.md §Startup Sequence
 * @see Requirements 1.5
 */
export function BootingScreen(): JSX.Element {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <div className="mx-auto mb-4 inline-flex items-center justify-center">
        <span className="loading loading-spinner loading-lg text-primary" />
      </div>
      <h1 className="text-lg font-semibold">Starting NEFO POS</h1>
      <p className="mt-2 text-sm opacity-70">
        Preparing the local database. This usually takes a few seconds.
      </p>
    </div>
  );
}
