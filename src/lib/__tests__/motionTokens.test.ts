import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MOTION_BASE, MOTION_EASE, MOTION_FAST, MOTION_SLOW } from '@/lib/motion';

const css = readFileSync(resolve(__dirname, '../../index.css'), 'utf8');

describe('tokens de movimento (item 625)', () => {
  it('declara os tokens --motion-* no CSS global', () => {
    expect(css).toContain('--motion-fast: 120ms;');
    expect(css).toContain('--motion-base: 200ms;');
    expect(css).toContain('--motion-slow: 320ms;');
    expect(css).toContain('--motion-ease: cubic-bezier(.2, 0, 0, 1);');
  });

  it('mantem o espelho TypeScript alinhado ao CSS', () => {
    expect(MOTION_FAST * 1000).toBe(120);
    expect(MOTION_BASE * 1000).toBe(200);
    expect(MOTION_SLOW * 1000).toBe(320);
    expect(MOTION_EASE).toEqual([0.2, 0, 0, 1]);
  });
});
