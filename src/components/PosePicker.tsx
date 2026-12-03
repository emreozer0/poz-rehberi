'use client';
import { useState } from 'react';
import { Lock, X, Plus, Trash2, Crown } from 'lucide-react';
import { CATEGORIES, POSES, FREE_PER_CATEGORY, type CategoryId, type Pose } from '@/lib/poses';
import { UPLOAD_INPUT_ID } from './PoseUploader';
import PoseSvg from './PoseSvg';

export function isLocked(pose: Pose, isPro: boolean) {
  if (pose.category === 'mine' || isPro) return false;
  const idx = POSES.filter((p) => p.category === pose.category).findIndex((p) => p.id === pose.id);
  return idx >= FREE_PER_CATEGORY;
}

type Props = {
  current: Pose;
  isPro: boolean;
  canUseMine: boolean;
  onNeedUpgrade: () => void;
  customPoses: Pose[];
  onSelect: (p: Pose) => void;
  onDeleteCustom: (id: string) => void;
  onClose: () => void;
};

export default function PosePicker({ current, isPro, canUseMine, onNeedUpgrade, customPoses, onSelect, onDeleteCustom, onClose }: Props) {
  const [cat, setCat] = useState<CategoryId | 'mine'>(current.category);
  const list = cat === 'mine' ? customPoses : POSES.filter((p) => p.category === cat);
  const tabs: { id: CategoryId | 'mine'; name: string }[] = [...CATEGORIES, { id: 'mine', name: 'Pozlarım' }];

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 glass-strong rounded-t-3xl pb-safe" style={{ maxHeight: '62dvh' }}>
      <div className="flex items-center justify-between px-4 pt-4">
        <div className="font-semibold">Poz seç</div>
        <button onClick={onClose} className="glass rounded-full p-2" aria-label="Kapat"><X size={18} /></button>
      </div>

      <div className="flex gap-2 overflow-x-auto px-4 py-3 [scrollbar-width:none]">
        {tabs.map((c) => (
          <button
            key={c.id}
            onClick={() => setCat(c.id)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm transition ${cat === c.id ? 'bg-white text-black font-medium' : 'glass text-white/80'}`}
          >
            {c.id === 'mine' && !canUseMine && <Lock size={12} className="inline mr-1 -mt-0.5" />}{c.name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-3 px-4 pb-4 overflow-y-auto" style={{ maxHeight: '40dvh' }}>
        {cat === 'mine' && !canUseMine && (
          <div className="col-span-3 rounded-2xl glass p-4 text-sm text-center">
            <Crown size={22} className="mx-auto mb-2" />
            <p className="text-white/80">Kendi pozlarını yüklemek ve tüm cihazlarında kullanmak VIP/Pro üyelere özel.</p>
            <button onClick={onNeedUpgrade} className="mt-3 rounded-2xl bg-white text-black font-semibold px-5 py-2.5">VIP&apos;e geç / kod gir</button>
          </div>
        )}
        {cat === 'mine' && canUseMine && (
          <label
            htmlFor={UPLOAD_INPUT_ID}
            className="rounded-2xl border border-dashed border-white/30 aspect-[1/1.6] flex flex-col items-center justify-center gap-2 text-sm text-white/80 cursor-pointer"
          >
            <Plus size={22} />
            Poz yükle
          </label>
        )}
        {list.map((p) => {
          const locked = isLocked(p, isPro);
          return (
            <div key={p.id} className="relative">
              <button
                onClick={() => onSelect(p)}
                className={`relative w-full rounded-2xl bg-white/5 border p-2 aspect-[1/1.6] ${current.id === p.id ? 'border-white' : 'border-white/10'}`}
              >
                <div className={`h-full ${locked ? 'opacity-40' : ''}`}><PoseSvg pose={p} /></div>
                {locked && <Lock size={16} className="absolute top-2 right-2" />}
                <div className="absolute bottom-1.5 inset-x-0 text-[11px] text-white/70 text-center truncate px-1">{p.name}</div>
              </button>
              {p.category === 'mine' && (
                <button
                  onClick={() => onDeleteCustom(p.id)}
                  className="absolute top-1.5 right-1.5 glass rounded-full p-1.5"
                  aria-label="Pozu sil"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          );
        })}
        {cat === 'mine' && canUseMine && list.length === 0 && (
          <p className="col-span-2 text-sm text-white/50 self-center">Pinterest&apos;ten ya da galerinden bir poz fotoğrafı yükle.</p>
        )}
      </div>
    </div>
  );
}
