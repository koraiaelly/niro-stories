// Niro Сторис: a one-screen phone editor for Instagram stories (1080 × 1920).
import { useEffect, useRef } from 'react';
import { useEditor, toastState } from './engine/store';
import { UI } from './engine/state';
import { addPhotos, openTab, pickers, setSlotImage } from './engine/editor';
import { auth, checkSession, closeExport, exp, saveExport, setBgPhoto, uploadStickers } from './engine/library';
import { toast } from './engine/store';
import type { Tab } from './engine/types';
import Gate from './components/Gate';
import Header from './components/Header';
import Stage from './components/Stage';
import ContextBar from './components/ContextBar';
import LayoutPane from './components/LayoutPane';
import StickersPane from './components/StickersPane';
import TextPane from './components/TextPane';
import SlotsPane from './components/SlotsPane';
import DrawPane from './components/DrawPane';
import BgPane from './components/BgPane';
import { Btn } from './components/ui';

const TABS: [Tab, string][] = [['layout', 'Макет'], ['stickers', 'Стикеры'], ['text', 'Текст'], ['draw', 'Рисунок'], ['bg', 'Фон']];
const PANES: [Tab, () => React.ReactNode][] = [['layout', LayoutPane], ['stickers', StickersPane], ['text', TextPane], ['slots', SlotsPane], ['draw', DrawPane], ['bg', BgPane]];
const photoError = () => toast('Не удалось открыть это фото. Попробуйте другой файл (JPG, PNG или HEIC, сохранённый как JPG).');

/** Hidden file inputs; the editor opens them through `pickers`. */
function FilePickers() {
  const photos = useRef<HTMLInputElement>(null), slot = useRef<HTMLInputElement>(null), bg = useRef<HTMLInputElement>(null), sticker = useRef<HTMLInputElement>(null);
  const slotTarget = useRef(0);
  useEffect(() => {
    const open = (r: React.RefObject<HTMLInputElement | null>) => { if (r.current){ r.current.value = ''; r.current.click(); } };
    pickers.photos = () => open(photos);
    pickers.slot = (i) => { slotTarget.current = i; open(slot); };
    pickers.bg = () => open(bg);
    pickers.sticker = () => open(sticker);
  }, []);
  const files = (e: React.ChangeEvent<HTMLInputElement>) => [...(e.target.files || [])];
  return <>
    <input type="file" ref={photos} accept="image/*" multiple hidden onChange={e => addPhotos(files(e), photoError)} />
    <input type="file" ref={slot} accept="image/*" hidden onChange={e => { const f = files(e)[0]; if (f) setSlotImage(slotTarget.current, f, photoError); }} />
    <input type="file" ref={bg} accept="image/*" hidden onChange={e => { const f = files(e)[0]; if (f) setBgPhoto(f); }} />
    <input type="file" ref={sticker} accept="image/png,image/webp,image/svg+xml,image/jpeg,image/gif" multiple hidden onChange={e => uploadStickers(files(e))} />
  </>;
}

function ExportSheet() {
  if (!exp.open) return null;
  return (
    <div className="safe-sheet fixed inset-0 z-20 flex flex-col items-center justify-center gap-3.5 bg-black/86">
      <img src={exp.url} alt="Готовая сторис" className="max-h-[64vh] max-w-full rounded-xl shadow-[0_10px_40px_rgba(0,0,0,.5)] [-webkit-touch-callout:default]" />
      <p className="m-0 max-w-[34ch] text-center text-[13px] leading-[1.45] font-medium text-[#e9efeb]">Нажмите «Сохранить» и выберите «Сохранить изображение», или удерживайте картинку.</p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Btn kind="primary" onClick={saveExport}>Сохранить</Btn>
        <Btn onClick={closeExport}>Закрыть</Btn>
      </div>
    </div>
  );
}

export default function App() {
  useEditor();
  useEffect(() => { checkSession(); }, []);
  const inApp = auth.view === 'app';
  return <>
    {auth.view === 'gate' && <Gate />}
    {/* the editor stays mounted while the sign-in screen shows, so an expired session never loses work */}
    <div hidden={!inApp} className="grid h-full grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto_auto] *:min-w-0 wide:grid-cols-[minmax(0,1fr)_380px] wide:grid-rows-[auto_auto_minmax(0,1fr)]">
      <Header />
      <Stage />
      <ContextBar />
      <div className="grid h-[max(190px,calc(40vh-52px))] grid-rows-[auto_minmax(0,1fr)] bg-surface *:min-w-0 wide:col-start-2 wide:row-start-3 wide:h-auto wide:min-h-0 wide:border-l wide:border-line">
        <div role="tablist" className="gut flex border-b border-line">
          {TABS.map(([t, label]) => (
            <button key={t} role="tab" aria-selected={UI.tab === t} onClick={() => openTab(t)}
              className="relative min-w-0 flex-1 border-0 bg-transparent px-px pt-[11px] pb-2.5 text-[11.5px] font-bold tracking-[.02em] text-muted aria-selected:text-ink aria-selected:after:absolute aria-selected:after:right-[28%] aria-selected:after:-bottom-px aria-selected:after:left-[28%] aria-selected:after:h-[3px] aria-selected:after:rounded-[3px] aria-selected:after:bg-accent aria-selected:after:content-['']">
              {label}
            </button>
          ))}
        </div>
        {PANES.map(([t, Pane]) => (
          <section key={t} hidden={UI.tab !== t} className="gut flex flex-col gap-3 overflow-y-auto pt-3 pb-4 *:min-w-0 *:flex-shrink-0">
            <Pane />
          </section>
        ))}
      </div>
    </div>
    <FilePickers />
    <ExportSheet />
    {toastState.shown && (
      <div className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+24px)] left-1/2 z-30 max-w-[min(92vw,420px)] -translate-x-1/2 rounded-xl border border-line bg-ink px-4 py-2.5 text-center text-[13px] font-semibold text-bg shadow-[0_6px_24px_rgba(0,0,0,.25)]">
        {toastState.msg}
      </div>
    )}
  </>;
}
