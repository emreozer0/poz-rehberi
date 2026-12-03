'use client';
import { useState } from 'react';
import type { Pose } from '@/lib/poses';

export default function PoseSvg({ pose, className }: { pose: Pose; className?: string }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (pose.image && !imgFailed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={pose.image}
        alt={pose.name}
        draggable={false}
        onError={() => setImgFailed(true)}
        className={className}
        style={{ width: '100%', height: '100%', objectFit: 'contain', userSelect: 'none', pointerEvents: 'none' }}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 200 400"
      className={className}
      style={{ width: '100%', height: '100%', filter: 'drop-shadow(0 0 2.5px rgba(0,0,0,.7))' }}
      aria-label={pose.name}
    >
      {pose.items.map((it, i) => {
        switch (it.k) {
          case 's':
            return <path key={i} d={it.d} transform={it.tf} fill="none" stroke="#fff" strokeWidth={it.w ?? 12} strokeLinecap="round" strokeLinejoin="round" />;
          case 'f':
            return <path key={i} d={it.d} transform={it.tf} fill="#fff" />;
          case 'h':
            return <path key={i} d={it.d} transform={it.tf} fill="rgba(25,25,25,.78)" />;
          default:
            return <path key={i} d={it.d} transform={it.tf} fill="none" stroke="rgba(0,0,0,.5)" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />;
        }
      })}
    </svg>
  );
}
