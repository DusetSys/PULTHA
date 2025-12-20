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
          
          // Buscar dados do usuário no banco usando a função RPC (bypass RLS)
          const { data: userData, error } = await supabase
            .rpc("get_user_by_code", { p_code: parsedSession.code });
          
          if (error) {
            console.error("Error fetching user data:", error);
          }
          
          if (userData && userData.length > 0) {
            const user = userData[0];
            setUserId(user.user_id);
            setIsApproved(user.is_approved || false);
            setUserRole(user.role as "admin" | "user" | "funcional");
            console.log("User loaded:", { code: parsedSession.code, role: user.role, isApproved: user.is_approved });
          } else {
            console.warn("No user found for code:", parsedSession.code);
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
