import { useState } from 'react';
import { Package, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DataErrorBanner } from '@/components/ui/data-error-banner';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import {
  useCorridaAutomatica, useCorridasDoLoggi, useDecidirCorrida, type CorridaDoLoggi, type DesfechoDaCorrida, type ParadaDoLoggi,
} from '@/hooks/useCorridasDoLoggi';
import { usePermissions } from '@/hooks/usePermissions';
import { formatCurrency, formatDateTime } from '@/lib/format';

const SITUACAO: Record<string, string> = {
  aguardando: 'Esperando você chamar',
  conferir: 'Precisa de conferência',
  chamando: 'Chamando',
  chamada: 'Corrida chamada',
  devolvida: 'Devolvida ao Loggi',
};
const MOTIVO: Record<string, string> = {
  sem_veiculo: 'O Loggi não disse o veículo.',
  sem_valor_maximo: 'O Loggi não disse o valor máximo; vale o teto sem aprovação.',
  sem_contato: 'Falta nome ou telefone de contato em uma parada.',
  primeira_parada_nao_e_coleta: 'A primeira parada não é a coleta.',
  pedido_antigo: 'O pedido chegou com mais de 2 horas.',
  acima_do_valor_maximo: 'O preço passou do valor máximo. Nada foi contratado.',
  endereco_nao_localizado: 'A Lalamove não localizou o endereço.',
  sem_veiculo_para_o_trecho: 'Não há esse veículo para o trecho.',
  recusada_na_conferencia: 'Devolvida por uma pessoa.',
  cotacao_sem_resposta: 'A cotação não respondeu. Tente de novo.',
  cotacao_recusada: 'A Lalamove recusou a cotação.',
  cotacao_incompleta: 'A cotação veio incompleta. Tente de novo.',
  chamada_recusada: 'A Lalamove recusou a corrida. Nada foi contratado.',
  lalamove_indisponivel: 'A Lalamove está indisponível. Tente mais tarde.',
  sem_resposta_da_chamada: 'A Lalamove não respondeu. Confira no aplicativo se a corrida existe antes de pedir outra.',
};
const texto = (codigo: string) => MOTIVO[codigo] ?? 'Motivo informado pela Lalamove.';
/** A chamada costuma terminar em segundos; depois disto uma pessoa pode devolver. */
const PARADA_HA_MS = 10 * 60 * 1000;

function mensagem(d: DesfechoDaCorrida): string {
  if (d.situacao === 'chamada') return `Corrida chamada${d.preco ? ` por ${formatCurrency(d.preco)}` : ''}.`;
  return d.motivo ? texto(d.motivo) : (SITUACAO[d.situacao] ?? 'Pronto.');
}

/** Corridas que o Loggi pediu e esperam uma pessoa, ou já foram resolvidas. */
export function CorridasDoLoggiPanel() {
  const { data, isLoading, error, refetch } = useCorridasDoLoggi();
  const decidir = useDecidirCorrida();
  const automatica = useCorridaAutomatica();
  const { isAdmin } = usePermissions();
  const [confirmar, setConfirmar] = useState<{ corrida: CorridaDoLoggi; decisao: 'chamar' | 'devolver' } | null>(null);

  const resolver = async () => {
    if (!confirmar) return;
    const { corrida, decisao } = confirmar;
    setConfirmar(null);
    try {
      const d = await decidir.mutateAsync({ corridaId: corrida.id, decisao });
      (d.situacao === 'chamada' || decisao === 'devolver' ? toast.success : toast.warning)(mensagem(d));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não foi possível resolver a corrida');
    }
  };
  const trocarChave = async (ligada: boolean) => {
    try {
      await automatica.definir.mutateAsync(ligada);
      toast.success(ligada ? 'As próximas corridas serão chamadas sozinhas.' : 'As próximas corridas vão esperar uma pessoa.');
    } catch {
      toast.error('Só administrador com o segundo fator muda esta chave.');
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Package aria-hidden="true" className="h-4 w-4" />
          Corridas pedidas pelo Loggi
        </CardTitle>
        <CardDescription>
          {automatica.data?.ligada
            ? 'Chamada automática ligada: aqui fica só o que precisa de você.'
            : 'Chamada automática desligada: confira e chame cada corrida.'}
        </CardDescription>
        {isAdmin() && automatica.data && (
          <div className="flex items-center gap-2 pt-1">
            <Switch id="corrida-automatica" checked={automatica.data.ligada} disabled={automatica.definir.isPending} onCheckedChange={trocarChave} />
            <Label htmlFor="corrida-automatica">Chamar sozinho, até o valor máximo de cada pedido</Label>
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading && <Skeleton className="h-24 w-full" />}
        {error && <DataErrorBanner message="Não foi possível carregar as corridas pedidas pelo Loggi." onRetry={() => void refetch()} />}
        {!isLoading && !error && data?.length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhuma corrida pedida pelo Loggi.</p>
        )}
        {data?.map((c) => {
          const paradas = c.paradas as unknown as ParadaDoLoggi[];
          const parada = c.situacao === 'chamando' && Date.now() - Date.parse(c.situacao_em) > PARADA_HA_MS;
          const aberta = c.situacao === 'aguardando' || c.situacao === 'conferir';
          return (
            <article key={c.id} aria-label={`Corrida ${c.loggi_corrida_id}`} className="space-y-2 rounded-lg border p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-muted-foreground">Pedida em {formatDateTime(c.solicitada_em)}</span>
                <Badge variant={aberta || parada ? 'default' : 'secondary'}>{parada ? 'Parou no meio' : (SITUACAO[c.situacao] ?? c.situacao)}</Badge>
              </div>
              <ol className="space-y-1">
                {paradas.map((p) => (
                  <li key={p.ordem}>
                    <strong>{p.papel === 'coleta' ? 'Coleta' : 'Entrega'}:</strong> {p.local_nome}, {p.logradouro}, {p.numero}, {p.bairro}, {p.cidade}
                  </li>
                ))}
              </ol>
              <p className="text-muted-foreground">
                {[c.veiculo && `Veículo: ${c.veiculo}`, c.volumes && `${c.volumes} volumes`,
                  c.valor_maximo !== null && `até ${formatCurrency(c.valor_maximo)}`, c.preco !== null && `cotado em ${formatCurrency(c.preco)}`]
                  .filter(Boolean).join(' · ')}
              </p>
              {[...new Set([...c.pendencias, ...(c.motivo ? [c.motivo] : [])])].map((m) => <p key={m}>{texto(m)}</p>)}
              {(aberta || parada) && (
                <div className="flex gap-2">
                  {aberta && !c.pendencias.includes('sem_veiculo') && !c.pendencias.includes('sem_contato') && (
                    <Button size="sm" disabled={decidir.isPending} onClick={() => setConfirmar({ corrida: c, decisao: 'chamar' })}>
                      {decidir.isPending && <Loader2 aria-hidden="true" className="mr-2 h-4 w-4 animate-spin" />}
                      Cotar e chamar
                    </Button>
                  )}
                  <Button size="sm" variant="outline" disabled={decidir.isPending} onClick={() => setConfirmar({ corrida: c, decisao: 'devolver' })}>
                    Devolver ao Loggi
                  </Button>
                </div>
              )}
            </article>
          );
        })}
      </CardContent>
      <AlertDialog open={confirmar !== null} onOpenChange={(aberto) => !aberto && setConfirmar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmar?.decisao === 'chamar' ? 'Chamar esta corrida?' : 'Devolver ao Loggi?'}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmar?.decisao === 'chamar'
                ? `A corrida é cobrada. Se o preço passar de ${formatCurrency(confirmar.corrida.valor_maximo ?? automatica.data?.teto_sem_aprovacao ?? 0)}, nada é contratado e ela volta ao Loggi.`
                : 'A Logística vai ver a corrida de novo na fila dela.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void resolver()}>{confirmar?.decisao === 'chamar' ? 'Chamar' : 'Devolver'}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
