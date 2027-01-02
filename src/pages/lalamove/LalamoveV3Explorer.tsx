import { useState } from 'react';
import { useLalamoveActionMutation, useV3KeysStatus } from '@/hooks/useLalamove';
import type { LalamoveApiResponse } from '@/lib/lalamove-api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { jsonSemDadoDePessoa } from '@/lib/saidaSegura';
import { toast } from 'sonner';
import { Terminal, Play, Copy, RefreshCw } from 'lucide-react';

/**
 * Item 79 (AI-5.5): o Explorer mandava `action: 'v3'` com um caminho livre,
 * mas a passagem genérica para a API v3 depende do proxy externo que nunca foi
 * configurado — toda chamada voltava 501. A tela passa a oferecer as acoes
 * nomeadas que o gateway realmente atende (lalamove-gateway/route.ts, bloco
 * "REST v3"), com os parametros que cada uma exige.
 */
type Parametro = {
  chave: string;
  rotulo: string;
  placeholder: string;
  obrigatorio?: boolean;
};

type AcaoExplorer = {
  id: string;
  rotulo: string;
  metodo: 'GET' | 'POST';
  params: Parametro[];
  corpoExemplo?: string;
};

const ACOES: AcaoExplorer[] = [
  { id: 'cities', rotulo: 'GET cities — cidades e servicos', metodo: 'GET', params: [] },
  {
    id: 'order_get',
    rotulo: 'GET order_get — detalhe do pedido',
    metodo: 'GET',
    params: [{ chave: 'order_id', rotulo: 'Pedido (orderId)', placeholder: 'ex.: 1234567890', obrigatorio: true }],
  },
  {
    id: 'driver_location',
    rotulo: 'GET driver_location — posicao do motorista',
    metodo: 'GET',
    params: [{ chave: 'order_id', rotulo: 'Pedido (orderId)', placeholder: 'ex.: 1234567890', obrigatorio: true }],
  },
  {
    id: 'quote',
    rotulo: 'POST quote — cotacao',
    metodo: 'POST',
    params: [],
    corpoExemplo: JSON.stringify(
      {
        serviceType: 'MOTORCYCLE',
        language: 'pt_BR',
        stops: [
          { coordinates: { lat: '-23.5505', lng: '-46.6333' }, address: 'Origem' },
          { coordinates: { lat: '-23.5614', lng: '-46.6559' }, address: 'Destino' },
        ],
      },
      null,
      2,
    ),
  },
  {
    id: 'order_create',
    rotulo: 'POST order_create — cria o pedido',
    metodo: 'POST',
    params: [],
    corpoExemplo: JSON.stringify(
      {
        quotationId: 'COLE_O_ID_DA_COTACAO_AQUI',
        senderStopId: '1',
        receiverStopId: '2',
        contact: { stopId: '1', name: 'Remetente', phone: '+5511999999999' },
      },
      null,
      2,
    ),
  },
  {
    id: 'order_priority',
    rotulo: 'POST order_priority — taxa de prioridade',
    metodo: 'POST',
    params: [],
    corpoExemplo: JSON.stringify({ orderId: 'ID_DO_PEDIDO' }, null, 2),
  },
  {
    id: 'order_cancel',
    rotulo: 'POST order_cancel — cancela o pedido',
    metodo: 'POST',
    params: [],
    corpoExemplo: JSON.stringify({ orderId: 'ID_DO_PEDIDO', reason: 'teste do explorer' }, null, 2),
  },
];

const ACAO_PADRAO = ACOES[0];

export function LalamoveV3Explorer() {
  const acaoMutation = useLalamoveActionMutation();
  const chaves = useV3KeysStatus();
  const [acaoId, setAcaoId] = useState(ACAO_PADRAO.id);
  const [valores, setValores] = useState<Record<string, string>>({});
  const [corpo, setCorpo] = useState('');
  const [resultado, setResultado] = useState<LalamoveApiResponse | null>(null);

  const acao = ACOES.find((a) => a.id === acaoId) ?? ACAO_PADRAO;
  const faltando = acao.params.filter((p) => p.obrigatorio && !(valores[p.chave] ?? '').trim());

  const trocarAcao = (id: string) => {
    const proxima = ACOES.find((a) => a.id === id) ?? ACAO_PADRAO;
    setAcaoId(proxima.id);
    setValores({});
    setCorpo(proxima.corpoExemplo ?? '');
    setResultado(null);
  };

  const executar = async () => {
    if (faltando.length > 0) {
      toast.error(`Informe: ${faltando.map((p) => p.rotulo).join(', ')}`);
      return;
    }
    let corpoConvertido: unknown;
    if (acao.metodo === 'POST' && corpo.trim()) {
      try {
        corpoConvertido = JSON.parse(corpo);
      } catch {
        toast.error('Corpo JSON inválido');
        return;
      }
    }
    const params = Object.fromEntries(
      Object.entries(valores).filter(([, v]) => typeof v === 'string' && v.trim() !== ''),
    );
    try {
      const resposta = await acaoMutation.mutateAsync({ acao: acao.id, params, corpo: corpoConvertido });
      setResultado(resposta);
    } catch (erro) {
      toast.error(erro instanceof Error ? erro.message : 'Erro na chamada da API Lalamove');
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Terminal aria-hidden="true" className="h-4 w-4" />
          Explorador da API Lalamove
          {chaves.data ? (
            <Badge variant={chaves.data.configured ? 'secondary' : 'destructive'}>
              {chaves.data.configured ? 'chaves v3 configuradas' : 'chaves v3 ausentes'}
            </Badge>
          ) : null}
        </CardTitle>
        <CardDescription>
          Executa as acoes atendidas pela integracao (autenticacao e headers aplicados no servidor).
          Requer perfil administrador.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Select value={acao.id} onValueChange={trocarAcao}>
          <SelectTrigger aria-label="Acao da API Lalamove" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ACOES.map((a) => (
              <SelectItem key={a.id} value={a.id}>
                {a.rotulo}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {acao.params.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {acao.params.map((p) => (
              <label key={p.chave} className="space-y-1">
                <span className="text-xs text-muted-foreground">{p.rotulo}</span>
                <input
                  value={valores[p.chave] ?? ''}
                  onChange={(e) => setValores((prev) => ({ ...prev, [p.chave]: e.target.value }))}
                  placeholder={p.placeholder}
                  className="w-full h-9 rounded-md border bg-background px-3 font-mono text-sm"
                />
              </label>
            ))}
          </div>
        ) : null}

        {acao.metodo === 'POST' ? (
          <textarea
            aria-label="Corpo JSON da requisicao"
            value={corpo}
            onChange={(e) => setCorpo(e.target.value)}
            placeholder='{"key": "value"}'
            className="w-full h-40 font-mono text-sm p-3 rounded-lg border bg-muted/30"
          />
        ) : null}

        <Button onClick={executar} disabled={acaoMutation.isPending || faltando.length > 0} className="w-full sm:w-auto">
          {acaoMutation.isPending ? (
            <RefreshCw aria-hidden="true" className="h-4 w-4 animate-spin" />
          ) : (
            <Play aria-hidden="true" className="h-4 w-4" />
          )}
          Executar {acao.id}
        </Button>

        {resultado ? (
          <div className="relative">
            <Button
              aria-label="Copiar JSON da resposta"
              variant="ghost"
              size="icon"
              className="absolute top-2 right-2 h-7 w-7"
              onClick={() => {
                navigator.clipboard.writeText(JSON.stringify(jsonSemDadoDePessoa(resultado), null, 2));
                toast.success('Copiado!');
              }}
            >
              <Copy aria-hidden="true" className="h-3.5 w-3.5" />
            </Button>
            <pre className="bg-muted/50 rounded-lg p-4 text-xs overflow-x-auto max-h-96 font-mono">
              {JSON.stringify(resultado, null, 2)}
            </pre>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
