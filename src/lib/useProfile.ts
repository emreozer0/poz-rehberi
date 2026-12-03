'use client';
import { useCallback, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { getSupabase } from './supabase';

export type Profile = {
  id: string;
  email: string | null;
  plan: 'free' | 'pro_monthly' | 'pro_lifetime';
  is_vip: boolean;
  pro_until: string | null;
  promo_code_used: string | null;
  created_at?: string;
};

export function computeIsPro(p: Profile | null): boolean {
  if (!p) return false;
  if (p.is_vip) return true;
  if (p.plan === 'pro_lifetime') return true;
  if (p.plan === 'pro_monthly' && p.pro_until && new Date(p.pro_until) > new Date()) return true;
  return false;
}

export function useProfile() {
  const supabase = getSupabase();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (u: User | null) => {
    if (!u) { setProfile(null); return; }
    const { data } = await supabase.from('profiles').select('*').eq('id', u.id).maybeSingle();
    setProfile((data as Profile) ?? null);
  }, [supabase]);

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return;
      const u = data.session?.user ?? null;
      setUser(u);
      await loadProfile(u);
      if (alive) setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      const u = session?.user ?? null;
      setUser(u);
      loadProfile(u);
    });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, [supabase, loadProfile]);

  const refresh = useCallback(() => loadProfile(user), [loadProfile, user]);
  const signOut = useCallback(async () => { await supabase.auth.signOut(); }, [supabase]);

  return { user, profile, loading, isPro: computeIsPro(profile), refresh, signOut };
}
