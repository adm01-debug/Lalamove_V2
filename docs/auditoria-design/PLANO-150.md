# PLANO DE 150 ETAPAS — Lalamove V2

Cada etapa cabe em uma sessão e em uma PR. As regras e os nomes de token estão em `PADRAO-ALVO.md`; as medidas, em `AUDITORIA.md`. Linhas conferidas na `main` em `bcc425a`: se o arquivo mudou, procure o trecho citado.

**Como executar.** Siga a ordem dos números: duas etapas podem mexer no mesmo arquivo, e a seguinte conta com a anterior. "Depende de" diz o que precisa estar pronto antes. Terminou, troque `[ ]` por `[x]` em Status na mesma PR. Etapa que mexe em CI fica com a PR aberta para o dono.

## Índice por onda

| Onda | Etapas |
|---|---|
| 1 Quebras de design | 33 |
| 2 Fundação | 14 |
| 3 Fontes e proporções globais | 10 |
| 4 Componentes base | 15 |
| 5 Telas das tarefas frequentes | 14 |
| 6 Demais telas | 28 |
| 7 Estados e retorno | 15 |
| 8 Navegação e acessibilidade | 10 |
| 9 Responsivo, textos e formatos | 7 |
| 10 Blindagem | 4 |
| **Total** | **150** |

| Tipo | Etapas |
|---|---|
| Correção | 89 |
| Padronização | 39 |
| Ajuste | 22 |

Impacto A = alto, M = médio, B = baixo · Esforço P = pequeno, M = médio, G = grande · Risco A = alto, M = médio, B = baixo

## As 15 primeiras, se só der para fazer 15

Escolhidas por impacto na tarefa diária contra esforço. Feitas nesta ordem, nenhuma espera etapa de fora desta lista.

| # | Etapa | Por quê |
|---|---|---|
| 1 | E001 — Fazer o detalhe do pedido abrir sem derrubar a tela | o detalhe do pedido é a tela mais aberta do dia e pode derrubar a página |
| 2 | E115 — Fazer Desfazer realmente restaurar o alerta dispensado | quem clica em Desfazer acredita que o alerta voltou |
| 3 | E116 — Fazer Desfazer devolver o motorista ao estado anterior | desfazer um bloqueio pode aprovar um motorista de risco |
| 4 | E117 — Confirmar antes de excluir um incidente | um toque errado apaga um incidente |
| 5 | E121 — Parar de mostrar zero e tudo certo quando a leitura falha | tela que falhou não pode dizer que está tudo certo |
| 6 | E002 — Limitar a área de 44 px ao toque e devolver o tamanho de checkbox, chave e aba | devolve o tamanho certo a chaves, caixas e botões em todas as telas |
| 7 | E022 — Fazer o detalhe do pedido caber na largura do celular | no celular, o detalhe do pedido vaza 277 px |
| 8 | E023 — Manter Continuar e Confirmar Pedido visíveis no Novo Pedido | no celular, Confirmar Pedido sai cortado |
| 9 | E019 — Tornar legíveis os quatro totais de Pedidos | os quatro totais de Pedidos passam a ser legíveis |
| 10 | E005 — Remover a faixa vazia de 32 px sob o título do cabeçalho | libera 32 px em 35 telas com uma mudança pequena |
| 11 | E004 — Mostrar o título do cabeçalho em uma linha, sem passar por baixo dos botões | o nome da tela volta a caber em uma linha |
| 12 | E034 — Escurecer os tons de status usados como texto | um arquivo de cor corrige centenas de textos claros demais |
| 13 | E006 — Tirar o botão de atalhos de cima do avatar e manter uma só janela de ajuda | devolve o avatar e o menu da conta |
| 14 | E010 — Dar altura real ao Mapa de Calor | o Mapa de Calor deixa de abrir em branco |
| 15 | E024 — Trazer os botões do perfil do motorista para dentro da janela | aprovar e bloquear voltam a aparecer no perfil do motorista |

## Onda 1 — Quebras de design

### E001 — Fazer o detalhe do pedido abrir sem derrubar a tela

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Duas partes do detalhe do pedido guardam as paradas na mesma gaveta de memória, mas em formatos diferentes. Quando a tela lê o formato errado, ela tenta usar um nome de contato que não existe e quebra. Aconteceu em 4 de 4 aberturas de pedidos com paradas, com dados simulados.
* Usuário percebe: Clica num pedido e, em vez do detalhe, aparece a tela de erro.
* Evidência: src/components/orders/orderDetail/useOrderActionsController.ts:189; src/components/orders/orderDetail/useOrderActionsController.ts:192; src/components/orders/orderDetail/useOrderDetailData.ts:23; src/lib/lalamoveOrderEdit.ts:280; src/lib/lalamoveOrderEdit.ts:287. Contagem: 2 consultas com a mesma chave ['order-stops', id] e formatos diferentes; falha vista em 4 de 4 aberturas
* Mudança: useOrderActionsController.ts:192: queryKey ['order-stops', order.id] → ['order-stops', order.id, 'edicao']. Trocar o comentário das linhas 189-190, que afirma que o cache é compartilhado, por um que diga que o formato é próprio da edição e que a invalidação por prefixo da linha 254 continua valendo para as duas consultas. useOrderDetailData.ts não muda. Acrescentar um teste que monte as duas consultas com o mesmo cliente e confirme que a edição recebe contactName.
* Arquivos: src/components/orders/orderDetail/useOrderActionsController.ts, src/components/orders/orderDetail/__tests__/orderStopsCache.test.tsx (novo)
* Aceite: rg -n "'order-stops', order.id, 'edicao'" src/components/orders/orderDetail/useOrderActionsController.ts retorna 1 linha (hoje 0); em /orders, abrir, fechar e reabrir um pedido com 2 paradas mostra o detalhe nas duas vezes, sem tela de erro
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E002 — Limitar a área de 44 px ao toque e devolver o tamanho de checkbox, chave e aba

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Uma regra geral obriga todo botão e link a ter 44×44 px, até no computador com mouse. Checkbox, chave liga/desliga e aba são botões por dentro, então incham: o checkbox passa de 16×16 para 44×44, a chave de 44×24 para 44×44 e a aba de 44 px sai da faixa de 40. Isso atinge 35 chaves, 14 checkboxes e 11 faixas de abas.
* Usuário percebe: Quadrados de seleção enormes, chaves que parecem bolas, abas saindo da própria faixa e botões pequenos que ocupam mais espaço do que deveriam.
* Evidência: src/index.css:347-348; src/index.css:903; src/components/ui/checkbox.tsx:14; src/components/ui/switch.tsx:12; src/components/ui/tabs.tsx:15; src/components/drivers/BulkActions.tsx:268; src/components/orders/newOrder/GuardianSection.tsx:54; src/components/map/MapSettingsPanel.tsx:180. Contagem: 35 Switch em 21 arquivos, 14 Checkbox em 9, 11 TabsList; 121 de 548 botões pedem altura entre 16 e 36 px e hoje saem com 44
* Mudança: 1) src/index.css: colocar a regra de 44 px (button, [role=button], input de botão, a) e a exceção de links em texto dentro de @media (pointer: coarse). 2) No mesmo bloco: [role='checkbox'], [role='switch'], [role='radio'][data-state] { min-height: 0; min-width: 0; position: relative } e, em ::after, content '' com position absolute e inset -16px (checkbox e rádio) ou -12px -2px (chave): o desenho fica em 16×16 e 44×24, a área de toque vira 44×44. O [data-state] evita atingir os cartões e botões que usam role='radio' à mão. 3) tabs.tsx: TabsList h-10 → h-auto min-h-10; TabsTrigger ganha h-9. 4) BulkActions.tsx:268 e 308: h-5 w-5 → h-4 w-4. 5) GuardianSection.tsx:54 e 77: h-8 text-xs → h-10 text-sm. 6) Botões que ficariam com 16 a 20 px no mouse passam a 32: MapSettingsPanel.tsx:180, 213 e 246, CommandPaletteEnhanced.tsx:126 e 189 e contextual-hints.tsx:319 → size='icon-sm' sem h-* e w-*. O botão de ajuda da busca fica para a etapa E033, que já trata do tamanho e da posição dele.
* Arquivos: src/index.css, src/components/ui/tabs.tsx, src/components/drivers/BulkActions.tsx, src/components/orders/newOrder/GuardianSection.tsx, src/components/map/MapSettingsPanel.tsx, src/components/CommandPaletteEnhanced.tsx, src/components/ui/contextual-hints.tsx
* Aceite: Em /drivers a 1366 px com mouse, checkbox mede 16×16; em /preferences a chave mede 44×24 e nenhuma aba passa da altura da sua faixa; em 375 px com toque emulado, um toque a 12 px do centro do checkbox ainda o marca; npx playwright test e2e/mobile-shell.e2e.ts continua verde (exige 44 px no celular)
* Impacto: A · Esforço: M · Risco: M
* Depende de: —
* Status: [ ]

### E003 — Dar fundo e borda à classe glass-card

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A classe glass-card é usada 108 vezes em 47 arquivos, mas nunca foi definida: a única menção no CSS serve ao modo de alto contraste. Onde ela está num bloco comum, sem outra classe de fundo (22 blocos), o cartão fica sem fundo, sem borda e sem sombra.
* Usuário percebe: No Início, a tabela de pedidos, a fila de aprovações e os alertas parecem soltos na página, enquanto outros cartões têm caixa.
* Evidência: src/index.css:1054; src/components/dashboard/OrdersTable.tsx:65; src/components/dashboard/ApprovalQueue.tsx:171; src/components/dashboard/AlertsPanel.tsx:133; src/components/dashboard/LiveMapPlaceholder.tsx:25; src/pages/DashboardRedesigned.tsx:415; src/components/orders/orderDetail/OrderSummarySection.tsx:8; src/components/orders/orderDetail/RouteSection.tsx:19. Contagem: 108 usos em 47 arquivos .tsx (74 em Card, 25 em div, 5 em motion.div, 4 em Button); 0 definições
* Mudança: Em src/index.css, no @layer components, logo depois de .glass: .glass-card { @apply bg-card border border-border; box-shadow: var(--shadow-soft); }. São os mesmos valores do componente Card. Por estar em @layer components, as classes escritas no próprio elemento (bg-background/40, border-primary/20, shadow-2xl) continuam vencendo. Nenhum arquivo .tsx muda.
* Arquivos: src/index.css
* Aceite: rg -c '^\s*\.glass-card \{' src/index.css retorna 1 (hoje nenhuma ocorrência); em / a 1366 px, a caixa da tabela de pedidos tem borda de 1 px e fundo igual ao dos demais cartões, no tema claro e no escuro
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E004 — Mostrar o título do cabeçalho em uma linha, sem passar por baixo dos botões

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O título só pode usar até 40% de um espaço que já é apertado, e no celular não encolhe abaixo de 192 px. Resultado medido: título em 2 linhas em 8 de 46 telas entre 768 e 1920 px, e texto por baixo do botão de tema em 21 de 46 telas a 375 px. O cabeçalho chega a 157 px de altura.
* Usuário percebe: No computador o nome da tela aparece partido mesmo com espaço livre ao lado; no celular ele se mistura com o ícone de sol.
* Evidência: src/components/layout/Header.tsx:73; src/components/layout/Header.tsx:88; src/components/layout/Header.tsx:90; src/components/layout/Header.tsx:94; src/components/layout/Header.tsx:98; src/components/layout/Header.tsx:111; src/__tests__/nav-escala-zoom.test.ts:23. Contagem: 8 de 46 telas com título em 2 linhas; 21 de 46 invadem o botão de tema a 375 px
* Mudança: Header.tsx: linhas 73 e 88, min-w-0 → min-w-0 flex-1; linha 90, 'min-w-[12rem] max-w-[45%] md:max-w-[40%] 2xl:max-w-[35%]' → 'min-w-0 flex-1'; h1 (94) e subtítulo (98), break-words → truncate; h1 ganha title={title}. Botão de tema (111): acrescentar hidden md:inline-flex. HeaderUser.tsx: antes de Sair, incluir as opções Claro, Escuro e Sistema com md:hidden, usando as mesmas opções do cabeçalho. Atualizar nav-escala-zoom.test.ts: os testes 'quebra linha em vez de truncar' e 'largura mínima para não colapsar' exigem as classes antigas; passam a exigir truncate com title no h1 e min-w-0 flex-1 no bloco. É troca consciente: com letra ampliada o título corta com reticências, e o nome completo fica no title. O teste da barra inferior no mesmo arquivo não muda. Os retratos de referência do cabeçalho em e2e/visual-navegacao.e2e.ts precisam ser gerados de novo.
* Arquivos: src/components/layout/Header.tsx, src/components/layout/HeaderUser.tsx, src/__tests__/nav-escala-zoom.test.ts, e2e/visual-navegacao.e2e.ts
* Aceite: rg -n 'max-w-\[45%\]' src/components/layout/Header.tsx não retorna nada (hoje 1); em /alert-configurations e /reports/advanced a 375, 768, 1366 e 1920 px, o h1 do cabeçalho tem 1 linha e termina antes do primeiro botão à direita; a 375 px o tema pode ser trocado pelo menu da conta
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

### E005 — Remover a faixa vazia de 32 px sob o título do cabeçalho

* Onda: 1 Quebras de design
* Tipo: Ajuste
* Problema: O cabeçalho reserva 32 px para a trilha de navegação mesmo quando ela não existe. Isso ocorre em 35 de 46 telas: o cabeçalho fica com 97 px no computador e 89 no celular, quando bastariam 65 e 57.
* Usuário percebe: Uma faixa vazia entre o título e o conteúdo em quase todas as telas, que empurra tudo para baixo.
* Evidência: src/components/layout/Header.tsx:186; src/components/layout/Header.tsx:191; src/components/ui/smart-breadcrumbs.tsx:153; src/components/ui/smart-breadcrumbs.tsx:397; src/components/layout/__tests__/Header.breadcrumb-altura.test.tsx:44. Contagem: 2 faixas com min-h-[32px]; vazias em 35 de 46 telas
* Mudança: Header.tsx:186 e 191: min-h-[32px] → empty:hidden (sem trilha, a faixa some; com trilha, tem a altura do conteúdo). Ajustar os comentários das linhas 185 e 190, que falam em altura reservada. Atualizar Header.breadcrumb-altura.test.tsx: em vez de exigir 2 faixas com min-h-[32px], exigir que as 2 faixas continuem montadas e tenham empty:hidden. Os retratos de referência do cabeçalho em e2e/visual-navegacao.e2e.ts precisam ser gerados de novo.
* Arquivos: src/components/layout/Header.tsx, src/components/layout/__tests__/Header.breadcrumb-altura.test.tsx, e2e/visual-navegacao.e2e.ts
* Aceite: rg -c 'min-h-\[32px\]' src/components/layout/Header.tsx não retorna ocorrência (hoje 2); em /orders, o elemento header mede no máximo 66 px a 1366 e 58 px a 375; numa tela com trilha, ela continua visível
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E006 — Tirar o botão de atalhos de cima do avatar e manter uma só janela de ajuda

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Um botão flutuante de atalhos fica fixo no canto inferior esquerdo, sobre o avatar do menu lateral. Ele abre uma janela de ajuda diferente da que abre com a tecla '?': são 2 janelas para a mesma lista de 21 atalhos. Na que abre com '?', 'G' e 'P' aparecem lado a lado, sem dizer que é uma tecla depois da outra. Além disso, 'Atalhos de Teclado' na busca rápida e 'Ver atalhos' nas dicas não abrem nada: o aviso que eles disparam não chega a quem abre a janela.
* Usuário percebe: Tenta clicar no próprio avatar e acerta o botão de teclado; a ajuda muda de aparência conforme o jeito de abrir.
* Evidência: src/components/ui/keyboard-shortcuts-help.tsx:55; src/App.tsx:169; src/components/layout/AppLayout.tsx:211; src/components/layout/AppLayout.tsx:375; src/components/ui/keyboard-shortcuts-modal.tsx:59; src/lib/shortcuts.ts:54; src/components/layout/AppLayout.tsx:241; src/hooks/useCommandPaletteSearch.ts:195; src/hooks/useContextualHints.ts:98. Contagem: 2 janelas de ajuda; 9 dos 21 atalhos são sequências de duas teclas
* Mudança: 1) Apagar src/components/ui/keyboard-shortcuts-help.tsx e, em src/App.tsx, o import (21), o comentário e o estado (148-150), o useState do import da linha 1 e o uso (169). 2) Em Sidebar.tsx, no menu da conta, depois de Configurações (linha 238), incluir o item 'Atalhos de teclado' com ícone Keyboard, que dispara document.dispatchEvent(new KeyboardEvent('keydown', { key: '?', bubbles: true })); sem bubbles o evento não chega à window, onde o AppLayout escuta. Acrescentar o mesmo bubbles: true em src/hooks/useCommandPaletteSearch.ts:195 e src/hooks/useContextualHints.ts:98. 3) Em keyboard-shortcuts-modal.tsx, entre duas teclas escrever 'depois' quando o id começa com goto- e 'ou' nos demais (ex.: Alt+← ou ⌘+←). 4) Tirar o nome da janela apagada dos comentários de src/lib/shortcuts.ts:5 e src/lib/atalhosFila.ts:2.
* Arquivos: src/components/ui/keyboard-shortcuts-help.tsx, src/App.tsx, src/components/layout/Sidebar.tsx, src/components/ui/keyboard-shortcuts-modal.tsx, src/lib/shortcuts.ts, src/lib/atalhosFila.ts, src/hooks/useCommandPaletteSearch.ts, src/hooks/useContextualHints.ts
* Aceite: rg -n 'KeyboardShortcutsHelp' src não retorna nada (hoje 6 linhas); em / a 1366 px nada cobre o avatar do menu lateral; '?', o item do menu da conta, 'Atalhos de Teclado' da busca rápida e 'Ver atalhos' da dica abrem a mesma janela, com 'G depois P' nas navegações
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E007 — Mostrar o número no contador do botão de ações rápidas e dar margem às ações

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Com alerta crítico, um círculo que pulsa sem parar é desenhado por cima do número do contador. Ao abrir, as 5 ações ficam encostadas na borda direita da janela (0 px de margem a 1366), e os nomes só aparecem ao passar o mouse.
* Usuário percebe: Vê uma bola vermelha piscando sem número; ao abrir o botão, 5 ícones colados na borda, sem saber o que cada um faz.
* Evidência: src/components/ui/floating-action-button.tsx:91-92; src/components/ui/floating-action-button.tsx:129; src/components/ui/floating-action-button.tsx:220; src/components/ui/floating-action-button.tsx:317; src/components/ui/floating-action-button.tsx:376; src/components/layout/AppLayout.tsx:368. Contagem: 5 ações, de x=1318 a 1366 numa janela de 1366 px
* Mudança: floating-action-button.tsx: apagar o círculo animate-ping (91-93), a prop pulse de FABBadge e a prop hasCriticalAlerts (23, 124, 252 e 376), que só alimentava o pulso; tirar hasCriticalAlerts de AppLayout.tsx:368. Linha 129: showLabelsOnHover = true → false. Linha 220: 'flex-col-reverse bottom-full mb-3' → 'flex-col-reverse items-end right-0 bottom-full mb-3'. Linha 317: acrescentar aria-label={action.label}. O contador continua vermelho.
* Arquivos: src/components/ui/floating-action-button.tsx, src/components/layout/AppLayout.tsx
* Aceite: rg -c 'animate-ping' src/components/ui/floating-action-button.tsx não retorna ocorrência (hoje 1); em / a 1366 px com alerta crítico o número é legível e parado; aberto, as 5 ações mostram o nome e ficam a 16 px ou mais da borda direita
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E008 — Tirar dicas e avisos de cima do botão de ações e da barra inferior

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Dicas, avisos e botão de ações usam o mesmo canto inferior direito. No primeiro acesso, 2 dicas quase transparentes se empilham e cobrem o botão a 1366 px; a 375 px a dica vai até y=796 e a barra de navegação começa em y=748. A dica da tecla G, que deveria ficar no centro, sai deslocada para a direita.
* Usuário percebe: No primeiro acesso, cartões translúcidos tampam indicadores e o botão de ações; no celular a dica cobre a barra de navegação.
* Evidência: src/components/ui/contextual-hints.tsx:137; src/components/ui/contextual-hints.tsx:149; src/components/ui/contextual-hints.tsx:180; src/components/ui/sonner.tsx:11; src/App.tsx:163; src/components/layout/AppLayout.tsx:259; src/components/layout/AppLayout.tsx:343; src/index.css:859. Contagem: 2 dicas empilhadas, 384 px de largura; 1 aviso no mesmo canto
* Mudança: contextual-hints.tsx:137: 'fixed bottom-4 right-4 z-50 flex flex-col gap-3 max-w-sm' → 'fixed bottom-20 inset-x-4 z-50 md:inset-x-auto md:bottom-24 md:right-6 md:max-w-sm', com hints.slice(0, 1) no lugar de hints (uma por vez; a próxima surge ao fechar). Fundos em degradê /10 (149, 155, 161 e 167) → bg-card; linha 180: tirar backdrop-blur-sm. sonner.tsx: acrescentar position='top-right', offset={{ top: 72 }} e mobileOffset={{ top: 72 }}, para nascer abaixo do cabeçalho. AppLayout.tsx:343: animate-fade-up → animate-fade-in, que só muda a opacidade e não apaga a centralização.
* Arquivos: src/components/ui/contextual-hints.tsx, src/components/ui/sonner.tsx, src/components/layout/AppLayout.tsx
* Aceite: rg -n 'bottom-4 right-4' src/components/ui/contextual-hints.tsx não retorna nada (hoje 1); num navegador sem histórico, em /, aparece 1 dica opaca que não cruza o botão de ações a 1366 px nem a barra inferior a 375 px; um aviso aparece no alto à direita, abaixo do cabeçalho (medir em /, tela sem trilha, onde ele tem 65 px); ao teclar G a 1366 px, a dica fica centrada na janela
* Impacto: A · Esforço: P · Risco: B
* Depende de: E005
* Status: [ ]

### E009 — Fazer o rótulo Aprovações e o contador caberem na barra inferior

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A 375 px cada item da barra tem 64 px úteis e a palavra 'Aprovações' quebra em duas linhas (30 px de altura em vez de 15), empurrando o ícone 8 px para cima. O contador de 18 px também cobre a maior parte do ícone, que tem 16.
* Usuário percebe: Um 's' sozinho embaixo de Aprovações, ícones desalinhados e bolas vermelhas no lugar dos ícones.
* Evidência: src/components/layout/MobileBottomNav.tsx:136; src/components/layout/MobileBottomNav.tsx:156; src/components/layout/MobileBottomNav.tsx:169; src/components/layout/MobileBottomNav.tsx:178; src/components/layout/MobileBottomNav.tsx:191; src/index.css:127. Contagem: 1 de 5 rótulos em 2 linhas; 2 de 5 ícones cobertos (ícone em x 180-196, contador em x 184-202)
* Mudança: MobileBottomNav.tsx: linha 136, px-2 → px-1; linha 156, px-1 → px-0 (o espaço útil passa de 64 para 73 px). Linha 169: 'h-[var(--nav-icon)] w-[var(--nav-icon)]' → 'h-5 w-5'. Linha 178: '-top-1.5 -right-1.5' → '-top-2 -right-3 ring-2 ring-background'. Manter break-words na linha 191: um teste do projeto exige que o rótulo possa quebrar quando a pessoa amplia a letra.
* Arquivos: src/components/layout/MobileBottomNav.tsx
* Aceite: Em /orders a 375 e a 360 px, com letra padrão, os 5 rótulos têm a mesma altura e os 5 ícones o mesmo y; o contador cobre no máximo 8 px da largura do ícone; npx vitest run src/__tests__/nav-escala-zoom.test.ts passa
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E010 — Dar altura real ao Mapa de Calor

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O mapa pede 'o espaço que sobrar', mas nada acima dele define uma altura, então ele fica com 2 px. Os filtros e a legenda ficam dentro dessa mesma caixa e somem junto. Há ainda uma camada opaca por cima do mapa, que o esconderia mesmo com altura. Medido: 1062×2 a 1366 px, 1616×2 a 1920 e 343×2 no celular.
* Usuário percebe: Abre o Mapa de Calor e vê só o título e os botões do topo: nem mapa, nem filtros.
* Evidência: src/pages/HeatmapPage.tsx:121; src/pages/HeatmapPage.tsx:191; src/pages/HeatmapPage.tsx:197,200,264; src/components/map/GeoHeatmap.tsx:24; src/components/map/GeoHeatmap.tsx:373; src/components/layout/AppLayout.tsx:333. Contagem: 2 px de altura em 3 de 3 larguras medidas
* Mudança: HeatmapPage.tsx:191: 'flex-1 relative' → 'flex-1 min-h-[60dvh] relative', mantendo o resto da linha. Dá 460 px numa janela de 768 de altura, 648 em 1080 e 487 em 812. Linha 264: 'absolute inset-0' → 'absolute inset-px z-10', para o mapa ficar acima da camada opaca (200) e abaixo dos filtros, que estão em z-20. No GeoHeatmap da mesma área, passar height="100%"; sem isso ele fica nos 360 px padrão. Em GeoHeatmap.tsx:24, height?: number → height?: number | string. Não usar altura calculada a partir do cabeçalho.
* Arquivos: src/pages/HeatmapPage.tsx, src/components/map/GeoHeatmap.tsx
* Aceite: rg -c 'min-h-\[60dvh\]' src/pages/HeatmapPage.tsx retorna 1 (hoje nenhuma); em /heatmap a 1366×768, 1920×1080 e 375×812, a área do mapa mede pelo menos 400 px de altura, o mapa a preenche até embaixo e aparece sob os filtros
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E011 — Dar margem às telas coladas na borda

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Seis telas não têm a margem interna que as outras usam: 4 encostam na borda (0 px), Monitoramento de Erros tem só 4 px e a tela de página não encontrada não tem margem lateral.
* Usuário percebe: Títulos e cartões grudados no menu lateral e na borda do celular em algumas telas, e com respiro nas outras.
* Evidência: src/pages/AlertConfigurationsPage.tsx:239; src/pages/NotificationHistoryPage.tsx:58; src/pages/ExternalDataPage.tsx:88; src/pages/LalamoveOperationsPage.tsx:15; src/pages/ErrorMonitoringPage.tsx:274; src/pages/NotFound.tsx:37. Contagem: 6 telas
* Mudança: Raiz das 4 primeiras: acrescentar p-4 md:p-6 ao space-y-6 (em AlertConfigurationsPage, manter animate-fade-in). ErrorMonitoringPage.tsx:274: 'space-y-6 p-1' → 'p-4 md:p-6 space-y-6'. NotFound.tsx:37: py-12 → px-4 py-12.
* Arquivos: src/pages/AlertConfigurationsPage.tsx, src/pages/NotificationHistoryPage.tsx, src/pages/ExternalDataPage.tsx, src/pages/LalamoveOperationsPage.tsx, src/pages/ErrorMonitoringPage.tsx, src/pages/NotFound.tsx
* Aceite: Em /alert-configurations, /notification-history, /external-data, /lalamove-operacoes e /error-monitoring, a distância entre a borda da área de conteúdo e o primeiro cartão é 24 px a 1366 e 16 px a 375; numa rota inexistente a 375 px o texto fica a 16 px ou mais da borda
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E012 — Centralizar as barras de ação em lote acima da navegação do celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: As 3 barras que surgem ao selecionar itens são centralizadas por um recurso que a animação de entrada apaga; por isso começam no meio da tela e vazam à direita. A de motoristas vai de x=683 a 1500 numa janela de 1366, e a de alertas de 187 a 741 numa de 375. Duas delas também ficam atrás da navegação do celular.
* Usuário percebe: Seleciona motoristas ou alertas e não alcança os botões: no notebook somem Exportar e desmarcar; no celular quase tudo fica fora da tela.
* Evidência: src/components/drivers/BulkActions.tsx:108; src/components/drivers/BulkActions.tsx:110; src/components/drivers/BulkActions.tsx:122; src/components/alerts/alertsAdvanced/BulkActionsBar.tsx:33; src/components/alerts/alertsAdvanced/BulkActionsBar.tsx:36; src/components/dashboard/BatchActionsToolbar.tsx:180; src/components/layout/MobileBottomNav.tsx:135. Contagem: 3 barras; 134 px fora da tela a 1366 (motoristas) e 366 px a 375 (alertas). A barra do Início foi conferida só no código
* Mudança: BulkActions.tsx:108 e BulkActionsBar.tsx:33: trocar 'left-1/2 -translate-x-1/2' e os bottom-* por 'inset-x-0 mx-auto w-fit max-w-[calc(100%-2rem)] bottom-20 md:bottom-6'. BatchActionsToolbar.tsx:180: 'fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-[95%] max-w-2xl' → 'fixed inset-x-0 mx-auto bottom-20 md:bottom-6 z-50 w-[95%] max-w-2xl'. Caixas internas (BulkActions.tsx:110 e 122, BulkActionsBar.tsx:36 e 46): acrescentar flex-wrap justify-center. O corte é md porque a navegação do celular vai até 767 px.
* Arquivos: src/components/drivers/BulkActions.tsx, src/components/alerts/alertsAdvanced/BulkActionsBar.tsx, src/components/dashboard/BatchActionsToolbar.tsx
* Aceite: rg -n -- '-translate-x-1/2' src/components/drivers/BulkActions.tsx src/components/alerts/alertsAdvanced/BulkActionsBar.tsx src/components/dashboard/BatchActionsToolbar.tsx não retorna nada (hoje 3); com 1 item selecionado em /drivers e /alerts a 375, 700 e 1366 px, todos os botões da barra ficam dentro da janela e acima da navegação inferior
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E013 — Empilhar mapa e lista do Mapa ao Vivo no celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Mapa e lista ficam sempre lado a lado e a lista tem 384 px fixos. A 375 px o mapa fica com 2 px de largura e a página rola 240 px para o lado.
* Usuário percebe: No celular, o Mapa ao Vivo não mostra mapa: só uma lista cortada e botões fora da tela.
* Evidência: src/pages/LiveMapPage.tsx:177; src/pages/LiveMapPage.tsx:190; src/pages/LiveMapPage.tsx:206; src/pages/LiveMapPage.tsx:338; src/pages/LiveMapPage.tsx:340; src/pages/LiveMapPage.tsx:350. Contagem: a 375 px, mapa com 2 px, lista com 384 px, 240 px de rolagem lateral
* Mudança: LiveMapPage.tsx: 177, 'p-6 h-[calc(100vh-4rem)]' → 'p-4 md:p-6 lg:h-[calc(100vh-4rem)]'. 190: acrescentar flex-wrap gap-3. 192 e 206: acrescentar flex-wrap. 338: 'flex gap-4' → 'flex flex-col lg:flex-row gap-4', com as duas alturas só a partir de lg ('lg:h-[calc(100%-140px)]' e 'lg:h-[calc(100%-60px)]'). 340: acrescentar min-w-0 h-[600px] lg:h-auto e trocar flex-1 por lg:flex-1. 350: w-96 → w-full lg:w-96. A altura calculada do computador fica como está; ela é tratada na etapa da rolagem dupla.
* Arquivos: src/pages/LiveMapPage.tsx
* Aceite: Em /live-map a 375 e 768 px, o mapa mede pelo menos 340 px de largura e 600 de altura, a lista vem embaixo e document.documentElement.scrollWidth é igual a clientWidth; a 1366 px mapa e lista continuam lado a lado
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E014 — Separar os painéis sobrepostos do Mapa ao Vivo

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A busca e o resumo da frota ocupam o mesmo ponto do mapa, um em cima do outro. A legenda de situação fica sob o seletor de mapa (x 611-958 contra 645-917 a 1366 px), a lista da frota sob o resumo, e o aviso de mapa indisponível cai sobre a barra de controles.
* Usuário percebe: O resumo aparece tapado pela busca e a legenda fica ilegível, inclusive em tela grande.
* Evidência: src/components/map/liveMap/LiveMapMetricsHud.tsx:17; src/components/map/MapSearchPanel.tsx:38; src/components/map/LiveMap.tsx:160; src/components/map/LiveMap.tsx:179; src/components/map/MapLegend.tsx:16; src/components/map/MapLegend.tsx:40; src/components/map/liveMap/LiveMapOverlays.tsx:39; src/components/map/liveMap/LiveMapRasterWarning.tsx:13. Contagem: 2 painéis em top-6 left-6 e mais 3 pares que se cruzam. Painéis vistos com o carregamento oculto; o mapa por baixo e o aviso: NÃO VERIFICADO VISUALMENTE
* Mudança: LiveMap.tsx: criar um contêiner 'absolute top-6 left-6 z-20 flex flex-col gap-3 pointer-events-none' com MapSearchPanel e, abaixo, LiveMapMetricsHud; tirar 'absolute top-6 left-6 z-20' dos dois componentes. MapLegend.tsx:16: 'top-6 left-1/2 -translate-x-1/2' → 'bottom-28 right-6'. MapLegend.tsx:40: acrescentar hidden [@media(min-height:800px)]:block (em janela baixa não há espaço para a lista da frota). LiveMapRasterWarning.tsx:13: bottom-6 → bottom-44.
* Arquivos: src/components/map/LiveMap.tsx, src/components/map/MapSearchPanel.tsx, src/components/map/liveMap/LiveMapMetricsHud.tsx, src/components/map/MapLegend.tsx, src/components/map/liveMap/LiveMapRasterWarning.tsx
* Aceite: rg -l 'absolute top-6 left-6' src/components/map retorna só src/components/map/LiveMap.tsx (hoje 2 outros arquivos); em /live-map a 1366×768 e 1920×1080, sem motorista selecionado e com ajustes e histórico fechados, busca, resumo, legenda, frota, seletor de mapa e barra de controles não se cruzam
* Impacto: A · Esforço: M · Risco: M
* Depende de: —
* Status: [ ]

### E015 — Trocar as classes sem efeito que deixam painéis sem largura

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Em quatro lugares o código usa classes de estilo que não existem, então elas não fazem nada. Por causa disso, o painel do motorista no mapa fica sem largura definida e chega a 555 dos 662 px do mapa a 1366; o histórico tem o mesmo erro, e a foto do perfil fica sem borda.
* Usuário percebe: Ao clicar num motorista, o painel cobre quase todo o mapa.
* Evidência: src/components/map/MapHUD.tsx:148; src/components/map/MapHistoryPanel.tsx:131; src/components/drivers/DriverProfileModal.tsx:76; src/components/layout/Sidebar.tsx:284; src/components/map/MapSettingsPanel.tsx:147. Contagem: 4 usos de 3 classes inexistentes em 4 arquivos (w-85 duas vezes, border-3 e scrollbar-thumb-border uma vez cada); a última linha citada mostra a largura certa já em uso
* Mudança: MapHUD.tsx:148 e MapHistoryPanel.tsx:131: w-85 → w-80 max-w-[calc(100vw-3rem)] (320 px, a largura do painel de ajustes do mapa). DriverProfileModal.tsx:76: border-3 → border, mantendo border-border/50. Sidebar.tsx:284: apagar scrollbar-thumb-border; scrollbar-thin já define a cor.
* Arquivos: src/components/map/MapHUD.tsx, src/components/map/MapHistoryPanel.tsx, src/components/drivers/DriverProfileModal.tsx, src/components/layout/Sidebar.tsx
* Aceite: rg -n '\b(w-85|border-3|scrollbar-thumb-border)\b' src não retorna nada (hoje 4 linhas); em /live-map a 1366 px, com um motorista selecionado, o painel dele mede 320 px de largura
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E016 — Fazer as listas com altura máxima rolarem até o fim

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A área de rolagem padrão só funciona com altura fixa. Onde se usa altura máxima, a caixa corta o conteúdo e não rola. Em Monitoramento de Erros, a lista tem 2192 px dentro de uma caixa de 600 e 14 de 19 erros ficam inalcançáveis a 1366 px.
* Usuário percebe: A lista termina no meio de um item e a roda do mouse não desce mais.
* Evidência: src/components/ui/scroll-area.tsx:11; src/pages/ErrorMonitoringPage.tsx:363; src/components/layout/HeaderNotifications.tsx:101; src/pages/evaluations/EvaluationDetails.tsx:44. Contagem: 3 listas com altura máxima (uma quarta, na ajuda de atalhos, sai com a remoção daquela janela); 14 de 19 erros fora de alcance
* Mudança: scroll-area.tsx:11: 'h-full w-full rounded-[inherit]' → 'h-full max-h-[inherit] w-full rounded-[inherit] [&>div]:!block'. A área interna passa a herdar o limite da caixa e o conteúdo longo não estica a largura. As telas não mudam.
* Arquivos: src/components/ui/scroll-area.tsx
* Aceite: rg -c 'max-h-\[inherit\]' src/components/ui/scroll-area.tsx retorna 1 (hoje nenhuma); em /error-monitoring a 1366 px com mais de 10 erros, a lista rola até o último; o sino do cabeçalho com mais de 6 alertas também rola até o fim
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E017 — Eliminar a rolagem dupla das telas com altura calculada

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Seis trechos em 4 telas fixam a altura em 'tela inteira menos 64 px', mas o cabeçalho com a trilha ocupa 97 px no computador: sobram 33 px e nasce uma segunda rolagem. Outros 4 blocos de espera ou bloqueio de acesso pedem a altura inteira da janela dentro de uma área que já é menor que ela.
* Usuário percebe: No Mapa ao Vivo, a página rola um pouco além do mapa e a lista ao lado também rola. Nas telas de 'carregando' aparece uma barra de rolagem sem haver nada para ver.
* Evidência: src/pages/LiveMapPage.tsx:177; src/pages/ReportsPage.tsx:59,80; src/pages/AdvancedReportsPage.tsx:206,217; src/pages/SettingsPage.tsx:48; src/components/auth/ProtectedRoute.tsx:48,62,121,147; src/components/layout/AppLayout.tsx:333; src/components/layout/Header.tsx:186. Contagem: 6 ocorrências de calc(100vh-4rem) e 4 de min-h-screen no ProtectedRoute. NÃO VERIFICADO VISUALMENTE
* Mudança: 1) AppLayout.tsx:333: 'min-h-full animate-fade-in rota-conteudo' → 'relative min-h-full animate-fade-in rota-conteudo'. 2) LiveMapPage.tsx:177: 'p-4 md:p-6 lg:h-[calc(100vh-4rem)]' (como a E013 deixa) → 'p-4 md:p-6 lg:absolute lg:inset-0 lg:flex lg:flex-col' (ocupa a área útil exata, com ou sem trilha; abaixo de 1024 px a altura é a do conteúdo empilhado). 3) LiveMapPage.tsx:338: trocar as alturas 'lg:h-[calc(100%-140px)]' e 'lg:h-[calc(100%-60px)]' por 'lg:flex-1 lg:min-h-0'. 4) Nas 5 linhas de carregando/erro de Relatórios, Relatórios Avançados e Configurações: 'h-[calc(100vh-4rem)]' → 'min-h-[60vh]'. 5) Nas 4 linhas do ProtectedRoute: 'min-h-screen bg-background' → 'min-h-[60vh]', o mesmo valor já usado em src/components/RouteLoadingGuard.tsx:91.
* Arquivos: src/components/layout/AppLayout.tsx, src/pages/LiveMapPage.tsx, src/pages/ReportsPage.tsx, src/pages/AdvancedReportsPage.tsx, src/pages/SettingsPage.tsx, src/components/auth/ProtectedRoute.tsx
* Aceite: grep -rn '100vh-4rem' src retorna 0 linhas (hoje 6); grep -c 'min-h-screen' src/components/auth/ProtectedRoute.tsx retorna 0 (hoje 4); em /live-map a 1366×768 e 1920×1080, com e sem os filtros abertos, #main-content tem scrollHeight igual a clientHeight
* Impacto: M · Esforço: P · Risco: M
* Depende de: E013
* Status: [ ]

### E018 — Encaixar o mapa do painel na caixa dele

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O mapa exige no mínimo 600 px de altura, mas a caixa dele no painel tem 300, 400 ou 500 px em telas abaixo de 1280 px. No celular, metade do mapa (300 de 600 px) fica escondida. A mesma exigência está repetida nas 2 versões do Google.
* Usuário percebe: No celular e no tablet, o mapa do painel aparece cortado embaixo e o ponto central fica fora do meio da caixa.
* Evidência: src/components/map/LiveMap.tsx:200; src/components/map/GoogleMapsCanvas.tsx:363; src/components/map/Google3DCanvas.tsx:161; src/pages/DashboardRedesigned.tsx:399; src/components/dashboard/LiveMapPlaceholder.tsx:25. Contagem: 3 ocorrências de minHeight de 600px. NÃO VERIFICADO VISUALMENTE
* Mudança: LiveMap.tsx:200: remover minHeight: '600px' e manter só visibility (a classe 'w-full h-full' já preenche a caixa). GoogleMapsCanvas.tsx:363 e Google3DCanvas.tsx:161: remover o atributo style com minHeight. A tela Mapa ao Vivo não muda: a E013 já dá 600 px à caixa do mapa no celular. As alturas da caixa do painel também não mudam.
* Arquivos: src/components/map/LiveMap.tsx, src/components/map/GoogleMapsCanvas.tsx, src/components/map/Google3DCanvas.tsx
* Aceite: grep -rn "minHeight: '600px'" src/components/map retorna 0 linhas (hoje 3); em / a 375 px o canvas do mapa mede 300 px de altura (tolerância de 2 px pela borda) e em /live-map a 375 px continua com 600 px (mesma tolerância)
* Impacto: M · Esforço: P · Risco: M
* Depende de: E013
* Status: [ ]

### E019 — Tornar legíveis os quatro totais de Pedidos

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Os 4 cartões de totais usam fundo de cor forte com rótulo cinza e ícone da mesma cor do fundo. O contraste do rótulo vai de 1,4:1 a 3,6:1 no tema claro e cai a 1,0:1 no escuro; o mínimo é 4,5:1.
* Usuário percebe: A pessoa vê números grandes sobre blocos coloridos, mas não consegue ler o que cada um conta; o caminhão some no laranja.
* Evidência: src/pages/OrdersPage.tsx:381-386,393-398,399-402,406; src/components/ui/card.tsx:14-17; src/pages/drivers/DriverStatsCards.tsx:33. Contagem: 4 cartões; contraste do rótulo no claro: Total 1,4 a 2,1, Concluídos 3,0 a 3,3, Em andamento 2,8 a 3,6, Cancelados 1,6 a 2,0
* Mudança: Linhas 381-386: as variantes 'gradientPrimary', 'gradientSuccess', 'gradientWarning' e 'gradientDestructive' → variant="glass", igual aos totais de Motoristas. Linhas 393-398 (caixa do ícone): tirar 'shadow-lg' e os 4 gradientes e usar 'bg-primary/10', 'bg-success/10', 'bg-warning/10' e 'bg-destructive/10'. Ícone, número e rótulo ficam nas classes atuais.
* Arquivos: src/pages/OrdersPage.tsx
* Aceite: grep -nE 'gradient(Primary|Success|Warning|Destructive)' src/pages/OrdersPage.tsx retorna 0 linhas (hoje 4); em /orders a 1366 px, nos temas claro e escuro, os 4 rótulos medem contraste de 4,5:1 ou mais; os ícones de Total, Concluídos e Cancelados medem 3:1 ou mais (o amarelo de Em andamento só chega a 3:1 no tema claro com a etapa E034)
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E020 — Corrigir o minigráfico preto dos indicadores

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Os 3 minigráficos do painel saem errados. No cartão do topo a área é pintada de preto porque o nome interno do degradê leva parênteses; nos cartões Total Pedidos e Concluídas a linha não é desenhada porque o componente recebe um nome de classe no lugar de uma cor.
* Usuário percebe: Uma mancha preta sob a linha azul em 'Pedidos (30d)' e, nos outros dois cartões, uma mancha cinza com um ponto verde no lugar do gráfico.
* Evidência: src/components/ui/sparkline.tsx:76,86; src/components/ui/sparkline.tsx:35; src/components/dashboard/DashboardHeroSection.tsx:115; src/components/dashboard/MetricCard.tsx:182; src/components/dashboard/MetricCard.tsx:30,37,44,51,58,65; src/pages/DashboardRedesigned.tsx:190,205. Contagem: 3 gráficos na home; 6 variantes com classe no lugar da cor
* Mudança: sparkline.tsx: criar o id com useId().replace(/:/g, '') antes do retorno antecipado da linha 35 (regra dos hooks) e usá-lo nas linhas 76 e 86: 'sparkline-gradient-${color}' → 'sparkline-gradient-${id}'. MetricCard.tsx linhas 30, 37, 44, 51, 58 e 65: 'text-muted-foreground' → 'hsl(var(--muted-foreground))', 'text-primary' → 'hsl(var(--primary))', 'text-success' → 'hsl(var(--success))', 'text-warning' → 'hsl(var(--warning))', 'text-destructive' → 'hsl(var(--destructive))', 'text-info' → 'hsl(var(--info))'; accentColor só é lido na linha 182.
* Arquivos: src/components/ui/sparkline.tsx, src/components/dashboard/MetricCard.tsx
* Aceite: grep -n "accentColor: 'text-" src/components/dashboard/MetricCard.tsx retorna 0 linhas (hoje 6); grep -nF 'sparkline-gradient-${color}' src/components/ui/sparkline.tsx retorna 0 linhas (hoje 2); em / a 1366 px, nos 3 gráficos, o stroke calculado da linha é diferente de none e o fill calculado da área é um url(...) que aponta para um degradê existente
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E021 — Mostrar por extenso os rótulos escondidos por um breakpoint inexistente

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Nove trechos em 4 arquivos dependem do tamanho de tela 'xs', que não existe na configuração: a versão completa do texto nunca aparece e a abreviada nunca some. Em Aprovações, sobram 'WL' e 'BL' em botões de 508 px de largura.
* Usuário percebe: Botões 'WL' e 'BL' sem explicação, um botão que diz só 'Incidente' com um sinal de mais, a lista do painel chamada só 'Pedidos' e, na barra de seleção, WhatsApp e Links só com ícone, em qualquer largura.
* Evidência: src/pages/approvals/ApprovalCard.tsx:331,332,345,346; src/pages/IncidentsPage.tsx:256; src/components/dashboard/OrdersTable.tsx:69,70; src/components/dashboard/BatchActionsToolbar.tsx:246,256; tailwind.config.ts:12. Contagem: 9 linhas em 4 arquivos. A barra de seleção em lote está NÃO VERIFICADO VISUALMENTE
* Mudança: Trocar cada par ou span condicional por texto fixo, sem breakpoint. ApprovalCard.tsx:331-332 → Whitelist; 345-346 → Blacklist. IncidentsPage.tsx:256: '<span className="hidden xs:inline">Novo</span> Incidente' → Novo Incidente. OrdersTable.tsx:69-70 → Pedidos Recentes, o mesmo título já usado no estado vazio (linha 53). BatchActionsToolbar.tsx:246 e 256: tirar a classe 'hidden xs:inline' dos spans WhatsApp e Links.
* Arquivos: src/pages/approvals/ApprovalCard.tsx, src/pages/IncidentsPage.tsx, src/components/dashboard/OrdersTable.tsx, src/components/dashboard/BatchActionsToolbar.tsx
* Aceite: grep -rnE '\bxs:(inline|hidden)' src --include=*.tsx retorna 0 linhas (hoje 9); em /approvals a 375 e 1366 px os botões mostram Whitelist e Blacklist; em / a 375 px, com 1 pedido selecionado, a barra tem scrollWidth menor ou igual a clientWidth e mostra WhatsApp e Links
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E022 — Fazer o detalhe do pedido caber na largura do celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O topo da janela de detalhe põe título, código, Rastrear, Copiar e situação numa linha que não quebra. Ela alarga a janela inteira: 618 px de conteúdo em 341 px visíveis, 277 px de vazamento que arrastam todos os blocos.
* Usuário percebe: No celular, endereços e botões aparecem cortados à direita, e Rastrear e a situação do pedido ficam fora da tela.
* Evidência: src/components/orders/orderDetail/OrderDetailHeader.tsx:14,15,17,18,21,24; src/components/orders/OrderDetailModal.tsx:34. Contagem: 1 cabeçalho sem quebra; 277 px de vazamento medidos em 375 px
* Mudança: OrderDetailHeader.tsx:14: 'flex items-center justify-between' → 'flex flex-wrap items-center justify-between gap-3 sm:flex-nowrap'. Linha 15: 'flex items-center gap-3' → 'flex min-w-0 items-center gap-3'. Linha 17: div sem classe → 'min-w-0'. Linha 18: 'text-xl' → 'text-xl break-all'. Linha 21: acrescentar 'break-all'. Linha 24: 'flex items-center gap-2' → 'flex flex-wrap items-center gap-2 sm:shrink-0 sm:flex-nowrap'. A partir de 640 px o código quebra dentro da própria coluna e as ações ficam ao lado. O tamanho do título e o espaço do X ficam para as etapas próprias.
* Arquivos: src/components/orders/orderDetail/OrderDetailHeader.tsx
* Aceite: Em /orders a 375×812, com um detalhe aberto cujo código tem 36 caracteres, document.querySelector('[role=dialog]').scrollWidth é menor ou igual a clientWidth e o botão Rastrear está inteiro na tela; a 1366 px título e ações seguem na mesma linha
* Impacto: A · Esforço: P · Risco: B
* Depende de: E001
* Status: [ ]

### E023 — Manter Continuar e Confirmar Pedido visíveis no Novo Pedido

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Na cotação, 3 botões numa linha sem quebra alargam a janela para 453 px em 341 px visíveis no celular. No preenchimento, o rodapé rola junto com os campos: na etapa 4 há 1.295 px de conteúdo para 730 px visíveis a 1366 px.
* Usuário percebe: No celular, o botão que gera a cobrança, o prazo da cotação e os endereços aparecem cortados. Na última etapa, é preciso rolar até o fim para descobrir como avançar.
* Evidência: src/components/orders/newOrder/QuotedStep.tsx:120; src/components/orders/newOrder/NewOrderFormView.tsx:136; src/components/orders/NewOrderDialog.tsx:78,139; src/components/ui/dialog.tsx:40. Contagem: 2 rodapés; 112 px de vazamento na cotação em 375 px; etapa 4 com 1.333 px em 771 px visíveis no celular
* Mudança: QuotedStep.tsx:120: 'flex justify-end gap-2 pt-2' → 'flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end' (no celular, Confirmar Pedido fica em cima e Voltar embaixo). NewOrderFormView.tsx:136: 'flex justify-between gap-2 pt-2' → 'sticky -bottom-4 z-10 -mx-4 flex justify-between gap-2 border-t bg-background px-4 py-3 sm:-bottom-6 sm:-mx-6 sm:px-6'; os valores negativos compensam o p-4 sm:p-6 da janela. Não usar margem negativa embaixo: logo depois do formulário vem o aviso de rascunho salvo, e o rodapé o cobriria.
* Arquivos: src/components/orders/newOrder/QuotedStep.tsx, src/components/orders/newOrder/NewOrderFormView.tsx
* Aceite: Em /orders com Novo Pedido aberto: a 375×812, na cotação, o [role=dialog] tem scrollWidth menor ou igual a clientWidth; a 1366×768 e 375×812, na etapa 4 e sem rolar, o botão Obter Cotação está inteiro dentro da área visível da janela; rolando até o fim, o rodapé não cobre o aviso de rascunho salvo; sed -n 136p src/components/orders/newOrder/NewOrderFormView.tsx mostra a classe sticky
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E024 — Trazer os botões do perfil do motorista para dentro da janela

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A janela corta o que passa de 90% da altura da tela, mas o miolo tem altura calculada sem contar cabeçalho, abas e rodapé. A 1366×768 a janela termina em 730 px e os botões ficam entre 741 e 785 px. Acima de 640 px ainda sobra uma moldura vazia de 24 px nos 4 lados.
* Usuário percebe: Abre o perfil do motorista e não vê Aprovar, Whitelist, Bloquear nem Blacklist, e não há rolagem que os alcance. A faixa colorida do topo flutua longe da borda.
* Evidência: src/components/drivers/DriverProfileModal.tsx:58,60,109,125,142; src/components/ui/dialog.tsx:40. Contagem: até 4 botões fora da janela a 1366×768; em 375×812 a janela termina em 771 px e os botões ficam entre 904 e 1000 px
* Mudança: DriverProfileModal.tsx:58: 'max-w-3xl max-h-[90vh] overflow-hidden p-0' → 'flex max-w-3xl max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:p-0'. Linha 61 (cabeçalho): acrescentar 'shrink-0'. Linha 109 (Tabs): 'flex-1 overflow-hidden' → 'flex min-h-0 flex-1 flex-col'. Linha 110 (abas): acrescentar 'shrink-0'. Linha 125: 'overflow-y-auto max-h-[calc(90vh-280px)] p-6' → 'min-h-0 flex-1 overflow-y-auto p-4 sm:p-6'. Linha 142 (rodapé): acrescentar 'shrink-0'.
* Arquivos: src/components/drivers/DriverProfileModal.tsx
* Aceite: grep -c '90vh-280px' src/components/drivers/DriverProfileModal.tsx retorna 0 (hoje 1); em /drivers a 1366×768 e 375×812, com o perfil aberto, nas 4 abas a base de cada botão do rodapé é menor ou igual à base da janela; a 1366 px o padding calculado da janela é 0px
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E025 — Impedir que as janelas de alerta abram sozinhas

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Quando um canal está ligado sem destinatário, o primeiro cartão desse canal já nasce com o formulário aberto. São 4 canais, então até 4 janelas podem se empilhar; no teste, com 3 configurações, 2 abriram ao carregar. Depois de fechadas, o botão Configurar só rola a página.
* Usuário percebe: Entra em Configurações de Alertas e encontra janelas abertas que não pediu; ao fechar, o botão Configurar parece não fazer nada.
* Evidência: src/pages/alert-configurations/AlertConfigCard.tsx:51,71-77,127,149,322; src/pages/AlertConfigurationsPage.tsx:126-133,291,341-343; src/pages/__tests__/AlertConfigurationsPage.banner.test.tsx:86,92-108; supabase/migrations/20261122130100_geo_foundation.sql:543. Contagem: 1 estado inicial aberto por cartão pendente; 2 janelas vistas ao carregar
* Mudança: AlertConfigCard.tsx:51: useState(focoChannel !== null) → useState(false); no efeito das linhas 71-77, quando focoChannel vier preenchido, chamar setIsEditing(true) além de rolar. Criar no cartão a propriedade opcional onFocoConcluido e chamá-la logo depois de cada setIsEditing(false) (127, 149 e 322). AlertConfigurationsPage.tsx: criar o estado canalEmFoco (null ao carregar); linha 290-292: o link com href → <Button variant="warning" size="sm" onClick> que grava pendingChannels[0]; linhas 341-343: passar focoChannel só ao cartão do canalEmFoco e passar onFocoConcluido={() => setCanalEmFoco(null)}, para o botão funcionar de novo depois de fechar. Atualizar os 2 testes: o da linha 77, que exige um link com href, passa a conferir que não há janela ao carregar, que Configurar é botão e que o cartão existe; o da linha 92 clica em Configurar antes de esperar o formulário e o foco no campo.
* Arquivos: src/pages/alert-configurations/AlertConfigCard.tsx, src/pages/AlertConfigurationsPage.tsx, src/pages/__tests__/AlertConfigurationsPage.banner.test.tsx
* Aceite: grep -c 'useState(focoChannel' src/pages/alert-configurations/AlertConfigCard.tsx retorna 0 (hoje 1); em /alert-configurations a 1366 px, com 2 canais ligados sem destino, há 0 elementos role=dialog ao carregar; clicar em Configurar abre exatamente 1, e fechar e clicar de novo abre 1 outra vez
* Impacto: A · Esforço: P · Risco: M
* Depende de: —
* Status: [ ]

### E026 — Quebrar em linhas os cabeçalhos que vazam no celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Doze telas põem título e botões numa linha que não quebra. A 375 px o conteúdo passa da tela em 181 px no Monitoramento de Cache, 79 px na Mensageria, 69 px em Configurações de Alertas, 64 px na Fila de Jobs, 49 px em Relatórios e 43 px na Telemetria; nas demais, o texto do botão sai da borda ou o botão é cortado.
* Usuário percebe: No celular, 'Atualizar Tudo', 'Bloquear IP', 'PDF' e 'Nova config.' ficam cortados ou fora da tela, o período de Relatórios mostra só a letra 'Ú' e títulos quebram em até 4 linhas.
* Evidência: src/pages/CacheMonitoringPage.tsx:120,125; src/pages/JobQueuePage.tsx:178; src/pages/SystemHealthPage.tsx:138; src/pages/AlertConfigurationsPage.tsx:240; src/pages/alert-configurations/AlertConfigCard.tsx:388,416,431,442; src/pages/ReportsPage.tsx:134,136,260; src/pages/RateLimitDashboardPage.tsx:130; src/pages/messagingSettings/LedgerTab.tsx:20. Contagem: 12 telas; as outras linhas são ErrorMonitoringPage 275, WebhooksPage 156, IPWhitelistPage 180, RolesPage 178 e ContractVersionUsagePanel 43
* Mudança: Cabeçalho de página (SystemHealth 138, Cache 120, JobQueue 178, ErrorMonitoring 275, Webhooks 156, AlertConfigurations 240, RateLimit 130, Roles 178): 'flex items-center justify-between' → 'flex flex-wrap items-center justify-between gap-3', padrão já usado em AdminTelemetriaPage, e 'shrink-0' nos botões. Grupo de ações do Cache (125) e do IP Whitelist (180): acrescentar 'flex-wrap'. Relatórios: 134 'flex items-center gap-3' → 'flex flex-wrap items-center gap-2 sm:gap-3'; 136 'w-[180px]' → 'w-[180px] shrink-0'; 260 acrescentar 'max-w-full justify-start overflow-x-auto'. Cabeçalho de cartão: AlertConfigCard 388 'flex items-start justify-between' → 'flex flex-wrap items-start justify-between gap-3', 389 'space-y-2' → 'min-w-0 flex-1 basis-60 space-y-2' (sem isso a descrição longa jogaria os botões para a segunda linha também no computador), 416 acrescentar 'flex-wrap', 431 e 442 remover 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100 group-focus-within:opacity-100 transition-opacity' (os 2 botões invisíveis reservam espaço); ContractVersionUsagePanel 43 'flex flex-row items-center justify-between gap-4 space-y-0' → 'flex flex-col items-start gap-3 space-y-0 sm:flex-row sm:items-center sm:justify-between'; LedgerTab 20 'flex flex-row items-center justify-between gap-3 space-y-0' → 'flex flex-col items-start gap-3 space-y-0 sm:flex-row sm:items-center sm:justify-between'.
* Arquivos: src/pages/CacheMonitoringPage.tsx, src/pages/JobQueuePage.tsx, src/pages/AlertConfigurationsPage.tsx, src/pages/alert-configurations/AlertConfigCard.tsx, src/pages/ReportsPage.tsx, src/pages/RateLimitDashboardPage.tsx, src/pages/messagingSettings/LedgerTab.tsx, src/components/admin/telemetry/ContractVersionUsagePanel.tsx, src/pages/*Page.tsx
* Aceite: A 375 px, em /cache-monitoring, /job-queue, /system-health, /error-monitoring, /webhooks, /alert-configurations, /reports, /ip-whitelist, /rate-limiting, /roles, /telemetria e na aba do ledger de /settings/messaging, nenhum botão do cabeçalho tem scrollWidth maior que clientWidth nem borda direita além de 375 px; em /reports o seletor mostra 'Últimos 7 dias' inteiro; a 1366 px título e ações seguem na mesma linha
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

### E027 — Empilhar as linhas de IP e fazer as abas do Rate Limiting caberem no celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Nas listas de IP, texto e controles dividem uma linha que não quebra. A 375 px, no IP Whitelist os controles vão até 495 px num cartão que termina em 326 px, nas 25 linhas testadas; no Rate Limiting, a lixeira é cortada e a barra de abas mede 470 px.
* Usuário percebe: No celular não vê o liga/desliga, o editar nem o excluir de nenhum IP; o motivo do bloqueio vira uma coluna fina; e não percebe que existe a aba Logs Recentes.
* Evidência: src/pages/IPWhitelistPage.tsx:222,224,228,229,238; src/pages/RateLimitDashboardPage.tsx:255; src/pages/RateLimitDashboardPage.tsx:273,278; src/pages/RateLimitDashboardPage.tsx:296,302; src/pages/RateLimitDashboardPage.tsx:361,367. Contagem: 3 listas com o mesmo defeito (a da aba Whitelist do Rate Limiting está NÃO VERIFICADO VISUALMENTE) e 1 barra de 3 abas
* Mudança: Linhas das 3 listas (IPWhitelist 222, RateLimit 296 e 361): 'flex items-center justify-between p-4' → 'flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between'. Bloco de texto (IPWhitelist 224 e 228; RateLimit 298, 302, 363 e 367): acrescentar 'min-w-0', e o endereço de IP recebe 'break-all'. IPWhitelist 229: 'flex items-center gap-2' → 'flex flex-wrap items-center gap-2'. Controles (IPWhitelist 238; RateLimit 311 e 375): acrescentar 'self-end md:self-auto'. RateLimit 273: 'flex items-center justify-between' → 'flex flex-col gap-3 md:flex-row md:items-center md:justify-between'; 278: 'w-64' → 'w-full md:w-64'. RateLimit 255: <TabsList> → <TabsList className="max-w-full justify-start overflow-x-auto">, e os 3 ícones das abas (257, 261, 265) com 'hidden sm:block'.
* Arquivos: src/pages/IPWhitelistPage.tsx, src/pages/RateLimitDashboardPage.tsx
* Aceite: A 375×812: em /ip-whitelist nenhum botão da lista passa de 351 px à direita e #main-content tem scrollWidth igual a clientWidth; em /rate-limiting todo botão 'Desbloquear IP' termina em 326 px ou menos e a barra de abas termina em 351 px ou menos, com Logs Recentes alcançável por rolagem dentro dela; a 1366 px as linhas seguem em uma linha
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E028 — Trazer Editar e Excluir das regras de risco para dentro da tela

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: No celular, o nome longo da regra alarga o cartão além da tela: Editar fica entre 373 e 417 px e Excluir entre 425 e 469 px, numa tela de 375 px. No topo, 'Nova Regra' é espremido em 84 px e o texto vaza do botão.
* Usuário percebe: Não encontra os botões de editar e excluir em nenhuma regra, e o botão de criar aparece cortado.
* Evidência: src/pages/RiskRulesPage.tsx:194,206; src/pages/RiskRulesPage.tsx:264; src/pages/RiskRulesPage.tsx:273; src/pages/RiskRulesPage.tsx:318. Contagem: 2 botões fora da tela por regra; 88 px de rolagem lateral em 375 px
* Mudança: Linha 264: 'grid gap-4' → 'grid grid-cols-1 gap-4' (a coluna passa a respeitar a largura e o nome volta a encurtar com reticências). Linha 273: 'flex items-start justify-between gap-4' → 'flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4'. Linha 274: 'flex-1 min-w-0' → 'w-full min-w-0 sm:flex-1'. Linha 194: 'flex items-center justify-between' → 'flex flex-wrap items-center justify-between gap-3'. Linha 206: 'gap-2' → 'shrink-0 gap-2'.
* Arquivos: src/pages/RiskRulesPage.tsx
* Aceite: Em /risk-rules a 375 px, #main-content tem scrollWidth igual a clientWidth, todo botão 'Excluir regra' termina em 351 px ou menos e 'Nova Regra' tem scrollWidth menor ou igual a clientWidth; grep -c 'grid grid-cols-1 gap-4"' src/pages/RiskRulesPage.tsx retorna 1
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E029 — Fazer filtros e ações da fila de jobs caberem na tela

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A 375 px, 4 dos 5 filtros de status ficam mais estreitos que o próprio texto (70 px de texto em 50 px de botão, por exemplo). A 1366 px, a tabela mede 1.037 px numa área de 1.012 px, porque a coluna Erro aceita até 320 px.
* Usuário percebe: No celular lê 'PendentesProcessandoCompletosFalhados' embolado e não sabe onde tocar. No computador, o título 'Ações' aparece cortado e o botão de reenviar um job fica na beirada.
* Evidência: src/pages/JobQueuePage.tsx:344; src/pages/JobQueuePage.tsx:429; src/pages/JobQueuePage.tsx:408; src/index.css:348. Contagem: 4 de 5 botões menores que o texto em 375 px; 25 px de sobra na tabela em 1366 px
* Mudança: Linha 344: 'flex gap-2' → 'flex flex-wrap gap-2', com 'shrink-0' nos 5 botões. Linha 429: 'max-w-xs text-xs text-destructive' → 'max-w-[220px] text-xs text-destructive'; o texto completo do erro continua na dica do TruncateText da linha 430.
* Arquivos: src/pages/JobQueuePage.tsx
* Aceite: sed -n 344p src/pages/JobQueuePage.tsx mostra flex-wrap; em /job-queue a 375 px nenhum botão de filtro tem scrollWidth maior que clientWidth; a 1366 px, com ao menos 1 job com erro longo, a caixa da tabela tem scrollWidth igual a clientWidth
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E030 — Fazer a tabela de pedidos do painel caber na coluna em 1366 px

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A tabela mede 1.019 px dentro de uma coluna de 700 px: 319 px ficam escondidos, sem pista de que dá para rolar. ETA, Valor e Ações, 3 das 8 colunas, somem da vista.
* Usuário percebe: No painel, não vê o valor do pedido nem o botão de detalhes, e o endereço aparece cortado no meio.
* Evidência: src/components/dashboard/ordersTable/OrdersTableDesktop.tsx:68,75; src/components/dashboard/ordersTable/OrdersTableDesktop.tsx:81-92; src/components/dashboard/ordersTable/OrdersTableDesktop.tsx:136,155; src/components/dashboard/ordersTable/OrdersTableDesktop.tsx:206; src/components/dashboard/ordersTable/OrdersTableDesktop.tsx:210-241; src/pages/DashboardRedesigned.tsx:395. Contagem: 8 colunas com p-4; 3 fora da vista em 1366 px. Parte da largura medida vem do código fictício de 36 caracteres; em 1920 px cabe
* Mudança: Nas 8 células de título e nas 8 do corpo: 'p-4' → 'px-3 py-2'. Coluna Motorista (título na linha 225 e célula na 136): 'hidden lg:table-cell' → 'hidden min-[1800px]:table-cell'. Coluna Destino (título na linha 231 e célula na 152): 'hidden xl:table-cell' → 'hidden min-[1600px]:table-cell'. Sem tirar as duas, a tabela ainda pediria cerca de 840 px na coluna de 700; nome do motorista e endereço continuam no cartão que abre ao pousar o mouse e no detalhe. Coluna Pedido (linhas 83-92): a div ganha 'min-w-0 max-w-[160px]', o link do código 'block truncate' e o nome do cliente 'truncate' com title. Linha 155: 'truncate max-w-[200px]' → 'truncate max-w-[140px]' (o title já existe).
* Arquivos: src/components/dashboard/ordersTable/OrdersTableDesktop.tsx
* Aceite: grep -cE '\bp-4\b' src/components/dashboard/ordersTable/OrdersTableDesktop.tsx retorna 0; em / a 1366×768, com pedidos carregados, a caixa overflow-x-auto da tabela tem scrollWidth menor ou igual a clientWidth e o botão 'Ver detalhes do pedido' está inteiro nela; a 1920 px as 8 colunas aparecem
* Impacto: A · Esforço: M · Risco: B
* Depende de: E002
* Status: [ ]

### E031 — Empilhar os botões e limitar a altura da Fila de Aprovação do painel

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Na coluna de 338 px, os botões dividem a linha com os dados e 'Rejeitar' é desenhado sobre os fatores de risco, em 4 de 4 itens vistos. A fila também não tem limite de altura: chega a 3.158 px, enquanto o painel de Alertas logo abaixo para em 400 px.
* Usuário percebe: O motivo do risco fica ilegível justamente ao lado de Rejeitar e Aprovar, e sobra uma coluna inteira em branco sob os Pedidos enquanto a fila continua descendo.
* Evidência: src/components/dashboard/ApprovalQueue.tsx:58,87,90; src/components/dashboard/ApprovalQueue.tsx:115,128-148; src/components/dashboard/ApprovalQueue.tsx:187; src/components/dashboard/AlertsPanel.tsx:161; src/pages/DashboardRedesigned.tsx:395. Contagem: sobreposição em 4 de 4 itens a 1366 px (não ocorre em 1920 px); área vazia de 1.226 px de altura
* Mudança: ApprovalQueue.tsx: tirar o bloco showActions (linhas 128-148) da coluna da direita e colocá-lo depois do fechamento do flex da linha 58, trocando 'flex items-center gap-2' por 'mt-3 flex justify-end gap-2'. Linha 90: 'text-xs' → 'text-xs whitespace-nowrap'. Linha 187: 'divide-y divide-border/50' → 'divide-y divide-border/50 max-h-[400px] overflow-y-auto', o mesmo limite do painel de Alertas. Todos os itens continuam na lista, por rolagem.
* Arquivos: src/components/dashboard/ApprovalQueue.tsx
* Aceite: Em / a 1366×768, com 19 aprovações, nenhum botão da fila cruza a caixa dos textos de fator de risco e a fila inteira mede 560 px ou menos; sed -n 187p src/components/dashboard/ApprovalQueue.tsx mostra max-h-[400px]
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E032 — Alinhar fechar e rodapé de todas as janelas

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O X de fechar fica a 53 px da borda, em vez de 26, e cai sobre o título ou o selo, porque nada reserva espaço para ele. O rodapé dos formulários para 24 px antes da base da janela e, em Editar contato, cobre 9 px do último campo. O X ainda é anunciado em inglês ('Close').
* Usuário percebe: O X aparece em cima da situação do pedido ou do título, os botões de salvar flutuam com uma faixa vazia embaixo e o último campo parece cortado.
* Evidência: src/components/ui/dialog.tsx:51,53,61,70; src/components/ui/sheet.tsx:60,62,71; src/components/orders/orderDetail/OrderDetailHeader.tsx:55; src/pages/ContactsPage.tsx:320; src/components/ui/__tests__/dialog.mobile.test.tsx:44; e2e/navegacao-voltar-navegador.e2e.ts:175,181. Contagem: 2 componentes base; 17 arquivos usam DialogFooter; 2 ocorrências de Close
* Mudança: dialog.tsx:51 e sheet.tsx:60: 'absolute right-4 top-4' → 'absolute right-1 top-1 z-20 inline-flex h-11 w-11 items-center justify-center'. dialog.tsx:53 e sheet.tsx:62: Close → Fechar janela (só 'Fechar' repetiria o nome do botão de rodapé que várias janelas já têm). dialog.tsx:61 e sheet.tsx:71 (cabeçalhos): acrescentar 'pr-8'. dialog.tsx:70: 'sticky bottom-0 z-10' → 'sticky -bottom-4 z-10 sm:-bottom-6', que compensa o p-4 sm:p-6 da janela e encosta o rodapé na base. Ajustar o que depende dos valores antigos: dialog.mobile.test.tsx:44 espera '-bottom-4' e as linhas 175 e 181 do teste de navegação procuram 'Fechar janela'; na linha 102 de e2e/fluxo-pedidos.e2e.ts, acrescentar exact: true à busca por 'Fechar', para não achar dois botões.
* Arquivos: src/components/ui/dialog.tsx, src/components/ui/sheet.tsx, src/components/ui/__tests__/dialog.mobile.test.tsx, e2e/navegacao-voltar-navegador.e2e.ts, e2e/fluxo-pedidos.e2e.ts
* Aceite: grep -rn '>Close<' src/components/ui retorna 0 linhas; em /contacts a 1366 px, no Editar contato, a base do rodapé fica a 1 px ou menos da base da janela e o topo dele fica abaixo do campo Tipo; em /orders a 375 e 1366 px, com um detalhe aberto, o retângulo do X não cruza o do título nem o do selo
* Impacto: M · Esforço: P · Risco: M
* Depende de: —
* Status: [ ]

### E033 — Tirar o botão de ajuda de cima do texto da busca e abrir a ajuda só no clique

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O botão '?' é esticado para 44 px e o desenho dele cai a 40 px da borda, mas o campo só reserva 36 px: ele cobre o fim do texto. O quadro de ajuda abre sozinho ao tocar no campo, tem 545 px de altura e espreme 6 operadores em 3 colunas de um campo de cerca de 250 px.
* Usuário percebe: Um '?' por cima das últimas letras da busca e, ao clicar para digitar, um quadro alto com textos cortados sobre os primeiros resultados.
* Evidência: src/components/ui/search-help-tooltip.tsx:40,46; src/components/ui/search-help-tooltip.tsx:55,61,69; src/components/ui/search-help-tooltip.tsx:28,38,39; src/index.css:342-348; src/pages/DriversPage.tsx:201. Contagem: 1 componente usado em 8 telas
* Mudança: search-help-tooltip.tsx:46: 'absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4' → 'absolute right-0 top-1/2 -translate-y-1/2 inline-flex h-10 w-11 items-center justify-center', com aria-label 'Ajuda da busca' e aria-expanded={showHelp}. Linha 40: 'pl-9 pr-9' → 'pl-9 pr-11'. Linha 55: '(showHelp || (isFocused && !value))' → 'showHelp', removendo o estado isFocused e os eventos das linhas 28, 38 e 39. Linha 61: acrescentar 'max-h-[60vh] overflow-y-auto'. Linha 69: 'grid-cols-2 sm:grid-cols-3' → 'grid-cols-[repeat(auto-fit,minmax(11rem,1fr))]' (1 coluna em campo estreito, 3 em campo largo). DriversPage.tsx:201: 'Buscar por nome, telefone, placa... (? para ajuda)' → 'Buscar por nome, telefone, placa...'.
* Arquivos: src/components/ui/search-help-tooltip.tsx, src/pages/DriversPage.tsx
* Aceite: grep -cE 'isFocused|pr-9' src/components/ui/search-help-tooltip.tsx retorna 0; em /drivers, /incidents e /evaluations a 375 px, o padding direito calculado do campo é 44px e o botão mede 44 px de largura; em /permissions a 1366 px, focar o campo não abre o quadro e clicar em '?' abre um quadro sem texto cortado
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

## Onda 2 — Fundação

### E034 — Escurecer os tons de status usados como texto

* Onda: 2 Fundação
* Tipo: Correção
* Problema: As cores de status foram feitas para fundo e são usadas também como texto. No tema claro o texto de alerta fica com contraste 2,14:1 sobre o cartão, e no escuro o de erro fica com 3,88:1 e o roxo de destaque com 3,28:1; o mínimo de leitura é 4,5:1. São 1.096 usos dessas cores como texto.
* Usuário percebe: Avisos em amarelo quase somem no fundo branco e mensagens de erro ficam apagadas no tema escuro. Depois, dá para ler sem esforço nos dois temas, e botões e fundos continuam com a cor de hoje.
* Evidência: src/index.css:99,102,104,106,110,213,216,222; tailwind.config.ts:58; src/pages/SLADashboardPage.tsx:132,169,231,374; src/pages/SystemHealthPage.tsx:53; src/pages/DeliveryMetricsPage.tsx:31; src/pages/ProfilePage.tsx:302,346; src/pages/PasswordResetApprovalsPage.tsx:78; contagem fora de testes: text-destructive 357, text-primary 307, text-success 188, text-warning 169, text-info 55, text-accent 20
* Mudança: 1) Em src/index.css, no tema claro: criar --primary-text 217 91% 43%, --destructive-text 0 72% 41%, --info-text 199 89% 30%, --accent-text 262 83% 54%; mudar --success-text de 142 71% 28% para 142 71% 25%; manter --warning-text 38 92% 25%. No tema escuro: criar --primary-text 217 91% 64%, --destructive-text 0 72% 63%, --info-text 199 89% 45%, --accent-text 262 83% 70%; manter --success-text 142 71% 55% e --warning-text 38 92% 65%. 2) Em tailwind.config.ts, dentro de theme.extend, criar textColor com primary, destructive, success, warning, info e accent, cada um com DEFAULT hsl(var(--<nome>-text)); isso troca só a classe text-<nome> e deixa bg-, border-, fill- e text-<nome>-foreground como estão. Nenhuma tela muda de classe. 3) Em src/__tests__/contraste-tokens.test.ts, incluir os seis tokens -text contra background e card na lista de pares.
* Arquivos: src/index.css, tailwind.config.ts, src/__tests__/contraste-tokens.test.ts
* Aceite: rg -c '^\s*--(primary|destructive|success|warning|info|accent)-text:' src/index.css = 12 (hoje 4); rg -c 'textColor' tailwind.config.ts = 1 (hoje nenhum); npx vitest run src/__tests__/contraste-tokens.test.ts passa com os pares novos em 4,5:1 ou mais nos dois temas
* Impacto: A · Esforço: P · Risco: M
* Depende de: —
* Status: [ ]

### E035 — Corrigir o texto do botão principal no tema escuro e no hover

* Onda: 2 Fundação
* Tipo: Correção
* Problema: No tema escuro uma regra avulsa escurece o azul do botão principal, mas o texto continua azul-marinho: contraste de 3,31:1, abaixo do mínimo de 4,5:1. Ao passar o mouse o fundo clareia e o contraste cai para 4,3:1 no claro e 4,2:1 no escuro; no botão verde, para 3,91:1.
* Usuário percebe: No tema escuro o texto de botões como Novo Pedido parece apagado, e some mais um pouco quando o mouse passa por cima. Depois, o texto fica nítido parado e com o mouse em cima.
* Evidência: src/index.css:6,7,202; src/components/ui/button.tsx:19,29; src/components/ui/badge.tsx:12; src/components/dashboard/AIRouteChatbot.tsx:126; src/components/ui/swipeable-list.tsx:160; contagem: 21 pares bg-primary com text-primary-foreground em 13 arquivos e 11 linhas com hover em 90%
* Mudança: 1) Apagar em src/index.css a regra .dark .bg-primary (hoje fundo hsl(217 91% 48%)) e o comentário dela: o fundo volta a ser --primary e o contraste sobe de 3,31:1 para 4,93:1. 2) Trocar hover:bg-primary/90 por hover:bg-primary/95 (4,67:1 no claro e 4,54:1 no escuro) e hover:bg-success/90 por hover:bg-success (4,58:1), nas 11 linhas. A classe hover:bg-success precisa ficar escrita: sem ela, o hover azul do botão padrão venceria e o botão verde ficaria azul com o mouse em cima. 3) Em src/components/ui/swipeable-list.tsx, o par text-white com bg-primary passa a text-primary-foreground, porque sem a regra o branco perderia contraste no escuro. O hover do botão vermelho não muda: já passa de 4,5:1.
* Arquivos: src/index.css, src/components/ui/button.tsx, src/components/ui/badge.tsx, src/components/ui/swipeable-list.tsx, src/components/ui/floating-action-button.tsx, src/components/dashboard/AIRouteChatbot.tsx, src/pages/LiveMapPage.tsx, src/pages/*
* Aceite: rg -c '^\.dark \.bg-primary' src/index.css não devolve nada (hoje 1); rg -n 'hover:bg-(primary|success)/90' src -g '*.ts' -g '*.tsx' -g '!*.test.*' -g '!**/__tests__/**' devolve 0 linhas (hoje 11); em /orders a 1440 px no tema escuro, o botão Novo Pedido tem contraste de texto de 4,5:1 ou mais, parado e com o mouse em cima
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E036 — Tornar visível a borda dos campos e o trilho da chave

* Onda: 2 Fundação
* Tipo: Correção
* Problema: A borda de campos, listas de escolha e áreas de texto usa a mesma cor das divisórias e tem contraste de 1,24:1 com o cartão no tema claro e 1,25:1 no escuro; o mínimo para um controle é 3:1. O trilho da chave desligada usa essa mesma cor.
* Usuário percebe: É difícil ver onde começa e termina um campo vazio, e a chave desligada parece uma mancha no fundo. Depois, todo campo tem contorno claro.
* Evidência: src/index.css:114,228; src/components/ui/input.tsx:11; src/components/ui/select.tsx:20; src/components/ui/textarea.tsx:11; src/components/ui/switch.tsx:12; src/components/ui/toggle.tsx:13; contagem: 2 valores de token alimentam os 5 componentes de formulário. NÃO VERIFICADO VISUALMENTE
* Mudança: Em src/index.css mudar só o token --input: no tema claro de 214 32% 91% para 214 32% 58% (3,31:1 no cartão e 3,09:1 no fundo da página) e no escuro de 217 33% 17% para 217 33% 42% (3,05:1 e 3,2:1). O token --border, das divisórias e cartões, continua igual. Os quatro valores de --input do modo de alto contraste não mudam.
* Arquivos: src/index.css
* Aceite: rg -n '^\s*--input: (214 32% 58%|217 33% 42%);' src/index.css devolve 2 linhas (hoje 0); rg -c '^\s*--border: (214 32% 91%|217 33% 17%);' src/index.css = 2, igual a hoje; em /preferences a 1440 px, a borda da chave ou campo tem contraste de 3:1 ou mais nos dois temas
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E037 — Usar as cores do tema na conversa com o motorista

* Onda: 2 Fundação
* Tipo: Correção
* Problema: Os selos e avisos da conversa com o motorista usam tons claros fixos do Tailwind em 11 linhas de 2 arquivos, sem versão para o tema claro. No tema claro o texto verde de Entregue fica com 1,67:1 e o amarelo com 1,49:1, contra o mínimo de 4,5:1.
* Usuário percebe: No detalhe do pedido, no tema claro, os selos Enviada, Entregue e Lida e o aviso de prazo da conversa ficam quase invisíveis. Depois, dá para ler o estado de cada mensagem.
* Evidência: src/components/orders/orderDetail/CommunicationSection.tsx:30,31,32,37,54,72,118; src/components/orders/orderDetail/ManualMessageComposer.tsx:95,96,127,129; contagem: 7 + 4 = 11 linhas. Selo verde visto na tela; os avisos em amarelo não foram vistos renderizados
* Mudança: Em CommunicationSection: entregue e lida passam de emerald para border-success/30 bg-success/15 text-success; enviada passa de sky para border-info/30 bg-info/15 text-info; aguardando ou vencida passa de amber para border-warning/30 bg-warning/15 text-warning; os ícones de :54 passam a text-info e text-success. Em ManualMessageComposer: a caixa de :95 passa de border-amber-500/40 bg-amber-500/10 para border-warning/40 bg-warning/10; o texto de :96 passa de text-amber-300 para text-foreground; :127 passa a text-success e :129 a text-warning. Textos e comportamento não mudam.
* Arquivos: src/components/orders/orderDetail/CommunicationSection.tsx, src/components/orders/orderDetail/ManualMessageComposer.tsx
* Aceite: grep -nE '(emerald|sky|amber)-[0-9]' src/components/orders/orderDetail/CommunicationSection.tsx src/components/orders/orderDetail/ManualMessageComposer.tsx devolve 0 linhas (hoje 11); com um pedido que tenha mensagens, em /orders a 1440 px no tema claro, o selo Entregue tem contraste de 4,5:1 ou mais
* Impacto: A · Esforço: P · Risco: B
* Depende de: E034
* Status: [ ]

### E038 — Devolver contraste a ícones, medalhas e textos apagados

* Onda: 2 Fundação
* Tipo: Correção
* Problema: Há ícones brancos sobre fundos claros em degradê (contraste entre 1,8:1 e 2,6:1) em 6 linhas dos cartões de pedido e de motorista, e 6 medalhas de ranking com o mesmo problema. Além disso, 25 textos ou ícones informativos foram enfraquecidos com transparência de 30% a 90%.
* Usuário percebe: As letras A e B de coleta e entrega, o selo de situação do motorista e o 1º, 2º e 3º lugares mal aparecem, e dicas como a hora do evento parecem desligadas. Depois, tudo isso fica legível.
* Evidência: src/pages/orders/OrderCard.tsx:87,93; src/pages/drivers/DriverCard.tsx:92,93,94,95,96,97,98,100; src/pages/reports/ReportDriversTab.tsx:27,28,29,55; src/pages/heatmap/HeatmapStatsPanel.tsx:117,119,121; src/components/CommandPaletteEnhanced.tsx:99,101,208; src/components/orders/OrderGeoEvents.tsx:139,143; src/pages/profile/AchievementsGallery.tsx:40; src/pages/MetricsPage.tsx:297; contagem: 8 linhas de degradê, 6 de medalha, 25 usos com transparência
* Mudança: 1) OrderCard e DriverCard: bg-gradient-to-br from-X to-Y com text-white vira bg-X com text-X-foreground; no caso cinza do motorista, o ícone passa a text-muted-foreground. A faixa de 4 px no topo do cartão de motorista (linhas 67 a 73) também passa a cor cheia: bg-success, bg-destructive, bg-primary, bg-warning e bg-muted-foreground. 2) Medalhas: 1º lugar bg-warning text-warning-foreground; 2º e 3º bg-secondary text-secondary-foreground; o número continua dizendo a posição. 3) Tirar a transparência: text-muted-foreground/30 a /80 vira text-muted-foreground e text-primary/50 a /90 vira text-primary. 4) AchievementsGallery: tirar opacity-60 da conquista bloqueada e manter o fundo e o cadeado. 5) MetricsPage e DeliveryMetricsPage: o selo com fundo amarelo troca text-white por text-warning-foreground.
* Arquivos: src/pages/orders/OrderCard.tsx, src/pages/drivers/DriverCard.tsx, src/pages/reports/ReportDriversTab.tsx, src/pages/heatmap/HeatmapStatsPanel.tsx, src/components/CommandPaletteEnhanced.tsx, src/pages/profile/AchievementsGallery.tsx, src/pages/MetricsPage.tsx, src/pages/DeliveryMetricsPage.tsx, src/pages/*, src/components/*
* Aceite: rg -oN --no-filename 'text-(muted-foreground|primary)/[3-9]0' src -g '*.ts' -g '*.tsx' -g '!*.test.*' -g '!**/__tests__/**' devolve 0 (hoje 25); rg -n 'from-(success|info|warning) to-(emerald|cyan|amber)' src/pages/orders/OrderCard.tsx src/pages/drivers/DriverCard.tsx devolve 0 (hoje 8); rg -n '(from|to)-(yellow|gray|amber|orange|slate)-[0-9]' src/pages/reports/ReportDriversTab.tsx src/pages/heatmap/HeatmapStatsPanel.tsx devolve 0
* Impacto: M · Esforço: M · Risco: B
* Depende de: E034
* Status: [ ]

### E039 — Trocar a paleta crua do Tailwind pelos tokens de status

* Onda: 2 Fundação
* Tipo: Padronização
* Problema: Além da conversa e das medalhas, restam 88 linhas com cores fixas do Tailwind (amarelo, verde, vermelho, azul, cinza) no lugar das cores do tema; a contagem total hoje é de 105 linhas em 38 arquivos. O mesmo aviso amarelo tem tons diferentes conforme a tela, e o selo de risco de Avaliações é um bloco claro dentro do tema escuro.
* Usuário percebe: Alertas e selos mudam de tom de uma tela para outra, e alguns brilham demais no tema escuro. Depois, cada significado tem uma cor só, nos dois temas.
* Evidência: src/components/ui/timeline-item.tsx:112,122,203,209,238; src/components/admin/telemetry/ContractVersionUsagePanel.tsx:36,87,189,268; src/pages/messagingSettings/ProvidersTab.tsx:293,308,356; src/pages/map-tools/OptimizationTab.tsx:116,139; src/types/driver.ts:140,141,142,143; src/pages/LalamoveQuotaPage.tsx:29,31,248; src/pages/MapsSettingsPage.tsx:96,135,178; src/components/pwa/OfflineIndicator.tsx:15; contagem fora de testes: 181 usos em 105 linhas de 38 arquivos
* Mudança: Aplicar em todas as linhas: amber, yellow e orange viram warning; emerald, green e teal viram success; red e rose viram destructive; blue, sky e cyan viram info; purple, pink e violet viram accent; slate e gray viram muted no fundo e muted-foreground no texto. Fundo claro com texto escuro (exemplo: bg-green-100 text-green-800) vira bg-success/15 text-success; fundo cheio vira bg-warning text-warning-foreground. Apagar as variantes dark: que deixam de ser necessárias. Em src/types/driver.ts: risco baixo bg-success/15 text-success hover:bg-success/25; médio e alto bg-warning/15 text-warning hover:bg-warning/25; crítico bg-destructive/15 text-destructive hover:bg-destructive/25; o texto do selo continua separando médio de alto.
* Arquivos: src/components/ui/timeline-item.tsx, src/components/admin/telemetry/ContractVersionUsagePanel.tsx, src/pages/messagingSettings/ProvidersTab.tsx, src/pages/map-tools/OptimizationTab.tsx, src/pages/HeatmapPage.tsx, src/pages/AdminTelemetriaPage.tsx, src/types/driver.ts, src/lib/roles.ts, src/pages/*, src/components/*
* Aceite: rg -n -P '(?<![\w-])(bg|text|border|border-[lrtb]|from|to|via|ring|fill|stroke|shadow)-(slate|gray|red|orange|amber|yellow|green|emerald|teal|cyan|sky|blue|violet|purple|pink|rose)-[0-9]{2,3}' src -g '*.ts' -g '*.tsx' -g '!*.test.*' -g '!**/__tests__/**' devolve 0 linhas (hoje 105, das quais 17 saem em E037 e E038)
* Impacto: M · Esforço: M · Risco: M
* Depende de: E034, E037, E038
* Status: [ ]

### E040 — Dar um só nome e uma só cor a cada situação de pedido

* Onda: 2 Fundação
* Tipo: Padronização
* Problema: A situação do pedido é definida em 10 lugares diferentes. O pedido a caminho aparece como Em Trânsito, Em Andamento ou Motorista a caminho, e é verde na lista, amarelo no detalhe, violeta no SLA e azul no mapa. No painel e no mapa ainda aparece o código em inglês, como ON_GOING.
* Usuário percebe: O mesmo pedido parece estar em situações diferentes conforme a tela. Depois, nome e cor são iguais em lista, detalhe, painel, relatórios e mapa.
* Evidência: src/components/orders/orderDetail/constantes.ts:9; src/components/dashboard/ordersTable/config.ts:33; src/pages/orders/OrderCard.tsx:15; src/pages/SLADashboardPage.tsx:12,23; src/pages/DeliveryMetricsPage.tsx:18,27; src/components/map/GoogleMapsCanvas.tsx:56,205; src/pages/dashboard/useDashboardDerived.ts:112; src/lib/statusPalette.ts:74,77; contagem: 10 arquivos com mapa próprio, 3 nomes e 5 cores para a mesma situação
* Mudança: 1) Criar src/lib/orderStatus.ts com um mapa único (nome, variante do selo, token de cor) e uma função que devolve o nome em português para qualquer código, inclusive CANCELED e CANCELLED: PENDING Pendente, QUOTED Cotado e ASSIGNING_DRIVER Buscando motorista = warning; MATCHED Motorista atribuído e PICKED_UP Coletado = info; ON_GOING e DELIVERING Em trânsito = success com ponto (hoje o ponto só aparece em ON_GOING); COMPLETED Concluído = success; CANCELLED Cancelado, REJECTED Recusado e EXPIRED Expirado = destructive. 2) Trocar os mapas locais pelos dados desse arquivo nos 10 arquivos; no mapa, usar a cor já resolvida como faz statusColorCss. 3) Mostrar o nome, não o código, em useDashboardDerived.ts:112 e GoogleMapsCanvas.tsx:205. 4) Em src/lib/statusPalette.ts, igualar a cor de reserva ao tema: success de 142 71% 45% para 142 71% 31% e info de 199 89% 48% para 199 89% 37%. Exceção: na linha do tempo do pedido, Motorista a caminho e Em entrega continuam, porque ali são duas etapas seguidas; ela recebe só as cores e o nome Recusado. Atualizar src/components/dashboard/__tests__/OrdersTable.test.tsx (linhas 44, 45 e 54), que cita os nomes antigos.
* Arquivos: src/lib/orderStatus.ts (novo), src/lib/statusPalette.ts, src/lib/lalamoveTimeline.ts, src/components/orders/orderDetail/constantes.ts, src/components/dashboard/ordersTable/config.ts, src/components/map/GoogleMapsCanvas.tsx, src/pages/orders/OrderCard.tsx, src/pages/SLADashboardPage.tsx, src/components/orders/*, src/components/dashboard/*, src/pages/*
* Aceite: rg -n "Em Trânsito|Em Andamento|ON_GOING: 'Em andamento'|Entregando|Atribuindo Motorista|'Atribuído'" src -g '*.ts' -g '*.tsx' -g '!*.test.*' -g '!**/__tests__/**' devolve 0 linhas (hoje 17); rg -c "'142 71% 45%'|'199 89% 48%'" src/lib/statusPalette.ts não devolve nada (hoje 2); o mesmo pedido em trânsito mostra Em trânsito em verde em /orders, no detalhe e em /sla a 1440 px
* Impacto: A · Esforço: M · Risco: M
* Depende de: E034
* Status: [ ]

### E041 — Ligar as cores dos gráficos e do mapa aos tokens

* Onda: 2 Fundação
* Tipo: Padronização
* Problema: Gráficos e mapa usam cores escritas à mão: 47 linhas com código de cor fixo no mapa e na tela de SLA e mais 8 em três telas de métricas. A cor de cada veículo tem 3 definições (o carro é azul no mapa e verde nas métricas), e a pizza de situação pinta pela ordem: sem nenhuma concluída, Canceladas assume a cor de Concluídas.
* Usuário percebe: As cores do gráfico não combinam com as dos selos e trocam de significado, e no tema escuro a caixinha de valores da Telemetria abre branca. Depois, verde é sempre concluído, vermelho é sempre erro e a caixinha acompanha o tema.
* Evidência: src/pages/SLADashboardPage.tsx:252,256,283,290; src/pages/MetricsPage.tsx:20,28; src/components/admin/telemetry/TelemetryCharts.tsx:105,121,130; src/components/map/types.ts:15,16,17,18; src/pages/LiveMapPage.tsx:52,53,54,55; src/pages/DeliveryMetricsPage.tsx:22,23; src/components/map/OrderTrackingMap.tsx:107,108,109,132; src/pages/advancedReports/ReportsPerformanceTab.tsx:67; contagem: 47 linhas no mapa e SLA, 8 nas métricas, 3 mapas de veículo
* Mudança: 1) SLA: #8b5cf6 vira hsl(var(--chart-2)) e #22c55e vira hsl(var(--success)). 2) MetricsPage: risco médio hsl(var(--warning) / 0.6), alto hsl(var(--warning)), crítico hsl(var(--destructive)); no selo de cada nível (:297), texto text-foreground no médio, text-warning-foreground no alto e branco nos demais; lista negra hsl(var(--rose)). 3) Telemetria: Lentas hsl(var(--warning)); Muito Lentas continua hsl(var(--destructive)); Erros hsl(var(--chart-2)), para não repetir o vermelho; os 3 Tooltip sem estilo recebem contentStyle com fundo hsl(var(--card)) e borda 1px solid hsl(var(--border)). 4) Veículos: uma fonte só em src/components/map/types.ts, com o nome do token de cada veículo (moto accent, carro info, van warning, caminhão destructive), da qual saem a cor para HTML, hsl(var(--token)), e a cor resolvida para as linhas do mapa; LiveMapPage:369 troca a classe por style com essa cor e DeliveryMetricsPage usa a mesma fonte; o reserva #00d9ff vira info. 5) Mapa: #22c55e e #10b981 viram success, #f97316 e #f59e0b warning, #38bdf8 e #3b82f6 info, #ef4444 destructive, #6b7280 muted-foreground, #8b5cf6 e #7c3aed accent. O Mapbox não aceita var(): camadas e linhas usam a cor resolvida como em statusColorCss, estendida para accent e muted-foreground (nas linhas de rota de useMapMarkers.ts:285 e :359 e em todo o GoogleMapsCanvas); em markerFactories.ts, a função fade passa a gerar hsla com vírgula quando a cor tem vírgulas, porque hoje mistura vírgula com barra, o que é inválido e apagaria o fundo do marcador; MapLegend troca a emenda de 15 no fim do código de cor por transparência de 0.08. 6) Pizza de situação: cada fatia leva a própria cor: Concluídas success, Canceladas destructive, Outras muted-foreground. A escala de trânsito de mapLayers.ts não muda.
* Arquivos: src/pages/SLADashboardPage.tsx, src/pages/MetricsPage.tsx, src/pages/DeliveryMetricsPage.tsx, src/pages/LiveMapPage.tsx, src/pages/AdvancedReportsPage.tsx, src/pages/advancedReports/ReportsPerformanceTab.tsx, src/components/admin/telemetry/TelemetryCharts.tsx, src/lib/statusPalette.ts, src/components/map/*
* Aceite: rg -n '#(8b5cf6|7c3aed|22c55e|10b981|f59e0b|f97316|ef4444|dc2626|3b82f6|38bdf8|00d9ff|6b7280|94a3b8)' src/components/map src/pages/SLADashboardPage.tsx -g '*.ts' -g '*.tsx' -g '!*.test.*' -g '!**/__tests__/**' devolve 0 linhas (hoje 47); rg -n 'hsl\((45|0|340|210|280),? ' src/pages/MetricsPage.tsx src/pages/DeliveryMetricsPage.tsx src/components/admin/telemetry/TelemetryCharts.tsx devolve 0 (hoje 8); rota, rastro e cerca continuam desenhados em /live-map a 1440 px nos dois temas
* Impacto: M · Esforço: G · Risco: M
* Depende de: E038, E040
* Status: [ ]

### E042 — Reduzir as sombras a três níveis por token

* Onda: 2 Fundação
* Tipo: Padronização
* Problema: Há 159 usos de cinco tamanhos padrão de sombra, 49 sombras coloridas e 11 brilhos escritos à mão, enquanto os três níveis do próprio sistema aparecem só 7 vezes. Dois brilhos usados em cartões nem existem na configuração e não fazem efeito.
* Usuário percebe: Cartões do mesmo tipo parecem flutuar em alturas diferentes e alguns botões têm um halo colorido. Depois, só há três alturas: cartão, menu e janela.
* Evidência: tailwind.config.ts:214,215,216,217; src/components/ui/button.tsx:19,29,36,38; src/components/ui/card.tsx:14,15,16,17,26; src/components/ui/badge.tsx:35,37,39; src/components/ui/motion.tsx:102; src/pages/OrdersPage.tsx:337; src/pages/DriversPage.tsx:128; contagem: shadow-lg 79, sm 28, 2xl 23, xl 16, md 13; coloridas 49; brilhos à mão 11. NÃO VERIFICADO VISUALMENTE
* Mudança: 1) Em tailwind.config.ts, boxShadow, apontar os nomes padrão para os três níveis: sm e DEFAULT para var(--shadow-soft) (cartão); md e lg para var(--shadow-medium) (menu, lista suspensa, dica); xl e 2xl para var(--shadow-strong) (janela, gaveta, botão flutuante). As telas não trocam essas classes. 2) Apagar as classes de sombra colorida (shadow-<cor> com ou sem /NN), os 11 shadow-[...] de badge, button e card e os shadow-glow, shadow-glow-success, shadow-glow-warning e shadow-glow-destructive de card.tsx. 3) Em motion.tsx, o brilho com rgba(var(--primary), 0.3), que é inválido, vira var(--shadow-medium). As classes CSS .glow-* usadas pelo mapa ficam como estão.
* Arquivos: tailwind.config.ts, src/components/ui/button.tsx, src/components/ui/card.tsx, src/components/ui/badge.tsx, src/components/ui/motion.tsx, src/pages/OrdersPage.tsx, src/pages/DriversPage.tsx, src/pages/*, src/components/*
* Aceite: rg -n 'shadow-\[|shadow-glow|shadow-(primary|accent|success|warning|destructive|info|cyan|emerald|amber|rose|orange|purple|red|yellow)(-[0-9]+)?(/[0-9]+)?\b' src -g '*.ts' -g '*.tsx' -g '!*.test.*' -g '!**/__tests__/**' devolve 0 linhas (hoje 50); rg -n 'rgba\(var\(--' src/components/ui/motion.tsx devolve 0 (hoje 1); em /orders a 1440 px, todos os cartões têm o mesmo box-shadow calculado
* Impacto: M · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

### E043 — Nomear as camadas de sobreposição

* Onda: 2 Fundação
* Tipo: Padronização
* Problema: Não existe uma escala que diga o que fica por cima do quê: são 9 valores diferentes em 99 lugares. A barra do topo, a barra inferior, o botão flutuante, as janelas e os avisos usam quase todos o mesmo nível 50, e quem ganha é quem foi desenhado por último; outras 10 linhas usam números avulsos, como 99, 100 e 9999.
* Usuário percebe: Às vezes um botão ou aviso aparece por cima de uma janela aberta ou da navegação. Depois, a ordem é sempre conteúdo, navegação, botão flutuante, janela, aviso e faixa do topo.
* Evidência: tailwind.config.ts:214; src/components/layout/MobileBottomNav.tsx:135,304; src/components/layout/Header.tsx:64; src/components/ui/floating-action-button.tsx:236,261,384; src/hooks/useAchievementsSystem.tsx:150,170,194; src/components/pwa/OfflineIndicator.tsx:15,31,72; src/components/layout/RouteProgressBar.tsx:18; src/index.css:18,24,310; contagem: z-10 36, z-50 35, z-20 10, z-30 6, z-[100] 5, z-40 3, -z-10 2, z-[99] 1, z-[5] 1. NÃO VERIFICADO VISUALMENTE
* Mudança: 1) Em tailwind.config.ts, theme.extend, criar zIndex: conteudo 10, nav 30, fab 40, overlay 50, toast 60, faixa 100; em src/lib/utils.ts, registrar esses nomes no grupo z do tailwind-merge (extendTailwindMerge com extend.classGroups.z), para uma classe continuar substituindo a outra. 2) Trocar só o que é fixo na tela: Header:64 e MobileBottomNav:135 de z-50 para z-nav; botões flutuantes (inclusive MobileBottomNav:304), aviso da tecla G em AppLayout:343, barras de ação em lote, assistente de rota, dicas fixas e avisos fixos de canto de z-50 para z-fab; o fundo escuro do botão flutuante (:384) de z-40 para z-nav; dialog, sheet, drawer, alert-dialog, popover, select, dropdown-menu, tooltip e listas suspensas de z-50 para z-overlay; conquistas de z-[100] e z-[99] para z-toast; faixa de sem conexão, barra de progresso e os 3 links de pular conteúdo para z-faixa; LiveMapGoogleLayer de z-[5] para z-0, e não z-conteudo, porque ela é desenhada depois da legenda (z-10) e a cobriria. 3) Pôr a classe isolate na raiz dos mapas (src/components/map/LiveMap.tsx:151 e src/pages/HeatmapPage.tsx:191), para os painéis internos em 20, 30, 40 e 50 não passarem por cima da navegação.
* Arquivos: tailwind.config.ts, src/lib/utils.ts, src/index.css, src/components/layout/Header.tsx, src/components/layout/MobileBottomNav.tsx, src/components/ui/floating-action-button.tsx, src/hooks/useAchievementsSystem.tsx, src/components/pwa/OfflineIndicator.tsx, src/components/ui/*, src/components/map/*
* Aceite: rg -n 'z-\[' src -g '*.ts' -g '*.tsx' -g '*.css' -g '!*.test.*' devolve 0 linhas (hoje 10); rg -c 'overlay:' tailwind.config.ts = 1; em /orders a 390 px, com a janela Novo Pedido aberta, a barra inferior e o botão flutuante ficam atrás do fundo escuro; em /live-map a 390 px, ao rolar, nenhum painel do mapa cobre a barra do topo
* Impacto: M · Esforço: M · Risco: M
* Depende de: E008, E012
* Status: [ ]

### E044 — Ligar durações e curvas de animação aos tokens

* Onda: 2 Fundação
* Tipo: Padronização
* Problema: O sistema tem três durações e uma curva oficiais, mas 60 transições usam tempo escrito à mão, contra 9 com o token, e 7 animações usam outra curva. Cinco animações estão definidas em dois lugares, três delas com tempo ou curva diferentes, e outras 5 não são usadas por ninguém.
* Usuário percebe: Uns elementos respondem na hora e outros se arrastam até 0,7 segundo. Depois, tudo entra e sai no mesmo ritmo, mais curto.
* Evidência: tailwind.config.ts:17,137,140,144,148,160,176,180,202,203,204; src/index.css:122,518,522,526,530,548,551,555,860,935; src/lib/motion.ts:8; src/components/map/liveMap/LiveMapControlBar.tsx:52; src/lib/__tests__/motionTokens.test.ts:12,19; contagem: duration-200 29, duration-300 24, duration-500 5, duration-700 1, duration-100 1; duration-fast, base e slow somam 9. NÃO VERIFICADO VISUALMENTE
* Mudança: 1) Lento de 320 ms para 250 ms: --motion-slow em src/index.css, MOTION_SLOW de 0.32 para 0.25 em src/lib/motion.ts e os dois valores no teste. 2) Em tailwind.config.ts, transitionDuration: DEFAULT, 100 e 150 apontam para var(--motion-fast); 200 e 300 para var(--motion-base); 500 e 700 para var(--motion-slow); transitionTimingFunction: DEFAULT, out e in-out apontam para var(--motion-ease). As telas não trocam de classe. 3) Em src/index.css, cubic-bezier(0.16, 1, 0.3, 1) vira var(--motion-ease) nas ocorrências que ficarem. 4) Deixar fade-in, fade-up, scale-in, float e pulse-glow só no tailwind.config.ts, com fade-in e scale-in em var(--motion-base) e fade-up em var(--motion-slow), curva var(--motion-ease) e preenchimento backwards, e apagar as 5 classes repetidas do CSS; o backwards mantém escondido o item que entra com atraso e solta o elemento no fim; com both, o movimento final ficaria preso, anularia o hover do botão flutuante e prenderia os botões fixos dentro do conteúdo da página; a regra que desliga float até 768 px continua. 5) Apagar o primeiro shimmer (:137, já ignorado) e wiggle, micro-bounce, card-hover, slide-in-right e slide-in-left.
* Arquivos: tailwind.config.ts, src/index.css, src/lib/motion.ts, src/lib/__tests__/motionTokens.test.ts
* Aceite: rg -c 'cubic-bezier\(0\.16' src/index.css não devolve nada (hoje 7); rg -c 'shimmer: \{' tailwind.config.ts = 1 (hoje 2); rg -c 'wiggle|micro-bounce|card-hover' tailwind.config.ts não devolve nada; rg -c -- '--motion-slow: 250ms' src/index.css = 1; npx vitest run src/lib/__tests__/motionTokens.test.ts passa; em /live-map a 1440 px, um botão com duration-300 tem transition-duration calculada de 0.2s
* Impacto: B · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

### E045 — Fazer Reduzir animações valer para todas as animações

* Onda: 2 Fundação
* Tipo: Correção
* Problema: A opção Reduzir animações das preferências não chega às 322 animações feitas em código, que só obedecem ao ajuste do computador. E mesmo esse ajuste não para as 6 que piscam por transparência; outras 9 são enfeites que pulsam ou giram sem parar, e 3 rolagens suaves ignoram a escolha.
* Usuário percebe: Quem liga Reduzir animações continua vendo ícone girando, selo piscando e a tela deslizando sozinha. Depois, a opção para tudo de uma vez.
* Evidência: src/App.tsx:155; src/pages/UserPreferencesPage.tsx:350; src/components/approvals/UrgencyIndicator.tsx:141,298; src/components/ui/dataRefreshIndicator/LiveIndicator.tsx:37; src/components/ui/timeline-item.tsx:210; src/pages/heatmap/HeatmapControls.tsx:20; src/pages/HeatmapPage.tsx:168,178; src/hooks/useHighlightScroll.ts:17; contagem: 322 elementos animados em 86 arquivos, 26 com repetição infinita, 3 rolagens suaves fixas. NÃO VERIFICADO VISUALMENTE
* Mudança: 1) Criar src/hooks/useModoDeMovimento.ts, que observa o atributo data-reduced-motion do html e devolve always quando está on, never quando está off e user quando não existe; em src/App.tsx, reducedMotion=user passa a usar esse valor. 2) Tirar a repetição infinita dos 6 que piscam (UrgencyIndicator :141 e :298, LiveIndicator :37, timeline-item :210, micro-interactions :132 e :378) e dos 9 enfeites (HeatmapControls :20, HeatmapStatsPanel :43, HeatmapPage :168 e :178, ApprovalCard :142, UrgencyIndicator :116, :164 e :254, PredictiveAlerts :88): ficam parados, com a mesma cor e ícone. Indicadores de carregamento continuam girando. 3) As 3 rolagens passam de smooth fixo para deveAnimarTrocaDeRota() ? smooth : auto, como já faz src/hooks/useAccessibility.tsx:86. 4) Atualizar o teste do App, que hoje exige o texto fixo reducedMotion=user.
* Arquivos: src/App.tsx, src/hooks/useModoDeMovimento.ts (novo), src/hooks/useHighlightScroll.ts, src/components/approvals/UrgencyIndicator.tsx, src/components/alerts/PredictiveAlerts.tsx, src/pages/HeatmapPage.tsx, src/pages/ApprovalsPage.tsx, src/__tests__/App.motionConfig.test.tsx, src/components/ui/*, src/pages/*
* Aceite: rg -n "behavior: 'smooth'" src -g '*.ts' -g '*.tsx' -g '!*.test.*' -g '!**/__tests__/**' devolve 0 linhas (hoje 3); rg -n 'repeat: Infinity' src -g '*.ts' -g '*.tsx' -g '!*.test.*' -g '!**/__tests__/**' devolve 11 linhas (hoje 26), só de carregamento e do componente genérico src/components/ui/motion.tsx; rg -n 'reducedMotion="user"' src/App.tsx devolve 0 (hoje 1); com Reduzir animações ligado em /preferences, em /heatmap a 1440 px os botões do canto do mapa já aparecem no lugar, sem descer 10 px
* Impacto: M · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

### E046 — Padronizar raio e borda de cartões e caixas

* Onda: 2 Fundação
* Tipo: Padronização
* Problema: Caixas do mesmo tipo têm cantos e contornos diferentes: 47 cantos de 4 px fora da escala, 56 linhas com cantos maiores que o do cartão, a borda neutra em 5 intensidades (67 usos fora da mais comum) e 44 bordas grossas, quando a maioria é de 1 px.
* Usuário percebe: Lado a lado, um cartão parece mais redondo ou mais marcado que o outro sem motivo. Depois, borda grossa só aparece no item selecionado e nas áreas de soltar arquivo.
* Evidência: src/components/CommandPaletteEnhanced.tsx:82,83; src/components/ErrorBoundary.tsx:210; src/components/ui/drawer.tsx:34; src/pages/map-tools/MatrixTab.tsx:107; src/components/ui/button.tsx:23; src/components/ui/card.tsx:19; src/pages/PermissionsPage.tsx:207; src/components/dashboard/AlertActionCard.tsx:65; contagem: rounded 47, rounded-2xl 54, rounded-3xl 1, border-border/30 51, /40 7, /60 9, border-2 37, border-4 2, borda esquerda grossa 5. NÃO VERIFICADO VISUALMENTE
* Mudança: 1) rounded sozinho vira rounded-md; rounded-2xl e rounded-3xl viram rounded-xl; rounded-t-[10px] da gaveta vira rounded-t-xl. 2) border-border/30, /40 e /60 viram border-border/50. 3) border-2 vira border em button.tsx:23, card.tsx:19, prediction-card, AlertActionCard, EvaluationDetails, PerformanceDashboardPage, useAchievementsSystem e nas fotos e avatares com contorno; em PermissionsPage:207, border no estado normal e border-2 só no cartão selecionado. 4) border-l-4 vira border-l-2 em ApprovalCard:363 e AlertGroupHeader:31, onde indica gravidade; em MapSearchPanel:112 a borda esquerda sai, porque ali é só enfeite. Continuam com 2 px: chave, controle deslizante, caixas de marcar, canal selecionado, área tracejada de soltar arquivo, indicador de carregamento e o anel que recorta o ponto de situação sobre a foto.
* Arquivos: src/components/ui/button.tsx, src/components/ui/card.tsx, src/components/ui/drawer.tsx, src/components/ui/prediction-card.tsx, src/components/ErrorBoundary.tsx, src/pages/PermissionsPage.tsx, src/components/dashboard/AlertActionCard.tsx, src/components/alerts/alertsAdvanced/AlertGroupHeader.tsx, src/pages/*, src/components/*
* Aceite: rg -n 'border-border/(30|40|60)\b' src -g '*.ts' -g '*.tsx' -g '!*.test.*' -g '!**/__tests__/**' devolve 0 linhas (hoje 67); rg -n 'rounded-(2xl|3xl|t-\[10px\])' src -g '*.ts' -g '*.tsx' -g '!*.test.*' -g '!**/__tests__/**' devolve 0 (hoje 56); rg -n 'border-l-4' src -g '*.ts' -g '*.tsx' -g '!*.test.*' -g '!**/__tests__/**' devolve 0 (hoje 3); rg -n 'border-2' src/components/ui/button.tsx src/components/ui/card.tsx src/components/ui/prediction-card.tsx src/components/dashboard/AlertActionCard.tsx devolve 0 (hoje 5)
* Impacto: M · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

### E047 — Trazer para a escala os espaços de 10, 14 e 20 px

* Onda: 2 Fundação
* Tipo: Padronização
* Problema: O sistema usa espaços de 4 em 4 px, mas 54 lugares usam 10, 14 ou 20 px, inclusive o botão padrão. O campo de busca com lupa tem três recuos diferentes: 36, 40 e 44 px.
* Usuário percebe: Ícones, botões e linhas de lista ficam levemente desalinhados de uma tela para outra. Depois, as margens batem e a lupa fica sempre à mesma distância do texto.
* Evidência: src/components/ui/button.tsx:47,48; src/components/ui/badge.tsx:7,47; src/components/ui/toggle.tsx:17,18; src/pages/OrdersPage.tsx:337,425; src/pages/DriversPage.tsx:128,150; src/pages/advancedReports/StatsCards.tsx:12; src/pages/ContactsPage.tsx:107; src/components/map/MapSearchPanel.tsx:48; contagem: 35 usos de 2.5, 3 de 3.5 e 16 de 5; recuo de busca fora do padrão em 6 campos. NÃO VERIFICADO VISUALMENTE
* Mudança: 1) 2.5 (10 px) vira 2 (8 px) nos 35 usos; em MobileSidebar:164, incluir min-h-11 para a linha continuar com 44 px de toque. 2) p-3.5 (14 px) vira p-4 nos ícones de título de Pedidos e Motoristas; px-3.5 do botão pequeno vira px-3. 3) 5 (20 px): px-5 do botão padrão e do toggle grande vira px-4; p-5, px-5, py-5, pt-5, mt-5, gap-5 e space-y-5 viram 4; o recuo pl-5 das listas com marcador vira pl-6, para o marcador não ser cortado, e o de ApprovalQueue:107 também vira pl-6, junto com o ícone de :102, que passa de w-3 h-3 para w-4 h-4 (16 + 8 = 24 px), para os textos continuarem alinhados. 4) Campo de busca com ícone: pl-9 (5 campos) e pl-11 (1 campo) viram pl-10. Espaço de 6 px entre ícone e texto de selo continua permitido.
* Arquivos: src/components/ui/button.tsx, src/components/ui/badge.tsx, src/components/ui/toggle.tsx, src/pages/OrdersPage.tsx, src/pages/DriversPage.tsx, src/pages/ContactsPage.tsx, src/components/map/MapSearchPanel.tsx, src/components/layout/MobileSidebar.tsx, src/pages/*, src/components/*
* Aceite: rg -oN --no-filename -P '(?<![\w-])(p|m|gap|space)([xytblr]|-[xy])?-(2\.5|3\.5|5)(?![\w.])' src -g '*.ts' -g '*.tsx' -g '!*.test.*' -g '!**/__tests__/**' devolve 0 (hoje 54); rg -n -P '(?<![\w-])pl-(9|11)(?!\w)' src -g '*.ts' -g '*.tsx' -g '!*.test.*' -g '!**/__tests__/**' devolve 0 linhas (hoje 6); em /orders a 1440 px, o botão padrão tem padding lateral calculado de 16 px
* Impacto: B · Esforço: M · Risco: B
* Depende de: E033
* Status: [ ]

## Onda 3 — Fontes e proporções globais

### E048 — Carregar só os pesos de fonte usados e uma pilha única

* Onda: 3 Fontes e proporções globais
* Tipo: Padronização
* Problema: O mapa pede o peso 900 em 53 lugares e 800 ou 900 em mais 11 marcadores, mas o 900 nunca é carregado e o 800 é baixado só para isso. Há 19 textos em itálico sem fonte itálica, que o navegador inclina à força, e duas listas de fontes diferentes, ambas citando Inter, que não é carregada.
* Usuário percebe: Os números do mapa ficam pesados e tortos, com cara diferente do resto do sistema. Depois, usam a mesma letra das outras telas e a página baixa um peso de fonte a menos.
* Evidência: index.html:57,58; src/index.css:187; tailwind.config.ts:27,28; src/components/map/MapHUD.tsx:292,306; src/components/map/markerFactories.ts:69,91,119; src/components/map/liveMap/LiveMapMetricsHud.tsx:36,42; src/components/orders/StatusTimeline.tsx:175; src/pages/advancedReports/ReportsFilters.tsx:160; contagem: font-black 53 em 8 arquivos, font-weight 800 ou 900 em 11 linhas, itálico 19. NÃO VERIFICADO VISUALMENTE
* Mudança: 1) font-black vira font-bold nos 8 arquivos do mapa. 2) font-weight:800 e font-weight:900 viram 700 em markerFactories.ts e useMapSelection.ts. 3) Remover italic e os 4 not-italic que só existiam para desfazê-lo. 4) Em index.html, nos dois links, Plus Jakarta Sans passa de 400;500;600;700;800 para 400;500;600;700; JetBrains Mono continua 400;500;600. 5) Pilha única: em src/index.css, --font-sans perde Inter e fica Plus Jakarta Sans, system-ui, -apple-system, sans-serif; em tailwind.config.ts, sans vira var(--font-sans) e mono vira var(--font-mono).
* Arquivos: index.html, src/index.css, tailwind.config.ts, src/components/map/markerFactories.ts, src/components/map/liveMap/useMapSelection.ts, src/components/map/MapHUD.tsx, src/components/orders/StatusTimeline.tsx, src/pages/advancedReports/ReportsFilters.tsx, src/components/map/*
* Aceite: rg -n 'font-black' src -g '*.ts' -g '*.tsx' -g '!*.test.*' -g '!**/__tests__/**' devolve 0 (hoje 53 usos); rg -n -P '(?<![\w-])italic(?![\w-])' src -g '*.ts' -g '*.tsx' -g '!*.test.*' -g '!**/__tests__/**' devolve 0 linhas (hoje 19); rg -n 'font-weight:(800|900)' src -g '*.ts' -g '*.tsx' -g '!*.test.*' -g '!**/__tests__/**' devolve 0 (hoje 11); rg -c '700;800' index.html não devolve nada (hoje 2); rg -n "'Inter'" src/index.css tailwind.config.ts devolve 0 (hoje 2)
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E049 — Subir para 12 px o texto dos marcadores do mapa, na fonte do sistema

* Onda: 3 Fontes e proporções globais
* Tipo: Correção
* Problema: Os marcadores e balões do mapa têm 20 textos entre 7 e 11 px, abaixo do mínimo de 12 px do sistema; o KM/H do marcador tem 7 px. Outros 6 trechos usam a fonte do computador em vez da fonte do sistema.
* Usuário percebe: Velocidade, nome e atraso do motorista no mapa só são lidos aproximando a tela. Depois, dá para ler em distância normal, com a mesma letra do resto.
* Evidência: src/components/map/markerFactories.ts:69,115,134,249,258,259,275,282,303,336,400,411; src/components/map/liveMap/useMapSelection.ts:158; src/components/map/GoogleMapsCanvas.tsx:203; contagem: 11 px em 7 textos, 10 px em 7, 9 px em 4, 8 px em 1, 7 px em 1; font-family system-ui 4 e monospace 2. NÃO VERIFICADO VISUALMENTE
* Mudança: Trocar font-size de 7, 8, 9, 10 e 11 px por 12px nos 20 textos; font-family:system-ui (com o que vier depois) vira var(--font-sans) nas 4 linhas e font-family:monospace vira var(--font-mono) nas 2. A faixa de velocidade (:258) hoje fica dentro do círculo de 52 px, que corta as pontas; com 12 px não caberia. Ela passa a ser uma etiqueta logo depois do círculo, dentro do mesmo botão: position:absolute, top:42px, left:50%, transform:translateX(-50%), padding:0 6px, line-height:16px, border-radius:8px, white-space:nowrap, fundo rgba(0,0,0,0.8) como hoje. Por ser absoluta, não muda a altura do marcador nem o ponto do mapa que ele indica. O marcador compacto de 38 px continua sem velocidade.
* Arquivos: src/components/map/markerFactories.ts, src/components/map/liveMap/useMapSelection.ts, src/components/map/GoogleMapsCanvas.tsx
* Aceite: rg -oN --no-filename 'font-size:([7-9]|1[01])px' src/components/map -g '*.ts' -g '*.tsx' -g '!*.test.*' -g '!**/__tests__/**' devolve 0 (hoje 20); rg -oN --no-filename 'font-family:(system-ui|monospace)' src/components/map -g '*.ts' -g '*.tsx' -g '!*.test.*' -g '!**/__tests__/**' devolve 0 (hoje 6); em /live-map a 1440 px, com um motorista em movimento, o texto de velocidade aparece inteiro, sem corte e sem cobrir o nome
* Impacto: M · Esforço: P · Risco: M
* Depende de: E048
* Status: [ ]

### E050 — Garantir 12 px de piso na preferência Fonte pequena

* Onda: 3 Fontes e proporções globais
* Tipo: Correção
* Problema: A opção de fonte Pequeno reduz a base para 87,5%, e o menor texto do sistema cai de 12 para 10,5 px. Esse tamanho é usado 1.072 vezes, além do rótulo das tabelas no celular.
* Usuário percebe: Quem escolhe Pequeno passa a não conseguir ler selos, datas e legendas. Depois, os textos maiores encolhem, mas nenhum desses fica abaixo de 12 px.
* Evidência: src/index.css:823,995,996; src/pages/UserPreferencesPage.tsx:378; tailwind.config.ts:16; contagem: 1.072 usos de text-xs fora de testes; tailwind.config.ts não define fontSize. NÃO VERIFICADO VISUALMENTE
* Mudança: 1) Em tailwind.config.ts, theme.extend, criar fontSize com xs igual a max(12px, 0.75rem) e lineHeight max(16px, 1rem). Nas opções Médio e Grande o resultado é idêntico ao de hoje (12 px e 13,5 px). 2) Em src/index.css:823, o rótulo de célula da tabela no celular passa de 0.75rem para max(12px, 0.75rem). A porcentagem de 87,5% não muda.
* Arquivos: tailwind.config.ts, src/index.css
* Aceite: rg -c 'max\(12px' tailwind.config.ts = 1 e rg -c 'max\(12px' src/index.css = 1 (hoje nenhum); com Tamanho da fonte em Pequeno, em /preferences a 1440 px e em /orders a 390 px, nenhum elemento com text-xs tem font-size calculado menor que 12 px
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E051 — Fixar o título de página em 24 px

* Onda: 3 Fontes e proporções globais
* Tipo: Padronização
* Problema: O título da página muda de tamanho conforme a tela: 30 px em 12 telas, 20 px no Mapa ao Vivo e, em 4 telas, um tamanho que cresce com a largura da janela. São 17 linhas fora do padrão de 24 px.
* Usuário percebe: Ao trocar de tela, o título parece pular de tamanho, como se cada tela fosse de um sistema diferente.
* Evidência: src/pages/CacheMonitoringPage.tsx:122; src/pages/EvaluationsPage.tsx:171; src/pages/JobQueuePage.tsx:180; src/pages/OrdersPage.tsx:342; src/pages/HeatmapPage.tsx:143; src/pages/ApprovalsPage.tsx:428; src/components/alerts/AlertsHeader.tsx:39; src/pages/LiveMapPage.tsx:193; contagem: 17 títulos fora de 24 px (12 com 30 px, 4 que só crescem até 24 px, 1 com 20 px)
* Mudança: No className do h2, trocar só o tamanho por `text-2xl font-bold`: `text-3xl` → `text-2xl` em CacheMonitoringPage, IPWhitelistPage, EvaluationsPage, AlertConfigurationsPage, JobQueuePage, GeoBlockingPage, PasswordResetApprovalsPage, SystemHealthPage e PermissionsPage; `text-2xl sm:text-3xl` → `text-2xl` em DriversPage e OrdersPage; `text-2xl md:text-3xl` → `text-2xl` em HeatmapPage; `text-xl md:text-2xl` → `text-2xl` em MetricsPage e IncidentsPage; `text-xl sm:text-2xl` → `text-2xl` em ApprovalsPage; `text-lg sm:text-xl md:text-2xl` → `text-2xl` em AlertsHeader; `text-xl` → `text-2xl` em LiveMapPage. Remover `tracking-tight` desses h2. Não mexer na tela de login, que é vitrine.
* Arquivos: src/pages/CacheMonitoringPage.tsx, src/pages/EvaluationsPage.tsx, src/pages/JobQueuePage.tsx, src/pages/OrdersPage.tsx, src/pages/DriversPage.tsx, src/pages/LiveMapPage.tsx, src/components/alerts/AlertsHeader.tsx, src/pages/*Page.tsx
* Aceite: `rg -n '<h2[^>]*(text-3xl|(sm|md):text-(xl|2xl|3xl))' src -g '*.tsx' -g '!*.test.tsx'` devolve só src/pages/AuthPage.tsx:150 (hoje 17 linhas); em /live-map, /orders e /cache-monitoring, a 375 e 1366 px, o h2 mede 24 px
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E052 — Definir 16 px como título padrão de cartão

* Onda: 3 Fontes e proporções globais
* Tipo: Padronização
* Problema: O componente de título de cartão nasce com 20 px, tamanho que quase ninguém quer: 129 dos 195 usos corrigem o tamanho à mão. O resultado são títulos de cartão de 12, 14, 16, 18, 20 e 24 px.
* Usuário percebe: Em uma mesma tela, cartões vizinhos têm títulos de tamanhos diferentes, e alguns ficam quase do tamanho do título da página.
* Evidência: src/components/ui/card.tsx:82; src/pages/EvaluationsPage.tsx:279; src/pages/SecurityDashboardPage.tsx:93; src/pages/MetricsPage.tsx:249; src/pages/messagingSettings/UsageTab.tsx:58; src/pages/messagingSettings/MetricasTab.tsx:43; src/components/dashboard/OrdersTable.tsx:51; src/pages/approvals/ApprovalCard.tsx:148; contagem: 129 de 195 títulos de cartão trocam o tamanho padrão. NÃO VERIFICADO VISUALMENTE
* Mudança: Em src/components/ui/card.tsx:82, `text-xl font-semibold leading-none tracking-tight` → `text-base font-semibold leading-snug`. Apagar dos usos de CardTitle o tamanho que sobrou: `text-base` (65), `text-lg` (38) e `text-sm md:text-base` (2, em MetricsPage). Nos 4 números escritos como título (UsageTab linhas 41, 58 e 68; MetricasTab linha 43), trocar CardTitle por `<p className="text-2xl font-bold tabular-nums">`; na linha 41, que tem ícone junto, manter também `flex items-center gap-2`. Nos títulos de cartão escritos em h3, fixar 16 px: `text-sm sm:text-base` → `text-base` (OrdersTable, 2), `text-base sm:text-lg` → `text-base` (ApprovalCard), `text-base md:text-lg` → `text-base` (DashboardRedesigned). Manter os `text-sm` de rótulo de indicador e o título de /unauthorized, que é vitrine.
* Arquivos: src/components/ui/card.tsx, src/pages/messagingSettings/UsageTab.tsx, src/pages/messagingSettings/MetricasTab.tsx, src/pages/MetricsPage.tsx, src/components/dashboard/OrdersTable.tsx, src/pages/approvals/ApprovalCard.tsx, src/pages/DashboardRedesigned.tsx, src/pages/*
* Aceite: `rg -n '<CardTitle[^>]*text-(base|lg|xl|2xl)' src -g '*.tsx' -g '!*.test.tsx'` devolve só src/pages/UnauthorizedPage.tsx:42 (hoje 110 linhas); `grep -c 'text-base font-semibold leading-snug' src/components/ui/card.tsx` = 1
* Impacto: A · Esforço: M · Risco: M
* Depende de: —
* Status: [ ]

### E053 — Fixar os números de destaque em 24 px e os de anel em 30 px

* Onda: 3 Fontes e proporções globais
* Tipo: Padronização
* Problema: Os números de indicador aparecem com 16 a 48 px. São 5 números em 36 ou 48 px, 28 linhas em 30 px e 4 indicadores que crescem com a largura da janela. Entre mais de 100 linhas de número com 24 px ou mais, só 1 usa algarismos de largura igual.
* Usuário percebe: Na tela inicial, 8 números de 36 px e 4 de 30 px disputam atenção com o título. Quando os valores atualizam, a largura do número muda e o texto treme.
* Evidência: src/components/dashboard/MetricCard.tsx:168; src/pages/SLADashboardPage.tsx:118; src/pages/SLODashboardPage.tsx:57; src/pages/evaluations/EvaluationDetails.tsx:82; src/pages/PerformanceDashboardPage.tsx:245; src/components/dashboard/DashboardHeroSection.tsx:98; src/pages/CacheMonitoringPage.tsx:149; src/pages/ApprovalsPage.tsx:502; contagem: 5 números em 36 ou 48 px, 28 linhas em 30 px, 4 que crescem com a tela
* Mudança: Número comum → `text-2xl font-bold tabular-nums`: `text-4xl` em MetricCard (apagar o ramo `text-5xl` do tamanho `large`, que ninguém usa), SLODashboardPage e EvaluationDetails; `text-3xl` nas 28 linhas de DriverProfileTabs, MapHUD, DashboardHeroSection, CacheMonitoringPage, DeliveryMetricsPage, MetricsPage.panels, DriverStatsCards, ReportStatsCards, AnalyticsDashboardPage, SLADashboardPage, PerformanceDashboardPage (linha 136) e OrdersPage (linha 405). Número dentro de anel → `text-3xl font-bold tabular-nums`: SLADashboardPage linha 118 (`text-5xl`) e PerformanceDashboardPage linha 245 (`text-4xl`); SecurityDashboardPage linha 127 já tem 30 px e só recebe `tabular-nums`. Tamanho que cresce → fixo `text-2xl`: AlertsStatsCards linha 127, MetricsPage linha 225, IncidentsPage linha 287, ApprovalsPage linha 502. Dentro de cartão de lista → `text-base font-semibold tabular-nums`: ApprovalCard linha 218 e DriverCard linhas 140, 145 e 150. Em MapHUD, `font-black italic` → `font-bold`.
* Arquivos: src/components/dashboard/MetricCard.tsx, src/components/dashboard/DashboardHeroSection.tsx, src/pages/SLADashboardPage.tsx, src/pages/PerformanceDashboardPage.tsx, src/pages/CacheMonitoringPage.tsx, src/pages/reports/ReportStatsCards.tsx, src/components/map/MapHUD.tsx, src/pages/*
* Aceite: `rg -n 'text-(4xl|5xl)' src -g '*.tsx' -g '!*.test.tsx'` devolve só src/pages/SystemHealthPage.tsx:173, que é ícone (hoje 6 linhas); `rg -n 'text-3xl' src -g '*.tsx' -g '!*.test.tsx'` devolve 4 linhas: AuthPage, SecurityDashboardPage, SLADashboardPage e PerformanceDashboardPage (hoje 42); em / a 1366 px, os números dos indicadores medem 24 px
* Impacto: A · Esforço: M · Risco: B
* Depende de: E051
* Status: [ ]

### E054 — Alinhar à direita as colunas de número

* Onda: 3 Fontes e proporções globais
* Tipo: Padronização
* Problema: Valores, contagens e percentuais aparecem à esquerda ou centralizados em 5 tabelas (13 colunas). Outras 13 células já estão à direita, mas sem algarismos de largura igual. Em Avaliações, a pontuação ainda usa 18 px dentro de uma tabela de 14 px.
* Usuário percebe: Os números não formam coluna: não dá para comparar valores só correndo o olho para baixo.
* Evidência: src/components/dashboard/ordersTable/OrdersTableDesktop.tsx:238; src/pages/EvaluationsPage.tsx:360; src/pages/EvaluationsPage.tsx:384; src/pages/DeliveryMetricsPage.tsx:107; src/pages/DeliveryMetricsPage.tsx:114; src/pages/JobQueuePage.tsx:403; src/pages/NotificationHistoryPage.tsx:177; src/pages/advancedReports/ReportsCostTab.tsx:73; contagem: 13 colunas de número fora da direita em 5 tabelas e 13 células à direita sem algarismos de largura igual em 4 arquivos
* Mudança: Cabeçalho da coluna → `text-right`; célula → `text-right tabular-nums`. OrdersTableDesktop: coluna Valor, `text-left` → `text-right` no th e acrescentar `text-right tabular-nums` ao td, mantendo o respiro que a E030 deixou. EvaluationsPage: Score, Entregas, Taxa Falha e Incidentes; a pontuação passa de `font-bold text-lg` para `font-semibold`. DeliveryMetricsPage: Total, OK, Cancel., Taxa, Tempo e Rating, `text-center` → `text-right` e, no conteúdo interno, `justify-center` → `justify-end`; Risco continua centralizada. JobQueuePage: Tentativas. NotificationHistoryPage: Retries, com a célula em NotificationRow. Acrescentar `tabular-nums` às células já à direita de ReportsCostTab (4), ReportsGeographyTab (5), UsageTab (3), LedgerTab (1), LalamoveQuotaPage e UapiStatementPanel.
* Arquivos: src/components/dashboard/ordersTable/OrdersTableDesktop.tsx, src/pages/EvaluationsPage.tsx, src/pages/DeliveryMetricsPage.tsx, src/pages/JobQueuePage.tsx, src/pages/NotificationHistoryPage.tsx, src/pages/notificationHistory/NotificationRow.tsx, src/pages/advancedReports/*, src/pages/messagingSettings/*
* Aceite: `grep -o 'TableHead className="text-center"' src/pages/DeliveryMetricsPage.tsx | wc -l` = 1 (hoje 7); `grep -c 'font-bold text-lg' src/pages/EvaluationsPage.tsx` = 0 (hoje 1); `cat src/pages/advancedReports/ReportsCostTab.tsx src/pages/advancedReports/ReportsGeographyTab.tsx src/pages/messagingSettings/UsageTab.tsx src/pages/messagingSettings/LedgerTab.tsx | grep -c 'TableCell className="text-right">'` = 0 (hoje 13); `grep -c 'text-right tabular-nums' src/components/dashboard/ordersTable/OrdersTableDesktop.tsx` = 1 (hoje 0); em /evaluations a 1366 px, os números terminam na mesma linha vertical do cabeçalho
* Impacto: M · Esforço: M · Risco: B
* Depende de: E030
* Status: [ ]

### E055 — Fixar em 12 px eixos e legendas dos gráficos

* Onda: 3 Fontes e proporções globais
* Tipo: Padronização
* Problema: 10 legendas e 11 eixos de gráfico não informam tamanho de letra e saem com 16 px, maiores que o texto da própria tela. Em 6 desses eixos há uma classe de 12 px que não tem efeito no gráfico.
* Usuário percebe: Datas e nomes de série ficam grandes, ocupam o espaço do desenho e se encostam nas telas menores.
* Evidência: src/pages/AnalyticsDashboardPage.tsx:336; src/pages/AnalyticsDashboardPage.tsx:345; src/pages/RateLimitDashboardPage.tsx:231; src/pages/DeliveryMetricsPage.tsx:81; src/pages/DeliveryMetricsPage.tsx:99; src/pages/LalamoveQuotaPage.tsx:181; src/pages/reports/ReportOverviewTab.tsx:42; src/pages/advancedReports/ReportsPerformanceTab.tsx:54; contagem: 10 legendas e 11 eixos sem tamanho, em 8 arquivos
* Mudança: Nos eixos: `className="text-xs"` ou nada → `tick={{ fontSize: 12 }}` em AnalyticsDashboardPage (2), RateLimitDashboardPage (2, com `tickMargin={8}`), DeliveryMetricsPage (4) e LalamoveQuotaPage (3). Nas legendas: `<Legend />` → `<Legend wrapperStyle={{ fontSize: 12 }} />` em ReportsPerformanceTab (3), AnalyticsDashboardPage (2), ReportOverviewTab, ReportDistributionTab, LalamoveQuotaPage, DeliveryMetricsPage e GeoUsageCards (1 cada). É o formato que src/components/admin/telemetry/TelemetryCharts.tsx já usa.
* Arquivos: src/pages/AnalyticsDashboardPage.tsx, src/pages/RateLimitDashboardPage.tsx, src/pages/DeliveryMetricsPage.tsx, src/pages/LalamoveQuotaPage.tsx, src/pages/reports/ReportOverviewTab.tsx, src/pages/reports/ReportDistributionTab.tsx, src/pages/advancedReports/ReportsPerformanceTab.tsx, src/pages/mapsSettings/GeoUsageCards.tsx
* Aceite: `rg -n '<Legend />' src -g '*.tsx' -g '!*.test.tsx'` = 0 linhas (hoje 10); `rg -n '<[XY]Axis[^>]*className="text-xs"' src -g '*.tsx' -g '!*.test.tsx'` = 0 linhas (hoje 5); em /analytics a 1366 px, o texto dos eixos e da legenda mede 12 px
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E056 — Usar 16 px nos campos do celular para evitar o zoom

* Onda: 3 Fontes e proporções globais
* Tipo: Correção
* Problema: O iPhone aproxima a tela sozinho quando a pessoa toca em um campo com letra menor que 16 px. O campo simples já nasce certo, mas 24 usos dele reduzem a letra para 12 ou 14 px, o campo de texto longo nasce com 14 px e outros 9 campos feitos à mão repetem o erro.
* Usuário percebe: No iPhone, tocar em um desses campos aproxima a tela e a pessoa precisa afastar com os dedos para continuar.
* Evidência: src/components/ui/textarea.tsx:11; src/components/ui/command.tsx:55; src/components/orders/FetchOrderDialog.tsx:70; src/components/orders/newOrder/GuardianSection.tsx:49; src/components/map/MapSearchPanel.tsx:43; src/components/orders/orderDetail/CancelOrderBox.tsx:45; src/components/orders/orderDetail/PriorityFeeBox.tsx:50; src/components/orders/ContactPicker.tsx:67; contagem: 24 campos simples e 3 de texto longo com letra reduzida, 1 componente base e 9 campos feitos à mão. NÃO VERIFICADO VISUALMENTE
* Mudança: Em src/components/ui/textarea.tsx:11, `text-sm` → `text-base md:text-sm`. Nos 27 usos de Input e Textarea que trazem `text-xs` ou `text-sm` no className, apagar essa classe, para valer o `text-base md:text-sm` do componente. Nos campos feitos à mão (command.tsx linha 55, CancelOrderBox, EditOrderBox, PriorityFeeBox, LalamoveV3Explorer (2), ContactPicker e os 2 seletores de NotificationPreferences), `text-sm` → `text-base md:text-sm`. Não mexer no SelectTrigger: ele é botão e não provoca zoom.
* Arquivos: src/components/ui/textarea.tsx, src/components/ui/command.tsx, src/components/orders/FetchOrderDialog.tsx, src/components/orders/newOrder/GuardianSection.tsx, src/components/orders/orderDetail/CancelOrderBox.tsx, src/components/orders/ContactPicker.tsx, src/components/notifications/NotificationPreferences.tsx, src/pages/map-tools/*
* Aceite: `rg -UP --count-matches '(?s)<(Input|Textarea)\b(?:(?!/>|>\s*\n\s*<).)*?\btext-(xs|sm)\b' src -g '*.tsx' -g '!*.test.tsx'` não devolve nada (hoje 27 usos em 14 arquivos); `grep -c 'text-base' src/components/ui/textarea.tsx` = 1 (hoje 0); a 375 px, os campos do Novo Pedido e do detalhe do pedido medem 16 px
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

### E057 — Padronizar o espaçamento de letras dos rótulos em maiúsculas

* Onda: 3 Fontes e proporções globais
* Tipo: Padronização
* Problema: Os rótulos em maiúsculas usam 5 espaçamentos entre letras diferentes. Em 36 linhas dos painéis do mapa as letras estão muito abertas ou apertadas demais, e outros 12 rótulos do sistema usam um terceiro valor.
* Usuário percebe: Nos painéis do mapa, alguns rótulos parecem esticados e outros têm as letras coladas, o que cansa a leitura em letra pequena.
* Evidência: src/components/map/liveMap/LiveMapLoadingOverlay.tsx:16; src/components/map/MapSettingsPanel.tsx:300; src/components/map/MapSearchPanel.tsx:120; src/components/map/liveMap/LiveMapMetricsHud.tsx:52; src/components/map/liveMap/LiveMapMetricsHud.tsx:64; src/components/ui/command.tsx:126; src/components/ui/dropdown-menu.tsx:174; src/components/orders/AddressAutocomplete.tsx:278; contagem: 38 linhas com `tracking-widest`, `tracking-tighter` ou valor avulso (36 em src/components/map) e 12 com `tracking-wider`. NÃO VERIFICADO VISUALMENTE
* Mudança: Texto em maiúsculas: `tracking-widest`, `tracking-wider`, `tracking-tighter` e `tracking-[0.3em]` → `tracking-wide`. Texto ou número sem maiúsculas com `tracking-tighter` (MapSearchPanel linha 120, LiveMapMetricsHud linhas 52 e 64) e atalhos de teclado com `tracking-widest` (command.tsx linha 126, dropdown-menu.tsx linha 174): apagar a classe. Manter `tracking-widest` nos 3 lugares em que ele separa dígitos de código: MFAEnroll linha 184, MFAVerify linha 89 e DeliveryCodesSection linha 95.
* Arquivos: src/components/map/MapHUD.tsx, src/components/map/MapHistoryPanel.tsx, src/components/map/MapSearchPanel.tsx, src/components/map/MapSettingsPanel.tsx, src/components/map/MapLegend.tsx, src/components/map/liveMap/*, src/components/ui/command.tsx, src/components/ui/dropdown-menu.tsx
* Aceite: `rg -n 'tracking-(widest|wider|tighter|\[)' src -g '*.tsx' -g '!*.test.tsx'` devolve só 3 linhas: MFAEnroll, MFAVerify e DeliveryCodesSection (hoje 53)
* Impacto: B · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

## Onda 4 — Componentes base

### E058 — Mostrar um só título grande por tela, pelo componente de cabeçalho

* Onda: 4 Componentes base
* Tipo: Padronização
* Problema: O cabeçalho do sistema mostra o nome da tela em 20 px e a página repete outro título de 24 px logo abaixo. O componente pronto de título existe, mas só 7 telas o usam; outras 36 escrevem o título à mão, com 15 combinações de estilo. Em 8 rotas o código marca dois títulos principais na mesma tela.
* Usuário percebe: Lê o nome da tela duas vezes, em dois tamanhos parecidos, e perde espaço útil antes do primeiro dado.
* Evidência: src/components/layout/Header.tsx:94; src/components/layout/PageHeader.tsx:42; src/components/dashboard/DashboardQuickActions.tsx:150; src/pages/SettingsPage.tsx:86; src/pages/PermissionsPage.tsx:180; src/pages/GeoBlockingPage.tsx:142; src/pages/ReportsPage.tsx:130; src/pages/DriversPage.tsx:133; contagem: 36 títulos escritos à mão, fora o da tela de login, 7 telas com o componente e 8 rotas com dois h1
* Mudança: Header.tsx linha 94: `text-base md:text-xl font-bold` → `text-base md:text-sm font-semibold`; antes do h1, mostrar a seção da rota como "Seção ›", fora do h1 (nova propriedade `section` do Header, que o AppLayout preenche com `rotaPorPath(caminho)?.section` de src/routes/route-config.ts; sem seção, não mostrar nada), e remover o parágrafo de subtítulo. PageHeader.tsx linha 42 e DashboardQuickActions.tsx linha 150: `h1` → `h2`, mesmas classes. PageHeader ganha a propriedade `icone`, desenhada com `h-5 w-5` ao lado do título. Trocar os 36 h2 escritos à mão (todos menos o de AuthPage, que é a tela de login) por `<PageHeader titulo icone descricao acoes>`, mantendo o texto atual, sem gradiente no título; ícones de título que hoje têm 24, 28 ou 32 px passam a 20 px. Manter `data-titulo-da-rota` no h1, que recebe o foco na troca de tela. Ajustar PageHeader.test.tsx e reportsSections.test.tsx de nível 1 para nível 2.
* Arquivos: src/components/layout/Header.tsx, src/components/layout/AppLayout.tsx, src/components/layout/PageHeader.tsx, src/components/dashboard/DashboardQuickActions.tsx, src/components/alerts/AlertsHeader.tsx, src/components/layout/__tests__/PageHeader.test.tsx, src/pages/advancedReports/__tests__/reportsSections.test.tsx, src/pages/*Page.tsx
* Aceite: `rg -n '<h1 ' src/components/layout/PageHeader.tsx src/components/dashboard/DashboardQuickActions.tsx` = 0 linhas (hoje 2); `rg -n '<h2[^>]*text-(2xl|3xl)' src -g '*.tsx' -g '!*.test.tsx'` devolve só PageHeader, DashboardQuickActions e AuthPage (hoje 37 linhas); em /orders, /settings e /profile a 1366 px há um único h1, com 14 px, e um h2 com 24 px
* Impacto: A · Esforço: G · Risco: M
* Depende de: E004, E005, E051
* Status: [ ]

### E059 — Usar uma só aparência para a ação principal

* Onda: 4 Componentes base
* Tipo: Padronização
* Problema: O botão principal muda de aparência conforme a tela: azul liso, degradê azul e violeta ou verde. São 16 ações com a variante em degradê, 8 com degradê escrito à mão, 3 com degradê verde e 2 botões de salvar verdes.
* Usuário percebe: Não aprende qual botão é o principal: em Permissões o Salvar é verde, em Configurações é degradê e em outras telas é azul.
* Evidência: src/components/orders/newOrder/QuotedStep.tsx:126; src/pages/AlertConfigurationsPage.tsx:255; src/pages/OrdersPage.tsx:161; src/pages/SettingsPage.tsx:102; src/pages/IncidentsPage.tsx:253; src/pages/PermissionsPage.tsx:190; src/pages/ip-whitelist/IPWhitelistDialogs.tsx:92; src/pages/drivers/DriverCard.tsx:175; contagem: 29 botões de ação fora do padrão (16 + 8 + 3 + 2)
* Mudança: Variante `gradient` → `default` nas 16 ações: OrdersPage linha 161, NewOrderFormView (2), QuotedStep, FetchOrderDialog, ImportCSVDialog, ImportContactsDialog (2), AlertConfigurationsPage (3), AlertConfigCard linha 463, EditDialog, DriverConfirmDialog e ImportIPsDialog (2). Apagar o degradê e a sombra do className em 8 botões: IncidentsPage linha 253, IncidentDialogs linhas 71 e 168, SettingsPage linha 102 e PushNotificationsCard linha 80 ficam `default`; IncidentDialogs linha 105, ApprovalCard linha 310 e SwipeableApprovalCard linha 367 (resolver e aprovar) também ficam `default`, porque a ação principal é sempre azul. `gradient-success` → `default` em DriverProfileModal linha 145, DriverCard linha 175 e BulkActions linha 84, e depois apagar essa variante de button.tsx. Apagar `bg-success hover:bg-success/90` dos dois botões de salvar. Os filtros que usam `gradient` ficam para a etapa seguinte.
* Arquivos: src/components/ui/button.tsx, src/components/orders/newOrder/NewOrderFormView.tsx, src/pages/AlertConfigurationsPage.tsx, src/pages/incidents/IncidentDialogs.tsx, src/pages/SettingsPage.tsx, src/pages/PermissionsPage.tsx, src/components/drivers/BulkActions.tsx, src/pages/*
* Aceite: `rg -n "gradient-success" src/components/ui/button.tsx src/components/drivers src/pages` = 0 linhas (hoje 4); `rg -n '<Button[^>]*(bg-gradient-to-r|bg-success hover)' src -g '*.tsx' -g '!*.test.tsx'` = 0 linhas (hoje 5); em /permissions e /settings a 1366 px, o botão Salvar tem o mesmo azul liso
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

### E060 — Diferenciar filtro ligado de ação principal

* Onda: 4 Componentes base
* Tipo: Padronização
* Problema: O filtro ligado tem a mesma aparência do botão principal em 19 botões de 13 arquivos, e 16 deles não informam ao leitor de tela se estão ligados. Em Pedidos e Motoristas, a faixa de filtros ainda rola para o lado sem nenhum sinal: em Pedidos, 156 px ficam escondidos no celular.
* Usuário percebe: Confunde o filtro escolhido com um botão de ação e, no celular, não descobre que há mais filtros à direita.
* Evidência: src/pages/OrdersPage.tsx:436; src/pages/OrdersPage.tsx:434; src/pages/DriversPage.tsx:210; src/pages/DriversPage.tsx:205; src/pages/IncidentsPage.tsx:316; src/pages/JobQueuePage.tsx:346; src/pages/messagingSettings/MetricasTab.tsx:80; src/components/drivers/AdvancedFilters.tsx:214; contagem: 19 filtros em 13 arquivos e 2 faixas com rolagem escondida
* Mudança: Quando ligado, `'gradient'` ou `'default'` → `'secondary'`, com `aria-pressed` igual à condição, em OrdersPage, DriversPage, AdvancedFilters linha 214, IncidentsPage, JobQueuePage (5), PasswordResetApprovalsPage linha 147, ReportsGeographyTab, ReportsPerformanceTab (2), MetricasTab, WebhookSecurityPanel e ContractVersionUsagePanel. Só a cor muda, sem `aria-pressed`, em AdvancedFilters linha 78 e LiveMapPage linha 208, que abrem painel (usar `aria-expanded` no segundo), e em MapSettingsPanel linha 283, que já usa `aria-checked`. Em IncidentsPage linha 322, apagar o degradê do className. Em OrdersPage linha 434 e DriversPage linha 205, `flex gap-1.5 sm:gap-2 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-none` → `flex flex-wrap gap-2`. Apagar a variante `gradient` de button.tsx e trocar `'gradient'` por `'default'` em header-actions.test.tsx.
* Arquivos: src/components/ui/button.tsx, src/pages/OrdersPage.tsx, src/pages/DriversPage.tsx, src/pages/IncidentsPage.tsx, src/pages/JobQueuePage.tsx, src/components/drivers/AdvancedFilters.tsx, src/components/layout/__tests__/header-actions.test.tsx, src/pages/*
* Aceite: `rg -n "variant=\{[^}]*\? ['\"](default|gradient)['\"] : ['\"](outline|ghost)['\"]\}" src -g '*.tsx' -g '!*.test.tsx'` devolve 3 linhas que não são filtro: RouteRow, a simulação em LiveMapPage e prediction-card (hoje 22); `rg -n 'scrollbar-none' src` = 0 linhas (hoje 2); em /orders a 375 px, todos os filtros aparecem sem rolar para o lado
* Impacto: M · Esforço: M · Risco: B
* Depende de: E059
* Status: [ ]

### E061 — Padronizar tamanho e respiro dos ícones em botões e títulos

* Onda: 4 Componentes base
* Tipo: Padronização
* Problema: O botão já separa ícone e texto em 8 px e fixa o ícone em 16 px, mas 151 botões somam outra margem no ícone, e o espaço chega a 16 px. Nos títulos de cartão, 36 usam ícone de 20 px e os demais usam 16 px. Alguns ícones ao lado de texto têm só 8 ou 10 px.
* Usuário percebe: Botões iguais têm respiros diferentes, e alguns ícones do mapa são tão pequenos que viram um ponto.
* Evidência: src/components/ui/button.tsx:12; src/components/alerts/AlertsDetailDialog.tsx:122; src/components/alerts/PredictiveAlerts.tsx:70; src/pages/OrdersPage.tsx:484; src/pages/EvaluationsPage.tsx:280; src/pages/SecurityDashboardPage.tsx:353; src/components/map/MapHUD.tsx:401; src/components/map/MapHistoryPanel.tsx:278; contagem: 151 botões com margem extra em 82 arquivos e 36 títulos de cartão com ícone de 20 px em 18 arquivos. NÃO VERIFICADO VISUALMENTE
* Mudança: Dentro de Button, apagar `mr-1`, `mr-1.5`, `mr-2`, `ml-1` e `ml-2` do ícone (inclusive com prefixo `sm:`) e dos 3 selos de contagem (activity-timeline linha 63, AdvancedFilters linha 85 e LiveMapPage linha 215), porque o `gap-2` do botão já separa, e apagar também `h-*` e `w-*`, que não têm efeito diante do `[&_svg]:size-4`. Dentro de CardTitle, ícone `h-5 w-5` → `h-4 w-4`, com `gap-2` no título. Ícone ao lado de texto com menos de 12 px → `h-3 w-3`: MapHUD linha 401 (8 px), MapHistoryPanel linhas 268 e 278, FullVariant linha 109, ConfirmacaoNoMapa linha 77 e ApprovalCard linha 144 (10 px). Não mexer na bolinha de status de Sidebar.tsx nem nos ícones de título de página.
* Arquivos: src/components/alerts/AlertsHeader.tsx, src/components/alerts/AlertsDetailDialog.tsx, src/pages/OrdersPage.tsx, src/pages/EvaluationsPage.tsx, src/pages/SecurityDashboardPage.tsx, src/components/map/MapHUD.tsx, src/components/map/MapHistoryPanel.tsx, src/*
* Aceite: `rg -UP --count-matches '(?s)<Button\b(?:(?!</Button>).)*?<[A-Z]\w+ [^>]*?\bm[lr]-(1|1\.5|2)\b' src -g '*.tsx' -g '!*.test.tsx'` não devolve nada (hoje 151 em 82 arquivos); `rg -UP --count-matches '(?s)<CardTitle\b(?:(?!</CardTitle>).)*?\b[hw]-5 [hw]-5' src -g '*.tsx' -g '!*.test.tsx'` não devolve nada (hoje 36 em 18 arquivos)
* Impacto: M · Esforço: G · Risco: B
* Depende de: —
* Status: [ ]

### E062 — Usar o estado de espera do próprio botão

* Onda: 4 Componentes base
* Tipo: Padronização
* Problema: O botão do sistema já sabe mostrar que está trabalhando: gira o ícone, bloqueia o segundo clique e avisa o leitor de tela. Mesmo assim, 85 botões em 70 arquivos desenham o próprio ícone girando, e só 4 usam o recurso pronto.
* Usuário percebe: Cada botão espera de um jeito, e quem usa leitor de tela não é avisado de que a ação está em andamento.
* Evidência: src/components/alerts/AlertsHeader.tsx:64; src/components/auth/MFAVerify.tsx:111; src/components/auth/MFAEnroll.tsx:94; src/components/drivers/BulkActions.tsx:131; src/components/alerts/PredictiveAlerts.tsx:107; src/pages/DriversPage.tsx:160; src/pages/ReportsPage.tsx:156; src/pages/CacheMonitoringPage.tsx:137; contagem: 85 botões com ícone girando próprio em 70 arquivos, contra 4 com `carregando`. NÃO VERIFICADO VISUALMENTE
* Mudança: Em cada Button com `animate-spin` dentro: passar a condição de espera para `carregando={x}`, tirar essa condição do `disabled` e manter as outras (ex.: `disabled={code.length !== 6 || isVerifyingChallenge}` → `disabled={code.length !== 6} carregando={isVerifyingChallenge}`), e apagar o Loader2 próprio. Nos botões de atualizar, que giram o RefreshCw, esconder o ícone durante a espera: `{!x && <RefreshCw aria-hidden="true" />}`. O texto de espera, como "Verificando...", continua; onde o ícone tomava o lugar do texto (ex.: `{isPending ? <Loader2 /> : 'Registrar'}`), o texto passa a ficar sempre. Botão com `asChild` fica fora, porque ele não recebe o ícone de espera.
* Arquivos: src/components/alerts/AlertsHeader.tsx, src/components/alerts/PredictiveAlerts.tsx, src/components/auth/MFAVerify.tsx, src/components/auth/MFAEnroll.tsx, src/components/drivers/BulkActions.tsx, src/pages/DriversPage.tsx, src/pages/ReportsPage.tsx, src/*
* Aceite: `rg -UP --count-matches '(?s)<Button\b(?:(?!</Button>).)*?animate-spin' src -g '*.tsx' -g '!*.test.tsx'` não devolve nada (hoje 85 em 70 arquivos); em /drivers a 1366 px, ao clicar em atualizar, o botão fica com `aria-busy="true"` até a resposta chegar
* Impacto: M · Esforço: G · Risco: M
* Depende de: —
* Status: [ ]

### E063 — Destacar o campo com erro

* Onda: 4 Componentes base
* Tipo: Correção
* Problema: 13 campos avisam ao navegador que estão com erro, mas nenhum dos 5 controles de formulário muda de aparência quando isso acontece. A borda continua igual à de um campo correto.
* Usuário percebe: Ao errar um telefone ou deixar um nome em branco, lê a mensagem, mas precisa procurar qual campo está errado.
* Evidência: src/components/ui/input.tsx:11; src/components/ui/textarea.tsx:11; src/components/ui/select.tsx:20; src/components/ui/checkbox.tsx:14; src/components/ui/radio-group.tsx:23; src/components/orders/newOrder/RecipientSection.tsx:69; src/components/orders/CepQuickFill.tsx:78; src/pages/ProfilePage.tsx:166; contagem: 13 campos com `aria-invalid` e 0 controles com estilo de erro. NÃO VERIFICADO VISUALMENTE
* Mudança: Acrescentar à classe base de input.tsx, textarea.tsx, checkbox.tsx e radio-group.tsx: `aria-[invalid=true]:border-destructive aria-[invalid=true]:focus-visible:ring-destructive`. Em select.tsx, que usa `focus:` em vez de `focus-visible:`, acrescentar `aria-[invalid=true]:border-destructive aria-[invalid=true]:focus:ring-destructive`. Nenhuma tela precisa mudar: os 13 campos e o componente form-field.tsx já enviam `aria-invalid`.
* Arquivos: src/components/ui/input.tsx, src/components/ui/textarea.tsx, src/components/ui/select.tsx, src/components/ui/checkbox.tsx, src/components/ui/radio-group.tsx
* Aceite: `rg -l 'aria-\[invalid=true\]' src/components/ui | wc -l` = 5 (hoje 0); em /profile a 1366 px, apagar o nome e tentar salvar deixa a borda na cor destrutiva
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E064 — Padronizar os selos de status

* Onda: 4 Componentes base
* Tipo: Padronização
* Problema: O selo "Falta POD" pede um estilo que não existe e aparece sem cor. Outros 18 selos de status, em 12 arquivos, montam a cor à mão, embora o componente já tenha versões de sucesso, alerta, erro e informação. Em Aprovações de Senha, o selo estica até 320 px em tela grande.
* Usuário percebe: O mesmo "Pendente" aparece com fundo em uma tela e só com contorno em outra, e um selo largo parece botão ou campo.
* Evidência: src/components/dashboard/ordersTable/config.ts:76; src/pages/JobQueuePage.tsx:116; src/pages/GeoBlockingPage.tsx:319; src/pages/PasswordResetApprovalsPage.tsx:84; src/pages/PasswordResetApprovalsPage.tsx:185; src/pages/SystemHealthPage.tsx:59; src/pages/WebhooksPage.tsx:105; src/pages/evaluations/EvaluationDetails.tsx:78; contagem: 1 estilo inexistente, 18 selos com cor à mão em 12 arquivos e 1 selo esticado
* Mudança: config.ts linha 76: `'glow-warning' as BadgeVariant` → `'warning'`. Nos 18 selos, apagar a cor do className e usar `variant` `warning`, `info`, `success`, `destructive` ou `muted` conforme o significado atual: JobQueuePage linhas 116, 118, 120 e 122; WebhooksPage linhas 105, 113 e 120; PasswordResetApprovalsPage linhas 84 e 188; GeoBlockingPage linha 319; SystemHealthPage linha 59; PerformanceDashboardPage linha 143; SLADashboardPage linha 121; RiskRulesPage linha 303; EvaluationsPage linha 124; EvaluationDetails linha 78; DriverProfileTabs linha 65; ConfirmacaoNoMapa linha 76. No nível de risco: LOW `success`, MEDIUM e HIGH `warning`, CRITICAL `destructive`, como a E039 já definiu; o texto do selo separa médio de alto. Apagar RISK_LEVEL_COLORS de src/types/driver.ts, que fica sem uso. PasswordResetApprovalsPage linha 185: `flex flex-col gap-1` → `flex flex-col items-start gap-1`. Apagar `text-xs` dos selos que o repetem, pois já é o padrão.
* Arquivos: src/components/dashboard/ordersTable/config.ts, src/types/driver.ts, src/pages/JobQueuePage.tsx, src/pages/WebhooksPage.tsx, src/pages/PasswordResetApprovalsPage.tsx, src/pages/SystemHealthPage.tsx, src/pages/EvaluationsPage.tsx, src/components/drivers/DriverProfileTabs.tsx, src/pages/*
* Aceite: `grep -c glow-warning src/components/dashboard/ordersTable/config.ts` = 0 (hoje 1); `rg -n '<Badge[^>]*variant="outline"[^>]*className="[^"]*text-(warning|success|info|destructive)' src -g '*.tsx' -g '!*.test.tsx'` = 0 linhas (hoje 6); `rg -n '<Badge[^>]*className="[^"]*\btext-xs' src -g '*.tsx' -g '!*.test.tsx'` = 0 linhas (hoje 67); `grep -rn RISK_LEVEL_COLORS src` = 0 linhas (hoje 5); em /password-reset-approvals a 1920 px, o selo Pendente tem a largura do próprio texto
* Impacto: M · Esforço: M · Risco: B
* Depende de: E039
* Status: [ ]

### E065 — Usar um só cartão de indicador

* Onda: 4 Componentes base
* Tipo: Padronização
* Problema: O cartão que mostra um número com rótulo foi refeito 12 vezes além do componente principal, cada um com margem, ícone, fundo e tamanho próprios. O principal ainda usa 24 px de margem, degradê e um borrão decorativo no fundo.
* Usuário percebe: Os cartões de número mudam de altura, cor e posição do ícone de uma tela para outra, e é preciso reaprender onde olhar.
* Evidência: src/components/dashboard/MetricCard.tsx:125; src/components/dashboard/DashboardHeroSection.tsx:55; src/components/webhooks/WebhookSecurityPanel.tsx:194; src/pages/LalamoveQuotaPage.tsx:12; src/pages/SLODashboardPage.tsx:85; src/pages/advancedReports/StatsCards.tsx:6; src/pages/messagingSettings/MetricasTab.tsx:35; src/pages/reports/ReportStatsCards.tsx:21; contagem: 12 versões além de MetricCard. NÃO VERIFICADO VISUALMENTE
* Mudança: Eleger src/components/dashboard/MetricCard.tsx: `p-6` → `p-4`; apagar a camada de degradê e a de borrão, deixando o fundo do cartão; rótulo `text-xs text-muted-foreground`; ícone `h-5 w-5`; número `text-2xl font-bold tabular-nums`. Trocar por ele EnhancedMetricCard (DashboardHeroSection), MetricCard (WebhookSecurityPanel), StatCard (LalamoveQuotaPage), StatTile (SLODashboardPage), KpiCard (advancedReports/StatsCards), Cartao (MetricasTab) e os cartões de DriverStatsCards, AlertsStatsCards, RoleStatsCards, ReportStatsCards, notificationHistory/StatsCards e ErrorMonitoringPage, com os mesmos rótulos, valores e textos de apoio. Os cartões que hoje filtram ao clicar (alertas e papéis) mantêm o clique e o destaque de selecionado por `onClick` e `className`. O MetricCard de PerformanceDashboardPage fica fora: ele mostra faixa de nota, não um indicador simples.
* Arquivos: src/components/dashboard/MetricCard.tsx, src/components/dashboard/DashboardHeroSection.tsx, src/components/webhooks/WebhookSecurityPanel.tsx, src/pages/LalamoveQuotaPage.tsx, src/pages/SLODashboardPage.tsx, src/pages/reports/ReportStatsCards.tsx, src/components/alerts/AlertsStatsCards.tsx, src/pages/*
* Aceite: `rg -n '(function|const) (MetricCard|EnhancedMetricCard|StatCard|StatTile|KpiCard|Cartao)\b' src -g '*.tsx' -g '!*.test.tsx'` = 2 linhas: MetricCard.tsx e PerformanceDashboardPage.tsx (hoje 8); `grep -c 'blur-3xl' src/components/dashboard/MetricCard.tsx` = 0 (hoje 1); em /, /reports e /alerts a 1366 px, o cartão de indicador tem 16 px de margem interna e número de 24 px
* Impacto: M · Esforço: G · Risco: M
* Depende de: E053
* Status: [ ]

### E066 — Criar uma paginação única para as listas

* Onda: 4 Componentes base
* Tipo: Padronização
* Problema: 9 listas têm paginação feita à mão, com textos e posições diferentes, e 3 delas não dizem o total. Avaliações e Incidentes não têm paginação: com 300 registros, as telas chegam a 64.454 px e 46.371 px de altura em 1366 px de largura.
* Usuário percebe: Em cada lista procura os botões em um lugar diferente e, em Avaliações e Incidentes, rola dezenas de telas para chegar ao fim.
* Evidência: src/pages/OrdersPage.tsx:471; src/pages/ApprovalsPage.tsx:657; src/pages/ExternalDataPage.tsx:271; src/pages/LalamoveSettingsPage.tsx:366; src/pages/WebhooksPage.tsx:409; src/components/lalamove/UapiStatementPanel.tsx:142; src/pages/EvaluationsPage.tsx:371; src/pages/incidents/IncidentDesktopTable.tsx:63; contagem: 9 paginações feitas à mão e 2 telas sem paginação
* Mudança: Criar src/components/ui/pagination.tsx: à esquerda "1–25 de 300" em `text-sm text-muted-foreground tabular-nums`; à direita Anterior e Próxima com `variant="outline" size="sm"`, ícone e texto. Quando a API não informa o total, o texto é "Página N". Usar em OrdersPage (mantendo o seletor de itens por página), ApprovalsPage, ExternalDataPage, LalamoveSettingsPage, WebhooksPage, PasswordResetApprovalsPage, RateLimitDashboardPage, UapiStatementPanel e UapiCouponsPanel, sem mudar a consulta nem o tamanho de página de cada uma. Em EvaluationsPage e IncidentsPage (tabela e lista do celular), mostrar 25 registros por página sobre a lista já carregada e voltar à página 1 quando a busca ou o filtro mudar. As listas com "Mostrar mais" ficam como estão.
* Arquivos: src/components/ui/pagination.tsx (novo), src/pages/OrdersPage.tsx, src/pages/ApprovalsPage.tsx, src/pages/EvaluationsPage.tsx, src/pages/IncidentsPage.tsx, src/pages/WebhooksPage.tsx, src/components/lalamove/UapiStatementPanel.tsx, src/pages/*
* Aceite: `rg -n 'Página \{' src -g '*.tsx' -g '!*.test.tsx'` devolve só src/components/ui/pagination.tsx (hoje 9 linhas em 9 arquivos); `rg -l 'components/ui/pagination' src/pages src/components | wc -l` = 11 (hoje 0); em /evaluations e /incidents a 1366 px, com mais de 25 registros, a tabela mostra 25 linhas e o rodapé "1–25 de N"
* Impacto: A · Esforço: M · Risco: M
* Depende de: —
* Status: [ ]

### E067 — Trocar as tabelas cruas pelo componente Table

* Onda: 4 Componentes base
* Tipo: Padronização
* Problema: Seis tabelas são montadas à mão, com cabeçalho e respiro próprios (células de 4, 8, 12 ou 16 px), enquanto 17 arquivos já usam o componente Table. O próprio componente também está mais alto que o padrão: cabeçalho de 48 px e célula com 16 px de cada lado.
* Usuário percebe: Cada tabela parece de um sistema diferente: umas apertadas, outras folgadas, com cabeçalhos de tamanhos distintos.
* Evidência: src/components/lalamove/UapiStatementPanel.tsx:68; src/components/dashboard/ordersTable/OrdersTableDesktop.tsx:207; src/pages/AdminTelemetriaPage.tsx:386; src/pages/WebhooksPage.tsx:296; src/pages/map-tools/MatrixTab.tsx:94; src/pages/map-tools/RouteTab.tsx:190. Contagem: 6 tabelas cruas e 17 arquivos com o componente. NÃO VERIFICADO VISUALMENTE
* Mudança: 1) table.tsx: TableHead 'h-12 px-4' → 'h-10 px-3'; TableCell 'p-4' → 'px-3 py-2'. 2) Nos 6 arquivos: table, thead, tbody, tr, th e td → Table, TableHeader, TableBody, TableRow, TableHead e TableCell, apagando os respiros próprios (p-2, p-3, p-4, 'px-2 py-1', 'py-2 pr-3') e o div 'overflow-x-auto' de fora, porque o componente já rola sozinho. 3) Manter scope, o caption do extrato, a classe 'tabela-responsiva' e os data-label de Webhooks e Telemetria, que viram cartão no celular. 4) Números continuam com 'text-right tabular-nums'.
* Arquivos: src/components/ui/table.tsx, src/components/lalamove/UapiStatementPanel.tsx, src/components/dashboard/ordersTable/OrdersTableDesktop.tsx, src/pages/AdminTelemetriaPage.tsx, src/pages/WebhooksPage.tsx, src/pages/map-tools/MatrixTab.tsx, src/pages/map-tools/RouteTab.tsx
* Aceite: grep -rn '<table' src --include=*.tsx | grep -v 'components/ui/table.tsx' retorna 0 linhas (hoje 6); em /webhooks a 1366 px o cabeçalho da tabela mede 40 px; em /webhooks a 375 px cada linha continua virando cartão com o rótulo acima do valor
* Impacto: M · Esforço: M · Risco: M
* Depende de: E030, E054
* Status: [ ]

### E068 — Tirar o efeito de clique dos cartões que não clicam

* Onda: 4 Componentes base
* Tipo: Correção
* Problema: Trinta e seis usos de cartão sobem ou acendem a borda e mostram a mãozinha ao passar o mouse, mas não fazem nada ao clicar; só 2 dos 38 usos fixos do efeito têm clique de verdade. Um 37º caso é condicional, no cartão de aprovação fora do celular.
* Usuário percebe: O usuário vê a mãozinha, clica no cartão e nada acontece.
* Evidência: src/components/ui/card.tsx:25,28; src/pages/OrdersPage.tsx:387; src/pages/orders/OrderCard.tsx:52; src/pages/drivers/DriverCard.tsx:66; src/pages/UserPreferencesPage.tsx:111; src/pages/IncidentsPage.tsx:271; src/pages/reports/ReportStatsCards.tsx:27; src/components/approvals/SwipeableApprovalCard.tsx:225. Contagem: 33 usos de lift e 5 de border; 36 sem clique, mais 1 condicional. NÃO VERIFICADO VISUALMENTE
* Mudança: 1) Remover hover="lift" ou hover="border" dos 36 cartões sem onClick (o padrão do componente já é 'none'). 2) SwipeableApprovalCard: apagar hover={!isMobile ? "lift" : undefined}. 3) ApprovalsPage: apagar o whileHover={{ scale: 1.03, y: -2 }} dos cartões de total. 4) Manter os que clicam: AlertsStatsCards, dashboard/ordersTable/OrderCard e o MetricCard, que já liga o efeito só quando recebe onClick. O componente Card não muda.
* Arquivos: src/pages/OrdersPage.tsx, src/pages/UserPreferencesPage.tsx, src/pages/orders/OrderCard.tsx, src/pages/drivers/DriverCard.tsx, src/pages/IncidentsPage.tsx, src/pages/ApprovalsPage.tsx, src/components/approvals/SwipeableApprovalCard.tsx, src/pages/*/*.tsx
* Aceite: grep -rlE 'hover="(lift|border)"' src --include=*.tsx retorna só src/components/alerts/AlertsStatsCards.tsx e src/components/dashboard/ordersTable/OrderCard.tsx (hoje 23 arquivos); grep -c 'whileHover' src/pages/ApprovalsPage.tsx cai de 3 para 2; em /preferences a 1366 px o cursor sobre um cartão é o normal
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E069 — Diferenciar aviso de sucesso e de erro por cor e ícone

* Onda: 4 Componentes base
* Tipo: Ajuste
* Problema: O aviso que aparece no canto da tela usa uma única classe de fundo e borda para todos os tipos: sucesso, erro, atenção e informação ficam com a mesma cor. O componente define 4 classes e nenhuma é por tipo.
* Usuário percebe: Um erro ao salvar aparece igual a uma confirmação; é preciso ler o texto para saber se deu certo.
* Evidência: src/components/ui/sonner.tsx:16,17,18,19; src/App.tsx:163. Contagem: 0 classes por tipo (success, error, warning, info). NÃO VERIFICADO VISUALMENTE
* Mudança: Em sonner.tsx, dentro de classNames, acrescentar: success: 'group-[.toaster]:!border-success/50 [&_[data-icon]]:text-success'; error: 'group-[.toaster]:!border-destructive/50 [&_[data-icon]]:text-destructive'; warning: 'group-[.toaster]:!border-warning/50 [&_[data-icon]]:text-warning'; info: 'group-[.toaster]:!border-info/50 [&_[data-icon]]:text-info'. Acrescentar closeButton no Toaster. Fundo e texto continuam os do tema; os ícones por tipo são os que a biblioteca já desenha.
* Arquivos: src/components/ui/sonner.tsx
* Aceite: grep -cE '^ +(success|error|warning|info):' src/components/ui/sonner.tsx retorna 4 (hoje 0); em /profile a 1366 px, nos temas claro e escuro, salvar o nome mostra borda e ícone verdes e salvar sem internet mostra borda e ícone vermelhos; todo aviso tem botão de fechar
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E070 — Usar duas larguras de página em todo o sistema

* Onda: 4 Componentes base
* Tipo: Padronização
* Problema: As telas usam pelo menos cinco larguras: 1400 px em 16 telas, 1280 em Telemetria e SLO, 1024 em Ferramentas de Mapa e 896 em quatro telas de configuração. Em tela de 1920 px, Perfil mede 1400 px e Preferências 896 px; as integrações UAPI e Lalamove ficam encostadas à esquerda, com 792 px vazios à direita.
* Usuário percebe: Ao trocar de tela, o conteúdo alarga, encolhe e muda de lugar, e em monitor grande sobra um vazio de um lado só.
* Evidência: src/pages/ProfilePage.tsx:131; src/pages/UserPreferencesPage.tsx:63; src/pages/SettingsPage.tsx:68; src/pages/UAPISettingsPage.tsx:59; src/pages/LalamoveSettingsPage.tsx:94; src/pages/MapToolsPage.tsx:19; src/pages/SLODashboardPage.tsx:141; src/pages/AdminTelemetriaPage.tsx:186. Contagem: 20 linhas de 'container mx-auto' em 16 arquivos de src/pages, mais 6 telas com largura própria
* Mudança: 1) Listas e painéis usam a largura útil: nas 15 telas com 'container mx-auto …' (todas menos Perfil), inclusive a linha de carregando ou sem acesso, trocar por 'p-4 md:p-6 space-y-6'; em SLO sai também 'max-w-7xl'. 2) Telemetria é painel: 'space-y-6 p-6 max-w-7xl mx-auto' → 'p-4 md:p-6 space-y-6'. 3) Configuração, formulário e perfil centralizados: Perfil, Configurações, Preferências, UAPI, Integração Lalamove e Ferramentas de Mapa → 'mx-auto max-w-5xl p-4 md:p-6 space-y-6'. Não mexer nas larguras de janelas e campos.
* Arquivos: src/pages/ProfilePage.tsx, src/pages/SettingsPage.tsx, src/pages/UserPreferencesPage.tsx, src/pages/UAPISettingsPage.tsx, src/pages/LalamoveSettingsPage.tsx, src/pages/MapToolsPage.tsx, src/pages/AdminTelemetriaPage.tsx, src/pages/*Page.tsx
* Aceite: grep -rn 'container mx-auto' src/pages retorna 0 linhas; grep -lE 'mx-auto max-w-5xl' src/pages/{Profile,Settings,UserPreferences,UAPISettings,LalamoveSettings,MapTools}Page.tsx lista os 6 arquivos; a 1920 px, /profile e /preferences têm o bloco de conteúdo com 1024 px e sobras iguais dos dois lados; a 1920 px, /slo vai de ponta a ponta da área útil
* Impacto: M · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

### E071 — Padronizar as margens internas de página e cartão

* Onda: 4 Componentes base
* Tipo: Padronização
* Problema: Nove telas de trabalho usam 24 px fixos de margem até no celular, gastando 48 dos 375 px de largura (21 linhas em 14 arquivos, contando os estados de carregando, erro e sem acesso). Pedidos e Motoristas usam um terceiro valor, 12 px, e 8 cartões têm 16 px em cima e 24 px nos lados.
* Usuário percebe: No celular o conteúdo fica espremido em algumas telas e mais largo em outras, e o número dentro do cartão parece torto, colado no topo.
* Evidência: src/pages/ReportsPage.tsx:108; src/pages/AnalyticsDashboardPage.tsx:160; src/pages/SLADashboardPage.tsx:66; src/pages/WebhooksPage.tsx:154; src/pages/OrdersPage.tsx:304,331; src/pages/DriversPage.tsx:122; src/pages/EvaluationsPage.tsx:233; src/pages/HeatmapPage.tsx:121. Contagem: 21 linhas com p-6 fixo na raiz, 3 com 'p-3 sm:p-4 md:p-6' e 8 cartões com pt-4 exato
* Mudança: 1) Raiz de página com 'p-6' → 'p-4 md:p-6' nas 21 linhas de tela pronta, carregando, erro e sem acesso: RiskRules (3), CacheMonitoring, Metrics (carregando), Evaluations, DeliveryMetrics, Heatmap (erro), Drivers (erro), Incidents (carregando), Webhooks (3), AdvancedReports (2), Reports, AnalyticsDashboard, SLADashboard (3) e Orders (erro). 2) Orders e Drivers: 'p-3 sm:p-4 md:p-6' → 'p-4 md:p-6'. 3) HeatmapPage: 'gap-4 p-4 md:p-6' → 'gap-4 md:gap-6 p-4 md:p-6'. 4) Os 8 CardContent com 'pt-4' exato (7 em Evaluations, 1 em Permissions) → 'p-4'. Cartões de gráfico e formulário seguem com 24 px.
* Arquivos: src/pages/ReportsPage.tsx, src/pages/OrdersPage.tsx, src/pages/DriversPage.tsx, src/pages/WebhooksPage.tsx, src/pages/SLADashboardPage.tsx, src/pages/EvaluationsPage.tsx, src/pages/PermissionsPage.tsx, src/pages/*Page.tsx
* Aceite: grep -rnE '(^|[" ])p-6( |")' src/pages --include=*.tsx | grep -vE 'Card|md:p-6' lista só LiveMapPage, AlertConfigurationsPage e ImportIPsDialog; grep -rn 'p-3 sm:p-4 md:p-6' src retorna 0; grep -rn '<CardContent className="pt-4">' src retorna 0; em /reports a 375 px o conteúdo começa a 16 px da borda e a 1366 px a 24 px
* Impacto: M · Esforço: M · Risco: B
* Depende de: E070
* Status: [ ]

### E072 — Usar o mesmo símbolo para cada tipo de veículo

* Onda: 4 Componentes base
* Tipo: Padronização
* Problema: Há 5 listas de emoji e 1 de ícones para veículos, e elas se contradizem: a van é um desenho na lista e outro no detalhe, e o utilitário é o inverso. Dez dos 14 serviços do catálogo não estão nas listas de Pedidos e do painel: um mostra espaço vazio, o outro mostra uma caixa.
* Usuário percebe: O mesmo pedido aparece com um veículo na lista e outro no detalhe, ou sem símbolo nenhum.
* Evidência: src/components/orders/orderDetail/constantes.ts:26; src/lib/lalamoveLabels.ts:15; src/components/dashboard/ordersTable/config.ts:81; src/components/map/types.ts:7; src/pages/orders/OrderCard.tsx:26,57; src/components/dashboard/ordersTable/OrdersTableDesktop.tsx:82; src/components/map/markerFactories.ts:70. Contagem: 5 listas de emoji e 1 de ícones. NÃO VERIFICADO VISUALMENTE
* Mudança: 1) Em src/lib/lalamoveLabels.ts, trocar SERVICE_EMOJI por iconeDoVeiculo(tipo), que devolve um ícone do lucide já instalado: motos → Bike; carros e hatches → Car; utilitário, van e caminhões → Truck; código desconhecido → Car. Aceita também os códigos antigos: MOTORCYCLE → Bike; MPV → Car; os que começam por TRUCK → Truck. 2) Apagar as outras 5 listas e usar a função nos cartões, tabela, detalhe, legenda e busca do mapa, com 16 px ('h-4 w-4'), aria-hidden e o nome do veículo ao lado ou em title e sr-only, que é o que separa van de caminhão. 3) No mapa, os marcadores são texto HTML: criar svgDoVeiculo(tipo), com os mesmos traços em SVG de 16 px e stroke currentColor. 4) No Novo Pedido, tirar o emoji do texto da opção e desenhar o ícone antes do nome. 5) Trocar também o emoji solto de src/pages/LalamoveSettingsPage.tsx:401 pelo ícone. 6) Atualizar os testes iconesVeiculo555 e OrdersTable.test, que hoje cobram os emojis.
* Arquivos: src/lib/lalamoveLabels.ts, src/components/orders/orderDetail/constantes.ts, src/components/dashboard/ordersTable/config.ts, src/components/map/types.ts, src/components/map/markerFactories.ts, src/pages/orders/OrderCard.tsx, src/pages/LiveMapPage.tsx, src/components/orders/newOrder/*
* Aceite: grep -rnE '(const|function) (vehicleIcons|SERVICE_EMOJI|iconeDoVeiculo)' src --include=*.ts --include=*.tsx retorna 1 linha, em src/lib/lalamoveLabels.ts (hoje 7); grep -rnE '🚗|🚙|🚐|🚛|🚚|🛵|🏍' src/pages src/lib src/components/map src/components/orders src/components/dashboard/ordersTable retorna 0 linhas; um pedido de van tem o mesmo ícone em /, /orders, no detalhe e em /live-map a 1366 px
* Impacto: M · Esforço: M · Risco: M
* Depende de: —
* Status: [ ]

## Onda 5 — Telas das tarefas frequentes

### E073 — Dar ação aos controles mortos da lista de pedidos do painel

* Onda: 5 Telas das tarefas frequentes
* Tipo: Correção
* Problema: No painel, o botão de ver detalhes, o cartão do celular e o 'Ver mais N pedidos' não fazem nada: a lista é montada sem a função de abrir e o 'Ver mais' não tem clique. São 3 controles mortos. Além disso, cada linha da tabela é uma parada extra do teclado só para repetir a caixa de seleção.
* Usuário percebe: O usuário clica no olho, no cartão ou em 'Ver mais' e a tela não reage.
* Evidência: src/pages/DashboardRedesigned.tsx:402; src/components/dashboard/ordersTable/OrdersTableDesktop.tsx:58,59,60,185; src/components/dashboard/ordersTable/OrderCard.tsx:33; src/components/dashboard/OrdersTable.tsx:97. Contagem: 3 controles sem ação e 1 parada de teclado repetida por linha
* Mudança: 1) DashboardRedesigned: passar onViewDetails={(o) => navigate(hrefDoPedido(o))} para OrdersTable, usando a função que já existe em src/lib/linksPedido.ts. 2) 'Ver mais N pedidos' vira link para /orders: <Button asChild variant="ghost"> com <Link to="/orders">, mesmo texto e seta. 3) OrdersTableDesktop: tirar da linha tabIndex={0}, aria-selected e onKeyDown; a seleção pelo teclado continua na caixa de seleção e a cor da linha marcada não muda. Ajustar o caso do teste OrdersTable.test que cobra o foco na linha para cobrar o foco na caixa.
* Arquivos: src/pages/DashboardRedesigned.tsx, src/components/dashboard/OrdersTable.tsx, src/components/dashboard/ordersTable/OrdersTableDesktop.tsx, src/components/dashboard/__tests__/OrdersTable.test.tsx
* Aceite: grep -c 'onViewDetails' src/pages/DashboardRedesigned.tsx retorna 1; grep -c 'tabIndex={0}' src/components/dashboard/ordersTable/OrdersTableDesktop.tsx retorna 0; em / a 1366 px, clicar no olho leva a /orders?pedido=<id>; em / a 375 px, tocar no cartão faz o mesmo e 'Ver mais' leva a /orders
* Impacto: A · Esforço: P · Risco: B
* Depende de: E001
* Status: [ ]

### E074 — Pôr as pendências do painel em ordem, legíveis e sem alarme falso

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: 'Atenção Necessária' é o 5º bloco do painel e fica sempre vermelho e pulsando, mesmo com 0 pendências; o mesmo número aparece duas vezes na linha. Vários textos se cobrem: o ícone de 32 px tapa as primeiras letras das 4 atividades recentes, a seta fica sob o selo de impacto e o botão amarelo tem contraste de 2,1:1.
* Usuário percebe: O alarme toca com '0 aprovações pendentes', a lista mostra 'edido' no lugar de 'Pedido' e 'Ver Mapa' quase some no botão amarelo.
* Evidência: src/pages/DashboardRedesigned.tsx:279,303,307,313,315,321; src/components/dashboard/AlertActionCard.tsx:72,104,121,126; src/components/ui/timeline-item.tsx:166,168,195; src/components/dashboard/DashboardQuickActions.tsx:91,93; src/components/ui/prediction-card.tsx:65,115; src/components/alerts/PredictiveAlerts.tsx:93,129,148; src/hooks/usePredictiveAnalysis.ts:212. Contagem: 4 de 4 atividades com o texto coberto; vão de 48 px no topo em vez de 24
* Mudança: 1) DashboardRedesigned: subir a grade de 'Atenção Necessária' e 'Ação Rápida' para logo depois das ações rápidas, antes de carteira e indicadores; levar o LiveRegion para o fim do bloco (vão de 48 → 24 px); texto '${n} aprovações pendentes' → 'Aprovações pendentes'; severity 'critical' fixo → 'critical' só se aprovações + alto risco > 0, senão 'info', com o rótulo 'Ver aprovações'. 2) AlertActionCard: apagar o ponto pulsante; selo 'w-6 h-6' → 'min-w-6 h-6 px-1.5'; botão com variant 'destructive', 'warning' ou 'default' conforme a gravidade, sem trocar só o fundo. 3) timeline-item: 'p-3 -ml-3' → 'py-3 pr-3 pl-12'. 4) DashboardQuickActions: rótulo com 'min-w-0 truncate' e title; ícone e selo com 'shrink-0'. 5) prediction-card: selo de impacto sai do canto absoluto e entra na linha do título, ao lado da seta, com gap-2. 6) PredictiveAlerts: 'AI' → 'IA'; o horário desce para a linha da descrição; 'Nível de risco' com 'whitespace-nowrap'; o item 'pred-healthy' usa CheckCircle2, 'text-success' e 'bg-success/10'.
* Arquivos: src/pages/DashboardRedesigned.tsx, src/components/dashboard/AlertActionCard.tsx, src/components/ui/timeline-item.tsx, src/components/dashboard/DashboardQuickActions.tsx, src/components/ui/prediction-card.tsx, src/components/alerts/PredictiveAlerts.tsx
* Aceite: em src/pages/DashboardRedesigned.tsx a linha de 'atenção necessária' vem antes da de 'carteira UAPI' (grep -nE 'atenção necessária|carteira UAPI'); grep -c 'animate-ping' src/components/dashboard/AlertActionCard.tsx retorna 0; grep -c -- '-ml-3' src/components/ui/timeline-item.tsx retorna 0; em / a 1366 px, sem pendências, o cartão não é vermelho; em / a 375 px o selo de Aprovações fica dentro do próprio botão; texto de 'Ver Mapa' com contraste de 4,5:1 ou mais
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

### E075 — Subir a lista de Pedidos e alinhar os cartões

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: Em 1366×768 o primeiro pedido só começa a 556 px do topo: há um botão de atualizar no cabeçalho e outro, repetido, sozinho numa linha de 58 px, e busca e filtros ocupam linhas separadas. Na mesma fileira os cartões têm alturas diferentes (410, 298 e 367 px) e os endereços são cortados em uma linha, sem forma de ler o resto.
* Usuário percebe: É preciso rolar para ver os pedidos, os cartões ficam desencontrados e o endereço termina em reticências.
* Evidência: src/pages/OrdersPage.tsx:348,369,417,449; src/pages/orders/OrderCard.tsx:43,52,55,70,84,90,96. Contagem: 2 controles de atualizar no computador; 3 alturas diferentes na primeira fileira
* Mudança: 1) OrdersPage: apagar a linha separada do DataRefreshIndicator (369); o indicador discreto do cabeçalho, hoje só no celular ('sm:hidden'), passa a aparecer em toda largura e diz há quanto tempo a lista foi atualizada. O botão 'Atualizar pedidos' do cabeçalho fica, porque esse indicador discreto não é clicável. 2) Busca e filtros: 'flex flex-col gap-3 sm:gap-4' → 'flex flex-col gap-3 lg:flex-row lg:items-center', com a caixa de busca em 'lg:max-w-sm lg:flex-1'. 3) OrderCard: motion.div ganha className 'h-full'; Card 'overflow-hidden group' → 'flex h-full flex-col overflow-hidden group'; CardContent ganha 'flex-1'. 4) Linha do número: bloco da esquerda com 'min-w-0', número com 'truncate' e title, linha com 'gap-2'; selo com 'shrink-0 whitespace-nowrap'. 5) Os dois endereços: 'line-clamp-1' → 'line-clamp-2' com title={endereço}.
* Arquivos: src/pages/OrdersPage.tsx, src/pages/orders/OrderCard.tsx
* Aceite: grep -c '<DataRefreshIndicator' src/pages/OrdersPage.tsx retorna 1 (hoje 2); grep -c 'label="Atualizar pedidos"' src/pages/OrdersPage.tsx continua em 1; grep -c 'line-clamp-1' src/pages/orders/OrderCard.tsx retorna 0 (hoje 2); em /orders a 1366×768 o topo do primeiro cartão fica a 430 px ou menos e os cartões da mesma fileira têm a mesma altura; em /orders a 375 px o selo não sai do cartão
* Impacto: A · Esforço: M · Risco: B
* Depende de: E058, E060
* Status: [ ]

### E076 — Enxugar os passos do Novo Pedido

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: O Novo Pedido mostra três indicadores de progresso ao mesmo tempo e repete o título do passo e a validade da cotação. O aviso de endereço não encontrado cobre os botões, e a saída 'Usar o endereço como digitado' nunca aparece, porque nenhum dos 2 formulários a liga. No fim, a janela fecha sozinha em 1,5 segundo, sem número do pedido.
* Usuário percebe: O usuário fica preso num aviso sobre os botões, confirma sem rever o veículo e perde a confirmação antes de anotar o número.
* Evidência: src/components/orders/AddressAutocomplete.tsx:400,414; src/components/orders/newOrder/SenderSection.tsx:51,53,85,124; src/components/orders/newOrder/RecipientSection.tsx:50,94; src/components/orders/newOrder/RouteVehicleSection.tsx:55; src/components/orders/newOrder/QuotedStep.tsx:60,75,80,109; src/components/orders/newOrder/NewOrderFormView.tsx:37,40,43,130; src/components/orders/newOrder/useOrderSubmission.ts:374; src/components/orders/NewOrderDialog.tsx:99,107; src/components/orders/newOrder/SenderSection.tsx:43; src/components/orders/newOrder/RecipientSection.tsx:42. Contagem: 3 indicadores de progresso; 0 usos de onUseTypedAddress nos formulários. O aviso de mudança de preço não foi visto na tela
* Mudança: 1) AddressAutocomplete: o aviso sem resultado sai de 'absolute z-50 w-full mt-1' e entra no fluxo ('mt-1 w-full'). SenderSection e RecipientSection passam onUseTypedAddress, que grava o texto, limpa a coordenada e fecha o aviso. 2) Nome e telefone: 'grid grid-cols-2 gap-2' → 'grid grid-cols-1 gap-3 sm:grid-cols-2' e todos os rótulos com 'flex h-5 items-center text-xs'. 3) Opção de veículo: nome em cima e descrição embaixo ('flex flex-col items-start'). 4) NewOrderFormView: manter 'Passo X de 4' e apagar a barra Progress; apagar o título repetido dentro das seções; o motivo do rodapé só aparece quando nenhum campo mostra o próprio erro. 5) QuotedStep: apagar 'Expira em' com data e manter o contador; incluir Veículo, Agendamento e Adicionais no resumo; valores da mudança de preço com formatCurrency. 6) Sucesso: trocar o setTimeout de 1500 ms por onSuccess() imediato; a janela fica aberta com 'Pedido criado', o número da Lalamove e os botões 'Ver pedido' (/orders?q=<número>) e 'Criar outro'; apagar o rascunho guardado (esquecerRascunho) assim que o pedido é criado, para a janela não reabrir com um pedido já enviado; 'Ver pedido', 'Criar outro' e o fechar do passo final chamam resetAll() e não pedem confirmação de descarte (o aviso de dado não salvo ignora o passo 'done').
* Arquivos: src/components/orders/AddressAutocomplete.tsx, src/components/orders/NewOrderDialog.tsx, src/components/orders/newOrder/SenderSection.tsx, src/components/orders/newOrder/RecipientSection.tsx, src/components/orders/newOrder/RouteVehicleSection.tsx, src/components/orders/newOrder/QuotedStep.tsx, src/components/orders/newOrder/NewOrderFormView.tsx, src/components/orders/newOrder/useOrderSubmission.ts
* Aceite: grep -c '1500' src/components/orders/newOrder/useOrderSubmission.ts retorna 0 (hoje 1); grep -l 'onUseTypedAddress' src/components/orders/newOrder/*.tsx lista SenderSection e RecipientSection (hoje nenhum); grep -c '<Progress' src/components/orders/newOrder/NewOrderFormView.tsx retorna 0 (hoje 1); no Novo Pedido a 375 px, com endereço sem resultado, o aviso não cobre nenhum botão; a janela de sucesso continua aberta após 5 segundos e, fechada e reaberta, o formulário vem vazio (testar com a Lalamove simulada, sem criar corrida real)
* Impacto: A · Esforço: G · Risco: M
* Depende de: E023
* Status: [ ]

### E077 — Subir valor e ações no detalhe do pedido

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: No detalhe do pedido, o valor é o 7º bloco e aparece a 1097 px do topo; as ações são o último, com o primeiro botão a 2564 px e o Cancelar a 2732 px, numa janela que mostra 691 px por vez. O link de rastreio aparece duas vezes.
* Usuário percebe: Para saber quanto custou ou cancelar um pedido é preciso rolar quase quatro telas dentro da janela.
* Evidência: src/components/orders/OrderDetailModal.tsx:40,41,45,55; src/components/orders/orderDetail/OrderFactsCard.tsx:24; src/components/orders/orderDetail/RouteSection.tsx:42; src/components/orders/orderDetail/OrderDetailHeader.tsx:27; src/components/orders/orderDetail/DriverSection.tsx:51,53. Contagem: conteúdo de 2855 px para 691 px visíveis; 2 botões de rastreio
* Mudança: 1) OrderDetailModal, nova ordem: resumo, OrderFactsCard, OrderActions, rota, motorista, inteligência, análise de IA, códigos, comprovantes, rastreio e comunicação. 2) Em OrderActions, separar a linha 'Fechar' e deixá-la no fim da janela; os botões de ação sobem. 3) RouteSection: apagar o botão de rastreio e os imports que sobrarem; fica o do cabeçalho. 4) DriverSection: iniciais do motorista limitadas a 2 letras com .slice(0, 2), como na lista, e círculo com 'shrink-0'. Nenhuma ação muda de regra nem de confirmação.
* Arquivos: src/components/orders/OrderDetailModal.tsx, src/components/orders/orderDetail/OrderActions.tsx, src/components/orders/orderDetail/RouteSection.tsx, src/components/orders/orderDetail/DriverSection.tsx
* Aceite: grep -nE '<(OrderFactsCard|OrderActions|RouteSection)' src/components/orders/OrderDetailModal.tsx mostra OrderFactsCard, OrderActions e RouteSection nessa ordem (hoje RouteSection vem primeiro); grep -c 'slice(0, 2)' src/components/orders/orderDetail/DriverSection.tsx retorna 1 (hoje 0); grep -c "Abrir rastreio" src/components/orders/orderDetail/RouteSection.tsx retorna 0 (hoje 2); em /orders?pedido=<id> a 1366×768 o valor e o primeiro botão de ação aparecem sem rolar; há um só botão de rastreio na janela
* Impacto: A · Esforço: M · Risco: B
* Depende de: E001, E022
* Status: [ ]

### E078 — Fazer a decisão de Aprovações caber na primeira dobra

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: Cada aprovação ocupa 732 px e, em 1366×768, nenhum botão de decisão aparece sem rolar; um texto fixo sobre o score gasta mais 120 px antes da fila. No celular não há botão de aprovar nem de rejeitar, só a dica escrita '← Rejeitar | Aprovar →'. Um véu colorido pelo tempo de espera cobre o cartão e o aviso 'urgente' usa azul de informação.
* Usuário percebe: Para aprovar ou rejeitar é preciso rolar; no celular é preciso adivinhar que se arrasta o cartão, que aparece todo avermelhado.
* Evidência: src/pages/ApprovalsPage.tsx:525,548; src/pages/approvals/ApprovalCard.tsx:173,229,247,277,292; src/components/approvals/SwipeableApprovalCard.tsx:235,322,338,353; src/components/approvals/UrgencyIndicator.tsx:207,227,283,292,295; src/components/approvals/WaitingTimeCounter.tsx:42. Contagem: 0 botões de decisão na primeira dobra; fatores em vermelho sobre vermelho com contraste de 3,5:1. A cor de 'urgente' não foi vista na tela
* Mudança: 1) ApprovalsPage: o cartão 'Sobre o Score de Risco' vira o link 'Como funciona o score' ao lado das abas, abrindo o mesmo texto num Popover que já existe. 2) ApprovalCard: conteúdo em 'grid gap-4 lg:grid-cols-2' (números e fatores à esquerda; pedido, notas e espera à direita); as duas linhas de botões viram uma só ('flex flex-wrap gap-2'), na ordem Aprovar, Rejeitar, Whitelist, Blacklist, todos com size 'sm'. 3) SwipeableApprovalCard: no lugar da dica, dois botões de 44 px, Rejeitar (outline) e Aprovar (default, o mesmo da E059), com as mesmas funções do gesto, que continua. 4) UrgencyRing: véu 'absolute inset-0' com opacidade de 30% → faixa sólida 'absolute inset-y-0 left-0 w-1', sem piscar; vale também para a fila do painel. 5) Fatores de risco: variant 'outline' com 'border-destructive/40 text-foreground'. 6) Tempo 'urgente' e prioridade Média: tokens info → warning. No contador, 'urgente' fica sólido ('bg-warning text-warning-foreground') para continuar diferente de 'atenção' ('bg-warning/20 text-warning'). 7) Em urgency.test.tsx, a cor esperada de 'urgent' passa de 'bg-info' para 'bg-warning'; o caso que exige cores diferentes entre atenção e urgente continua valendo.
* Arquivos: src/pages/ApprovalsPage.tsx, src/pages/approvals/ApprovalCard.tsx, src/components/approvals/SwipeableApprovalCard.tsx, src/components/approvals/UrgencyIndicator.tsx, src/components/approvals/WaitingTimeCounter.tsx, src/lib/urgency.test.tsx
* Aceite: grep -c 'info' src/components/approvals/WaitingTimeCounter.tsx retorna 0 (hoje 1); grep -c 'variant="destructive"' src/components/approvals/SwipeableApprovalCard.tsx retorna 0 (hoje 1); npx vitest run src/lib/urgency.test.tsx passa; em /approvals a 1366×768 o primeiro cartão mede 420 px ou menos e seus 4 botões aparecem sem rolar; em /approvals a 375 px cada cartão tem Rejeitar e Aprovar com 44 px de altura
* Impacto: A · Esforço: M · Risco: M
* Depende de: E021, E034, E059, E064
* Status: [ ]

### E079 — Liberar espaço para os cartões em Motoristas

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: Em 1366×768 a lista de motoristas abre com 0 cartões, mesmo após 7 segundos, porque a quantidade inicial é fixada quando os dados ainda não chegaram. Acima dela há totais repetidos, uma linha só para o aviso de atualização (82 px), outra só para Filtros Avançados (68 px) e uma dica que pisca (56 px). No cartão, os 5 nomes medidos saem cortados.
* Usuário percebe: A tela parece vazia, com 'Exibindo 0 de 5', e quando os cartões aparecem os nomes vêm como 'Carlos Edua…'.
* Evidência: src/hooks/useListaProgressiva.ts:31; src/pages/DriversPage.tsx:152,163,184,230,265; src/components/drivers/AdvancedFilters.tsx:75; src/pages/drivers/DriverCard.tsx:75,85,105,118; src/pages/drivers/DriverStatsCards.tsx:57. Contagem: 0 cartões montados em 1366×768; 5 de 5 nomes cortados; 4 de 4 rótulos dos totais cortados em 375 px
* Mudança: 1) useListaProgressiva: useState(() => Math.min(inicial, totalSeguro)) → useState(inicial); o total visível já é limitado logo abaixo. Acrescentar o caso 'total passa de 0 para 75' no teste. 2) DriversPage: apagar o cartão do cabeçalho com atualizar e três totais (já estão nos cartões de baixo) e pôr ali o indicador que hoje ocupa a linha sozinho. 3) Filtros Avançados: o botão vai para o fim da linha das situações ('ml-auto') e o painel continua abrindo abaixo; para isso AdvancedFilters recebe os botões de situação como children e os desenha na mesma linha do seu botão. 4) Dica de deslizar: só no celular, sem emoji nem piscar ('sm:hidden text-xs text-muted-foreground text-center'). 5) DriverCard: 'gap-4' → 'gap-3'; foto 64 → 48 px ('w-12 h-12'); nome 'truncate' → 'line-clamp-2 break-words', em botão que abre o perfil; menu sempre visível ('opacity-100'). 6) DriverStatsCards, já com o cartão único da E065: no celular, rótulo e complemento em linhas separadas e sem corte por reticências.
* Arquivos: src/hooks/useListaProgressiva.ts, src/hooks/__tests__/useListaProgressiva.test.ts, src/pages/DriversPage.tsx, src/components/drivers/AdvancedFilters.tsx, src/pages/drivers/DriverCard.tsx, src/pages/drivers/DriverStatsCards.tsx
* Aceite: grep -c 'useState(inicial)' src/hooks/useListaProgressiva.ts retorna 1 (hoje 0); grep -c 'py-2 animate-pulse' src/pages/DriversPage.tsx retorna 0 (hoje 1); npx vitest run src/hooks/__tests__/useListaProgressiva.test.ts passa com o caso novo; em /drivers a 1366×768 há cartões montados sem rolar e o topo dos totais fica a 220 px ou menos; em /drivers a 375 px os 4 rótulos dos totais aparecem inteiros; clicar no nome abre o perfil
* Impacto: A · Esforço: M · Risco: M
* Depende de: E058, E060, E065
* Status: [ ]

### E080 — Reorganizar cabeçalho e abas do perfil do motorista

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: No perfil do motorista, foto de 80 px, nome de 24 px, contatos e medidor grande disputam uma linha sem quebra, e as abas não rolam: não há adaptação para o celular em nenhum desses pontos. O mesmo número de falhas se chama 'Entregas Pendentes' numa aba e 'Taxa de Falha' em outra.
* Usuário percebe: No celular o nome fica espremido e as últimas abas somem; no histórico, entregas que falharam parecem ainda pendentes.
* Evidência: src/components/drivers/DriverProfileModal.tsx:73,76,91,97,103,110,111,119; src/components/drivers/DriverProfileTabs.tsx:142,201,209,210. Contagem: 1 número com 2 nomes e 2 totais repetidos em selos coloridos
* Mudança: 1) Cabeçalho: 'flex items-start gap-5' → 'flex flex-wrap items-start gap-4 sm:flex-nowrap'; foto 'w-20 h-20' → 'w-14 h-14 sm:w-20 sm:h-20'; nome 'text-2xl font-bold' → 'text-lg font-semibold leading-snug break-words'; contatos com 'flex-wrap gap-x-4 gap-y-1'. 2) Medidor: 'sm' no celular ('sm:hidden') e 'lg' a partir de 640 px ('hidden sm:block'), como o cartão de Aprovações já faz. 3) Abas: 'px-6' → 'overflow-x-auto px-4 sm:px-6'; lista 'gap-6' → 'w-max gap-4 sm:gap-6'; ícone da aba 'hidden sm:block'. 4) DriverProfileTabs: 'Entregas Pendentes' → 'Entregas não concluídas'; os dois selos coloridos viram número simples 'font-semibold tabular-nums'.
* Arquivos: src/components/drivers/DriverProfileModal.tsx, src/components/drivers/DriverProfileTabs.tsx
* Aceite: grep -c 'Entregas Pendentes' src/components/drivers/DriverProfileTabs.tsx retorna 0 (hoje 1); grep -c '<DialogTitle className="text-2xl' src/components/drivers/DriverProfileModal.tsx retorna 0 (hoje 1); em /drivers a 375 px, com o perfil aberto, o nome aparece inteiro, a janela não rola para os lados e todas as abas são alcançadas deslizando a faixa
* Impacto: M · Esforço: P · Risco: B
* Depende de: E024
* Status: [ ]

### E081 — Subir o primeiro alerta e deixar as ações visíveis

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: Em 1366×768 o primeiro alerta só começa a 586 px do topo, abaixo de uma barra de ferramentas em cartão próprio. As ações de cada alerta ficam invisíveis até passar o mouse (60 botões escondidos em 20 alertas) e, em 375 px, ainda ocupam espaço e deixam 4 px para o título. O número do pedido aparece como código interno longo, e o total escolhido como filtro fica com texto de contraste 1,4:1.
* Usuário percebe: No celular não se lê o título nem se descobre como reconhecer um alerta, e no computador é preciso rolar para chegar ao primeiro.
* Evidência: src/pages/AlertsPage.tsx:237,260; src/components/alerts/alertsAdvanced/AlertListItem.tsx:104,172,177; src/components/alerts/AlertsDetailDialog.tsx:106,107; src/components/alerts/AlertsStatsCards.tsx:98,105,119,133; src/components/alerts/alertsAdvanced/AlertsToolbar.tsx:52,87. Contagem: 60 botões invisíveis com 20 alertas; título com 4 px em 375 px
* Mudança: 1) AlertsPage: levar a barra de ferramentas do cartão próprio para dentro do CardHeader da lista, 'pb-4' → 'py-3', e tirar o ícone decorativo do título. 2) AlertListItem: linha com 'flex-wrap sm:flex-nowrap'; ações sem 'opacity-0 group-hover:opacity-100', sempre visíveis, e no celular em linha própria ('w-full justify-end sm:w-auto'). 3) Código do pedido → link 'Ver pedido' para hrefDoPedido({ id: alert.orderId }), que não aciona o clique da linha; no detalhe, também 'Ver motorista' para /drivers?motorista=<id>. 4) AlertsStatsCards, já com o cartão único da E065: selecionado = só 'ring-2 ring-primary', sem fundo em degradê; ícone e número mantêm a cor da gravidade, sem 'text-white'. 5) AlertsToolbar: 'Agrupar' → 'Agrupar: Gravidade' e 'Ordenar' → 'Ordenar: Mais recentes', com o nome da opção em uso; no menu, 'Por severidade' → 'Por gravidade'. 6) alertsSections.test.tsx: montar AlertsDetailDialog dentro de MemoryRouter, porque o detalhe passa a ter links.
* Arquivos: src/pages/AlertsPage.tsx, src/components/alerts/alertsAdvanced/AlertListItem.tsx, src/components/alerts/AlertsDetailDialog.tsx, src/components/alerts/AlertsStatsCards.tsx, src/components/alerts/alertsAdvanced/AlertsToolbar.tsx, src/components/alerts/__tests__/alertsSections.test.tsx
* Aceite: grep -c 'opacity-0' src/components/alerts/alertsAdvanced/AlertListItem.tsx retorna 0 (hoje 1); grep -c 'gradient' src/components/alerts/AlertsStatsCards.tsx retorna 0 (hoje 4); em /alerts a 1366×768 o topo do primeiro alerta fica a 490 px ou menos; em /alerts a 375 px o título tem ao menos 200 px de largura e as ações aparecem sem passar o mouse
* Impacto: A · Esforço: M · Risco: B
* Depende de: E002, E065
* Status: [ ]

### E082 — Fazer os grupos de alertas abrirem e fecharem

* Onda: 5 Telas das tarefas frequentes
* Tipo: Correção
* Problema: O clique no cabeçalho do grupo dispara duas trocas seguidas, uma do botão e outra do componente que abre e fecha, e uma anula a outra. Como só os grupos de gravidade começam abertos, 3 dos 4 agrupamentos (sem grupo, por tipo e por tempo) mostram 0 dos 20 alertas.
* Usuário percebe: Ao agrupar por tipo ou por tempo a lista fica vazia, e clicar no grupo não abre nada.
* Evidência: src/pages/AlertsPage.tsx:53,303,304,309; src/components/alerts/alertsAdvanced/AlertGroupHeader.tsx:10,24,27; src/hooks/useAlertGrouping.ts:87,98,109. Contagem: 2 trocas por clique; 3 de 4 agrupamentos com 0 alertas visíveis
* Mudança: 1) AlertGroupHeader: apagar onClick={onToggle} e a propriedade onToggle; o CollapsibleTrigger já faz a troca. 2) AlertsPage: guardar os grupos fechados em vez dos abertos: openGroups com ['CRITICAL', 'WARNING', 'INFO'] → closedGroups = new Set() vazio; open={!closedGroups.has(group.key)}; onOpenChange={(aberto) => …} tira a chave quando abre e põe quando fecha; isOpen segue o mesmo valor. Assim todo agrupamento começa aberto. 3) Acrescentar um teste: um clique fecha o grupo e o segundo abre.
* Arquivos: src/pages/AlertsPage.tsx, src/components/alerts/alertsAdvanced/AlertGroupHeader.tsx, src/components/alerts/alertsAdvanced/__tests__/AlertGroupHeader.test.tsx (novo)
* Aceite: grep -rn 'onToggle' src/components/alerts/alertsAdvanced/AlertGroupHeader.tsx src/pages/AlertsPage.tsx retorna 0 linhas (hoje 4); em /alerts a 1366 px, cada um dos 4 agrupamentos mostra todos os alertas ao ser escolhido; um clique no cabeçalho fecha o grupo e outro abre
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E083 — Remover medições falsas e inglês do Mapa ao Vivo

* Onda: 5 Telas das tarefas frequentes
* Tipo: Correção
* Problema: O mapa mostra 5 indicadores que são texto fixo e nunca mudam: latência "14MS", última atualização "AGORA", "Rede Estável", coletas "OK" e entregas "LIVE". Outros 9 textos estão em inglês e a frase da rota normal fala em "vetor de deslocamento".
* Usuário percebe: O operador lê que o sinal é de agora e que a rede está estável mesmo quando o motorista parou de enviar posição.
* Evidência: src/components/map/MapHUD.tsx:385; src/components/map/MapHUD.tsx:394; src/components/map/MapSearchPanel.tsx:125; src/components/map/MapLegend.tsx:71; src/components/map/MapLegend.tsx:78; src/components/map/MapHUD.tsx:163; src/components/map/liveMap/LiveMapControlBar.tsx:122; src/pages/LiveMapPage.tsx:197; contagem: 5 indicadores fixos em 3 arquivos
* Mudança: MapHUD.tsx: apagar os blocos Latência (383-386) e Last Update (392-395); 163 "ON ROUTE"/"OFF ROUTE" → "Na rota"/"Fora da rota"; 277 "Vetor de deslocamento otimizado. Sem anomalias críticas no quadrante atual." → "Na rota prevista."; 323 "Trend:" → "Tendência:"; 341 "Ultimo sinal de GPS" → "Último sinal de GPS" (valor calculado, manter); 349 "Sem atualizacao ha mais de" → "Sem atualização há mais de" e "posicao" → "posição"; 388 "Bearing" → "Direção". MapSearchPanel.tsx: 121 "Drivers" → "motoristas"; apagar 123-126 (Rede Estável). MapLegend.tsx: apagar o bloco 65-80 (coletas OK e entregas LIVE). LiveMapControlBar.tsx:122 "Rescan Network" → "Enquadrar motoristas" (o botão só ajusta o zoom para mostrar todos). LiveMapLoadingOverlay.tsx:17 "Establishing Satellite Link..." → "Carregando mapa...". LiveMapMetricsHud.tsx: 26 "Global Status" → apagar; 29 "Control Center" → "Resumo da frota". MapHistoryPanel.tsx:142 "Time Travel" → "Histórico do trajeto". LiveMapPage.tsx: 196 "Atualização por polling a cada 10s (Realtime desativado)" → "O mapa busca posições novas a cada 10 segundos"; 197 "Polling 10s" → "Atualiza a cada 10 s".
* Arquivos: src/components/map/MapHUD.tsx, src/components/map/MapSearchPanel.tsx, src/components/map/MapLegend.tsx, src/components/map/MapHistoryPanel.tsx, src/components/map/liveMap/LiveMapControlBar.tsx, src/components/map/liveMap/LiveMapLoadingOverlay.tsx, src/components/map/liveMap/LiveMapMetricsHud.tsx, src/pages/LiveMapPage.tsx
* Aceite: grep -rnE "14MS|>AGORA<|>LIVE<|>OK<|Rede Estável|O(N|FF) ROUTE|Trend:|Bearing|Last Update|>Drivers<|Vetor de|Rescan Network$|Satellite Link|Global Status|Control Center|Time Travel|Polling 10s|Ultimo sinal|Sem atualizacao" src/components/map src/pages/LiveMapPage.tsx --include=*.tsx --exclude-dir=__tests__ não devolve nenhuma linha (hoje 19 linhas); em /live-map com um motorista selecionado, "Último sinal de GPS" continua mostrando o tempo real.
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

### E084 — Compactar a tabela de Incidentes

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: Cada linha tem 77 px e só 2 incidentes inteiros cabem na tela de 1366×768. O selo "Em Aberto" quebra em duas linhas e pisca em 19 de 25 registros, e a descrição fica presa em 200 px mesmo em monitor de 1920.
* Usuário percebe: Para ler a lista é preciso rolar o tempo todo, e quase tudo pisca, então nada chama atenção de verdade.
* Evidência: src/pages/incidents/IncidentDesktopTable.tsx:36; src/pages/incidents/IncidentDesktopTable.tsx:40; src/pages/incidents/IncidentDesktopTable.tsx:92; src/pages/incidents/IncidentDesktopTable.tsx:98; src/pages/incidents/IncidentDesktopTable.tsx:110; src/pages/incidents/IncidentDesktopTable.tsx:120; src/components/ui/table.tsx:61; contagem: 19 de 25 selos quebrados; linha de 77 px a 1366; descrição de 200 px em tabela de 1614 px a 1920
* Mudança: Em IncidentDesktopTable.tsx: 36 "pb-4" → "p-4"; apagar o ícone decorativo (39-41) e o import Sparkles; 92 "max-w-[200px]" → "w-[40%] max-w-0"; 93 <p className="truncate"> → <TruncateText className="block text-muted-foreground" title={incident.description}>; 98 somar "whitespace-nowrap"; 110 "shadow-sm animate-pulse" → "shadow-sm whitespace-nowrap"; botões de ação (120, 129, 138) size="sm" → size="icon-sm" (o nome falado dos botões Resolver e Excluir, que hoje não existe, fica com a E136); todas as TableCell com "px-3 py-2" e TableHead com "h-10 px-3".
* Arquivos: src/pages/incidents/IncidentDesktopTable.tsx
* Aceite: Em /incidents a 1366 px, cada linha mede no máximo 49 px e "Em Aberto" fica em uma linha; a 1920 px uma descrição de 65 caracteres aparece inteira; grep -nE "animate-pulse|Sparkles|max-w-\[200px\]" src/pages/incidents/IncidentDesktopTable.tsx não devolve nada (hoje 4 linhas).
* Impacto: M · Esforço: P · Risco: B
* Depende de: E002
* Status: [ ]

### E085 — Mostrar a tabela de Avaliações na primeira dobra e corrigir a escala da nota

* Onda: 5 Telas das tarefas frequentes
* Tipo: Correção
* Problema: A primeira avaliação só aparece a 614 px do topo em 1366×768 e a 1208 px no celular, onde nenhuma linha cabe na primeira tela. O detalhe mostra a nota "/100", mas o cálculo vai de 0 a 10. No celular a tabela de 1011 px fica espremida em 277 px.
* Usuário percebe: Quem abre a tela vê totais e filtros, não avaliações; e uma nota 8 de 10, que é risco alto, parece 8 de 100.
* Evidência: src/pages/EvaluationsPage.tsx:231; src/pages/EvaluationsPage.tsx:278; src/pages/EvaluationsPage.tsx:285; src/pages/EvaluationsPage.tsx:354; src/pages/EvaluationsPage.tsx:366; src/pages/EvaluationsPage.tsx:410; src/pages/evaluations/EvaluationDetails.tsx:84; supabase/functions/evaluate-driver/risk.ts:194; contagem: 7 cartões de total, 10 colunas, 3 códigos de origem em inglês
* Mudança: EvaluationsPage.tsx: 231 "grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4" → "flex gap-2 overflow-x-auto md:grid md:grid-cols-4 md:gap-4 lg:grid-cols-7", cada cartão com "min-w-[104px] shrink-0" e CardContent "p-4" (a troca do "pt-4" já vem da E071); apagar o CardHeader "Filtros" (278-283) e usar CardContent "p-4"; 285 "grid-cols-1 md:grid-cols-4 gap-4" → "grid-cols-2 md:grid-cols-4 gap-3" com a busca em "col-span-2 md:col-span-1"; 354 → "hidden md:block overflow-x-auto" e, ao lado, lista "md:hidden" de cartões p-3 com motorista, nota e nível, resultado e data, com os mesmos registros da página atual da tabela, abrindo o mesmo detalhe (modelo: IncidentMobileList.tsx); 364 "Taxa Falha" → "Falhas"; 366 "Trigger" → "Origem"; 410 código → WEBHOOK "Automática", MANUAL "Manual", SYSTEM "Sistema". EvaluationDetails.tsx: 59 "Order ID" → "Pedido"; 63 "Trigger" → "Origem" e 64 com os mesmos três nomes; 84 "/100" → "/10". O tamanho do número do detalhe fica com E053.
* Arquivos: src/pages/EvaluationsPage.tsx, src/pages/evaluations/EvaluationDetails.tsx
* Aceite: Em /evaluations a primeira avaliação começa em até 550 px do topo a 1366×768 e em até 780 px a 375×812, sem rolagem lateral da página nem da lista no celular (só a faixa de totais desliza); grep -nE "/100|>(Trigger|Order ID)<" src/pages/EvaluationsPage.tsx src/pages/evaluations/EvaluationDetails.tsx não devolve nada (hoje 4 linhas).
* Impacto: A · Esforço: M · Risco: B
* Depende de: E053, E066, E071
* Status: [ ]

### E086 — Compactar o topo de Contatos

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: O cartão de filtros gasta 128 px para mostrar um campo de busca e uma lista, porque tem um título "Filtros" próprio e margem de 24 px. A lista só começa a 348 px do topo em 1366×768.
* Usuário percebe: Sobra menos tela para os contatos, que são o motivo de abrir a página.
* Evidência: src/pages/ContactsPage.tsx:97; src/pages/ContactsPage.tsx:98; src/pages/ContactsPage.tsx:100; contagem: 1 cartão de 128 px para 2 campos; lista a 348 px (1366) e cerca de 500 px (375)
* Mudança: Em ContactsPage.tsx: apagar o CardHeader "Filtros" (97-99); 100 "grid gap-3 md:grid-cols-[1fr_200px]" → "grid gap-3 p-4 md:grid-cols-[1fr_200px]". A diferença de altura entre busca e lista é resolvida em E002.
* Arquivos: src/pages/ContactsPage.tsx
* Aceite: Em /contacts a 1366×768 o primeiro contato começa em até 300 px do topo e pelo menos 6 aparecem inteiros; grep -n ">Filtros<" src/pages/ContactsPage.tsx não devolve nada (hoje 1 linha).
* Impacto: M · Esforço: P · Risco: B
* Depende de: E002
* Status: [ ]

## Onda 6 — Demais telas

### E087 — Equilibrar gráficos e indicadores de Métricas

* Onda: 6 Demais telas
* Tipo: Ajuste
* Problema: Os dois gráficos lado a lado têm 389 e 351 px, um degrau de 38 px. A palavra "Bloqueado" sai cortada no eixo, 2 de 5 nomes somem no celular e 2 de 4 títulos de indicador ficam cortados a 375 px. A rosca escreve cada valor duas vezes.
* Usuário percebe: O painel parece desalinhado e no celular não dá para saber qual barra é qual.
* Evidência: src/pages/MetricsPage.tsx:218; src/pages/MetricsPage.tsx:246; src/pages/MetricsPage.tsx:269; src/pages/MetricsPage.tsx:295; src/pages/MetricsPage.tsx:308; src/pages/MetricsPage.tsx:324; src/pages/MetricsPage.panels.tsx:172; src/pages/MetricsPage.panels.tsx:174; contagem: 2 cartões com 38 px de diferença, 2 de 5 nomes ausentes e 2 de 4 títulos cortados a 375
* Mudança: MetricsPage.tsx: 218 "truncate" → "line-clamp-2 leading-tight min-h-8 md:min-h-0"; 246 e 308 somar "h-full" ao Card; na área do gráfico de barras do cartão 308, "h-[180px] md:h-[250px]" → "h-[180px] md:h-[250px] lg:h-[288px]"; 269 apagar a prop label da rosca (os selos de 295-301 já dizem nome e valor); 324 width={60} → width={84} e somar interval={0}. MetricsPage.panels.tsx: 172 e 187 "p-6" → "p-4"; 173 e 188 "p-4" → "p-2"; 174 e 189 "w-8 h-8" → "w-5 h-5". Tamanho de títulos e números fica com E052 e E053.
* Arquivos: src/pages/MetricsPage.tsx, src/pages/MetricsPage.panels.tsx
* Aceite: Em /metrics a 1366 px a altura dos dois cartões de gráfico difere em no máximo 1 px e "Bloqueado" aparece inteiro; a 375 px os 5 nomes do eixo e os 4 títulos de indicador aparecem inteiros; grep -n "width={60}" src/pages/MetricsPage.tsx não devolve nada (hoje 1 linha).
* Impacto: M · Esforço: P · Risco: B
* Depende de: E052, E053
* Status: [ ]

### E088 — Corrigir rosca, rótulos e indicadores de Métricas de Entrega

* Onda: 6 Demais telas
* Tipo: Correção
* Problema: A legenda da rosca mostra só 4 situações, mesmo quando há 8, e 6 de 8 rótulos saem cortados no celular. As setas de alta e baixa são fixas e não comparam nada, e o risco crítico usa a cor de destaque da marca em vez de vermelho.
* Usuário percebe: O dono não vê parte das entregas na legenda e lê uma tendência de alta que ninguém calculou.
* Evidência: src/pages/DeliveryMetricsPage.tsx:95; src/pages/DeliveryMetricsPage.tsx:93; src/pages/DeliveryMetricsPage.tsx:63; src/pages/DeliveryMetricsPage.tsx:64; src/pages/DeliveryMetricsPage.tsx:31; src/pages/DeliveryMetricsPage.tsx:60; src/pages/DeliveryMetricsPage.tsx:119; src/pages/DeliveryMetricsPage.tsx:132; contagem: 4 de 8 situações fora da legenda; 6 de 8 rótulos cortados e indicadores com cerca de 610 px de altura a 375
* Mudança: Em DeliveryMetricsPage.tsx: 31 CRITICAL "text-accent" → "text-destructive font-semibold"; 60 "grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4" → "grid-cols-2 lg:grid-cols-4 gap-2 md:gap-4"; 63 ícone TrendingUp → CheckCircle2 e barra de progresso com "[&>div]:bg-success"; 64 TrendingDown → XCircle; 68 CardHeader somar "p-4" (mantém pb-2) e 69 CardContent "p-4 pt-0"; 93 apagar a prop label da rosca; 95 statusData.slice(0, 4).map → statusData.map; 99 XAxis somar interval={0}; 108 "OK" → "Concluídas"; 109 "Cancel." → "Canceladas"; 111 "Rating" → "Nota"; 119 código → LOW "Baixo", MEDIUM "Médio", HIGH "Alto", CRITICAL "Crítico"; 132 "p-6" → "p-4"; 133 "p-3" → "p-2" e ícone "w-8 h-8" → "w-5 h-5".
* Arquivos: src/pages/DeliveryMetricsPage.tsx
* Aceite: grep -nE "slice\(0, 4\)|TrendingUp|TrendingDown|>Rating<|Cancel\.<|text-accent" src/pages/DeliveryMetricsPage.tsx não devolve nada (hoje 7 linhas); em /delivery-metrics a 375 px os 4 indicadores ocupam até 340 px de altura e a soma dos selos da rosca é igual ao total de pedidos.
* Impacto: A · Esforço: P · Risco: B
* Depende de: E040, E052, E053, E055
* Status: [ ]

### E089 — Arredondar a taxa e identificar o gráfico do SLA

* Onda: 6 Demais telas
* Tipo: Correção
* Problema: A taxa de pontualidade é impressa sem arredondar: com 84 de 91 entregas no prazo o texto vira 92,3076923076923%, com 502 px de largura num anel de 192 px. Sem entrega no dia, 3 cartões mostram "0min" com "Dentro da meta", "Recorde do dia" e "Pior caso". O gráfico tem 2 séries e nenhuma legenda.
* Usuário percebe: O número principal da tela vaza do anel, e num dia sem entregas a tela comemora um recorde de zero minuto.
* Evidência: src/pages/SLADashboardPage.tsx:119; src/hooks/useSLAMetrics.ts:147; src/hooks/useSLAMetrics.ts:155; src/pages/SLADashboardPage.tsx:159; src/pages/SLADashboardPage.tsx:164; src/pages/SLADashboardPage.tsx:181; src/pages/SLADashboardPage.tsx:285; src/pages/SLADashboardPage.tsx:292; contagem: 1 taxa sem arredondamento, 3 cartões com valor falso, 2 séries sem legenda
* Mudança: Em SLADashboardPage.tsx: 119 `${metrics.onTimeRate}%` → `${metrics.onTimeRate.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`; quando metrics.onTimeRate === null, trocar os valores de Tempo Médio (159), Mais Rápida (180) e Mais Lenta (189) por "—" sem "min", e as linhas de apoio (160-172, 181, 190) por "Sem entregas hoje" em "text-xs text-muted-foreground mt-2"; no AreaChart, importar Legend de recharts e incluir <Legend wrapperStyle={{ fontSize: 12 }} /> antes das duas Area; 292 "No Prazo" → "No prazo". Tamanho do número e cores ficam com E053 e E041.
* Arquivos: src/pages/SLADashboardPage.tsx
* Aceite: Em /sla com 84 de 91 entregas no prazo o anel mostra "92,3%" sem passar da borda; sem entregas medidas no dia não aparecem "Dentro da meta", "Recorde do dia" nem "Pior caso"; grep -c "<Legend" src/pages/SLADashboardPage.tsx devolve 1 (hoje 0).
* Impacto: A · Esforço: P · Risco: B
* Depende de: E041, E053
* Status: [ ]

### E090 — Corrigir gráficos, ranking e indicadores de Relatórios

* Onda: 6 Demais telas
* Tipo: Correção
* Problema: Os gráficos por dia desenham 4 séries sempre em zero, porque o código cria os dias e nunca soma os pedidos. No ranking, o selo é sempre verde: 8 de 10 motoristas com 0% aparecem como bons. No celular os 10 nomes ficam com 0 a 13 px de largura.
* Usuário percebe: O dono olha o relatório e conclui que não houve entrega no período, e não consegue ler quem é quem no ranking.
* Evidência: src/pages/reports/useReportData.ts:136; src/pages/reports/useReportData.ts:141; src/pages/reports/ReportOverviewTab.tsx:43; src/pages/reports/ReportDistributionTab.tsx:82; src/pages/reports/ReportDriversTab.tsx:48; src/pages/reports/ReportDriversTab.tsx:25; src/pages/reports/ReportStatsCards.tsx:68; src/pages/ReportsPage.tsx:252; contagem: 4 séries em zero; 8 de 10 selos verdes com 0%; 10 de 10 nomes ilegíveis a 375; cartões de 136 a 167 px a 1366
* Mudança: useReportData.ts: depois da linha 137, para cada pedido somar deliveries++, completed++ (os de completedOrders) e cancelled++ (os de cancelledOrders) no dia format(new Date(order.created_at), "yyyy-MM-dd"), a mesma chave de acumularAvgTimeDiario. ReportOverviewTab.tsx:65 width={100} → width={130}. ReportDriversTab.tsx: 25 "flex items-center gap-4 p-4" → "flex flex-wrap sm:flex-nowrap items-center gap-3 sm:gap-4 p-4"; 40 somar "flex-wrap gap-y-1"; apagar 43 (repete a porcentagem); 46 somar "w-full sm:w-auto justify-end"; 48 variant fixo "success" → success a partir de 85, warning a partir de 70, destructive abaixo (mesmos cortes de SLADashboardPage.tsx:55-56), e muted com "—" se completedDeliveries for 0; texto `${driver.onTimeRate}%` → `${driver.onTimeRate}% no prazo`. ReportStatsCards.tsx, já com o cartão único da E065: "h-full" nos blocos que envolvem os 4 cartões e no próprio cartão; caixa do ícone oculta abaixo de 640 px ("hidden sm:block"); no Tempo Médio, a seta verde vira o ícone de relógio em "text-muted-foreground" e "Tempo entre coleta e entrega" → "Da coleta à entrega". ReportsPage.tsx: 137 ícone somar "shrink-0"; 252 "grid-cols-1 md:grid-cols-2 lg:grid-cols-4" → "grid-cols-2 lg:grid-cols-4".
* Arquivos: src/pages/reports/useReportData.ts, src/pages/reports/ReportOverviewTab.tsx, src/pages/reports/ReportDriversTab.tsx, src/pages/reports/ReportStatsCards.tsx, src/pages/ReportsPage.tsx
* Aceite: Em /reports, num período com pedidos, a soma da série "Total" do gráfico por dia é igual ao total de entregas do cartão; no ranking um motorista com 0% e entregas concluídas tem selo vermelho; a 375 px os nomes têm pelo menos 100 px; a 1366 px os 4 cartões têm a mesma altura; grep -n "variant=\"success\"" src/pages/reports/ReportDriversTab.tsx não devolve nada (hoje 1 linha).
* Impacto: A · Esforço: M · Risco: B
* Depende de: E040, E065
* Status: [ ]

### E091 — Reorganizar os filtros de Relatórios Avançados

* Onda: 6 Demais telas
* Tipo: Ajuste
* Problema: Em 2 de 7 listas o texto fica centralizado, porque o ícone entra como terceiro item da linha. Os dois campos de custo têm 108 px e cortam o texto enquanto sobram cerca de 512 px livres. Com 25 filtros salvos o cartão chega a 544 px e os indicadores só começam a 803 px do topo.
* Usuário percebe: Os filtros parecem desalinhados, não se lê o valor digitado, e o relatório é empurrado para fora da tela.
* Evidência: src/pages/advancedReports/ReportsFilters.tsx:57; src/pages/advancedReports/ReportsFilters.tsx:117; src/pages/advancedReports/ReportsFilters.tsx:126; src/pages/advancedReports/ReportsFilters.tsx:152; src/pages/advancedReports/ReportsFilters.tsx:156; src/pages/advancedReports/ReportsFilters.tsx:158; src/pages/advancedReports/ReportsFilters.tsx:187; contagem: 2 de 7 listas centralizadas; 2 campos de 108 px; 4 textos com "preset"
* Mudança: Em ReportsFilters.tsx: 57 e 117 envolver ícone e SelectValue em <div className="flex min-w-0 items-center gap-2"> (div, porque a lista força os span diretos a virar bloco de uma linha) e tirar "mr-2" do ícone; mover a lista Motorista (116-124) para depois do bloco de custo; 126 somar "xl:col-span-2" ao bloco de custo; 152 "xl:col-span-2" → "sm:col-span-2 lg:col-span-1 xl:col-span-3"; lista de filtros salvos (162-180) dentro de <div className="flex max-h-24 flex-wrap gap-2 overflow-y-auto">; 187 "h-8 w-40" → "h-9 w-48"; textos: 158 "Presets:" → "Filtros salvos:"; 160 "Nenhum preset salvo" → "Nenhum filtro salvo"; 174 "Excluir preset" → "Excluir filtro salvo"; 183 "Nome do preset" → "Nome do filtro".
* Arquivos: src/pages/advancedReports/ReportsFilters.tsx
* Aceite: Em /reports/advanced a 1366 px os 7 textos das listas começam na mesma distância da borda e cada campo de custo tem pelo menos 200 px; com 25 filtros salvos a lista deles ocupa no máximo 96 px; grep -nE "Presets:|preset salvo|Excluir preset|Nome do preset" src/pages/advancedReports/ReportsFilters.tsx não devolve nada (hoje 4 linhas).
* Impacto: M · Esforço: P · Risco: B
* Depende de: E002
* Status: [ ]

### E092 — Ajustar período, indicadores e exportação do Analytics

* Onda: 6 Demais telas
* Tipo: Correção
* Problema: A cor dos indicadores depende só do sinal: alertas subindo 262% aparecem em verde, como boa notícia. O período é cortado em 140 px, os 4 botões de exportar são ícones sem dica, e no celular o primeiro gráfico só aparece a 1006 px do topo.
* Usuário percebe: O dono vê verde quando os problemas aumentam e não sabe qual botão baixa o PDF.
* Evidência: src/pages/AnalyticsDashboardPage.tsx:283; src/pages/AnalyticsDashboardPage.tsx:268; src/pages/AnalyticsDashboardPage.tsx:186; src/pages/AnalyticsDashboardPage.tsx:208; src/pages/AnalyticsDashboardPage.tsx:234; src/pages/AnalyticsDashboardPage.tsx:433; src/hooks/useAnalyticsData.ts:140; src/hooks/useAnalyticsData.ts:145; contagem: 1 de 4 indicadores com cor invertida; 4 botões só com ícone; o campo melhorMenor existe e a tela não usa
* Mudança: Em AnalyticsDashboardPage.tsx: 186 "w-[140px]" → "w-[180px]"; 208 Button size="icon" → IconButton de src/components/ui/icon-button.tsx com variant="outline" e label "Exportar como CSV", "Excel", "JSON" ou "PDF" (igual a SLODashboardPage.tsx:161); 234 "grid gap-4 md:grid-cols-2 lg:grid-cols-4" → "grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4"; 238 e 276 "p-6" → "p-4"; no indicador Alertas (268) somar melhorMenor: true e em 283 usar verde quando a mudança é boa (change > 0 e não melhorMenor, ou change < 0 e melhorMenor), vermelho no contrário e "text-muted-foreground" em 0; 286 e 288 somar "shrink-0"; 295 "w-12 h-12 rounded-xl flex" → "hidden w-12 h-12 rounded-xl sm:flex"; 433-439 seta pelo sinal de p.change, cor pela mesma regra com p.melhorMenor (variant "success" ou "destructive"), sem selo quando p.change for 0.
* Arquivos: src/pages/AnalyticsDashboardPage.tsx
* Aceite: Em /analytics, com alertas em alta a variação aparece em vermelho com seta para cima; "Total de motoristas" não mostra selo de variação; passar o mouse nos 4 botões mostra "Exportar como CSV", "Exportar como Excel", "Exportar como JSON" e "Exportar como PDF"; a 375 px os indicadores ficam em 2 colunas; grep -nE "w-\[140px\]|stat.change >= 0 \? .text-success" src/pages/AnalyticsDashboardPage.tsx não devolve nada (hoje 2 linhas).
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E093 — Tornar legíveis selos e formulário das Regras de Risco

* Onda: 6 Demais telas
* Tipo: Padronização
* Problema: Regras desligadas ficam com 60% de opacidade, e com 25 regras isso deixa 58 textos abaixo do contraste mínimo de 4,5:1 no tema claro e 59 no escuro. No formulário, "Total de Entregas" sai cortado num campo de 145 px.
* Usuário percebe: É difícil ler justamente a regra que está desligada, e ao criar uma regra não se vê qual campo foi escolhido.
* Evidência: src/pages/RiskRulesPage.tsx:270; src/pages/RiskRulesPage.tsx:281; src/pages/RiskRulesPage.tsx:278; src/pages/RiskRulesPage.dialogs.tsx:114; src/pages/RiskRulesPage.dialogs.tsx:116; contagem: 58 textos abaixo de 4,5:1 no claro e 59 no escuro com 25 regras
* Mudança: RiskRulesPage.tsx: 270 "opacity-60" → "border-dashed bg-muted/40"; 278-282 variant={rule.is_active ? "success" : "muted"} sem classe de cor. O selo de pontos (303-311) já perde a cor própria na E064. RiskRulesPage.dialogs.tsx: 114 "grid-cols-1 sm:grid-cols-3" → "grid-cols-1 sm:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_5.5rem]".
* Arquivos: src/pages/RiskRulesPage.tsx, src/pages/RiskRulesPage.dialogs.tsx
* Aceite: grep -nE "opacity-60|/20 text-(success|destructive|warning|info)" src/pages/RiskRulesPage.tsx não devolve nada (hoje 5 linhas); em /risk-rules os textos de uma regra desligada têm contraste de pelo menos 4,5:1 nos dois temas; no formulário a 1366 px "Total de Entregas" aparece inteiro.
* Impacto: M · Esforço: P · Risco: B
* Depende de: E034, E064
* Status: [ ]

### E094 — Alinhar cartões e tabela da Base de Dados CRM

* Onda: 6 Demais telas
* Tipo: Ajuste
* Problema: São 7 cadastros em uma grade de 6 colunas, e o último cartão sobra sozinho na segunda linha com cerca de 935 px vazios ao lado. No celular a tabela tem 987 px em 323 px visíveis e o botão "Ver" fica fora da tela. A linha de 77 px deixa só 3 registros à vista em 1366×768.
* Usuário percebe: A tela parece quebrada, e no celular é preciso arrastar a tabela para o lado para achar o botão que abre o registro.
* Evidência: src/pages/ExternalDataPage.tsx:107; src/pages/ExternalDataPage.tsx:116; src/pages/ExternalDataPage.tsx:185; src/pages/ExternalDataPage.tsx:188; src/pages/ExternalDataPage.tsx:189; src/pages/ExternalDataPage.tsx:253; src/components/ui/table.tsx:61; contagem: 7 cadastros em 6 colunas; botão "Ver" a 953 px do lado esquerdo em tela de 375; 3 linhas visíveis a 1366×768
* Mudança: Em ExternalDataPage.tsx: 107 "grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3" → "grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3"; 116 "p-4 flex items-center gap-3" → "p-3 flex items-center gap-2"; nos títulos (183-188) e nas células correspondentes: Fornecedor, Cargo / Departamento, Cidade/UF e Telefone somar "hidden sm:table-cell"; Endereço e Email somar "hidden md:table-cell"; títulos com "h-10 px-3" e células com "px-3 py-2"; Nome e Ver seguem em todas as larguras.
* Arquivos: src/pages/ExternalDataPage.tsx
* Aceite: Em /external-data a 1366 e a 1920 px os 7 cartões têm o mesmo topo e cada linha mede no máximo 49 px; a 375 px o botão "Ver" aparece sem rolagem lateral; grep -n "lg:grid-cols-6" src/pages/ExternalDataPage.tsx não devolve nada (hoje 1 linha).
* Impacto: A · Esforço: P · Risco: B
* Depende de: E002
* Status: [ ]

### E095 — Mostrar o eixo inteiro e a cor certa no SLO

* Onda: 6 Demais telas
* Tipo: Correção
* Problema: Os 2 gráficos puxam o eixo 10 px para fora da área e dão só 44 px aos números, que saem cortados. O selo "Saudável" usa a cor da marca e "Em risco" sai cinza, em vez de verde e amarelo. A frase do tempo de resposta termina no meio: "95% das operações abaixo de".
* Usuário percebe: Não dá para ler a escala do gráfico, e o selo de risco parece neutro.
* Evidência: src/pages/SLODashboardPage.tsx:243; src/pages/SLODashboardPage.tsx:252; src/pages/SLODashboardPage.tsx:272; src/pages/SLODashboardPage.tsx:275; src/pages/SLODashboardPage.tsx:30; src/pages/SLODashboardPage.tsx:31; src/pages/SLODashboardPage.tsx:198; contagem: 2 gráficos com margem negativa e eixo de 44 px; 2 de 3 selos com cor errada
* Mudança: Em SLODashboardPage.tsx: 243 e 272 left: -10 → left: 0; 252 e 275 width={44} → width={56}; 29 tipo do campo badge → "success" | "warning" | "destructive"; 30 badge "default" → "success"; 31 badge "secondary" → "warning"; 198 "95% das operações abaixo de" → "95% das operações respondem em até este tempo".
* Arquivos: src/pages/SLODashboardPage.tsx
* Aceite: grep -nE "left: -10|width=\{44\}|operações abaixo de" src/pages/SLODashboardPage.tsx não devolve nada (hoje 5 linhas); grep -nE "badge: '(default|secondary)'" src/pages/SLODashboardPage.tsx não devolve nada (hoje 3 linhas); em /slo a 1366 e a 375 px "100%" e valores de 4 dígitos com "ms" aparecem inteiros no eixo.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E096 — Fechar os vazios e explicar as métricas de Performance

* Onda: 6 Demais telas
* Tipo: Ajuste
* Problema: Dois cartões são esticados até 340 px e ficam com cerca de 187 px vazios. As 5 métricas têm nome em inglês técnico, repetido em dois lugares, e uma seta de piora aparece já na primeira medição. No celular o ícone de informação encolhe para 3 px.
* Usuário percebe: A tela tem buracos e só um programador entende o que cada número mede.
* Evidência: src/pages/PerformanceDashboardPage.tsx:280; src/pages/PerformanceDashboardPage.tsx:88; src/pages/PerformanceDashboardPage.tsx:347; src/pages/PerformanceDashboardPage.tsx:360; src/pages/PerformanceDashboardPage.tsx:399; src/components/performance/WebVitalsProducao.tsx:25; src/components/performance/WebVitalsProducao.tsx:136; src/components/performance/WebVitalsProducao.tsx:165; contagem: 10 nomes em inglês (5 em cada arquivo); 2 cartões com cerca de 187 px vazios; 3 pontos soltos por cartão
* Mudança: PerformanceDashboardPage.tsx: 280, 288, 296, 304 e 312 → "Carregamento do conteúdo principal", "Resposta ao toque", "Estabilidade da tela", "Primeiro conteúdo", "Resposta do servidor"; 88 também devolver null quando metric.delta === metric.value (primeira medição); 347 somar "shrink-0"; juntar as duas grades (360-384) em uma "grid gap-6 md:grid-cols-2 lg:grid-cols-9": nota "md:col-span-2 lg:col-span-3 lg:row-span-2", as 2 primeiras métricas "lg:col-span-3" e as 3 seguintes "lg:col-span-2" (a última também "md:col-span-2"), com cada MetricCard dentro de uma div que recebe essas classes; 399 traduzir o tipo: navigate "Acesso direto", reload "Recarregada", back-forward e back-forward-cache "Voltar ou avançar", outros e vazio "—". WebVitalsProducao.tsx: 25-29 com os mesmos 5 nomes; 102 e 136 "lg:grid-cols-3" → "lg:grid-cols-3 xl:grid-cols-5"; apagar os três <span>·</span> (165, 167, 169).
* Arquivos: src/pages/PerformanceDashboardPage.tsx, src/components/performance/WebVitalsProducao.tsx
* Aceite: grep -rnE "Contentful Paint|Next Paint|Layout Shift|First Byte|<span>·</span>" src/pages/PerformanceDashboardPage.tsx src/components/performance/WebVitalsProducao.tsx não devolve nada (hoje 13 linhas); em /performance a 1366 px os 5 cartões de métrica ficam em 2 fileiras ao lado da nota; a 375 px o ícone de informação mede 20 px.
* Impacto: M · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

### E097 — Reorganizar os canais em Configurações de Alertas e unificar os nomes

* Onda: 6 Demais telas
* Tipo: Correção
* Problema: Os 7 canais dividem uma única linha e os nomes ficam espremidos entre a chave e o botão de teste. O mesmo alerta tem até 3 nomes: 18 dos 24 tipos têm nome diferente aqui e na central de alertas, e 2 aparecem sem acento ao criar uma configuração.
* Usuário percebe: A pessoa liga "Entrega Atrasada" aqui, recebe "Atraso na Entrega" lá e não sabe que é o mesmo aviso.
* Evidência: src/pages/alert-configurations/alertConfigCard/ChannelGrid.tsx:32; src/pages/alert-configurations/alertConfigCard/ChannelGrid.tsx:62; src/pages/AlertConfigurationsPage.tsx:44; src/pages/AlertConfigurationsPage.tsx:46; src/pages/alert-configurations/alertConfigCard/constantes.ts:24; src/hooks/useAlertGrouping.ts:46; src/pages/alert-configurations/alertConfigCard/RecipientsAccordion.tsx:21; contagem: 18 de 24 nomes diferentes (15 sem contar maiúsculas); 11 de 15 na lista de criação; 7 canais em 1 linha
* Mudança: ChannelGrid.tsx: 32 "grid-cols-2 md:grid-cols-7 gap-2" → "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2"; 62 "text-xs font-medium flex-1" → "min-w-0 flex-1 truncate text-xs font-medium" e title com o nome do canal. constantes.ts: apagar o mapa alertTypeLabels (20-50) e reexportar o de src/hooks/useAlertGrouping.ts:44, que passa a ser o único (export const alertTypeLabels = rotulos as Record<string, string>, porque a tela consulta por texto livre). AlertConfigurationsPage.tsx: 39-59 manter os mesmos 15 tipos, com label vindo de alertTypeLabels. RecipientsAccordion.tsx:21 "canal(is) ativo(s)" → "1 canal ativo" ou "N canais ativos". Atualizar os nomes esperados em src/pages/alert-configurations/AlertConfigCard.test.tsx:58-65.
* Arquivos: src/pages/alert-configurations/alertConfigCard/ChannelGrid.tsx, src/pages/alert-configurations/alertConfigCard/constantes.ts, src/pages/alert-configurations/alertConfigCard/RecipientsAccordion.tsx, src/pages/AlertConfigurationsPage.tsx, src/pages/alert-configurations/AlertConfigCard.test.tsx
* Aceite: grep -rnE "Entrega Atrasada|Aprovacao|Integracao|canal\(is\)" src/pages/AlertConfigurationsPage.tsx src/pages/alert-configurations não devolve nada (hoje 5 linhas); grep -rn "alertTypeLabels: Record" src devolve só src/hooks/useAlertGrouping.ts (hoje 2 arquivos); em /alert-configurations a 1366 px os 7 nomes de canal aparecem inteiros; npx vitest run src/pages/alert-configurations/AlertConfigCard.test.tsx passa.
* Impacto: M · Esforço: P · Risco: B
* Depende de: E002
* Status: [ ]

### E098 — Subir a tabela do Histórico de Notificações

* Onda: 6 Demais telas
* Tipo: Ajuste
* Problema: Com 6 avisos de localização pendentes, a tabela começa a 962 px do topo e nenhuma linha aparece em 1366×768. O cartão de avisos lista até 100 itens: com 75 deles, no celular, os filtros vão parar a 9824 px. A grade de 5 totais em 2 colunas deixa um buraco de 178×101 px.
* Usuário percebe: Quem abre o histórico não vê o histórico; precisa rolar várias telas para chegar nele.
* Evidência: src/pages/notificationHistory/PendingGeoEventsCard.tsx:79; src/hooks/useNotificationHistory.ts:285; src/pages/notificationHistory/PendingGeoEventsCard.tsx:92; src/pages/notificationHistory/StatsCards.tsx:53; src/pages/notificationHistory/StatsCards.tsx:56; src/pages/NotificationHistoryPage.tsx:76; src/pages/NotificationHistoryPage.tsx:79; src/pages/NotificationHistoryPage.tsx:133; contagem: até 100 avisos abertos; tabela a 962 px com 6 avisos; 5 totais em 2 colunas
* Mudança: PendingGeoEventsCard.tsx: 79 mostrar os 3 primeiros avisos e, se houver mais, um Button variant="ghost" size="sm" "Ver todos (N)" / "Mostrar menos"; 92 "parada {n}" → "coleta" quando 0 e "entrega N" nos demais. StatsCards.tsx, já com o cartão único da E065: grades (18 e 53) "grid-cols-2 md:grid-cols-5 gap-4" → "grid-cols-3 md:grid-cols-5 gap-2 md:gap-4", com o cartão Total em "col-span-2 md:col-span-1"; 21, o cartão de carregamento, "pt-6" → "p-4"; ícone dos totais oculto abaixo de 768 px. NotificationHistoryPage.tsx: apagar o cartão "Filtros" (79-130) e levar as duas listas e o contador para um CardHeader "flex flex-row flex-wrap items-center gap-3 space-y-0 p-4" no cartão da tabela (133); contador "notificação(ões) encontrada(s)" → "1 notificação" ou "N notificações".
* Arquivos: src/pages/notificationHistory/PendingGeoEventsCard.tsx, src/pages/notificationHistory/StatsCards.tsx, src/pages/NotificationHistoryPage.tsx
* Aceite: Em /notification-history a 1366×768 com 6 avisos pendentes, ao menos 1 linha da tabela aparece sem rolar; a 375 px com 75 avisos, o cartão de avisos mostra 3 itens e o botão "Ver todos (75)"; os 5 totais não deixam célula vazia; grep -nE ">Filtros<|notificação\(ões\)" src/pages/NotificationHistoryPage.tsx não devolve nada (hoje 2 linhas).
* Impacto: A · Esforço: M · Risco: B
* Depende de: E065
* Status: [ ]

### E099 — Traduzir eventos, papéis e status da Mensageria

* Onda: 6 Demais telas
* Tipo: Padronização
* Problema: As abas mostram o código interno do banco: 14 rotas com nomes como DRIVER_CONFIRMATION_DUE, 7 status em inglês no filtro, papéis como "supplier" e nomes de tabela nas legendas. A aba Métricas está sem acentos.
* Usuário percebe: Quem configura os avisos não entende qual mensagem está ligando ou desligando sem perguntar a um programador.
* Evidência: src/pages/messagingSettings/RouteRow.tsx:84; src/pages/messagingSettings/RouteRow.tsx:85; src/pages/messagingSettings/LedgerTab.tsx:34; src/pages/messagingSettings/LedgerTab.tsx:74; src/pages/messagingSettings/TemplatesTab.tsx:54; src/pages/messagingSettings/UsageTab.tsx:79; src/pages/messagingSettings/OptoutsTab.tsx:77; src/pages/messagingSettings/MetricasTab.tsx:145; contagem: 14 rotas criadas em supabase/migrations/20261126120000_messaging_foundation.sql:295; 7 status e 4 papéis sem tradução (as 14 rotas usam 2 desses papéis)
* Mudança: formatadores.ts: criar nomeDoEvento(codigo), que usa alertTypeLabels de src/hooks/useAlertGrouping.ts e mais 6 nomes (DRIVER_CONFIRMATION_DUE "Confirmação de coleta pendente", ORDER_PICKED_UP "Pedido coletado", DRIVER_STOP_COMPLETED "Parada concluída", ORDER_EDITED "Pedido alterado", ORDER_SCHEDULED_REMINDER "Lembrete de coleta agendada", ORDER_COMPLETED "Pedido concluído"), e nomeDoPapel (driver "Motorista", supplier "Fornecedor", customer "Cliente", internal "Equipe"); status e canais reaproveitam statusConfig e channelLabels de src/pages/notificationHistory/labels.ts. Usar em RouteRow.tsx (73, 84, 85, 94, 97, 106, 115, 131, 137, 193), LedgerTab.tsx (33 "todos" → "Todos"; 34-40; 74, 76, 79), TemplatesTab.tsx (54, 56), TemplateDialog.tsx (76) e UsageTab.tsx (103). Textos: UsageTab 61 "Somatório de messaging_usage" → "Total do mês", 79 "Últimos 60 registros de messaging_usage." → "Últimos 60 registros.", 92 "Provider" → "Provedor"; ProvidersTab 75, 137, 142, 156 e 161 "Provider" → "Provedor", 216 e 253 "ledger" → "histórico de mensagens"; OptoutsTab 77 → "Estes números não recebem avisos automáticos.", 86 → "Nenhum número bloqueado."; MetricasTab: apagar o selo (142-144) e a frase com nomes de tabela (145), com o CardDescription que sobra vazio, 73 "ledger de mensagens" → "histórico de mensagens" e acentuar 73-158 (últimos, Período, números, saída, até, média, confirmação). MessagingSettingsPage.tsx: 22 "templates e ledger" → "modelos e mensagens", 33 "Templates" → "Modelos", 34 "Opt-outs" → "Bloqueados", 35 "Ledger" → "Mensagens"; os valores das abas na URL não mudam. Atualizar MessagingSettingsPage.test.tsx nas linhas 139, 190 e 220, que procuram 'Somatório de messaging_usage', 'mover sms para cima' e 'remover whatsapp'.
* Arquivos: src/pages/messagingSettings/formatadores.ts, src/pages/messagingSettings/RouteRow.tsx, src/pages/messagingSettings/LedgerTab.tsx, src/pages/messagingSettings/TemplatesTab.tsx, src/pages/messagingSettings/UsageTab.tsx, src/pages/messagingSettings/MetricasTab.tsx, src/pages/MessagingSettingsPage.tsx, src/pages/messagingSettings/*.tsx, src/pages/MessagingSettingsPage.test.tsx
* Aceite: grep -rnE ">(queued|sent|delivered|read|failed|suppressed|expired|Provider|Templates|Opt-outs|Ledger)<|\{(route|template|row)\.(event|role|channel|status)\}<|(de|por) (messaging_usage|is_phone_opted_out)|<code>|dos ultimos|(os|estes) numeros|de saida" src/pages/messagingSettings src/pages/MessagingSettingsPage.tsx --include=*.tsx não devolve nada (hoje 29 linhas); npx vitest run src/pages/MessagingSettingsPage.test.tsx passa; em /settings/messaging, aba Rotas, nenhuma das 14 linhas mostra texto com sublinhado.
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

### E100 — Alinhar cartões e ações de Provedores de Mapa

* Onda: 6 Demais telas
* Tipo: Correção
* Problema: No celular (375 px) os 2 cartões de provedor medem 343 px e os outros 311 px, porque a linha do botão de teste não quebra. A tela tem 3 tipos de botão com destaque máximo ("Salvar" em cada provedor, "Salvar padrões" e "Cunhar novo token") e dois botões Voltar: o do cabeçalho do sistema e o da própria página.
* Usuário percebe: Dois cartões encostam na borda direita da tela, nenhum botão se destaca como o principal e há dois caminhos de volta lado a lado.
* Evidência: src/pages/MapsSettingsPage.tsx:106; src/pages/MapsSettingsPage.tsx:143; src/pages/MapsSettingsPage.tsx:228; src/pages/MapsSettingsPage.tsx:364; src/pages/MapsSettingsPage.tsx:428; src/pages/MapsSettingsPage.tsx:91; src/components/layout/Header.tsx:74. Contagem: 343 px contra 311 px em 375 px de largura, margem direita de 0 px; 3 pontos do código com botão padrão; 1 única página usa voltarRotulo
* Mudança: 1) MapsSettingsPage linha 106: "grid gap-4 md:grid-cols-2" → "grid grid-cols-1 gap-4 md:grid-cols-2". 2) Linha 143: "flex items-center justify-between gap-2" → "flex flex-wrap items-center justify-between gap-2". 3) Linha 228: acrescentar variant="outline" ao Salvar de cada provedor; "Salvar padrões" continua como botão padrão. O botão do token não muda aqui: a confirmação e a aparência dele são da E119. 4) Antes de tirar o Voltar da página, proteger o do cabeçalho, que hoje é um link comum e não avisa sobre dado não salvo: acrescentar em SaidaProtegida a função podeSair(destino): boolean, que com tela suja guarda o destino, abre a confirmação já existente e devolve false; fora do provider devolve true. No aoClicar do BackButton, depois do fecharTopo, chamar evento.preventDefault() quando podeSair(destino) for false; acrescentar esse caso em back-button.link-bloqueio.test.tsx. 5) Remover de MapsSettingsPage voltarRotulo, onVoltar, pedirSaida e o ConfirmarDescarte do fim do arquivo, com o estado e os imports que sobrarem sem uso
* Arquivos: src/pages/MapsSettingsPage.tsx, src/components/ui/back-button.tsx, src/components/layout/saida-protegida.tsx, src/components/layout/saida-protegida-contexto.ts, src/components/ui/__tests__/back-button.link-bloqueio.test.tsx
* Aceite: Em /settings/maps a 375 px todos os cartões têm a mesma largura e nenhum passa da margem direita da página; rg -n "voltarRotulo=" src/pages não retorna nada (hoje 1 linha); alterar o Raio de aproximação sem salvar e clicar no Voltar do cabeçalho abre "Sair desta tela?", e sem alteração o clique volta direto para /settings
* Impacto: M · Esforço: M · Risco: M
* Depende de: —
* Status: [ ]

### E101 — Mostrar Aprovar e Rejeitar da redefinição de senha no celular

* Onda: 6 Demais telas
* Tipo: Correção
* Problema: A tabela de pedidos mede 847 px dentro de uma janela de 275 px no celular: 4 das 6 colunas ficam fora da tela e o botão Aprovar começa em x=768. No computador (1366x768), um aviso fixo de cerca de 120 px empurra a primeira linha para y=643 e só 1 pedido aparece sem rolar.
* Usuário percebe: No celular o administrador vê o e-mail, mas não acha onde aprovar; no computador precisa rolar para ver o segundo pedido.
* Evidência: src/pages/PasswordResetApprovalsPage.tsx:168-169; src/pages/PasswordResetApprovalsPage.tsx:193-197; src/pages/PasswordResetApprovalsPage.tsx:132-140; src/pages/PasswordResetApprovalsPage.tsx:108. Contagem: tabela de 847 px em 275 px a 375 de largura; 4 de 6 colunas fora da tela; 1 linha visível em 1366x768
* Mudança: 1) Nas colunas Solicitado, IP / Dispositivo, Status, Expira e Ações, acrescentar "hidden md:table-cell" ao TableHead e ao TableCell. 2) Dentro da primeira célula, abaixo do e-mail, criar um bloco "md:hidden mt-2 space-y-2" com o selo de status, "Solicitado há <tempo>", a expiração, o IP e, quando o pedido está pendente e no prazo, os mesmos botões Aprovar e Rejeitar com os mesmos onClick e disabled; no texto do e-mail, acrescentar "break-all md:break-normal". 3) Extrair os dois botões para uma função local, para não duplicar a regra. 4) Remover o cartão "Fluxo de Aprovação Ativo" (linhas 132 a 140) e o import Shield, que fica sem uso, e levar a informação para o subtítulo da linha 108: "Gerencie solicitações de redefinição de senha" → "O e-mail de redefinição só é enviado depois da aprovação de um administrador". 5) Na barra do cartão (linhas 146 a 149), a busca de 256 px ao lado de "Todas" não cabe em 277 px: "flex gap-2" → "flex w-full gap-2 md:w-auto" e "w-64" → "min-w-0 flex-1 md:w-64 md:flex-none". De 768 px para cima a tabela continua com 6 colunas
* Arquivos: src/pages/PasswordResetApprovalsPage.tsx
* Aceite: Em /password-reset-approvals a 375x812, com um pedido pendente, Aprovar e Rejeitar terminam em x ≤ 351 sem rolagem lateral, e o campo de busca também termina em x ≤ 351; em 1366x768 a primeira linha começa em y ≤ 540; grep -c "Fluxo de Aprovação Ativo" src/pages/PasswordResetApprovalsPage.tsx retorna 0
* Impacto: A · Esforço: M · Risco: M
* Depende de: —
* Status: [ ]

### E102 — Alinhar os cartões e subir os avisos de Segurança

* Onda: 6 Demais telas
* Tipo: Correção
* Problema: No celular 2 cartões da tela de Segurança chegam a x=369, enquanto os outros terminam em 351. No computador o cartão da nota de segurança tem 620 px de altura com 280 px vazios (45%). O aviso de que o alerta de novo dispositivo não está sendo enviado só aparece depois de todos os cartões.
* Usuário percebe: Cartões desalinhados no celular, o cartão da nota esticado com quase metade vazia e um aviso importante escondido no fim da página.
* Evidência: src/pages/SecurityDashboardPage.tsx:266; src/pages/SecurityDashboardPage.tsx:90-91; src/pages/SecurityDashboardPage.tsx:349-354; src/pages/SecurityDashboardPage.tsx:372. Contagem: 2 cartões em x=369 contra 351 a 375 px de largura; cartão de 338x620 px com 280 px vazios; 2 avisos no fim da página (posição dos avisos conferida só no código)
* Mudança: 1) Linha 266: "grid md:grid-cols-2 gap-6" → "grid grid-cols-1 md:grid-cols-2 gap-6". 2) Linha 90: "grid md:grid-cols-3 gap-6" → "grid grid-cols-1 md:grid-cols-3 gap-6". 3) Linha 91: "glass-card md:col-span-1" → "glass-card md:col-span-1 self-start". 4) Mover, sem mudar o conteúdo, o bloco chaveEmailAusente (linhas 349 a 370) e o bloco scoreIndisponivel (linhas 372 a 382) para logo depois do cabeçalho, antes do comentário "Security Score Card" da linha 89. O texto e o botão do segundo aviso são da E122
* Arquivos: src/pages/SecurityDashboardPage.tsx
* Aceite: Em /security a 375 px todos os cartões terminam no mesmo x (351); em 1366 px o cartão da nota não tem mais que 40 px vazios abaixo do último item; grep -n "chaveEmailAusente.length\|Security Score Card" src/pages/SecurityDashboardPage.tsx mostra o aviso em linha menor que a do comentário do cartão; npx vitest run src/pages/__tests__/SecurityDashboardPage.chaveEmail.test.tsx passa
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E103 — Fazer a barra e o botão Todos das Permissões funcionarem

* Onda: 6 Demais telas
* Tipo: Correção
* Problema: O botão "Todos" de cada módulo de permissões não faz nada: o clique só é bloqueado. No celular a busca exige 200 px na mesma linha de dois botões e não quebra, e o selo "Selecionado" passa 25 px da borda do cartão. A lista tem altura fixa de 500 px e deixa 166 px vazios com 4 módulos.
* Usuário percebe: Clica em "Todos" e nada acontece; no celular a barra de busca vaza e o selo fica por cima da borda.
* Evidência: src/pages/permissions/PermissionModuleList.tsx:88-94; src/pages/PermissionsPage.tsx:248-251; src/pages/PermissionsPage.tsx:224; src/pages/PermissionsPage.tsx:205-207; src/pages/PermissionsPage.tsx:255. Contagem: 1 botão sem ação por módulo; selo 25 px para fora; 166 px vazios na lista; cartões de papel com 194 e 178 px de altura
* Mudança: 1) PermissionModuleList linha 90: onClick de "(e) => e.stopPropagation()" → "(e) => { e.stopPropagation(); handleToggleModuleAll(module, !allEnabled); }". 2) PermissionsPage linha 248: "flex gap-2 items-center" → "flex flex-wrap gap-2 items-center". 3) Linha 249: "flex-1 min-w-[200px]" → "w-full md:w-auto md:flex-1 md:min-w-[200px]". 4) Linha 224: o texto solto "Selecionado" → <span className="sr-only sm:not-sr-only">Selecionado</span>, mantendo o ícone de visto. 5) Linhas 205 e 207: acrescentar "h-full" ao motion.div e ao Card, para os cartões ficarem com a mesma altura. 6) Linha 255: ScrollArea "h-[500px]" → "max-h-[500px]"; com a área interna já herdando o limite (E016), a lista encolhe com poucos módulos e rola a partir de 500 px
* Arquivos: src/pages/PermissionsPage.tsx, src/pages/permissions/PermissionModuleList.tsx
* Aceite: Em /permissions, com o papel Gerente escolhido, clicar em "Todos" marca as permissões do módulo e clicar de novo desmarca; com 4 módulos fechados não sobra faixa vazia abaixo do último; com todos abertos a lista rola até o fim; a 375 px a busca ocupa uma linha inteira e nenhum selo passa da borda do cartão; em 1366 px os cartões de papel têm a mesma altura; npx vitest run src/pages/__tests__/PermissionsPage.cardsTeclado.test.tsx passa
* Impacto: M · Esforço: P · Risco: B
* Depende de: E016
* Status: [ ]

### E104 — Alinhar os países e parar de prometer bloqueio que não existe

* Onda: 6 Demais telas
* Tipo: Correção
* Problema: A própria tela avisa que a lista de países ainda não é aplicada no acesso, mas 4 textos dizem o contrário, como "não poderão mais acessar o sistema". Enquanto a lista carrega, o cartão mostra os 25 países como bloqueados, em vermelho. No celular os 19 cartões de país medem 322 px num espaço de 277 px.
* Usuário percebe: O dono acredita que bloqueou um país que continua entrando; no celular o botão de remover fica fora do cartão.
* Evidência: src/pages/GeoBlockingPage.tsx:248-253; src/pages/GeoBlockingPage.tsx:162; src/pages/GeoBlockingPage.tsx:222; src/pages/GeoBlockingPage.tsx:297; src/pages/GeoBlockingPage.tsx:333; src/pages/GeoBlockingPage.tsx:220; src/pages/GeoBlockingPage.tsx:301; src/pages/GeoBlockingPage.tsx:319. Contagem: 4 textos com promessa de bloqueio; 25 países no catálogo; 19 de 19 cartões com 322 px em 277 px a 375 de largura. O número durante o carregamento foi conferido só no código
* Mudança: 1) Linha 301: "grid gap-3 md:grid-cols-2 lg:grid-cols-3" → "grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3". 2) Linhas 309 e 311: acrescentar "min-w-0" aos dois blocos do nome. 3) Linha 319: no selo "Permitido", já sem cor própria depois da E064, usar className="hidden sm:inline-flex". 4) Linhas 207 e 220: nas duas condições de cada linha, "error ?" → "error || isLoading ?", para mostrar "—" em cinza até a lista chegar. 5) Linha 162: → "Selecione um país para incluir na lista". 6) Linha 222: "Sem acesso ao sistema" → "Fora da lista". 7) Linha 297: → "Adicione os países que devem ser permitidos". 8) Linha 333: → "{country.country_name} ({info.flag}) sai da lista de permitidos. O acesso não muda, porque a lista ainda não é aplicada."; a frase da linha 334 fica
* Arquivos: src/pages/GeoBlockingPage.tsx
* Aceite: grep -nE "Sem acesso ao sistema|não poderão mais acessar|permitir o acesso ao sistema" src/pages/GeoBlockingPage.tsx não retorna nada; em /geo-blocking a 375 px todo cartão de país cabe na largura da lista, com a lixeira visível; com a rede lenta, os dois números mostram "—" até a lista carregar; npx vitest run src/pages/__tests__/GeoBlockingPage.error.test.tsx passa
* Impacto: A · Esforço: P · Risco: B
* Depende de: E064
* Status: [ ]

### E105 — Traduzir a Saúde do Sistema e acalmar o painel de tarefas

* Onda: 6 Demais telas
* Tipo: Padronização
* Problema: A tela de Saúde do Sistema está quase toda em inglês, do título à legenda, e as mensagens de falha também: "Unknown error" aparece 5 vezes. O título "Jobs de Manutenção" tem 24 px, maior que os outros títulos de seção (20 px). No painel de tarefas, uma única falha antiga deixa a borda vermelha mesmo quando a última execução deu certo.
* Usuário percebe: Lê "Partial Degradation" e "Unknown error" sem saber o que fazer, e vê vermelho em tarefa que está funcionando.
* Evidência: src/pages/SystemHealthPage.tsx:60; src/pages/SystemHealthPage.tsx:142-146; src/pages/SystemHealthPage.tsx:173-185; src/pages/SystemHealthPage.tsx:289; src/pages/SystemHealthPage.tsx:297; src/pages/SystemHealthPage.tsx:339-352; src/hooks/healthChecks.ts:76; src/components/health/CronJobsHealthPanel.tsx:29-40. Contagem: 5 "Unknown error" em healthChecks.ts; 4 linhas de ajuda em inglês com emoji; 3 emojis de 36 px como status geral
* Mudança: 1) Selo de status (linha 60): em vez de status.toUpperCase(), usar um mapa ok → "No ar", degraded → "Instável", down → "Fora do ar" e "Sem leitura" para o resto. 2) SystemHealthPage: "System Health" → "Saúde do Sistema"; subtítulo → "Situação do sistema, do banco e das APIs externas"; "Refresh" → "Atualizar"; "Try Again" → "Tentar novamente"; "Latency" → "Resposta"; "Last checked" → "Última checagem"; Core Components → "Componentes principais"; Backend Systems → "Sistemas internos"; External APIs → "APIs externas"; Status Legend → "Legenda"; About Health Checks → "Como a checagem funciona"; linha 128 "Failed to load system health" → "Não foi possível carregar a saúde do sistema". Status geral: "Tudo funcionando" / "Todos os componentes responderam"; "Funcionando com instabilidade" / "Alguns componentes estão com problema"; "Sistema fora do ar" / "Componentes essenciais não respondem", sem o prefixo "System Status:". Cartões: Frontend → "Aplicativo" (React application → "Telas do sistema"); Database → "Banco de dados" (sem descrição em inglês); Edge Functions → "Funções do servidor" (Serverless functions → "Processamento das ações"); Realtime → "Tempo real" (WebSocket connections → "Atualização automática das telas"); Cache System → "Cache" (Materialized Views → "Resumos prontos para consulta"); Job Queue → "Fila de jobs" (Async job processing → "Tarefas em segundo plano"); Delivery API → "API de entregas"; WhatsApp Gateway → "Envio de WhatsApp"; Maps & Geocoding → "Mapas e endereços". Os nomes Lalamove, Cadastros Externos, Evolution API e Mapbox ficam. Legenda: "No ar" / "Funcionando normalmente"; "Instável" / "Resposta mais lenta"; "Fora do ar" / "Não responde"; "Sem leitura" / "Não foi possível verificar". Ajuda: "Atualização automática: a checagem roda a cada 30 segundos"; "Limite de resposta: banco acima de 1 s e funções acima de 2 s aparecem como instáveis"; "Segurança: as APIs externas são checadas pelo servidor, sem expor chaves"; "Registro: toda checagem fica registrada para consulta". 3) Remover os emojis das linhas 174 e 343 a 352; no lugar do "text-4xl" usar o ícone de getStatusIcon(health.overall), com um segundo parâmetro opcional de classe para sair com 24 px (h-6 w-6). 4) Linha 289: h3 "text-2xl font-bold" → h2 "text-lg font-semibold leading-snug"; os h2 das 3 seções (Componentes principais, Sistemas internos e APIs externas): "text-xl font-semibold" → "text-lg font-semibold leading-snug"; ícone da linha 288: h-6 w-6 → h-5 w-5. 5) healthChecks.ts: "Unknown error" → "Não foi possível verificar"; "Some tables unreachable" → "Algumas tabelas não responderam"; "Unable to check queue status" → "Não foi possível ler a fila"; "Unable to check" → "Não foi possível verificar". 6) CronJobsHealthPanel linha 29: selo Sucesso de variant "default" → "success", valor que precisa entrar no tipo da linha 17; linha 40: borda vermelha só quando a última execução falhou (status.label === "Falha"), deixando a taxa de falha no texto. A cor do selo de status é da E064, o tamanho dos títulos dentro de cartão é da E052, o do título da página é da E051 e o cabeçalho que vaza é da E026
* Arquivos: src/pages/SystemHealthPage.tsx, src/hooks/healthChecks.ts, src/components/health/CronJobsHealthPanel.tsx
* Aceite: grep -nE ">(System Health|Failed to load system health|Latency:|Core Components|Backend Systems|External APIs|Status Legend|About Health Checks|Try Again)<|^ +Refresh$|Last checked:|All Systems|Partial Degradation|System Down|Auto-refresh:" src/pages/SystemHealthPage.tsx não retorna nada; grep -cE "Unknown error|Unable to check|Some tables" src/hooks/healthChecks.ts retorna 0; em /system-health a 1366 px os 4 títulos de seção fora de cartão medem 18 px; tarefa com última execução certa e falha antiga aparece sem borda vermelha; npx vitest run src/hooks/__tests__/healthChecks.probesCache.test.ts src/hooks/__tests__/healthChecks.ociosidade.test.ts src/hooks/systemHealth.test.ts src/pages/error-state.test.tsx passa
* Impacto: M · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

### E106 — Pôr as tabelas antes do histórico no monitoramento de cache

* Onda: 6 Demais telas
* Tipo: Ajuste
* Problema: O histórico de atualizações vem antes das tabelas monitoradas: com 1 execução registrada, a primeira tabela já começa em y=866 em 1366x768, e o histórico chega a 20 execuções. Quando não há dado, a tela mostra um selo vermelho "0% saudável" como se tudo tivesse falhado.
* Usuário percebe: Abre a tela e não vê nenhuma tabela sem rolar; quando a leitura falha, acha que o cache inteiro quebrou.
* Evidência: src/pages/CacheMonitoringPage.tsx:238-240; src/pages/CacheMonitoringPage.tsx:107-109; src/pages/CacheMonitoringPage.tsx:228-229; src/pages/CacheMonitoringPage.tsx:241-242; src/pages/cacheMonitoring/CacheRefreshHistoryCard.tsx:68; src/hooks/useCacheViews.ts:94. Contagem: primeira tabela em y=866 com 1 execução em 1366x768; até 20 execuções acima das tabelas. O selo sem dado foi conferido só no código
* Mudança: 1) CacheMonitoringPage: mover {ehAdmin && <CacheRefreshHistoryCard />} da linha 238 para depois da grade de tabelas, que fecha na linha 296. 2) CacheRefreshHistoryCard linha 68: mostrar execucoes.slice(0, 5) e, havendo mais, um botão variant="ghost" size="sm" "Ver mais" que mostra as demais. 3) Criar const semLeitura = statsFailed || isLoading || totalViews === 0; com ela verdadeira, os 4 números (linhas 149, 163, 177 e 191) mostram "—", o selo da linha 228 vira variant="secondary" com o texto "Sem dados" e a barra da linha 234 some. 4) Tirar o QueryState de erro da grade (linhas 241 e 242) e mostrar <DataErrorBanner message="Não foi possível carregar o monitoramento de cache." onRetry={() => refetch()} /> logo abaixo do cabeçalho da página. 5) Sem erro e com views vazio, mostrar "Nenhuma tabela monitorada ainda" no lugar da grade vazia
* Arquivos: src/pages/CacheMonitoringPage.tsx, src/pages/cacheMonitoring/CacheRefreshHistoryCard.tsx
* Aceite: grep -n "CacheRefreshHistoryCard />\|views?.map" src/pages/CacheMonitoringPage.tsx mostra o histórico em linha maior que a das tabelas; em /cache-monitoring a 1366x768, como administrador, a primeira tabela aparece antes do histórico; com a leitura bloqueada, a tela mostra "Sem dados", os 4 números com "—" e um "Tentar novamente", sem "0% saudável"; npx vitest run src/pages/cacheMonitoring passa
* Impacto: M · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

### E107 — Pôr os filtros da telemetria no topo e corrigir os rótulos dos gráficos

* Onda: 6 Demais telas
* Tipo: Ajuste
* Problema: Os filtros que comandam os gráficos ficam depois deles: em y=2041 no computador e em y=3482 no celular. O gráfico de barras mostra 4 nomes para 8 barras, a tabela traz 4 colunas em inglês e 7 rótulos usam emoji no lugar de ícone.
* Usuário percebe: Rola a página inteira para mudar o período, lê "Offset" sem saber o que é e não descobre a que tabela metade das barras pertence.
* Evidência: src/pages/AdminTelemetriaPage.tsx:300; src/pages/AdminTelemetriaPage.tsx:293; src/pages/AdminTelemetriaPage.tsx:175-179; src/pages/AdminTelemetriaPage.tsx:393-396; src/components/admin/telemetry/TelemetryCharts.tsx:180-184; src/components/admin/telemetry/ContractVersionUsagePanel.tsx:240; src/components/admin/telemetry/__tests__/AdminTelemetriaPage.test.tsx:165-167. Contagem: filtros em y=2041 (1366 px) e y=3482 (375 px); 4 nomes para 8 barras; 7 rótulos com emoji
* Mudança: 1) AdminTelemetriaPage: mover o bloco de filtros (linhas 299 a 368) para logo depois do cabeçalho, antes do comentário "Stats Cards" da linha 216. 2) Mover <ContractVersionUsagePanel /> da linha 293 para depois do cartão da tabela de registros, que fecha na linha 441. 3) Tirar os emojis dos selos (linhas 175, 177 e 179) e das opções (linhas 307, 308, 309 e 321); o selo Lenta passa a variant="warning", sem classes amarelas. 4) Cabeçalhos das linhas 393 a 396: Records → "Registros", Limit → "Limite", Offset → "Início", Count → "Contagem", iguais nos data-label das linhas 419, 422, 425 e 428 e no cabeçalho do PDF da linha 108. 5) TelemetryCharts linha 180: height 220 → 280; linha 184: acrescentar interval={0}. 6) ContractVersionUsagePanel linha 240: "hsl(var(--emerald-500, 152 76% 40%))", token que não existe no projeto, → "hsl(var(--success))". 7) Atualizar as linhas 165 a 167 do teste da página, que procuram os selos com emoji, para "Muito Lenta", "Lenta" e "Erro". As cores das séries dos gráficos são da E041
* Arquivos: src/pages/AdminTelemetriaPage.tsx, src/components/admin/telemetry/TelemetryCharts.tsx, src/components/admin/telemetry/ContractVersionUsagePanel.tsx, src/components/admin/telemetry/__tests__/AdminTelemetriaPage.test.tsx
* Aceite: Em /telemetria a 1366 px os filtros começam em y ≤ 300; no gráfico Alertas por Tabela aparece um nome por barra; grep -nE ">(Records|Limit|Offset|Count)<" src/pages/AdminTelemetriaPage.tsx não retorna nada; grep -c "emerald-500, " src/components/admin/telemetry/ContractVersionUsagePanel.tsx retorna 0; grep -cE "🔴|🟡|❌|📅" src/pages/AdminTelemetriaPage.tsx retorna 0 (hoje 7); npx vitest run src/components/admin/telemetry passa
* Impacto: M · Esforço: M · Risco: B
* Depende de: E039
* Status: [ ]

### E108 — Pôr a lista de Webhooks antes dos painéis e apagar o alarme falso

* Onda: 6 Demais telas
* Tipo: Ajuste
* Problema: Os painéis de segurança e de configuração ocupam cerca de 620 px antes da lista: a primeira linha começa em y=1133 no computador e em y=1907 no celular. Com zero ocorrências, os cartões "Assinaturas inválidas" e "Replays rejeitados" continuam vermelho e amarelo. Se a leitura de segurança falha, o painel mostra zeros e o escudo verde.
* Usuário percebe: Precisa rolar mais de uma tela para ver o primeiro evento, e vê cor de alarme quando não há problema.
* Evidência: src/pages/WebhooksPage.tsx:175-178; src/components/webhooks/WebhookSecurityPanel.tsx:30; src/components/webhooks/WebhookSecurityPanel.tsx:76; src/components/webhooks/WebhookSecurityPanel.tsx:144-164; src/components/webhooks/WebhookSecurityPanel.tsx:178; src/components/webhooks/WebhookSecurityPanel.tsx:195-199. Contagem: primeira linha em y=1133 (1366 px) e y=1907 (375 px); 3 cartões com cor fixa; 0 usos de isError no painel. A falha de leitura foi conferida só no código
* Mudança: 1) WebhooksPage: mover <WebhookSecurityPanel /> (linha 175) e <WebhookConfigPanel /> (linha 178) para depois do cartão da lista, que fecha na linha 417, nessa ordem. 2) WebhookSecurityPanel linhas 144 a 164: nos 3 cartões, já no componente único da E065, a variante de alerta (destructive ou warning) vale só com valor de 1 para cima; com zero, variante padrão. 3) Linha 30: ler também isError e refetch; com isError, mostrar <DataErrorBanner message="Não foi possível carregar os dados de segurança." onRetry={() => refetch()} /> no lugar dos cartões e "—" nos dois selos do rodapé. 4) Linha 76: sem data, não devolver "ok": criar o estado "indisponivel", com escudo em text-muted-foreground. 5) Linha 178: até 24 h mostrar em horas ("24h", hoje sai "1d"): "windowHours < 24" → "windowHours <= 24". O erro da lista é da E122 e o vazio é da E124
* Arquivos: src/pages/WebhooksPage.tsx, src/components/webhooks/WebhookSecurityPanel.tsx
* Aceite: Em /webhooks a 1366x768 a primeira linha da lista começa em y ≤ 560; com zero ocorrências, os 3 cartões aparecem sem vermelho nem amarelo; com a leitura de segurança bloqueada, o painel mostra "Tentar novamente" e nenhum escudo verde; grep -c "isError" src/components/webhooks/WebhookSecurityPanel.tsx retorna 1 ou mais (hoje 0)
* Impacto: M · Esforço: M · Risco: B
* Depende de: E065
* Status: [ ]

### E109 — Traduzir e acentuar o Monitoramento de Erros

* Onda: 6 Demais telas
* Tipo: Padronização
* Problema: As gravidades e as fontes dos erros estão em inglês: 3 gravidades e 5 fontes, repetidas à mão nos filtros. O detalhe usa "Stack Trace", "Component Stack" e "Fingerprint", e 3 mensagens da exclusão estão sem acento.
* Usuário percebe: Lê "Promise Rejection" e "Nao da para desfazer" sem entender o que aconteceu nem o que vai apagar.
* Evidência: src/pages/ErrorMonitoringPage.tsx:38-40; src/pages/ErrorMonitoringPage.tsx:44-48; src/pages/ErrorMonitoringPage.tsx:201; src/pages/ErrorMonitoringPage.tsx:209; src/pages/ErrorMonitoringPage.tsx:217; src/pages/ErrorMonitoringPage.tsx:263-268; src/pages/ErrorMonitoringPage.tsx:316-318; src/pages/ErrorMonitoringPage.tsx:392. Contagem: 8 rótulos em inglês nos mapas, repetidos em 8 opções de filtro; 3 textos sem acento. NÃO VERIFICADO VISUALMENTE
* Mudança: 1) severityConfig: Warning → "Aviso", Error → "Erro", Critical → "Crítico". 2) sourceLabels: React Boundary → "Falha na tela", Unhandled Error → "Erro não tratado", Promise Rejection → "Falha assíncrona", Network → "Rede", Chunk Load → "Falha ao carregar a tela". 3) Nas opções dos filtros (linhas 316 a 318 e 327 a 331), trocar o texto fixo por severityConfig[valor].label e sourceLabels[valor], sem mudar o value. 4) Detalhe: Stack Trace → "Detalhe técnico", Component Stack → "Componentes envolvidos", Fingerprint → "Identificador do grupo". 5) Linha 263: "excluido" → "excluído"; linha 268: → "Não foi possível excluir o registro"; linha 392: "ocorrencias" → "ocorrências" e "Nao da para desfazer" → "Não dá para desfazer". 6) Linha 282: → "Erros do sistema em tempo real, agrupados por tipo". 7) Atualizar a linha 93 do teste de exclusão para "ocorrências"
* Arquivos: src/pages/ErrorMonitoringPage.tsx, src/pages/__tests__/ErrorMonitoringPage.excluir.test.tsx
* Aceite: grep -nE "'(Warning|Error|Critical|React Boundary|Unhandled Error|Promise Rejection|Network|Chunk Load)'|>(Warning|Error|Critical|Network|Chunk Load|Stack Trace|Component Stack)<|Fingerprint:|excluido|Nao |ocorrencias" src/pages/ErrorMonitoringPage.tsx não retorna nada; npx vitest run src/pages/__tests__/ErrorMonitoringPage.excluir.test.tsx passa
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E110 — Subir a tabela da fila de jobs e traduzir seus rótulos

* Onda: 6 Demais telas
* Tipo: Ajuste
* Problema: Um cartão só para 5 filtros empurra a tabela para y=644, e apenas 1 linha aparece em 1366x768. Os 12 tipos de job aparecem como código (lalamove_sync, pod_fetch), o texto diz "com status FAILED" e a ação de repetir se chama "Retry".
* Usuário percebe: Vê só o primeiro job sem rolar e lê códigos de programação no lugar do que cada job faz.
* Evidência: src/pages/JobQueuePage.tsx:339-344; src/pages/JobQueuePage.tsx:138; src/pages/JobQueuePage.tsx:219; src/pages/JobQueuePage.tsx:389; src/pages/JobQueuePage.tsx:406; src/pages/JobQueuePage.tsx:441; src/pages/JobQueuePage.tsx:90-95; src/hooks/useJobQueue.ts:166-179. Contagem: tabela em y=644 com 1 linha visível em 1366x768; 12 tipos mostrados como código; 4 textos com "retry"
* Mudança: 1) Tirar o cartão "Filtros" (linhas 339 a 382) e levar os 5 botões para o CardHeader do cartão Jobs, abaixo da descrição, com a classe de quebra de linha deixada pela E029. 2) Criar no arquivo o mapa ROTULO_TIPO: notification "Notificação", email "E-mail", whatsapp "WhatsApp", slack "Slack", lalamove_sync "Sincronizar Lalamove", pod_fetch "Buscar comprovante", evaluation "Avaliação", webhook "Webhook", message_fallback "Envio de contingência", geo_backfill "Completar endereços", route_plan "Planejar rota", eta_refresh "Atualizar previsão"; nas linhas 138 e 219 mostrar ROTULO_TIPO[tipo] ?? tipo. 3) Linha 389: "com status FAILED" → texto por situação ("pendentes", "em processamento", "concluídos", "com falha"). 4) Linha 406: "Próximo Retry" → "Próxima tentativa". 5) Linha 441: title "Retry" → title e aria-label "Tentar novamente". 6) Linha 90: → "Job voltou para a fila"; linha 95: → "Não foi possível tentar novamente". 7) Linhas 423 e 426: acrescentar "whitespace-nowrap" às datas. Os textos dos botões de situação são da E145 e a cor do filtro ligado é da E060
* Arquivos: src/pages/JobQueuePage.tsx
* Aceite: Em /job-queue a 1366x768 a tabela começa em y ≤ 540 e pelo menos 3 linhas aparecem sem rolar; grep -nE "Próximo Retry|\"Retry\"|para retry|fazer retry do job|<CardTitle>Filtros" src/pages/JobQueuePage.tsx não retorna nada; o selo de um job lalamove_sync mostra "Sincronizar Lalamove"
* Impacto: M · Esforço: M · Risco: B
* Depende de: E029
* Status: [ ]

### E111 — Corrigir erro, textos e rolagem da Cota da Lalamove

* Onda: 6 Demais telas
* Tipo: Correção
* Problema: Quando a leitura falha, a tela mostra "Erro ao carregar dados:" sem o motivo e sem botão de repetir, e os cartões exibem 0 com "Erros HTTP" em verde. Pelo menos 8 textos estão em inglês ou em código, como "Remaining ≤ 10" e "usage_ratio". A tabela de chamadas recentes tem rolagem própria de 384 px dentro da página e a primeira linha começa em y=954.
* Usuário percebe: Acha que está tudo certo quando a leitura falhou, e precisa rolar uma caixa dentro de outra para ver as chamadas.
* Evidência: src/pages/LalamoveQuotaPage.tsx:82-86; src/pages/LalamoveQuotaPage.tsx:106-121; src/pages/LalamoveQuotaPage.tsx:71-77; src/pages/LalamoveQuotaPage.tsx:128; src/pages/LalamoveQuotaPage.tsx:195-205; src/pages/LalamoveQuotaPage.tsx:257; src/pages/LalamoveQuotaPage.tsx:266-270; src/hooks/useLalamoveQuota.ts:91. Contagem: 3 números em 0 na falha; 2 tabelas com rolagem própria (288 e 384 px); primeira chamada em y=954 em 1366 px
* Mudança: 1) useLalamoveQuota: ler refetch do useQuery (linha 91) e devolvê-lo, com o campo na interface. 2) LalamoveQuotaPage linhas 82 a 89: cartão de erro → <DataErrorBanner message="Não foi possível carregar a cota." onRetry={() => refetch()} />. 3) Com error ou isLoading, os 4 cartões, já no componente único da E065, mostram "—" na variante padrão; sem leitura de cota, a cor de "Uso atual" (linha 56) deixa de ser verde e passa à padrão. 4) Textos: linha 71 "Rate limits da API v3" → "Limites de chamadas da API"; linha 76, com data já passada, → "Limite já renovado"; linha 111 "Quota crítica" → "Cota crítica"; linha 113 "Remaining ≤ 10" → "Restantes ≤ 10"; linha 128 "usage_ratio" → "percentual usado"; linha 128 "dos endpoints Lalamove v3" → "por endereço da API"; linha 195 "menor remaining observado" → "menor saldo restante"; linha 205 "Min. rem." → "Mínimo restante"; linha 266 "Remaining" → "Restantes". 5) Tirar "max-h-72 overflow-auto" (linha 198) e "max-h-96 overflow-auto" (linha 257), deixando a rolagem lateral do componente Table. 6) Linha 270: slice(0, 50) → 20 linhas, com botão variant="ghost" "Ver mais" que soma 20 por clique; na descrição do cartão, "Últimas 50 requisições registradas." → "Chamadas mais recentes primeiro.". 7) Linha 136: height 280 → 200. O nome da tela é da E140
* Arquivos: src/pages/LalamoveQuotaPage.tsx, src/hooks/useLalamoveQuota.ts
* Aceite: grep -nE "Rate limits|Quota crítica|usage_ratio dos|Remaining ≤|menor remaining|Min\. rem\.|>Remaining<|Últimas 50 requisi|max-h-72|max-h-96|Erro ao carregar dados" src/pages/LalamoveQuotaPage.tsx não retorna nada; em /lalamove-quota, com a leitura bloqueada, aparecem "Tentar novamente" e "—" nos 4 cartões, sem verde; em 1366 px o gráfico mede 200 px de altura, a lista de chamadas abre com até 20 linhas e nenhuma tabela tem rolagem vertical própria
* Impacto: M · Esforço: M · Risco: B
* Depende de: E065
* Status: [ ]

### E112 — Manter Salvar visível e corrigir os ícones em Configurações de Alertas

* Onda: 6 Demais telas
* Tipo: Correção
* Problema: A tela de alertas tem 2168 px de altura no computador e 3058 px no celular, e o botão Salvar fica só no topo, sem dizer se há mudança pendente. As 6 caixas de ícone não têm proteção contra encolher: no celular a do título cai de 56 para 34 px de largura e as dos cartões ficam entre 26 e 32 px.
* Usuário percebe: Muda um limite no fim da página, não vê o Salvar e sai sem gravar; no celular os quadrados dos ícones viram retângulos estreitos.
* Evidência: src/pages/SettingsPage.tsx:99-101; src/pages/SettingsPage.tsx:79; src/pages/settings/StoppedDriverCard.tsx:24; src/pages/settings/RouteDeviationCard.tsx:22; src/pages/settings/LateDeliveryCard.tsx:24; src/pages/settings/SoundSettingsCard.tsx:49; src/pages/settings/PushNotificationsCard.tsx:50. Contagem: página de 2168 px (1366 px) e 3058 px (375 px); 6 caixas sem shrink-0; caixa do título em 34x56 px no celular
* Mudança: 1) SettingsPage: envolver o cabeçalho que contém Restaurar e Salvar (hoje o bloco da linha 73; depois da E058, o PageHeader) num div "sticky top-0 z-10 bg-background/95 py-2", filho direto do contêiner da página, para ele acompanhar a rolagem até o fim. 2) Ao lado dos botões, com hasChanges, mostrar <span className="text-xs text-muted-foreground">Alterações não salvas</span>. 3) Linha 79: "w-14 h-14" → "w-10 h-10 shrink-0" e ícone da linha 83 "w-7 h-7" → "w-5 h-5", se a caixa ainda existir depois da E058. 4) Nos 5 cartões: caixa "w-12 h-12" → "w-10 h-10 shrink-0" e ícone "w-6 h-6" → "w-5 h-5" (nos dois ícones da linha 52 de SoundSettingsCard e nos das linhas 54 e 55 de PushNotificationsCard)
* Arquivos: src/pages/SettingsPage.tsx, src/pages/settings/StoppedDriverCard.tsx, src/pages/settings/RouteDeviationCard.tsx, src/pages/settings/LateDeliveryCard.tsx, src/pages/settings/SoundSettingsCard.tsx, src/pages/settings/PushNotificationsCard.tsx
* Aceite: Em /settings a 1366x768 e a 375x812, rolar até o fim mantém Salvar visível, e mudar um valor mostra "Alterações não salvas"; a 375 px as caixas de ícone medem 40x40 px; grep -rn "w-12 h-12" src/pages/settings não retorna nada (hoje 5)
* Impacto: M · Esforço: P · Risco: B
* Depende de: E058
* Status: [ ]

### E113 — Alinhar o formulário do login e unificar a marca no login e no menu

* Onda: 6 Demais telas
* Tipo: Correção
* Problema: O link "Esqueceu a senha?" fica 15 px acima da palavra "Senha", porque herda uma altura mínima de 44 px. O login mostra a marca duas vezes no computador, com nomes diferentes ("Lalamove Intelligence Hub" e "Lalamove Intelligence"), o menu lateral repete "Intelligence Hub" e o nome oficial é "Lalamove Guardian". O rodapé do painel escuro tem contraste de 3,8:1, abaixo do mínimo de 4,5:1.
* Usuário percebe: O link parece desalinhado, sobra um vão antes do campo e o sistema se apresenta com três nomes: "Intelligence Hub", "Intelligence" e, na aba do navegador, "Guardian".
* Evidência: src/pages/AuthPage.tsx:228; src/pages/AuthPage.tsx:144; src/pages/AuthPage.tsx:182; src/pages/AuthPage.tsx:171; src/components/layout/Sidebar.tsx:278; src/components/layout/MobileSidebar.tsx:142; src/index.css:347; index.html:18. Contagem: 15 px de desalinhamento; 4 pontos com "Intelligence" contra "Lalamove Guardian" no título da aba; contraste de 3,8:1
* Mudança: 1) AuthPage linha 228: "text-xs text-primary hover:underline" → "relative inline-flex min-h-0 items-center text-xs text-primary hover:underline after:absolute after:inset-x-0 after:-top-5 after:-bottom-2", que alinha o texto e mantém a área de toque de 44 px, agora invisível. 2) Linha 144: "Lalamove Intelligence Hub" → "Lalamove Guardian"; linha 182: "Lalamove Intelligence" → "Lalamove Guardian". 3) O nome não deve aparecer duas vezes a partir de 1024 px, mas o painel escuro é escondido dos leitores de tela: na linha 179 acrescentar "lg:hidden" à caixa do ícone e, na linha 182, "lg:sr-only" ao h1, que continua sendo lido. 4) Linha 171: "text-white/40" → "text-white/60". 5) Sidebar linha 278 e MobileSidebar linha 142: "Intelligence Hub" → "Guardian". 6) Atualizar o nome do título nos testes de ponta a ponta: linhas 20 e 45 de mobile-shell e linhas 41 e 54 de visual, e refazer as imagens de referência do login e as do menu (visual-navegacao). O rótulo "Email" é da E144
* Arquivos: src/pages/AuthPage.tsx, src/components/layout/Sidebar.tsx, src/components/layout/MobileSidebar.tsx, e2e/mobile-shell.e2e.ts, e2e/visual.e2e.ts
* Aceite: Em /auth a 1366 e a 375 px os centros verticais do link e do rótulo "Senha" diferem no máximo 2 px; em 1366 px o nome da marca aparece uma vez na tela; rg -n "Lalamove Intelligence|Intelligence Hub" src e2e não retorna nada (hoje 8 linhas); npx playwright test e2e/mobile-shell.e2e.ts passa
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E114 — Ajustar coordenadas e formulários das Ferramentas de Mapa

* Onda: 6 Demais telas
* Tipo: Correção
* Problema: O selo de cada ponto tem 32 px fixos e corta o nome "Origem", que precisa de 54 px; com 2 pontos, o último aparece como "Stop" em vez de "Destino". No celular, o formulário de Isócronas vai até x=589 numa tela de 375 e o campo de endereço fica com 81 px. Abas e resultados usam termos de programação, como "isRouteOptimized: true".
* Usuário percebe: Não sabe qual campo é latitude nem qual ponto é o destino; no celular não alcança Minutos e Perfil, e o endereço mostra só o começo do exemplo.
* Evidência: src/pages/map-tools/CoordinateInput.tsx:21-25; src/pages/map-tools/RouteTab.tsx:102-112; src/pages/map-tools/IsochroneTab.tsx:25-32; src/pages/map-tools/GeocodingTab.tsx:118; src/pages/map-tools/OptimizationTab.tsx:124; src/pages/map-tools/OptimizationTab.tsx:149; src/pages/MapToolsPage.tsx:36-38. Contagem: selo de 32 px para texto de 54 px; 2 campos sem rótulo por ponto; Isócronas até x=589 em 375 px; 8 selos "Stop" fixos. O resultado da otimização foi conferido só no código
* Mudança: 1) CoordinateInput linha 21: "w-8 text-center shrink-0" → "min-w-8 px-2 justify-center shrink-0"; linhas 24 e 25: "w-28" → "min-w-0 flex-1 sm:flex-none sm:w-28" e aria-label "Latitude do ponto X" e "Longitude do ponto X", com X igual ao texto do selo. 2) RouteTab linha 102: lista fixa → coords.map((_, i) => i === 0 ? "Origem" : i === coords.length - 1 ? "Destino" : `Parada ${i}`). 3) IsochroneTab linha 25: "flex gap-3" → "grid grid-cols-2 gap-3 sm:flex"; nos campos, "w-32", "w-28" e "w-36" → "w-full sm:w-32", "w-full sm:w-28" e "w-full sm:w-36". 4) GeocodingTab linha 118: "flex gap-2" → "flex flex-col gap-2 sm:flex-row". 5) OptimizationTab linha 124: "isRouteOptimized: true" → "Vale otimizar" e "isRouteOptimized: false" → "Já está próxima do ideal"; linha 149: "Threshold para marcar" → "Mínimo para marcar". 6) Abas: "Map Matching" → "Correção de GPS" e "Tilequery" → "Locais próximos", iguais nos títulos de MapMatchingTab (linhas 25 e 48) e TilequeryTab (linha 26). 7) MapMatchingTab linha 42: "Corrigir Traces" → "Corrigir trajeto"; TilequeryTab linha 35: "Consultar Features" → "Consultar locais". O tamanho da letra dos campos é da E056
* Arquivos: src/pages/map-tools/CoordinateInput.tsx, src/pages/map-tools/RouteTab.tsx, src/pages/map-tools/IsochroneTab.tsx, src/pages/map-tools/GeocodingTab.tsx, src/pages/map-tools/OptimizationTab.tsx, src/pages/map-tools/MapMatchingTab.tsx, src/pages/map-tools/TilequeryTab.tsx, src/pages/MapToolsPage.tsx
* Aceite: Em /map-tools?aba=route com 2 pontos os selos mostram "Origem" e "Destino" inteiros; a 375 px, com 3 pontos, a lixeira fica dentro do cartão, os 4 campos de /map-tools?aba=isochrone terminam em x ≤ 358 e o endereço de /map-tools?aba=geocoding mede 250 px ou mais; grep -rnE "isRouteOptimized: (true|false)|Threshold para|Corrigir Traces|Consultar Features|'Stop'|> Map Matching<|> Tilequery<" src/pages/map-tools src/pages/MapToolsPage.tsx não retorna nada (hoje 14 linhas)
* Impacto: M · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

## Onda 7 — Estados e retorno

### E115 — Fazer Desfazer realmente restaurar o alerta dispensado

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: Na tela de Alertas, "Desfazer" só mostra o aviso "Alerta restaurado" e não restaura nada: no teste a lista foi de 20 para 19 e continuou em 19. O mesmo acontece ao dispensar vários de uma vez, e no painel inicial o alerta some sem opção de desfazer. O sino do cabeçalho já faz certo.
* Usuário percebe: Clica em Desfazer, lê que o alerta voltou, e ele não volta: um alerta importante pode se perder.
* Evidência: src/pages/AlertsPage.tsx:135-137; src/pages/AlertsPage.tsx:170-172; src/pages/DashboardRedesigned.tsx:101; src/pages/DashboardRedesigned.tsx:161-166; src/components/layout/HeaderNotifications.tsx:28-30; src/hooks/useActiveAlerts.ts:106. Contagem: 2 de 2 desfazer da tela de Alertas sem efeito (20 → 19 → 19); 1 dispensa sem desfazer no painel
* Mudança: 1) AlertsPage: pegar restoreMutation de useAlertActions. 2) Undo do item (linha 135): → await restoreMutation.mutateAsync(alertId), sem o toast.info; o aviso de "desfeita" do próprio componente passa a sair só depois do sucesso e, na falha, sai o de erro. 3) Dispensa em lote: guardar const ids = Array.from(selectedIds) antes do deselectAll, dispensar por ids e, no undo da linha 170, → await Promise.all(ids.map((id) => restoreMutation.mutateAsync(id))). "Arquivar" usa a mesma função e fica corrigido junto. Incluir restoreMutation nas dependências dos dois useCallback. 4) DashboardRedesigned linha 101: pegar também restoreMutation e, em handleDismissAlert, repetir o aviso do sino: toast.success("Alerta dispensado", { duration: 8000, action: { label: "Desfazer", onClick: () => restoreMutation.mutate(alert.id) } }). 5) Acrescentar restoreMutation aos mocks de useAlertActions nos dois testes de página e um caso em que Desfazer chama restoreMutation com o id
* Arquivos: src/pages/AlertsPage.tsx, src/pages/DashboardRedesigned.tsx, src/pages/__tests__/AlertsPage.estados.test.tsx, src/pages/__tests__/DashboardRedesigned.estados.test.tsx
* Aceite: grep -c "restoreMutation" src/pages/AlertsPage.tsx retorna 3 ou mais (hoje 0) e em src/pages/DashboardRedesigned.tsx retorna 2 ou mais; grep -nE "Alerta restaurado|alertas restaurados" src/pages/AlertsPage.tsx não retorna nada; em /alerts, dispensar 1 alerta e clicar em Desfazer devolve a contagem ao número inicial, e o alerta continua lá depois de recarregar; o mesmo com 3 alertas selecionados; npx vitest run src/pages/__tests__/AlertsPage.estados.test.tsx src/pages/__tests__/DashboardRedesigned.estados.test.tsx passa
* Impacto: A · Esforço: P · Risco: M
* Depende de: —
* Status: [ ]

### E116 — Fazer Desfazer devolver o motorista ao estado anterior

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: Ao aprovar ou bloquear um motorista deslizando o cartão, "Desfazer" aplica a ação contrária em vez de voltar atrás: desfazer uma aprovação bloqueia o motorista e desfazer um bloqueio o aprova. São 2 de 2 casos errados, e os dois só existem para motorista pendente. A ação em lote da mesma tela já restaura o estado certo.
* Usuário percebe: Desfaz um bloqueio feito por engano e o motorista sai aprovado sem ninguém ter avaliado.
* Evidência: src/pages/drivers/useDriversPageController.tsx:263-264; src/pages/drivers/useDriversPageController.tsx:281-282; src/pages/drivers/useDriversPageController.tsx:330-346; src/pages/drivers/useDriversPageController.tsx:115-116; src/services/drivers.ts:302-311. Contagem: 2 de 2 desfazer por deslize com a ação contrária; 1 desfazer em lote já correto. NÃO VERIFICADO VISUALMENTE
* Mudança: 1) handleSwipeApprove, undo da linha 263: "blockMutation.mutate({ id: driverId, reason: 'Aprovação desfeita' })" → "await restaurarEstadoMotorista(driver); await queryClient.invalidateQueries({ queryKey: qk.drivers.all() });". 2) handleSwipeBlock, undo da linha 281: "approveMutation.mutate(driverId)" → as mesmas duas chamadas. A variável driver já guarda o motorista como estava antes do gesto, e a função regrava situação, listas, motivo e observações. 3) Dependências: linha 269 → [drivers, approveMutation, queryClient, executeWithUndo]; linha 287 → [drivers, blockMutation, queryClient, executeWithUndo]. 4) Criar um teste que aprova e desfaz, bloqueia e desfaz, e confere que restaurarEstadoMotorista recebe status PENDING_APPROVAL e que a ação contrária não é chamada
* Arquivos: src/pages/drivers/useDriversPageController.tsx, src/pages/drivers/__tests__/useDriversPageController.desfazer.test.tsx (novo)
* Aceite: rg -n "Aprovação desfeita" src não retorna nada; grep -c "restaurarEstadoMotorista(driver)" src/pages/drivers/useDriversPageController.tsx retorna 2 (hoje 0); em /drivers a 375 px, deslizar para aprovar um motorista pendente e tocar em Desfazer o deixa como pendente depois de recarregar, e o mesmo vale para bloquear; npx vitest run src/pages/drivers passa
* Impacto: A · Esforço: P · Risco: M
* Depende de: —
* Status: [ ]

### E117 — Confirmar antes de excluir um incidente

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: Na tela Incidentes, o toque em excluir apaga o registro do banco na hora, sem perguntar e sem Desfazer. Acontece nos 2 lugares onde o botão existe: na tabela do computador e na lista do celular.
* Usuário percebe: Ao tocar em excluir, abre uma janela que diz qual incidente será apagado, com os botões Cancelar e Excluir.
* Evidência: src/pages/IncidentsPage.tsx:355; src/pages/IncidentsPage.tsx:365; src/hooks/useIncidents.ts:267; src/pages/incidents/IncidentDesktopTable.tsx:141; src/pages/incidents/IncidentMobileList.tsx:131. Contagem: 2 chamadas diretas de exclusão e 0 AlertDialog na tela e na pasta incidents.
* Mudança: Em src/pages/IncidentsPage.tsx trocar as 2 ocorrências de onDelete={(id) => deleteMutation.mutate(id)} por uma função que guarda o incidente em estado (incidenteParaExcluir). Em src/pages/incidents/IncidentDialogs.tsx criar DeleteIncidentDialog com AlertDialog: título 'Excluir incidente de <motorista>?' (sem nome: 'Excluir este incidente de <data>?'), descrição com tipo e data usando os rótulos já existentes e a frase 'Esta ação não pode ser desfeita.', botões 'Cancelar' e 'Excluir' (variante destructive). Só o botão Excluir chama deleteMutation.mutate(id); ele fica desabilitado enquanto deleteMutation.isPending. Não mudar o hook nem os botões das listas.
* Arquivos: src/pages/IncidentsPage.tsx, src/pages/incidents/IncidentDialogs.tsx
* Aceite: `rg 'onDelete=\{\(id\) => deleteMutation' src/pages/IncidentsPage.tsx` não devolve nada e `rg -c '<AlertDialog( |>|$)' src/pages/incidents/IncidentDialogs.tsx` devolve 1. Em /incidents a 375 px e a 1440 px, tocar em excluir abre a janela com o nome do motorista; Cancelar não dispara nenhuma requisição DELETE na aba Rede.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E118 — Confirmar bloqueio e lista de exceção também no perfil do motorista

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: No cartão do motorista, bloquear ou pôr em lista pede confirmação; dentro do perfil, os mesmos 3 botões agem no primeiro toque e gravam um motivo automático. Tirar da lista também age direto, em 4 pontos, e a janela que existe aceita bloquear sem motivo, gravando 'Sem motivo informado'.
* Usuário percebe: Bloquear, liberar ou tirar um motorista de uma lista sempre abre a mesma janela, com o nome dele. Para bloquear, é preciso escrever o motivo.
* Evidência: src/pages/DriversPage.tsx:327; src/pages/DriversPage.tsx:332; src/pages/DriversPage.tsx:337; src/pages/DriversPage.tsx:285; src/pages/DriversPage.tsx:286; src/pages/drivers/useDriversPageController.tsx:371; src/pages/drivers/useDriversPageController.tsx:412; src/pages/drivers/DriverConfirmDialog.tsx:49. Contagem: 3 ações diretas no perfil e 4 remoções de lista sem confirmação (2 no menu do cartão, 2 no deslizar).
* Mudança: 1) Em src/pages/DriversPage.tsx:327,332,337 trocar as mutações diretas por: guardar profileDriver numa constante, fechar o perfil (setProfileDriver(null); fecharMotorista()) e chamar openDialog('block' | 'whitelist' | 'blacklist', motorista) com ela. 2) Acrescentar os tipos 'remove-whitelist' e 'remove-blacklist' ao dialogType e usar openDialog com eles nas linhas 285 e 286 e nos deslizes de remover em src/pages/drivers/useDriversPageController.tsx:371,381; nesses tipos a janela pergunta 'Remover <motorista> da Whitelist?' ou 'Remover <motorista> da Blacklist?', não mostra campo de motivo, e handleDialogConfirm chama removeWhitelistMutation ou removeBlacklistMutation. Na linha 412, tirar o motivo automático 'Sem motivo informado'. 3) Em src/pages/drivers/DriverConfirmDialog.tsx pôr o nome do motorista no título, acrescentar Label ligada ao Textarea ('Motivo *' para bloquear e Blacklist, 'Motivo (opcional)' para Whitelist) e disabled no botão de confirmar quando o tipo exige motivo e reasonText.trim() está vazio. Os deslizes de bloquear e incluir em lista já têm Desfazer e ficam como estão. A cor do botão de confirmar da Whitelist é da E059.
* Arquivos: src/pages/DriversPage.tsx, src/pages/drivers/useDriversPageController.tsx, src/pages/drivers/DriverConfirmDialog.tsx
* Aceite: `rg 'pelo perfil do motorista' src/pages/DriversPage.tsx` e `rg 'onRemove(White|Black)list=\{\(id\) => remove' src/pages/DriversPage.tsx` não devolvem nada. Em /drivers a 1440 px, abrir um perfil e tocar em Bloquear abre a janela de confirmação, com o botão desabilitado até digitar o motivo.
* Impacto: A · Esforço: M · Risco: M
* Depende de: —
* Status: [ ]

### E119 — Confirmar as demais ações que agem no primeiro toque

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: Outros 7 botões mudam segurança, envio de mensagens ou preferências no primeiro toque: desbloquear IP, tirar IP da lista permitida, liberar número que pediu para não receber, remover ou desbloquear motorista da frota, apagar filtro salvo, trocar o token do mapa e restaurar preferências. O botão que troca o token é o mais destacado do cartão, ao lado de uma simulação.
* Usuário percebe: Antes de cada uma dessas ações aparece uma janela com o nome do item e o que vai mudar.
* Evidência: src/pages/RateLimitDashboardPage.tsx:318; src/pages/RateLimitDashboardPage.tsx:383; src/pages/messagingSettings/OptoutsTab.tsx:110; src/components/lalamove/UapiFleetPanel.tsx:105; src/pages/advancedReports/ReportsFilters.tsx:173; src/pages/MapsSettingsPage.tsx:430; src/pages/MapsSettingsPage.tsx:440; src/pages/UserPreferencesPage.tsx:82. Contagem: 7 botões em 6 telas.
* Mudança: Abrir AlertDialog antes de cada chamada, com estado que guarda o item, botão Cancelar e o verbo da ação no botão de confirmar. Títulos: 'Desbloquear o IP {ip}?'; 'Remover {ip} da lista permitida?'; 'Voltar a enviar mensagens para {número}?' (botão 'Liberar número'); 'Remover {nome} dos favoritos?' ou 'Desbloquear {nome}?' conforme a aba da frota; 'Excluir o filtro {nome}?'; 'Trocar o token do mapa agora?'; 'Restaurar as preferências de tema, som e acessibilidade?'. Para os 2 casos de IP, usar o mesmo formato de DeleteIPDialog em src/pages/ip-whitelist/IPWhitelistDialogs.tsx:109. Em src/pages/MapsSettingsPage.tsx:440 trocar o texto 'Cunhar novo token' por 'Trocar token' e a variante padrão por outline; na descrição do mesmo cartão (linhas 396 e 397), 'Cunhar um novo substitui o antigo; revogar sem cunhar derruba o mapa na hora' → 'Trocar substitui o antigo; revogar sem trocar derruba o mapa na hora'. Botão de confirmar em destructive só para excluir e remover.
* Arquivos: src/pages/RateLimitDashboardPage.tsx, src/pages/messagingSettings/OptoutsTab.tsx, src/components/lalamove/UapiFleetPanel.tsx, src/pages/advancedReports/ReportsFilters.tsx, src/pages/MapsSettingsPage.tsx, src/pages/UserPreferencesPage.tsx
* Aceite: `rg -l 'AlertDialogTitle' src/pages/RateLimitDashboardPage.tsx src/pages/messagingSettings/OptoutsTab.tsx src/components/lalamove/UapiFleetPanel.tsx src/pages/advancedReports/ReportsFilters.tsx src/pages/MapsSettingsPage.tsx src/pages/UserPreferencesPage.tsx` lista os 6 arquivos (hoje lista 0) e `rg -i 'cunhar' src/pages/MapsSettingsPage.tsx` não devolve nada (hoje 3 linhas). Em cada tela, tocar no botão e depois em Cancelar não dispara requisição de gravação na aba Rede.
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

### E120 — Citar o item na confirmação de exclusão

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: Em 5 janelas de confirmação o texto diz só 'esta regra', 'este webhook' ou 'este dispositivo', sem dizer qual. Quem tocou na linha errada não tem como perceber antes de confirmar.
* Usuário percebe: A pergunta passa a trazer o nome do que será apagado, por exemplo 'Excluir a regra Taxa de cancelamento alta?'.
* Evidência: src/pages/RiskRulesPage.dialogs.tsx:169; src/pages/RiskRulesPage.dialogs.tsx:170; src/pages/RiskRulesPage.tsx:334; src/pages/WebhooksPage.tsx:472; src/pages/WebhooksPage.tsx:474; src/components/auth/PasskeySettings.tsx:263; src/components/auth/MFASettings.tsx:159; src/pages/ProfilePage.tsx:444; e2e/confirmacoes-destrivas.e2e.ts:211; e2e/confirmacoes-destrivas.e2e.ts:223. Contagem: 5 janelas sem o nome do item, entre 19 títulos de AlertDialog no projeto.
* Mudança: Guardar o item inteiro no estado, no lugar só do id, em src/pages/RiskRulesPage.tsx:334, src/pages/WebhooksPage.tsx:48 e no fator de src/components/auth/MFASettings.tsx. Textos atual → novo: 'Remover Regra' → 'Excluir a regra {nome}?'; 'Remover Webhook' → 'Excluir o evento {tipo}?' com pedido e data de recebimento na descrição; 'Remover Passkey?' → 'Excluir a passkey {nome}?'; 'Remover MFA?' → 'Remover {nome do autenticador}?'; 'Remover este dispositivo?' → 'Remover {nome do dispositivo ou navegador}?'. Botão de confirmar com o mesmo verbo do título; em Webhooks, a dica do botão da lista (linha 396) também passa de 'Remover' para 'Excluir'. Manter a frase 'Esta ação não pode ser desfeita.'. Não alterar as mutações. No teste e2e/confirmacoes-destrivas.e2e.ts, atualizar o caso do webhook (botão 'Excluir', título /Excluir o evento/) e o título do caso do dispositivo (linhas 210 a 223).
* Arquivos: src/pages/RiskRulesPage.tsx, src/pages/RiskRulesPage.dialogs.tsx, src/pages/WebhooksPage.tsx, src/components/auth/PasskeySettings.tsx, src/components/auth/MFASettings.tsx, src/pages/ProfilePage.tsx, e2e/confirmacoes-destrivas.e2e.ts
* Aceite: `rg 'Remover (Regra|Webhook|Passkey\?|MFA\?|este dispositivo\?)' src/pages/RiskRulesPage.dialogs.tsx src/pages/WebhooksPage.tsx src/components/auth/PasskeySettings.tsx src/components/auth/MFASettings.tsx src/pages/ProfilePage.tsx` não devolve nada (hoje 5 linhas). Em /risk-rules a 1440 px, tocar em excluir mostra o nome da regra no título da janela.
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E121 — Parar de mostrar zero e tudo certo quando a leitura falha

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: Em 6 telas, quando o banco não responde, o sistema mostra 0 ou uma mensagem de que está tudo bem, como se fosse informação real. No Dashboard, a falha de aprovações vira 'Todas as solicitações foram processadas' e a de alertas vira 'Tudo tranquilo'.
* Usuário percebe: Quando um número não pôde ser lido, aparece um traço no lugar do zero e um aviso com o botão Tentar novamente.
* Evidência: src/pages/DashboardRedesigned.tsx:89; src/pages/DashboardRedesigned.tsx:308; src/components/dashboard/ApprovalQueue.tsx:165; src/components/dashboard/AlertsPanel.tsx:157; src/pages/AnalyticsDashboardPage.tsx:150; src/pages/PasswordResetApprovalsPage.tsx:125; src/pages/messagingSettings/UsageTab.tsx:50; src/pages/MapsSettingsPage.tsx:256. Contagem: 6 telas (Dashboard, Dashboard Analytics, Reset de Senha, Uso da Mensageria, Provedores de Mapa e Configurações, esta em src/pages/SettingsPage.tsx:46). NÃO VERIFICADO VISUALMENTE
* Mudança: 1) Dashboard (src/pages/DashboardRedesigned.tsx): em :402, :425 e :433 não passar lista vazia quando a consulta falhou; mostrar, dentro do espaço do cartão, <QueryState isError errorText='Não foi possível carregar <o quê>.' onRetry={...} />. O aviso geral do topo continua sendo o único com role de alerta, como o teste da página exige. Incluir os indicadores em areasComFalha (:252), quando statsError for verdadeiro, com refetchStats na nova tentativa. Trocar as chaves 'avgDeliveryTime' e 'onTimeRate' de :206, :227 e :232, que não existem em src/hooks/useDashboardStats.ts:181, por 'deliveryTimes'. Passar os erros ao DashboardHeroSection (:308) e exibir '—' no cartão que falhou. 2) src/pages/AnalyticsDashboardPage.tsx: com isError (:231), não desenhar os cartões de :234 em diante. 3) src/pages/PasswordResetApprovalsPage.tsx:125: usar '—' quando houver erro, como em src/pages/GeoBlockingPage.tsx:207. 4) src/pages/messagingSettings/UsageTab.tsx: com settings.isError, mostrar DataErrorBanner e não o texto 'Teto não definido — envio real bloqueado'. 5) src/pages/MapsSettingsPage.tsx:254: testar defaults.isError antes de !defaults.data. 6) src/hooks/useAlertSettings.ts:96: devolver error e recarregar; src/pages/SettingsPage.tsx mostra DataErrorBanner no lugar do formulário com valores padrão.
* Arquivos: src/pages/DashboardRedesigned.tsx, src/components/dashboard/DashboardHeroSection.tsx, src/pages/AnalyticsDashboardPage.tsx, src/pages/PasswordResetApprovalsPage.tsx, src/pages/messagingSettings/UsageTab.tsx, src/pages/MapsSettingsPage.tsx, src/hooks/useAlertSettings.ts, src/pages/SettingsPage.tsx
* Aceite: `rg "metricError\['(onTimeRate|avgDeliveryTime)'\]|kpi\('(onTimeRate|avgDeliveryTime)'" src/pages/DashboardRedesigned.tsx` não devolve nada (hoje 3 linhas) e `rg -c 'DataErrorBanner' src/pages/SettingsPage.tsx src/pages/messagingSettings/UsageTab.tsx` devolve ao menos 1 em cada. Com as chamadas de dados bloqueadas no navegador, em / a 1440 px não aparecem 'Tudo tranquilo' nem 'Todas as solicitações foram processadas'; `npx vitest run src/pages/__tests__/DashboardRedesigned.estados.test.tsx` passa.
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

### E122 — Oferecer Tentar novamente em todo erro de tela

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: Em 5 telas o erro de carregamento é um beco sem saída: só o aviso, sem botão para tentar de novo, e na Central de Segurança o texto manda recarregar a página. Outras 2 têm o botão, mas Alertas perde o cabeçalho e Pedidos usa um bloco feito à mão.
* Usuário percebe: Toda tela que falhar mostra o mesmo aviso, com o botão Tentar novamente, e o título da tela continua no lugar.
* Evidência: src/pages/SLADashboardPage.tsx:47; src/pages/WebhooksPage.tsx:147; src/pages/NotificationHistoryPage.tsx:144; src/pages/SecurityDashboardPage.tsx:378; src/pages/ApprovalsPage.tsx:593; src/pages/AlertsPage.tsx:205; src/pages/OrdersPage.tsx:321; src/pages/__tests__/OrdersPage.estados.test.tsx:65; src/pages/__tests__/ApprovalsPage.estados.test.tsx:62. Contagem: 5 telas sem o botão e 2 fora do formato.
* Mudança: Trocar cada bloco de erro por <DataErrorBanner message='Não foi possível carregar <o quê>.' onRetry={() => refetch()} retrying={isFetching} />, sempre abaixo do cabeçalho da tela; em SLA, Webhooks e Pedidos, que hoje devolvem só o erro, desenhar antes o cabeçalho (em SLA, sem o selo 'AO VIVO'). Em src/pages/SLADashboardPage.tsx:32 pegar também refetch e isFetching de useSLAMetrics. Mensagens atual → nova: 'Erro ao carregar métricas' → 'Não foi possível carregar as métricas de SLA.'; 'Erro ao carregar webhooks' → 'Não foi possível carregar os webhooks.'; 'Erro ao carregar aprovações pendentes' → 'Não foi possível carregar as aprovações pendentes.'; 'Erro ao carregar histórico: ...' → 'Não foi possível carregar o histórico de notificações.'; 'Erro ao Carregar' → 'Não foi possível carregar os pedidos.'. Em src/pages/SecurityDashboardPage.tsx:372 trocar o cartão de scoreIndisponivel, onde a E102 o deixou, pelo DataErrorBanner com a mensagem 'Não foi possível carregar as proteções da conta.', o detalhe 'A nota fica em branco até a leitura voltar.' e nova tentativa que chama o refetch de useRole, o de useRateLimiting e o refetchMFA de useMFA. Em src/pages/ApprovalsPage.tsx:376,383,390 exibir '—' quando a leitura dos totais falhar (isError de useApprovalStats) e trocar por '—' o '--' da nota em :397. Em src/pages/AlertsPage.tsx:202 desenhar o cabeçalho antes do aviso. Em src/pages/OrdersPage.tsx:312 trocar o cartão feito à mão pelo DataErrorBanner. Atualizar os dois testes que procuram os textos antigos: OrdersPage.estados e ApprovalsPage.estados. O erro da Cota da Lalamove é da E111.
* Arquivos: src/pages/SLADashboardPage.tsx, src/pages/WebhooksPage.tsx, src/pages/NotificationHistoryPage.tsx, src/pages/SecurityDashboardPage.tsx, src/pages/ApprovalsPage.tsx, src/pages/AlertsPage.tsx, src/pages/OrdersPage.tsx, src/pages/__tests__/OrdersPage.estados.test.tsx, src/pages/__tests__/ApprovalsPage.estados.test.tsx
* Aceite: `rg --files-without-match 'onRetry=' src/pages/SLADashboardPage.tsx src/pages/WebhooksPage.tsx src/pages/NotificationHistoryPage.tsx src/pages/SecurityDashboardPage.tsx src/pages/ApprovalsPage.tsx src/pages/AlertsPage.tsx src/pages/OrdersPage.tsx` não lista nenhum arquivo (hoje 5) e `rg 'Recarregue a página|Tentar Novamente|Erro ao (carregar (métricas|webhooks|aprovações|histórico)|Carregar)' src/pages/SecurityDashboardPage.tsx src/pages/OrdersPage.tsx src/pages/SLADashboardPage.tsx src/pages/WebhooksPage.tsx src/pages/ApprovalsPage.tsx src/pages/NotificationHistoryPage.tsx` não devolve nada. Com as chamadas de dados bloqueadas, /sla a 1440 px mostra título e botão Tentar novamente. `npx vitest run src/pages/__tests__/OrdersPage.estados.test.tsx src/pages/__tests__/ApprovalsPage.estados.test.tsx src/pages/__tests__/AlertsPage.estados.test.tsx` passa.
* Impacto: A · Esforço: M · Risco: B
* Depende de: E102
* Status: [ ]

### E123 — Distinguir carregando, erro e vazio no Mapa ao Vivo

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: O Mapa ao Vivo abre dizendo 'Nenhuma entrega ativa no momento' e marca a hora de abertura como 'Última atualização' antes de receber qualquer dado. Se a primeira leitura falha, a mensagem de vazio continua; e se o mapa não carrega, o aviso cita uma configuração técnica e não tem nenhum botão.
* Usuário percebe: Ao abrir, a lista mostra que está carregando; só diz que não há entregas depois de conferir. Se algo falhar, aparece um aviso em linguagem simples e um botão para tentar de novo.
* Evidência: src/pages/LiveMapPage.tsx:59; src/pages/LiveMapPage.tsx:61; src/pages/LiveMapPage.tsx:151; src/pages/LiveMapPage.tsx:351; src/pages/LiveMapPage.tsx:355; src/lib/activeDeliveries.ts:119; src/components/map/liveMap/LiveMapTokenError.tsx:14. Contagem: 3 situações (carregando, falha e vazio) com 1 única mensagem.
* Mudança: Em src/pages/LiveMapPage.tsx: trocar useState(new Date()) da linha 61 por useState<Date | null>(null) e, enquanto for null, exibir 'Carregando...' no lugar da hora ('—' se a leitura falhou); criar estado primeiraLeitura (true até a primeira resposta) e chamar fetchDeliveries() no mesmo useEffect da linha 151, logo depois de assinarActiveDeliveries, que assim reaproveita a consulta em andamento sem abrir outra, para que o retorno null acione o aviso de erro que já existe em :260; enquanto primeiraLeitura for true, mostrar 3 Skeleton com a altura do cartão de entrega; mostrar o texto de vazio só quando a leitura deu certo e a lista tem 0 itens; se falhou e a lista está vazia, mostrar 'Não foi possível carregar as entregas.'. Em src/components/map/liveMap/LiveMapTokenError.tsx pôr 'Não foi possível carregar o mapa.' como título, o motivo recebido em error como linha de apoio, retirar 'Configure MAPBOX_ACCESS_TOKEN' e acrescentar o botão 'Tentar novamente' (prop onRetry). A nova tentativa nasce em useMapboxToken: função tentarDeNovo, que limpa o erro e repete a busca, repassada por useLiveMapView e LiveMap. Atualizar o teste src/components/map/liveMap/__tests__/liveMapPieces.test.tsx:182, que procura o texto antigo, e src/pages/__tests__/LiveMapPage.test.tsx:105, que hoje exige a mensagem de vazio antes da resposta.
* Arquivos: src/pages/LiveMapPage.tsx, src/components/map/liveMap/LiveMapTokenError.tsx, src/components/map/LiveMap.tsx, src/components/map/liveMap/__tests__/liveMapPieces.test.tsx, src/components/map/liveMap/useLiveMapView.ts, src/components/map/hooks/useMapboxToken.ts, src/pages/__tests__/LiveMapPage.test.tsx
* Aceite: `rg 'useState\(new Date\(\)\)' src/pages/LiveMapPage.tsx` e `rg 'MAPBOX_ACCESS_TOKEN' src/components/map/liveMap/LiveMapTokenError.tsx` não devolvem nada. Em /live-map a 1440 px com rede lenta, a lista mostra 3 blocos de carregamento antes de qualquer texto; com as chamadas de dados bloqueadas, não aparece 'Nenhuma entrega ativa no momento'. `npx vitest run src/pages/__tests__/LiveMapPage.test.tsx src/components/map` passa.
* Impacto: A · Esforço: P · Risco: M
* Depende de: —
* Status: [ ]

### E124 — Oferecer Limpar filtros quando a busca não acha nada

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: Em 8 telas, a lista vazia por causa de um filtro não oferece limpar o filtro no próprio aviso. Monitoramento de Erros chega a dizer que 'o sistema está funcionando sem erros detectados' com filtro ligado, e a busca de IPs bloqueados sem resultado deixa a área em branco.
* Usuário percebe: Se a busca ou o filtro não achar nada, a tela diz isso e mostra o botão Limpar filtros ali mesmo.
* Evidência: src/pages/OrdersPage.tsx:463; src/pages/ContactsPage.tsx:137; src/pages/DriversPage.tsx:312; src/pages/incidents/IncidentDesktopTable.tsx:159; src/pages/ErrorMonitoringPage.tsx:360; src/pages/ExternalDataPage.tsx:174; src/pages/RateLimitDashboardPage.tsx:327; src/pages/WebhooksPage.tsx:312. Contagem: 8 telas.
* Mudança: Em cada tela calcular temFiltro (algum filtro ou busca fora do padrão) e usar EmptyState com dois casos, no modelo de src/pages/NotificationHistoryPage.tsx:147. Com filtro: título 'Nenhum <item> encontrado', descrição 'Nada corresponde à busca ou aos filtros atuais.' e ação 'Limpar filtros', que devolve todos os filtros ao padrão. Sem filtro: manter o texto atual da tela, menos onde ele manda ajustar filtros que não existem: Pedidos → 'Os pedidos criados aparecem aqui.', Motoristas → 'Os motoristas cadastrados aparecem aqui.', Incidentes → 'Os incidentes registrados aparecem aqui.'; em src/pages/OrdersPage.tsx:463 a ação 'Novo pedido' fica só neste caso. Aplicar também na lista de celular src/pages/incidents/IncidentMobileList.tsx:149; as duas listas de incidentes recebem de IncidentsPage as props opcionais temFiltro e onLimparFiltros. Em src/pages/RateLimitDashboardPage.tsx:327 trocar blockedIPs?.length === 0 por filteredBlockedIPs.length === 0. Em src/pages/ExternalDataPage.tsx:173 trocar o ícone de mapa pelo de busca.
* Arquivos: src/pages/OrdersPage.tsx, src/pages/ContactsPage.tsx, src/pages/DriversPage.tsx, src/pages/IncidentsPage.tsx, src/pages/incidents/IncidentMobileList.tsx, src/pages/incidents/IncidentDesktopTable.tsx, src/pages/ErrorMonitoringPage.tsx, src/pages/ExternalDataPage.tsx, src/pages/RateLimitDashboardPage.tsx, src/pages/WebhooksPage.tsx
* Aceite: `rg -l 'Limpar filtros' src/pages/OrdersPage.tsx src/pages/ContactsPage.tsx src/pages/DriversPage.tsx src/pages/incidents/IncidentDesktopTable.tsx src/pages/incidents/IncidentMobileList.tsx src/pages/ErrorMonitoringPage.tsx src/pages/ExternalDataPage.tsx src/pages/RateLimitDashboardPage.tsx src/pages/WebhooksPage.tsx` lista os 9 arquivos (hoje nenhum). Em /orders a 375 px, buscar 'zzzz' mostra o botão Limpar filtros e tocar nele traz a lista de volta.
* Impacto: M · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

### E125 — Dar saída quando a verificação em duas etapas falha

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: Se o pedido de código falha ao abrir a verificação em duas etapas, a tela fica com um ícone girando para sempre: sem título, sem explicação e com 0 botões. O pedido é feito 1 única vez, às vezes antes de os autenticadores terem sido lidos, o que já provoca a falha.
* Usuário percebe: A tela mantém o título, explica que a verificação não começou e oferece Tentar novamente e Voltar.
* Evidência: src/components/auth/MFAVerify.tsx:29; src/components/auth/MFAVerify.tsx:49; src/components/auth/MFAVerify.tsx:53; src/hooks/useMFA.ts:156; src/hooks/useMFA.ts:170. Contagem: 1 tentativa automática e 0 botões no estado de falha.
* Mudança: Em src/components/auth/MFAVerify.tsx: chamar createChallenge só quando loadingFactors for false (o hook já o devolve em src/hooks/useMFA.ts:241); guardar falhou = true no onError; no bloco de :49 manter o Card com o título, atual 'Verificação MFA' → 'Verificação em duas etapas' (com aria-hidden, porque a página já tem o mesmo título para leitor de tela e o teste de ponta a ponta espera um só), e mostrar um de dois conteúdos: durante a espera, Skeleton no lugar do campo de código com o texto 'Preparando a verificação...'; na falha, o texto 'Não foi possível iniciar a verificação.' com os botões 'Tentar novamente' (chama refetchMFA e, com os autenticadores já relidos, createChallenge de novo, por um contador de tentativas nas dependências do efeito) e 'Voltar' (chama onCancel). Não mudar a regra de segurança nem o destino após o sucesso.
* Arquivos: src/components/auth/MFAVerify.tsx
* Aceite: `rg -c 'Tentar novamente' src/components/auth/MFAVerify.tsx` devolve ao menos 1 (hoje 0). Em /mfa-verify a 375 px, com a chamada de criação do desafio bloqueada no navegador, aparecem o título, a mensagem e os 2 botões; Tentar novamente repete a chamada.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E126 — Mostrar a hora real no lugar de Atualizado Nunca

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: Em 6 telas o indicador de atualização começa dizendo 'Nunca', mesmo com os dados recém-carregados na tela. A hora só aparece depois que alguém toca em Atualizar.
* Usuário percebe: Ao abrir a tela, o indicador já mostra há quanto tempo os dados foram lidos.
* Evidência: src/components/ui/data-refresh-indicator.tsx:34; src/pages/OrdersPage.tsx:178; src/pages/drivers/useDriversPageController.tsx:43; src/pages/IncidentsPage.tsx:45; src/pages/ApprovalsPage.tsx:95; src/pages/MetricsPage.tsx:58; src/pages/AlertsPage.tsx:51. Contagem: 6 telas com a hora iniciada em null.
* Mudança: Em cada uma das 6 telas remover o useState<Date | null>(null) e o set correspondente (linhas 204, 65, 99, 173, 66 e 108 dos mesmos arquivos) e derivar a hora da própria consulta: const lastUpdated = dataUpdatedAt ? new Date(dataUpdatedAt) : null, com dataUpdatedAt vindo do useQuery da lista principal. Se o hook da tela não repassar dataUpdatedAt, passar a devolvê-lo. Em src/components/ui/data-refresh-indicator.tsx:34 trocar 'Nunca' por 'Sem leitura ainda', texto que continua certo se a leitura falhar. Em MetricsPage, que faz 3 leituras (motoristas, aprovações e incidentes), usar a hora mais antiga das 3. Atualizar o teste src/components/ui/__tests__/data-refresh-indicator.test.tsx:43, que espera 'Nunca'.
* Arquivos: src/components/ui/data-refresh-indicator.tsx, src/pages/OrdersPage.tsx, src/pages/drivers/useDriversPageController.tsx, src/pages/IncidentsPage.tsx, src/pages/ApprovalsPage.tsx, src/pages/MetricsPage.tsx, src/pages/AlertsPage.tsx, src/components/ui/__tests__/data-refresh-indicator.test.tsx
* Aceite: `rg "'Nunca'" src/components/ui/data-refresh-indicator.tsx` e `rg 'useState<Date \| null>\(null\)' src/pages/OrdersPage.tsx src/pages/drivers/useDriversPageController.tsx src/pages/IncidentsPage.tsx src/pages/ApprovalsPage.tsx src/pages/MetricsPage.tsx src/pages/AlertsPage.tsx` não devolvem nada (hoje 1 e 6 linhas). Em /orders a 1440 px, sem tocar em Atualizar, o indicador mostra 'há menos de um minuto' após o carregamento.
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E127 — Mostrar esqueleto no carregamento das telas

* Onda: 7 Estados e retorno
* Tipo: Padronização
* Problema: Há 21 pontos que mostram só um ícone girando enquanto carregam; em 13 telas de trabalho ele substitui a página inteira, inclusive o título, em tamanhos e alturas diferentes. Quando os dados chegam, tudo aparece de uma vez.
* Usuário percebe: O título aparece logo e o espaço dos dados já vem desenhado em cinza, na forma do que vai chegar.
* Evidência: src/pages/MetricsPage.tsx:93; src/pages/AdvancedReportsPage.tsx:208; src/pages/IncidentsPage.tsx:185; src/pages/WebhooksPage.tsx:137; src/pages/RolesPage.tsx:169; src/pages/JobQueuePage.tsx:162; src/pages/SLADashboardPage.tsx:37; src/pages/HeatmapPage.tsx:246. Contagem: 21 ocorrências de Loader2 com 32, 40 ou 48 px em src/pages: 13 de tela inteira, 6 de bloco interno e 2 nas telas de entrada.
* Mudança: Nas 13 telas de src/pages (RiskRulesPage, MetricsPage, SettingsPage, RateLimitDashboardPage, RolesPage, IncidentsPage, WebhooksPage, JobQueuePage, AdvancedReportsPage, ReportsPage, SystemHealthPage, AlertsPage e SLADashboardPage) trocar o retorno só com Loader2 por: cabeçalho da tela normal + Skeleton de src/components/ui/skeleton.tsx na forma do conteúdo, no modelo de src/pages/OrdersPage.tsx:302. Cartões: 1 Skeleton por cartão, na mesma grade; tabela ou lista: 5 linhas de Skeleton com a altura da linha; gráfico: 1 Skeleton com a altura do gráfico. Nos 6 blocos internos (HeatmapPage:246, ApprovalsPage:578 e :683, AnalyticsDashboardPage:320 e :383, JobQueuePage:395) fazer a mesma troca só dentro do bloco. Marcar o contêiner com role='status' e texto 'Carregando' em sr-only. Não mexer no Loader2 pequeno dentro de botão nem nas telas de login e redefinição de senha. Atualizar src/pages/__tests__/AlertsPage.estados.test.tsx:50, que procura o ícone girando: passa a procurar role='status'.
* Arquivos: src/pages/*Page.tsx, src/pages/MetricsPage.tsx, src/pages/IncidentsPage.tsx, src/pages/WebhooksPage.tsx, src/pages/JobQueuePage.tsx, src/pages/AdvancedReportsPage.tsx, src/pages/__tests__/AlertsPage.estados.test.tsx
* Aceite: `rg -l 'Loader2[^>]*(h-8|h-10|h-12)' src/pages` lista só src/pages/AuthPage.tsx e src/pages/ResetPasswordPage.tsx (hoje lista 18 arquivos). Em /metrics e /incidents a 1440 px com rede lenta, o título da tela está visível durante o carregamento.
* Impacto: M · Esforço: G · Risco: B
* Depende de: —
* Status: [ ]

### E128 — Preservar o que foi digitado ao fechar janelas de segurança

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: Ao fechar sem querer a janela de IP permitido, o sistema pergunta se quer descartar, mas já apagou os campos: quem escolhe continuar encontra tudo vazio. Em outras 3 janelas (bloquear IP, liberar IP e atribuir papel), os campos são limpos antes de o servidor responder; se der erro, é preciso digitar tudo de novo.
* Usuário percebe: O texto digitado continua lá se a pessoa desistir de fechar ou se a gravação falhar.
* Evidência: src/pages/ip-whitelist/IPWhitelistDialogs.tsx:36; src/pages/IPWhitelistPage.tsx:250; src/pages/RateLimitDashboardPage.tsx:86; src/pages/RateLimitDashboardPage.tsx:87; src/pages/RateLimitDashboardPage.tsx:99; src/pages/RateLimitDashboardPage.tsx:100; src/pages/RolesPage.tsx:102; src/pages/RolesPage.tsx:104. Contagem: 4 janelas.
* Mudança: 1) Em src/pages/ip-whitelist/IPWhitelistDialogs.tsx:36 trocar onOpenChange={(o) => { onOpenChange(o); if (!o) onReset(); }} por onOpenChange={onOpenChange}; a limpeza já acontece ao confirmar o descarte (src/pages/IPWhitelistPage.tsx:60) e ao abrir de novo (:183). A propriedade onReset fica sem uso nessa janela: apagá-la do componente e da linha 250 de src/pages/IPWhitelistPage.tsx. 2) Em src/pages/RateLimitDashboardPage.tsx mover o fechar e o limpar das linhas 86-87 e 99-100 para o onSuccess passado em blockIP(dados, { onSuccess }) e addToWhitelist(dados, { onSuccess }); os dois já são mutate do React Query (src/hooks/useRateLimiting.ts:299). 3) Fazer o mesmo em src/pages/RolesPage.tsx:102-104 com updateUserRole, incluindo a limpeza do erro do campo (linha 103). Modelo pronto: src/pages/IPWhitelistPage.tsx:117.
* Arquivos: src/pages/ip-whitelist/IPWhitelistDialogs.tsx, src/pages/RateLimitDashboardPage.tsx, src/pages/RolesPage.tsx, src/pages/IPWhitelistPage.tsx
* Aceite: `rg 'if \(!o\) onReset' src/pages/ip-whitelist/IPWhitelistDialogs.tsx` não devolve nada e `rg -c 'onSuccess' src/pages/RateLimitDashboardPage.tsx src/pages/RolesPage.tsx` devolve ao menos 2 e 1 (hoje 0 nos dois). Em /ip-whitelist a 1440 px, digitar um IP, apertar Esc e escolher continuar mantém o IP no campo.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E129 — Manter a tela de Webhooks montada ao filtrar

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: Cada letra digitada na busca por pedido, em Webhooks, troca a tela inteira por um ícone girando: o campo some e perde o cursor. Além disso, 4 controles de filtro mudam a lista sem voltar à página 1, então filtrar a partir da página 3 pode mostrar uma lista vazia.
* Usuário percebe: Dá para digitar o número do pedido sem interrupção; a lista anterior fica visível até a nova chegar.
* Evidência: src/pages/WebhooksPage.tsx:134; src/pages/WebhooksPage.tsx:137; src/pages/WebhooksPage.tsx:276; src/pages/WebhooksPage.tsx:52; src/pages/WebhooksPage.tsx:238; src/pages/WebhooksPage.tsx:286; src/hooks/useWebhookEvents.ts:164; src/hooks/useWebhookEvents.ts:173. Contagem: 4 chamadas de setFilters, 0 com volta à primeira página, e 0 uso de placeholderData no hook.
* Mudança: Em src/hooks/useWebhookEvents.ts acrescentar placeholderData: keepPreviousData (importado de @tanstack/react-query, como em src/hooks/useRecentOrders.ts:41) em useWebhookEvents e useWebhookCounts. Em src/pages/WebhooksPage.tsx: criar mudarFiltros(novo), que chama setFilters(novo) e setPage(0), e usá-la nas linhas 238, 255, 276 e 286; mandar à consulta o número do pedido por useDebouncedValue(filters.orderId, 300); tirar o retorno antecipado de isLoading (:134) e mostrar o esqueleto da E127 só dentro do cartão da lista, com cabeçalho e filtros sempre montados.
* Arquivos: src/hooks/useWebhookEvents.ts, src/pages/WebhooksPage.tsx
* Aceite: `rg -c 'placeholderData: keepPreviousData' src/hooks/useWebhookEvents.ts` devolve 2 (hoje 0). Em /webhooks a 1440 px, digitar 5 caracteres seguidos no campo de pedido mantém o foco no campo e os 5 caracteres; na página 2, trocar o tipo de evento volta para a página 1.
* Impacto: A · Esforço: P · Risco: B
* Depende de: E127
* Status: [ ]

## Onda 8 — Navegação e acessibilidade

### E130 — Acender um só item do menu e rolar até ele

* Onda: 8 Navegação e acessibilidade
* Tipo: Correção
* Problema: Em 5 telas o menu acende 2 itens ao mesmo tempo: a tela aberta e outra de endereço parecido, como Configurações junto de Provedores de Mapa. O menu mostra 554 px de até 1.422 px e não rola sozinho, então o item da tela aberta pode ficar escondido.
* Usuário percebe: Só a tela aberta fica marcada, e o menu já aparece rolado até ela.
* Evidência: src/routes/route-config.ts:314; src/components/layout/Sidebar.tsx:106; src/components/layout/Sidebar.tsx:109; src/components/layout/Sidebar.tsx:167; src/components/layout/Sidebar.tsx:284; src/components/layout/MobileSidebar.tsx:74; src/components/layout/MobileSidebar.tsx:197. Contagem: 5 telas (/settings/lalamove, /settings/messaging, /settings/maps, /settings/uapi e /reports/advanced) e 0 uso de scrollIntoView no menu.
* Mudança: Em src/routes/route-config.ts:314 trocar 'pathname === itemPath || matchPath({ path: itemPath, end: false }, pathname) !== null' por 'pathname === itemPath || (!rotaPorPath(pathname) && matchPath({ path: itemPath, end: false }, pathname) !== null)'; assim /orders/123 continua acendendo Pedidos, como exige src/routes/__tests__/rotaAtiva.test.ts:12, e o item-pai recebe o destaque leve de ancestral que já existe. Acrescentar ao teste rotaAtiva('/settings', '/settings/maps') === false e rotaAtiva('/reports', '/reports/advanced') === false. Em src/components/layout/Sidebar.tsx, após abrir a categoria no efeito de :109, rolar o nav #primary-nav até [aria-current=page] com item?.scrollIntoView?.({ block: 'nearest' }), sem animação e com as duas interrogações, porque o ambiente de teste não tem essa função (mesmo cuidado de AlertConfigCard). Chamar dentro de requestAnimationFrame, para a categoria já estar aberta, e só quando o endereço muda, não a cada categoria que a pessoa abre ou fecha. Fazer o mesmo em src/components/layout/MobileSidebar.tsx quando o menu abre; lá o nav não tem id, então usar uma ref no próprio nav.
* Arquivos: src/routes/route-config.ts, src/routes/__tests__/rotaAtiva.test.ts, src/components/layout/Sidebar.tsx, src/components/layout/MobileSidebar.tsx
* Aceite: `rg -c 'scrollIntoView' src/components/layout/Sidebar.tsx src/components/layout/MobileSidebar.tsx` devolve ao menos 1 em cada. Em /settings/maps a 1440 x 900 px, document.querySelectorAll('#primary-nav [aria-current=page]').length no console devolve 1 (hoje 2) e o item está dentro da área visível do menu.
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E131 — Esconder atalhos para telas que o perfil não abre

* Onda: 8 Navegação e acessibilidade
* Tipo: Correção
* Problema: Quem tem perfil de visualização vê atalhos que levam a 'acesso negado': 11 dos 17 atalhos do Dashboard, 4 das 5 ações do botão flutuante, 5 das 9 letras de atalho e Configurações no menu da conta. O Voltar do Histórico também leva a Alertas, que esse perfil não abre, e no Mapa ao Vivo o botão flutuante oferece o próprio mapa.
* Usuário percebe: Cada pessoa vê só os atalhos que consegue abrir; nenhum botão termina em acesso negado.
* Evidência: src/components/layout/AppLayout.tsx:144; src/components/layout/AppLayout.tsx:133; src/components/layout/Sidebar.tsx:236; src/lib/shortcuts.ts:39; src/components/dashboard/DashboardQuickActions.tsx:46; src/pages/DashboardRedesigned.tsx:324; src/routes/route-config.ts:247; src/routes/route-config.ts:355. Contagem: 11 de 17 no Dashboard, 4 de 5 no botão flutuante, 5 de 9 nas letras, 1 no menu da conta. NÃO VERIFICADO VISUALMENTE
* Mudança: Usar em todos os pontos a regra que já existe em src/components/ui/smart-breadcrumbs.tsx:65, meetsRole(papel, rotaPorPath(path)?.requiredRole). 1) src/components/layout/AppLayout.tsx:144: filtrar as ações do botão flutuante por ela; se sobrar 0, não mostrar o botão. 2) src/components/layout/Sidebar.tsx:236: mostrar Configurações só se o papel alcança /settings. 3) src/lib/shortcuts.ts: aceitar 'operator' no tipo da linha 30 e pôr requiredRole 'operator' em o, m, l, i e 'manager' em a. 4) Dashboard: em src/components/dashboard/DashboardQuickActions.tsx esconder os botões sem acesso; em src/components/dashboard/DashboardHeroSection.tsx e nos cartões de src/pages/DashboardRedesigned.tsx manter o número e não passar onClick; nos cartões Atenção Necessária e Ação Rápida esconder só o botão. 5) src/routes/route-config.ts:352: destinoDeVoltar recebe o papel e pula o pai ou a seção que ele não abre, caindo na tela anterior ou em '/'; repassar o papel nas 5 chamadas (src/App.tsx:119, MobileBottomNav.tsx:112, useVoltarComAtalho.ts:57, back-button.tsx:45 e RouteLoadingGuard.tsx:88). O papel é o terceiro parâmetro e é opcional: sem ele, o resultado é igual ao de hoje. Enquanto o papel ainda carrega, não esconder nem pular nada. 6) Trocar '/map' por '/live-map' em src/components/layout/AppLayout.tsx:109,133, src/components/dashboard/DashboardHeroSection.tsx:150, src/components/dashboard/DashboardQuickActions.tsx:46, src/lib/shortcuts.ts:43 e src/hooks/useCommandPaletteSearch.ts:168. Atualizar src/__tests__/appRoutesSuspense.test.ts:53, que procura o texto exato da chamada com 2 parâmetros. O endereço antigo /map continua redirecionando. Não alterar permissões nem o ProtectedRoute.
* Arquivos: src/components/layout/AppLayout.tsx, src/components/layout/Sidebar.tsx, src/lib/shortcuts.ts, src/components/dashboard/*.tsx, src/pages/DashboardRedesigned.tsx, src/routes/route-config.ts, src/hooks/useCommandPaletteSearch.ts, src/components/ui/back-button.tsx, src/App.tsx, src/components/layout/MobileBottomNav.tsx, src/hooks/useVoltarComAtalho.ts, src/components/RouteLoadingGuard.tsx, src/__tests__/appRoutesSuspense.test.ts
* Aceite: `rg "'/map'|\"/map\"" src/components/layout/AppLayout.tsx src/components/dashboard src/lib/shortcuts.ts src/hooks/useCommandPaletteSearch.ts` não devolve nada e `rg -c 'requiredRole: "(operator|manager)"' src/lib/shortcuts.ts` devolve 6 (hoje 1). Com perfil de visualização em / a 375 px, o botão flutuante mostra só Mapa ao Vivo; em /notification-history, Voltar não abre a tela de acesso negado.
* Impacto: A · Esforço: M · Risco: M
* Depende de: —
* Status: [ ]

### E132 — Guardar filtro, busca e página na URL

* Onda: 8 Navegação e acessibilidade
* Tipo: Correção
* Problema: Em 10 telas, o que foi filtrado some ao recarregar, ao voltar de outra tela ou ao mandar o link para alguém: são 25 filtros guardados só na memória da página. Pedidos e Relatórios já guardam isso no endereço.
* Usuário percebe: O filtro escolhido continua lá depois de recarregar, e o link copiado abre a tela igual para outra pessoa.
* Evidência: src/pages/IncidentsPage.tsx:34; src/pages/LiveMapPage.tsx:67; src/pages/ExternalDataPage.tsx:58; src/pages/PasswordResetApprovalsPage.tsx:26; src/pages/ErrorMonitoringPage.tsx:229; src/pages/WebhooksPage.tsx:42; src/pages/EvaluationsPage.tsx:60; src/pages/AdminTelemetriaPage.tsx:31. Contagem: 25 estados em 10 telas, somando src/pages/RolesPage.tsx:68 e src/pages/PermissionsPage.tsx:45. NÃO VERIFICADO VISUALMENTE
* Mudança: Trocar useState por useSearchParamsState(chave, padrão, valoresVálidos, { replace: true }) de src/hooks/useSearchParamsState.ts, com os nomes de docs/UX_QUERY_PARAMS.md: q (busca), status, severity, page. Pontos: IncidentsPage:34-35; LiveMapPage:67-68; ExternalDataPage:58-60; PasswordResetApprovalsPage:26 e :36; ErrorMonitoringPage:229-232; WebhooksPage:42 e :52; EvaluationsPage:60-63; AdminTelemetriaPage:31-32; RolesPage:68-69; PermissionsPage:45-46. Nomes dos outros filtros: LiveMapPage veiculo e status; ExternalDataPage tabela, q e page; ErrorMonitoringPage q, severity, origem e resolvidos=1; WebhooksPage evento, processado (sim ou nao), q e page; EvaluationsPage q, risco, motorista e resultado; AdminTelemetriaPage severity e periodo; RolesPage papel e q; PermissionsPage papel e q. Nas telas de Webhooks e de Reset de senha a contagem interna começa em 0: a URL mostra page a partir de 2 (interno + 1) e omite a página 1. Regras: valor fora da lista cai no padrão; busca digitada vai para a URL 300 ms após a última tecla, com o campo em estado local; todo filtro usa resetar: ['page']; 'Limpar filtros' apaga os parâmetros em uma só chamada de setSearchParams. A busca de Reset de Senha (:25) e a de Contatos ficam fora da URL, porque aceitam e-mail ou telefone. Registrar as chaves novas em docs/UX_QUERY_PARAMS.md. O teste src/pages/__tests__/LiveMapPage.test.tsx monta a tela sem roteador: envolver em MemoryRouter.
* Arquivos: src/pages/IncidentsPage.tsx, src/pages/LiveMapPage.tsx, src/pages/ExternalDataPage.tsx, src/pages/ErrorMonitoringPage.tsx, src/pages/WebhooksPage.tsx, src/pages/EvaluationsPage.tsx, src/pages/*Page.tsx, docs/UX_QUERY_PARAMS.md, src/pages/__tests__/LiveMapPage.test.tsx
* Aceite: `rg --files-without-match 'useSearchParamsState' src/pages/IncidentsPage.tsx src/pages/LiveMapPage.tsx src/pages/ExternalDataPage.tsx src/pages/PasswordResetApprovalsPage.tsx src/pages/ErrorMonitoringPage.tsx src/pages/WebhooksPage.tsx src/pages/EvaluationsPage.tsx src/pages/AdminTelemetriaPage.tsx src/pages/RolesPage.tsx src/pages/PermissionsPage.tsx` não lista nenhum arquivo (hoje lista 9) e `rg -c "useSearchParamsState" src/pages/RolesPage.tsx` devolve 4 ou mais (hoje 2), porque essa tela já usava o recurso só nas abas. Em /incidents a 1440 px, filtrar por abertos e recarregar mantém o filtro e o endereço contém status=OPEN.
* Impacto: M · Esforço: M · Risco: M
* Depende de: E129
* Status: [ ]

### E133 — Fechar janelas com o Voltar do celular

* Onda: 8 Navegação e acessibilidade
* Tipo: Correção
* Problema: No celular, o Voltar do aparelho deveria fechar a janela aberta, mas só 5 das mais de 30 janelas do sistema estão ligadas ao histórico. Nas outras, como Enfileirar job, Nova avaliação e Novo incidente, o Voltar sai da tela e o formulário se perde.
* Usuário percebe: Com uma janela de cadastro aberta, o Voltar fecha só a janela e a pessoa continua na mesma tela.
* Evidência: src/pages/JobQueuePage.tsx:201; src/pages/EvaluationsPage.tsx:181; src/pages/incidents/IncidentDialogs.tsx:39; src/pages/IncidentsPage.tsx:36; src/pages/GeoBlockingPage.tsx:151; src/pages/RateLimitDashboardPage.tsx:47; src/pages/RateLimitDashboardPage.tsx:48; src/pages/RolesPage.tsx:70. Contagem: 32 <Dialog de uso real em src/pages e src/components; 5 na URL (pedido, alerta, incidente, motorista e novo pedido). NÃO VERIFICADO VISUALMENTE
* Mudança: Ligar à URL as 7 janelas de tarefa abertas por botão, trocando o useState de aberto por useOverlayParam('janela') de src/hooks/useOverlayParam.ts, com aberto = valor === '<nome>': JobQueuePage:48 → 'enfileirar'; EvaluationsPage:65 → 'nova-avaliacao'; IncidentsPage:36 → 'novo-incidente'; GeoBlockingPage:76 → 'novo-pais'; RateLimitDashboardPage:47 → 'bloquear-ip' e :48 → 'liberar-ip'; RolesPage:70 → 'atribuir-papel'. onOpenChange(true) chama abrir(nome) e onOpenChange(false) chama fechar(). Fechar pelo Voltar não limpa o formulário. Em RateLimitDashboardPage e RolesPage, o fechar que a E128 levou para o onSuccess vira fechar(). O teste src/pages/__tests__/GeoBlockingPage.error.test.tsx monta a tela sem roteador: envolver em MemoryRouter. Entregar junto com a E134, porque até lá abrir a janela rola a tela para o topo. Não pôr dado digitado na URL e não alterar src/components/ui/dialog.tsx. Janelas que só mostram detalhe ou confirmam exclusão ficam fora desta etapa.
* Arquivos: src/pages/JobQueuePage.tsx, src/pages/EvaluationsPage.tsx, src/pages/IncidentsPage.tsx, src/pages/GeoBlockingPage.tsx, src/pages/RateLimitDashboardPage.tsx, src/pages/RolesPage.tsx, src/pages/__tests__/GeoBlockingPage.error.test.tsx
* Aceite: `rg -l "useOverlayParam\('janela'\)" src/pages` lista os 6 arquivos (hoje 0). Em /job-queue a 375 px, abrir Enfileirar job e usar o Voltar do navegador fecha a janela e o endereço continua em /job-queue; repetir em /evaluations e /incidents.
* Impacto: M · Esforço: M · Risco: M
* Depende de: E128
* Status: [ ]

### E134 — Manter a posição da lista ao abrir e fechar um detalhe

* Onda: 8 Navegação e acessibilidade
* Tipo: Correção
* Problema: Abrir ou fechar um detalhe grava o item no endereço da tela, e toda mudança de endereço joga a rolagem para o topo. Em Motoristas, a lista que estava em 3.000 px no celular volta para 0. O mesmo mecanismo vale para 4 telas.
* Usuário percebe: Ao fechar o detalhe de um motorista, pedido, incidente ou alerta, a lista continua no ponto em que estava.
* Evidência: src/hooks/useScrollRestoration.ts:103-104; src/hooks/useOverlayParam.ts:30,42; src/pages/DriversPage.tsx:56; src/pages/IncidentsPage.tsx:59; src/pages/OrdersPage.tsx:59; src/pages/AlertsPage.tsx:66. Contagem: 4 telas. Medido em /drivers: 789 → 0 em 1366 px e 3.000 → 0 em 375 px; as outras três telas foram conferidas só no código.
* Mudança: Em useScrollRestoration.ts, guardar numa ref o pathname da navegação anterior. Linha 103: `rolarPara(el, 0)` sempre → `rolarPara(el, 0)` só quando location.pathname for diferente do anterior ou quando o parâmetro page mudar, para a troca de página da lista continuar levando ao começo dela. A primeira abertura da tela continua em 0. A restauração do Voltar (linhas 83-102) e a gravação da posição (linhas 59-79) não mudam. Mudar só o que vem depois do ? no endereço (detalhe, filtro, aba) deixa de rolar. Acrescentar três casos ao teste: mesmo pathname com parâmetro novo mantém a posição; mesmo pathname com page diferente vai a 0; pathname diferente vai a 0. Atualizar a linha 63 de docs/agentes/navegacao.md.
* Arquivos: src/hooks/useScrollRestoration.ts, src/hooks/__tests__/useScrollRestoration.test.tsx, docs/agentes/navegacao.md
* Aceite: Em /drivers a 375 px, com lista longa, rolar a lista até 3.000 px, abrir um motorista e fechar: a rolagem de #main-content fica em 3.000 px, com até 2 px de diferença (hoje 0). Ir de /drivers para /orders pelo menu continua abrindo no topo. `npx vitest run src/hooks/__tests__/useScrollRestoration.test.tsx` passa com os três casos novos.
* Impacto: A · Esforço: P · Risco: M
* Depende de: —
* Status: [ ]

### E135 — Corrigir seleção, textos e resultados da busca global

* Onda: 8 Navegação e acessibilidade
* Tipo: Correção
* Problema: Na busca global, o subtítulo do item selecionado fica com contraste de 1,35 para 1, quase invisível, e 5 atalhos exibidos não existem ou levam a outra tela. Resultado achado por endereço, placa ou mensagem some da lista, porque o filtro da janela só olha o título. De 768 a 1023 px não há botão de busca no cabeçalho.
* Usuário percebe: A linha selecionada fica legível, o atalho mostrado funciona, buscar por placa ou endereço traz o resultado e o tablet ganha uma lupa no cabeçalho.
* Evidência: src/components/layout/HeaderSearch.tsx:20; src/components/ui/command.tsx:34,116; src/components/CommandPaletteEnhanced.tsx:80-83,145,149; src/hooks/useCommandPaletteSearch.ts:168,181,189,193,196; src/hooks/useCommandPaletteSearch.ts:207-209,215,217,219,221; src/lib/shortcuts.ts:42-43. Contagem: 5 atalhos errados e 4 selos com texto cru do banco.
* Mudança: 1) command.tsx:116: `data-[selected='true']:bg-accent data-[selected=true]:text-accent-foreground` → `data-[selected=true]:bg-primary/10 data-[selected=true]:text-foreground`. 2) command.tsx:34: `p-0` → `p-0 sm:p-0`. 3) CommandPaletteEnhanced.tsx:80: 'Command Palette' → 'Buscar em tudo'; apagar o segundo ⌘K (linhas 81-84). 4) Linha 145: o value do item passa a incluir o texto digitado, para o filtro da janela não esconder o que o banco já achou. 5) useCommandPaletteSearch.ts: 168 'G L' → 'G P'; apagar o shortcut de 181, 189, 193 e 196. 6) Linhas 215-221: mostrar o nome em português, com src/lib/orderStatus.ts nos pedidos e Baixa, Média, Alta, Crítica ou Crítico, Aviso, Informativo nos demais; 'PENDENTE' → 'Pendente'. 7) HeaderSearch.tsx: manter a caixa atual a partir de 1024 px e acrescentar um IconButton de lupa `hidden md:inline-flex lg:hidden h-10 w-10`, label 'Buscar em tudo', com a mesma função openCommandPalette. 8) MobileBottomNav.tsx:275-291: levar o botão 'Buscar em tudo' do fim para o começo da gaveta, antes da linha 233.
* Arquivos: src/components/ui/command.tsx, src/components/CommandPaletteEnhanced.tsx, src/hooks/useCommandPaletteSearch.ts, src/components/layout/HeaderSearch.tsx, src/components/layout/MobileBottomNav.tsx, src/hooks/__tests__/useCommandPaletteSearch.q.test.tsx
* Aceite: `rg -n "Command Palette<|'G L'|'G S'|'G ,'|'⌘ Q'" src/components/CommandPaletteEnhanced.tsx src/hooks/useCommandPaletteSearch.ts` = 0 linhas (hoje 5). Em /orders a 900 px existe um botão chamado 'Buscar em tudo' no cabeçalho. Com a busca aberta a 1366 px, o subtítulo do item selecionado tem contraste de 4,5 para 1 ou mais, e digitar a placa de um motorista cadastrado mostra esse motorista.
* Impacto: A · Esforço: M · Risco: B
* Depende de: E040
* Status: [ ]

### E136 — Dar nome aos botões só de ícone

* Onda: 8 Navegação e acessibilidade
* Tipo: Correção
* Problema: 17 botões que mostram só um ícone não têm nome nenhum, e outros 10 dependem da dica que só aparece com o mouse. Mais 16 botões e abas escondem o texto no celular e ficam sem nome ali.
* Usuário percebe: Quem usa leitor de tela ouve 'Resolver incidente' ou 'Próxima página' em vez de só 'botão', e a dica do ícone aparece também ao navegar pelo teclado.
* Evidência: src/pages/incidents/IncidentDesktopTable.tsx:119,137; src/pages/ErrorMonitoringPage.tsx:159,167; src/pages/ExternalDataPage.tsx:274,282; src/pages/ResetPasswordPage.tsx:202,229; src/components/map/MapHistoryPanel.tsx:160,182; src/pages/WebhooksPage.tsx:361,370,381,391; src/components/map/MapSettingsPanel.tsx:307,316; src/components/drivers/BulkActions.tsx:135,146,157,168. Contagem: 17 sem nome, 8 só com title e 15 com texto escondido no celular. NÃO VERIFICADO VISUALMENTE
* Mudança: Trocar `<Button>` só com ícone por `IconButton` (src/components/ui/icon-button.tsx) ou, se o tamanho for próprio, acrescentar `aria-label`. Nomes: IncidentDesktopTable 119 e IncidentMobileList 109 'Resolver incidente', 137 e 127 'Excluir incidente'; ErrorMonitoringPage 159 'Mostrar detalhes' ou 'Ocultar detalhes' com aria-expanded, 167 com o nome da ação que executa; EvaluationsPage 416 'Ver avaliação'; ExternalDataPage 274 'Página anterior', 282 'Próxima página'; ResetPasswordPage 202 e 229 'Mostrar senha' ou 'Ocultar senha'; MapHistoryPanel 160 'Ponto anterior', 182 'Próximo ponto'; FetchOrderDialog 78 'Buscar pedido'; SoundSettingsPanel 115 'Ouvir ' + nome do som; OfflineIndicator 48 'Fechar aviso'; IsochroneTab 54 'Copiar GeoJSON'. Nos 10 que só têm title (WebhooksPage 361, 370, 381, 391; MapSettingsPanel 307, 316; MapProviderSelector 100; AlertConfigCard 437; JobQueuePage 437; floating-action-button 317), repetir o texto em aria-label; em JobQueuePage, 'Retry' vira 'Tentar novamente' nos dois. Nos 16 com `<span className="hidden sm:inline">` (BulkActions 4, OrdersPage 349 e 350, UserPreferencesPage 92, 96, 100, 104, NotificationPreferences 253, 257, 261, AlertsHeader 68 e 74, smart-breadcrumbs 366), acrescentar no botão ou aba o aria-label com o mesmo texto.
* Arquivos: src/pages/incidents/IncidentDesktopTable.tsx, src/pages/incidents/IncidentMobileList.tsx, src/pages/WebhooksPage.tsx, src/pages/ErrorMonitoringPage.tsx, src/pages/ExternalDataPage.tsx, src/components/map/MapHistoryPanel.tsx, src/components/drivers/BulkActions.tsx, src/*
* Aceite: `rg -c 'Resolver incidente|Excluir incidente' src/pages/incidents/IncidentDesktopTable.tsx` = 2 (hoje 0); `rg -c 'aria-label|IconButton' src/pages/WebhooksPage.tsx` devolve 6 ou mais (hoje 2). Em /external-data a 1366 px e em /drivers a 375 px com 2 motoristas marcados, a árvore de acessibilidade do navegador não mostra nenhum botão com nome vazio.
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

### E137 — Dar rótulo a campos, caixas e chaves

* Onda: 8 Navegação e acessibilidade
* Tipo: Correção
* Problema: De 277 campos, 29 não têm nome nenhum e 20 só têm o texto de exemplo, que some ao digitar. Outros 14 rótulos aparecem na tela, mas não estão ligados ao campo. Em Novo Incidente, faltar um campo faz o botão Registrar não reagir, sem aviso.
* Usuário percebe: Cada campo diz para que serve mesmo depois de preenchido, tocar no rótulo leva ao campo e o botão Registrar só fica ativo quando dá para registrar.
* Evidência: src/pages/incidents/IncidentDialogs.tsx:50,56,62,67,71,101; src/pages/IncidentsPage.tsx:122; src/components/notifications/NotificationPreferences.tsx:72,78,92,109,173; src/components/dashboard/ordersTable/OrdersTableDesktop.tsx:69,211; src/components/drivers/AdvancedFilters.tsx:123,131,149,157; src/pages/OrdersPage.tsx:421; src/components/auth/MFAVerify.tsx:80; src/pages/map-tools/CoordinateInput.tsx:24,25. Contagem: 29 sem nome, 20 só com exemplo e 14 rótulos soltos, entre 277 campos. NÃO VERIFICADO VISUALMENTE
* Mudança: 1) Formulários em janela: usar `FormField` (src/components/ui/form-field.tsx), com rótulo visível acima e `required` nos obrigatórios. IncidentDialogs: Motorista, Tipo, Gravidade e Descrição no Novo; Tipo, Gravidade e Descrição no Editar; 'Notas de resolução' no Resolver; `disabled={isPending}` (linha 71) → `disabled={isPending || !formDriverId || !formType || !formSeverity || !formDescription.trim()}`. MFAEnroll 176 e MFAVerify 80: rótulo 'Código de 6 dígitos'. BulkActions 214 e DriverConfirmDialog 40: rótulo 'Motivo'. ApprovalCard 277: 'Notas da decisão (opcional)'. PasswordResetApprovalsPage 222: 'Motivo da rejeição (opcional)'. CoordinateInput: 'Latitude' e 'Longitude'. 2) Edição e cancelamento do pedido (EditOrderBox 55-78, CancelOrderBox 34, PriorityFeeBox 35 e 50): mostrar como rótulo visível o texto que hoje só está em aria-label; em CancelOrderBox o texto já aparece na linha 32 e só falta ligá-lo ao campo. 3) Busca em barra de ferramentas (OrdersPage 421, WebhooksPage 274, RolesPage 225, ExternalDataPage 150, ErrorMonitoringPage 303, MapSearchPanel 43, AIRouteChatbot 239, CommandPaletteEnhanced 87): aria-label igual ao texto de exemplo, sem '...'; em WebhooksPage, 'Buscar por número do pedido'; em FetchOrderDialog 70, cujo exemplo é um número, 'ID do pedido na Lalamove'. 4) Caixas de seleção: 'Selecionar pedido ' + número, 'Selecionar todos os pedidos', 'Selecionar ' + nome do motorista e 'Selecionar alerta ' + título. 5) Chaves e listas soltas: nos 14 rótulos, ligar o texto por id e htmlFor quando houver um só campo (AdvancedFilters 123, 149, 169; NotificationPreferences 72; IsochroneTab 30; MapMatchingTab 30; TilequeryTab 33) e, quando o texto for título de um grupo de opções (AdvancedFilters 206; UserPreferencesPage 154, 424; ChannelGrid 29; EditDialog 113; TemplatePreview 12; SoundSettingsCard 80), usar role='group' com aria-labelledby; e aria-label nas demais.
* Arquivos: src/pages/incidents/IncidentDialogs.tsx, src/components/notifications/NotificationPreferences.tsx, src/components/dashboard/ordersTable/OrdersTableDesktop.tsx, src/components/drivers/AdvancedFilters.tsx, src/components/orders/orderDetail/EditOrderBox.tsx, src/components/auth/MFAVerify.tsx, src/pages/map-tools/CoordinateInput.tsx, src/*
* Aceite: `rg -c '<FormField' src/pages/incidents/IncidentDialogs.tsx` = 8 (hoje 0: 4 em Novo, 3 em Editar e 1 em Resolver). Em /incidents a 1366 px, Novo Incidente mostra 4 rótulos acima dos campos e Registrar fica desabilitado até os 4 estarem preenchidos. Em / , /preferences e /drivers a 1366 px, a árvore de acessibilidade do navegador não mostra caixa, chave ou campo com nome vazio.
* Impacto: A · Esforço: G · Risco: B
* Depende de: —
* Status: [ ]

### E138 — Tornar alcançáveis pelo teclado os blocos clicáveis

* Onda: 8 Navegação e acessibilidade
* Tipo: Correção
* Problema: 13 blocos que respondem ao clique do mouse, como os cartões do painel e os filtros de alerta, são pulados pela tecla Tab. No sino de avisos, apertar Enter em 'Dispensar alerta' também marca o aviso como lido.
* Usuário percebe: Com Tab e Enter dá para abrir os cartões do painel, trocar de papel, filtrar alertas e abrir uma notificação, com o foco visível.
* Evidência: src/components/dashboard/DashboardHeroSection.tsx:76,82; src/components/dashboard/UAPIStatusCards.tsx:20,49; src/components/alerts/AlertsStatsCards.tsx:90,107; src/components/alerts/PredictiveAlerts.tsx:125,130; src/components/alerts/alertsAdvanced/AlertListItem.tsx:51,97; src/pages/ExternalDataPage.tsx:109,114; src/pages/PasswordResetApprovalsPage.tsx:119; src/pages/roles/RoleStatsCards.tsx:20,25. Contagem: 13 blocos em 11 arquivos. NÃO VERIFICADO VISUALMENTE
* Mudança: Os cartões do painel, de alertas e de papéis (DashboardHeroSection, AlertsStatsCards e RoleStatsCards) viram o MetricCard na E065, que já responde ao teclado quando recebe onClick (src/components/dashboard/MetricCard.tsx:109): neles, só conferir. Nos demais blocos, copiar o modelo de src/pages/PermissionsPage.tsx:206-219: role="button", tabIndex={0}, onKeyDown para Enter e Espaço com preventDefault, e `focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`. Filtros e escolhas (AlertsStatsCards, ExternalDataPage, PasswordResetApprovalsPage, RoleStatsCards, RoleHierarchyCard 25) ganham aria-pressed com a condição de selecionado; PredictiveAlerts 125 ganha aria-expanded. Onde o bloco contém outro controle (AlertListItem 51 e 97, que têm caixa de seleção, e NotificationRow 28, que é linha de tabela), não pôr role no contêiner: transformar o título em `<button type="button">` com a mesma ação e manter o clique do mouse na área. SearchHelpBadges (search-help-tooltip.tsx:131): Badge → button com a mesma aparência. HeaderNotifications.tsx:127-132 e SoundSettingsPanel.tsx:97: começar o onKeyDown com `if (e.target !== e.currentTarget) return;`, como já faz src/components/dashboard/ordersTable/OrderCard.tsx.
* Arquivos: src/components/dashboard/DashboardHeroSection.tsx, src/components/dashboard/UAPIStatusCards.tsx, src/components/alerts/AlertsStatsCards.tsx, src/components/alerts/PredictiveAlerts.tsx, src/components/alerts/alertsAdvanced/AlertListItem.tsx, src/pages/ExternalDataPage.tsx, src/pages/PasswordResetApprovalsPage.tsx, src/*, src/components/dashboard/MetricCard.tsx
* Aceite: `rg -l 'onKeyDown|<button' src/components/dashboard/UAPIStatusCards.tsx src/pages/ExternalDataPage.tsx src/pages/PasswordResetApprovalsPage.tsx src/pages/roles/RoleHierarchyCard.tsx src/pages/notificationHistory/NotificationRow.tsx | wc -l` = 5 (hoje 0). Em /external-data a 1366 px, Tab chega em 'Clientes' e Enter troca a tabela; em /, Tab passa pelos 4 indicadores do topo; no sino, Enter em 'Dispensar alerta' não marca o aviso como lido.
* Impacto: A · Esforço: M · Risco: B
* Depende de: E065
* Status: [ ]

### E139 — Mostrar o foco só na navegação por teclado

* Onda: 8 Navegação e acessibilidade
* Tipo: Ajuste
* Problema: O anel de foco aparece também no clique do mouse em 8 pontos, entre eles toda lista de opções e o X das janelas, enquanto botões e campos só o mostram no teclado. Em Preferências acontece o contrário: as opções de tema, idioma e tamanho de letra não mostram foco nenhum.
* Usuário percebe: Clicar com o mouse deixa de pintar um anel azul em volta das listas e do X; com o teclado, dá para ver qual tema ou idioma está em foco.
* Evidência: src/components/ui/select.tsx:20; src/components/ui/sheet.tsx:60; src/components/ui/dialog.tsx:51; src/components/ui/badge.tsx:7; src/pages/incidents/IncidentDialogs.tsx:67,101,161; src/pages/approvals/ApprovalCard.tsx:281; src/pages/UserPreferencesPage.tsx:139,321,390. Contagem: 8 linhas com focus:ring e 3 grupos de opções sem foco visível. NÃO VERIFICADO VISUALMENTE
* Mudança: Em select.tsx:20, sheet.tsx:60, dialog.tsx:51 e badge.tsx:7: `focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2` → `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`. Em select.tsx, também a borda de erro: `aria-[invalid=true]:focus:ring-destructive` → `aria-[invalid=true]:focus-visible:ring-destructive`. Em IncidentDialogs.tsx:67, 101, 161 e ApprovalCard.tsx:281: apagar as classes focus: próprias, porque o Textarea já traz o foco padrão. Em UserPreferencesPage.tsx, nos Label das linhas 131, 313 e 382: acrescentar `has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2`.
* Arquivos: src/components/ui/select.tsx, src/components/ui/sheet.tsx, src/components/ui/dialog.tsx, src/components/ui/badge.tsx, src/pages/incidents/IncidentDialogs.tsx, src/pages/approvals/ApprovalCard.tsx, src/pages/UserPreferencesPage.tsx
* Aceite: `rg -nP '(?<![-\w])focus:ring' src -g '*.tsx'` = 0 linhas (hoje 8); `rg -c 'has-\[:focus-visible\]:ring-2' src/pages/UserPreferencesPage.tsx` = 3 (hoje 0). Em /preferences a 1366 px, Tab até o tema mostra o anel no cartão da opção em foco.
* Impacto: M · Esforço: P · Risco: B
* Depende de: E032, E063, E137
* Status: [ ]

## Onda 9 — Responsivo, textos e formatos

### E140 — Igualar o nome das telas no menu, na busca e no cabeçalho

* Onda: 9 Responsivo, textos e formatos
* Tipo: Padronização
* Problema: Pelo menos 15 telas têm um nome no menu e outro no cabeçalho ou na busca: o menu diz 'Erros Runtime' e a tela diz 'Monitoramento de Erros'. Duas telas diferentes se chamam 'Configurações de Alertas', e a tela inicial aparece como 'Home' em um lugar e 'Dashboard' em outro.
* Usuário percebe: O nome clicado no menu é o mesmo que aparece no topo da tela, na trilha e na busca, sempre em português.
* Evidência: src/components/layout/sidebar-config.ts:54,57,60,63,70,81,88,91,92,93,102,104,105,108; src/routes/route-config.ts:82-88; src/hooks/useCommandPaletteSearch.ts:173,179,182,184,187,196; src/pages/SettingsPage.tsx:87; src/pages/AlertConfigurationsPage.tsx:243; src/pages/ErrorMonitoringPage.tsx:279; src/pages/LalamoveQuotaPage.tsx:70; src/components/layout/MobileBottomNav.tsx:81. Contagem: 14 nomes do menu a trocar e 7 exceções de título.
* Mudança: Nome único, em caixa de frase, escrito em sidebar-config.ts (atual → novo): 54 'Analytics' → 'Análises'; 57 'Dashboard Analytics' → 'Painel de análises'; 60 'Métricas Entregas' → 'Métricas de entrega'; 63 'Ferramentas Mapa' → 'Ferramentas de mapa'; 70 'Config. Alertas' → 'Configurações de alertas'; 71 'Histórico' → 'Histórico de notificações'; 78 'Lalamove API' → 'Configurações Lalamove'; 81 'UAPI Settings' → 'Configurações UAPI'; 88 'Central Segurança' → 'Central de segurança'; 91 'IP Whitelist' → 'IPs permitidos'; 92 'Bloqueio Geo' → 'Bloqueio geográfico'; 93 'Reset Senha' → 'Reset de senha'; 102 'Rate Limiting' → 'Limite de requisições'; 104 'Erros Runtime' → 'Monitoramento de erros'; 105 'Cache Monitor' → 'Monitoramento de cache'; 108 'Telemetria BD' → 'Telemetria de consultas'; 116 'Perfil' → 'Meu perfil'; 38 'Contatos' → 'Contatos salvos'. Os outros nomes compostos passam só para caixa de frase ('Mapa ao vivo', 'Relatórios avançados'). Apagar TITULOS_DA_PAGINA (route-config.ts:82-88), que deixa de ter diferença; em TITULOS_DE_PAGINA (route-config.ts:198-227), que hoje vence o nome do menu, escrever os mesmos nomes novos, sem mudar os subtítulos. Usar o mesmo nome no PageHeader de cada tela, na lista da busca e na trilha. SettingsPage.tsx:87 → 'Configurações'. LalamoveQuotaPage.tsx:70 'Quota Lalamove' → 'Cota Lalamove'. SecurityDashboardPage.tsx:70 'Rate Limiting' → 'Limite de requisições'. 'Home' → 'Dashboard' em MobileBottomNav.tsx:81 e smart-breadcrumbs.tsx:94; 'Sair da Conta' → 'Sair' em Sidebar.tsx:247 e useCommandPaletteSearch.ts:196. Endereços e permissões não mudam. Atualizar os testes que citam os nomes antigos em src/routes, src/components/layout, src/components/ui e e2e.
* Arquivos: src/components/layout/sidebar-config.ts, src/routes/route-config.ts, src/hooks/useCommandPaletteSearch.ts, src/components/layout/MobileBottomNav.tsx, src/components/layout/Sidebar.tsx, src/components/ui/smart-breadcrumbs.tsx, src/pages/*Page.tsx, e2e/*.e2e.ts
* Aceite: `rg -n "'(UAPI Settings|IP Whitelist|Rate Limiting|Cache Monitor|Erros Runtime|Telemetria BD|Quota Lalamove|Dashboard Analytics)'" src -g '*.ts' -g '*.tsx' -g '!*.test.*'` = 0 linhas (hoje 12) e `rg -n "'Home'" src/components/layout/MobileBottomNav.tsx src/components/ui/smart-breadcrumbs.tsx` = 0 linhas (hoje 2). Em /error-monitoring, /settings e /lalamove-quota a 1366 px, o item aceso no menu, o cabeçalho e o título da página têm o mesmo texto.
* Impacto: A · Esforço: M · Risco: M
* Depende de: E058
* Status: [ ]

### E141 — Acentuar e corrigir os textos sem acento

* Onda: 9 Responsivo, textos e formatos
* Tipo: Correção
* Problema: Pelo menos 98 linhas de texto da interface, em 36 arquivos, estão sem acento, como 'Obter Cotacao' e 'Sua conta nao tem permissao'. Parte delas está no Novo Pedido e nas mensagens de erro, as telas mais usadas.
* Usuário percebe: Os botões, avisos e mensagens passam a ser lidos em português correto: 'Obter cotação', 'Sua conta não tem permissão'.
* Evidência: src/components/orders/newOrder/NewOrderFormView.tsx:152; src/components/orders/newOrder/passos.ts:29,35,45,51,52,54,56; src/components/orders/orderDetail/OrderAiAnalysisBox.tsx:36,37,45,49,63,66,93; src/hooks/useSendManualMessage.ts:24-26,28-35,41; src/lib/writeGuard.ts:14; src/components/ui/confirmar-descarte.tsx:29,30; src/pages/ApprovalsPage.tsx:191,214,245,348,446,447; src/pages/SecurityDashboardPage.tsx:377. Contagem: 98 linhas em 36 arquivos, piso contado por busca de palavras.
* Mudança: Trocar só o texto, sem mexer na lógica: nao → não, cotacao → cotação, permissao → permissão, voce → você, alteracoes → alterações, conexao → conexão, sessao → sessão, usuario → usuário, codigo → código, historico → histórico, possivel → possível, numero → número, serao → serão. Casos com frase própria: NewOrderFormView.tsx:152 'Obter Cotacao' → 'Obter cotação'; confirmar-descarte.tsx:29 'Descartar as alteracoes?' → 'Descartar as alterações?'; roleAssignment.ts 'permissoes dessa funcao' → 'permissões desse papel'; ApprovalsPage.tsx:348 '{n} decisao(oes) guardada(s) enviada(s) com sucesso.' → '1 decisão guardada foi enviada.' ou '{n} decisões guardadas foram enviadas.'; 446 '{n} guardada(s) - sem conexao' → '1 guardada, sem conexão' ou '{n} guardadas, sem conexão'; SecurityDashboardPage.tsx:377 'Não foi possível lê' → 'Não foi possível ler' e 378 'tentar de novo' → 'tentar novamente'; pt-BR.json:343 'Avancada' → 'Avançada' e 349 'Metricas' → 'Métricas'. Demais arquivos: GuardianIntelligenceSection, ManualMessageComposer, useOrderActionsController, useOrderSubmission, NewOrderDialog, ImportCSVDialog (66 e 112), ImportContactsDialog, ImportIPsDialog, WebhookConfigPanel, MapHUD:311, MapSettingsPanel:104, UapiOrderHistoryPanel:45, LalamoveV3Explorer, AddUserDialog (61 e 89), useApprovalActions, useWebAuthn, shortcuts.ts:74, approach.ts:18, saida-protegida.tsx:74, AlertConfigurationsPage (44 e 46, se a E097 ainda não tiver trocado esses nomes), ReportsPage:84, JobQueuePage:190, useReportData:193, ipWhitelist, geoBlocks, useErrorLogs e fetchPeriodRange. Comentários, códigos do banco e o identificador 'cotacao' de NewOrderDialog.tsx:16 e 35 ficam como estão. Atualizar writeGuard.test.ts, orderErrors.test.ts e AlertConfigCard.test.tsx.
* Arquivos: src/components/orders/newOrder/passos.ts, src/components/orders/newOrder/NewOrderFormView.tsx, src/components/orders/orderDetail/OrderAiAnalysisBox.tsx, src/hooks/useSendManualMessage.ts, src/lib/writeGuard.ts, src/components/ui/confirmar-descarte.tsx, src/pages/ApprovalsPage.tsx, src/*, src/lib/writeGuard.test.ts, src/lib/orderErrors.test.ts
* Aceite: `rg -n '\b(nao|cotacao|permissao|voce|alteracoes|conexao|sessao|possivel)\b' src/components/orders src/hooks/useSendManualMessage.ts src/lib/writeGuard.ts src/lib/roleAssignment.ts src/components/ui/confirmar-descarte.tsx src/pages/ApprovalsPage.tsx -g '!*.test.*' | rg -v ':\s*(//|\*|/\*|\{/\*)'` devolve só 3 linhas que não são texto de tela: o identificador 'cotacao' em NewOrderDialog.tsx (16 e 35) e um comentário de AddressAutocomplete.tsx (hoje 30). No Novo Pedido em /orders a 375 px, o botão final diz 'Obter cotação'.
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

### E142 — Traduzir códigos e termos em inglês que sobraram

* Onda: 9 Responsivo, textos e formatos
* Tipo: Correção
* Problema: Textos em inglês e códigos do banco ainda aparecem para o usuário: a ajuda da busca tem 12 linhas em inglês, a planilha de pedidos sai com 'COMPLETED' e 'MOTORCYCLE', e os alertas mostram 'CRITICAL'. A importação chama o pedido de 'corrida' em 9 textos.
* Usuário percebe: A ajuda da busca, os alertas, as permissões e a planilha exportada ficam em português, com 'Concluído', 'Moto' e 'Crítico' no lugar dos códigos.
* Evidência: src/hooks/useFuseSearch.ts:172-177,180-185; src/pages/OrdersPage.tsx:267,279; src/components/alerts/AlertsDetailDialog.tsx:94,96; src/components/layout/HeaderNotifications.tsx:153; src/pages/permissions/PermissionModuleList.tsx:75,111; src/pages/approvals/ApprovalCard.tsx:153,403; src/components/orders/ImportCSVDialog.tsx:182,258,297,327,344,363,378,400; src/pages/WebhooksPage.tsx:277,428. Contagem: 12 linhas da ajuda em inglês, 9 textos com 'corrida' e pelo menos 10 pontos com código cru.
* Mudança: 1) useFuseSearch.ts: traduzir os 6 operadores ('Exato: igual ao texto', 'Começa com', 'Termina com', 'Não contém', 'Contém', 'Um ou outro') e os 6 exemplos. 2) Pedido exportado (OrdersPage.tsx:267, 279): Status → 'Situação' com o nome de src/lib/orderStatus.ts; Veiculo → 'Veículo' com o nome do tipo; 'Veiculo' → 'Veículo' também em AdvancedReportsPage.tsx:99 e 118. 3) Tipo de veículo: exportar um só VEHICLE_LABELS de src/lib/lalamoveLabels.ts, trocar por ele as 4 cópias (advancedReports/constantes.ts, DriverEditDialog.tsx, DeliveryMetricsPage.tsx e markerFactories.ts) e usá-lo também em ApprovalCard.tsx:153 e SwipeableApprovalCard.tsx:277. 4) Gravidade em AlertsDetailDialog.tsx:94 e HeaderNotifications.tsx:153: CRITICAL 'Crítico', WARNING 'Aviso', INFO 'Informativo'; tipo (96) pelo alertTypeLabels de src/hooks/useAlertGrouping.ts; HeaderNotifications.tsx:88 'não lidos' → 'não lidas'. 5) Criar src/lib/rotulosPermissao.ts com o nome dos módulos (drivers 'Motoristas', orders 'Pedidos', approvals 'Aprovações', settings 'Configurações'...) e das ações (view 'Ver', create 'Criar', update 'Editar', delete 'Excluir', approve 'Aprovar', export 'Exportar'...), usado em PermissionModuleList.tsx:75, 111 e RolesPage.tsx:323. 6) 'corrida' → 'pedido' nos 9 textos de ImportCSVDialog.tsx e em src/components/orders/csvImport.ts:107. 7) Textos soltos: ApprovalCard.tsx:403 'Risk Score:' → 'Score de risco:'; WebhooksPage.tsx:277 'Buscar por Order ID...' → 'Buscar por número do pedido...' 301 e 342 'Order ID' → 'Pedido' e 428 'Sem Order ID' → 'Sem pedido'; language-selector.tsx:37 'Select language' → 'Escolher idioma'; StaticImageTab.tsx:156 'Download PNG' → 'Baixar PNG'; useCacheViews.ts:201 'view(s) refreshed' → 'tabelas atualizadas'; MapHistoryPanel.tsx:180 'Play' → 'Reproduzir'; SenderSection.tsx:96 'Whats dele' → 'WhatsApp dele'; ContactsPage.tsx:279 'chave de deduplicação' → 'o que identifica o contato'. 8) GuardianSection.tsx:82-83: o '(Padrão)' sai de 10 e vai para 15, que é o valor inicial real. Os códigos gravados no banco não mudam. Atualizar csvImport.test.ts e e2e/fluxo-importar-csv.e2e.ts.
* Arquivos: src/hooks/useFuseSearch.ts, src/pages/OrdersPage.tsx, src/components/alerts/AlertsDetailDialog.tsx, src/components/layout/HeaderNotifications.tsx, src/pages/permissions/PermissionModuleList.tsx, src/lib/rotulosPermissao.ts (novo), src/components/orders/ImportCSVDialog.tsx, src/*, src/components/orders/csvImport.ts, src/lib/lalamoveLabels.ts
* Aceite: `rg -n "description: '(Exact match|Starts with|Find orders)|Risk Score:|Order ID|Select language|Download PNG|view\(s\) refreshed" src/hooks src/pages/approvals src/pages/WebhooksPage.tsx src/pages/map-tools src/components/ui -g '!*.test.*'` = 0 linhas (hoje 11); `rg -ic 'corrida' src/components/orders/ImportCSVDialog.tsx` não devolve nada (hoje 9). Em /orders a 1366 px, exportar CSV gera as colunas 'Situação' e 'Veículo' sem nenhum código em maiúsculas.
* Impacto: A · Esforço: G · Risco: B
* Depende de: E040, E072, E141
* Status: [ ]

### E143 — Usar vírgula, milhar e data brasileiros em toda tela

* Onda: 9 Responsivo, textos e formatos
* Tipo: Padronização
* Problema: Em 41 arquivos de tela, 83 linhas escrevem número com ponto no lugar da vírgula, como '4.8' e '92.5%'. O extrato mostra 'R$ 1234.5', Avaliações usa ano com 2 dígitos e o histórico do mapa segue o idioma do navegador.
* Usuário percebe: Todo número aparece como '4,8', '92,5%' e 'R$ 1.234,50', e toda data como '23/12/2026 14:05'.
* Evidência: src/components/dashboard/DashboardHeroSection.tsx:69; src/components/lalamove/UapiStatementPanel.tsx:97; src/pages/EvaluationsPage.tsx:374,385,402; src/pages/MetricsPage.tsx:127,133,141; src/pages/DeliveryMetricsPage.tsx:63,64,118; src/components/drivers/DriverProfileTabs.tsx:69,105,106,136,143; src/components/map/MapHistoryPanel.tsx:230,232; src/pages/MetricsPage.panels.tsx:118. Contagem: 83 linhas em 41 arquivos, das quais 9 são coordenadas e ficam.
* Mudança: 1) Em src/lib/format.ts, criar formatNumber(valor, casas = 0, vazio = '—'), com Intl.NumberFormat em LOCALE e número fixo de casas, mais um teste em src/lib/format.test.ts. 2) Trocar `.toFixed(n)` mostrado na tela, em aviso ou em PDF por formatNumber(valor, n), com as mesmas casas de hoje e a unidade depois de um espaço ('2,4 km', '350 ms'; '%' colado). 3) `valor?.toFixed(1) || 0` → formatNumber(valor, 1), que mostra '—' sem dado (MetricsPage.panels.tsx:118 deixa de dizer '0h'). 4) UapiStatementPanel.tsx:97 `R$ {totals.creditos}` e `R$ {totals.debitos}` → formatCurrency. 5) EvaluationsPage.tsx:374 'dd/MM/yy HH:mm' → formatDateTime. 6) MapHistoryPanel.tsx:230 e 232 `toLocaleTimeString([]` → formatTime; AnalyticsDashboardPage.tsx:280 `toLocaleString()` → `toLocaleString(LOCALE)`. 7) UsageTab.tsx:101: o dia vem como texto '2026-12-20'; separar as três partes e montar '20/12/2026', sem criar Date, que mostraria o dia anterior. 8) Conta e planilha continuam número, sem texto: LalamoveQuotaPage.tsx:53 usa Math.round(x * 10) / 10 e AdvancedReportsPage.tsx:106 e 125 usam Math.round(r.distance_meters / 100) / 10. 9) sparkline.tsx:255, que escreve cifrão de dólar, passa a formatCurrency. Atualizar os testes que esperam ponto: sparkline, GeocodingRouteTabs, reportsSections, CacheRefreshHistoryCard, AdminTelemetriaPage, WebVitalsProducao e DriverProfileTabs.avaliacao. Ficam como estão as coordenadas (MapHUD:402, GeocodingTab, TilequeryTab:53, OptimizationTab:170, MapHistoryPanel:81, 82 e 279), os valores enviados à API e a origem do CSV do extrato (src/lib/uapiStatement.ts).
* Arquivos: src/lib/format.ts, src/lib/format.test.ts, src/components/dashboard/DashboardHeroSection.tsx, src/components/lalamove/UapiStatementPanel.tsx, src/components/drivers/DriverProfileTabs.tsx, src/pages/EvaluationsPage.tsx, src/pages/MetricsPage.tsx, src/*
* Aceite: `rg -n '\.toFixed\([0-9]\)' src -g '*.tsx' -g '!*.test.tsx' | wc -l` = 9, só as linhas de coordenada (hoje 83); `rg -n 'R\$ \{' src/components/lalamove` = 0 linhas (hoje 1); `rg -n 'dd/MM/yy HH' src/pages` = 0 linhas (hoje 1). Em /metrics e /evaluations a 1366 px, nenhum decimal usa ponto.
* Impacto: M · Esforço: G · Risco: M
* Depende de: E089
* Status: [ ]

### E144 — Padronizar plural, E-mail e reticências

* Onda: 9 Responsivo, textos e formatos
* Tipo: Padronização
* Problema: Pelo menos 52 linhas mostram o plural preguiçoso '(s)', como '3 motorista(s)'. A palavra aparece como 'Email' em 17 textos, e as reticências têm duas grafias: 20 linhas usam um caractere especial e as demais usam três pontos.
* Usuário percebe: A tela diz '1 motorista' ou '3 motoristas', o campo de login se chama 'E-mail' e 'Carregando...' tem sempre a mesma aparência.
* Evidência: src/components/drivers/BulkActions.tsx:73,81,89; src/pages/drivers/useDriversPageController.tsx:104,107,113,117; src/components/dashboard/BatchActionsToolbar.tsx:106,139,196,198,285,289; src/pages/SLADashboardPage.tsx:365,374,383; src/pages/AuthPage.tsx:18,96,98,206; src/pages/ForgotPasswordPage.tsx:15,155; src/components/layout/HeaderSearch.tsx:29; src/pages/ContactsPage.tsx:132. Contagem: 52 linhas com '(s)', 17 com 'Email' e 20 com '…'.
* Mudança: 1) Em src/lib/format.ts, criar plural(n, um, varios), que devolve '1 motorista' ou '3 motoristas', com teste. Trocar todas as ocorrências de '(s)', '(es)', '(ões)', '(ns)' e parecidas; a frase inteira concorda: '3 motoristas aprovados'. Em useDriversPageController.tsx, os rótulos 'aprovado(s)', 'bloqueado(s)' e 'adicionado(s)' viram par singular e plural. 2) 'Email' → 'E-mail' no começo da frase e 'e-mail' no meio, nos rótulos, colunas, avisos e mensagens de validação de AuthPage, ForgotPasswordPage, ExternalDataPage:188, AlertConfigurationsPage:389, NotificationHistoryPage:102, PasswordResetApprovalsPage, ProfilePage:228, LalamoveSettingsPage:176, EditDialog:152, constantes.ts:126, labels.ts:34 e usePasswordResetActions:57; nomes de campo e de coluna do banco não mudam. 3) '…' → '...' nas 20 linhas; '… e mais' em UapiImportHistoricoCard:143 vira só 'e mais'. A contagem de canais em RecipientsAccordion, a de notificações em NotificationHistoryPage:87 e a de decisões em ApprovalsPage são tratadas em outras etapas. Atualizar AuthPage.campos.test.tsx, e2e/login-lockout.e2e.ts, e2e/navegacao-voltar-navegador.e2e.ts e e2e/password-reset.e2e.ts:90, que procuram 'Email', e BatchActionsToolbar.resumo.test.tsx e GeocodingRouteTabs.test.tsx:99, que esperam '(s)'.
* Arquivos: src/lib/format.ts, src/components/drivers/BulkActions.tsx, src/pages/drivers/useDriversPageController.tsx, src/components/dashboard/BatchActionsToolbar.tsx, src/pages/AuthPage.tsx, src/pages/ForgotPasswordPage.tsx, e2e/login-lockout.e2e.ts, src/*
* Aceite: `rg -n '[A-Za-zçãõéí]\((s|es|ões|oes|is|ns)\)' src -g '*.ts' -g '*.tsx' -g '!*.test.*'` devolve só a linha de código includes(s) de src/services/orders.ts e comentários; `rg -nw 'Email' src -g '*.ts' -g '*.tsx' -g '!*.test.*'` não devolve nenhum texto de tela (hoje 17 linhas); `rg -n '…' src -g '*.ts' -g '*.tsx' -g '!*.test.*'` = 0 linhas (hoje 20). Em /auth a 375 px, o rótulo do primeiro campo é 'E-mail'.
* Impacto: M · Esforço: M · Risco: B
* Depende de: E097, E098, E141, E142
* Status: [ ]

### E145 — Usar os mesmos termos para pontualidade, papel e conclusão

* Onda: 9 Responsivo, textos e formatos
* Tipo: Padronização
* Problema: A mesma medida tem 5 nomes: 'Taxa On-Time', 'Taxa SLA (On-Time)', 'Taxa de Pontualidade', 'No Prazo' e '% no prazo'. O papel do usuário aparece como 'Role' em pelo menos 12 textos, e um pedido concluído é 'Completado', 'Completo' ou 'Concluída' conforme a tela.
* Usuário percebe: Painel, relatórios e SLA falam em 'Pontualidade'; as telas de acesso falam em 'Papel'; e concluído é sempre 'Concluído'.
* Evidência: src/components/dashboard/DashboardHeroSection.tsx:149,151,159; src/pages/DashboardRedesigned.tsx:188,203,206,233; src/pages/SLADashboardPage.tsx:91; src/pages/reports/ReportStatsCards.tsx:84; src/pages/RolesPage.tsx:180,182,187,241,296; src/hooks/useRole.ts:109,110; src/pages/SecurityDashboardPage.tsx:69,159,161,197; src/pages/JobQueuePage.tsx:120,286,299,371,378. Contagem: 5 nomes para pontualidade e 12 textos com 'role'.
* Mudança: Pontualidade: DashboardHeroSection:151 'Taxa On-Time', DashboardRedesigned:233 'No Prazo', SLADashboardPage:91 'Taxa SLA (On-Time)' e ReportStatsCards:84 'Taxa de Pontualidade' → 'Pontualidade'; DashboardRedesigned:206 '% no prazo' → '% de pontualidade'. Conclusão: DashboardHeroSection:159, EvaluationDetails:97, ApprovalCard:184 e DriverProfileTabs:104 e 200 'Completadas' → 'Concluídas'; JobQueuePage 120 'Completo' → 'Concluído', 286 'Completos (1h)' → 'Concluídos (1 h)', 371 → 'Concluídos', 299 'Falhados (1h)' → 'Com falha (1 h)', 378 → 'Com falha'; RiskRulesPage.dialogs:33 'Entregas Falhadas' → 'Entregas com falha'. Painel: DashboardRedesigned:188 'Total Pedidos' → 'Total de pedidos'; DashboardHeroSection:149, a comparação 'últimos 14 dias' → 'gráfico: 14 dias', porque o número é de 30 dias; MetricCard:130 e MapLegend:78 'LIVE' → 'Ao vivo'. Se a E065 já tiver trocado o componente dos cartões, mudar o texto no lugar novo. Papel: RolesPage 180 'Gerenciamento de Roles' → 'Papéis', 182 'atribua roles' → 'atribua papéis', 187 'Atribuir Role' → 'Atribuir papel', 241 'com esta role' → 'com este papel', 296 'Revogar Role' → 'Revogar papel'; AddUserDialog 56 e 115; RevokeRoleDialog:32; RoleHierarchyCard:17 'Hierarquia de Roles' → 'Hierarquia de papéis'; ProfilePage 263 'Suas Roles' → 'Seus papéis' e 283 'Nenhuma role atribuída' → 'Nenhum papel atribuído'; SecurityDashboardPage 69, 159 e 197, e em 161 o código cru → nome do papel de src/pages/roles/roleConfig; useRole 109 e 110 'Role admin atribuída' → 'Papel Administrador atribuído'; useContextualHints:15; PermissionsPage:184 'para cada função' → 'para cada papel'. Os nomes de tabela, coluna e propriedade continuam em inglês. O comentário '/* On-Time Rate */' de ReportStatsCards:76 acompanha. No SLA, 'No prazo' continua onde conta entregas (129 e 292).
* Arquivos: src/components/dashboard/DashboardHeroSection.tsx, src/pages/DashboardRedesigned.tsx, src/pages/SLADashboardPage.tsx, src/pages/JobQueuePage.tsx, src/pages/RolesPage.tsx, src/pages/SecurityDashboardPage.tsx, src/hooks/useRole.ts, src/*
* Aceite: `rg -n 'On-Time|Completad|Falhad|Taxa de Pontualidade|>LIVE<|^\s*LIVE\s*$' src -g '*.tsx' -g '!*.test.*'` = 0 linhas (hoje 14); `rg -n 'de Roles|Atribuir Role|Revogar Role|Suas Roles|Role Atribuída|Role \$\{' src -g '*.ts' -g '*.tsx' -g '!*.test.*'` = 0 linhas (hoje 9). Em / e /sla a 1366 px, o indicador se chama 'Pontualidade'.
* Impacto: M · Esforço: M · Risco: B
* Depende de: E065, E140
* Status: [ ]

### E146 — Trocar a mensagem técnica por orientação ao usuário

* Onda: 9 Responsivo, textos e formatos
* Tipo: Correção
* Problema: 34 avisos de erro colam o texto técnico do sistema depois de 'Erro:' ou 'Falha', e outros 8 avisos têm só a palavra 'Erro' como título. Em Relatórios Avançados, a falha de leitura mostra '[object Object]'.
* Usuário percebe: O aviso diz o que não deu certo e o que fazer: 'Não foi possível salvar as permissões. Verifique a conexão e tente novamente.'
* Evidência: src/hooks/useRateLimiting.ts:192,211,244,263; src/hooks/useRole.ts:114; src/hooks/useUserDevices.ts:58,77,96; src/pages/IPWhitelistPage.tsx:81,89,97; src/pages/messagingSettings/ProvidersTab.tsx:100,118; src/pages/map-tools/RouteTab.tsx:63,73; src/hooks/useAdvancedReports.ts:94; src/pages/AdvancedReportsPage.tsx:220. Contagem: 34 avisos com texto técnico e 8 com título 'Erro'.
* Mudança: 1) Título de cada aviso → 'Não foi possível ' + a ação daquele ponto ('atribuir o papel', 'liberar o IP', 'remover o dispositivo', 'traçar a rota'). 2) Descrição → mensagemDeErroGravacao(error, 'Verifique a conexão e tente novamente.'), de src/lib/writeGuard.ts:28. 3) Estender essa função para manter as mensagens que o próprio sistema escreve em português no banco: quando o erro tem code 'P0001', devolver error.message. Criar ali também a classe MensagemAoUsuario, tratada igual, e usá-la nos erros que o próprio código escreve e que a conexão não resolve: useWebAuthn.ts:78, 82 e 201 e useMFA.ts:157. Qualquer outro erro cai na orientação padrão. Exceção: nos dois botões de teste de provedor (ProvidersTab.tsx:118 e useMapsSettingsController.ts:203), a causa técnica é o resultado que o administrador pediu, então ela fica na descrição, fora do título. 4) Registrar o erro original com logger.error nesses pontos, para a equipe técnica continuar vendo a causa. 5) useAdvancedReports.ts:94: `new Error(String(err))` → usar err.message quando for objeto com message; AdvancedReportsPage.tsx:220: details={error.message} → details='Verifique a conexão e tente novamente.'. 6) Os 8 `toast.error('Erro', ...)`: RouteTab 63 e 73, IsochroneTab 17, MapMatchingTab 18, MatrixTab 36, StaticImageTab 41, TilequeryTab 20 e AIRouteChatbot 93. Não usar mensagemDeErro de src/lib/edge-error.ts para isso: ela devolve o texto técnico quando o erro não veio de uma função do servidor. Acrescentar a writeGuard.test.ts um caso com P0001 e um com erro técnico.
* Arquivos: src/lib/writeGuard.ts, src/lib/writeGuard.test.ts, src/hooks/useRateLimiting.ts, src/hooks/useRole.ts, src/hooks/useAdvancedReports.ts, src/pages/IPWhitelistPage.tsx, src/pages/map-tools/RouteTab.tsx, src/*, src/hooks/useWebAuthn.ts, src/hooks/useMFA.ts
* Aceite: `rg -n '(Erro ao atualizar token|toast\.error\(.(Erro|Falha))[^$]*: \$\{' src -g '*.ts' -g '*.tsx' -g '!*.test.*'` = 0 linhas (hoje 34); `rg -n "toast\.error\('Erro'" src` = 0 linhas (hoje 8). Em /reports/advanced a 1366 px, com a leitura bloqueada no navegador, a tela não mostra '[object Object]'.
* Impacto: A · Esforço: M · Risco: B
* Depende de: E141
* Status: [ ]

## Onda 10 — Blindagem

### E147 — Bloquear cor e tamanho fora do token no lint

* Onda: 10 Blindagem
* Tipo: Padronização
* Problema: Nenhuma regra impede que uma cor ou um tamanho avulso volte ao código. Hoje há 181 usos de cor crua em 38 arquivos, 11 sombras escritas à mão e 7 camadas com número solto, e o lint não reclama de nenhum.
* Usuário percebe: Nada muda na tela. O ganho é que as cores e tamanhos padronizados nas etapas anteriores não se desfazem com o tempo.
* Evidência: eslint.config.js:24-58; eslint.config.js:64-66; src/components/ui/timeline-item.tsx:123,124,125; src/components/pwa/OfflineIndicator.tsx:15,31; src/components/map/liveMap/LiveMapGoogleLayer.tsx:31; src/components/ui/button.tsx:36,38. Contagem: 181 usos de cor crua em 38 arquivos e 0 regras sobre isso no arquivo do lint.
* Mudança: No bloco `src/**/*.{ts,tsx}` de eslint.config.js (linhas 60-68), acrescentar `no-restricted-syntax` em nível error, com seletores Literal[value=/.../] e TemplateElement[value.raw=/.../] para 5 padrões: cor crua do Tailwind (text, bg, border, ring, from, to, via, fill ou stroke com amber, green, red, blue, slate e as demais); cor entre colchetes `-[#`; `text-[` seguido de px ou rem; `shadow-[`; e `z-[`. Cada seletor leva uma mensagem que diz o token certo ('use text-warning', 'use z-overlay'). Abrir exceção num bloco seguinte só para testes, src/lib/statusPalette.ts, src/components/map/** e src/lib/exportUtils.ts, onde a cor precisa ser um valor pronto. Usar só o ESLint já instalado. Como o arquivo de configuração muda, regravar scripts/ci/eslint-baseline.json com o próprio scripts/ci/lint-ratchet.mjs. O que ainda sobrar das etapas de cor, sombra e camada é corrigido aqui, não silenciado linha a linha. A PR fica aberta para o dono, porque mexe em trava de CI.
* Arquivos: eslint.config.js, scripts/ci/eslint-baseline.json, src/*
* Aceite: `rg -c 'no-restricted-syntax' eslint.config.js` = 1 ou mais (hoje 0); `npm run lint` termina sem erro; escrever `text-amber-500` em qualquer componente de src/pages faz `npx eslint` nesse arquivo falhar com a mensagem do token certo; `rg -n 'eslint-disable.*no-restricted-syntax' src` = 0 linhas.
* Impacto: M · Esforço: M · Risco: M
* Depende de: E039, E041, E042, E043, E049
* Status: [ ]

### E148 — Fazer a trava de CI enxergar todo botão sem nome

* Onda: 10 Blindagem
* Tipo: Correção
* Problema: A trava que deveria barrar botão sem nome registra 0 problemas, mas o código tem 18 botões só com ícone sem nome nenhum. Ela só confere botões marcados como `size="icon"`, ignora o botão nativo e aceita a dica do mouse como nome.
* Usuário percebe: Nada muda na tela. Um botão novo sem nome passa a ser barrado antes de chegar ao ar.
* Evidência: scripts/ci/a11y-button-name-ratchet.mjs:29; scripts/ci/a11y-button-name-ratchet.mjs:80; scripts/ci/a11y-button-name-ratchet.mjs:88; src/pages/incidents/IncidentDesktopTable.tsx:119,137; src/pages/ErrorMonitoringPage.tsx:159; src/pages/ResetPasswordPage.tsx:202; src/pages/ExternalDataPage.tsx:274. Contagem: 18 botões sem nome no código contra 0 na trava.
* Mudança: Em scripts/ci/a11y-button-name-ratchet.mjs: linha 80, procurar `<Button` e `<button`, com o fechamento correspondente; linha 88, tirar a condição de size="icon" e conferir todo botão cujo conteúdo visível seja vazio; linha 29, tirar title da lista de nomes aceitos, regra que vale também para as listas de opções e abas que a trava já confere. No cálculo do conteúdo, `{cond ? <X/> : <Y/>}` só com ícones conta como vazio; `{variavel}` e texto entre aspas contam como nome; texto só em `hidden sm:inline` conta como vazio. Acrescentar ao teste da trava um caso para cada regra: botão nativo, size="sm" só com ícone, ternário de ícones e só title. Os 2 testes atuais que aceitam só title (linhas 194 e 325 do teste da trava) passam a esperar falha. Manter scripts/ci/a11y-button-name-baseline.json em 0: o que a nova leitura achar é corrigido nesta PR. A PR fica aberta para o dono, porque mexe em trava de CI.
* Arquivos: scripts/ci/a11y-button-name-ratchet.mjs, scripts/ci/a11y-button-name-baseline.json, scripts/ci/*
* Aceite: `node scripts/ci/a11y-button-name-ratchet.mjs` termina com 0 problemas; apagar o aria-label de um botão só com ícone em src/pages/ExternalDataPage.tsx e rodar de novo faz o comando falhar citando arquivo e linha (hoje ele passa). O teste da trava em scripts/ci passa com os 4 casos novos.
* Impacto: M · Esforço: M · Risco: B
* Depende de: E006, E033, E136
* Status: [ ]

### E149 — Publicar a página de referência do design system

* Onda: 10 Blindagem
* Tipo: Padronização
* Problema: Nenhuma das 56 rotas mostra os componentes e as cores padrão. Quem cria uma tela nova copia de outra, e foi assim que o mesmo cartão de indicador acabou refeito 12 vezes.
* Usuário percebe: O administrador ganha um endereço interno, /design-system, com cores, textos, botões, campos, selos, cartões e avisos lado a lado, nos temas claro e escuro.
* Evidência: src/App.tsx:205; src/App.tsx:242; src/routes/route-config.ts:178-181; src/routes/pageImports.ts:12; docs/agentes/mapa-repo.md:1. Contagem: 0 rotas de referência entre 56. NÃO VERIFICADO VISUALMENTE
* Mudança: Criar src/pages/DesignSystemPage.tsx com PageHeader e 8 seções que usam os componentes reais, sem cópia: Cores (cada token com nome e amostra), Texto (12, 14, 16, 18, 24 e 30 px), Botões (variantes, tamanhos, carregando, desabilitado), Campos (FormField normal, com ajuda e com erro), Selos e situações de pedido (src/lib/orderStatus.ts), Cartões e MetricCard, Estados (carregando, vazio, erro com Tentar novamente) e Sombras, raios e camadas. Só conteúdo fixo, sem ler o banco. Registrar: carregamento sob demanda em src/App.tsx como na linha 77 e rota como na linha 205 (`requireMFA requiredRole="admin"`); em route-config.ts, item em ROTAS_FORA_DO_MENU com label 'Design system', section 'Sistema', parent '/settings' e menu: false; entrada em src/routes/pageImports.ts. Regravar inventario/estado/rotas.json com o gerador em scripts/inventario e citar a página em docs/agentes/mapa-repo.md.
* Arquivos: src/pages/DesignSystemPage.tsx (novo), src/App.tsx, src/routes/route-config.ts, src/routes/pageImports.ts, inventario/estado/rotas.json, docs/agentes/mapa-repo.md
* Aceite: `rg -c 'design-system' src/App.tsx src/routes/route-config.ts` devolve 1 ou mais em cada arquivo (hoje 0). Como administrador, /design-system a 1366 e a 375 px mostra as 8 seções sem rolagem para o lado; como operador, a mesma rota leva à tela de acesso negado. `npx vitest run src/routes` passa.
* Impacto: M · Esforço: M · Risco: B
* Depende de: E040, E058, E065
* Status: [ ]

### E150 — Bloquear estouro horizontal nas telas em 375 px

* Onda: 10 Blindagem
* Tipo: Padronização
* Problema: Os testes automáticos só medem estouro para o lado no login, em celulares de 390 e 412 px, e em 5 telas de tablet. Nenhuma das 45 telas internas de endereço fixo é medida em 375 px, a largura de celular mais apertada em uso.
* Usuário percebe: Nada muda na tela. Uma alteração que faça o conteúdo vazar para o lado no celular passa a ser barrada antes de ir ao ar.
* Evidência: e2e/mobile-shell.e2e.ts:36-39; e2e/tablet-shell.e2e.ts:26-40; e2e/tablet-shell.e2e.ts:85-88; e2e/helpers/viewports.ts:19; src/components/layout/AppLayout.tsx:319; src/components/layout/AppLayout.tsx:327. Contagem: 0 medições em 375 px e 0 telas internas medidas em celular, entre 45.
* Mudança: Criar e2e/estouro-375.e2e.ts com `test.use({ viewport: { width: 375, height: 812 } })`. Percorrer rotasAcessiveisPor('admin') de e2e/helpers/rotas-inventario.ts, sem as rotas com parâmetro, um teste por rota, abrindo com abrirFluxo (sessão de teste, sem gravar nada). 16 dessas rotas exigem segundo fator, e a sessão de teste atual cairia na tela de cadastro do código: acrescentar a abrirFluxo um quinto parâmetro opcional que põe aal 'aal2' no token e um fator verificado no usuário, desligado por padrão, e usá-lo aqui. Conferir em cada rota que o endereço continua o pedido e que a tela medida não é a de segundo fator. Em cada uma, medir scrollWidth menos clientWidth em document.documentElement e também em #main-content: o contêiner da linha 319 do AppLayout corta o que vaza e o main da 327 rola por dentro, então medir só o documento daria sempre 0. As duas diferenças têm de ser de no máximo 1 px; se falhar, a mensagem cita a rota e os 3 primeiros elementos cuja borda direita passa de 375 px, sem contar os que estão dentro de área com rolagem própria (overflow-x-auto). Preencher pelo menos /orders, /drivers, /ip-whitelist, /webhooks e /job-queue com 3 linhas de exemplo com textos longos, porque tela vazia não estoura. Se alguma rota ainda falhar, listá-la no próprio teste com o motivo, em vez de afrouxar o limite. O job E2E (Playwright) já roda todos os arquivos *.e2e.ts, então o workflow não muda.
* Arquivos: e2e/estouro-375.e2e.ts (novo), e2e/helpers/fluxo.ts
* Aceite: `npx playwright test e2e/estouro-375.e2e.ts --project=chromium` passa com um teste por rota, 45 ou mais, e /ip-whitelist mede a própria tela, não a de segundo fator; pôr `min-w-[500px]` no primeiro bloco de src/pages/IncidentsPage.tsx faz o teste de /incidents falhar citando a rota; `rg -n 'width: 375' e2e` devolve 1 linha ou mais (hoje 0).
* Impacto: M · Esforço: M · Risco: B
* Depende de: E022, E026, E027, E028, E029
* Status: [ ]

## Backlog além das 150

44 títulos. Achados reais, de impacto menor que o das 150.

* Usar caixa de frase em todos os rótulos (401 de 885 estão em Título Com Maiúsculas)
* Trocar os botões sem verbo por verbo e objeto ("CSV" → "Exportar CSV")
* Remover a segunda tabela de títulos das rotas
* Esconder o seletor de idioma até haver tradução
* Corrigir o símbolo de moeda do minigráfico
* Trocar emoji por ícone em títulos, filtros e avisos
* Remover os utilitários de texto que cresce com a tela
* Remover os tokens de cor sem uso
* Remover os blocos de alto contraste que não funcionam
* Remover as cinco variantes de botão sem uso
* Apagar o CSS sem uso
* Apagar os componentes de animação sem importador
* Trocar a animação de tudo por animação só de cor
* Decidir por escrito o uso de 6 px entre ícone e texto
* Padronizar a largura das janelas em três medidas
* Padronizar a altura máxima das janelas em 90% da tela
* Separar o assistente de rotas do botão de ações e ajustar a largura no celular
* Fazer o assistente de rotas fechar no Esc e devolver o foco
* Ligar ou remover o botão de centralizar da busca do mapa
* Unir a área de soltar arquivo das três janelas de importação
* Trocar os campos crus pelos componentes de campo
* Transformar o botão dentro de link em um só controle
* Centralizar o olho da senha dentro do botão
* Aumentar a alça do controle deslizante para 24 px
* Avaliar o botão de ações no computador, que só repete o menu
* Centralizar a janela do sino no celular
* Igualar os dois menus da conta
* Trocar o segundo botão de Acesso negado, que repete o primeiro
* Compactar o cartão de papéis do perfil
* Aceitar arrastar o arquivo na importação de pedidos
* Separar Estatísticas de Filtros no Mapa de Calor
* Ajustar o painel de preferências de alerta ao celular
* Fazer o nome do papel caber no cartão de contagem
* Mostrar mais IPs por tela no IP Whitelist
* Dar a cada papel a mesma cor em Papéis e Permissões
* Ligar Reset Senha à Central de Segurança na trilha
* Alinhar o botão Atualizar e o olho aos campos de token
* Esconder o botão Novo Pedido repetido no celular
* Mostrar mensagem no lugar de gráfico sem dados
* Avisar quando o teto de uso da mensageria estoura
* Unificar as sete escalas de gravidade de alerta
* Mostrar o número do pedido nos avisos do rastreio
* Apagar as classes de texto repetidas sem efeito
* Achatar menos os pontos do minigráfico

## Propostas além do refinamento

30 títulos. Mudam estrutura, fluxo ou navegação; dependem de decisão do dono.

* Juntar as duas gavetas de menu do celular em uma só, com conta e sair no rodapé
* Reunir as telas técnicas em uma área Sistema com abas
* Unir Preferências e Perfil em Minha conta
* Criar uma página inicial de Configurações
* Trocar a busca do celular por uma tela cheia
* Fundir os dois grupos de indicadores repetidos do painel
* Levar Pedidos e Fila de Aprovação para o topo do painel
* Unir Métricas e Métricas de Entrega em uma tela com abas
* Oferecer visão em tabela para Pedidos
* Oferecer visão em tabela para Motoristas
* Oferecer visão em tabela para Alertas
* Dividir o detalhe do pedido em abas
* Abrir o pedido ao clicar no cartão inteiro
* Cadastrar contato à mão
* Mostrar a fila de aprovações à esquerda e a decisão à direita
* Usar os totais do topo como filtro
* Trocar os cinco painéis do mapa por um painel único recolhível
* Usar endereço no lugar de latitude e longitude nas ferramentas de mapa
* Dividir Provedores de Mapa em abas
* Dividir Webhooks em abas
* Unir Analytics, Relatórios e Relatórios Avançados
* Mostrar os dados de produção antes dos da própria sessão em Performance
* Unir Papéis e Permissões
* Unir IP Whitelist e a lista do Rate Limiting
* Mostrar nome ou e-mail no lugar do código em Papéis
* Mover Rate Limiting para o menu Segurança
* Unir as duas telas de configuração da Lalamove
* Dar tela própria à troca de versão de contratos
* Fazer o cartão da entrega focar o motorista no mapa
* Oferecer filtro para as situações de pedido que hoje não têm
