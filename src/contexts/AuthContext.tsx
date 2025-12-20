import { createContext, useContext, ReactNode, useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

// Auth context using localStorage session from access code login

interface UserSession {
  login: string;
  code: string;
  loginTime: string;
}

interface AuthContextType {
  user: { id: string } | null;
  session: UserSession | null;
  userCode: string | null;
  userRole: "admin" | "user" | "funcional" | null;
  isAdmin: boolean;
  isFuncional: boolean;
  isProtectedUser: boolean;
  isApproved: boolean;
  isLoading: boolean;
  signUp: () => Promise<{ error: Error | null; userCode: string | null }>;
  signIn: () => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<UserSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<"admin" | "user" | "funcional" | null>(null);
  const [isApproved, setIsApproved] = useState(false);

  useEffect(() => {
    const loadSession = async () => {
      const stored = localStorage.getItem("badaro_user_session");
      if (stored) {
        try {
          const parsedSession = JSON.parse(stored);
          setSession(parsedSession);
          
          // Buscar dados do usuário no banco usando o código
          const { data: profileData } = await supabase
            .from("profiles")
            .select("id, is_approved")
            .eq("user_code", parsedSession.code)
            .single();
          
          if (profileData) {
            setUserId(profileData.id);
            setIsApproved(profileData.is_approved || false);
            
            // Buscar role do usuário
            const { data: roleData } = await supabase
              .from("user_roles")
              .select("role")
              .eq("user_id", profileData.id)
              .single();
            
            if (roleData) {
              setUserRole(roleData.role as "admin" | "user" | "funcional");
            } else {
              setUserRole("user");
            }
          }
        } catch (error) {
          console.error("Error loading session:", error);
          localStorage.removeItem("badaro_user_session");
        }
      }
      setIsLoading(false);
    };

    loadSession();
  }, []);

  const isAdmin = userRole === "admin";
  const isFuncional = userRole === "funcional";
  const isProtectedUser = isAdmin || isFuncional;

  const value: AuthContextType = {
    user: userId ? { id: userId } : null,
    session,
    userCode: session?.code || null,
    userRole,
    isAdmin,
    isFuncional,
    isProtectedUser,
    isApproved,
    isLoading,
    signUp: async () => ({ error: null, userCode: null }),
    signIn: async () => ({ error: null }),
    signOut: async () => {
      localStorage.removeItem("badaro_user_session");
      setSession(null);
      setUserId(null);
      setUserRole(null);
      setIsApproved(false);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    return {
      user: null,
      session: null,
      userCode: null,
      userRole: null,
      isAdmin: false,
      isFuncional: false,
      isProtectedUser: false,
      isApproved: false,
      isLoading: false,
      signUp: async () => ({ error: null, userCode: null }),
      signIn: async () => ({ error: null }),
      signOut: async () => {},
    };
  }
  return context;
}
