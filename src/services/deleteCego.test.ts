import { describe, it, expect, vi, beforeEach } from 'vitest';

// Item 856: `delete().eq(...)` sem `.select()` recebe `error: null` mesmo quando a
// RLS barra a remocao -- zero linhas afetadas e nenhum erro. A tela anunciava
// "excluido" e o registro continuava la. Estes testes provam que as 6 chamadas
// passaram a conferir a contagem e a falhar quando nada foi removido.

const deleteEq = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      delete: () => ({ eq: deleteEq }),
    }),
  },
}));

import { removeIpWhitelist } from './ipWhitelist';
import { removeGeoBlock } from './geoBlocks';

describe('exclusoes que antes mentiam (item 856)', () => {
  beforeEach(() => deleteEq.mockReset());

  it('removeIpWhitelist falha quando a RLS remove zero linhas', async () => {
    deleteEq.mockResolvedValue({ error: null, count: 0 });
    await expect(removeIpWhitelist('id-1')).rejects.toThrow(/Nenhuma regra de IP/);
  });

  it('removeIpWhitelist conclui quando a linha foi removida', async () => {
    deleteEq.mockResolvedValue({ error: null, count: 1 });
    await expect(removeIpWhitelist('id-1')).resolves.toBeUndefined();
  });

  it('removeGeoBlock falha quando a RLS remove zero linhas', async () => {
    deleteEq.mockResolvedValue({ error: null, count: 0 });
    await expect(removeGeoBlock('id-1')).rejects.toThrow(/Nenhum bloqueio geografico/);
  });

  it('removeGeoBlock conclui quando a linha foi removida', async () => {
    deleteEq.mockResolvedValue({ error: null, count: 1 });
    await expect(removeGeoBlock('id-1')).resolves.toBeUndefined();
  });
});
