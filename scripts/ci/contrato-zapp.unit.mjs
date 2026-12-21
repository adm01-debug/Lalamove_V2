import test from 'node:test';
import assert from 'node:assert/strict';

import {
  compararContrato,
  parseConstantesDoPayload,
  parseEnumDoSchema,
  parseEventosDoYaml,
  parseMapaDoYaml,
  parseMapaDeStatusHttp,
  parseVersaoDoCallback,
  parseVersaoDoCanal,
  parseVersaoDoYaml,
  sha256,
} from './contrato-zapp.mjs';

const YAML_OK = `info:
  title: Zapp Messaging API
  version: '1'
webhooks:
  message.status:
          schema:
            properties:
                event:
                  const: message.status
                data:
                  required: [status]
  message.inbound:
          schema:
                event:
                  const: message.inbound
  message.outbound_manual:
          schema:
                event:
                  const: message.outbound_manual

components:
  schemas:
    Status:
      type: string
      enum: [queued, sent, delivered, read, failed, uncertain]
    ErrorCode:
      type: string
      enum:
        - invalid_number
        - expired

x-error-actions:
  description: |
    tabela
  map:
    invalid_number: fallback
    expired: give_up

x-http-status-map:
  description: |
    mapa
  map:
    '401': unauthorized
    '410': expired
`;

const PAYLOAD_OK = `export const CALLBACK_EVENTS = [
  "message.status",
  "message.inbound",
  "message.outbound_manual",
] as const;

export const PROVIDER_STATUSES = [
  "queued",
  "sent",
  "delivered",
  "read",
  "failed",
  "uncertain",
] as const;

export const ERROR_CODE_ACTIONS: Record<string, ErrorAction> = {
  invalid_number: "fallback",
  expired: "give_up",
};
`;

const CANAIS_OK = `export const API_VERSION = "1";

switch (status) {
    case 401:
      return "unauthorized";
    case 410:
      return "expired";
    default:
      return status >= 500 ? "instance_unavailable" : "provider_rejected";
  }
`;

const ENVELOPE = '              required: [event, data]\n';

function comEnvelope(yaml) {
  return yaml.replace(/(schema:\n)/gu, (m) => `${m}${ENVELOPE}`);
}

const base = () => ({
  yaml: comEnvelope(YAML_OK),
  payload: PAYLOAD_OK,
  canais: CANAIS_OK,
});

test('C0: contrato coerente nao gera problema', () => {
  const entrada = base();
  entrada.shaEsperado = sha256(entrada.yaml);
  assert.deepEqual(compararContrato(entrada), []);
});

test('C1: evento documentado que o codigo nao trata reprova', () => {
  const entrada = base();
  entrada.shaEsperado = sha256(entrada.yaml);
  entrada.payload = PAYLOAD_OK.replace('  "message.outbound_manual",\n', '');
  const problemas = compararContrato(entrada);
  assert.ok(problemas.some((p) => p.startsWith('C1')), problemas.join('\n'));
});

test('C2: status novo no YAML sem entrada em PROVIDER_STATUSES reprova', () => {
  const entrada = base();
  entrada.shaEsperado = sha256(entrada.yaml);
  entrada.yaml = entrada.yaml.replace('failed, uncertain]', 'failed, uncertain, bounced]');
  const problemas = compararContrato(entrada);
  assert.ok(problemas.some((p) => p.startsWith('C2')), problemas.join('\n'));
});

test('C3/C4: codigo de erro sem acao correspondente reprova', () => {
  const entrada = base();
  entrada.yaml = entrada.yaml
    .replace('        - expired', '        - expired\n        - bounced')
    .replace('    expired: give_up', '    expired: give_up\n    bounced: alert');
  entrada.shaEsperado = sha256(entrada.yaml);
  const problemas = compararContrato(entrada);
  assert.ok(problemas.some((p) => p.startsWith('C3')), problemas.join('\n'));
  assert.ok(problemas.some((p) => p.startsWith('C4')), problemas.join('\n'));
});

test('C5: mapa status HTTP divergente do switch reprova', () => {
  const entrada = base();
  entrada.shaEsperado = sha256(entrada.yaml);
  entrada.yaml = entrada.yaml.replace("'410': expired", "'410': rate_limited");
  const problemas = compararContrato(entrada);
  assert.ok(problemas.some((p) => p.startsWith('C5')), problemas.join('\n'));
});

test('C6: webhook sem required evento+data reprova', () => {
  const entrada = base();
  entrada.yaml = YAML_OK.replace(
    '                data:\n                  required: [status]',
    '                data:\n                  required: [status]\n              ',
  );
  entrada.shaEsperado = sha256(entrada.yaml);
  const problemas = compararContrato(entrada);
  assert.ok(problemas.some((p) => p.startsWith('C6')), problemas.join('\n'));
});

test('C7: hash do contrato mudou sem bump reprova', () => {
  const entrada = base();
  entrada.shaEsperado = 'a'.repeat(64);
  const problemas = compararContrato(entrada);
  assert.ok(problemas.some((p) => p.startsWith('C7')), problemas.join('\n'));
});

test('C7: hash sentinela e aceito (permite gerar o pin)', () => {
  const entrada = base();
  entrada.shaEsperado = '__HASH__';
  assert.deepEqual(
    compararContrato(entrada).filter((p) => p.startsWith('C7')),
    [],
  );
});

test('C8: X-Api-Version do canal divergente do info.version reprova', () => {
  const entrada = base();
  entrada.shaEsperado = sha256(entrada.yaml);
  entrada.canais = CANAIS_OK.replace('API_VERSION = "1"', 'API_VERSION = "2"');
  entrada.callback = CANAIS_OK.replace('API_VERSION = "1"', 'API_VERSION = "2"');
  const problemas = compararContrato(entrada);
  assert.ok(problemas.some((p) => p.startsWith('C8')), problemas.join('\n'));
});

test('C8: callback sem o header reprova mesmo com o canal correto', () => {
  const entrada = base();
  entrada.shaEsperado = sha256(entrada.yaml);
  entrada.callback = 'export const API_VERSION = 2;\n';
  const problemas = compararContrato(entrada);
  assert.ok(problemas.some((p) => p.startsWith('C8')), problemas.join('\n'));
});

test('C8: YAML sem info.version reprova', () => {
  const entrada = base();
  entrada.yaml = entrada.yaml.replace("  version: '1'\n", '');
  entrada.shaEsperado = sha256(entrada.yaml);
  const problemas = compararContrato(entrada);
  assert.ok(problemas.some((p) => p.startsWith('C8')), problemas.join('\n'));
});

test('parsers: versao do YAML, do canal e do callback', () => {
  assert.equal(parseVersaoDoYaml(YAML_OK), '1');
  assert.equal(parseVersaoDoCanal(CANAIS_OK), '1');
  assert.equal(parseVersaoDoCallback('export const API_VERSION = 1;\n'), '1');
  assert.equal(parseVersaoDoYaml('info:\n  title: x\n'), '');
});

test('parsers: enum inline e em bloco', () => {
  assert.deepEqual(parseEnumDoSchema(YAML_OK, 'Status'), [
    'queued', 'sent', 'delivered', 'read', 'failed', 'uncertain',
  ]);
  assert.deepEqual(parseEnumDoSchema(YAML_OK, 'ErrorCode'), ['invalid_number', 'expired']);
});

test('parsers: eventos, mapas e constantes', () => {
  assert.deepEqual(parseEventosDoYaml(YAML_OK), [
    'message.status', 'message.inbound', 'message.outbound_manual',
  ]);
  assert.deepEqual(parseMapaDoYaml(YAML_OK, 'x-error-actions'), {
    invalid_number: 'fallback',
    expired: 'give_up',
  });
  assert.deepEqual(parseMapaDoYaml(YAML_OK, 'x-http-status-map'), {
    401: 'unauthorized',
    410: 'expired',
  });
  assert.deepEqual(parseMapaDeStatusHttp(CANAIS_OK), { 401: 'unauthorized', 410: 'expired' });
  assert.deepEqual(parseConstantesDoPayload(PAYLOAD_OK).acoes, {
    invalid_number: 'fallback',
    expired: 'give_up',
  });
});