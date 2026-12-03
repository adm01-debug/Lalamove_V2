import { describe, expect, it } from 'vitest';
import { ALERT_RULE_CHANNEL, pickAlertRuleRows } from './alertRuleChannel';

const row = (alert_type: string, channel: string, is_enabled: boolean) => ({
  alert_type,
  channel,
  is_enabled,
});

describe('pickAlertRuleRows', () => {
  it('devolve uma linha por tipo', () => {
    const out = pickAlertRuleRows([
      row('DRIVER_STOPPED', 'email', true),
      row('DRIVER_STOPPED', 'whatsapp', true),
      row('LATE_DELIVERY', 'whatsapp', true),
    ]);
    expect(out).toHaveLength(2);
  });

  it('a linha do canal da regra vence as outras, na ordem que vierem', () => {
    for (const rows of [
      [row('X', 'email', true), row('X', ALERT_RULE_CHANNEL, false)],
      [row('X', ALERT_RULE_CHANNEL, false), row('X', 'email', true)],
    ]) {
      expect(pickAlertRuleRows(rows)).toEqual([row('X', ALERT_RULE_CHANNEL, false)]);
    }
  });

  it('sem linha do canal da regra, a primeira em ordem de canal representa o tipo', () => {
    const out = pickAlertRuleRows([
      row('X', 'email', true),
      row('X', 'whatsapp', false),
    ]);
    expect(out).toEqual([row('X', 'email', true)]);
  });

  it('lista vazia continua vazia', () => {
    expect(pickAlertRuleRows([])).toEqual([]);
  });
});
