// @mediapipe/tasks-vision dosyalarını public/mediapipe altına kopyalar (kendi sitemizden servis edilir).
import { cpSync, mkdirSync, existsSync } from 'node:fs';
const src = 'node_modules/@mediapipe/tasks-vision';
if (!existsSync(src)) { console.warn('tasks-vision bulunamadı, kopyalama atlandı'); process.exit(0); }
mkdirSync('public/mediapipe', { recursive: true });
cpSync(`${src}/vision_bundle.mjs`, 'public/mediapipe/vision_bundle.mjs');
cpSync(`${src}/wasm`, 'public/mediapipe/wasm', { recursive: true });
