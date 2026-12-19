import { Activity, ShieldAlert, Timer } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useGeoLatency, useGeoProviderStatus } from '@/hooks/useGeoAdmin';
import type { GeoFunction } from '@/hooks/useGeoAdmin';
import { FUNCTION_LABEL, PARITY_IMPACT_LABEL, PARITY_ROWS } from './constantes';

interface GeoParityCardProps {
  status: ReturnType<typeof useGeoProviderStatus>;
  latency: ReturnType<typeof useGeoLatency>;
  latencyRows: NonNullable<ReturnType<typeof useGeoLatency>['data']>;
}

/** Matriz de paridade Mapbox × Google e latência observada nas últimas 24h. */
export function GeoParityCard({ status, latency, latencyRows }: GeoParityCardProps) {
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <ShieldAlert aria-hidden="true" className="w-4 h-4" /> O que muda ao trocar de provedor
          </CardTitle>
          <CardDescription>
            Impacto real de negócio em cada função. Fonte: <code>docs/MAPBOX.md</code>.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tema</TableHead>
                <TableHead>Mapbox</TableHead>
                <TableHead>Google Maps</TableHead>
                <TableHead className="w-[130px]">Diferença</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {PARITY_ROWS.map((row) => (
                <TableRow key={row.tema}>
                  <TableCell className="font-medium">{row.tema}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{row.mapbox}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{row.google}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        row.impacto === 'igual' ? 'secondary' : row.impacto === 'mapbox' ? 'default' : 'outline'
                      }
                    >
                      {PARITY_IMPACT_LABEL[row.impacto]}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Timer aria-hidden="true" className="w-4 h-4" /> Latência por provedor e função (24 h)
          </CardTitle>
          <CardDescription>
            p50 e p95 reais de cada chamada que sai do gateway, por provedor e por função. Amostra mínima de 1 chamada.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {latency.isLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : latencyRows.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhuma chamada medida nas últimas 24 h. O painel começa a mostrar dados após o primeiro uso do mapa,
              autocomplete ou rota.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Provedor</TableHead>
                  <TableHead>Função</TableHead>
                  <TableHead className="text-right">Chamadas</TableHead>
                  <TableHead className="text-right">p50</TableHead>
                  <TableHead className="text-right">p95</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {latencyRows.map((row) => (
                  <TableRow key={`${row.provider}-${row.function}`}>
                    <TableCell className="font-medium capitalize">{row.provider}</TableCell>
                    <TableCell>{FUNCTION_LABEL[row.function as GeoFunction]?.label ?? row.function}</TableCell>
                    <TableCell className="text-right tabular-nums">{row.samples}</TableCell>
                    <TableCell className="text-right tabular-nums">{row.p50} ms</TableCell>
                    <TableCell className="text-right tabular-nums">
                      <Badge variant={row.p95 >= 3000 ? 'destructive' : row.p95 >= 1000 ? 'outline' : 'secondary'}>
                        {row.p95} ms
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldAlert aria-hidden="true" className="w-4 h-4" /> Auditoria e permissão
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-1">
          <p>Somente perfis administrador alteram provedor e teto. Toda alteração fica registrada em <code>audit_log</code> com o valor anterior e o novo.</p>
          <p>Gerentes e administradores veem o consumo; demais perfis não acessam esta tela.</p>
          <p className="flex items-center gap-1 pt-2">
            <Activity aria-hidden="true" className="w-3.5 h-3.5" />
            Última leitura de saúde: {status.dataUpdatedAt ? new Date(status.dataUpdatedAt).toLocaleString('pt-BR') : '—'}
          </p>
        </CardContent>
      </Card>
    </>
  );
}
