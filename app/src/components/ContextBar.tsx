// Strip under the canvas with actions for whatever is selected.
import type { ReactNode } from 'react';
import { S, markDirty } from '../engine/state';
import { centerPhoto, duplicate, editText, moveLayer, openTab, pickSlot, removeLayer } from '../engine/editor';
import { startCut } from '../engine/cut';
import { frameOf, frameW } from '../engine/draw';
import { emit } from '../engine/store';
import type { Frame, Layer } from '../engine/types';
import { Chip, ChipSlider, ChipSwatches, cx } from './ui';

function Row({ children, hint }: { children: ReactNode; hint?: boolean }) {
  return <div className={cx('no-scrollbar flex min-w-0 items-center gap-1.5 overflow-x-auto wide:flex-wrap wide:[mask-image:none] [&>:last-child]:mr-6',
    !hint && 'fade-right')}>{children}</div>;
}
const Hint = ({ children }: { children: ReactNode }) =>
  <span className="text-[12.5px] leading-[1.35] font-medium whitespace-normal text-muted">{children}</span>;

const change = (f: () => void) => () => { f(); markDirty(); emit(); };
const isOpen = (L: Layer, key: string) => S.ctxOpen?.id === L.id && S.ctxOpen.g === key;
function Group({ L, k, children }: { L: Layer; k: string; children: ReactNode }) {
  const open = isOpen(L, k);
  return <Chip group open={open} on={open} onClick={() => { S.ctxOpen = open ? null : { id: L.id, g: k }; emit(); }}>{children}</Chip>;
}
function setFrame(L: Layer, fr: Frame) { L.frame = fr; L.border = fr !== 'none'; L.r = fr === 'white' ? 6 : fr === 'wave' ? 0 : S.radius; }

function PhotoActions({ L }: { L: Layer }) {
  const im = S.pool[L.slot!], has = !!im;
  const cut = has && L.cut && L.cut.src === im!.src ? L.cut : null;
  if (S.cutMode?.L === L){
    const op = S.cutMode.op;
    return <Row>
      <Hint>{op === 'sub' ? 'Нажимайте на лишнее' : op === 'add' ? 'Нажимайте на предметы, которые добавить' : 'Нажмите на собаку'}</Hint>
      {op === 'new' ? <Chip onClick={change(() => { S.cutMode = null; })}>Отмена</Chip>
                    : <Chip accent onClick={change(() => { S.cutMode = null; })}>Готово</Chip>}
    </Row>;
  }
  if (S.cutBusy) return <Row hint><Hint>Ищу контур…</Hint></Row>;
  const fr = frameOf(L);
  return <>
    <Row>
      {has && !cut && <Chip accent onClick={() => { S.ctxOpen = { id: L.id, g: 'cut' }; startCut(L, 'new'); }}>✨ Обвести</Chip>}
      {cut && <Group L={L} k="cut">✨ Обводка</Group>}
      <Group L={L} k="frame">{fr === 'none' ? 'Рамка' : fr === 'wave' ? 'Рамка: волны' : 'Рамка: белая'}</Group>
      <Chip onClick={() => pickSlot(L.slot!)}>{has ? 'Заменить фото' : 'Выбрать фото'}</Chip>
      {has && <Chip onClick={() => centerPhoto(L)}>По центру</Chip>}
      {!L.locked && <>
        <Chip on={!S.inner} onClick={change(() => { S.inner = false; })}>Двигать рамку</Chip>
        <Chip on={S.inner} onClick={change(() => { S.inner = true; })}>Двигать фото</Chip>
        <Chip onClick={() => moveLayer(L, 1)}>Выше</Chip>
        <Chip onClick={() => moveLayer(L, -1)}>Ниже</Chip>
      </>}
      {has && <Chip danger onClick={change(() => { S.pool[L.slot!] = null; })}>Убрать фото</Chip>}
    </Row>
    {cut && isOpen(L, 'cut') && <>
      <Row>
        <Chip on={cut.keepBg} onClick={change(() => { cut.keepBg = true; })}>С фоном фото</Chip>
        <Chip on={!cut.keepBg} onClick={change(() => { cut.keepBg = false; })}>Без фона</Chip>
        <Chip onClick={() => startCut(L, 'add')}>+ Ещё предмет</Chip>
        <Chip onClick={() => startCut(L, 'sub')}>− Убрать лишнее</Chip>
        <Chip danger onClick={change(() => { L.cut = null; S.ctxOpen = null; })}>Убрать обводку</Chip>
      </Row>
      <Row>
        <ChipSlider label="Толщина" min={4} max={80} value={cut.width} onChange={change2(v => { cut.width = v; })} />
        <ChipSwatches colors={['#ffffff', '#141414', '#ff5a1f', '#ff6f9f', '#ffd23f', '#3fa9ff']} value={cut.color} onPick={change2(v => { cut.color = v; })} />
      </Row>
    </>}
    {isOpen(L, 'frame') && <>
      <Row>
        <Chip on={fr === 'none'} onClick={change(() => setFrame(L, 'none'))}>Без рамки</Chip>
        <Chip on={fr === 'white'} onClick={change(() => setFrame(L, 'white'))}>Белая</Chip>
        <Chip on={fr === 'wave'} onClick={change(() => setFrame(L, 'wave'))}>Волны</Chip>
      </Row>
      {fr !== 'none' && <Row>
        <ChipSlider label="Толщина" min={6} max={80} value={frameW(L)} onChange={change2(v => { L.bw = v; })} />
        {fr === 'wave' && <ChipSlider label="Волны" min={4} max={30} value={L.waves || 10} onChange={change2(v => { L.waves = v; })} />}
      </Row>}
    </>}
  </>;
}
function change2<T>(f: (v: T) => void) { return (v: T) => { f(v); markDirty(); emit(); }; }

function LayerActions({ L }: { L: Layer }) {
  return <Row>
    {L.type === 'text' && <Chip onClick={editText}>Изменить текст</Chip>}
    {L.type === 'slots' && <Chip accent onClick={() => openTab('slots')}>Заповнити</Chip>}
    {L.type === 'sticker' && <Chip onClick={change(() => { L.flip = !L.flip; })}>Отразить</Chip>}
    <Chip onClick={() => duplicate(L)}>Копия</Chip>
    <Chip onClick={() => moveLayer(L, 1)}>Выше</Chip>
    <Chip onClick={() => moveLayer(L, -1)}>Ниже</Chip>
    <Chip danger onClick={() => removeLayer(L)}>Удалить</Chip>
  </Row>;
}

export default function ContextBar() {
  const L = S.sel && S.layers.includes(S.sel) ? S.sel : null;
  return (
    <div key={L?.id ?? 'none'} className={cx('gut flex min-h-[52px] flex-col justify-center gap-1.5 border-b border-line bg-surface py-2',
      'wide:col-start-2 wide:row-start-2 wide:border-l')}>
      {!L ? <Row hint><Hint>Нажмите на фото, стикер или подпись, чтобы изменить их</Hint></Row>
        : L.type === 'photo' ? <PhotoActions L={L} /> : <LayerActions L={L} />}
    </div>
  );
}
