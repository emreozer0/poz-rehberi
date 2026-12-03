'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Crown, Trash2, Plus, RefreshCw } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { computeIsPro, type Profile } from '@/lib/useProfile';

type Promo = { code: string; max_uses: number; used_count: number; active: boolean; expires_at: string | null };
type VipEmail = { email: string };

const randomCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 8 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
};

export default function AdminPage() {
  const supabase = getSupabase();
  const [state, setState] = useState<'loading' | 'denied' | 'ok'>('loading');
  const [users, setUsers] = useState<Profile[]>([]);
  const [promos, setPromos] = useState<Promo[]>([]);
  const [vipEmails, setVipEmails] = useState<VipEmail[]>([]);
  const [newEmail, setNewEmail] = useState('');
  const [customCode, setCustomCode] = useState('');
  const [maxUses, setMaxUses] = useState(1);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [u, p, v] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('promo_codes').select('*').order('created_at', { ascending: false }),
      supabase.from('vip_emails').select('email').order('created_at', { ascending: false }),
    ]);
    setUsers((u.data as Profile[]) ?? []);
    setPromos((p.data as Promo[]) ?? []);
    setVipEmails((v.data as VipEmail[]) ?? []);
  }, [supabase]);

  useEffect(() => {
    (async () => {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) return setState('denied');
      const { data } = await supabase.rpc('is_admin');
      if (data !== true) return setState('denied');
      setState('ok');
      load();
    })();
  }, [supabase, load]);

  const run = async (p: PromiseLike<{ error: { message: string } | null }>) => {
    const { error } = await p;
    setErr(error ? error.message : null);
    await load();
  };

  const toggleVip = (u: Profile) => run(supabase.from('profiles').update({ is_vip: !u.is_vip }).eq('id', u.id));
  const addVipEmail = async () => {
    const e = newEmail.trim().toLowerCase();
    if (!e) return;
    await run(supabase.from('vip_emails').insert({ email: e }));
    setNewEmail('');
  };
  const removeVipEmail = (email: string) => run(supabase.from('vip_emails').delete().eq('email', email));
  const createPromo = async () => {
    const code = (customCode.trim() || randomCode()).toUpperCase();
    await run(supabase.from('promo_codes').insert({ code, max_uses: Math.max(1, maxUses) }));
    setCustomCode('');
  };
  const togglePromo = (p: Promo) => run(supabase.from('promo_codes').update({ active: !p.active }).eq('code', p.code));
  const deletePromo = (code: string) => run(supabase.from('promo_codes').delete().eq('code', code));

  if (state === 'loading') return <main className="min-h-dvh flex items-center justify-center text-white/60">Yükleniyor...</main>;
  if (state === 'denied')
    return (
      <main className="min-h-dvh flex flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-white/70">Bu sayfaya erişim yetkin yok.</p>
        <Link href="/" className="glass rounded-2xl px-5 py-3">Ana sayfaya dön</Link>
      </main>
    );

  const input = 'rounded-xl bg-white/10 border border-white/15 px-3 py-2.5 outline-none placeholder:text-white/30 text-sm';
  const card = 'glass rounded-3xl p-4';

  return (
    <main className="min-h-dvh px-4 pt-safe pb-10 max-w-2xl mx-auto">
      <div className="flex items-center justify-between py-3">
        <Link href="/" className="glass rounded-full p-3" aria-label="Geri"><ArrowLeft size={20} /></Link>
        <h1 className="font-semibold">Yönetim paneli</h1>
        <button onClick={load} className="glass rounded-full p-3" aria-label="Yenile"><RefreshCw size={18} /></button>
      </div>
      {err && <p className="text-sm text-red-300 mb-3">{err}</p>}

      <section className={`${card} mb-4`}>
        <h2 className="font-semibold mb-3">Promosyon kodları</h2>
        <div className="flex flex-wrap gap-2 mb-3">
          <input className={`${input} flex-1 min-w-[140px]`} placeholder="Kod (boşsa rastgele)" value={customCode} onChange={(e) => setCustomCode(e.target.value.toUpperCase())} />
          <input className={`${input} w-24`} type="number" min={1} value={maxUses} onChange={(e) => setMaxUses(Number(e.target.value))} aria-label="Kullanım limiti" />
          <button onClick={createPromo} className="rounded-xl bg-white text-black px-4 text-sm font-semibold flex items-center gap-1"><Plus size={16} /> Üret</button>
        </div>
        <p className="text-xs text-white/50 mb-3">Limit 1 = tek kullanımlık, daha yüksek = çok kullanımlık.</p>
        <ul className="space-y-2">
          {promos.map((p) => (
            <li key={p.code} className="flex items-center justify-between rounded-2xl bg-white/5 px-3 py-2.5">
              <div>
                <div className="font-mono tracking-widest">{p.code}</div>
                <div className="text-xs text-white/50">{p.used_count}/{p.max_uses} kullanıldı {p.active ? '' : '(kapalı)'}</div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => togglePromo(p)} className="glass rounded-xl px-3 py-1.5 text-xs">{p.active ? 'Kapat' : 'Aç'}</button>
                <button onClick={() => deletePromo(p.code)} className="glass rounded-xl p-2" aria-label="Sil"><Trash2 size={14} /></button>
              </div>
            </li>
          ))}
          {promos.length === 0 && <li className="text-sm text-white/40">Henüz kod yok.</li>}
        </ul>
      </section>

      <section className={`${card} mb-4`}>
        <h2 className="font-semibold mb-1">Otomatik VIP e-postaları</h2>
        <p className="text-xs text-white/50 mb-3">Bu adreslerle kayıt olup e-postasını doğrulayanlar otomatik VIP olur.</p>
        <div className="flex gap-2 mb-3">
          <input className={`${input} flex-1`} type="email" placeholder="arkadas@ornek.com" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
          <button onClick={addVipEmail} className="rounded-xl bg-white text-black px-4 text-sm font-semibold">Ekle</button>
        </div>
        <ul className="space-y-2">
          {vipEmails.map((v) => (
            <li key={v.email} className="flex items-center justify-between rounded-2xl bg-white/5 px-3 py-2 text-sm">
              <span className="break-all">{v.email}</span>
              <button onClick={() => removeVipEmail(v.email)} className="glass rounded-xl p-2" aria-label="Sil"><Trash2 size={14} /></button>
            </li>
          ))}
        </ul>
      </section>

      <section className={card}>
        <h2 className="font-semibold mb-3">Kullanıcılar ({users.length})</h2>
        <ul className="space-y-2">
          {users.map((u) => (
            <li key={u.id} className="flex items-center justify-between gap-3 rounded-2xl bg-white/5 px-3 py-2.5">
              <div className="min-w-0">
                <div className="text-sm truncate">{u.email}</div>
                <div className="text-xs text-white/50 flex items-center gap-1">
                  {computeIsPro(u) && <Crown size={12} />}
                  {u.is_vip ? 'VIP' : computeIsPro(u) ? 'Pro' : 'Ücretsiz'}
                  {u.promo_code_used ? ` · ${u.promo_code_used}` : ''}
                </div>
              </div>
              <button onClick={() => toggleVip(u)} className={`shrink-0 rounded-xl px-3 py-2 text-xs font-medium ${u.is_vip ? 'glass' : 'bg-white text-black'}`}>
                {u.is_vip ? 'VIP\'i kaldır' : 'VIP yap / Ücretsiz aç'}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
