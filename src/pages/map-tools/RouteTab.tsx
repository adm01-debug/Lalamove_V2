import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { Route, Play, Loader2 } from 'lucide-react';
import { useRoute, useMatrix } from '@/hooks/useGeo';
import type { GeoProfile, GeoPoint } from '@/types/geo';
import { CoordinateInput } from './CoordinateInput';

const PERFIS: Array<{ valor: GeoProfile; rotulo: string }> = [
  { valor: 'driving-traffic', rotulo: 'Dirigindo (com trânsito)' },
  { valor: 'driving', rotulo: 'Dirigindo' },
  { valor: 'walking', rotulo: 'A pé' },
  { valor: 'cycling', rotulo: 'Bicicleta' },
];

const paraGeoPoint = ([lng, lat]: [number, number]): GeoPoint => ({ lat, lng });

const formatarDistancia = (m: number | null | undefined): string =>
  m == null ? '—' : m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`;

const formatarDuracao = (s: number | null | undefined): string => {
  if (s == null) return '—';
  const min = Math.round(s / 60);
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)}h ${min % 60}min`;
};

export function RouteTab() {
  const rota = useRoute();
  const matriz = useMatrix();
  const [coords, setCoords] = useState<[number, number][]>([
    [-46.6544, -23.5629],
    [-46.625, -23.5505],
  ]);
  const [perfil, setPerfil] = useState<GeoProfile>('driving-traffic');

  const updateCoord = (i: number, val: [number, number]) => {
    const next = [...coords];
    next[i] = val;
    setCoords(next);
  };

  const pontos = coords.map(paraGeoPoint);
  const origem = pontos[0];
  const destino = pontos[pontos.length - 1];
  const waypoints = pontos.slice(1, -1);

  const calcularRota = () => {
    rota.mutate(
      { origin: origem, destination: destino, waypoints, profile: perfil },
      {
        onSuccess: () => toast.success('Rota calculada!'),
        onError: (e) => toast.error('Erro', { description: e.message }),
      },
    );
  };

  const calcularMatriz = () => {
    matriz.mutate(
      { origins: pontos, destinations: pontos, profile: perfil },
      {
        onSuccess: () => toast.success('Matriz calculada!'),
        onError: (e) => toast.error('Erro', { description: e.message }),
      },
    );
  };

  const resultadoRota = rota.data;
  const resultadoMatriz = matriz.data;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Route aria-hidden="true" className="w-4 h-4 text-primary" />
            Rota entre Pontos
          </CardTitle>
          <CardDescription>
            Calcula distância, tempo e traçado entre origem, paradas intermediárias e destino pelo
            provedor ativo do gateway.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <CoordinateInput
            coords={coords}
            onChange={updateCoord}
            onAdd={() => setCoords([...coords, [-46.65, -23.56]])}
            onRemove={(i) => setCoords(coords.filter((_, j) => j !== i))}
            min={2}
            max={10}
            labels={[
              'Origem',
              'Stop',
              'Stop',
              'Stop',
              'Stop',
              'Stop',
              'Stop',
              'Stop',
              'Stop',
              'Destino',
            ]}
          />
          <div className="flex flex-wrap gap-3 items-end">
            <div className="space-y-1">
              <Label className="text-xs" id="rota-perfil">
                Perfil
              </Label>
              <Select value={perfil} onValueChange={(v) => setPerfil(v as GeoProfile)}>
                <SelectTrigger aria-labelledby="rota-perfil" className="w-56">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PERFIS.map((p) => (
                    <SelectItem key={p.valor} value={p.valor}>
                      {p.rotulo}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={calcularRota} disabled={rota.isPending} className="gap-2">
              {rota.isPending ? (
                <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin" />
              ) : (
                <Play aria-hidden="true" className="w-4 h-4" />
              )}
              Calcular rota
            </Button>
            <Button
              variant="outline"
              onClick={calcularMatriz}
              disabled={matriz.isPending}
              className="gap-2"
            >
              {matriz.isPending ? (
                <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin" />
              ) : (
                <Play aria-hidden="true" className="w-4 h-4" />
              )}
              Matriz entre os pontos
            </Button>
          </div>

          {resultadoRota && (
            <div className="rounded-md border p-4 space-y-3">
              <div className="flex flex-wrap gap-3 items-center">
                <p className="text-2xl font-bold">{formatarDistancia(resultadoRota.distance_m)}</p>
                <p className="text-lg">{formatarDuracao(resultadoRota.duration_s)}</p>
                {resultadoRota.duration_traffic_s != null && (
                  <p className="text-sm text-muted-foreground">
                    Com trânsito: {formatarDuracao(resultadoRota.duration_traffic_s)}
                  </p>
                )}
                <Badge variant="outline">Provedor: {resultadoRota.provider}</Badge>
                <Badge variant="outline">Perfil: {resultadoRota.profile}</Badge>
              </div>
              <div className="space-y-1">
                {resultadoRota.legs.map((leg, i) => (
                  <p key={i} className="text-xs text-muted-foreground">
                    Trecho {i + 1}: {formatarDistancia(leg.distance_m)} ·{' '}
                    {formatarDuracao(leg.duration_s)}
                  </p>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                Traçado com {resultadoRota.polyline.length} ponto(s).
              </p>
            </div>
          )}

          {resultadoMatriz && (
            <div className="rounded-md border p-4 space-y-2">
              <p className="text-sm font-medium flex items-center gap-2">
                Distâncias entre os pontos
                <Badge variant="outline">Provedor: {resultadoMatriz.provider}</Badge>
              </p>
              <div className="overflow-x-auto">
                <table className="text-xs border-collapse">
                  <thead>
                    <tr>
                      <th className="px-2 py-1 text-left text-muted-foreground">De \ Para</th>
                      {pontos.map((_, j) => (
                        <th key={j} className="px-2 py-1 text-left text-muted-foreground">
                          {String.fromCharCode(65 + j)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {resultadoMatriz.distances_m.map((linha, i) => (
                      <tr key={i}>
                        <th className="px-2 py-1 text-left font-medium">
                          {String.fromCharCode(65 + i)}
                        </th>
                        {linha.map((distancia, j) => (
                          <td key={j} className="px-2 py-1 border-t">
                            {formatarDistancia(distancia)}
                            <span className="block text-xs text-muted-foreground">
                              {formatarDuracao(resultadoMatriz.durations_s[i]?.[j])}
                            </span>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
