// "Стикеры" tab: the team's shared stickers and the built-in ones.
import { pickers } from '../engine/editor';
import { addSticker, deleteSticker, fileURL, lib } from '../engine/library';
import { baseList } from '../engine/stickers';
import { emit } from '../engine/store';
import { Btn, Head, Lbl, Note, XBadge } from './ui';

const grid = 'grid grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-2';
const tile = 'relative grid aspect-square place-items-center rounded-xl border-0 bg-chip p-2';
const pic = 'pointer-events-none max-h-full max-w-full object-contain';

export default function StickersPane() {
  return <>
    <Head><Lbl>Мои стикеры</Lbl>
      <Btn kind="ghost" hidden={lib.stickers.length === 0 && !lib.edit} onClick={() => { lib.edit = !lib.edit; emit(); }}>
        {lib.edit ? 'Готово' : 'Удалить…'}
      </Btn>
    </Head>
    <div className={grid}>
      <button aria-label="Загрузить стикеры" onClick={() => pickers.sticker()}
        className="grid aspect-square place-items-center rounded-xl border-2 border-dashed border-line bg-transparent text-[26px] font-medium text-accent">+</button>
      {lib.stickers.map(s => (
        <button key={s.id} aria-label="Стикер" className={tile}
          onClick={() => lib.edit ? deleteSticker(s) : addSticker(fileURL(s.id), 'st:' + s.id)}>
          <img alt="" loading="lazy" src={fileURL(s.id)} className={pic} />
          {lib.edit && <XBadge />}
        </button>
      ))}
    </div>
    <Note>{lib.ready ? 'Стикеры общие для всей команды и доступны с любого телефона. Лучше всего подходят PNG с прозрачным фоном.' : 'Загружаю стикеры…'}</Note>
    <Lbl>Базовые</Lbl>
    <div className={grid}>
      {baseList().map(({ id, src }) => (
        <button key={id} aria-label="Стикер" className={tile} onClick={() => addSticker(src, 'base:' + id)}>
          <img alt="" src={src} className={pic} />
        </button>
      ))}
    </div>
  </>;
}
