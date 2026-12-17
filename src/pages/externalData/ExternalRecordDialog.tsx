import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { QueryState } from '@/components/ui/query-state';
import { Badge } from '@/components/ui/badge';
import {
  useExternalRecord,
  TABLE_LABELS,
  type ExternalTable,
  type ExternalRecord,
} from '@/hooks/useExternalData';

/**
 * A listagem mostra 5 colunas; a edge devolve o registro inteiro (CNPJ, razao
 * social, website, ramo, categoria, estados atendidos, admissao...). Este
 * dialogo le pela acao `get` da edge `external-companies`, que existia desde
 * sempre e nao tinha nenhum chamador no front.
 */

/** Chaves que a propria tabela ja mostra ou que nao dizem nada ao operador. */
const CAMPOS_OCULTOS = new Set(['id', 'empresa_id', 'foto_url']);

const ROTULOS: Record<string, string> = {
  name: 'Nome',
  nome: 'Nome',
  nome_exibicao: 'Nome',
  nome_social: 'Nome social',
  branch_name: 'Filial',
  trading_name: 'Nome fantasia',
  razao_social: 'Razão social',
  cnpj: 'CNPJ',
  website: 'Site',
  ramo_atividade: 'Ramo de atividade',
  status: 'Situação',
  is_customer: 'É cliente',
  is_supplier: 'É fornecedor',
  is_carrier: 'É transportadora',
  is_active: 'Ativo',
  sincronizado_em: 'Sincronizado em',
  contact_name: 'Contato',
  supplier_name: 'Fornecedor',
  phone: 'Telefone',
  telefone: 'Telefone',
  celular: 'Celular',
  whatsapp: 'WhatsApp',
  email: 'E-mail',
  address: 'Endereço',
  city: 'Cidade',
  state: 'UF',
  state_uf: 'UF',
  zip_code: 'CEP',
  type: 'Tipo',
  categoria: 'Categoria',
  tipo_fornecedor: 'Tipo de fornecedor',
  prazo_entrega_medio: 'Prazo médio de entrega',
  tem_integracao: 'Tem integração',
  tipo_transporte: 'Tipo de transporte',
  tipo_frete: 'Tipo de frete',
  estados_atendidos: 'Estados atendidos',
  cidades_atendidas: 'Cidades atendidas',
  transportadora_validada: 'Transportadora validada',
  cargo: 'Cargo',
  departamento: 'Departamento',
  cbo: 'CBO',
  data_admissao: 'Admissão',
  data_demissao: 'Demissão',
};

function rotulo(chave: string): string {
  return ROTULOS[chave] ?? chave.replace(/_/gu, ' ');
}

function valorLegivel(valor: unknown): string | null {
  if (valor === null || valor === undefined || valor === '') return null;
  if (typeof valor === 'boolean') return valor ? 'Sim' : 'Não';
  if (Array.isArray(valor)) return valor.length ? valor.join(', ') : null;
  if (typeof valor === 'object') return JSON.stringify(valor);
  return String(valor);
}

function nomeDoRegistro(registro: ExternalRecord): string {
  const candidatos = [registro.name, registro.nome, registro.nome_exibicao, registro.branch_name];
  const achado = candidatos.find((c): c is string => typeof c === 'string' && c.length > 0);
  return achado ?? 'Registro sem nome';
}

interface Props {
  table: ExternalTable;
  recordId: string | null;
  onClose: () => void;
}

export function ExternalRecordDialog({ table, recordId, onClose }: Props) {
  const { data, isLoading, isError, error, refetch } = useExternalRecord(table, recordId);
  const registro = data?.data ?? null;

  const campos = registro
    ? Object.entries(registro)
        .filter(([chave]) => !CAMPOS_OCULTOS.has(chave))
        .map(([chave, valor]) => [chave, valorLegivel(valor)] as const)
        .filter((par): par is readonly [string, string] => par[1] !== null)
    : [];

  return (
    <Dialog
      open={recordId !== null}
      onOpenChange={(aberto) => {
        if (!aberto) onClose();
      }}
    >
      <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{registro ? nomeDoRegistro(registro) : 'Detalhe do registro'}</DialogTitle>
          <DialogDescription>{TABLE_LABELS[table]}</DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <QueryState isLoading loadingText="Carregando registro..." />
        ) : isError ? (
          <QueryState
            isError
            error={error}
            onRetry={() => {
              void refetch();
            }}
            errorText="Não foi possível carregar o registro"
          />
        ) : campos.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            O cadastro externo não devolveu nenhum campo para este registro.
          </p>
        ) : (
          <dl className="divide-y divide-border/50">
            {campos.map(([chave, valor]) => (
              <div key={chave} className="grid grid-cols-[minmax(0,10rem)_1fr] gap-3 py-2">
                <dt className="text-sm text-muted-foreground capitalize">{rotulo(chave)}</dt>
                <dd className="text-sm text-foreground break-words">
                  {chave === 'status' ? <Badge variant="outline">{valor}</Badge> : valor}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </DialogContent>
    </Dialog>
  );
}
