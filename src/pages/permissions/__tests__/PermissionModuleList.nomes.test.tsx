/**
 * WCAG 4.1.2: o <Switch> de cada permissao e o <Checkbox> "todos do modulo" nao
 * tinham nome acessivel. O nome da permissao fica num <span> irmao, sem
 * associacao, entao ao tabular o leitor de tela anunciava so "interruptor,
 * ligado/desligado".
 *
 * Isto nao e incomodo de navegacao: e a tela que define permissao de papel
 * (RBAC). Ligar a permissao errada as cegas e pior que nao conseguir ligar.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Shield } from 'lucide-react';
import { PermissionModuleList } from '../PermissionModuleList';

const permissoes = [
  { id: 'p1', name: 'Ver pedidos', action: 'read', module: 'Pedidos', description: 'Lista os pedidos' },
  { id: 'p2', name: 'Cancelar pedido', action: 'delete', module: 'Pedidos', description: 'Cancela um pedido' },
];

function montar(selectedRole: 'operator' | 'admin' = 'operator') {
  return render(
    <PermissionModuleList
      filteredModules={['Pedidos']}
      groupedPermissions={{ Pedidos: permissoes as never }}
      expandedModules={['Pedidos']}
      selectedRole={selectedRole as never}
      moduleIcons={{ Pedidos: Shield }}
      getEffectivePermission={() => true}
      getModuleStats={() => ({ enabled: 1, total: 2 })}
      handleTogglePermission={vi.fn()}
      handleToggleModuleAll={vi.fn()}
      toggleModule={vi.fn()}
      pendingChanges={{}}
    />,
  );
}

describe('PermissionModuleList — nome dos controles de RBAC', () => {
  it('cada interruptor diz qual permissao liga, com a acao', () => {
    montar();
    expect(screen.getByLabelText('Ver pedidos (read)')).toBeTruthy();
    expect(screen.getByLabelText('Cancelar pedido (delete)')).toBeTruthy();
  });

  it('o controle de "todos do modulo" diz de qual modulo e', () => {
    montar();
    expect(screen.getByLabelText('Todas as permissões de Pedidos')).toBeTruthy();
  });

  it('nenhum interruptor fica sem nome', () => {
    const { container } = montar();
    const semNome = Array.from(container.querySelectorAll('[role="switch"], [role="checkbox"]'))
      .filter((c) => !c.getAttribute('aria-label') && !c.getAttribute('aria-labelledby'));
    expect(semNome).toHaveLength(0);
  });
});
