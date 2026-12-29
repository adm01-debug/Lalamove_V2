import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Phone, PhoneCall, User, AlertTriangle, CheckCircle, Loader2, Shield, ExternalLink } from 'lucide-react';
import { RiskScoreGauge } from '@/components/dashboard/RiskScoreGauge';
import type { Order } from './tipos';
import { toChamadaUrl } from '@/lib/phone';
import { TELEFONE_RESTRITO } from '@/lib/telefoneRestrito';
import { useDriverEvaluation } from './useDriverEvaluation';

export function DriverSection({ order, hasDriver }: { order: Order; hasDriver: boolean }) {
  const { evaluateDriver, evaluationResult, handleEvaluateDriver } = useDriverEvaluation(order);
  // Ligar para o motorista sai pela central do Hello (fila, gravacao, historico)
  // em vez do celular de quem esta na tela. `null` quando o cadastro nao traz um
  // telefone brasileiro valido — ai o botao nao aparece.
  const urlChamada = toChamadaUrl(order.driverPhone, {
    ref: order.internalOrderId || order.lalamoveId,
    nome: order.driverName,
  });
  // A visao entrega a mascara no lugar do numero para quem nao pode ver contato:
  // nesse caso a tela nao mostra nem o icone de telefone nem o botao de ligar.
  const telefoneVisivel = !!order.driverPhone && order.driverPhone !== TELEFONE_RESTRITO;

  return (
    <>
      {/* Driver Info */}
      {hasDriver && (
        <div className="glass-card p-4 rounded-lg">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <User aria-hidden="true" className="w-4 h-4" />
              Motorista
            </h3>
            <Button
              variant="outline"
              size="sm"
              onClick={handleEvaluateDriver}
              disabled={evaluateDriver.isPending}
              className="gap-2"
            >
              {evaluateDriver.isPending ? (
                <>
                  <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin" />
                  Avaliando...
                </>
              ) : (
                <>
                  <Shield aria-hidden="true" className="w-4 h-4" />
                  Avaliar Motorista
                </>
              )}
            </Button>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-secondary flex items-center justify-center text-lg font-medium">
              {order.driverName
                ?.split(' ')
                .map((n) => n[0])
                .join('')}
            </div>
            <div>
              <p className="font-medium text-foreground">{order.driverName}</p>
              {telefoneVisivel && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Phone aria-hidden="true" className="w-3 h-3" />
                  {order.driverPhone}
                  {urlChamada && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 gap-1 px-2 text-xs"
                      onClick={() => window.open(urlChamada, '_blank', 'noopener,noreferrer')}
                      aria-label="Ligar para o motorista pela central - abre em nova aba"
                    >
                      <PhoneCall className="w-3 h-3" aria-hidden="true" />
                      Ligar
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      <span className="sr-only">(abre em nova aba)</span>
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Evaluation Result */}
          {evaluationResult && (
            <div className="mt-4 pt-4 border-t border-border/50">
              <div className="flex items-center gap-4">
                <RiskScoreGauge score={evaluationResult.riskScore} size="md" />
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    {evaluationResult.approved ? (
                      <Badge variant="success" className="gap-1">
                        <CheckCircle aria-hidden="true" className="w-3 h-3" />
                        Aprovado
                      </Badge>
                    ) : (
                      <Badge variant="destructive" className="gap-1">
                        <AlertTriangle aria-hidden="true" className="w-3 h-3" />
                        Requer Atenção
                      </Badge>
                    )}
                    <Badge variant="secondary">{evaluationResult.riskLevel}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{evaluationResult.recommendation}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
