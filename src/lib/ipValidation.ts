import { z } from 'zod';

const IPV4_OCTET = /^\d{1,3}$/;

function isValidIpv4(value: string): boolean {
  const parts = value.split('.');
  if (parts.length !== 4) return false;
  return parts.every((part) => {
    if (!IPV4_OCTET.test(part)) return false;
    if (part.length > 1 && part.startsWith('0')) return false;
    return Number(part) <= 255;
  });
}

export function isValidIpv6(input: string): boolean {
  if (!input || !input.includes(':')) return false;
  // Zona de escopo (fe80::1%eth0) nao e aceita pelo tipo INET do Postgres.
  if (input.includes('%')) return false;

  const compressed = input.includes('::');
  if (input.indexOf('::') !== input.lastIndexOf('::')) return false;

  const [head, tail] = compressed ? input.split('::') : [input, undefined];
  const headGroups = head === '' ? [] : head.split(':');
  const tailGroups = tail === undefined || tail === '' ? [] : tail.split(':');
  // O ultimo grupo pode ser um IPv4 embutido (::ffff:192.168.0.1) e vale por dois grupos.
  const weight = (groups: string[]): number | null => {
    let total = 0;
    for (let i = 0; i < groups.length; i += 1) {
      const group = groups[i];
      if (group === '') return null;
      if (i === groups.length - 1 && isValidIpv4(group)) {
        total += 2;
      } else if (/^[0-9a-fA-F]{1,4}$/.test(group)) {
        total += 1;
      } else {
        return null;
      }
    }
    return total;
  };

  const headWeight = weight(headGroups);
  const tailWeight = tail === undefined ? 0 : weight(tailGroups);
  if (headWeight === null || tailWeight === null) return false;

  if (compressed) {
    // "::" precisa comprimir pelo menos um grupo: total <= 7.
    return headWeight + tailWeight <= 7;
  }
  return headWeight === 8;
}

export type IpValidationResult = { ok: true; value: string } | { ok: false; error: string };

const EMPTY_ERROR = 'Informe o IP';
const FORMAT_ERROR =
  'Formato de IP inv\u00e1lido. Use IPv4 (192.168.1.1), IPv6 (2001:db8::1) ou CIDR (10.0.0.0/24)';

/** Normaliza e valida um IP ou faixa CIDR aceitos pela coluna INET do Postgres. */
export function validateIpOrCidr(raw: string): IpValidationResult {
  const value = (raw ?? '').trim();
  if (!value) return { ok: false, error: EMPTY_ERROR };

  const slash = value.indexOf('/');
  if (slash !== -1) {
    const address = value.slice(0, slash);
    const prefix = value.slice(slash + 1);
    if (!/^\d{1,3}$/.test(prefix)) return { ok: false, error: FORMAT_ERROR };
    const prefixNumber = Number(prefix);
    const maxPrefix = isValidIpv4(address) ? 32 : isValidIpv6(address) ? 128 : -1;
    if (maxPrefix === -1 || prefixNumber > maxPrefix) return { ok: false, error: FORMAT_ERROR };
    return { ok: true, value: `${address}/${prefixNumber}` };
  }

  if (isValidIpv4(value) || isValidIpv6(value)) return { ok: true, value };
  return { ok: false, error: FORMAT_ERROR };
}

export const ipWhitelistFormSchema = z
  .object({
    ip_address: z.string(),
    description: z.string().trim().min(1, 'Descri\u00e7\u00e3o obrigat\u00f3ria').max(255),
    cidr_range: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    const parsed = validateIpOrCidr(data.ip_address);
    if (!parsed.ok) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['ip_address'], message: parsed.error });
    }
    // O banco guarda cidr_range como TEXT e so converte em `::inet` dentro de
    // is_ip_whitelisted. Um valor malformado gravado aqui fazia a funcao inteira
    // lancar 22P02 e derrubar a checagem de IP para todo mundo.
    const faixa = (data.cidr_range ?? '').trim();
    if (faixa) {
      const cidr = validateIpOrCidr(faixa);
      if (!cidr.ok || cidr.value.indexOf('/') === -1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['cidr_range'],
          message: 'Faixa CIDR inv\u00e1lida. Use endere\u00e7o/prefixo, ex: 192.168.1.0/24',
        });
      }
    }
  });

/** Grava o IP no formato que a coluna INET aceita (sem espacos, CIDR preservado). */
export function toStoredIp(raw: string): string {
  const parsed = validateIpOrCidr(raw);
  return parsed.ok ? parsed.value : raw.trim();
}
