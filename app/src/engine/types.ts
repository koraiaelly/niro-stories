// Shared types for the story editor. Units are story pixels (the story is 1080 × 1920).

export type Img = { src: CanvasImageSource & { width: number; height: number }; w: number; h: number; saved?: string };

export type Mask = { w: number; h: number; a: Uint8Array };

export type CutGfx = { key: string; ring: HTMLCanvasElement; subject: HTMLCanvasElement; pad: number; mw: number; ver: number };

/** Outline around a dog found on a photo ("✨ Обвести"). */
export type Cut = {
  src: Img['src'];
  m: Mask;
  mc: HTMLCanvasElement;
  mode: 'sticker' | 'line';
  keepBg: boolean;
  color: string;
  width: number;
  ver: number;
  gfx?: CutGfx;
};

export type TextStyle = 'plain' | 'outline' | 'pill' | 'capsule' | 'capsule-line' | 'capsule-ring' | 'wave' | 'wave-line';
export type Curve = 'line' | 'arc' | 'wave' | 'circle';
export type Frame = 'none' | 'white' | 'wave';

export type SlotDay = { mode: 'today' | 'tomorrow' | 'after' | 'date'; date?: string; times: string[]; note: string };

/** One layer on the story. A single loose shape keeps templates saved by the old app readable. */
export type Layer = {
  id: number;
  type: 'photo' | 'sticker' | 'text' | 'draw' | 'slots';
  x: number; y: number; w: number; h: number; rot: number;
  // photo
  slot?: number; r?: number; locked?: boolean; border?: boolean; frame?: Frame; bw?: number;
  iz?: number; ix?: number; iy?: number; below?: boolean; cut?: Cut | null;
  // sticker
  img?: HTMLImageElement | null; src?: string; ref?: string; flip?: boolean;
  // text
  text?: string; size?: number; weight?: number; style?: TextStyle; color?: string; tcolor?: string;
  sw?: number; pad?: number; align?: 'left' | 'center' | 'right'; waves?: number; curve?: Curve; bend?: number;
  shadow?: boolean; role?: string;
  // draw + slots
  k?: number; pts?: [number, number][];
  days?: SlotDay[]; title?: string; icon?: string;
};

export type Scene = {
  v: 1; bg: string; preset: string; count: number; free: boolean; gap: number; margin: number; radius: number;
  layers: Partial<Layer>[];
};

export type Template = { id: string; name: string; scene: Scene; created: number; updated: number };

export type Tab = 'layout' | 'stickers' | 'text' | 'draw' | 'bg' | 'slots';
