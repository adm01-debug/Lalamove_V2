import { Card, CardContent } from '@/components/ui/card';
import type { AppRole } from '@/hooks/usePermissions';
import { roleConfig } from './roleConfig';

export function RoleStatsCards({
  roleStats,
  selectedRole,
  onSelect,
}: {
  roleStats: Partial<Record<AppRole, number>> | undefined;
  selectedRole: AppRole;
  onSelect: (role: AppRole) => void;
}) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {Object.entries(roleConfig).map(([role, cfg]) => {
        const RoleIcon = cfg.icon;
        const count = roleStats?.[role as AppRole] || 0;
        return (
          <Card
            key={role}
            className={`glass-card cursor-pointer transition-all hover:scale-[1.02] ${
              selectedRole === role ? 'ring-2 ring-primary' : ''
            }`}
            onClick={() => onSelect(role as AppRole)}
          >
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg bg-muted ${cfg.color}`}>
                  <RoleIcon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{count}</p>
                  <p className="text-sm text-muted-foreground">{cfg.label}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
