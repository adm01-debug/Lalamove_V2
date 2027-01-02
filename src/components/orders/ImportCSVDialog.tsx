import { useState, useRef, useMemo, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Upload, FileText, Loader2, AlertTriangle, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { mensagemDeErro } from '@/lib/edge-error';
import { toast } from 'sonner';
import Papa from 'papaparse';
import { ImportWizard } from '@/components/import/ImportWizard';
import { CSV_MAX_ROWS, CSV_MAX_BYTES, extractOrderIds, detectIdColumn, linhasInvalidas, validarArquivo } from './csvImport';

const BATCH_SIZE = 20;

const ETAPAS = [
  { id: 'arquivo', rotulo: 'Arquivo' },
  { id: 'conferir', rotulo: 'Conferir' },
  { id: 'importar', rotulo: 'Importar' },
  { id: 'resultado', rotulo: 'Resultado' },
] as const;

/**
 * Lido no momento do clique (nao no render): e o que torna o botao Cancelar
 * efetivo entre um lote e outro.
 */
const importAbort = { current: false };

interface ImportCSVDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

interface ImportResult {
  total: number;
  success: number;
  failed: number;
  errors: string[];
}

export function ImportCSVDialog({ open, onOpenChange, onSuccess }: ImportCSVDialogProps) {
  const [file, setFile] = useState<File | null>(null);
  const [orderIds, setOrderIds] = useState<string[]>([]);
  const [passo, setPasso] = useState<'arquivo' | 'conferir'>('arquivo');
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [idColumn, setIdColumn] = useState<string | null>(null);
  const [cancelled, setCancelled] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const offFormat = useMemo(
    () => (idColumn ? extractOrderIds(rows, idColumn).offFormat : 0),
    [rows, idColumn],
  );

  /** Ponto unico: cabecalho escolhido -> IDs unicos (previa, contagem e lote usam o mesmo). */
  const applyColumn = (column: string | null): number => {
    setIdColumn(column);
    if (!column) { setOrderIds([]); return 0; }
    const { ids, totalBeforeLimit, dropped } = extractOrderIds(rows, column);
    setCancelled(false);
    setOrderIds(ids);
    if (dropped > 0) {
      toast.warning(`Arquivo tem ${totalBeforeLimit} IDs; serao importados os primeiros ${CSV_MAX_ROWS}.`, {
        description: 'Divida o CSV para importar o restante.',
      });
    }
    return ids.length;
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    // Etapa 153: recusa antes de ler. Cada ID vira consulta paga, entao arquivo
    // de 30 MB ou planilha .xls nunca deveria chegar ao parser.
    const recusa = validarArquivo(selectedFile);
    if (recusa) {
      toast.error(
        recusa === 'grande'
          ? `Arquivo acima de ${CSV_MAX_BYTES / 1024 / 1024} MB`
          : 'Formato não aceito',
        { description: recusa === 'grande' ? 'Divida o CSV e importe em partes.' : 'Envie um arquivo .csv.' },
      );
      e.target.value = '';
      return;
    }
    e.target.value = '';

    setFile(selectedFile);
    setResult(null);
    setPasso('conferir');

    Papa.parse(selectedFile, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const fields = results.meta.fields || [];
        const parsedRows = results.data as Record<string, string>[];
        const detected = detectIdColumn(fields);

        setHeaders(fields);
        setRows(parsedRows);
        setIdColumn(null);
        setOrderIds([]);

        if (!detected) {
          // Nao adivinhar: a primeira coluna pode ser nome, data ou endereco.
          toast.error('Nenhuma coluna de ID reconhecida no CSV', {
            description: 'Escolha abaixo qual coluna contem o numero da corrida.',
          });
          return;
        }
        const count = applyColumn(detected);
        toast.info(`${count} IDs encontrados`, { description: `Coluna: ${detected}` });
      },
      error: (err) => {
        toast.error('Erro ao ler CSV', { description: err.message });
      }
    });
  };

  const handleImport = async () => {
    if (!orderIds.length) return;

    setImporting(true);
    setProgress(0);
    setResult(null);
    setCancelled(false);
    importAbort.current = false;

    let totalSuccess = 0;
    let totalFailed = 0;
    let stopped = false;
    const errors: string[] = [];

    for (let i = 0; i < orderIds.length; i += BATCH_SIZE) {
      if (importAbort.current) { stopped = true; break; }
      const batch = orderIds.slice(i, i + BATCH_SIZE);

      try {
        const { data, error } = await supabase.functions.invoke('lalamove-api', {
          body: { action: 'fetch-orders-bulk', orderIds: batch },
        });

        if (error) throw new Error(await mensagemDeErro(error, 'Falha ao buscar os pedidos'));

        const response = typeof data === 'string' ? JSON.parse(data) : data;
        const results = response.data?.results || [];

        for (const r of results) {
          if (r.success) {
            totalSuccess++;
          } else {
            totalFailed++;
            errors.push(`${r.orderId}: ${r.error}`);
          }
        }
      } catch (err) {
        totalFailed += batch.length;
        errors.push(`Batch error: ${err instanceof Error ? err.message : 'unknown'}`);
      }

      setProgress(Math.round(((i + batch.length) / orderIds.length) * 100));
    }

    const notAttempted = stopped ? orderIds.length - (totalSuccess + totalFailed) : 0;
    setResult({
      total: totalSuccess + totalFailed,
      success: totalSuccess,
      failed: totalFailed,
      errors: errors.slice(0, 10),
    });
    setCancelled(stopped);
    if (stopped) {
      toast.info(`Importação interrompida: ${totalSuccess} importadas, ${totalFailed} falharam, ${notAttempted} não tentadas.`);
    }

    if (totalSuccess > 0) {
      toast.success(`${totalSuccess} corridas importadas!`);
      onSuccess();
    }

    setImporting(false);
  };

  const reset = () => {
    importAbort.current = true;
    setFile(null);
    setOrderIds([]);
    setResult(null);
    setProgress(0);
    setHeaders([]);
    setRows([]);
    setIdColumn(null);
    setCancelled(false);
    setPasso('arquivo');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // UX-135: durante o envio, recarregar ou fechar a aba perde o andamento dos
  // lotes sem nenhum aviso. `useBlocker` não se aplica aqui (BrowserRouter, não
  // data router), então a proteção é a do navegador.
  useEffect(() => {
    if (!importing) return;
    const aoSair = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', aoSair);
    return () => window.removeEventListener('beforeunload', aoSair);
  }, [importing]);

  const handleCancel = () => {
    importAbort.current = true;
    toast.info('Cancelando após o lote em andamento...');
  };

  const etapaAtual = result ? 'resultado' : importing ? 'importar' : passo;

  return (
    <ImportWizard
      open={open}
      onOpenChange={onOpenChange}
      titulo="Importar Histórico via CSV"
      descricao="Exporte o histórico do Partner Portal Lalamove como CSV e importe aqui."
      icone={<Upload aria-hidden="true" className="w-5 h-5 text-primary" />}
      etapas={ETAPAS}
      etapaAtual={etapaAtual}
      bloqueado={importing}
      aoFechar={reset}
      rodape={
        result ? (
          <>
            <Button variant="outline" onClick={reset}>Nova Importação</Button>
            <Button onClick={() => onOpenChange(false)}>Fechar</Button>
          </>
        ) : passo === 'arquivo' ? null : (
          <>
            <Button variant="outline" disabled={importing} onClick={() => setPasso('arquivo')}>
              Voltar
            </Button>
            <Button
              variant="gradient"
              onClick={handleImport}
              disabled={!orderIds.length || importing}
            >
              {importing ? (
                <>
                  <Loader2 aria-hidden="true" className="w-4 h-4 mr-2 animate-spin" />
                  Importando...
                </>
              ) : (
                <>
                  <Upload aria-hidden="true" className="w-4 h-4 mr-2" />
                  Importar {orderIds.length} corrida{orderIds.length > 1 ? 's' : ''}
                </>
              )}
            </Button>
          </>
        )
      }
    >
      {passo === 'arquivo' && !result && (
        <>
          <div
            role="button"
            tabIndex={importing ? -1 : 0}
            aria-disabled={importing}
            className="border-2 border-dashed border-border/50 rounded-xl p-6 text-center hover:border-primary/50 transition-colors cursor-pointer"
            onClick={() => { if (!importing) fileInputRef.current?.click(); }}
            onKeyDown={(e) => {
              if (e.target !== e.currentTarget) return;
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (!importing) fileInputRef.current?.click();
              }
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt"
              onChange={handleFileSelect}
              className="hidden"
              aria-label="Arquivo CSV do histórico Lalamove"
              disabled={importing}
            />
            {file ? (
              <div className="flex items-center justify-center gap-3">
                <FileText aria-hidden="true" className="w-8 h-8 text-primary" />
                <div className="text-left">
                  <p className="font-medium text-foreground">{file.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {orderIds.length} IDs de corrida encontrados
                  </p>
                </div>
                <Button aria-label="Limpar arquivo selecionado" variant="ghost" size="icon" className="ml-2" disabled={importing} onClick={(e) => { e.stopPropagation(); reset(); }}>
                  <X aria-hidden="true" className="w-4 h-4" />
                </Button>
              </div>
            ) : (
              <>
                <Upload aria-hidden="true" className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">
                  Clique para selecionar arquivo CSV
                </p>
              </>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Cada ID do arquivo vira uma consulta paga ao Partner Portal; revise a prévia antes de importar.
          </p>
        </>
      )}

      {passo === 'conferir' && !result && (
        <>
          {/* Arquivo lido: mesmo resumo da etapa anterior, agora ao lado da previa */}
          <div className="flex items-center gap-3 p-3 rounded-lg border bg-muted/30">
            <FileText aria-hidden="true" className="w-6 h-6 text-primary shrink-0" />
            <div className="min-w-0">
              <p className="font-medium text-foreground truncate">{file?.name}</p>
              <p className="text-sm text-muted-foreground">
                {orderIds.length} IDs de corrida encontrados
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="ml-auto"
              disabled={importing}
              onClick={() => setPasso('arquivo')}
            >
              Trocar arquivo
            </Button>
          </div>

          {/* Escolha da coluna quando o cabecalho nao e reconhecido */}
          {headers.length > 0 && !idColumn && (
            <div className="space-y-2 p-3 rounded-lg border border-warning/40 bg-warning/5">
              <p className="text-sm font-medium text-foreground">Qual coluna tem o número da corrida?</p>
              <p className="text-xs text-muted-foreground">
                Nenhum cabeçalho conhecido foi encontrado. Escolha a coluna certa — importar a coluna errada gasta consultas pagas sem trazer nada.
              </p>
              <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
                {headers.map(h => (
                  <Button key={h} size="sm" variant="outline" className="font-mono text-xs" onClick={() => { const n = applyColumn(h); toast.info(`${n} IDs encontrados`, { description: `Coluna: ${h}` }); }}>
                    {h}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {/* Aviso de formato: o ID costuma ser numerico e longo, mas IDs internos podem nao ser */}
          {idColumn && offFormat > 0 && (
            <div className="flex items-start gap-2 p-3 rounded-lg border border-warning/40 bg-warning/5">
              <AlertTriangle aria-hidden="true" className="w-4 h-4 text-warning mt-0.5 shrink-0" />
              <p className="text-xs text-muted-foreground">
                {offFormat} de {rows.length} linhas da coluna <span className="font-mono">{idColumn}</span> não parecem número de corrida.
                A importação segue mesmo assim — confira a prévia antes de confirmar.
              </p>
            </div>
          )}

          {/* Etapa 153: linhas que vao gastar consulta sem trazer nada */}
          {idColumn && (
            <PreviewLinhasInvalidas rows={rows} idColumn={idColumn} />
          )}

          {/* Preview */}
          {orderIds.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-foreground">
                Prévia — {orderIds.length} corrida{orderIds.length > 1 ? 's' : ''}
              </p>
              <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                {orderIds.slice(0, 20).map(id => (
                  <Badge key={id} variant="muted" className="font-mono text-xs">
                    {id.length > 12 ? `...${id.slice(-8)}` : id}
                  </Badge>
                ))}
                {orderIds.length > 20 && (
                  <Badge variant="muted">+{orderIds.length - 20} mais</Badge>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* Progress */}
      {importing && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin text-primary" />
            <span className="text-sm text-muted-foreground">Importando corridas...</span>
            <Button variant="outline" size="sm" className="ml-auto" onClick={handleCancel}>
              Cancelar
            </Button>
          </div>
          <Progress value={progress} className="h-2" />
          <p className="text-xs text-muted-foreground text-right">{progress}%</p>
        </div>
      )}

      {/* Results */}
      {result && (
        <div className="space-y-3 p-4 rounded-lg border bg-secondary/30">
          <p className="font-medium text-foreground">
            Resultado da importação{cancelled ? ' (interrompida)' : ''}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-center">
            <div className="p-2 rounded-lg bg-muted/50">
              <p className="text-lg font-bold text-foreground">{result.total}</p>
              <p className="text-xs text-muted-foreground">Total</p>
            </div>
            <div className="p-2 rounded-lg bg-success/10">
              <p className="text-lg font-bold text-success">{result.success}</p>
              <p className="text-xs text-muted-foreground">Sucesso</p>
            </div>
            <div className="p-2 rounded-lg bg-destructive/10">
              <p className="text-lg font-bold text-destructive">{result.failed}</p>
              <p className="text-xs text-muted-foreground">Falhas</p>
            </div>
          </div>
          {result.errors.length > 0 && (
            <div className="max-h-32 overflow-y-auto space-y-1">
              {result.errors.map((err, i) => (
                <p key={i} className="text-xs text-destructive flex items-start gap-1">
                  <AlertTriangle aria-hidden="true" className="w-3 h-3 mt-0.5 shrink-0" />
                  {err}
                </p>
              ))}
            </div>
          )}
        </div>
      )}
    </ImportWizard>
  );
}

/** Mostra as linhas ruins ANTES do importe, com o numero que aparece no Excel. */
function PreviewLinhasInvalidas({ rows, idColumn }: { rows: Record<string, string>[]; idColumn: string }) {
  const { invalidas, quantidade } = useMemo(() => linhasInvalidas(rows, idColumn), [rows, idColumn]);
  if (quantidade === 0) return null;
  return (
    <div className="space-y-1 p-3 rounded-lg border border-destructive/40 bg-destructive/5">
      <p className="text-xs font-medium text-foreground flex items-center gap-1.5">
        <AlertTriangle aria-hidden="true" className="w-3.5 h-3.5 text-destructive" />
        {quantidade} linha{quantidade > 1 ? 's' : ''} com problema
      </p>
      <ul className="text-xs text-muted-foreground space-y-0.5">
        {invalidas.map((l) => (
          <li key={l.linha}>
            Linha {l.linha}: {l.motivo}
            {l.id && <> (<span className="font-mono">{l.id}</span>)</>}
          </li>
        ))}
        {quantidade > invalidas.length && <li>+{quantidade - invalidas.length} outra(s)</li>}
      </ul>
    </div>
  );
}
