#!/usr/bin/env node
/**
 * Property-test header lint.
 *
 * Every `*.property.test.ts` file in NEFO POS MUST start with the canonical
 * tag header so each property test is unambiguously linked to a numbered
 * property in `design.md` (design §Testing Strategy):
 *
 *   // Feature: nefo-pos, Property {n}: {property_text}
 *
 * The header MUST appear on one of the first comment lines of the file,
 * before any non-comment, non-blank line. This script walks `src/**` for
 * matching files and prints a list of offenders if any are missing the tag.
 * It exits non-zero on the first failure so CI can gate on it.
 *
 * Implementing this as a small script (rather than a custom ESLint rule)
 * keeps the dependency surface minimal and lets `npm run lint` invoke it
 * alongside the regular ESLint pass.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const SRC_DIR = path.join(ROOT, 'src');
const FEATURE = 'nefo-pos';

// Match the full canonical header. We keep the regex intentionally strict so
// near-misses (`Property` with no number, missing colon, wrong feature) get
// flagged early.
const HEADER_RE = new RegExp(
  String.raw`^\s*//\s*Feature:\s*${FEATURE}\s*,\s*Property\s+\d+\s*:\s*\S`,
);

/**
 * Recursively yield every file in `dir`. We stay inside the workspace so
 * `node_modules` and `dist*` directories are never visited.
 */
async function* walk(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules') continue;
      if (entry.name.startsWith('dist')) continue;
      yield* walk(full);
    } else if (entry.isFile()) {
      yield full;
    }
  }
}

/**
 * Returns `true` when one of the first comment lines in the file matches the
 * canonical header. Empty lines and other `//` comments are tolerated above
 * the tag so long as the tag appears before the first non-comment statement.
 */
function hasHeader(contents) {
  const lines = contents.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed === '') continue;
    if (trimmed.startsWith('//')) {
      if (HEADER_RE.test(line)) return true;
      continue;
    }
    // First non-comment line — header must have appeared before it.
    return false;
  }
  return false;
}

async function main() {
  let srcExists = true;
  try {
    await fs.access(SRC_DIR);
  } catch {
    srcExists = false;
  }
  if (!srcExists) {
    return;
  }

  /** @type {string[]} */
  const offenders = [];
  for await (const file of walk(SRC_DIR)) {
    if (!file.endsWith('.property.test.ts')) continue;
    const contents = await fs.readFile(file, 'utf8');
    if (!hasHeader(contents)) {
      offenders.push(path.relative(ROOT, file));
    }
  }

  if (offenders.length > 0) {
    console.error('Property-test header lint failed.');
    console.error(
      `Every *.property.test.ts file must start with a comment matching:`,
    );
    console.error(`  // Feature: ${FEATURE}, Property {n}: {property_text}`);
    console.error('');
    console.error('Offenders:');
    for (const file of offenders) console.error(`  - ${file}`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
