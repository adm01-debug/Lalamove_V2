import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { Image, Loader2, Download, Copy } from 'lucide-react';
import { useMapboxStaticImage } from '@/hooks/useMapbox';
import { StaticMapImage } from '@/components/map/StaticMapImage';

export function StaticImageTab() {
  const mutation = useMapboxStaticImage();
  const [lng, setLng] = useState(-46.6544);
  const [lat, setLat] = useState(-23.5629);
  const [zoom, setZoom] = useState(13);
  const [width, setWidth] = useState(800);
  const [height, setHeight] = useState(500);
  const [style, setStyle] = useState('dark-v11');

  const handleGenerate = () => {
    mutation.mutate(
      {
        lng,
        lat,
        zoom,
        width,
        height,
        style,
        retina: true,
        markers: [{ lng, lat, color: 'f44336', label: 'a' }],
      },
      {
        onSuccess: () => toast.success('Imagem gerada!'),
        onError: (e) => toast.error('Erro', { description: e.message }),
      },
    );
  };
  const result = mutation.data;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Image aria-hidden="true" className="w-4 h-4 text-primary" />
            Imagem Estática do Mapa
          </CardTitle>
          <CardDescription>
            Gera uma imagem PNG do mapa para relatórios, notificações ou compartilhamento.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label className="text-xs" htmlFor="simg-latitude">Latitude</Label>
              <Input id="simg-latitude"
                type="number"
                step="any"
                value={lat}
                onChange={(e) => setLat(parseFloat(e.target.value) || 0)}
                className="font-mono text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs" htmlFor="simg-longitude">Longitude</Label>
              <Input id="simg-longitude"
                type="number"
                step="any"
                value={lng}
                onChange={(e) => setLng(parseFloat(e.target.value) || 0)}
                className="font-mono text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs" htmlFor="simg-zoom">Zoom</Label>
              <Input id="simg-zoom"
                type="number"
                value={zoom}
                onChange={(e) => setZoom(parseInt(e.target.value) || 12)}
                className="text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs" htmlFor="simg-largura-px">Largura (px)</Label>
              <Input id="simg-largura-px"
                type="number"
                value={width}
                onChange={(e) => setWidth(parseInt(e.target.value) || 600)}
                className="text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs" htmlFor="simg-altura-px">Altura (px)</Label>
              <Input id="simg-altura-px"
                type="number"
                value={height}
                onChange={(e) => setHeight(parseInt(e.target.value) || 400)}
                className="text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs" id="simg-estilo">Estilo</Label>
              <Select value={style} onValueChange={setStyle}>
                <SelectTrigger aria-labelledby="simg-estilo">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="dark-v11">Dark</SelectItem>
                  <SelectItem value="light-v11">Light</SelectItem>
                  <SelectItem value="streets-v12">Streets</SelectItem>
                  <SelectItem value="satellite-streets-v12">Satélite</SelectItem>
                  <SelectItem value="outdoors-v12">Outdoors</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button onClick={handleGenerate} disabled={mutation.isPending} className="gap-2">
            {mutation.isPending ? (
              <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin" />
            ) : (
              <Image aria-hidden="true" className="w-4 h-4" />
            )}
            Gerar Imagem
          </Button>
        </CardContent>
      </Card>
      {(result?.image || mutation.isPending) && (
        <Card className="border-primary/30">
          <CardHeader>
            <CardTitle className="text-base">
              {mutation.isPending
                ? "Gerando imagem…"
                : `Imagem Gerada (${result?.width}×${result?.height})`}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <StaticMapImage
              image={result?.image}
              width={result?.width ?? width}
              height={result?.height ?? height}
              alt="Mapa estático"
              carregando={mutation.isPending}
              className="border-border/50"
            />
            {result?.image && (
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="gap-1" asChild>
                  <a href={result.image} download="map-image.png">
                    <Download aria-hidden="true" className="w-3.5 h-3.5" /> Download PNG
                  </a>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1"
                  onClick={() => {
                    navigator.clipboard.writeText(result.image);
                    toast.success('Base64 copiado!');
                  }}
                >
                  <Copy aria-hidden="true" className="w-3.5 h-3.5" /> Copiar Base64
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
