import { useState, type FormEvent } from 'react';

import { supabase } from '../lib/supabase';
import { Button, Input } from '../components/shadcn';

export function SupabaseLogin(): JSX.Element {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!supabase) return;
    setSubmitting(true);
    setError(null);
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    setSubmitting(false);
    if (signInError) setError('Email atau password tidak valid.');
  }

  return (
    <main className="min-h-screen bg-base-200 p-5 text-neutral sm:grid sm:place-items-center">
      <section className="mx-auto grid min-h-[calc(100vh-2.5rem)] w-full max-w-5xl overflow-hidden border border-base-300 bg-base-100 shadow-2xl sm:min-h-0 sm:grid-cols-[1.1fr_.9fr]">
        <div className="flex flex-col justify-between bg-primary p-8 text-primary-content sm:p-12">
          <div>
            <p className="font-mono text-xs font-bold tracking-[.24em] opacity-75">NEFO F&B / DESKTOP POS</p>
            <h1 className="mt-10 max-w-md text-5xl font-black leading-[.92] tracking-tight sm:text-6xl">Kontrol outlet, dalam satu layar.</h1>
            <p className="mt-6 max-w-sm text-sm leading-6 opacity-85">POS, stok bahan, resep, dan COGS tersambung aman ke Supabase.</p>
          </div>
          <p className="font-mono text-[11px] tracking-wider opacity-70">SECURE CLOUD-SYNCED WORKSPACE</p>
        </div>
        <form onSubmit={(event) => void submit(event)} className="flex flex-col justify-center p-8 sm:p-12">
          <p className="font-mono text-[11px] font-bold tracking-[.18em] text-primary">AKSES KARYAWAN</p>
          <h2 className="mt-2 text-3xl font-black tracking-tight">Masuk ke NEFO</h2>
          <p className="mt-2 text-sm opacity-60">Gunakan akun yang dibuat pada Supabase Authentication.</p>
          <label className="mt-8 text-xs font-bold">EMAIL<Input className="mt-2" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
          <label className="mt-4 text-xs font-bold">PASSWORD<Input className="mt-2" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
          {error && <p role="alert" className="mt-4 border-l-4 border-error bg-error/10 px-3 py-2 text-sm text-error">{error}</p>}
          <Button className="mt-7 w-full" type="submit" disabled={submitting}>{submitting ? 'MEMPROSES...' : 'MASUK KE POS'}</Button>
          <p className="mt-5 text-center text-xs opacity-50">Akses hanya untuk staf NEFO yang terdaftar.</p>
        </form>
      </section>
    </main>
  );
}
