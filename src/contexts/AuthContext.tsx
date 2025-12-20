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
    let cancelled = false;

    // Load access-code session (used for UX, not for permissions)
    const stored = localStorage.getItem("badaro_user_session");
    if (stored) {
      try {
        const parsedSession = JSON.parse(stored);
        setSession(parsedSession);
      } catch {
        localStorage.removeItem("badaro_user_session");
        setSession(null);
      }
    }

    const hydrateFromAuthSession = (authSession: any) => {
      const uid = authSession?.user?.id ?? null;
      setUserId(uid);

      if (!uid) {
        setUserRole(null);
        setIsApproved(false);
        return;
      }

      // Defer any backend calls to avoid deadlocks in auth callbacks
      setTimeout(async () => {
        try {
          if (cancelled) return;

          const [isAdminRes, isFuncionalRes, profileRes] = await Promise.all([
            supabase.rpc("has_role", { _user_id: uid, _role: "admin" }),
            supabase.rpc("has_role", { _user_id: uid, _role: "funcional" }),
            supabase.from("profiles").select("is_approved").eq("id", uid).maybeSingle(),
          ]);

          if (cancelled) return;

          const isAdminRole = Boolean(isAdminRes.data);
          const isFuncionalRole = Boolean(isFuncionalRes.data);

          setUserRole(isAdminRole ? "admin" : isFuncionalRole ? "funcional" : "user");
          setIsApproved(Boolean(profileRes.data?.is_approved));
        } catch (error) {
          // Keep UI safe if role fetch fails
          setUserRole(null);
          setIsApproved(false);
        }
      }, 0);
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, authSession) => {
      hydrateFromAuthSession(authSession);
    });

    supabase.auth
      .getSession()
      .then(({ data: { session: authSession } }) => {
        if (cancelled) return;
        hydrateFromAuthSession(authSession);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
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
      await supabase.auth.signOut();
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
