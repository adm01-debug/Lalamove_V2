# ADR 005: Bundle fatiado e rotas sempre lazy

## Status
Aceito

## Contexto
O entry carrega antes do login. Um entry grande atrasa a primeira tela e cobra de quem
nem entrou no sistema. Duas armadilhas já apareceram na prática:
- um grupo de chunk que carrega `__vite__mapDeps` fazia o rolldown mover o
  `__vitePreload` para dentro dele, e o entry passou a importar o chunk de exportação
  (`xlsx`/`jspdf`) — 126 KB gz no login;
- `id.includes('react')` casava `react-hook-form` e `@radix-ui/react-*`.

## Decisão
2. **Toda rota é lazy**, via `lazyWithRetry` (`src/lib/lazyWithRetry.ts`), sem exceção
   em `App.tsx` — inclusive as de autenticação.
3. O fatiamento fica em `vite.config.ts` (`codeSplitting.groups`), não em
   `manualChunks`: a build usa rolldown (vite 8), que ignora `manualChunks`.
4. Grupos nomeados: `react-vendor`, `mapbox`, `charts`, `motion`, `supabase`. `xlsx` e
   `jspdf` **não** têm grupo próprio, de propósito, para não arrastarem o preload para
   o entry.
5. Cada rota tem um `ErrorBoundary` com `scope`, para que a falha de um chunk não
   derrube a navegação inteira.
6. Sourcemaps ficam **fora** do pacote público e são enviados ao monitoramento.

## Consequências
- O entry permanece pequeno e o login paga só o que usa.
- Adicionar biblioteca pesada exige decidir se ela merece grupo — e revalidar o peso do
  entry depois.
- `lazyWithRetry` cobre o caso de deploy novo com chunk antigo em cache (recarrega em
  vez de mostrar tela branca).
