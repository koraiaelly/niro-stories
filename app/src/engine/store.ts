// A tiny external store: the editor mutates its state in place (fast for a canvas app),
// then calls emit() so React re-renders the panels that read from it.
import { useSyncExternalStore } from 'react';

let version = 0;
const subs = new Set<() => void>();

export function emit() {
  version++;
  for (const f of subs) f();
}

function subscribe(f: () => void) {
  subs.add(f);
  return () => subs.delete(f);
}

/** Re-render the calling component whenever the editor state changes. */
export function useEditor() {
  return useSyncExternalStore(subscribe, () => version);
}

/* ---------- toast ---------- */
export const toastState = { msg: '', shown: false };
let toastTimer: ReturnType<typeof setTimeout> | undefined;

export function toast(msg: string, ms = 3200) {
  toastState.msg = msg;
  toastState.shown = true;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastState.shown = false; emit(); }, ms);
  emit();
}
