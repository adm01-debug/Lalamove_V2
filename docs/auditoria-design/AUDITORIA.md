# AUDITORIA DE DESIGN — Lalamove V2

Auditado: `main` em `bcc425a`, o mesmo código publicado na Vercel. 52 telas abertas na versão publicada, em 375×812, 1366×768 e 1920×1080, nos temas claro e escuro, com dados fictícios: normais, extremos, vazios, um item, carregando e com erro (676 capturas). Nenhuma chamada chegou ao banco real. O plano de execução está em `PLANO-150.md` e as regras em `PADRAO-ALVO.md`.

---

## 1. RESUMO PARA O DONO

**O sistema tem uma base boa e um acabamento irregular.** A cor já é centralizada, o tema escuro existe e as telas têm os dados certos. O que incomoda quem usa o dia inteiro são três coisas: no celular as telas vazam para o lado, os números e títulos competem por tamanho, e o que importa começa abaixo da dobra.

### Nota por dimensão

A nota é um julgamento desta auditoria, apoiado no número ao lado.

| Dimensão | Nota | O número que sustenta |
|---|---|---|
| Quebras no celular | 3 | 10 das 52 telas rolam para o lado em uso normal; com dados extremos são 15 |
| Espaço vazio | 5 | 35 das 46 telas internas têm uma faixa em branco de 32 px sob o título; em Pedidos, 0 cartões inteiros aparecem sem rolar em 1366×768 |
| Tamanho e proporção | 4 | título de página no padrão em 30 de 46 telas (65%); número de destaque em 72 de 122 (59%); maior texto de trabalho com 48 px |
| Fontes | 7 | pesos corretos em 827 de 880 usos (94%); 53 usos pedem um peso que não é carregado |
| Cor e contraste | 6 | 93% das cores vêm do padrão, mas só 2.119 de 2.803 combinações de texto e fundo são legíveis (75,6%) |
| Espaçamento | 7 | 90,5% na grade de 4 px; 7 receitas de largura de página |
| Forma e movimento | 4 | 50 sombras diferentes, 3,9% delas pelo padrão; 13% das durações pelo padrão |
| Componentes | 5 | 94% dos botões usam o componente, mas só 6 de 43 títulos de página (14%) |
| Estados e retorno | 6 | 42 de 43 telas tratam erro; 22 de 37 ações destrutivas têm confirmação ou desfazer que funciona (59%) |
| Navegação | 5 | nenhuma das 45 telas internas tem um título só; 23 de 72 filtros e abas ficam na URL (32%) |
| Acessibilidade | 6 | 97% dos botões têm nome; 81% dos campos; 46% dos blocos clicáveis funcionam pelo teclado |
| Textos e formatos | 6 | menu e cabeçalho com o mesmo nome em 38 de 45 telas (84%); 0 de 73 decimais calculados saem com vírgula |

### Os 10 piores problemas

1. **O detalhe do pedido pode derrubar a tela** ("Esta tela falhou"). Aconteceu 4 de 4 vezes com um pedido que tem paradas gravadas no formato do banco. Quantos pedidos reais são afetados: NÃO VERIFICADO. → E001
2. **"Desfazer" não desfaz.** Pelo código, desfazer um alerta dispensado só mostra o aviso; desfazer um bloqueio de motorista feito por deslize aprova o motorista. → E115, E116
3. **Quando a leitura falha, a tela diz que está tudo certo.** O painel mostra "Todas as solicitações foram processadas" e zeros em verde. → E121
4. **No celular, botões essenciais ficam fora da tela:** Confirmar Pedido, Bloquear IP, Editar regra, Aprovar reset de senha. → E022, E023, E026 a E029, E101
5. **Os quatro totais de Pedidos são ilegíveis:** rótulo cinza sobre fundo colorido, no pior ponto com contraste 1,0. → E019
6. **O Mapa de Calor abre em branco:** a área do mapa tem 2 px de altura nas três larguras. → E010
7. **Chaves e caixas de seleção viraram blocos de 44 px** em todo o sistema; a chave liga/desliga parece uma bola. → E002
8. **O que importa começa tarde demais:** em 1366×768 o primeiro motorista está a 787 px do topo, o primeiro pedido do painel a 2.727 px e o primeiro webhook a 1.133 px. → E074, E075, E078 a E086, E108
9. **Toda tela tem dois títulos** e em 28 delas os nomes são diferentes. → E058, E140
10. **O botão de atalhos cobre o avatar** e as dicas cobrem o botão de ações e a barra do celular. → E006, E008

### O que o usuário vai perceber depois

* No celular, nenhuma tela anda para o lado e todos os botões aparecem inteiros.
* Ao abrir Pedidos, Motoristas, Aprovações e Alertas, o primeiro registro já está na tela.
* O maior número é sempre o mais importante, e números iguais têm o mesmo tamanho em todo lugar.
* "Em trânsito" tem o mesmo nome e a mesma cor na lista, no detalhe, no mapa e no relatório.
* Se algo falhar, a tela avisa e oferece tentar de novo; nada é apagado no primeiro toque.
* Menu, cores, marca e fluxos continuam onde estão: ninguém precisa reaprender nada.

---

## 2. O QUE IMPORTA NESTE SISTEMA

**Para que serve.** Central de entregas feitas pela Lalamove: cotar e criar pedido, acompanhar o motorista no mapa, segurar motorista de risco para aprovação manual, avisar por alerta e mensagem, medir prazo e custo.

| Perfil | Telas que alcança | Para que usa |
|---|---|---|
| viewer | 12 de 45 | consulta: painel, mapa, relatórios |
| operator | 19 de 45 | cria pedido, trata alerta e incidente |
| manager | 35 de 45 | aprova motorista, regra de risco, saúde do sistema |
| admin | 45 de 45 | segurança, papéis, mensageria, cota |

**Onde é usado** (indício no código; uso real NÃO VERIFICADO). Notebook e monitor: menu lateral fixo, atalhos de teclado, fila com `j/k/a/x`. Celular: app instalável, barra inferior, gestos de deslizar, fila offline de decisão. Pedidos, Aprovações, Alertas e Mapa são de uso contínuo; configuração e segurança, eventual. Por isso defeito nas primeiras pesa mais no plano.


### Tarefas por perfil (tela → ação → tela)

Colunas finais: **1ª info** = o que se procura primeiro; **Ação** = ação principal da tela.

**Viewer**
| # | Passo a passo | 1ª info | Ação |
|---|---|---|---|
| V1 | `/` → "Mapa ao Vivo" (`src/components/dashboard/DashboardQuickActions.tsx:44`) → `/live-map` | nº de entregas ativas | abrir o que exige atenção |
| V2 | `/live-map` → "Filtros" (`src/pages/LiveMapPage.tsx:213`) → cartão da entrega na lista | onde está o motorista, ETA | localizar entrega |
| V3 | `/reports` → Período (`src/pages/ReportsPage.tsx:136`) → aba "Visão Geral" (:265) → "CSV" (:179) | entregas no período | exportar |
| V4 | `/reports/advanced` → preset ou filtros (`src/pages/advancedReports/ReportsFilters.tsx:167`) → abas (`src/pages/AdvancedReportsPage.tsx:282-284`) | custo total | filtrar |
| V5 | `/sla` → leitura (`src/pages/SLADashboardPage.tsx:91`) | taxa no prazo | nenhuma (só leitura) |
| V6 | `/notification-history` → filtros Canal/Status (`src/pages/NotificationHistoryPage.tsx:95`, :111) → linha → diálogo (`src/pages/notificationHistory/NotificationRow.tsx:84`) | enviado ou falhou | filtrar |
| V7 | `/preferences` → abas (`src/pages/UserPreferencesPage.tsx:90-102`) | opção atual | ajustar (salva na hora) |

**Operator** (soma às do viewer)
| # | Passo a passo | 1ª info | Ação |
|---|---|---|---|
| O1 | `/orders` → "Novo Pedido" (`src/pages/OrdersPage.tsx:161`) → diálogo `?novo=1` → "Continuar" (`src/components/orders/newOrder/NewOrderFormView.tsx:161`) → "Obter Cotacao" (:152) → "Confirmar Pedido" (`src/components/orders/newOrder/QuotedStep.tsx:128`) | preço e validade da cotação | Novo Pedido |
| O2 | `/orders` → busca (`src/pages/OrdersPage.tsx:424`) ou status (:436) → cartão → detalhe `?pedido=` (:492) | status e motorista | abrir pedido |
| O3 | detalhe do pedido → "Cancelar Pedido" (`src/components/orders/orderDetail/CancelOrderBox.tsx:25`) → motivo → "Confirmar Cancelamento" (:81); ou "Trocar Motorista" (`src/components/orders/orderDetail/ChangeDriverBox.tsx:36`); ou "Confirmar edição" (`src/components/orders/orderDetail/EditOrderBox.tsx:108`) | status atual | agir no pedido |
| O4 | `/alerts` → cartão de severidade → alerta → "Reconhecer" (`src/components/alerts/AlertsDetailDialog.tsx:123`) | críticos não lidos | Reconhecer |
| O5 | `/incidents` → "Novo Incidente" (`src/pages/IncidentsPage.tsx:256`) → "Registrar" (`src/pages/incidents/IncidentDialogs.tsx:72`); depois ícone → "Resolver" (:106) | nº em aberto | Novo Incidente |
| O6 | `/drivers` → busca (`src/pages/DriversPage.tsx:201`) → "Ver perfil" (`src/pages/drivers/DriverCard.tsx:121`) → `?motorista=` | status e score | abrir perfil |
| O7 | `/evaluations` → "Avaliar motorista" (`src/pages/EvaluationsPage.tsx:185`) → "Avaliar agora" (:222) | resultado e risco | Avaliar motorista |
| O8 | `/contacts` → busca → editar → "Salvar" (`src/pages/ContactsPage.tsx:335`) | nome/telefone | buscar |

**Manager** (soma às do operator)
| # | Passo a passo | 1ª info | Ação |
|---|---|---|---|
| M1 | `/` → "Revisar Agora" (`src/pages/DashboardRedesigned.tsx:334`) → `/approvals` → "Aprovar" (`src/pages/approvals/ApprovalCard.tsx:319`) ou "Rejeitar" (:306); no celular, swipe (`src/components/approvals/SwipeableApprovalCard.tsx:75-81`) | espera e score | Aprovar |
| M2 | `/approvals` → "Blacklist" (`src/pages/approvals/ApprovalCard.tsx:345`) → diálogo com motivo (`src/pages/approvals/PermanentDecisionDialog.tsx:37`) | fatores de risco | decidir |
| M3 | `/drivers` → seleção → ação em massa → motivo (`src/components/drivers/BulkActions.tsx:201`) | status | bloquear/aprovar lote |
| M4 | `/risk-rules` → "Nova Regra" (`src/pages/RiskRulesPage.tsx:208`) → diálogo (`src/pages/RiskRulesPage.dialogs.tsx:79`) | regras ativas | Nova Regra |
| M5 | `/alert-configurations` → "Nova config." (`src/pages/AlertConfigurationsPage.tsx:262`) → diálogo (:350) | canal ligado ou não | Nova config. |
| M6 | `/settings` → ajustar → "Salvar" (`src/pages/SettingsPage.tsx:105`) | limite atual | Salvar |
| M7 | `/system-health` → leitura → `/job-queue` → "Enfileirar job" (`src/pages/JobQueuePage.tsx:188`) | serviço fora/fila parada | atualizar |
| M8 | `/webhooks` → filtros (`src/pages/WebhooksPage.tsx:42`) → "Reprocessar" (:386) | falhas | reprocessar |

**Admin** (soma às do manager)
| # | Passo a passo | 1ª info | Ação |
|---|---|---|---|
| A1 | `/password-reset-approvals` → "Aprovar" (`src/pages/PasswordResetApprovalsPage.tsx:196`) ou "Rejeitar" (:197) → motivo (:219) | quem pediu e validade | Aprovar |
| A2 | `/roles` → "Atribuir Role" (`src/pages/RolesPage.tsx:187`) → "Atribuir" (`src/pages/roles/AddUserDialog.tsx:159`) | papel de cada pessoa | Atribuir Role |
| A3 | `/permissions` → alternar → salvar (`src/pages/PermissionsPage.tsx:190`) | o que o papel pode | salvar |
| A4 | `/settings/messaging` → "Salvar" (`src/pages/messagingSettings/ProvidersTab.tsx:238`) → "Enviar teste" (:348) | provedor ativo | Salvar |
| A5 | `/settings/messaging?aba=templates` → "Publicar nova versão" (`src/pages/messagingSettings/TemplateDialog.tsx:140`) | texto vigente | publicar |
| A6 | `/ip-whitelist` → "Adicionar IP" (`src/pages/IPWhitelistPage.tsx:183`) | IP e validade | Adicionar IP |
| A7 | `/rate-limiting` → "Bloquear IP" (`src/pages/RateLimitDashboardPage.tsx:142`) ou desbloquear (:318) | IPs bloqueados | Bloquear IP |
| A8 | `/lalamove-quota` → leitura (`src/pages/LalamoveQuotaPage.tsx:127`) | % da cota | nenhuma |

### Tipo de cada tela

56 `<Route>` − 4 redirecionamentos (`src/App.tsx:185`, :198, :199, :220) = **52 telas: 46 de trabalho x 6 vitrine**.

| Tipo | Nº | Telas (linha em `src/App.tsx`) |
|---|---|---|
| Lista/tabela | 17 | /orders 207, /contacts 208, /drivers 210, /approvals 211, /incidents 212, /alerts 215, /notification-history 217, /evaluations 224, /webhooks 225, /external-data 236, /job-queue 203, /error-monitoring 204, /ip-whitelist 191, /rate-limiting 192, /geo-blocking 193, /password-reset-approvals 194, /lalamove-operacoes 239 (4 painéis de lista) |
| Painel operacional | 8 | / 184, /live-map 218, /security 188, /system-health 197, /cache-monitoring 200, /performance 201, /telemetria 205, /lalamove-quota 238 |
| Painel analítico | 8 | /metrics 213, /delivery-metrics 214, /heatmap 221, /sla 222, /slo 202, /reports 230, /reports/advanced 231, /analytics 235 |
| Configuração | 10 | /settings 232, /settings/uapi 226, /settings/lalamove 227, /settings/maps 228, /settings/messaging 229, /alert-configurations 216, /risk-rules 223, /roles 189, /permissions 190, /preferences 234 |
| Formulário/ferramenta | 1 | /map-tools 237 |
| Detalhe | 1 | /profile 233 |
| Mensagem | 1 | * 242 |
| **Vitrine** (público) | 6 | /auth 174, /forgot-password 175, /reset-password 176, /mfa-verify 177, /mfa-enroll 178, /unauthorized 179 |

Detalhe de pedido, motorista, alerta e incidente não tem rota: é diálogo com parâmetro na URL.


### Referências de proporção (não de cópia)

| Produto | O que serve de referência | Link |
|---|---|---|
| Onfleet (entregas) | Tabela de tarefas com colunas fixas e curtas (ID, responsável, destino, situação, criação); mapa com lista ao lado no computador e separados no celular | https://support.onfleet.com/hc/en-us/articles/360027522312-Table-view · https://support.onfleet.com/hc/en-us/articles/360023669472-Mobile-Dashboard-Dispatching |
| IBM Carbon (tabelas de trabalho) | Linhas de 24 a 64 px, célula e cabeçalho de coluna com 14 px, título de tabela com 20 px, barra de ações de 48 px | https://www.carbondesignsystem.com/building-blocks/core/components/data-table/specifications |
| Shopify Polaris (administração) | Dois papéis de texto (título e corpo); título de 20 px e corpo de 13 px. Valores lidos em resultado de busca; a página atual redireciona | https://polaris.shopify.com/design/typography/typography-tokens |

Leitura para este sistema: produto maduro de operação mostra o número com 20 a 24 px e a lista com 14 px. Aqui há números de 30 a 48 px sobre listas que começam fora da tela.

---

## 3. INVENTÁRIO E LINHA DE BASE

### 3.1 Linha de base (é o que mede o progresso)

| Medida | No padrão | % |
|---|---|---|
| Título de página com 20–24 px fixos | 30/46 | 65,2 |
| Uso de texto por classe até 24 px | 2.139/2.188 | 97,8 |
| Título de cartão até 18 px | 124/195 | 63,6 |
| Número de destaque em 24 px fixo | 72/122 | 59,0 |
| Número de destaque com algarismo tabular | 1/109 | 0,9 |
| Peso de fonte entre 400 e 700 | 827/880 | 94,0 |
| Coluna numérica à direita | 37/50 | 74,0 |
| Campo com 16 px no celular | 92/142 | 64,8 |
| Cor por token semântico | 5.760/6.177 | 93,2 |
| Combinação real de texto e fundo legível, nos dois temas | 2.119/2.803 | 75,6 |
| Borda de campo com contraste 3:1 | 0/4 | 0 |
| Espaço na grade de 4 px | 4.196/4.634 | 90,5 |
| Margem de página de 24 px no computador | 37/46 | 80,4 |
| Largura de página na receita predominante | 23/46 | 50,0 |
| Raio na escala | 814/932 | 87,3 |
| Sombra por token | 9/233 | 3,9 |
| Camada (z-index) por nome | 0/99 | 0 |
| Duração por token | 9/69 | 13,0 |
| Botão pelo componente `Button` | 511/545 | 93,8 |
| Tabela pelo componente `Table` | 21/27 | 77,8 |
| Título de página pelo `PageHeader` | 6/43 | 14,0 |
| Ícone ao lado de texto com 16–20 px | 389/592 | 65,7 |
| Botão ou link com nome acessível | 588/606 | 97,0 |
| Campo com nome acessível | 224/277 | 80,9 |
| Bloco clicável que o teclado alcança | 11/24 | 45,8 |
| Tela com um só `h1` | 38/46 | 82,6 |
| Menu e cabeçalho com o mesmo nome | 38/45 | 84,4 |
| Menu, cabeçalho e página com o mesmo nome | 12/45 | 26,7 |
| Rótulo em caixa de frase | 456/885 | 51,5 |
| Decimal calculado que sai com vírgula | 0/73 | 0 |
| Erro com componente comum | 28/43 | 65,1 |
| Tela que usa `EmptyState` | 6/45 | 13,3 |
| Filtro, busca, aba e página na URL | 23/72 | 32,0 |
| Ação destrutiva com confirmação ou desfazer que funciona | 22/37 | 59,0 |
| Janela que o Voltar do celular fecha | 5/31 | 16,0 |
| Item de menu ativo único | 40/45 | 88,9 |
| Tela sem rolagem lateral a 375 px, dado normal | 42/52 | 80,8 |
| Tela sem rolagem lateral a 375 px, dado extremo | 37/52 | 71,2 |

### 3.2 Texto

| Tamanho | 12 | 14 | 16 | 18 | 20 | 24 | 30 | 36 | 48 |
|---|---|---|---|---|---|---|---|---|---|
| Usos | 1.072 | 711 | 86 | 114 | 34 | 122 | 42 | 5 | 2 |

No mapa há mais 40 tamanhos escritos à mão, de 7 a 22 px, 20 deles abaixo de 12. O título de cartão (`src/components/ui/card.tsx:82`) nasce com 20 px e é corrigido à mão em 129 de 195 usos.

**Os 30 maiores textos do sistema** (todo texto de 30 px ou mais; ao todo são 49, 48 em tela de trabalho)

| # | px | classe | papel | tela | arquivo:linha |
| 1 | 48 | `text-5xl` | número (ramo `size="large"` nunca usado) | / | src/components/dashboard/MetricCard.tsx:168 |
| 2 | 48 | `text-5xl` | número | /sla | src/pages/SLADashboardPage.tsx:118 |
| 3 | 36 | `text-4xl` | emoji de status | /system-health | src/pages/SystemHealthPage.tsx:173 |
| 4 | 36 | `text-4xl` | número | / | src/components/dashboard/MetricCard.tsx:168 |
| 5 | 36 | `text-4xl` | número | /performance | src/pages/PerformanceDashboardPage.tsx:245 |
| 6 | 36 | `text-4xl` | número | /slo | src/pages/SLODashboardPage.tsx:57 |
| 7 | 36 | `text-4xl` | número | /evaluations (detalhe) | src/pages/evaluations/EvaluationDetails.tsx:82 |
| 8 | 30 | `text-3xl` | título de página | /alert-configurations | src/pages/AlertConfigurationsPage.tsx:242 |
| 9 | 30 | `text-3xl` | título de página | /cache-monitoring | src/pages/CacheMonitoringPage.tsx:122 |
| 10 | 30 | `sm:text-3xl` | título de página | /drivers | src/pages/DriversPage.tsx:133 |
| 11 | 30 | `text-3xl` | título de página | /evaluations | src/pages/EvaluationsPage.tsx:171 |
| 12 | 30 | `text-3xl` | título de página | /geo-blocking | src/pages/GeoBlockingPage.tsx:142 |
| 13 | 30 | `md:text-3xl` | título de página | /heatmap | src/pages/HeatmapPage.tsx:143 |
| 14 | 30 | `text-3xl` | título de página | /ip-whitelist | src/pages/IPWhitelistPage.tsx:174 |
| 15 | 30 | `text-3xl` | título de página | /job-queue | src/pages/JobQueuePage.tsx:180 |
| 16 | 30 | `sm:text-3xl` | título de página | /orders | src/pages/OrdersPage.tsx:342 |
| 17 | 30 | `text-3xl` | título de página | /password-reset-approvals | src/pages/PasswordResetApprovalsPage.tsx:107 |
| 18 | 30 | `text-3xl` | título de página | /permissions | src/pages/PermissionsPage.tsx:180 |
| 19 | 30 | `text-3xl` | título de página | /system-health | src/pages/SystemHealthPage.tsx:142 |
| 20 | 30 | `text-3xl` | número | / | src/components/dashboard/DashboardHeroSection.tsx:98 |
| 21 | 30 | `text-3xl` | número | /drivers (modal do motorista) | src/components/drivers/DriverProfileTabs.tsx:203 |
| 22 | 30 | `text-3xl` | número | /drivers (modal do motorista) | src/components/drivers/DriverProfileTabs.tsx:212 |
| 23 | 30 | `text-3xl` | número | /live-map (HUD) | src/components/map/MapHUD.tsx:292 |
| 24 | 30 | `text-3xl` | número | /live-map (HUD) | src/components/map/MapHUD.tsx:306 |
| 25 | 30 | `text-3xl` | número | /analytics | src/pages/AnalyticsDashboardPage.tsx:280 |
| 26 | 30 | `text-3xl` | número | /cache-monitoring | src/pages/CacheMonitoringPage.tsx:149 |
| 27 | 30 | `text-3xl` | número | /cache-monitoring | src/pages/CacheMonitoringPage.tsx:163 |
| 28 | 30 | `text-3xl` | número | /cache-monitoring | src/pages/CacheMonitoringPage.tsx:177 |
| 29 | 30 | `text-3xl` | número | /cache-monitoring | src/pages/CacheMonitoringPage.tsx:191 |
| 30 | 30 | `text-3xl` | número | /delivery-metrics | src/pages/DeliveryMetricsPage.tsx:134 |
| 31 | 30 | `text-3xl` | número | /metrics | src/pages/MetricsPage.panels.tsx:178 |

**Fontes.** Plus Jakarta Sans (400 a 800) e JetBrains Mono (400 a 600), com `display=swap` (`index.html:57`). O sistema pede 900 em 53 lugares e itálico em 19, que não são carregados. `Inter` está na lista de reserva e nunca é carregada (`src/index.css:187`).

### 3.3 Cor

| Origem | Usos | Arquivos |
|---|---|---|
| Classe de token | 5.547 | 319 |
| `hsl(var(--token))` | 213 | 24 |
| Paleta crua do Tailwind | 181 | 38 |
| Branco e preto crus | 68 | 33 |
| Hex, rgb e hsl escritos à mão | 168 | 16 |

| Combinação que falha | Claro | Escuro | Mínimo |
|---|---|---|---|
| Botão principal: texto sobre azul (`src/index.css:6`) | 5,06 | **3,29** | 4,5 |
| Vermelho como texto, sobre cartão | 5,22 | **3,86** | 4,5 |
| Verde como texto, sobre cartão | 4,58 | **4,04** | 4,5 |
| Âmbar como texto, sobre cartão | **2,13** | 8,69 | 4,5 |
| Azul de informação como texto, sobre cartão | 4,57 | **4,05** | 4,5 |
| Violeta como texto, sobre cartão | 5,66 | **3,27** | 4,5 |
| Rótulo cinza sobre o gradiente verde | **2,95** | **1,00** | 4,5 |
| Borda de campo sobre cartão (`src/index.css:114`) | **1,24** | **1,25** | 3 |

No total, 684 pares falham em 189 arquivos. Corrigir os tons de texto e o botão principal, em `src/index.css` e `tailwind.config.ts`, leva a aprovação de 75,6% para 95,9% (projeção calculada). Há 107 gradientes diferentes e 5 variantes de botão sem uso (`src/components/ui/button.tsx:36`).

### 3.4 Espaço, forma e movimento

| Tema | Valores distintos | Predomina |
|---|---|---|
| Espaçamento | 23 | 8 px (1.567 usos), 12 (817), 16 (793) |
| Fora da grade de 4 px | 1.5 = 255, 2.5 = 35, 3.5 = 3 | entre ícone e texto |
| Raio | 10 | `lg` 351, `full` 214, `xl` 181 |
| Sombra | 50 | `lg` 79, `sm` 28 |
| Borda | 4 larguras, 44 cores | 1 px, `border/50` 160 |
| z-index | 9, mais 9999 no CSS | 10 e 50 |
| Duração | 8 | 200 ms 29, 300 ms 24 |
| Largura de página | 7 receitas | fluida, 23 de 46 |
| Margem de página | 24 px em 37; 0 em 4 telas; 4 px em 1 | 24 px |

Causa da maior distorção: `src/index.css:342-349` obriga todo botão e link a ter 44×44 px também no computador. Checkbox (16), chave (24), aba e 130 botões com altura própria saem maiores do que foram desenhados.

**Peças fixas que disputam o mesmo canto:** botão de ações, botão do assistente de rotas (`src/components/dashboard/AIRouteChatbot.tsx:126`), dicas (`src/components/ui/contextual-hints.tsx:137`), avisos, barras em lote (`src/components/dashboard/BatchActionsToolbar.tsx:180`) e ajuda do teclado (`src/components/ui/keyboard-shortcuts-help.tsx:55`).

### 3.5 Componentes

| Peça | Situação |
|---|---|
| Cartão de indicador | refeito em 13 componentes e 12 telas; número de 18 a 48 px |
| Situação do pedido | 8 mapas de nome e 4 de cor |
| Paginação | 9 telas com Anterior e Próxima escritos à mão |
| Tabela crua | 6, ao lado de 21 com `Table` |
| Espera em botão | 85 feitos à mão, 2 pelo recurso pronto (`src/components/ui/button.tsx:68`) |
| `glass-card` | 108 usos de uma classe sem regra de estilo (só aparece em `src/index.css:1054`) |
| Ajuda de atalhos | 2 janelas diferentes (`src/App.tsx:169`) |

### 3.6 Ícones

Uma biblioteca só (lucide, 1.602 usos), espessura uniforme. 16 px em 793 usos; 14 abaixo de 12 px. Dentro de botão, 147 ícones pedem um tamanho que é ignorado e 175 têm espaço dobrado. Emoji faz papel de ícone em veículos, telemetria e saúde do sistema.

### 3.7 Estados dos componentes

| Componente | hover | focus-visible | active | disabled | loading | erro |
|---|---|---|---|---|---|---|
| button | S | S | S | S | S (`carregando`, 2 usos) | n/a |
| icon-button | S (herda) | S | S | S | S (herda) | n/a |
| input | — | S | n/a | S | n/a | **—** |
| textarea | — | S | n/a | S | n/a | **—** |
| select (gatilho) | — | `focus:` (acende também no clique) | — | S | — | **—** |
| checkbox | — | S | — | S | n/a | **—** |
| radio-group | — | S | — | S | n/a | **—** |
| switch | — | S | — | S | — | n/a |
| slider | — | S | — | S | n/a | n/a |
| tabs (gatilho) | — | S | — (tem `data-[state=active]`) | S | n/a | n/a |
| toggle | S | S | — | S | n/a | n/a |
| accordion (gatilho) | S (sublinhado) | G | — | — | n/a | n/a |
| dialog / sheet (fechar) | S | `focus:` (acende também no clique) | — | S | n/a | n/a |
| dropdown-menu / select (item) | via `focus:` | via `focus:` | — | S | n/a | n/a |
| badge | S | `focus:` | S em parte das variantes | — | n/a | n/a |
| card `hover=` | S | — | S | — | n/a | n/a |
| accessible-card | S | S | S | S | n/a | n/a |
| smart-breadcrumbs | S | S (via Button) | S | n/a | n/a | n/a |
| floating-action-button | S | S (via Button) | S | S | — | n/a |
| form-field | n/a | n/a | n/a | n/a | n/a | S (texto; o campo não muda) |

S = tem estilo próprio · G = só o contorno geral · — = não existe · n/a = não se aplica. Nenhum campo muda de aparência quando está com erro.

---

## 4. ESPAÇOS VAZIOS E QUEBRAS

### 4.1 Em 1366×768: quanto se rola até o primeiro dado

Posição medida a partir do topo da janela, que tem 768 px.

| Tela | Primeiro registro | Inteiros sem rolar |
|---|---|---|
| Painel: lista de pedidos | 2.727 px | 0 linhas |
| Pedidos | 556 px | 0 cartões |
| Contatos | 348 px | 6 linhas |
| Motoristas | 787 px | 0 cartões |
| Aprovações | 486 px | 0 cartões |
| Incidentes | 543 px | 2 linhas |
| Avaliações | 614 px | 1 linha |
| Alertas | 586 px | 1 alerta |
| Configurações de Alertas | 266 px | 1 cartão |
| Histórico de Notificações | 962 px | 0 linhas |
| Regras de Risco | 323 px | 3 regras |
| Base de Dados CRM | 499 px | 3 linhas |
| Papéis | 528 px | 3 linhas |
| Permissões | 572 px | 3 módulos |
| IP Whitelist | 550 px | 2 linhas |
| Rate Limiting | 836 px | 0 linhas |
| Bloqueio Geográfico | 610 px | 1 fileira |
| Reset de Senha | 643 px | 1 linha |
| Fila de Jobs | 644 px | 1 linha |
| Monitoramento de Erros | 390 px | 5 erros |
| Telemetria | 2.154 px | 0 linhas |
| Webhooks | 1.133 px | 0 linhas |
| Cota Lalamove | 954 px | 0 linhas |

A meta do padrão é de 8 linhas. Nenhuma tela de lista a atinge.

### 4.2 Rolagem lateral a 375 px (medida)

Quantos pixels a tela passa da borda.

| Tela | Dado normal | Dado extremo |
|---|---|---|
| `/ip-whitelist` | 139 | 750 |
| `/risk-rules` | 88 | 582 |
| `/live-map` | 240 | 240 |
| `/cache-monitoring` | 181 | 181 |
| `/rate-limiting` | 119 | 143 |
| `/sla` | 64 | 85 |
| `/security` | — | 80 |
| `/alert-configurations` | 69 | 69 |
| `/job-queue` | 64 | 64 |
| `/webhooks` | — | 58 |
| `/reports` | 49 | 49 |
| `/telemetria` | 43 | 43 |
| `/reports/advanced` | — | 20 |
| `/error-monitoring` | — | 14 |
| `/geo-blocking` | — | 3 |

### 4.3 Por tela e largura

OK = nada encontrado nas capturas.

#### Pedidos e Contatos

| Rota | Largura | Vazio | Quebra | Proporção |
|---|---|---|---|---|
| /orders | 375 | OK | filtros cortados sem indício | cabeçalho e totais ocupam 527 px |
| /orders | 1366 | buracos de até 112 px entre cartões; 450 px ao lado dos filtros | OK com ID real | primeiro pedido a 556 px |
| /orders | 1920 | 985 px ao lado dos filtros | OK | busca de 1582 px |
| Novo Pedido | 375 | OK | cotação vaza 112 px; lista de veículos sai da tela | caixas de 44 px; 2 colunas cortam o texto de exemplo |
| Novo Pedido | 1366 | OK | rodapé cortado com erro de telefone | etapa 4 com 1295 px |
| Detalhe do pedido | 375 | OK | vaza 277 px | cabeçalho não quebra linha |
| Detalhe do pedido | 1366 | ~56 px entre blocos sem borda visível | X sobre o selo; iniciais maiores que o círculo | valor a 1097 px, ações a 2564 px |
| /contacts | 375 | OK | OK | lista só a ~500 px |
| /contacts | 1366 | OK | rodapé do modal cobre 9 px do campo Tipo | cartão de filtros de 128 px |
| /contacts | 1920 | ~150 px livres de cada lado | OK | OK |

Novo Pedido e detalhe não foram abertos em 1920.

#### Motoristas, Aprovações, Avaliações e Incidentes

| Rota | Largura | Vazio | Quebra | Proporção |
|---|---|---|---|---|
| /drivers | 375 | OK | "?" sobre o texto, totais "A…", barra de lote fora, perfil cortado | caixa de 44 px |
| /drivers | 1366 | duas faixas quase vazias; 0 cartões na dobra | barra de lote e perfil cortados | caixa de 44 px, nome com 105 px |
| /drivers | 1920 | as mesmas duas faixas | OK (a barra cabe, mas descentrada) | caixa de 44 px |
| /approvals | 375 | OK | OK | explicação antes da fila |
| /approvals | 1366 | explicação de 104 px | "WL"/"BL" | cartão de 732 px |
| /approvals | 1920 | cartão largo com pouco dado | "WL"/"BL" | cartão de 732 px |
| /evaluations | 375 | OK | tabela 1011 em 277 | 1ª linha em 1208 |
| /evaluations | 1366 | sete totais e título de filtros | "?" sobre "ou ID", células em 2-3 linhas | 1 linha na dobra |
| /evaluations | 1920 | OK | OK | linha de 77 px |
| /incidents | 375 | OK | "?" sobre o texto | OK |
| /incidents | 1366 | OK | "Em Aberto" e data em 2 linhas | 2 linhas na dobra |
| /incidents | 1920 | descrição presa em 200 px com sobra | OK | linha de 77 px |

#### Painel e Métricas

| Rota | Largura | Vazio | Quebra | Proporção |
|---|---|---|---|---|
| `/` | 375 | OK | selo 19 fora do botão; ícone sobre título; caixa sobre emoji | caixas de 44 px; 36 px repetindo 30 px |
| `/` | 1366 | 1226×700 px sob Pedidos | Fila sobreposta; 319 px da tabela escondidos; ícone sobre título; sparkline preto | número 36 px > H1 24 px |
| `/` | 1920 | sob Pedidos (não medido) | ícone sobre título; sparkline preto | caixas de 44 px |
| `/metrics` | 375 | OK | títulos e eixo cortados | título de painel 20 px × gráfico 14 px |
| `/metrics` | 1366 | 38 px de degrau | "Bloqueado" cortado | rodapé 30 px > KPI 24 px |
| `/metrics` | 1920 | 38 px de degrau | OK na folha reduzida; rótulo do eixo não ampliado | rodapé 30 px > KPI 24 px |
| `/delivery-metrics` | 375 | KPIs em 1 coluna (≈610 px) | rosca e tabela cortadas | rodapé 30 px > KPI 24 px |
| `/delivery-metrics` | 1366 | ≈70 px sob Por Veículo | rótulo da rosca no limite | eixos 16 px; rodapé 30 px |
| `/delivery-metrics` | 1920 | ≈70 px sob Por Veículo | OK | idem |

#### Alertas, Mapa e Mensageria

| Rota | 375 | 1366 | 1920 |
|---|---|---|---|
| /alerts | OK / título de 4 px, barra de lote e preferências cortadas / caixa de 44 | OK / barra de lote fora do centro / 1º alerta em 586 | ~1.100 px por linha / OK / linha de 104 |
| /alert-configurations | buraco de 110 / 69 px de vazamento / cartão de 842 | buraco de 125 / canal sai do bloco, margem 0 / título 30, chave de 33 | buraco de 125 / margem 0 / título 30 |
| /notification-history | buraco de 178 / margem 0, tabela 787 em 373 / avisos antes da lista | OK / margem 0 / tabela em 962 | OK / margem 0 / 1 linha visível |
| /live-map | OK / 240 px de vazamento, mapa de 2 px / lista de 384 | OK / painéis sobrepostos / painel do motorista 84% do mapa | OK / painéis sobrepostos / OK |
| /heatmap | tela vazia / mapa de 2 px / OK | tela vazia / mapa de 2 px / título 30 | tela vazia / mapa de 2 px / título 30 |
| /map-tools | OK / Isócronas até 589, lixeira 7 px fora / endereço 81 | OK / "Origem" cortado / aba órfã | ~590 px à direita / "Origem" cortado / OK |
| /settings/maps | OK / 2 cartões encostados à direita / OK | OK / OK / chave de 44 | OK / OK / chave de 44 |
| /settings/messaging | OK / Ledger vaza 79 / chave de 44 | OK / OK / rota de 210 px | OK / OK / chave de 44 |

#### Relatórios e análise

| Rota | Largura | Vazio | Quebra | Proporção |
|---|---|---|---|---|
| /analytics | 375 | KPIs em 1 coluna, 614px antes do gráfico | "Últimos 7…" | eixo/legenda 16px |
| /analytics | 1366 | OK | "Últimos 7…", variação em 2 linhas | eixo/legenda 16px |
| /analytics | 1920 | OK | "Últimos 7…" | eixo/legenda 16px |
| /reports | 375 | KPIs em 1 coluna | PDF e abas fora da tela, nomes somem | período com 44px |
| /reports | 1366 | gráfico diário zerado | rótulo "IGNING_DRIVER" cortado | cartões 136–167px |
| /reports | 1920 | gráfico diário zerado | rótulo cortado | cartões desiguais |
| /reports/advanced | 375 | OK | OK | filtros ocupam 670px antes do dado |
| /reports/advanced | 1366 | ~500px ao lado da busca | "Custo má…" | controles 32/40/44, presets 50px |
| /reports/advanced | 1920 | ~512px ao lado da busca | OK | controles 32/40/44, presets 50px |
| /sla | 375 | OK | percentual cortado | número 48px |
| /sla | 1366 | OK | percentual sobre vizinho | número 48px |
| /sla | 1920 | OK | percentual atravessa o anel | número 48px |
| /slo | 375 | OK | eixo Y cortado | número 36px |
| /slo | 1366 | OK | eixo Y cortado | número 36px |
| /slo | 1920 | 208px de cada lado | eixo Y cortado | número 36px |
| /performance | 375 | OK | ícone de 3px | selo 18px |
| /performance | 1366 | 187px mortos em 2 cartões + buraco na grade | "·" soltos no fim da linha | cartões 340 × conteúdo 153 |
| /performance | 1920 | idem + margens 156/181 | OK | idem |
| /external-data | 375 | sétimo cartão sozinho | "Ver" em x=953; margem 0 | OK |
| /external-data | 1366 | ~935×76px | margem 0 | linha de 77px |
| /external-data | 1920 | ~1390×76px | margem 0 | linha de 77px |
| /risk-rules | 375 | KPIs em 1 coluna | Editar/Excluir fora da tela | chave 44×44 |
| /risk-rules | 1366 | meio do cartão vazio | OK | chave 44×44; 136px por regra |
| /risk-rules | 1920 | idem | OK | chave 44×44 |

#### Moldura, login e conta

| Rota | 375 | 1366 | 1920 |
|---|---|---|---|
| `/auth` | OK / desalinho do link / OK | OK / desalinho do link / OK | OK / desalinho do link / OK |
| `/forgot-password` | OK / OK / OK | OK / botão de teclado solto / OK | OK / botão de teclado solto / OK |
| `/reset-password` | OK / OK / OK | OK / botão de teclado solto / OK | OK / botão de teclado solto / OK |
| `/mfa-verify` | tela vazia / presa / OK | tela vazia / presa / OK | tela vazia / presa / OK |
| `/mfa-enroll` | OK / OK / OK | OK / botão de teclado solto / OK | OK / botão de teclado solto / OK |
| `/unauthorized` | OK / OK / ícone 80 px | OK / botão de teclado solto / ícone 80 px | OK / botão de teclado solto / ícone 80 px |
| `/rota-inexistente` | faixa do cabeçalho / cartões sem margem / OK | faixa do cabeçalho / OK / OK | laterais / OK / OK |
| `/profile` | faixa / OK / página de 2987 px | card "Suas Roles" / avatar coberto / selo largo | card "Suas Roles" / avatar coberto / selo largo |
| `/preferences` | faixa / OK / abas sem nome | laterais e base / avatar coberto / ícone 56 px | laterais / avatar coberto / ícone 56 px |
| `/settings` | faixa / ícones espremidos / chave deformada | laterais / avatar coberto / chave deformada | laterais / avatar coberto / chave deformada |
| Cabeçalho (46 rotas) | 35 faixas vazias / 17 títulos sobre o ícone / OK | 35 faixas vazias / 8 títulos em 2 linhas / até 157 px | idem 1366 |

#### Segurança

| Rota | 375 | 1366 | 1920 |
|---|---|---|---|
| /security | quebra (18px) | vazio (280px) | vazio (score) |
| /roles | quebra (botão, rótulo do KPI) | OK | OK |
| /permissions | quebra (botões, etiqueta) | vazio (166px); proporção (switch) | vazio; proporção |
| /ip-whitelist | quebra (linha e botões) | proporção (switch, 2 linhas por tela) | proporção (switch) |
| /rate-limiting | quebra (cabeçalho, abas, linha) | proporção (eixo 16px, switch) | proporção |
| /geo-blocking | quebra (cards) | OK | OK |
| /password-reset-approvals | quebra (tabela 847/275) | proporção (1 linha visível) | proporção (etiqueta esticada) |

#### Sistema e integrações

| Rota | Largura | Vazio | Quebra | Proporção |
|---|---|---|---|---|
| /system-health | 375 | OK | Botão espremido, título em 2 linhas | Página de 5840px |
| /system-health | 1366 | OK | Título do cartão em 2 linhas | Título 30px, emoji 36px, h3 24 > h2 20 |
| /system-health | 1920 | OK | OK | Igual a 1366 |
| /cache-monitoring | 375 | OK | Excesso de 181px | KPIs ocupam a dobra |
| /cache-monitoring | 1366 | Barra vazia com 0 tabelas | Chave vira círculo | KPIs 30px; histórico antes das tabelas |
| /cache-monitoring | 1920 | OK | Chave vira círculo | Igual a 1366 |
| /job-queue | 375 | OK | Excesso de 64px; filtros sobrepostos | 6 KPIs empilhados, ~740px |
| /job-queue | 1366 | Cartão de filtro 136px | Coluna Ações 25px fora | 1 linha visível |
| /job-queue | 1920 | OK | OK | 7 linhas (meta 8) |
| /error-monitoring | 375 | OK | Lista cortada; Excluir escondido | OK |
| /error-monitoring | 1366 | OK | Lista cortada; margem 4px | OK |
| /error-monitoring | 1920 | OK | Lista cortada; margem 4px | OK |
| /telemetria | 375 | OK | Excesso de 43px | Registro de 493px |
| /telemetria | 1366 | OK | OK | Tabela em y=2154 |
| /telemetria | 1920 | OK | OK | Tabela em y=2154 |
| /webhooks | 375 | OK | Só no extreme (58px) | Lista em y=1907 |
| /webhooks | 1366 | OK | OK | Lista em y=1133 |
| /webhooks | 1920 | OK | OK | Lista em y=1133 |
| /settings/uapi | 375 | OK | OK | OK |
| /settings/uapi | 1366 | 238px à direita | OK | OK |
| /settings/uapi | 1920 | 792px à direita | OK | OK |
| /settings/lalamove | 375 | OK | Olho sobre o texto | OK |
| /settings/lalamove | 1366 | 238px à direita | Botão desalinhado | OK |
| /settings/lalamove | 1920 | 792px à direita | Botão desalinhado | OK |
| /lalamove-quota | 375 | OK | OK (rola por dentro) | Tabela em y=1850 |
| /lalamove-quota | 1366 | OK | OK | 0 linhas na dobra |
| /lalamove-quota | 1920 | OK | OK | 2 linhas na dobra |
| /lalamove-operacoes | 375 | OK | Margem 0 | OK |
| /lalamove-operacoes | 1366 | OK | Margem 0; abas vazam 8px | OK |
| /lalamove-operacoes | 1920 | OK | Margem 0; abas vazam 8px | OK |

---

## 5. PERCURSO DAS TAREFAS

Quatro perguntas em cada passo: 1) sabe o que fazer? 2) enxerga onde clicar? 3) entende o controle? 4) vê que deu certo?

### Pedidos e Contatos

| Tarefa | 1 | 2 | 3 | 4 | Causa visual de cada "não" |
|---|---|---|---|---|---|
| Criar pedido (desktop) | sim | não | não | não | 2: na etapa 4 o conteúdo tem 1295 px em 730 visíveis e "Obter Cotacao" fica abaixo da dobra; com endereço sem resultado o aviso cobre Continuar/Cancelar. 3: dois indicadores concorrentes ("Dados/Cotação/Pedido" e "Passo X de 4"). 4: a tela de sucesso some em 1,5 s e não mostra o número. |
| Criar pedido (375) | sim | não | não | não | Os mesmos, e na cotação o conteúdo tem 453 px em 341: "Confirmar Pedido" sai cortado. |
| Achar um pedido | sim | sim | sim | não | 4: sem resultado, o texto manda ajustar filtros e o botão oferecido é "Novo pedido". |
| Filtrar por situação | sim | não (375) | não | sim | 2: "Concluído" e "Cancelado" ficam fora da faixa, sem indício de rolagem. 3: só 5 das 11 situações têm filtro. |
| Ver detalhe e agir | sim | não | sim | sim | 2: valor a 1097 px e ações a partir de 2564 px do topo do modal, que mostra 691 px. Em 375 o modal vaza 277 px para o lado. |
| Buscar por ID | sim | não | não | sim | 2: botão só com lupa, sem texto nem nome acessível. 3: o botão diz "Buscar por ID", o título "Buscar Corrida" e a ação salva o pedido no sistema. |
| Importar CSV | sim | sim | não | não verificado | 3: a caixa tracejada parece aceitar arrastar e só aceita clique. |
| Exportar | sim | sim | sim | sim | O menu informa a quantidade. O arquivo sai com situação e veículo em código. |
| Achar ou editar contato | sim | sim | sim | não verificado | No modal de edição o rodapé cobre 9 px do campo Tipo. Salvamento não exercitado. |

### Motoristas, Aprovações, Avaliações e Incidentes

| Tarefa | Sabe o que fazer? | Enxerga onde clicar? | Entende o controle? | Vê que deu certo? |
|---|---|---|---|---|
| Achar um motorista e abrir o perfil | Sim | **Não**: nenhum cartão na dobra de 1366x768 (1º em 787); o cartão tem cursor de clique mas não abre nada, e o menu "…" só aparece ao passar o mouse | Em parte: "Taxa" sem dizer de quê; ajuda da busca em inglês abre por cima da tela | **Não**: ao abrir e fechar o perfil a lista volta ao topo (789 → 0) |
| Bloquear ou pôr em lista a partir do perfil | Sim | **Não**: na aba Visão Geral os botões ficam em 741-785 e o modal acaba em 730 (1366x768); em 375x812 ficam em 904-1000 e o modal acaba em 771 | Não: pelo cartão abre diálogo com motivo; pelo perfil grava na hora com motivo fixo | Sim (aviso), mas sem ter confirmado |
| Ação em lote | Sim | **Não**: a barra começa no meio da janela e sai pela direita. 1366: Exportar (até 1430) e Desmarcar (até 1491) fora. 375: só 18 px de "Aprovar" aparecem; Whitelist, Bloquear e Blacklist ficam fora | 375: ícones sem texto nem nome | Não verificado (sem gravar) |
| Aprovar ou rejeitar na fila | Sim | **Não**: cartão de 732 px; os botões ficam a cerca de 610 px do topo dele, fora da dobra em 1366x768 e em 1920x1080 | **Não**: "WL" e "BL" sem explicação; no celular "← Rejeitar / Aprovar →" parece botão e só funciona arrastando | Bloqueio permanente confirma e oferece desfazer (bom) |
| Consultar avaliação | Sim | Em parte: olho sem nome | **Não**: "Trigger", "Order ID", nota 0-10 escrita como "/100" | Sim, o detalhe abre |
| Registrar incidente | Em parte: botão diz só "Incidente" | Sim | Em parte: campos sem rótulo visível | **Não**: "Registrar" com o formulário vazio não faz nem diz nada |
| Resolver ou excluir incidente | Sim | Sim | **Não**: o diálogo Resolver não diz qual incidente; a lixeira exclui no primeiro clique | Aviso depois de feito, sem desfazer |

### Painel e Métricas

| Pergunta | Resposta | Causa visual |
|---|---|---|
| 1. Sabe o que fazer? | Em parte | Os selos 19/25 de Ações Rápidas aparecem em y≈387 (1366). Depois disso, "aprovações pendentes" reaparece mais 4 vezes (mini-card, Atenção Necessária, MetricCard, Fila) com 3 rótulos diferentes. "Atenção Necessária" fica vermelho e pulsando mesmo com 0/0. |
| 2. Enxerga onde clicar? | Não | Pedidos começa em y=2605 e a 1ª linha em y=2727 (1366). O olho "Ver detalhes" está em x=1223, com a área visível terminando em x=980. Na Fila, "Rejeitar" fica impresso sobre "Poucas entregas". |
| 3. Entende que o controle faz o que quer? | Não | O olho, o cartão no celular (com seta) e "Ver mais 15 pedidos" parecem ações e não fazem nada: clique testado, a rota continua `/`, 0 diálogos, botão continua na tela. Clicar na linha marca a caixa em vez de abrir. |
| 4. Vê que deu certo? | Em parte | Aprovar/rejeitar não foi clicado (NÃO VERIFICADO). Quando a leitura FALHA, a tela diz "Todas as solicitações foram processadas" e "Tudo tranquilo", em verde. |

Tarefa secundária, "como foi a semana?" (/metrics, /delivery-metrics): 1 sim, 2 sim, 3 em parte (setas fixas que parecem tendência; status e risco em inglês), 4 não ("Atualizado Nunca" com dados na tela).

### Alertas, Mapa e Mensageria

| Tarefa | Sabe o que fazer? | Enxerga onde clicar? | Entende o controle? | Vê que deu certo? | Causa visual |
|---|---|---|---|---|---|
| Tratar um alerta crítico (/alerts) | Sim em 1366. Não em 375 | Não | Em parte | Não ao desfazer | Em 375 o título tem 4 px de largura ("E…"). Reconhecer/Ver/Dispensar ficam com opacidade 0 até o mouse passar. "Desfazer" avisa "Alerta restaurado" e o alerta continua fora (20 → 19 → 19) |
| Agrupar por tipo ou por período | Sim | Sim | Não | Não | A lista fica fechada e o clique no cabeçalho não abre: 0 de 20 alertas visíveis |
| Dispensar vários no celular | Sim | Não | "Arquivar" e "Dispensar" fazem o mesmo | Sim | Barra de lote de x=187 a 741 numa tela de 375, atrás da barra inferior |
| Ligar um canal de aviso (/alert-configurations) | Sim | Em parte | Não: a chave é uma bola de 33 px | Sim (toast) | 7 canais em colunas estreitas; "Zapp (colaborador)" sai do bloco. Editar/Excluir invisíveis |
| Corrigir canal sem destinatário | Não | Não | Não | — | Diálogos abrem sozinhos e empilhados ao entrar; depois de fechar, "Configurar" só rola a página |
| Saber se uma notificação chegou (/notification-history) | Sim | Não em 1366 | Sim | Sim (detalhe) | A tabela começa em y=962; antes vêm 5 números e até 100 avisos geo |
| Ver onde está o motorista (/live-map) | Sim | Não em 375 | Não | Não | Em 375 o mapa tem 2 px de largura. Em 1366 os painéis ficam uns sobre os outros. O cartão da lista parece clicável e não faz nada |
| Ver regiões de maior volume (/heatmap) | Não | Não | — | — | O mapa tem 2 px de altura nas três larguras: filtros, legenda, estatística e estados ficam ocultos |
| Calcular rota (/map-tools) | Só quem sabe coordenada | Sim | Não | Sim (toast) | Campos sem rótulo, selo "Origem" cortado, "isRouteOptimized: true" |
| Trocar provedor ou teto (/settings/maps) | Sim | Sim | Em parte | Sim | Página de ~7.500 px com dados de teste; falha de leitura aparece como "sem linha no banco" |
| Ajustar canal ao motorista (/settings/messaging) | Em parte | Sim | Não | Sim | Evento, papel, status e provedor aparecem em código e em inglês |

### Relatórios e análise

##### 1. Ver como a operação foi no período e exportar (/analytics e /reports)
| Pergunta | Resposta | Causa visual do "não" |
|---|---|---|
| Sabe o que fazer? | Sim | Título, período e 4 números aparecem na dobra (KPI em y≈201–218 a 1366×768) |
| Enxerga onde clicar? | Não, no celular | Em /reports a 375 o período tem 44px e mostra "Ú"; o PDF começa em x=339 e termina em 422, fora da tela |
| Entende o controle? | Não | Em /analytics os 4 botões de exportar são ícones sem dica; CSV, Excel e JSON usam quase o mesmo desenho |
| Vê que deu certo? | Não | "Entregas por Dia" fica em zero com KPI 25: o código nunca soma `deliveries/completed/cancelled` por dia. Em erro, /analytics mostra o aviso e, abaixo, quatro "0" |

##### 2. Ver quem são os melhores motoristas (/reports, aba Performance Motoristas)
| Pergunta | Resposta | Causa |
|---|---|---|
| Sabe o que fazer? | Sim a 1366 / Não a 375 | A 375 o nome tem 0 a 13px de largura: o ranking não diz quem é |
| Onde clicar? | Parcial | A aba "Distribuição" termina em x=419 numa tela de 375 |
| Entende? | Não | 0% de pontualidade aparece em selo verde; o mesmo número é repetido na linha |
| Vê resultado? | Sim (aba na URL) | — |

##### 3. Filtrar custo e comparar períodos (/reports/advanced)
| Pergunta | Resposta | Causa |
|---|---|---|
| Sabe o que fazer? | Parcial | O cartão de filtros vem antes dos números; com 25 presets os KPIs descem para y≈803 a 1366 |
| Onde clicar? | Parcial | "Custo mín/máx" cortados (campo de 108px); dois seletores centralizados e os demais à esquerda |
| Entende? | Parcial | "Preset" em inglês; eixo de dinheiro sem R$; "90.9%" com ponto |
| Vê que deu certo? | Sim, com ressalva | Apagar preset é imediato, sem confirmação nem desfazer; o filtro some ao recarregar |

##### 4. Conferir o SLA do dia (/sla)
| Pergunta | Resposta | Causa |
|---|---|---|
| Sabe o que fazer? | Não | O número principal sai como "92.3076923076923%" em 48px, 502px de largura, e cobre o cartão vizinho |
| Onde clicar? | n/a | Tela só de leitura; em erro não há botão |
| Entende? | Não | Gráfico por hora com duas cores e sem legenda; "On-Time" em inglês |
| Vê que deu certo? | Não | Sem entrega, "0min · Dentro da meta" em verde e "Recorde do dia" |

##### 5. Conferir disponibilidade e desempenho do sistema (/slo e /performance)
| Pergunta | Resposta | Causa |
|---|---|---|
| Sabe o que fazer? | Parcial | /performance abre pela sessão da própria pessoa; o que "importa" (Produção) começa em y=889 |
| Onde clicar? | Sim | /slo tem dica nos ícones |
| Entende? | Não | Eixo do gráfico de /slo cortado ("0ms" no lugar de "20ms"); nomes de métrica em inglês; frase "95% das operações abaixo de" sem fim |
| Vê resultado? | Parcial | Seta vermelha ao lado do selo "Bom" na primeira medição |

##### 6. Achar uma empresa no CRM (/external-data)
| Pergunta | Resposta | Causa |
|---|---|---|
| Sabe o que fazer? | Sim | Cartões com contagem e busca visíveis |
| Onde clicar? | Não, no celular/teclado | "Ver detalhe" fica em x=953 numa tela de 375; os 7 cartões não recebem foco |
| Entende? | Parcial | Sétimo cartão sozinho na segunda linha; setas de página sem nome |
| Vê que deu certo? | Parcial | Busca sem resultado diz só "Nenhum registro encontrado", com ícone de mapa |

##### 7. Criar, desligar ou apagar regra de risco (/risk-rules)
| Pergunta | Resposta | Causa |
|---|---|---|
| Sabe o que fazer? | Sim | — |
| Onde clicar? | Não a 375 | Editar (373–417) e Excluir (425–469) ficam fora da tela; "Nova Regra" espremida em 84px com o texto vazando |
| Entende? | Não | A chave liga/desliga vira um círculo de 44×44, sem nome acessível |
| Vê que deu certo? | Parcial | A confirmação de exclusão não diz qual regra será apagada |

### Moldura, login e conta

| Tarefa | 1 | 2 | 3 | 4 | Causa visual de cada "não" |
|---|---|---|---|---|---|
| Entrar (`/auth`) | sim | sim | sim | parcial | No escuro, "Entrar" tem contraste 3,3:1. Não testado: resposta do login real |
| Recuperar senha | sim | sim | sim | não verificado | Envio não executado |
| Confirmar 2 etapas (`/mfa-verify`) | **não** | **não** | **não** | **não** | Card vazio com ícone girando; falha não troca o estado; 0 botões no card |
| Saber em que tela estou | **não** | – | – | – | Nome do cabeçalho difere do nome no corpo; item ativo do menu fora da vista em `/settings*`; dois itens acesos em `/settings/maps` |
| Achar outra tela pelo menu (1366) | sim | parcial | parcial | sim | Menu rola (1422 px de conteúdo em 554 px); rótulos em inglês; ícones repetidos |
| Achar outra tela no celular | sim | **não** | sim | sim | 45 itens em 1721 px dentro de 582 px; "Buscar em tudo" é o último |
| Buscar pedido/motorista (Ctrl+K) | sim | parcial (<1024 sem campo) | **não** | parcial | "Command Palette", códigos ON_GOING/LOW, texto do item selecionado com 1,35:1 |
| Ver alertas pelo sino | sim | sim | **não** | **não** | CRITICAL/WARNING em inglês; clicar no alerta só marca como lido, não abre |
| Usar ações rápidas (FAB) | **não** | sim | **não** | sim | 5 círculos numerados sem nome; contador vermelho sem número |
| Aprender atalhos | sim | parcial | **não** | – | Botão do teclado mostra "G ou D"; o certo é G e depois D |
| Trocar tema / idioma | sim | sim | sim | sim | – |
| Editar meu nome (`/profile`) | sim | sim | sim | não verificado | Salvar não executado |
| Mudar limite de alerta (`/settings`) | sim | **não** | **não** | não verificado | "Salvar" só no topo de uma página de 2168 px; chave liga/desliga virou bolinha |
| Sair | sim | sim | sim | não verificado | – |

### Segurança

| Tarefa | 1 sabe o que fazer | 2 vê onde clicar | 3 entende o controle | 4 vê que deu certo |
|---|---|---|---|---|
| Conferir a saúde da conta (/security) | sim | sim | sim | NÃO: se a chave de e-mail falta, o alerta urgente fica no fim da página, depois dos atalhos |
| Atribuir papel (/roles) | sim | sim; em 375 o texto encosta/passa da borda do botão | NÃO: menu diz "Papéis", tela diz "Role", texto de ajuda sem acento | NÃO: o diálogo fecha antes da resposta do servidor |
| Revogar papel | sim | sim | parcial: confirma citando só os 8 primeiros caracteres do ID | toast (código; não disparado na captura) |
| Liberar permissão para um papel (/permissions) | sim | NÃO em 375: "Expandir" e "Recolher" se sobrepõem | NÃO: módulo em inglês, "Todos" não faz nada, Switch é um círculo 44x44 | sim: linha destacada e "Alterado"; contraste da etiqueta é baixo |
| Cadastrar IP (/ip-whitelist) | sim | NÃO em 375: botões vazam | sim; a tela avisa que a lista não é aplicada | sim. Mas Esc com dado digitado apaga tudo mesmo escolhendo "Continuar editando" |
| Desligar/excluir IP | sim | NÃO em 375: switch, editar e excluir fora da tela | parcial (switch circular) | sim |
| Bloquear IP (/rate-limiting) | sim | NÃO em 375: botão cortado em x=375 (vai a 425) | NÃO: "Bloquear" desabilitado sem dizer o que falta | NÃO: fecha antes da resposta |
| Desbloquear IP | sim | NÃO em 375: lixeira passa da linha | NÃO: um clique na lixeira executa, sem confirmação | sim: toast |
| Permitir país (/geo-blocking) | sim | sim | NÃO: a tela diz "Sem acesso ao sistema" e, abaixo, que a lista não é aplicada | sim |
| Aprovar reset (/password-reset-approvals) | sim | NÃO em 375: Aprovar em x=768 | sim | sim: toast |
| Rejeitar reset | sim | idem | sim: cita o e-mail | não disparado |

### Sistema e integrações

| Tarefa | 1 | 2 | 3 | 4 | Causa visual de cada "não" |
|---|---|---|---|---|---|
| Saber se o sistema está de pé (/system-health) | Sim | Sim | Não | Sim | Tela inteira em inglês ("Partial Degradation", "DEGRADED", "Refresh") enquanto o menu diz "Saúde do Sistema"; o selo "DEGRADED" tem contraste ~2:1 |
| Forçar atualização do cache (/cache-monitoring) | Sim | Não em 375 | Não | Sim | Em 375 "Atualizar Tudo" fica fora da tela (excesso de 181px); a chave "Atualização automática" vira um círculo de 44x44 quase da cor do fundo |
| Achar job que falhou e reenviar (/job-queue) | Sim | Não | Não | Não verificado | A coluna "Ações" passa 25px da borda do cartão; o botão é só um ícone com dica "Retry"; em 375 os 5 filtros se sobrepõem |
| Ver e resolver um erro (/error-monitoring) | Sim | Não | Não | Não verificado | A lista corta em 600px e não rola: 14 de 19 erros inalcançáveis; olho e "resolver" são ícones sem nome |
| Achar a query lenta (/telemetria) | Não | Não | Sim | Sim | Filtros em y=2041 e tabela em y=2154, abaixo de tudo que eles controlam |
| Achar o webhook de um pedido (/webhooks) | Não | Não | Não | Não | Busca em y=995; a cada tecla a tela vira spinner, o campo perde o foco e a rolagem volta ao topo |
| Trocar o token UAPI (/settings/uapi e /settings/lalamove) | Sim | Sim | Sim | Não verificado | Duas telas com o mesmo formulário; em /settings/lalamove o botão fica 30px acima dos campos |
| Ver se a quota está estourando (/lalamove-quota) | Sim | Sim | Não | Não | "Remaining", "usage_ratio", "Min. rem."; "Reset previsto: há 7 minutos"; em falha mostra "0" verde |
| Resgatar cupom / ver frota (/lalamove-operacoes) | Sim | Sim | Sim | Não verificado | — (a tela encosta nas bordas, mas a tarefa é clara) |

---

## 6. ACHADOS POR TELA

Medidas em px a partir do topo da janela (y) ou da borda esquerda (x), com dados fictícios.

### Pedidos e Contatos

#### /orders
- **1366×768**: chamam a atenção os 4 cards saturados e o título de 30 px em gradiente; o que importa (os pedidos) começa a **556 px**, 72% da altura. Zero cartão inteiro visível, 3 pela metade. Área morta: ~450 px à direita dos filtros e uma faixa de 58 px só para "Atualizado Nunca". Alturas de cartão de 298, 367 e 410 px na mesma linha deixam até 112 px de buraco.
- **1920×1080**: primeiro pedido também a 556 px; 3 cartões inteiros e 3 parciais. Área morta de ~985 px à direita dos filtros; busca com 1582 px de largura; cards de total com 392 px para ~120 px de conteúdo.
- **375×812**: primeiro cartão a ~527 px; nenhum inteiro acima da barra inferior. Cartão de ~300 a 410 px; 20 por página dão ~7060 px.
- **Quebras**: nenhum estouro de página. Selo em duas linhas quando ID e situação são longos (visto com ID longo).
- **Vazio**: visto. Mesmo texto com e sem filtro.
- **Erro**: visto (`oerr.png`). Cartão com "Tentar Novamente"; o cabeçalho, a busca e os filtros somem.
- **Carregando**: a captura parou em "Verificando autenticação…" (casca). Esqueleto da tela: só por código.
- **Escuro**: visto. Rótulos e ícones dos 4 cards seguem ilegíveis; o resto está coerente.

#### Diálogos de /orders
- **Novo Pedido**: 512 px de largura; etapas com 732, 722, 500 e 1295 px de conteúdo. Campos Nome e Telefone desalinhados em 8 px. Caixas de seleção com 44×44 px.
- **Detalhe**: 672 px de largura, 2855 px de conteúdo em 691 visíveis (4,1 telas). Em 375: 618 px de conteúdo em 341. Tema claro e escuro vistos.
- **Buscar por ID / Importar CSV / Exportar**: vistos em 1366. Em 375 não foram abertos.

#### /contacts
- **1366×768**: chama a atenção o título repetido (barra 20 px e página 24 px) e o cartão "Filtros" de 128 px; a lista começa a **348 px**, 6 linhas de 69 px visíveis.
- **1920×1080**: conteúdo centralizado em ~1370 px, com ~150 px livres de cada lado; /orders usa a largura toda. 11 linhas visíveis.
- **375×812**: primeiro contato a ~500 px; 2 inteiros e 1 parcial. Endereço reduzido a cerca de 10 letras.
- **Vazio**, **erro**, **escuro**, **nome de 80 caracteres**: vistos, sem quebra. No erro o cabeçalho afirma "0 contatos".
- **Carregando**: parou em "Verificando autenticação…"; o estado da lista é um giro com texto, conforme o código.

### Motoristas, Aprovações, Avaliações e Incidentes

#### /drivers
- **O que salta x o que importa:** salta o título em gradiente de 30 px e os quatro totais de 30 px; importa a lista, que começa em 787.
- **1º dado útil (1366x768):** 787. Cartões na dobra: 0. Pilha: título 121-190, "Atualizado Nunca" 215-273, totais 297-383, busca e situação 407-545, Filtros Avançados 570-613, selecionar todos 637-707, dica até 747.
- **Área morta:** faixa de "Atualizado Nunca" (58 px de altura, cerca de 870 px vazios à direita) e faixa de Filtros Avançados (43 px, cerca de 900 px vazios).
- **375:** 1º cartão em cerca de 730; cartão de cerca de 345 px; rótulos dos totais em "T…", "A…", "Pe…", "Bl…" (24 px para 63 px de texto); "?" da busca por cima do texto.
- **1920:** 1º cartão em cerca de 787; três cartões por linha, nomes inteiros.
- **Quebras:** nome com 105 px úteis em cartão de 343 px ("Carlos Edua…"), caixa de seleção de 44x44, barra de lote fora da janela, perfil cortado.
- **Vazio:** texto manda ajustar filtros mesmo sem filtro; sem ação. **Erro:** bom, com "Tentar novamente". **Carregando:** existe esqueleto no código (`LoadingSkeleton.tsx`), não visto.
- **Escuro:** sem quebra própria do grupo.

#### /approvals
- **O que salta x o que importa:** salta o vermelho do cartão e o cartão "Sobre o Score de Risco"; importam nome, motivo e decisão.
- **1º dado útil (1366x768):** 486 (cartão). Cartões inteiros na dobra: 0. Botões de decisão na dobra: 0, também em 1920x1080.
- **Área morta:** cartão explicativo fixo de 104 px; em 1920 cada cartão ocupa a largura toda com poucos dados.
- **375:** 1º cartão em 738 numa janela de 812.
- **Vazio:** bom ("Nenhuma aprovação pendente"). **Erro:** sem "Tentar novamente" e com totais em 0, como se não houvesse fila. **Carregando:** roda de 48 px no código.
- **Escuro:** legível; o vermelho sobre vermelho continua.

#### /evaluations
- **O que salta x o que importa:** saltam sete totais e "Histórico de Avaliações" de 30 px; importa a tabela.
- **1º dado útil (1366x768):** 614. Linhas inteiras na dobra: 1 (93 px), mais 61 px da segunda.
- **375:** primeira linha em 1208, ou seja, uma tela e meia abaixo; a tabela tem 1011 px dentro de 277 px e a nota aparece cortada.
- **1920:** 1ª linha em 614, linhas de 77 px, 6 inteiras na dobra.
- **Quebras:** "?" cobre "ou ID"; "Aprovação Manual", "Taxa Falha" e nomes quebram em 2 ou 3 linhas.
- **Vazio:** ok, sem ação. **Erro:** ok, com nova tentativa, mas totais em 0.
- **Extremo:** 300 linhas numa página só, 64.454 px de altura.
- **Escuro:** etiquetas de nível ficam pastel claro sobre fundo escuro.

#### /incidents
- **O que salta x o que importa:** a cor da linha inteira e quatro totais; importam os abertos mais graves.
- **1º dado útil (1366x768):** 543. Linhas inteiras na dobra: 2 (77 px cada).
- **1920:** 1ª linha em 543, 6 inteiras; a descrição continua limitada a 200 px.
- **375:** cartões legíveis, 1º em cerca de 560; "?" cobre "motorista".
- **Quebras:** "Em Aberto" e data em 2 linhas; descrição "Cliente informou que a …".
- **Vazio:** manda ajustar filtros mesmo sem filtro. **Erro:** some o cabeçalho e o botão da página. **Carregando:** roda no código.
- **Escuro:** ok.

### Painel e Métricas

#### `/`
- **375**: chama a atenção a caixa de Ações Rápidas com o selo "19" saindo do botão e batendo no botão Alertas. Conteúdo ≈8.485 px de altura. Emoji do veículo coberto pela caixa de seleção de 44 px. 5 pedidos + "Ver mais" sem ação. Fila só por gesto "Deslize".
- **1366**: o olho vai para o banner (130 px) e para os números de 36 px, que repetem os de 30 px logo acima. 1º dado útil: selo em y≈387; 1º KPI com número em y≈703 (no limite da dobra). Linhas da tabela sem rolar: 0. Área morta: ≈1.226 × 700 px sob Pedidos (coluna esquerda termina em 3192, direita em 4418). ≈10 telas de rolagem.
- **1920**: tabela cabe inteira (1069/1069) e a Fila não se sobrepõe. Continuam: ícone sobre o título na Atividade, blocos sem cartão, caixas de 44 px.
- **Vazio**: "Atenção Necessária 0/0" em vermelho; "Sistema Operando Normalmente" em âmbar; previsão "~5 pedidos" com 40% de confiança e 0 pedidos.
- **Erro**: faixa no topo correta, com "Tentar novamente", mas os blocos com falha mostram vazio de sucesso e os KPIs mostram 0.
- **Escuro**: "Revisar Agora" fica com texto escuro sobre vermelho; ícones da Atividade continuam sobre o texto.

#### `/metrics`
- **375**: KPIs em 2 colunas (bom), 1º valor em y≈210. Títulos cortados ("Taxa Auto-Aprovaç…", 116 de 118 px; "Aprovações Pende…", 116 de 128 px). Eixo sem "Pendente" e "Whitelist". Bolinha verde "Nunca".
- **1366**: 1º dado em y≈303. Rosca de 140 px dentro de 250 px de altura. Cartões lado a lado com 389 × 351 px. "Bloqueado" cortado. Os maiores números (30 px) são Whitelist/Blacklist, no rodapé.
- **1920**: mesmo layout esticado; mesma diferença de 38 px entre os cartões.
- **Vazio**: "Sem dados" adequado; a diferença de altura persiste. "0.0h" sem incidente resolvido.
- **Erro**: ícone, texto e "Tentar novamente", adequado. **Escuro**: contraste menor nos números vermelho/verde (3,7 a 3,8).

#### `/delivery-metrics`
- **375**: 4 KPIs em 1 coluna ocupam ≈610 px. Rosca com 5 dos 8 rótulos cortados ("ento: 3", "lo: 3"). Tabela mostra 3 das 8 colunas. "Van" some do eixo.
- **1366**: 1º dado em y≈329. "Em Andamento: 3" encosta no corte. DELIVERING e ASSIGNING_DRIVER quase invisíveis. ≈70 px vazios sob "Por Veículo". Tabela começa em y≈1250, 0 linhas sem rolar, 56 px por linha.
- **1920**: rosca cabe; os dois status em inglês continuam apagados.
- **Vazio**: gráfico de tendência com eixo 0 a 4 sem aviso; "Sem dados" nos demais.
- **Erro**: adequado. **Escuro**: verde e vermelho com 3,9 a 4,0; os dois status sem cor somem no fundo.

### Alertas, Mapa e Mensageria

#### /alerts
- 375: salta o bloco de 4 números; importa o primeiro alerta, em y=780 (abaixo da dobra). Linha de 210 a 236 px, título com 4 px, mensagem com 20 px, pedido em 4 linhas. Painel de preferências corta 34 px à direita e as 3 abas viram ícones empilhados (148 px).
- 1366: quatro blocos antes da lista; 1º alerta em y=586; 1,7 alertas visíveis. Barra de lote começa no meio da tela em vez de centralizar.
- 1920: ~5 alertas visíveis, passo de 104 px. O texto ocupa ~470 de 1.574 px da linha: ~1.100 px vazios entre texto e ações invisíveis.
- Estados: carregando = só um giro sem texto; erro = some título e cabeçalho; vazio = "Tudo tranquilo" (OK).
- Escuro: OK, menos o rótulo do cartão selecionado (1,4:1).
#### /alert-configurations
- 375: rolagem lateral de 69 px, "Nova config." e "Desativar" cortados, descrição em coluna de ~92 px, cartão de 842 px.
- 1366: conteúdo encostado no menu (0 px). Título de 30 px. 1º cartão em y=266; 1 cartão por tela (passo de 466 px); 25 configurações = 11.722 px.
- 1920: encostado (0 px); os canais cabem melhor.
- Estados: carregando com esqueleto, mas o selo diz "0 ativos"; erro com nova tentativa; vazio com botão (OK).
#### /notification-history
- 375: encostado (0 px). 5 cartões em 2 colunas deixam um buraco de ~178 × 101 px. A tabela tem 787 px numa área de 373. Com 75 avisos geo o "Filtros" fica em y=9.824.
- 1366: saltam os 5 números de 24 px; importa a tabela, em y=962. Linhas visíveis sem rolar: 0 com 6 avisos geo. Sem avisos, "Filtros" em y=368.
- 1920: 1 linha visível.
- Estados: carregando com esqueleto (diz "0 notificação(ões)" enquanto carrega); erro dos números e dos avisos com nova tentativa, erro da tabela sem botão; vazio OK.
- Escuro: OK. Não olhei contraste linha a linha.
#### /live-map (mapa em si: NÃO VERIFICADO VISUALMENTE)
- 375: rolagem lateral de 240 px; botões de x=304 a 615; mapa com 2 px de largura; lista cortada. Com a lista oculta o mapa tem 327 px, mas continua a rolagem lateral.
- 1366: mapa de 662 × 596. Resumo, busca e contagem no mesmo ponto (305, 226); frota (y=374 a 684) por baixo do resumo; legenda sob o seletor de mapa e sob o zoom. Motorista selecionado: painel de 555 px, 84% do mapa.
- 1920: a frota se separa, mas busca, contagem e resumo continuam sobrepostos e a legenda perde o fim.
- Estados: carregando e erro da consulta aparecem como "0 ativas / Nenhuma entrega ativa no momento".
- Escuro: no fundo de teste claro, os textos da frota quase somem; com mapa real NÃO VERIFICADO.
#### /heatmap (mapa em si: NÃO VERIFICADO VISUALMENTE)
- 375/1366/1920: área do mapa de 343 × 2, 1.062 × 2 e 1.616 × 2 px. Área morta em 1366: 1.110 × 549 px.
- Forçando altura no navegador, "Estatísticas" (y=391 a 727) cobre "Filtros + Legenda" (y=210 a 579): 188 px de sobreposição em 1366.
- Título de 30 px em 1366 e 24 em 375. Sem token, mostra erro com botão (OK).
#### /map-tools
- 375: abas em 4 linhas (~196 px); endereço com ~81 px; Isócronas vaza até x=589; lixeira 7 px fora do cartão.
- 1366: 7 abas na primeira linha e "Tilequery" sozinha na segunda, centralizada; limite de 1.024 px; ação principal de Otimização em y≈725.
- 1920: conteúdo à esquerda com 1.024 px e ~590 px vazios à direita.
- Estados: resultado e erro não vistos com resposta real.
#### /settings/maps
- 375: os dois primeiros cartões têm 343 px e encostam na borda direita; os demais têm 311. Altura ~10.446.
- 1366: saltam os 2 cartões de provedor (certo); 1º dado em y≈246. 9 blocos em sequência, ~7.489 px com 25 itens por tabela.
- 1920: conteúdo centralizado de ~1.336 px; OK.
- Estados: carregando com 1 esqueleto para 2 cartões; erro no topo com nova tentativa, mas "Padrões de aviso" diz que falta linha no banco. Vazio do gráfico OK.
- Escuro: OK.
#### /settings/messaging
- 375: Ledger com 79 px de rolagem lateral e "Atualizar" fora da tela; Rotas com 10.042 px (25 linhas de teste; a carga inicial tem 14).
- 1366: abas e conteúdo legíveis; Rotas com ~210 px por linha: 2 linhas por tela. Ledger com 5 linhas.
- 1920: OK; conteúdo limitado a 1.400 px.
- Estados: erro com nova tentativa OK; carregando só giro com texto.
- Escuro: visto só na aba Provedores sem dado.

### Relatórios e análise

#### /analytics
- Chama primeiro: ícone em gradiente de 56px e os 4 números. O que importa: os 4 números. Coerente a 1366/1920.
- 375: página de 2876px; 4 KPIs empilhados (y 358–972), "Tendência" só em y=1006. 1366: KPI y≈201, gráficos y=412, altura 1204. 1920: gráficos y=392, margens 49/49.
- Área morta: vazio a 1366, bloco à direita de "Indicadores" sob "Top Motoristas" (~297px de altura).
- Quebras: "Últimos 7…" nas três larguras; "vs período anterior" em 2 linhas a 1366; textos de eixo e legenda a 16px.
- Primeiro dado: y≈201. Visível sem rolar: 4 cartões + 2 gráficos.
- Estados: carregando OK (esqueleto); vazio OK parcial ("sem dados" + selo "0%" com seta); erro com aviso e zeros falsos.
- Escuro: selos azuis 3,3:1.

#### /reports
- Chama primeiro: números e barra colorida no topo dos cartões. O gráfico zerado contradiz o número.
- 375: rolagem lateral de 49px; conteúdo 44px além da borda; gráficos y=1047; altura 2187. 1366: cartões com 4 alturas (148/167/136/146), gráficos y=481. 1920: gráficos y=462.
- Primeiro dado: y=201. Visível: 4 cartões + topo de 2 gráficos.
- Estados: carregando só com spinner (perde cabeçalho); erro com repetir, texto sem acento; vazio: gráfico de status com moldura vazia de 300px.
- Aba Motoristas: 10 linhas de ~82px; a 375 os nomes somem. Aba Distribuição: gráfico de conclusão sempre zerado.
- Escuro: selo de cancelados 3,6:1.

#### /reports/advanced
- Chama primeiro: 9 filtros. O que importa: KPIs e comparação.
- 375: 4348px com 25 presets; sem preset, KPI em y≈1012 (1,2 tela abaixo). 1366: com 25 presets KPI em y≈803; com 1 preset, abas em y=898. 1920: ~512px livres ao lado da busca.
- Primeiro dado a 1366×768: ~y 580 sem preset; fora da dobra com 25.
- Tabela: 1ª linha y≈1719, linha de 52px.
- Estados: carregando spinner; erro com "[object Object]"; vazio: tabela OK, gráfico de departamento sem mensagem.
- Mapa: NÃO VERIFICADO VISUALMENTE.

#### /sla
- Chama primeiro: o percentual gigante quebrado. Deveria ser o próprio percentual, arredondado.
- 375: texto de −64 a 439px (corta dos dois lados). 1366: 198 a 700px sobre um cartão de 280 a 618. 1920: 290 a 793 num cartão de 280 a 803 (cabe por 10px, atravessa o anel).
- Primeiro dado: y≈215. Visível: anel, 8 cartões e topo dos gráficos. "Indicadores de Atenção" em y=964 a 1366: o que pede ação fica por último.
- Estados: carregando e erro colados no topo (y≈30 da área), erro sem botão; vazio com verde falso e gráfico de status em branco.
- Escuro: mesmo estouro; restante legível.

#### /slo
- Chama primeiro: 3 números de 36px. Correto.
- 1366: gráficos y=598, altura 1246; 1920: 208px livres de cada lado; 375: 2854px.
- Quebras: rótulos do eixo Y cortados em todas as larguras.
- Estados: erro com repetir OK; vazio mostra "100.000% Saudável" sem nenhuma requisição (fora de escopo: regra do dado); carregando só com 3 blocos, sem os gráficos.
- Escuro: "Saudável" 3,3:1, "Violado" 3,5:1.

#### /performance
- Chama primeiro: pontuação pessoal. Importa: bloco Produção, em y=889.
- 1366: LCP/INP com 340px de altura e conteúdo até ~153px (≈187px mortos cada). Buraco de ~326×154px na grade de Produção (5 itens em 3 colunas). 1920: margens 156/181. 375: 3384px; ícone de informação com 3px.
- Estados: carregando OK no bloco Produção; vazio OK (texto técnico); erro sem botão dentro do aviso.

#### /external-data
- Chama primeiro: cartões de contagem. OK.
- Margem 0/0 nas três larguras: conteúdo colado no menu e na borda. Sétimo cartão órfão (~935×76px livres a 1366 e ~1390 a 1920).
- 1366×768: tabela em y=451, 1ª linha y=499, linha de 77px: 3 registros visíveis. 375: tabela de 987px em janela de 323px.
- Estados: carregando OK; erro OK; vazio genérico.

#### /risk-rules
- Chama primeiro: chaves azuis redondas. Importa: nome e condição.
- 1366×768: 1ª regra y=323, 136px por regra, 3 visíveis. 1920: 5. 375: rolagem lateral 88px, 1ª regra y≈548.
- Estados: vazio OK com ação; erro OK com repetir; carregando spinner sem texto.
- Diálogos: Nova Regra 500×691 a 1366 (cabe, 38px de margem), campo cortado "Total de…"; a 375 rola com rodapé fixo. Exclusão sem nome da regra.
- Escuro: selos 3,3:1; regra inativa pior que no claro.

### Moldura, login e conta

#### Cabeçalho
- Altura: 97 px em 28 das 46 rotas a 1366; 109 a 157 px nas outras 18. No celular, 89 px em todas.
- Faixa vazia: 35 das 46 rotas não têm trilha e mesmo assim reservam 32 px (`Header.tsx:186` e `:191`).
- Título em 2 linhas: 8 rotas em 768, 1024, 1366 e 1920 (`/cache-monitoring`, `/delivery-metrics`, `/alert-configurations`, `/notification-history`, `/settings/maps`, `/reports/advanced`, `/analytics`, `/lalamove-operacoes`), com centenas de px livres ao lado. Subtítulo em 2 linhas em 8 rotas (`/contacts`, `/live-map`, `/sla`, `/evaluations`, `/webhooks` e outras 3).
- No celular o título passa por baixo do botão de tema em 21 rotas; em 17 delas encosta no próprio ícone. Pior caso: `/reports/advanced` termina em x=284, botão começa em x=181.
- 44 de 46 rotas repetem o título no corpo logo abaixo; em 28 o texto é outro (ex.: "Configurações" e "Configurações de Alertas").

#### Menu lateral
- Área de rolagem 554 px a 1366×768. Em `/settings` o ativo está em y=1104 e em `/settings/maps` em y=686: abaixo da dobra.
- Botão redondo de teclado (44×44 em x=17, y=643) cobre o avatar (40×40 em x=20, y=639). Recolhido, cobre 86% do botão da conta.
- Recolhido: contadores "9+" ok, sem divisória entre grupos.

#### Barra inferior e gavetas (celular)
- "Aprovações" quebra em "Aprovaçõe / s" (30 px em vez de 15), o que sobe o ícone 8 px em relação aos outros.
- Contador de 18 px em cima de ícone de 16 px: esconde o escudo e o sino.
- Duas gavetas com o mesmo menu (hambúrguer e "Mais"). Nenhuma tem conta/sair; o sair fica só no avatar.

#### FAB
- Fechado: pílula vermelha sem número a 768, 1024, 1366 e 1920.
- Aberto: 5 botões encostados na borda (x 1318–1366, sobra 0 px), sem nome.

#### Avisos e dicas
- Toast, FAB e dicas disputam o mesmo canto. Dica de boas-vindas (384×149) cobre o FAB inteiro; no celular cobre a barra inferior (y 660–796).

#### Popover do sino
- 1366: 380×464, 2 alertas inteiros. 375: encosta na borda esquerda (x=0) e sobra 37 px à direita.

| Rota | Salta aos olhos × o que importa | Área morta | Quebras | 1º dado útil (1366×768) | Estados vistos | Escuro |
|---|---|---|---|---|---|---|
| `/auth` | Painel escuro à esquerda (50% da tela) × formulário | Painel: ~180 px vazios abaixo dos 4 selos a 1366 | Link "Esqueceu a senha?" 15 px acima do rótulo | formulário em y≈314 | normal, carregando, erro | botão 3,3:1 |
| `/forgot-password` | Card central = tarefa | normal para vitrine | botão de teclado solto no canto | y≈290 | normal | botão 3,3:1 |
| `/reset-password` | Link inválido = tarefa | normal | sem voltar ao login; sem título principal | y≈356 | só link inválido | botão 3,3:1 |
| `/mfa-verify` | Ícone girando × código (ausente) | tela inteira | presa após falha | nunca | falha | igual |
| `/mfa-enroll` | Card = tarefa | normal | – | y≈306 | normal | botão 3,3:1 |
| `/unauthorized` | Escudo vermelho 80 px | normal | dois botões com o mesmo destino | y≈300 | normal | botão 3,3:1 |
| `/rota-inexistente` | Título "Dashboard" × "Página não encontrada" | 1920: 1088 px laterais | 375: cartões de 0 a 375 px | y≈225 | normal | ok |
| `/profile` | Faixa azul "Administrador" × dados da conta | 256 px dentro de "Suas Roles" a 1366 | – | card em y=197 | carregando, erro, vazio, extremo | selo 3,3:1 |
| `/preferences` | Ícone roxo 56 px × opções | 1366: 214 px laterais; 1920: 768 px laterais | 375: 4 abas só com ícone | y≈302 | carregando, erro, extremo | ok |
| `/settings` | Bolinhas azuis × limites | 1366: 214 px; 1920: 768 px laterais | 375: ícones 56→34 px e 48→26 px | card em y≈203 | carregando, erro, vazio, extremo | ok |

- Linhas/cards sem rolar a 1366×768: `/profile` 1 fileira (2 cards); `/preferences` 1 card; `/settings` 1 card inteiro e o 2º quase inteiro.
- `/profile` e `/settings` com erro ou vazio ficam iguais ao normal (caem nos valores padrão, sem aviso). Não virou achado: a causa pode ser o banco simulado.
- "Verificando autenticação" nas capturas de carregamento é a checagem de permissão, não o carregamento da tela.

### Segurança

#### /security
- 1366: destaca-se o anel do score (128px); o que importa (alertas e tentativas) vem depois. Vazio morto de 280px no card Score (338x620). 1º dado útil y~265. KPIs só em y~845 (0 sem rolar).
- 1920: mesmo vazio no card Score. 375: "Acesso Rápido" e "Atividade Recente" vão até x=369, os demais cards até 351.
- Erro: score vira "—" e a tela continua (bom). Vazio: "Nenhum" na atividade, sem quebra. Dark: legível.

#### /roles
- 1366: 1º usuário y~528; 3 linhas visíveis. Dois seletores do mesmo papel (cards em cima, Hierarquia ao lado).
- 1920: sem quebra. 375: botão 107px com texto maior que ele; "Administrador" termina em x=191 num card que acaba em 180.
- Erro: mensagem com "Tentar novamente", sem título nem card. Vazio: "Nenhum usuário com esta role". Dark: legível.

#### /permissions
- 1920: mesma caixa. 375: "Expandir"/"Recolher" com 44px cada, texto sobreposto; etiqueta "Selecionado" passa 25px do card.
- Erro: banner com nova tentativa. Vazio: 1 mensagem dentro dos 500px. Dark: legível.

#### /ip-whitelist
- 1366: 1ª linha y~550; 2 linhas (100px + 12). 1920: linhas largas, controles longe do texto.
- 375: 3 botões com texto fora da borda; linha vai a x=495 num card que acaba em 326. Coluna principal rola 139px de lado.
- Erro e vazio: corretos. Dark: legível.

#### /rate-limiting
- 1366: 1º IP y~836, 0 linhas sem rolar; gráfico (~300px) vem antes. Texto do eixo mede 16px. 1920: sem quebra.
- 375: "Bloquear IP" até x=425; abas até 494 ("Logs Recentes" cortada); lixeira até 368 em card que acaba em 326; 5º KPI órfão. Coluna rola 119px de lado.
- Busca sem resultado: card em branco. Erro/vazio inicial: ok. Dark: legível; eixo escuro.

#### /geo-blocking
- 1366: 1º país y=610, 1 fileira. Banner de aviso é o que decide e está correto. 1920: ok.
- 375: cards de país com 322px dentro de 277 (até x=371). Com nomes reais (Brasil, Argentina, Estados Unidos) ainda vão a 352.

#### /password-reset-approvals
- Erro: KPIs mostram 0/0/0 junto da mensagem de falha. Vazio: ok. Dark: legível.

### Sistema e integrações

#### /system-health
- 1366: salta o emoji de alerta (36px) e o "System Health" 30px; importa a lista do que está degradado. Conteúdo 24/24px de margem, fim em 2869. Primeiro dado útil: faixa de status, y~250. 4 + 2 cartões visíveis. Título "Edge Functions" quebra em 2 linhas ao lado do selo.
- 1920: contêiner de 1352, 156px livres de cada lado; fim em 2845.
- 375: título em 2 linhas, ícone de status encolhido, "Refresh" espremido em 83px com o texto na borda. Página de 5840.
- Estados: vazio visto (fim 1506); erro visto (cartões "DOWN"); "carregando" não verificado. Dark: legível; mesmos defeitos.
- Os cartões "Edge Functions", "Realtime", "Cache System" e "Job Queue" exibem o resultado um do outro (ordem trocada no hook): fora de escopo, mas é o defeito mais grave da tela.

#### /cache-monitoring
- 1366: saltam os 4 números de 30px com círculos de 48. As tabelas monitoradas, assunto da tela, começam em y=866 com UMA execução no histórico; o histórico traz até 20 (68px cada linha com erro), ou seja, a grade cai para ~2.000px (cálculo).
- 375: excesso horizontal de 181px; botão principal fora da tela.
- Vazio: "0% saudável" em vermelho com zero tabelas. Erro: 0/0/0/0 e "0% saudável" com a mensagem de erro abaixo da dobra.
- Dark: só a captura quebrada; NÃO VERIFICADO.

#### /job-queue
- 1366: saltam o título 30px e 6 KPIs; importa a tabela. Cartão "Filtros" gasta ~136px para uma fila de 5 botões. Primeira linha y=644, 1 linha visível (meta 8). Tabela com 1037px em área de 1012.
- 1920: contêiner 156/181; 7 linhas visíveis.
- 375: excesso de 64px; "Atualizar" cortado; subtítulo em 5 linhas; filtros sobrepostos; primeira linha y=1398.
- Vazio: "Nenhum job encontrado" e "Últimos 0 jobs com status FAILED". Erro: mensagem com "Tentar novamente", sem cabeçalho da página. Dark: OK.

#### /error-monitoring
- 1366: saltam os números vermelhos (inclusive "Críticos 0"). Página com 4px de margem (outras: 24). Primeiro erro y~390; 5 erros visíveis na lista de 600px, 19 existentes.
- 1920: mesma margem de 4px.
- 375: 4px de margem; "Atualizar" (81px) com texto saindo da borda; ~3,5 erros visíveis de 3488px de lista; botão "Excluir" cortado (área de 317, conteúdo de 373).
- Vazio: diz "funcionando sem erros" mesmo com busca/filtro ativo. Erro: faixa e botão de repetir, bom. Dark: OK.

#### /telemetria
- 1366: KPIs e "Tabelas Mais Problemáticas" bons; depois ~800px de "Deprecação de Contratos", outro assunto. Filtros y=2041, primeira linha y=2154, 0 linhas na dobra. Fim 3257.
- 1920: 217/216 de margem; mesmas alturas.
- 375: excesso de 43px ("90 dias" fora do cartão); primeira linha y=3482; cada registro é um cartão de 493px; página de 16.005.
- Vazio: bom texto. Erro: KPIs mostram 0 com a tabela em erro. Dark: balão do gráfico branco com texto quase branco.

#### /webhooks
- 1366: salta "Registrar na Lalamove" (azul); importa a lista. Segurança em y=228, configuração em y=489, filtros y=995, tabela y=1081, primeira linha y=1133. 0 linhas na dobra. Linha de 77px.
- 1920: idêntico (y=1133), 0 linhas.
- 375: primeira linha y=1907; página 11.774; extreme com excesso de 58px.
- Vazio: ícone 48 e "Nenhum webhook encontrado". Erro: página inteira, sem botão de repetir. Dark: OK.

#### /settings/uapi
- 1366: coluna de 848 à esquerda, 238px vazios à direita (24 à esquerda). 1920: 792px vazios. 375: 16/16, sem quebra. Erro: com botão de repetir. Dark: OK.

#### /settings/lalamove
- 1366/1920: mesma faixa vazia de 238/792px. Campos do token em y 775-815, botão "Atualizar" em y 743-787. Fim 1790.
- 375: ícone de olho por cima do texto de exemplo; fim 2604.
- Vazio: histórico vazio ainda mostra paginação. Dark: OK.

#### /lalamove-quota
- 1366: saltam KPIs coloridos e o gráfico de 280px; primeira linha de tabela y=954, 0 visíveis. Duas tabelas com rolagem própria (288 e 384px) dentro da página que também rola: cartão de estatísticas mostra ~4 linhas.
- 1920: 156/156; 2 linhas visíveis.
- 375: primeira linha y=1850; tabela 242px mais larga que o cartão (rola por dentro).
- Vazio: textos simples; gráfico de barras fica só com os eixos. Erro: "Erro ao carregar dados:" sem motivo, sem botão, KPIs "0". Dark: OK.

#### /lalamove-operacoes
- 1366/1920/375: cartões e ícone encostados na borda (0px). Título colado no cabeçalho. Fim 531 com os 4 painéis vazios (237px livres abaixo a 1366).
- Abas Favoritos/Bloqueados: gatilho 596-640 dentro de barra 592-632, sobra 8px.
- Só o vazio e o erro foram vistos: a lista com dados reais não foi verificada. Dark: OK.

### Conferência com as 10 heurísticas de Nielsen

| Heurística | Situação | Onde aparece |
|---|---|---|
| 1. Mostrar o que está acontecendo | Falha | leitura com erro vira zero ou "tudo certo"; "Atualizado Nunca" com dado na tela → E121, E126 |
| 2. Falar a língua do usuário | Falha | Saúde do Sistema em inglês; códigos como ON_GOING e CRITICAL → E105, E142 |
| 3. Dar saída e desfazer | Falha | desfazer que não desfaz; tela de duas etapas presa → E115, E116, E125 |
| 4. Ser consistente | Falha | mesma situação com 4 nomes; dois títulos por tela → E040, E058 |
| 5. Evitar o erro | Parcial | 15 ações destrutivas sem confirmação nem desfazer que funcione → E117 a E119 |
| 6. Reconhecer em vez de lembrar | Parcial | botões só com ícone; ações que só aparecem ao passar o mouse → E081, E136 |
| 7. Ser rápido para quem usa muito | Parcial | há atalhos, mas filtro e página se perdem ao recarregar → E132 |
| 8. Mostrar só o necessário | Falha | totais e explicações antes da lista → E074, E075, E078, E079 |
| 9. Ajudar a sair do erro | Parcial | mensagem técnica crua; 5 telas sem "Tentar novamente" → E122, E146 |
| 10. Dar ajuda | Parcial | duas janelas de atalhos, uma delas com o atalho errado → E006 |

---

## 7. COBERTURA

"Etapas" lista as que citam o arquivo ou a tela. "Nenhuma própria" quer dizer: auditado, sem defeito exclusivo; recebe as etapas gerais (fonte, cor, espaço, cabeçalho).

### 7.1 Telas (52 de 52 auditadas)

| Tela | Arquivo | Tipo | 375 · 1366 · 1920 | Etapas |
|---|---|---|---|---|
| `/auth` | `src/pages/AuthPage.tsx` | Vitrine | vista nas três | E002, E006, E113, E144 |
| `/forgot-password` | `src/pages/ForgotPasswordPage.tsx` | Vitrine | vista nas três | E144 |
| `/reset-password` | `src/pages/ResetPasswordPage.tsx` | Vitrine | vista nas três | E136, E148 |
| `/mfa-verify` | `src/pages/MFAVerifyPage.tsx` | Vitrine | vista nas três | E125 |
| `/mfa-enroll` | `src/pages/MFAEnrollPage.tsx` | Vitrine | vista nas três | nenhuma própria |
| `/unauthorized` | `src/pages/UnauthorizedPage.tsx` | Vitrine | vista nas três | nenhuma própria |
| `/` | `src/pages/DashboardRedesigned.tsx` | Painel operacional | vista nas três | E002, E003, E008, E018, E020, E021, E030, E031, E040, E052, E053, E073, E074, E115, E121, E131, E138, E143, E145 |
| `/security` | `src/pages/SecurityDashboardPage.tsx` | Painel operacional | vista nas três | E034, E052, E061, E102, E122, E141, E145 |
| `/roles` | `src/pages/RolesPage.tsx` | Configuração | vista nas três | E026, E032, E127, E128, E132, E133, E137, E138, E141, E142, E145 |
| `/permissions` | `src/pages/PermissionsPage.tsx` | Configuração | vista nas três | E002, E033, E034, E046, E051, E058, E059, E071, E103, E132, E137, E138, E142, E145 |
| `/ip-whitelist` | `src/pages/IPWhitelistPage.tsx` | Lista/tabela | vista nas três | E002, E026, E027, E032, E033, E051, E059, E128, E137, E141, E142, E146 |
| `/rate-limiting` | `src/pages/RateLimitDashboardPage.tsx` | Lista/tabela | vista nas três | E002, E026, E027, E032, E033, E055, E119, E124, E128, E133, E137, E142 |
| `/geo-blocking` | `src/pages/GeoBlockingPage.tsx` | Lista/tabela | vista nas três | E032, E033, E051, E058, E064, E104, E121, E133, E137, E142 |
| `/password-reset-approvals` | `src/pages/PasswordResetApprovalsPage.tsx` | Lista/tabela | vista nas três | E032, E033, E034, E051, E064, E101, E121, E132, E137, E138, E142 |
| `/system-health` | `src/pages/SystemHealthPage.tsx` | Painel operacional | vista nas três | E026, E034, E051, E064, E105 |
| `/cache-monitoring` | `src/pages/CacheMonitoringPage.tsx` | Painel operacional | vista nas três | E002, E026, E051, E053, E062, E106, E140 |
| `/performance` | `src/pages/PerformanceDashboardPage.tsx` | Painel operacional | vista nas três | E053, E096 |
| `/slo` | `src/pages/SLODashboardPage.tsx` | Painel analítico | vista nas três | E053, E065, E070, E095 |
| `/job-queue` | `src/pages/JobQueuePage.tsx` | Lista/tabela | vista nas três | E026, E029, E051, E054, E060, E064, E110, E127, E133, E145 |
| `/error-monitoring` | `src/pages/ErrorMonitoringPage.tsx` | Lista/tabela | vista nas três | E011, E016, E026, E109, E124, E132, E136, E140, E148 |
| `/telemetria` | `src/pages/AdminTelemetriaPage.tsx` | Painel operacional | vista nas três | E026, E039, E041, E067, E070, E107, E132, E140 |
| `/orders` | `src/pages/OrdersPage.tsx` | Lista/tabela | vista nas três | E001, E002, E019, E022, E023, E032, E037, E040, E042, E047, E051, E059, E060, E061, E066, E068, E071, E075, E076, E077, E122, E124, E126, E127, E134, E137, E141, E142 |
| `/contacts` | `src/pages/ContactsPage.tsx` | Lista/tabela | vista nas três | E032, E047, E075, E086, E124, E142, E144 |
| `/drivers` | `src/pages/DriversPage.tsx` | Lista/tabela | vista nas três | E002, E012, E024, E033, E042, E047, E051, E058, E060, E062, E071, E079, E080, E118, E124, E126, E134, E136, E141, E142 |
| `/approvals` | `src/pages/ApprovalsPage.tsx` | Lista/tabela | vista nas três | E021, E045, E051, E053, E066, E068, E078, E122, E126, E141, E142 |
| `/incidents` | `src/pages/IncidentsPage.tsx` | Lista/tabela | vista nas três | E021, E033, E051, E059, E060, E066, E068, E084, E117, E124, E126, E127, E132, E133, E134, E136, E137, E141, E142 |
| `/metrics` | `src/pages/MetricsPage.tsx` | Painel analítico | vista nas três | E034, E038, E041, E052, E087, E126, E127, E143, E145 |
| `/delivery-metrics` | `src/pages/DeliveryMetricsPage.tsx` | Painel analítico | vista nas três | E034, E038, E040, E041, E054, E055, E088, E143, E145 |
| `/alerts` | `src/pages/AlertsPage.tsx` | Lista/tabela | vista nas três | E002, E012, E081, E082, E115, E122, E126, E134, E142 |
| `/alert-configurations` | `src/pages/AlertConfigurationsPage.tsx` | Configuração | vista nas três | E002, E011, E025, E026, E059, E097, E140 |
| `/notification-history` | `src/pages/NotificationHistoryPage.tsx` | Lista/tabela | vista nas três | E011, E054, E098, E122, E124 |
| `/live-map` | `src/pages/LiveMapPage.tsx` | Painel operacional | vista nas três | E013, E014, E015, E017, E035, E041, E051, E072, E083, E123, E132 |
| `/heatmap` | `src/pages/HeatmapPage.tsx` | Painel analítico | vista nas três | E010, E039, E043, E045, E051, E071, E127 |
| `/sla` | `src/pages/SLADashboardPage.tsx` | Painel analítico | vista nas três | E034, E040, E041, E053, E071, E089, E122, E127, E144, E145 |
| `/risk-rules` | `src/pages/RiskRulesPage.tsx` | Configuração | vista nas três | E002, E028, E093, E120 |
| `/evaluations` | `src/pages/EvaluationsPage.tsx` | Lista/tabela | vista nas três | E033, E039, E051, E052, E054, E061, E064, E066, E071, E085, E132, E133, E136, E142, E143 |
| `/webhooks` | `src/pages/WebhooksPage.tsx` | Lista/tabela | vista nas três | E026, E064, E066, E067, E071, E108, E120, E122, E124, E127, E129, E132, E136, E141, E142 |
| `/settings/uapi` | `src/pages/UAPISettingsPage.tsx` | Configuração | vista nas três | E070, E130, E140 |
| `/settings/lalamove` | `src/pages/LalamoveSettingsPage.tsx` | Configuração | vista nas três | E066, E070, E072, E130, E140, E141 |
| `/settings/maps` | `src/pages/MapsSettingsPage.tsx` | Configuração | vista nas três | E002, E039, E100, E119, E121, E130, E143 |
| `/settings/messaging` | `src/pages/MessagingSettingsPage.tsx` | Configuração | vista nas três | E002, E026, E099, E119, E121, E130, E143 |
| `/reports` | `src/pages/ReportsPage.tsx` | Painel analítico | vista nas três | E002, E017, E026, E058, E062, E071, E090, E124, E141 |
| `/reports/advanced` | `src/pages/AdvancedReportsPage.tsx` | Painel analítico | vista nas três | E017, E041, E091, E119, E127, E130, E143, E146 |
| `/settings` | `src/pages/SettingsPage.tsx` | Configuração | vista nas três | E002, E017, E034, E058, E059, E070, E112, E121, E130, E140 |
| `/profile` | `src/pages/ProfilePage.tsx` | Detalhe | vista nas três | E034, E063, E070, E120, E130 |
| `/preferences` | `src/pages/UserPreferencesPage.tsx` | Configuração | vista nas três | E045, E050, E068, E070, E119, E130, E136, E139 |
| `/analytics` | `src/pages/AnalyticsDashboardPage.tsx` | Painel analítico | vista nas três | E055, E071, E092, E121 |
| `/external-data` | `src/pages/ExternalDataPage.tsx` | Lista/tabela | vista nas três | E011, E066, E094, E124, E132, E136, E138, E143, E148 |
| `/map-tools` | `src/pages/MapToolsPage.tsx` | Formulário/ferramenta | vista nas três | E070, E114 |
| `/lalamove-quota` | `src/pages/LalamoveQuotaPage.tsx` | Painel operacional | vista nas três | E039, E055, E065, E111, E140 |
| `/lalamove-operacoes` | `src/pages/LalamoveOperationsPage.tsx` | Lista/tabela | vista nas três | E002, E011, E142 |
| `*` | `src/pages/NotFound.tsx` | Mensagem | vista nas três | E011 |

Rotas que só redirecionam (4) não têm tela.

### 7.2 Componentes compartilhados (260 de 260 auditados)

Todos passaram pela leitura de código. Renderizados: os que aparecem nas telas acima. Os do mapa e os de janelas não abertas estão na seção 9.

| Componente | Linhas | Usado por | Etapas |
|---|---|---|---|
| `CommandPaletteEnhanced.tsx` | 212 | 1 | E002, E038, E046, E135 |
| `ErrorBoundary.tsx` | 390 | 2 | E046 |
| `RouteLoadingGuard.tsx` | 131 | 1 | E017, E131 |
| `admin/telemetry/ContractVersionMonthlyTrend.tsx` | 93 | 1 | nenhuma própria |
| `admin/telemetry/ContractVersionUsagePanel.tsx` | 280 | 1 | E026, E039, E107 |
| `admin/telemetry/TelemetryCharts.tsx` | 194 | 1 | E041, E055, E107 |
| `alerts/AlertsAdvanced.tsx` | 9 | 1 | nenhuma própria |
| `alerts/AlertsDetailDialog.tsx` | 142 | 1 | E061, E081, E142 |
| `alerts/AlertsHeader.tsx` | 81 | 1 | E051, E058, E061, E062 |
| `alerts/AlertsStatsCards.tsx` | 145 | 1 | E065, E081, E138 |
| `alerts/PredictiveAlerts.tsx` | 211 | 1 | E045, E061, E062, E074, E138 |
| `alerts/alertsAdvanced/AlertGroupHeader.tsx` | 66 | 1 | E046, E082 |
| `alerts/alertsAdvanced/AlertListItem.tsx` | 221 | 1 | E081, E138 |
| `alerts/alertsAdvanced/AlertsToolbar.tsx` | 160 | 1 | E081 |
| `alerts/alertsAdvanced/BulkActionsBar.tsx` | 78 | 1 | E012 |
| `approvals/SwipeableApprovalCard.tsx` | 425 | 1 | E068, E078 |
| `approvals/UrgencyIndicator.tsx` | 302 | 2 | E045, E078 |
| `approvals/WaitingTimeCounter.tsx` | 48 | 1 | E078 |
| `auth/DeviceDetector.tsx` | 8 | 1 | nenhuma própria |
| `auth/MFAEnroll.tsx` | 215 | 2 | E062 |
| `auth/MFASettings.tsx` | 191 | 1 | E120 |
| `auth/MFAVerify.tsx` | 126 | 1 | E062, E125, E137 |
| `auth/PasskeyLoginButton.tsx` | 81 | 1 | nenhuma própria |
| `auth/PasskeySettings.tsx` | 346 | 1 | E120 |
| `auth/PasswordStrengthIndicator.tsx` | 167 | 1 | nenhuma própria |
| `auth/PermissionGate.tsx` | 40 | 4 | nenhuma própria |
| `auth/ProtectedRoute.tsx` | 178 | 1 | E017 |
| `contacts/ImportContactsDialog.tsx` | 431 | 1 | nenhuma própria |
| `dashboard/AIRouteChatbot.tsx` | 264 | 1 | E035 |
| `dashboard/AlertActionCard.tsx` | 135 | 1 | E046, E074 |
| `dashboard/AlertsPanel.tsx` | 212 | 1 | E003, E031, E121 |
| `dashboard/ApprovalQueue.tsx` | 238 | 1 | E003, E031, E121 |
| `dashboard/BatchActionsToolbar.tsx` | 319 | 1 | E012, E021, E144 |
| `dashboard/CardBoundary.tsx` | 58 | 1 | nenhuma própria |
| `dashboard/DashboardHeroSection.tsx` | 206 | 1 | E020, E053, E065, E121, E131, E138, E143, E145 |
| `dashboard/DashboardQuickActions.tsx` | 161 | 2 | E058, E074, E131 |
| `dashboard/DashboardSkeleton.tsx` | 37 | 1 | nenhuma própria |
| `dashboard/LiveMapPlaceholder.tsx` | 58 | 1 | E003, E018 |
| `dashboard/MetricCard.tsx` | 221 | 1 | E020, E053, E065, E138 |
| `dashboard/OrdersTable.tsx` | 121 | 1 | E003, E021, E052, E073 |
| `dashboard/RiskScoreGauge.tsx` | 77 | 5 | nenhuma própria |
| `dashboard/UAPIStatusCards.tsx` | 80 | 1 | E138 |
| `dashboard/batchWhatsApp.ts` | 42 | 1 | nenhuma própria |
| `dashboard/ordersTable/OrderCard.tsx` | 152 | 1 | E073, E138 |
| `dashboard/ordersTable/OrderPreviewCard.tsx` | 107 | 1 | nenhuma própria |
| `dashboard/ordersTable/OrdersTableDesktop.tsx` | 265 | 1 | E030, E054, E067, E072, E073, E137 |
| `dashboard/ordersTable/config.ts` | 90 | 4 | E040, E064, E072 |
| `drivers/AdvancedFilters.tsx` | 286 | 3 | E060, E079, E137 |
| `drivers/BulkActions.tsx` | 333 | 2 | E002, E012, E059, E062, E136, E144 |
| `drivers/DriverProfileModal.tsx` | 161 | 1 | E015, E024, E080 |
| `drivers/DriverProfileTabs.tsx` | 343 | 1 | E064, E080, E143 |
| `health/CronJobsHealthPanel.tsx` | 207 | 1 | E105 |
| `import/ImportWizard.tsx` | 70 | 3 | nenhuma própria |
| `import/MapeamentoColuna.tsx` | 51 | 2 | nenhuma própria |
| `import/csvImportUtil.ts` | 67 | 2 | nenhuma própria |
| `lalamove/UapiCouponsPanel.tsx` | 147 | 1 | nenhuma própria |
| `lalamove/UapiFleetPanel.tsx` | 160 | 1 | E119 |
| `lalamove/UapiImportHistoricoCard.tsx` | 151 | 1 | nenhuma própria |
| `lalamove/UapiOrderHistoryPanel.tsx` | 148 | 1 | nenhuma própria |
| `lalamove/UapiSessionRequired.tsx` | 46 | 4 | nenhuma própria |
| `lalamove/UapiSnapshotBadge.tsx` | 44 | 6 | nenhuma própria |
| `lalamove/UapiStatementPanel.tsx` | 156 | 1 | E066, E067, E143 |
| `lalamove/UapiTokenPairForm.tsx` | 132 | 2 | nenhuma própria |
| `lalamove/UapiWriteQueueNotice.tsx` | 51 | 2 | nenhuma própria |
| `layout/AppLayout.tsx` | 398 | 1 | E006, E007, E008, E010, E017, E058, E131, E150 |
| `layout/Header.tsx` | 196 | 1 | E004, E005, E017, E043, E058, E100 |
| `layout/HeaderActionsProvider.tsx` | 63 | 1 | nenhuma própria |
| `layout/HeaderNotifications.tsx` | 206 | 1 | E016, E115, E142 |
| `layout/HeaderSearch.tsx` | 41 | 1 | E135, E144 |
| `layout/HeaderUser.tsx` | 74 | 1 | E004 |
| `layout/IndicadorItemAtivo.tsx` | 25 | 3 | nenhuma própria |
| `layout/MobileBottomNav.tsx` | 321 | 1 | E009, E012, E043, E131, E135, E140 |
| `layout/MobileSidebar.tsx` | 239 | 1 | E047, E113, E130 |
| `layout/PageHeader.tsx` | 49 | 7 | E058 |
| `layout/RouteProgressBar.tsx` | 35 | 1 | E043 |
| `layout/RouteSkeleton.tsx` | 120 | 1 | nenhuma própria |
| `layout/Sidebar.tsx` | 430 | 1 | E006, E015, E113, E130, E131, E140 |
| `layout/header-actions-contexto.ts` | 54 | 3 | nenhuma própria |
| `layout/header/header-utils.ts` | 48 | 2 | nenhuma própria |
| `layout/more-menu-items.ts` | 47 | 1 | nenhuma própria |
| `layout/preferencias-menu.ts` | 76 | 2 | nenhuma própria |
| `layout/route-progresso.ts` | 62 | 1 | nenhuma própria |
| `layout/route-skeleton-tipos.ts` | 25 | 1 | nenhuma própria |
| `layout/saida-protegida-contexto.ts` | 18 | 5 | E100 |
| `layout/saida-protegida.tsx` | 80 | 1 | E100 |
| `layout/sidebar-config.ts` | 136 | 5 | E140 |
| `layout/voltar-bloqueado-contexto.ts` | 38 | 5 | nenhuma própria |
| `layout/voltar-bloqueado.tsx` | 28 | 1 | nenhuma própria |
| `map/GeoHeatmap.tsx` | 404 | 2 | E010 |
| `map/Google3DCanvas.tsx` | 164 | 1 | E018 |
| `map/GoogleMapsCanvas.tsx` | 366 | 1 | E018, E040, E049 |
| `map/LiveMap.tsx` | 229 | 2 | E014, E018, E043, E123 |
| `map/MapHUD.tsx` | 413 | 1 | E015, E048, E053, E057, E061, E083 |
| `map/MapHistoryPanel.tsx` | 323 | 1 | E015, E057, E061, E083, E136, E143 |
| `map/MapLegend.tsx` | 84 | 1 | E014, E057, E083 |
| `map/MapProviderSelector.tsx` | 149 | 1 | nenhuma própria |
| `map/MapSearchPanel.tsx` | 135 | 1 | E014, E047, E056, E057, E083 |
| `map/MapSettingsPanel.tsx` | 355 | 1 | E002, E015, E057, E136 |
| `map/OrderTrackingMap.tsx` | 305 | 1 | E041 |
| `map/StaticMapImage.tsx` | 69 | 2 | nenhuma própria |
| `map/googleLayers.ts` | 79 | 3 | nenhuma própria |
| `map/heatmapTipos.ts` | 26 | 2 | nenhuma própria |
| `map/hooks/mapLayerHelpers.ts` | 86 | 2 | nenhuma própria |
| `map/hooks/useClusterMarkers.ts` | 161 | 1 | nenhuma própria |
| `map/hooks/useGoogleMapsLoader.ts` | 122 | 5 | nenhuma própria |
| `map/hooks/useMapAlerts.ts` | 97 | 1 | nenhuma própria |
| `map/hooks/useMapMarkers.ts` | 423 | 4 | nenhuma própria |
| `map/hooks/useMapboxToken.ts` | 60 | 4 | E123 |
| `map/hooks/useTrackingData.ts` | 164 | 13 | nenhuma própria |
| `map/hooks/useTrackingTrails.ts` | 75 | 1 | nenhuma própria |
| `map/liveMap/LiveMapControlBar.tsx` | 126 | 1 | E044, E083 |
| `map/liveMap/LiveMapGoogleLayer.tsx` | 51 | 1 | E147 |
| `map/liveMap/LiveMapLoadingOverlay.tsx` | 21 | 1 | E057, E083 |
| `map/liveMap/LiveMapMetricsHud.tsx` | 71 | 1 | E014, E048, E057, E083 |
| `map/liveMap/LiveMapOverlays.tsx` | 68 | 1 | E014 |
| `map/liveMap/LiveMapRasterWarning.tsx` | 34 | 1 | E014 |
| `map/liveMap/LiveMapTokenError.tsx` | 18 | 1 | E123 |
| `map/liveMap/useLiveMapHandlers.ts` | 57 | 1 | nenhuma própria |
| `map/liveMap/useLiveMapState.ts` | 83 | 5 | nenhuma própria |
| `map/liveMap/useLiveMapView.ts` | 115 | 1 | E123 |
| `map/liveMap/useMapLayers.ts` | 199 | 1 | nenhuma própria |
| `map/liveMap/useMapSelection.ts` | 243 | 1 | E048, E049 |
| `map/mapHudAlertaCritico.ts` | 42 | 1 | nenhuma própria |
| `map/mapLayers.ts` | 346 | 3 | nenhuma própria |
| `map/markerFactories.ts` | 481 | 3 | E048, E049, E072 |
| `map/types.ts` | 19 | 10 | E041, E072 |
| `notifications/NotificationPreferences.tsx` | 296 | 2 | E056, E137 |
| `notifications/PushNotificationSettings.tsx` | 117 | 1 | nenhuma própria |
| `notifications/SoundSettingsPanel.tsx` | 429 | 1 | nenhuma própria |
| `notifications/notificationTypes.ts` | 42 | 2 | nenhuma própria |
| `notifications/quietHours.ts` | 36 | 3 | nenhuma própria |
| `notifications/typePreferences.ts` | 33 | 3 | nenhuma própria |
| `orders/AddressAutocomplete.tsx` | 458 | 2 | E057, E076 |
| `orders/CepQuickFill.tsx` | 124 | 2 | E063 |
| `orders/ContactPicker.tsx` | 125 | 2 | E056 |
| `orders/DialogSkeleton.tsx` | 22 | 3 | nenhuma própria |
| `orders/FetchOrderDialog.tsx` | 105 | 1 | E056 |
| `orders/ImportCSVDialog.tsx` | 467 | 1 | E142 |
| `orders/NewOrderDialog.tsx` | 160 | 1 | E023, E076 |
| `orders/OrderDetailModal.tsx` | 63 | 1 | E022, E077 |
| `orders/OrderGeoEvents.tsx` | 206 | 1 | E038 |
| `orders/StatusTimeline.tsx` | 185 | 1 | E048 |
| `orders/csvImport.ts` | 111 | 1 | E142 |
| `orders/newOrder/CargoSection.tsx` | 86 | 1 | nenhuma própria |
| `orders/newOrder/ConfirmacaoNoMapa.tsx` | 101 | 2 | nenhuma própria |
| `orders/newOrder/GuardianSection.tsx` | 149 | 1 | E002, E056 |
| `orders/newOrder/NewOrderFormView.tsx` | 168 | 1 | E023, E059, E076, E141 |
| `orders/newOrder/QuotedStep.tsx` | 133 | 1 | E023, E059, E076 |
| `orders/newOrder/RecipientSection.tsx` | 120 | 1 | E063, E076 |
| `orders/newOrder/RouteVehicleSection.tsx` | 66 | 1 | E076 |
| `orders/newOrder/ScheduleSection.tsx` | 37 | 1 | nenhuma própria |
| `orders/newOrder/SenderSection.tsx` | 140 | 1 | E076 |
| `orders/newOrder/SpecialRequestsSection.tsx` | 58 | 1 | nenhuma própria |
| `orders/newOrder/constantes.ts` | 96 | 6 | nenhuma própria |
| `orders/newOrder/passos.ts` | 73 | 1 | E141 |
| `orders/newOrder/tipos.ts` | 73 | 11 | nenhuma própria |
| `orders/newOrder/useNewOrderController.ts` | 36 | 3 | nenhuma própria |
| `orders/newOrder/useNewOrderForm.ts` | 243 | 5 | nenhuma própria |
| `orders/newOrder/useOrderSubmission.ts` | 405 | 1 | E076 |
| `orders/orderDetail/CancelOrderBox.tsx` | 86 | 1 | E056 |
| `orders/orderDetail/ChangeDriverBox.tsx` | 121 | 1 | nenhuma própria |
| `orders/orderDetail/CommunicationSection.tsx` | 162 | 1 | E037 |
| `orders/orderDetail/DeliveryCodesSection.tsx` | 123 | 1 | nenhuma própria |
| `orders/orderDetail/DeliveryProofsSection.tsx` | 89 | 1 | nenhuma própria |
| `orders/orderDetail/DriverSection.tsx` | 111 | 1 | E077 |
| `orders/orderDetail/EditOrderBox.tsx` | 113 | 1 | E137 |
| `orders/orderDetail/FleetActionsBox.tsx` | 73 | 1 | nenhuma própria |
| `orders/orderDetail/GuardianIntelligenceSection.tsx` | 122 | 1 | nenhuma própria |
| `orders/orderDetail/ManualMessageComposer.tsx` | 138 | 1 | E037 |
| `orders/orderDetail/OrderActions.tsx` | 64 | 1 | E077 |
| `orders/orderDetail/OrderAiAnalysisBox.tsx` | 101 | 1 | E141 |
| `orders/orderDetail/OrderDetailHeader.tsx` | 62 | 1 | E022, E032, E077 |
| `orders/orderDetail/OrderFactsCard.tsx` | 60 | 1 | E077 |
| `orders/orderDetail/OrderSummarySection.tsx` | 51 | 1 | E003 |
| `orders/orderDetail/PriorityFeeBox.tsx` | 85 | 1 | E056 |
| `orders/orderDetail/RouteSection.tsx` | 58 | 1 | E003, E077 |
| `orders/orderDetail/TrackingSection.tsx` | 23 | 1 | nenhuma própria |
| `orders/orderDetail/aguardandoOperador.ts` | 20 | 1 | nenhuma própria |
| `orders/orderDetail/constantes.ts` | 52 | 1 | E040, E072 |
| `orders/orderDetail/mascararTelefone.ts` | 7 | 1 | nenhuma própria |
| `orders/orderDetail/tipos.ts` | 46 | 13 | nenhuma própria |
| `orders/orderDetail/useDriverEvaluation.ts` | 99 | 1 | nenhuma própria |
| `orders/orderDetail/useOrderActionsController.ts` | 352 | 6 | E001 |
| `orders/orderDetail/useOrderDetailData.ts` | 84 | 1 | E001 |
| `performance/WebVitalsProducao.tsx` | 185 | 1 | E096 |
| `pwa/OfflineIndicator.tsx` | 209 | 1 | E039, E043, E147 |
| `ui/accessible-card.tsx` | 190 | 1 | nenhuma própria |
| `ui/accordion.tsx` | 56 | 1 | nenhuma própria |
| `ui/activity-timeline.tsx` | 134 | 1 | nenhuma própria |
| `ui/alert-dialog.tsx` | 135 | 18 | nenhuma própria |
| `ui/alert.tsx` | 45 | 1 | nenhuma própria |
| `ui/avatar.tsx` | 38 | 1 | nenhuma própria |
| `ui/back-button.tsx` | 134 | 2 | E100, E131 |
| `ui/badge.tsx` | 89 | 127 | E035, E042, E047, E139 |
| `ui/breadcrumb-config.ts` | 124 | 1 | nenhuma própria |
| `ui/button.tsx` | 91 | 177 | E035, E042, E046, E047, E059, E060, E061, E147 |
| `ui/card.tsx` | 132 | 125 | E019, E042, E046, E052, E068 |
| `ui/checkbox.tsx` | 26 | 9 | E002, E063 |
| `ui/collapsible.tsx` | 9 | 7 | nenhuma própria |
| `ui/command.tsx` | 140 | 2 | E056, E057, E135 |
| `ui/confirmar-descarte.tsx` | 47 | 7 | E141 |
| `ui/contextual-hints.tsx` | 444 | 2 | E002, E008 |
| `ui/data-error-banner.tsx` | 38 | 14 | nenhuma própria |
| `ui/data-refresh-indicator.tsx` | 123 | 6 | E126 |
| `ui/dataRefreshIndicator/CompactVariant.tsx` | 100 | 1 | nenhuma própria |
| `ui/dataRefreshIndicator/FloatingVariant.tsx` | 151 | 1 | nenhuma própria |
| `ui/dataRefreshIndicator/FullVariant.tsx` | 213 | 1 | nenhuma própria |
| `ui/dataRefreshIndicator/InlineVariant.tsx` | 67 | 1 | nenhuma própria |
| `ui/dataRefreshIndicator/LiveIndicator.tsx` | 49 | 1 | E045 |
| `ui/dataRefreshIndicator/MinimalVariant.tsx` | 54 | 1 | nenhuma própria |
| `ui/dataRefreshIndicator/SyncStatusBadge.tsx` | 38 | 1 | nenhuma própria |
| `ui/dataRefreshIndicator/types.ts` | 24 | 1 | nenhuma própria |
| `ui/dialog.tsx` | 113 | 31 | E023, E024, E032, E133, E139 |
| `ui/drawer.tsx` | 87 | 1 | E046 |
| `ui/dropdown-menu.tsx` | 195 | 12 | E057 |
| `ui/empty-state.tsx` | 50 | 6 | nenhuma própria |
| `ui/floating-action-button.tsx` | 393 | 1 | E007, E035, E043 |
| `ui/form-field.tsx` | 79 | 3 | E137 |
| `ui/highlight-match.tsx` | 126 | 3 | nenhuma própria |
| `ui/hover-preview.tsx` | 244 | 1 | nenhuma própria |
| `ui/icon-button.tsx` | 49 | 4 | E092, E136 |
| `ui/input.tsx` | 22 | 53 | E036, E063 |
| `ui/keyboard-shortcuts-help.tsx` | 241 | 1 | E006 |
| `ui/keyboard-shortcuts-modal.tsx` | 86 | 1 | E006 |
| `ui/label.tsx` | 17 | 48 | nenhuma própria |
| `ui/language-selector.tsx` | 95 | 1 | nenhuma própria |
| `ui/micro-interactions.tsx` | 470 | 3 | nenhuma própria |
| `ui/motion-variants.ts` | 150 | 1 | nenhuma própria |
| `ui/motion.tsx` | 383 | 2 | E042 |
| `ui/page-loader.tsx` | 53 | 1 | nenhuma própria |
| `ui/popover.tsx` | 35 | 3 | nenhuma própria |
| `ui/prediction-card.tsx` | 179 | 1 | E046, E074 |
| `ui/progress.tsx` | 23 | 13 | nenhuma própria |
| `ui/pull-to-refresh.tsx` | 180 | 7 | nenhuma própria |
| `ui/query-state.tsx` | 63 | 30 | nenhuma própria |
| `ui/radio-group.tsx` | 36 | 1 | E063 |
| `ui/scroll-area.tsx` | 38 | 10 | E016 |
| `ui/search-help-tooltip.tsx` | 143 | 8 | E033 |
| `ui/select.tsx` | 156 | 42 | E036, E063, E139 |
| `ui/separator.tsx` | 20 | 8 | nenhuma própria |
| `ui/sheet.tsx` | 107 | 2 | E032, E139 |
| `ui/skeleton.tsx` | 11 | 35 | E127 |
| `ui/slider.tsx` | 31 | 7 | nenhuma própria |
| `ui/smart-breadcrumbs.tsx` | 417 | 1 | E005, E131, E140 |
| `ui/sonner.tsx` | 27 | 1 | E008, E069 |
| `ui/sparkline.tsx` | 363 | 2 | E020 |
| `ui/stepper.tsx` | 59 | 2 | nenhuma própria |
| `ui/swipeable-list.tsx` | 174 | 4 | E035 |
| `ui/switch.tsx` | 27 | 21 | E002, E036 |
| `ui/table.tsx` | 73 | 18 | E067, E084, E094 |
| `ui/tabs.tsx` | 53 | 11 | E002 |
| `ui/textarea.tsx` | 21 | 15 | E036, E056, E063 |
| `ui/timeline-item.tsx` | 403 | 1 | E039, E045, E074, E147 |
| `ui/toggle-group.tsx` | 49 | 1 | nenhuma própria |
| `ui/toggle.tsx` | 37 | 1 | E036, E047 |
| `ui/tooltip.tsx` | 28 | 14 | nenhuma própria |
| `ui/truncate-text.tsx` | 25 | 5 | nenhuma própria |
| `ui/undo-toast.tsx` | 363 | 2 | nenhuma própria |
| `webhooks/WebhookConfigPanel.tsx` | 217 | 1 | nenhuma própria |
| `webhooks/WebhookSecurityPanel.tsx` | 211 | 1 | E065, E108 |

---

## 8. FORA DE ESCOPO

Problemas encontrados que não são de design. Não viraram etapa. Em ordem de importância.

1. **Dado pessoal fixo no código de um repositório público:** `src/pages/ProfilePage.tsx:43-44` traz identificador e e-mail reais como valor reserva.
2. **Saúde do Sistema mostra o resultado trocado:** `src/hooks/useSystemHealthExpanded.ts:29-35` lê os resultados em uma ordem e executa em outra; Edge Functions, Realtime, Cache e Fila exibem o resultado uns dos outros.
3. **"Pontualidade" do motorista não é medida:** é calculada a partir do score de risco (`src/components/drivers/DriverProfileTabs.tsx:224`).
4. **Contadores de Alertas param em 20:** a consulta traz no máximo 20 registros (`src/services/alerts.ts:31`).
5. **"Arquivar" em lote faz o mesmo que "Dispensar"** (`src/pages/AlertsPage.tsx:178`).
6. **Previsão do painel usa fórmula fixa:** com 0 pedidos mostra "~5 pedidos" (`src/pages/dashboard/useDashboardDerived.ts:74-83`).
7. **Variação de 100% fabricada** quando o período anterior é zero (`src/hooks/useAnalyticsData.ts:29`, `src/hooks/advancedReports/fetchPerformance.ts:72`).
8. **SLO sem nenhuma requisição aparece como 100% saudável.**
9. **Importação de IPs descarta a faixa lida do arquivo** (`src/pages/ip-whitelist/ImportIPsDialog.tsx:146`).
10. **Rate Limiting não valida o formato do IP digitado** (`src/pages/ratelimit/RateLimitDialogs.tsx:99`).
11. **Webhooks:** trocar o filtro não volta para a primeira página (`src/pages/WebhooksPage.tsx:52`) e não há filtro "Com erro".
12. **Fila de Jobs não conhece a situação CANCELLED**, aceita pelo banco (`src/pages/JobQueuePage.tsx:114-125`).
13. **Selo "online" de Motoristas é fixo** (`src/components/dashboard/DashboardHeroSection.tsx:199`).
14. **"Token expirado" aparece em qualquer falha da UAPI** (`src/pages/LalamoveSettingsPage.tsx:136`).
15. **O botão "Contatar administrador" abre um endereço que não recebe mensagem** (`src/pages/UnauthorizedPage.tsx:81`).
16. **Saúde do Sistema diz que atualiza a cada 30 segundos; o código usa 60** (`src/hooks/useSystemHealthExpanded.ts:22`).
17. **Listas de IP e de países não são aplicadas no acesso**, segundo os textos das próprias telas (`src/pages/IPWhitelistPage.tsx:178`, `src/pages/GeoBlockingPage.tsx:248`).
18. **Documentação de papéis desatualizada:** `docs/LEVANTAMENTO_COMPLETO_FUNCIONALIDADES.md:93` cita papéis que o código não usa.

---

## 9. NÃO VERIFICADO

* **Mapa:** NÃO VERIFICADO VISUALMENTE. O ambiente de teste não tem token de mapa. Marcadores, balões, histórico e mapa de calor foram lidos no código; só os painéis sobre o mapa foram vistos.
* **Carregamento próprio das telas:** NÃO VERIFICADO VISUALMENTE. A captura para na checagem de permissão ("Verificando autenticação…"). O que se diz de carregamento vem do código.
* **Volume e tamanho dos dados reais:** o acesso de leitura ao banco devolveu erro de autorização. Quantidades, nomes longos e pedidos com paradas são fictícios.
* **Perfis viewer, operator e manager:** as telas foram vistas como admin; as diferenças vêm do código.
* **Gravações:** nenhuma ação que grava foi executada contra o banco. Confirmações e desfazer foram lidos no código.
* **Leitor de tela, zoom de 200%, celular deitado e aparelho físico.**
* **Uso real:** frequência por tela e por perfil não foi medida.

Por grupo de telas:

**Pedidos e Contatos**

- Mapa (sem token) e trajeto ativo dentro do detalhe.
- Estado de carregamento próprio das duas telas.
- Importar CSV e importar contatos nas etapas Conferir, Importar e Resultado.
- Buscar por ID e Importar CSV em 375; preenchimento rápido por CEP em 375.
- Seção de carga do Novo Pedido (só aparece em alguns veículos).
- Caixas abertas de cancelar, trocar motorista, editar e bônus: lidas no código, não capturadas.
- Cenário de um único registro nas duas rotas.

**Motoristas, Aprovações, Avaliações e Incidentes**

- Gesto de arrastar em aparelho real, leitor de tela e foto real de motorista.
- Perfil em 1920 e barra de lote com o menu recolhido.
- Abas Histórico e Incidentes do perfil e diálogo "Nova avaliação": só código.
- Estado da produção.

**Painel e Métricas**

- Mapa ao vivo com token real: NÃO VERIFICADO VISUALMENTE.
- Carregamento próprio de cada tela: as capturas "carregando" param em "Verificando autenticação…". O esqueleto da home e o spinner de /metrics só foram lidos no código.
- Aprovar/Rejeitar, deslizar no celular e barra de ações em lote: só código, sem clique.
- Assistente de Rotas (AIRouteChatbot): não apareceu; depende da flag `ai_route_optimization`.
- Falha só da consulta de estatísticas (KPIs): o cenário de erro derruba todas as consultas juntas.
- Contraste: calculado pelo coletor sobre a cor sólida mais próxima; os valores ≈1,0 dos mini-cards foram descartados porque um aviso flutuante cobria a área.

**Alertas, Mapa e Mensageria**

- Mapa, marcadores, popups, Google 2D/3D, histórico com reprodução: sem token nem rede. Os painéis sobre o mapa foram vistos com token falso e com a camada de carregamento escondida à mão.
- Resultados de /map-tools (rota, matriz, imagem, isócronas): só código.
- Quantidade real de linhas nas tabelas de /settings/maps e de entregas ativas em produção.
- Se em produção há canal ligado sem destinatário: a migration cria assim; o banco não foi consultado.
- Leitor de tela e navegação completa por teclado.
- Escuro das abas de /settings/messaging e de /map-tools além da primeira.

**Relatórios e análise**

- Mapa de calor em /reports/advanced?aba=geography: sem token no ambiente. NÃO VERIFICADO VISUALMENTE.
- Diálogo "descartar alterações" e "Editar Regra": lidos no código, não capturados.
- /external-data: abas Filiais e Colaboradores (coluna extra) não renderizadas; só Empresas.
- Tela de erro de /sla, /slo, /performance etc. só no tema claro a 1366.

**Moldura, login e conta**

- Mapa: NÃO VERIFICADO VISUALMENTE.
- Envio real de login, recuperação e nova senha, inscrição e verificação de MFA com fator válido.
- Tela de sucesso e formulário de nova senha em `/reset-password` (só o link inválido abriu).
- Aviso de sucesso ao lado de aviso de erro: a semelhança foi lida no código, não comparada em captura.
- Indicador de falta de rede e convite para instalar o app.
- Papéis operador, gerente e visualizador: tudo foi visto como administrador.
- Leitor de tela, zoom de 200% e celular em paisagem.
- Animações: as capturas usam "reduzir movimento". O contador do FAB sem número é permanente nesse modo; com movimento, some e volta em ciclo (lido no código).
- Busca sem resultado: a captura saiu em branco, mas o banco simulado ignora o filtro. O caso real de painel em branco (achar por endereço ou placa) foi lido no código.

**Segurança**

- Carregamento de cada tela: a captura "carregando" para em "Verificando autenticação..." nas 7 rotas. O que se diz de carregamento vem do código.
- Nomes reais de usuários, papéis e eventos em produção; não houve acesso ao banco.
- Etapas 2 a 4 da importação CSV; edição de IP; toasts de falha.
- Dark em 375 e 1920. Contraste em dark não foi medido, só olhado.
- Etiqueta "Permanente" mediu 3,8:1; é a variante global `destructive` do Badge, sem valor corrigido testado, por isso não virou achado.
- Diálogos em 375: só o de rejeição foi aberto.

**Sistema e integrações**

- Estado "carregando" das 10 telas: a simulação para em "Verificando autenticação..." e não chega à tela. O que se diz sobre carregando vem do código (e, em /webhooks, do teste de digitação).
- /cache-monitoring com dados normais e no tema escuro (captura quebrada pelo dado fictício).
- /lalamove-operacoes com pedidos, extrato, cupons e frota preenchidos.
- Retorno visual após ações que gravam (reenviar job, resolver erro, trocar token, resgatar cupom, registrar webhook): só leitura, não acionado.
- Janela "Enfileirar job", janela do payload do webhook e menus de seleção abertos.
- Escala real dos valores (percentuais acima de 100%, códigos de status, nomes de tabela): são fictícios.
