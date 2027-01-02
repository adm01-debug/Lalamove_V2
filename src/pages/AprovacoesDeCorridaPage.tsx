import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Clock, RefreshCw, CheckCircle2, XCircle } from 'lucide-react';
import { qk } from '@/lib/queryKeys';
import { AVISO_SEGUNDO_FATOR, ehFaltaDeSegundoFator } from '@/lib/writeGuard';
import {
  aprovarCorrida,
  definirTetoDaCorrida,
  descricaoDoMotivo,
  formatarReais,
  lerTetoDaCorrida,
  listarAprovacoesDeCorrida,
  recusarCorrida,
  type AprovacaoDeCorrida,
} from '@/services/corridaAprovacoes';

/**
 * E407 (DD-13): teto da corrida e fila de aprovacao por valor/regiao.
 *
 * - O teto vigente fica editavel aqui; cada mudanca guarda quem mudou, quando,
 *   de quanto para quanto.
 * - Corrida acima do teto ou fora da Grande SP nao sai para a Lalamove: fica
 *   pendente nesta fila ate a Coordenacao de Logistica aprovar ou recusar.
 */
export function AprovacoesDeCorridaPage() {
  const queryClient = useQueryClient();
  const [novoValor, setNovoValor] = useState('');
  const [motivo, setMotivo] = useState('');
  const [motivoRecusa, setMotivoRecusa] = useState<Record<string, string>>({});

  const aprovacoes = useQuery({
    queryKey: qk.corridaAprovacoes.all(),
    queryFn: listarAprovacoesDeCorrida,
    refetchInterval: 15000,
    refetchIntervalInBackground: false,
  });

  const teto = useQuery({
    queryKey: qk.corridaAprovacoes.teto(),
    queryFn: lerTetoDaCorrida,
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
  });

  const invalidar = () => {
    queryClient.invalidateQueries({ queryKey: qk.corridaAprovacoes.all() });
    queryClient.invalidateQueries({ queryKey: qk.corridaAprovacoes.teto() });
  };

  const tratarErro = (error: unknown, fallback: string) => {
    if (ehFaltaDeSegundoFator(error)) {
      toast.error(AVISO_SEGUNDO_FATOR);
      return;
    }
    toast.error(error instanceof Error && error.message ? error.message : fallback);
  };

  const salvarTeto = useMutation({
    mutationFn: async () => {
      const valor = Number(novoValor.replace(',', '.'));
      if (!Number.isFinite(valor) || valor <= 0) {
        throw new Error('Informe um valor maior que zero.');
      }
      return definirTetoDaCorrida(valor, motivo.trim() || undefined);
    },
    onSuccess: (valor) => {
      toast.success(`Teto da corrida atualizado para ${formatarReais(valor)}.`);
      setNovoValor('');
      setMotivo('');
      invalidar();
    },
    onError: (error) => tratarErro(error, 'Falha ao salvar o teto da corrida.'),
  });

  const aprovar = useMutation({
    mutationFn: (id: string) => aprovarCorrida(id),
    onSuccess: () => {
      toast.success('Corrida aprovada. O operador ja pode criar o pedido.');
      invalidar();
    },
    onError: (error) => tratarErro(error, 'Falha ao aprovar a corrida.'),
  });

  const recusar = useMutation({
    mutationFn: (id: string) => recusarCorrida(id, motivoRecusa[id]?.trim() || undefined),
    onSuccess: () => {
      toast.success('Corrida recusada. Nada foi cobrado na Lalamove.');
      invalidar();
    },
    onError: (error) => tratarErro(error, 'Falha ao recusar a corrida.'),
  });

  const lista = aprovacoes.data ?? [];
  const pendentes = lista.filter((a) => a.status === 'pendente');
  const decididas = lista.filter((a) => a.status !== 'pendente');

  const linha = (a: AprovacaoDeCorrida, decidir: boolean) => (
    <div key={a.id} className="flex flex-col gap-2 rounded-lg border p-3 md:flex-row md:items-center md:justify-between">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{formatarReais(a.valor_cotado)}</span>
          <Badge variant="outline">{descricaoDoMotivo(a.motivo)}</Badge>
          {a.status === 'aprovada' && <Badge>Aprovada</Badge>}
          {a.status === 'consumida' && <Badge variant="secondary">Pedido criado</Badge>}
          {a.status === 'recusada' && <Badge variant="destructive">Recusada</Badge>}
        </div>
        <p className="text-xs text-muted-foreground">
          Teto vigente: {formatarReais(a.teto_vigente)} · Solicitada em {new Date(a.solicitado_em).toLocaleString('pt-BR')}
          {a.motivo_recusa ? ` · Motivo da recusa: ${a.motivo_recusa}` : ''}
          {a.order_id ? ` · Pedido: ${a.order_id}` : ''}
        </p>
      </div>
      {decidir && (
        <div className="flex flex-wrap items-center gap-2">
          <Input
            className="w-48"
            placeholder="Motivo da recusa (opcional)"
            value={motivoRecusa[a.id] ?? ''}
            onChange={(e) => setMotivoRecusa((m) => ({ ...m, [a.id]: e.target.value }))}
          />
          <Button size="sm" onClick={() => aprovar.mutate(a.id)} disabled={aprovar.isPending || recusar.isPending}>
            <CheckCircle2 aria-hidden="true" className="mr-1 h-4 w-4" /> Aprovar
          </Button>
          <Button size="sm" variant="outline" onClick={() => recusar.mutate(a.id)} disabled={aprovar.isPending || recusar.isPending}>
            <XCircle aria-hidden="true" className="mr-1 h-4 w-4" /> Recusar
          </Button>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Teto da corrida sem aprovacao</CardTitle>
          <Button variant="ghost" size="sm" aria-label="Atualizar" onClick={invalidar} disabled={aprovacoes.isFetching}>
            <RefreshCw aria-hidden="true" className={aprovacoes.isFetching ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-2xl font-bold">{teto.data ? formatarReais(teto.data.valor) : '—'}</p>
          <p className="text-sm text-muted-foreground">
            Até este valor, com coleta e entrega na Grande SP, a corrida é criada direto. Acima do teto ou fora da
            Grande SP, a corrida fica pendente até a aprovação da Coordenação de Logística.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="space-y-1">
              <Label htmlFor="novo-teto">Novo teto (R$)</Label>
              <Input id="novo-teto" inputMode="decimal" className="w-40" value={novoValor}
                onChange={(e) => setNovoValor(e.target.value)} placeholder="150,00" />
            </div>
            <div className="flex-1 space-y-1">
              <Label htmlFor="motivo-teto">Motivo da mudança</Label>
              <Input id="motivo-teto" value={motivo} onChange={(e) => setMotivo(e.target.value)}
                placeholder="Ex.: novo acordo com a transportadora" />
            </div>
            <Button onClick={() => salvarTeto.mutate()} disabled={salvarTeto.isPending}>
              {salvarTeto.isPending ? 'Salvando…' : 'Salvar teto'}
            </Button>
          </div>
          {teto.data && teto.data.historico.length > 0 && (
            <div className="rounded-lg border p-2 text-xs text-muted-foreground">
              <p className="mb-1 font-medium">Últimas mudanças</p>
              {teto.data.historico.map((h, i) => (
                <p key={i}>
                  {new Date(h.alterado_em).toLocaleString('pt-BR')}: {h.valor_anterior === null ? '—' : formatarReais(h.valor_anterior)}
                  {' → '}{formatarReais(h.valor_novo)}{h.motivo ? ` (${h.motivo})` : ''}
                </p>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Aguardando aprovacao ({pendentes.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {aprovacoes.isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
          {aprovacoes.isError && (
            <p className="text-sm text-destructive">Não foi possível carregar as aprovações. Tente novamente.</p>
          )}
          {!aprovacoes.isLoading && !aprovacoes.isError && pendentes.length === 0 && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Clock aria-hidden="true" className="h-4 w-4" /> Nenhuma corrida aguardando aprovação.
            </p>
          )}
          {pendentes.map((a) => linha(a, a.status === 'pendente'))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Decididas ({decididas.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {decididas.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma decisão registrada.</p>}
          {decididas.map((a) => linha(a, false))}
        </CardContent>
      </Card>
    </div>
  );
}
