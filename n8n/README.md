# Workflows n8n — Lalamove (sem Bitrix24)

Exports JSON dos workflows n8n que operam a cotação, o pedido, o rastreamento e o POP/POD da
Lalamove. Ficam versionados aqui porque são parte da operação e não existem em nenhum outro lugar
do repositório — só na instância n8n.

<<<<<<< HEAD
O Bitrix24 foi descomissionado (migrations `20261221150000_descomissiona_bitrix24.sql` e
`20261221153101_desliga_bitrix24.sql`). Os fluxos abaixo falam com as edges do próprio projeto:

| Edge | Papel |
| --- | --- |
| `lalamove-api` (action `quotation`) | cota na Lalamove e grava `lalamove_quotations` |
| `lalamove-api` (action `order`) | cria o pedido e grava `lalamove_orders` + `lalamove_stops` |
| `lalamove-api` (action `get-order`) | busca o pedido e sincroniza `lalamove_stop_proofs` (POP/POD) |
| `lalamove-webhook` | webhook oficial da Lalamove: status, histórico, POP e POD |
| `geo-gateway` (action `geocode`) | geocodificação de coleta e entrega |
=======
Ver `docs/integracoes/README.md` (visão geral) e
`supabase/functions/lalamove-webhook/security.ts` (assinatura HMAC usada pelo n8n). O caminho
`supabase/functions/_shared/security.ts` nunca existiu — item 883 do quadro de auditoria.
>>>>>>> 6051be022 (docs: corrigir 18 documentos que afirmavam coisa falsa sobre o sistema)

## Conteúdo

| Arquivo | Workflow | Nós |
| --- | --- | --- |
| `workflows/f00-bootstrap.json` | LLM-F00 — Bootstrap Lalamove | 4 |
| `workflows/f01-cotacao.json` | LLM-F01 — Cotação Lalamove | 10 |
| `workflows/f02-pedido.json` | LLM-F02 — Pedido Lalamove | 7 |
| `workflows/f03-rastreamento.json` | LLM-F03 — Eventos Lalamove | 7 |
| `workflows/f04-pop-pod.json` | LLM-F04 — POP/POD Lalamove | 6 |
| `workflows/bundle-import.json` | os 5 acima em um único arquivo de importação | — |

O `bundle-import.json` é o artefato canônico: o nó de bootstrap carrega, embutido no próprio
código, os fluxos que ele cria. O `f00-bootstrap.json` é extraído desse bundle — usar uma cópia
anterior recriaria os fluxos em versão antiga.

Não edite os JSON à mão: eles são gerados por
`python3 scripts/n8n/gerar-workflows.py` (edite o gerador e rode-o).

## Fluxo funcional

- **F01 Cotação** — `POST /webhook/lalamove-cotacao` `{end_coleta, end_entrega, tel_coleta,
  tel_dest?, nome_dest?, veiculo?, pedido_referencia?}` → geocodifica coleta e entrega
  (`geo-gateway`) → `lalamove-api` action `quotation` → devolve `quotationId`, `stopIds`, preço e
  validade. Grava a referência em `lalamove_cotacao_ref` (telefones E.164 e nº do pedido no Promo
  Gifts), que a Lalamove não devolve.
- **F02 Pedido** — `POST /webhook/lalamove-pedido` `{quotation_id}` (ou `pedido_referencia`) → lê a
  cotação em `lalamove_quotations` e a referência → `lalamove-api` action `order` → devolve
  `orderId`, link de acompanhamento e total. A edge grava em `lalamove_orders`/`lalamove_stops`.
- **F03 Eventos** — `POST /webhook/lalamove-eventos` → responde 200 na hora e, quando o pedido é
  concluído, aciona o F04. É ponte opcional: o webhook oficial da Lalamove aponta para a edge
  `lalamove-webhook`, que já registra status e histórico.
- **F04 POP/POD** — `POST /webhook/lalamove-pod` `{orderId}` → `lalamove-api` action `get-order`,
  que confirma POP e POD e sincroniza `lalamove_stop_proofs` + `lalamove_orders.pod_received`.
- **F00 Bootstrap** — execução manual: cria/atualiza e ativa F01..F04 pela API do n8n.

## Como importar

No n8n: **Workflows → Import from File**. Use `bundle-import.json` para recriar os cinco de uma vez,
ou os arquivos de `workflows/` individualmente para atualizar só um fluxo.

Depois de importar:

1. **Variáveis** (Settings → Variables): `SUPABASE_SERVICE_ROLE_KEY` (chamadas às edges e às RPCs),
   `N8N_API_KEY` e, opcionalmente, `SUPABASE_URL` e `N8N_API_URL` (usados pelo bootstrap).
2. **Migration** `20270110007000_lalamove_cotacao_ref.sql` aplicada (tabela `lalamove_cotacao_ref` e
   RPC `lalamove_api_gravar_cotacao_ref`).
3. **Webhook oficial da Lalamove**: `lalamove-api` action `set-webhook` com a URL
   `https://<projeto>.supabase.co/functions/v1/lalamove-webhook`.
4. **Ativação** — o campo `active` do export é ignorado no import; ative manualmente os fluxos que
   devem rodar (o bootstrap faz isso por API).

## Segredos

Nenhum token em texto puro: os nós leem `{{ $env.SUPABASE_SERVICE_ROLE_KEY }}` e
`{{ $env.N8N_API_KEY }}`. Guarda automática: `node scripts/ci/check-repo-secrets.mjs`.

A chave e o segredo HMAC da Lalamove que ficaram públicos em `abd4a28` continuam exigindo rotação no
painel da Lalamove e em `supabase secrets set LALAMOVE_API_KEY=… LALAMOVE_API_SECRET=…` — o n8n não
guarda mais esses valores.

## Origem

Recuperados na auditoria de branches de 26/11/2026 (branches locais de 22–23/11/2026). Em
22/12/2026 foram reescritos para tirar o Bitrix24 do caminho — ver a PR correspondente para o
antes/depois.