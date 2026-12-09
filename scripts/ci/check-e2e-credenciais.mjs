#!/usr/bin/env node
/**
 * Portão da suíte E2E autenticada (etapas 60 e 185).
 *
 * Antes, um spec que precisava de sessão se declarava pulado em silêncio, e um
 * CI todo verde "provava" que o RBAC autenticado funcionava sem nunca ter
 * rodado. Agora: em CI, sem credencial de papel o job FALHA com a lista do que
 * falta. Fora do CI (máquina de quem desenvolve), só avisa — o spec continua
 * pulando com motivo.
 *
 * Uso: node scripts/ci/check-e2e-credenciais.mjs [--permitir-ausencia]
 */
const PAPEIS = ['admin', 'manager', 'operator', 'viewer'];
const semArgumento = process.argv.includes('--permitir-ausencia');
const emCI = Boolean(process.env.CI) && !semArgumento;

const faltando = PAPEIS.filter((papel) => {
  const sufixo = papel.toUpperCase();
  return !process.env[`E2E_${sufixo}_EMAIL`] || !process.env[`E2E_${sufixo}_PASSWORD`];
});

if (faltando.length === 0) {
  console.log(`E2E autenticado: credenciais presentes para ${PAPEIS.join(', ')}.`);
  process.exit(0);
}

const mensagem =
  `E2E autenticado sem credencial para: ${faltando.join(', ')}. ` +
  'Cadastre E2E_<PAPEL>_EMAIL e E2E_<PAPEL>_PASSWORD (usuário de teste, nunca conta real).';

if (!emCI) {
  console.warn(`${mensagem} Fora do CI: specs autenticados serão pulados.`);
  process.exit(0);
}

console.error(`::error::${mensagem}`);
process.exit(1);
