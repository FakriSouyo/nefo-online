/**
 * Renderer entry — mounts the React tree.
 *
 * Brings together the renderer shell (task 1.9):
 *   - Tailwind + the daisyUI `nefo` theme via `styles/tailwind.css`
 *     (Req 25.1, 25.2).
 *   - The top-level `App` component which wires the router, the
 *     `QueryClientProvider`, and the global toast host (design §Renderer
 *     Architecture).
 *
 * The route table itself uses `createHashRouter` (see `routes.tsx`)
 * because Electron loads the renderer over the `file://` scheme in
 * production builds, where `BrowserRouter` cannot work.
 *
 * @see design.md §Renderer Architecture
 * @see Requirements 1.5, 1.8, 1.9
 */
import React from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './App';

// Tailwind + daisyUI `nefo` theme entry (Req 25.1, 25.2).
import './styles/tailwind.css';

const container = document.getElementById('root');
if (!container) throw new Error('Missing #root element');

createRoot(container).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
