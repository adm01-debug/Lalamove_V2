import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';

import {
  PREVIEW_HOSTS_EXATOS,
  PREVIEW_HOSTS_PREFIXOS,
  PREVIEW_HOSTS_SUFIXOS,
  isPreviewHost,
} from '@/lib/previewHosts';

const RAIZ = process.cwd();
const ler = (relativo: string) => readFileSync(path.join(RAIZ, relativo), 'utf8');

describe('isPreviewHost', () => {
  test('reconhece localhost e 127.0.0.1', () => {
    expect(isPreviewHost('localhost')).toBe(true);
    expect(isPreviewHost('127.0.0.1')).toBe(true);
  });

  test('reconhece host exato de preview sem distinguir maiuscula', () => {
    expect(isPreviewHost('lovableproject.com')).toBe(true);
    expect(isPreviewHost('BETA.LOVABLE.DEV')).toBe(true);
  });

  test('reconhece sufixo de preview', () => {
    expect(isPreviewHost('algo.lovableproject.com')).toBe(true);
    expect(isPreviewHost('algo.beta.lovable.dev')).toBe(true);
  });

  test('reconhece prefixo de preview', () => {
    expect(isPreviewHost('preview--abc.lovable.dev')).toBe(true);
    expect(isPreviewHost('id-preview--abc.lovableproject.com')).toBe(true);
  });

  test('nao trata producao como preview', () => {
    expect(isPreviewHost('lalamove-guardian.vercel.app')).toBe(false);
    expect(isPreviewHost('app.lalamove.com')).toBe(false);
    // Parecido mas nao e o dominio: nao pode casar por substring solta.
    expect(isPreviewHost('naolovableproject.com')).toBe(false);
    expect(isPreviewHost('lovable.dev.fake.com.br')).toBe(false);
  });
});

describe('lista de hosts tem uma fonte unica (etapa 105)', () => {
  test('sw.js recebe as listas por placeholder e nao tem copia literal', () => {
    const sw = ler('public/sw.js');
    for (const placeholder of [
      '__BUILD_ID__',
      '__PREVIEW_HOSTS_EXATOS__',
      '__PREVIEW_HOSTS_SUFIXOS__',
      '__PREVIEW_HOSTS_PREFIXOS__',
    ]) {
      expect(sw.includes(placeholder)).toBe(true);
    }

    for (const host of [...PREVIEW_HOSTS_EXATOS, ...PREVIEW_HOSTS_SUFIXOS]) {
      expect(sw.includes(host)).toBe(false);
    }
  });

  test('hook do service worker nao repete a lista de hosts', () => {
    const hook = ler('src/hooks/useServiceWorker.ts');
    for (const host of [...PREVIEW_HOSTS_EXATOS, ...PREVIEW_HOSTS_SUFIXOS, ...PREVIEW_HOSTS_PREFIXOS]) {
      expect(hook.includes(host)).toBe(false);
    }
    expect(hook.includes('@/lib/previewHosts')).toBe(true);
  });

  test('vite.config injeta as mesmas listas no worker do build', () => {
    const config = ler('vite.config.ts');
    expect(config.includes('./src/lib/previewHosts')).toBe(true);
    expect(config.includes('serviceWorkerBuildPlugin')).toBe(true);
    expect(config.includes('serviceWorkerPlugin')).toBe(true);
  });
});
