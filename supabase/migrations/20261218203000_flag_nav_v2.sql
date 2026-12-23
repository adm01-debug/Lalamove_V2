-- Item 683: flag de rollout da navegacao v2 (View Transitions na troca de rota
-- e barra de progresso no topo). Padrao ligado porque o comportamento atual do
-- app ja e o nav-v2; desligar no banco volta a navegacao direta, sem transicao.
--
-- A coluna e `name` (nao `flag_key`): producao tem DUAS tabelas de flag —
-- `feature_flags(name, rules, ...)`, criada em 20260513180430 e lida por
-- `useFeatureFlags`, e uma `feature_flags(flag_key, config, ...)` criada com
-- `CREATE TABLE IF NOT EXISTS` em outra migration, que virou no-op. Quem manda
-- e a primeira; este INSERT segue o tipo declarado em
-- `src/integrations/supabase/types/sistema.tables.ts`.
INSERT INTO public.feature_flags (name, description, is_enabled)
VALUES (
  'nav-v2',
  'Mudancas grandes de navegacao: View Transitions na troca de rota e barra de progresso no topo',
  true
)
ON CONFLICT (name) DO NOTHING;
