/**
 * Unit tests for the renderer-side App Settings validators
 * (Req 23.1, 23.2, 23.3, 23.4, 23.5).
 *
 * These mirror the rules enforced by `Settings_Service`
 * (`src/main/services/settings.service.ts`) so the renderer surfaces
 * inline errors with the same wording the IPC round-trip would
 * produce.
 */
import { describe, expect, it } from 'vitest';

import {
  CAFE_ADDRESS_MESSAGE,
  CAFE_NAME_MESSAGE,
  CAFE_PHONE_MESSAGE,
  QRIS_IMAGE_MAX_BYTES,
  QRIS_IMAGE_MESSAGE,
  validateQrisImageFile,
  validateSettingsForm,
} from './settings.validation';

describe('validateSettingsForm', () => {
  it('accepts a valid identity submission', () => {
    expect(
      validateSettingsForm({
        cafeName: 'NEFO Cafe',
        cafeAddress: '1 Coffee St',
        cafePhone: '+62-21-555-0000',
      }),
    ).toEqual({});
  });

  it('rejects an empty cafe name (Req 23.2)', () => {
    expect(
      validateSettingsForm({
        cafeName: '   ',
        cafeAddress: '',
        cafePhone: '',
      }),
    ).toEqual({ cafeName: CAFE_NAME_MESSAGE });
  });

  it('rejects a cafe name longer than 80 characters after trimming (Req 23.2)', () => {
    expect(
      validateSettingsForm({
        cafeName: 'a'.repeat(81),
        cafeAddress: '',
        cafePhone: '',
      }),
    ).toEqual({ cafeName: CAFE_NAME_MESSAGE });
  });

  it('accepts an empty address and phone (Req 23.1)', () => {
    expect(
      validateSettingsForm({
        cafeName: 'NEFO',
        cafeAddress: '',
        cafePhone: '',
      }),
    ).toEqual({});
  });

  it('rejects an address longer than 200 characters (Req 23.3)', () => {
    expect(
      validateSettingsForm({
        cafeName: 'NEFO',
        cafeAddress: 'a'.repeat(201),
        cafePhone: '',
      }),
    ).toEqual({ cafeAddress: CAFE_ADDRESS_MESSAGE });
  });

  it('rejects a phone longer than 32 characters (Req 23.3)', () => {
    expect(
      validateSettingsForm({
        cafeName: 'NEFO',
        cafeAddress: '',
        cafePhone: '+'.repeat(33),
      }),
    ).toEqual({ cafePhone: CAFE_PHONE_MESSAGE });
  });

  it('reports multiple field errors at once (Req 27.6)', () => {
    expect(
      validateSettingsForm({
        cafeName: '',
        cafeAddress: 'a'.repeat(201),
        cafePhone: 'p'.repeat(33),
      }),
    ).toEqual({
      cafeName: CAFE_NAME_MESSAGE,
      cafeAddress: CAFE_ADDRESS_MESSAGE,
      cafePhone: CAFE_PHONE_MESSAGE,
    });
  });
});

describe('validateQrisImageFile', () => {
  function makeFile(opts: { type: string; size: number; name?: string }): File {
    // A `Blob` is enough for `File` type / size; the bytes don't
    // matter for these renderer-side checks (the magic-number
    // sniff happens in the main process).
    const blob = new Blob([new Uint8Array(opts.size)], { type: opts.type });
    return new File([blob], opts.name ?? 'qris.bin', { type: opts.type });
  }

  it('accepts a JPEG file ≤ 2 MB', () => {
    expect(
      validateQrisImageFile(makeFile({ type: 'image/jpeg', size: 1024 })),
    ).toBeUndefined();
  });

  it('accepts a PNG file ≤ 2 MB', () => {
    expect(
      validateQrisImageFile(makeFile({ type: 'image/png', size: 1024 })),
    ).toBeUndefined();
  });

  it('rejects a non-image MIME type (Req 23.5)', () => {
    expect(
      validateQrisImageFile(makeFile({ type: 'image/gif', size: 1024 })),
    ).toBe(QRIS_IMAGE_MESSAGE);
  });

  it('rejects a file larger than 2 MB (Req 23.5)', () => {
    expect(
      validateQrisImageFile(
        makeFile({ type: 'image/png', size: QRIS_IMAGE_MAX_BYTES + 1 }),
      ),
    ).toBe(QRIS_IMAGE_MESSAGE);
  });

  it('accepts a file at exactly the 2 MB boundary', () => {
    expect(
      validateQrisImageFile(
        makeFile({ type: 'image/jpeg', size: QRIS_IMAGE_MAX_BYTES }),
      ),
    ).toBeUndefined();
  });
});
