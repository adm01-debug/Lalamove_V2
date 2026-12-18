/**
 * Fachada unica das mascaras de entrada (etapa 138).
 *
 * Telefone e CEP ja tem modulo proprio (`phone.ts` / `cep.ts`) e continuam
 * sendo a implementacao; aqui so reexportamos, para que os campos de contato,
 * remetente e destinatario importem um caminho so e ninguem reimplemente a
 * formatacao. BRL nasce em `money.ts` porque e a mesma unidade que arredonda
 * centavos no resto do sistema.
 */
export { maskBrazilianPhone, validateBrazilianPhone, isValidPhoneKind, type PhoneValidationResult, type PhoneKind } from './phone';
export { maskCep, sanitizeCep, validateCep, type CepValidation } from './cep';
export { maskBRLInput, parseBRLInput } from './money';
