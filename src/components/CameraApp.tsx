'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  SwitchCamera, FlipHorizontal2, Plus, Minus, LayoutGrid, User as UserIcon,
  X, Download, Share2, Crown, LogOut, ShieldCheck,
} from 'lucide-react';
import { POSES, type Pose } from '@/lib/poses';
import { useProfile } from '@/lib/useProfile';
import PoseSvg from './PoseSvg';
import PosePicker, { isLocked } from './PosePicker';
import PaywallModal from './PaywallModal';
import PoseUploader from './PoseUploader';
import { listCustom, saveCustom, deleteCustom, type StoredPose } from '@/lib/customPoses';
import { uploadPose, removeCloudPose, syncPoses } from '@/lib/cloudPoses';

type Facing = 'environment' | 'user';

export default function CameraApp() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [facing, setFacing] = useState<Facing>('environment');
  const [camError, setCamError] = useState<string | null>(null);

  const [pose, setPose] = useState<Pose>(POSES[0]);
  const [custom, setCustom] = useState<Pose[]>([]);
  const [opacity, setOpacity] = useState(0.45);
  const [scale, setScale] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [flip, setFlip] = useState(false);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const [capturing, setCapturing] = useState(false);
  const [flash, setFlash] = useState(false);
  const [shot, setShot] = useState<{ url: string; blob: Blob } | null>(null);
  const [lastShot, setLastShot] = useState<{ url: string; blob: Blob } | null>(null);

  const { user, profile, isPro, refresh, signOut } = useProfile();

  // ---------- Kamera ----------
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        streamRef.current?.getTracks().forEach((t) => t.stop());
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: facing }, width: { ideal: 4096 }, height: { ideal: 2160 } },
        });
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        setCamError(null);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch (e) {
        setCamError('Kameraya erişilemedi. Tarayıcı ayarlarından kamera iznini ver ve sayfayı yenile (HTTPS gerekir).');
      }
    })();
    return () => { cancelled = true; };
  }, [facing]);

  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), []);

  // ---------- Sürükle & iki parmakla yakınlaştır ----------
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const lastDist = useRef<number | null>(null);

  const onPointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    lastDist.current = null;
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    if (pts.length === 1) {
      setPos((p) => ({ x: p.x + (e.clientX - prev.x), y: p.y + (e.clientY - prev.y) }));
    } else if (pts.length >= 2) {
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (lastDist.current) {
        const ratio = d / lastDist.current;
        setScale((s) => Math.min(3, Math.max(0.35, s * ratio)));
      }
      lastDist.current = d;
    }
  };
  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    lastDist.current = null;
  };

  // ---------- Kullanıcının yüklediği pozlar (VIP/Pro özelliği) ----------
  // Sadece VIP'e kısıtlamak için: const canUseMine = !!profile?.is_vip;
  const canUseMine = isPro;

  const toPose = (sp: StoredPose): Pose => ({
    id: sp.id, name: sp.name, category: 'mine', items: [], image: URL.createObjectURL(sp.blob),
  });

  // Yerel pozlar yalnızca VIP/Pro iken yüklenir (silinmez; üyelik biterse sadece gizlenir)
  useEffect(() => {
    if (!canUseMine) { setCustom([]); return; }
    let alive = true;
    (async () => {
      const list = await listCustom().catch(() => [] as StoredPose[]);
      if (alive) setCustom(list.map(toPose));
      if (user) {
        // buluttan eksikleri indir, buluta çıkmayanları yükle
        const added = await syncPoses(user.id).catch(() => [] as StoredPose[]);
        if (alive && added.length) setCustom((c) => [...added.map(toPose), ...c]);
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canUseMine, user?.id]);

  const addCustom = (sp: StoredPose) => {
    saveCustom(sp).catch(() => {});
    if (user) uploadPose(user.id, sp).catch(() => {});
    const np = toPose(sp);
    setCustom((c) => [np, ...c]);
    setPose(np);
    setPos({ x: 0, y: 0 });
    setScale(1);
    setPickerOpen(false);
  };

  const removeCustom = (id: string) => {
    deleteCustom(id).catch(() => {});
    if (user) removeCloudPose(id).catch(() => {});
    setCustom((c) => c.filter((p) => p.id !== id));
    if (pose.id === id) setPose(POSES[0]);
  };

  // ---------- Poz seçimi ----------
  const selectPose = (p: Pose) => {
    if (isLocked(p, isPro)) { setPaywallOpen(true); return; }
    setPose(p);
    setPos({ x: 0, y: 0 });
    setScale(1);
    setPickerOpen(false);
  };

  // ---------- Fotoğraf çek ----------
  const capture = async () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth || capturing) return;
    setPickerOpen(false);
    setCapturing(true); // poz katmanı + arayüz gizlenir
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext('2d')!.drawImage(v, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.95));

    setFlash(true);
    setTimeout(() => setFlash(false), 160);
    if (blob) {
      const url = URL.createObjectURL(blob);
      setShot({ url, blob });
      setLastShot({ url, blob });
    }
    setCapturing(false);
  };

  const closeShot = () => setShot(null);
  const fileName = () => `poz-${new Date().toISOString().replace(/[:.]/g, '-')}.jpg`;

  const share = async () => {
    if (!shot) return;
    const file = new File([shot.blob], fileName(), { type: 'image/jpeg' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); } catch { /* kullanıcı iptal etti */ }
    } else {
      alert('Bu tarayıcı paylaşımı desteklemiyor. İndir düğmesini kullan.');
    }
  };

  const mirrorVideo = facing === 'user';
  const canShare = typeof navigator !== 'undefined' && !!navigator.share;

  return (
    <main className="fixed inset-0 overflow-hidden bg-black" style={{ height: '100dvh' }}>
      {/* Canlı kamera */}
      <video
        ref={videoRef}
        playsInline muted autoPlay
        className="absolute inset-0 h-full w-full object-cover"
        style={{ transform: mirrorVideo ? 'scaleX(-1)' : undefined }}
      />

      {camError && (
        <div className="absolute inset-0 flex items-center justify-center p-8 text-center text-white/70 text-sm">{camError}</div>
      )}

      {/* Hayalet poz katmanı */}
      {!capturing && (
        <div
          className="absolute inset-0 flex items-center justify-center touch-none select-none"
          onPointerDown={onPointerDown} onPointerMove={onPointerMove}
          onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
        >
          <div
            style={{
              height: '88dvh', aspectRatio: '1 / 2', opacity,
              transform: `translate(${pos.x}px, ${pos.y}px) scale(${scale}) scaleX(${flip ? -1 : 1})`,
              transformOrigin: 'center', pointerEvents: 'none',
            }}
          >
            <PoseSvg pose={pose} />
          </div>
        </div>
      )}

      {/* Üst bar */}
      {!capturing && (
        <div className="absolute top-0 inset-x-0 pt-safe px-4 flex items-center justify-between pointer-events-none">
          <button onClick={() => setAccountOpen(true)} className="glass rounded-full p-3 pointer-events-auto" aria-label="Hesap">
            <UserIcon size={20} />
          </button>
          <div className="glass rounded-full px-4 py-2 text-sm pointer-events-none flex items-center gap-1.5">
            {isPro && <Crown size={14} />} {pose.name}
          </div>
          <div className="flex gap-2 pointer-events-auto">
            <button onClick={() => setFlip((f) => !f)} className={`glass rounded-full p-3 ${flip ? 'bg-white/30' : ''}`} aria-label="Pozu ters çevir">
              <FlipHorizontal2 size={20} />
            </button>
            <button onClick={() => setFacing((f) => (f === 'environment' ? 'user' : 'environment'))} className="glass rounded-full p-3" aria-label="Kamerayı çevir">
              <SwitchCamera size={20} />
            </button>
          </div>
        </div>
      )}

      {/* Alt kontroller */}
      {!capturing && !pickerOpen && (
        <div className="absolute bottom-0 inset-x-0 pb-safe px-5 pointer-events-none">
          <div className="glass rounded-3xl p-3 mb-4 flex items-center gap-3 pointer-events-auto">
            <span className="text-[11px] text-white/60 w-8 text-center">{Math.round(opacity * 100)}%</span>
            <input
              type="range" min={10} max={90} value={Math.round(opacity * 100)}
              onChange={(e) => setOpacity(Number(e.target.value) / 100)}
              className="flex-1" aria-label="Poz opaklığı"
            />
            <button onClick={() => setScale((s) => Math.max(0.35, s - 0.1))} className="glass rounded-full p-2" aria-label="Küçült"><Minus size={16} /></button>
            <button onClick={() => setScale((s) => Math.min(3, s + 0.1))} className="glass rounded-full p-2" aria-label="Büyüt"><Plus size={16} /></button>
          </div>

          <div className="flex items-center justify-between pointer-events-auto pb-2">
            <button
              onClick={() => lastShot && setShot(lastShot)}
              className="h-14 w-14 rounded-2xl overflow-hidden glass flex items-center justify-center"
              disabled={!lastShot} aria-label="Son fotoğraf"
            >
              {lastShot ? <img src={lastShot.url} alt="" className="h-full w-full object-cover" /> : null}
            </button>

            <button onClick={capture} aria-label="Fotoğraf çek"
              className="h-[76px] w-[76px] rounded-full border-4 border-white flex items-center justify-center active:scale-95 transition">
              <span className="h-[60px] w-[60px] rounded-full bg-white" />
            </button>

            <button onClick={() => setPickerOpen(true)} className="h-14 w-14 rounded-2xl glass flex items-center justify-center" aria-label="Pozlar">
              <LayoutGrid size={22} />
            </button>
          </div>
        </div>
      )}

      {pickerOpen && (
        <PosePicker
          current={pose} isPro={isPro} canUseMine={canUseMine} customPoses={custom}
          onNeedUpgrade={() => { setPickerOpen(false); setPaywallOpen(true); }}
          onSelect={selectPose} onDeleteCustom={removeCustom} onClose={() => setPickerOpen(false)}
        />
      )}
      <PoseUploader onAdd={addCustom} cloud={!!user} />

      {flash && <div className="absolute inset-0 bg-white z-50 pointer-events-none" />}

      {/* Önizleme */}
      {shot && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col">
          <div className="pt-safe px-4 flex justify-end">
            <button onClick={closeShot} className="glass rounded-full p-3" aria-label="Kapat"><X size={20} /></button>
          </div>
          <div className="flex-1 flex items-center justify-center p-4 min-h-0">
            <img src={shot.url} alt="Çekilen fotoğraf" className="max-h-full max-w-full rounded-2xl object-contain" />
          </div>
          <div className="pb-safe px-5 flex gap-3 pb-6">
            <a href={shot.url} download={fileName()} className="flex-1 rounded-2xl bg-white text-black font-semibold py-3.5 flex items-center justify-center gap-2">
              <Download size={18} /> İndir
            </a>
            {canShare && (
              <button onClick={share} className="flex-1 glass rounded-2xl font-semibold py-3.5 flex items-center justify-center gap-2">
                <Share2 size={18} /> Paylaş
              </button>
            )}
          </div>
        </div>
      )}

      {/* Hesap sayfası */}
      {accountOpen && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 backdrop-blur-sm" onClick={() => setAccountOpen(false)}>
          <div className="glass-strong w-full max-w-md rounded-t-3xl p-5 pb-safe" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <div className="font-semibold">Hesap</div>
              <button onClick={() => setAccountOpen(false)} className="glass rounded-full p-2"><X size={18} /></button>
            </div>
            {user ? (
              <>
                <div className="text-sm text-white/80 break-all">{user.email}</div>
                <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs">
                  {profile?.is_vip ? 'VIP' : isPro ? 'Pro' : 'Ücretsiz'}
                </div>
                <div className="mt-4 space-y-2">
                  {!isPro && (
                    <button onClick={() => { setAccountOpen(false); setPaywallOpen(true); }} className="w-full rounded-2xl bg-white text-black font-semibold py-3 flex items-center justify-center gap-2">
                      <Crown size={18} /> Pro&apos;ya geç / kod gir
                    </button>
                  )}
                  <Link href="/admin" className="w-full glass rounded-2xl py-3 flex items-center justify-center gap-2 text-sm"><ShieldCheck size={16} /> Yönetim paneli</Link>
                  <button onClick={async () => { await signOut(); setAccountOpen(false); }} className="w-full glass rounded-2xl py-3 flex items-center justify-center gap-2 text-sm">
                    <LogOut size={16} /> Çıkış yap
                  </button>
                </div>
              </>
            ) : (
              <div className="space-y-2">
                <p className="text-sm text-white/70">Pro özelliklerini ve promosyon kodunu kullanmak için giriş yap.</p>
                <Link href="/login" className="block w-full rounded-2xl bg-white text-black font-semibold py-3 text-center">Giriş yap / Kayıt ol</Link>
              </div>
            )}
          </div>
        </div>
      )}

      {paywallOpen && (
        <PaywallModal loggedIn={!!user} onClose={() => setPaywallOpen(false)} onRedeemed={refresh} />
      )}
    </main>
  );
}
