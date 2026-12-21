import { useMemo, useRef, useState } from 'react';
import { Upload, FileText, Loader2, AlertTriangle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';
import { ImportWizard } from '@/components/import/ImportWizard';
import { MapeamentoColuna } from '@/components/import/MapeamentoColuna';
import { acharColuna, lerCsv, normalizarCabecalho } from '@/components/import/csvImportUtil';
import { validateBrazilianPhone } from '@/lib/phone';
import { mensagemDeErro } from '@/lib/edge-error';
import { useContacts, type ContactKind } from '@/hooks/useContacts';

const ETAPAS = [
  { id: 'arquivo', rotulo: 'Arquivo' },
  { id: 'conferir', rotulo: 'Conferir' },
  { id: 'importar', rotulo: 'Importar' },
  { id: 'resultado', rotulo: 'Resultado' },
] as const;

interface ResultadoImportacao {
  total: number;
  success: number;
  failed: number;
  errors: string[];
}

interface LinhaContato {
  linha: number;
  nome: string;
  phoneE164: string;
  endereco: string | null;
  kind: ContactKind;
}

interface LinhaRuim {
  linha: number;
  motivo: string;
}

function lerKind(valor: string | undefined): ContactKind {
  const norm = normalizarCabecalho(valor ?? '');
  if (norm === 'remetente' || norm === 'sender') return 'sender';
  if (norm === 'destinatario' || norm === 'recipient') return 'recipient';
  return 'both';
}

interface ImportContactsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Item 234: importacao de contatos por CSV usando o assistente reutilizavel
 * (ImportWizard). Deduplica pelo telefone via upsertContact do hook de contatos.
 * Colunas esperadas: nome, telefone (obrigatorias); endereco e tipo (opcionais).
 */
export function ImportContactsDialog({ open, onOpenChange }: ImportContactsDialogProps) {
  const { upsertContact } = useContacts();
  const [passo, setPasso] = useState<'arquivo' | 'conferir'>('arquivo');
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [colNome, setColNome] = useState<string | null>(null);
  const [colTelefone, setColTelefone] = useState<string | null>(null);
  const [colEndereco, setColEndereco] = useState<string | null>(null);
  const [colTipo, setColTipo] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ResultadoImportacao | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setPasso('arquivo');
    setArquivo(null);
    setHeaders([]);
    setRows([]);
    setColNome(null);
    setColTelefone(null);
    setColEndereco(null);
    setColTipo(null);
    setImporting(false);
    setProgress(0);
    setResult(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const classificadas = useMemo(() => {
    const validas: LinhaContato[] = [];
    const ruins: LinhaRuim[] = [];
    if (!colNome || !colTelefone) return { validas, ruins };
    rows.forEach((row, indice) => {
      const linha = indice + 2;
      const nome = String(row[colNome] ?? '').trim();
      if (!nome) {
        ruins.push({ linha, motivo: 'Nome vazio' });
        return;
      }
      const telefone = validateBrazilianPhone(String(row[colTelefone] ?? ''));
      if (!telefone.valid) {
        ruins.push({ linha, motivo: telefone.error });
        return;
      }
      const endereco = colEndereco ? String(row[colEndereco] ?? '').trim() : '';
      validas.push({
        linha,
        nome,
        phoneE164: telefone.e164,
        endereco: endereco || null,
        kind: colTipo ? lerKind(row[colTipo]) : 'both',
      });
    });
    return { validas, ruins };
  }, [rows, colNome, colTelefone, colEndereco, colTipo]);

  const handleArquivo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selecionado = e.target.files?.[0];
    e.target.value = '';
    if (!selecionado) return;
    const leitura = await lerCsv(selecionado);
    if (!leitura.ok) {
      toast.error('Nao foi possivel ler o CSV', { description: leitura.erro });
      return;
    }
    setArquivo(selecionado);
    setHeaders(leitura.headers);
    setRows(leitura.rows);
    setResult(null);
    setColNome(acharColuna(leitura.headers, ['nome', 'name', 'contato']));
    setColTelefone(
      acharColuna(leitura.headers, [
        'telefone',
        'phone',
        'whatsapp',
        'celular',
        'fone',
        'phone_e164',
        'numero',
      ]),
    );
    setColEndereco(acharColuna(leitura.headers, ['endereco', 'address', 'local']));
    setColTipo(acharColuna(leitura.headers, ['tipo', 'kind', 'categoria']));
  };

  const handleImportar = async () => {
    if (classificadas.validas.length === 0) return;
    setImporting(true);
    setProgress(0);
    setResult(null);

    let success = 0;
    const errors: string[] = classificadas.ruins.map((r) => `Linha ${r.linha}: ${r.motivo}`);
    for (let i = 0; i < classificadas.validas.length; i++) {
      const item = classificadas.validas[i];
      try {
        await upsertContact({
          name: item.nome,
          phoneE164: item.phoneE164,
          address: item.endereco,
          kind: item.kind,
        });
        success += 1;
      } catch (err) {
        errors.push(`Linha ${item.linha}: ${await mensagemDeErro(err)}`);
      }
      setProgress(Math.round(((i + 1) / classificadas.validas.length) * 100));
    }

    const total = rows.length;
    setResult({ total, success, failed: total - success, errors });
    setImporting(false);
    if (success > 0)
      toast.success(
        `${success} contato${success > 1 ? 's' : ''} importado${success > 1 ? 's' : ''}`,
      );
  };

  const etapaAtual = result ? 'resultado' : importing ? 'importar' : passo;

  return (
    <ImportWizard
      open={open}
      onOpenChange={onOpenChange}
      titulo="Importar contatos via CSV"
      descricao="Envie um CSV com as colunas de nome e telefone para cadastrar seus contatos de uma vez."
      icone={<Upload aria-hidden="true" className="w-5 h-5 text-primary" />}
      etapas={ETAPAS}
      etapaAtual={etapaAtual}
      bloqueado={importing}
      aoFechar={reset}
      rodape={
        result ? (
          <>
            <Button variant="outline" onClick={reset}>
              Nova importação
            </Button>
            <Button onClick={() => onOpenChange(false)}>Fechar</Button>
          </>
        ) : passo === 'arquivo' ? (
          <Button
            variant="gradient"
            disabled={!arquivo || rows.length === 0}
            onClick={() => setPasso('conferir')}
          >
            Conferir
          </Button>
        ) : (
          <>
            <Button variant="outline" disabled={importing} onClick={() => setPasso('arquivo')}>
              Voltar
            </Button>
            <Button
              variant="gradient"
              onClick={handleImportar}
              disabled={importing || classificadas.validas.length === 0}
            >
              {importing ? (
                <>
                  <Loader2 aria-hidden="true" className="w-4 h-4 mr-2 animate-spin" />
                  Importando...
                </>
              ) : (
                `Importar ${classificadas.validas.length} contato${classificadas.validas.length === 1 ? '' : 's'}`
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
            tabIndex={0}
            className="border-2 border-dashed border-border/50 rounded-xl p-6 text-center hover:border-primary/50 transition-colors cursor-pointer"
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.target !== e.currentTarget) return;
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt"
              onChange={handleArquivo}
              className="hidden"
              aria-label="Arquivo CSV de contatos"
            />
            {arquivo ? (
              <div className="flex items-center justify-center gap-3">
                <FileText aria-hidden="true" className="w-8 h-8 text-primary" />
                <div className="text-left">
                  <p className="font-medium text-foreground">{arquivo.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {rows.length} linha{rows.length === 1 ? '' : 's'}
                  </p>
                </div>
                <Button
                  aria-label="Limpar arquivo selecionado"
                  variant="ghost"
                  size="icon"
                  className="ml-2"
                  onClick={(e) => {
                    e.stopPropagation();
                    reset();
                  }}
                >
                  <X aria-hidden="true" className="w-4 h-4" />
                </Button>
              </div>
            ) : (
              <>
                <Upload aria-hidden="true" className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">
                  Clique para selecionar o arquivo CSV
                </p>
              </>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Colunas esperadas: <span className="font-mono">nome</span> e{' '}
            <span className="font-mono">telefone</span>;<span className="font-mono"> endereco</span>{' '}
            e <span className="font-mono">tipo</span> são opcionais.
          </p>
        </>
      )}

      {passo === 'conferir' && !result && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <MapeamentoColuna
              id="contato-col-nome"
              rotulo="Nome"
              value={colNome}
              headers={headers}
              onChange={setColNome}
            />
            <MapeamentoColuna
              id="contato-col-telefone"
              rotulo="Telefone"
              value={colTelefone}
              headers={headers}
              onChange={setColTelefone}
            />
            <MapeamentoColuna
              id="contato-col-endereco"
              rotulo="Endereço (opcional)"
              value={colEndereco}
              headers={headers}
              onChange={setColEndereco}
              permitirNenhuma
            />
            <MapeamentoColuna
              id="contato-col-tipo"
              rotulo="Tipo (opcional)"
              value={colTipo}
              headers={headers}
              onChange={setColTipo}
              permitirNenhuma
            />
          </div>

          {(!colNome || !colTelefone) && (
            <div className="flex items-start gap-2 p-3 rounded-lg border border-warning/40 bg-warning/5">
              <AlertTriangle aria-hidden="true" className="w-4 h-4 text-warning mt-0.5 shrink-0" />
              <p className="text-xs text-muted-foreground">
                Escolha a coluna de nome e a de telefone para liberar a importação.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-center">
            <div className="p-2 rounded-lg bg-muted/50">
              <p className="text-lg font-bold text-foreground">{rows.length}</p>
              <p className="text-xs text-muted-foreground">Linhas</p>
            </div>
            <div className="p-2 rounded-lg bg-success/10">
              <p className="text-lg font-bold text-success">{classificadas.validas.length}</p>
              <p className="text-xs text-muted-foreground">Prontas</p>
            </div>
            <div className="p-2 rounded-lg bg-destructive/10">
              <p className="text-lg font-bold text-destructive">{classificadas.ruins.length}</p>
              <p className="text-xs text-muted-foreground">Com problema</p>
            </div>
          </div>

          {classificadas.validas.length > 0 && (
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">Prévia</p>
              <ul className="text-xs text-muted-foreground space-y-0.5 max-h-32 overflow-y-auto">
                {classificadas.validas.slice(0, 8).map((c) => (
                  <li key={c.linha} className="truncate">
                    {c.nome} · <span className="font-mono">{c.phoneE164}</span>
                    {c.endereco ? ` · ${c.endereco}` : ''}
                  </li>
                ))}
                {classificadas.validas.length > 8 && (
                  <li>+{classificadas.validas.length - 8} outro(s)</li>
                )}
              </ul>
            </div>
          )}

          {classificadas.ruins.length > 0 && (
            <div className="space-y-1 p-3 rounded-lg border border-destructive/40 bg-destructive/5">
              <p className="text-xs font-medium text-foreground flex items-center gap-1.5">
                <AlertTriangle aria-hidden="true" className="w-3.5 h-3.5 text-destructive" />
                {classificadas.ruins.length} linha{classificadas.ruins.length > 1 ? 's' : ''} com
                problema (não será importada)
              </p>
              <ul className="text-xs text-muted-foreground space-y-0.5 max-h-24 overflow-y-auto">
                {classificadas.ruins.slice(0, 8).map((r) => (
                  <li key={r.linha}>
                    Linha {r.linha}: {r.motivo}
                  </li>
                ))}
                {classificadas.ruins.length > 8 && (
                  <li>+{classificadas.ruins.length - 8} outra(s)</li>
                )}
              </ul>
            </div>
          )}
        </>
      )}

      {importing && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin text-primary" />
            <span className="text-sm text-muted-foreground">Importando contatos...</span>
          </div>
          <Progress value={progress} className="h-2" />
          <p className="text-xs text-muted-foreground text-right">{progress}%</p>
        </div>
      )}

      {result && (
        <div className="space-y-3 p-4 rounded-lg border bg-secondary/30">
          <p className="font-medium text-foreground">Resultado da importação</p>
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
              {result.errors.map((erro, i) => (
                <p key={i} className="text-xs text-destructive flex items-start gap-1">
                  <AlertTriangle aria-hidden="true" className="w-3 h-3 mt-0.5 shrink-0" />
                  {erro}
                </p>
              ))}
            </div>
          )}
        </div>
      )}
    </ImportWizard>
  );
}
