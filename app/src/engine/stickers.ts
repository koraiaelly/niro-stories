// Built-in stickers. Their ids ("base:<id>") are stored in saved templates, so they must never change.
import { rr } from './draw';

const svg = (vb: string, w: number, h: number, body: string) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vb}">${body}</svg>`);

/** Generic stickers, addressed by index ("base:0" … "base:9"). 4, 5, 8 and 9 are redrawn with Montserrat once it loads. */
export const BASE: string[] = [
  svg('0 0 100 100',512,512,`<g fill="#ff6f9f" stroke="#fff" stroke-width="3"><ellipse cx="50" cy="66" rx="22" ry="19"/><ellipse cx="24" cy="43" rx="9" ry="11" transform="rotate(-22 24 43)"/><ellipse cx="40" cy="27" rx="9" ry="12"/><ellipse cx="60" cy="27" rx="9" ry="12"/><ellipse cx="76" cy="43" rx="9" ry="11" transform="rotate(22 76 43)"/></g>`),
  svg('0 0 140 70',560,280,`<g fill="#3a2a22"><circle cx="24" cy="22" r="17"/><circle cx="24" cy="48" r="17"/><circle cx="116" cy="22" r="17"/><circle cx="116" cy="48" r="17"/><rect x="22" y="20" width="96" height="30" rx="4"/></g><g fill="#fff4e3"><circle cx="24" cy="22" r="13"/><circle cx="24" cy="48" r="13"/><circle cx="116" cy="22" r="13"/><circle cx="116" cy="48" r="13"/><rect x="24" y="24" width="92" height="22" rx="3"/></g>`),
  svg('0 0 100 100',512,512,`<path d="M50 88C20 66 7 47 13 30 19 14 41 11 50 28 59 11 81 14 87 30 93 47 80 66 50 88Z" fill="#ff4f6d" stroke="#fff" stroke-width="3"/><path d="M28 30c3-6 9-8 14-6" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".7"/>`),
  svg('0 0 100 100',512,512,`<path d="M42 6C45 34 52 41 80 44 52 47 45 54 42 82 39 54 32 47 4 44 32 41 39 34 42 6Z" fill="#ffd23f"/><path d="M80 58C81 70 84 73 96 74 84 75 81 78 80 90 79 78 76 75 64 74 76 73 79 70 80 58Z" fill="#ffd23f"/>`),
  svg('0 0 240 110',480,220,`<rect x="4" y="4" width="232" height="102" rx="51" fill="#1d1d1f"/><text x="120" y="74" text-anchor="middle" font-family="Arial Black,Arial,Helvetica,sans-serif" font-weight="900" font-size="54" fill="#fff">ДО</text>`),
  svg('0 0 340 110',680,220,`<rect x="4" y="4" width="332" height="102" rx="51" fill="#ff6f9f"/><text x="170" y="74" text-anchor="middle" font-family="Arial Black,Arial,Helvetica,sans-serif" font-weight="900" font-size="52" fill="#fff">ПІСЛЯ</text>`),
  svg('0 0 120 80',480,320,`<g fill="#ff6f9f" stroke="#fff" stroke-width="3" stroke-linejoin="round"><path d="M60 40 14 10C6 6 2 12 4 22L8 58C10 68 16 72 24 66Z"/><path d="M60 40 106 10C114 6 118 12 116 22L112 58C110 68 104 72 96 66Z"/><circle cx="60" cy="40" r="13"/></g>`),
  svg('0 0 120 120',480,480,`<path d="M18 92C30 46 64 24 98 26" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round"/><path d="M18 92C30 46 64 24 98 26" fill="none" stroke="#1d1d1f" stroke-width="6" stroke-linecap="round"/><path d="M80 12 104 26 84 44" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><path d="M80 12 104 26 84 44" fill="none" stroke="#1d1d1f" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`),
  svg('0 0 400 110',800,220,`<rect x="4" y="4" width="392" height="102" rx="20" fill="#fff" stroke="#1d1d1f" stroke-width="6"/><text x="200" y="70" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="800" font-size="44" fill="#1d1d1f">Записатися →</text>`),
  svg('0 0 120 120',480,480,`<path d="M60 4 72 30 100 20 92 48 118 60 92 72 100 100 72 90 60 116 48 90 20 100 28 72 2 60 28 48 20 20 48 30Z" fill="#3fd38f"/><text x="60" y="71" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="28" fill="#08311f">NEW</text>`),
];

/** Salon's own stickers, in the order they appear in the panel. */
const NIRO_IDS = ['niro-logo','niro-dog-chihuahua','niro-dog-frenchie','niro-dog-bubbles','niro-dog-poodle','niro-dog-curly','niro-dog-shaggy','niro-dog-cloud','niro-dog-shiba','niro-shampoo','niro-conditioner','niro-scissors','niro-comb','niro-dryer','niro-perfume','niro-duck','niro-stars-black','niro-stars-white','niro-hand-w1','niro-hand-w2','niro-hand-w3','niro-hand-w4','niro-hand-w5','niro-hand-g3','niro-hand-g4','niro-hand-g5','niro-hand-g6','niro-hand-g7'];
const files = import.meta.glob<string>('../assets/stickers/*.png', { eager: true, import: 'default' });
const NIRO: [string, string][] = NIRO_IDS.map(id => [id, files[`../assets/stickers/${id}.png`]]);

export function baseList() {
  return [...NIRO.map(([id, src]) => ({ id, src })), ...BASE.map((src, i) => ({ id: String(i), src }))];
}

const imgCache = new Map<string, Promise<HTMLImageElement>>();
export function loadImg(src: string): Promise<HTMLImageElement> {
  const hit = imgCache.get(src);
  if (hit) return hit;
  const p = new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = rej; i.src = src; });
  imgCache.set(src, p);
  return p;
}

/* ---------- text stickers drawn with Montserrat Medium ---------- */
function textSticker({ text, bg, fg, stroke, radius, size = 96, padX = 70, h = 184 }:
  { text: string; bg: string; fg: string; stroke?: string; radius?: number; size?: number; padX?: number; h?: number }) {
  const m = document.createElement('canvas').getContext('2d')!; m.font = `500 ${size}px Montserrat, sans-serif`;
  const tw = m.measureText(text).width; const c = document.createElement('canvas'); c.width = Math.ceil(tw + padX*2); c.height = h;
  const x = c.getContext('2d')!; const lw = stroke ? 12 : 0;
  rr(x, lw/2, lw/2, c.width - lw, h - lw, radius == null ? (h - lw)/2 : radius); x.fillStyle = bg; x.fill();
  if (stroke){ x.lineWidth = lw; x.strokeStyle = stroke; x.stroke(); }
  x.font = `500 ${size}px Montserrat, sans-serif`; x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, c.width/2, h/2 + size*.04); return c.toDataURL('image/png');
}

function bookSticker() {
  const size = 84, h = 184, padX = 70, icon = 76, gap = 30, lw = 12;
  const m = document.createElement('canvas').getContext('2d')!; m.font = `500 ${size}px Montserrat, sans-serif`;
  const tw = m.measureText('Записатися').width;
  const c = document.createElement('canvas'); c.width = Math.ceil(padX*2 + tw + gap + icon); c.height = h; const x = c.getContext('2d')!;
  rr(x, lw/2, lw/2, c.width - lw, h - lw, 40); x.fillStyle = '#ffffff'; x.fill(); x.lineWidth = lw; x.strokeStyle = '#1d1d1f'; x.stroke();
  x.font = `500 ${size}px Montserrat, sans-serif`; x.fillStyle = '#1d1d1f'; x.textAlign = 'left'; x.textBaseline = 'middle';
  x.fillText('Записатися', padX, h/2 + size*.04);
  // paper-plane icon, drawn as vector so it stays sharp
  x.save(); x.translate(padX + tw + gap, (h - icon)/2); x.scale(icon/24, icon/24);
  x.lineWidth = 2; x.lineJoin = 'round'; x.lineCap = 'round'; x.strokeStyle = '#1d1d1f';
  x.beginPath(); x.moveTo(22, 2); x.lineTo(2, 9.5); x.lineTo(10.5, 13.5); x.lineTo(14.5, 22); x.closePath(); x.stroke();
  x.beginPath(); x.moveTo(22, 2); x.lineTo(10.5, 13.5); x.stroke(); x.restore();
  return c.toDataURL('image/png');
}

function burstSticker() {
  const c = document.createElement('canvas'); c.width = c.height = 480; const x = c.getContext('2d')!;
  x.scale(4, 4); x.fillStyle = '#3fd38f';
  x.fill(new Path2D('M60 4 72 30 100 20 92 48 118 60 92 72 100 100 72 90 60 116 48 90 20 100 28 72 2 60 28 48 20 20 48 30Z'));
  x.setTransform(1,0,0,1,0,0); x.font = '500 104px Montserrat, sans-serif'; x.fillStyle = '#08311f'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('NEW', 240, 246); return c.toDataURL('image/png');
}

export async function buildTextStickers() {
  try { await document.fonts.load('500 96px Montserrat'); } catch { /* font server unreachable: system font is used */ }
  BASE[4] = textSticker({ text:'ДО', bg:'#1d1d1f', fg:'#ffffff' });
  BASE[5] = textSticker({ text:'ПІСЛЯ', bg:'#ff6f9f', fg:'#ffffff' });
  BASE[8] = bookSticker();
  BASE[9] = burstSticker();
}
