# Auditoria de branches — 31/12/2026

Medição contra `main` = `ad67549b8b911e81df35e374a9b61b6504208cac` (árvore `508f8ad129b9eedb8240e427e3bfa67edf5259fb`), clone completo, inventário das 11:42 UTC.

| Veredito | Branches |
|---|---|
| EXCLUÍDA | 289 |
| MANTIDA | 21 |
| ATIVA (commit nas últimas 24 h) | 23 |
| Total do inventário | 333 |

Restaurar qualquer uma: `git push origin <SHA>:refs/heads/<branch>`.

## Como foi provado

1. `git rev-list --count main..B` = 0, ou `git merge-tree --write-tree main B` com saída 0 e árvore igual à da `main`.
2. Sem isso, procura do commit S da `main` em que `git merge-tree --write-tree S B` devolve a própria árvore de S: a branch entrou inteira na `main` em S, e o que difere hoje foi mudado depois pela própria `main`.
3. Sem S, o resíduo foi lido linha a linha. Inédita = linha que nunca existiu na história da `main`.

Banco: o token de acesso respondeu 401. O estado de produção veio da coleta automática da branch `contexto` (`e5dabd70`, 31/12 03:25 -03). Edges em produção: NÃO VERIFICADO, a coleta não traz a lista.

A exclusão usou `updateRefs` com `beforeOid` = SHA analisado: ponta diferente faria o GitHub recusar o lote. Nenhuma das excluídas tinha PR aberta.

## EXCLUÍDA — merge não muda a `main` (60)

Saída da prova: código 0 e árvore `508f8ad1` em todas.

```
cb415cc1b7ff53a625df65003bde13c88adbd1af arquivo-261218/fix-baseline-environment-preview-261215-0240
b72cc5dd1d0c9815f1218cd6e3d0ccadcbc8a570 arquivo-261218/fix-baseline-environment-preview-261215-0340
cabf8512416d643b1c90037186e15be01b8d8d0e arquivo-261218/pr1079
fa672889fc0f201ae2436eb73186704a1ee6bcd2 arquivo-local/2026-12-09/claude-fix-inventario-banco-sem-rpc-261201-0919
12fb6ebbe46f2d89a4e205d51a82c6532a3e9d5b arquivo-local/2026-12-09/claude-refactor-schedule-validation-261210-1600
7f32e9fa1921b77140f6a9a96e4f0e107460d281 arquivo-local/2026-12-09/copilot-chore-marcar-etapas-implementadas-261204-2200
535ac60a07e903a6368934c0bde26a2df66a781c arquivo-local/2026-12-09/copilot-feat-alertas-webhook-quota-261203-2245
f5df3a753f052c13eb502cf201408a09320af66d arquivo-local/2026-12-09/copilot-fix-aplica-migrations-pendentes-261203-1710
dd08269ec206322dd943dc6dacff01ec4526780c arquivo-local/2026-12-09/copilot-fix-geo-notificacao-entrega-261203-1500
b17a701bde7007338bef0a2aa342ca1d2177aae3 arquivo-local/2026-12-09/copilot-fix-geocode-fallback-array-261204-0115
0456e8f216f43775a4489f10a50dfa6b13a381fc arquivo-local/2026-12-09/copilot-fix-optout-phone-normalization-261205-0620
93bd5361dbe2ce6c3da10a868569b10206e097d0 arquivo-local/2026-12-09/copilot-infra-schedule-processing-log-cleanup-261204-1310
7f32e9fa1921b77140f6a9a96e4f0e107460d281 arquivo-local/2026-12-09/m720
7f32e9fa1921b77140f6a9a96e4f0e107460d281 arquivo/2026-12-06/copilot-chore-marcar-etapas-implementadas-261204-2200
f5df3a753f052c13eb502cf201408a09320af66d arquivo/2026-12-06/copilot-fix-aplica-migrations-pendentes-261203-1710
cf6a6869d85bb1ff1c534746ba4bdf249271faa1 arquivo/2026-12-06/copilot-fix-deno-dotenv-envpath-261205-0145
b17a701bde7007338bef0a2aa342ca1d2177aae3 arquivo/2026-12-06/copilot-fix-geocode-fallback-array-261204-0115
ce4de1374e9058a0ae19e5aa0b249501fb92fb0b arquivo/2026-12-06/copilot-fix-google3d-fallback-261204-2330
0456e8f216f43775a4489f10a50dfa6b13a381fc arquivo/2026-12-06/copilot-fix-optout-phone-normalization-261205-0620
9f843d1211918ab986a183b42aa381aef24e7aad arquivo/2026-12-06/copilot-fix-priority-fee-recusa-261204-0140
0a1d22b0d9bfb9ddd6e916a0af6cd96f8dabc088 arquivo/2026-12-06/copilot-fix-reset-password-gate-261205-0540
3284fcf51e378aef079bd111924d0d464fd67a9d arquivo/2026-12-06/copilot-fix-risk-rule-half-score-261204-0640
01d11c5d1f207dcc11b03533bf53041256698083 arquivo/2026-12-06/copilot-fix-security-empty-on-error-261205-0430
f72d412eccdca53295126d9a69ae2615922f0945 arquivo/stash/2026-12-12/stash3-delivery-metrics-remocao
eef2a7e9526a1574371fab83d0322e73c2198c2a claude/chore-chaves-api-supabase-261224-1539
c904a0b76d9f4c0600092e1a8f55acc5ec6cbe01 claude/chore-fecha-21-35-180104-1500
f75aaa2b3ccf57d387b11f5f8b0e1f573ba1a09c claude/chore-guard-camadas-261226-1605
7dd206d1add8a8dccd21f7d75262c25107d52f5b claude/chore-guard-reversao-migration-281228-1830
7eb246c6bb0fbec4b64f1e0a12b2c11e6b7e4f98 claude/chore-guard-rls-261226-1605
7c3ec31b51b32bc674577d0e7942bea020039e48 claude/chore-lint-edges-261226-1605
608da6fd4e6d50ef2d673f47e84d25229c79cf83 claude/chore-lint-edges-271227-1515
35cb0b3d0b94344fa1c2e5e970402e9d62e60fed claude/ci-aviso-guarda-so-o-ultimo-261227-1235
1ad48c2e8cb0f5d44c4a8187df01c0eab16ff71a claude/ci-limite-tempo-testes-261227-1535
a4d8426d2c4b8c2bc21eeb9c2f20074489d07299 claude/docs-agents-verdades-261226-1605
8dca8d1764fa76029901d4bacb67ac424c4b55a1 claude/feat-edge-health-261226-1605
87a57ede62f5734b71ed71dd55a9c6b605fcb160 claude/feat-visoes-paradas-mensagens-261227-1340
7cf2375d68efb45068168e74ef5034922301efe7 claude/fix-auth-jwt-sem-assinatura-261225-2340
3d67f0e049bef03feb54e8277b4986c6a0e90463 claude/fix-baseline-exports-vencida-261227-1332
01bd99450a5ce22215f7c7401c04e43237d8404d claude/fix-baseline-ruleset-trava-banco-271227-1640
6270f55b7253578599a2b6f05776c95418b47c8b claude/fix-bot-ledger-parte-da-main-271227-1820
301a236d72f27784b361d8f19bdef455ef5d9623 claude/fix-e2e-fixture-view-271227-1640
bdd78b633b4b12b87370dc56d439ddb09019db95 claude/fix-e2e-por-papel-so-rbac-271227-1455
25a541a251b4fbc4983e5dc81544cffbf6778999 claude/fix-exports-baseline-vocab-271227-1120
e51d7a32e1eba69590f9bd276f46b6c7db57c706 claude/fix-guarda-segredo-nome-longo-261227-1350
6c5e7c514393f0286fd04f034107d3455bde82f3 claude/fix-leitura-pedidos-motoristas-261227-1255
9da0214d5f6eeb96de39f5ee213f25261de4a49f claude/fix-llm-wh-proxy-261226-1605
95eccecbf19ac0bce8d581498572cdac8f587711 claude/fix-login-guard-261226-1605
51acc0e84135a8d982d5381d060b454f5d7eddd8 claude/fix-mvs-faturamento-rpc-2212-2155
d1356a28ab70ed92c6f909bdcf545ec8e77bc570 claude/fix-rls-role-permissions-261226-1605
b67cfd0e6bae2edbfe18c48d44c49760c2b752a9 claude/fix-rls-system-logs-261226-1605
0c0daadd8a6b6e3e7cb1b1bf7532ed83552c6737 claude/fix-testes-herdados-271227-1155
c4abdb892f4bd5f59cefc4000c136333cd38139f claude/fix-tipos-iguais-ao-banco-261228-1755
97beda0c25e06732cdf5fa60b23dcd1a32988747 claude/fix-titulo-duplicado-180104-1500
c4937951d4d7d788d83a7f9310e64df12de55a98 claude/infra-backup-com-senha-261225-1824
897987992be683b195174758b87f8bb0573d96e8 claude/infra-backup-criptografado-271227-1535
cabbf5fa6d25383433971b2d23338f5ad37b4414 claude/infra-fila-ci-261226-1735
7c9f4c21d612352b00a853541cac116d572865bc claude/infra-vercel-sem-previa-261226-1838
7c08277ec07fd4b6337d0208830684ed825585f5 copilot/chore-reparse-contexto-261226
a6bef18eba6fb3ab59cac10199667045afc25265 resgate/20261223/basemain-refs-heads-claude-fix-mvs-faturamento-rpc-2212-2155-a6bef18
1783057ff63e04fc0069ec0894a75908f53be719 resgate/20261223/basemain-refs-heads-claude-fix-updated-at-sem-bitrix-2212-23-1783057
```

## EXCLUÍDA — entrou inteira na `main` no commit S (133)

Colunas: SHA da ponta, commit S, branch.

```
7bbd5a0ac7af28556d6d6a15f116d845b401eef6 0817a0d9 arquivo-261218/chore-docs-ci-261229-1800
41ec1826af4502038ab0b3879e78c56630c205b1 984a0c1c arquivo-261218/feat-top-motoristas-cache-261213-0011
2233f16f7362fc5cd8b2369d788e9e82830bad10 01b5b456 arquivo-261218/fix-bitrix24-claim-fila-261215-0240
42f203d2db8fd94f8922ddb06b5abe854b273c40 b7310981 arquivo-261218/fix-esqueci-senha-1131-261215-0500
112b175fc6fbe9f18cfdb845958f476b7c970478 c76a5408 arquivo-261218/fix-migration-evidence-261229-2000
7a13d2d7e9e957eac95ac25affe85de41406101b a33e9f8d arquivo-261218/fix-webhook-idempotencia-decisao-261215-0320
645a79903d2e2725881eed5b3653b5adcb15372b f96e032d arquivo-261218/pr1064
f69cc51ac3b1804e70b2e4adfb74487c6d531909 c261923e arquivo-261218/pr1076
75560019648f1d29342b87423037120bb0908e3b 24704e9f arquivo-261218/pr1129
a96c86a568520dde3b239a363b043db2e0f30ae6 6a4c9997 arquivo-local/2026-12-09/claude-chore-backlog-p04-p15-261207-2340
6349cb357543784d3a4afb8cbf83fd6e0928ade0 7b1f1d51 arquivo-local/2026-12-09/claude-docs-vercel-equipe-nova-261208-1418
f325977471fc3f0e8f94ba290a94d06d9a3de4ef 724c99f4 arquivo-local/2026-12-09/claude-feat-cron-espelhos-261206-2000
393ba1e8fc9ba26bc6fe8ecadd1d8af2cd240006 d3d332d8 arquivo-local/2026-12-09/copilot-chore-remove-dead-components-261204-1025
ef456f0a38216d9f6f55c46afdbd65065ca2d77c 98348c29 arquivo-local/2026-12-09/copilot-fix-edge-io-test-0512
a634421abfe795dee74f78acd414820f9c3df2b5 44eb4aef arquivo-local/2026-12-09/copilot-fix-escape-busca-postgrest-261206-0330
1ecffdc06222eebb602d119d6a4f88a858150bee 020e4018 arquivo/2026-12-06/claude-chore-progresso-consolida-261204-2230
101fd6ad4a80af5c0176fa6a75db674f233fa865 ab1afefb arquivo/2026-12-06/copilot-chore-207-remove-hook-morto-261205-1200
8d35469a3b7bf93c5df4f8d6d15109250bccef69 a08b5f76 arquivo/2026-12-06/copilot-chore-208-gitignore-coverage-261205-1230
64c324b43e09a30de7aa986f4e6d29282ed147f9 b664cfc0 arquivo/2026-12-06/copilot-chore-docs-required-checks-261204-2300
8a134bfa12761aff663e93ad31217f480a8694de d992ee97 arquivo/2026-12-06/copilot-chore-driver-detail-hooks-260206-0230
32ef7ceac1df961c8b191f88de8a5b84cd7fd7cd d69138ee arquivo/2026-12-06/copilot-chore-lint-ratchet-261205-0900
cb725798ab3341a64e55d2463a7ff685047a290c f5d39bba arquivo/2026-12-06/copilot-chore-lintstagedrc-morta-261205-2130
21639213bc439944778336ade9ecda64bee61164 5df4d0c9 arquivo/2026-12-06/copilot-chore-mark-progress-261205-1500
930e6a12a61f54d592bbc2cd7f7a0f733ed5e232 7ec4eb63 arquivo/2026-12-06/copilot-chore-progresso-onde-4-261204-1130
e0e00b704503d93ba10ecb09a6ccc4425d51016f d36033f1 arquivo/2026-12-06/copilot-chore-test-deps-260206-0100
47a0f7df9c11cca3561bd1930d1c2689919d6121 66616b41 arquivo/2026-12-06/copilot-docs-data-dictionary-260206-0400
9c5a9f191935c05ec59327c9569f0f038e35783b 66a18f96 arquivo/2026-12-06/copilot-docs-etapas-063-065-100-101-261205-0330
7d7ac96385d3aa59b32e68f8c86982f0cb79b2c7 c6f016ec arquivo/2026-12-06/copilot-docs-linha-base-verificavel-261205-2130
1146d17cb9a7d06cb1e0b3000509f47a61bd6466 b947acb3 arquivo/2026-12-06/copilot-docs-marca-232-271-277-261205-2115
aef204213fe6237f6077395c884462559b01d6e4 af56acd9 arquivo/2026-12-06/copilot-docs-marca-lote-098-261205-2200
58874b1d02e58554d63d4c16800c00b71b1d179c 4113f4c5 arquivo/2026-12-06/copilot-feat-hmac-lalamove-api-260206-0900
1ef9a8b576eae82d5ac55b5eed52acfe095ec478 f788285f arquivo/2026-12-06/copilot-feat-mfa-rotas-privilegio-261203-2200
c74b3de5510a0aabcf73aec8627829a2827ce853 9444cea5 arquivo/2026-12-06/copilot-feat-migrations-pendentes-261204-2230
045270d9cc006e34c83eb86ffb07b4731376b213 147677aa arquivo/2026-12-06/copilot-feat-rotate-tokens-cron-261205-0300
987cd35c43ea64f28eebaed7d8d4fee6fea77872 d9679142 arquivo/2026-12-06/copilot-feat-ui-209-300-261205-2000
af2ac57e1fa207f37494e164bf8c8b54fbd0cd8f 445b5725 arquivo/2026-12-06/copilot-feat-ui-211-213-261205-2030
91c24f09cfb68da84bab8b52966ec157a024cf34 baa8f68a arquivo/2026-12-06/copilot-feat-ui-265-266-261205-2100
b806d0fa8ccc1b018abb2b176123a4728848b6d6 15c3a886 arquivo/2026-12-06/copilot-fix-014-rebase-261203-2300
6e82720cdc1803244a4d9783104ef5191556cc4a a2e7a0c5 arquivo/2026-12-06/copilot-fix-034-credenciais-lalamove-261203-2145
8a980d5cc343d43551cf0aa2ce975df4b0d91600 11a36737 arquivo/2026-12-06/copilot-fix-205-telemetria-quota-261205-1100
18be882ed69cd02b0f736ce72c3bf936b947a76e 4cb82be4 arquivo/2026-12-06/copilot-fix-206-geo-admin-contrato-261205-1130
eb8d9e3eec8deaed19b7da87001fae74b74fea2d 6d07c780 arquivo/2026-12-06/copilot-fix-alert-config-conflict-261205-0400
66cc336d12a0cfc199db0d979a54fc5f73dd94d7 17242ece arquivo/2026-12-06/copilot-fix-avaliacao-failure-rate-percentual-261204-0340
a4faa0f31d328e2c8484e2bc46cd2a9021b23529 099e22cb arquivo/2026-12-06/copilot-fix-baseline-github-261205-0135
9f7e729ff673b8824d71c2b4ca0fb4e8f503d85f bb8cc9d5 arquivo/2026-12-06/copilot-fix-bitrix-erro-corpo-200-261206-0600
f646af52ef22d5f3285e8eabc4d8f4f819320247 963801ec arquivo/2026-12-06/copilot-fix-bitrix-etapa-status-novo-129-261205-1500
ed93eca9899ddd33d2bdf3f36647974ee7cd4749 fac956c6 arquivo/2026-12-06/copilot-fix-cadeia-migrations-zero-261205-2100
89acc647f9211bff8e3daad0214dfbd85f079f58 8a5147c4 arquivo/2026-12-06/copilot-fix-channel-fetch-timeout-261204-1500
e9266d19b22ba22477635cf03a482a70e75102e6 ab59ab68 arquivo/2026-12-06/copilot-fix-cidr-whitelist-260206-0030
56a6d9090c007e90413240008605abd159a94078 4d2770f9 arquivo/2026-12-06/copilot-fix-comprovante-popup-261206-0200
c492b4cd4b768da94eeb680d21d68860058a5edb 216ab5ca arquivo/2026-12-06/copilot-fix-contadores-reset-senha-261206-0300
17c608daa91dba314e14523900a2abe49f990cad 4d55959b arquivo/2026-12-06/copilot-fix-coordenada-cep-261205-0420
6509996f280dcf93cf19e741dcc2da14dc5d3258 8c79059b arquivo/2026-12-06/copilot-fix-cron-duplicado-260206-1330
cfcb5d6142613032a8c1680497cf96c9c45ee8bf 99987529 arquivo/2026-12-06/copilot-fix-dedup-progresso-261205-0145
2c16a380bb07e62a00a23ea4d4a8792624dc8186 735a6615 arquivo/2026-12-06/copilot-fix-defer-recipients-260206-0300
32e0d5bebcb442d1521dc1adf379244bb626e091 d812d990 arquivo/2026-12-06/copilot-fix-e2e-geo-skip-260206-0120
14b392246897ad5e14c94cdce2afdc16cfa3e9b0 22092ee1 arquivo/2026-12-06/copilot-fix-edge-timeouts-261204-2100
a634421abfe795dee74f78acd414820f9c3df2b5 44eb4aef arquivo/2026-12-06/copilot-fix-escape-busca-postgrest-261206-0330
9a3fc28e1ba0ce112455d7c8bd7e5a86d0365824 f5ccac8b arquivo/2026-12-06/copilot-fix-eta-tolerancia-261205-0500
5919b25467a0ac0ed305fe688d5c829da6cb2de6 cc5fc262 arquivo/2026-12-06/copilot-fix-fk-autoria-set-null-260206-1400
f6f39c03e1b7569a7b2663d80ab9b661f17861a4 f5546675 arquivo/2026-12-06/copilot-fix-health-score-perf-260206-1030
3994834dae3126bc6b8c6061c4319b06fc6a339e dd43cdd7 arquivo/2026-12-06/copilot-fix-integration-test-auth-261204-1530
6f1b77830f5962f8601b9f5ba7f8cf7debef98aa 3b6b6501 arquivo/2026-12-06/copilot-fix-invalidacao-motorista-261205-1130
de592af3c39e94a7464d0d77f7db49ea669ff12c 42887929 arquivo/2026-12-06/copilot-fix-login-redirect-from-260206-0500
f228d6ce8210ddb101e692c62315bee9d378864e 398e80b7 arquivo/2026-12-06/copilot-fix-map-refetch-261204-1900
3878a88d0227fbfd5af53d88d7263f9188be58de 54acf725 arquivo/2026-12-06/copilot-fix-mapbox-token-spinner-261204-1650
bd624942acb8c97b8bd36c073535b9623d365e3e b521ca19 arquivo/2026-12-06/copilot-fix-new-device-alert-resend-261204-0600
bbeee6936da0bf76037b7a3737c7e90d6f50354c d78088d1 arquivo/2026-12-06/copilot-fix-nota-motorista-ausente-261205-1330
3796c44d93aa2c854253faa0712518692cc3f26a 00963a57 arquivo/2026-12-06/copilot-fix-notfound-suspense-261205-0600
236c3be5d31fd89ff9db84cb0be2576dcc7c9804 38a5d0e7 arquivo/2026-12-06/copilot-fix-ontime-single-source-261204-0700
87d0cc94a08a4a2700ca374d17e88676b0d5abfd 7d5ce717 arquivo/2026-12-06/copilot-fix-paginate-drivers-261204-1700
d99a82bebc9e01e2f5be9bf038ade293c6ddcc88 367f5b84 arquivo/2026-12-06/copilot-fix-paginate-incidents-261204-1730
6d9705f4d292d79e84df2c0c5d8c5840203d7e4e 1bcf0671 arquivo/2026-12-06/copilot-fix-paginate-logs-261204-1800
42ae7dbe7134beedea9b6402c1b18b34ebda0eb2 f432c85a arquivo/2026-12-06/copilot-fix-permissoes-chave-uuid-261204-1610
e062df88c6b460b16e2d0b53f181a2a398ffc692 a66c8565 arquivo/2026-12-06/copilot-fix-pod-parada-identificada-261206-0500
b559cc4c6309222a735d49ecfb85a6487ba63e37 a79a3339 arquivo/2026-12-06/copilot-fix-realtime-baseline-260206-0800
a95874ae9d6c93ccd026124d0fa9e03fa0ce8538 8125b8d7 arquivo/2026-12-06/copilot-fix-risk-rules-campos-mudos-261204-1725
e23618d290b50f5656a9e12e03d5f9b66836e498 39471e6f arquivo/2026-12-06/copilot-fix-status-map-260206-0010
832e2bd185981a105bf2a1057b6612bb2617d13c 44e7f274 arquivo/2026-12-06/copilot-fix-urg-260206-1700
a52566a71c09a733ca93631b2c4488c91135eddd 44e7f274 arquivo/2026-12-06/copilot-fix-urgencia-fila-260206-1700
f3efc1869b82e6ba2b22ce8b7f9719eb23b1a3b7 6f6bfac7 arquivo/2026-12-06/copilot-infra-inventario-ci-260206-0200
209ed82ea5430b1a054ebdd8c6a5d9e77f7d87ee 01968197 arquivo/2026-12-06/copilot-perf-export-periodo-completo-261205-0510
b5ed7aaa3f8c13923325f7d031916fb7a9354ab1 a42bb8be arquivo/2026-12-06/copilot-test-login-lockout-261204-2200
8794cfbcfdc8cce6ca854582a119d3c06ce0f7e0 da806a63 arquivo/2026-12-06/fix720marcas
c0cd630097cd8c482a90c51b8a87bed7a5c5f660 40d60cc6 arquivo/2026-12-06/fixmain
2909f354f95f2dc3ec2509ed192a8ff632d22668 37ca885d claude/chore-fecha-133-180104-1500
53e236ef3c4f2fa66eae21506ff03873186a0bd3 89f57aed claude/chore-fecha-ja-resolvidos-180104-1500
4b99502ff8f6d9a5cc5540b58334fb7ec00bd3f1 cf002075 claude/chore-ledger-sincroniza-271227-1705
04a662b861e9c3bfe19b998a864e95dec31d970b 8ae39f94 claude/chore-permissoes-visoes-operador-261227-1300
91da37d474b72d37eb5f3e51629e712c89edbb32 72d30ede claude/ci-alerta-falha-261226-1605
b6c166287a717a254d9b3a88bbf43adec4139fb0 2664c1a7 claude/ci-deploy-edges-portao-261226-1605
2107307e3dd75e8561c781b9ee2d57bf2afb53ca 2664c1a7 claude/ci-deploy-edges-portao-271227-1515
77dc890af5f15beee5959a7aa6aab59335cf7b42 d94a2133 claude/ci-replay-migrations-271227-1515
5eba5887fe40a566990c2927ef8b179d8ba1dd5e 2aba564e claude/feat-external-schema-2306
1bac663ae9a46da7e8aa52ea41f0a524fabefa1e 0960a40d claude/feat-kit-0230-261226-1642
1bac663ae9a46da7e8aa52ea41f0a524fabefa1e 0960a40d claude/feat-kit-0230-banco-261226-1730
2e1e9a732c5b646658b27f35614ec3bbbd8cf6b0 5d54e2f4 claude/feat-nav-v2-e-telemetria-2212-2340
1396f0d23a1a6cc5ed20c445d4156c89bff95e5b c435fbc0 claude/feat-paginas-pageheader-181219-1700
1da2de0504883b78c45c742d285a09e63112a84f 37a7a815 claude/feat-rotas-derivadas-2212-1935
80355ce863aa56d1b750aa31bf3417a57d111268 1519b1cc claude/feat-telefone-digitado-nunca-some-261227-1545
b2cbbb10626a13727b232c961877af1c270c7d51 17b61612 claude/fix-conflito-doc1670-2306
6296ab5ece17f894d818df47c72b88716d9c7119 8a0d9c52 claude/fix-envelope-edges-externas-261226-0115
730703d3fcdc9b9de9a1c69645ad68324c3d796a cf4f36f7 claude/fix-relatorios-agregados-261226-1605
245d5504d0f3a58fa55170517141e647c9f9df21 600e5df2 claude/fix-scroll-restauracao-180104-1500
bbe2d32b222eafdd07511e77816e24d13e807544 ed8c2c49 claude/fix-titulo-secao-180104-1500
b258b2aeafaa530a47824439fe54375af07bd336 d89e6c72 claude/fix-transicao-atomica-261226-1605
0b68e952170ebc6940a93cd864acae165799b4e5 05e7ae67 claude/fix-view-security-invoker-281228-2130
058365eace8bb4a2c7b4cd41055a438d1bb30073 c5129697 claude/fix-vocabulario-status-261226-1605
3977af984fb10bd0d22b5c64d44d443eadb8a456 270d18ca copilot/fix-tipos-785-261226
2e48e627bf76231fb1f2ed34a4ac3d6ab5e15efd 84f97a5a resgate/20261223/HEAD-solto-2e48e62
90b2c4860ea8574ef13cf0fcf27fa45f3c8887ce 7f382ac5 resgate/20261223/HEAD-solto-90b2c48
e1b478520ed885f3ce12b491dce4d4703c91c241 2d08d96c resgate/20261223/HEAD-solto-e1b4785
e51a249ad36c5c4bef2f016b0c157e3ae401f36c 5eeb6dab resgate/20261223/HEAD-solto-e51a249
fdf49a70ba340baee69b3ecc278c55ff60b97eef 852a26e8 resgate/20261223/HEAD-solto-fdf49a7
fe69bd3b5153e4e53c7e5305e42a4940f5c1e48f ed75c0b7 resgate/20261223/HEAD-solto-fe69bd3
fc636d0ec7f32e29fdc5f6d378f657053dc3f7de 37a7a815 resgate/20261223/basemain-refs-heads-claude-feat-rotas-derivadas-2212-1935-fc636d0
26cdb1ed93fdf855e7080de43df9bca588a04307 58237ab9 resgate/20261223/basemain-refs-heads-claude-fix-doc-gate-aguarda-producao-221-26cdb1e
f3fc9e71704366dd91a513cb535112c9ae66b7de 85eb65cf resgate/20261223/basemain-refs-heads-claude-resgate-db-geo-2304-f3fc9e7
3741456f3ec6199cc768a0a1f1a4375e955c37d0 b7069f86 resgate/20261223/basemain-refs-heads-claude-resgate-front-ux-2303-3741456
d6f2ed9a4a891ed2c6153f35ad5547e4ab4ddd9d c7e56b65 resgate/20261223/claude/feat-skeleton-por-rota-180104-1500-d6f2ed9
ae434fa4847eb5b373c905dee982e3e43a1b3949 3bce6206 resgate/20261223/claude/fix-applayout-pageconfig-180104-1500-ae434fa
6d3fcf252295b1109ad7b985e0834f468b385dbd 5732ce5f resgate/20261223/claude/fix-favoritos-validos-180104-1500-6d3fcf2
51b06907c51c7e1ce0ad9af8d0de0413f5733607 26dcb782 resgate/20261223/pr1323-51b0690
a96b6f9b4e443a8399628854a672a75bf271f35b 0dbcca30 resgate/20261223/rb1426-a96b6f9
5dde926636c4254d8597121d3c8a3aa4fc79bfc4 7f204c2d resgate/20261223/rb1434-5dde926
7167c0afada8260b399dd71a9b6a02375664387f d6ef5efd resgate/20261223/rb1447-7167c0a
dc35710f71adb22bcc93bd4156c274e7d4e40be1 b66c00f7 resgate/20261223/rb1454-dc35710
fbf2be16de96891f44c0eccbabf1f61df09ff153 0732a99f resgate/20261223/rb1455-fbf2be1
ffda07599d73ef6429de19cd6e999d4e605c9b92 fab8e53e resgate/20261223/rb1459-ffda075
6116c3d5fdf209e76c825871e75150c95bdb6aba 1af7e471 resgate/20261223/rb1461-6116c3d
c51d3a7390f6fd0e92089d2f4dac2bc04feaa84b 10e05d40 resgate/20261223/rb1462-c51d3a7
ca9914ba9f0025f8e1d063a39e00075478ee0493 b7310981 resgate/20261223/stash2-ca9914b
df1f4a7c17d7883b3285a67970d1747bb38b0b8d 1ffe1f42 resgate/20261223/tmp-aguarda-1403-df1f4a7
```

## EXCLUÍDA — resíduo incorporado de outra forma ou obsoleto (96)

| Branch | SHA | Prova na `main` |
|---|---|---|
| arquivo-261218/chore-ledger-migrations-261215-0145 | `2f861f1dac7909fea84b482795973f9201349871` | 0 linhas inéditas, 0 remoções pendentes |
| arquivo-261218/chore-migration-grupo-zapp-261231-2130 | `80ee742a6cf51f18f49c43ac1d1b2b1fa4bef96d` | 20261231200000 e 20270105090000; get_pending_escalations de produção já lê notify_zapp_group |
| arquivo-261218/chore-resgata-1013-261231-2330 | `ac06ecc4838d8b13c048f903f719d6825003fb9f` | cenários renumerados em supabase/tests/02_scenarios.sql:973-1138; run.sh:74 |
| arquivo-261218/feat-aviso-colaborador-zapp-261215-1200 | `af6c821e249ba6f3aa60b873533bd24074da1aaf` | AlertConfigCard.tsx:233-255, separarDestinos.ts:26, phone.test.ts:146 |
| arquivo-261218/feat-fila-aprovacoes-261216-0215 | `0c16119b8cc3f0ca0558da993844fa856ec3916c` | só ordem de import: src/pages/ApprovalsPage.tsx:1 |
| arquivo-261218/feat-zapp-mensagens-261215-0230 | `56987e2970fbf0be5b100f5e8000a7376661c63d` | resíduo portado na PR #1893 (NotificationHistoryPage.tsx:21, notificationHistory/labels.ts); o resto já na main com zapp_grupo/zapp |
| arquivo-261218/feat-zapp-mensagens-colaboradores-261231-0900 | `6f24425cf591fc29bac6f540a65eda350dbb6bfa` | canais zapp e zapp_grupo na main; migration só difere por BOM |
| arquivo-261218/fix-escalonamento-grupo-zapp-261231-2350 | `d3ee62b2422ef50ed76ee36d72067a73b01d68ed` | 0 linhas inéditas, 0 remoções pendentes |
| arquivo-261218/fix-geo-vocabulario-261215-0400 | `eeca1adb68893961be0f0c9881ad75ff146ed8c9` | só comentários de supabase/tests/run.sh; cenários na main |
| arquivo-261218/fix-qa199-claim-fila-bitrix-261214-1330 | `d22faf6ad354ecd1add18eaed6499c9538ac9139` | 0 linhas inéditas, 0 remoções pendentes |
| arquivo-261218/fix-retry-fila-jobs-261213-1830 | `cf0298bcaf6ce38db4768a501a4af355a2998717` | retry_job_manual em 20261231130000 |
| arquivo-261218/fix-zapp-porta-contrato-1180-261215-0830 | `bc3cc2c766d9c6b36f39e50b177fceaaeeefd208` | 0 linhas inéditas; _shared/channels/zapp.test.ts da main tem 5 linhas a mais |
| arquivo-261218/integ-resgate | `121ff21785a69113af6e8348ce00cba4869a785d` | só ordem de import: src/pages/ApprovalsPage.tsx:1 |
| arquivo-261218/pr1088 | `5fcbf6774a24ed2054ad010fcc63398cdd7232d6` | canais zapp e zapp_grupo na main; migration só difere por BOM |
| arquivo-261218/pr1096 | `0c16119b8cc3f0ca0558da993844fa856ec3916c` | só ordem de import: src/pages/ApprovalsPage.tsx:1 |
| arquivo/2026-12-06/claude-feat-autoavaliacao-motorista-261205-2131 | `770c944a94f8e749cf05a479a6e05ca5642a495b` | 0 linhas inéditas de tela; só comentário (LiveMapPlaceholder.tsx:8) e orçamento de bundle refeito |
| arquivo/2026-12-06/claude-feat-resgate-branches-261207-1500 | `ff4e1afd36315454584e3df0741baa874ec474c5` | LiveMapPlaceholder.tsx:8; o resto é cache de ferramenta |
| arquivo/2026-12-06/copilot-chore-etapa-030-despublica-260206-2210 | `6991331a7c424d18e342dcf20378eddde952ba60` | docs/qa/05-PROGRESSO.md: etapas marcadas [x] |
| arquivo/2026-12-06/copilot-chore-marca-etapa-011-260206-2030 | `eb93e22b6895eed94f49c35be6fbefca6fa10827` | docs/qa/05-PROGRESSO.md:73 [x] |
| arquivo/2026-12-06/copilot-chore-marca-etapa-014-260206-1900 | `17646ef7846bc5b20bd8c5f6a09e2efa97f576a8` | docs/qa/05-PROGRESSO.md:88 [x] |
| arquivo/2026-12-06/copilot-chore-p10-rotacao-260206-0140 | `b138e512630a3add0342e5c18f7afb9dd9bdfe5f` | docs/qa/05-PROGRESSO.md:665 |
| arquivo/2026-12-06/copilot-chore-progresso-etapas-085-087-261204-0400 | `8e3e1640447d0d84b644e29a76b0a38dae775989` | docs/qa/05-PROGRESSO.md:384-387 [x] |
| arquivo/2026-12-06/copilot-chore-progresso-onda5-261204-1330 | `e3f4d94fce0ecc6b471b9927ca866e4ce81751c4` | docs/qa/05-PROGRESSO.md: etapas marcadas [x] |
| arquivo/2026-12-06/copilot-chore-remove-fake-coverage-gate-261204-1250 | `ee5e9c9d6176ac585db81891a7094973926a50c2` | cobertura voltou de propósito: vitest.config.ts:13, package.json:98 |
| arquivo/2026-12-06/copilot-feat-migrations-gate-261205-0230 | `ad14cea24d81e8e24773103c66df3a306d01abab` | migrations-gate em ci.yml:371-450; migrations-pendentes.yml:99-124 |
| arquivo/2026-12-06/copilot-fix-erro-interno-lalamove-260206-1530 | `377695022e6fd2ce00d05ba30c2aa5ef5b57119d` | src/pages/LiveMapPage.tsx:17-20,66 |
| arquivo/2026-12-06/copilot-fix-fallback-bitrix24-260206-1600 | `d9174984617cb15ee39698736f67c10e1f7b21ff` | src/pages/LiveMapPage.tsx:17-20,66 |
| arquivo/2026-12-06/copilot-fix-lockout-ip-server-side-261206-0700 | `1fd20793603725496c95fe5c8125a3bdd8003315` | e2e/login-lockout.e2e.ts:90-119 da main já simula a edge login-guard |
| arquivo/2026-12-06/copilot-fix-mfa-auditoria-261206-1130 | `386650234c3751562740f8a6f9dcb4b261dbb26a` | a gravação passou para a edge mfa-session-log (useMFA.test.ts:81) |
| arquivo/2026-12-06/copilot-fix-migrations-cadeia-261205-0150 | `fe940f7c665799caccc1a83b0bbbe3ed0444b83d` | só comentários; o DROP já está em 20251226010001:15 e as migrations estão aplicadas |
| arquivo/2026-12-06/copilot-fix-pedido-nao-gravado-261203-1420 | `61ecf9ed06b1137237f4be208c3907dee3f13267` | lalamove-api/index.ts:1702-1785 e _shared/vehicleType |
| arquivo/2026-12-06/copilot-fix-rls-user-roles-261203-1900 | `31f38a495ba6bfeef5f63bd70f09b6836ab0a013` | _shared/auth.ts evoluiu (6595aac7, MFA por padrão); useRole.ts:31,85,96 usa as RPCs |
| arquivo/2026-12-06/copilot-infra-e2e-redacao-261205-0530 | `b54ef6589571f3ee5af5861bce4568755830d3bd` | 0 linhas inéditas; só remove um if de ci.yml que a main manteve |
| arquivo/2026-12-06/copilot-infra-guards-seguranca-261205-0215 | `fe874ca5993a11ecd3e4f0e839197ca41b9e066e` | guards de segurança em ci.yml:206-342 |
| arquivo/2026-12-06/copilot-infra-pin-actions-sha-261205-0000 | `e572c61b1242416cd16ba3073a3b4a015b2e4d07` | actions pinadas por SHA; guards em ci.yml:206-342 |
| arquivo/2026-12-06/copilot-test-cancel-204-260206-2140 | `46ac9b81887c92691e947653036a93589c9e8ebe` | docs/qa/05-PROGRESSO.md: etapas marcadas [x] |
| arquivo/fix-retry-fila-jobs-261213-1830-local | `cf0298bcaf6ce38db4768a501a4af355a2998717` | retry_job_manual em 20261231130000 |
| arquivo/integ-resgate-local | `121ff21785a69113af6e8348ce00cba4869a785d` | só ordem de import: src/pages/ApprovalsPage.tsx:1 |
| arquivo/pr1088-local | `5fcbf6774a24ed2054ad010fcc63398cdd7232d6` | canais zapp e zapp_grupo na main; migration só difere por BOM |
| arquivo/stash/2026-12-12/stash0-espelho-singu-external-companies | `509b80487b761ac0503cbe37d7f6b450bcac7eda` | só inventário e orçamento de bundle gerados, já refeitos na main |
| arquivo/stash/2026-12-12/stash1-job-worker-eta-delay | `9f7095b9c64d5969ab416889088b29a4bc58235b` | portão de migrations em ci.yml:371-450 |
| arquivo/stash/2026-12-12/stash2-delivery-metrics-entrega | `70546ed4362130e550c9374058628f3915dd195d` | 0 linhas inéditas em src/hooks; o resto é cache de ferramenta (.impeccable) |
| arquivo/stash/2026-12-12/stash4-deps-ferramental-teste | `70bf68f34936e4985417a8f3c056ac6e799ba0df` | override dompurify em package.json:119; package-lock regenerado depois |
| claude/chore-bitrix-residuo-docs-211226-1900 | `6672f141961357607edaee4d4b39c13741dda690` | textos do resíduo Bitrix já na main; Bitrix removido em #1738 |
| claude/chore-guard-rollback-261226-1605 | `9b750287e759e8d96b82993894d71ed243d354db` | só vírgula: migration-reversao-baseline.json:72 |
| claude/chore-guard-rollback-271227-1515 | `2b4ad9d5be54053880071f651c5e2e7c66bfc197` | só vírgula: migration-reversao-baseline.json:72 |
| claude/chore-recupera-migrations-fila-2212-2245 | `521ecd3ed80525a581b42d70ca751add26d01a37` | enfileirar_job de produção já é a versão de 6 argumentos; cron de passkey único (jobid 77) |
| claude/chore-verificador-docs-2212-1345 | `16af8e95e95e274cce97cbae4f2c8794ece8717a` | scripts/docs/verificar-docs-realtime.mjs:14,99 |
| claude/ci-e2e-maquina-menor-261225-1941 | `31b7c3d00f2a86ec295faa5510ee5ee1c2df7158` | premissa caiu: repo público e CI em executor-local desde 40c73c44; E2E verde com 2 workers em ad67549b |
| claude/ci-replay-migrations-261226-1605 | `193352e4a4271a5a7afb69995b7f57b50196eba4` | 0 linhas inéditas, 0 remoções pendentes |
| claude/docs-732-738-743-ja-resolvidos-191226 | `9a518c053cdcc61cd03f6822217bc5a8b15cf1df` | 0 linhas inéditas, 0 remoções pendentes |
| claude/docs-verdadeiros-2212-2310 | `1fa5a6b1b1c820d8c30d891166c64e57e423bcad` | docs/MAPBOX.md e LALAMOVE_MASTER_ANALYSIS.md mais novos na main (19c5b655, 8072109d) |
| claude/feat-458-rotas-derivadas-190118-1200 | `b48fbe827b41de303ea0bd288aabf74f7988c55f` | src/routes/route-config.ts:247 e itens.csv 458; a única rota inédita é /bitrix24, removida em #1738 |
| claude/feat-agenda-job-futuro-191219-1203 | `82161687807ad43569c1e21c1a37e127e922e2b5` | mesma prova da fila agendada: JobQueuePage.tsx:109,172,512; 20261219120000 |
| claude/feat-contrato-edges-dispensadas-261226-0004 | `929f13d1f039f772ae8e2c7badb0694b0d04de39` | 0 linhas inéditas, 0 remoções pendentes |
| claude/feat-contrato-zapp-callback-261225-2356 | `fca68ce48cea794eacd084b5dbc06f7efd7bef8b` | 34 de 34 contratos: docs/API_CONTRACTS.md:259 |
| claude/feat-fila-agendamento-e-dlq-2212-2055 | `c1ceb37970979248f10ce2fe2b6afcc8c519dbc8` | JobQueuePage.tsx:109,172 e useJobQueue.ts:213; 20261219120000 na main; enfileirar_job de 6 argumentos em produção |
| claude/feat-fila-webhook-limpezas-2212-2140 | `405f3b9b1d27698ee670fb674c77db5bf7f79404` | src/pages/JobQueuePage.tsx:99-116 passa o webhook ao addJob |
| claude/feat-guarda-envelope-erro-261226-0055 | `2eeb99373653b31e23421e87c8d8120a8dd6efa4` | 8a0d9c52 baixou a dívida do envelope para 11 |
| claude/feat-skeleton-por-rota-180104-1500 | `0d0a76873b4566445e74cdfac3b835c4294367b1` | 0 linhas inéditas, 0 remoções pendentes |
| claude/feat-webhook-status-job-191219-1035 | `37c66dd97ed96d20eb47511fa0bb02c74a891f36` | src/pages/JobQueuePage.tsx:99-116 passa o webhook ao addJob |
| claude/fix-494-zoom-titulo-200126 | `66c1459148a43042ceca0c795211967352d1fe79` | itens.csv linha 496 já fechada |
| claude/fix-applayout-pageconfig-180104-1500 | `438b0311eb8aff4955cc4a5241555cd0e56f2555` | itens.csv linha 606 já fechada |
| claude/fix-contagem-incidentes-banco-181218-0730 | `4aa914abbb9b9d80251643ade66cb238f76a3ddf` | evaluate-driver/index.ts:441 (rpc driver_incident_stats) |
| claude/fix-cors-contract-version-261226-0026 | `1bebc5a510180d4a21157b46ccf8677042f4b39b` | 0 linhas inéditas, 0 remoções pendentes |
| claude/fix-cron-passkey-duplicado-191219-0925 | `f04e3c1fb6cd3f0028d8e65784c6a9ad1369a6b9` | produção tem um único cron da limpeza de passkey (jobid 77, contexto cron.md:31) |
| claude/fix-dlq-jobs-esgotados-191226 | `0880b9191cc5690761d16a052ab36d173a0594bd` | src/pages/JobQueuePage.tsx:512 |
| claude/fix-drift-migrations-manifesto-191226-0720 | `8de268460619bcc0aabd531d45b39047a25e6a09` | scripts/db-audit/migration-evidence.json:60-80; guard least-privilege e data-futura verdes na main |
| claude/fix-envelope-edges-internas-261226-0105 | `12af62efd55d2fd073c887450746b4bda0834920` | 8a0d9c52 baixou a dívida do envelope para 11 |
| claude/fix-envelope-erro-edges-261225-2344 | `056e7187b83458c6ec89a594ccda4302f5ad1de1` | sms-callback/index.ts:79-109 |
| claude/fix-favoritos-validos-180104-1500 | `5417db7345ac2e253251e079e09738f58e1c5c3f` | itens.csv linha 620 já fechada |
| claude/fix-gravacoes-sem-checagem-261226-1605 | `a45c6d23d4dcfcbfa9ea6ac93f359cfcbad070eb` | gravacao.test.ts:49-131 (d89e6c72, #1800) |
| claude/fix-guarda-navegacao-fluxo-261219-0830 | `5fb11d0caab77329becf7f8e070fa0339d44589a` | itens.csv linha 220 já fechada |
| claude/fix-limpeza-desafio-passkey-241218-0610 | `0b257b486d4f5424dcf7ef25e73b3f61404f685c` | 0 linhas inéditas, 0 remoções pendentes |
| claude/fix-trigger-updated-at-261219-0755 | `709479b1589d8a16c1c4286922c20d3c7a343634` | 20261219104500_triggers_updated_at_9_tabelas.sql; a 10ª tabela (bitrix24_spa_sync) não existe mais em produção |
| copilot/chore-ledger-8-migrations-261225 | `9e07fbf9e3b8012799da10b66c914d2e94c727f1` | itens.csv:869 fechado em 25dez; CALLBACK_EVENTS em zapp-callback/payload.ts:20 |
| resgate/20261223/HEAD-solto-1246569 | `124656960e1bfc58be7497271ec00248df195ffe` | 37ca885d trocou onError por toastErroComRetry em useActiveAlerts |
| resgate/20261223/HEAD-solto-62c310d | `62c310d70c1cd5c2edf5ba22de9445a09229ef8d` | itens.csv linha 37 já fechada |
| resgate/20261223/HEAD-solto-b835d70 | `b835d702c8ed653bd34265459739810da89addcc` | 0 linhas inéditas, 0 remoções pendentes |
| resgate/20261223/NAO-COMMITADO-0509c57 | `0509c5723cb025c546cbf53e4fe475240c10ebc1` | ver correção em "Reanálise": a árvore é a `main` `718b79be` + 101 linhas que já estão na `main` |
| resgate/20261223/basemain-refs-heads-claude-chore-recupera-migrations-fila-22-a484c48 | `a484c481968521bc8808b89539949da50443cbbb` | enfileirar_job de produção já é a versão de 6 argumentos; cron de passkey único (jobid 77) |
| resgate/20261223/basemain-refs-heads-claude-docs-verdadeiros-2212-2310-8eef392 | `8eef392ee97726311bfdee5016370be421d15e35` | docs/MAPBOX.md e LALAMOVE_MASTER_ANALYSIS.md mais novos na main (19c5b655, 8072109d) |
| resgate/20261223/basemain-refs-heads-claude-feat-fila-agendamento-e-dlq-2212--f0eb043 | `f0eb043de6a4f5201d666ef7dfd17c21ae31e3e8` | JobQueuePage.tsx:109,172 e useJobQueue.ts:213; 20261219120000 na main; enfileirar_job de 6 argumentos em produção |
| resgate/20261223/basemain-refs-heads-claude-fix-policies-mortas-mfa-2212-2045-6bc962d | `6bc962d35aa16dab25e8d2bb0ba43fdd64c96fe1` | 0 linhas inéditas, 0 remoções pendentes |
| resgate/20261223/claude/fix-menu-lint-181219-1010-d0de0d8 | `d0de0d8f06e3943467ced2499200de741ad27d8e` | menu Mais derivado: src/components/layout/more-menu-items.ts:38 |
| resgate/20261223/claude/fix-motorista-papel-e-hardening-2212-2250-2870dc3 | `2870dc31ea958071d5b141db0fac398a90cde11f` | 0 linhas inéditas, 0 remoções pendentes |
| resgate/20261223/pr1337-0ea5ce0 | `0ea5ce0d73865fcd0c8ae452acd2689722874efb` | supabase/migrations-ledger.txt da main já tem 20261128190000 |
| resgate/20261223/rb1446-0d92679 | `0d92679c41c7fddfc1d1df3e5858316b8377c88c` | decisão invertida: Header.tablet.test.tsx:36-43 |
| resgate/20261223/rb1466-d3bb2fa | `d3bb2fa4a1122e93928bd6478e4b1520412e8269` | 2aba564e (#1742) recriou de propósito o case schema: external-companies/index.ts:269; menu em more-menu-items.ts:38 |
| resgate/20261223/stash0-b4549a9 | `b4549a935aae246c1df00c8283a675f5ca115084` | 1d2a7e80 trocou a solução: Header.tsx:90 usa min-w-[12rem] |
| resgate/20261223/stash1-21e9508 | `21e9508459151dbb84e1f8831a3adbd73e2ea8ed` | _shared/networkGuard.ts na main (fbd220b4, 0a3d399e); token UAPI com dono único em aa705c5f |
| resgate/20261223/stash3-79419ca | `79419cae6d765fe47684a6f36b1fa66843796949` | só inventário e orçamento de bundle gerados, já refeitos na main |
| resgate/20261223/stash4-11eab1c | `11eab1cbafbae759cf74a8c047100f8b9db70c41` | portão de migrations em ci.yml:371-450 |
| resgate/20261223/stash5-5c6167c | `5c6167c874606fb44789e41a9d926440fb5724cf` | 0 linhas inéditas em src/hooks; o resto é cache de ferramenta (.impeccable) |
| resgate/20261223/stash7-a7146b5 | `a7146b51802a9f5e237003fb3c432ccf46f89f82` | override dompurify em package.json:119; package-lock regenerado depois |
| resgate/20261223/tmp-rpc12-descartada-e769365 | `e76936521f892f5c9aac3e5c71d4315e18d1fa22` | arquivo com marcadores de conflito; itens 402, 778, 787, 849, 858 e 861 já fechados na main |

## MANTIDA (21)

| Branch | SHA | O que falta e onde |
|---|---|---|
| arquivo/2026-12-06/contexto | `862acbab0202b76ed26c67174b07e01e79c65197` | foto do banco de 06/12, sem ancestral comum; não dá para gerar de novo · docs/contexto/supabase |
| automation/graphify | `95627ef3c5c1f26054c38710c2904a3478467b1a` | branch de bot (workflow do grafo) |
| automation/inventario-estado | `b7af9e0ebbb2e64d21438095ce4319b0e4711860` | branch de bot (workflow do inventário) |
| claude/chore-leitura-cadastros-externos-261227-1435 | `e79c3e6a9e12c0621861f7f2b4cac1d4d7a93705` | DDL: regra de leitura das tabelas ext_* (PR #1833 fechada) · supabase/migrations |
| claude/chore-leitura-cadastros-externos-271227-1505 | `ab12d61d808f88f6e4ebe797f40453ace341822d` | DDL: segunda versão da regra de leitura ext_* (PR #1835 fechada) · supabase/migrations |
| claude/chore-leitura-paradas-mensagens-261227-1345 | `3712c8be56acf47328e39fa6c185dd622dbb747f` | DDL: tira telefone da leitura direta de lalamove_stops e notification_messages · 20270110010000_leitura_de_paradas_e_mensagens_pelas_visoes.sql |
| claude/chore-rotas-drivers-safe-view-271227-1050 | `b15ab9f7b01f1f9fc1667ccf0c5b246e3d650b37` | DDL aplicada em produção sem arquivo na main · 20270110007000_pii_telefone_restrito_796.sql (PR #1886 aberta recupera) |
| claude/feat-nada-atinge-real-301230-0300 | `345a4c396ccf72e76d6690804c2ce093ed007ad7` | PR #1877 aberta, com DDL · 20270110019000_paradas_de_emergencia_das_integracoes.sql |
| claude/feat-privacidade-telefone-271228-1620 | `0360c2d8fc3fd68450341596d09af3a46dea8393` | PR #1855 consta merged, mas em outra branch, não na main; DDL de papéis e edges · 20261229130000, 20261229160000, 20261229161000, lalamove-api/telefoneRestrito.ts |
| claude/feat-privacidade-telefone-291229-1845 | `4c9b18cbace9363da836c87ec095640f083d1591` | PR #1871 aberta (telefone por papel) |
| claude/fix-funcoes-por-papel-api-261229-1345 | `87649c5950f09ee0c02cd6439d065c9dcb1e896d` | acesso por papel nas edges; versão anterior da PR #1867 aberta · lalamove-{api,gateway,uapi}/acesso.ts, _shared/telefoneRestrito.ts |
| claude/fix-guarda-exige-trava-de-banco-261227-1725 | `6c855adb89712630f7eae3ecd2c9a17c3364c592` | CI: guarda que confere a trava de banco pelo nome (PR #1846 fechada) · scripts/ci/github-settings-guard.mjs |
| claude/fix-leitura-cadastros-externos-261229-1258 | `085ac180f45d4a996567e12f24a5a32194071bbf` | PR #1866 aberta, com DDL · 20270110012000_telefone_por_papel_cadastros_e_observacoes.sql |
| claude/fix-migrations-orfas-reconstrucao-281228-1950 | `a436cf9d7c25e133fd56a59cb03371f941637b76` | DDL aplicada em produção sem arquivo na main, mais o rollback · 20270110007000_pii_telefone_restrito_796.sql (PR #1886 aberta) |
| claude/fix-policies-ext-admin-gerente-281228-1800 | `b392718612377d2d2c7706d09afe5603fc6ce425` | PR #1856 aberta, com DDL (policies ext_*) |
| claude/fix-porta-postgres-ci-281228-2000 | `7d4a9677bffabca3d36e9e726e7365f4638c174e` | PR #1858 aberta, CI: porta 5432 fixa em ci.yml:567,623,660 |
| claude/fix-telas-paradas-mensagens-261227-1350 | `42ae4f5f8dc58c7de127ce85276a2169f5366bc9` | telas e edge de telefone restrito; sobrepõe as PRs #1871 e #1892 abertas |
| claude/infra-ci-runner-proprio-281228-2000 | `8579b3b709e1b5b1d825eff9d5836c0a426a9733` | CI: PGHOST e portas do Postgres no executor próprio (PR #1861 fechada) · .github/workflows/ci.yml |
| copilot/fix-pii-796-261226-0930 | `4284aebcfab81829920221714b9db0507c95607d` | DDL aplicada em produção sem arquivo na main · 20270110007000_pii_telefone_restrito_796.sql (PR #1886 aberta) |
| dependabot/npm_and_yarn/tailwindcss-4.3.5 | `d151b4e6693e7fcce83bc422e1ea24e9367eeca9` | branch de bot, PR #1384 aberta |
| resgate/20261223/basemain-refs-heads-claude-infra-apply-6-migrations-2212-082-6812d24 | `6812d240e253a192af4a13f0e06d12ce083e0da5` | DDL: falta o gatilho updated_at em edge_secrets, lalamove_cotacao_ref e lalamove_quotations · 20261219104500_triggers_updated_at_10_tabelas.sql |

## ATIVA (23)

Não analisadas para exclusão. Hora do último commit no fuso -03.

| Branch | SHA | Último commit | PRs |
|---|---|---|---|
| bot/ledger-migrations | `298beb0e19ce940e0659becd5d2b779aa312d206` | 2026-12-30T18:42 | #1873 #1849 #1848 |
| claude/feat-corrida-do-loggi-261229-1350 | `18b8346eda5f2929a6b1599d4385996ae9ca0f50` | 2026-12-30T11:43 | #1869 |
| claude/feat-corrida-loggi-ponta-301230-1150 | `13503210154600d39ab5d156bb37b9a6cf8561b7` | 2026-12-30T12:58 | #1880 |
| claude/feat-telefone-demais-leituras-291229-2130 | `3036e354aa6029c950907ab615eea08036e512ca` | 2026-12-30T11:47 | #1872 |
| claude/fix-corrida-loggi-na-main-311230-1200 | `a9bf70cd3c34684bedf6329c6be25fd0982c36eb` | 2026-12-30T15:06 | #1879 |
| claude/fix-funcoes-por-papel-261229-1325 | `1ce407fda4822d4e11c7ee7665425d9b97ff7fcd` | 2026-12-31T06:35 | #1867 |
| claude/fix-funcoes-por-papel-mapa-261229-1330 | `fb548a8f072e951513499193ca63b9835561d9fc` | 2026-12-30T12:49 | #1868 |
| claude/fix-stops-sem-select-tabela-311230-1340 | `8166eddbb0888be28d0905fb988b938db8069c11` | 2026-12-30T12:29 | #1881 |
| claude/fix-telefone-demais-leituras-e-alerta-010100-2000 | `452046ec33d3014e19dc26defdde8c300ac2b8c8` | 2026-12-31T08:15 | #1892 |
| claude/fix-telefone-na-borda-1871 | `889851f27c48353790876ad046d5167084a43e1d` | 2026-12-30T09:30 |  |
| claude/fix-telefone-visoes-por-papel-301230-0300 | `a06c7e3025b9a89571b4f10ac761e7a224523f0e` | 2026-12-30T09:04 | #1875 |
| computador_local | `ad67549b8b911e81df35e374a9b61b6504208cac` | 2026-12-31T06:34 |  |
| contexto | `e5dabd70d3f1231d2ab68190a47be853e059f82f` | 2026-12-31T03:25 |  |
| copilot/feat-papel-e-mfa-311230-0025 | `146088212a36f991fa35f3e235547e2a6509a961` | 2026-12-30T15:37 | #1884 |
| copilot/fix-aal2-por-chave-311231-2350 | `6014a0848985de192c150c9beb2bbee06dc9f558` | 2026-12-31T01:22 | #1888 |
| copilot/fix-arquivar-nao-apagar-311230-1400 | `7f5caa83d07ae94a1a3285cd1bbefbd5951ac3a4` | 2026-12-30T15:21 | #1885 |
| copilot/fix-desfazer-recusa-coluna-com-dado-311231-2355 | `6269e99113b1117ccee19aaa4c0d4647bc14656e` | 2026-12-31T01:49 | #1889 |
| copilot/fix-gh-falso-esm-311231-0620 | `000385fd4b1feeda3e76d566125d0359865aed6f` | 2026-12-31T02:44 | #1891 |
| copilot/fix-orders-view-invoker-311230-1500 | `2511d3f03455facf94baa2543782e1d61f976434` | 2026-12-30T13:37 | #1882 |
| copilot/fix-pii-796-311230-1200 | `053980f0753141b5ad05045b27daf7093d574e32` | 2026-12-30T23:36 | #1886 |
| copilot/fix-previa-so-leitura-311231-1340 | `a5421306e50e79d38c7d1287315766c8994535d2` | 2026-12-30T23:40 | #1887 |
| copilot/fix-tipos-banco-311230-1540 | `040fbb28f86567208e3430be2a45298e863e3e85` | 2026-12-30T12:16 | #1883 |
| copilot/fix-uapi-1867-lint-311231-2358 | `93b1fd407d9315fb602c0d9c9df3a23b8261242a` | 2026-12-31T02:05 | #1890 |

## Criadas nesta auditoria

| Branch | PR | Destino |
|---|---|---|
| claude/fix-historico-filtro-zapp-261231-0900 | #1893 | excluída após o merge |
| claude/chore-auditoria-branches-261231-0910 | a deste relatório | excluída após o merge |

## Achados fora do escopo (nada foi alterado)

- `docs/agentes/github-ci.md:167-171`: a regra do reverse-apply estava invertida. Corrigida na reanálise abaixo.
- A PR #1855 consta como merged, mas a base era outra branch; o conteúdo não chegou à `main`.
- `20270110007000_pii_telefone_restrito_796` está aplicada em produção sem arquivo na `main`; a PR #1886 recupera.
- Em produção, `edge_secrets`, `lalamove_cotacao_ref` e `lalamove_quotations` têm `updated_at` sem gatilho.
- O token do banco do Lalamove usado pelo MCP está inválido (401).

## Reanálise das 289 excluídas

Feita no mesmo dia, para achar trabalho que não deveria ter sido descartado, inclusive parcial.

A primeira passada comparou só a ponta de cada branch com a `main`. Esta conferiu também os 557 commits intermediários, os arquivos nunca commitados guardados nas branches de resgate, e as linhas que entraram na `main` e **saíram depois**. Os commits intermediários não tinham nada inédito. As perdas vieram do terceiro grupo: a branch entrou, e outra PR desfez sem querer.

### O que se perdeu e para onde foi

| Perda | Desde | Efeito | PR |
|---|---|---|---|
| Gravação na fila de aprovação de motoristas (E016) | #1329, #1339 | alerta saía, fila ficava vazia | #1897 |
| Contagem diária dos Relatórios | #777 | "Entregas por Dia" e "Taxa de Conclusão" em zero | #1898 |
| Mapa de Calor | #1591 | página em branco; peso, filtro e legenda errados | #1898 |
| Aviso de falha e chave de Realtime no Mapa ao vivo | #777 | erro aparecia como "nenhuma entrega" | #1898 |
| `%` e `_` como texto na busca | #938 | "100%" trazia "1000" | #1898 |
| Motivo da recusa da Lalamove no pedido novo (parcial) | nunca entrou | aviso genérico, sem apontar o campo | #1896 |
| Regra única de destino de grupo do Zapp (parcial) | nunca entrou | alerta em dobro ou descartado em silêncio | #1899 |
| Leitura das mensagens pela visão por papel (parte da #1855) | #1855 foi para outra branch | registro de mensagens recusado pelo banco | #1902 |
| Um só job de limpeza de passkey; SLA em hora de Brasília | nunca entrou | job repetido só em banco montado do zero; gráfico 3 h adiantado em produção | #1900, aberta: DDL |
| Relatório do E2E por papel só após redação | nunca entrou | guarda não conhecia as credenciais por papel | #1901, aberta: CI |

### Ainda fora da `main`

- **Telas que o banco recusa desde 31/12, 07:51 (-03):** a `20270110017000` foi aplicada em produção nesse horário (`apply-migrations.yml`, run 52950681942) e tirou a leitura direta do telefone. A #1902 corrige Mensageria e mensagens do pedido. Paradas do pedido e variáveis de mensagem dependem da #1892. `src/hooks/useNotificationHistory.ts:108` tem o mesmo erro, está na #1892 e ela não muda essa linha.
- **`claude/feat-privacidade-telefone-271228-1620` (MANTIDA):** resta aproveitar só a edição de parada com telefone restrito (`src/lib/lalamoveOrderEdit.ts`), que depende da #1871 para o servidor repor o número. O resto não falta:
  - `20261229161000_has_role_so_responde_do_proprio_usuario`: `has_role` e `has_permission` já têm `auth.uid() = _user_id` na `main` (`20260712210653`) e em produção (coleta de 31/12, 03:24 -03);
  - `20261229160000_regra_unica_de_papel`: abriria `alert_configurations` ao operador com telefone inteiro; a #1892 faz isso por visão que restringe o número;
  - `clientMessageId` de `_shared/messaging/router.ts`: só os testes chamam essa função.
- **`enfileirar_job` com 4 parâmetros:** volta em banco montado do zero, recriada pela `20270105091000`. A remoção precisa de migration com data posterior a 05/01/2027. Produção tem uma versão só.
- **Visões de operador:** a versão da #1886 faz `REVOKE ALL` em `drivers` e `lalamove_orders`, que `src/services/drivers.ts` usa para gravar. Conferir antes de mergear.
- **Sem tela, por falta de decisão:** avaliar motorista na Lalamove (item 752), ação `schema` de `external-companies` (item 757), telemetria do Voltar (E166, decisão D26), `eventos-despachante` sem agendamento.

### Correção de prova

`resgate/20261223/NAO-COMMITADO-0509c57`: o motivo registrado antes não provava nada. A árvore é igual à da `main` de 18/12 (`718b79be`) mais 101 linhas do item 474, todas presentes na `main`. O veredito não muda.
