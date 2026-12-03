'use client';
import { useState } from 'react';
import Link from 'next/link';
import { X, Crown, Ticket, Check } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';

const MESSAGES: Record<string, string> = {
  ok: 'Kod kabul edildi! Hesabın Pro/VIP oldu.',
  invalid: 'Bu kod geçerli değil.',
  expired: 'Bu kodun süresi dolmuş.',
  already_used: 'Bu kodu zaten kullandın.',
  exhausted: 'Bu kodun kullanım hakkı bitti.',
  not_authenticated: 'Önce giriş yapmalısın.',
};

type Props = { loggedIn: boolean; onClose: () => void; onRedeemed: () => void };

export default function PaywallModal({ loggedIn, onClose, onRedeemed }: Props) {
  const [plan, setPlan] = useState<'monthly' | 'lifetime'>('lifetime');
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [showCode, setShowCode] = useState(false);

  const redeem = async () => {
    if (!code.trim()) return;
    setBusy(true);
    const { data, error } = await getSupabase().rpc('redeem_promo', { p_code: code });
    setBusy(false);
    if (error) return setMsg({ ok: false, text: 'Bir hata oluştu, tekrar dene.' });
    const status = String(data);
    setMsg({ ok: status === 'ok', text: MESSAGES[status] ?? 'Bilinmeyen sonuç.' });
    if (status === 'ok') { onRedeemed(); setTimeout(onClose, 1200); }
  };

  const pay = () => {
    // TODO: İyzico / Lemon Squeezy checkout'unu burada başlat.
    alert(`Ödeme entegrasyonu yakında. Seçilen plan: ${plan === 'monthly' ? 'Aylık ₺49,99' : 'Ömür boyu ₺149,99'}`);
  };

  const Plan = ({ id, title, price, sub }: { id: 'monthly' | 'lifetime'; title: string; price: string; sub: string }) => (
    <button
      onClick={() => setPlan(id)}
      className={`w-full text-left rounded-2xl p-4 border transition ${plan === id ? 'border-white bg-white/15' : 'border-white/15 bg-white/5'}`}
    >
      <div className="flex items-center justify-between">
        <div>
          <div className="font-semibold">{title}</div>
          <div className="text-xs text-white/60">{sub}</div>
        </div>
        <div className="text-lg font-semibold">{price}</div>
      </div>
    </button>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div className="glass-strong w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 pb-safe" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-start mb-4">
          <div>
            <div className="flex items-center gap-2 text-lg font-semibold"><Crown size={20} /> Pro&apos;ya geç</div>
            <p className="text-sm text-white/60 mt-1">Tüm kategorilerdeki pozlara ve gelecek yeni pozlara sınırsız eriş.</p>
          </div>
          <button onClick={onClose} className="glass rounded-full p-2" aria-label="Kapat"><X size={18} /></button>
        </div>

        <div className="space-y-2">
          <Plan id="monthly" title="Aylık plan" price="₺49,99/ay" sub="İstediğin zaman iptal et" />
          <Plan id="lifetime" title="Tek seferlik ömür boyu erişim" price="₺149,99" sub="Bir kez öde, hep kullan" />
        </div>

        <button onClick={pay} className="mt-4 w-full rounded-2xl bg-white text-black font-semibold py-3.5 active:scale-[.98] transition">
          {plan === 'monthly' ? 'Aylık planı başlat' : 'Ömür boyu erişimi al'}
        </button>

        <div className="mt-4 border-t border-white/10 pt-4">
          {!loggedIn ? (
            <Link href="/login" className="block text-center text-sm text-white/80 underline">Kodun veya hesabın var mı? Giriş yap</Link>
          ) : !showCode ? (
            <button onClick={() => setShowCode(true)} className="mx-auto flex items-center gap-2 text-sm text-white/80">
              <Ticket size={16} /> Davet / promosyon kodu gir
            </button>
          ) : (
            <div>
              <div className="flex gap-2">
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="KOD"
                  autoCapitalize="characters"
                  className="flex-1 rounded-xl bg-white/10 border border-white/15 px-3 py-3 outline-none placeholder:text-white/30 tracking-widest"
                />
                <button onClick={redeem} disabled={busy} className="rounded-xl bg-white/15 border border-white/20 px-4 font-medium disabled:opacity-50">
                  {busy ? '...' : 'Uygula'}
                </button>
              </div>
              {msg && (
                <p className={`mt-2 text-sm flex items-center gap-1 ${msg.ok ? 'text-emerald-300' : 'text-red-300'}`}>
                  {msg.ok && <Check size={14} />} {msg.text}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
