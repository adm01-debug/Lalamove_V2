# password-reset-request

Produtor da fila `password_reset_requests`, chamado por `/forgot-password`
(`src/pages/ForgotPasswordPage.tsx`) quando o e-mail é enviado.

Responde `202 { accepted: true }` em todos os casos de e-mail válido, exista ou
não a conta — a tela nunca deve revelar quem tem cadastro. O limite é 5 por IP e
2 por e-mail a cada 15 minutos, em memória.

Não envia e-mail: quem dispara é o administrador ao aprovar a solicitação em
`/password-reset-approvals`.
