-- ============================================================================
-- Etapa 301 — o Lalamove espelha os colaboradores da Promo Brindes
--
-- Origem unica (decisao do dono): quem trabalha na Promo e em que cargo vive no
-- Departamento_Pessoal_V3 (frjbfeamybqsejlvmqbl). O Lalamove consome por
-- espelho somente-leitura — nao ha cadastro de pessoa aqui.
--
-- Estrutura real no DP (conferida na OpenAPI do projeto de producao em
-- 2026-12-06; as migrations 001/002 do repo estao defasadas):
--   colaboradores  - nome_completo, nome_social, cpf, email, telefone, celular,
--                    data_admissao, data_desligamento, cargo, departamento,
--                    cbo, status, foto_url, empresa_id. Cargo e departamento
--                    sao texto denormalizado: nao ha embed PostgREST.
--   cargos         - nome, cbo, nivel_hierarquico, ativo.
--   departamentos  - nome, codigo_centro_custo, ativo.
--
-- LGPD: cpf, salario, dados bancarios e endereco NAO entram no espelho. O
-- Lalamove so precisa de identidade profissional (nome, contato corporativo,
-- cargo, departamento, lotacao e status).
--
-- Reversao: DROP das tres tabelas e da view. Nenhum dado nasce aqui.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.ext_colaboradores (
  id                uuid PRIMARY KEY,
  nome              text NOT NULL,
  nome_social       text,
  email             text,
  telefone          text,
  celular           text,
  cargo             text,
  departamento      text,
  cbo               text,
  data_admissao     date,
  data_demissao     date,
  status            text,
  foto_url          text,
  sincronizado_em   timestamptz NOT NULL DEFAULT now(),
  atualizado_origem timestamptz
);

CREATE INDEX IF NOT EXISTS idx_ext_colaboradores_nome
  ON public.ext_colaboradores (lower(nome));
CREATE INDEX IF NOT EXISTS idx_ext_colaboradores_status
  ON public.ext_colaboradores (status);

-- Pendencias por departamento nao fazem sentido: cada linha ja e a pessoa
-- com seu cargo resolvido na origem. A tabela guarda o catalogo porque a
-- tela de selecao de responsavel precisa listar cargos ativos.
CREATE TABLE IF NOT EXISTS public.ext_cargos (
  id              uuid PRIMARY KEY,
  nome            text NOT NULL,
  cbo             text,
  nivel           text,
  ativo           boolean NOT NULL DEFAULT true,
  sincronizado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ext_departamentos (
  id              uuid PRIMARY KEY,
  nome            text NOT NULL,
  codigo          text,
  ativo           boolean NOT NULL DEFAULT true,
  sincronizado_em timestamptz NOT NULL DEFAULT now()
);

-- Uma linha por pessoa, ja com cargo e departamento resolvidos na origem.
CREATE OR REPLACE VIEW public.vw_colaboradores AS
SELECT c.id,
       c.nome,
       c.nome_social,
       COALESCE(c.nome_social, c.nome) AS nome_exibicao,
       c.email,
       c.telefone,
       c.celular,
       c.cargo,
       c.departamento,
       c.cbo,
       c.data_admissao,
       c.data_demissao,
       c.status,
       c.foto_url,
       c.sincronizado_em
  FROM public.ext_colaboradores c;

ALTER TABLE public.ext_colaboradores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ext_cargos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ext_departamentos ENABLE ROW LEVEL SECURITY;

-- Somente service_role escreve (a rotina de sincronizacao); authenticated le.
DROP POLICY IF EXISTS "Colaboradores externos: leitura autenticada" ON public.ext_colaboradores;
CREATE POLICY "Colaboradores externos: leitura autenticada" ON public.ext_colaboradores
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Cargos externos: leitura autenticada" ON public.ext_cargos;
CREATE POLICY "Cargos externos: leitura autenticada" ON public.ext_cargos
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Departamentos externos: leitura autenticada" ON public.ext_departamentos;
CREATE POLICY "Departamentos externos: leitura autenticada" ON public.ext_departamentos
  FOR SELECT TO authenticated USING (true);

GRANT SELECT ON public.ext_colaboradores, public.ext_cargos,
  public.ext_departamentos, public.vw_colaboradores
  TO authenticated;
GRANT ALL ON public.ext_colaboradores, public.ext_cargos, public.ext_departamentos
  TO service_role;

COMMENT ON TABLE public.ext_colaboradores IS
  'Espelho de Departamento_Pessoal_V3.colaboradores. Fonte unica: DP. Sem cpf, salario ou dados bancarios (LGPD).';
COMMENT ON TABLE public.ext_cargos IS
  'Espelho de Departamento_Pessoal_V3.cargos. Fonte unica: DP.';
COMMENT ON TABLE public.ext_departamentos IS
  'Espelho de Departamento_Pessoal_V3.departamentos. Fonte unica: DP.';
COMMENT ON VIEW public.vw_colaboradores IS
  'Colaboradores da Promo com cargo e departamento resolvidos. Consumo da aplicacao.';