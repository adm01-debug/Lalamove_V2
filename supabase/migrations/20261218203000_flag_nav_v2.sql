-- Item 683: flag de rollout da navegacao v2 (View Transitions na troca de rota
-- e barra de progresso no topo). Padrao ligado porque o comportamento atual do
-- app ja e o nav-v2; desligar no banco volta a navegacao direta, sem transicao.
INSERT INTO public.feature_flags (name, description, is_enabled)
VALUES (
  'nav-v2',
  'Mudancas grandes de navegacao: View Transitions na troca de rota e barra de progresso no topo',
  true
)
ON CONFLICT (name) DO NOTHING;
