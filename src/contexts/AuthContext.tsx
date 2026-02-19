import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type AppRole = Database["public"]["Enums"]["app_role"];

interface AuthContextType {
  session: Session | null;
  user: User | null;
  role: AppRole | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  role: null,
  loading: true,
  signOut: async () => { },
});

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 1. Setup Auth Listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
      }
    );

    // 2. Check Initial Session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    // 3. Fetch Role when Session changes
    let mounted = true;

    const fetchRole = async () => {
      try {
        if (!session?.user) {
          if (mounted) setRole(null);
          return;
        }

        // 1. Try fetching by user_id (most reliable, robust against email typos/case)
        const { data: roleData, error: roleError } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", session.user.id)
          .maybeSingle();

        if (roleData) {
          if (mounted) setRole(roleData.role);
          if (mounted) setLoading(false);
          return;
        }

        // 2. Fallback: Try fetching by email (RPC)
        if (session.user.email) {
          const { data, error } = await supabase.rpc("get_user_role", {
            _email: session.user.email.toLowerCase(),
          });

          if (mounted) {
            if (error) {
              setRole(null);
            } else {
              setRole(data as AppRole | null);

              // AUTO-HEAL: If we found role by email but not by ID, it means ID is not linked!
              // Call claim_invite to fix this permanently.
              if (data) {
                await supabase.rpc('claim_invite');
                // Optional: we could invalidate queries here, but a page reload 
                // or subsequent fetches will now work because DB is updated.
              }
            }
          }
        } else {
          if (mounted) setRole(null);
        }

      } catch (error) {
        if (mounted) setRole(null);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    fetchRole();

    return () => {
      mounted = false;
    };
  }, [session]);

  const signOut = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setRole(null);
  };

  return (
    <AuthContext.Provider value={{ session, user, role, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}
