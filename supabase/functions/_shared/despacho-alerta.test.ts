// Item 846 da auditoria de 14/12: bloqueio, aprovacao, endereco e cancelamento
// gravavam em `alerts` e paravam ali. O despacho precisa sair quando ha canal
// ativo e NAO pode furar a configuracao do operador quando nao ha.
import { assertEquals, assertStringIncludes } from 'jsr:@std/assert@1';
import { despacharAlerta, tipoTemCanalAtivo } from './despacho-alerta.ts';

type LinhaConfig = Record<string, unknown>;

function clienteFake(opts: {
  configs?: LinhaConfig[] | null;
  erroConfig?: { message: string } | null;
  erroInvoke?: { message: string } | null;
}) {
  const chamadas: Array<{ alvo: string; body: unknown }> = [];
  const supabase = {
    from(tabela: string) {
      assertEquals(tabela, 'alert_configurations');
      const filtros: Record<string, unknown> = {};
      const consulta = {
        select: () => consulta,
        eq: (campo: string, valor: unknown) => {
          filtros[campo] = valor;
          return consulta;
        },
        then: (resolve: (v: unknown) => unknown) =>
          Promise.resolve(
            opts.erroConfig
              ? { data: null, error: opts.erroConfig }
              : { data: opts.configs ?? [], error: null },
          ).then(resolve),
      };
      return consulta;
    },
    functions: {
      invoke(alvo: string, init: { body: unknown }) {
        chamadas.push({ alvo, body: init.body });
        return Promise.resolve(
          opts.erroInvoke ? { data: null, error: opts.erroInvoke } : { data: { success: true }, error: null },
        );
      },
    },
  };
  return { supabase, chamadas };
}

const alerta = {
  id: 'alerta-1',
  type: 'DRIVER_BLOCKED',
  severity: 'CRITICAL',
  title: 'Motorista Bloqueado',
  message: 'Motorista X foi bloqueado.',
  driver_id: 'mot-1',
  order_id: 'ped-1',
};

Deno.test('sem configuracao ativa o alerta fica so no painel', async () => {
  const { supabase, chamadas } = clienteFake({ configs: [] });
  assertEquals(await tipoTemCanalAtivo(supabase, 'DRIVER_BLOCKED'), false);

  const r = await despacharAlerta(supabase, alerta);
  assertEquals(r.despachado, false);
  assertStringIncludes(r.motivo ?? '', 'sem canal ativo');
  assertEquals(chamadas.length, 0, 'nao podia chamar send-notification');
});

Deno.test('configuracao ativa mas todos os canais desligados tambem nao despacha', async () => {
  const { supabase, chamadas } = clienteFake({
    configs: [{ is_enabled: true, notify_whatsapp: false, notify_email: false }],
  });
  const r = await despacharAlerta(supabase, alerta);
  assertEquals(r.despachado, false);
  assertEquals(chamadas.length, 0);
});

Deno.test('com WhatsApp ligado despacha para send-notification', async () => {
  const { supabase, chamadas } = clienteFake({
    configs: [{ is_enabled: true, notify_whatsapp: true }],
  });
  const r = await despacharAlerta(supabase, alerta);
  assertEquals(r.despachado, true);
  assertEquals(chamadas.length, 1);
  assertEquals(chamadas[0].alvo, 'send-notification');
  const corpo = chamadas[0].body as Record<string, unknown>;
  assertEquals(corpo.alert_id, 'alerta-1');
  assertEquals(corpo.type, 'DRIVER_BLOCKED');
  assertEquals(corpo.severity, 'CRITICAL');
  assertEquals(corpo.order_id, 'ped-1');
  assertStringIncludes(String(corpo.dedup_key), 'DRIVER_BLOCKED');
});

Deno.test('falha ao ler a configuracao nao dispara aviso em massa', async () => {
  const { supabase, chamadas } = clienteFake({ erroConfig: { message: 'DB fora' } });
  const r = await despacharAlerta(supabase, alerta);
  assertEquals(r.despachado, false);
  assertEquals(chamadas.length, 0);
});

Deno.test('erro do send-notification vira motivo, nao excecao', async () => {
  const { supabase } = clienteFake({
    configs: [{ is_enabled: true, notify_whatsapp: true }],
    erroInvoke: { message: 'edge fora' },
  });
  const r = await despacharAlerta(supabase, alerta);
  assertEquals(r.despachado, false);
  assertStringIncludes(r.motivo ?? '', 'edge fora');
});
