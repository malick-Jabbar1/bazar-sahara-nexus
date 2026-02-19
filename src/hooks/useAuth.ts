import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { User, Session } from '@supabase/supabase-js';

export type AppRole = 'admin' | 'manager' | 'cashier' | 'stock_keeper';

interface AuthState {
  user: User | null;
  session: Session | null;
  role: AppRole | null;
  loading: boolean;
  displayName: string | null;
}

export function useAuth() {
  const [state, setState] = useState<AuthState>({
    user: null,
    session: null,
    role: null,
    loading: true,
    displayName: null,
  });

  const fetchUserRole = useCallback(async (userId: string) => {
    const { data } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .limit(1)
      .single();
    return (data?.role as AppRole) || null;
  }, []);

  const fetchProfile = useCallback(async (userId: string) => {
    const { data } = await supabase
      .from('profiles')
      .select('display_name')
      .eq('user_id', userId)
      .limit(1)
      .single();
    return data?.display_name || null;
  }, []);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        if (session?.user) {
          // Use setTimeout to avoid potential deadlocks with Supabase auth
          setTimeout(async () => {
            const [role, displayName] = await Promise.all([
              fetchUserRole(session.user.id),
              fetchProfile(session.user.id),
            ]);
            setState({
              user: session.user,
              session,
              role,
              displayName,
              loading: false,
            });
          }, 0);
        } else {
          setState({ user: null, session: null, role: null, displayName: null, loading: false });
        }
      }
    );

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        const [role, displayName] = await Promise.all([
          fetchUserRole(session.user.id),
          fetchProfile(session.user.id),
        ]);
        setState({ user: session.user, session, role, displayName, loading: false });
      } else {
        setState(prev => ({ ...prev, loading: false }));
      }
    });

    return () => subscription.unsubscribe();
  }, [fetchUserRole, fetchProfile]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const hasRole = useCallback(
    (requiredRole: AppRole) => state.role === requiredRole,
    [state.role]
  );

  const hasAnyRole = useCallback(
    (...roles: AppRole[]) => state.role !== null && roles.includes(state.role),
    [state.role]
  );

  return { ...state, signOut, hasRole, hasAnyRole };
}
