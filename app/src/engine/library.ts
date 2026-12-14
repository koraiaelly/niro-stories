// Everything that talks to the server: sign-in, shared stickers, saved backgrounds, templates.
// The /api endpoints are the same ones the first version used, so no stored data changes.
import { S, W, H, fit, markDirty, presetById, uid } from './state';
import { drawLayer, frameOf, render } from './draw';
import { BASE, baseList, buildTextStickers, loadImg } from './stickers';
import { applyPreset, histReset, readImage, select, slotsSel, startLoop } from './editor';
import { emit, toast } from './store';
import type { Layer, Scene, Template } from './types';

/* ---------- server api ---------- */
export type ApiError = { code: 'offline' | 'auth' | 'http'; status?: number; message: string };

export async function api<T = unknown>(path: string, opts: RequestInit = {}): Promise<T> {
  let r: Response;
  try { r = await fetch('/api/' + path, { credentials: 'same-origin', ...opts }); }
  catch { throw { code: 'offline', message: 'Нет связи с сервером. Проверьте интернет.' } as ApiError; }
  if (r.status === 401 && path !== 'login'){ showGate(); throw { code: 'auth', message: 'Нужно войти снова.' } as ApiError; }
  let data: unknown = null; try { data = r.status === 204 ? null : await r.json(); } catch { /* empty body */ }
  if (!r.ok) throw { code: 'http', status: r.status, message: (data as { error?: string })?.error || 'Сервер не ответил. Попробуйте ещё раз.' } as ApiError;
  return data as T;
}
const msg = (e: unknown) => (e as ApiError)?.message;
export const fileURL = (id: string) => '/api/file?id=' + encodeURIComponent(id);
const bgURL = (id: string) => '/api/file?kind=bg&id=' + encodeURIComponent(id);

/* ---------- sign-in ---------- */
export const auth = { view: 'checking' as 'checking' | 'gate' | 'app', error: '' };
let booted = false;

export function showGate(error = '') { auth.view = 'gate'; auth.error = error; emit(); }
function enter() { auth.view = 'app'; auth.error = ''; emit(); boot(); }

export async function checkSession() {
  try { await api('me'); enter(); }
  catch (e) { if ((e as ApiError).code !== 'auth') showGate(msg(e)); }
}
export async function login(user: string, password: string) {
  await api('login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ user, password }) });
  if (booted){ auth.view = 'app'; auth.error = ''; emit(); loadStickers(); loadTemplates(); loadBgs(); }
  else enter();
}
export async function logout() {
  try { await api('logout', { method: 'POST' }); } catch { /* signed out locally anyway */ }
  showGate();
}

/* ---------- start ---------- */
function boot() {
  if (booted) return; booted = true;
  applyPreset('2-tilt');
  buildTextStickers().then(() => { thumbCache.clear(); emit(); });
  histReset();
  document.fonts?.load('900 40px Montserrat').then(() => markDirty());
  document.fonts?.ready.then(() => markDirty());
  startLoop();
  loadStickers(); loadTemplates(); loadBgs();
}

/* ---------- shared stickers ---------- */
export const lib = { stickers: [] as { id: string }[], ready: false, edit: false };

async function loadStickers() {
  try { const d = await api<{ stickers: { id: string }[] }>('stickers'); lib.stickers = d.stickers; }
  catch (e) { if ((e as ApiError).code !== 'auth') toast('Не удалось загрузить стикеры: ' + msg(e)); }
  lib.ready = true; emit();
}
export async function deleteSticker(s: { id: string }) {
  try { await api('stickers?id=' + encodeURIComponent(s.id), { method: 'DELETE' }); lib.stickers = lib.stickers.filter(x => x !== s); emit(); }
  catch (e) { toast('Не удалось удалить стикер: ' + msg(e)); }
}
export async function uploadStickers(files: File[]) {
  if (!files.length) return;
  toast(files.length > 1 ? `Загружаю стикеры: ${files.length}…` : 'Загружаю стикер…', 2000);
  let ok = 0;
  for (const f of files){
    try {
      const c = await readImage(f, 900);
      const blob = await new Promise<Blob | null>(r => c.toBlob(r, 'image/png'));
      const d = await api<{ item: { id: string } }>('stickers', { method: 'POST', headers: { 'content-type': 'image/png' }, body: blob });
      lib.stickers.push(d.item); ok++; emit();
    } catch (err) { toast('Стикер не сохранился: ' + (msg(err) || 'попробуйте другой файл.')); }
  }
  if (ok) toast(ok > 1 ? `Добавлено стикеров: ${ok}` : 'Стикер добавлен');
}
export async function addSticker(src: string, ref: string) {
  try {
    const im = await loadImg(src); const ar = im.naturalHeight / im.naturalWidth || 1;
    const w = 380; const L: Layer = { id: uid(), type: 'sticker', img: im, src, ref, x: W/2, y: H/2, w, h: w*ar, rot: 0, flip: false };
    S.layers.push(L); select(L);
  } catch { toast('Стикер не загрузился. Попробуйте ещё раз.'); }
}

/* ---------- background photo and saved backgrounds ---------- */
export const bgs = { list: [] as { id: string; src: string }[], edit: false, armed: null as string | null, saving: false };

export async function setBgPhoto(f: File) {
  try { const c = await readImage(f, 2400); S.bgImg = { src: c, w: c.width, h: c.height }; markDirty(); emit(); }
  catch { toast('Не удалось открыть это фото. Попробуйте другой файл.'); }
}
export function removeBgPhoto() { S.bgImg = null; markDirty(); emit(); }
async function loadBgs() {
  try { const d = await api<{ backgrounds: { id: string }[] }>('backgrounds'); bgs.list = d.backgrounds.map(g => ({ id: g.id, src: bgURL(g.id) })); }
  catch (e) { if ((e as ApiError).code !== 'auth') toast('Не удалось загрузить фоны: ' + msg(e)); }
  emit();
}
export async function useBg(g: { id: string; src: string }) {
  try { const im = await loadImg(g.src); S.bgImg = { src: im, w: im.naturalWidth, h: im.naturalHeight, saved: g.id }; markDirty(); emit(); }
  catch { toast('Фон не загрузился. Попробуйте ещё раз.'); }
}
function bgBlob() {
  const b = S.bgImg!; const k = Math.min(1, 1600 / Math.max(b.w, b.h));
  const c = document.createElement('canvas'); c.width = Math.round(b.w*k); c.height = Math.round(b.h*k);
  c.getContext('2d')!.drawImage(b.src, 0, 0, c.width, c.height);
  return new Promise<Blob>((res, rej) => c.toBlob(x => x ? res(x) : rej(), 'image/jpeg', .88));
}
export async function saveBg() {
  if (!S.bgImg) return; bgs.saving = true; emit();
  try {
    const d = await api<{ item: { id: string } }>('backgrounds', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: await bgBlob() });
    bgs.list.push({ id: d.item.id, src: bgURL(d.item.id) }); S.bgImg.saved = d.item.id;
    toast('Фон сохранён в «Мои фоны»');
  } catch (e) { toast('Фон не сохранился: ' + (msg(e) || 'попробуйте ещё раз.')); }
  finally { bgs.saving = false; emit(); }
}
export async function deleteBg(g: { id: string }) {
  try {
    await api('backgrounds?id=' + encodeURIComponent(g.id), { method: 'DELETE' });
    bgs.list = bgs.list.filter(x => x.id !== g.id);
    if (S.bgImg?.saved === g.id) delete S.bgImg.saved;
    bgs.armed = null; toast('Фон удалён'); emit();
  } catch (e) { toast('Фон не удалился: ' + msg(e)); }
}

/* ---------- templates ---------- */
export const T = {
  list: [] as Template[], cur: null as null | { id: string; base?: boolean; name?: string },
  hidden: new Set<string>(), del: false, armed: null as string | null, creating: false,
};
const r1 = (v: number) => Math.round(v*10)/10;

function sceneOf(): Scene {
  return { v: 1, bg: S.bg, preset: S.preset, count: S.count, free: S.free, gap: S.gap, margin: S.margin, radius: S.radius,
    layers: S.layers.map(L => L.type === 'photo'
      ? { type: 'photo', slot: L.slot, x: r1(L.x), y: r1(L.y), w: r1(L.w), h: r1(L.h), rot: +L.rot.toFixed(4), border: !!L.border, r: L.r, frame: frameOf(L), bw: L.bw, waves: L.waves }
      : L.type === 'sticker'
      ? { type: 'sticker', ref: L.ref, x: r1(L.x), y: r1(L.y), w: r1(L.w), h: r1(L.h), rot: +L.rot.toFixed(4), flip: !!L.flip }
      : L.type === 'slots'
      ? { type: 'slots', x: r1(L.x), y: r1(L.y), rot: +L.rot.toFixed(4), k: +(L.k || 1).toFixed(4), title: L.title, icon: L.icon, days: L.days }
      : L.type === 'draw'
      ? { type: 'draw', x: r1(L.x), y: r1(L.y), w: r1(L.w), h: r1(L.h), rot: +L.rot.toFixed(4), k: +(L.k || 1).toFixed(4), color: L.color, size: L.size, pts: L.pts }
      : { type: 'text', text: L.text, x: r1(L.x), y: r1(L.y), rot: +L.rot.toFixed(4), size: r1(L.size!), weight: L.weight, style: L.style, color: L.color, tcolor: L.tcolor, sw: L.sw, pad: L.pad, align: L.align, waves: L.waves, curve: L.curve, bend: L.bend, shadow: L.shadow, role: L.role }),
  };
}
async function resolveRef(ref?: string) {
  if (!ref) throw 0;
  if (ref.startsWith('base:')){ const s = baseList().find(b => b.id === ref.slice(5)); if (s) return s.src; throw 0; }
  if (ref.startsWith('st:')) return fileURL(ref.slice(3));
  throw 0;
}
function applyScene(sc: Scene) {
  Object.assign(S, { bg: sc.bg, preset: sc.preset, count: sc.count, free: !!sc.free, inner: false, gap: sc.gap, margin: sc.margin, radius: sc.radius, sel: null });
  S.layers = sc.layers.filter(o => o.type !== 'photo' || o.slot! < sc.count).map(o => {
    if (o.type === 'photo'){ const L = { ...o, id: uid(), locked: !sc.free, iz: 0, ix: 0, iy: 0 } as Layer; fit(L); return L; }
    if (o.type === 'sticker'){
      const L = { ...o, id: uid(), img: null } as Layer;
      resolveRef(o.ref).then(src => { L.src = src; return loadImg(src); }).then(im => { L.img = im; L.h = L.w * (im.naturalHeight / im.naturalWidth || 1); markDirty(); })
        .catch(() => { S.layers = S.layers.filter(x => x !== L); markDirty(); });
      return L;
    }
    return { ...o, id: uid() } as Layer;
  });
  markDirty(); emit();
}
function sceneFromPreset(id: string, extras: Partial<Layer>[] = [], bg = '#f6dfe6'): Scene {
  const p = presetById(id);
  return { v: 1, bg, preset: id, count: p.n, free: false, gap: 24, margin: 0, radius: 24,
    layers: [...p.f(24, 0).map((r, i) => ({ type: 'photo' as const, slot: i, ...r, r: r.border ? 6 : 24 })), ...extras] };
}
const BASE_TPL: { id: string; name: string; scene: () => Scene }[] = [
  { id: 'b-empty', name: 'Пустой', scene: () => sceneFromPreset('2-tilt') },
  { id: 'b-before', name: 'До / После', scene: () => sceneFromPreset('2-tilt', [
    { type: 'text', text: 'Стрижка тижня', x: 540, y: 140, rot: 0, size: 84, weight: 500, style: 'plain', color: '#141414' },
    { type: 'sticker', ref: 'base:4', x: 250, y: 330, w: 240, h: 110, rot: -0.09, flip: false },
    { type: 'sticker', ref: 'base:5', x: 820, y: 1720, w: 330, h: 107, rot: 0.07, flip: false } ]) },
  { id: 'b-book', name: 'Запись открыта', scene: () => sceneFromPreset('1-card', [
    { type: 'text', text: 'Запис відкрито', x: 540, y: 1610, rot: 0, size: 80, weight: 500, style: 'capsule', color: '#141414' },
    { type: 'sticker', ref: 'base:8', x: 540, y: 1770, w: 420, h: 116, rot: 0, flip: false },
    { type: 'sticker', ref: 'base:0', x: 900, y: 330, w: 200, h: 200, rot: 0.3, flip: false } ], '#efece8') },
  { id: 'b-slots', name: 'Віконця', scene: () => ({ v: 1, bg: '#fbc6c6', preset: '1-full', count: 1, free: false, gap: 24, margin: 0, radius: 24, layers: [
    { type: 'sticker', ref: 'base:niro-logo', x: 540, y: 330, w: 560, h: 238, rot: 0, flip: false },
    { type: 'text', role: 'slots-title', text: 'ВІЛЬНІ ВІКОНЦЯ', x: 540, y: 640, rot: 0, size: 96, weight: 300, style: 'plain', color: '#3d3d3d', shadow: false },
    { type: 'slots', x: 540, y: 1000, rot: 0, k: 1, days: [ { mode: 'tomorrow', times: [], note: '' } ] },
  ] }) },
  { id: 'b-new', name: 'Новый образ', scene: () => sceneFromPreset('3-top', [
    { type: 'text', text: 'Новий образ', x: 540, y: 110, rot: 0, size: 72, weight: 500, style: 'capsule-ring', color: '#ffffff' },
    { type: 'sticker', ref: 'base:9', x: 900, y: 1130, w: 230, h: 230, rot: 0.2, flip: false } ], '#141414') },
];

export type TplCard = { id: string; name: string; kind: 'saved' | 'base'; scene: Scene; key: string };
export function allTemplates(): TplCard[] {
  return [...T.list.map(t => ({ id: t.id, name: t.name, kind: 'saved' as const, scene: t.scene, key: t.id + ':' + t.updated })),
          ...BASE_TPL.filter(t => !T.hidden.has(t.id)).map(t => ({ id: t.id, name: t.name, kind: 'base' as const, scene: t.scene(), key: t.id + ':' + BASE[4].length }))];
}
export const currentSaved = () => T.cur && !T.cur.base ? T.list.find(t => t.id === T.cur!.id) || null : null;

async function loadTemplates() {
  try {
    const [d, st] = await Promise.all([api<{ templates: Template[] }>('templates'), api<{ hiddenBase: string[] }>('settings')]);
    T.list = d.templates; T.hidden = new Set(st.hiddenBase || []);
  } catch (e) { if ((e as ApiError).code !== 'auth') toast('Не удалось загрузить шаблоны: ' + msg(e)); }
  emit();
}
const thumbCache = new Map<string, Promise<string>>();
export function thumb(key: string, sc: Scene) {
  const hit = thumbCache.get(key); if (hit) return hit;
  const p = (async () => {
    try { await document.fonts.ready; } catch { /* system font */ }
    const c = document.createElement('canvas'); c.width = 152; c.height = 270; const x = c.getContext('2d')!;
    const k = c.width / W; x.setTransform(k, 0, 0, k, 0, 0); x.fillStyle = sc.bg; x.fillRect(0, 0, W, H);
    for (const o of sc.layers){
      const L = { ...o } as Layer;
      if (o.type === 'sticker'){ try { L.img = await loadImg(await resolveRef(o.ref)); L.h = L.w * (L.img.naturalHeight / L.img.naturalWidth || 1); } catch { continue; } }
      drawLayer(x, L, false, []);
    }
    try { return c.toDataURL('image/jpeg', .8); } catch { return ''; }
  })();
  thumbCache.set(key, p); return p;
}

export function pickTemplate(t: TplCard) {
  if (T.del){ if (T.armed === t.id) removeTpl(t); else { T.armed = t.id; emit(); } return; }
  T.cur = t.kind === 'base' ? { id: t.id, base: true } : { id: t.id, name: t.name };
  applyScene(t.scene);
  const sl = S.layers.find(l => l.type === 'slots'); if (sl) select(sl);
}
/** Choosing a layout by hand leaves the open template. */
export function pickGrid(id: string) { if (T.cur){ T.cur = null; } applyPreset(id, true, true); }

async function setHidden(set: Set<string>) {
  T.hidden = set; emit();
  try { await api('settings', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ hiddenBase: [...set] }) }); }
  catch (e) { toast('Изменение не сохранилось: ' + msg(e)); }
}
function removeTpl(t: TplCard) {
  if (t.kind === 'base'){
    const n = new Set(T.hidden); n.add(t.id); if (T.cur?.id === t.id) T.cur = null; T.armed = null; setHidden(n); toast('Шаблон «' + t.name + '» удалён');
  } else deleteTpl(t);
}
export function restoreBase() { setHidden(new Set()); toast('Базовые шаблоны вернулись'); }
export function toggleDelMode() { T.del = !T.del; T.armed = null; T.creating = false; emit(); }
export function startNewTemplate() { T.del = false; T.armed = null; T.creating = true; emit(); }

export async function createTemplate(nameIn: string) {
  const name = nameIn.trim() || 'Шаблон';
  try {
    const d = await api<{ template: Template }>('templates', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, scene: sceneOf() }) });
    T.list.push(d.template); T.cur = { id: d.template.id, name };
    T.creating = false; toast('Шаблон «' + name + '» сохранён'); emit();
  } catch (e) { toast('Шаблон не сохранился: ' + msg(e)); }
}
export async function updateTemplate(nameIn: string) {
  const c = T.cur; if (!c || c.base) return; const name = nameIn.trim() || c.name || 'Шаблон';
  try {
    const d = await api<{ template: Template }>('templates?id=' + encodeURIComponent(c.id), { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, scene: sceneOf() }) });
    T.list = T.list.map(t => t.id === c.id ? d.template : t);
    c.name = name; toast('Изменения в «' + name + '» сохранены'); emit();
  } catch (e) { toast('Изменения не сохранились: ' + msg(e)); }
}
export async function deleteTpl(t: { id: string; name: string }) {
  try {
    await api('templates?id=' + encodeURIComponent(t.id), { method: 'DELETE' });
    T.list = T.list.filter(x => x.id !== t.id);
    if (T.cur?.id === t.id) T.cur = null; T.armed = null;
    toast('Шаблон «' + t.name + '» удалён'); emit();
  } catch (e) { toast('Шаблон не удалился: ' + msg(e)); }
}

/* ---------- free slots heading ---------- */
const TITLES: Record<string, { title: string; icon: string }> = { free: { title: 'ВІЛЬНІ ВІКОНЦЯ', icon: '' }, hot: { title: 'ГОРИТЬ ВІКОНЦЕ', icon: '' }, none: { title: '', icon: '' } };
const roleLayer = (r: string) => S.layers.find(l => l.role === r);
export function headingKey() {
  const tl = roleLayer('slots-title');
  return !tl ? 'none' : tl.text === TITLES.hot.title ? 'hot' : tl.text === TITLES.free.title ? 'free' : '';
}
// the title is an ordinary text layer; the form only fills it in and puts it above the cards
export function setHeading(v: string) {
  const B = slotsSel(); if (!B) return; const t = TITLES[v]; const top = B.y - B.h/2;
  let title = roleLayer('slots-title'), icon = roleLayer('slots-icon');
  if (!t.title){ S.layers = S.layers.filter(l => l !== title && l !== icon); }
  else {
    if (!title){ title = { id: uid(), type: 'text', role: 'slots-title', x: B.x, y: 0, w: 0, h: 0, rot: 0, size: 96, weight: 300, style: 'plain', color: '#3d3d3d', shadow: false, text: '' }; S.layers.push(title); }
    title.text = t.title;
    if (t.icon && !icon){ icon = { id: uid(), type: 'text', role: 'slots-icon', x: B.x, y: 0, w: 0, h: 0, rot: 0, size: 130, weight: 400, style: 'plain', color: '#3d3d3d', shadow: false, text: t.icon }; S.layers.push(icon); }
    if (!t.icon && icon){ S.layers = S.layers.filter(l => l !== icon); icon = undefined; }
    if (icon){ icon.y = top - 100; icon.x = B.x; }
    title.y = top - (icon ? 260 : 150); title.x = B.x;
  }
  markDirty(); emit();
}

/* ---------- export ---------- */
export const exp = { open: false, url: '', blob: null as Blob | null };
const stamp = () => { const d = new Date(), p = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`; };

export async function exportStory() {
  try { await document.fonts.ready; } catch { /* system font */ }
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  render(c.getContext('2d')!, 1, true);
  try { exp.blob = await new Promise<Blob>((res, rej) => { try { c.toBlob(b => b ? res(b) : rej(), 'image/jpeg', 0.94); } catch (e) { rej(e); } }); }
  catch { toast('Не получилось собрать картинку. Обновите страницу и попробуйте снова.'); return; }
  if (exp.url) URL.revokeObjectURL(exp.url); exp.url = URL.createObjectURL(exp.blob);
  exp.open = true; emit();
  if (S.layers.some(l => l.type === 'photo' && !S.pool[l.slot!])) toast('Пустые рамки в сторис не попадают');
}
export async function saveExport() {
  if (!exp.blob) return;
  const file = new File([exp.blob], `niro-story-${stamp()}.jpg`, { type: 'image/jpeg' });
  if (navigator.canShare?.({ files: [file] })){
    try { await navigator.share({ files: [file] }); return; } catch (e) { if ((e as Error)?.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = exp.url; a.download = file.name; document.body.append(a); a.click(); a.remove();
}
export function closeExport() { exp.open = false; emit(); }

/* ---------- clear ---------- */
export function clearStory() {
  S.pool = [null, null, null, null]; S.bgImg = null; S.layers = S.layers.filter(l => l.type === 'photo'); S.sel = null; applyPreset(S.preset);
}
