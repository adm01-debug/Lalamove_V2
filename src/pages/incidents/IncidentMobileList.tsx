import { AnimatePresence, motion } from 'framer-motion';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { AlertTriangle, CheckCircle2, Clock, Pencil, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { HighlightText } from '@/components/ui/highlight-match';
import { cn } from '@/lib/utils';
import type { WithMatches } from '@/hooks/useFuseSearch';
import type { Incident } from '@/hooks/useIncidents';
import { severityConfig, typeIcons, typeLabels } from './incidentLabels';

interface IncidentMobileListProps {
  incidents: (Incident & WithMatches<Incident>)[];
  searchQuery: string;
  onResolve: (incident: Incident) => void;
  onEdit: (incident: Incident) => void;
  onDelete: (id: string) => void;
}

export function IncidentMobileList({
  incidents,
  searchQuery,
  onResolve,
  onEdit,
  onDelete,
}: IncidentMobileListProps) {
  return (
    <>
      <AnimatePresence mode="popLayout">
        {incidents.map((incident, index) => {
          const severity = severityConfig[incident.severity];
          const TypeIcon = typeIcons[incident.type] || AlertTriangle;
          return (
            <motion.div
              key={incident.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ delay: index * 0.03 }}
            >
              <Card
                variant="glass"
                className={cn('overflow-hidden', !incident.resolved && severity.bg)}
              >
                <div className={cn('h-1', severity.bg.replace('/10', ''))} />
                <CardContent className="p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className={cn('p-1.5 rounded-lg shrink-0', severity.bg, severity.border)}
                      >
                        <TypeIcon className={cn('w-4 h-4', severity.color)} />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-sm truncate">
                          {searchQuery.trim() &&
                          (incident as WithMatches<typeof incident>)._matches ? (
                            <HighlightText
                              text={incident.driverName || ''}
                              matches={(incident as WithMatches<typeof incident>)._matches}
                              matchKey="driverName"
                            />
                          ) : (
                            incident.driverName || ''
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {typeLabels[incident.type] || incident.type}
                        </p>
                      </div>
                    </div>
                    <Badge variant={severity.variant} className="shadow-sm text-xs px-1.5 shrink-0">
                      {severity.label}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {searchQuery.trim() && (incident as WithMatches<typeof incident>)._matches ? (
                      <HighlightText
                        text={incident.description}
                        matches={(incident as WithMatches<typeof incident>)._matches}
                        matchKey="description"
                      />
                    ) : (
                      incident.description
                    )}
                  </p>
                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock aria-hidden="true" className="w-3 h-3" />
                        {format(incident.createdAt, 'dd/MM HH:mm', { locale: ptBR })}
                      </div>
                      {incident.resolved ? (
                        <Badge variant="success" className="shadow-sm text-xs px-1.5">
                          <CheckCircle2 aria-hidden="true" className="w-3 h-3 mr-0.5" />
                          Resolvido
                        </Badge>
                      ) : (
                        <Badge variant="warning" className="shadow-sm text-xs px-1.5 animate-pulse">
                          <Clock aria-hidden="true" className="w-3 h-3 mr-0.5" />
                          Aberto
                        </Badge>
                      )}
                    </div>
                    <div className="flex gap-1">
                      {!incident.resolved && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="bg-success/10 border-success/30 text-success hover:bg-success hover:text-success-foreground h-7 w-7 p-0"
                          onClick={() => onResolve(incident)}
                        >
                          <CheckCircle2 aria-hidden="true" className="w-3.5 h-3.5" />
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label="Editar incidente"
                        className="text-muted-foreground hover:text-foreground hover:bg-primary/10 h-7 w-7 p-0"
                        onClick={() => onEdit(incident)}
                      >
                        <Pencil aria-hidden="true" className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 h-7 w-7 p-0"
                        onClick={() => onDelete(incident.id)}
                      >
                        <Trash2 aria-hidden="true" className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          );
        })}
      </AnimatePresence>
      {incidents.length === 0 && (
        <div className="p-8 text-center">
          <div className="w-12 h-12 rounded-xl bg-success/10 flex items-center justify-center mx-auto mb-3 border border-success/20">
            <CheckCircle2 aria-hidden="true" className="w-6 h-6 text-success" />
          </div>
          <h4 className="font-medium text-sm text-foreground mb-1">Nenhum incidente encontrado</h4>
          <p className="text-xs text-muted-foreground">Tente ajustar os filtros</p>
        </div>
      )}
    </>
  );
}
