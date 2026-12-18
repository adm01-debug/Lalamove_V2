/**
 * Item 625: espelho em TS dos tokens --motion-* de src/index.css.
 * Use estes valores em transicoes framer-motion para nao espalhar duracoes
 * escritas a mao pelos componentes.
 */
export const MOTION_FAST = 0.12;
export const MOTION_BASE = 0.2;
export const MOTION_SLOW = 0.32;
export const MOTION_EASE: [number, number, number, number] = [0.2, 0, 0, 1];
