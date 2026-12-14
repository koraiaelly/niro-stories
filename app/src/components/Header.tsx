// Top bar: account menu, title, undo/redo, clear and save.
import { useEffect, useRef, useState } from 'react';
import { history, redo, undo } from '../engine/editor';
import { clearStory, exportStory, logout } from '../engine/library';
import avatar from '../assets/avatar.png';
import { Btn, cx } from './ui';

const HBtn = ({ label, title, onClick, disabled, d }: { label: string; title: string; onClick: () => void; disabled: boolean; d: string[] }) => (
  <button aria-label={label} title={title} onClick={onClick} disabled={disabled}
    className="grid size-9 place-items-center rounded-full border-0 bg-chip p-0 text-ink disabled:cursor-default disabled:opacity-35">
    <svg viewBox="0 0 24 24" className="size-[18px] fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]">{d.map(p => <path key={p} d={p} />)}</svg>
  </button>
);

export default function Header() {
  const [menu, setMenu] = useState(false);
  const [armed, setArmed] = useState(false);
  const me = useRef<HTMLDivElement>(null);
  const armTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const close = (e: PointerEvent) => { if (!me.current?.contains(e.target as Node)) setMenu(false); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);

  // "Очистить" asks once more before wiping the story
  function clear() {
    if (!armed){ setArmed(true); clearTimeout(armTimer.current); armTimer.current = setTimeout(() => setArmed(false), 3000); return; }
    clearTimeout(armTimer.current); setArmed(false); clearStory();
  }

  return (
    <header className="gut flex items-center gap-2 py-2.5 wide:col-span-full">
      <div className="relative flex-none" ref={me}>
        <button aria-label="Аккаунт" aria-haspopup="true" aria-expanded={menu} onClick={() => setMenu(m => !m)}
          className="grid size-[38px] place-items-center rounded-full border-0 bg-white p-0 shadow-[0_0_0_1px_#2a2a2a]">
          <img src={avatar} alt="" className="block size-[62%]" />
        </button>
        {menu && (
          <div className="absolute top-[calc(100%+8px)] left-0 z-[15] min-w-[150px] rounded-xl border border-line bg-surface p-1 shadow-[0_10px_30px_rgba(0,0,0,.5)]">
            <button onClick={() => { setMenu(false); logout(); }}
              className="w-full rounded-lg border-0 bg-transparent px-3 py-2.5 text-left text-sm font-bold text-danger hover:bg-chip">Выйти</button>
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1 truncate text-[14.5px] font-extrabold tracking-[-.01em] max-[360px]:text-[13px]">
        Niro Сторис
        <small className="block truncate text-[11px] font-medium tracking-[.02em] text-muted max-[440px]:hidden">1080 × 1920 · Instagram Stories</small>
      </div>
      <div className="flex flex-none gap-0.5">
        <HBtn label="Отменить" title="Отменить (Ctrl+Z)" onClick={undo} disabled={!history.canUndo()} d={['M9 14 4 9l5-5', 'M4 9h10.5a5.5 5.5 0 0 1 0 11H11']} />
        <HBtn label="Повторить" title="Повторить (Ctrl+Shift+Z)" onClick={redo} disabled={!history.canRedo()} d={['m15 14 5-5-5-5', 'M20 9H9.5a5.5 5.5 0 0 0 0 11H13']} />
      </div>
      <Btn kind="ghost-warn" aria-label="Очистить" onClick={clear} className="inline-flex flex-none items-center gap-1.5 px-2 py-[9px] text-[13.5px]">
        <svg aria-hidden viewBox="0 0 24 24" className="hidden size-[18px] fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round] max-[440px]:block">
          <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
        </svg>
        <span className={cx(!armed && 'max-[440px]:hidden')}>{armed ? 'Точно?' : 'Очистить'}</span>
      </Btn>
      <Btn kind="primary" onClick={exportStory} className="flex-none px-[13px] py-[9px] text-[13.5px] max-[360px]:px-[11px]">Сохранить</Btn>
    </header>
  );
}
