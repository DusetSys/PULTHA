import { createContext, useContext, ReactNode, useState, useEffect } from "react";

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
  userRole: "admin" | "user" | null;
  isAdmin: boolean;
  isFuncional: boolean;
  isProtectedUser: boolean;
  isApproved: boolean;
  isLoading: boolean;
  signUp: () => Promise<{ error: Error | null; userCode: string | null }>;
  signIn: () => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

// Generate a deterministic UUID from a string (for user_id compatibility)
function stringToUUID(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  const hex = Math.abs(hash).toString(16).padStart(8, '0');
  return `${hex.slice(0, 8)}-${hex.slice(0, 4)}-4${hex.slice(1, 4)}-8${hex.slice(0, 3)}-${hex.padStart(12, '0').slice(0, 12)}`;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<UserSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem("badaro_user_session");
    if (stored) {
      try {
        setSession(JSON.parse(stored));
      } catch {
        localStorage.removeItem("badaro_user_session");
      }
    }
    setIsLoading(false);
  }, []);

  const userId = session ? stringToUUID(session.login + session.code) : null;

  const value: AuthContextType = {
    user: userId ? { id: userId } : null,
    session,
    userCode: session?.code || null,
    userRole: "admin",
    isAdmin: true,
    isFuncional: false,
    isProtectedUser: true,
    isApproved: !!session,
    isLoading,
    signUp: async () => ({ error: null, userCode: null }),
    signIn: async () => ({ error: null }),
    signOut: async () => {
      localStorage.removeItem("badaro_user_session");
      setSession(null);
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
