import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('sonda', () => {
  const css = readFileSync(join(process.cwd(), 'src/index.css'), 'utf8');
  const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8');
  it('dominio', () => {
    const media = css.match(/@media[^{]*\(\s*(min|max)-width[^{]*\)\s*\{/g)?.slice(0, 40);
    console.log('PROBE media', JSON.stringify(media));
    console.log('PROBE tailwind-version', (readFileSync(join(process.cwd(), 'package.json'), 'utf8').match(/"tailwindcss":\s*"[^"]+"/) || [])[0]);
    const zoom = css.match(/[^;{}]*zoom[^;{}]*/g);
    console.log('PROBE zoom-css', JSON.stringify(zoom));
    const cfg = readFileSync(join(process.cwd(), 'tailwind.config.ts'), 'utf8').match(/screens[\s\S]{0,400}/);
    console.log('PROBE screens', JSON.stringify(cfg));
    expect(1).toBe(1);
  });
});
