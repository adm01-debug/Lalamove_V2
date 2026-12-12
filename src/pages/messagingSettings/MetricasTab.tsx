import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, MessagesSquare, PhoneOff, Timer, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { QueryState } from '@/components/ui/query-state';
import { useMessagingMetrics } from '@/hooks/useMessagingMetrics';

const PERIODOS = [
  { dias: 7, rotulo: '7 dias' },
  { dias: 30, rotulo: '30 dias' },
  { dias: 90, rotulo: '90 dias' },
];

function textoPercentual(valor: number | null): string {
  return valor === null ? '—' : `${valor.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
}

function textoMinutos(valor: number | null): string {
  if (valor === null) return '—';
  if (valor < 1) return `${Math.round(valor * 60)} s`;
  if (valor < 60) return `${valor.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} min`;
  const horas = Math.floor(valor / 60);
  const resto = Math.round(valor % 60);
  return `${horas} h ${resto} min`;
}

interface CartaoProps {
  titulo: string;
  valor: string;
  detalhe: string;
  icone: typeof Clock;
}

function Cartao({ titulo, valor, detalhe, icone: Icone }: CartaoProps) {
  return (
    <Card className="glass-card">
      <CardHeader className="pb-2">
        <CardDescription className="flex items-center gap-2">
          <Icone className="h-4 w-4" aria-hidden="true" />
          {titulo}
        </CardDescription>
        <CardTitle className="text-2xl">{valor}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-xs text-muted-foreground">{detalhe}</p>
      </CardContent>
    </Card>
  );
}

/**
 * Etapa 140: painel com as metricas do piloto. Os numeros vem do ledger de
 * mensagens — nada e estimado. Onde ainda nao existe dado, a tela mostra "—"
 * em vez de zero, para nao confundir "nao medido" com "deu ruim".
 */
export function MetricasTab() {
  const [dias, setDias] = useState(30);
  const metricas = useMessagingMetrics(dias);

  if (metricas.isLoading) return <QueryState isLoading />;
  if (metricas.isError) {
    return <QueryState isError error={metricas.error as Error} onRetry={() => metricas.refetch()} />;
  }

  const m = metricas.data;
  if (!m) return null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Calculado sobre o ledger de mensagens dos ultimos {dias} dias.
        </p>
        <div className="flex gap-2" role="group" aria-label="Periodo das metricas">
          {PERIODOS.map((periodo) => (
            <Button
              key={periodo.dias}
              size="sm"
              variant={dias === periodo.dias ? 'default' : 'outline'}
              onClick={() => setDias(periodo.dias)}
            >
              {periodo.rotulo}
            </Button>
          ))}
        </div>
      </div>

      {m.truncado && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
          <span>
            O periodo tem mais mensagens do que o painel le de uma vez: os numeros sao parciais.
            Escolha um periodo menor para o total exato.
          </span>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <Cartao
          titulo="Entregues"
          valor={textoPercentual(m.percentualEntregue)}
          detalhe={`${m.entregues} de ${m.tentativas} tentativas de saida`}
          icone={CheckCircle2}
        />
        <Cartao
          titulo="Tempo ate entregar"
          valor={textoMinutos(m.tempoAteEntregaMin)}
          detalhe="Media entre envio e confirmacao do provedor"
          icone={Clock}
        />
        <Cartao
          titulo="Fallback para SMS"
          valor={textoPercentual(m.percentualFallback)}
          detalhe={`${m.fallbackSms} de ${m.mensagensDeSaida} mensagens de saida`}
          icone={PhoneOff}
        />
        <Cartao
          titulo="Motorista confirmou"
          valor={textoPercentual(m.percentualConfirmou)}
          detalhe={`${m.motoristasConfirmaram} de ${m.motoristasAvisados} motoristas avisados`}
          icone={Users}
        />
        <Cartao
          titulo="Resposta do operador"
          valor={textoMinutos(m.tempoRespostaOperadorMin)}
          detalhe={`${m.badgesReconhecidos} de ${m.badges} pedidos do motorista reconhecidos`}
          icone={Timer}
        />
        <Cartao
          titulo="Mensagens de saida"
          valor={String(m.mensagensDeSaida)}
          detalhe="Volume do periodo, todos os canais"
          icone={MessagesSquare}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Como ler estes numeros</CardTitle>
          <CardDescription>
            <Badge variant="outline" className="mr-2">
              Etapa 140
            </Badge>
            Base: <code>notification_messages</code> e avisos ao operador em <code>alerts</code>.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            Tempo ate entregar ignora entregas acima de 72 h, que sao relogio de provedor ou
            reenvio tardio e distorcem a media.
          </p>
          <p>
            &quot;Motorista confirmou&quot; conta motoristas distintos com resposta de confirmacao, nao
            mensagens: o mesmo motorista confirmando dois pedidos conta uma vez.
          </p>
          <p>
            &quot;Resposta do operador&quot; mede do pedido de ajuda do motorista ate o reconhecimento
            do aviso na tela de alertas.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
