# PADRÃO-ALVO — Lalamove V2

Base medida: `main` em `bcc425a`. Todo valor abaixo já existe no código ou é o que mais se repete nele: o padrão foi escolhido para mudar o mínimo. As etapas do `PLANO-150.md` citam estes nomes.

**Regra de leitura.** A Parte 1 serve para qualquer sistema da empresa (escala, espaço, proporção). A Parte 2 é só deste sistema (cores e identidade) e não muda a marca. A Parte 3 é a tabela "valor atual → token".

---

## PARTE 1 — REGRA COMUM

### 1.1 Tela aprovada

Uma tela só está pronta quando, em 375, 1366 e 1920 px, e com nome de 80 caracteres, valor de 9 dígitos, lista vazia, com 1 item e com centenas:

1. **Sem espaço vazio** — o conteúdo ocupa a largura útil (listas, painéis, detalhe) ou fica centralizado em `max-w-5xl` (configuração, formulário, perfil). Só existem essas duas larguras.
2. **Sem quebra** — nada estoura, corta, sobrepõe ou cria rolagem horizontal da página. Tabela larga rola dentro da própria caixa.
3. **Sem desproporção** — o maior elemento da tela é o mais importante para a tarefa.

### 1.2 Tela de trabalho × vitrine

* **Vitrine (6):** `/auth`, `/forgot-password`, `/reset-password`, `/mfa-verify`, `/mfa-enroll`, `/unauthorized`.
* **Trabalho (46):** todas as outras, inclusive o 404.

### 1.3 Texto — 8 papéis

| Papel (token) | Tamanho / linha | Peso | Tracking | Classe única | Uso |
|---|---|---|---|---|---|
| `texto-vitrine` | 30 / 36 | 700 | -0,01em | `text-3xl font-bold leading-tight` | só nas 6 telas de vitrine |
| `texto-pagina` | 24 / 32 | 700 | normal | `text-2xl font-bold` | título da página, um por tela |
| `texto-secao` | 18 / 24 | 600 | normal | `text-lg font-semibold leading-snug` | título de seção e de modal |
| `texto-card` | 16 / 22 | 600 | normal | `text-base font-semibold leading-snug` | título de card |
| `texto-corpo` | 14 / 20 | 400 (600 para destaque) | normal | `text-sm` | corpo, tabela, botão, campo no desktop |
| `texto-apoio` | 12 / 16 | 400 (500 para rótulo) | normal; maiúsculas com `tracking-wide` | `text-xs` | apoio, selo, legenda, eixo de gráfico |
| `texto-numero` | 24 / 32 | 700 | normal | `text-2xl font-bold tabular-nums` | número de indicador |
| `texto-numero-central` | 30 / 36 | 700 | normal | `text-3xl font-bold tabular-nums` | só o número dentro de anel (SLA, segurança, performance) |

* Teto em tela de trabalho: 30 px, e só no `texto-numero-central`.
* Tamanho fixo: nenhum texto cresce com a largura da tela (`sm:text-2xl` e afins saem). A única exceção é o campo: 16 px no celular e 14 px a partir de 768 px (`text-base md:text-sm`), que evita o zoom do iOS.
* Piso: 12 px, inclusive com a preferência "Fonte pequena" (`max(12px, 0.75rem)`), nos marcadores do mapa e nos gráficos.
* `text-xl` (20), `text-4xl` (36) e `text-5xl` (48) saem das telas de trabalho.
* Código, ID e chave usam `font-mono text-xs`.

### 1.4 Fonte

* Interface: Plus Jakarta Sans. Código: JetBrains Mono. Nenhuma outra.
* Pesos carregados = usados: 400, 500, 600, 700 na interface; 400, 500, 600 no código. 800, 900 e itálico saem.
* Reserva: `system-ui`. `Inter` sai da pilha porque nunca é carregada. Fonte de um lugar só: `--font-sans` e `--font-mono`.

### 1.5 Espaço

Grade de 4 px. Escala: **4, 8, 12, 16, 24, 32, 48, 64**. Exceção registrada: 6 px (`1.5`) só entre ícone e texto dentro de selo e botão pequeno.

| Token | Valor | Classe |
|---|---|---|
| `espaco-pagina` | 16 no celular, 24 a partir de 768 px | `p-4 md:p-6` |
| `espaco-secao` | 24 | `space-y-6` / `gap-6` |
| `espaco-cards` | 16 | `gap-4` |
| `espaco-campo` | 16 entre campos; 8 entre rótulo e campo | `space-y-4` / `space-y-2` |
| `espaco-card` | 16 em card de lista, indicador e tabela; 24 em card de formulário e gráfico | `p-4` / `p-6` |
| `espaco-icone` | 8 | `gap-2`, sem `mr-*` no ícone |

### 1.6 Forma

| Token | Valor | Classe | Onde |
|---|---|---|---|
| `raio-controle` | `--radius` − 2 px (10) | `rounded-md` | campo, selo quadrado, item de menu |
| `raio-botao` | `--radius` (12) | `rounded-lg` | botão pequeno, aba |
| `raio-card` | `--radius` + 4 px (16) | `rounded-xl` | card, modal, botão padrão |
| `raio-pilula` | 9999 px | `rounded-full` | selo de status, avatar |
| `sombra-card` | `--shadow-soft` | `shadow-soft` | card |
| `sombra-menu` | `--shadow-medium` | `shadow-medium` | menu, popover, dica |
| `sombra-modal` | `--shadow-strong` | `shadow-strong` | modal, gaveta, FAB |
| `borda` | 1 px, `--border` | `border border-border` | card, divisória |
| `borda-controle` | 1 px, `--input` (≥ 3:1) | `border border-input` | campo, checkbox, switch |

Borda de 2 px só para item selecionado. Borda colorida à esquerda só para gravidade, com 2 px.

**Camadas (z-index nomeado):** `conteudo` 10 · `nav` 30 · `fab` 40 · `overlay` 50 · `toast` 60 · `faixa` 100.

### 1.7 Movimento

* Durações: `fast` 120 ms (hover, foco), `base` 200 ms (abrir e fechar), `slow` 250 ms (gaveta e troca de tela). O `fast` fica abaixo do piso de 150 ms de propósito: já é o valor do token no código e serve só para resposta ao toque e ao mouse.
* Curva única: `--motion-ease`.
* Nada pisca ou gira para sempre, exceto o indicador de carregamento.
* Respeita `prefers-reduced-motion` **e** o ajuste "Reduzir animações" do próprio app.

### 1.8 Controles

| Token | Altura | Uso |
|---|---|---|
| `controle-sm` | 32 | ação em linha de tabela, ícone solto (`icon-sm`) |
| `controle-md` | 36 | filtro, barra de ações, aba (`size="sm"`) |
| `controle-lg` | 40 | formulário, ação principal, campo (`size="default"`) |

* Campo e botão na mesma linha têm a mesma altura.
* No toque (`pointer: coarse`), o alvo mínimo é 44×44 px. No mouse, vale a altura da tabela. Checkbox (16), rádio (16) e switch (44×24) mantêm o desenho e ganham área de toque invisível.
* Hierarquia: **primário** = `default` (cor sólida), um por tela · **secundário** = `outline` · **terciário** = `ghost` · **destrutivo** = `destructive`. `gradient` deixa de existir como ação.
* Filtro ligado = `secondary` + `aria-pressed`; nunca com cara de ação primária.
* Ícone ao lado de texto: 16 px. Título de página: 20 px. Ícone solto: até 24 px. Estado vazio: 32 px.
* Foco sempre visível, por `focus-visible`.

### 1.9 Padrões de tela

| Padrão | Regra |
|---|---|
| **Cabeçalho do app** | uma linha de `--header-h` (56 px): diz onde a pessoa está, em `texto-corpo` 600 (Seção › Tela). Sem subtítulo e sem faixa reservada quando não há trilha. No celular, 16 px |
| **Título da página** | componente `PageHeader`: ícone de 20 px, `texto-pagina` em `h2`, descrição em `texto-corpo`, ações à direita. Mesmo nome do menu |
| **Indicador (KPI)** | um componente: rótulo `texto-apoio`, `texto-numero`, ícone de 20 px, `p-4`, fundo de card. Nunca fundo de cor cheia |
| **Tabela** | componente `Table`; cabeçalho de 40 px, fixo ao rolar; linha de 40–48 px; célula `px-3 py-2`; texto à esquerda; número à direita com `tabular-nums`; texto longo com `TruncateText` (reticências + dica) |
| **Primeiro dado útil** | a 1366×768 aparece sem rolar; tabela mostra 8 linhas ou mais; lista em cards mostra ao menos uma fileira inteira |
| **Paginação** | um componente só, no rodapé da lista: "1–25 de 300", Anterior, Próxima |
| **Formulário** | uma coluna; rótulo visível acima; obrigatório com `*`; erro embaixo do campo dizendo como corrigir; borda destrutiva via `aria-invalid` |
| **Carregando** | esqueleto com a forma do conteúdo (`Skeleton`/`QueryState`), nunca ícone girando sozinho na página |
| **Vazio** | `EmptyState`: ícone de 32 px, o que aconteceu, o que fazer, uma ação. Com filtro ligado, a ação é "Limpar filtros" |
| **Erro** | `DataErrorBanner` com "Tentar novamente" |
| **Sucesso/falha** | toda ação confirma por aviso com o nome do item |
| **Destrutivo** | `AlertDialog` "Excluir <item>?" citando o item, ou "Desfazer" que desfaz de verdade |
| **Flutuantes** | canto inferior direito: um só (FAB). Avisos no topo à direita. Dica acima do FAB. No celular, tudo acima da barra inferior |

### 1.10 Texto e formato

* pt-BR, caixa de frase ("Mapa ao vivo"), verbo no botão, `...` como reticências.
* Data `dd/MM/aaaa`, hora `HH:mm`, moeda `R$ 1.234,56`, decimal com vírgula, telefone `(11) 98765-4321`. Tudo por `src/lib/format.ts`.
* Plural de verdade ("1 pedido", "2 pedidos"), nunca "(s)".
* Mensagem de falha: "Não foi possível <ação>" + como resolver.

---

## PARTE 2 — PRÓPRIO DESTE SISTEMA

### 2.1 Cor em duas camadas

* **Primitiva:** as variáveis HSL de `src/index.css` (já existem).
* **Semântica:** as classes do Tailwind que leem essas variáveis. Tela só usa a semântica.

| Papel | Fundo cheio | Texto e ícone | Fundo suave | Significado |
|---|---|---|---|---|
| Primária | `bg-primary` | `text-primary` | `bg-primary/10` | ação e seleção |
| Sucesso | `bg-success` | `text-success` | `bg-success/10` | concluído, aprovado |
| Alerta | `bg-warning` | `text-warning` | `bg-warning/10` | pendente, atenção |
| Destrutiva | `bg-destructive` | `text-destructive` | `bg-destructive/10` | erro, cancelado, bloqueado |
| Info | `bg-info` | `text-info` | `bg-info/10` | em andamento neutro |
| Apoio | `bg-muted` | `text-muted-foreground` | — | texto secundário |
| Acento (violeta) | — | `text-accent` | `bg-accent/10` | só identidade e 2ª série de gráfico |

As cores da marca (azul e violeta) não mudam. Muda o **tom usado como texto**, para atingir 4,5:1 sobre card e sobre o próprio fundo suave:

| Token novo | Claro | Escuro |
|---|---|---|
| `--primary-text` | `217 91% 43%` | `217 91% 64%` |
| `--destructive-text` | `0 72% 41%` | `0 72% 63%` |
| `--success-text` | `142 71% 25%` | `142 71% 55%` (já existe) |
| `--warning-text` | `38 92% 25%` (já existe) | `38 92% 65%` (já existe) |
| `--info-text` | `199 89% 30%` | `199 89% 45%` |
| `--accent-text` | `262 83% 54%` | `262 83% 70%` |

Eles entram por `textColor` no `tailwind.config.ts`; nenhuma tela precisa mudar de classe. Projeção calculada junto com a remoção do ajuste `.dark .bg-primary`: de 75,6% para 95,9% dos pares texto/fundo aprovados.

Borda de controle: `--input` claro `214 32% 58%`, escuro `217 33% 42%` (≥ 3:1). `--border`, das divisórias, fica como está.

### 2.2 Um status, uma cor, um nome

Fonte única: um mapa em `src/lib/`, consumido por lista, detalhe, painel, SLA, relatórios e mapa.

| Código | Nome na tela | Cor |
|---|---|---|
| PENDING / QUOTED | Pendente / Cotado | alerta |
| ASSIGNING_DRIVER | Buscando motorista | alerta |
| MATCHED | Motorista atribuído | info |
| ON_GOING / DELIVERING | Em trânsito | sucesso, com ponto |
| PICKED_UP | Coletado | info |
| COMPLETED | Concluído | sucesso |
| CANCELLED / REJECTED / EXPIRED | Cancelado / Recusado / Expirado | destrutiva |

Gravidade e prioridade: Baixa (apoio), Média (alerta), Alta (alerta), Crítica (destrutiva), sempre com ícone ou texto.

### 2.3 Vocabulário

| Usar | Em vez de |
|---|---|
| Pontualidade | Taxa On-Time, No Prazo, Taxa SLA |
| Papel | Role, Perfil de acesso, Cargo |
| Cota | Quota, Rate limit (quando é a cota da Lalamove) |
| Score de risco | Risk Score, Pontuação |
| Pedido | Corrida, Ordem, Order |
| Concluído | Completado, Completo |
| Tentar novamente | Tentar de novo, Retry, Try Again |
| Dashboard | Home (nome que já está no menu) |
| E-mail | Email |
| Excluir (registro) · Remover (tirar de uma lista) | Apagar, Deletar |

Marca: **Lalamove Guardian** em todo lugar (é o nome do título da aba, do app instalado e do código).

---

## PARTE 3 — TABELA DE MIGRAÇÃO (valor atual → token)

### Texto

| Atual | Usos | Vira |
|---|---|---|
| `text-5xl` em `src/pages/SLADashboardPage.tsx:118` | 1 | `texto-numero-central` |
| `text-4xl` em número | 4 | `texto-numero` (ou central, se dentro de anel) |
| `text-3xl` em título de página | 12 | `texto-pagina` |
| `text-3xl` em número de card | 27 | `texto-numero` |
| `CardTitle` base `text-xl` | 66 | `texto-card` |
| `text-xl`/`text-2xl` em título de seção | 5 | `texto-secao` |
| `sm:`/`md:`/`lg:` + tamanho maior | 25 linhas | tamanho fixo do papel |
| `font-black` | 53 | `font-bold` |
| `font-size:7–11px` no mapa | 20 | 12 px |
| `tracking-widest`, `tracking-tighter`, `[0.3em]` | 38 | `tracking-wide` ou nada |

### Cor

| Atual | Usos | Vira |
|---|---|---|
| amber, yellow, orange | 81 | `warning` |
| emerald, green, teal | 42 | `success` |
| red, rose | 15 | `destructive` |
| blue, sky, cyan | 19 | `info` |
| slate, gray | 17 | `muted` / `muted-foreground` |
| purple, pink, violet | 7 | `accent` |
| `#22c55e`, `#10b981` | 10 | `--success` |
| `#f59e0b`, `#f97316` | 6 | `--warning` |
| `#ef4444`, `#dc2626` | 7 | `--destructive` |
| `#3b82f6`, `#38bdf8`, `#00d9ff` | 12 | `--info` |
| `#8b5cf6`, `#7c3aed` | 11 | `--chart-2` / `--accent` |
| `#6b7280`, `#94a3b8` | 6 | `--muted-foreground` |
| `text-muted-foreground/30–80` | 17 | `text-muted-foreground` |
| gradiente em indicador, botão e selo | 107 combinações | cor cheia ou fundo suave do papel |

### Espaço e forma

| Atual | Usos | Vira |
|---|---|---|
| página `p-6` fixo | 26 telas | `espaco-pagina` |
| página `p-3 sm:p-4 md:p-6` | 3 linhas | `espaco-pagina` |
| página sem espaço ou `p-1` | 5 telas | `espaco-pagina` |
| `container mx-auto p-6` (1400 px) | 16 telas | largura útil |
| `max-w-2xl/3xl/4xl/5xl/7xl` em configuração | 6 telas | `max-w-5xl mx-auto` |
| `p-5`, `px-5`, `gap-5`, `px-3.5` | 19 | 4 ou 6 da escala |
| `2.5` | 35 | `2` |
| `rounded` puro | 48 | `rounded-md` |
| `rounded-2xl`, `rounded-3xl` | 55 | `rounded-xl` |
| `shadow-sm` / `shadow-md`, `shadow-lg` / `shadow-xl`, `shadow-2xl` | 159 | `sombra-card` / `sombra-menu` / `sombra-modal`, por apelido no `tailwind.config.ts` |
| `shadow-[0_0_…]` e sombras coloridas | 55 | saem |
| `border-border/30`, `/40`, `/60` | 67 | `border-border/50` |
| `duration-150…700` | 60 | `fast` / `base` / `slow`, por apelido no `tailwind.config.ts` |
| `z-[100]`, `z-[99]`, `z-[5]` | 7 | escala nomeada |

### Ícone e controle

| Atual | Usos | Vira |
|---|---|---|
| ícone de 8–10 px com texto | 14 | 12 px |
| ícone de 28–32 px em título | 19 | 20 px |
| ícone com `mr-2` dentro de botão | 175 | sem margem (`gap-2` já existe) |
| botão com `h-4`…`h-9` na tela | 130 | `size="sm"`, `icon-sm` |
| emoji como ícone | 166 trechos | ícone `lucide` de 16 px |
| `variant="gradient"` | 20 | `default` |
