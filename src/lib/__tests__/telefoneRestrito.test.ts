import { describe, it, expect } from 'vitest';
import { colunasDaBuscaDeMotorista } from '../telefoneRestrito';

describe('colunasDaBuscaDeMotorista', () => {
  it('procura no telefone so quando o termo tem numero', () => {
    expect(colunasDaBuscaDeMotorista('9999')).toContain('phone');
    // "rit" esta dentro do texto da mascara: acharia todos os motoristas.
    expect(colunasDaBuscaDeMotorista('rit')).toEqual(['name', 'vehicle_plate']);
  });
});
