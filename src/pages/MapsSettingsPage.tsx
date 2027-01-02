import { useState } from 'react';
import {
  Layers,
  ShieldAlert,
  Zap,
  Loader2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { QueryState } from '@/components/ui/query-state';
import { ConfirmarDescarte } from '@/components/ui/confirmar-descarte';
import { PageHeader } from '@/components/layout/PageHeader';
import { useBloqueioDeSaida, useDirtyTracker, useGuardDeSaida } from '@/hooks/useDirtyTracker';
import { fmtMoney, providerLabel } from './mapsSettings/constantes';
import { formatDateTime } from '@/lib/format';
import { useMapsSettingsController } from './mapsSettings/useMapsSettingsController';
import { GeoFunctionMatrix } from './mapsSettings/GeoFunctionMatrix';
import { GeoUsageCards } from './mapsSettings/GeoUsageCards';
import { GeoParityCard } from './mapsSettings/GeoParityCard';

export default function MapsSettingsPage() {
  const navigate = useNavigate();
  const [confirmarDescarte, setConfirmarDescarte] = useState(false);
  const {
    canWrite,
    status,
    priceList,
    usage,
    latency,
    updateBudget,
    health,
    defaults,
    updateDefaults,
    rotateToken,
    geoFailed,
    geoError,
    retryGeo,
    defaultsEdits,
    setDefaultsEdits,
    healthResults,
    googleImplemented,
    latencyRows,
    settingsByFunction,
    budgetStatusByProvider,
    draftBudgets,
    patchBudget,
    functions,
    handleChangeProvider,
    handleChangeFallback,
    handleSaveBudget,
    handleSaveDefaults,
    usageByProvider,
    runHealth,
    usageByFunction,
    exportUsageCsv,
  } = useMapsSettingsController();

  // UX-127: sair da tela com teto/padrao editado e nao salvo pede confirmacao.
  // Compara o formulario efetivo (linha salva + edicoes) com a linha salva:
  // `defaults` e o resultado da query (com isLoading/error), entao compara-lo
  // direto com `{}` acusava alteracao pendente em toda visita a tela.
  const defaultsSalvos = defaults.data ?? null;
  const defaultsEfetivos = defaultsSalvos ? { ...defaultsSalvos, ...defaultsEdits } : defaultsEdits;
  const sujo = useDirtyTracker(defaultsEfetivos, defaultsSalvos ?? {});
  useGuardDeSaida(sujo);
  // Item 278: trocar de tela pelo menu tambem pergunta antes de perder os tetos.
  useBloqueioDeSaida(sujo, () => {
    setConfirmarDescarte(false);
    setDefaultsEdits({});
  });

  const pedirSaida = () => {
    if (sujo) {
      setConfirmarDescarte(true);
      return;
    }
    navigate('/settings');
  };

  return (
    <div className="container mx-auto py-6 space-y-6">
      <PageHeader
        titulo="Provedores de mapa"
        voltarRotulo="Configurações"
        onVoltar={pedirSaida}
        descricao="Escolha qual serviço de mapa e endereço o sistema usa. A troca vale imediatamente, sem deploy."
        aviso={
          !canWrite ? (
            <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
              Você está em modo leitura: só o administrador pode trocar provedor e editar tetos de orçamento.
            </p>
          ) : null
        }
      />

      {/* Saúde e orçamento por provedor */}
      {geoFailed && <QueryState isError error={geoError} onRetry={retryGeo} />}

      <div className="grid gap-4 md:grid-cols-2">
        {status.isLoading && <Skeleton className="h-40 w-full" />}
        {status.data?.providers.map((p) => {
          const budget = budgetStatusByProvider.get(p.provider);
          const used = usageByProvider.get(p.provider) ?? 0;
          return (
            <Card key={p.provider}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Layers aria-hidden="true" className="w-4 h-4" />
                    {providerLabel(p.provider)}
                  </CardTitle>
                  <Badge variant={p.configured && p.implemented ? 'default' : 'destructive'}>
                    {p.configured && p.implemented ? 'Operacional' : p.configured ? 'Só configurado' : 'Sem credencial'}
                  </Badge>
                </div>
                <CardDescription>
                  {budget ? `${fmtMoney(budget.spent)} de ${fmtMoney(budget.limit)} neste mês` : 'Sem consumo registrado neste mês'}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-muted-foreground text-xs">Requisições no mês</p>
                    <p className="font-semibold tabular-nums">{used.toLocaleString('pt-BR')}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs">Situação do teto</p>
                    <p className={`font-semibold ${budget?.blocked ? 'text-destructive' : budget?.warn ? 'text-amber-500' : ''}`}>
                      {budget?.blocked ? 'Bloqueado' : budget?.warn ? 'Perto do teto' : 'Dentro do teto'}
                    </p>
                  </div>
                </div>

                {/* Teste de saúde do provedor (etapa 67) */}
                <div className="space-y-2 border-t border-border/40 pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">Teste real de geocodificação</p>
                      {healthResults[p.provider] ? (
                        <p className="text-xs">
                          <span className="font-semibold tabular-nums">{healthResults[p.provider].latency} ms</span>
                          {' · '}
                          {healthResults[p.provider].details?.sku ?? '—'}
                          {' · '}
                          {healthResults[p.provider].details?.rate_limit_remaining != null
                            ? `${healthResults[p.provider].details?.rate_limit_remaining} req restantes/min`
                            : 'sem header de rate limit'}
                        </p>
                      ) : (
                        <p className="text-xs text-muted-foreground">Ainda não testado</p>
                      )}
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => runHealth(p.provider)}
                      disabled={health.isPending && health.variables === p.provider}
                    >
                      {health.isPending && health.variables === p.provider ? (
                        <Loader2 aria-hidden="true" className="w-3.5 h-3.5 mr-1 animate-spin" />
                      ) : (
                        <Zap aria-hidden="true" className="w-3.5 h-3.5 mr-1" />
                      )}
                      Testar {providerLabel(p.provider)}
                    </Button>
                  </div>
                  {healthResults[p.provider] && (
                    <p
                      className={`text-xs ${
                        healthResults[p.provider].status === 'ok'
                          ? 'text-green-600 dark:text-green-400'
                          : healthResults[p.provider].status === 'unknown'
                            ? 'text-muted-foreground'
                            : 'text-destructive'
                      }`}
                    >
                      {healthResults[p.provider].message}
                    </p>
                  )}
                </div>
                {draftBudgets[p.provider] && (
                  <div className="space-y-2 border-t border-border/40 pt-3">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label htmlFor={`limit-${p.provider}`} className="text-xs">Teto mensal (US$)</Label>
                        <Input
                          id={`limit-${p.provider}`}
                          type="number"
                          step="0.01"
                          min="0"
                          value={draftBudgets[p.provider].monthly_limit_usd}
                          onChange={(e) => patchBudget(p.provider, { monthly_limit_usd: Number(e.target.value) })}
                          disabled={!canWrite}
                        />
                      </div>
                      <div>
                        <Label htmlFor={`alert-${p.provider}`} className="text-xs">Alerta em (%)</Label>
                        <Input
                          id={`alert-${p.provider}`}
                          type="number"
                          min="1"
                          max="100"
                          value={draftBudgets[p.provider].alert_at_pct}
                          onChange={(e) => patchBudget(p.provider, { alert_at_pct: Number(e.target.value) })}
                          disabled={!canWrite}
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Switch
                          id={`hard-${p.provider}`}
                          checked={draftBudgets[p.provider].hard_stop}
                          onCheckedChange={(checked) => patchBudget(p.provider, { hard_stop: checked })}
                          disabled={!canWrite}
                        />
                        <Label htmlFor={`hard-${p.provider}`} className="text-xs">
                          Parar de chamar ao atingir o teto
                        </Label>
                      </div>
                      <Button size="sm" onClick={() => handleSaveBudget(p.provider)} disabled={updateBudget.isPending || !canWrite}>
                        Salvar
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Padrões globais de geofence e notificação (etapa 90) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <ShieldAlert aria-hidden="true" className="w-4 h-4" /> Padrões de aviso do rastreio
          </CardTitle>
          <CardDescription>
            Valem para todo pedido novo. O pedido pode definir um valor próprio no campo avançado; quando não define, é este que o
            sistema usa para decidir quando avisar o cliente.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {defaults.isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : !defaults.data ? (
            <p className="text-sm text-muted-foreground">
              Sem linha de padrões globais no banco — o rastreio usa os valores de fábrica. Salve uma vez para criar a configuração.
            </p>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor="def-approach-radius">Raio de aproximação (m)</Label>
                  <Input
                    id="def-approach-radius"
                    type="number"
                    min={0}
                    value={defaultsEdits.approach_radius_m ?? defaults.data.approach_radius_m}
                    onChange={(e) => setDefaultsEdits((p) => ({ ...p, approach_radius_m: Number(e.target.value) }))}
                    disabled={!canWrite}
                  />
                  <p className="text-xs text-muted-foreground">Distância do motorista ao ponto que dispara “chegando”.</p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="def-approach-eta">ETA de aproximação (min)</Label>
                  <Input
                    id="def-approach-eta"
                    type="number"
                    min={0}
                    value={defaultsEdits.approach_eta_min ?? defaults.data.approach_eta_min}
                    onChange={(e) => setDefaultsEdits((p) => ({ ...p, approach_eta_min: Number(e.target.value) }))}
                    disabled={!canWrite}
                  />
                  <p className="text-xs text-muted-foreground">Tempo estimado ao ponto que também dispara o aviso.</p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="def-arrived-radius">Raio de chegada (m)</Label>
                  <Input
                    id="def-arrived-radius"
                    type="number"
                    min={0}
                    value={defaultsEdits.arrived_radius_m ?? defaults.data.arrived_radius_m}
                    onChange={(e) => setDefaultsEdits((p) => ({ ...p, arrived_radius_m: Number(e.target.value) }))}
                    disabled={!canWrite}
                  />
                  <p className="text-xs text-muted-foreground">Distância que conta como “chegou no local”.</p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="def-off-route">Tolerância fora de rota (m)</Label>
                  <Input
                    id="def-off-route"
                    type="number"
                    min={0}
                    value={defaultsEdits.off_route_threshold_m ?? defaults.data.off_route_threshold_m}
                    onChange={(e) => setDefaultsEdits((p) => ({ ...p, off_route_threshold_m: Number(e.target.value) }))}
                    disabled={!canWrite}
                  />
                  <p className="text-xs text-muted-foreground">Acima disso o motorista é considerado fora do trajeto.</p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="def-quiet-start">Início do horário silencioso</Label>
                  <Input
                    id="def-quiet-start"
                    type="time"
                    value={defaultsEdits.quiet_hours_start ?? defaults.data.quiet_hours_start}
                    onChange={(e) => setDefaultsEdits((p) => ({ ...p, quiet_hours_start: e.target.value }))}
                    disabled={!canWrite}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="def-quiet-end">Fim do horário silencioso</Label>
                  <Input
                    id="def-quiet-end"
                    type="time"
                    value={defaultsEdits.quiet_hours_end ?? defaults.data.quiet_hours_end}
                    onChange={(e) => setDefaultsEdits((p) => ({ ...p, quiet_hours_end: e.target.value }))}
                    disabled={!canWrite}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="def-quiet-tz">Fuso do horário</Label>
                  <Input
                    id="def-quiet-tz"
                    value={defaultsEdits.quiet_hours_tz ?? defaults.data.quiet_hours_tz}
                    onChange={(e) => setDefaultsEdits((p) => ({ ...p, quiet_hours_tz: e.target.value }))}
                    disabled={!canWrite}
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-lg border p-3">
                <Switch
                  id="def-notify-delivery"
                  checked={defaultsEdits.notify_delivery_contact ?? defaults.data.notify_delivery_contact}
                  onCheckedChange={(checked) => setDefaultsEdits((p) => ({ ...p, notify_delivery_contact: checked }))}
                  disabled={!canWrite}
                />
                <div>
                  <Label htmlFor="def-notify-delivery">Avisar o contato de entrega por padrão</Label>
                  <p className="text-xs text-muted-foreground">
                    Desligado, só quem retira é avisado. Cada pedido pode ligar isso individualmente.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <p className="text-xs text-muted-foreground">
                  {defaults.data.updated_by
                    ? `Última alteração em ${formatDateTime(defaults.data.updated_at)}.`
                    : 'Ainda não foi alterado desde a instalação.'}
                </p>
                <Button size="sm" onClick={handleSaveDefaults} disabled={updateDefaults.isPending || !canWrite}>
                  {updateDefaults.isPending ? <Loader2 aria-hidden="true" className="w-3.5 h-3.5 mr-1 animate-spin" /> : null}
                  Salvar padrões
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <GeoFunctionMatrix
        isLoading={status.isLoading}
        functions={functions}
        settingsByFunction={settingsByFunction}
        canWrite={canWrite}
        googleImplemented={googleImplemented}
        onChangeProvider={handleChangeProvider}
        onChangeFallback={handleChangeFallback}
      />
      <GeoUsageCards
        priceList={priceList}
        usage={usage}
        usageByFunction={usageByFunction}
        exportUsageCsv={exportUsageCsv}
      />
      {canWrite && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <ShieldAlert aria-hidden="true" className="w-4 h-4" /> Credencial da Mapbox
            </CardTitle>
            <CardDescription>
              O token de servidor que desenha o mapa e calcula rota tem validade. Cunhar um novo
              substitui o antigo; revogar sem cunhar derruba o mapa na hora. Sempre rode a
              simulação antes.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground">
              A função cunha o token novo e devolve o valor <strong>uma única vez</strong>; ela não
              grava o secret. Depois de cunhar, copie o valor da resposta e rode o comando
              <code className="mx-1">supabase secrets set MAPBOX_SERVER_TOKEN=…</code>
              que a própria resposta traz. Até isso ser feito, o mapa continua usando o token antigo.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={rotateToken.isPending}
                onClick={() =>
                  rotateToken.mutate(
                    { action: 'rotate-mapbox-token', dry_run: true },
                    {
                      onSuccess: (r) =>
                        toast.success(
                          r.would_change === false
                            ? 'Nada a fazer: o token atual confere com a Mapbox.'
                            : 'Simulação ok: há mudança a aplicar.',
                        ),
                      onError: (e: Error) => toast.error(`Simulação falhou: ${e.message}`),
                    },
                  )
                }
              >
                {rotateToken.isPending && <Loader2 aria-hidden="true" className="w-4 h-4 mr-2 animate-spin" />}
                Simular rotação
              </Button>
              <Button
                disabled={rotateToken.isPending}
                onClick={() =>
                  rotateToken.mutate(
                    { action: 'rotate-mapbox-token' },
                    {
                      onSuccess: () => toast.success('Token cunhado. Copie o valor e rode o comando mostrado para gravar o secret.'),
                      onError: (e: Error) => toast.error(`Rotação falhou: ${e.message}`),
                    },
                  )
                }
              >
                {rotateToken.isPending && <Loader2 aria-hidden="true" className="w-4 h-4 mr-2 animate-spin" />}
                Cunhar novo token
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              O botão só cunha: ninguém grava o secret automaticamente. Use-o apenas quando puder
              rodar o comando da resposta na hora — do contrário a chave fica solta na conta.
            </p>
          </CardContent>
        </Card>
      )}

      <GeoParityCard status={status} latency={latency} latencyRows={latencyRows} />
      <ConfirmarDescarte
        open={confirmarDescarte}
        onOpenChange={setConfirmarDescarte}
        onDescartar={() => {
          setConfirmarDescarte(false);
          navigate('/settings');
        }}
      />
    </div>
  );
}