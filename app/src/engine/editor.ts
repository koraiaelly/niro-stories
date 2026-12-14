// Editing actions: layouts, selection, undo/redo, view zoom, touch gestures and freehand drawing.
import { D, H, PRESETS, R, S, UI, V, W, coverZ, fit, framesFor, markDirty, presetById, uid, upx } from './state';
import { framePad, handleR, handlesFor, render, slotsLayout, textBox } from './draw';
import { runCut } from './cut';
import { emit } from './store';
import type { Layer, Tab } from './types';

/* ---------- layouts ---------- */
export function applyPreset(id: string, keepCrop = false, clean = false) {
  const p = presetById(id); S.preset = id; S.count = p.n; S.free = false; S.inner = false;
  const rects = framesFor(id);
  const old = S.layers.filter(l => l.type === 'photo');
  const photos = rects.map((r, i): Layer => {
    const prev = old.find(o => o.slot === i);
    const L: Layer = { id: prev?.id ?? uid(), type: 'photo', slot: i, ...r, r: r.border ? 6 : S.radius, locked: true,
      iz: keepCrop && prev ? prev.iz : 0, ix: keepCrop && prev ? prev.ix : 0, iy: keepCrop && prev ? prev.iy : 0 };
    fit(L); return L;
  });
  const rest = clean ? [] : S.layers.filter(l => l.type !== 'photo');
  S.layers = [...photos, ...rest];
  if (S.sel?.type === 'photo') S.sel = photos.find(p => p.slot === S.sel!.slot) || null;
  markDirty(); emit();
}

/** Grid sliders move the frames of a grid layout. */
export function reflow() {
  const p = presetById(S.preset); if (!p.grid || S.free) return;
  const rects = framesFor(S.preset);
  S.layers.filter(l => l.type === 'photo').forEach(l => { Object.assign(l, rects[l.slot!], { r: l.border ? 6 : S.radius }); fit(l); });
  markDirty();
}

export function setFree(on: boolean) {
  S.free = on;
  if (S.free) S.layers.forEach(l => { if (l.type === 'photo') l.locked = false; });
  else applyPreset(S.preset, true);
  markDirty(); emit();
}

export function firstPresetFor(n: number) { return PRESETS.find(p => p.n === n)!; }

/* ---------- tabs and selection ---------- */
export function openTab(name: Tab) {
  if ((name === 'draw') !== D.on) setDraw(name === 'draw');
  UI.tab = name; emit();
}
export function select(L: Layer | null) {
  S.sel = L; markDirty();
  if (L?.type === 'slots') openTab('slots');
  else if (UI.tab === 'slots') openTab('layout');
  emit();
}
export function removeLayer(L: Layer) {
  S.layers = S.layers.filter(x => x !== L); if (S.sel === L) S.sel = null; markDirty(); emit();
}
export function moveLayer(L: Layer, dir: number) {
  const i = S.layers.indexOf(L), j = i + dir; if (j < 0 || j >= S.layers.length) return;
  [S.layers[i], S.layers[j]] = [S.layers[j], S.layers[i]]; markDirty();
}
export function duplicate(L: Layer) {
  const c = { ...L, id: uid(), x: L.x + 40, y: L.y + 40 }; S.layers.push(c); select(c);
}
/** Focus hooks the panels register, so canvas taps can move focus into them. */
export const focusers = { text: (_selectAll?: boolean) => {} };
export function editText() { openTab('text'); setTimeout(() => focusers.text(), 50); }

export function addText() {
  const L: Layer = { id: uid(), type: 'text', text: 'Стрижка тижня', x: W/2, y: H*0.82, w: 0, h: 0, rot: 0, size: 76, weight: 500, style: 'capsule', color: '#ffffff' };
  textBox(L); S.layers.push(L); select(L); setTimeout(() => focusers.text(true), 50);
}

/* ---------- photos ---------- */
export async function readImage(file: File, max: number) {
  const url = URL.createObjectURL(file);
  try {
    const im = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth*k); c.height = Math.round(im.naturalHeight*k);
    c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height); return c;
  } finally { URL.revokeObjectURL(url); }
}
/** The hidden file inputs live in React; the editor asks them to open through these hooks. */
export const pickers = { slot: (_i: number) => {}, photos: () => {}, bg: () => {}, sticker: () => {} };
export const pickSlot = (i: number) => pickers.slot(i);

export async function setSlotImage(i: number, file: File, onError: () => void) {
  try {
    const c = await readImage(file, 2400); S.pool[i] = { src: c, w: c.width, h: c.height };
    const L = S.layers.find(l => l.type === 'photo' && l.slot === i); if (L){ L.iz = 0; L.ix = 0; L.iy = 0; fit(L); }
    markDirty(); emit();
  } catch { onError(); }
}
export async function addPhotos(list: File[], onError: () => void) {
  const files = list.slice(0, 4); if (!files.length) return;
  let free: number[] = []; for (let i = 0; i < S.count; i++) if (!S.pool[i]) free.push(i);
  if (files.length > free.length){
    const need = Math.min(4, Math.max(S.count, files.length + (S.count - free.length)));
    if (need > S.count){ const p = PRESETS.find(p => p.n === need && p.grid)!; applyPreset(p.id, true); }
    free = []; for (let i = 0; i < S.count; i++) if (!S.pool[i]) free.push(i);
    if (files.length > free.length) free = [...free, ...[...Array(S.count).keys()].filter(i => !free.includes(i))];
  }
  for (let j = 0; j < files.length && j < free.length; j++) await setSlotImage(free[j], files[j], onError);
}
export function zoomPhoto(L: Layer, k: number) {
  const im = S.pool[L.slot!]; if (!im) return; const old = L.iz!;
  L.iz! *= k; L.below = L.iz! < coverZ(L, im) - 1e-9; fit(L); const r = L.iz! / old; L.ix! *= r; L.iy! *= r; fit(L); markDirty();
}
export function centerPhoto(L: Layer) { L.iz = 0; L.ix = 0; L.iy = 0; L.below = false; fit(L); markDirty(); }

/* ---------- undo / redo for the whole story ---------- */
type Snap = ReturnType<typeof snapState>;
const Hs = { undo: [] as Snap[], redo: [] as Snap[], cur: null as Snap | null, curKey: '', t: undefined as ReturnType<typeof setTimeout> | undefined, ready: false };
export const history = { canUndo: () => Hs.undo.length > 0, canRedo: () => Hs.redo.length > 0 };
const oids = new WeakMap<object, number>(); let oidN = 0;
const oid = (o: object) => { if (!oids.has(o)) oids.set(o, ++oidN); return '#' + oids.get(o); };
const cloneLayer = (L: Layer): Layer => ({ ...L, cut: L.cut ? { ...L.cut } : L.cut });
function snapState() {
  return { layers: S.layers.map(cloneLayer), pool: [...S.pool], bg: S.bg, bgImg: S.bgImg ? { ...S.bgImg } : null, bgDim: S.bgDim || 0,
    count: S.count, preset: S.preset, free: S.free, gap: S.gap, margin: S.margin, radius: S.radius };
}
function stateKey(sn: Snap) {
  return JSON.stringify(sn, function (this: Record<string, unknown>, k, v) {
    if (k === 'gfx' || k === 'mc' || k === 'id' || k === 'img') return undefined;
    if ((k === 'w' || k === 'h') && this.type === 'text') return undefined;   // text size is measured, not edited
    if (v && typeof v === 'object' && !Array.isArray(v) && (v instanceof HTMLCanvasElement || v instanceof HTMLImageElement || k === 'm')) return oid(v);
    if (typeof v === 'number') return Math.round(v*100)/100;
    return v;
  });
}
export function histReset() { Hs.cur = snapState(); Hs.curKey = stateKey(Hs.cur); Hs.undo = []; Hs.redo = []; Hs.ready = true; emit(); }
// a change is recorded once things settle: no finger on the canvas and nothing changed for a moment
export function histTouch() { if (!Hs.ready) return; clearTimeout(Hs.t); Hs.t = setTimeout(histCommit, 350); }
function histCommit() {
  if (!Hs.ready || P.size || S.cutBusy || D.cur || S.layers.some(l => l.type === 'sticker' && !l.img)){ histTouch(); return; }
  const sn = snapState(), key = stateKey(sn); if (key === Hs.curKey) return;
  Hs.undo.push(Hs.cur!); if (Hs.undo.length > 60) Hs.undo.shift(); Hs.redo = []; Hs.cur = sn; Hs.curKey = key; emit();
}
function histApply(sn: Snap) {
  S.layers = sn.layers.map(cloneLayer); S.pool = [...sn.pool]; S.bg = sn.bg; S.bgImg = sn.bgImg ? { ...sn.bgImg } : null; S.bgDim = sn.bgDim;
  Object.assign(S, { count: sn.count, preset: sn.preset, free: sn.free, gap: sn.gap, margin: sn.margin, radius: sn.radius, sel: null, inner: false, cutMode: null });
  Hs.cur = sn; Hs.curKey = stateKey(sn);
  markDirty(); emit();
}
export function undo() { clearTimeout(Hs.t); histCommit(); if (!Hs.undo.length) return; Hs.redo.push(Hs.cur!); histApply(Hs.undo.pop()!); }
export function redo() { clearTimeout(Hs.t); histCommit(); if (!Hs.redo.length) return; Hs.undo.push(Hs.cur!); histApply(Hs.redo.pop()!); }

/* ---------- canvas loop and view ---------- */
let cv: HTMLCanvasElement, ctx: CanvasRenderingContext2D, stageEl: HTMLElement;
function loop() { if (R.dirty){ R.dirty = false; render(ctx, V.dpr, false); histTouch(); } requestAnimationFrame(loop); }

function centerView() { V.ox = (V.sw - W*V.f*V.z)/2; V.oy = (V.sh - H*V.f*V.z)/2; }
export function resize() {
  if (!stageEl) return;
  const st = stageEl.getBoundingClientRect(); const pad = 24;
  V.sw = Math.max(1, st.width); V.sh = Math.max(1, st.height);
  V.f = Math.max(.05, Math.min((V.sw - pad)/W, (V.sh - pad)/H));
  V.dpr = Math.min(window.devicePixelRatio || 1, 3);
  cv.width = Math.round(V.sw*V.dpr); cv.height = Math.round(V.sh*V.dpr);
  if (V.z === 1) centerView(); else clampView();
  markDirty();
}
function clampView() {
  V.z = Math.min(6, Math.max(.5, V.z));
  const aw = W*V.f*V.z, ah = H*V.f*V.z, keep = 60; // always leave a piece of the story on screen
  V.ox = Math.min(V.sw - keep, Math.max(keep - aw, V.ox));
  V.oy = Math.min(V.sh - keep, Math.max(keep - ah, V.oy));
}
function zoomAt(cx: number, cy: number, ds: number) {
  const r = cv.getBoundingClientRect(); const px = cx - r.left, py = cy - r.top;
  const lx = (px - V.ox) / (V.f*V.z), ly = (py - V.oy) / (V.f*V.z);
  V.z = Math.min(6, Math.max(.5, V.z*ds));
  V.ox = px - lx*V.f*V.z; V.oy = py - ly*V.f*V.z; clampView(); syncZoom(); markDirty();
}
function panBy(dx: number, dy: number) { V.ox += dx; V.oy += dy; clampView(); markDirty(); }
export function zoomStep(ds: number) { const r = cv.getBoundingClientRect(); zoomAt(r.left + r.width/2, r.top + r.height/2, ds); }
export function zoomReset() { V.z = 1; centerView(); syncZoom(); markDirty(); }
export function toggleHand() { V.hand = !V.hand; syncZoom(); }
function syncZoom() { if (V.z <= 1.001 && V.hand) V.hand = false; emit(); }

/* ---------- hit testing & gestures ---------- */
type Pt = { x: number; y: number };
const toLocal = (L: Layer, p: Pt) => { const dx = p.x-L.x, dy = p.y-L.y, c = Math.cos(-L.rot), s = Math.sin(-L.rot); return { x: dx*c - dy*s, y: dx*s + dy*c }; };
const rotV = (v: Pt, a: number) => ({ x: v.x*Math.cos(a) - v.y*Math.sin(a), y: v.x*Math.sin(a) + v.y*Math.cos(a) });
function onStroke(L: Layer, q: Pt, tol: number) {
  const k = L.k || 1, x = q.x/k, y = q.y/k, r = L.size!/2 + tol/k, Pp = L.pts!;
  for (let i = 0; i < Pp.length; i++){
    const a = Pp[i], b = Pp[Math.min(i+1, Pp.length-1)]; const dx = b[0]-a[0], dy = b[1]-a[1]; const l2 = dx*dx + dy*dy;
    const t = l2 ? Math.max(0, Math.min(1, ((x-a[0])*dx + (y-a[1])*dy) / l2)) : 0;
    if (Math.hypot(x - (a[0]+t*dx), y - (a[1]+t*dy)) <= r) return true;
  }
  return false;
}
function hitLayer(p: Pt) {
  for (let i = S.layers.length-1; i >= 0; i--){
    const L = S.layers[i]; const q = toLocal(L, p);
    if (L.type === 'draw'){ if (onStroke(L, q, 14*upx())) return L; continue; }
    const pad = L.type === 'photo' ? framePad(L) : 10;
    if (Math.abs(q.x) <= L.w/2+pad && Math.abs(q.y) <= L.h/2+pad) return L;
  }
  return null;
}
function hitHandle(p: Pt) {
  const L = S.sel; if (!L) return null; const q = toLocal(L, p); const r = handleR();
  for (const hd of handlesFor(L)) if (Math.hypot(q.x-hd.x, q.y-hd.y) <= r*1.15) return hd.k;
  return null;
}
const pt = (e: { clientX: number; clientY: number }) => {
  const r = cv.getBoundingClientRect(), s = V.f * V.z;
  return { x: (e.clientX - r.left - V.ox) / s, y: (e.clientY - r.top - V.oy) / s };
};
const C = new Map<number, Pt>();   // fingers in screen pixels
const P = new Map<number, Pt>();   // fingers in story pixels
type Two = { c: Pt; d: number; a: number };
type Gesture = { kind: string; L?: Layer; last?: Pt; start?: Pt; moved?: boolean; was?: boolean; t?: number; two?: Two | null; twoC?: { x: number; y: number; d: number } | null };
let G: Gesture | null = null;

function twoClient() { const [a, b] = [...C.values()]; return { x: (a.x+b.x)/2, y: (a.y+b.y)/2, d: Math.hypot(b.x-a.x, b.y-a.y) }; }
function twoInfo(): Two { const [a, b] = [...P.values()]; return { c: { x: (a.x+b.x)/2, y: (a.y+b.y)/2 }, d: Math.hypot(b.x-a.x, b.y-a.y), a: Math.atan2(b.y-a.y, b.x-a.x) }; }

const modeFor = (L: Layer) => L.type === 'photo' ? ((L.locked || S.inner) ? 'inner' : 'frame') : 'move';
function transform(L: Layer, mode: string, d: Pt, ds: number, dr: number, c: Pt) {
  if (mode === 'inner'){
    const im = S.pool[L.slot!]; if (!im) return;
    const ld = rotV(d, -L.rot); const lc = toLocal(L, c);
    L.ix! += ld.x; L.iy! += ld.y;
    if (ds !== 1){ L.ix = lc.x + (L.ix! - lc.x)*ds; L.iy = lc.y + (L.iy! - lc.y)*ds; L.iz! *= ds; L.below = L.iz! < coverZ(L, im) - 1e-9; }
    fit(L); return;
  }
  let v = { x: L.x - c.x, y: L.y - c.y }; v = rotV(v, dr); v.x *= ds; v.y *= ds;
  L.x = c.x + v.x + d.x; L.y = c.y + v.y + d.y; L.rot += dr;
  if (L.type === 'text') L.size = Math.max(16, Math.min(400, L.size!*ds));
  else if (L.type === 'sticker'){ L.w *= ds; L.h *= ds; }
  else if (L.type === 'draw' || L.type === 'slots'){ L.k = (L.k || 1)*ds; L.w *= ds; L.h *= ds; }
  else { L.w *= ds; L.h *= ds; L.iz! *= ds; L.ix! *= ds; L.iy! *= ds; fit(L); }
}
function snap(L: Layer) {
  S.guide = null; if (G?.kind !== 'move' && G?.kind !== 'frame') return;
  const t = 14 * upx() * .6; const g: { v?: boolean; h?: boolean } = {};
  if (Math.abs(L.x - W/2) < t){ L.x = W/2; g.v = true; }
  if (Math.abs(L.y - H/2) < t){ L.y = H/2; g.h = true; }
  if (g.v || g.h) S.guide = g;
}
function edgeDrag(L: Layer, k: string, d: Pt) {
  const ld = rotV(d, -L.rot); const min = 120;
  let dw = 0, dh = 0, sx = 0, sy = 0;
  if (k === 'er'){ dw = Math.max(min-L.w, ld.x); sx = dw/2; }
  if (k === 'el'){ dw = Math.max(min-L.w, -ld.x); sx = -dw/2; }
  if (k === 'eb'){ dh = Math.max(min-L.h, ld.y); sy = dh/2; }
  if (k === 'et'){ dh = Math.max(min-L.h, -ld.y); sy = -dh/2; }
  L.w += dw; L.h += dh; const wv = rotV({ x: sx, y: sy }, L.rot); L.x += wv.x; L.y += wv.y; L.ix! -= sx; L.iy! -= sy; fit(L);
}

function onTap(L: Layer, was: boolean) {
  if (L.type === 'photo' && !S.pool[L.slot!]){ pickSlot(L.slot!); return; }
  if (L.type === 'text' && was) editText();
}

function pointerDown(e: PointerEvent) {
  cv.setPointerCapture(e.pointerId); const p = pt(e); P.set(e.pointerId, p); C.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (G?.kind === 'view'){ if (C.size === 2) G.twoC = twoClient(); return; }
  if (S.cutBusy && C.size === 1){ G = null; return; }
  if (S.cutMode && C.size === 1){
    const L = S.cutMode.L; const q = toLocal(L, p);
    if (Math.abs(q.x) <= L.w/2 && Math.abs(q.y) <= L.h/2){ G = null; runCut(L, q); return; }
  }
  if (D.on){
    if (C.size === 1){ if (D.erase){ eraseAt(p); G = { kind: 'erase' }; } else { D.cur = { pts: [[p.x, p.y]], brush: { x: p.x, y: p.y } }; G = { kind: 'draw' }; } markDirty(); }
    else { D.cur = null; G = { kind: 'view', twoC: twoClient(), last: { x: e.clientX, y: e.clientY }, moved: true }; markDirty(); }
    return;
  }
  if (P.size === 1 && V.hand){ G = { kind: 'view', last: { x: e.clientX, y: e.clientY }, moved: false }; return; }
  if (P.size === 1){
    const hk = hitHandle(p);
    if (hk === 'del'){ removeLayer(S.sel!); G = null; return; }
    if (hk){ G = { kind: hk, L: S.sel!, last: p, start: p, moved: true }; return; }
    const L = hitLayer(p); const was = S.sel === L;
    select(L);
    G = L ? { kind: modeFor(L), L, last: p, start: p, moved: false, was, t: performance.now() } : { kind: 'view', last: { x: e.clientX, y: e.clientY }, moved: false };
  } else if (P.size === 2 && G?.L){
    G.two = twoInfo(); G.moved = true; if (G.kind[0] === 'e' || G.kind === 'rs') G.kind = modeFor(G.L);
  }
}
function pointerMove(e: PointerEvent) {
  if (!P.has(e.pointerId)) return; C.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (G?.kind === 'view'){
    if (C.size >= 2 && G.twoC){ const n = twoClient(); zoomAt(n.x, n.y, n.d / G.twoC.d); panBy(n.x - G.twoC.x, n.y - G.twoC.y); G.twoC = n; G.moved = true; }
    else if (C.size === 1){ const c = C.get(e.pointerId)!; panBy(c.x - G.last!.x, c.y - G.last!.y); G.last = c; G.moved = true; }
    P.set(e.pointerId, pt(e)); return;
  }
  const p = pt(e); P.set(e.pointerId, p);
  if (G?.kind === 'erase'){ eraseAt(p); return; }
  if (G?.kind === 'draw'){ brushTo(p); return; }
  if (!G) return; const L = G.L!;
  if (P.size >= 2 && G.two){
    const n = twoInfo(); transform(L, G.kind, { x: n.c.x-G.two.c.x, y: n.c.y-G.two.c.y }, n.d/G.two.d, n.a-G.two.a, G.two.c); G.two = n; snap(L);
  } else if (P.size === 1){
    const d = { x: p.x-G.last!.x, y: p.y-G.last!.y };
    if (!G.moved && Math.hypot(p.x-G.start!.x, p.y-G.start!.y) < 8*upx()) return;
    G.moved = true;
    if (G.kind === 'rs'){
      const v0 = { x: G.last!.x-L.x, y: G.last!.y-L.y }, v1 = { x: p.x-L.x, y: p.y-L.y };
      const ds = Math.hypot(v1.x, v1.y)/Math.max(1, Math.hypot(v0.x, v0.y)); const dr = Math.atan2(v1.y, v1.x)-Math.atan2(v0.y, v0.x);
      transform(L, L.type === 'photo' ? 'frame' : 'move', { x: 0, y: 0 }, ds, dr, { x: L.x, y: L.y });
    }
    else if (G.kind[0] === 'e') edgeDrag(L, G.kind, d);
    else { transform(L, G.kind, d, 1, 0, p); snap(L); }
    G.last = p;
  }
  markDirty();
}
function endPointer(e: PointerEvent) {
  if (!P.has(e.pointerId)) return; P.delete(e.pointerId); C.delete(e.pointerId);
  if (P.size === 1 && G){ G.two = null; G.twoC = null; G.last = G.kind === 'view' ? [...C.values()][0] : [...P.values()][0]; return; }
  if (P.size === 0){
    if (G?.kind === 'draw') finishStroke();
    if (G && !G.moved && G.L) onTap(G.L, !!G.was);
    G = null; S.guide = null; markDirty(); emit();
  }
}
function onWheel(e: WheelEvent) {
  const L = S.sel;
  if (e.ctrlKey || !L){ e.preventDefault(); zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY*.002)); return; }
  e.preventDefault();
  const ds = Math.exp(-e.deltaY*.0015); transform(L, modeFor(L), { x: 0, y: 0 }, ds, 0, pt(e)); markDirty();
}
function onDblClick() { const L = S.sel; if (L?.type === 'photo' && !L.locked){ S.inner = !S.inner; markDirty(); emit(); } }

function onKey(e: KeyboardEvent) {
  const typing = (e.target as Element | null)?.matches?.('input,textarea');
  if ((e.ctrlKey || e.metaKey) && !typing){
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey){ e.preventDefault(); undo(); }
    else if ((k === 'z' && e.shiftKey) || k === 'y'){ e.preventDefault(); redo(); }
  }
  if (!S.sel || typing) return;
  if ((e.key === 'Delete' || e.key === 'Backspace') && S.sel.type !== 'photo'){ removeLayer(S.sel); e.preventDefault(); }
}

/** Connects the editor to the canvas and its stage; returns a cleanup function. */
export function attachCanvas(canvas: HTMLCanvasElement, stage: HTMLElement) {
  cv = canvas; ctx = canvas.getContext('2d')!; stageEl = stage;
  const ro = new ResizeObserver(resize); ro.observe(stage);
  cv.addEventListener('pointerdown', pointerDown);
  cv.addEventListener('pointermove', pointerMove);
  cv.addEventListener('pointerup', endPointer);
  cv.addEventListener('pointercancel', endPointer);
  cv.addEventListener('wheel', onWheel, { passive: false });
  cv.addEventListener('dblclick', onDblClick);
  window.addEventListener('keydown', onKey);
  return () => {
    ro.disconnect();
    cv.removeEventListener('pointerdown', pointerDown);
    cv.removeEventListener('pointermove', pointerMove);
    cv.removeEventListener('pointerup', endPointer);
    cv.removeEventListener('pointercancel', endPointer);
    cv.removeEventListener('wheel', onWheel);
    cv.removeEventListener('dblclick', onDblClick);
    window.removeEventListener('keydown', onKey);
  };
}
let looping = false;
export function startLoop() { if (looping) return; looping = true; resize(); requestAnimationFrame(loop); }

/* ---------- freehand drawing ---------- */
function brushTo(p: Pt) {
  // "string" stabiliser: the brush only moves once the finger pulls the string tight
  const b = D.cur!.brush, Rr = D.stab/100 * 42 * upx();
  const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy);
  if (d <= Rr) return;
  b.x += dx * (d - Rr)/d; b.y += dy * (d - Rr)/d;
  const last = D.cur!.pts[D.cur!.pts.length-1];
  if (Math.hypot(b.x - last[0], b.y - last[1]) >= 2*upx()){ D.cur!.pts.push([b.x, b.y]); markDirty(); }
}
function simplify(pts: [number, number][], eps: number) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length-1] = 1;
  const stack: [number, number][] = [[0, pts.length-1]];
  while (stack.length){
    const [i, j] = stack.pop()!; const a = pts[i], b = pts[j]; const dx = b[0]-a[0], dy = b[1]-a[1]; const Ln = Math.hypot(dx, dy) || 1;
    let md = 0, mi = -1;
    for (let k = i+1; k < j; k++){ const d = Math.abs(dy*pts[k][0] - dx*pts[k][1] + b[0]*a[1] - b[1]*a[0]) / Ln; if (d > md){ md = d; mi = k; } }
    if (md > eps){ keep[mi] = 1; stack.push([i, mi], [mi, j]); }
  }
  return pts.filter((_, i) => keep[i]);
}
function finishStroke() {
  const cur = D.cur; D.cur = null; if (!cur) return;
  let pts = simplify(cur.pts, Math.max(.6, D.stab/100 * 3) * upx());
  if (pts.length === 1) pts = [pts[0], [pts[0][0] + .5, pts[0][1]]];
  const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), cx = (x0+x1)/2, cy = (y0+y1)/2;
  const L: Layer = { id: uid(), type: 'draw', x: cx, y: cy, w: x1-x0 + D.size, h: y1-y0 + D.size, rot: 0, k: 1, color: D.color, size: D.size,
    pts: pts.map(q => [Math.round((q[0]-cx)*10)/10, Math.round((q[1]-cy)*10)/10]) };
  S.layers.push(L); markDirty();
}
function eraseAt(p: Pt) {
  for (let i = S.layers.length-1; i >= 0; i--){
    const L = S.layers[i];
    if (L.type === 'draw' && onStroke(L, toLocal(L, p), 10*upx())){ S.layers.splice(i, 1); markDirty(); return; }
  }
}
export function setDraw(on: boolean) {
  D.on = on; D.cur = null; if (on) S.sel = null;
  else D.erase = false;
  markDirty(); emit();
}

/* ---------- free slots block ---------- */
export const slotsSel = () => S.sel?.type === 'slots' ? S.sel : null;
// cards grow downwards: the top of the block stays where it is when days are added or removed
export function slSet(patch: Partial<Layer>) {
  const L = slotsSel(); if (!L) return; const top = L.y - (L.h || 0)/2;
  Object.assign(L, patch); L.h = slotsLayout(L).h * (L.k || 1); if (!Number.isNaN(top)) L.y = top + L.h/2; markDirty(); emit();
}
