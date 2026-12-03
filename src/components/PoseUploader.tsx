'use client';
import { useState } from 'react';
import { Loader2, Sparkles, Image as ImageIcon, X } from 'lucide-react';
import { prepareAsIs, removeBackground } from '@/lib/segment';
import type { StoredPose } from '@/lib/customPoses';

export const UPLOAD_INPUT_ID = 'pose-upload-input';

export default function PoseUploader({ onAdd }: { onAdd: (p: StoredPose) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => { if (!busy) { setFile(null); setError(null); } };

  const process = async (removeBg: boolean) => {
    if (!file) return;
    setBusy(true); setError(null);
    try {
      let blob: Blob;
      if (removeBg) {
        try { blob = await removeBackground(file); }
        catch (e) {
          setError(e instanceof Error && e.message.includes('kişi')
            ? e.message
            : 'Arka plan silinemedi (internet bağlantını kontrol et). "Olduğu gibi kullan" seçeneğini deneyebilirsin.');
          setBusy(false);
          return;
        }
      } else {
        blob = await prepareAsIs(file);
      }
      const name = file.name.replace(/\.[^.]+$/, '').slice(0, 24) || 'Pozum';
      onAdd({ id: `my-${Date.now()}`, name, blob, createdAt: Date.now() });
      setFile(null);
    } catch {
      setError('Görsel işlenemedi. Başka bir fotoğraf dene.');
    }
    setBusy(false);
  };

  return (
    <>
      <input
        id={UPLOAD_INPUT_ID} type="file" accept="image/*" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) { setFile(f); setError(null); } e.target.value = ''; }}
      />
      {file && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm" onClick={close}>
          <div className="glass-strong w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 pb-safe" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-start mb-3">
              <div>
                <div className="font-semibold">Pozunu hazırla</div>
                <p className="text-sm text-white/60 mt-1">Fotoğraf cihazında işlenir, sunucuya yüklenmez.</p>
              </div>
              <button onClick={close} disabled={busy} className="glass rounded-full p-2" aria-label="Kapat"><X size={18} /></button>
            </div>

            <button onClick={() => process(true)} disabled={busy}
              className="w-full rounded-2xl bg-white text-black font-semibold py-3.5 flex items-center justify-center gap-2 disabled:opacity-60">
              {busy ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
              {busy ? 'İşleniyor...' : 'Arka planı sil (önerilen)'}
            </button>
            <button onClick={() => process(false)} disabled={busy}
              className="mt-2 w-full glass rounded-2xl py-3.5 flex items-center justify-center gap-2 disabled:opacity-60">
              <ImageIcon size={18} /> Olduğu gibi kullan
            </button>

            {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
            <p className="mt-3 text-xs text-white/40">Yalnızca kullanım hakkına sahip olduğun görselleri yükle. İlk kullanımda model indirilir, birkaç saniye sürebilir.</p>
          </div>
        </div>
      )}
    </>
  );
}
