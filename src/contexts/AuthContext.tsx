import { createContext, useContext, ReactNode } from "react";

// Simplified auth context without actual authentication
// Provides a mock user for components that depend on user.id

interface AuthContextType {
  user: { id: string } | null;
  session: null;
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

const SYSTEM_USER_ID = "system-internal-user";

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  // Always provide a system user for internal operations
  const mockUser = { id: SYSTEM_USER_ID };

  const value: AuthContextType = {
    user: mockUser,
    session: null,
    userCode: "SISTEMA",
    userRole: "admin",
    isAdmin: true,
    isFuncional: false,
    isProtectedUser: true,
    isApproved: true,
    isLoading: false,
    signUp: async () => ({ error: null, userCode: null }),
    signIn: async () => ({ error: null }),
    signOut: async () => {},
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    // Return default values if used outside provider
    return {
      user: { id: SYSTEM_USER_ID },
      session: null,
      userCode: "SISTEMA",
      userRole: "admin" as const,
      isAdmin: true,
      isFuncional: false,
      isProtectedUser: true,
      isApproved: true,
      isLoading: false,
      signUp: async () => ({ error: null, userCode: null }),
      signIn: async () => ({ error: null }),
      signOut: async () => {},
    };
  }
  return context;
}
