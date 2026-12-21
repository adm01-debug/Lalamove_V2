import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { MapPin, Search, Loader2 } from 'lucide-react';
import { useGeoAutocomplete, useGeoPlaceDetails, useGeocode } from '@/hooks/useGeo';
import type { GeoAddress } from '@/types/geo';

const PRECISAO: Record<string, string> = {
  exact: 'Exata',
  high: 'Alta',
  medium: 'Média',
  low: 'Baixa',
  unknown: 'Desconhecida',
};

function DetalheEndereco({ endereco }: { endereco: GeoAddress }) {
  const loc = endereco.location;
  return (
    <div className="rounded-md border p-3 space-y-2 text-sm">
      <p className="font-medium">{endereco.formatted}</p>
      <div className="flex flex-wrap gap-2">
        <Badge variant="outline">Provedor: {endereco.provider}</Badge>
        <Badge variant="outline">
          Precisão: {PRECISAO[endereco.precision] ?? endereco.precision}
        </Badge>
        {endereco.place_id && (
          <Badge variant="secondary" className="font-mono text-xs">
            {endereco.place_id}
          </Badge>
        )}
      </div>
      {loc ? (
        <p className="font-mono text-xs text-muted-foreground">
          Lat {loc.lat.toFixed(6)} · Lng {loc.lng.toFixed(6)}
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">
          O provedor não retornou coordenadas para este endereço.
        </p>
      )}
      {endereco.routable_point && (
        <p className="font-mono text-xs text-muted-foreground">
          Ponto de parada: Lat {endereco.routable_point.lat.toFixed(6)} · Lng{' '}
          {endereco.routable_point.lng.toFixed(6)}
        </p>
      )}
    </div>
  );
}

export function GeocodingTab() {
  const [endereco, setEndereco] = useState('');
  const [buscado, setBuscado] = useState('');
  const [detalhe, setDetalhe] = useState<GeoAddress | null>(null);
  const [recolherSugestoes, setRecolherSugestoes] = useState(false);
  const [placeId, setPlaceId] = useState('');

  const autocomplete = useGeoAutocomplete(endereco, {
    enabled: endereco.trim().length >= 3 && !recolherSugestoes,
  });
  const geocode = useGeocode(buscado, buscado.length >= 3);
  const placeDetails = useGeoPlaceDetails();

  const escolherSugestao = async (id: string, texto: string) => {
    setRecolherSugestoes(true);
    setEndereco(texto);
    try {
      const enderecoDetalhado = await autocomplete.retrieve(id);
      if (enderecoDetalhado) {
        setDetalhe(enderecoDetalhado);
      } else {
        toast.error('O provedor não retornou detalhes para esta sugestão.');
      }
    } catch (e) {
      toast.error('Erro ao buscar detalhes', {
        description: e instanceof Error ? e.message : String(e),
      });
    }
  };

  const consultarPlaceId = () => {
    const id = placeId.trim();
    if (!id) return;
    placeDetails.mutate(
      { placeId: id, mode: 'searchbox' },
      {
        onSuccess: (enderecoDetalhado) => {
          if (enderecoDetalhado) setDetalhe(enderecoDetalhado);
          else toast.error('Nenhum endereço encontrado para esse place_id.');
        },
        onError: (e) => toast.error('Erro ao consultar place_id', { description: e.message }),
      },
    );
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <MapPin aria-hidden="true" className="w-4 h-4 text-primary" />
            Geocodificação de Endereços
          </CardTitle>
          <CardDescription>
            Converte endereço em coordenadas usando o provedor ativo do gateway (Google ou Mapbox),
            respeitando a política configurada pelo administrador.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="geo-endereco" className="text-xs">
              Endereço
            </Label>
            <div className="flex gap-2">
              <Input
                id="geo-endereco"
                placeholder="Ex.: Avenida Paulista, 1000, São Paulo"
                value={endereco}
                onChange={(e) => {
                  setEndereco(e.target.value);
                  setRecolherSugestoes(false);
                  setDetalhe(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && endereco.trim().length >= 3) {
                    setRecolherSugestoes(true);
                    setBuscado(endereco.trim());
                  }
                }}
              />
              <Button
                onClick={() => {
                  setRecolherSugestoes(true);
                  setBuscado(endereco.trim());
                }}
                disabled={endereco.trim().length < 3 || geocode.isFetching}
                className="gap-2 shrink-0"
              >
                {geocode.isFetching ? (
                  <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin" />
                ) : (
                  <Search aria-hidden="true" className="w-4 h-4" />
                )}
                Buscar coordenadas
              </Button>
            </div>
          </div>

          {!recolherSugestoes &&
            endereco.trim().length >= 3 &&
            autocomplete.suggestions.length > 0 && (
              <ul className="rounded-md border divide-y" aria-label="Sugestões de endereço">
                {autocomplete.suggestions.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      className="w-full text-left px-3 py-2 hover:bg-muted text-sm"
                      onClick={() => escolherSugestao(s.id, s.main_text || s.secondary_text)}
                    >
                      <span className="block font-medium">{s.main_text}</span>
                      <span className="block text-xs text-muted-foreground">
                        {s.secondary_text}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

          {detalhe && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Endereço selecionado</p>
              <DetalheEndereco endereco={detalhe} />
            </div>
          )}

          {geocode.isError && (
            <p className="text-sm text-destructive">
              Erro ao geocodificar:{' '}
              {geocode.error instanceof Error ? geocode.error.message : 'falha desconhecida'}
            </p>
          )}

          {buscado.length >= 3 && !geocode.isFetching && geocode.data && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                {geocode.data.length === 0
                  ? 'Nenhum endereço encontrado.'
                  : `${geocode.data.length} resultado(s) para "${buscado}"`}
              </p>
              <div className="space-y-2">
                {geocode.data.map((enderecoEncontrado, i) => (
                  <DetalheEndereco
                    key={enderecoEncontrado.place_id ?? `${enderecoEncontrado.formatted}-${i}`}
                    endereco={enderecoEncontrado}
                  />
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Detalhes por place_id</CardTitle>
          <CardDescription>
            Consulta direta de um identificador retornado pelo provedor (útil para suporte e
            depuração).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2">
            <Input
              placeholder="mapbox:abc... ou google:ChIJ..."
              value={placeId}
              onChange={(e) => setPlaceId(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') consultarPlaceId();
              }}
              className="font-mono text-xs"
              aria-label="place_id"
            />
            <Button
              variant="outline"
              onClick={consultarPlaceId}
              disabled={!placeId.trim() || placeDetails.isPending}
              className="gap-2 shrink-0"
            >
              {placeDetails.isPending && <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin" />}
              Consultar
            </Button>
          </div>
          {placeDetails.data && <DetalheEndereco endereco={placeDetails.data} />}
        </CardContent>
      </Card>
    </div>
  );
}
