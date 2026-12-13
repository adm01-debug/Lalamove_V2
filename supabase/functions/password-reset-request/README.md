# password-reset-request

Produtor da fila `password_reset_requests`, chamado por `/forgot-password`
(`src/pages/ForgotPasswordPage.tsx`) quando o e-mail é enviado.

Responde `202 { accepted: true }` em todos os casos de e-mail válido, exista ou
não a conta — a tela nunca deve revelar quem tem cadastro. O limite é 5 por IP e
2 por e-mail a cada 15 minutos, em memória.

Payload: `{ email }`, validado pela camada comum `_shared/contract.ts`
(`password-reset-request` v1/v2 em `CONTRACT_REGISTRY`). Corpo fora do schema
recebe o erro padrão (422), sempre antes de qualquer consulta ao banco.

Não envia e-mail: quem dispara é o administrador ao aprovar a solicitação em
`/password-reset-approvals`.
