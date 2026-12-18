import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';

export type GeoBlock = Database['public']['Tables']['geo_blocks']['Row'];

export async function listGeoWhitelist(): Promise<GeoBlock[]> {
  const { data, error } = await supabase
    .from('geo_blocks')
    .select('block_type,blocked_by,country_code,country_name,created_at,expires_at,id,is_blocked,reason,updated_at')
    .eq('is_blocked', false)
    .order('country_name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as GeoBlock[];
}

export async function allowCountry(countryCode: string, countryName: string): Promise<void> {
  const { data: existing } = await supabase
    .from('geo_blocks')
    .select('id')
    .eq('country_code', countryCode)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from('geo_blocks')
      .update({ is_blocked: false, reason: 'Permitido via whitelist' })
      .eq('id', existing.id);
    if (error) throw error;
  } else {
    const { error } = await supabase.from('geo_blocks').insert({
      country_code: countryCode,
      country_name: countryName,
      is_blocked: false,
      block_type: 'whitelist',
      reason: 'Permitido via whitelist',
    });
    if (error) throw error;
  }
}

export async function removeGeoBlock(id: string): Promise<void> {
  // Sem `.select()` a RLS que barra o DELETE responde sucesso com zero linhas e
  // a tela anunciava exclusao que nao houve (item 856).
  const { error, count } = await supabase
    .from('geo_blocks')
    .delete({ count: 'exact' })
    .eq('id', id);
  if (error) throw error;
  if (!count) throw new Error('Nenhum bloqueio geografico foi excluido (sem permissao ou ja removido).');
}
