// "Рисунок" tab: brush colour, size and smoothing.
import { D } from '../engine/state';
import { emit } from '../engine/store';
import { Note, Slider, Swatches } from './ui';

const COLORS = ['#ff5a1f', '#ffffff', '#141414', '#ff6f9f', '#ffd23f', '#3fd38f', '#3fa9ff', '#8b5cf6'];

export default function DrawPane() {
  return <>
    <Note className="text-ink">Рисуйте пальцем прямо на сторис. Двумя пальцами — приблизить и подвинуть холст.</Note>
    <Swatches colors={COLORS} value={D.color} onPick={c => { D.color = c; emit(); }} />
    <Slider label="Толщина" min={3} max={80} value={D.size} onChange={v => { D.size = v; emit(); }} />
    <Slider label="Сглаживание" min={0} max={100} step={5} value={D.stab} format={v => v + '%'} onChange={v => { D.stab = v; emit(); }} />
    <Note>Чем сильнее сглаживание, тем плавнее линия: кисть идёт за пальцем «на ниточке» и не повторяет дрожание руки. Готовую линию можно выделить в режиме «Макет», подвинуть, повернуть или удалить.</Note>
  </>;
}
