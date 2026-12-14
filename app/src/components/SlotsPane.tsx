// Form for the "Вільні віконця" block: heading, up to three days and their free times.
import { dayDate, dayLabel } from '../engine/draw';
import { slSet, slotsSel } from '../engine/editor';
import { headingKey, setHeading } from '../engine/library';
import { markDirty } from '../engine/state';
import type { SlotDay } from '../engine/types';
import { Btn, Lbl, Note, Seg, cx } from './ui';

const SLOT_TIMES: string[] = [];
for (let m = 9*60; m <= 20*60; m += 30) SLOT_TIMES.push(`${String(m/60|0).padStart(2, '0')}:${String(m%60).padStart(2, '0')}`);
const isoDate = (t: Date) => `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
const inputCls = 'min-w-0 rounded-[10px] border border-line bg-bg px-2.5 py-2 text-[15px] font-semibold text-ink';

// always read the days at the moment of the tap: the note field updates them without a re-render
const liveDays = () => slotsSel()?.days || [];

function Day({ d, i, days }: { d: SlotDay; i: number; days: SlotDay[] }) {
  const patch = (p: Partial<SlotDay>) => slSet({ days: liveDays().map((x, j) => j === i ? { ...x, ...p } : x) });
  const label = dayLabel(d).text.toLowerCase().replace(/^./, ch => ch.toUpperCase());
  const mode = d.mode === 'after' ? 'date' : d.mode;
  return (
    <div className="flex flex-col gap-2.5 rounded-2xl bg-chip p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="min-w-0 flex-1 text-[13px] font-bold">{label}</span>
        {days.length > 1 && <button onClick={() => slSet({ days: liveDays().filter((_, j) => j !== i) })}
          className="border-0 bg-transparent p-1 text-[13px] font-bold text-danger">Прибрати</button>}
      </div>
      <Seg className="bg-bg" value={mode} onPick={v => patch(v === 'date' ? { mode: 'date', date: d.date || isoDate(dayDate({ mode: 'after' })) } : { mode: v })}
        options={[{ v: 'today' as const, label: 'Сьогодні' }, { v: 'tomorrow' as const, label: 'Завтра' }, { v: 'date' as const, label: 'Дата' }]} />
      {d.mode === 'date' && <input type="date" value={d.date || ''} onChange={e => patch({ date: e.target.value })} className={inputCls} />}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(58px,1fr))] gap-1.5">
        {SLOT_TIMES.map(tm => {
          const on = (d.times || []).includes(tm);
          return <button key={tm} onClick={() => patch({ times: on ? d.times.filter(x => x !== tm) : [...(d.times || []), tm].sort() })}
            className={cx('rounded-[10px] border py-2 text-[13px] font-semibold tabular-nums', on ? 'border-ink bg-ink text-bg' : 'border-line bg-bg')}>{tm}</button>;
        })}
      </div>
      <input type="text" placeholder="Примітка, напр. комплекс (необовʼязково)" defaultValue={d.note || ''} className={cx(inputCls, 'w-full')}
        onChange={e => { const L = slotsSel(); if (!L) return; L.days = L.days!.map((x, j) => j === i ? { ...x, note: e.target.value.trim() } : x); markDirty(); }} />
    </div>
  );
}

export default function SlotsPane() {
  const L = slotsSel(); if (!L) return null;
  const days = L.days!;
  return <>
    <Lbl>Заголовок</Lbl>
    <Seg wrap value={headingKey()} onPick={setHeading}
      options={[{ v: 'free', label: 'Вільні віконця' }, { v: 'hot', label: 'Горить віконце' }, { v: 'none', label: 'Без заголовка' }]} />
    <div className="flex flex-shrink-0 flex-col gap-3">
      {days.map((d, i) => <Day key={i + ':' + days.length} d={d} i={i} days={days} />)}
    </div>
    {days.length < 3 && <Btn className="self-start" onClick={() => {
      const days = liveDays(); const last = days[days.length-1];
      const next: Partial<SlotDay> = last?.mode === 'today' ? { mode: 'tomorrow' } : { mode: 'date', date: isoDate(new Date(dayDate(last || { mode: 'today' }).getTime() + 864e5)) };
      slSet({ days: [...days, { ...next, times: [], note: '' } as SlotDay] });
    }}>+ Ще день</Btn>}
    <Note>Натискайте на час, щоб додати або прибрати його, час сортується сам. Заголовок — окремий шар: його можна рухати й змінювати, як звичайний текст.</Note>
  </>;
}
