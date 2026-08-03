import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';

import { supabase } from '../lib/supabase';
import { SupabaseLogin } from './SupabaseLogin';
import { SupabasePos } from './SupabasePos';

export function SupabaseApp(): JSX.Element {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setLoading(false);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  if (loading) {
    return <main className="grid min-h-screen place-items-center bg-base-200 text-primary"><span className="loading loading-spinner loading-lg" /></main>;
  }
  if (!session) return <SupabaseLogin />;
  return <SupabasePos email={session.user.email ?? 'Pengguna'} />;
}
