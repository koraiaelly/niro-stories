// Everything that paints the story on a canvas: layers, selection handles, the whole scene.
import { D, H, S, V, W, upx } from './state';
import { cutGfx } from './cut';
import type { Img, Layer, SlotDay, TextStyle } from './types';

type C2D = CanvasRenderingContext2D;
const mctx = document.createElement('canvas').getContext('2d')!;   // for measuring text

export function rr(c: C2D, x: number, y: number, w: number, h: number, r: number) {
  r = Math.max(0, Math.min(r, w/2, h/2)); c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, h, r);
  else { c.moveTo(x+r, y); c.arcTo(x+w, y, x+w, y+h, r); c.arcTo(x+w, y+h, x, y+h, r); c.arcTo(x, y+h, x, y, r); c.arcTo(x, y, x+w, y, r); c.closePath(); }
}
const lum = (hex: string) => {
  const n = parseInt(hex.slice(1), 16); const f = (v: number) => { v /= 255; return v <= .03928 ? v/12.92 : ((v+.055)/1.055)**2.4; };
  return .2126*f(n>>16) + .7152*f(n>>8&255) + .0722*f(n&255);
};
export const contrast = (hex: string) => lum(hex) > .45 ? '#141414' : '#ffffff';

/* scalloped ("wavy") outline around a rectangle: n bumps along the width, sides get matching bumps */
function scallop(c: C2D, x: number, y: number, w: number, h: number, n: number) {
  n = Math.max(2, Math.round(n)); const sH = w / n; const nV = Math.max(1, Math.round(h / sH)); const sV = h / nV; const P = Math.PI;
  c.beginPath(); c.moveTo(x, y);
  for (let i = 0; i < n; i++) c.arc(x + sH*(i+.5), y, sH/2, P, 2*P);
  for (let j = 0; j < nV; j++) c.arc(x + w, y + sV*(j+.5), sV/2, -P/2, P/2);
  for (let i = n-1; i >= 0; i--) c.arc(x + sH*(i+.5), y + h, sH/2, 0, P);
  for (let j = nV-1; j >= 0; j--) c.arc(x, y + sV*(j+.5), sV/2, P/2, 3*P/2);
  c.closePath();
}
const scallopExt = (w: number, h: number, n: number) => { n = Math.max(2, Math.round(n)); const sH = w/n; const nV = Math.max(1, Math.round(h/sH)); return { x: sH/2, y: sH/2, side: h/nV/2 }; };

/* ---------- text ---------- */
/** Text styles that draw a line, and the default thickness (1–100) of each. */
const LINE_STYLES: Partial<Record<TextStyle, number>> = { outline: 32, 'capsule-line': 15, 'capsule-ring': 12, 'wave-line': 14 };
export const FILL_STYLES: Partial<Record<TextStyle, number>> = { pill: 50, capsule: 50, wave: 50 };
export const isWave = (st?: TextStyle) => st === 'wave' || st === 'wave-line';
export const thick = (L: Layer) => L.sw ?? LINE_STYLES[L.style!] ?? FILL_STYLES[L.style!] ?? 50;

export function textBox(L: Layer) {
  mctx.font = `${L.weight} ${L.size}px Montserrat, sans-serif`;
  const size = L.size!, st = L.style!;
  const lines = (L.text || ' ').split('\n'); const lh = size*1.2;
  const widths = lines.map(s => mctx.measureText(s || ' ').width);
  const cap = st.startsWith('capsule'), box = cap || st === 'pill', wave = isWave(st);
  const k = st in FILL_STYLES ? thick(L)/50 : st === 'capsule-ring' ? (L.pad ?? 50)/50 : 1;   // how roomy the shape around the text is
  let padX = cap ? size*.62 : box ? size*.45 : wave ? size*.42 : size*.12;
  let padY = box ? size*.16 : wave ? size*.22 : size*.08;
  padX *= k; padY *= k;
  const maxW = Math.max(...widths);
  let w = maxW + padX*2, h = lines.length*lh + padY*2, ext = { x: 0, y: 0, side: 0 };
  if (wave){ ext = scallopExt(w, h, L.waves || 12); w += ext.side*2; h += ext.y*2; }
  if (st === 'wave-line'){ const lw = size*thick(L)/200; w += lw; h += lw; }
  L.w = w; L.h = h;
  return { lines, lh, widths, padX, padY, maxW, ext };
}
type TextMetrics = ReturnType<typeof textBox>;
const lineX = (L: Layer, m: TextMetrics, i: number) => L.align === 'left' ? -m.maxW/2 + m.widths[i]/2 : L.align === 'right' ? m.maxW/2 - m.widths[i]/2 : 0;

/* ---------- photo frames ---------- */
export const frameOf = (L: Layer) => L.frame || (L.border ? 'white' : 'none');
export const frameW = (L: Layer) => L.bw ?? (frameOf(L) === 'wave' ? 24 : 18);
export function framePad(L: Layer) {
  const fr = frameOf(L); if (fr === 'none') return 0; const b = frameW(L);
  if (fr === 'white') return b;
  const e = scallopExt(L.w + 2*b, L.h + 2*b, L.waves || 10); return b + Math.max(e.y, e.side);
}

/* freehand strokes: points are smoothed with midpoint curves */
export function strokePath(c: C2D, pts: [number, number][] | undefined, color: string, size: number) {
  if (!pts || !pts.length) return;
  c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = size; c.strokeStyle = color; c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  if (pts.length < 3){ const q = pts[pts.length-1]; c.lineTo(q[0] + .01, q[1]); }
  else {
    for (let i = 1; i < pts.length - 1; i++){ const a = pts[i], b = pts[i+1]; c.quadraticCurveTo(a[0], a[1], (a[0]+b[0])/2, (a[1]+b[1])/2); }
    const z = pts[pts.length-1]; c.lineTo(z[0], z[1]);
  }
  c.stroke();
}

/* ---------- "free slots" block: cards with a day and times, filled from a form ---------- */
const UK_DAYS = ['неділя', 'понеділок', 'вівторок', 'середа', 'четвер', 'пʼятниця', 'субота'];
const SL = { ink: '#3d3d3d', card: '#fffaf0', w: 1020, timeSize: 66, lineH: 84, perLine: 4, radius: 48 };   // radius 48 in the 1080px story = 16px on a phone screen

export function dayDate(d: Pick<SlotDay, 'mode' | 'date'>) {
  const t = new Date(); t.setHours(12, 0, 0, 0);
  if (d.mode === 'today') return t;
  if (d.mode === 'tomorrow'){ t.setDate(t.getDate()+1); return t; }
  if (d.mode === 'after'){ t.setDate(t.getDate()+2); return t; }
  const [y, m, dd] = (d.date || '').split('-').map(Number); return y ? new Date(y, m-1, dd, 12) : t;
}
export function dayLabel(d: SlotDay) {
  const t = dayDate(d), wd = UK_DAYS[t.getDay()];
  if (d.mode === 'today') return { text: `Сьогодні (${wd})` };
  if (d.mode === 'tomorrow') return { text: `Завтра (${wd})` };
  return { text: `${String(t.getDate()).padStart(2, '0')}.${String(t.getMonth()+1).padStart(2, '0')} (${wd})` };
}
export function slotsLayout(L: Layer) {
  const items: { i: number; y: number; h: number; lab: { text: string }; lines: string[] }[] = []; let y = 0;
  L.days!.forEach((d, i) => { const lines = timeLines(d); const h = 250 + (lines.length - 1)*SL.lineH; items.push({ i, y, h, lab: dayLabel(d), lines }); y += h + 70; });
  if (L.days!.length) y -= 70;
  return { items, h: Math.max(y, 120) };
}
// times keep the same size as the day line; four per line, the rest wrap to the next line
function timeLines(d: SlotDay) {
  const t = (d.times || []).slice().sort(); if (!t.length) return [''];
  const parts = t.map((x, i) => x + (i < t.length - 1 ? ';' : ''));
  mctx.font = `300 ${SL.timeSize}px Montserrat, sans-serif`; const maxW = SL.w - 40 - 140, lines: string[] = [];
  for (let i = 0; i < parts.length; i += SL.perLine) lines.push(parts.slice(i, i + SL.perLine).join(' '));
  if (d.note){ const last = lines[lines.length-1] + ` (${d.note})`; if (mctx.measureText(last).width <= maxW) lines[lines.length-1] = last; else lines.push(`(${d.note})`); }
  return lines;
}
function drawSlots(c: C2D, L: Layer, exporting: boolean) {
  const k = L.k || 1, lay = slotsLayout(L); L.w = SL.w*k; L.h = lay.h*k;
  c.scale(k, k); c.translate(0, -lay.h/2); c.fillStyle = SL.ink; c.strokeStyle = SL.ink;
  const cw = SL.w - 40, x0 = -cw/2;
  // one size for every date line and one for every time line, so all cards look the same
  const sizeFor = (texts: string[], base: number, maxW: number) => Math.min(base, ...texts.map(t => { c.font = `300 ${base}px Montserrat, sans-serif`; const w = c.measureText(t).width; return w > maxW ? base*maxW/w : base; }));
  const labSize = sizeFor(lay.items.map(it => it.lab.text), 66, cw - 160);
  for (const it of lay.items){
    const d = L.days![it.i];
    c.save(); c.shadowColor = 'rgba(120,60,60,.12)'; c.shadowBlur = 30; c.shadowOffsetY = 8; c.fillStyle = SL.card; rr(c, x0, it.y, cw, it.h, SL.radius); c.fill(); c.restore();
    c.fillStyle = SL.ink; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `300 ${labSize}px Montserrat, sans-serif`; c.fillText(it.lab.text, 0, it.y + 70);
    c.lineWidth = 2.5; c.beginPath(); c.moveTo(x0 + 80, it.y + 118); c.lineTo(-x0 - 80, it.y + 118); c.stroke();
    c.font = `300 ${SL.timeSize}px Montserrat, sans-serif`;
    if ((d.times || []).length) it.lines.forEach((ln, j) => c.fillText(ln, 0, it.y + 182 + j*SL.lineH));
    else if (!exporting){ c.globalAlpha = .35; c.fillText('оберіть час', 0, it.y + 182); c.globalAlpha = 1; }
  }
}

/* ---------- text along a curve: arc, wave or circle (plain and outline styles) ---------- */
export const isCurved = (L: Layer) => !!L.curve && L.curve !== 'line' && (L.style === 'plain' || L.style === 'outline');
function curvePoint(L: Layer, s: number, total: number) {
  const b = L.bend ?? 40, size = L.size!;
  if (L.curve === 'arc'){
    if (Math.abs(b) < 1) return { x: s, y: 0, a: 0 };
    const R = size*600/Math.abs(b), sg = Math.sign(b), a = s/R; return { x: R*Math.sin(a), y: sg*(R - R*Math.cos(a)), a: sg*a };
  }
  if (L.curve === 'wave'){
    const A = size*.5*b/100, lam = size*5, ph = 2*Math.PI*s/lam;
    return { x: s, y: A*Math.sin(ph), a: Math.atan(A*2*Math.PI/lam*Math.cos(ph)) };
  }
  const frac = Math.max(.15, Math.abs(b)/100), R = total/(2*Math.PI*frac), a = s/R;      // circle: bend = how much of the circle the text takes
  return { x: R*Math.sin(a), y: R - R*Math.cos(a), a };
}
function curvedLayout(L: Layer) {
  const size = L.size!;
  mctx.font = `${L.weight} ${size}px Montserrat, sans-serif`;
  const lines = (L.text || ' ').split('\n'), lh = size*1.25, sp = size*.03, out: { ch: string; x: number; y: number; a: number }[] = [];
  lines.forEach((line, li) => {
    const chars = [...line], ws = chars.map(ch => mctx.measureText(ch).width + sp), total = Math.max(1, ws.reduce((a, b) => a + b, 0) - sp);
    let acc = -total/2; const y0 = (li - (lines.length-1)/2)*lh;
    chars.forEach((ch, i) => { const p = curvePoint(L, acc + (ws[i]-sp)/2, total); out.push({ ch, x: p.x, y: p.y + y0, a: p.a }); acc += ws[i]; });
  });
  const r = size*.62; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const o of out){ x0 = Math.min(x0, o.x - r); x1 = Math.max(x1, o.x + r); y0 = Math.min(y0, o.y - r); y1 = Math.max(y1, o.y + r); }
  if (!out.length){ x0 = y0 = -r; x1 = y1 = r; }
  const cx = (x0+x1)/2, cy = (y0+y1)/2; for (const o of out){ o.x -= cx; o.y -= cy; }
  L.w = x1 - x0; L.h = y1 - y0; return out;
}
function drawCurved(c: C2D, L: Layer) {
  const out = curvedLayout(L), size = L.size!; c.font = `${L.weight} ${size}px Montserrat, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  const each = (f: (ch: string) => void) => { for (const o of out){ c.save(); c.translate(o.x, o.y); c.rotate(o.a); f(o.ch); c.restore(); } };
  if (L.style === 'outline'){
    c.lineJoin = 'round'; c.lineWidth = size*thick(L)/200; c.strokeStyle = contrast(L.color!); each(ch => c.strokeText(ch, 0, 0));
    c.fillStyle = L.color!; each(ch => c.fillText(ch, 0, 0));
  } else {
    c.save(); if (L.shadow !== false){ c.shadowColor = 'rgba(0,0,0,.18)'; c.shadowBlur = size*.15; c.shadowOffsetY = size*.04; }
    c.fillStyle = L.color!; each(ch => c.fillText(ch, 0, 0)); c.restore();
  }
}

// text colour inside a shape: chosen by the user, or picked automatically to read well
export const FILLED: Partial<Record<TextStyle, 1>> = { pill: 1, capsule: 1, 'capsule-ring': 1, wave: 1 };
export const LINED: Partial<Record<TextStyle, 1>> = { 'capsule-line': 1, 'wave-line': 1 };
export const hasShape = (L: Layer) => !!(FILLED[L.style!] || LINED[L.style!]);
const inkOf = (L: Layer) => L.tcolor || (FILLED[L.style!] ? contrast(L.color!) : L.color!);

/* ---------- one layer ---------- */
export function drawLayer(c: C2D, L: Layer, exporting: boolean, pool?: (Img | null)[]) {
  c.save(); c.translate(L.x, L.y); c.rotate(L.rot);
  if (L.type === 'photo'){
    const im = (pool || S.pool)[L.slot!];
    const iz = L.iz!, ix = L.ix!, iy = L.iy!;
    const cut = im && L.cut && L.cut.src === im.src ? L.cut : null;
    if (im && cut && cut.mode === 'sticker' && !cut.keepBg){        // dog cut out of the photo, the rest of the photo removed
      const g = cutGfx(L, im); const dx = -im.w*iz/2 + ix, dy = -im.h*iz/2 + iy, s = im.w*iz / g.mw;
      c.save(); c.shadowColor = 'rgba(0,0,0,.25)'; c.shadowBlur = 30; c.shadowOffsetY = 10;
      c.drawImage(g.ring, dx - g.pad*s, dy - g.pad*s, g.ring.width*s, g.ring.height*s); c.restore();
      c.drawImage(g.subject, dx, dy, im.w*iz, im.h*iz);
      c.restore(); return;
    }
    const fr = frameOf(L);
    if (fr !== 'none'){
      const b = frameW(L); c.save(); c.shadowColor = 'rgba(0,0,0,.22)'; c.shadowBlur = 36; c.shadowOffsetY = 12; c.fillStyle = '#fff';
      if (fr === 'wave') scallop(c, -L.w/2-b, -L.h/2-b, L.w+2*b, L.h+2*b, L.waves || 10);
      else rr(c, -L.w/2-b, -L.h/2-b, L.w+2*b, L.h+2*b, L.r!+4);
      c.fill(); c.restore();
    }
    c.save(); rr(c, -L.w/2, -L.h/2, L.w, L.h, L.r!); c.clip();
    if (im){
      c.drawImage(im.src, -im.w*iz/2 + ix, -im.h*iz/2 + iy, im.w*iz, im.h*iz);
      if (cut){
        const g = cutGfx(L, im); const dx = -im.w*iz/2 + ix, dy = -im.h*iz/2 + iy, s = im.w*iz / g.mw;
        if (cut.mode === 'sticker'){                          // dog with a border, lying on top of its own photo
          c.save(); c.shadowColor = 'rgba(0,0,0,.25)'; c.shadowBlur = 30; c.shadowOffsetY = 10;
          c.drawImage(g.ring, dx - g.pad*s, dy - g.pad*s, g.ring.width*s, g.ring.height*s); c.restore();
          c.drawImage(g.subject, dx, dy, im.w*iz, im.h*iz);
        } else c.drawImage(g.ring, dx - g.pad*s, dy - g.pad*s, g.ring.width*s, g.ring.height*s);
      }
    } else if (!exporting){
      c.fillStyle = 'rgba(128,128,128,.22)'; c.fillRect(-L.w/2, -L.h/2, L.w, L.h);
      c.fillStyle = '#111'; rr(c, -150, -46, 300, 92, 46); c.fill();
      c.fillStyle = '#fff'; c.font = '500 44px Montserrat, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('+ Фото', 0, 2);
    }
    c.restore();
    if (!im && !exporting){ c.setLineDash([18, 14]); c.lineWidth = 4; c.strokeStyle = 'rgba(128,128,128,.85)'; rr(c, -L.w/2, -L.h/2, L.w, L.h, L.r!); c.stroke(); }
  } else if (L.type === 'slots'){
    drawSlots(c, L, exporting);
  } else if (L.type === 'draw'){
    c.scale(L.k || 1, L.k || 1); strokePath(c, L.pts, L.color!, L.size!);
  } else if (L.type === 'sticker'){
    if (L.flip) c.scale(-1, 1);
    if (L.img) c.drawImage(L.img, -L.w/2, -L.h/2, L.w, L.h);
  } else if (L.type === 'text' && isCurved(L)){
    drawCurved(c, L);
  } else if (L.type === 'text'){
    const m = textBox(L); const st = L.style!, size = L.size!, t = thick(L), lw = size*t/200;
    c.font = `${L.weight} ${size}px Montserrat, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const top = -(m.lines.length*m.lh)/2;
    if (isWave(st)){
      const bw = m.maxW + 2*m.padX, bh = m.lines.length*m.lh + 2*m.padY;
      scallop(c, -bw/2, -bh/2, bw, bh, L.waves || 12);
      if (st === 'wave'){ c.fillStyle = L.color!; c.fill(); }
      else { c.lineJoin = 'round'; c.lineWidth = lw; c.strokeStyle = L.color!; c.stroke(); }
    } else m.lines.forEach((_, i) => {
      const cx = lineX(L, m, i), cy = top + m.lh*i + m.lh/2;
      const bx = cx - m.widths[i]/2 - m.padX, by = cy - m.lh/2 - m.padY*.6, bw = m.widths[i] + 2*m.padX, bh = m.lh + m.padY*1.2;
      if (st === 'pill'){ c.fillStyle = L.color!; rr(c, bx, by, bw, bh, size*.32*t/50); c.fill(); }
      if (st === 'capsule'){ c.fillStyle = L.color!; rr(c, bx, by, bw, bh, bh/2); c.fill(); }
      if (st === 'capsule-ring'){
        const g = size*.1 + lw/2;
        c.fillStyle = L.color!; rr(c, bx, by, bw, bh, bh/2); c.fill();
        c.lineWidth = lw; c.strokeStyle = inkOf(L); rr(c, bx+g, by+g, bw-2*g, bh-2*g, (bh-2*g)/2); c.stroke();
      }
      if (st === 'capsule-line'){ c.lineWidth = lw; c.strokeStyle = L.color!; rr(c, bx+lw/2, by+lw/2, bw-lw, bh-lw, (bh-lw)/2); c.stroke(); }
    });
    m.lines.forEach((s, i) => {
      const cx = lineX(L, m, i), cy = top + m.lh*i + m.lh/2 + size*.04;
      if (st === 'pill' || st === 'capsule' || st === 'capsule-ring' || st === 'wave' || st === 'capsule-line' || st === 'wave-line'){ c.fillStyle = inkOf(L); c.fillText(s, cx, cy); }
      else if (st === 'outline'){ c.lineJoin = 'round'; c.lineWidth = lw; c.strokeStyle = contrast(L.color!); c.strokeText(s, cx, cy); c.fillStyle = L.color!; c.fillText(s, cx, cy); }
      else {
        c.save(); if (L.shadow !== false){ c.shadowColor = 'rgba(0,0,0,.18)'; c.shadowBlur = size*.15; c.shadowOffsetY = size*.04; }
        c.fillStyle = L.color!; c.fillText(s, cx, cy); c.restore();
      }
    });
  }
  c.restore();
}

/* ---------- selection box and handles ---------- */
export const handleR = () => 22 * upx();
export function handlesFor(L: Layer | null) {
  if (!L) return [];
  const hs: { k: string; x: number; y: number }[] = [], w = L.w/2, h = L.h/2;
  const pad = L.type === 'photo' ? framePad(L) : 0;
  if (L.type !== 'photo' || !L.locked) hs.push({ k: 'rs', x: w+pad, y: h+pad });
  if (L.type !== 'photo') hs.push({ k: 'del', x: -w, y: -h });
  if (L.type === 'photo' && !L.locked && !S.inner) hs.push({ k: 'el', x: -w, y: 0 }, { k: 'er', x: w, y: 0 }, { k: 'et', x: 0, y: -h }, { k: 'eb', x: 0, y: h });
  return hs;
}
function drawSelection(c: C2D) {
  const L = S.sel; if (!L || !S.layers.includes(L)) return;
  const u = upx();
  c.save(); c.translate(L.x, L.y); c.rotate(L.rot);
  c.lineWidth = 2*u; c.strokeStyle = '#ffffff'; c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 4*u;
  c.setLineDash(L.type === 'photo' && (L.locked || S.inner) ? [8*u, 6*u] : []);
  c.strokeRect(-L.w/2, -L.h/2, L.w, L.h); c.setLineDash([]); c.shadowBlur = 0;
  for (const hd of handlesFor(L)){
    c.beginPath();
    if (hd.k[0] === 'e'){
      const horiz = hd.k === 'et' || hd.k === 'eb'; const a = 18*u, b = 6*u; c.fillStyle = '#fff';
      rr(c, hd.x-(horiz?a:b), hd.y-(horiz?b:a), horiz?2*a:2*b, horiz?2*b:2*a, b); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 2*u; c.stroke(); continue;
    }
    c.arc(hd.x, hd.y, 13*u, 0, Math.PI*2); c.fillStyle = hd.k === 'del' ? '#e5483f' : '#111'; c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 2*u; c.stroke();
    c.strokeStyle = '#fff'; c.lineWidth = 2.4*u; c.beginPath();
    if (hd.k === 'del'){ const s = 5*u; c.moveTo(hd.x-s, hd.y-s); c.lineTo(hd.x+s, hd.y+s); c.moveTo(hd.x+s, hd.y-s); c.lineTo(hd.x-s, hd.y+s); }
    else c.arc(hd.x, hd.y, 6*u, -Math.PI*.9, Math.PI*.4);
    c.stroke();
  }
  c.restore();
  if (S.guide){
    c.save(); c.strokeStyle = 'rgba(255,79,140,.9)'; c.lineWidth = 2*u;
    if (S.guide.v){ c.beginPath(); c.moveTo(W/2, 0); c.lineTo(W/2, H); c.stroke(); }
    if (S.guide.h){ c.beginPath(); c.moveTo(0, H/2); c.lineTo(W, H/2); c.stroke(); }
    c.restore();
  }
}

/* ---------- whole scene ---------- */
function drawScene(c: C2D, exporting: boolean) {
  c.fillStyle = S.bg; c.fillRect(0, 0, W, H);
  if (S.bgImg){
    const b = S.bgImg, z = Math.max(W/b.w, H/b.h); c.drawImage(b.src, (W - b.w*z)/2, (H - b.h*z)/2, b.w*z, b.h*z);
    if (S.bgDim){ c.fillStyle = `rgba(0,0,0,${S.bgDim/100})`; c.fillRect(0, 0, W, H); }
  }
  for (const L of S.layers) drawLayer(c, L, exporting);
}

/** Paints the editor view (k = device pixel ratio), or the clean story when exporting. */
export function render(c: C2D, k: number, exporting: boolean) {
  if (exporting){ c.setTransform(k, 0, 0, k, 0, 0); drawScene(c, true); return; }
  c.setTransform(k, 0, 0, k, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, V.sw, V.sh);
  const s = V.f * V.z;
  c.save(); c.translate(V.ox, V.oy); c.scale(s, s);
  c.save(); rr(c, 0, 0, W, H, 10/s); c.clip(); drawScene(c, false); c.restore();
  c.lineWidth = 1/s; c.strokeStyle = '#2a2a2a'; rr(c, 0, 0, W, H, 10/s); c.stroke();
  if (D.cur) strokePath(c, D.cur.pts, D.color, D.size);
  drawSelection(c);
  c.restore();
}
