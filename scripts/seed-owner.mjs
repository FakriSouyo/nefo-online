// Seed an Owner directly into the existing nefo.db.
//
// This bypasses the Initial Setup UI for cases where the renderer
// won't open. It uses the same argon2id parameters the app uses
// (security/password.ts) and the same User schema (prisma/schema.prisma).
//
// Usage:
//   node scripts/seed-owner.mjs <username> <password>
//
// Reads the DB at $HOME/.config/nefo-pos/nefo.db (Linux). On Windows,
// override DATABASE_URL to point at %APPDATA%\nefo-pos\nefo.db, e.g.:
//   DATABASE_URL=file:%APPDATA%\nefo-pos\nefo.db node scripts\seed-owner.mjs ...
import path from 'node:path';
import os from 'node:os';
import process from 'node:process';

const [, , usernameArg, passwordArg] = process.argv;
if (!usernameArg || !passwordArg) {
  console.error('Usage: node scripts/seed-owner.mjs <username> <password>');
  process.exit(1);
}

// Resolve the userData path the same way Electron does on Linux/macOS/Win.
function defaultDbPath() {
  const platform = process.platform;
  const home = os.homedir();
  if (platform === 'linux') {
    const xdg = process.env.XDG_CONFIG_HOME || path.join(home, '.config');
    return path.join(xdg, 'nefo-pos', 'nefo.db');
  }
  if (platform === 'darwin') {
    return path.join(home, 'Library', 'Application Support', 'nefo-pos', 'nefo.db');
  }
  // Windows
  const appData = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
  return path.join(appData, 'nefo-pos', 'nefo.db');
}

const dbPath = process.env.NEFO_DB_PATH ?? defaultDbPath();
process.env.DATABASE_URL = `file:${dbPath}`;

const { PrismaClient } = await import('@prisma/client');
const argon2 = (await import('argon2')).default;

const prisma = new PrismaClient();

try {
  const username = usernameArg.trim();
  if (username.length < 3 || username.length > 32) {
    throw new Error('Username must be 3..32 characters after trim');
  }
  if (passwordArg.length < 8 || passwordArg.length > 128) {
    throw new Error('Password must be 8..128 characters');
  }

  const existingOwner = await prisma.user.count({ where: { role: 'OWNER' } });
  if (existingOwner > 0) {
    console.error('Refusing to seed: an Owner already exists in this DB.');
    console.error('Drop the DB or use the Login screen with the existing credentials.');
    process.exit(2);
  }

  const passwordHash = await argon2.hash(passwordArg, {
    type: argon2.argon2id,
    memoryCost: 2 ** 16,
    timeCost: 3,
    parallelism: 1,
  });

  const created = await prisma.user.create({
    data: {
      username,
      password_hash: passwordHash,
      role: 'OWNER',
      active: true,
    },
    select: { id: true, username: true, role: true, active: true },
  });

  console.log('Owner seeded into', dbPath);
  console.log(created);
} finally {
  await prisma.$disconnect();
}
