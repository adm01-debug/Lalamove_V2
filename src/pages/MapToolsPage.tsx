import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useSearchParamsState } from '@/hooks/useSearchParamsState';
import { Route, Clock, Navigation, Image, Layers, MapPin, Target, Search, Waypoints } from 'lucide-react';
import { OptimizationTab } from './map-tools/OptimizationTab';
import { MatrixTab } from './map-tools/MatrixTab';
import { IsochroneTab } from './map-tools/IsochroneTab';
import { MapMatchingTab } from './map-tools/MapMatchingTab';
import { StaticImageTab } from './map-tools/StaticImageTab';
import { TilequeryTab } from './map-tools/TilequeryTab';
import { GeocodingTab } from './map-tools/GeocodingTab';
import { RouteTab } from './map-tools/RouteTab';

export default function MapToolsPage() {
  // UX-154: a aba aberta vive na URL (`?aba=`), para o F5 e o link copiado
  // reabrirem a mesma secao em vez de voltar sempre para a primeira.
  const [aba, setAba] = useSearchParamsState<string>('aba', 'optimization', ['optimization', 'matrix', 'route', 'geocoding', 'isochrone', 'map-matching', 'static-image', 'tilequery'] as const);

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-5xl">
      <div>
        <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <Layers aria-hidden="true" className="w-6 h-6 text-primary" />
          Ferramentas de Mapa
        </h2>
        <p className="text-muted-foreground">
          Todas as capacidades da API Mapbox disponíveis para logística
        </p>
      </div>
      <Tabs value={aba} onValueChange={setAba} className="space-y-4">
        <TabsList className="flex-wrap h-auto gap-1">
          <TabsTrigger value="geocoding" className="gap-1.5"><Search aria-hidden="true" className="w-3.5 h-3.5" /> Geocodificação</TabsTrigger>
          <TabsTrigger value="route" className="gap-1.5"><Waypoints aria-hidden="true" className="w-3.5 h-3.5" /> Rota</TabsTrigger>
          <TabsTrigger value="optimization" className="gap-1.5"><Route aria-hidden="true" className="w-3.5 h-3.5" /> Otimização</TabsTrigger>
          <TabsTrigger value="matrix" className="gap-1.5"><Target aria-hidden="true" className="w-3.5 h-3.5" /> Matriz</TabsTrigger>
          <TabsTrigger value="isochrone" className="gap-1.5"><Clock aria-hidden="true" className="w-3.5 h-3.5" /> Isócronas</TabsTrigger>
          <TabsTrigger value="map-matching" className="gap-1.5"><Navigation aria-hidden="true" className="w-3.5 h-3.5" /> Map Matching</TabsTrigger>
          <TabsTrigger value="static-image" className="gap-1.5"><Image aria-hidden="true" className="w-3.5 h-3.5" /> Imagem Estática</TabsTrigger>
          <TabsTrigger value="tilequery" className="gap-1.5"><MapPin aria-hidden="true" className="w-3.5 h-3.5" /> Tilequery</TabsTrigger>
        </TabsList>
        <TabsContent value="geocoding"><GeocodingTab /></TabsContent>
        <TabsContent value="route"><RouteTab /></TabsContent>
        <TabsContent value="optimization"><OptimizationTab /></TabsContent>
        <TabsContent value="matrix"><MatrixTab /></TabsContent>
        <TabsContent value="isochrone"><IsochroneTab /></TabsContent>
        <TabsContent value="map-matching"><MapMatchingTab /></TabsContent>
        <TabsContent value="static-image"><StaticImageTab /></TabsContent>
        <TabsContent value="tilequery"><TilequeryTab /></TabsContent>
      </Tabs>
    </div>
  );
}
