import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { PlatformPlan } from '@/lib/platformPricing';
export function usePlatformPlans() { return useQuery({ queryKey: ['platform-plans'], queryFn: async () => { const { data, error } = await supabase.from('platform_plans').select('*'); if(error) throw error; return (data as PlatformPlan[]).sort((a,b) => ['monthly','yearly','forever'].indexOf(a.id)-['monthly','yearly','forever'].indexOf(b.id)); }, staleTime: 15000 }); }
