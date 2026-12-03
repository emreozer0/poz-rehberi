import { ImageResponse } from 'next/og';

export const runtime = 'edge';

export async function GET(_req: Request, { params }: { params: { size: string } }) {
  const size = Math.min(1024, Math.max(48, parseInt(params.size) || 192));
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: size * 0.56, height: size * 0.56, borderRadius: '50%', border: `${size * 0.04}px solid #fff`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ width: size * 0.34, height: size * 0.34, borderRadius: '50%', background: '#fff', opacity: 0.55 }} />
        </div>
      </div>
    ),
    { width: size, height: size }
  );
}
