import type { Edition } from '../data/types';
declare const __EDITION__: string;
/** Set at build time: `vite build` = full (18+), `vite build --mode family` = no tobacco. */
export const EDITION: Edition = (typeof __EDITION__ === 'string' ? __EDITION__ : 'full') as Edition;
export const isFull = EDITION === 'full';
