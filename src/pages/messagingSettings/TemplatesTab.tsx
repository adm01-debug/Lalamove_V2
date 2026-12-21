import { BellRing } from 'lucide-react';
import { TruncateText } from '@/components/ui/truncate-text';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { QueryState } from '@/components/ui/query-state';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  useMessageTemplates,
  type MessageTemplateRow,
} from '@/hooks/useMessaging';
import { TemplateDialog } from './TemplateDialog';

export function TemplatesTab() {
  const templates = useMessageTemplates();
  const [editing, setEditing] = useState<MessageTemplateRow | null>(null);

  if (templates.isLoading) return <QueryState isLoading />;
  if (templates.isError) {
    return (
      <QueryState isError error={templates.error as Error} onRetry={() => templates.refetch()} />
    );
  }

  const list = templates.data ?? [];
  const active = list.filter((template) => template.is_active !== false);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BellRing aria-hidden="true" className="h-5 w-5" /> Templates ativos
        </CardTitle>
        <CardDescription>
          Salvar cria uma nova versão e desativa a anterior — o histórico nunca é sobrescrito.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <QueryState isEmpty={active.length === 0} emptyText="Nenhum template ativo.">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Evento</TableHead>
                <TableHead>Canal</TableHead>
                <TableHead>Versão</TableHead>
                <TableHead>Texto</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {active.map((template) => (
                <TableRow key={template.id}>
                  <TableCell className="font-medium">{template.event}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{template.channel}</Badge>
                  </TableCell>
                  <TableCell>v{template.version}</TableCell>
                  <TableCell className="max-w-[380px] text-sm text-muted-foreground">
                    <TruncateText title={template.body} className="block">
                      {template.body}
                    </TruncateText>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" onClick={() => setEditing(template)}>
                      Editar
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </QueryState>
      </CardContent>

      {editing ? (
        <TemplateDialog key={editing.id} template={editing} onClose={() => setEditing(null)} />
      ) : null}
    </Card>
  );
}

