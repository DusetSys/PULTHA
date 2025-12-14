import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  userCode: string | null;
  isAdmin: boolean;
  isLoading: boolean;
  signUp: (password: string) => Promise<{ error: Error | null; userCode: string | null }>;
  signIn: (userCode: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [userCode, setUserCode] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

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
          setIsAdmin(false);
        }
      }
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      
      if (session?.user) {
        fetchUserProfile(session.user.id);
      }
      setIsLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchUserProfile = async (userId: string) => {
    try {
      const { data: profile } = await supabase
        .from("profiles")
        .select("user_code")
        .eq("id", userId)
        .maybeSingle();
      
      if (profile) {
        setUserCode(profile.user_code);
      }

      const { data: roleData } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .maybeSingle();
      
      if (roleData) {
        setIsAdmin(roleData.role === "admin");
      }
    } catch (error) {
      console.error("Error fetching profile:", error);
    }
  };

  const signUp = async (password: string): Promise<{ error: Error | null; userCode: string | null }> => {
    try {
      const email = `user_${Date.now()}@badaro.system`;
      
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/`,
        },
      });

      if (error) throw error;

      if (data.user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("user_code")
          .eq("id", data.user.id)
          .maybeSingle();

        return { error: null, userCode: profile?.user_code ?? null };
      }

      return { error: null, userCode: null };
    } catch (error) {
      return { error: error as Error, userCode: null };
    }
  };

  const signIn = async (userCode: string, password: string): Promise<{ error: Error | null }> => {
    try {
      // Look up the email from profiles using user_code
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("email")
        .eq("user_code", userCode)
        .maybeSingle();

      if (profileError) throw profileError;
      
      if (!profile || !profile.email) {
        throw new Error("ID não encontrado");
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
    setIsAdmin(false);
  };

  return (
    <AuthContext.Provider value={{ user, session, userCode, isAdmin, isLoading, signUp, signIn, signOut }}>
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
