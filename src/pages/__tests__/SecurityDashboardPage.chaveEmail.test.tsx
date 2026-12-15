import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

let estadoChave: { chave: string; configurada: boolean }[] | undefined = [];

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ userRoles: [{ role: 'admin' }], isAdmin: () => true }),
}));
vi.mock('@/hooks/useRole', () => ({ useRole: () => ({ roleStats: { total: 1 } }) }));
vi.mock('@/hooks/useRateLimiting', () => ({
  useRateLimiting: () => ({ stats: { blockedRequests: 0, activeBlockedIPs: 0 } }),
}));
vi.mock('@/hooks/useMFA', () => ({ useMFA: () => ({ isMFAEnabled: true, factors: [] }) }));
vi.mock('@/hooks/useAuthLogs', () => ({
  useAuthLogs: () => ({ stats: { successful: 3, failed: 0, total: 3 }, authLogs: [] }),
}));
vi.mock('@/hooks/useWebAuthn', () => ({ useWebAuthn: () => ({ hasPasskeys: true }) }));
vi.mock('@/hooks/useEstadoChaveEmail', () => ({ useEstadoChaveEmail: () => ({ data: estadoChave }) }));
vi.mock('@/components/auth/MFASettings', () => ({ MFASettings: () => <div /> }));
vi.mock('@/components/notifications/PushNotificationSettings', () => ({ PushNotificationSettings: () => <div /> }));
vi.mock('@/components/auth/PasskeySettings', () => ({ PasskeySettings: () => <div /> }));

import SecurityDashboardPage from '@/pages/SecurityDashboardPage';

const renderPage = () =>
  render(
    <MemoryRouter>
      <SecurityDashboardPage />
    </MemoryRouter>,
  );

describe('SecurityDashboardPage — estado da chave de e-mail', () => {
  it('sem a chave avisa que o alerta de novo dispositivo não é enviado', () => {
    estadoChave = [{ chave: 'RESEND_API_KEY', configurada: false }];
    renderPage();
    expect(screen.getByText('Alerta de novo dispositivo não está sendo enviado')).toBeTruthy();
  });

  it('com a chave cadastrada o aviso não aparece', () => {
    estadoChave = [{ chave: 'RESEND_API_KEY', configurada: true }];
    renderPage();
    expect(screen.queryByText('Alerta de novo dispositivo não está sendo enviado')).toBeNull();
  });

  it('enquanto a RPC não respondeu não acusa falta da chave', () => {
    estadoChave = undefined;
    renderPage();
    expect(screen.queryByText('Alerta de novo dispositivo não está sendo enviado')).toBeNull();
  });
});
