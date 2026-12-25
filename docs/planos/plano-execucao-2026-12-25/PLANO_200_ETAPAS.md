# Plano de 200 etapas — Lalamove V2

## 1. Cabeçalho

| Campo | Valor |
|---|---|
| Sistema | Lalamove V2 (`adm01-debug/Lalamove_V2`, base `main`) |
| Auditoria | `docs/auditorias/orfaos-e-pendencias-2026-12-14/` (README, `itens.csv` e anexos), que absorveu a lista de 723 itens de `docs/auditorias/PENDENCIAS_DOCS_X_REALIDADE_2026-12-05.md` |
| HEAD auditado | `40f4d89` (14/12), com notas da própria auditoria até 25/12 |
| HEAD atual | `1e50a9ca` (25/12) |
| Data do plano | 25/12/2026 |
| Linhas da auditoria | 892 no `itens.csv`, das quais 281 sem o estado "resolvido" |
| Itens em aberto hoje, todos cobertos | **314**: 245 do `itens.csv` e 69 achados nos anexos e documentos ligados (IDs `OBS-…`) |
| Estado desses itens | 126 abertos, 134 parciais, 43 dependem de painel ou de outro sistema, 11 não verificados |
| Etapas | **200**: 5 de preparação, 185 em 10 ondas e 10 de fechamento; 11 delas são no repositório do Zapp Web V2 |
| Risco | R0: 45, R1: 38, R2: 40, R3: 77. As 77 etapas R3 pedem aprovação humana |
| Decisões pendentes | 40, que seguram diretamente 116 etapas |

**Como a auditoria foi lida.** README (66 KB), `itens.csv` (399 KB), os anexos inteiros (em KB: A_frontend 34, B_edges 25, C_banco 16, D_docs_nao_cobertos 29, E_verificacao 15, F_fluxos 24, G_rbac_rls 18, H_ci_infra 19, I_integracoes 13, J_testes 20, R_reconciliacao 14, scan-orfaos 10), as listas de órfãos e os documentos ligados: `PENDENCIAS_DOCS_X_REALIDADE_2026-12-05.md` (328 KB), `ANALISE_EXAUSTIVA_E_PLANO_INTEGRACAO_2026-11-21.md` (88 KB), `PLANO_ESTADO_LALAMOVE_V2_2026-11-21.md`, `docs/auditorias/orfaos-2026-12-17/`, `FECHAMENTO_2026-12-17.md`, `canais-alerta-diagnostico-2026-12-17.md`, `branches-vivas-2026-12-22.md`, `INVENTARIO_TELEFONES_MOTORISTA_2026-12-19.md` e `docs/pendencias/`. O `eventos-github.md` da pasta (156 KB) é o registro bruto de eventos do GitHub e não foi lido.

**Revalidação.** O código mudou muito desde 14/12, então as 281 linhas sem estado "resolvido" e outras 114 marcadas como resolvidas, mas com sobra no texto, foram conferidas uma a uma no código de `1e50a9ca`. As demais linhas resolvidas foram aceitas pela marcação da auditoria.

**O que não foi verificado.** O banco de produção: o conector respondeu 401 em 25/12, então o que depende dele veio de `inventario/estado/banco.json` (22/12) e do ledger. Também não foram vistos os segredos das funções, os painéis da Vercel, Mapbox, Google Cloud, n8n e Zapp, nem as telas no navegador. Isso virou E002 a E005.

**Fora deste plano, por terem plano próprio:** `docs/auditoria-design/PLANO-150.md`, `docs/planos/` e `docs/qa/`. O que a auditoria aponta neles entra aqui pelo ID.

**Onde fica.** A pasta está em `docs/planos/` porque a conferência de documentos da esteira exige que todo arquivo citado em outros lugares de `docs/` exista, e este plano manda criar e apagar arquivos. Este documento traz as seções 1 a 5, 8 e 9; as etapas estão por onda em `etapas/`, a matriz em `matriz_rastreabilidade.md` e o rastreador em `plano_200_etapas.csv`.

## 2. Resumo para o dono

1. **Onda 1 (E006–E023):** a tela para de prometer o que não acontece, e o prazo de 31/12 da API interna é resolvido.
2. **Onda 2 (E024–E040):** números, histórico e preferências passam a ser os reais.
3. **Onda 3 (E041–E062):** alertas chegam a alguém, a previsão de chegada anda e as rotinas avisam quando param.
4. **Ondas 4 e 5 (E063–E077, E078–E095):** telas mais simples, chaves trocadas, mapa com reserva e um ambiente só para teste.
5. **Onda 6 (E096–E126):** cada pessoa vê e muda só o que deve, e nada entra sem passar pelas travas.
6. **Onda 7 (E127–E154):** WhatsApp e SMS para o motorista funcionam de ida e volta, com o Zapp.
7. **Onda 8 (E155–E164):** primeiro pedido real, acompanhado, e subida em passos.
8. **Ondas 9 e 10 (E165–E176, E177–E190):** medição de uso, limpeza do que ninguém usa; o fechamento (E191–E200) corrige os documentos.
9. **Depende de você:** 40 decisões. As que mais destravam: D04 (falar com motorista pelo Zapp), D29 (esteira), D22 (quem pode o quê), D26 (medição de uso) e D16 (ambiente de teste).
10. **Hoje não há operação real:** os 50 pedidos da base são de teste, e o último é de 28/08.

## 3. Decisões pendentes

São as respostas que só o dono dá. Cada uma traz recomendação e o que acontece sem resposta. Custos em dinheiro só aparecem quando a auditoria ou a documentação do repositório trazem o valor; o resto está em esforço e risco, e os prazos são estimativas deste plano.

**D01 — Adiamos de 31/12/2026 para 31/03/2027 o fim da versão antiga da API interna?**

- Itens afetados: 270
- Opções: (A) adiar: sem custo, um dia de trabalho, sem risco. (B) manter a data: o prazo publicado vence com o próprio sistema ainda usando a versão antiga; nada para de funcionar, mas a data deixa de valer como aviso.
- Recomendação: A. Todo o uso da versão antiga é do próprio sistema.
- Etapas bloqueadas: E006, E114
- Se não houver resposta: a data vence em 31/12 sem efeito prático; a migração (E112 e E113) segue sem a mudança final.

**D02 — Por onde e para quem vão os alertas críticos?**

- Itens afetados: 275, OBS-P-04, 263, OBS-E-03, 112, OBS-E-01, 110, 304
- Opções: (A) e-mail primeiro e WhatsApp pelo Zapp depois: o e-mail sai em dias e não depende de outra obra. (B) só WhatsApp: espera a Onda 7. (C) Slack: precisa de conta e de alguém olhando.
- Recomendação: A, com duas pessoas no destino. Em 17/12 foram medidos 251 alertas críticos em 30 dias e nenhuma entrega.
- Etapas bloqueadas: E042, E043, E131
- Se não houver resposta: os alertas continuam só no painel; E041 é feita mesmo assim.

**D03 — Que endereço assina os e-mails e qual caixa recebe os pedidos de acesso?**

- Itens afetados: 46, 275, OBS-P-04, 263
- Opções: (A) um domínio da empresa com caixa própria do sistema: configuração de poucas horas. (B) endereço de uma pessoa: rápido, mas aparece em repositório público e para quando a pessoa sai.
- Recomendação: A.
- Etapas bloqueadas: E010, E042
- Se não houver resposta: o botão "Solicitar acesso" some da tela e nenhum e-mail é enviado.

**D04 — Autoriza o Lalamove a falar com motorista pela entrada do Zapp que aceita telefone, com chaves próprias em produção?**

- Itens afetados: 351, 528, 382, 523, 525, 521, 391, 390, 522, 520, 533, 527, 353, 386, 352, 692, 392, 535, 536, 538, 354, 541, 394, 396, 540, 388, 397, 691, 537, 524, 539, 268, 400
- Opções: (A) sim: motorista é de fora da empresa e a porta única só aceita colaborador e grupo. (B) não: motorista fica sem WhatsApp e só recebe por SMS pago.
- Recomendação: A, com limite de volume e registro de cada envio.
- Etapas bloqueadas: E127, E137–E148
- Se não houver resposta: fazer só o que é do lado do Lalamove e não muda envio (E128, E129, E132); o Zapp não é tocado.

**D05 — Compramos um chip só para falar com motoristas?**

- Itens afetados: 384, 391, 534, 266, 267
- Opções: (A) sim: custo de uma linha por mês; um bloqueio não derruba o comercial. (B) não: sem custo, e o número comercial assume o risco.
- Recomendação: A.
- Etapas bloqueadas: E138, E149
- Se não houver resposta: nada sai para motorista; o canal fica em ensaio.

**D06 — Qual provedor de SMS, com que limite por mês e por quanto tempo guardamos o registro?**

- Itens afetados: 246, 283, 308, 287, 288, 311, 398, 312
- Opções: (A) SMS só quando o WhatsApp falha, com teto mensal. (B) SMS sempre no cancelamento, além disso: mais seguro e mais caro. (C) sem SMS: sem custo; quem não tem WhatsApp não é avisado.
- Recomendação: A mais o cancelamento, teto baixo no primeiro mês e um só provedor para todos os sistemas. Texto guardado por 90 dias e registro por 5 anos.
- Etapas bloqueadas: E130, E151–E153
- Se não houver resposta: o SMS continua desligado; as correções de código que não gastam seguem.

**D07 — Aprova os 12 textos para o motorista e define quem responde, em que horário e quem fica de plantão?**

- Itens afetados: 532, 284, 285, 309, 159, 542, 351, 353, 395
- Opções: (A) aprovar como estão, com ajustes pela tela depois. (B) rever um a um antes: atrasa o ensaio em dias.
- Recomendação: A, com duas pessoas e horário comercial, mais um plantão.
- Etapas bloqueadas: E134, E149, E150, E154
- Se não houver resposta: o sistema fica em modo de ensaio, sem enviar.

**D08 — Autoriza o primeiro pedido real, curto e acompanhado, e o ensaio com o mapa reserva?**

- Itens afetados: 299, 280, 282, 294, 516, 265, 154, 515
- Opções: (A) sim: custo de uma ou duas corridas curtas. (B) não: todo o fluxo segue provado só com simulação.
- Recomendação: A, depois da lista de conferência (E155). Os 50 pedidos da base são de teste.
- Etapas bloqueadas: E052, E156, E157
- Se não houver resposta: as ondas de código seguem; nada depois de E155 começa.

**D09 — Autoriza a subida em passos: uma semana de ensaio, piloto interno, três avisos reais e depois os demais?**

- Itens afetados: 174, 289, 286, 310, 290, 548, 695, 280
- Opções: (A) sim, com parada se a falha passar de 20%. (B) ligar tudo de uma vez: mais rápido, com risco de bloqueio do número.
- Recomendação: A.
- Etapas bloqueadas: E159–E162, E164
- Se não houver resposta: fica no modo de ensaio.

**D10 — Podemos apagar os 50 pedidos e 20 motoristas de teste antes do primeiro pedido real?**

- Itens afetados: 316
- Opções: (A) apagar, com cópia guardada: relatórios limpos. (B) manter: os números misturam teste e operação.
- Recomendação: A.
- Etapas bloqueadas: E038, E039
- Se não houver resposta: os relatórios seguem contando os dados de teste.

**D11 — Quando trocamos as chaves que já circularam?**

- Itens afetados: 262, 264, 295
- Opções: (A) numa janela combinada, uma por vez, e depois a cada três meses: algumas horas, sem parada prevista. (B) não trocar: o risco registrado na auditoria continua.
- Recomendação: A, na próxima semana de pouco movimento.
- Etapas bloqueadas: E086, E087
- Se não houver resposta: a lista e a ordem ficam prontas (E085); nenhuma chave é trocada.

**D12 — Pode abrir a conta do Mapbox conosco: plano, aviso de uso, chave de servidor e jeito de trocar a chave?**

- Itens afetados: 150, 307, 272, 281, 271, 113, 302, 338, 337, 339
- Opções: (A) troca manual, com passo a passo: sem credencial nova guardada. (B) troca pelo sistema: mais prática, mas guarda no servidor uma chave com mais poder.
- Recomendação: A. A troca é rara.
- Etapas bloqueadas: E078–E081, E163
- Se não houver resposta: o mapa segue com a chave pública também no servidor.

**D13 — O Google fica só como reserva do mapa ou também como mapa visual?**

- Itens afetados: 331, 335, 332, 334, 333, 336, 306, 380, 687, 338, 337, 339
- Opções: (A) só reserva de rota e endereço: sem custo dentro da cota grátis. (B) também mapa visual: mais uma chave para cuidar e chance de custo.
- Recomendação: A, com avisos em US$ 50 e US$ 100 e teto por dia.
- Etapas bloqueadas: E082–E084, E157, E163
- Se não houver resposta: sem reserva: se o Mapbox travar por orçamento, a rota para.

**D14 — A busca de endereço fica no Mapbox ou passa para o Google?**

- Itens afetados: 95
- Opções: (A) Mapbox: grátis até 2.500 buscas por mês; acertou o número em 60% da amostra. (B) Google: pago acima da cota; precisão ainda não medida na mesma amostra.
- Recomendação: decidir com a medição de E158; até lá, Mapbox.
- Etapas bloqueadas: E158
- Se não houver resposta: continua no Mapbox, com a confirmação no mapa que já existe.

**D15 — Mantemos dentro do sistema a carteira, o extrato e os cupons do portal da Lalamove?**

- Itens afetados: 274, 185, 183, 696, 700, 318
- Opções: (A) manter: alguém refaz o login com código por SMS e um computador fica ligado. (B) encerrar: some a tela e os alertas dela; o saldo é visto no site da Lalamove.
- Recomendação: A por três meses, medindo quem usa; se ninguém abrir, B.
- Etapas bloqueadas: E055, E174, E188
- Se não houver resposta: a leitura segue parada e o alerta de sessão continua.

**D16 — Aprova um segundo ambiente só para testes?**

- Itens afetados: 293, 292, OBS-N-06, 291, 180, 700, 318
- Opções: (A) sim: custo mensal de mais um projeto no Supabase (valor a confirmar na contratação). (B) não: os testes automáticos e as prévias seguem na produção.
- Recomendação: A. É o que destrava os testes com login e a prova do contrato da Lalamove.
- Etapas bloqueadas: E089–E092, E188
- Se não houver resposta: E088 é feita; os testes continuam como estão, com a regra da prévia escrita.

**D17 — Podemos criar contas só de teste, uma por papel?**

- Itens afetados: 58, 242, OBS-E-09, 340, 602
- Opções: (A) sim, no ambiente de teste, com senha guardada nos segredos do GitHub. (B) não: os testes com login seguem pulados.
- Recomendação: A.
- Etapas bloqueadas: E093, E094
- Se não houver resposta: os testes ficam prontos e pulados.

**D18 — Quer pagar por um assistente de IA para rotas e pedidos?**

- Itens afetados: 298
- Opções: (A) não agora: o botão some hoje e o código sai. (B) sim: provedor pago por uso, com teto.
- Recomendação: A. A auditoria registra que ele sempre responde com erro, por falta de chave.
- Etapas bloqueadas: E009, E172
- Se não houver resposta: o botão continua visível e dando erro.

**D19 — Alguém ainda pede entrega pelo n8n?**

- Itens afetados: 881, 879, 315, 839, OBS-I-01, 880, 401, 882, OBS-I-02
- Opções: (A) ninguém: aposentar os cinco fluxos. (B) alguém usa: corrigir e proteger os fluxos antes, cerca de uma semana.
- Recomendação: A. Nada nos sistemas versionados chama esses fluxos.
- Etapas bloqueadas: E070, E071
- Se não houver resposta: manter os fluxos desligados e não apagar nada.

**D20 — Podemos revogar de vez o acesso ao Bitrix24 e apagar o arquivo dele no banco?**

- Itens afetados: 197, 877, 784
- Opções: (A) revogar e apagar, com cópia: 4 registros antigos. (B) só revogar.
- Recomendação: A.
- Etapas bloqueadas: E178, E179
- Se não houver resposta: o código é limpo (E177); acesso e arquivo ficam.

**D21 — Motorista rejeitado ou bloqueado com pedido em andamento: o que acontece? E a avaliação automática fica ligada?**

- Itens afetados: OBS-F-01, 842, OBS-E-08
- Opções: (A) avisar o operador e deixar a troca a um clique. (B) trocar sozinho. (C) só bloquear para os próximos. Avaliação automática: ligada ou desligada.
- Recomendação: A, com o motorista bloqueado para os próximos pedidos, e avaliação automática desligada, como já registrado.
- Etapas bloqueadas: E017–E020, E034
- Se não houver resposta: nada muda: ele segue com a carga e o fornecedor é avisado.

**D22 — Quem pode cancelar e editar pedido, ver telefone inteiro, eventos e sessão da Lalamove?**

- Itens afetados: 124, 863, 859, 860, 796
- Opções: (A) operador cancela e edita; telefone inteiro só para quem opera; sessão só do administrador; acesso por papel. (B) cancelar e editar exigem gerente: mais controle, mais espera. (C) permissão uma a uma: semanas de trabalho.
- Recomendação: A.
- Etapas bloqueadas: E097–E100, E106, E107
- Se não houver resposta: a matriz é escrita (E096) e nada muda no acesso.

**D23 — Exigimos o segundo fator também para permissões, mensagens e mapas, e senha mais forte para todos?**

- Itens afetados: OBS-G-04, 855, OBS-G-03, OBS-G-02, 257, OBS-P-03
- Opções: (A) sim: senha nova com 10 caracteres, letras e números, e recusa de senha vazada se o plano permitir. (B) só o que já existe.
- Recomendação: A, pedindo o segundo fator ao salvar.
- Etapas bloqueadas: E101–E104, E108
- Se não houver resposta: as telas que já exigem ganham mensagem clara; o resto fica como está.

**D24 — Podemos usar serviços de aviso de queda e de erro, começando no plano gratuito? Quem recebe?**

- Itens afetados: 407, 406
- Opções: (A) os dois gratuitos: um dia de trabalho, sem custo até o limite. (B) só o de queda. (C) nenhum: a queda é descoberta por quem usa.
- Recomendação: A.
- Etapas bloqueadas: E057–E059
- Se não houver resposta: nada é contratado.

**D25 — Quem é acionado quando o sistema cai e quem avisa equipe e clientes?**

- Itens afetados: 708, 709
- Opções: (A) duas pessoas e um decisor, com lista privada. (B) uma pessoa só: mais simples e frágil.
- Recomendação: A.
- Etapas bloqueadas: E061
- Se não houver resposta: o documento fica com os papéis em branco.

**D26 — Podemos registrar quais telas a equipe usa, sem conteúdo digitado?**

- Itens afetados: 303, 512, 661, 662, 664, 665, 666, 667, 670, 663, 669, 683, 330, 672, 673, 668, 674, 675, 686, 685, 671
- Opções: (A) sim, com testes A/B desligados e revisão mensal. (B) sim, com A/B: com poucos usuários prova pouco. (C) não.
- Recomendação: A, e sem botão de opinião até haver quem leia.
- Etapas bloqueadas: E165–E171
- Se não houver resposta: a Onda 9 de medição não começa; a PR #1745 fica parada.

**D27 — No celular, deixamos só um botão Voltar e dispensamos o gesto de arrastar?**

- Itens afetados: 368, 468, 329
- Opções: (A) sim: o Início volta a ser fixo. (B) manter os três.
- Recomendação: A.
- Etapas bloqueadas: E068
- Se não houver resposta: os três botões continuam.

**D28 — O mapa grátis sem garantia sai das opções?**

- Itens afetados: 203
- Opções: (A) retirar: Google e Mapbox já atendem. (B) pagar um fornecedor. (C) manter, com risco de bloqueio sem aviso.
- Recomendação: A.
- Etapas bloqueadas: E069
- Se não houver resposta: fica como está, com o aviso atual.

**D29 — Autoriza o pacote de melhorias da esteira que confere cada mudança?**

- Itens afetados: 300, 17, 891, 67, 208, 820, 206, 710, 873, 872, 817, 870, OBS-H-01, 600, 582, 603
- Opções: (A) sim: mais travas obrigatórias, mesma versão da produção e alguns minutos a mais por mudança; banco com um clique seu. (B) só as travas de banco. (C) nada.
- Recomendação: A. O comentário automático na PR é o único dispensável.
- Etapas bloqueadas: E115–E122
- Se não houver resposta: as travas continuam avisando sem impedir.

**D30 — Podemos voltar a limpar sozinhos os registros antigos?**

- Itens afetados: 64, OBS-N-03, 177
- Opções: (A) sim: recusas com mais de 90 dias, eventos com mais de 180, alertas resolvidos com mais de 180 e os cerca de 1.500 alertas antigos marcados como resolvidos. (B) limpar à mão. (C) guardar tudo.
- Recomendação: A.
- Etapas bloqueadas: E053, E054
- Se não houver resposta: as tabelas seguem crescendo.

**D31 — Se um erro apagar dados, quantos dias aceitamos perder?**

- Itens afetados: 273, 319
- Opções: (A) até 1 dia: rotina atual, confirmando o que o plano do Supabase cobre. (B) minutos: exige plano com restauração por horário, pago.
- Recomendação: confirmar a cobertura (E186) e ficar em A enquanto o volume for este.
- Etapas bloqueadas: E187
- Se não houver resposta: só a leitura do painel é feita.

**D32 — A lista de IPs e países vale para o sistema inteiro ou só para criar e avaliar entregas?**

- Itens afetados: 198, 276
- Opções: (A) só entregas, como hoje. (B) tudo: mais fechado, com risco de barrar a própria equipe. Firewall da Vercel: ligar só o que o plano já inclui.
- Recomendação: A, sem pagar firewall agora.
- Etapas bloqueadas: E108, E109
- Se não houver resposta: vale A, com a tela dizendo isso.

**D33 — Quem é a pessoa responsável pelos dados pessoais e qual o canal para o titular?**

- Itens afetados: 101
- Opções: (A) alguém da empresa, com caixa própria. (B) escritório de fora, com custo mensal.
- Recomendação: A.
- Etapas bloqueadas: E022
- Se não houver resposta: o documento segue com o nome em branco.

**D34 — Responde a até dez perguntas sobre prazos, limites e quem aprova o quê?**

- Itens afetados: 327
- Opções: (A) sim, com resposta sugerida para cada uma: cerca de meia hora. (B) manter as regras só no código.
- Recomendação: A.
- Etapas bloqueadas: E175
- Se não houver resposta: as perguntas ficam prontas e sem resposta.

**D35 — Podemos encerrar o que não compensa neste volume?**

- Itens afetados: 717, 720, 721, 722, 344, 723, 75
- Opções: (A) encerrar com gatilho para reabrir: filas separadas, partição, cache pago, várias empresas, plano de US$ 599 por mês, API para terceiros e as etapas abertas do plano de telas. (B) escolher algum para fazer.
- Recomendação: A. Em 22/12 o banco tinha cerca de 169 MB e 1 trabalho pendente na fila.
- Etapas bloqueadas: E189, E197
- Se não houver resposta: os itens continuam abertos no inventário.

**D36 — Três funções prontas pela metade: ver a posição do motorista, reprocessar evento e fila quando a Lalamove cai. Ligar ou tirar?**

- Itens afetados: OBS-G-06, OBS-E-05, 192
- Opções: (A) posição: ligar com intervalo de 60 s; reprocessar: tirar; queda: avisar e guardar o rascunho. (B) construir as três por completo: semanas.
- Recomendação: A.
- Etapas bloqueadas: E011, E067
- Se não houver resposta: só o aviso de queda com rascunho é feito.

**D37 — A operação ganha com uma corrida para várias entregas?**

- Itens afetados: OBS-N-05
- Opções: (A) não agora: tirar da tela a sugestão. (B) sim: projeto próprio, depois dos primeiros pedidos reais.
- Recomendação: A, revendo após 30 dias de operação.
- Etapas bloqueadas: E173
- Se não houver resposta: a tela continua sugerindo o que o sistema não faz.

**D38 — Podemos apagar tabelas vazias, funções sem uso, branches já incorporadas e a conta de teste?**

- Itens afetados: 783, 788, 705, OBS-G-01, OBS-E-04, OBS-E-15
- Opções: (A) sim, com cópia ou marca de cada coisa. (B) manter: sem risco e com mais confusão.
- Recomendação: A.
- Etapas bloqueadas: E180–E182, E184, E185
- Se não houver resposta: só o levantamento é feito.

**D39 — A Lalamove cobra taxa para trocar o motorista?**

- Itens afetados: 502
- Opções: (A) perguntar ao contato comercial. (B) só retirar da tela a frase que promete o mesmo valor.
- Recomendação: fazer B já e A quando houver resposta.
- Etapas bloqueadas: nenhuma por inteiro; E014 segue com o passo seguro
- Se não houver resposta: a frase sai e nenhuma promessa entra no lugar.

**D40 — No WhatsApp da logística, "cancelar" deixa de descadastrar o motorista? E por quanto tempo o Zapp guarda os avisos?**

- Itens afetados: 353, 386, 352, 692, 394, 391, 396, 540
- Opções: (A) deixa de descadastrar só na logística; avisos entregues saem em 30 dias e detalhes em 90. (B) mudar também nas campanhas.
- Recomendação: A.
- Etapas bloqueadas: E141, E144
- Se não houver resposta: "cancelar" segue descadastrando e nada é limpo.

## 4. Regras globais de execução

1. Uma etapa por vez por agente. Marque a etapa como "em andamento — <agente> — <data/hora>" no CSV antes de começar; não pegue etapa já marcada por outro.
2. Antes de começar: liste as PRs abertas no repositório. Se existir PR aberta tocando os mesmos arquivos, **pare e reporte**. Não trabalhe em cima dela.
3. Branch nova a partir da base atualizada, com nome único. Nunca commit na branch base. Nunca escreva em branch de outro agente. **Padrão neste repositório:** `claude/<tipo>-p200-E<NNN>-<slug>-<AAMMDD-HHMM>`. O `p200` é obrigatório porque outros planos daqui (design, navegação, telas, mapas, mensageria) também numeram etapas.
4. Diff mínimo: só o que a etapa pede. Achou outro problema? Anote em "Achados fora de escopo" (seção 9). Não corrija.
5. Commits curtos com prefixo do tipo e assunto de 10 letras ou mais, sem ponto final. PR com: etapa (`P200 E<NNN>`), IDs da auditoria, o que mudou e o que foi verificado de verdade.
6. Risco R3 (DDL, deleção, RLS, segredo, CI, infra, custo, arquitetura): abrir PR e **não mergear** sem aprovação humana registrada.
7. Nunca afirmar que testou ou validou algo que não rodou. Se não conseguiu verificar, marque o item como `não verificado — motivo`.
8. Ao concluir: marque os checkboxes, anexe evidências, atualize o inventário e o status da etapa (`✅ concluída` / `⛔ bloqueada — motivo` / `↩️ revertida`).
9. Respeite as RESTRIÇÕES DO DONO; elas prevalecem sobre este plano.
10. O item 🔄 do checklist vem primeiro: reabra a evidência na `main` do dia. Se a lacuna já foi resolvida, feche a etapa como "resolvido por terceiros", com a prova.
11. Travou: marque a etapa como bloqueada com o motivo e pare. Não pule para outra etapa nem amplie o escopo.
12. Item com "detalhe reservado": o repositório é público, então parta da linha do item em `itens.csv` e do anexo citado na matriz, e registre achados em local privado do dono.

**Restrições do dono**

- Nunca commitar em `main`; branch nova criada na sessão; PR sempre.
- Merge aqui publica o site (Vercel) e as edge functions: é produção.
- DDL ou migration em produção, CI/workflows, segredos, Dockerfile/stack, deleção de dado e mudança de arquitetura ou de custo só com aprovação dele.
- Segredo nunca entra em código, commit ou resposta.
- Pronto = PR mergeada + deploy confirmado + comportamento verificado em produção. Faltou um, a etapa não está concluída.

**Particularidades deste repositório**

- O repositório é público: nada de detalhe de falha aberta, telefone, nome de pessoa ou e-mail pessoal em PR, commit ou neste plano; cite o ID.
- Checks obrigatórios da `main` em 25/12: `lint-and-typecheck`, `test`, `build`, `security`, `Deno Contract Tests`, `E2E (Playwright)`, `Guarda AGENTS.md / docs/agentes`, `SQL Geo Trigger Tests`, `Geo geometry SQL tests`, `Geo trigger SQL tests`.
- Migration: arquivo novo em `supabase/migrations/`; aplicar pelo workflow "Apply Migrations" depois da aprovação; um robô atualiza `supabase/migrations-ledger.txt`. Duas etapas de banco nunca andam juntas, para não disputar a ordem.
- Edge function: o merge dispara o workflow "Deploy Edge Functions"; registre o id do run. Site: confira na Vercel, projeto `lalamove-v2`, o deploy `READY` com o SHA.
- Mudou workflow? Regere `docs/ci/README.md` com `node scripts/ci/render-workflow-docs.mjs`; a esteira reprova se divergir.
- Arquivos em `docs/agentes/` não podem encolher mais de 30%: a esteira reprova.
- Etapas com **Repositório: Zapp_Web_V2** são feitas em `adm01-debug/Zapp_Web_V2`, com as regras de lá. Antes de começar, confira no plano e nas PRs do Zapp se a mesma mudança já está em andamento.
- O inventário é a `matriz_rastreabilidade.md`. Ela e o `plano_200_etapas.csv` são atualizados na mesma PR da etapa, só nas linhas dela.

## 5. Mapa de ondas

| Onda | Objetivo | Etapas | Depende de | Paralelismo |
|---|---|---|---|---|
| Preparação | confirmar o ponto de partida antes de mexer em qualquer coisa | E001–E005 (5) | — | sequencial |
| Onda 1 | a tela para de prometer ou afirmar o que não acontece, e nada vence sem aviso | E006–E023 (18) | E001 | 17 com par indicado na etapa; sequenciais: E023 |
| Onda 2 | os números, o histórico e as preferências mostrados são os reais | E024–E040 (17) | E002, E012, E015, E016, E019 | 16 com par indicado na etapa; sequenciais: E040 |
| Onda 3 | avisos, alertas e rotinas automáticas funcionam e avisam quando param | E041–E062 (22) | E002, E003, E023, E031, E032 | 21 com par indicado na etapa; sequenciais: E062 |
| Onda 4 | o que foi construído e não ligado passa a funcionar ou sai, e as telas ficam mais simples | E063–E077 (15) | E004, E011–E014, E020, E023, E025, E026, E028, E035, E036, E050, E055 | 14 com par indicado na etapa; sequenciais: E077 |
| Onda 5 | chaves, mapas e um ambiente de teste separado, que destravam o resto | E078–E095 (18) | E001, E003, E004, E007 | 17 com par indicado na etapa; sequenciais: E095 |
| Onda 6 | cada pessoa vê e muda só o que deve, e nenhuma mudança entra sem passar pelas travas | E096–E126 (31) | E001, E002, E004, E006–E008, E021, E048, E058, E060, E064, E065, E093 | 30 com par indicado na etapa; sequenciais: E126 |
| Onda 7 | a mensagem certa sai para o motorista, volta com recibo e não se repete | E127–E154 (28) | E050, E059, E060, E111 | 27 com par indicado na etapa; sequenciais: E154 |
| Onda 8 | o primeiro pedido real acontece acompanhado e o uso cresce em passos medidos | E155–E164 (10) | E062, E078, E082, E084, E095, E148–E150, E154 | 7 com par indicado na etapa; sequenciais: E155, E156, E164 |
| Onda 9 | medir o uso das telas e fazer só o que o dono aprovar de novo | E165–E176 (12) | E001, E009, E055, E094, E096, E156 | 11 com par indicado na etapa; sequenciais: E176 |
| Onda 10 | sai do banco e do repositório o que ninguém usa, com cópia e aprovação | E177–E190 (14) | E001, E002, E070, E088, E105, E115, E174 | 13 com par indicado na etapa; sequenciais: E190 |
| Fechamento | documentos dizem a verdade e nenhum item fica sem destino | E191–E200 (10) | E065, E096, E122, E170, E179, E190 | sequencial |

Uma etapa só começa quando as dependências dela fecharam. Ondas diferentes podem andar ao mesmo tempo se a coluna "Depende de" permitir. A última etapa das ondas 1 a 10 é a verificação da onda.

### Dependências por onda

Linha cheia: dependência dentro da onda. Linha tracejada: etapa de outra onda.

**Preparação**

```mermaid
graph LR
  E001["E001 Reconferir a main, as PRs abertas e o…"]
  E002["E002 Recuperar a leitura do banco de produção e…"]
  E003["E003 Conferir quais segredos existem nas edge…"]
  E004["E004 Ler o estado do n8n, da Vercel e do…"]
  E005["E005 Abrir em produção as seis telas ligadas em…"]
  E001 --> E002
  E002 --> E003
  E001 --> E004
  E001 --> E005
```

**Onda 1**

```mermaid
graph LR
  E006["E006 Adiar o fim da versão antiga da API interna…"]
  E007["E007 Corrigir os avisos falsos nas telas de…"]
  E008["E008 Confirmar 'salvo' só quando o banco gravou"]
  E009["E009 Esconder o assistente de IA que sempre dá…"]
  E010["E010 Fazer 'Solicitar acesso' chegar a alguém"]
  E011["E011 Tirar o botão 'Reprocessar' que não…"]
  E012["E012 Mostrar em menus, atalhos e painel só o que…"]
  E013["E013 Deixar alcançar o motorista além do 50º na…"]
  E014["E014 Corrigir as mensagens do detalhe do pedido…"]
  E015["E015 Avisar com clareza quando a Lalamove…"]
  E016["E016 Provar e corrigir a gravação na fila de…"]
  E017["E017 Preparar a decisão sobre motorista já…"]
  E018["E018 Aplicar a decisão de motorista já aprovado…"]
  E019["E019 Não avisar o fornecedor quando o motorista…"]
  E020["E020 Oferecer 'Trocar motorista' ao rejeitar…"]
  E021["E021 Parar de enviar à Lalamove dados internos…"]
  E022["E022 Publicar quem cuida dos dados pessoais e…"]
  E023["E023 Verificar a Onda 1 em produção"]
  E001 -.-> E006
  E014 --> E015
  E016 --> E017
  E017 --> E018
  E018 --> E020
  E019 --> E020
  E006 --> E023
  E007 --> E023
  E008 --> E023
  E009 --> E023
  E010 --> E023
  E011 --> E023
  E012 --> E023
  E013 --> E023
  E015 --> E023
  E020 --> E023
  E021 --> E023
  E022 --> E023
```

**Onda 2**

```mermaid
graph LR
  E024["E024 Calcular pontualidade sem transformar 'sem…"]
  E025["E025 Mostrar 'sem dados' e traço, em vez de 0% e…"]
  E026["E026 Contar todos os registros em Analytics e…"]
  E027["E027 Criar no banco a contagem de incidentes por…"]
  E028["E028 Usar a contagem do banco na lista de…"]
  E029["E029 Criar o lugar certo para guardar o provedor…"]
  E030["E030 Gravar a origem certa da coordenada e o…"]
  E031["E031 Na sincronização, gravar o status original…"]
  E032["E032 Impedir que evento repetido ou sem mudança…"]
  E033["E033 Corrigir a regra de risco que lê vazio como…"]
  E034["E034 Respeitar a chave que desliga a avaliação…"]
  E035["E035 Fazer idioma e acessibilidade valerem em…"]
  E036["E036 Perguntar antes de sair também pela busca…"]
  E037["E037 Fazer o Voltar recuar uma etapa dentro do…"]
  E038["E038 Preparar a retirada dos pedidos e…"]
  E039["E039 Apagar os pedidos e motoristas de teste da…"]
  E040["E040 Verificar a Onda 2 em produção"]
  E024 --> E025
  E025 --> E028
  E027 --> E028
  E029 --> E030
  E030 --> E031
  E019 -.-> E032
  E016 -.-> E033
  E012 -.-> E036
  E015 -.-> E037
  E002 -.-> E038
  E038 --> E039
  E026 --> E040
  E028 --> E040
  E031 --> E040
  E032 --> E040
  E033 --> E040
  E034 --> E040
  E035 --> E040
  E036 --> E040
  E037 --> E040
  E039 --> E040
```

**Onda 3**

```mermaid
graph LR
  E041["E041 Fazer o aviso de mapa sair e dizer quando…"]
  E042["E042 Cadastrar o e-mail da empresa e quem recebe…"]
  E043["E043 Ligar os avisos de falha de integração e de…"]
  E044["E044 Provar que o alerta não atendido sobe de…"]
  E045["E045 Destravar a previsão de chegada e só gastar…"]
  E046["E046 Guardar a posição recebida do motorista…"]
  E047["E047 Descobrir de onde vieram 657 buscas de…"]
  E048["E048 Preparar a fila: trabalho travado aparece e…"]
  E049["E049 Pôr prazo nas chamadas entre funções do…"]
  E050["E050 Responder à Lalamove sem esperar o envio ao…"]
  E051["E051 Fazer o alerta de 'webhook em silêncio'…"]
  E052["E052 Registrar na Lalamove o endereço que recebe…"]
  E053["E053 Ligar a limpeza automática de avisos da…"]
  E054["E054 Resolver os cerca de 1.500 alertas antigos…"]
  E055["E055 Religar a leitura de carteira e o aviso de…"]
  E056["E056 Medir tempo e erro das chamadas ao portal…"]
  E057["E057 Pôr um vigia de fora que avisa se o sistema…"]
  E058["E058 Capturar no serviço escolhido os erros que…"]
  E059["E059 Capturar também os erros das três funções…"]
  E060["E060 Fazer o painel de saúde funcionar em…"]
  E061["E061 Escrever quem é acionado e quem avisa…"]
  E062["E062 Verificar a Onda 3 em produção"]
  E003 -.-> E042
  E041 --> E043
  E042 --> E043
  E043 --> E044
  E031 -.-> E046
  E045 --> E046
  E002 -.-> E047
  E041 --> E049
  E045 --> E049
  E032 -.-> E050
  E048 --> E050
  E049 --> E050
  E050 --> E052
  E051 --> E052
  E048 --> E053
  E053 --> E054
  E051 --> E055
  E042 --> E057
  E023 -.-> E058
  E041 --> E059
  E049 --> E059
  E058 --> E059
  E044 --> E062
  E046 --> E062
  E047 --> E062
  E052 --> E062
  E054 --> E062
  E055 --> E062
  E056 --> E062
  E057 --> E062
  E059 --> E062
  E060 --> E062
  E061 --> E062
```

**Onda 4**

```mermaid
graph LR
  E063["E063 Remover componentes de tela que nenhuma…"]
  E064["E064 Remover funções de tela sem uso e marcar as…"]
  E065["E065 Apagar regras, roteador e restos de proxy…"]
  E066["E066 Ligar os tipos do barramento e tirar restos…"]
  E067["E067 Decidir e executar: ver a posição do…"]
  E068["E068 Deixar um só botão Voltar no celular e…"]
  E069["E069 Tirar as duas opções de mapa grátis sem…"]
  E070["E070 Desligar os fluxos antigos do n8n e tirar…"]
  E071["E071 Retirar do repositório os fluxos e o…"]
  E072["E072 Oferecer 'Tentar de novo' nas falhas de…"]
  E073["E073 Levar as ações principais de cinco telas…"]
  E074["E074 Dividir a tela de Aprovações, a maior do…"]
  E075["E075 Dividir as outras quatro telas acima de 500…"]
  E076["E076 Juntar num cartão a saúde da conexão com a…"]
  E077["E077 Verificar a Onda 4 em produção"]
  E023 -.-> E063
  E035 -.-> E064
  E063 --> E064
  E013 -.-> E065
  E050 -.-> E065
  E014 -.-> E067
  E012 -.-> E068
  E036 -.-> E068
  E004 -.-> E070
  E070 --> E071
  E011 -.-> E072
  E026 -.-> E072
  E025 -.-> E073
  E028 -.-> E073
  E020 -.-> E074
  E072 --> E075
  E073 --> E075
  E074 --> E075
  E055 -.-> E076
  E072 --> E076
  E064 --> E077
  E065 --> E077
  E066 --> E077
  E067 --> E077
  E068 --> E077
  E069 --> E077
  E071 --> E077
  E075 --> E077
  E076 --> E077
```

**Onda 5**

```mermaid
graph LR
  E078["E078 Registrar plano, cartão, limites e avisos…"]
  E079["E079 Cadastrar no servidor a chave própria do…"]
  E080["E080 Restringir a chave pública do mapa aos…"]
  E081["E081 Fechar a troca da chave do mapa: automática…"]
  E082["E082 Conferir projeto, avisos de gasto, tetos e…"]
  E083["E083 Mapa visual do Google: configurar a chave…"]
  E084["E084 Pôr o Google como reserva automática do mapa"]
  E085["E085 Montar a lista de chaves a trocar e a ordem…"]
  E086["E086 Trocar as chaves da Lalamove, do Google…"]
  E087["E087 Trocar as chaves do banco numa janela…"]
  E088["E088 Fazer o banco ser recriado do zero sem erro"]
  E089["E089 Criar o ambiente separado para testes"]
  E090["E090 Impedir que chave de teste e endereço de…"]
  E091["E091 Apontar os testes automáticos e a prévia…"]
  E092["E092 Trocar os exemplos inventados por respostas…"]
  E093["E093 Testar o sistema toda noite com uma conta…"]
  E094["E094 Comparar a aparência do Painel e de Pedidos…"]
  E095["E095 Verificar a Onda 5"]
  E003 -.-> E079
  E078 --> E079
  E079 --> E080
  E007 -.-> E081
  E079 --> E081
  E082 --> E083
  E079 --> E084
  E082 --> E084
  E003 -.-> E085
  E085 --> E086
  E086 --> E087
  E001 -.-> E088
  E088 --> E089
  E089 --> E090
  E004 -.-> E091
  E089 --> E091
  E090 --> E092
  E091 --> E093
  E093 --> E094
  E080 --> E095
  E081 --> E095
  E083 --> E095
  E084 --> E095
  E087 --> E095
  E092 --> E095
  E094 --> E095
```

**Onda 6**

```mermaid
graph LR
  E096["E096 Escrever a tabela de quem pode o quê"]
  E097["E097 Aplicar o papel mínimo para cancelar e…"]
  E098["E098 Alinhar as telas de permissões e da…"]
  E099["E099 Preparar a regra única de papel mínimo no…"]
  E100["E100 Aplicar a regra única de papel mínimo"]
  E101["E101 Pedir o segundo fator onde o banco já o…"]
  E102["E102 Preparar a exigência de segundo fator nas…"]
  E103["E103 Aplicar o segundo fator nas demais…"]
  E104["E104 Endurecer a conferência de papel comum das…"]
  E105["E105 Testar as regras de acesso das oito tabelas…"]
  E106["E106 Decidir a leitura de telefones e preparar o…"]
  E107["E107 Passar as telas para a leitura decidida e…"]
  E108["E108 Ligar as proteções de painel: senha forte…"]
  E109["E109 Aplicar a lista de IPs e países onde o dono…"]
  E110["E110 Fazer o banco, e não o computador do…"]
  E111["E111 Fazer o banco recusar status de mensagem…"]
  E112["E112 Liberar o cabeçalho de versão e fazer a…"]
  E113["E113 Fazer as rotinas do banco pedirem a versão…"]
  E114["E114 Tornar a versão nova o padrão depois de 30…"]
  E115["E115 Tornar obrigatórias as travas de migration…"]
  E116["E116 Conferir tipos nos testes das funções e…"]
  E117["E117 Fazer o inventário e o custo da esteira se…"]
  E118["E118 Usar na esteira a mesma versão do Node da…"]
  E119["E119 Exigir confirmação para mudar o banco e…"]
  E120["E120 Acusar mudança de permissão, de estrutura…"]
  E121["E121 Acusar arquivo e função que ninguém usa"]
  E122["E122 Medir a velocidade das telas e resumir o…"]
  E123["E123 Trocar testes que só leem texto por testes…"]
  E124["E124 Testar papéis, passkey e redefinição de…"]
  E125["E125 Testar a autorização das sete funções sem…"]
  E126["E126 Verificar a Onda 6 em produção"]
  E002 -.-> E096
  E021 -.-> E097
  E096 --> E097
  E096 --> E098
  E096 --> E099
  E099 --> E100
  E008 -.-> E101
  E096 --> E102
  E101 --> E102
  E102 --> E103
  E100 --> E104
  E100 --> E105
  E103 --> E105
  E096 --> E106
  E106 --> E107
  E004 -.-> E108
  E058 -.-> E108
  E004 -.-> E109
  E007 -.-> E109
  E001 -.-> E110
  E048 -.-> E111
  E006 -.-> E112
  E060 -.-> E112
  E112 --> E113
  E113 --> E114
  E001 -.-> E115
  E115 --> E116
  E004 -.-> E118
  E116 --> E118
  E001 -.-> E120
  E002 -.-> E120
  E064 -.-> E121
  E118 --> E121
  E121 --> E122
  E065 -.-> E123
  E093 -.-> E124
  E104 --> E125
  E116 --> E125
  E097 --> E126
  E098 --> E126
  E105 --> E126
  E107 --> E126
  E108 --> E126
  E109 --> E126
  E110 --> E126
  E111 --> E126
  E114 --> E126
  E117 --> E126
  E119 --> E126
  E120 --> E126
  E122 --> E126
  E123 --> E126
  E124 --> E126
  E125 --> E126
```

**Onda 7**

```mermaid
graph LR
  E127["E127 Mandar motorista pela entrada que aceita…"]
  E128["E128 Entender os códigos de recusa do Zapp e…"]
  E129["E129 Não mandar SMS quando não se sabe se o…"]
  E130["E130 Mandar o texto quando a imagem falhar e o…"]
  E131["E131 Fazer o aviso interno chegar ao grupo do…"]
  E132["E132 Aceitar celular sem o nono dígito e tirar o…"]
  E133["E133 Ligar a resposta do motorista à conversa…"]
  E134["E134 Ensinar o motorista a sair já na primeira…"]
  E135["E135 Testar a ligação com o Zapp a cada 5 minutos"]
  E136["E136 Unificar o contrato com o Zapp e reescrever…"]
  E137["E137 Zapp: enviar uma vez só por identificador…"]
  E138["E138 Zapp: identificar cada sistema por chave e…"]
  E139["E139 Zapp: limitar volume, ritmo e tamanho dos…"]
  E140["E140 Zapp: não enviar a quem pediu para sair…"]
  E141["E141 Zapp: criar a fila de avisos de volta para…"]
  E142["E142 Zapp: devolver ao Lalamove o recibo…"]
  E143["E143 Zapp: devolver a resposta do motorista, com…"]
  E144["E144 Zapp: avisar quando a linha cai, quando…"]
  E145["E145 Zapp: identificar o motorista e manter o…"]
  E146["E146 Zapp: mostrar entrega e avisos parados por…"]
  E147["E147 Mostrar o pedido ao lado da conversa no Zapp"]
  E148["E148 Ligar os dois sistemas com as chaves de…"]
  E149["E149 Pôr no ar a linha, a fila e a mensagem de…"]
  E150["E150 Aprovar os 12 textos que o motorista recebe"]
  E151["E151 Registrar o provedor de SMS e criar o preço…"]
  E152["E152 Registrar o custo de cada SMS, respeitar o…"]
  E153["E153 Ligar o provedor de SMS contratado e provar…"]
  E154["E154 Verificar a Onda 7 com número interno, de…"]
  E050 -.-> E127
  E127 --> E128
  E128 --> E129
  E059 -.-> E130
  E129 --> E130
  E130 --> E131
  E128 --> E132
  E131 --> E132
  E111 -.-> E133
  E129 --> E134
  E060 -.-> E135
  E129 --> E135
  E133 --> E136
  E136 --> E137
  E137 --> E138
  E138 --> E139
  E139 --> E140
  E137 --> E141
  E141 --> E142
  E133 --> E143
  E142 --> E143
  E143 --> E144
  E143 --> E145
  E144 --> E146
  E145 --> E147
  E132 --> E148
  E138 --> E148
  E142 --> E148
  E138 --> E149
  E111 -.-> E151
  E129 --> E152
  E130 --> E152
  E151 --> E152
  E130 --> E153
  E148 --> E153
  E152 --> E153
  E134 --> E154
  E135 --> E154
  E140 --> E154
  E146 --> E154
  E147 --> E154
  E149 --> E154
  E150 --> E154
  E153 --> E154
```

**Onda 8**

```mermaid
graph LR
  E155["E155 Montar a lista de conferência do primeiro…"]
  E156["E156 Fazer e acompanhar o primeiro pedido real"]
  E157["E157 Provar o plano B do mapa: troca manual e…"]
  E158["E158 Medir a busca de endereço com endereços…"]
  E159["E159 Rodar uma semana em modo de ensaio, sem…"]
  E160["E160 Rodar o piloto com um número interno…"]
  E161["E161 Ligar três avisos para motoristas reais por…"]
  E162["E162 Ligar os demais avisos em duas ondas de…"]
  E163["E163 Conferir o custo dos mapas com as faturas"]
  E164["E164 Revisar os 30 dias de operação e fechar o…"]
  E062 -.-> E155
  E095 -.-> E155
  E148 -.-> E156
  E155 --> E156
  E084 -.-> E157
  E156 --> E157
  E082 -.-> E158
  E156 --> E158
  E150 -.-> E159
  E156 --> E159
  E154 -.-> E160
  E159 --> E160
  E149 -.-> E161
  E160 --> E161
  E161 --> E162
  E078 -.-> E163
  E082 -.-> E163
  E156 --> E163
  E157 --> E164
  E158 --> E164
  E162 --> E164
  E163 --> E164
```

**Onda 9**

```mermaid
graph LR
  E165["E165 Criar no banco a medição de uso das telas…"]
  E166["E166 Registrar trocas de tela, voltas e becos…"]
  E167["E167 Medir tempo das tarefas, funil do pedido e…"]
  E168["E168 Publicar o painel de navegação com os…"]
  E169["E169 Criar o relatório mensal e o alerta de…"]
  E170["E170 Fazer a primeira revisão mensal e fechar o…"]
  E171["E171 Botão de opinião dentro do sistema: criar…"]
  E172["E172 Assistente de IA: contratar e ligar, ou…"]
  E173["E173 Várias entregas numa corrida: registrar a…"]
  E174["E174 Provar o que o portal da Lalamove só faz…"]
  E175["E175 Levar as regras do negócio ao dono e…"]
  E176["E176 Verificar a Onda 9"]
  E001 -.-> E165
  E165 --> E166
  E166 --> E167
  E167 --> E168
  E168 --> E169
  E094 -.-> E170
  E169 --> E170
  E168 --> E171
  E009 -.-> E172
  E156 -.-> E173
  E055 -.-> E174
  E096 -.-> E175
  E170 --> E176
  E171 --> E176
  E172 --> E176
  E173 --> E176
  E174 --> E176
  E175 --> E176
```

**Onda 10**

```mermaid
graph LR
  E177["E177 Tirar o Bitrix24 dos últimos pontos do…"]
  E178["E178 Revogar o acesso do sistema ao Bitrix24"]
  E179["E179 Fechar o arquivo do Bitrix24 no banco e…"]
  E180["E180 Preparar a retirada de três tabelas e oito…"]
  E181["E181 Retirar do banco as tabelas e funções sem…"]
  E182["E182 Neutralizar dois comandos antigos que só…"]
  E183["E183 Unificar regras de acesso repetidas, se a…"]
  E184["E184 Arquivar as branches antigas cujo conteúdo…"]
  E185["E185 Conferir e excluir a conta de teste já…"]
  E186["E186 Confirmar o que o backup do Supabase cobre"]
  E187["E187 Ajustar a rotina de cópia própria conforme…"]
  E188["E188 Registrar as decisões de fonte única e de…"]
  E189["E189 Encerrar com motivo o que não compensa…"]
  E190["E190 Verificar a Onda 10 em produção"]
  E115 -.-> E177
  E070 -.-> E178
  E177 --> E178
  E088 -.-> E179
  E178 --> E179
  E002 -.-> E180
  E088 -.-> E180
  E180 --> E181
  E088 -.-> E182
  E002 -.-> E183
  E105 -.-> E183
  E001 -.-> E184
  E002 -.-> E185
  E002 -.-> E186
  E186 --> E187
  E174 -.-> E188
  E179 --> E190
  E181 --> E190
  E182 --> E190
  E183 --> E190
  E184 --> E190
  E185 --> E190
  E187 --> E190
  E188 --> E190
  E189 --> E190
```

**Fechamento**

```mermaid
graph LR
  E191["E191 Corrigir as fichas de pendências que dizem…"]
  E192["E192 Atualizar deploy, esteira e mapa do…"]
  E193["E193 Atualizar regras de domínio e o guia da…"]
  E194["E194 Corrigir a descrição do recebimento de…"]
  E195["E195 Tirar o Bitrix24 e o futuro já entregue do…"]
  E196["E196 Marcar como histórico o que descreve o…"]
  E197["E197 Fechar o plano de telas com a conta certa e…"]
  E198["E198 Reconciliar o inventário: todo ID com…"]
  E199["E199 Publicar o relatório final de cobertura"]
  E200["E200 Reauditar só o que foi tocado"]
  E122 -.-> E192
  E065 -.-> E193
  E096 -.-> E193
  E179 -.-> E195
  E193 --> E196
  E170 -.-> E197
  E190 -.-> E198
  E191 --> E198
  E192 --> E198
  E193 --> E198
  E194 --> E198
  E195 --> E198
  E196 --> E198
  E197 --> E198
  E198 --> E199
  E199 --> E200
```

## 6. As 200 etapas

Cada arquivo traz as etapas completas da onda, na ordem de execução. No contexto, a lacuna foi conferida no código em 25/12; entre colchetes está a evidência-chave, que o executor completa no anexo.

| Arquivo | Etapas | Onda |
|---|---|---|
| [etapas/00-preparacao.md](etapas/00-preparacao.md) | E001–E005 | Preparação: confirmar o ponto de partida antes de mexer em qualquer coisa |
| [etapas/01-onda-1-a.md](etapas/01-onda-1-a.md) | E006–E014 | Onda 1: a tela para de prometer ou afirmar o que não acontece, e nada vence sem aviso |
| [etapas/01-onda-1-b.md](etapas/01-onda-1-b.md) | E015–E023 | Onda 1: a tela para de prometer ou afirmar o que não acontece, e nada vence sem aviso |
| [etapas/02-onda-2-a.md](etapas/02-onda-2-a.md) | E024–E032 | Onda 2: os números, o histórico e as preferências mostrados são os reais |
| [etapas/02-onda-2-b.md](etapas/02-onda-2-b.md) | E033–E040 | Onda 2: os números, o histórico e as preferências mostrados são os reais |
| [etapas/03-onda-3-a.md](etapas/03-onda-3-a.md) | E041–E048 | Onda 3: avisos, alertas e rotinas automáticas funcionam e avisam quando param |
| [etapas/03-onda-3-b.md](etapas/03-onda-3-b.md) | E049–E056 | Onda 3: avisos, alertas e rotinas automáticas funcionam e avisam quando param |
| [etapas/03-onda-3-c.md](etapas/03-onda-3-c.md) | E057–E062 | Onda 3: avisos, alertas e rotinas automáticas funcionam e avisam quando param |
| [etapas/04-onda-4-a.md](etapas/04-onda-4-a.md) | E063–E070 | Onda 4: o que foi construído e não ligado passa a funcionar ou sai, e as telas ficam mais simples |
| [etapas/04-onda-4-b.md](etapas/04-onda-4-b.md) | E071–E077 | Onda 4: o que foi construído e não ligado passa a funcionar ou sai, e as telas ficam mais simples |
| [etapas/05-onda-5-a.md](etapas/05-onda-5-a.md) | E078–E086 | Onda 5: chaves, mapas e um ambiente de teste separado, que destravam o resto |
| [etapas/05-onda-5-b.md](etapas/05-onda-5-b.md) | E087–E095 | Onda 5: chaves, mapas e um ambiente de teste separado, que destravam o resto |
| [etapas/06-onda-6-a.md](etapas/06-onda-6-a.md) | E096–E106 | Onda 6: cada pessoa vê e muda só o que deve, e nenhuma mudança entra sem passar pelas travas |
| [etapas/06-onda-6-b.md](etapas/06-onda-6-b.md) | E107–E117 | Onda 6: cada pessoa vê e muda só o que deve, e nenhuma mudança entra sem passar pelas travas |
| [etapas/06-onda-6-c.md](etapas/06-onda-6-c.md) | E118–E126 | Onda 6: cada pessoa vê e muda só o que deve, e nenhuma mudança entra sem passar pelas travas |
| [etapas/07-onda-7-a.md](etapas/07-onda-7-a.md) | E127–E136 | Onda 7: a mensagem certa sai para o motorista, volta com recibo e não se repete |
| [etapas/07-onda-7-b.md](etapas/07-onda-7-b.md) | E137–E146 | Onda 7: a mensagem certa sai para o motorista, volta com recibo e não se repete |
| [etapas/07-onda-7-c.md](etapas/07-onda-7-c.md) | E147–E154 | Onda 7: a mensagem certa sai para o motorista, volta com recibo e não se repete |
| [etapas/08-onda-8.md](etapas/08-onda-8.md) | E155–E164 | Onda 8: o primeiro pedido real acontece acompanhado e o uso cresce em passos medidos |
| [etapas/09-onda-9-a.md](etapas/09-onda-9-a.md) | E165–E170 | Onda 9: medir o uso das telas e fazer só o que o dono aprovar de novo |
| [etapas/09-onda-9-b.md](etapas/09-onda-9-b.md) | E171–E176 | Onda 9: medir o uso das telas e fazer só o que o dono aprovar de novo |
| [etapas/10-onda-10-a.md](etapas/10-onda-10-a.md) | E177–E183 | Onda 10: sai do banco e do repositório o que ninguém usa, com cópia e aprovação |
| [etapas/10-onda-10-b.md](etapas/10-onda-10-b.md) | E184–E190 | Onda 10: sai do banco e do repositório o que ninguém usa, com cópia e aprovação |
| [etapas/11-fechamento.md](etapas/11-fechamento.md) | E191–E200 | Fechamento: documentos dizem a verdade e nenhum item fica sem destino |

## 7. Matriz de rastreabilidade

Em [matriz_rastreabilidade.md](matriz_rastreabilidade.md): os 314 IDs abertos, o que falta em cada um e as etapas que o fecham.

## 8. Apêndice "Excluídos"

Nenhuma função abandonada foi ressuscitada: o Bitrix24 só tem etapas de limpeza (E177 a E179).

- **Resolvidos, conferidos no código em 25/12 (113):** 4, 8, 13, 18, 19, 22, 24, 27, 29, 33, 36, 37, 38, 41, 44, 50, 63, 77, 80, 83, 207, 227, 234, 243, 250, 254, 277, 314, 317, 348, 367, 387, 399, 402, 432, 458, 463, 466, 467, 471, 476, 500, 510, 531, 550, 553, 556, 567, 568, 580, 604, 618, 628, 631, 632, 634, 635, 639, 640, 646, 658, 694, 703, 718, 719, 739, 748, 758, 759, 760, 762, 765, 767, 770, 774, 778, 781, 787, 789, 791, 792, 793, 794, 795, 797, 798, 799, 800, 808, 810, 811, 812, 815, 821, 822, 826, 827, 828, 838, 845, 847, 851, 864, 865, 867, 868, 875, 878, 883, 886, 887, 890, 892.
- **Resolvidos na auditoria e aceitos pela marcação (497):** as demais linhas do `itens.csv` com estado "resolvido": 1–3, 6, 7, 10–12, 14–16, 20, 21, 30–32, 35, 39, 40, 42, 43, 45, 47–49, 51–57, 59–61, 65, 66, 68–74, 76, 78, 79, 81, 82, 84, 86–94, 96–100, 102–107, 109, 111, 114–123, 125–131, 133–149, 152, 155, 156, 160–173, 175, 176, 178, 179, 181, 182, 184, 186–191, 193–196, 201, 202, 204, 209–226, 228–233, 235–241, 244, 245, 247, 248, 251–253, 255, 256, 258, 259, 261, 269, 279, 301, 313, 328, 345, 355–366, 369–379, 381, 403, 408–431, 433–446, 448–457, 459–462, 464, 465, 470, 472–475, 477–499, 501, 503–509, 511, 513, 514, 543–545, 547, 549, 551, 552, 554, 555, 557–561, 564–566, 569, 570, 572, 575–579, 581, 583–589, 591–598, 601, 605–617, 619–627, 629, 630, 636–638, 641, 642, 644, 645, 647–657, 659, 660, 676–682, 688, 689, 697–699, 701, 706, 707, 711, 724, 727–738, 740–747, 749–757, 761, 763, 764, 766, 768, 769, 771–773, 775–777, 779, 780, 782, 785, 786, 801, 802, 804–806, 809, 813, 818, 823, 824, 830, 831, 833–835, 840, 843, 844, 846, 848–850, 852–854, 856, 857, 861, 862, 866, 869, 871, 874, 876, 884, 885, 888, 889.
- **De outro sistema (22):** 199, 200, 260, 296, 297, 320, 321, 322, 323, 324, 325, 341, 342, 343, 404, 405, 562, 563, 712, 713, 714, 715. São do cadastro de produtos (PIM), que saiu deste repositório; seguem no Promo Supply V2 e no Promo Gifts V4. Em 25/12 os itens 714 e 715 ainda não tinham solução no código do Supply.
- **Obsoletos (15):**
  - 346: substituído pelo cadastro de sistemas da porta única do Zapp.
  - 347: trocado por chave por sistema.
  - 349: as duas portas do Zapp enviam na hora, sem fila.
  - 350: sem fila no Zapp não há o que entregar; a repetição é do Lalamove.
  - 383: escopos finos trocados por chave por sistema.
  - 385: só valia para a fila que não será usada.
  - 389: o núcleo comum de envio já existe no Zapp.
  - 447: padronização de formulários: a biblioteca foi removida por falta de uso.
  - 529: o link do mapa já vai em texto.
  - 530: as opções já vão numeradas no texto.
  - 599: reorganização de pastas: as telas já estão agrupadas por assunto.
  - 643: só valeria com o gesto de arrastar (item 329).
  - 684: piloto da navegação: a mudança já foi para todos.
  - 690: nome e telefone do responsável já vão no texto.
  - 704: validador de CPF e CNPJ: nenhuma tela cadastra documento.

## 9. Achados fora de escopo

Espaço dos executores. Registrar aqui o que for encontrado e não estiver em nenhum ID; não corrigir dentro da etapa. O repositório é público: falha de segurança vai para local privado do dono, e aqui fica só o aviso de que existe registro.

| Data | Agente | Etapa em que apareceu | Achado | Arquivo ou evidência |
|---|---|---|---|---|
|  |  |  |  |  |
