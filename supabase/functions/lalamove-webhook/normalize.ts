// Item 187: a normalizacao do payload v3 mora em `_shared/lalamove/webhook-payload.ts`
// para qualquer edge da Lalamove reaproveitar a mesma regra. Reexport mantido para
// nao quebrar imports antigos.
export { normalizeLalamoveV3Payload } from '../_shared/lalamove/webhook-payload.ts';
