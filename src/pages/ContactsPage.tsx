/**
 * Gerenciamento de contatos reutilizáveis.
 * Lista, busca, edita (nome/endereço/tipo) e exclui contatos salvos.
 */
import { useMemo, useState } from 'react';
import { Pencil, Trash2, Users, Search, Loader2, Upload } from 'lucide-react';
import { useContacts, type Contact, type ContactKind } from '@/hooks/useContacts';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import { maskBrazilianPhone } from '@/lib/masks';
import { QueryState } from '@/components/ui/query-state';
import { mensagemDeErro } from '@/lib/edge-error';
import { useSearchParamsState } from '@/hooks/useSearchParamsState';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useListaProgressiva } from '@/hooks/useListaProgressiva';
import { ImportContactsDialog } from '@/components/contacts/ImportContactsDialog';

const KIND_LABEL: Record<ContactKind, string> = {
  sender: 'Remetente',
  recipient: 'Destinatário',
  both: 'Ambos',
};

function formatPhoneDisplay(e164: string): string {
  if (!e164.startsWith('+55')) return e164;
  return maskBrazilianPhone(e164.slice(3));
}

export default function ContactsPage() {
  const { contacts, isLoading, isError, error, refetch, search, updateContact, deleteContact, isMutating } = useContacts();
  const [term, setTerm] = useState('');
  // Etapa 534: o filtro roda 300 ms depois da ultima tecla; o input segue instantaneo.
  const debouncedTerm = useDebouncedValue(term, 300);
  const [kindFilter, setKindFilter] = useSearchParamsState<'all' | ContactKind>('tipo', 'all', undefined, {
    replace: true,
  });
  const [editing, setEditing] = useState<Contact | null>(null);
  const [deleting, setDeleting] = useState<Contact | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const list = useMemo(() => {
    const base = debouncedTerm.trim() || kindFilter !== 'all'
      ? search(debouncedTerm, kindFilter === 'all' ? undefined : kindFilter, 500)
      : contacts;
    return base;
  }, [debouncedTerm, kindFilter, search, contacts]);

  // Etapa 90: a busca devolve ate 500 contatos e a lista montava todos de uma vez.
  const [listaProgressiva, sentinelaRef] = useListaProgressiva(list.length, { inicial: 50, passo: 50 });

  return (
    <>


      <div className="container mx-auto px-4 py-6 space-y-4">
        <header className="flex flex-wrap items-center gap-3">
          <div className="rounded-lg bg-primary/10 p-2">
            <Users className="h-5 w-5 text-primary" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <PageHeader
              titulo="Contatos salvos"
              descricao={`${contacts.length} contato${contacts.length === 1 ? '' : 's'} · reutilizados automaticamente em novos pedidos`}
            />
          </div>
          <Button variant="outline" className="ml-auto" onClick={() => setImportOpen(true)}>
            <Upload className="h-4 w-4 mr-2" aria-hidden="true" />
            Importar CSV
          </Button>
        </header>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Filtros</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-[1fr_200px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <Input
                placeholder="Buscar por nome, telefone ou endereço"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                className="pl-9"
                aria-label="Buscar contatos"
              />
            </div>
            <Select value={kindFilter} onValueChange={(v) => setKindFilter(v as 'all' | ContactKind)}>
              <SelectTrigger aria-label="Filtrar por tipo">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os tipos</SelectItem>
                <SelectItem value="sender">Remetentes</SelectItem>
                <SelectItem value="recipient">Destinatários</SelectItem>
                <SelectItem value="both">Ambos</SelectItem>
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-0">
            {isError ? (
              <QueryState isError error={error} onRetry={refetch} />
            ) : isLoading ? (
              <div className="flex items-center justify-center py-16 text-muted-foreground">
                <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin mr-2" />
                Carregando contatos…
              </div>
            ) : list.length === 0 ? (
              <div className="py-16 text-center text-muted-foreground">
                <Users aria-hidden="true" className="h-8 w-8 mx-auto mb-2 opacity-40" />
                <p>Nenhum contato encontrado.</p>
                <p className="text-xs mt-1">Contatos são salvos automaticamente ao criar pedidos.</p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {list.slice(0, listaProgressiva.visiveis).map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span title={c.name} className="font-medium text-foreground truncate">{c.name}</span>
                        <Badge variant="secondary" className="text-xs">
                          {KIND_LABEL[c.kind]}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {c.usage_count} uso{c.usage_count === 1 ? '' : 's'}
                        </span>
                      </div>
                      <div className="text-sm text-muted-foreground truncate">
                        {formatPhoneDisplay(c.phone_e164)}
                        {c.address ? ` · ${c.address}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setEditing(c)}
                        aria-label={`Editar ${c.name}`}
                      >
                        <Pencil aria-hidden="true" className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeleting(c)}
                        aria-label={`Excluir ${c.name}`}
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 aria-hidden="true" className="h-4 w-4" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {!isLoading && !isError && listaProgressiva.temMais && (
              <div ref={sentinelaRef} className="flex flex-col items-center gap-1 border-t border-border pt-3">
                <Button variant="outline" size="sm" onClick={listaProgressiva.carregarMais}>
                  Mostrar mais contatos
                </Button>
                <span className="text-xs text-muted-foreground">
                  Exibindo {listaProgressiva.visiveis} de {list.length}
                </span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <ImportContactsDialog open={importOpen} onOpenChange={setImportOpen} />

      <EditContactDialog
        key={editing?.id ?? 'closed'}
        contact={editing}
        onClose={() => setEditing(null)}
        onSave={async (patch) => {
          if (!editing) return;
          try {
            await updateContact({ id: editing.id, ...patch });
            toast.success('Contato atualizado');
            setEditing(null);
          } catch (err) {
            toast.error('Falha ao atualizar', {
              description: await mensagemDeErro(err),
            });
          }
        }}
        busy={isMutating}
      />

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir contato?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting ? `"${deleting.name}" (${formatPhoneDisplay(deleting.phone_e164)}) será removido permanentemente. Esta ação não pode ser desfeita.` : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (!deleting) return;
                try {
                  await deleteContact(deleting.id);
                  toast.success('Contato removido');
                  setDeleting(null);
                } catch (err) {
                  toast.error('Falha ao remover', {
                    description: await mensagemDeErro(err),
                  });
                }
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

interface EditPatch {
  name: string;
  address: string | null;
  kind: ContactKind;
}

interface EditContactDialogProps {
  contact: Contact | null;
  onClose: () => void;
  onSave: (patch: EditPatch) => Promise<void>;
  busy: boolean;
}

function EditContactDialog({ contact, onClose, onSave, busy }: EditContactDialogProps) {
  // Estado inicial vem do contato; o pai remonta via `key={contact.id}`, entao nao
  // e preciso sincronizar com useEffect.
  const [name, setName] = useState(contact?.name ?? '');
  const [address, setAddress] = useState(contact?.address ?? '');
  const [kind, setKind] = useState<ContactKind>(contact?.kind ?? 'both');

  const canSave = name.trim().length > 0 && !busy;

  return (
    <Dialog open={!!contact} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Editar contato</DialogTitle>
          <DialogDescription>
            Telefone não é editável (usado como chave de deduplicação).
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label htmlFor="edit-name">Nome</Label>
            <Input id="edit-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
          </div>
          <div>
            <Label htmlFor="edit-phone">Telefone</Label>
            <Input
              id="edit-phone"
              value={contact ? formatPhoneDisplay(contact.phone_e164) : ''}
              disabled
              readOnly
            />
          </div>
          <div>
            <Label htmlFor="edit-address">Endereço</Label>
            <Input
              id="edit-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Opcional"
              maxLength={300}
            />
          </div>
          <div>
            <Label htmlFor="edit-kind">Tipo</Label>
            <Select value={kind} onValueChange={(v) => setKind(v as ContactKind)}>
              <SelectTrigger aria-label="Tipo" id="edit-kind">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="sender">Remetente</SelectItem>
                <SelectItem value="recipient">Destinatário</SelectItem>
                <SelectItem value="both">Ambos</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button
            onClick={() =>
              onSave({
                name: name.trim(),
                address: address.trim() || null,
                kind,
              })
            }
            disabled={!canSave}
          >
            {busy ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin mr-2" /> : null}
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
