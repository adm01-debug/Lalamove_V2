import { useState } from 'react';
import { Bot, Loader2, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useFeatureFlag } from '@/hooks/useFeatureFlags';
import { usePermissions } from '@/hooks/usePermissions';
import type { Order } from './tipos';

/**
 * Item 756: a edge `route-analyzer` sempre soube analisar um pedido
 * (`analyze-order` + `orderId`), mas nenhuma tela enviava essa acao — o
 * chatbot so mandava as tres analises gerais. Aqui a acao ganha o botao que
 * faltava na tela do pedido, com o mesmo gate do chatbot: flag
 * `ai_route_optimization` ligada e admin/manager (a edge gasta IA paga e le o
 * pedido completo).
 */
export function OrderAiAnalysisBox({ order }: { order: Order }) {
  const { isEnabled: aiRouteEnabled, isLoading: flagsLoading } = useFeatureFlag('ai_route_optimization');
  const { isManagerOrAbove, isLoading: rolesLoading } = usePermissions();
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  if (flagsLoading || rolesLoading || !aiRouteEnabled || !isManagerOrAbove()) return null;

  const handleAnalyze = async () => {
    if (isLoading) return;
    setIsLoading(true);
    try {
      const referencia = order.internalOrderId || order.lalamoveId || '';
      const { data, error } = await supabase.functions.invoke('route-analyzer', {
        body: {
          action: 'analyze-order',
          orderId: order.id,
          message: referencia
            ? `Analise o pedido ${referencia} e aponte riscos e acoes recomendadas`
            : 'Analise este pedido e aponte riscos e acoes recomendadas',
        },
      });
      if (error) throw error;
      const resposta = (data as { response?: string } | null)?.response;
      setAnalysis(
        typeof resposta === 'string' && resposta.trim()
          ? resposta
          : 'A IA nao devolveu analise para este pedido.',
      );
    } catch (error) {
      const raw = error instanceof Error ? error.message : '';
      let description = 'Nao foi possivel analisar o pedido. Tente novamente.';
      if (raw.includes('429')) description = 'Limite de requisicoes atingido. Aguarde um momento.';
      else if (raw.includes('402')) description = 'Creditos de IA esgotados. Entre em contato com o suporte.';
      toast.error('Erro ao analisar pedido com IA', { description });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-3 rounded-md border border-border/60 bg-muted/30 p-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-foreground flex items-center gap-1.5">
            <Sparkles aria-hidden="true" className="w-4 h-4 text-primary" /> Analise de IA
          </p>
          <p className="text-xs text-muted-foreground">
            Le status, motorista, rastreamento, paradas e historico deste pedido e sugere acoes.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="gap-2 shrink-0"
          onClick={() => void handleAnalyze()}
          disabled={isLoading}
        >
          {isLoading ? (
            <>
              <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin" />
              Analisando...
            </>
          ) : (
            <>
              <Bot aria-hidden="true" className="w-4 h-4" />
              Analisar com IA
            </>
          )}
        </Button>
      </div>

      {analysis && (
        <div
          role="region"
          aria-label="Resultado da analise de IA do pedido"
          className="max-h-64 overflow-y-auto rounded-md border border-border/50 bg-background/60 p-3 text-xs whitespace-pre-wrap text-foreground"
        >
          {analysis}
        </div>
      )}
    </div>
  );
}
