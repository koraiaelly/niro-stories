// "Макет" tab: templates, photo count, layouts and grid spacing.
import { useEffect, useState } from 'react';
import { PRESETS, S, W, H, presetById } from '../engine/state';
import { firstPresetFor, pickers, reflow, setFree } from '../engine/editor';
import { T, allTemplates, createTemplate, currentSaved, deleteTpl, pickGrid, pickTemplate, restoreBase, startNewTemplate, thumb, toggleDelMode, updateTemplate, type TplCard } from '../engine/library';
import { emit } from '../engine/store';
import { markDirty } from '../engine/state';
import { Btn, Head, Lbl, Note, Seg, Slider, XBadge, cx } from './ui';

function TemplateCard({ t }: { t: TplCard }) {
  const [src, setSrc] = useState('');
  useEffect(() => { let live = true; thumb(t.key, t.scene).then(u => { if (live) setSrc(u); }); return () => { live = false; }; }, [t.key]);
  const armed = T.del && T.armed === t.id, on = T.cur?.id === t.id;
  return (
    <button onClick={() => pickTemplate(t)} className="relative flex w-[76px] flex-none flex-col gap-1.5 border-0 bg-transparent p-0 text-left">
      <div className={cx('relative grid aspect-[9/16] w-[76px] place-items-center overflow-hidden rounded-[10px] border-2 bg-card',
        armed ? 'border-danger' : on ? 'border-accent' : 'border-transparent')}>
        {src && <img src={src} alt="" className="block size-full object-cover" />}
        {armed && <div className="absolute inset-0 grid place-items-center bg-[rgba(229,72,63,.82)] p-1.5 text-center text-xs leading-[1.2] font-bold text-white">Удалить? Нажмите ещё раз</div>}
      </div>
      <span className="line-clamp-2 text-[11.5px] leading-[1.25] font-semibold text-ink">{t.name}</span>
      {T.del && <XBadge />}
    </button>
  );
}

const tform = 'flex flex-wrap items-center gap-2 rounded-[14px] bg-chip p-2.5';
const tinput = 'min-w-0 flex-[1_1_140px] rounded-[10px] border border-line bg-bg px-[11px] py-[9px] text-[15px] font-semibold';
const tinfo = 'm-0 flex-[1_1_100%] text-[12.5px] leading-[1.45] text-muted';

function NewTemplate() {
  const [name, setName] = useState(() => 'Шаблон ' + (T.list.length + 1));
  return (
    <div className={tform}>
      <p className={tinfo}>Сохраню всё, что сейчас на холсте: сетку, фон, стикеры и подписи. Фото не сохраняются.</p>
      <input autoFocus onFocus={e => e.target.select()} maxLength={40} placeholder="Название шаблона" value={name}
        onChange={e => setName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') createTemplate(name); }} className={tinput} />
      <Btn kind="primary" onClick={() => createTemplate(name)} className="px-3.5 py-[9px] text-[13px]">Сохранить</Btn>
      <Btn onClick={() => { T.creating = false; emit(); }} className="px-3.5 py-[9px] text-[13px]">Отмена</Btn>
    </div>
  );
}

function EditTemplate({ id, saved }: { id: string; saved: string }) {
  const [name, setName] = useState(saved);
  const [armed, setArmed] = useState(false);
  useEffect(() => setName(saved), [id, saved]);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), 3000); return () => clearTimeout(t); }, [armed]);
  return (
    <div className={tform}>
      <p className={tinfo}>Открыт шаблон <b className="text-ink">«{saved}»</b>. Меняйте на холсте что угодно, потом нажмите «Сохранить изменения». Название можно поправить здесь.</p>
      <input maxLength={40} aria-label="Название шаблона" value={name} onChange={e => setName(e.target.value)} className={tinput} />
      <Btn kind="primary" onClick={() => updateTemplate(name)} className="px-3.5 py-[9px] text-[13px]">Сохранить изменения</Btn>
      <Btn kind="warn" onClick={() => { if (!armed){ setArmed(true); return; } setArmed(false); deleteTpl({ id, name: saved }); }}
        className="px-3.5 py-[9px] text-[13px]">{armed ? 'Точно удалить?' : 'Удалить'}</Btn>
    </div>
  );
}

/** Small picture of a layout for the preset buttons. */
function PresetThumb({ id }: { id: string }) {
  const p = presetById(id); const rects = p.f(p.grid ? 24 : 0, 0);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} aria-hidden className="block h-auto w-full">
      <rect width={W} height={H} rx="60" fill="var(--color-surface)" />
      {rects.map((r, i) => (
        <rect key={i} x={r.x-r.w/2} y={r.y-r.h/2} width={r.w} height={r.h} rx={r.border ? 10 : 40} fill="var(--color-accent)" opacity={r.border ? .9 : .55}
          stroke={r.border ? 'var(--color-surface)' : undefined} strokeWidth={r.border ? 30 : undefined} transform={`rotate(${r.rot*180/Math.PI} ${r.x} ${r.y})`} />
      ))}
    </svg>
  );
}

export default function LayoutPane() {
  const all = allTemplates(), cur = currentSaved();
  const isGrid = presetById(S.preset).grid && !S.free;
  return <>
    <Head><Lbl>Шаблоны</Lbl>
      <div className="flex flex-none gap-0.5">
        <Btn kind="ghost" onClick={startNewTemplate} className="px-2 py-1.5 text-[13px]">+ Сохранить</Btn>
        <Btn kind="ghost" onClick={toggleDelMode} className="px-2 py-1.5 text-[13px]">{T.del ? 'Готово' : 'Удалить…'}</Btn>
      </div>
    </Head>
    {T.del && (
      <div className="m-0 rounded-xl bg-chip px-3 py-2.5 text-[12.5px] leading-[1.45] text-ink">
        Нажмите на шаблон, который хотите удалить, затем подтвердите. Удалить можно любой, в том числе базовый.
        {T.hidden.size > 0 && <button onClick={restoreBase} className="ml-1 border-0 bg-transparent p-0 text-[12.5px] font-bold text-ink underline underline-offset-[3px]">
          Вернуть базовые ({T.hidden.size})</button>}
      </div>
    )}
    <div className="flex gap-2.5 overflow-x-auto pt-2 pr-2 pb-1 pl-0.5 [scrollbar-width:thin]">
      {all.map(t => <TemplateCard key={t.id} t={t} />)}
      {!all.length && <Note>Шаблонов пока нет. Соберите сторис и нажмите «+ Сохранить».</Note>}
    </div>
    {T.creating && <NewTemplate />}
    {cur && !T.del && !T.creating && <EditTemplate id={cur.id} saved={cur.name} />}
    <hr className="my-0.5 w-full border-0 border-t border-line" />
    <Lbl>Сетка</Lbl>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Seg options={[1, 2, 3, 4].map(n => ({ v: n, label: n }))} value={S.count} onPick={n => pickGrid(firstPresetFor(n).id)} />
      <Btn kind="primary" onClick={() => pickers.photos()}>+ Фото</Btn>
    </div>
    <div className="flex gap-2.5 overflow-x-auto pb-0.5 [scrollbar-width:thin]">
      {PRESETS.filter(p => p.n === S.count).map(p => (
        <button key={p.id} aria-label="Макет" onClick={() => pickGrid(p.id)}
          className={cx('w-[58px] flex-none rounded-[10px] border-2 bg-card p-[5px]', p.id === S.preset && !S.free ? 'border-accent' : 'border-transparent')}>
          <PresetThumb id={p.id} />
        </button>
      ))}
      <button onClick={() => setFree(!S.free)}
        className={cx('flex aspect-[9/16] w-[58px] flex-none flex-col items-center justify-center gap-1.5 overflow-hidden rounded-[10px] border-2 bg-card px-0.5 py-1 text-center text-[9.5px] leading-[1.15] font-semibold tracking-[.01em]',
          S.free ? 'border-accent text-ink' : 'border-transparent text-muted')}>
        <svg viewBox="0 0 24 24" aria-hidden className="size-[22px] flex-none fill-none stroke-current stroke-[1.8] [stroke-linecap:round] [stroke-linejoin:round]">
          <path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" />
        </svg>
        <span>Свободно</span>
      </button>
    </div>
    {isGrid && <div className="flex flex-col gap-2">
      <Slider label="Отступ" min={0} max={80} step={2} value={S.gap} onChange={v => { S.gap = v; reflow(); emit(); }} />
      <Slider label="Поля" min={0} max={140} step={2} value={S.margin} onChange={v => { S.margin = v; reflow(); emit(); }} />
      <Slider label="Скругление" min={0} max={90} step={2} value={S.radius}
        onChange={v => { S.radius = v; S.layers.forEach(l => { if (l.type === 'photo' && !l.border) l.r = S.radius; }); markDirty(); emit(); }} />
    </div>}
    <Note>Нажмите на пустую рамку, чтобы выбрать фото. Двигайте фото пальцем внутри рамки, щипком приближайте. «Свободно» открепляет рамки: их можно двигать, вращать и обрезать за боковые ручки.</Note>
  </>;
}
