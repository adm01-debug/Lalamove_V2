import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useSearchParamsState } from '@/hooks/useSearchParamsState';
import { LedgerTab } from './messagingSettings/LedgerTab';
import { MetricasTab } from './messagingSettings/MetricasTab';
import { OptoutsTab } from './messagingSettings/OptoutsTab';
import { ProvidersTab } from './messagingSettings/ProvidersTab';
import { RoutesTab } from './messagingSettings/RoutesTab';
import { TemplatesTab } from './messagingSettings/TemplatesTab';
import { UsageTab } from './messagingSettings/UsageTab';

export default function MessagingSettingsPage() {
  // UX-154: a aba aberta vive na URL (`?aba=`), para o F5 e o link copiado
  // reabrirem a mesma secao em vez de voltar sempre para a primeira.
  const [aba, setAba] = useSearchParamsState<string>('aba', 'provedores', ['provedores', 'custo', 'metricas', 'rotas', 'templates', 'optouts', 'ledger'] as const);

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Mensageria ao motorista</h2>
          <p className="text-muted-foreground">
            Avisos automáticos do pedido (M1–M12): canal, custo, templates e ledger.
          </p>
        </div>
      </div>

      <Tabs value={aba} onValueChange={setAba} className="space-y-4">
        <TabsList className="flex flex-wrap h-auto">
          <TabsTrigger value="provedores">Provedores</TabsTrigger>
          <TabsTrigger value="custo">Uso e custo</TabsTrigger>
          <TabsTrigger value="metricas">Métricas</TabsTrigger>
          <TabsTrigger value="rotas">Rotas</TabsTrigger>
          <TabsTrigger value="templates">Templates</TabsTrigger>
          <TabsTrigger value="optouts">Opt-outs</TabsTrigger>
          <TabsTrigger value="ledger">Ledger</TabsTrigger>
        </TabsList>

        <TabsContent value="provedores">
          <ProvidersTab />
        </TabsContent>
        <TabsContent value="custo">
          <UsageTab />
        </TabsContent>
        <TabsContent value="metricas">
          <MetricasTab />
        </TabsContent>
        <TabsContent value="rotas">
          <RoutesTab />
        </TabsContent>
        <TabsContent value="templates">
          <TemplatesTab />
        </TabsContent>
        <TabsContent value="optouts">
          <OptoutsTab />
        </TabsContent>
        <TabsContent value="ledger">
          <LedgerTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}