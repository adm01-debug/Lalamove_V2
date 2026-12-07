import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Etapa 176: cada entidade tem uma unica definicao de tipo no projeto.
 *
 * Antes desta etapa `OrderStatus` existia em tres arquivos, `DriverStatus` em sete, e
 * `src/types/driver.ts` reexportava um `DriverStatus`/`IncidentType` com valores que o
 * banco nunca devolve (ACTIVE, THEFT, NO_SHOW...). Quando o dono da entidade e o schema
 * do Supabase, uma copia local fica defasada em silencio: o valor novo entra no banco e o
 * front recebe dado sem tipo, sem rotulo e sem icone.
 */

const RAIZ = 'src';

function arquivosTs(dir: string, saida: string[] = []): string[] {
  for (const entrada of readdirSync(dir)) {
    const caminho = join(dir, entrada);
    if (statSync(caminho).isDirectory()) {
      arquivosTs(caminho, saida);
    } else if (/\.tsx?$/.test(entrada) && !/\.test\.tsx?$/.test(entrada)) {
      saida.push(caminho);
    }
  }
  return saida;
}

const ARQUIVOS = arquivosTs(RAIZ);

function ondeEstaDeclarado(nome: string): string[] {
  const regex = new RegExp(`^(?:export )?(?:type|enum|interface) ${nome}\\b`, 'm');
  return ARQUIVOS.filter((arquivo) => regex.test(readFileSync(arquivo, 'utf-8')));
}

/** Enums do banco que o front consome: fonte unica e `src/integrations/supabase/types.ts`. */
const ENTIDADES_DO_BANCO: Array<[nome: string, arquivoUnico: string]> = [
  ['OrderStatus', 'src/types/index.ts'],
  ['DriverStatus', 'src/types/index.ts'],
  ['VehicleType', 'src/types/index.ts'],
  ['IncidentType', 'src/types/index.ts'],
  ['IncidentSeverity', 'src/types/index.ts'],
  ['ApprovalPriority', 'src/types/index.ts'],
  ['AlertSeverity', 'src/types/index.ts'],
  ['AlertType', 'src/types/index.ts'],
  ['DeliveryOutcome', 'src/types/index.ts'],
  ['AppRole', 'src/lib/roles.ts'],
  // Entidades: uma definicao cada, todas em src/types/index.ts.
  ['Order', 'src/types/index.ts'],
  ['Driver', 'src/types/index.ts'],
  ['Alert', 'src/types/index.ts'],
  ['TrackingPoint', 'src/types/index.ts'],
  ['DriverIncident', 'src/types/index.ts'],
  ['DriverApproval', 'src/types/index.ts'],
];

describe('Etapa 176 - tipos unicos por entidade', () => {
  it.each(ENTIDADES_DO_BANCO)('%s existe em um unico arquivo', (nome, arquivoUnico) => {
    expect(ondeEstaDeclarado(nome)).toEqual([arquivoUnico]);
  });

  it('os enums de dominio sao derivados do schema gerado, nao de listas manuais', () => {
    const fonte = readFileSync('src/types/index.ts', 'utf-8');
    for (const chave of [
      'order_status',
      'driver_status',
      'vehicle_type',
      'incident_type',
      'incident_severity',
      'approval_priority',
      'alert_severity',
      'alert_type',
      'delivery_outcome',
    ]) {
      expect(fonte).toContain(`Enums['${chave}']`);
    }
  });
});
