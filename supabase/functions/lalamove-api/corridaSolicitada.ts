/**
 * Corrida pedida pelo Loggi (E284): cotar, comparar com o teto e chamar, ou devolver sem contratar.
 *
 * Quem impede a segunda chamada e o banco: `reservar` so devolve o pedido a um chamador. Se a chamada parar no meio, a
 * situacao fica `chamando` e uma pessoa confere no aplicativo; nada e refeito sozinho, porque cada corrida custa dinheiro.
 */

/** Motivos combinados com o Loggi (texto exato do contrato). */
export type MotivoDevolucao =
  | "acima_do_valor_maximo"
  | "endereco_nao_localizado"
  | "sem_veiculo_para_o_trecho"
  | "recusada_na_conferencia";

export interface ParadaPedida {
  ordem: number;
  papel: "coleta" | "entrega";
  local_nome: string;
  contato_nome?: string;
  contato_telefone?: string;
  latitude?: number;
  longitude?: number;
  logradouro: string;
  numero: string;
  complemento?: string;
  bairro: string;
  cidade: string;
  uf: string;
  cep: string;
}

export interface CorridaSolicitada {
  id: string;
  loggi_corrida_id: string;
  paradas: ParadaPedida[];
  veiculo: string | null;
  volumes: number | null;
  peso_kg: number | null;
  valor_maximo: number | null;
  retirar_a_partir_de: string | null;
}

const VEICULOS: Readonly<Record<string, string>> = {
  moto: "LALAGO",
  carro: "HATCHBACK",
  utilitario: "UV_FIORINO",
  van: "VAN",
  caminhao: "TRUCK330",
};

export function servicoDoVeiculo(veiculo: string | null): string | null {
  return veiculo !== null && Object.hasOwn(VEICULOS, veiculo) ? VEICULOS[veiculo] : null;
}

export function enderecoDaParada(p: ParadaPedida): string {
  const rua = [p.logradouro, p.numero, p.complemento].filter(Boolean).join(", ");
  return `${rua} - ${p.bairro}, ${p.cidade} - ${p.uf}, ${p.cep}`;
}

/** So digitos do contrato -> `+55...`. `null` quando nao da para montar um numero brasileiro. */
export function telefoneInternacional(telefone: string | undefined): string | null {
  const d = (telefone ?? "").replace(/\D/g, "").replace(/^0+/, "");
  if (/^55\d{10,11}$/.test(d)) return `+${d}`;
  return /^\d{10,11}$/.test(d) ? `+55${d}` : null;
}

export interface Resposta {
  status: number;
  // deno-lint-ignore no-explicit-any
  corpo: any;
}

export interface Dependencias {
  reservar(id: string): Promise<CorridaSolicitada | null>;
  /** Teto quando o Loggi nao manda `valor_maximo`. */
  tetoSemAprovacao(): Promise<number>;
  cotar(corpo: Record<string, unknown>): Promise<Resposta>;
  chamar(corpo: Record<string, unknown>): Promise<Resposta>;
  gravar(id: string, campos: Record<string, unknown>): Promise<void>;
  devolver(corrida: CorridaSolicitada, motivo: MotivoDevolucao): Promise<void>;
}

export type Resultado =
  | { situacao: "chamada"; preco: number; lalamoveId: string }
  | { situacao: "devolvida"; motivo: MotivoDevolucao; preco?: number }
  | { situacao: "conferir"; motivo: string }
  | { situacao: "chamando"; motivo: string }
  | { situacao: "indisponivel" };

const agora = () => new Date().toISOString();
const ENDERECO = /OUT_OF_SERVICE_AREA|INVALID_LOCATION|INVALID_ADDRESS|ADDRESS_NOT_FOUND|REVERSE_GEOCODING/i;
const VEICULO = /INVALID_SERVICE_TYPE|SERVICE_TYPE|EXCEEDS|MAX_STOP|INVALID_MARKET/i;
const textoDoErro = (corpo: unknown) => {
  const e = (corpo as { error?: unknown } | null)?.error;
  return typeof e === "string" ? e : JSON.stringify(e ?? corpo ?? "");
};

export async function chamarCorridaSolicitada(id: string, dep: Dependencias): Promise<Resultado> {
  const corrida = await dep.reservar(id);
  if (!corrida) return { situacao: "indisponivel" };

  const conferir = async (motivo: string): Promise<Resultado> => {
    await dep.gravar(id, { situacao: "conferir", motivo, situacao_em: agora() });
    return { situacao: "conferir", motivo };
  };
  const devolver = async (motivo: MotivoDevolucao, preco?: number): Promise<Resultado> => {
    await dep.gravar(id, { situacao: "devolvida", motivo, situacao_em: agora(), ...(preco !== undefined && { preco }) });
    await dep.devolver(corrida, motivo);
    return { situacao: "devolvida", motivo, ...(preco !== undefined && { preco }) };
  };

  const servico = servicoDoVeiculo(corrida.veiculo);
  if (!servico) return await conferir("sem_veiculo");
  const paradas = [...corrida.paradas].sort((a, b) => a.ordem - b.ordem);
  const contatos = paradas.map((p) => ({ nome: p.contato_nome?.trim() ?? "", telefone: telefoneInternacional(p.contato_telefone) }));
  if (contatos.some((c) => !c.nome || !c.telefone)) return await conferir("sem_contato");

  // Ate aqui nada saiu daqui. A cotacao nao custa: se falhar, uma pessoa tenta de novo.
  let cotacao: Resposta;
  try {
    cotacao = await dep.cotar({
      serviceType: servico,
      language: "pt_BR",
      stops: paradas.map((p) => ({
        address: enderecoDaParada(p),
        ...(p.latitude !== undefined && p.longitude !== undefined &&
          { coordinates: { lat: String(p.latitude), lng: String(p.longitude) } }),
      })),
      ...(corrida.retirar_a_partir_de && Date.parse(corrida.retirar_a_partir_de) > Date.now() && { scheduleAt: corrida.retirar_a_partir_de }),
    });
  } catch {
    return await conferir("cotacao_sem_resposta");
  }
  const dados = cotacao.corpo?.data?.data ?? cotacao.corpo?.data;
  if (cotacao.status >= 400 || cotacao.corpo?.error || !dados?.quotationId) {
    if (cotacao.status >= 500) return await conferir("lalamove_indisponivel");
    const texto = textoDoErro(cotacao.corpo);
    if (ENDERECO.test(texto)) return await devolver("endereco_nao_localizado");
    if (VEICULO.test(texto)) return await devolver("sem_veiculo_para_o_trecho");
    return await conferir("cotacao_recusada");
  }
  const preco = Number(dados.priceBreakdown?.total);
  // deno-lint-ignore no-explicit-any
  const stopIds: string[] = ((dados.stops ?? []) as any[]).map((s) => s?.stopId).filter(Boolean);
  if (!Number.isFinite(preco) || stopIds.length !== paradas.length) return await conferir("cotacao_incompleta");

  const teto = corrida.valor_maximo ?? await dep.tetoSemAprovacao();
  if (preco > Number(teto)) return await devolver("acima_do_valor_maximo", preco);

  let pedido: Resposta;
  try {
    pedido = await dep.chamar({
      quotationId: dados.quotationId,
      sender: { stopId: stopIds[0], name: contatos[0].nome, phone: contatos[0].telefone },
      recipients: paradas.slice(1).map((_, i) => ({ stopId: stopIds[i + 1], name: contatos[i + 1].nome, phone: contatos[i + 1].telefone })),
      serviceType: servico,
      ...(corrida.retirar_a_partir_de && Date.parse(corrida.retirar_a_partir_de) > Date.now() && { scheduleAt: corrida.retirar_a_partir_de }),
      metadata: { corridaSolicitadaId: corrida.id, internalOrderId: corrida.loggi_corrida_id },
    });
  } catch {
    // Pode ter sido contratada. Fica `chamando` ate alguem conferir no aplicativo.
    await dep.gravar(id, { motivo: "sem_resposta_da_chamada", preco });
    return { situacao: "chamando", motivo: "sem_resposta_da_chamada" };
  }
  const feito = pedido.corpo?.data?.data ?? pedido.corpo?.data;
  const lalamoveId = feito?.orderId ?? (pedido.corpo?.code === "ORDER_NOT_PERSISTED" ? pedido.corpo?.orderId : undefined);
  if (lalamoveId) {
    await dep.gravar(id, { situacao: "chamada", motivo: null, preco, lalamove_id: String(lalamoveId), situacao_em: agora() });
    return { situacao: "chamada", preco, lalamoveId: String(lalamoveId) };
  }
  // Integracao desligada (nenhuma tentativa) e 4xx sao recusa clara, sem contratar. Qualquer outra resposta deixa duvida.
  if (pedido.corpo?.attempts === 0) return await conferir("lalamove_indisponivel");
  if (pedido.status >= 400 && pedido.status < 500) return await conferir("chamada_recusada");
  await dep.gravar(id, { motivo: "sem_resposta_da_chamada", preco });
  return { situacao: "chamando", motivo: "sem_resposta_da_chamada" };
}
