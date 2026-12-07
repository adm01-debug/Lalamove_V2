# ADR 004: Contrato de erro versionado nas Edge Functions (v1 → v2)

## Status
Aceito

## Contexto
As Edge Functions (`supabase/functions/*`) respondem a chamadas do front, do Bitrix24 e
de rotinas internas. Quando o formato de erro muda, todo consumidor que analisa a
resposta quebra sem aviso — inclusive integrações que não temos como atualizar no
mesmo deploy.

## Decisão
2. Toda validação de entrada e formatação de erro passa por
   `supabase/functions/_shared/contract.ts` (`validateContract`, `ERROR_CODES`).
3. A versão do contrato é explícita no header `x-contract-version` (`v1` ou `v2`).
4. `v2` é **superset estrito** de `v1`: uma requisição `v1` válida continua aceita sob
   o header `v2`, e a forma da resposta é idêntica. O que v2 acrescenta não remove
   nem renomeia campo de v1.
5. A compatibilidade é coberta por teste de integração
   (`_shared/contract.integration.test.ts`), que roda cada payload nas duas versões.

## Consequências
- Quebrar compatibilidade vira um `v3`, nunca uma edição silenciosa de `v2`.
- Consumidor antigo (Bitrix24, cron) não precisa ser atualizado junto com o deploy.
- Uma função nova só é considerada pronta quando o teste de contrato passa nas duas
  versões.
