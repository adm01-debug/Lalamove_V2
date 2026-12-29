/**
 * Publicacao do status da corrida no barramento do ecossistema (LA-06 / RB-090).
 *
 * Ate aqui o Lalamove publicava `eventos_publicar` (migration 20261220013000)
 * sem chamar nenhuma vez: a fila `outbox` existia e ficava vazia. Este modulo
 * e o PRODUTOR do primeiro tipo: `corrida.status` (evento #19 do manual,
 * "Lalamove V2 -> Loggi Flow V2 e Promo Champions V2.1"), para o Loggi saber
 * do resultado da corrida sem consultar a gente por polling.
 *
 * Duas regras que o motivo da publicacao respeita:
 *
 * 1. SEM DESTINO NAO SE PUBLICA. `eventos_publicar` grava em
 *    `evento_publicacao_falha` e devolve null quando nenhum destino ativo assina
 *    o tipo; um POST repetido so empurraria essa tabela. Por isso a primeira
 *    coisa aqui e ler `evento_destinos`: sem assinante, devolve
 *    `sem_destino` e nem chama a RPC (quando o Loggi assinar, a publicacao
 *    passa a valer sozinha, sem deploy).
 * 2. UMA VEZ POR ESTADO. A chave de negocio e `lalamove:corrida:<id>:<status>`;
 *    a mesma corrida em COMPLETED reenviado pelo webhook (a Lalamove manda o
 *    evento mais de uma vez) colapsa no evento ja publicado.
 *
 * Falha daqui nunca derruba o webhook: quem chama trata `erro` e segue, porque
 * perder a entrega e pior que perder um aviso de status.
 */

/** Tipos que este sistema publica hoje. `evento_destinos.tipos` decide quem os recebe. */
export const TIPOS_PUBLICADOS = ['corrida.status'] as const;

/** O que o Loggi precisa alem do estado. So entra o que existe. */
export interface ComplementoCorrida {
  /** Ids que o Loggi mandou no pedido da corrida, devolvidos iguais. */
  ids: Record<string, string>;
  /** Valor cobrado: vai so em COMPLETED. */
  custo?: number;
  motorista_primeiro_nome?: string;
  veiculo_placa?: string;
}

const COM_MOTORISTA = new Set(['ON_GOING', 'PICKED_UP', 'COMPLETED']);

export interface CorridaStatusEnvelope {
  /** `lalamove_orders.id`. */
  corrida_id: string;
  lalamove_id: string | null;
  status: string;
  status_anterior: string | null;
  motorista_id: string | null;
  motivo: string | null;
  /**
   * Pedido do pedido que originou a corrida. Null ate existir campo de vinculo em
   * `lalamove_orders`; sem ele o Loggi casa pelo `corrida_id`, que e o id que a
   * malha leva em `ids`.
   */
  pedido_origem_id: string | null;
  atualizado_em: string;
  complemento?: ComplementoCorrida;
}

export interface ResultadoPublicacao {
  publicados: number;
  falhas: number;
  sem_destino: number;
  /** Só a primeira mensagem: o chamador so quer saber que algo falhou. */
  erro?: string;
}

const vazio = (): ResultadoPublicacao => ({ publicados: 0, falhas: 0, sem_destino: 0 });

// Tipado pelo formato, nao pela classe: o webhook e a api carregam versoes
// diferentes de @supabase/supabase-js (esm.sh x npm) e o generico nao casa.
type Chamador = (nome: string, args: Record<string, unknown>) => PromiseLike<{ error: { message: string } | null }>;
type Cliente = { from: (tabela: string) => any; rpc: Chamador };

/** Chave de negocio do evento (formato livre por tipo; ver `chaveNegocio.ts` do kit). */
export function chaveCorridaStatus(corridaId: string, status: string): string {
  return `lalamove:corrida:${corridaId}:${status}`;
}

/**
 * Publica UM evento de status. `sem_destino` nao e erro: e o estado normal
 * enquanto nenhum sistema assina `corrida.status`, e o chamador nao deve
 * registrar falha por isso.
 */
export async function publicarCorridaStatus(
  supabase: Cliente,
  env: CorridaStatusEnvelope,
): Promise<'publicado' | 'sem_destino' | 'erro'> {
  const { data: destinos, error: erroDestino } = await supabase
    .from('evento_destinos')
    .select('nome')
    .eq('ativo', true)
    .or('tipos.cs.{corrida.status},tipos.cs.{*}')
    .limit(1);
  if (erroDestino) throw new Error(`destino: ${erroDestino.message}`);
  if (!destinos || destinos.length === 0) return 'sem_destino';

  const { error } = await supabase.rpc('eventos_publicar', {
    p_tipo: 'corrida.status',
    p_origem: 'lalamove',
    p_dados: {
      corrida_id: env.corrida_id,
      lalamove_id: env.lalamove_id,
      status: env.status,
      status_anterior: env.status_anterior,
      motorista_id: env.motorista_id,
      motivo: env.motivo,
      pedido_origem_id: env.pedido_origem_id,
      atualizado_em: env.atualizado_em,
      ...(env.status === 'COMPLETED' && env.complemento?.custo !== undefined && { custo: env.complemento.custo }),
      ...(COM_MOTORISTA.has(env.status) && env.complemento?.motorista_primeiro_nome &&
        { motorista_primeiro_nome: env.complemento.motorista_primeiro_nome }),
      ...(COM_MOTORISTA.has(env.status) && env.complemento?.veiculo_placa && { veiculo_placa: env.complemento.veiculo_placa }),
    },
    p_ids: {
      ...env.complemento?.ids,
      lalamove_corrida_id: env.corrida_id,
      ...(env.lalamove_id ? { lalamove_order_id: env.lalamove_id } : {}),
      ...(env.pedido_origem_id ? { pedido_id: env.pedido_origem_id } : {}),
    },
    p_chave_unica: chaveCorridaStatus(env.corrida_id, env.status),
    p_versao: 1,
  });
  if (error) throw new Error(`eventos_publicar: ${error.message}`);
  return 'publicado';
}

/**
 * Publica cada estado de uma transicao — `PICKED_UP` quando a corrida termina
 * `COMPLETED` (pedido.despachado/pedido.entregue tem o mesmo par no manual).
 * Ajuda o Loggi a acompanhar a coleta sem ter perdido o evento do meio; chave
 * diferente por status mantem a idempotencia de cada um.
 */
export async function publicarTransicao(
  supabase: Cliente,
  env: Omit<CorridaStatusEnvelope, 'status' | 'status_anterior'> & {
    de: string | null;
    para: string;
  },
): Promise<ResultadoPublicacao> {
  const { de, para, ...base } = env;
  const resultado = vazio();
  const estados = para === 'COMPLETED' && de !== 'COMPLETED' ? ['PICKED_UP', para] : [para];

  for (const status of estados) {
    try {
      const r = await publicarCorridaStatus(supabase, { ...base, status, status_anterior: de });
      if (r === 'publicado') resultado.publicados += 1;
      else resultado.sem_destino += 1;
    } catch (error) {
      resultado.falhas += 1;
      resultado.erro ??= error instanceof Error ? error.message : String(error);
    }
  }
  return resultado;
}