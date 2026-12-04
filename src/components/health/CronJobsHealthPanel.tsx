import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Clock, CheckCircle2, XCircle, AlertTriangle, ShieldAlert, Activity } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useCronJobsHealth, useHttpCronHealth, type CronJobHealth, type CronHttpHealth } from '@/hooks/useCronJobsHealth';
import { formatDateTime } from '@/lib/format';

const formatDuration = (ms: number | null): string => {
  if (ms === null || Number.isNaN(ms)) return '—';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
};

interface StatusVisual {
  label: string;
  variant: 'default' | 'secondary' | 'destructive' | 'outline';
  Icon: typeof CheckCircle2;
}

const resolveStatus = (job: CronJobHealth): StatusVisual => {
  if (job.active === false) {
    return { label: 'Inativo', variant: 'outline', Icon: AlertTriangle };
  }
  if (job.last_status === null) {
    return { label: 'Sem execuções', variant: 'secondary', Icon: Clock };
  }
  if (job.last_status === 'succeeded') {
    return { label: 'Sucesso', variant: 'default', Icon: CheckCircle2 };
  }
  return { label: 'Falha', variant: 'destructive', Icon: XCircle };
};

const CronJobCard = ({ job }: { job: CronJobHealth }) => {
  const status = resolveStatus(job);
  const failureRate = job.failure_rate ?? 0;
  const hasFailures = failureRate > 0;

  return (
    <Card className={cn('p-4 space-y-3', hasFailures && 'border-destructive/50')}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold">{job.jobname ?? `job #${job.jobid}`}</h3>
          <p className="text-xs text-muted-foreground font-mono">{job.schedule ?? '—'}</p>
        </div>
        <Badge
          variant={status.variant}
          aria-label={`Status do job: ${status.label}`}
          className="flex items-center gap-1"
        >
          <status.Icon className="h-3.5 w-3.5" aria-hidden="true" />
          {status.label}
        </Badge>
      </div>

      <dl className="grid grid-cols-2 gap-2 text-sm">
        <div>
          <dt className="text-muted-foreground">Última execução</dt>
          <dd>{job.last_run_started ? formatDateTime(job.last_run_started) : 'Nunca executado'}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Duração</dt>
          <dd>{formatDuration(job.last_run_duration_ms)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Execuções avaliadas</dt>
          <dd>{job.runs_considered ?? 0}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Taxa de falha</dt>
          <dd className={cn(hasFailures && 'text-destructive font-semibold')}>
            {failureRate.toFixed(2)}% ({job.failed_runs ?? 0})
          </dd>
        </div>
      </dl>
    </Card>
  );
};

/**
 * Status HTTP real das chamadas disparadas por cron via pg_net. O pg_cron marca
 * `succeeded` só pelo despacho — é aqui que um 401/5xx da edge aparece.
 */
const HttpCronHealthCard = ({
  rows,
  isLoading,
}: {
  rows: CronHttpHealth[] | undefined;
  isLoading: boolean;
}) => {
  if (isLoading) return <Skeleton className="h-24 w-full" />;

  const failures = (rows ?? []).filter(
    (r) => r.timed_out || (r.status_code !== null && r.status_code >= 400),
  );
  const totalCalls = (rows ?? []).reduce((sum, r) => sum + r.total, 0);

  return (
    <Card className={cn('p-4 space-y-3', failures.length > 0 && 'border-destructive/50')}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold flex items-center gap-2">
            <Activity className="h-4 w-4" aria-hidden="true" />
            Respostas HTTP dos crons
          </h3>
          <p className="text-xs text-muted-foreground">
            Últimas 6 horas · o pg_net descarta o registro depois disso
          </p>
        </div>
        <Badge
          variant={failures.length > 0 ? 'destructive' : 'secondary'}
          aria-label={failures.length > 0 ? `${failures.length} faixa(s) com erro` : 'Sem erros'}
          className="flex items-center gap-1"
        >
          {failures.length > 0 ? (
            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {failures.length > 0 ? `${failures.length} com erro` : 'Sem erros'}
        </Badge>
      </div>

      {totalCalls === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhuma chamada registrada na janela — isso não prova que os crons estão certos, só que
          nada foi disparado.
        </p>
      ) : (
        <ul className="space-y-1 text-sm">
          {(rows ?? []).map((row) => {
            const failed = row.timed_out || (row.status_code !== null && row.status_code >= 400);
            return (
              <li
                key={`${row.status_code}-${row.timed_out}`}
                className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-3"
              >
                <span
                  className={cn(
                    'font-mono font-semibold',
                    failed ? 'text-destructive' : 'text-muted-foreground',
                  )}
                >
                  {row.timed_out ? 'timeout' : (row.status_code ?? 'sem status')}
                </span>
                <span className="text-muted-foreground">
                  {row.total} chamada(s) · até {formatDateTime(row.last_seen)}
                </span>
                {failed && row.last_error_sample && (
                  <span className="text-xs text-destructive/80 break-all">
                    {row.last_error_sample}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
};

export const CronJobsHealthPanel = () => {  const { data: jobs, isLoading, error } = useCronJobsHealth();
  const httpHealth = useHttpCronHealth();

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <Card className="p-4 flex items-center gap-3 border-destructive/50">
        <ShieldAlert className="h-6 w-6 text-destructive" aria-hidden="true" />
        <div>
          <p className="font-semibold">Não foi possível carregar a saúde dos jobs</p>
          <p className="text-sm text-muted-foreground">
            Requer permissão de administrador. {error.message}
          </p>
        </div>
      </Card>
    );
  }

  if (!jobs || jobs.length === 0) {
    return (
      <Card className="p-4">
        <p className="text-sm text-muted-foreground">Nenhum job agendado encontrado.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <HttpCronHealthCard rows={httpHealth.data} isLoading={httpHealth.isLoading} />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {jobs.map((job) => (
          <CronJobCard key={job.jobid} job={job} />
        ))}
      </div>
    </div>
  );
};
