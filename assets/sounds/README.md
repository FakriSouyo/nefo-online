# Sound assets

This directory holds the six interaction sounds played by `useAppSound`
(see `src/renderer/hooks/useAppSound.ts`). They are bundled into the
production build via the `extraResources` entry in `electron-builder.yml`,
which maps `assets/sounds/` → `<resources>/sounds/`.

The current files are silent placeholders so the build wires up cleanly
without shipping a specific sound design. `useAppSound` silently swallows
load and decode errors (Req 24.7), so empty files do not block any
triggering action — the visual feedback required by Req 24.5 still
fires.

| File                | Played on                                                       |
| ------------------- | --------------------------------------------------------------- |
| `tap-soft.mp3`      | Cart add / remove (`playTap`)                                   |
| `confirm-bell.mp3`  | Cash or QRIS payment confirmed (`playConfirm`)                  |
| `success-chime.mp3` | Transaction completes (`playSuccess`)                           |
| `error-buzz.mp3`    | Transaction or print fails (`playError`)                        |
| `modal-open.mp3`    | Modal opens (`playOpen`)                                        |
| `modal-close.mp3`   | Modal closes (`playClose`)                                      |

Replace each placeholder with a real, royalty-cleared MP3 (or WAV) of the
same file name. Keep them short (≤ 250 ms) so playback starts within the
150 ms budget required by Req 24.6.
