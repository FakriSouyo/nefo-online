// Feature: nefo-pos, Property 0: Every *.property.test.ts file in src/** begins with the canonical tag header.
/**
 * Smoke test for the property-test header invariant.
 *
 * `scripts/check-property-headers.mjs` enforces this same rule from the
 * lint pipeline, but having it run inside the property-test project means
 * a developer who runs `npm run test:property` locally also gets immediate
 * feedback if a new property test forgets its header.
 *
 * "Property 0" is reserved for this meta-property (the design property
 * numbering starts at 1). The failing message is intentionally explicit
 * so a CI log points directly at the offending file.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_DIR = path.resolve(__dirname, '..');
const HEADER_RE =
  /^\s*\/\/\s*Feature:\s*nefo-pos\s*,\s*Property\s+\d+\s*:\s*\S/;

async function* walk(dir: string): AsyncGenerator<string> {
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

async function collectPropertyTestFiles(): Promise<string[]> {
  const files: string[] = [];
  for await (const file of walk(SRC_DIR)) {
    if (file.endsWith('.property.test.ts')) files.push(file);
  }
  return files;
}

function hasCanonicalHeader(contents: string): boolean {
  for (const line of contents.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed === '') continue;
    if (trimmed.startsWith('//')) {
      if (HEADER_RE.test(line)) return true;
      continue;
    }
    return false;
  }
  return false;
}

describe('property-test header invariant', () => {
  it('every *.property.test.ts file starts with the canonical tag header', async () => {
    const files = await collectPropertyTestFiles();
    // We always want at least this file in the discovery, otherwise the
    // walker is broken and the assertion below would pass vacuously.
    expect(files.length).toBeGreaterThan(0);

    const offenders: string[] = [];
    for (const file of files) {
      const contents = await fs.readFile(file, 'utf8');
      if (!hasCanonicalHeader(contents)) offenders.push(file);
    }
    expect(offenders, `Files missing the canonical header:\n${offenders.join('\n')}`).toEqual([]);
  });

  it('header regex rejects non-canonical comment shapes', () => {
    fc.assert(
      fc.property(fc.string({ minLength: 0, maxLength: 80 }), (junk) => {
        // Bare junk strings without the canonical prefix must not match.
        // We exclude any string that already happens to contain the prefix
        // because the property is about strings *outside* the canonical form.
        fc.pre(!/Feature:\s*nefo-pos/i.test(junk));
        return HEADER_RE.test(`// ${junk}`) === false;
      }),
      { numRuns: 100 },
    );
  });
});
