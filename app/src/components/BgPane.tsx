// "Фон" tab: background colour, background photo and the team's saved backgrounds.
import { S, markDirty } from '../engine/state';
import { pickers } from '../engine/editor';
import { bgs, deleteBg, removeBgPhoto, saveBg, useBg } from '../engine/library';
import { emit, toast } from '../engine/store';
import { Btn, Head, Lbl, Note, Slider, Swatches, XBadge, cx } from './ui';

const BG_COLORS = ['#f6dfe6','#fbe9d7','#fff6d6','#dff3e8','#dcecf8','#e8e1f7','#ffffff','#efece8','#d9cbbd','#2b2b2b','#141414','#ff6f9f'];

export default function BgPane() {
  const img = S.bgImg;
  return <>
    <Lbl>Цвет фона</Lbl>
    <Swatches colors={BG_COLORS} value={S.bg} onPick={c => { S.bg = c; markDirty(); emit(); }} />
    <Lbl>Фото на фон</Lbl>
    <div className="flex flex-wrap items-center gap-2">
      <Btn kind="primary" onClick={() => pickers.bg()}>{img ? 'Заменить фото' : 'Загрузить фото'}</Btn>
      {img && <Btn kind="warn" onClick={removeBgPhoto}>Убрать фото</Btn>}
    </div>
    {img && !img.saved && <Btn className="self-start" disabled={bgs.saving} onClick={saveBg}>Сохранить в «Мои фоны»</Btn>}
    {img && <Slider label="Затемнение" min={0} max={70} step={5} value={S.bgDim} format={v => v + '%'} onChange={v => { S.bgDim = v; markDirty(); emit(); }} />}
    <Head><Lbl>Мои фоны</Lbl>
      <Btn kind="ghost" hidden={!bgs.list.length && !bgs.edit} onClick={() => { bgs.edit = !bgs.edit; bgs.armed = null; emit(); }}>{bgs.edit ? 'Готово' : 'Удалить…'}</Btn>
    </Head>
    <div className="flex flex-shrink-0 gap-2.5 overflow-x-auto pt-2 pr-2 pb-1 pl-0.5 [scrollbar-width:thin]">
      {!bgs.list.length && <p className="m-0 text-xs leading-[1.45] text-muted">Загрузите фото на фон и нажмите «Сохранить в „Мои фоны“», чтобы оно было здесь у всей команды.</p>}
      {bgs.list.map(g => (
        <button key={g.id} aria-label="Фон" onClick={() => {
          if (bgs.edit){ if (bgs.armed === g.id) deleteBg(g); else { bgs.armed = g.id; emit(); toast('Нажмите ещё раз, чтобы удалить фон', 2000); } return; }
          useBg(g);
        }} className={cx('relative aspect-[9/16] w-16 flex-none overflow-visible rounded-[10px] border-2 bg-card p-0', S.bgImg?.saved === g.id ? 'border-accent' : 'border-transparent')}>
          <img alt="" loading="lazy" src={g.src} className="block size-full rounded-lg object-cover" />
          {bgs.edit && <XBadge>{bgs.armed === g.id ? '?' : '×'}</XBadge>}
        </button>
      ))}
    </div>
    <Note>Фон виден в отступах между фото и вокруг карточек. Фото фона заполняет весь экран и в шаблон не сохраняется, как и остальные фото.</Note>
  </>;
}
