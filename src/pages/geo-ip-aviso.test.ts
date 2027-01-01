import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * A-058 / etapa 143: `is_ip_whitelisted` e `is_country_blocked` existem no banco
 * mas nenhum caminho de request as consulta. Enquanto a aplicacao na borda (WAF)
 * nao existir, as telas nao podem afirmar que o acesso esta restrito.
 */
const read = (rel: string) => readFileSync(resolve(process.cwd(), rel), 'utf8');

describe('telas de IP/geobloqueio nao prometem protecao inexistente', () => {
  it('GeoBlockingPage diz o alcance real (criar e avaliar entregas)', () => {
    const src = read('src/pages/GeoBlockingPage.tsx');
    expect(src).toContain('Esta lista vale em parte do sistema');
    expect(src).toContain('criar e ao avaliar entregas');
  });

  it('GeoBlockingPage nao afirma mais que nenhum ponto consulta a lista', () => {
    // E007/E426: lalamove-api e evaluate-driver consultam networkGuard, entao o
    // aviso antigo ("nenhum ponto do sistema consulta") passou a ser falso.
    const src = read('src/pages/GeoBlockingPage.tsx');
    expect(src).not.toContain('Lista ainda não é aplicada no acesso');
    expect(src).not.toContain('hoje nenhum');
  });

  it('GeoBlockingPage nao afirma bloqueio automatico global', () => {
    const src = read('src/pages/GeoBlockingPage.tsx');
    expect(src).not.toContain('são automaticamente bloqueados');
    expect(src).not.toContain('aplicada globalmente a todos os usuários');
    expect(src).not.toContain('Apenas usuários de países na whitelist podem acessar o sistema');
  });

  it('IPWhitelistPage nao afirma que os IPs listados tem acesso permitido', () => {
    const src = read('src/pages/IPWhitelistPage.tsx');
    expect(src).not.toContain('IPs listados aqui têm acesso permitido ao sistema');
    expect(src).toContain('aplicada ao criar e ao avaliar entregas');
  });

  it('as telas continuam cadastrando (a lista nao foi removida)', () => {
    // Etapa 173: as consultas sairam da pagina para src/services/geoBlocks.ts.
    expect(read('src/pages/GeoBlockingPage.tsx')).toContain('listGeoWhitelist');
    expect(read('src/services/geoBlocks.ts')).toContain('geo_blocks');
    // Etapa 173: as consultas sairam da pagina para src/services/ipWhitelist.ts.
    expect(read('src/pages/IPWhitelistPage.tsx')).toContain('listIpWhitelist');
    expect(read('src/services/ipWhitelist.ts')).toContain("from('ip_whitelist')");
  });
});
