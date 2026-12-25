# P-08 · geo_blocks sem RLS (acesso do front)

<<<<<<< HEAD
**Status:** RESOLVIDO — conferido no repo em 2026-12-19 (item 824 da auditoria)
**Origem:** o glossário/lacunas gerado na branch `contexto` (linha rls)
=======
**Status:** ENCERRADO (real, nao apenas documental) — verificado no banco real em 2026-11-20 e reconferido
em 2026-12-18

> **Por que nao e "OBSOLETO":** a pendencia foi **resolvida** e, mais que isso, o repo foi alinhado ao banco:
> `supabase/migrations/20270104000400_recupera_policies_geo_blocks.sql` versiona as policies reais de producao
> (uma `FOR ALL` de admin + leitura para `manager`), que antes so existiam no banco. Recriar o ambiente pelo
> repo deixou de perder o acesso do gestor a tela de configuracao.
**Origem:** docs/contexto/regras/11-GLOSSARIO-E-LACUNAS.md (linha rls)
>>>>>>> origin/claude/fix-lote-edge-front-261217-2145

> **Verificacao real (2026-11-20, banco de producao):** `geo_blocks` tem policies RLS ativas em producao: admin ALL + manager SELECT.
>
> **Conferido no repo (2026-12-19, item 824):** a lacuna era de versionamento, nao de seguranca — e esta fechada:
>
> - `supabase/migrations/20251226015000_create_geo_blocks.sql` cria a tabela, os indices e liga RLS (`:33`).
> - `supabase/migrations/20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:215-232` cria as policies de admin.
> - `supabase/migrations/20270104000400_recupera_policies_geo_blocks.sql:28-44` alinha o repo a producao: `Admins can manage geo blocks` (FOR ALL) + `Managers can view geo blocks` (SELECT) + trigger de `updated_at`.
> - `supabase/migrations/20270109090000_mfa_exigido_nas_tabelas_de_seguranca.sql:39,45` exige MFA (AAL2) para admin e manager em `geo_blocks`.
>
> Nada pendente nesta frente.

## Problema
`geo_blocks` é acessada do front (src/pages/GeoBlockingPage.tsx) sem RLS encontrado nas migrations do repo. As demais telas de admin têm policy por papel; esta pode estar aberta ou depender de camada não documentada.

## Impacto no negócio
- Bloqueio geográfico é controle de segurança; sem RLS, qualquer autenticado pode ler/alterar a lista de geo-blocks.

## Ação
- Verificar no banco real (P-05 destrava) se geo_blocks tem policy; se não, migration aditiva criando policies admin-only (padrão das demais: admins ALL, managers SELECT — ver docs/contexto regras B).
- Regra 8: DDL em produção — confirmar com o dono.
