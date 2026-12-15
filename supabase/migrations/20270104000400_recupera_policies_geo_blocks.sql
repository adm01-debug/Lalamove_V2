-- Recupera o estado REAL das policies de `geo_blocks` em producao.
--
-- Origem: auditoria de 2026-12-15 (dump do schema public x migrations do repo).
-- O repo cria tres policies por operacao em 20260108144121:220-232
-- ("Admins can insert/update/delete geo blocks"), mas o banco de producao NAO
-- tem nenhuma delas: foi substituido por uma policy unica `FOR ALL`
-- ("Admins can manage geo blocks") mais uma de leitura para `manager`
-- ("Managers can view geo blocks"), que nao existia em lugar nenhum do repo.
--
-- Por que importa:
--   1. A policy de `manager` da ao gestor a leitura da lista de paises/estados
--      bloqueados, necessaria na tela de configuracao. Recriar o ambiente so
--      pelo repo perderia esse acesso e o gestor veria a tela vazia.
--   2. As tres policies do repo eram `TO authenticated`; a do banco nao tem
--      clausula `TO`, entao vale para anon tambem -- mas o USING
--      `has_role(auth.uid(), 'admin')` ja barra anon (auth.uid() nulo). O
--      comportamento efetivo para dados e o mesmo.
--
-- Forma escolhida: alinhar o repo ao que EXISTE em producao, em vez de recriar
-- as tres originais. Trocar as policies em producao seria mudanca de
-- permissao sem necessidade; a leitura para manager e um ganho a preservar.
DROP POLICY IF EXISTS "Admins can insert geo blocks" ON public.geo_blocks;
DROP POLICY IF EXISTS "Admins can update geo blocks" ON public.geo_blocks;
DROP POLICY IF EXISTS "Admins can delete geo blocks" ON public.geo_blocks;

DROP POLICY IF EXISTS "Admins can manage geo blocks" ON public.geo_blocks;
CREATE POLICY "Admins can manage geo blocks" ON public.geo_blocks
  FOR ALL
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Managers can view geo blocks" ON public.geo_blocks;
CREATE POLICY "Managers can view geo blocks" ON public.geo_blocks
  FOR SELECT
  USING (public.has_role(auth.uid(), 'manager'));

-- Trigger de `updated_at` que existe em producao e nao em nenhuma migration.
-- A tabela `geo_blocks` tem a coluna `updated_at` (20251226015000:26) mas nada
-- a mantinha atualizada num ambiente recriado do repo: toda edicao de bloqueio
-- ficaria com a data de criacao. Mesmo padrao usado pelas demais tabelas
-- (`public.update_updated_at_column()`).
DROP TRIGGER IF EXISTS update_geo_blocks_updated_at ON public.geo_blocks;
CREATE TRIGGER update_geo_blocks_updated_at
  BEFORE UPDATE ON public.geo_blocks
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
