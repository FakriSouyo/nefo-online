/**
 * Electron main process entry point.
 *
 * Boots the application according to the sequence described in
 * design.md §Startup Sequence:
 *
 *   1. Create the BrowserWindow with `contextIsolation: true`,
 *      `nodeIntegration: false`, `sandbox: true`, the compiled preload
 *      bundle, and CSP headers attached at the session layer (Req 28.1,
 *      design §BrowserWindow Hardening).
 *   2. Load the renderer at `#/booting` so the loading indicator from the
 *      bundled JS is visible while the database is initialised
 *      (Req 1.5).
 *   3. Run `Database_Service.init()`. On success, count Owner rows to
 *      pick the next route — `#/login` when at least one Owner exists
 *      (Req 1.8) or `#/setup` for the Initial_Setup_Flow (Req 1.9).
 *   4. On any failure during init or owner discovery, navigate to
 *      `#/db-error?reason=…` (Req 1.6, 1.7). The bootstrap-only
 *      `app.dbError.retry` and `app.dbError.quit` channels (declared in
 *      `BOOTSTRAP_CHANNELS`) drive recovery from the renderer.
 *   5. Only register the standard IPC router *after* init resolves so no
 *      service-layer channel is reachable before the database is ready
 *      (Req 1.5, design §Allow-list Enforcement on Main Side).
 *   6. On `before-quit`, dispose the database service so SQLite's WAL is
 *      flushed cleanly.
 *
 * Hash routing is used so the same `index.html` bundle serves every
 * route — the renderer (task 1.9) wires React Router's `HashRouter`
 * over the same paths used by `loadRoute` / `navigateRoute` below.
 *
 * @see design.md §Startup Sequence, §BrowserWindow Hardening
 * @see Requirements 1.1, 1.5, 1.6, 1.7, 1.8, 1.9, 28.1
 */
import { app, BrowserWindow, ipcMain, session } from 'electron';
import path from 'node:path';

import { BOOTSTRAP_CHANNELS } from '@shared/ipc/channels';
import { Role } from '@shared/domain/enums';

import { registerIpcRouter } from './ipc/router';
import { registerServices } from './ipc/registerServices';
import { DatabaseService } from './services/database.service';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

/**
 * Vite dev server URL used in development. The renderer's
 * `vite.config.ts` pins the port to 5173 with `strictPort`, so the URL
 * is stable across runs.
 */
const RENDERER_DEV_URL = 'http://localhost:5173';
const USE_SUPABASE = process.env.NEFO_SUPABASE_MODE === '1';

/**
 * Path to the production renderer bundle, relative to the bundled
 * main-process file (`dist-electron/main/index.js`). esbuild emits the
 * main bundle as CJS so `__dirname` is available at runtime.
 */
const RENDERER_PROD_FILE = path.join(
  __dirname,
  '..',
  '..',
  'dist-renderer',
  'index.html',
);

/**
 * Content-Security-Policy header value applied to every renderer
 * response (design §BrowserWindow Hardening). Inline scripts are not
 * permitted; the renderer bundle ships pre-compiled JS only.
 */
const CSP_VALUE =
  "default-src 'self'; " +
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co; " +
  "img-src 'self' data: file: https://*.supabase.co; " +
  "media-src 'self' file:; " +
  "script-src 'self'; " +
  "style-src 'self' 'unsafe-inline'";

/** Routes used by `loadRoute` / `navigateRoute`. Documentation only. */
type AppRoute =
  | '/booting'
  | '/login'
  | '/setup'
  | `/db-error?reason=${string}`;

/* ------------------------------------------------------------------ */
/* Module state                                                        */
/* ------------------------------------------------------------------ */

/** The single BrowserWindow. v1 is single-window. */
let mainWindow: BrowserWindow | null = null;

/**
 * Resolve the absolute path to `prisma/schema.prisma` for the current
 * runtime. In development we point at the project-root prisma folder;
 * in a packaged build the schema (and the migrations folder it sits next
 * to) ship inside `app.asar` via the `files:` entry in
 * `electron-builder.yml` and are reachable through `app.getAppPath()`.
 *
 * The Schema/Migrate engine is `asarUnpack`-ed (so its native binary can
 * be `chmod +x`'d) but it can read the schema and migrations folders
 * straight out of the asar archive.
 *
 * @see design.md §First-Launch Migration in Production
 */
function resolveProductionSchemaPath(): string {
  if (app.isPackaged) {
    return path.join(app.getAppPath(), 'prisma', 'schema.prisma');
  }
  // Dev: same directory layout as the repository root.
  return path.resolve(process.cwd(), 'prisma', 'schema.prisma');
}

/**
 * Module-level Database_Service. Constructed eagerly so `before-quit`
 * can dispose it even if the user quits during the booting screen.
 */
const databaseService = new DatabaseService({
  schemaPath: resolveProductionSchemaPath(),
});

/**
 * Tracks whether the standard IPC router has been wired. The router is
 * idempotent but we still gate registration to make the "blocked until
 * init succeeds" invariant explicit (Req 1.5).
 */
let ipcRouterRegistered = false;

/**
 * Set during `before-quit` so the second invocation (after async
 * cleanup completes) lets the app actually exit instead of looping.
 */
let isQuitting = false;

/* ------------------------------------------------------------------ */
/* CSP / window creation                                               */
/* ------------------------------------------------------------------ */

/**
 * Attach the CSP header to every renderer response by intercepting the
 * default session's `onHeadersReceived` hook. Runs once after
 * `app.whenReady` (the default session is not available before that).
 */
function applyContentSecurityPolicy(): void {
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [CSP_VALUE],
      },
    });
  });
}

/**
 * Create the single BrowserWindow with hardened `webPreferences`
 * (design §BrowserWindow Hardening). The window is created hidden and
 * shown only after `ready-to-show` so the loading indicator appears
 * with the rest of the bundle already painted.
 */
async function createMainWindow(): Promise<BrowserWindow> {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    show: false,
    webPreferences: {
      contextIsolation: true, // Req 28.1
      nodeIntegration: false, // Req 28.1
      sandbox: true,
      preload: path.join(__dirname, '..', 'preload', 'index.js'),
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  });

  // Initial render is the booting screen — Req 1.5 forbids showing the
  // Login page or the Initial_Setup_Flow until init resolves.
  await loadRoute(win, '/booting');
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null;
  });
  return win;
}

/* ------------------------------------------------------------------ */
/* Routing                                                             */
/* ------------------------------------------------------------------ */

/**
 * Load the renderer at `route`. In dev this hits the Vite server; in
 * production it loads the bundled `index.html` directly. Hash routing
 * means a single `loadFile` / `loadURL` call serves every route — the
 * renderer's `HashRouter` (task 1.9) reads the rest from
 * `window.location.hash`.
 */
async function loadRoute(win: BrowserWindow, route: AppRoute): Promise<void> {
  // `BrowserWindow.loadFile`'s `hash` option produces `…index.html#<hash>`.
  // We strip the leading `/` because we want the hash to look like
  // `#/booting` (matching the renderer's React Router config), and
  // Electron prepends `#` automatically.
  const hash = route.startsWith('/') ? route : `/${route}`;
  if (app.isPackaged) {
    await win.loadFile(RENDERER_PROD_FILE, { hash });
  } else {
    await win.loadURL(`${RENDERER_DEV_URL}/#${hash}`);
  }
}

/**
 * Update the renderer's hash without reloading the bundle. The
 * renderer's HashRouter listens for `hashchange` and reacts. Used
 * after the initial `#/booting` paint to transition into `/login`,
 * `/setup`, or `/db-error` once init resolves.
 *
 * Falls back to a full `loadRoute` reload when JS execution fails
 * (e.g., the renderer crashed) so the user does not get stuck on the
 * booting screen.
 */
async function navigateRoute(
  win: BrowserWindow,
  route: AppRoute,
): Promise<void> {
  const hash = route.startsWith('/') ? route : `/${route}`;
  // Use JSON.stringify so any character in the (already URL-encoded)
  // reason query string is properly quoted as a JS string literal.
  const expr = `window.location.hash = ${JSON.stringify(hash)};`;
  try {
    await win.webContents.executeJavaScript(expr, true);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error(
      '[nefo-pos] Hash navigation failed; falling back to full reload',
      err,
    );
    await loadRoute(win, route);
  }
}

/* ------------------------------------------------------------------ */
/* Bootstrap sequence                                                  */
/* ------------------------------------------------------------------ */

/** Best-effort `Error → string` so the renderer can render a reason. */
function describeError(err: unknown): string {
  if (err instanceof Error) {
    return err.message || err.name || 'Unknown error';
  }
  return String(err);
}

/**
 * Build the `/db-error?reason=<encoded>` route, URL-encoding the
 * reason so it survives the hash transport unchanged. The renderer's
 * `DbErrorScreen` reads it back via `useSearchParams`.
 */
function dbErrorRoute(reason: string): AppRoute {
  return `/db-error?reason=${encodeURIComponent(reason)}` as AppRoute;
}

/**
 * Run the database init + Owner-existence check and route the
 * renderer to the correct page. Called both at startup and on
 * `app.dbError.retry` (so a transient failure can be recovered without
 * relaunching the app).
 */
async function bootstrap(win: BrowserWindow): Promise<void> {
  // Always start the booting render — covers the retry path where the
  // user may have been on `/db-error` for a while.
  await loadRoute(win, '/booting');

  try {
    await databaseService.init();
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[nefo-pos] Database_Service.init() failed', err);
    await navigateRoute(win, dbErrorRoute(describeError(err)));
    return;
  }

  // DB is ready — register the standard IPC router so service channels
  // are reachable. Done strictly after init resolves (Req 1.5).
  if (!ipcRouterRegistered) {
    registerIpcRouter();
    // Bind each phase's services to their channels (design §Service
    // Catalogue). `registerServices` is idempotent so the retry path
    // can re-run it safely if a future bootstrap retry rebuilds the
    // PrismaClient. The live `databaseService` is forwarded so the
    // Owner-only `database.backup` and `database.restore` channels
    // operate on the same SQLite file the rest of the application is
    // using (Req 30.1, 30.3, 30.4).
    registerServices(databaseService.getClient(), databaseService);
    ipcRouterRegistered = true;
  }

  // Pick the initial route by checking whether any Owner exists
  // (Req 1.8 vs. Req 1.9).
  let ownerCount: number;
  try {
    ownerCount = await databaseService
      .getClient()
      .user.count({ where: { role: Role.OWNER } });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[nefo-pos] Owner-existence check failed', err);
    await navigateRoute(win, dbErrorRoute(describeError(err)));
    return;
  }

  await navigateRoute(win, ownerCount > 0 ? '/login' : '/setup');
}

/* ------------------------------------------------------------------ */
/* Bootstrap-only IPC channels                                          */
/* ------------------------------------------------------------------ */

/**
 * Registers `ipcMain.handle` for the bootstrap-only channels in
 * `BOOTSTRAP_CHANNELS` (`app.dbError.retry`, `app.dbError.quit`). These
 * exist outside the standard service layer because they must be
 * reachable when `Database_Service.init()` has failed and the regular
 * IPC router is therefore not registered (design §Renderer-side IPC
 * consumption, Req 1.6, 1.7).
 *
 * Wired at `whenReady` time so both the success and failure paths of
 * the first bootstrap can use them.
 */
function registerBootstrapChannels(): void {
  const handlers: Record<(typeof BOOTSTRAP_CHANNELS)[number], () => Promise<void>> = {
    'app.dbError.retry': async () => {
      if (!mainWindow) return;
      await bootstrap(mainWindow);
    },
    'app.dbError.quit': async () => {
      // Triggers the standard `before-quit` cleanup path below.
      app.quit();
    },
  };

  for (const channel of BOOTSTRAP_CHANNELS) {
    const handler = handlers[channel];
    ipcMain.handle(channel, async () => {
      try {
        await handler();
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error(`[nefo-pos] Bootstrap channel ${channel} failed`, err);
      }
    });
  }
}

/* ------------------------------------------------------------------ */
/* Lifecycle                                                           */
/* ------------------------------------------------------------------ */

app.whenReady().then(async () => {
  applyContentSecurityPolicy();
  mainWindow = await createMainWindow();
  if (!USE_SUPABASE) {
    registerBootstrapChannels();
    await bootstrap(mainWindow);
  }
});

app.on('window-all-closed', () => {
  // Standard cross-platform behaviour: macOS apps usually stay alive
  // when all windows close, but a single-binary POS app does not.
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

/**
 * Graceful shutdown: dispose the PrismaClient (flushing SQLite's WAL)
 * before letting Electron exit. `before-quit` is fired exactly once
 * per quit attempt; we preventDefault on the first call, run the
 * async cleanup, then call `app.quit()` again — the second call hits
 * the `isQuitting` guard and falls through.
 */
app.on('before-quit', (event) => {
  if (USE_SUPABASE) return;
  if (isQuitting) return;
  event.preventDefault();
  isQuitting = true;
  databaseService
    .dispose()
    .catch((err) => {
      // eslint-disable-next-line no-console
      console.error('[nefo-pos] Database dispose failed during quit', err);
    })
    .finally(() => {
      app.quit();
    });
});
