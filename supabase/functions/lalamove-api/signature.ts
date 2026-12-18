// Item 187: a formula do HMAC da API mora em `_shared/lalamove/signature.ts`
// para valer em todas as edges da Lalamove. Reexport mantido para imports antigos.
export {
  bodyForSignature,
  canonicalSignatureString,
  hmacSha256Hex,
  generateSignature,
  authorizationHeader,
} from '../_shared/lalamove/signature.ts';
