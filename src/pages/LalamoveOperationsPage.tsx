import { Truck } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { UapiOrderHistoryPanel } from '@/components/lalamove/UapiOrderHistoryPanel';
import { UapiStatementPanel } from '@/components/lalamove/UapiStatementPanel';
import { UapiCouponsPanel } from '@/components/lalamove/UapiCouponsPanel';
import { UapiFleetPanel } from '@/components/lalamove/UapiFleetPanel';
import { CorridasDoLoggiPanel } from '@/components/lalamove/CorridasDoLoggiPanel';

/**
 * Bloco D (Etapas 20–23) — superfície de UI para as capacidades UAPI que já
 * existiam apenas no backend: histórico por cursor, extrato/comprovantes,
 * cupons e frota corporativa.
 */
export default function LalamoveOperationsPage() {
  return (
    <div className="space-y-6">
      <header className="flex items-center gap-3">
        <div className="rounded-lg bg-primary/10 p-2">
          <Truck className="h-5 w-5 text-primary" aria-hidden="true" />
        </div>
        <div>
          <PageHeader
            titulo="Operações Lalamove"
            descricao="Histórico, financeiro, cupons e frota diretamente da conta corporativa."
          />
        </div>
      </header>


      <CorridasDoLoggiPanel />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <UapiOrderHistoryPanel />
        <UapiStatementPanel />
        <UapiCouponsPanel />
        <UapiFleetPanel />
      </div>
    </div>
  );
}
