// Editor state. Everything is in story pixels: the story is W × H.
import type { Img, Layer, Tab } from './types';

export const W = 1080, H = 1920;

/** Repaint flag for the canvas loop. */
export const R = { dirty: true };
export const markDirty = () => { R.dirty = true; };

let uidN = 1;
export const uid = () => uidN++;

/* ---------- presets ---------- */
type Rect = { x: number; y: number; w: number; h: number; rot: number; border: boolean };
type Preset = { id: string; n: number; grid?: boolean; f: (gap: number, margin: number) => Rect[] };

function grid(cols: number, rows: number, cells: number[][]) {
  return (g: number, m: number): Rect[] => {
    const cw = (W - 2*m - (cols-1)*g)/cols, ch = (H - 2*m - (rows-1)*g)/rows;
    return cells.map(([c, r, cs = 1, rs = 1]) => {
      const w = cw*cs + g*(cs-1), h = ch*rs + g*(rs-1);
      return { x: m + c*(cw+g) + w/2, y: m + r*(ch+g) + h/2, w, h, rot: 0, border: false };
    });
  };
}
const fixed = (arr: number[][], border = true) => (): Rect[] => arr.map(([x, y, w, h, deg]) => ({ x, y, w, h, rot: deg*Math.PI/180, border }));

export const PRESETS: Preset[] = [
  { id:'1-full', n:1, grid:true, f: grid(1,1,[[0,0]]) },
  { id:'1-card', n:1, f: fixed([[540,900,900,1125,0]], false) },
  { id:'1-pol',  n:1, f: fixed([[540,900,820,1020,-3]]) },
  { id:'2-rows', n:2, grid:true, f: grid(1,2,[[0,0],[0,1]]) },
  { id:'2-cols', n:2, grid:true, f: grid(2,1,[[0,0],[1,0]]) },
  { id:'2-tilt', n:2, f: fixed([[405,700,640,780,-5],[680,1330,640,780,4]]) },
  { id:'3-top',  n:3, grid:true, f: grid(2,3,[[0,0,2,2],[0,2],[1,2]]) },
  { id:'3-rows', n:3, grid:true, f: grid(1,3,[[0,0],[0,1],[0,2]]) },
  { id:'3-left', n:3, grid:true, f: grid(2,2,[[0,0,1,2],[1,0],[1,1]]) },
  { id:'4-grid', n:4, grid:true, f: grid(2,2,[[0,0],[1,0],[0,1],[1,1]]) },
  { id:'4-top',  n:4, grid:true, f: grid(3,3,[[0,0,3,2],[0,2],[1,2],[2,2]]) },
  { id:'4-tilt', n:4, f: fixed([[320,560,520,640,-6],[760,700,520,640,5],[320,1260,520,640,4],[760,1400,520,640,-4]]) },
];
export const presetById = (id: string) => PRESETS.find(p => p.id === id)!;

/* ---------- story state ---------- */
export const S = {
  bg: '#f6dfe6', count: 2, preset: '2-tilt', free: false, inner: false, gap: 24, margin: 0, radius: 24,
  pool: [null, null, null, null] as (Img | null)[],
  layers: [] as Layer[],
  sel: null as Layer | null,
  guide: null as null | { v?: boolean; h?: boolean },
  bgImg: null as Img | null,
  bgDim: 0,
  cutMode: null as null | { L: Layer; op: 'new' | 'add' | 'sub' },
  cutBusy: false,
  ctxOpen: null as null | { id: number; g: string },
};

/** View: the story sits on the stage and can be zoomed and moved like in design editors.
 *  f = fit scale (css px per story px at 100%), z = zoom, ox/oy = story top-left on the stage in css px. */
export const V = { f: .2, z: 1, ox: 0, oy: 0, sw: 300, sh: 500, dpr: 1, hand: false };

/** Freehand drawing. */
export const D = {
  on: false, erase: false, color: '#ff5a1f', size: 14, stab: 60,
  cur: null as null | { pts: [number, number][]; brush: { x: number; y: number } },
};

/** Panel state that only the interface needs. */
export const UI = { tab: 'layout' as Tab };

export const upx = () => 1 / (V.f * V.z);

/* ---------- photo fitting ---------- */
export const coverZ = (L: Layer, im: Img) => Math.max(L.w/im.w, L.h/im.h);     // photo fills the frame
const containZ = (L: Layer, im: Img) => Math.min(L.w/im.w, L.h/im.h);          // whole photo visible

export function fit(L: Layer) {
  const im = S.pool[L.slot!]; if (!im) return;
  const min = coverZ(L, im);
  if (!L.iz) L.iz = min;
  if (!L.below && L.iz < min) L.iz = min;                         // keep filling the frame unless the user zoomed out on purpose
  L.iz = Math.max(containZ(L, im), Math.min(L.iz, min*8));        // can go farther than "fill", down to the whole photo
  const mx = Math.abs(im.w*L.iz - L.w)/2, my = Math.abs(im.h*L.iz - L.h)/2;
  L.ix = Math.max(-mx, Math.min(mx, L.ix!)); L.iy = Math.max(-my, Math.min(my, L.iy!));
}

export const framesFor = (id: string) => presetById(id).f(S.gap, S.margin);
