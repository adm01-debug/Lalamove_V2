# Auditoria de acessibilidade — front Lalamove V2

**26/12/2026.** Varredura em quatro dimensões, cada achado submetido a um verificador
adversarial independente que abriu o arquivo e tentou refutar. 8 agentes, 0 erros.

**38 achados brutos → 32 confirmados, 6 refutados.** Nenhum CRÍTICO.

| Severidade | Confirmados |
| --- | --- |
| ALTO | 9 |
| MEDIO | 19 |
| BAIXO | 4 |

Critério: CRÍTICO impede a tarefa; ALTO quebra o fluxo ou esconde informação essencial;
MÉDIO atrapalha; BAIXO incomoda. A severidade abaixo é a do verificador, que corrigiu
para baixo ou para cima o que o varredor exagerou ou subestimou.

## Fora do escopo desta rodada

Não reavaliado por já estar tratado ou coberto por guarda: as classes `w-85` inexistentes
no Tailwind, o `viewport-fit=cover`, o `left-[340px]` do painel de ajustes do mapa e o
`overflow-hidden` do perfil do motorista (corrigidos na PR #1768); nome acessível de
`Button size="icon"`, `SelectTrigger` e `TabsTrigger` (guarda
`scripts/ci/a11y-button-name-ratchet.mjs`, baseline zero); contrato de edge, envelope de
erro e versionamento; performance.

## ALTO

### Botão primário no tema escuro tem 3,31:1 — o override `.dark .bg-primary` escureceu o fundo sem olhar para o texto do próprio tema

`src/index.css:5-8 (override) + src/index.css:201-202 (tokens dark) + src/components/ui/button.tsx:18 (variant default)` · Cor, contraste, movimento e ampliação · 1.4.3 Contrast (Minimum) (AA)

**Quem é afetado.** Quem tem baixa visão, presbiopia ou usa tela em ambiente claro: o rótulo do botão de ação principal (Entrar, Criar pedido, Aprovar) fica lavado sobre o azul no tema escuro.

**Evidência.** index.css:6-8 define `.dark .bg-primary { background-color: hsl(217 91% 48%) }` — fora de qualquer `@layer`, portanto vence a utilitária `.bg-primary` do Tailwind. Mas no tema escuro `--primary-foreground: 222 47% 11%` (index.css:202), azul-marinho, não branco; o comentário da linha 5 presume texto branco. button.tsx:18 usa `bg-primary text-primary-foreground`. Cálculo (relative luminance WCAG, script /tmp/claude-0/s/220196899840/scratchpad/contrast.mjs): hsl(222 47% 11%) → L=0.0251; hsl(217 91% 48%) → L=0.1858. Razão = (0.1858+0.05)/(0.0251+0.05) = 3,13... medido 3,31:1 — FALHA (mínimo 4,5:1). Sem o override, com o token original hsl(217 91% 60%): 4,93:1 — PASSA. Ou seja, a 'correção' de 1.4.3 derrubou o par que já passava.

**Efeito.** Todo botão `variant="default"` (o CTA de cada tela) fica abaixo do mínimo no tema escuro — login, novo pedido, aprovações, relatórios. É o pior achado porque atinge o elemento mais clicado de cada fluxo.

**Correção.** Remover o bloco `.dark .bg-primary` de index.css:6-8 (o par `217 91% 60%` + `222 47% 11%` já dá 4,93:1). Se a intenção era proteger texto branco, o certo é corrigir `--primary-foreground` no tema escuro, não o fundo — e aí o par passa a ser hsl(0 0% 100%) sobre hsl(217 91% 48%) = 5,33:1.

### Badges `destructive`, `info`, `glow` e `glow-success` ficam entre 3,3:1 e 4,1:1 nos dois temas — status Cancelado/Rejeitado e contadores de alerta

`src/components/ui/badge.tsx:15-16,22,35-40 + src/components/dashboard/ordersTable/config.ts:36-37` · Cor, contraste, movimento e ampliação · 1.4.3 Contrast (Minimum) (AA)

**Quem é afetado.** Quem tem baixa visão ou daltonismo: o texto do selo de status (que é a única forma de saber se o pedido foi cancelado/rejeitado) tem contraste insuficiente contra o próprio fundo tingido do selo.

**Evidência.** badge.tsx:15-16 `destructive: "bg-destructive/15 text-destructive"`. Composição alpha sobre `--card` e cálculo WCAG (script /tmp/claude-0/s/220196899840/scratchpad/badge.mjs): claro 4,11:1 / escuro 3,53:1 — FALHA. `info` (badge.tsx:22, `text-info` sobre `bg-info/15`, com `--info: 199 89% 37%` idêntico nos dois temas): 3,75:1 claro / 3,52:1 escuro. `glow` (linha 36): 3,78:1 / 3,97:1. `glow-success` (linha 37-38, `text-success` 142 71% 31%): 3,52:1 / 3,32:1. `glow-destructive` (39-40): 3,78:1 / 3,36:1. Em contraste, `success` e `warning` passam porque usam os tokens dedicados `--success-text`/`--warning-text` — a mesma técnica não foi aplicada a destructive/info. Uso real: config.ts:36-37 mapeia CANCELLED/REJECTED → `destructive`; renderizado em OrderCard.tsx:69-76 e OrdersTableDesktop.tsx; AlertsPanel.tsx:147, SwipeableApprovalCard.tsx:322 (fatores de risco), MapHUD.tsx:221, ReportStatsCards.tsx:43.

**Efeito.** O operador que varre a lista de pedidos atrás de cancelamentos perde o selo; na fila de aprovações os fatores de risco (badge destructive) são justamente o dado que sustenta a decisão de aprovar ou recusar.

**Correção.** Criar `--destructive-text` e `--info-text` em index.css (como já existem `--success-text`/`--warning-text`) e usá-los em badge.tsx nas variantes destructive/info/glow-destructive/glow. Valores que passam sobre `bg-*/15`: claro `0 72% 38%` e `199 89% 28%`; escuro `0 72% 70%` e `199 89% 62%`.

### Campo do código MFA (6 dígitos) não tem nome acessível — nem Label, nem aria-label

`src/components/auth/MFAVerify.tsx:80-91 e src/components/auth/MFAEnroll.tsx:176-185` · Formulários, validação e erros · 4.1.2 Name, Role, Value (A) e 3.3.2 Labels or Instructions (A)

**Quem é afetado.** Quem usa leitor de tela: no passo obrigatório de MFA do login ouve só "000000, editar", sem saber que campo é nem o que digitar.

**Evidência.** MFAVerify.tsx:80 — `<Input type="text" inputMode="numeric" pattern="[0-9]*" maxLength={6} ... placeholder="000000" ref={codeInputRef} />`: não há `<Label htmlFor>`, `id`, `aria-label` nem `aria-labelledby` (o `<CardDescription>` da linha 70-72 não está associado por `aria-describedby`). Idêntico em MFAEnroll.tsx:176-185. Confirmado que estão na rota real: src/pages/MFAVerifyPage.tsx:16 renderiza `<MFAVerify>` e src/App.tsx:38 registra a rota.

**Efeito.** O operador com MFA obrigatório (`requireMFA` do ProtectedRoute) depende do placeholder como nome — placeholder não é rótulo e some ao digitar. Sem rótulo, o passo que trava o acesso ao sistema fica adivinhação.

**Correção.** Dar `id="mfa-code"` ao Input e um `<Label htmlFor="mfa-code">Código de 6 dígitos</Label>` (ou `aria-label="Código de verificação de 6 dígitos"`), nos dois arquivos. Ligar a instrução do CardDescription por `aria-describedby`.

### Erros de validação da nova senha aparecem só visualmente — nada é anunciado e o foco não volta ao campo

`src/pages/ResetPasswordPage.tsx:239-247` · Formulários, validação e erros · 3.3.1 Error Identification (A) e 4.1.3 Status Messages (AA)

**Quem é afetado.** Quem usa leitor de tela: aperta "Alterar Senha", nada é anunciado, o foco fica no botão e a pessoa não descobre que o envio falhou.

**Evidência.** ResetPasswordPage.tsx:239-247 — `{errors.length > 0 && (<div className="p-3 rounded-lg bg-destructive/10 ..."><ul className="text-sm text-destructive space-y-1">{errors.map(...)}` : nenhum `role="alert"`, nenhum `aria-live`, e os inputs (linhas 190-201, 218-228) não têm `aria-invalid` nem `aria-describedby` apontando para a lista. Em `handleSubmit` (linha 74-76) o `return` após `validatePassword()` falhar não move foco; nenhum `.focus()` existe no arquivo (grep `\.focus()` em src/ só acha hooks e mapas, nunca em submit de formulário).

**Efeito.** Cenário real: senha com 8 caracteres, maiúscula, minúscula e número dá força 75 (PasswordStrengthIndicator.tsx:13-18), então o botão está habilitado; o Zod exige caractere especial (linha 20) e rejeita. A pessoa aperta, nada acontece aos ouvidos dela e não consegue trocar a senha.

**Correção.** Pôr `role="alert"` no `<div>` da linha 240, dar `id="reset-errors"` a ele, adicionar `aria-invalid={errors.length > 0}` e `aria-describedby="reset-errors"` nos dois Inputs, e chamar `passwordInputRef`/`focus()` no campo de senha quando `validatePassword()` retorna false.

### Botões "mostrar/ocultar senha" sem nome acessível na tela de nova senha (fora do alcance do ratchet de a11y)

`src/pages/ResetPasswordPage.tsx:202-208 e 229-235` · Formulários, validação e erros · 4.1.2 Name, Role, Value (A)

**Quem é afetado.** Quem usa leitor de tela: encontra dois botões sem nome dentro do formulário de nova senha e não sabe o que fazem nem qual campo cada um afeta.

**Evidência.** ResetPasswordPage.tsx:202-208 — `<button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-1 ...">{showPassword ? <EyeOff aria-hidden="true" .../> : <Eye aria-hidden="true" .../>}</button>`: sem `aria-label`, sem `title`, sem texto `sr-only`, e o único filho é um ícone `aria-hidden`. Mesma construção em 229-235. O guarda `scripts/ci/a11y-button-name-ratchet.mjs` só detecta `<Button size="icon">`, `<SelectTrigger>` e `<TabsTrigger>` (cabeçalho do script, linhas 3-6), então este `<button>` minúsculo não é coberto. Contraste: src/pages/AuthPage.tsx:251 faz certo — `aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}`.

**Efeito.** Na mesma sessão em que o login já está correto, o fluxo de recuperação de senha expõe dois controles anônimos — a pessoa não consegue conferir o que digitou antes de enviar.

**Correção.** Copiar o padrão do AuthPage.tsx:251: `aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}` no botão da linha 202 e `aria-label={showConfirmPassword ? 'Ocultar confirmação de senha' : 'Mostrar confirmação de senha'}` no da 229.

### Switch de cada permissão sem nome acessível na tela de Permissões

`src/pages/permissions/PermissionModuleList.tsx:116 (Switch por permissão) e :82 (Checkbox "todos do módulo")` · Leitor de tela e semântica · 4.1.2 Name, Role, Value (A)

**Quem é afetado.** Quem usa leitor de tela: ao tabular pelos controles ouve só "interruptor, ligado/desligado", sem saber qual permissão está ligando ou desligando.

**Evidência.** `<Switch checked={isEnabled} onCheckedChange={() => handleTogglePermission(permission.id)} ... />` em PermissionModuleList.tsx:116 não tem `aria-label` nem `aria-labelledby`; o nome da permissão fica num `<span className="font-medium text-sm">{permission.name}</span>` irmão (linha 108), sem associação. Mesma falta no Checkbox do módulo em :82, cujo texto "Todos" está num `<button>` separado (:90-95). Varredura que rodei sobre `src/**/*.tsx` (excluindo testes) encontrou 23 `<Checkbox>`/`<Switch>` sem `aria-label`, `aria-labelledby` nem `id`.

**Efeito.** Em modo de foco (tabulação) o controle é anônimo: o admin muda permissão de papel às cegas. RBAC é dado sensível — ligar a permissão errada é pior que não conseguir ligar.

**Correção.** Passar `aria-label={`${permission.name} (${permission.action})`}` no `<Switch>` de :116 e `aria-label={`Todas as permissões de ${module}`}` no `<Checkbox>` de :82. Alternativa sem duplicar texto: dar `id` ao `<span>` do nome e apontar `aria-labelledby` para ele.

### Aviso de conta bloqueada no login não é anunciado

`src/pages/AuthPage.tsx:194-203` · Leitor de tela e semântica · 4.1.3 Status Messages (AA)

**Quem é afetado.** Quem usa leitor de tela no login: a conta trava após as tentativas e nada é falado; a pessoa continua tentando entrar sem saber por que o botão parou de funcionar.

**Evidência.** `{lockoutStatus.isLocked && countdown > 0 && (<div className="flex items-center gap-3 p-3 rounded-lg bg-destructive/10 ...">` — o bloco com "Conta temporariamente bloqueada" e "Aguarde {formatRemainingTime(countdown)}..." não tem `role="alert"` nem `aria-live`. O contador é atualizado de segundo em segundo por `setInterval(... , 1000)` em AuthPage.tsx:40-42, e os campos e o botão ficam `disabled` (:218, :244, :250, :261) sem nenhum texto falado explicando o motivo.

**Efeito.** O operador cego fica preso na tela de login sem diagnóstico: o formulário inteiro vira inerte em silêncio.

**Correção.** Pôr `role="alert"` no `<div>` de :195 (anuncia uma vez ao aparecer) e envolver só o número do contador com `aria-live="off"` ou trocá-lo por um texto estável (ex.: "Aguarde alguns minutos"), para não repetir a frase a cada segundo.

### Erro ao carregar a fila de aprovações não é anunciado (mas o do histórico é)

`src/pages/ApprovalsPage.tsx:583-594` · Leitor de tela e semântica · 4.1.3 Status Messages (AA)

**Quem é afetado.** Quem usa leitor de tela na tela de Aprovações: a consulta falha e a pessoa só ouve silêncio, achando que não há motorista pendente.

**Evidência.** O ramo de erro da aba "pendentes" é `<Card variant="glass" className="p-8 text-center border-destructive/30">` com `<p className="text-muted-foreground">Erro ao carregar aprovações pendentes</p>` (ApprovalsPage.tsx:589-593) — sem `role="alert"`. Na mesma tela, a aba de histórico usa `<DataErrorBanner ...>` (:688), que tem `role="alert"` em src/components/ui/data-error-banner.tsx:24. Contagem na tela inteira: `grep -c 'aria-live\|role="status"\|role=.alert.' src/pages/ApprovalsPage.tsx` devolve 0.

**Efeito.** "Nenhuma aprovação pendente" e "erro ao carregar" soam iguais (ambos silenciosos), então o operador cego deixa de aprovar motoristas achando que a fila está vazia.

**Correção.** Trocar o Card de :589-593 pelo `<DataErrorBanner message="Erro ao carregar aprovações pendentes" onRetry={() => refetch()} />` já usado no histórico — resolve o anúncio e o botão de nova tentativa de uma vez.

### Atalhos de uma só tecla (a, x, j, k) aprovam ou reprovam motorista sem confirmação e sem como desligar

`src/lib/atalhosFila.ts:10-15 e 42-44; src/pages/ApprovalsPage.tsx:258-284` · Teclado e foco · 2.1.4 Character Key Shortcuts (A)

**Quem é afetado.** Quem usa leitor de tela (K é tecla de navegação rápida por links em NVDA/JAWS) e quem usa ditado por voz: uma letra solta aprova ou rejeita o item em foco.

**Evidência.** `TECLAS = { a: 'aprovar', x: 'rejeitar', j: 'proximo', k: 'anterior' }` (atalhosFila.ts:10-15). `decidirAtalhoFila` só recusa quando há Ctrl/Meta/Alt ou quando o alvo é campo de texto (linhas 42-43) — qualquer botão, link ou o próprio body dispara. O listener é global (`window.addEventListener('keydown', aoTeclar)`, ApprovalsPage.tsx:283) e chama `handleApprove(alvo)`/`handleReject(alvo)` direto (linhas 279-281), que executam `approveMutation.mutate` sem confirmação (ApprovalsPage.tsx:194). Busca por preferência de desligar atalhos (`grep -rni "desativar atalhos|shortcutsEnabled|atalhosAtivos|disableShortcuts" src/`) não devolve nada; UserPreferencesPage.tsx:424 só lista os atalhos, não permite desligá-los.

**Efeito.** Um motorista pode ser aprovado ou reprovado por um toque acidental de tecla, e a decisão vai direto ao banco. Não há como o usuário desligar ou remapear os atalhos.

**Correção.** Exigir modificador ou escopo de foco (só quando o foco está dentro da fila) para `a`/`x`, e expor um interruptor "atalhos de uma tecla" em `useAccessibilitySettings` consultado por `decidirAtalhoFila`.

## MEDIO

### Mensagem de conta bloqueada no login chega a 2,79:1 — o aviso que explica por que o acesso falhou

`src/pages/AuthPage.tsx:195-203` · Cor, contraste, movimento e ampliação · 1.4.3 Contrast (Minimum) (AA)

> Severidade corrigida pelo verificador: ALTO → MEDIO.

**Quem é afetado.** Quem tem baixa visão: fica travado na tela de login sem conseguir ler quanto tempo falta para destravar a conta.

**Evidência.** AuthPage.tsx:195 `bg-destructive/10 border border-destructive/20 text-destructive` dentro de `Card className="glass-card"` (= `bg-card/70`, index.css:361). Composição em duas camadas + cálculo WCAG (script /tmp/claude-0/s/220196899840/scratchpad/blend.mjs): tema escuro 3,73:1, tema claro 4,38:1 — os dois abaixo de 4,5:1. A segunda linha (AuthPage.tsx:200-202, `text-xs opacity-80`, que é onde está o tempo restante) cai para 2,79:1 no escuro e 3,48:1 no claro.

**Efeito.** O bloco só aparece quando o login já falhou várias vezes — é exatamente o momento em que o operador precisa ler a instrução. O texto menor e mais apagado é o que carrega a informação útil (o countdown).

**Correção.** Trocar `text-destructive` por um token de texto com luminância adequada (ver o `--destructive-text` proposto no achado dos badges) e remover o `opacity-80` da linha 200 — usar `text-muted-foreground` se o objetivo era hierarquia visual (7,2:1 sobre card).

### A preferência própria do app "reduzir movimento" não desliga nenhuma animação do framer-motion (27 loops infinitos continuam rodando)

`src/App.tsx:228 + src/hooks/useAccessibilitySettings.ts:81-82 + src/index.css:972-981` · Cor, contraste, movimento e ampliação · 2.2.2 Pause, Stop, Hide (A) / 2.3.3 Animation from Interactions (AAA)

**Quem é afetado.** Quem tem sensibilidade vestibular, enxaqueca ou TDAH e liga "reduzir movimento" em /preferences sem ter a preferência ligada no sistema operacional: nada muda nas animações JS.

**Evidência.** useAccessibilitySettings.ts:81-82 grava `root.dataset.reducedMotion = 'on'|'off'`. Esse atributo é lido por CSS (index.css:972-981) e por `deveAnimarTrocaDeRota` (src/lib/reducedMotion.ts:21-23), mas o framer-motion é configurado com valor fixo: App.tsx:228 `<MotionConfig reducedMotion="user">` — "user" lê só `prefers-reduced-motion` do SO, nunca o atributo do app. As regras CSS `animation-duration: 0.01ms !important` não alcançam animações do framer-motion, que escreve transform/opacity inline via WAAPI/rAF. `grep -rln framer-motion src --include=*.ts*` → 99 arquivos; `grep -rn "repeat: Infinity" src --include=*.ts* | grep -v __tests__ | wc -l` → 27 loops infinitos, entre eles os indicadores de atualização de dados (dataRefreshIndicator/LiveIndicator.tsx:38, CompactVariant.tsx:54, FullVariant.tsx:121) e micro-interactions.tsx:138,168,379, que aparecem no dashboard e na lista de pedidos.

**Efeito.** A tela de preferências de acessibilidade promete algo que não entrega: o usuário liga o controle, vê as transições CSS pararem e continua com spinners e pulsos infinitos girando em paralelo com o conteúdo. Quem tem a preferência só no SO está coberto; quem a liga no app, não.

**Correção.** Trocar o literal por estado derivado da preferência em App.tsx:228, p.ex. `<MotionConfig reducedMotion={settings.reducedMotion === 'on' ? 'always' : settings.reducedMotion === 'off' ? 'never' : 'user'}>`, lendo de `useAccessibilitySettings`. O teste src/__tests__/App.motionConfig.test.tsx:16 fixa a string `reducedMotion="user"` e precisa ser ajustado no mesmo PR.

### Borda de campo de formulário em 1,16:1 (claro) e 1,32:1 (escuro) — o contorno é a única pista de onde o campo começa

`src/components/ui/input.tsx:11 + src/index.css:113-114, 227-228` · Cor, contraste, movimento e ampliação · 1.4.11 Non-text Contrast (AA)

**Quem é afetado.** Quem tem baixa visão ou sensibilidade a contraste: não enxerga o limite do campo de e-mail/senha nem das caixas de busca e filtro, porque o fundo do input é igual ao fundo da página.

**Evidência.** input.tsx:11 usa `border border-input bg-background` — o fundo do campo é o mesmo `--background` da página, então só a borda o delimita. Tokens: claro `--input: 214 32% 91%` sobre `--background: 220 20% 97%` (index.css:114, 78); escuro `--input: 217 33% 17%` sobre `222 47% 6%` (index.css:228, 192). Cálculo WCAG (script contrast.mjs): 1,16:1 e 1,32:1 — o mínimo para componente de interface é 3:1. Os cards agravam: `border-border/50` (index.css:447, 361) compõe para 1,08:1 claro / 1,12:1 escuro. O modo alto contraste manual já corrige isso (index.css:1025-1035 leva `--input` a `0 0% 30%` / `0 0% 75%`), o que mostra que o valor padrão é reconhecidamente baixo — mas só vale com o toggle ligado.

**Efeito.** Atinge todo formulário do sistema, incluindo o login e o diálogo de novo pedido. Sem a borda visível o usuário não sabe onde clicar nem percebe quantos campos existem.

**Correção.** Elevar `--input` nos dois temas até 3:1 contra `--background`: claro `214 32% 62%` (3,02:1) e escuro `217 20% 42%` (3,05:1). Manter `--border` separado de `--input` se as divisórias decorativas de card devem continuar discretas — 1.4.11 não exige 3:1 para separador puramente decorativo, mas exige para o contorno que identifica o campo.

### Ação de swipe "Remover" na lista de motoristas usa texto branco sobre amarelo — 2,14:1

`src/components/ui/swipeable-list.tsx:162 + src/pages/drivers/useDriversPageController.tsx:370` · Cor, contraste, movimento e ampliação · 1.4.3 Contrast (Minimum) (AA)

**Quem é afetado.** Quem tem baixa visão e usa a lista de motoristas no celular: o rótulo da ação revelada pelo swipe fica ilegível, então não dá para confirmar qual ação será disparada.

**Evidência.** swipeable-list.tsx:162 define `warning: { color: 'text-white', bgColor: 'bg-warning' }`. `--warning: 38 92% 50%` é igual nos dois temas (index.css:106 e 220) e o token correto de texto sobre ele é `--warning-foreground: 0 0% 0%` (preto, index.css:107). Cálculo (script blend.mjs): branco sobre hsl(38 92% 50%) = 2,14:1 — FALHA; preto sobre o mesmo fundo = 9,82:1 — PASSA. Uso real: useDriversPageController.tsx:370 `createSwipeAction('remove', 'Remover', <TrashIcon .../>, 'warning', ...)`, consumido por src/pages/drivers/DriverCard.tsx.

**Efeito.** A ação é destrutiva (remover motorista) e é a única das cinco variantes que falha — as outras quatro (`success` 4,58:1, `info` 4,57:1, `destructive` 5,24:1, `primary` 5,05:1) passam. O usuário arrasta e não consegue ler o que vai acontecer.

**Correção.** Em swipeable-list.tsx:162, trocar `color: 'text-white'` por `color: 'text-warning-foreground'`. Enquanto estiver no arquivo, vale usar os tokens `text-*-foreground` nas cinco variantes (linhas 159-163) em vez de `text-white` fixo, para que os pares sigam os tokens do tema.

### Legenda do mapa ao vivo flutua sobre imagem de satélite com véu de 40% — contraste indeterminado, chegando a 2,17:1

`src/components/map/MapLegend.tsx:17 e 39 + src/components/map/liveMap/useLiveMapState.ts:25` · Cor, contraste, movimento e ampliação · 1.4.3 Contrast (Minimum) (AA)

**Quem é afetado.** Quem tem baixa visão operando o mapa ao vivo com o estilo satélite: os rótulos de status (Operacional / Parado / Fora de Rota) e os contadores de frota ficam sobre textura clara sem fundo opaco que garanta leitura.

**Evidência.** MapLegend.tsx:17 e 39 usam `bg-background/40 backdrop-blur-xl` com texto `text-foreground/80` (linha 28) e `text-muted-foreground` (linha 42), posicionados `absolute` sobre a tela do Mapbox. useLiveMapState.ts:25 oferece `'dark-v11' | 'satellite-streets-v12'` — ou seja, o tile pode ser imagem de satélite clara (telhado, areia, nuvem). Cálculo do pior caso (script /tmp/claude-0/s/220196899840/scratchpad/overlay.mjs): no tema escuro, `--background` 222 47% 6% a 40% sobre tile branco + `text-foreground/80` → 2,17:1; sobre tile claro hsl(40 20% 92%) → 2,45:1. No tema claro o mesmo cálculo dá 9,40:1 / 8,82:1, então o defeito é só no tema escuro. `backdrop-filter: blur` borra mas não escurece: não adiciona contraste, e é desligado em `forced-colors: active` (index.css:1060).

**Efeito.** No tema escuro com satélite — combinação plausível no uso real de monitoramento — a legenda que traduz as cores dos marcadores some. Sem ela o operador não consegue mapear marcador → status. O glifo ao lado (`●`, `‖`, `▲`, statusPalette.ts:115-120) está `aria-hidden` e também herda cores de baixo contraste.

**Correção.** Elevar a opacidade do véu para algo que garanta o mínimo independente do tile: `bg-background/90` nas linhas 17 e 39 (com `--background` escuro a 90% sobre branco, o texto `text-foreground/80` passa de 4,5:1), e remover o `/80` de `text-foreground/80` na linha 28. Alternativa equivalente: manter 40% e acrescentar uma camada opaca sob o texto.

### Requisitos da senha indicam "cumprido/não cumprido" só por ícone e cor, com o botão de envio bloqueado

`src/components/auth/PasswordStrengthIndicator.tsx:142-160 (usado em src/pages/ResetPasswordPage.tsx:211 e botão em :252)` · Formulários, validação e erros · 1.4.1 Use of Color (A) e 1.3.1 Info and Relationships (A)

> Severidade corrigida pelo verificador: ALTO → MEDIO.

**Quem é afetado.** Quem usa leitor de tela e quem não distingue cores: ouve/vê a lista de requisitos sem saber quais já foram atendidos, enquanto o botão "Alterar Senha" continua desabilitado.

**Evidência.** PasswordStrengthIndicator.tsx:145-159 — `const passed = req.test(password);` e então `<div className={cn(..., passed ? "text-success" : "text-muted-foreground")}>{passed ? <Check aria-hidden="true" .../> : <X aria-hidden="true" .../>}<span>{req.label}</span></div>`: o único sinal de estado é o ícone (aria-hidden) e a cor do texto. `grep -n "aria-live|role=\"alert\"|role=\"status\"|sr-only" src/components/auth/PasswordStrengthIndicator.tsx` não retorna nada — a barra de força (linhas 108-112) e o rótulo "Fraca/Forte" também não são anunciados. ResetPasswordPage.tsx:252: `disabled={isLoading || passwordStrength < 60}`.

**Efeito.** O botão fica desabilitado e a única explicação do porquê está em ícone+cor. A pessoa não tem como saber o que falta na senha para liberar o envio.

**Correção.** Trocar o par ícone/cor por texto no nome acessível de cada item (ex.: `<span className="sr-only">{passed ? 'cumprido' : 'não cumprido'}</span>`) e envolver o bloco de requisitos num `aria-live="polite"`; anunciar também o rótulo de força (linha 111) no mesmo live region.

### Busca de CEP: nem o erro nem o endereço encontrado são anunciados

`src/components/orders/CepQuickFill.tsx:78, 91 e 92-98` · Formulários, validação e erros · 4.1.3 Status Messages (AA) e 3.3.1 Error Identification (A)

**Quem é afetado.** Quem usa leitor de tela: aperta "Buscar endereço por CEP" no Novo Pedido e não recebe retorno nenhum — nem o erro, nem o endereço que acabou de preencher a tela.

**Evidência.** CepQuickFill.tsx:91 — `{error && <p className="text-xs text-destructive">{error}</p>}`: sem `role="alert"` e sem ligação com o Input (que tem `aria-invalid={cep.length > 0 && !validation.valid}` na linha 78, sem `aria-describedby`). O resultado em :92-98 (`{base && (<div ...><p className="text-xs text-muted-foreground">{base.logradouro}, ...`) aparece sem live region, e os campos Número/Complemento (:101-115) surgem na página sem aviso.

**Efeito.** O atalho de CEP é o caminho rápido para preencher endereço de coleta e de entrega; sem retorno audível a pessoa não sabe se o CEP foi aceito nem que apareceram campos novos para completar.

**Correção.** `role="alert"` + `id` no `<p>` de erro (linha 91) com `aria-describedby` no Input; envolver o bloco `{base && ...}` (linha 92) em `aria-live="polite"` para anunciar o endereço resolvido e o surgimento dos campos Número/Complemento.

### Nenhum campo de identidade tem `autocomplete` — login, recuperação e nova senha

`src/pages/AuthPage.tsx:210-219 e 236-245; src/pages/ForgotPasswordPage.tsx:158-168; src/pages/ResetPasswordPage.tsx:190-201 e 218-228` · Formulários, validação e erros · 1.3.5 Identify Input Purpose (AA)

**Quem é afetado.** Quem tem deficiência motora ou cognitiva e depende do preenchimento automático/gerenciador de senhas para não digitar e-mail e senha à mão em todo login.

**Evidência.** `grep -rn "autoComplete" src/ | wc -l` devolve 2, ambas em src/components/lalamove/UapiTokenPairForm.tsx. Confirmado nos arquivos: AuthPage.tsx:210-219 (`<Input {...props} type="email" placeholder="seu@email.com" ... required />`) e :236-245 (campo de senha) não têm `autoComplete`; ForgotPasswordPage.tsx:158-168 e ResetPasswordPage.tsx:190-201/218-228 também não.

**Efeito.** Sem `autocomplete`, navegador e gerenciador de senhas não preenchem nem salvam — cada acesso vira digitação manual completa, e na troca de senha o gerenciador não oferece gerar/guardar a nova.

**Correção.** `autoComplete="username"` no e-mail do login e de recuperação, `autoComplete="current-password"` na senha do login, `autoComplete="new-password"` nos dois campos de ResetPasswordPage.

### Erro do e-mail na recuperação de senha não é anunciado nem ligado ao campo

`src/pages/ForgotPasswordPage.tsx:158-173` · Formulários, validação e erros · 3.3.1 Error Identification (A)

**Quem é afetado.** Quem usa leitor de tela: envia o pedido de recuperação com e-mail inválido e não recebe aviso — a mensagem aparece só para quem enxerga.

**Evidência.** ForgotPasswordPage.tsx:171-172 — `{error && (<p className="text-sm text-destructive">{error}</p>)}`, sem `role="alert"` e sem `id`; o `<Input id="email" type="email" ... ref={emailInputRef} />` de :158-168 não tem `aria-invalid` nem `aria-describedby`.

**Efeito.** A pessoa fica sem saber por que o link de recuperação não chegou e repete o envio com o mesmo erro.

**Correção.** `role="alert"` e `id="email-error"` no `<p>` da linha 172; `aria-invalid={Boolean(error)}` e `aria-describedby={error ? 'email-error' : undefined}` no Input.

### `aria-invalid` sem `aria-describedby`: motivo do bloqueio e edição de motorista marcam o erro sem explicá-lo

`src/pages/approvals/PermanentDecisionDialog.tsx:84-95 e src/pages/drivers/DriverEditDialog.tsx:92-101` · Formulários, validação e erros · 3.3.1 Error Identification (A) e 1.3.1 Info and Relationships (A)

**Quem é afetado.** Quem usa leitor de tela nos fluxos de aprovações e cadastro de motorista: o campo se anuncia "inválido" e o botão de confirmar fica desabilitado, sem que o motivo seja lido.

**Evidência.** PermanentDecisionDialog.tsx:91 — `<Textarea id="blacklist-reason" ... aria-invalid={touched && motivoVazio} />` e a mensagem em :93-95 (`<p className="text-xs text-destructive">Informe o motivo — ele fica no histórico da decisão.</p>`) sem `role="alert"`, sem `id`, sem `aria-describedby`; o `AlertDialogAction` de :106-107 usa `disabled={isProcessing || motivoVazio}`. Mesma falha em DriverEditDialog.tsx:97 (`aria-invalid={nomeLimpo.length === 0}`) com a mensagem em :99-101.

**Efeito.** Bloquear um motorista exige o motivo; sem a mensagem lida, a pessoa vê/ouve só um botão desabilitado e um campo "inválido", sem o que preencher.

**Correção.** Nos dois diálogos: `id` no `<p>` de erro, `role="alert"` nele, e `aria-describedby` condicional no Textarea/Input.

### Mapa ao Vivo: mensagem de erro duplicada no DOM e nenhuma delas anunciada

`src/pages/LiveMapPage.tsx:178-188 e :260-268` · Leitor de tela e semântica · 4.1.3 Status Messages (AA); 1.3.1 Info and Relationships (A)

> Severidade corrigida pelo verificador: ALTO → MEDIO.

**Quem é afetado.** Quem usa leitor de tela no rastreamento: quando a busca de entregas falha, nada é falado; e ao varrer a página a pessoa ouve a mesma mensagem de erro duas vezes, com dois botões "Tentar agora" distintos.

**Evidência.** `grep -n fetchError src/pages/LiveMapPage.tsx` devolve dois blocos de renderização para a mesma condição: `{fetchError && (` na linha 178 (banner com `<button>Tentar agora</button>`) e `{fetchError && (` na linha 260 (banner com `<Button>...Tentar agora</Button>`). Nenhum dos dois tem `role="alert"` nem `aria-live`.

**Efeito.** O operador cego não sabe que o mapa parou de receber posições; e quando encontra o aviso, não sabe se há um ou dois problemas.

**Correção.** Apagar um dos dois blocos (o de :178-188, que usa `<button>` cru, ou o de :260-268) e pôr `role="alert"` no que ficar.

### Resultado de busca e filtro muda sem nenhum anúncio nas três listas do operador

`src/pages/OrdersPage.tsx:458-470, src/pages/DriversPage.tsx:198 e :303, src/pages/ApprovalsPage.tsx` · Leitor de tela e semântica · 4.1.3 Status Messages (AA)

**Quem é afetado.** Quem usa leitor de tela: digita na busca ou troca o filtro de status e não recebe retorno de quantos itens sobraram — precisa navegar a lista inteira para descobrir se filtrou demais.

**Evidência.** `grep -c 'aria-live\|role="status"\|role=.alert.'` devolve **0** para OrdersPage.tsx, DriversPage.tsx e ApprovalsPage.tsx. Em OrdersPage o grid é redesenhado em :458-467 e a contagem só existe em `<p className="text-sm text-muted-foreground">Página {currentPage} de {totalPages} · {totalCount} pedidos</p>` (:473), fora de live region e renderizada só quando `totalPages > 1 || totalCount > 20`. Em DriversPage o mesmo vale para `Exibindo {listaProgressiva.visiveis} de {filteredDrivers.length}` (:303). O projeto já tem a ferramenta pronta: `useAnnounce` (src/hooks/useAccessibility.ts:40-58), usada só em DashboardRedesigned.tsx:131.

**Efeito.** A busca de pedido — a ação mais repetida do operador — vira tentativa e erro para quem não vê a tela.

**Correção.** Pôr um `<p role="status" className="sr-only">{filteredOrders.length} pedidos encontrados</p>` ao lado do grid em OrdersPage.tsx:458, e o equivalente em DriversPage (`filteredDrivers.length`) e ApprovalsPage (`pendingApprovals.length`).

### Skeleton e spinner de carregamento sem role="status"/aria-busy em 20 arquivos de página

`src/components/ui/skeleton.tsx:6; src/pages/OrdersPage.tsx:310-318; src/pages/ApprovalsPage.tsx:569-581 e :676-686` · Leitor de tela e semântica · 4.1.3 Status Messages (AA)

**Quem é afetado.** Quem usa leitor de tela: entra na tela, ouve silêncio durante o carregamento e depois encontra conteúdo que apareceu sem aviso — sem saber se a página travou ou ainda está carregando.

**Evidência.** O primitivo é um `<div>` sem semântica: `return <div ref={ref} className={cn("animate-pulse rounded-md bg-muted", className)} {...props} />;` (skeleton.tsx:6). Script que rodei sobre `src/pages/**/*.tsx` (excluindo testes) procurando arquivos com o texto "Carregando" e sem `role="status"|aria-live|aria-busy`: **20 arquivos**, incluindo OrdersPage, ApprovalsPage, ReportsPage, MetricsPage, SettingsPage, ContactsPage, IncidentsPage. Em OrdersPage.tsx:310-318 o `if (isLoading)` devolve três grids de `<Skeleton>` sem wrapper semântico; em ApprovalsPage.tsx:570-581 o `<Loader2>` está com `aria-hidden="true"` e o texto "Carregando aprovações..." fica num `<p>` comum. Existem primitivos corretos no repo que poderiam ser reusados: src/components/ui/page-loader.tsx:12-13 e src/components/layout/RouteSkeleton.tsx:104-106 (`role="status" aria-live="polite" aria-busy="true"`).

**Efeito.** Em tela lenta (relatórios, métricas) a pessoa não distingue "carregando" de "vazio" nem de "quebrou".

**Correção.** Envolver cada bloco de `isLoading` com `<div role="status" aria-live="polite" aria-busy="true">` + um texto `sr-only` ("Carregando pedidos..."), ou trocar os blocos pelo `<PageLoader>` de src/components/ui/page-loader.tsx que já traz isso.

### Checkbox de seleção de linha e de "selecionar tudo" sem nome acessível

`src/components/dashboard/ordersTable/OrdersTableDesktop.tsx:69 (linha) e :211 (cabeçalho); src/components/alerts/alertsAdvanced/AlertListItem.tsx:64; src/components/drivers/BulkActions.tsx:264 e :304` · Leitor de tela e semântica · 4.1.2 Name, Role, Value (A)

**Quem é afetado.** Quem usa leitor de tela em ação em lote: ouve "caixa de seleção, não marcada" repetido linha após linha, sem saber qual pedido, alerta ou motorista está marcando.

**Evidência.** Em OrdersTableDesktop.tsx:69-73 a célula da linha traz `<Checkbox checked={isSelected} onCheckedChange={...} className="rounded-md border-primary/20" />` sem `aria-label`; o `<th scope="col" className="p-4 w-[40px]">` de :205 contém só o checkbox de marcar tudo (:211), igualmente sem nome — a coluna fica sem cabeçalho falado. O primitivo não supre nada: `src/components/ui/checkbox.tsx:10-23` repassa só `{...props}`. Os 23 casos vieram da varredura descrita no primeiro achado.

**Efeito.** Marcar as linhas certas antes de uma ação em lote (cancelar pedidos, notificar motoristas) passa a depender de contar posições.

**Correção.** `aria-label={`Selecionar pedido ${order.internalOrderId || order.lalamoveId}`}` em OrdersTableDesktop.tsx:69 e `aria-label="Selecionar todos os pedidos da página"` em :211; mesmo padrão em AlertListItem.tsx:64 e BulkActions.tsx:264/:304.

### Mapa ao Vivo: painel de filtros sem aria-expanded e grupos de filtro sem nome

`src/pages/LiveMapPage.tsx:206-216 (botão "Filtros"), :274-275 e :302-303 (ToggleGroup)` · Leitor de tela e semântica · 4.1.2 Name, Role, Value (A); 1.3.1 Info and Relationships (A)

**Quem é afetado.** Quem usa leitor de tela: não sabe se o painel de filtros está aberto, e ao chegar nos botões de filtro ouve "Moto", "Carro", "Parado" soltos, sem saber que um grupo é tipo de veículo e o outro é status.

**Evidência.** O botão em :206-216 faz `onClick={() => setShowFilters(!showFilters)}` e o painel é montado condicionalmente em :271 (`{showFilters && (`), mas o botão não tem `aria-expanded` nem `aria-controls`. Os rótulos dos grupos são `<span className="text-xs text-muted-foreground font-medium">Tipo de Veículo</span>` (:274) e `...>Status</span>` (:302), irmãos dos `<ToggleGroup>` de :275 e :303, sem associação — e o primitivo não injeta nome: src/components/ui/toggle-group.tsx:17 repassa só `{...props}` ao `ToggleGroupPrimitive.Root` (que vira `role="group"`). No projeto inteiro só há 4 arquivos com `aria-expanded` (floating-action-button.tsx:362, AddressAutocomplete.tsx:258, Sidebar.tsx:403, MobileBottomNav.tsx:164).

**Efeito.** O filtro do mapa — como o operador separa "fora da rota" de "em trânsito" — fica sem contexto falado, e o botão que o abre não informa estado.

**Correção.** No botão de :206: `aria-expanded={showFilters}` e `aria-controls="filtros-mapa"`, com `id="filtros-mapa"` no `<div>` de :272. Nos grupos: dar `id` aos spans de :274 e :302 e apontar `aria-labelledby` nos `<ToggleGroup>` de :275 e :303 (ou `aria-label="Tipo de veículo"` / `aria-label="Status da entrega"`).

### Lista de sugestões de endereço não fecha pelo teclado; Esc dispara o descarte do pedido

`src/components/orders/AddressAutocomplete.tsx:122-130 e :253 (onFocus); src/components/orders/NewOrderDialog.tsx:92-97` · Teclado e foco · 1.4.13 Content on Hover or Focus (AA) — requisito "Dismissible"; também 2.1.1 Keyboard (A)

> Severidade corrigida pelo verificador: ALTO → MEDIO.

**Quem é afetado.** Quem preenche o Novo Pedido só com teclado e quem usa leitor de tela: a lista aberta não some sem mouse e o Esc leva ao diálogo de descarte do pedido.

**Evidência.** `onFocus={() => setOpen(true)}` (linha 253) abre a lista ao focar o campo. O único fechamento por interação é `document.addEventListener('mousedown', handleClickOutside)` (linhas 122-130). `grep -c onKeyDown src/components/orders/AddressAutocomplete.tsx` devolve 0 — não há handler de Esc/setas em nenhum ponto do arquivo. Como o campo vive dentro do `DialogContent` do NewOrderDialog, o Esc cai no `onEscapeKeyDown` (linhas 92-97), que com formulário sujo faz `setConfirmarSaida(true)` — abre a confirmação de descartar o pedido inteiro.

**Efeito.** Operador de teclado digita o endereço, a lista cobre os campos seguintes e a única saída é tabular por todas as sugestões ou apertar Esc, que o joga na pergunta "descartar rascunho?". Em leitor de tela a lista fica anunciada como aberta indefinidamente.

**Correção.** Adicionar `onKeyDown` no `Input` tratando `Escape` com `setOpen(false)` + `e.stopPropagation()` (para não vazar ao Radix Dialog), e `ArrowDown`/`ArrowUp` para mover entre as opções.

### Balão do motorista no mapa devolve o foco ao <body> ao fechar

`src/components/map/markerFactories.ts:344-354` · Teclado e foco · 2.4.3 Focus Order (A)

> Severidade corrigida pelo verificador: ALTO → MEDIO.

**Quem é afetado.** Quem opera o mapa ao vivo só por teclado: ao fechar o balão de um motorista, perde a posição e recomeça a tabulação do topo da página.

**Evidência.** `createDriverPopup` registra apenas `popup.on('open', ...)` (linha 349) para mandar o foco ao primeiro botão do balão. Não existe nenhum `popup.on('close'` no repositório — `grep -rn "popup.on\|\.on('close'" src/components/map/` devolve só as linhas 349 (markerFactories) e as criações de Popup em 345 e GeoHeatmap.tsx:231. O popup é criado com `closeButton: true`, então o botão que fecha é removido do DOM junto com o balão.

**Efeito.** Com dezenas de marcadores, cada abre-e-fecha de balão custa ao operador tabular de novo por cabeçalho, menu, HUD e mapa até voltar ao marcador que estava examinando.

**Correção.** Guardar o elemento do marcador ao abrir e, em `popup.on('close', ...)`, devolver o foco a ele (`el.querySelector('button')?.focus()`), espelhando o que já é feito no `on('open')`.

### Menu de ações rápidas (FAB) vem antes do gatilho no DOM e não recebe o foco ao abrir

`src/components/ui/floating-action-button.tsx:273-353 (role="menu"), :361-363 (gatilho), :383-389 (fundo clicável)` · Teclado e foco · 2.4.3 Focus Order (A) e 4.1.2 Name, Role, Value (A)

**Quem é afetado.** Quem navega só por teclado: abre o menu com Enter e o Tab seguinte sai dele em vez de entrar.

**Evidência.** O bloco `{isOpen && (<div role="menu" aria-label="Ações rápidas">` começa na linha 273 e fecha na 353; o `<Button aria-haspopup="menu" aria-expanded={isOpen}>` que abre o menu só aparece na linha 361, depois dele. Logo após o gatilho (linhas 383-389) há `<button aria-label="Fechar ao clicar fora" className="fixed inset-0 ...">`, que é o próximo ponto de tabulação. O único handler de teclado é o de linhas 154-169, que trata `1`-`5` e `Escape`, mas não move o foco para o menu nem trata setas. Renderizado em toda tela interna: src/components/layout/AppLayout.tsx:365-374.

**Efeito.** Depois de abrir o menu, o operador tabula para um botão invisível de tela cheia e para o resto da página; só chega aos itens com Shift+Tab, em ordem invertida. Com `role="menu"` o leitor de tela promete navegação por setas, que não existe.

**Correção.** Mover o bloco do `role="menu"` para depois do gatilho no JSX e, ao abrir, focar o primeiro `role="menuitem"`; ou trocar `role="menu"/"menuitem"` por um `DropdownMenu` do Radix, que já faz foco e setas.

### Prévia do pedido na lista só abre com o mouse — origem da corrida não chega a quem usa teclado

`src/components/ui/hover-preview.tsx:70-75; uso em src/components/dashboard/ordersTable/OrdersTableDesktop.tsx:76-97` · Teclado e foco · 2.1.1 Keyboard (A)

**Quem é afetado.** Quem navega só por teclado e quem usa leitor de tela na lista de pedidos: não recebe a informação que o mouse mostra ao pairar.

**Evidência.** O container do `HoverPreview` tem apenas `onMouseEnter={handleMouseEnter}` e `onMouseLeave={handleMouseLeave}` (linhas 73-74); não há `onFocus`/`onBlur` nem tratamento de teclado no arquivo. A prévia renderizada é o `OrderPreviewCard`, que mostra "Origem" (`order.pickupAddress`, OrderPreviewCard.tsx:41-45) — campo que não existe em nenhuma coluna da tabela (as colunas são Pedido, Status, Motorista, Destino, ETA, Valor; OrdersTableDesktop.tsx:210-243).

**Efeito.** O endereço de coleta aparece ao pairar com o mouse e simplesmente não existe para quem usa teclado; é preciso abrir o detalhe de cada pedido para obter o mesmo dado.

**Correção.** Adicionar `onFocus`/`onBlur` (ou `onFocusCapture`/`onBlurCapture`) no container do `HoverPreview` espelhando `handleMouseEnter`/`handleMouseLeave`, e fechar com `Escape`.

## BAIXO

### Campos obrigatórios do Novo Pedido marcados só com asterisco no texto do rótulo, sem `required`/`aria-required`

`src/components/orders/newOrder/SenderSection.tsx:53-59 e 62-74; src/components/orders/newOrder/RecipientSection.tsx:52-58 e 61-73; SenderSection.tsx:115; RecipientSection.tsx:225` · Formulários, validação e erros · 3.3.2 Labels or Instructions (A) e 1.3.1 Info and Relationships (A)

> Severidade corrigida pelo verificador: MEDIO → BAIXO.

**Quem é afetado.** Quem usa leitor de tela: percorre o formulário sem que nenhum campo se anuncie como obrigatório — ouve um "asterisco" solto, sem legenda que explique o símbolo.

**Evidência.** SenderSection.tsx:53 — `<Label htmlFor={`${uid}-name`} className="text-xs">Nome *</Label>` e o Input de :54-59 sem `required` nem `aria-required`; o mesmo em :62 ("Telefone *"), :115 ("Endereço de Coleta *") e em RecipientSection.tsx:52, 61, 225. Nenhuma legenda "* campo obrigatório" existe nas seções. O componente padrão do projeto já resolve isso: src/components/ui/form-field.tsx:46-62 injeta `aria-required` e marca o asterisco com `aria-hidden="true"`.

**Efeito.** O operador descobre a obrigatoriedade só quando o botão "Continuar" aparece desabilitado; a informação de "o que preciso preencher" não chega antes de tentar avançar.

**Correção.** Adicionar `required aria-required="true"` nos Inputs de nome/telefone e, no grupo de endereço, migrar as seções para `<FormField label="Nome" required>` (src/components/ui/form-field.tsx), que já entrega id, `aria-required`, `aria-invalid`, `aria-describedby` e erro com `role="alert"`.

### Telefone da edição de motorista sem `inputMode="tel"`

`src/pages/drivers/DriverEditDialog.tsx:106-112` · Formulários, validação e erros · 1.3.5 Identify Input Purpose (AA) e 3.3.2 Labels or Instructions (A)

**Quem é afetado.** Quem tem deficiência motora ou usa o painel no celular: recebe teclado alfabético para digitar um número de telefone, aumentando o esforço e o erro de digitação.

**Evidência.** DriverEditDialog.tsx:106-112 — `<Input id="motorista-telefone" value={telefone} onChange={...} placeholder="(11) 90000-0000" />`: sem `inputMode`, sem `type="tel"`, sem `autoComplete="tel"`. No Novo Pedido o mesmo dado já usa `inputMode="tel"` (SenderSection.tsx:66, RecipientSection.tsx:205) e o CEP usa `inputMode="numeric"` (CepQuickFill.tsx:76).

**Efeito.** Inconsistência de teclado entre telas que pedem o mesmo dado; custo de digitação maior no cadastro de motorista.

**Correção.** Adicionar `inputMode="tel"` (e `autoComplete="tel"`) ao Input da linha 107, alinhando ao padrão de SenderSection.tsx:66.

### Linha da tabela de pedidos é ponto de tabulação sem papel nem nome, com quatro controles dentro

`src/components/dashboard/ordersTable/OrdersTableDesktop.tsx:50-67` · Teclado e foco · 4.1.2 Name, Role, Value (A); agrava 2.4.3 Focus Order (A)

> Severidade corrigida pelo verificador: MEDIO → BAIXO.

**Quem é afetado.** Quem usa leitor de tela na lista de pedidos: a linha recebe foco sem dizer que é acionável nem o que o Enter faz.

**Evidência.** `<tr ... onClick={() => onToggleSelect(...)} tabIndex={0} aria-selected={isSelected} onKeyDown={...}>` (linhas 50-66): há `tabIndex={0}` e `onKeyDown`, mas nenhum `role` nem nome acessível. Dentro da mesma linha há quatro elementos focáveis: `Checkbox` (69-73), `Link` do pedido (84-91), `TooltipTrigger` (111-118) e `Button` "Ver detalhes do pedido" (178-189). O `aria-selected` está num `<tr>` de `<table>` simples (sem `role="grid"`), onde leitores de tela não o expõem. Confirmado por varredura própria em todo o `src/`: só este `<tr>` e o `<td>` de `stopPropagation` (linha 68) aparecem como elementos não interativos com `onClick` — nenhum `div`/`span` clicável no repositório.

**Efeito.** Cada linha vira um stop de Tab mudo antes dos seus próprios controles; o usuário de leitor de tela ouve o conteúdo da linha, não sabe que Enter marca/desmarca, e o estado de seleção não é anunciado — embora a caixa de seleção certa esteja ali ao lado.

**Correção.** Ou remover `tabIndex`/`onClick`/`aria-selected` do `<tr>` e deixar a seleção com a `Checkbox` (que já tem papel e estado), ou dar à tabela `role="grid"` com `role="row"` e um nome acessível na linha.

### Preferência "Indicadores de foco visíveis" apaga todo o anel de foco do app, sem substituto

`src/index.css:1074-1077; src/hooks/useAccessibilitySettings.ts:86; src/pages/UserPreferencesPage.tsx:412-418` · Teclado e foco · 2.4.7 Focus Visible (AA)

> Severidade corrigida pelo verificador: MEDIO → BAIXO.

**Quem é afetado.** Quem tem baixa visão e quem navega por teclado: desligado o interruptor, não há mais nenhuma marca de onde o foco está em tela alguma.

**Evidência.** `html[data-focus-indicators='false'] :focus-visible { outline: none !important; box-shadow: none !important; }` (src/index.css:1074-1077) — remove tanto o `outline` padrão (`:focus-visible { @apply outline-2 outline-offset-2 outline-primary }`, index.css:304-306) quanto os anéis `focus-visible:ring-*` do Tailwind, que são `box-shadow`. O atributo vem de `root.dataset.focusIndicators = settings.focusIndicators ? 'true' : 'false'` (useAccessibilitySettings.ts:86), ligado ao `Switch` rotulado "Indicadores de foco visíveis / Destaca elementos selecionados" (UserPreferencesPage.tsx:412-418), gravado em localStorage.

**Efeito.** Um clique nesse interruptor (feito por engano, ou herdado de outra sessão no mesmo navegador) deixa o sistema inteiro sem indicação de foco, incluindo o anel padrão do navegador, que é apagado com `!important`. O texto do rótulo não avisa a consequência.

**Correção.** Trocar a semântica para "reforçar indicadores" (ligado = anel mais grosso/contrastado, desligado = anel padrão do navegador) e remover o `box-shadow: none !important` e o `outline: none !important` do seletor.

## Refutados

Mantidos no relatório para que ninguém os reabra sem ler o motivo.

- **Dois <h1> na mesma página em 6 telas (uma delas com o título repetido literalmente)** (`src/components/layout/Header.tsx:91 + src/components/layout/PageHeader.tsx:41; usos em src/pages/ProfilePage.tsx:137, ContactsPage.tsx:85, SLODashboardPage.tsx:146, MapsSettingsPage.tsx:90, LalamoveQuotaPage.tsx:70, LalamoveOperationsPage.tsx:22, advancedReports/ReportsHeader.tsx:35`) — Os fatos conferem (Header.tsx:91 emite o h1 da rota via `tituloDaPagina`, PageHeader emite outro h1 — em :42, não :41 —, e as telas estão em ROTAS_INTERNAS sob `<AppLayout />` em App.tsx:257; /profile repete "Meu Perfil" porque route-config.ts:350 e ProfilePage.tsx:137 usam o mesmo texto). O que não se sustenta é o critério: nem 1.3.1 nem 2.4.6 proíbem mais de um h1 — ambos os títulos estão marcados como heading (estrutura programaticamente determinável) e ambos descrevem o conteúdo. Não há critério WCAG violado; é boa prática/limpeza de UX, não defeito de acessibilidade. Severidade rebaixada para BAIXO, e vale corrigir só a duplicação literal de /profile.
- **Tela de Alertas pula de h1 para h3, sem nível intermediário** (`src/pages/AlertsPage.tsx:282 (CardTitle) + src/components/ui/card.tsx:79`) — Os fatos conferem: `grep '<h1|<h2|<h3|CardTitle' src/pages/AlertsPage.tsx` devolve só o `<CardTitle className="text-lg">` (um uso), card.tsx:79 renderiza `<h3>`, e OrdersPage.tsx:351, ApprovalsPage.tsx:428 e DriversPage.tsx:133 de fato têm `<h2>` próprio. Mas o critério citado não é esse: 1.3.1 exige que o heading visual esteja marcado como heading — e está. Nenhum critério WCAG (nem 1.3.1, nem 2.4.6, nem 2.4.10 AAA) exige níveis sequenciais; ordem de heading é regra de boa prática (axe `heading-order`, tag best-practice), não falha de conformidade. O próprio achado admite "atrapalha, não impede". Fica como nit de estrutura, sem violação.
- **Erro do telefone no Novo Pedido marca o campo como inválido mas não diz o motivo ao leitor de tela** (`src/components/orders/newOrder/SenderSection.tsx:70-77 e src/components/orders/newOrder/RecipientSection.tsx:209-216`) — A afirmação central — "a frase que explica o erro nunca é lida" — é falsa. O mesmo objeto de validação é anunciado num live region no nível do wizard: src/components/orders/newOrder/NewOrderFormView.tsx:130-133 renderiza `{motivo && (<p role="status" className="text-xs text-muted-foreground">{motivo}</p>)}`, e `motivo` vem de passos.ts:23-30/36-46, que devolvem exatamente `c.senderPhoneValidation.error` / `c.recipientPhoneValidation.error`. NewOrderFormView.tsx:54 e :67 passam `validation={c.senderPhoneValidation}` e `validation={c.recipientPhoneValidation}` para as seções, ou seja, é o MESMO texto que o `<p>` de SenderSection.tsx:75-77 mostra. O motivo também vai no `title` do botão Continuar (:149, :159), e o cabeçalho de passos.ts:5-8 documenta esse desenho de propósito. Resta apenas que o `<p>` do campo não está ligado por aria-describedby — redundância, não ausência de informação; não basta para sustentar o achado como descrito.
- **Erro do agendamento não é anunciado e o campo não fica marcado como inválido** (`src/components/orders/newOrder/ScheduleSection.tsx:19-29`) — A afirmação "nada indica o problema" / "não é anunciado" é falsa. passos.ts:64-65 (passo 'extras') devolve `c.scheduleValidation.error` como motivo de bloqueio, e NewOrderFormView.tsx:130-133 renderiza esse motivo em `<p role="status">` — o mesmo texto do `<p>` de ScheduleSection.tsx:27-29 é anunciado, além de ir no `title` do botão (:159). O impacto descrito também não se sustenta como "a pessoa perde tempo procurando o erro em outro passo": o aviso fica no próprio passo. Resta apenas a falta de `aria-invalid` no Input de :19-26 (campo rotulado "Agendamento (opcional)"), insuficiente para o achado como escrito.
- **Variante de badge `glow-warning` não existe no cva — o selo "Falta POD" renderiza sem cor nenhuma** (`src/components/dashboard/ordersTable/config.ts:76 + src/components/ui/badge.tsx:35-40`) — O fato de código é real (badge.tsx:35-40 tem só `glow`, `glow-success`, `glow-destructive`; config.ts:76 devolve `'glow-warning' as BadgeVariant` com cast, fora do union de config.ts:10-28), mas o achado NÃO viola o critério citado e os números são do fundo errado. (1) 1.4.11 Non-text Contrast cobre o contorno/estado de componente de interface INTERATIVO e gráficos necessários para entender o conteúdo; o Badge é `<div>` não interativo e a informação está no próprio texto "Falta POD". (2) Sem variante, o cva não emite classe de cor de texto, então o rótulo HERDA `text-card-foreground` do Card (card.tsx:7) — contraste pleno, nada ilegível, nenhuma informação perdida. (3) A conta de 1,16:1 / 1,32:1 foi feita contra `--background`, mas o selo renderiza sobre `--card` (OrderCard dentro de Card): o valor real da borda é 1,24:1 claro / 1,25:1 escuro — ou seja, nem os números citados correspondem ao contexto. É bug visual/de tipagem (cast mascarando variante ausente), não falha WCAG.
- **Nome do cliente truncado sem `title` no card de pedido — e a largura de corte é fixa em px, então não cresce com a preferência de fonte do app** (`src/components/dashboard/ordersTable/OrderCard.tsx:89-91 e 62`) — O achado junta dois problemas e nenhum sustenta o critério citado no elemento apontado. O `<p>` do nome do cliente é OrderCard.tsx:89 e tem `truncate` sem `title` (verdade), mas NÃO tem largura fixa em px nenhuma — ele trunca pelo flex do container, que é relativo ao viewport. As larguras em px estão em outros elementos: linha 62 (`max-w-[100px] sm:max-w-none`, ou seja, só abaixo de 640px) e linha 116 (`max-w-[60px] sm:max-w-[80px]`), de modo que o título do achado ("a largura de corte é fixa em px" sobre o nome do cliente) não corresponde à linha citada. Sobre 1.4.4 Resize Text: o critério exige 200% de ampliação; a preferência do app vai no máximo a 112,5% (index.css:1007) e o zoom do navegador escala px junto, então não há perda por essa via. E a ausência de `title` em texto truncado é convenção de UX, não critério WCAG — `title` sequer é exposto de forma confiável a teclado e toque; o nome completo está disponível ao abrir o pedido. Rebaixado a nit de UX.

## Cobertura

**Teclado e foco.** LIDO (arquivo inteiro ou o trecho citado): src/components/layout/AppLayout.tsx (handler global de teclado 140-250, main/skip link 294-340, FAB 365-374), src/hooks/useFocoDeRota.ts (+ seus 3 pontos de uso: AppLayout.tsx:17 e dois testes — nenhuma rota pública o usa), src/hooks/useAccessibility.tsx (SkipLink, announcer, useInputMethod), src/hooks/useAccessibilitySettings.ts, src/hooks/useFocusOnMount.ts, src/index.css (blocos de :focus-visible, forced-colors, data-focus-indicators), src/App.tsx (montagem de rotas 214-301), src/routes/route-config.ts (ROTAS_PUBLICAS), src/components/orders/AddressAutocomplete.tsx, src/components/orders/NewOrderDialog.tsx, src/components/dashboard/ordersTable/OrdersTableDesktop.tsx + OrderCard.tsx + OrderPreviewCard.tsx, src/components/ui/hover-preview.tsx, src/components/ui/floating-action-button.tsx, src/components/ui/alert-dialog.tsx (devolução de foco ao fechar), src/components/layout/MobileSidebar.tsx (trava de foco via Radix Sheet + onCloseAutoFocus devolvendo ao gatilho — correto), src/components/layout/MobileBottomNav.tsx (menu "Mais" é Drawer/vaul), src/components/layout/Sidebar.tsx, src/components/layout/Header.tsx, src/components/map/markerFactories.ts, src/components/map/hooks/useMapMarkers.ts, src/components/map/MapSettingsPanel.tsx, src/components/map/MapHUD.tsx, src/components/map/MapHistoryPanel.tsx, src/pages/ApprovalsPage.tsx (atalhos da fila + foco do item), src/pages/approvals/ApprovalCard.tsx, src/lib/atalhosFila.ts, src/lib/shortcuts.ts, src/components/ui/accessible-card.tsx, src/pages/AuthPage.tsx e MFAVerifyPage.tsx (landmarks), scripts/ci/a11y-button-name-ratchet.mjs.

COMANDOS RODADOS: varredura própria de JSX (script em /tmp/claude-0/s/220196899840/scratchpad/scan.mjs, lê cada tag de abertura respeitando chaves e aspas) procurando div/span/li/tr/td/section/article/p/img/svg/label/nav/h1-h4 com onClick sem role+tabIndex+onKeyDown: só 2 ocorrências em todo o src/, ambas em OrdersTableDesktop.tsx (a linha 50 e o `<td>` de stopPropagation da 68). `grep -rn "tabIndex={[1-9]" src/` → zero (nenhum tabindex positivo). `grep -rn "onDoubleClick|onMouseDown=" src/ --include=*.tsx` (sem testes) → zero handlers só de mouse. `grep -rnE "<a\s" | grep -v href` → zero âncoras sem href. `grep -rn "outline-none" src/` → 34 ocorrências; conferi uma a uma: todas em par com `focus-visible:ring-*` ou em elemento com `tabIndex={-1}` (Header h1, ApprovalCard), exceto o caso do achado 7.

NÃO DEU PARA CHECAR, e por quê:
- Ordem real de tabulação renderizada, armadilha de foco efetiva e se o anel aparece de fato: exige navegador real (Playwright/axe) — a suíte e2e existente (e2e/a11y.e2e.ts) não foi executada nesta auditoria; nada aqui foi rodado contra a aplicação.
- Colisão dos atalhos com teclas de navegação rápida de NVDA/JAWS em modo de leitura: inferida da documentação dos leitores, não medida com leitor de tela real — NÃO VERIFICADO em uso.
- Foco dentro do canvas do Google Maps (src/components/map/GoogleMapsCanvas.tsx:215 e Google3DCanvas.tsx) e do mapbox-gl em si: a API de foco interna da biblioteca não dá para avaliar só pelo código deste repositório.
- ~1038 arquivos em src/: li integralmente os dos fluxos pedidos (login, novo pedido, lista de pedidos, mapa, aprovações) e varri o resto por padrão (greps e script acima); páginas de relatórios, telemetria e dashboards administrativos só passaram pela varredura automática, sem leitura linha a linha.

NÃO REPORTADO de propósito: botões de ícone sem nome acessível (coberto pelo guarda `a11y-button-name-ratchet.mjs`). Registro só como nota, porque o guarda aceita `title={expressão}` sem conferir se ela é definida: em src/components/ui/floating-action-button.tsx:331 o `<Button role="menuitem" size="icon" title={action.tooltip}>` fica sem nome quando `tooltip` não é passado — e AppLayout.tsx:160 monta as ações só com `label`, nunca com `tooltip`. É defeito de nome de botão, da mesma classe que o guarda já vigia, por isso fora da lista de achados.

**Leitor de tela e semântica.** LIDO (arquivo inteiro ou trecho citado): src/components/layout/AppLayout.tsx (completo), Header.tsx:55-140, PageHeader.tsx (completo), Sidebar.tsx:120-340, MobileBottomNav.tsx:100-200, src/hooks/useAccessibility.ts:40-105 (useAnnounce + SkipLink), src/components/ui/table.tsx:1-60, card.tsx:75-102, skeleton.tsx (completo), checkbox.tsx (completo), toggle-group.tsx:1-40, sonner.tsx (completo), data-error-banner.tsx:20-30, micro-interactions.tsx:385-410, src/index.css:30-75 (.sr-only, reduced-motion, alto contraste), src/App.tsx:220-300 (aninhamento de rotas), src/routes/route-config.ts (títulos/subtítulos das rotas), src/pages/OrdersPage.tsx:300-490, ApprovalsPage.tsx:415-470 e 565-700, LiveMapPage.tsx:160-340, AuthPage.tsx:118-270, DriversPage.tsx:130-310, ContactsPage.tsx:70-100, permissions/PermissionModuleList.tsx:70-125, alertsAdvanced/AlertListItem.tsx:58-72, dashboard/ordersTable/OrdersTableDesktop.tsx (completo), scripts/ci/a11y-button-name-ratchet.mjs:1-80 (para não repetir o que o guarda já cobre).

COMANDOS QUE RODEI (evidência de contagem): grep de landmarks (`<main`/`<nav`/`<aside`/`<header`/role=) em src/**/*.tsx; grep de `aria-current` (só breadcrumbs, stepper, Sidebar:166 e MobileBottomNav:164); grep de `aria-live|role="status"|role="alert"|aria-busy`; grep de `aria-expanded` (4 arquivos); grep de `<caption`/`scope=`; inventário de h1/h2/h3/CardTitle por página; script Node que lista `<a>`/`<Link>` cujo único filho é um ícone sem `aria-label`/`title` (resultado: nenhum); script Node que lista `<div|span|li|tr|td onClick>` sem `role` (2 ocorrências, ambas em OrdersTableDesktop); script Python com parser de tag JSX (chaves e aspas balanceadas) que lista `<Checkbox>`/`<Switch>` sem `aria-label`/`aria-labelledby`/`id` (23 ocorrências); script Node que lista páginas com texto "Carregando" e sem live region (20 arquivos).

NÃO DEU PARA CHECAR (e por quê):
- Árvore de acessibilidade real (nome/estado calculado pelo navegador para Radix: Select, Tabs, Collapsible, Dialog, ToggleGroup) — Radix injeta atributos em runtime; só um navegador real + axe/NVDA confirma o nome final. Por isso não reportei nada que dependa do que o Radix injeta, só o que falta no nosso código.
- Ordem de leitura efetiva do leitor de tela (DOM vs visual por CSS) — grep de `flex-row-reverse|order-first|order-last|order-[` devolveu 1 ocorrência (floating-action-button.tsx:227, menu flutuante), insuficiente para afirmar divergência sem renderizar.
- Se o anúncio de troca de rota (`useAcessibilidadeDeRota`, AppLayout.tsx:72-77) chega de fato ao `#sr-announcer` — exige navegador; li só o código.
- Toasts (sonner): o `<Toaster>` (sonner.tsx) não define live region própria; a biblioteca traz a dela. Não verifiquei o DOM renderizado, então não afirmo nada sobre o anúncio de toast.
- Tabelas de relatórios/métricas montadas como grid de `<div>`: não varri todos os ~1038 arquivos de src/ — só os componentes dos fluxos citados. Pode haver tabela-de-div fora do escopo lido.
- Contraste, foco visível, tamanho de alvo e `text-transparent` com `bg-clip-text` (ApprovalsPage.tsx:428): fora da minha dimensão, deixei para quem audita baixa visão/teclado.

**Formulários, validação e erros.** LIDO (arquivo inteiro ou trecho citado): src/components/ui/form-field.tsx (padrão correto do projeto: id por useId, aria-invalid, aria-describedby, erro com role="alert", aria-required); src/pages/AuthPage.tsx (318 linhas, login completo); src/pages/ForgotPasswordPage.tsx (formulário e tratamento de erro); src/pages/ResetPasswordPage.tsx (269 linhas); src/components/auth/PasswordStrengthIndicator.tsx; src/components/auth/MFAVerify.tsx (render) e src/components/auth/MFAEnroll.tsx:168-195; todos os 10 arquivos de src/components/orders/newOrder/ (SenderSection, RecipientSection, CargoSection, ScheduleSection, SpecialRequestsSection, GuardianSection, NewOrderFormView, mais os tipos); src/components/orders/CepQuickFill.tsx; src/components/orders/AddressAutocomplete.tsx (só as linhas de aria/role); src/pages/drivers/DriverEditDialog.tsx:70-130; src/pages/approvals/PermanentDecisionDialog.tsx:60-120; scripts/ci/a11y-button-name-ratchet.mjs (cabeçalho + detector, para confirmar que `<button>` minúsculo não é coberto); src/hooks/useFocusOnMount.ts.

COMANDOS RODADOS: `grep -rn "autoComplete" src/ | wc -l` → 2 (ambas em UapiTokenPairForm.tsx); `grep -rn 'text-(xs|sm) text-destructive' src/ --include=*.tsx | grep -v 'role="alert"' | wc -l` → 20; `grep -rn "\.focus()" src/ --include=*.tsx --include=*.ts | grep -v test` → nenhuma ocorrência em handler de submit de formulário; `grep -rn "htmlFor" src/components/orders/newOrder/ src/pages/AuthPage.tsx src/components/auth/`.

NÃO DEU PARA CHECAR:
- Ordem real de leitura e o que cada leitor de tela (NVDA/VoiceOver) anuncia de fato — exige navegador e leitor reais; as conclusões aqui vêm da ausência dos atributos no código, não de teste assistivo.
- Se os toasts do `sonner` (AuthPage.tsx:79/92/98 e ResetPasswordPage.tsx:90) são anunciados: depende do live region que a biblioteca injeta em runtime; não inspecionei o DOM renderizado, então o anúncio de "Email ou senha incorretos" está NÃO VERIFICADO.
- Nome acessível dos `<Checkbox>` do Radix envoltos por `<label>` sem `htmlFor` (CargoSection.tsx:52-63 e 70-81, SpecialRequestsSection.tsx:161-176): a computação do nome para `button[role=checkbox]` a partir de `<label>` envolvente varia entre navegadores; sem teste em navegador real não afirmo falha.
- Contraste de cor das mensagens `text-destructive` sobre `bg-destructive/10` (1.4.3): exige medição renderizada das variáveis HSL do tema.
- Formulário de "cadastro de motorista" citado na tarefa: não existe criação de motorista no front — só src/pages/drivers/DriverEditDialog.tsx (edição) e src/components/drivers/. O de "contato" é só src/components/contacts/ImportContactsDialog.tsx (importação em massa), que não auditei por não ser formulário campo a campo.

**Cor, contraste, movimento e ampliação.** LIDO E MEDIDO

- `src/index.css` (1102 linhas, integral): todos os tokens HSL de `:root` e `.dark`, as regras de movimento reduzido (57-64, 315-323, 955-990), alto contraste (49-54, 327-334, 1011-1035), `forced-colors` (1047-1072), tamanho de fonte (995-1005), alvo de toque global (342-355) e `tabela-responsiva` (791-838).
- `tailwind.config.ts` (237 linhas, integral): mapeamento de cor → variável CSS, keyframes e animações.
- `scripts/ci/a11y-button-name-ratchet.mjs` (linhas 1-120, mais o cabeçalho que lista as três classes cobertas): confirmado que cobre só `<Button size="icon">`, `<SelectTrigger>` e `<TabsTrigger>` sem nome acessível. Nenhum achado deste relatório toca nome acessível.
- Componentes: `src/components/ui/badge.tsx` (integral), `src/components/ui/button.tsx` (variantes), `src/components/ui/input.tsx` (integral), `src/components/ui/swipeable-list.tsx` (140-172), `src/components/map/MapLegend.tsx` (1-45), `src/lib/statusPalette.ts` (1-70 e 115-131), `src/lib/reducedMotion.ts` (integral), `src/components/dashboard/ordersTable/config.ts` (integral), `src/components/dashboard/ordersTable/OrderCard.tsx` (55-120), `src/pages/AuthPage.tsx` (180-215), `src/App.tsx` (220-235), `src/hooks/useAccessibilitySettings.ts` (81-82), `src/components/map/liveMap/useLiveMapState.ts` (25).
- Comandos rodados (saída usada como evidência): três scripts de cálculo de razão de contraste WCAG (luminância relativa + composição alpha), em /tmp/claude-0/s/220196899840/scratchpad/contrast.mjs, /tmp/claude-0/s/220196899840/scratchpad/blend.mjs, /tmp/claude-0/s/220196899840/scratchpad/badge.mjs, /tmp/claude-0/s/220196899840/scratchpad/legend.mjs e /tmp/claude-0/s/220196899840/scratchpad/overlay.mjs — 60+ pares medidos nos dois temas; `grep -rln framer-motion src` (99 arquivos), `grep -rn "repeat: Infinity"` (27 loops), `grep -rn "MotionConfig"`, `grep -rn "text-\[[0-9]+px\]"` (0 ocorrências), `grep -rn 'size="icon"'` com classes de altura.

PARES MAIS USADOS — A CONTA (razão = (L_claro+0,05)/(L_escuro+0,05), L = luminância relativa WCAG)

| par | claro | escuro | mínimo |
|---|---|---|---|
| foreground / background | 16,67:1 OK | 18,62:1 OK | 4,5 |
| muted-foreground / card | 7,64:1 OK | 7,23:1 OK | 4,5 |
| primary-foreground / primary (botão principal) | 5,05:1 OK | **3,31:1 FALHA** (com o override `.dark .bg-primary`) | 4,5 |
| destructive-foreground / destructive | 5,24:1 OK | 4,80:1 OK | 4,5 |
| text-destructive / card (mensagem de erro) | 5,24:1 OK | **3,88:1 FALHA** | 4,5 |
| border-input / background (contorno de campo) | **1,16:1 FALHA** | **1,32:1 FALHA** | 3,0 |
| warning-foreground / warning | 9,82:1 OK | 9,82:1 OK | 4,5 |

VERIFICADO E SEM DEFEITO (para não voltar como falso positivo)

- `prefers-reduced-motion` do SISTEMA está respeitado em três camadas: CSS (`index.css:57-64, 315-323`), View Transitions (`index.css:955-961`) e framer-motion (`App.tsx:228`). O defeito é só a preferência interna do app (achado 5).
- Alvo de toque: `index.css:342-349` aplica `min-height/min-width: 44px` a `button`, `[role="button"]` e `a`. Como `min-height` e `height` são propriedades diferentes, um `className="h-5 w-5"` (ex.: CommandPaletteEnhanced.tsx:126) não derruba o piso de 44px — então NÃO reportei 2.5.8 Target Size. Isso não foi confirmado em navegador real (ver abaixo).
- Status de pedido não é transmitido só por cor: `config.ts:31-42` dá rótulo textual a todos os 11 status, e a legenda do mapa (`MapLegend.tsx:28-30`) acompanha o glifo com texto. Sem achado de 1.4.1.
- Nenhum `font-size` fixo em px no front: `grep -rn "text-\[[0-9]+px\]" src --include=*.tsx` → 0; `fontSize: '...px'` inline → 0. Tudo em rem/escala do Tailwind, acompanha o zoom e a preferência de fonte.
- `--success-text` e `--warning-text` (index.css:104,108,218,222) são tokens corretos e passam nos dois temas (5,04:1 / 6,60:1 claro; 11,02:1 / 11,40:1 escuro) — o problema é que destructive e info não ganharam o mesmo tratamento.

NÃO DEU PARA CHECAR

- Contraste efetivo de qualquer coisa sobre o canvas do Mapbox (marcadores, rótulos de rua, HUD): depende do tile servido em tempo de execução. No achado 8 usei o pior caso calculável (tile branco e tile claro); o valor real varia por região e nível de zoom. Exige navegador com o mapa carregado.
- Reflow a 200% / 320px de largura (1.4.10): exige viewport real. Só inspecionei larguras fixas no código; `OrderCard`/`OrdersTableDesktop` usam `min-w-0 flex-1`, que é o padrão certo, mas se há corte real de conteúdo ao ampliar não dá para afirmar sem renderizar.
- Confirmação em navegador de que o piso de 44px de `index.css:342-349` prevalece sobre `h-5 w-5` em contexto flex (a leitura da cascata diz que sim; não executei). Se não prevalecer, `src/components/CommandPaletteEnhanced.tsx:126` e `:189` viram achados de 2.5.8 Target Size (Minimum) (AA) a 20x20px.
- `backdrop-blur` e vidro translúcido em geral: o contraste depende do que está atrás em tempo de execução. Medi só os casos com fundo conhecido (card sobre background).
- Modo `forced-colors` do Windows (index.css:1047-1072): a regra existe e parece correta, mas só se verifica em Windows com alto contraste ligado.
