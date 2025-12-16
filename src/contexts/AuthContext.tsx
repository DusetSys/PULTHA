import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

type UserRole = "admin" | "user" | "funcional";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  userCode: string | null;
  userRole: UserRole | null;
  isAdmin: boolean;
  isFuncional: boolean;
  isProtectedUser: boolean;
  isApproved: boolean;
  isLoading: boolean;
  signUp: (password: string, referralCode: string) => Promise<{ error: Error | null; userCode: string | null; isAutoApproved?: boolean }>;
  signIn: (userCode: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [userCode, setUserCode] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [isApproved, setIsApproved] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const isAdmin = userRole === "admin";
  const isFuncional = userRole === "funcional";
  const isProtectedUser = userRole === "admin" || userRole === "funcional";

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        
        if (session?.user) {
          setTimeout(() => {
            fetchUserProfile(session.user.id);
          }, 0);
        } else {
          setUserCode(null);
          setUserRole(null);
          setIsApproved(false);
        }
      }
    );

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      
      if (session?.user) {
        await fetchUserProfile(session.user.id);
      }
      setIsLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchUserProfile = async (userId: string) => {
    try {
      const { data: profile } = await supabase
        .from("profiles")
        .select("user_code, is_approved")
        .eq("id", userId)
        .maybeSingle();
      
      if (profile) {
        setUserCode(profile.user_code);
        setIsApproved(profile.is_approved || false);
      }

      const { data: roleData } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .maybeSingle();
      
      if (roleData) {
        setUserRole(roleData.role as UserRole);
        // Admin and funcional are always approved
        if (roleData.role === "admin" || roleData.role === "funcional") {
          setIsApproved(true);
        }
      }
    } catch (error) {
      console.error("Error fetching profile:", error);
    }
  };

  const signUp = async (password: string, referralCode: string): Promise<{ error: Error | null; userCode: string | null; isAutoApproved?: boolean }> => {
    try {
      // Check if this is the first user (admin)
      const { count } = await supabase
        .from("profiles")
        .select("*", { count: 'exact', head: true });

      const isFirstUser = count === 0;

      let codeId = null;
      
      // Only validate referral code if NOT the first user
      if (!isFirstUser) {
        if (!referralCode.trim()) {
          throw new Error("Código de referência obrigatório");
        }

        const { data, error: codeError } = await supabase.rpc('validate_referral_code', {
          p_code: referralCode.toUpperCase()
        });

        if (codeError) throw codeError;
        
        if (!data) {
          throw new Error("Código de referência inválido ou expirado");
        }
        
        codeId = data;
      }

      const email = `user_${Date.now()}@badaro.system`;
      
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/`,
          data: {
            referral_code_id: codeId
          }
        },
      });

      if (error) throw error;

      if (data.user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("user_code, is_approved")
          .eq("id", data.user.id)
          .maybeSingle();

        // Notify admins if not first user
        if (!isFirstUser) {
          try {
            await supabase.functions.invoke('notify-new-signup', {
              body: { userCode: profile?.user_code, userId: data.user.id }
            });
          } catch (e) {
            console.log("Failed to notify admins:", e);
          }
        }

        return { 
          error: null, 
          userCode: profile?.user_code ?? null,
          isAutoApproved: profile?.is_approved || isFirstUser
        };
      }

      return { error: null, userCode: null };
    } catch (error) {
      return { error: error as Error, userCode: null };
    }
  };

  const signIn = async (userCode: string, password: string): Promise<{ error: Error | null }> => {
    try {
      // Use secure RPC function to look up user by code
      const { data: profiles, error: lookupError } = await supabase
        .rpc('lookup_user_by_code', { p_code: userCode });

      if (lookupError) throw lookupError;
      
      const profile = profiles?.[0];
      
      if (!profile || !profile.email) {
        throw new Error("ID não encontrado");
      }

      if (profile.is_blocked) {
        throw new Error("Conta bloqueada. Entre em contato com o suporte.");
      }

      const { error } = await supabase.auth.signInWithPassword({
        email: profile.email,
        password,
      });

      if (error) {
        if (error.message.includes("Invalid login credentials")) {
          throw new Error("ID ou senha incorretos");
        }
        throw error;
      }

      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setUserCode(null);
    setUserRole(null);
    setIsApproved(false);
  };

  return (
    <AuthContext.Provider value={{ user, session, userCode, userRole, isAdmin, isFuncional, isProtectedUser, isApproved, isLoading, signUp, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
