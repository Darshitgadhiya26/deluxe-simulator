import type { Lang, Text2 } from '../data/types';
import HI from '../data/hi.json';

const T = HI as Record<string, string>;
/** Text in the chosen language. Hindi falls back to the shared table, then to English. */
export const tr = (x: Text2, l: Lang) => (l === 'hi' ? x.hi ?? T[x.gu] ?? x.en : x[l]);
