import { MapPin } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { GeoFunction } from '@/hooks/useGeoAdmin';
import { FALLBACK_NONE, FUNCTION_LABEL, FUNCTION_SUPPORT, unsupportedReason } from './constantes';

interface GeoFunctionMatrixProps {
  isLoading: boolean;
  functions: GeoFunction[];
  settingsByFunction: Map<GeoFunction, { provider: string; fallback: string | null }>;
  canWrite: boolean;
  googleImplemented: boolean;
  onChangeProvider: (fn: GeoFunction, value: string) => void;
  onChangeFallback: (fn: GeoFunction, value: string) => void;
}

/** Matriz função × provedor: define titular e reserva de cada serviço geo. */
export function GeoFunctionMatrix({
  isLoading,
  functions,
  settingsByFunction,
  canWrite,
  googleImplemented,
  onChangeProvider,
  onChangeFallback,
}: GeoFunctionMatrixProps) {
  return (
            <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <MapPin aria-hidden="true" className="w-4 h-4" /> Qual serviço atende cada função
          </CardTitle>
          <CardDescription>
            Desligar uma função faz o sistema operar sem ela, nunca quebrar. O provedor reserva só entra se o principal falhar.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Função</TableHead>
                  <TableHead className="w-[190px]">Provedor</TableHead>
                  <TableHead className="w-[190px]">Reserva</TableHead>
                  <TableHead className="text-xs">Onde é usado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {functions.map((fn) => {
                  const current = settingsByFunction.get(fn);
                  return (
                    <TableRow key={fn}>
                      <TableCell className="font-medium">{FUNCTION_LABEL[fn].label}</TableCell>
                      <TableCell>
                        <Select
                          value={current?.provider ?? 'off'}
                          onValueChange={(value) => onChangeProvider(fn, value)}
                          disabled={!canWrite}
                        >
                          <SelectTrigger aria-label={`Provedor de ${FUNCTION_LABEL[fn].label}`} className="h-8">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="auto" disabled={!FUNCTION_SUPPORT[fn].auto}>
                              Automático (quem tem franquia)
                            </SelectItem>
                            <SelectItem value="mapbox" disabled={!FUNCTION_SUPPORT[fn].mapbox}>
                              Mapbox{unsupportedReason(fn, 'mapbox') ? ' — não atende' : ''}
                            </SelectItem>
                            <SelectItem value="google" disabled={!FUNCTION_SUPPORT[fn].google || !googleImplemented}>
                              Google Maps
                              {!googleImplemented
                                ? ' — em implementação'
                                : unsupportedReason(fn, 'google')
                                  ? ' — não atende'
                                  : ''}
                            </SelectItem>
                            <SelectItem value="off">Desligado</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Select
                          value={current?.fallback ?? FALLBACK_NONE}
                          onValueChange={(value) => onChangeFallback(fn, value)}
                          disabled={!canWrite || (current?.provider ?? 'off') === 'off'}
                        >
                          <SelectTrigger aria-label={`Fallback de ${FUNCTION_LABEL[fn].label}`} className="h-8">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={FALLBACK_NONE}>Nenhum</SelectItem>
                            <SelectItem value="auto" disabled={!FUNCTION_SUPPORT[fn].auto}>
                              Automático (quem tem franquia)
                            </SelectItem>
                            <SelectItem value="mapbox" disabled={!FUNCTION_SUPPORT[fn].mapbox}>
                              Mapbox{unsupportedReason(fn, 'mapbox') ? ' — não atende' : ''}
                            </SelectItem>
                            <SelectItem value="google" disabled={!FUNCTION_SUPPORT[fn].google || !googleImplemented}>
                              Google Maps{!googleImplemented ? ' — em implementação' : ''}
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{FUNCTION_LABEL[fn].hint}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

  );
}
