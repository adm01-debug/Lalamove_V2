import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Phone, User, AlertTriangle, CheckCircle, Loader2, Shield } from 'lucide-react';
import { RiskScoreGauge } from '@/components/dashboard/RiskScoreGauge';
import type { Order } from './tipos';
import { useDriverEvaluation } from './useDriverEvaluation';

export function DriverSection({ order, hasDriver }: { order: Order; hasDriver: boolean }) {
  const { evaluateDriver, evaluationResult, handleEvaluateDriver } = useDriverEvaluation(order);

  return (
    <>
      {/* Driver Info */}
      {hasDriver && (
        <div className="glass-card p-4 rounded-lg">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <User className="w-4 h-4" />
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
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Avaliando...
                </>
              ) : (
                <>
                  <Shield className="w-4 h-4" />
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
              {order.driverPhone && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Phone className="w-3 h-3" />
                  {order.driverPhone}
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
                        <CheckCircle className="w-3 h-3" />
                        Aprovado
                      </Badge>
                    ) : (
                      <Badge variant="destructive" className="gap-1">
                        <AlertTriangle className="w-3 h-3" />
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
