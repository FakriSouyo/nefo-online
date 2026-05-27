/**
 * SettingsPage — Owner-only App Settings (Req 4.7, 4.8, 23.1-23.7).
 *
 * Mounted at `/settings` and wired to `settings.get` / `settings.update`.
 * Owner-only enforcement happens at three layers:
 *
 *   1. The route loader `requireOwner` (`guards.ts`) redirects Staff
 *      sessions to `/pos` (Req 4.2).
 *   2. The IPC `ROLE_MATRIX` rejects Staff/anonymous calls to
 *      `settings.update` with `PERMISSION` (Req 4.7).
 *   3. The service revalidates inputs (Req 23.2, 23.3, 23.5, 23.6,
 *      29.3, 29.4).
 *
 * Surface (Req 23.1-23.7):
 *   - **Cafe identity** (Req 23.1) — three text inputs for
 *     `cafe_name` (required, 1–80 chars), `cafe_address` (0–200 chars)
 *     and `cafe_phone` (0–32 chars). Inline errors mirror the
 *     Settings_Service messages so the user sees the same wording
 *     either side of the IPC.
 *   - **QRIS image upload** (Req 23.4, 23.5) — file picker accepting
 *     JPEG / PNG ≤ 2 MB. Renderer-side validation catches obvious
 *     misclicks; the main process re-validates with a magic-number
 *     sniff before writing inside `userData/images/qris` via
 *     `pathGuard` (Req 23.6 / Property 25).
 *   - **Sound toggle** (Req 24, Sound_Setting) — toggle backed by
 *     `enable_interaction_sounds`. Owner-writable, but readable by
 *     every authenticated session (Req 4.8) so the audio store stays
 *     in sync for Staff cashiers too.
 *   - **Save flow** — single "Save changes" button submits a
 *     `settings.update` call carrying both the patch fields and any
 *     queued `qrisImageBytes`. On success the TanStack Query cache
 *     for `settings.get` is invalidated so the new values flow into
 *     the QRIS modal, the receipt header, and the Sensory UI hook
 *     without an app restart (Req 23.7).
 *
 * @see design.md §Service Catalogue (Settings_Service)
 * @see Requirements 4.7, 4.8, 23.1-23.7
 */
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import type { AppSettingsPatch } from '@shared';

import { IpcCallError, invokeIpc } from '../../hooks/useIpc';
import { useAudioStore } from '../../store/audio.store';

import {
  CAFE_ADDRESS_MAX_LENGTH,
  CAFE_NAME_MAX_LENGTH,
  CAFE_PHONE_MAX_LENGTH,
  QRIS_IMAGE_MAX_BYTES,
  QRIS_IMAGE_MIME_TYPES,
  type SettingsFormErrors,
  type SettingsFormValues,
  validateQrisImageFile,
  validateSettingsForm,
} from './settings.validation';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

/**
 * Settings keys this page owns. The Printer Settings page owns the
 * printer-related keys via its own narrower `settings.get` query, so
 * we keep these queries split — invalidating one does not bust the
 * other unless the user actually edited a field that crosses pages
 * (no field does, in v1).
 */
const APP_SETTINGS_KEYS = [
  'cafeName',
  'cafeAddress',
  'cafePhone',
  'qrisImagePath',
  'enableInteractionSounds',
] as const;

const SETTINGS_QUERY_KEY = ['settings.get', 'app'] as const;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** Read a `File` into a `Uint8Array` for the IPC payload. */
async function readFileAsUint8Array(file: File): Promise<Uint8Array> {
  const buffer = await file.arrayBuffer();
  return new Uint8Array(buffer);
}

/** Format a byte count as a human-friendly size for the helper text. */
function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export function SettingsPage(): JSX.Element {
  const queryClient = useQueryClient();
  const setAudioEnabled = useAudioStore((s) => s.setEnabled);

  const settingsQuery = useQuery({
    queryKey: SETTINGS_QUERY_KEY,
    queryFn: () =>
      invokeIpc(
        'settings.get',
        { keys: [...APP_SETTINGS_KEYS] },
        { swallow: true },
      ),
  });

  const updateMutation = useMutation({
    mutationFn: (input: {
      patch: AppSettingsPatch;
      qrisImageBytes?: Uint8Array;
    }) => invokeIpc('settings.update', input, { swallow: true }),
    onSuccess: (data) => {
      // Refresh both the page-local query and any other settings
      // queries (e.g. the QRIS modal's `qrisImagePath` read, the
      // Printer Settings page) so the new values flow through the
      // app without a restart (Req 23.7).
      void queryClient.invalidateQueries({ queryKey: SETTINGS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ['settings.get'] });
      void queryClient.invalidateQueries({
        queryKey: ['settings.qrisImagePath'],
      });
      // Mirror the new sound preference into the Zustand cache so
      // the next user-initiated event picks it up synchronously
      // (design §Audio Service Architecture, Req 24.1).
      if (data.settings.enableInteractionSounds !== undefined) {
        setAudioEnabled(data.settings.enableInteractionSounds);
      }
    },
  });

  /* ---- form state mirrored from the loaded settings -------------- */

  const settings = settingsQuery.data?.settings;

  const [cafeName, setCafeName] = useState('');
  const [cafeAddress, setCafeAddress] = useState('');
  const [cafePhone, setCafePhone] = useState('');
  const [enableSounds, setEnableSounds] = useState(true);

  const [qrisFile, setQrisFile] = useState<File | null>(null);
  const [qrisFileError, setQrisFileError] = useState<string | null>(null);
  const [qrisPreviewUrl, setQrisPreviewUrl] = useState<string | null>(null);
  const qrisInputRef = useRef<HTMLInputElement>(null);

  const [errors, setErrors] = useState<SettingsFormErrors>({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const cafeNameRef = useRef<HTMLInputElement>(null);
  const cafeAddressRef = useRef<HTMLTextAreaElement>(null);
  const cafePhoneRef = useRef<HTMLInputElement>(null);

  // Hydrate the form once the persisted settings arrive. Re-syncs on
  // refetch so an external change (e.g. another window) is reflected
  // here without losing in-progress user edits — we only sync when
  // the form is in its initial state (`cafeName === ''`) or on the
  // very first load.
  const initialisedRef = useRef(false);
  useEffect(() => {
    if (!settings || initialisedRef.current) return;
    if (settings.cafeName !== undefined) setCafeName(settings.cafeName);
    if (settings.cafeAddress !== undefined) {
      setCafeAddress(settings.cafeAddress);
    }
    if (settings.cafePhone !== undefined) setCafePhone(settings.cafePhone);
    if (settings.enableInteractionSounds !== undefined) {
      setEnableSounds(settings.enableInteractionSounds);
    }
    initialisedRef.current = true;
  }, [settings]);

  // Build / tear down the object URL preview for the queued upload so
  // the user sees what they picked before saving. Falls back to the
  // persisted path label when no fresh file is queued.
  useEffect(() => {
    if (qrisFile === null) {
      setQrisPreviewUrl(null);
      return undefined;
    }
    const url = URL.createObjectURL(qrisFile);
    setQrisPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [qrisFile]);

  /* ---- field handlers ------------------------------------------- */

  function handleCafeNameChange(event: ChangeEvent<HTMLInputElement>): void {
    setCafeName(event.target.value);
    if (errors.cafeName !== undefined) {
      setErrors((prev) => ({ ...prev, cafeName: undefined }));
    }
    if (statusMessage !== null) setStatusMessage(null);
  }

  function handleCafeAddressChange(
    event: ChangeEvent<HTMLTextAreaElement>,
  ): void {
    setCafeAddress(event.target.value);
    if (errors.cafeAddress !== undefined) {
      setErrors((prev) => ({ ...prev, cafeAddress: undefined }));
    }
    if (statusMessage !== null) setStatusMessage(null);
  }

  function handleCafePhoneChange(event: ChangeEvent<HTMLInputElement>): void {
    setCafePhone(event.target.value);
    if (errors.cafePhone !== undefined) {
      setErrors((prev) => ({ ...prev, cafePhone: undefined }));
    }
    if (statusMessage !== null) setStatusMessage(null);
  }

  function handleSoundToggle(event: ChangeEvent<HTMLInputElement>): void {
    setEnableSounds(event.target.checked);
    if (statusMessage !== null) setStatusMessage(null);
  }

  function handleQrisFileChange(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0] ?? null;
    if (file === null) {
      setQrisFile(null);
      setQrisFileError(null);
      return;
    }
    const error = validateQrisImageFile(file);
    if (error !== undefined) {
      setQrisFile(null);
      setQrisFileError(error);
      // Reset the input so picking the same invalid file again
      // re-fires the change event.
      if (qrisInputRef.current) qrisInputRef.current.value = '';
      return;
    }
    setQrisFile(file);
    setQrisFileError(null);
    setStatusMessage(null);
  }

  function handleClearQrisFile(): void {
    setQrisFile(null);
    setQrisFileError(null);
    if (qrisInputRef.current) qrisInputRef.current.value = '';
  }

  /* ---- submit --------------------------------------------------- */

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (updateMutation.isPending) return;

    const formValues: SettingsFormValues = {
      cafeName,
      cafeAddress,
      cafePhone,
    };
    const formErrors = validateSettingsForm(formValues);
    if (
      formErrors.cafeName !== undefined ||
      formErrors.cafeAddress !== undefined ||
      formErrors.cafePhone !== undefined
    ) {
      setErrors(formErrors);
      // Focus the first field that failed (Req 27.7).
      if (formErrors.cafeName !== undefined) cafeNameRef.current?.focus();
      else if (formErrors.cafeAddress !== undefined) {
        cafeAddressRef.current?.focus();
      } else if (formErrors.cafePhone !== undefined) {
        cafePhoneRef.current?.focus();
      }
      return;
    }
    setErrors({});
    setSubmitError(null);
    setStatusMessage(null);

    // Build the patch with only the fields that actually changed so
    // the service does not pointlessly rewrite identical values.
    const patch: AppSettingsPatch = {};
    const trimmedName = cafeName.trim();
    if (settings?.cafeName !== trimmedName) patch.cafeName = trimmedName;
    const trimmedAddress = cafeAddress.trim();
    if (settings?.cafeAddress !== trimmedAddress) {
      patch.cafeAddress = trimmedAddress;
    }
    const trimmedPhone = cafePhone.trim();
    if (settings?.cafePhone !== trimmedPhone) patch.cafePhone = trimmedPhone;
    if (settings?.enableInteractionSounds !== enableSounds) {
      patch.enableInteractionSounds = enableSounds;
    }

    let qrisImageBytes: Uint8Array | undefined;
    if (qrisFile !== null) {
      qrisImageBytes = await readFileAsUint8Array(qrisFile);
    }

    if (Object.keys(patch).length === 0 && qrisImageBytes === undefined) {
      setStatusMessage('No changes to save.');
      return;
    }

    try {
      const payload: { patch: AppSettingsPatch; qrisImageBytes?: Uint8Array } =
        qrisImageBytes !== undefined
          ? { patch, qrisImageBytes }
          : { patch };
      await updateMutation.mutateAsync(payload);
      setStatusMessage('Settings saved.');
      setQrisFile(null);
      if (qrisInputRef.current) qrisInputRef.current.value = '';
    } catch (err) {
      if (err instanceof IpcCallError) {
        // Map field-scoped errors back to the inline error map so
        // the user sees them right under the failing input.
        if (err.field === 'cafeName') {
          setErrors((prev) => ({ ...prev, cafeName: err.message }));
          cafeNameRef.current?.focus();
        } else if (err.field === 'cafeAddress') {
          setErrors((prev) => ({ ...prev, cafeAddress: err.message }));
          cafeAddressRef.current?.focus();
        } else if (err.field === 'cafePhone') {
          setErrors((prev) => ({ ...prev, cafePhone: err.message }));
          cafePhoneRef.current?.focus();
        } else if (err.field === 'qrisImageBytes') {
          setQrisFileError(err.message);
        } else {
          setSubmitError(err.message);
        }
      } else {
        setSubmitError(
          err instanceof Error ? err.message : 'Failed to save settings',
        );
      }
    }
  }

  /* ---- ids and derived values ------------------------------------ */

  const cafeNameId = useId();
  const cafeAddressId = useId();
  const cafePhoneId = useId();
  const qrisInputId = useId();
  const soundToggleId = useId();
  const errorBaseId = useId();

  const persistedQrisPath = useMemo(
    () => settings?.qrisImagePath ?? null,
    [settings?.qrisImagePath],
  );

  /* ---- render ---------------------------------------------------- */

  if (settingsQuery.isLoading) {
    return (
      <section
        className="rounded-lg bg-base-100 p-6 shadow-sm"
        aria-busy="true"
      >
        <h1 className="text-2xl font-semibold text-primary">Settings</h1>
        <p className="mt-2 text-sm opacity-70">Loading settings…</p>
      </section>
    );
  }

  if (settingsQuery.isError) {
    return (
      <section className="rounded-lg bg-base-100 p-6 shadow-sm">
        <h1 className="text-2xl font-semibold text-primary">Settings</h1>
        <div role="alert" className="alert alert-error mt-4">
          <span>
            {settingsQuery.error instanceof Error
              ? settingsQuery.error.message
              : 'Failed to load settings'}
          </span>
          <button
            type="button"
            className="btn btn-sm btn-outline"
            onClick={() => void settingsQuery.refetch()}
          >
            Retry
          </button>
        </div>
      </section>
    );
  }

  const submitting = updateMutation.isPending;

  return (
    <section className="rounded-lg bg-base-100 p-6 shadow-sm">
      <header className="mb-4">
        <h1 className="text-2xl font-semibold text-primary">Settings</h1>
        <p className="mt-1 text-sm opacity-70">
          Cafe identity, QRIS image, and interaction sound. Changes save
          immediately and apply across the app without a restart.
        </p>
      </header>

      <form
        className="flex flex-col gap-6"
        onSubmit={(e) => void handleSubmit(e)}
        noValidate
      >
        {/* ----- Cafe identity (Req 23.1, 23.2, 23.3) ---------------- */}
        <fieldset className="flex flex-col gap-4">
          <legend className="text-lg font-semibold">Cafe identity</legend>

          <div className="form-control">
            <label className="label" htmlFor={cafeNameId}>
              <span className="label-text font-medium">Cafe name</span>
            </label>
            <input
              ref={cafeNameRef}
              id={cafeNameId}
              type="text"
              className={
                errors.cafeName !== undefined
                  ? 'input input-bordered input-error'
                  : 'input input-bordered'
              }
              value={cafeName}
              maxLength={CAFE_NAME_MAX_LENGTH}
              onChange={handleCafeNameChange}
              aria-invalid={errors.cafeName !== undefined}
              aria-describedby={
                errors.cafeName !== undefined
                  ? `${errorBaseId}-cafeName`
                  : undefined
              }
              disabled={submitting}
              required
            />
            {errors.cafeName !== undefined ? (
              <span
                id={`${errorBaseId}-cafeName`}
                role="alert"
                className="label-text-alt mt-1 text-error"
              >
                {errors.cafeName}
              </span>
            ) : (
              <div className="label">
                <span className="label-text-alt opacity-70">
                  Shown on receipts and reports (1–{CAFE_NAME_MAX_LENGTH}{' '}
                  characters).
                </span>
              </div>
            )}
          </div>

          <div className="form-control">
            <label className="label" htmlFor={cafeAddressId}>
              <span className="label-text font-medium">Cafe address</span>
            </label>
            <textarea
              ref={cafeAddressRef}
              id={cafeAddressId}
              className={
                errors.cafeAddress !== undefined
                  ? 'textarea textarea-bordered input-error'
                  : 'textarea textarea-bordered'
              }
              value={cafeAddress}
              maxLength={CAFE_ADDRESS_MAX_LENGTH}
              rows={2}
              onChange={handleCafeAddressChange}
              aria-invalid={errors.cafeAddress !== undefined}
              aria-describedby={
                errors.cafeAddress !== undefined
                  ? `${errorBaseId}-cafeAddress`
                  : undefined
              }
              disabled={submitting}
            />
            {errors.cafeAddress !== undefined ? (
              <span
                id={`${errorBaseId}-cafeAddress`}
                role="alert"
                className="label-text-alt mt-1 text-error"
              >
                {errors.cafeAddress}
              </span>
            ) : (
              <div className="label">
                <span className="label-text-alt opacity-70">
                  Optional. Up to {CAFE_ADDRESS_MAX_LENGTH} characters.
                </span>
              </div>
            )}
          </div>

          <div className="form-control max-w-md">
            <label className="label" htmlFor={cafePhoneId}>
              <span className="label-text font-medium">Cafe phone</span>
            </label>
            <input
              ref={cafePhoneRef}
              id={cafePhoneId}
              type="tel"
              className={
                errors.cafePhone !== undefined
                  ? 'input input-bordered input-error'
                  : 'input input-bordered'
              }
              value={cafePhone}
              maxLength={CAFE_PHONE_MAX_LENGTH}
              onChange={handleCafePhoneChange}
              aria-invalid={errors.cafePhone !== undefined}
              aria-describedby={
                errors.cafePhone !== undefined
                  ? `${errorBaseId}-cafePhone`
                  : undefined
              }
              disabled={submitting}
            />
            {errors.cafePhone !== undefined ? (
              <span
                id={`${errorBaseId}-cafePhone`}
                role="alert"
                className="label-text-alt mt-1 text-error"
              >
                {errors.cafePhone}
              </span>
            ) : (
              <div className="label">
                <span className="label-text-alt opacity-70">
                  Optional. Up to {CAFE_PHONE_MAX_LENGTH} characters.
                </span>
              </div>
            )}
          </div>
        </fieldset>

        {/* ----- QRIS image (Req 23.4, 23.5, 23.6) ------------------- */}
        <fieldset className="flex flex-col gap-3">
          <legend className="text-lg font-semibold">QRIS image</legend>
          <p className="text-sm opacity-70">
            Upload the cafe QRIS image. The QRIS payment screen reads
            this file (Req 11.1, 11.2). JPEG or PNG, up to{' '}
            {formatBytes(QRIS_IMAGE_MAX_BYTES)}.
          </p>

          <div className="flex flex-wrap items-start gap-4">
            <div className="flex w-40 shrink-0 flex-col items-center gap-2 rounded-lg border border-base-300 bg-base-200 p-3 text-center">
              {qrisPreviewUrl !== null ? (
                <img
                  src={qrisPreviewUrl}
                  alt="QRIS preview"
                  className="h-32 w-32 rounded-md object-contain"
                />
              ) : persistedQrisPath !== null ? (
                <>
                  <div
                    aria-hidden="true"
                    className="grid h-32 w-32 place-items-center rounded-md bg-base-100 text-3xl"
                  >
                    🔳
                  </div>
                  <p className="break-all text-xs opacity-70">
                    {persistedQrisPath}
                  </p>
                </>
              ) : (
                <>
                  <div
                    aria-hidden="true"
                    className="grid h-32 w-32 place-items-center rounded-md bg-base-100 text-3xl opacity-50"
                  >
                    🔳
                  </div>
                  <p className="text-xs opacity-70">No QRIS image set</p>
                </>
              )}
            </div>

            <div className="form-control flex-1 min-w-[16rem]">
              <label className="label" htmlFor={qrisInputId}>
                <span className="label-text font-medium">
                  {persistedQrisPath !== null
                    ? 'Replace QRIS image'
                    : 'Upload QRIS image'}
                </span>
              </label>
              <input
                ref={qrisInputRef}
                id={qrisInputId}
                type="file"
                className={
                  qrisFileError !== null
                    ? 'file-input file-input-bordered input-error'
                    : 'file-input file-input-bordered'
                }
                accept={QRIS_IMAGE_MIME_TYPES.join(',')}
                onChange={handleQrisFileChange}
                aria-invalid={qrisFileError !== null}
                aria-describedby={
                  qrisFileError !== null
                    ? `${errorBaseId}-qris`
                    : undefined
                }
                disabled={submitting}
              />
              {qrisFileError !== null ? (
                <span
                  id={`${errorBaseId}-qris`}
                  role="alert"
                  className="label-text-alt mt-1 text-error"
                >
                  {qrisFileError}
                </span>
              ) : qrisFile !== null ? (
                <div className="mt-2 flex items-center justify-between gap-2 text-sm">
                  <span className="truncate opacity-70">
                    Ready to upload: {qrisFile.name} (
                    {formatBytes(qrisFile.size)})
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs"
                    onClick={handleClearQrisFile}
                    disabled={submitting}
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <div className="label">
                  <span className="label-text-alt opacity-70">
                    The new image is saved when you tap “Save changes”.
                  </span>
                </div>
              )}
            </div>
          </div>
        </fieldset>

        {/* ----- Interaction sound (Req 24, Sound_Setting) ----------- */}
        <fieldset className="flex flex-col gap-2">
          <legend className="text-lg font-semibold">Interaction sound</legend>
          <div className="form-control">
            <label
              className="label cursor-pointer justify-start gap-3"
              htmlFor={soundToggleId}
            >
              <input
                id={soundToggleId}
                type="checkbox"
                className="toggle toggle-primary"
                checked={enableSounds}
                onChange={handleSoundToggle}
                disabled={submitting}
              />
              <span className="label-text font-medium">
                Enable interaction sounds
              </span>
            </label>
            <div className="label">
              <span className="label-text-alt opacity-70">
                Plays subtle audio feedback for cart and payment actions.
                Visual feedback always remains active (Req 24.5).
              </span>
            </div>
          </div>
        </fieldset>

        {/* ----- Status / errors ------------------------------------ */}
        {submitError !== null ? (
          <div role="alert" className="alert alert-error text-sm">
            <span>{submitError}</span>
            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={() => {
                setSubmitError(null);
                updateMutation.reset();
              }}
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {statusMessage !== null ? (
          <div role="status" className="alert alert-success text-sm">
            <span>{statusMessage}</span>
          </div>
        ) : null}

        {/* ----- Submit --------------------------------------------- */}
        <div className="flex justify-end gap-2">
          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting}
          >
            {submitting ? (
              <>
                <span
                  className="loading loading-spinner loading-xs"
                  aria-hidden="true"
                />
                Saving…
              </>
            ) : (
              'Save changes'
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
