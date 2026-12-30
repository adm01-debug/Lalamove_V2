import { useState, useMemo } from 'react';
import { useFuseSearchWithMatches } from '@/hooks/useFuseSearch';
import { bucketsPorHora } from '@/hooks/rateLimitChart';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, Ban, Check, Clock, Globe, Activity, Plus, Trash2, AlertTriangle, Loader2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Button } from '@/components/ui/button';
import { SearchInputWithHelp } from '@/components/ui/search-help-tooltip';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { useRateLimiting } from '@/hooks/useRateLimiting';
import { PermissionGate } from '@/components/auth/PermissionGate';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { BlockIPDialog, WhitelistDialog } from './ratelimit/RateLimitDialogs';
import { QueryState } from '@/components/ui/query-state';
import { useSearchParamsState } from '@/hooks/useSearchParamsState';
import { validateIpOrCidr } from '@/lib/ipValidation';

export default function RateLimitDashboardPage() {
  const [aba, setAba] = useSearchParamsState<string>('aba', 'blocked', ['blocked', 'whitelist', 'logs'] as const);
  const {
    rateLimitLogs,
    rateLimitWindow,
    logsPage,
    page,
    pageSize,
    setPage,
    blockedIPs,
    ipWhitelist,
    stats,
    isLoading,
    isError,
    error,
    refetch,
    blockIP,
    isBlocking,
    unblockIP,
    addToWhitelist,
    isAddingToWhitelist,
    removeFromWhitelist,
    toggleWhitelist,
  } = useRateLimiting();

  const [searchTerm, setSearchTerm] = useState('');
  const [showBlockDialog, setShowBlockDialog] = useState(false);
  const [showWhitelistDialog, setShowWhitelistDialog] = useState(false);
  const [blockData, setBlockData] = useState({ ip: '', reason: '', duration: '24h', isPermanent: false });
  const [whitelistData, setWhitelistData] = useState({ ip: '', description: '', cidrRange: '' });
  const [blockErrors, setBlockErrors] = useState<Record<string, string>>({});
  const [whitelistErrors, setWhitelistErrors] = useState<Record<string, string>>({});

  // Preparar dados para o gráfico
  // Etapa 252: buckets horarios reais da janela de 24h, somando request_count.
  const chartData = useMemo(() => bucketsPorHora(rateLimitWindow ?? []), [rateLimitWindow]);

  // Etapa 253: `rate_limit_logs` so recebe linha quando a edge RECUSA uma
  // requisicao, entao toda linha tem `blocked = true` e o KPI "Bloqueados"
  // devolvia exatamente o mesmo numero do total. A janela de 24h ja vem
  // calculada para o grafico, entao o segundo KPI passa a mostrar recusas 24h.
  const recusas24h = useMemo(
    () => chartData.reduce((soma, bucket) => soma + bucket.requests, 0),
    [chartData],
  );

  // Fuzzy search with Fuse.js for blocked IPs - with match highlighting
  const blockedIPSearchKeys = useMemo(() => ['ip_address', 'reason'], []);
  const blockedIPSearchResults = useFuseSearchWithMatches(blockedIPs || [], blockedIPSearchKeys, searchTerm);
  const filteredBlockedIPs = searchTerm.trim() 
    ? blockedIPSearchResults.map(r => ({ ...r.item, _matches: r.matches }))
    : (blockedIPs || []);

  const handleBlockIP = () => {
    if (!blockData.ip || !blockData.reason) return;

    // `blocked_ips.ip_address` e INET: um valor livre chega ao banco e volta
    // como erro cru de cast na cara do admin.
    const ip = validateIpOrCidr(blockData.ip);
    if (!ip.ok) { setBlockErrors({ ip: ip.error }); return; }
    setBlockErrors({});

    const expiresAt = blockData.isPermanent 
      ? undefined 
      : new Date(Date.now() + parseDuration(blockData.duration)).toISOString();

    blockIP({
      ipAddress: ip.value,
      reason: blockData.reason,
      isPermanent: blockData.isPermanent,
      expiresAt,
    });

    setShowBlockDialog(false);
    setBlockData({ ip: '', reason: '', duration: '24h', isPermanent: false });
  };

  const handleAddToWhitelist = () => {
    if (!whitelistData.ip || !whitelistData.description) return;

    const ip = validateIpOrCidr(whitelistData.ip);
    if (!ip.ok) { setWhitelistErrors({ ip: ip.error }); return; }
    // `cidr_range` vira `::inet` dentro de is_ip_whitelisted; valor malformado
    // derrubava a checagem de IP de todos (mesma razao de ipValidation.ts).
    const faixa = (whitelistData.cidrRange || '').trim();
    if (faixa) {
      const cidr = validateIpOrCidr(faixa);
      if (!cidr.ok || cidr.value.indexOf('/') === -1) {
        setWhitelistErrors({ ip: 'Faixa CIDR inválida. Use endereço/prefixo, ex: 192.168.1.0/24' });
        return;
      }
    }
    setWhitelistErrors({});

    addToWhitelist({
      ipAddress: ip.value,
      description: whitelistData.description,
      cidrRange: faixa || undefined,
    });

    setShowWhitelistDialog(false);
    setWhitelistData({ ip: '', description: '', cidrRange: '' });
  };

  if (isError) {
    return <QueryState isError error={error} onRetry={refetch} />;
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[50vh]">
        <Loader2 aria-hidden="true" className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <PermissionGate permission="security.view" showLocked>
      <div className="container mx-auto p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold">Rate Limiting & Proteção</h2>
            <p className="text-muted-foreground">Monitore e controle o acesso à API</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setShowWhitelistDialog(true)}>
              <Check aria-hidden="true" className="mr-2 h-4 w-4" />
              Whitelist
            </Button>
            <Button variant="destructive" onClick={() => setShowBlockDialog(true)}>
              <Ban aria-hidden="true" className="mr-2 h-4 w-4" />
              Bloquear IP
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <Card className="glass-card">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Activity aria-hidden="true" className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.totalRequests}</p>
                  <p className="text-sm text-muted-foreground">Recusas Registradas</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="glass-card">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-destructive/10">
                  <Ban aria-hidden="true" className="h-5 w-5 text-destructive" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{recusas24h}</p>
                  <p className="text-sm text-muted-foreground">Recusas 24h</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="glass-card">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-warning/10">
                  <Globe aria-hidden="true" className="h-5 w-5 text-warning" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.uniqueIPs}</p>
                  <p className="text-sm text-muted-foreground">IPs Únicos</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="glass-card">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-destructive/10">
                  <AlertTriangle aria-hidden="true" className="h-5 w-5 text-destructive" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.activeBlockedIPs}</p>
                  <p className="text-sm text-muted-foreground">IPs Bloqueados</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="glass-card">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-success/10">
                  <Shield aria-hidden="true" className="h-5 w-5 text-success" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.whitelistedIPs}</p>
                  <p className="text-sm text-muted-foreground">Whitelist</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Chart */}
        <Card className="glass-card">
          <CardHeader>
            <CardTitle>Recusas por hora</CardTitle>
            <CardDescription>Últimas 24 horas — só requisições recusadas pela proteção de rede</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="label" className="text-xs" interval="preserveStartEnd" />
                  <YAxis className="text-xs" />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                    }}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="requests" 
                    stroke="hsl(var(--primary))" 
                    fill="hsl(var(--primary) / 0.2)" 
                    name="Recusas"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Tabs */}
        <Tabs value={aba} onValueChange={setAba} className="space-y-4">
          <TabsList>
            <TabsTrigger value="blocked">
              <Ban aria-hidden="true" className="mr-2 h-4 w-4" />
              IPs Bloqueados ({blockedIPs?.length || 0})
            </TabsTrigger>
            <TabsTrigger value="whitelist">
              <Check aria-hidden="true" className="mr-2 h-4 w-4" />
              Whitelist ({ipWhitelist?.length || 0})
            </TabsTrigger>
            <TabsTrigger value="logs">
              <Clock aria-hidden="true" className="mr-2 h-4 w-4" />
              Logs Recentes
            </TabsTrigger>
          </TabsList>

          <TabsContent value="blocked">
            <Card className="glass-card">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>IPs Bloqueados</CardTitle>
                    <CardDescription>IPs que foram bloqueados por excesso de requests</CardDescription>
                  </div>
                  <div className="w-64">
                    <SearchInputWithHelp
                      value={searchTerm}
                      onChange={setSearchTerm}
                      placeholder="Buscar IP..."
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  <AnimatePresence>
                    {filteredBlockedIPs.map((ip) => (
                      <motion.div
                        key={ip.id}
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="flex items-center justify-between p-4 rounded-lg bg-muted/50 border border-border/50"
                      >
                        <div className="flex items-center gap-4">
                          <div className="p-2 rounded-lg bg-destructive/10">
                            <Ban aria-hidden="true" className="h-5 w-5 text-destructive" />
                          </div>
                          <div>
                            <p className="font-mono font-medium">{ip.ip_address}</p>
                            <p className="text-sm text-muted-foreground">{ip.reason}</p>
                            <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                              <Clock aria-hidden="true" className="h-3 w-3" />
                              Bloqueado {formatDistanceToNow(new Date(ip.blocked_at), { addSuffix: true, locale: ptBR })}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={ip.is_permanent ? 'destructive' : 'secondary'}>
                            {ip.is_permanent ? 'Permanente' : `Expira em ${formatDistanceToNow(new Date(ip.expires_at!), { locale: ptBR })}`}
                          </Badge>
                          <Button aria-label="Desbloquear IP"
                            variant="ghost"
                            size="icon"
                            onClick={() => unblockIP(ip.id)}
                          >
                            <Trash2 aria-hidden="true" className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                          </Button>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>

                  {blockedIPs?.length === 0 && (
                    <div className="text-center py-12 text-muted-foreground">
                      <Shield aria-hidden="true" className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>Nenhum IP bloqueado</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="whitelist">
            <Card className="glass-card">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>IP Whitelist</CardTitle>
                    <CardDescription>IPs que ignoram rate limiting</CardDescription>
                  </div>
                  <Button onClick={() => setShowWhitelistDialog(true)}>
                    <Plus aria-hidden="true" className="mr-2 h-4 w-4" />
                    Adicionar
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  <AnimatePresence>
                    {ipWhitelist?.map((ip) => (
                      <motion.div
                        key={ip.id}
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="flex items-center justify-between p-4 rounded-lg bg-muted/50 border border-border/50"
                      >
                        <div className="flex items-center gap-4">
                          <div className="p-2 rounded-lg bg-success/10">
                            <Check aria-hidden="true" className="h-5 w-5 text-success" />
                          </div>
                          <div>
                            <p className="font-mono font-medium">{ip.ip_address}</p>
                            {ip.cidr_range && (
                              <p className="text-xs text-muted-foreground">CIDR: {ip.cidr_range}</p>
                            )}
                            <p className="text-sm text-muted-foreground">{ip.description}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <Switch
                            checked={ip.is_active}
                            onCheckedChange={(checked) => toggleWhitelist({ id: ip.id, isActive: checked })}
                          />
                          <Button aria-label="Remover da whitelist"
                            variant="ghost"
                            size="icon"
                            onClick={() => removeFromWhitelist(ip.id)}
                          >
                            <Trash2 aria-hidden="true" className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                          </Button>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>

                  {ipWhitelist?.length === 0 && (
                    <div className="text-center py-12 text-muted-foreground">
                      <Shield aria-hidden="true" className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>Nenhum IP na whitelist</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="logs">
            <Card className="glass-card">
              <CardHeader>
                <CardTitle>Logs de Rate Limit</CardTitle>
                <CardDescription>{logsPage ? `${logsPage.count} registros` : 'Registros de rate limit'}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  {rateLimitLogs?.map((log) => (
                    <div
                      key={log.id}
                      className={`flex items-center justify-between p-3 rounded-lg border ${
                        log.blocked 
                          ? 'bg-destructive/5 border-destructive/20' 
                          : 'bg-muted/50 border-border/50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`p-1.5 rounded ${log.blocked ? 'bg-destructive/10' : 'bg-muted'}`}>
                          {log.blocked ? (
                            <Ban aria-hidden="true" className="h-4 w-4 text-destructive" />
                          ) : (
                            <Activity aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
                          )}
                        </div>
                        <div>
                          <p className="font-mono text-sm">{log.ip_address}</p>
                          <p className="text-xs text-muted-foreground">{log.endpoint}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 text-sm">
                        <Badge variant={log.blocked ? 'destructive' : 'secondary'}>
                          {log.request_count} reqs
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(log.created_at), { addSuffix: true, locale: ptBR })}
                        </span>
                      </div>
                    </div>
                  ))}
                  {!isLoading && (rateLimitLogs?.length ?? 0) === 0 && (
                    <div className="flex flex-col items-center justify-center py-10 text-center">
                      <Shield aria-hidden="true" className="h-8 w-8 text-muted-foreground/50 mb-3" />
                      <p className="text-sm font-medium">Nenhuma recusa registrada</p>
                      <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                        Esta tabela só recebe linha quando a proteção de rede recusa uma requisição —
                        IP bloqueado, país bloqueado ou fora da whitelist. Sem recusas, fica vazia.
                      </p>
                    </div>
                  )}
                </div>
                {logsPage && logsPage.count > pageSize && (
                  <div className="flex items-center justify-between border-t border-border/50 pt-3 mt-3 text-sm text-muted-foreground">
                    <span>Página {page + 1} de {Math.ceil(logsPage.count / pageSize)}</span>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>Anterior</Button>
                      <Button variant="outline" size="sm" disabled={page + 1 >= Math.ceil(logsPage.count / pageSize)} onClick={() => setPage((p) => p + 1)}>Próxima</Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <BlockIPDialog
          open={showBlockDialog}
          onOpenChange={setShowBlockDialog}
          blockData={blockData}
          setBlockData={setBlockData}
          errors={blockErrors}
          onSubmit={handleBlockIP}
          isBlocking={isBlocking}
        />

        <WhitelistDialog
          open={showWhitelistDialog}
          onOpenChange={setShowWhitelistDialog}
          whitelistData={whitelistData}
          setWhitelistData={setWhitelistData}
          errors={whitelistErrors}
          onSubmit={handleAddToWhitelist}
          isAdding={isAddingToWhitelist}
        />
      </div>
    </PermissionGate>
  );
}

const UNIDADES_DE_DURACAO: Record<string, number> = {
  '1h': 3600000,
  '6h': 21600000,
  '24h': 86400000,
  '7d': 604800000,
  '30d': 2592000000,
};

// Fica fora do componente: o corpo do componente e render, e `Date.now` la
// dentro e apontado como impuro pelo react-hooks/purity.
const parseDuration = (duration: string): number => UNIDADES_DE_DURACAO[duration] || 86400000;
