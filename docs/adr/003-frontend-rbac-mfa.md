# ADR 003: RBAC no front-end subordinado ao MFA (AAL2)

## Status
Aceito

## Contexto
O front-end precisa esconder ações que o usuário não pode executar (papéis: `admin`,
`manager`, `operator`, `viewer`) e, ao mesmo tempo, garantir que abrir `/roles`,
`/permissions` ou `/security` não seja suficiente para alterar dados.

Esconder botão não é segurança: qualquer pessoa com o bundle pode chamar o Supabase
direto. Por outro lado, deixar tudo na tela e deixar o banco recusar gera telas que
parecem funcionar e retornam erro ao salvar — o pior dos dois mundos para o operador.

## Decisão
2. O front-end decidiu por **UX**, não por autorização: `usePermissions` expõe os
   papéis para esconder/desabilitar ações e evitar que o operador caia em erro.
3. A autoridade real é o banco: RLS + `public.is_aal2()`
   (`supabase/migrations/20260516112923_*.sql:2`), que lê `auth.jwt() ->> 'aal'`.
4. Telas administrativas exigem **AAL2**: login com senha não basta, é preciso ter
   passado pelo segundo fator. Sem AAL2 a policy nega a escrita, e o front mostra o
   caminho de enrolamento (`MFAEnrollPage` / `MFAVerifyPage`, rotas lazy em `App.tsx`).
5. `is_aal2()` é `SECURITY DEFINER` com `EXECUTE` revogado de `PUBLIC` e concedido só a
   `authenticated`/`service_role` (`20260711184057_*.sql:6-11`).

## Consequências
- Um administrador novo precisa **ligar o MFA** antes de conseguir salvar; sem isso as
  telas de administração abrem mas não gravam.
- O front pode ficar desatualizado em relação às policies, mas nunca concede acesso que
  o banco não permita.
- Toda tela nova de administração precisa checar AAL2 na policy, não só no componente.
