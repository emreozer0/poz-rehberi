'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const supabase = getSupabase();
    if (mode === 'signin') {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) return setMsg({ ok: false, text: 'E-posta veya şifre hatalı.' });
      router.push('/');
    } else {
      const { data, error } = await supabase.auth.signUp({
        email, password, options: { emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined },
      });
      setBusy(false);
      if (error) return setMsg({ ok: false, text: error.message });
      if (data.session) router.push('/');
      else setMsg({ ok: true, text: 'Kayıt tamamlandı. E-postana gelen doğrulama bağlantısına tıkla, sonra giriş yap.' });
    }
  };

  return (
    <main className="min-h-dvh flex flex-col px-6 pt-safe pb-safe">
      <Link href="/" className="glass rounded-full p-3 w-fit mt-2" aria-label="Geri"><ArrowLeft size={20} /></Link>
      <div className="flex-1 flex flex-col justify-center max-w-sm w-full mx-auto">
        <h1 className="text-3xl font-semibold">{mode === 'signin' ? 'Giriş yap' : 'Hesap oluştur'}</h1>
        <p className="text-white/60 mt-2 text-sm">Pro erişimin ve promosyon kodun hesabına bağlanır.</p>

        <form onSubmit={submit} className="mt-8 space-y-3">
          <input
            type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="E-posta" autoComplete="email"
            className="w-full rounded-2xl bg-white/10 border border-white/15 px-4 py-3.5 outline-none placeholder:text-white/30 focus:border-white/50"
          />
          <input
            type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Şifre (en az 6 karakter)"
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            className="w-full rounded-2xl bg-white/10 border border-white/15 px-4 py-3.5 outline-none placeholder:text-white/30 focus:border-white/50"
          />
          <button disabled={busy} className="w-full rounded-2xl bg-white text-black font-semibold py-3.5 disabled:opacity-50">
            {busy ? 'Bekle...' : mode === 'signin' ? 'Giriş yap' : 'Kayıt ol'}
          </button>
        </form>

        {msg && <p className={`mt-4 text-sm ${msg.ok ? 'text-emerald-300' : 'text-red-300'}`}>{msg.text}</p>}

        <button onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setMsg(null); }} className="mt-6 text-sm text-white/70 underline">
          {mode === 'signin' ? 'Hesabın yok mu? Kayıt ol' : 'Zaten hesabın var mı? Giriş yap'}
        </button>
      </div>
    </main>
  );
}
