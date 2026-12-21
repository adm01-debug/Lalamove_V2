import { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { AlertTriangle, CheckCircle2, Download, History } from 'lucide-react';
import { useImportarHistoricoUAPI, useUAPIImportacao } from '@/hooks/useUAPIImport';

/**
 * Item 558: o `bulk-import` do histórico da UAPI só existia como chamada direta
 * à edge — não havia botão em lugar nenhum, e por isso o histórico (~7.740
 * pedidos) nunca entrou. Produção tinha 50 pedidos, todos de julho/agosto.
 *
 * A execução é retomável: cada rodada segue de onde a anterior parou (cursor em
 * `lalamove_uapi_sessions.cursor_import`). O admin pode rodar de novo até o
 * selo "Histórico completo" aparecer.
 */
export function UapiImportHistoricoCard() {
  const { data: progresso, isLoading } = useUAPIImportacao();
  const importar = useImportarHistoricoUAPI();
  const [maxPages, setMaxPages] = useState('400');
  const [resultado, setResultado] = useState<{
    totalImported: number;
    totalUpdated: number;
    totalPages: number;
    concluido: boolean;
    errors: string[];
  } | null>(null);

  const cursor = progresso?.cursor ?? null;
  const paginas = Number.parseInt(maxPages, 10);
  const paginasValidas = Number.isFinite(paginas) && paginas > 0 && paginas <= 2000;

  const handleImportar = async () => {
    if (!paginasValidas) {
      toast.error('Informe um número de páginas entre 1 e 2000.');
      return;
    }
    try {
      const r = await importar.mutateAsync({ maxPages: paginas });
      setResultado(r);
      if (r.errors.length > 0) {
        toast.warning(`Importou ${r.totalImported} pedidos com ${r.errors.length} aviso(s).`);
      } else if (r.concluido) {
        toast.success(`Histórico completo: ${r.totalImported} pedidos importados nesta rodada.`);
      } else {
        toast.success(`Rodada concluída: ${r.totalImported} pedidos. Rode de novo para continuar.`);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Falha ao importar o histórico.');
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <History aria-hidden="true" className="h-4 w-4" />
          Importar histórico de pedidos
        </CardTitle>
        <CardDescription>
          Traz da UAPI todos os pedidos já feitos, não só os novos. A importação é retomável: cada
          rodada continua de onde a anterior parou. Exige perfil admin.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {isLoading ? (
            <span className="text-muted-foreground">Lendo progresso…</span>
          ) : cursor?.concluido ? (
            <Badge variant="secondary" className="gap-1">
              <CheckCircle2 aria-hidden="true" className="h-3 w-3" /> Histórico completo
            </Badge>
          ) : cursor?.last_id ? (
            <Badge variant="outline" className="gap-1">
              <AlertTriangle aria-hidden="true" className="h-3 w-3" /> Em andamento
            </Badge>
          ) : (
            <Badge variant="outline">Nunca importado</Badge>
          )}
          {cursor?.total_imported != null && (
            <span className="text-muted-foreground">
              Acumulado: <strong>{cursor.total_imported}</strong> novos,{' '}
              <strong>{cursor.total_updated ?? 0}</strong> atualizados em {cursor.total_pages ?? 0} páginas
            </span>
          )}
          {cursor?.atualizado_em && (
            <span className="text-xs text-muted-foreground">
              Última rodada: {new Date(cursor.atualizado_em).toLocaleString('pt-BR')}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label htmlFor="uapi-max-pages" className="text-xs">
              Páginas por rodada (cada uma traz 20 pedidos)
            </Label>
            <Input
              id="uapi-max-pages"
              type="number"
              min={1}
              max={2000}
              value={maxPages}
              onChange={(e) => setMaxPages(e.target.value)}
              className="w-32"
              aria-invalid={!paginasValidas}
            />
          </div>
          <Button onClick={handleImportar} disabled={importar.isPending || !paginasValidas}>
            <Download aria-hidden="true" className="mr-2 h-4 w-4" />
            {importar.isPending ? 'Importando…' : 'Importar agora'}
          </Button>
        </div>
        {!paginasValidas && (
          <p className="text-xs text-destructive">Número de páginas inválido (1 a 2000).</p>
        )}

        {resultado && (
          <div className="rounded-md border p-3 text-sm space-y-1">
            <div className="flex items-center gap-2 font-medium">
              {resultado.concluido ? (
                <>
                  <CheckCircle2 aria-hidden="true" className="h-4 w-4 text-green-600" /> Histórico completo
                </>
              ) : (
                <>
                  <History aria-hidden="true" className="h-4 w-4" /> Rodada parcial — rode novamente para continuar
                </>
              )}
            </div>
            <p className="text-muted-foreground">
              {resultado.totalImported} novos · {resultado.totalUpdated} atualizados ·{' '}
              {resultado.totalPages} páginas lidas
            </p>
            {resultado.errors.length > 0 && (
              <ul className="list-disc pl-5 text-xs text-muted-foreground">
                {resultado.errors.slice(0, 5).map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
                {resultado.errors.length > 5 && <li>… e mais {resultado.errors.length - 5}</li>}
              </ul>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
