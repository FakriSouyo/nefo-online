import { app, BrowserWindow, session } from 'electron';
import path from 'node:path';

const RENDERER_DEV_URL = 'http://localhost:5173';
const RENDERER_PROD_FILE = path.join(__dirname, '..', '..', 'dist-renderer', 'index.html');

function applyContentSecurityPolicy(): void {
  const policy = "default-src 'self'; connect-src 'self' https://*.supabase.co wss://*.supabase.co; img-src 'self' data: file: https://*.supabase.co; media-src 'self' file:; script-src 'self'; style-src 'self' 'unsafe-inline'";
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({ responseHeaders: { ...details.responseHeaders, 'Content-Security-Policy': [policy] } });
  });
}

async function createWindow(): Promise<void> {
  const window = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 390,
    minHeight: 640,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(__dirname, '..', 'preload', 'index.js'),
      webSecurity: true,
    },
  });
  if (app.isPackaged) await window.loadFile(RENDERER_PROD_FILE);
  else await window.loadURL(RENDERER_DEV_URL);
}

app.whenReady().then(async () => {
  applyContentSecurityPolicy();
  await createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
