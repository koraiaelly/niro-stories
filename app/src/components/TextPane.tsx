// "Текст" tab: captions — text, style, shape, alignment, weight, size and colours.
import { useEffect, useRef } from 'react';
import { S, markDirty } from '../engine/state';
import { addText, focusers } from '../engine/editor';
import { FILLED, LINED, hasShape, isWave, thick } from '../engine/draw';
import { emit } from '../engine/store';
import type { Curve, Layer, TextStyle } from '../engine/types';
import { Btn, Lbl, Note, Seg, Slider, Swatches, cx } from './ui';

export const TEXT_COLORS = ['#ffffff','#141414','#ff6f9f','#ff4f6d','#ffd23f','#3fd38f','#3fa9ff','#8b5cf6','#c69c6d'];
const STYLES: [TextStyle, string][] = [['plain','Обычный'],['outline','Обводка'],['pill','Плашка'],['capsule','Капсула'],['capsule-line','Контур'],['capsule-ring','Капсула + контур'],['wave','Волна'],['wave-line','Волна контур']];
const CURVES: [Curve, string][] = [['line','Прямо'],['arc','Дуга'],['wave','Волна'],['circle','Круг']];
const WEIGHTS: [number, string][] = [[300,'Light'],[400,'Regular'],[500,'Medium'],[700,'Bold'],[900,'Black']];
const alignIcon = (d: string) => <svg viewBox="0 0 24 24" className="block size-[18px] fill-none stroke-current stroke-2 [stroke-linecap:round]"><path d={d} /></svg>;

function Editor({ L }: { L: Layer }) {
  const txt = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    focusers.text = (all) => { txt.current?.focus(); if (all) txt.current?.select(); };
    return () => { focusers.text = () => {}; };
  }, []);
  const set = (patch: Partial<Layer>) => { Object.assign(L, patch); markDirty(); emit(); };
  const st = L.style!, ring = st === 'capsule-ring', hasT = st !== 'plain', canCurve = st === 'plain' || st === 'outline';
  const curve = L.curve || 'line';
  return (
    <div className="flex flex-col gap-3">
      <textarea ref={txt} rows={2} placeholder="Текст подписи, можно с эмодзи 🐾" value={L.text} onChange={e => set({ text: e.target.value })}
        className="min-h-[58px] w-full resize-y rounded-xl border border-line bg-bg px-3 py-2.5 text-base font-medium" />
      <Lbl>Стиль</Lbl>
      <Seg wrap options={STYLES.map(([v, label]) => ({ v, label }))} value={st} onPick={v => { delete L.sw; set({ style: v }); }} />
      <Slider hidden={!ring} label="Капсула" min={10} max={120} value={L.pad ?? 50} onChange={v => set({ pad: v })} />
      <Slider hidden={!hasT} label={ring ? 'Контур' : 'Толщина'} min={2} max={100} value={thick(L)} format={v => String(Math.round(v))} onChange={v => set({ sw: v })} />
      <Slider hidden={!isWave(st)} label="Волны" min={4} max={40} value={L.waves || 12} onChange={v => set({ waves: v })} />
      {canCurve && <div className="flex flex-col gap-3">
        <Lbl>Форма текста</Lbl>
        <Seg options={CURVES.map(([v, label]) => ({ v, label }))} value={curve} onPick={v => {
          const bend = v === 'circle' && (L.bend ?? 40) < 60 ? 100 : v !== 'circle' && L.bend == null ? 40 : L.bend;
          set({ curve: v, bend });
        }} />
        <Slider hidden={curve === 'line'} label="Изгиб" min={curve === 'circle' ? 15 : -100} max={100} value={L.bend ?? 40} onChange={v => set({ bend: v })} />
      </div>}
      <Lbl>Выравнивание</Lbl>
      <Seg small value={L.align || 'center'} onPick={v => set({ align: v })} options={[
        { v: 'left' as const, aria: 'По левому краю', label: alignIcon('M4 6h16M4 10h10M4 14h16M4 18h10') },
        { v: 'center' as const, aria: 'По центру', label: alignIcon('M4 6h16M7 10h10M4 14h16M7 18h10') },
        { v: 'right' as const, aria: 'По правому краю', label: alignIcon('M4 6h16M10 10h10M4 14h16M10 18h10') },
      ]} />
      <Lbl>Начертание</Lbl>
      <Seg wrap options={WEIGHTS.map(([v, label]) => ({ v, label }))} value={L.weight === 800 ? 700 : L.weight} onPick={v => set({ weight: v })} />
      <Slider label="Размер" min={28} max={200} step={2} value={L.size!} format={v => String(Math.round(v))} onChange={v => set({ size: v })} />
      <Lbl>{FILLED[st] ? 'Цвет плашки' : LINED[st] ? 'Цвет контура' : 'Цвет'}</Lbl>
      <Swatches colors={TEXT_COLORS} value={L.color} onPick={c => set({ color: c })} />
      {hasShape(L) && <div className="flex flex-col gap-3">
        <Lbl>Цвет текста</Lbl>
        <Swatches colors={TEXT_COLORS} value={L.tcolor} onPick={c => set({ tcolor: c })}>
          <button onClick={() => { delete L.tcolor; markDirty(); emit(); }}
            className={cx('flex-none rounded-full border px-3 py-[7px] text-[12.5px] font-bold', !L.tcolor ? 'border-ink bg-ink text-bg' : 'border-line bg-bg text-muted')}>Авто</button>
        </Swatches>
      </div>}
    </div>
  );
}

export default function TextPane() {
  const L = S.sel?.type === 'text' ? S.sel : null;
  return <>
    <Btn kind="primary" onClick={addText} className="self-start">+ Добавить подпись</Btn>
    {L ? <Editor key={L.id} L={L} /> : <Note>Выберите подпись на холсте, чтобы изменить её.</Note>}
  </>;
}
