import { useState } from 'react';
import { useLalamoveConfigSync } from '@/hooks/useLalamoveConfig';
import { useLalamoveStatus, useLalamoveUser, useWallet, useUpdateUapiToken, useV3KeysStatus, useRefreshUapiToken, useWalletHistory, useVehicles, useServiceAreas } from '@/hooks/useLalamove';
import { Button } from '@/components/ui/button';
import { UapiTokenPairForm } from '@/components/lalamove/UapiTokenPairForm';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import { Wallet, Wifi, WifiOff, User, RefreshCw, Key, Clock, Shield, Zap, CheckCircle2, XCircle, History, ChevronLeft, ChevronRight, Truck, MapPin } from 'lucide-react';
import { LalamoveV3Explorer } from './lalamove/LalamoveV3Explorer';
import { UapiSnapshotBadge } from '@/components/lalamove/UapiSnapshotBadge';
import { QueryState } from '@/components/ui/query-state';
import { formatCurrency, formatDateTime } from '@/lib/format';

interface Transaction {
  id: string;
  description?: string;
  remark?: string;
  flow_type_name?: string;
  created_at?: string;
  create_time?: number;
  amount_fen?: number;
  amount?: number;
  balance_fen?: number;
}

export default function LalamoveSettingsPage() {
  // Item 554: descobre no servidor se a Lalamove esta configurada.
  useLalamoveConfigSync();
  const { data: status, isLoading: statusLoading, isError: statusFailed, error: statusError, refetch: refetchStatus } = useLalamoveStatus();
  const { data: user } = useLalamoveUser();
  const { data: wallet } = useWallet();
  const updateToken = useUpdateUapiToken();
  const v3Keys = useV3KeysStatus();
  const refreshToken = useRefreshUapiToken();
  const [newToken, setNewToken] = useState('');
  const [newRefreshToken, setNewRefreshToken] = useState('');
  const [tokenErrors, setTokenErrors] = useState<{ access?: string; refresh?: string }>({});
  const [walletPage, setWalletPage] = useState(1);
  const { data: walletHistory, isLoading: historyLoading, isError: historyError, error: historyErrorObj, refetch: refetchHistory } = useWalletHistory(walletPage);
  const { data: vehiclesData, isLoading: vehiclesLoading, isError: vehiclesError, refetch: refetchVehicles } = useVehicles();
  const { data: serviceAreasData, isLoading: areasLoading, isError: areasError, refetch: refetchAreas } = useServiceAreas();

  const userData = user as Record<string, unknown> | undefined;

  const v3Ok = status?.v3?.ok;
  const uapiOk = status?.uapi?.ok;

  const handleUpdateToken = async () => {
    const erros = {
      access: newToken.trim() ? undefined : 'Access token não pode ser vazio',
      refresh: newRefreshToken.trim() ? undefined : 'Refresh token não pode ser vazio',
    };
    if (erros.access || erros.refresh) {
      setTokenErrors(erros);
      return;
    }
    setTokenErrors({});
    try {
      const result = await updateToken.mutateAsync({ token: newToken.trim(), refreshToken: newRefreshToken.trim() });
      if (result.ok) {
        toast.success(result.message || 'Sessão UAPI atualizada com sucesso!');
        setNewToken('');
        setNewRefreshToken('');
      } else {
        toast.error(result.message || 'Token inválido ou expirado.');
      }
    } catch (error) {
      toast.error(
        error instanceof Error && error.message
          ? `Erro ao atualizar token: ${error.message}`
          : 'Erro ao atualizar token.',
      );
    }
  };

  const handleRefreshToken = async () => {
    try {
      const result = await refreshToken.mutateAsync();
      if (result.ok) {
        toast.success('Token renovado automaticamente!');
      } else {
        toast.warning('Não foi possível renovar. Cole um novo token manualmente.');
      }
    } catch {
      toast.error('Erro ao renovar token');
    }
  };

  const transactions = walletHistory?.items ?? [];

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-4xl">
      <div>
        <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <Zap aria-hidden="true" className="w-6 h-6 text-primary" />
          Lalamove — Configurações
        </h2>
        <p className="text-muted-foreground">Gerenciamento das conexões com as APIs da Lalamove</p>
      </div>

      {statusFailed && <QueryState isError error={statusError} onRetry={refetchStatus} />}

      {/* Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              {v3Ok ? <CheckCircle2 aria-hidden="true" className="h-4 w-4 text-primary" /> : <XCircle aria-hidden="true" className="h-4 w-4 text-destructive" />}
              API v3 (Oficial)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Badge variant={v3Ok ? 'default' : 'destructive'} className="text-sm">
              {statusLoading ? 'Verificando...' : v3Ok ? 'Conectado' : 'Erro'}
            </Badge>
            {status?.v3?.apiKeyPreview && (
              <p className="text-xs text-muted-foreground mt-2">
                Key: <code className="bg-muted px-1 rounded">{status.v3.apiKeyPreview}</code>
              </p>
            )}
            <p className="text-xs text-muted-foreground mt-1">Auth: HMAC-SHA256 (permanente)</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              {uapiOk ? <Wifi aria-hidden="true" className="h-4 w-4 text-primary" /> : <WifiOff aria-hidden="true" className="h-4 w-4 text-destructive" />}
              UAPI (Web Session)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Badge variant={uapiOk ? 'default' : 'destructive'} className="text-sm">
              {statusLoading ? 'Verificando...' : uapiOk ? 'Conectado' : 'Token Expirado'}
            </Badge>
            {status?.uapi?.tokenPreview && (
              <p className="text-xs text-muted-foreground mt-2">
                Token: <code className="bg-muted px-1 rounded">{status.uapi.tokenPreview}</code>
              </p>
            )}
            {status?.uapi?.username && (
              <p className="text-xs text-muted-foreground mt-1">Usuário: {status.uapi.username}</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <Wallet aria-hidden="true" className="h-4 w-4" />
              Saldo Carteira
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-foreground">
              {wallet?.formatted ?? '—'}
            </p>
            <UapiSnapshotBadge info={wallet?.freshness} className="mt-2" />
          </CardContent>
        </Card>
      </div>

      {/* User Info */}
      {user && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <User aria-hidden="true" className="h-4 w-4" />
              Perfil UAPI
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm space-y-1">
            <p><span className="text-muted-foreground">Nome:</span> {String(userData?.nickname || userData?.real_name || '—')}</p>
            <p><span className="text-muted-foreground">Email:</span> {String(userData?.email || '—')}</p>
          </CardContent>
        </Card>
      )}

      {/* Session Details */}
      {status?.uapi?.session && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Shield aria-hidden="true" className="h-4 w-4" />
              Sessão UAPI
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <span className="text-muted-foreground">Device ID:</span>{' '}
                <code className="text-xs bg-muted px-1.5 py-0.5 rounded">{status.uapi.session.device_id}</code>
              </div>
              <div className="flex items-center gap-1">
                <Clock aria-hidden="true" className="h-3 w-3 text-muted-foreground" />
                <span className="text-muted-foreground">Último uso:</span>{' '}
                {formatDateTime(status.uapi.session.last_used_at)}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Refresh UAPI Token */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <RefreshCw aria-hidden="true" className="h-4 w-4" />
            Renovar Token UAPI
          </CardTitle>
          <CardDescription>
            Tente renovar automaticamente usando o refresh_token armazenado. Se falhar, cole um novo token manualmente.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button onClick={handleRefreshToken} disabled={refreshToken.isPending} variant="outline" className="w-full sm:w-auto">
            {refreshToken.isPending ? (
              <>
                <RefreshCw aria-hidden="true" className="h-4 w-4 mr-2 animate-spin" />
                Renovando...
              </>
            ) : (
              <>
                <RefreshCw aria-hidden="true" className="h-4 w-4 mr-2" />
                Renovar Automaticamente
              </>
            )}
          </Button>

          <div className="border-t border-border pt-4 space-y-3">
            <p className="text-sm text-muted-foreground">
              Ou cole o par access token + refresh token (ação <code className="text-xs bg-muted px-1.5 py-0.5 rounded">set-token</code>, requer perfil admin). A sessão anterior é desativada.
            </p>
            <UapiTokenPairForm
              accessToken={newToken}
              refreshToken={newRefreshToken}
              onAccessTokenChange={(v) => { setNewToken(v); setTokenErrors((atual) => ({ ...atual, access: undefined })); }}
              onRefreshTokenChange={(v) => { setNewRefreshToken(v); setTokenErrors((atual) => ({ ...atual, refresh: undefined })); }}
              onSubmit={handleUpdateToken}
              accessError={tokenErrors.access}
              refreshError={tokenErrors.refresh}
              isPending={updateToken.isPending}
              accessPlaceholder="Cole o novo access token aqui..."
              submitLabel="Atualizar"
              pendingLabel="Atualizando"
              layout="inline"
            />
          </div>
        </CardContent>
      </Card>

      {/* Chaves da API v3 — secrets do projeto, não graváveis pela tela */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Key aria-hidden="true" className="h-4 w-4" />
            Credenciais API V3
          </CardTitle>
          <CardDescription>
            API Key e Secret do Partner Portal Lalamove (HMAC). São lidas direto das variáveis do
            projeto, portanto não são gravadas por esta tela.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {v3Keys.isLoading ? (
              <span className="text-muted-foreground">Verificando...</span>
            ) : v3Keys.data?.configured ? (
              <>
                <CheckCircle2 aria-hidden="true" className="h-4 w-4 text-primary" />
                <span className="text-foreground">Configuradas</span>
                {v3Keys.data.apiKeyPreview && (
                  <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                    {v3Keys.data.apiKeyPreview}
                  </code>
                )}
              </>
            ) : (
              <>
                <XCircle aria-hidden="true" className="h-4 w-4 text-destructive" />
                <span className="text-destructive">
                  Não configuradas — cotação e pedido v3 não funcionam
                </span>
              </>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            Quando a Lalamove emitir um par novo, a troca é feita pelos secrets do projeto e passa a
            valer no próximo deploy. Peça ao responsável técnico para atualizar o secret
            correspondente (esta tela nunca recebe o segredo).
          </p>
        </CardContent>
      </Card>

      {/* Wallet History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <History aria-hidden="true" className="h-4 w-4" />
            Histórico de Transações
          </CardTitle>
          <CardDescription>Extrato da carteira Lalamove (UAPI)</CardDescription>
        </CardHeader>
        <CardContent>
          {historyError ? (
            <QueryState isError error={historyErrorObj} onRetry={refetchHistory} errorText="Não foi possível carregar o extrato da carteira." />
          ) : historyLoading ? (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : transactions.length > 0 ? (
            <div className="space-y-2">
              {(transactions as Transaction[]).map((tx, i) => (
                <div key={tx.id || i} className="flex items-center justify-between p-3 rounded-lg border border-border/50 hover:bg-muted/30 transition-colors">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-foreground truncate">
                      {tx.description || tx.remark || tx.flow_type_name || 'Transação'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {tx.created_at || tx.create_time !== undefined
                        ? formatDateTime(tx.created_at || (tx.create_time || 0) * 1000)
                        : '—'}
                    </p>
                  </div>
                  <div className="text-right ml-3">
                    <p className={`text-sm font-semibold ${
                      (tx.amount_fen || tx.amount || 0) >= 0 ? 'text-primary' : 'text-destructive'
                    }`}>
                      {formatCurrency((tx.amount_fen || tx.amount || 0) / 100)}
                    </p>
                    {tx.balance_fen != null && (
                      <p className="text-xs text-muted-foreground">
                        Saldo: {formatCurrency(tx.balance_fen / 100)}
                      </p>
                    )}
                  </div>
                </div>
              ))}

            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-6">
              {walletPage > 1
                ? `Nenhuma transação na página ${walletPage}.`
                : 'Nenhuma transação encontrada. Verifique se o token UAPI está ativo.'}
            </p>
          )}

          {/* A navegação fica fora dos ramos de sucesso/vazio/erro: numa página
              vazia ou com falha, sem ela o operador não volta à anterior. */}
          {!historyLoading && (
            <div className="flex items-center justify-between pt-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setWalletPage(p => Math.max(1, p - 1))}
                disabled={walletPage <= 1}
              >
                <ChevronLeft aria-hidden="true" className="h-4 w-4 mr-1" />
                Anterior
              </Button>
              <span className="text-sm text-muted-foreground">Página {walletPage}</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setWalletPage(p => p + 1)}
                disabled={transactions.length < 20}
              >
                Próxima
                <ChevronRight aria-hidden="true" className="h-4 w-4 ml-1" />
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Vehicles (UAPI) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Truck aria-hidden="true" className="h-4 w-4" />
            Veículos Disponíveis (UAPI)
          </CardTitle>
          <CardDescription>Tipos de veículos disponíveis na plataforma Lalamove</CardDescription>
        </CardHeader>
        <CardContent>
          {vehiclesError ? (
            <QueryState isError onRetry={refetchVehicles} errorText="Não foi possível carregar os veículos." />
          ) : vehiclesLoading ? (
            <div className="space-y-2">
              {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : vehiclesData && vehiclesData.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {vehiclesData.map((vehicle) => (
                <div key={vehicle.id} className="flex items-center gap-3 p-2.5 rounded-lg border border-border/50 hover:bg-muted/30 transition-colors">
                  <div className="h-8 w-8 rounded-md bg-primary/10 flex items-center justify-center text-sm">🚗</div>
                  <div className="min-w-0 flex-1">
                    <p title={vehicle.name} className="text-sm font-medium text-foreground truncate">{vehicle.name}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {vehicle.description || `ID: ${vehicle.id}`}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">Nenhum veículo encontrado. Verifique se o token UAPI está ativo.</p>
          )}
        </CardContent>
      </Card>

      {/* Service Areas (UAPI) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <MapPin aria-hidden="true" className="h-4 w-4" />
            Áreas de Serviço (UAPI)
          </CardTitle>
          <CardDescription>Regiões atendidas pela Lalamove</CardDescription>
        </CardHeader>
        <CardContent>
          {areasError ? (
            <QueryState isError onRetry={refetchAreas} errorText="Não foi possível carregar as áreas de atendimento." />
          ) : areasLoading ? (
            <div className="space-y-2">
              {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : serviceAreasData && serviceAreasData.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {serviceAreasData.map((area) => (
                <div key={area.id} className="flex items-center gap-2 p-2 rounded-lg border border-border/50">
                  <MapPin aria-hidden="true" className="h-3.5 w-3.5 text-primary shrink-0" />
                  <div className="min-w-0">
                    <p title={area.name} className="text-sm font-medium text-foreground truncate">{area.name}</p>
                    <p className="text-xs text-muted-foreground">ID: {area.id}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">Nenhuma área encontrada. Verifique se o token UAPI está ativo.</p>
          )}
        </CardContent>
      </Card>

      {/* V3 API Explorer */}
      <LalamoveV3Explorer />
    </div>
  );
}
