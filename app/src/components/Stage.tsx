// The canvas with the story, plus the floating eraser and zoom controls.
import { useEffect, useRef } from 'react';
import { attachCanvas, toggleHand, zoomReset, zoomStep } from '../engine/editor';
import { D, V } from '../engine/state';
import { emit } from '../engine/store';
import { cx } from './ui';

const icon = 'size-[18px] fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]';
const pill = 'glass absolute z-[2] flex gap-0.5 rounded-full border border-line p-[3px]';
const tool = 'flex h-[34px] min-w-[34px] items-center justify-center gap-1.5 rounded-full border-0 px-2 text-xs font-semibold';

export default function Stage() {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => attachCanvas(canvas.current!, stage.current!), []);

  return (
    <div ref={stage} className="relative grid min-h-0 place-items-center overflow-hidden bg-stage wide:row-[2/4]">
      <canvas ref={canvas} aria-label="Холст сторис" className="absolute inset-0 block size-full touch-none" />
      {D.on && (
        <div className={cx(pill, 'top-2.5 left-2.5')}>
          <button aria-pressed={D.erase} onClick={() => { D.erase = !D.erase; emit(); }}
            className={cx(tool, 'px-2.5 text-[12.5px]', D.erase ? 'bg-ink text-bg' : 'bg-transparent text-ink')}>
            <svg viewBox="0 0 24 24" className={icon}><path d="m7 21-4-4 11-11 7 7-8 8H7Z" /><path d="M10 21h11" /></svg>
            <span>Ластик</span>
          </button>
        </div>
      )}
      <div role="group" aria-label="Масштаб холста" className={cx(pill, 'right-2.5 bottom-2.5')}>
        <button aria-label="Отдалить" onClick={() => zoomStep(1/1.5)} className={cx(tool, 'bg-transparent text-ink')}>
          <svg viewBox="0 0 24 24" className={icon}><path d="M5 12h14" /></svg>
        </button>
        <button aria-label="Показать целиком" onClick={zoomReset} className={cx(tool, 'min-w-[52px] bg-transparent tabular-nums text-ink')}>
          {Math.round(V.z*100)}%
        </button>
        <button aria-label="Приблизить" onClick={() => zoomStep(1.5)} className={cx(tool, 'bg-transparent text-ink')}>
          <svg viewBox="0 0 24 24" className={icon}><path d="M5 12h14M12 5v14" /></svg>
        </button>
        {V.z > 1.001 && (
          <button aria-label="Двигать холст" aria-pressed={V.hand} onClick={toggleHand}
            className={cx(tool, V.hand ? 'bg-ink text-bg' : 'bg-transparent text-ink')}>
            <svg viewBox="0 0 24 24" className={icon}><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" /></svg>
          </button>
        )}
      </div>
    </div>
  );
}
