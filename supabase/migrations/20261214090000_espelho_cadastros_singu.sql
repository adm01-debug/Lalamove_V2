-- ============================================================================
-- Etapa 300 — o Lalamove espelha os cadastros do Singu, em vez de inventa-los
--
-- Origem unica (decisao do dono): empresas e contatos - clientes,
-- transportadoras e fornecedores - vivem no projeto Singu_V2
-- (pgxfvjmuubtbowutlide). O Lalamove consome por espelho, nunca por digitacao
-- local: mantem uma copia somente-leitura com o id de origem, para que nao
-- existam duas verdades sobre o mesmo fornecedor.
--
-- O que existia antes: a edge external-companies apontava EXTERNAL_SUPABASE_URL
-- para o projeto do Promo_Gifts_V4, onde `companies` nao tem `name` e
-- `carriers`/`contacts` sao views de outro modelo. Resultado em producao:
-- counts { companies: 0, carriers: 0, contacts: 0 } e
-- unavailable [customers, carriers, contacts] - a tela /external-data abria
-- vazia.
--
-- Estrutura real no Singu (conferida no banco em 2026-12-06):
--   companies  - `nome_crm` e o nome de exibicao; papeis em is_customer,
--                is_supplier e is_carrier; `razao_social`, `cnpj`, `website`,
--                `ramo_atividade`, `status` ('ativo'), `deleted_at` (soft delete).
--   contacts   - `company_id`, `first_name`/`last_name`, `full_name`, `cargo`,
--                `departamento`, `email`, `phone`, `whatsapp`, `deleted_at`.
--   carriers   - 1:1 com companies (`company_id` UNIQUE): tipo_transporte,
--                tipo_frete, estados_atendidos, cidades_atendidas,
--                transportadora_validada, tabela_frete.
--   suppliers  - 1:1 com companies: categoria, tipo_fornecedor, produtos,
--                prazo_entrega_medio, tem_integracao.
--
-- Reversao: DROP das quatro tabelas e da view. Nenhum dado nasce aqui.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.ext_empresas (
  id                uuid PRIMARY KEY,
  nome              text NOT NULL,
  razao_social      text,
  nome_fantasia     text,
  cnpj              text,
  website           text,
  ramo_atividade    text,
  status            text,
  is_customer       boolean NOT NULL DEFAULT false,
  is_supplier       boolean NOT NULL DEFAULT false,
  is_carrier        boolean NOT NULL DEFAULT false,
  sincronizado_em   timestamptz NOT NULL DEFAULT now(),
  atualizado_origem timestamptz
);

CREATE TABLE IF NOT EXISTS public.ext_contatos (
  id                uuid PRIMARY KEY,
  empresa_id        uuid REFERENCES public.ext_empresas(id) ON DELETE CASCADE,
  nome              text NOT NULL,
  cargo             text,
  departamento      text,
  email             text,
  telefone          text,
  whatsapp          text,
  sincronizado_em   timestamptz NOT NULL DEFAULT now(),
  atualizado_origem timestamptz
);

CREATE TABLE IF NOT EXISTS public.ext_transportadoras (
  empresa_id             uuid PRIMARY KEY REFERENCES public.ext_empresas(id) ON DELETE CASCADE,
  tipo_transporte        text,
  tipo_frete             text,
  estados_atendidos      text[],
  cidades_atendidas      text[],
  transportadora_validada boolean,
  tabela_frete           jsonb,
  sincronizado_em        timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ext_fornecedores (
  empresa_id            uuid PRIMARY KEY REFERENCES public.ext_empresas(id) ON DELETE CASCADE,
  categoria             text,
  tipo_fornecedor       text,
  produtos              text[],
  prazo_entrega_medio   integer,
  tem_integracao        boolean,
  sincronizado_em       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ext_empresas_nome ON public.ext_empresas (nome);
CREATE INDEX IF NOT EXISTS idx_ext_contatos_empresa ON public.ext_contatos (empresa_id);

-- View unica que a tela /external-data e o autocomplete de endereco consomem.
-- Uma linha por (empresa, papel), porque a mesma empresa pode ser cliente e
-- transportadora: o filtro por papel e o que separa as abas da tela.
--
-- Os nomes de coluna seguem o contrato que o frontend (ExternalRecord) ja
-- usa: name, trading_name, cnpj, phone, email, city. Endereco completo nao
-- existe no Singu para empresas; quem tem e a transportadora, por UF/cidade.
CREATE OR REPLACE VIEW public.vw_cadastros_externos
WITH (security_invoker = true) AS
  SELECT e.id,
         e.nome                                        AS name,
         e.nome_fantasia                               AS trading_name,
         e.razao_social,
         e.cnpj,
         e.website,
         e.ramo_atividade,
         e.status,
         -- array_remove tira os NULL dos papeis que a empresa nao exerce:
         -- `papeis @> ARRAY['carrier']` (o filtro da aba) nunca casaria com
         -- {NULL,NULL,carrier}.
         array_remove(ARRAY[
           CASE WHEN e.is_customer THEN 'customer' END,
           CASE WHEN e.is_supplier THEN 'supplier' END,
           CASE WHEN e.is_carrier  THEN 'carrier'  END
         ], NULL)                                      AS papeis,
         c.nome                                        AS contact_name,
         c.email,
         c.telefone                                    AS phone,
         c.whatsapp,
         c.cargo,
         c.departamento,
         -- Cidade da transportadora: primeira cidade atendida, so para exibir.
         (t.cidades_atendidas)[1]                      AS city,
         t.estados_atendidos,
         t.cidades_atendidas,
         t.tipo_transporte,
         t.tipo_frete,
         t.transportadora_validada,
         f.categoria,
         f.tipo_fornecedor,
         f.prazo_entrega_medio,
         f.tem_integracao,
         e.sincronizado_em
    FROM public.ext_empresas e
    -- Contato principal: o primeiro cadastrado da empresa (a lateral evita
    -- multiplicar a linha por contato).
    LEFT JOIN LATERAL (
      SELECT nome, email, telefone, whatsapp, cargo, departamento
        FROM public.ext_contatos x
       WHERE x.empresa_id = e.id
       ORDER BY x.nome
       LIMIT 1
    ) c ON true
    LEFT JOIN public.ext_transportadoras t ON t.empresa_id = e.id
    LEFT JOIN public.ext_fornecedores   f ON f.empresa_id = e.id
   WHERE e.is_customer OR e.is_supplier OR e.is_carrier;

ALTER TABLE public.ext_empresas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ext_contatos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ext_transportadoras ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ext_fornecedores ENABLE ROW LEVEL SECURITY;

-- Somente service_role escreve (a rotina de sincronizacao). Todo usuario
-- autenticado com papel operacional le. Sem policy de escrita para
-- authenticated: o cadastro e do Singu.
DROP POLICY IF EXISTS "Cadastros externos: leitura autenticada" ON public.ext_empresas;
CREATE POLICY "Cadastros externos: leitura autenticada" ON public.ext_empresas
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Contatos externos: leitura autenticada" ON public.ext_contatos;
CREATE POLICY "Contatos externos: leitura autenticada" ON public.ext_contatos
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Transportadoras externas: leitura autenticada" ON public.ext_transportadoras;
CREATE POLICY "Transportadoras externas: leitura autenticada" ON public.ext_transportadoras
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Fornecedores externos: leitura autenticada" ON public.ext_fornecedores;
CREATE POLICY "Fornecedores externos: leitura autenticada" ON public.ext_fornecedores
  FOR SELECT TO authenticated USING (true);

GRANT SELECT ON public.ext_empresas, public.ext_contatos,
  public.ext_transportadoras, public.ext_fornecedores, public.vw_cadastros_externos
  TO authenticated;
GRANT ALL ON public.ext_empresas, public.ext_contatos,
  public.ext_transportadoras, public.ext_fornecedores
  TO service_role;

COMMENT ON TABLE public.ext_empresas IS
  'Espelho de Singu_V2.companies. Fonte unica: Singu. Escrita apenas pela rotina de sincronizacao.';
COMMENT ON TABLE public.ext_contatos IS
  'Espelho de Singu_V2.contacts. Fonte unica: Singu.';
COMMENT ON TABLE public.ext_transportadoras IS
  'Espelho de Singu_V2.carriers. Fonte unica: Singu.';
COMMENT ON TABLE public.ext_fornecedores IS
  'Espelho de Singu_V2.suppliers. Fonte unica: Singu.';
