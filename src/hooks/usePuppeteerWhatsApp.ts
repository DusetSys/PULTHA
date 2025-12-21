import { useState, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface PuppeteerSession {
  sessionId: string;
  status: "waiting_scan" | "connected" | "disconnected" | "error";
  qrCode?: string;
  phoneNumber?: string;
}

type PuppeteerServerStatus = "checking" | "online" | "starting" | "offline" | "auth_required";

export function usePuppeteerWhatsApp() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [session, setSession] = useState<PuppeteerSession | null>(null);

  const [serverOnline, setServerOnline] = useState<boolean | null>(null);
  const [serverStatus, setServerStatus] = useState<PuppeteerServerStatus>("checking");
  const [serverMessage, setServerMessage] = useState<string | null>(null);

  const healthCheckPromiseRef = useRef<Promise<boolean> | null>(null);

  // Helper to check if user is authenticated before making calls
  const ensureAuthenticated = useCallback(async (): Promise<boolean> => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) {
      setServerStatus("auth_required");
      setServerMessage("Você precisa estar logado para usar esta funcionalidade.");
      return false;
    }
    return true;
  }, []);

  const checkServerHealth = useCallback(async (): Promise<boolean> => {
    if (healthCheckPromiseRef.current) return healthCheckPromiseRef.current;

    const promise = (async () => {
      setServerStatus("checking");
      setServerMessage(null);

      // Check if user is authenticated first
      const isAuth = await ensureAuthenticated();
      if (!isAuth) {
        return false;
      }

      try {
        const { data, error } = await supabase.functions.invoke("puppeteer-whatsapp", {
          body: { action: "health_check" },
        });

        if (error) {
          console.error("[Puppeteer] Health check error:", error);

          // Check if it's an auth error (401)
          if (error.message?.includes("401") || error.message?.includes("Unauthorized")) {
            setServerStatus("auth_required");
            setServerMessage("Sessão expirada. Por favor, faça login novamente.");
            return false;
          }

          setServerOnline(false);
          setServerStatus("offline");
          setServerMessage(error.message);
          return false;
        }

        const status = data?.status;

        if (status === "ok" || status === "online") {
          setServerOnline(true);
          setServerStatus("online");
          return true;
        }

        if (status === "starting") {
          setServerOnline(null);
          setServerStatus("starting");
          setServerMessage(data?.message || data?.error || null);
          return false;
        }

        setServerOnline(false);
        setServerStatus("offline");
        setServerMessage(data?.message || data?.error || null);
        return false;
      } catch (err) {
        console.error("[Puppeteer] Health check failed:", err);
        setServerOnline(false);
        setServerStatus("offline");
        setServerMessage("Falha ao verificar o servidor Puppeteer");
        return false;
      }
    })();

    healthCheckPromiseRef.current = promise;
    try {
      return await promise;
    } finally {
      healthCheckPromiseRef.current = null;
    }
  }, [ensureAuthenticated]);

  const createSession = useCallback(
    async (sessionId?: string): Promise<PuppeteerSession | null> => {
      // Check if user is authenticated first
      const isAuth = await ensureAuthenticated();
      if (!isAuth) {
        toast({
          title: "Autenticação necessária",
          description: "Faça login para conectar ao WhatsApp.",
          variant: "destructive",
        });
        return null;
      }

      setLoading(true);
      try {
        const { data, error } = await supabase.functions.invoke("puppeteer-whatsapp", {
          body: { action: "create_session", sessionId },
        });

        if (error) {
          // Check for auth errors
          if (error.message?.includes("401") || error.message?.includes("Unauthorized")) {
            toast({
              title: "Sessão expirada",
              description: "Por favor, faça login novamente.",
              variant: "destructive",
            });
            return null;
          }
          
          toast({
            title: "Erro ao criar sessão",
            description: error.message,
            variant: "destructive",
          });
          return null;
        }

        if (!data?.success) {
          toast({
            title: "Erro ao criar sessão",
            description: data?.error || "Erro desconhecido",
            variant: "destructive",
          });
          return null;
        }

        const newSession: PuppeteerSession = {
          sessionId: data.sessionId,
          status: data.status === "connected" ? "connected" : "waiting_scan",
          qrCode: data.qrCode,
          phoneNumber: data.phoneNumber,
        };

        setSession(newSession);

        if (newSession.status === "connected") {
          toast({
            title: "Já conectado!",
            description: `Número: ${newSession.phoneNumber || "Detectado"}`,
          });
        } else if (newSession.qrCode) {
          toast({
            title: "QR Code gerado!",
            description: "Escaneie com seu celular",
          });
        }

        return newSession;
      } catch (err: any) {
        console.error("[Puppeteer] Create session error:", err);
        toast({
          title: "Erro ao conectar",
          description: err.message || "Servidor não respondeu",
          variant: "destructive",
        });
        return null;
      } finally {
        setLoading(false);
      }
    },
    [toast, ensureAuthenticated]
  );

  const checkStatus = useCallback(async (sessionId: string): Promise<PuppeteerSession | null> => {
    try {
      const { data, error } = await supabase.functions.invoke("puppeteer-whatsapp", {
        body: { action: "check_status", sessionId },
      });

      if (error || !data?.success) {
        return null;
      }

      const updatedSession: PuppeteerSession = {
        sessionId,
        status:
          data.status === "connected"
            ? "connected"
            : data.status === "waiting_scan"
            ? "waiting_scan"
            : "disconnected",
        qrCode: data.qrCode,
        phoneNumber: data.phoneNumber,
      };

      setSession(updatedSession);
      return updatedSession;
    } catch (err) {
      console.error("[Puppeteer] Check status error:", err);
      return null;
    }
  }, []);

  const takeScreenshot = useCallback(async (sessionId: string): Promise<string | null> => {
    try {
      const { data, error } = await supabase.functions.invoke("puppeteer-whatsapp", {
        body: { action: "screenshot", sessionId },
      });

      if (error || !data?.success) {
        return null;
      }

      return data.screenshot;
    } catch (err) {
      console.error("[Puppeteer] Screenshot error:", err);
      return null;
    }
  }, []);

  const closeSession = useCallback(
    async (sessionId: string): Promise<boolean> => {
      try {
        const { data, error } = await supabase.functions.invoke("puppeteer-whatsapp", {
          body: { action: "close_session", sessionId },
        });

        if (error) {
          console.error("[Puppeteer] Close session error:", error);
          return false;
        }

        if (session?.sessionId === sessionId) {
          setSession(null);
        }

        return data?.success || false;
      } catch (err) {
        console.error("[Puppeteer] Close session error:", err);
        return false;
      }
    },
    [session]
  );

  const closeAllSessions = useCallback(async (): Promise<boolean> => {
    try {
      const { data, error } = await supabase.functions.invoke("puppeteer-whatsapp", {
        body: { action: "close_all_sessions" },
      });

      if (error) {
        console.error("[Puppeteer] Close all sessions error:", error);
        return false;
      }

      setSession(null);
      return data?.success || false;
    } catch (err) {
      console.error("[Puppeteer] Close all sessions error:", err);
      return false;
    }
  }, []);

  return {
    loading,
    session,
    serverOnline,
    serverStatus,
    serverMessage,
    checkServerHealth,
    createSession,
    checkStatus,
    takeScreenshot,
    closeSession,
    closeAllSessions,
  };
}
