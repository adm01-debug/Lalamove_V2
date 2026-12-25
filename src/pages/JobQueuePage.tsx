import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { TruncateText } from '@/components/ui/truncate-text';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { QueryState } from '@/components/ui/query-state';
import { useQueueStatistics, useJobQueue, useRetryJob, useProcessQueue, useAddJob, JOB_TYPES, type JobType } from '@/hooks/useJobQueue';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { AlertCircle, CheckCircle2, Clock, Loader2, Plus, RefreshCw, Timer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export default function JobQueuePage() {
  const [selectedStatus, setSelectedStatus] = useState<string | undefined>(undefined);
  const { data: stats, isLoading: statsLoading, isError: statsError } = useQueueStatistics();
  const { data: jobs, isLoading: jobsLoading, refetch, isError: jobsError } = useJobQueue(selectedStatus, 100);
  const { retryJob } = useRetryJob();
  const { processQueue } = useProcessQueue();
  const { addJob } = useAddJob();
  const [refreshing, setRefreshing] = useState(false);

  // Formulario de enfileirar job: antes nao existia, e o hook que criava job
  // (useAddJob) nunca era usado — ficava sem tela. Item 857.
  const [enfileirarAberto, setEnfileirarAberto] = useState(false);
  const [novoTipo, setNovoTipo] = useState<string>('notification');
  const [novaPrioridade, setNovaPrioridade] = useState('5');
  const [novoPayload, setNovoPayload] = useState('{}');
<<<<<<< HEAD
  // DT-11 (item 718): agendamento opcional. Vazio = roda na proxima rodada.
  const [novoAgendamento, setNovoAgendamento] = useState('');
  // DT-12 (item 719): destino do aviso quando o job terminar. Vazio = o job
  // nao chama webhook (cai no destino do alerta OPERATOR_ATTENTION).
  const [novoWebhook, setNovoWebhook] = useState('');
  // Relogio estavel por minuto: `Date.now()` direto no render viola
  // react-hooks/purity (mesmo padrao de DashboardRedesigned).
  const [agoraTick, setAgoraTick] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setAgoraTick(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
=======
  // DT-12 (item 719): quem enfileira pode pedir o aviso de conclusao/falha.
  const [novoWebhook, setNovoWebhook] = useState('');
>>>>>>> origin/claude/feat-fila-webhook-limpezas-2212-2140
  const [enfileirando, setEnfileirando] = useState(false);

  const handleEnfileirar = async () => {
    let payload: unknown;
    try {
      payload = JSON.parse(novoPayload);
    } catch {
      toast.error('O conteúdo do job precisa ser um JSON válido');
      return;
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      toast.error('O conteúdo do job precisa ser um objeto JSON');
      return;
    }
    const prioridade = Number(novaPrioridade);
    if (!Number.isInteger(prioridade) || prioridade < 1 || prioridade > 10) {
      toast.error('A prioridade precisa ser um número entre 1 e 10');
      return;
    }
    let runAt: string | undefined;
    if (novoAgendamento.trim()) {
      const quando = new Date(novoAgendamento);
      if (Number.isNaN(quando.getTime())) {
        toast.error('Informe uma data e hora válidas para o agendamento');
        return;
      }
      // Relogio no momento do clique (handler de evento, nao render).
      const referencia = new Date();
      if (quando.getTime() <= referencia.getTime()) {
        toast.error('O agendamento precisa ser para um horário no futuro');
        return;
      }
      runAt = quando.toISOString();
    }

    const webhook = novoWebhook.trim();
    if (webhook && !/^https?:\/\/[^\s]+$/i.test(webhook)) {
      toast.error('O endereço do aviso precisa começar com http:// ou https://');
      return;
    }

    const webhook = novoWebhook.trim();
    if (webhook && !/^https?:\/\/\S+$/i.test(webhook)) {
      toast.error('O webhook precisa ser uma URL http:// ou https://');
      return;
    }

    setEnfileirando(true);
    try {
<<<<<<< HEAD
      await addJob(
        novoTipo as JobType,
        payload as Record<string, unknown>,
        prioridade,
        3,
        runAt,
        webhook || undefined
      );
      toast.success(
        runAt
          ? `Job agendado para ${formatDate(runAt)}`
          : 'Job enfileirado'
      );
      setEnfileirarAberto(false);
      setNovoPayload('{}');
      setNovoAgendamento('');
=======
      // A URL vai no metadata do job: e de la que o trigger de status a lê.
      const payloadFinal = webhook
        ? { ...(payload as Record<string, unknown>), webhook_url: webhook }
        : (payload as Record<string, unknown>);
      await addJob(novoTipo as JobType, payloadFinal, prioridade);
      toast.success(webhook ? 'Job enfileirado — o aviso vai para a URL informada' : 'Job enfileirado');
      setEnfileirarAberto(false);
      setNovoPayload('{}');
>>>>>>> origin/claude/feat-fila-webhook-limpezas-2212-2140
      setNovoWebhook('');
      refetch();
    } catch (error) {
      // A RPC devolve o motivo real (sem_permissao, tipo_invalido, payload_invalido).
      toast.error(error instanceof Error ? error.message : 'Erro ao enfileirar o job');
    } finally {
      setEnfileirando(false);
    }
  };

  const handleRetryJob = async (jobId: string) => {
    try {
      await retryJob(jobId);
      toast.success('Job marcado para retry');
      refetch();
    } catch (error) {
      // Antes a tela dizia sempre "Erro ao fazer retry": o motivo (sem permissao,
      // job em andamento) nunca chegava ao operador.
      toast.error(error instanceof Error ? error.message : 'Erro ao fazer retry do job');
    }
  };

  // O processamento de verdade e feito pelo job-worker (pg_cron). A tela nao
  // dispara job nenhum: apenas recarrega.
  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await processQueue();
      toast.success('Fila recarregada');
    } catch {
      toast.error('Erro ao recarregar a fila');
    } finally {
      setRefreshing(false);
    }
  };

  const getStatusBadge = (status: string, nextRetryAt?: string) => {
    switch (status) {
      case 'PENDING': {
        // Job PENDING com next_retry_at no futuro e um job agendado (p_run_at
        // da DT-11 ou backoff de retry): so roda quando a hora chegar.
        const agendadoPara = nextRetryAt ? new Date(nextRetryAt).getTime() : 0;
        if (agendadoPara > agoraTick) {
          return (
            <Badge
              variant="outline"
              className="bg-accent/10 text-accent border-accent"
              title={`Agendado para ${formatDate(nextRetryAt!)}`}
            >
              <Timer aria-hidden="true" className="w-3 h-3 mr-1" />Agendado
            </Badge>
          );
        }
        return <Badge variant="outline" className="bg-warning/10 text-warning border-warning"><Clock aria-hidden="true" className="w-3 h-3 mr-1" />Pendente</Badge>;
      }
      case 'PROCESSING':
        return <Badge variant="outline" className="bg-info/10 text-info border-info"><Loader2 aria-hidden="true" className="w-3 h-3 mr-1 animate-spin" />Processando</Badge>;
      case 'COMPLETED':
        return <Badge variant="outline" className="bg-success/10 text-success border-success"><CheckCircle2 aria-hidden="true" className="w-3 h-3 mr-1" />Completo</Badge>;
      case 'FAILED':
        return <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive"><AlertCircle aria-hidden="true" className="w-3 h-3 mr-1" />Falhou</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getTypeBadge = (type: string) => {
    const colors: Record<string, string> = {
      webhook: 'bg-accent/10 text-accent border-accent',
      notification: 'bg-info/10 text-info border-info',
      evaluation: 'bg-warning/10 text-warning border-warning',
      cleanup: 'bg-muted text-muted-foreground border-border',
    };

    return (
      <Badge variant="outline" className={colors[type] || ''}>
        {type}
      </Badge>
    );
  };

  const formatDuration = (seconds: number) => {
    if (seconds < 60) return `${seconds.toFixed(1)}s`;
    if (seconds < 3600) return `${(seconds / 60).toFixed(1)}m`;
    return `${(seconds / 3600).toFixed(1)}h`;
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (statsLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 aria-hidden="true" className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (statsError || jobsError) {
    return (
      <div className="flex items-center justify-center h-96">
        <QueryState isError onRetry={refetch} errorText="Não foi possível carregar a fila de jobs." />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold">Fila de Jobs</h2>
          <p className="text-muted-foreground">
            Monitoramento e gerenciamento da fila assíncrona
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => setEnfileirarAberto(true)} title="Cria um job manual na fila (admin ou gerente)">
            <Plus aria-hidden="true" className="w-4 h-4 mr-2" />
            Enfileirar job
          </Button>
          <Button onClick={handleRefresh} disabled={refreshing} variant="outline" title="Recarrega as estatisticas e a lista do banco">
            {refreshing ? (
              <Loader2 aria-hidden="true" className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <RefreshCw aria-hidden="true" className="w-4 h-4 mr-2" />
            )}
            Atualizar
          </Button>
        </div>
      </div>

      <Dialog open={enfileirarAberto} onOpenChange={setEnfileirarAberto}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enfileirar job</DialogTitle>
            <DialogDescription>
              O job entra como pendente e é processado pelo job-worker, igual a um job criado por evento.
              Para executar só mais tarde, informe data e hora em "Agendar para".
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="job-tipo">Tipo</Label>
              <Select value={novoTipo} onValueChange={setNovoTipo}>
                <SelectTrigger id="job-tipo" aria-label="Tipo do job">
                  <SelectValue placeholder="Tipo do job" />
                </SelectTrigger>
                <SelectContent>
                  {JOB_TYPES.map((tipo) => (
                    <SelectItem key={tipo} value={tipo}>
                      {tipo}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="job-prioridade">Prioridade (1 = mais urgente, 10 = menos)</Label>
              <Input
                id="job-prioridade"
                type="number"
                min={1}
                max={10}
                value={novaPrioridade}
                onChange={(e) => setNovaPrioridade(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="job-agendamento">Agendar para (opcional)</Label>
              <Input
                id="job-agendamento"
                type="datetime-local"
                value={novoAgendamento}
                onChange={(e) => setNovoAgendamento(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Em branco, o job roda na próxima rodada (até 1 minuto). O horário usa o fuso deste computador.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="job-webhook">Avisar quando terminar (opcional)</Label>
              <Input
                id="job-webhook"
                type="url"
                inputMode="url"
                placeholder="https://..."
                value={novoWebhook}
                onChange={(e) => setNovoWebhook(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Endereço que recebe o resultado do job (concluído ou falhou). Em branco, ninguém é avisado.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="job-payload">Conteúdo (JSON)</Label>
              <Textarea
                id="job-payload"
                rows={6}
                className="font-mono text-xs"
                value={novoPayload}
                onChange={(e) => setNovoPayload(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="job-webhook">Avisar quando terminar (opcional)</Label>
              <Input
                id="job-webhook"
                type="url"
                placeholder="https://..."
                value={novoWebhook}
                onChange={(e) => setNovoWebhook(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Recebe um POST com o resultado (concluído ou falha) ao final do job.
                Sem URL, o aviso usa o destino configurado em Alertas.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEnfileirarAberto(false)} disabled={enfileirando}>
              Cancelar
            </Button>
            <Button onClick={handleEnfileirar} disabled={enfileirando}>
              {enfileirando ? <Loader2 aria-hidden="true" className="w-4 h-4 mr-2 animate-spin" /> : null}
              Enfileirar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Pendentes
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-warning">{stats?.totalPending || 0}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Processando
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-info">{stats?.totalProcessing || 0}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Completos (1h)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-success">
              {stats?.totalCompletedLastHour || 0}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Falhados (1h)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">
              {stats?.totalFailedLastHour || 0}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Tempo Médio
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatDuration(stats?.avgProcessingTimeSeconds || 0)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Mais Antigo
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats?.oldestPendingMinutes
                ? `${Math.floor(stats.oldestPendingMinutes)}m`
                : '-'}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Filtros</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Button
              variant={selectedStatus === undefined ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSelectedStatus(undefined)}
            >
              Todos
            </Button>
            <Button
              variant={selectedStatus === 'PENDING' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSelectedStatus('PENDING')}
            >
              Pendentes
            </Button>
            <Button
              variant={selectedStatus === 'PROCESSING' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSelectedStatus('PROCESSING')}
            >
              Processando
            </Button>
            <Button
              variant={selectedStatus === 'COMPLETED' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSelectedStatus('COMPLETED')}
            >
              Completos
            </Button>
            <Button
              variant={selectedStatus === 'FAILED' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSelectedStatus('FAILED')}
            >
              Falhados
            </Button>
            <Button
              variant={selectedStatus === 'DLQ' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSelectedStatus('DLQ')}
            >
              Esgotados (DLQ)
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Jobs Table */}
      <Card>
        <CardHeader>
          <CardTitle>Jobs ({jobs?.length || 0})</CardTitle>
          <CardDescription>
            Últimos {jobs?.length || 0} jobs {selectedStatus === 'DLQ' ? 'esgotados (DLQ)' : selectedStatus ? `com status ${selectedStatus}` : ''}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {jobsLoading ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 aria-hidden="true" className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Tentativas</TableHead>
                  <TableHead>Prioridade</TableHead>
                  <TableHead>Criado</TableHead>
                  <TableHead>Agendado / Retry</TableHead>
                  <TableHead>Erro</TableHead>
                  <TableHead>Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {jobs && jobs.length > 0 ? (
                  jobs.map((job) => (
                    <TableRow key={job.id}>
                      <TableCell>{getTypeBadge(job.type)}</TableCell>
                      <TableCell>
                        {getStatusBadge(job.status, job.nextRetryAt)}
                        {job.deadLetteredAt && (
                          <Badge variant="outline" className="ml-1 bg-destructive/10 text-destructive border-destructive">Esgotado</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {job.attempts}/{job.maxAttempts}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{job.priority}</Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDate(job.createdAt)}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {job.nextRetryAt ? formatDate(job.nextRetryAt) : '-'}
                      </TableCell>
                      <TableCell className="max-w-xs text-xs text-destructive">
                        <TruncateText title={job.deadLetteredAt ? `${job.errorMessage || ''} ${job.deadLetterReason || ''}` : (job.errorMessage || '-')} className="block">
                          {job.errorMessage || job.deadLetterReason || '-'}
                        </TruncateText>
                        {job.status === 'FAILED' && (
                          <span className="mt-1 block text-muted-foreground">Veja também em Alertas</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          {job.status === 'FAILED' && (
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => handleRetryJob(job.id)}
                              title="Retry"
                            >
                              <RefreshCw aria-hidden="true" className="w-4 h-4" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center text-muted-foreground">
                      Nenhum job encontrado
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
