// Auto outline: tap the dog on a photo and it gets a sticker-like border.
// Uses Google's MediaPipe "magic touch" model, which runs on the phone itself. If the model
// can't load (no internet), a simpler colour-based selection is used so the feature still works.
import { S, markDirty } from './state';
import { emit, toast } from './store';
import type { Img, Layer, Mask } from './types';

const MP_VER = '0.10.14';
type Segmenter = { segment: (img: unknown, roi: unknown, cb: (r: { categoryMask: { width: number; height: number; getAsUint8Array(): Uint8Array } }) => void) => void };
let segP: Promise<Segmenter> | null = null, segMode = '';

function loadSegmenter() {
  return segP ||= (async () => {
    const base = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VER}`;
    const mp = await import(/* @vite-ignore */ `${base}/vision_bundle.mjs`).catch(() => import(/* @vite-ignore */ base));
    const files = await mp.FilesetResolver.forVisionTasks(`${base}/wasm`);
    const opts = (d: string) => ({ baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/interactive_segmenter/magic_touch/float32/1/magic_touch.tflite', delegate: d },
      outputCategoryMask: true, outputConfidenceMasks: false });
    try { return await mp.InteractiveSegmenter.createFromOptions(files, opts('GPU')); }
    catch { return await mp.InteractiveSegmenter.createFromOptions(files, opts('CPU')); }
  })().catch(e => { segP = null; throw e; });
}

const MASK_MAX = 1024;
// binary mask {w, h, a: 0/1} at most MASK_MAX on the long side
async function segmentAt(img: Img['src'], nx: number, ny: number): Promise<Mask> {
  try {
    const seg: Segmenter = await Promise.race([loadSegmenter(), new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), 25000))]);
    const res = await new Promise<Mask>((ok, bad) => {
      try {
        seg.segment(img, { keypoint: { x: nx, y: ny } }, r => {
          const m = r.categoryMask; const w = m.width, h = m.height, raw = m.getAsUint8Array();
          const fg = raw[Math.min(h-1, Math.floor(ny*h))*w + Math.min(w-1, Math.floor(nx*w))]; // the label under the finger is the dog
          const a = new Uint8Array(w*h); for (let i = 0; i < a.length; i++) a[i] = raw[i] === fg ? 1 : 0;
          ok({ w, h, a });
        });
      } catch (e) { bad(e); }
    });
    segMode = 'ai'; return fitMask(res);
  } catch (e) {
    console.warn('MediaPipe unavailable, using colour selection', e); segMode = 'wand';
    return wandMask(img, nx, ny);
  }
}
function fitMask(m: Mask) {
  const k = Math.min(1, MASK_MAX / Math.max(m.w, m.h)); if (k === 1) return smoothMask(m);
  const w = Math.round(m.w*k), h = Math.round(m.h*k), a = new Uint8Array(w*h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y*w+x] = m.a[Math.floor(y/k)*m.w + Math.floor(x/k)];
  return smoothMask({ w, h, a });
}
// soften jagged edges: two box blurs, then threshold
function smoothMask(m: Mask): Mask {
  const { w, h } = m; let a = Float32Array.from(m.a), b = new Float32Array(w*h);
  for (let pass = 0; pass < 2; pass++){
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++){
      let s = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++){ const yy = y+dy; if (yy < 0 || yy >= h) continue; for (let dx = -1; dx <= 1; dx++){ const xx = x+dx; if (xx < 0 || xx >= w) continue; s += a[yy*w+xx]; n++; } }
      b[y*w+x] = s/n;
    }
    [a, b] = [b, a];
  }
  const out = new Uint8Array(w*h); for (let i = 0; i < out.length; i++) out[i] = a[i] >= .5 ? 1 : 0;
  return { w, h, a: out };
}
// fallback: grow a region of similar colour from the tapped point
function wandMask(src: Img['src'], nx: number, ny: number) {
  const iw = src.width, ih = src.height;
  const k = Math.min(1, 480 / Math.max(iw, ih)); const w = Math.max(1, Math.round(iw*k)), h = Math.max(1, Math.round(ih*k));
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(src, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data; const a = new Uint8Array(w*h);
  const sx = Math.min(w-1, Math.floor(nx*w)), sy = Math.min(h-1, Math.floor(ny*h)); const si = (sy*w+sx)*4;
  let mr = d[si], mg = d[si+1], mb = d[si+2], n = 1; const tol = 70*70;
  const q = [sy*w+sx]; a[sy*w+sx] = 1;
  while (q.length){
    const i = q.pop()!; const px = i % w, py = (i / w) | 0;
    for (const j of [px > 0 ? i-1 : -1, px < w-1 ? i+1 : -1, py > 0 ? i-w : -1, py < h-1 ? i+w : -1]){
      if (j < 0 || a[j]) continue; const o = j*4; const dr = d[o]-mr, dg = d[o+1]-mg, db = d[o+2]-mb;
      if (dr*dr + dg*dg + db*db <= tol){ a[j] = 1; q.push(j); mr += (d[o]-mr)/(++n); mg += (d[o+1]-mg)/n; mb += (d[o+2]-mb)/n; }
    }
  }
  return smoothMask(smoothMask({ w, h, a }));
}
function maskCanvas(m: Mask) {
  const c = document.createElement('canvas'); c.width = m.w; c.height = m.h; const x = c.getContext('2d')!;
  const id = x.createImageData(m.w, m.h); for (let i = 0; i < m.a.length; i++){ const o = i*4; id.data[o] = id.data[o+1] = id.data[o+2] = 255; id.data[o+3] = m.a[i] ? 255 : 0; }
  x.putImageData(id, 0, 0); return c;
}
// grow the silhouette by r pixels and paint it one colour
function dilate(mc: HTMLCanvasElement, r: number, pad: number, color: string) {
  const c = document.createElement('canvas'); c.width = mc.width + pad*2; c.height = mc.height + pad*2; const x = c.getContext('2d')!;
  const rings = r > 0 ? [r, r*.7, r*.4] : [0];
  for (const rr of rings){ const steps = Math.max(12, Math.min(48, Math.ceil(rr*1.5)));
    for (let i = 0; i < steps; i++){ const t = i/steps*Math.PI*2; x.drawImage(mc, pad + rr*Math.cos(t), pad + rr*Math.sin(t)); } }
  x.drawImage(mc, pad, pad); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height); return c;
}
export function cutGfx(L: Layer, im: Img) {
  const cut = L.cut!; const toMask = cut.mc.width / (im.w*L.iz!);          // story px -> mask px
  const r = Math.max(1, Math.round(cut.width * toMask)), gap = cut.mode === 'line' ? Math.max(1, Math.round(6*toMask)) : 0;
  const key = [cut.mode, cut.color, r, gap, cut.ver].join('|');
  if (cut.gfx?.key === key) return cut.gfx;
  const pad = r + gap + 4; let ring: HTMLCanvasElement;
  if (cut.mode === 'line'){
    ring = dilate(cut.mc, r + gap, pad, cut.color); const inner = dilate(cut.mc, gap, pad, '#000');
    const x = ring.getContext('2d')!; x.globalCompositeOperation = 'destination-out'; x.drawImage(inner, 0, 0);
  } else ring = dilate(cut.mc, r, pad, cut.color);
  let subject = cut.gfx?.subject;
  if (!subject || cut.gfx!.ver !== cut.ver){                 // full-quality photo with only the dog left
    subject = document.createElement('canvas'); subject.width = im.w; subject.height = im.h; const x = subject.getContext('2d')!;
    x.drawImage(im.src, 0, 0); x.globalCompositeOperation = 'destination-in'; x.imageSmoothingQuality = 'high'; x.drawImage(cut.mc, 0, 0, im.w, im.h);
  }
  cut.gfx = { key, ring, subject, pad, mw: cut.mc.width, ver: cut.ver }; return cut.gfx;
}

export async function runCut(L: Layer, q: { x: number; y: number }) {
  const im = S.pool[L.slot!]; if (!im) return;
  const nx = ((q.x - L.ix!)/L.iz! + im.w/2) / im.w, ny = ((q.y - L.iy!)/L.iz! + im.h/2) / im.h;
  if (nx < 0 || nx > 1 || ny < 0 || ny > 1){ toast('Нажмите на саму собаку на фото'); return; }
  const op = S.cutMode!.op; S.cutMode = null; S.cutBusy = true; emit(); let done = false;
  toast(segP ? 'Ищу контур…' : 'Загружаю распознавание, первый раз это занимает несколько секунд…', 20000);
  try {
    const m = await segmentAt(im.src, nx, ny);
    if (!m.a.some(v => v)){ toast('Не нашла предмет в этом месте. Попробуйте нажать ближе к центру собаки.'); return; }
    const prev = L.cut && L.cut.src === im.src ? L.cut : null;
    let mask = m;
    if (prev && op !== 'new'){
      const n = resampleMask(m, prev.m.w, prev.m.h);
      const a = new Uint8Array(n.a.length); for (let i = 0; i < a.length; i++) a[i] = op === 'add' ? (prev.m.a[i] | n.a[i]) : (prev.m.a[i] & (1 - n.a[i])); mask = { w: n.w, h: n.h, a };
    }
    L.cut = { src: im.src, m: mask, mc: maskCanvas(mask), mode: 'sticker', keepBg: prev?.keepBg ?? true, color: prev?.color || '#ffffff', width: prev?.width || 22, ver: (prev?.ver || 0) + 1 };
    done = true;
    toast(op !== 'new' ? (op === 'add' ? 'Добавила. Можно нажать ещё или «Готово»' : 'Убрала. Можно нажать ещё или «Готово»')
      : segMode === 'ai' ? 'Готово. Чтобы обвести ещё предмет, нажмите «+ Ещё предмет»'
      : 'Готово в упрощённом режиме: контур найден по цвету. Полное распознавание работает в опубликованной версии.', segMode === 'ai' ? 1500 : 4500);
  } catch (e) { console.error(e); toast('Не получилось найти контур. Попробуйте ещё раз.'); }
  finally { S.cutBusy = false; if (done && op !== 'new') S.cutMode = { L, op }; markDirty(); emit(); }
}
function resampleMask(m: Mask, w: number, h: number): Mask {
  if (m.w === w && m.h === h) return m; const a = new Uint8Array(w*h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y*w+x] = m.a[Math.floor(y*m.h/h)*m.w + Math.floor(x*m.w/w)];
  return { w, h, a };
}
export function startCut(L: Layer, op: 'new' | 'add' | 'sub') {
  S.cutMode = { L, op }; emit();
  toast(op === 'sub' ? 'Нажимайте на то, что нужно убрать из обводки' : op === 'add' ? 'Нажимайте на предметы или части, которые нужно добавить' : 'Нажмите на собаку на фото', 2600);
}
