'use client';
import { useState } from 'react';
import { Lock, X } from 'lucide-react';
import { CATEGORIES, POSES, FREE_PER_CATEGORY, type CategoryId, type Pose } from '@/lib/poses';
import PoseSvg from './PoseSvg';

export function isLocked(pose: Pose, isPro: boolean) {
  if (isPro) return false;
  const idx = POSES.filter((p) => p.category === pose.category).findIndex((p) => p.id === pose.id);
  return idx >= FREE_PER_CATEGORY;
}

type Props = { current: Pose; isPro: boolean; onSelect: (p: Pose) => void; onClose: () => void };

export default function PosePicker({ current, isPro, onSelect, onClose }: Props) {
  const [cat, setCat] = useState<CategoryId>(current.category);
  const list = POSES.filter((p) => p.category === cat);

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 glass-strong rounded-t-3xl pb-safe" style={{ maxHeight: '62dvh' }}>
      <div className="flex items-center justify-between px-4 pt-4">
        <div className="font-semibold">Poz seç</div>
        <button onClick={onClose} className="glass rounded-full p-2" aria-label="Kapat"><X size={18} /></button>
      </div>

      <div className="flex gap-2 overflow-x-auto px-4 py-3 [scrollbar-width:none]">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            onClick={() => setCat(c.id)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm transition ${cat === c.id ? 'bg-white text-black font-medium' : 'glass text-white/80'}`}
          >
            {c.name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-3 px-4 pb-4 overflow-y-auto" style={{ maxHeight: '40dvh' }}>
        {list.map((p) => {
          const locked = isLocked(p, isPro);
          return (
            <button
              key={p.id}
              onClick={() => onSelect(p)}
              className={`relative rounded-2xl bg-white/5 border p-2 aspect-[1/1.6] ${current.id === p.id ? 'border-white' : 'border-white/10'}`}
            >
              <div className={locked ? 'opacity-40' : ''}><PoseSvg pose={p} /></div>
              {locked && <Lock size={16} className="absolute top-2 right-2" />}
              <div className="absolute bottom-1.5 inset-x-0 text-[11px] text-white/70 text-center truncate px-1">{p.name}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
