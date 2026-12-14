// Small building blocks shared by every panel.
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { extendTailwindMerge } from 'tailwind-merge';

// later classes win over earlier ones (so a component's defaults can be overridden), including the custom colour tokens
const merge = extendTailwindMerge({ extend: { theme: { color: ['bg', 'surface', 'ink', 'muted', 'line', 'accent', 'accent-ink', 'stage', 'chip', 'card', 'danger'] } } });
const cx = (...c: (string | false | null | undefined)[]) => merge(c.filter(Boolean).join(' '));
export { cx };

type BtnKind = 'default' | 'primary' | 'ghost' | 'warn' | 'ghost-warn';
const BTN: Record<BtnKind, string> = {
  default: 'bg-chip',
  primary: 'bg-accent text-accent-ink',
  ghost: 'bg-transparent text-muted font-semibold px-2.5',
  warn: 'bg-chip text-danger',
  'ghost-warn': 'bg-transparent text-danger font-semibold px-2.5',
};
export function Btn({ kind = 'default', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: BtnKind }) {
  return <button {...p} className={cx('rounded-full border-0 px-4 py-2.5 text-sm font-bold disabled:opacity-50', BTN[kind], className)} />;
}

export const Lbl = ({ children, id }: { children: ReactNode; id?: string }) =>
  <span id={id} className="text-[11px] font-bold uppercase tracking-[.08em] text-muted">{children}</span>;

export const Note = ({ children, className }: { children: ReactNode; className?: string }) =>
  <p className={cx('m-0 max-w-[60ch] text-xs leading-[1.45] text-muted', className)}>{children}</p>;

export const Head = ({ children }: { children: ReactNode }) =>
  <div className="flex items-center justify-between gap-2">{children}</div>;

/** Segmented control: one option on at a time. */
export function Seg<V extends string | number>({ options, value, onPick, wrap, className, small }: {
  options: { v: V; label: ReactNode; aria?: string }[]; value: V | undefined; onPick: (v: V) => void; wrap?: boolean; className?: string; small?: boolean;
}) {
  return (
    <div className={cx('flex gap-0.5 bg-chip p-[3px]', wrap ? 'flex-wrap rounded-[18px]' : 'rounded-full', className)}>
      {options.map(o => (
        <button key={String(o.v)} aria-label={o.aria} onClick={() => onPick(o.v)}
          className={cx('rounded-full border-0 py-[7px] text-[13px] font-bold', small ? 'px-4' : 'px-3.5', o.v === value ? 'bg-ink text-bg' : 'bg-transparent text-muted')}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Labelled range slider with its value on the right. */
export function Slider({ label, min, max, step = 1, value, onChange, format = String, hidden }: {
  label: ReactNode; min: number; max: number; step?: number; value: number; onChange: (v: number) => void; format?: (v: number) => string; hidden?: boolean;
}) {
  return (
    <label hidden={hidden} className="grid grid-cols-[96px_1fr_36px] items-center gap-2.5 text-[13px] font-semibold">
      {label}
      <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(+e.target.value)} />
      <output className="text-right text-xs tabular-nums text-muted">{format(value)}</output>
    </label>
  );
}

/** Row of colour dots plus a "any colour" picker. */
export function Swatches({ colors, value, onPick, children }: { colors: string[]; value?: string; onPick: (c: string) => void; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {children}
      {colors.map(c => (
        <button key={c} aria-label={'Цвет ' + c} onClick={() => onPick(c)} style={{ background: c }}
          className={cx('size-8 flex-none rounded-full border-2 border-line p-0', c === value && 'outline-3 outline-offset-2 outline-accent')} />
      ))}
      <label aria-label="Свой цвет" className="relative size-8 flex-none overflow-hidden rounded-full border-2 border-line bg-[conic-gradient(#ff5d7e,#ffcf3f,#3fd38f,#3fa9ff,#a97bff,#ff5d7e)]">
        <input type="color" onInput={e => onPick((e.target as HTMLInputElement).value)} className="absolute inset-0 size-full cursor-pointer opacity-0" />
      </label>
    </div>
  );
}

/* ---------- context bar pieces ---------- */
export function Chip({ on, danger, accent, group, open, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { on?: boolean; danger?: boolean; accent?: boolean; group?: boolean; open?: boolean }) {
  return (
    <button {...p} className={cx(
      'flex-none whitespace-nowrap rounded-full border px-[13px] py-[7px] text-[13px] font-semibold',
      on || accent ? 'border-ink bg-ink text-surface' : 'border-line bg-surface',
      danger && 'text-danger', open && 'border-ink', className)}>
      {p.children}
      {group && <span aria-hidden className={cx('ml-1.5 inline-block size-1.5 border-r-2 border-b-2 border-current',
        open ? 'translate-y-px rotate-[225deg] opacity-100' : '-translate-y-0.5 rotate-45 opacity-50')} />}
    </button>
  );
}
export function ChipSlider({ label, min, max, value, onChange }: { label: string; min: number; max: number; value: number; onChange: (v: number) => void }) {
  return (
    <label className="flex flex-none items-center gap-2 whitespace-nowrap rounded-full border border-line px-3 py-1 text-[12.5px] font-semibold">
      {label}
      <input type="range" min={min} max={max} step={1} value={value} onChange={e => onChange(+e.target.value)} className="!w-24" />
    </label>
  );
}
export function ChipSwatches({ colors, value, onPick }: { colors: string[]; value: string; onPick: (c: string) => void }) {
  return (
    <div className="flex flex-none items-center gap-1.5 rounded-full border border-line px-2 py-1">
      {colors.map(c => <button key={c} aria-label={'Цвет ' + c} onClick={() => onPick(c)} style={{ background: c }}
        className={cx('size-6 rounded-full border-2 border-line p-0', c === value && 'outline-2 outline-offset-2 outline-accent')} />)}
    </div>
  );
}
/** Small round "×" on thumbnails in delete mode. */
export const XBadge = ({ children = '×' }: { children?: ReactNode }) =>
  <span className="absolute -top-1.5 -right-1.5 z-[1] grid size-6 place-items-center rounded-full bg-danger text-sm leading-none font-extrabold text-white">{children}</span>;
