// Fotoğraftaki kişiyi cihaz üzerinde ayırır (Google MediaPipe, Apache-2.0). Görsel sunucuya gönderilmez.
const VERSION = '0.10.14';
const VISION_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/vision_bundle.mjs`;
const WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`;
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite';

let segmenterPromise: Promise<any> | null = null;

async function getSegmenter() {
  if (!segmenterPromise) {
    segmenterPromise = (async () => {
      const vision: any = await import(/* webpackIgnore: true */ VISION_URL);
      const fileset = await vision.FilesetResolver.forVisionTasks(WASM_URL);
      const make = (delegate: 'GPU' | 'CPU') =>
        vision.ImageSegmenter.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate },
          runningMode: 'IMAGE',
          outputCategoryMask: true,
          outputConfidenceMasks: false,
        });
      try { return await make('GPU'); } catch { return await make('CPU'); }
    })();
    segmenterPromise.catch(() => { segmenterPromise = null; });
  }
  return segmenterPromise;
}

async function toCanvas(file: File, maxSide = 1280): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * k));
  c.height = Math.max(1, Math.round(bmp.height * k));
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c;
}

const toBlob = (c: HTMLCanvasElement, type: string, q?: number) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('blob'))), type, q));

/** Fotoğrafı olduğu gibi (küçültüp) döndürür. */
export async function prepareAsIs(file: File): Promise<Blob> {
  return toBlob(await toCanvas(file), 'image/jpeg', 0.9);
}

/** Arka planı siler, kişiye göre kırpar, şeffaf PNG döndürür. */
export async function removeBackground(file: File): Promise<Blob> {
  const src = await toCanvas(file);
  const seg = await getSegmenter();
  const result = seg.segment(src);
  const mask = result.categoryMask;
  const data: Uint8Array = mask.getAsUint8Array();
  const mw: number = mask.width;
  const mh: number = mask.height;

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
  try { mask.close?.(); result.close?.(); } catch { /* yoksay */ }

  if (count < mw * mh * 0.02) throw new Error('Fotoğrafta kişi bulunamadı.');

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
  return toBlob(fin, 'image/png');
}
