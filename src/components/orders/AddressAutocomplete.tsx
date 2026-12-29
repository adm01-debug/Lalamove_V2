import { useState, useRef, useEffect, useMemo, useId } from 'react';
import { TruncateText } from '@/components/ui/truncate-text';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Loader2, MapPin, Building2, Users, Truck, ShoppingBag, Contact, Warehouse, Navigation, AlertTriangle, PencilLine } from 'lucide-react';
import { toast } from 'sonner';
import { useAddressSearch, type AddressSearchResult, type ExternalTable } from '@/hooks/useExternalData';
import type { MapboxFeature } from '@/hooks/useMapbox';
import { useAddressSearchBox, useCustomerSearchBias, useFrequentAddresses, resolveDeliveryPoint, normalizeAddressKey, type GeoSuggestion, type FrequentAddress, type GeoAddress } from '@/hooks/useGeoSearch';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { cn } from '@/lib/utils';

interface AddressAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  onSelectRecord?: (record: AddressSearchResult) => void;
  onSelectMapbox?: (feature: MapboxFeature) => void;
  onCoordinatesChange?: (lat: number, lng: number) => void;
  /**
   * Etapa 34: entrega o endereço completo resolvido pelo provedor (formatted, lat/lng,
   * place_id, components, precision, provider). `onSelectMapbox` existe para os
   * consumidores antigos que só precisam do formato `MapboxFeature`; este é o contrato
   * novo e carrega o que a cotação e a auditoria exigem.
   */
  onAddressSelected?: (address: GeoAddress) => void;
  /** Etapa 40: habilita "usar o endereço como digitado" quando a busca falha. */
  onUseTypedAddress?: (value: string) => void;
  /**
   * Etapa 81: telefone do cliente já escolhido no formulário. A busca usa o
   * último pedido dele como viés, para "Rua XV de Novembro" sugerir Curitiba
   * primeiro em vez de um homônimo de outra capital.
   */
  customerPhone?: string | null;
  placeholder?: string;
  className?: string;
}

/**
 * Colaborador nao tem endereco cadastrado no espelho, entao `employees` fica
 * fora da busca de endereco de proposito: os mapas abaixo sao exaustivos.
 */
type AddressSourceTable = Exclude<ExternalTable, 'employees'>;

const SOURCE_ICONS: Record<AddressSourceTable, React.ReactNode> = {
  companies: <Building2 aria-hidden="true" className="w-3 h-3" />,
  customers: <Users aria-hidden="true" className="w-3 h-3" />,
  suppliers: <ShoppingBag aria-hidden="true" className="w-3 h-3" />,
  carriers: <Truck aria-hidden="true" className="w-3 h-3" />,
  contacts: <Contact aria-hidden="true" className="w-3 h-3" />,
  supplier_branches: <Warehouse aria-hidden="true" className="w-3 h-3" />,
};

const SOURCE_LABELS: Record<AddressSourceTable, string> = {
  companies: 'Empresa',
  customers: 'Cliente',
  suppliers: 'Fornecedor',
  carriers: 'Transportadora',
  contacts: 'Contato',
  supplier_branches: 'Filial',
};

/**
 * Etapa 40: separa "acabou o orçamento / limite do provedor" (429) de "caiu a rede"
 * (sem status). Os dois precisam de mensagens e ações diferentes na UI — o operador
 * não pode descobrir na cotação que ficou sem busca de endereço.
 */
function geoSearchFailure(kind: unknown): { type: 'quota' | 'network'; message: string } {
  const status = (kind as { context?: { status?: number } } | null)?.context?.status;
  if (status === 429) {
    return {
      type: 'quota',
      message: 'Busca de endereço atingiu o limite de uso agora. Digite o endereço completo e siga — a cotação da Lalamove localiza o ponto.',
    };
  }
  return {
    type: 'network',
    message: 'Busca de endereço indisponível no momento. Digite o endereço completo e siga — a cotação da Lalamove localiza o ponto.',
  };
}

export function AddressAutocomplete({
  value,
  onChange,
  onSelectRecord,
  onSelectMapbox,
  onCoordinatesChange,
  onAddressSelected,
  onUseTypedAddress,
  customerPhone,
  placeholder = 'Buscar endereço...',
  className,
}: AddressAutocompleteProps) {
  const [open, setOpen] = useState(false);
  const [inputValue, setInputValue] = useState(value);
  const listboxId = useId();
  const debouncedSearch = useDebouncedValue(inputValue, 350);
  const containerRef = useRef<HTMLDivElement>(null);

  // CRM search
  const { data: crmData, isLoading: crmLoading } = useAddressSearch(debouncedSearch, open && debouncedSearch.length >= 2);
  
  // Mapbox Search Box (sugestões + retrieve, sessão cobrada por token)
  // Etapa 81: viés de localização. Sem histórico do cliente o buscador cai no
  // comportamento global de antes (nenhum bias), não num ponto arbitrário.
  const searchBias = useCustomerSearchBias(customerPhone);
  const { suggestions: mapboxResults, isLoading: mapboxLoading, isError: mapboxError, error: mapboxFailure, retrieve } = useAddressSearchBox(
    debouncedSearch,
    open && debouncedSearch.length >= 3,
    searchBias,
  );
  const searchFailure = mapboxError ? geoSearchFailure(mapboxFailure) : null;
  // Etapa 41: endereços com coordenada já gravada, mostrados antes de qualquer provedor.
  const { data: frequentAddresses } = useFrequentAddresses(open);

  const isLoading = crmLoading || mapboxLoading;

  useEffect(() => {
    setInputValue(value);
  }, [value]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectCRM = (result: AddressSearchResult) => {
    const address = result.full_address || result.address || result.name;
    setInputValue(address);
    onChange(address);
    /**
     * Etapa 231: endereco escolhido no CRM so tem texto (a busca de CRM nao devolve
     * coordenada), mas o texto e os componentes (cidade/UF/CEP) ja valem para a
     * cotacao. Sem emitir, o formulario ficava com geo alguma e o pedido saia sem
     * nenhum dado de localizacao alem do texto.
     */
    onAddressSelected?.({
      formatted: address,
      place_id: null,
      location: null,
      components: {},
      precision: 'low',
      // provider do GeoAddress e so 'google' | 'mapbox'; o CRM nao geocodificou nada.
      provider: 'mapbox',
    });
    onSelectRecord?.(result);
    setOpen(false);
  };

  const handleSelectMapbox = async (suggestion: GeoSuggestion) => {
    let address: Awaited<ReturnType<typeof retrieve>>;
    try {
      address = await retrieve(suggestion.id);
    } catch {
      toast.error('Não foi possível buscar os detalhes deste endereço. Tente novamente.');
      return;
    }
    if (!address) return;
    setInputValue(address.formatted);
    onChange(address.formatted);
    // Emite o endereço resolvido mesmo sem coordenada: o texto e os componentes
    // (cidade/UF/CEP) já valem, e o consumidor decide o que fazer com a falta de ponto.
    onAddressSelected?.(address);
    // Etapa 20: avisa quando o provedor devolveu coordenada interpolada/aproximada —
    // 40 % dos endereços BR medidos (etapa 36) caem em `interpolated`; sem isto o operador
    // grava um ponto a centenas de metros do imóvel sem saber.
    if (address.precision && (address.precision === 'medium' || address.precision === 'low')) {
      toast.warning('Endereço localizado com precisão aproximada — confira o ponto no mapa antes de salvar.');
    }
    // Sem coordenada o retrieve não localizou o ponto: nunca propagar [0,0] (que cai no
    // Golfo da Guiné e vira ponto de entrega inválido). Só o texto fica preenchido.
    const point = resolveDeliveryPoint(address);
    if (!point) {
      toast.warning('Endereço encontrado sem coordenada — selecione outro resultado ou marque o ponto no mapa.');
      setOpen(false);
      return;
    }
    if (onSelectMapbox || onCoordinatesChange) {
      const feature: MapboxFeature = {
        id: address.place_id ?? suggestion.id,
        place_name: address.formatted,
        text: suggestion.main_text,
        center: [point.lng, point.lat],
        place_type: [suggestion.type],
        geometry: { type: 'Point', coordinates: [point.lng, point.lat] },
      };
      onSelectMapbox?.(feature);
      onCoordinatesChange?.(point.lat, point.lng);
    }
    setOpen(false);
  };

  const handleSelectFrequent = (item: FrequentAddress) => {
    setInputValue(item.address);
    onChange(item.address);
    /**
     * Etapa 231: 'Ja usados' existe para reaproveitar o ponto exato que o sistema ja
     * gravou e nao pagar nova consulta ao provedor. O dialogo de pedido nao passa
     * onSelectMapbox/onCoordinatesChange, entao a coordenada era descartada e a
     * Lalamove refazia a localizacao — podia cair em outro ponto da mesma rua.
     * A emissao vem DEPOIS do onChange porque o consumidor compara o texto recebido
     * com o `formatted` do geo e limpa o ponto quando diferem.
     */
    onAddressSelected?.({
      formatted: item.address,
      place_id: null,
      location: { lat: item.latitude, lng: item.longitude },
      components: {},
      precision: 'high',
      provider: 'mapbox',
    });
    if (onSelectMapbox || onCoordinatesChange) {
      const feature: MapboxFeature = {
        id: `lalamove:${normalizeAddressKey(item.address)}`,
        place_name: item.address,
        text: item.address,
        center: [item.longitude, item.latitude],
        place_type: [item.side],
        geometry: { type: 'Point', coordinates: [item.longitude, item.latitude] },
      };
      onSelectMapbox?.(feature);
      onCoordinatesChange?.(item.latitude, item.longitude);
    }
    setOpen(false);
  };

  const crmResults = crmData?.results ?? [];
  // Só sugere o que casa com o que o operador digitou; a lista cheia fica para o campo vazio.
  const frequentMatches = useMemo(() => {
    const term = debouncedSearch.trim().toLowerCase();
    return (frequentAddresses ?? [])
      .filter((item) => term.length < 2 || item.address.toLowerCase().includes(term))
      .slice(0, 5);
  }, [frequentAddresses, debouncedSearch]);
  const hasResults = crmResults.length > 0 || mapboxResults.length > 0 || frequentMatches.length > 0;

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <div className="relative">
        <MapPin aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            onChange(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            // Esc fecha a LISTA, nao o wizard. Sem isto o evento subia ate o
            // Dialog do Radix (NewOrderDialog.tsx:87) e, com dado digitado, o
            // operador que so queria sumir com as sugestoes levava o pedido de
            // descarte do pedido inteiro. E tambem o que o padrao ARIA de
            // combobox manda: Esc fecha o popup antes de qualquer outra coisa.
            if (e.key !== 'Escape' || !(open && hasResults)) return;
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
          }}
          placeholder={placeholder}
          className="pl-10"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open && hasResults}
          aria-controls={listboxId}
          aria-label={placeholder}
        />
        {isLoading && (
          <Loader2 aria-hidden="true" className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-muted-foreground" />
        )}
      </div>

      {open && hasResults && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Sugestões de endereço"
          className="absolute z-50 w-full mt-1 bg-popover border border-border rounded-lg shadow-lg overflow-hidden"
        >
        <div className="max-h-72 overflow-y-auto">
          {/* Endereços já usados (etapa 41) — zero chamada ao provedor */}
          {frequentMatches.length > 0 && (
            <>
              <div className="px-3 py-1.5 text-xs uppercase tracking-wider text-muted-foreground font-semibold bg-muted/30 border-b border-border/30">
                Já usados ({frequentMatches.length})
              </div>
              {frequentMatches.map((item) => (
                <button
                  key={`freq-${item.address}`}
                  type="button"
                  className="w-full text-left px-3 py-2.5 max-sm:min-h-11 hover:bg-accent/50 transition-colors border-b border-border/30"
                  role="option"
                  aria-selected={false}
                  onClick={() => handleSelectFrequent(item)}
                >
                  <div className="flex items-center justify-between gap-2">
                    <TruncateText title={item.address} className="font-medium text-sm text-foreground">
                      {item.address}
                    </TruncateText>
                    <Badge variant="outline" className="text-xs px-1.5 py-0 gap-1 flex-shrink-0">
                      <MapPin aria-hidden="true" className="w-3 h-3" />
                      {item.hits}x
                    </Badge>
                  </div>
                </button>
              ))}
            </>
          )}

          {/* CRM Results */}
          {crmResults.length > 0 && (
            <>
              <div className="px-3 py-1.5 text-xs uppercase tracking-wider text-muted-foreground font-semibold bg-muted/30 border-b border-border/30">
                CRM / Cadastro
              </div>
              {crmResults.map((result) => (
                <button
                  key={`${result.source_table}-${result.id}`}
                  type="button"
                  className="w-full text-left px-3 py-2.5 max-sm:min-h-11 hover:bg-accent/50 transition-colors border-b border-border/30"
                  role="option"
                  aria-selected={false}
                  onClick={() => handleSelectCRM(result)}
                >
                  <div className="flex items-center justify-between gap-2">
                    <TruncateText title={result.display_name} className="font-medium text-sm text-foreground">
                      {result.display_name}
                    </TruncateText>
                    <Badge variant="outline" className="text-xs px-1.5 py-0 gap-1 flex-shrink-0">
                      {SOURCE_ICONS[result.source_table as AddressSourceTable]}
                      {SOURCE_LABELS[result.source_table as AddressSourceTable]}
                    </Badge>
                  </div>
                  {result.full_address && (
                    <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                      <MapPin aria-hidden="true" className="w-3 h-3 flex-shrink-0" />
                      <TruncateText title={result.full_address}>{result.full_address}</TruncateText>
                    </p>
                  )}
                </button>
              ))}
            </>
          )}

          {/* Mapbox Search Box Results */}
          {mapboxResults.length > 0 && (
            <>
              <div className="px-3 py-1.5 text-xs uppercase tracking-wider text-muted-foreground font-semibold bg-muted/30 border-b border-border/30">
                Mapbox Search Box
              </div>
              {mapboxResults.map((suggestion) => (
                <button
                  key={suggestion.id}
                  type="button"
                  className="w-full text-left px-3 py-2.5 max-sm:min-h-11 hover:bg-accent/50 transition-colors border-b border-border/30 last:border-0"
                  role="option"
                  aria-selected={false}
                  onClick={() => handleSelectMapbox(suggestion)}
                >
                  <div className="flex items-center gap-2">
                    <Navigation aria-hidden="true" className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                    <div className="min-w-0">
                      <TruncateText
                        title={suggestion.main_text}
                        className="font-medium text-sm text-foreground block"
                      >
                        {suggestion.main_text}
                      </TruncateText>
                      <TruncateText
                        as="p"
                        title={suggestion.secondary_text}
                        className="text-xs text-muted-foreground"
                      >
                        {suggestion.secondary_text}
                      </TruncateText>
                    </div>
                    <Badge variant="outline" className="text-xs px-1.5 py-0 flex-shrink-0">
                      {suggestion.type || 'local'}
                    </Badge>
                    {/* Etapa 316 do plano Mapbox: a origem do resultado precisa
                        ser visivel — com `auto` ligado o mesmo campo alterna entre
                        Google e Mapbox, e sem o rotulo nao da para saber qual
                        provedor respondeu (nem conferir a fatura). */}
                    <Badge
                      variant="secondary"
                      className="text-xs px-1.5 py-0 flex-shrink-0 uppercase"
                      title={suggestion.provider === 'google' ? 'Google Maps' : 'Mapbox'}
                    >
                      {suggestion.provider === 'google' ? 'GOOGLE' : 'MAPBOX'}
                    </Badge>
                  </div>
                </button>
              ))}
            </>
          )}
        </div>
          {mapboxResults.length > 0 && (
            <p className="px-3 py-1 text-xs text-muted-foreground/70 bg-muted/20 border-t border-border/30">
              © Mapbox © OpenStreetMap
            </p>
          )}
        </div>
      )}

      {open && debouncedSearch.length >= 2 && !isLoading && !hasResults && crmResults.length === 0 && (
        <div className="absolute z-50 w-full mt-1 bg-popover border border-border rounded-lg shadow-lg p-4">
          {searchFailure ? (
            <div className="flex items-start gap-2 text-left">
              <AlertTriangle aria-hidden="true"
                className={cn(
                  'w-4 h-4 mt-0.5 flex-shrink-0',
                  searchFailure.type === 'quota' ? 'text-destructive' : 'text-amber-500',
                )}
              />
              <div className="space-y-1">
                <p className="text-sm text-foreground">
                  {searchFailure.type === 'quota' ? 'Limite de busca atingido' : 'Busca indisponível'}
                </p>
                <p className="text-xs text-muted-foreground">{searchFailure.message}</p>
                {onUseTypedAddress && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="mt-1 gap-1.5"
                    onClick={() => {
                      onUseTypedAddress(inputValue.trim());
                      setOpen(false);
                    }}
                  >
                    <PencilLine aria-hidden="true" className="w-3.5 h-3.5" /> Usar o endereço como digitado
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="text-center space-y-1">
              <p className="text-sm text-muted-foreground">
                Nenhum resultado para “{debouncedSearch}”
              </p>
              <p className="text-xs text-muted-foreground">
                Tente incluir o número do imóvel ou o CEP.
              </p>
              {onUseTypedAddress && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="mt-1 gap-1.5"
                  onClick={() => {
                    onUseTypedAddress(inputValue.trim());
                    setOpen(false);
                  }}
                >
                  <PencilLine aria-hidden="true" className="w-3.5 h-3.5" /> Usar o endereço como digitado
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
