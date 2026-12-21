import { AnimatePresence, motion } from 'framer-motion';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { AlertTriangle, CheckCircle2, Clock, Pencil, Sparkles, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import type { WithMatches } from '@/hooks/useFuseSearch';
import type { Incident } from '@/hooks/useIncidents';
import { severityConfig, typeIcons, typeLabels } from './incidentLabels';

interface IncidentDesktopTableProps {
  incidents: (Incident & WithMatches<Incident>)[];
  onResolve: (incident: Incident) => void;
  onEdit: (incident: Incident) => void;
  onDelete: (id: string) => void;
}

export function IncidentDesktopTable({
  incidents,
  onResolve,
  onEdit,
  onDelete,
}: IncidentDesktopTableProps) {
  return (
    <Card variant="glass" className="overflow-hidden">
      <CardHeader className="relative border-b border-border/30 pb-4">
        <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-accent/5 to-info/5" />
        <div className="relative flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
            <Sparkles aria-hidden="true" className="w-4 h-4 text-primary" />
          </div>
          <CardTitle className="text-lg">Lista de Incidentes</CardTitle>
          <Badge variant="secondary" className="ml-auto">
            {incidents.length} registros
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent border-border/30">
              <TableHead>Motorista</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Severidade</TableHead>
              <TableHead>Descrição</TableHead>
              <TableHead>Data</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <AnimatePresence mode="popLayout">
              {incidents.map((incident, index) => {
                const severity = severityConfig[incident.severity];
                const TypeIcon = typeIcons[incident.type] || AlertTriangle;
                return (
                  <motion.tr
                    key={incident.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    transition={{ delay: index * 0.03 }}
                    className={cn(
                      'group border-b border-border/30 hover:bg-secondary/30 transition-colors',
                      !incident.resolved && severity.bg,
                    )}
                  >
                    <TableCell className="font-medium text-foreground">
                      {incident.driverName}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <TypeIcon className="w-4 h-4 text-muted-foreground" />
                        <span>{typeLabels[incident.type] || incident.type}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={severity.variant} className="shadow-sm">
                        {severity.label}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-[200px]">
                      <p title={incident.description} className="truncate text-muted-foreground">
                        {incident.description}
                      </p>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Clock aria-hidden="true" className="w-3 h-3" />
                        {format(incident.createdAt, 'dd/MM/yyyy HH:mm', { locale: ptBR })}
                      </div>
                    </TableCell>
                    <TableCell>
                      {incident.resolved ? (
                        <Badge variant="success" className="shadow-sm">
                          <CheckCircle2 aria-hidden="true" className="w-3 h-3 mr-1" />
                          Resolvido
                        </Badge>
                      ) : (
                        <Badge variant="warning" className="shadow-sm animate-pulse">
                          <Clock aria-hidden="true" className="w-3 h-3 mr-1" />
                          Em Aberto
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        {!incident.resolved && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="bg-success/10 border-success/30 text-success hover:bg-success hover:text-success-foreground"
                            onClick={() => onResolve(incident)}
                          >
                            <CheckCircle2 aria-hidden="true" className="w-4 h-4" />
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label="Editar incidente"
                          className="text-muted-foreground hover:text-foreground hover:bg-primary/10"
                          onClick={() => onEdit(incident)}
                        >
                          <Pencil aria-hidden="true" className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          onClick={() => onDelete(incident.id)}
                        >
                          <Trash2 aria-hidden="true" className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </motion.tr>
                );
              })}
            </AnimatePresence>
          </TableBody>
        </Table>
        {incidents.length === 0 && (
          <div className="p-12 text-center">
            <div className="w-16 h-16 rounded-2xl bg-success/10 flex items-center justify-center mx-auto mb-4 border border-success/20">
              <CheckCircle2 aria-hidden="true" className="w-8 h-8 text-success" />
            </div>
            <h4 className="font-medium text-foreground mb-1">Nenhum incidente encontrado</h4>
            <p className="text-sm text-muted-foreground">Tente ajustar os filtros de busca</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
