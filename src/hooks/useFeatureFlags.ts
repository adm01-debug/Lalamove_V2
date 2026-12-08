import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/utils/logger';
import { qk } from '@/lib/queryKeys';

export interface FeatureFlag {
  id: string;
  name: string;
  description: string | null;
  is_enabled: boolean;
  rules: Record<string, unknown>;
}

export function useFeatureFlags() {
  return useQuery({
    queryKey: qk.featureFlags.all(),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('feature_flags')
        .select('created_at,description,id,is_enabled,name,rules,updated_at');
      
      if (error) {
        logger.error('Error fetching feature flags:', error);
        throw error;
      }
      
      return data as FeatureFlag[];
    },
    staleTime: 60000, // 1 minute
  });
}

export function useFeatureFlag(name: string) {
  const { data: flags, isLoading } = useFeatureFlags();
  
  const flag = flags?.find(f => f.name === name);
  
  return {
    isEnabled: flag?.is_enabled ?? false,
    isLoading,
    flag
  };
}
