// Poz şablonları: 200x400 koordinat uzayında vektör silüetler.
// k: 'f' = beyaz dolgu, 's' = beyaz kalın çizgi (uzuv), 'x' = ince koyu detay (kıvrım/yüz), 'h' = koyu dolgu (saç/çanta)
export type Item = { d: string; k: 'f' | 's' | 'x' | 'h'; w?: number; tf?: string };
export type CategoryId = 'cafe' | 'beach' | 'street' | 'portrait' | 'full';
// image: şeffaf PNG/WebP yolu (örn. '/poses/sahil-1.png'). Doluysa SVG yerine fotoğraf kesiti gösterilir.
// image verilirse items boş ([]) bırakılabilir; items doluysa görsel yüklenemezse yedek olarak SVG çizilir.
export type Pose = { id: string; name: string; category: CategoryId | 'mine'; items: Item[]; image?: string };

export const CATEGORIES: { id: CategoryId; name: string }[] = [
  { id: 'cafe', name: 'Kafe / Oturma' },
  { id: 'beach', name: 'Sahil / Gün Batımı' },
  { id: 'street', name: 'Sokak Stili' },
  { id: 'portrait', name: 'Portre / Yakın Çekim' },
  { id: 'full', name: 'Boydan Duruş' },
];

/** Kaç poz her kategoride ücretsiz? (İstek: 2. Şu an her kategoride 2 poz olduğu için
 *  paywall'ı görebilmeniz adına 1 yapıldı. Daha fazla poz ekledikten sonra 2 yapın.) */
export const FREE_PER_CATEGORY = 1;

// ---- yardımcılar ----
const limb = (d: string, w = 13): Item => ({ d, k: 's', w });
const fill = (d: string): Item => ({ d, k: 'f' });
const det = (d: string): Item => ({ d, k: 'x' });
const dark = (d: string): Item => ({ d, k: 'h' });
const ell = (cx: number, cy: number, rx: number, ry: number) =>
  `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0`;
const shoes = (lx: number, rx_: number, y: number): Item[] => [fill(ell(lx, y, 12, 6)), fill(ell(rx_, y, 12, 6))];

const head = (x: number, y: number, tilt = 0, s = 1, long = true): Item[] => {
  const tf = `translate(${x} ${y}) rotate(${tilt}) scale(${s})`;
  const hair = long
    ? 'M-21 2 Q-26 -30 0 -29 Q26 -30 21 2 Q18 -14 4 -17 Q-10 -12 -21 2 Z M-21 2 Q-26 38 -15 52 L-8 18 Z M21 2 Q26 38 15 52 L8 18 Z'
    : 'M-21 0 Q-24 -30 0 -29 Q24 -30 21 0 Q16 -13 2 -16 Q-12 -12 -21 0 Z';
  return [
    { d: 'M0 18 L0 44', k: 's', w: 12, tf },
    { d: ell(0, 0, 19, 24), k: 'f', tf },
    { d: hair, k: 'h', tf },
    { d: 'M0 -2 Q3 6 0 9 M-10 -2 Q-6 -5 -3 -2 M3 -2 Q6 -5 10 -2 M-6 15 Q0 18 6 15', k: 'x', tf },
  ];
};

const hand = (x: number, y: number, r = 0, s = 1): Item[] => {
  const tf = `translate(${x} ${y}) rotate(${r}) scale(${s})`;
  return [
    { d: ell(0, 0, 6, 7), k: 'f', tf },
    { d: 'M-4.5 -4 L-6.5 -14 M-1.5 -6 L-2 -17 M1.5 -6 L2.5 -17 M4.5 -4 L7 -14 M-6 2 L-11 -3', k: 's', w: 3, tf },
  ];
};

const table = (y: number): Item[] => [det(`M6 ${y} H194`), det(`M6 ${y + 7} H194`)];

// ---- POZLAR ----
export const POSES: Pose[] = [
  // ÖRNEK — kendi fotoğraf kesitini eklemek için (public/poses/sahil-3.png dosyasını koy):
  // { id: 'beach-3', name: 'Korkuluk', category: 'beach', image: '/poses/sahil-3.png', items: [] },

  // ===== Kafe / Oturma =====
  {
    id: 'cafe-1', name: 'Kahve Yudumu', category: 'cafe',
    items: [
      limb('M88 245 L84 305 L84 382', 18), limb('M112 245 L116 305 L116 382', 18),
      ...shoes(82, 118, 388),
      fill('M72 142 Q100 134 128 142 L125 240 Q100 248 75 240 Z'),
      limb('M100 112 L100 140', 12),
      limb('M72 148 L54 202 L92 218'), ...hand(94, 216, 80),
      limb('M128 148 L148 200 L138 230'), ...hand(138, 232, 0),
      fill('M128 214 h22 l-3 20 h-16 Z'), det('M150 222 q8 2 0 10'),
      ...head(100, 90, -5), ...table(250),
      det('M86 168 Q90 200 84 232 M112 168 Q110 200 116 232'),
    ],
  },
  {
    id: 'cafe-2', name: 'Düşünceli Bakış', category: 'cafe',
    items: [
      limb('M88 245 L82 305 L82 382', 18), limb('M112 245 L118 305 L118 382', 18),
      ...shoes(80, 120, 388),
      fill('M72 142 Q100 134 128 142 L125 240 Q100 248 75 240 Z'),
      limb('M72 148 L52 205 L104 224'), limb('M128 148 L152 206 L128 128'),
      ...head(104, 92, 10), ...hand(126, 124, -20, 1.1),
      ...table(250), det('M90 170 Q94 205 86 235'),
    ],
  },

  // ===== Sahil / Gün Batımı =====
  {
    id: 'beach-1', name: 'Rüzgârda Saçlar', category: 'beach',
    items: [
      limb('M92 300 L92 380', 15), limb('M110 300 L110 380', 15), ...shoes(90, 112, 386),
      limb('M74 104 L48 80 L84 48'), limb('M126 104 L152 80 L116 48'),
      ...hand(84, 46, 20), ...hand(116, 46, -20),
      fill('M72 100 Q100 94 128 100 L124 170 Q152 255 176 304 Q100 326 24 304 Q48 255 76 170 Z'),
      limb('M100 72 L100 96', 12),
      ...head(100, 50, 0),
      dark('M78 50 Q74 125 90 140 L110 140 Q126 125 122 50 Q100 70 78 50 Z'),
      det('M84 190 Q70 250 56 302 M100 180 Q100 250 100 312 M116 190 Q130 250 144 302'),
      det('M10 392 Q100 380 190 392'),
    ],
  },
  {
    id: 'beach-2', name: 'Kumda Diz Üstü', category: 'beach',
    items: [
      limb('M88 292 L78 242 L70 342', 17), limb('M112 292 L122 242 L130 342', 17),
      ...shoes(66, 134, 348),
      fill('M72 202 Q100 194 128 202 L124 296 Q100 304 76 296 Z'),
      limb('M100 176 L100 200', 12),
      limb('M72 208 L56 252 L100 250'), limb('M128 208 L144 252 L102 252'),
      ...hand(100, 250, 90),
      ...head(100, 152, 8), det('M14 356 Q100 340 186 356 M30 366 Q100 354 170 366'),
    ],
  },

  // ===== Sokak Stili =====
  {
    id: 'street-1', name: 'Cepte Eller', category: 'street',
    items: [
      limb('M92 215 L100 300 L112 383', 19), limb('M110 215 L104 300 L88 383', 19),
      ...shoes(114, 84, 389),
      fill('M68 98 Q100 90 132 98 L134 150 L130 222 Q100 230 70 222 L66 150 Z'),
      limb('M70 104 L54 162 L86 204', 15), limb('M130 104 L146 162 L114 204', 15),
      det('M100 98 L100 222 M82 98 L100 130 L118 98 M72 190 Q80 196 90 194 M128 190 Q120 196 110 194'),
      ...head(100, 48, -6, 1, false),
    ],
  },
  {
    id: 'street-2', name: 'Yürüyüş & Çanta', category: 'street',
    items: [
      limb('M92 205 L80 300 L68 384', 19), limb('M110 205 L124 295 L140 380', 19),
      ...shoes(64, 144, 389),
      limb('M72 104 L58 156 L62 204'), ...hand(62, 212, 0),
      fill('M70 98 Q100 90 130 98 L127 150 L126 212 Q100 220 74 212 L72 150 Z'),
      limb('M128 104 L142 140 L128 168'),
      dark('M104 168 h46 v38 h-46 Z'), det('M130 100 L106 168 M130 100 L148 168'),
      ...hand(128, 168, 30),
      ...head(100, 48, 4),
      det('M88 130 Q92 165 86 200'),
    ],
  },

  // ===== Portre / Yakın Çekim =====
  {
    id: 'portrait-1', name: 'Çene Altı El', category: 'portrait',
    items: [
      fill('M10 400 Q10 290 100 262 Q190 290 190 400 Z'),
      limb('M178 400 L170 310 L130 236', 24),
      ...head(100, 148, -8, 2.3),
      ...hand(124, 222, 25, 2),
      det('M60 330 Q100 300 140 330'),
    ],
  },
  {
    id: 'portrait-2', name: 'Saçta El (3/4)', category: 'portrait',
    items: [
      fill('M10 400 Q10 290 100 262 Q190 290 190 400 Z'),
      limb('M22 400 L26 320 L44 190', 24),
      ...head(104, 150, 12, 2.3),
      ...hand(50, 140, -25, 2),
      det('M120 330 Q150 300 170 340'),
    ],
  },

  // ===== Boydan Duruş =====
  {
    id: 'full-1', name: 'Elde Bel', category: 'full',
    items: [
      limb('M90 205 L88 300 L86 384', 20), limb('M112 205 L114 300 L116 384', 20),
      ...shoes(84, 118, 390),
      fill('M70 98 Q100 90 130 98 L126 150 Q122 178 130 210 L70 210 Q78 178 74 150 Z'),
      limb('M72 104 L50 152 L80 194'), ...hand(82, 196, 70),
      limb('M128 104 L140 160 L142 206'), ...hand(142, 214, 0),
      ...head(100, 48, 3),
      det('M88 130 Q92 165 86 200 M112 130 Q108 165 114 200'),
    ],
  },
  {
    id: 'full-2', name: 'Adım Atarken', category: 'full',
    items: [
      limb('M92 205 L78 300 L66 384', 20), limb('M110 205 L126 295 L142 378', 20),
      ...shoes(62, 146, 389),
      limb('M72 104 L58 154 L72 200'), ...hand(73, 208, 0),
      limb('M128 104 L146 150 L156 190'), ...hand(157, 198, -10),
      fill('M70 98 Q100 90 130 98 L127 150 L128 208 L72 208 L73 150 Z'),
      ...head(100, 48, 6),
      det('M86 130 Q90 165 84 200 M114 130 Q112 165 118 200'),
    ],
  },
];
