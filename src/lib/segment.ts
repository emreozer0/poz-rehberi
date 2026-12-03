// Fotoğraftaki kişiyi cihaz üzerinde ayırır (Google MediaPipe, Apache-2.0). Görsel sunucuya gönderilmez.
const VERSION = '0.10.14';
// Önce kendi sitemizden (public/mediapipe), olmazsa CDN'den yüklenir.
const VISION_URLS = ['/mediapipe/vision_bundle.mjs', `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/vision_bundle.mjs`];
const WASM_URLS = ['/mediapipe/wasm', `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`];
const MODEL_URLS = [
  '/models/selfie_multiclass_256x256.tflite',
  'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite',
];

export const debugLog: string[] = [];
const note = (m: string) => { debugLog.push(m); console.warn('[segment]', m); };
const errMsg = (e: unknown) => (e instanceof Error ? `${e.name}: ${e.message}` : String(e)).slice(0, 120);

export class SegmentError extends Error {
  constructor(public code: 'LOAD' | 'NOPERSON' | 'RUN', msg: string) { super(msg); }
}

const segmenters: Partial<Record<'GPU' | 'CPU', Promise<any>>> = {};
let assets: Promise<{ vision: any; fileset: any; model: Uint8Array }> | null = null;

async function loadAssets() {
  if (!assets) {
    assets = (async () => {
      let vision: any = null;
      for (const u of VISION_URLS) {
        try { vision = await import(/* webpackIgnore: true */ u); break; } catch (e) { note(`motor ${u}: ${errMsg(e)}`); }
      }
      if (!vision) throw new SegmentError('LOAD', 'Arka plan motoru yüklenemedi.');

      let fileset: any = null;
      for (const u of WASM_URLS) {
        try { fileset = await vision.FilesetResolver.forVisionTasks(u); break; } catch (e) { note(`wasm ${u}: ${errMsg(e)}`); }
      }
      if (!fileset) throw new SegmentError('LOAD', 'Arka plan motoru yüklenemedi.');

      let model: Uint8Array | null = null;
      for (const u of MODEL_URLS) {
        try {
          const r = await fetch(u);
          if (!r.ok) { note(`model ${u}: HTTP ${r.status}`); continue; }
          const buf = new Uint8Array(await r.arrayBuffer());
          if (buf.byteLength > 100_000) { model = buf; break; } // 404 HTML sayfasını model sanma
          note(`model ${u}: dosya çok küçük (${buf.byteLength} B)`);
        } catch (e) { note(`model ${u}: ${errMsg(e)}`); }
      }
      if (!model) throw new SegmentError('LOAD', 'Model indirilemedi.');
      return { vision, fileset, model };
    })();
    assets.catch(() => { assets = null; });
  }
  return assets;
}

function getSegmenter(delegate: 'GPU' | 'CPU') {
  if (!segmenters[delegate]) {
    segmenters[delegate] = (async () => {
      const { vision, fileset, model } = await loadAssets();
      return vision.ImageSegmenter.createFromOptions(fileset, {
        baseOptions: { modelAssetBuffer: model, delegate },
        runningMode: 'IMAGE',
        outputCategoryMask: true,
        outputConfidenceMasks: false,
      });
    })();
    segmenters[delegate]!.catch(() => { delete segmenters[delegate]; });
  }
  return segmenters[delegate]!;
}

/** Telefonlarda GPU hem belleği şişiriyor hem de boş/hatalı sonuç verebiliyor; 256x256 model CPU'da yeterince hızlı.
 *  Her işlemden sonra model kapatılır, böylece art arda kullanımda bellek dolmaz. */
async function runMask(src: HTMLCanvasElement) {
  const attempt = async () => {
    const seg = await getSegmenter('CPU');
    try {
      const result = seg.segment(src);
      const mask = result.categoryMask;
      const data = new Uint8Array(mask.getAsUint8Array()); // kopya: close() sonrası geçerli kalsın
      const w: number = mask.width, h: number = mask.height;
      try { mask.close?.(); result.close?.(); } catch { /* yoksay */ }
      return { data, w, h };
    } finally {
      delete segmenters['CPU'];
      try { seg.close?.(); } catch { /* yoksay */ }
    }
  };
  try { return await attempt(); }
  catch (e1) {
    note(`CPU 1. deneme: ${errMsg(e1)}`);
    try { return await attempt(); }
    catch (e2) {
      note(`CPU 2. deneme: ${errMsg(e2)}`);
      if (e2 instanceof SegmentError) throw e2;
      throw new SegmentError('RUN', 'Arka plan silme çalışmadı.');
    }
  }
}

const release = (c: HTMLCanvasElement) => { c.width = 0; c.height = 0; }; // iOS'ta canvas belleğini hemen geri ver

async function toCanvas(file: File, maxSide = 1024): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => createImageBitmap(file));
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * k));
  c.height = Math.max(1, Math.round(bmp.height * k));
  const ctx = c.getContext('2d');
  if (!ctx) { bmp.close(); throw new Error('canvas'); }
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c;
}

const toBlob = (c: HTMLCanvasElement, type: string, q?: number) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('blob'))), type, q));

/** Fotoğrafı olduğu gibi (küçültüp) döndürür. */
export async function prepareAsIs(file: File): Promise<Blob> {
  try {
    const c = await toCanvas(file);
    try { return await toBlob(c, 'image/jpeg', 0.9); } finally { release(c); }
  } catch (e) {
    console.warn('[segment] küçültme başarısız, orijinal dosya kullanılıyor', e);
    return file.slice(0, file.size, file.type || 'image/jpeg');
  }
}

/** Arka planı siler, kişiye göre kırpar, şeffaf PNG döndürür. */
export async function removeBackground(file: File): Promise<Blob> {
  debugLog.length = 0;
  const src = await toCanvas(file);
  let mw = 0, mh = 0, data: Uint8Array;
  try { ({ data, w: mw, h: mh } = await runMask(src)); } catch (e) { release(src); throw e; }

  const mc = document.createElement('canvas');
  mc.width = mw; mc.height = mh;
  const mctx = mc.getContext('2d')!;
  const img = mctx.createImageData(mw, mh);
  let minX = mw, minY = mh, maxX = -1, maxY = -1, count = 0;
  for (let i = 0; i < data.length; i++) {
    const on = data[i] > 0;
    const j = i * 4;
    img.data[j] = 255; img.data[j + 1] = 255; img.data[j + 2] = 255; img.data[j + 3] = on ? 255 : 0;
    if (on) {
      const x = i % mw, y = (i / mw) | 0;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      count++;
    }
  }
  mctx.putImageData(img, 0, 0);
  if (count < mw * mh * 0.01) { release(src); release(mc); throw new SegmentError('NOPERSON', 'Fotoğrafta kişi bulunamadı.'); }

  const out = document.createElement('canvas');
  out.width = src.width; out.height = src.height;
  const o = out.getContext('2d')!;
  o.drawImage(src, 0, 0);
  o.globalCompositeOperation = 'destination-in';
  o.filter = 'blur(1.5px)'; // desteklemeyen tarayıcılarda yok sayılır
  o.drawImage(mc, 0, 0, out.width, out.height);
  o.filter = 'none';

  // kişiye göre kırp (+ küçük pay)
  const sx = out.width / mw, sy = out.height / mh;
  const pad = 6;
  const cx = Math.max(0, Math.floor(minX * sx) - pad);
  const cy = Math.max(0, Math.floor(minY * sy) - pad);
  const cw = Math.min(out.width - cx, Math.ceil((maxX + 1) * sx) - cx + pad);
  const ch = Math.min(out.height - cy, Math.ceil((maxY + 1) * sy) - cy + pad);
  const fin = document.createElement('canvas');
  fin.width = cw; fin.height = ch;
  fin.getContext('2d')!.drawImage(out, cx, cy, cw, ch, 0, 0, cw, ch);
  const blob = await toBlob(fin, 'image/png');
  [src, mc, out, fin].forEach(release);
  return blob;
}
