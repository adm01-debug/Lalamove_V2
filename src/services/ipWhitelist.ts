import { supabase } from '@/integrations/supabase/client';
import { exigirLinhasGravadas } from '@/lib/writeGuard';

export interface IPWhitelistEntry {
  id: string;
  ip_address: string;
  description: string;
  cidr_range: string | null;
  is_active: boolean;
  added_by: string | null;
  created_at: string;
  updated_at: string;
}

export async function listIpWhitelist(): Promise<IPWhitelistEntry[]> {
  const { data, error } = await supabase
    .from('ip_whitelist')
    .select('added_by,cidr_range,created_at,description,id,ip_address,is_active,updated_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as IPWhitelistEntry[];
}

export async function addIpWhitelist(entry: {
  ip_address: string;
  description: string;
  cidr_range: string | null;
  added_by: string | undefined;
}): Promise<void> {
  const { error } = await supabase.from('ip_whitelist').insert({ ...entry, is_active: true });
  if (error) throw error;
}

export async function updateIpWhitelist(id: string, data: Partial<IPWhitelistEntry>): Promise<void> {
  // Mesmo padrao do `removeIpWhitelist`: update barrado por RLS responde
  // sucesso com zero linhas, entao a tela dizia "salvo" sem gravar (item 856).
  const { data: linhas, error } = await supabase
    .from('ip_whitelist')
    .update(data)
    .eq('id', id)
    .select('id');
  if (error) throw error;
  exigirLinhasGravadas(linhas, 'editar esta regra de IP');
}

export async function removeIpWhitelist(id: string): Promise<void> {
  // `delete()` sem `.select()` nao devolve as linhas removidas, e a RLS que barra
  // o DELETE responde sucesso com zero linhas -- a tela dizia "excluido" e a
  // regra continuava la (item 856). Com `.select()->count`, zero linha e erro.
  const { error, count } = await supabase
    .from('ip_whitelist')
    .delete({ count: 'exact' })
    .eq('id', id);
  if (error) throw error;
  if (!count) throw new Error('Nenhuma regra de IP foi excluida (sem permissao ou ja removida).');
}
