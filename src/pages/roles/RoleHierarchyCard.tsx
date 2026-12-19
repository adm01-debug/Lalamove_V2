import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { AppRole } from '@/hooks/usePermissions';
import { roleConfig } from './roleConfig';

export function RoleHierarchyCard({
  selectedRole,
  onSelect,
}: {
  selectedRole: AppRole;
  onSelect: (role: AppRole) => void;
}) {
  return (
    <Card className="glass-card">
      <CardHeader>
        <CardTitle className="text-lg">Hierarquia de Roles</CardTitle>
        <CardDescription>Níveis de acesso do sistema</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {Object.entries(roleConfig).map(([role, cfg], index) => {
          const RoleIcon = cfg.icon;
          const isSelected = selectedRole === role;
          return (
            <motion.div
              key={role}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
              className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-all ${
                isSelected ? 'bg-primary/10 border border-primary/20' : 'bg-muted/50 hover:bg-muted'
              }`}
              onClick={() => onSelect(role as AppRole)}
            >
              <div className={`p-2 rounded-lg bg-background ${cfg.color}`}>
                <RoleIcon className="h-4 w-4" />
              </div>
              <div className="flex-1">
                <p className="font-medium text-sm">{cfg.label}</p>
                <p className="text-xs text-muted-foreground">{cfg.description}</p>
              </div>
              {isSelected && <Check aria-hidden="true" className="h-4 w-4 text-primary" />}
            </motion.div>
          );
        })}
      </CardContent>
    </Card>
  );
}
