import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { useAlertSound } from "@/hooks/useAlertSound";
import type { Json } from "@/integrations/supabase/types";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Smartphone,
  QrCode,
  Loader2,
  CheckCircle2,
  XCircle,
  Plus,
  Power,
  PowerOff,
  Trash2,
  RefreshCw,
  ArrowRight,
  ExternalLink,
  AlertTriangle,
  Monitor,
  Clock,
  Database,
  Wifi,
  WifiOff,
  Settings2,
} from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Switch } from "@/components/ui/switch";
import BrowserSessionsPanel from "@/components/BrowserSessionsPanel";

interface SessionState {
  hyperbrowser_session_id?: string;
  saved_at?: string;
  session_info?: Record<string, unknown>;
}

interface AccountMetadata {
  browser_status?: "disconnected" | "connecting" | "connected";
  phone_number?: string;
  last_connected_at?: string;
  hyperbrowser_session_id?: string;
  session_state?: SessionState;
  auto_reconnect_enabled?: boolean;
}

interface WhatsAppAccount {
  id: string;
  account_name: string;
  is_active: boolean;
  metadata: AccountMetadata | null;
}

const QR_EXPIRATION_SECONDS = 120;

export default function WhatsAppConnectionPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { showNotification, requestPermission } = usePushNotifications();
  const { playAlertSound } = useAlertSound();

  const [accounts, setAccounts] = useState<WhatsAppAccount[]>([]);
  const [loading, setLoading] = useState(true);

  const [connectingAccountId, setConnectingAccountId] = useState<string | null>(null);
  const [qrAccount, setQrAccount] = useState<WhatsAppAccount | null>(null);
  const [showQrDialog, setShowQrDialog] = useState(false);
  const [qrTimer, setQrTimer] = useState(QR_EXPIRATION_SECONDS);
  const [isQrExpired, setIsQrExpired] = useState(false);

  const [newAccountName, setNewAccountName] = useState("");
  const [showNewAccountDialog, setShowNewAccountDialog] = useState(false);
  const [creatingAccount, setCreatingAccount] = useState(false);

  // Hyperbrowser state
  const [hyperbrowserLoading, setHyperbrowserLoading] = useState(false);
  const [liveUrl, setLiveUrl] = useState<string | null>(null);
  const [hyperbrowserSessionId, setHyperbrowserSessionId] = useState<string | null>(null);
  const [qrScreenshot, setQrScreenshot] = useState<string | null>(null);
  const [qrScreenshotLoading, setQrScreenshotLoading] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState<Record<string, boolean>>({});
  const [lastStatusCheck, setLastStatusCheck] = useState<Date | null>(null);
  const [autoReconnecting, setAutoReconnecting] = useState<Record<string, boolean>>({});
  const [reconnectAttempts, setReconnectAttempts] = useState<Record<string, number>>({});
  
  // Error 429 state (session limit)
  const [sessionLimitError, setSessionLimitError] = useState(false);
  const [closingAllSessions, setClosingAllSessions] = useState(false);
  
  // Connectivity test state
  const [connectivityStatus, setConnectivityStatus] = useState<"idle" | "testing" | "ok" | "error">("idle");
  const [connectivityError, setConnectivityError] = useState<string | null>(null);
  
  // Blocked detection state (ERR_BLOCKED_BY_RESPONSE)
  const [isWhatsAppBlocked, setIsWhatsAppBlocked] = useState(false);
  const [consecutiveEmptyScreenshots, setConsecutiveEmptyScreenshots] = useState(0);
  const [qrCaptureError, setQrCaptureError] = useState<string | null>(null);

  // Timer para expiração do QR code
  useEffect(() => {
    if (!showQrDialog || !liveUrl) {
      setQrTimer(QR_EXPIRATION_SECONDS);
      setIsQrExpired(false);
      return;
    }

    const interval = setInterval(() => {
      setQrTimer((prev) => {
        if (prev <= 1) {
          setIsQrExpired(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [showQrDialog, liveUrl]);

  const resetQrCode = useCallback(async () => {
    if (!qrAccount) return;
    setQrTimer(QR_EXPIRATION_SECONDS);
    setIsQrExpired(false);
    // Restart hyperbrowser session
    await startHyperbrowserSession(qrAccount);
  }, [qrAccount]);

  useEffect(() => {
    if (user) void fetchAccounts();
  }, [user]);

  // Periodic background check for connected accounts
  // Auto-reconnect function
  const autoReconnect = useCallback(async (account: WhatsAppAccount) => {
    const maxAttempts = 3;
    const currentAttempts = reconnectAttempts[account.id] || 0;

    if (currentAttempts >= maxAttempts) {
      console.log(`[WhatsApp] Max reconnect attempts reached for ${account.account_name}`);
      
      // Play alert sound
      playAlertSound("error");
      
      // Send push notification for failed reconnection
      showNotification("WhatsApp: Reconexão falhou", {
        body: `${account.account_name}: Sessão expirou. Reconecte manualmente.`,
        tag: `whatsapp-reconnect-failed-${account.id}`,
        requireInteraction: true,
      });
      
      // Also save to notifications table for persistence
      if (user) {
        await supabase.from("notifications").insert({
          user_id: user.id,
          title: "WhatsApp: Reconexão falhou",
          message: `${account.account_name}: Sessão expirou após ${maxAttempts} tentativas. Reconecte manualmente.`,
          type: "whatsapp_session_expired",
          data: { accountId: account.id, accountName: account.account_name } as unknown as Json,
        });
      }

      toast({
        title: "Reconexão falhou",
        description: `${account.account_name}: Tente reconectar manualmente`,
        variant: "destructive",
      });
      setReconnectAttempts(prev => ({ ...prev, [account.id]: 0 }));
      return false;
    }

    setAutoReconnecting(prev => ({ ...prev, [account.id]: true }));
    setReconnectAttempts(prev => ({ ...prev, [account.id]: currentAttempts + 1 }));

    try {
      console.log(`[WhatsApp] Auto-reconnecting ${account.account_name} (attempt ${currentAttempts + 1}/${maxAttempts})`);
      
      // First, try to restore saved session
      const { data: restoreData, error: restoreError } = await supabase.functions.invoke("hyperbrowser-session", {
        body: {
          action: "restore_session",
          accountId: account.id,
        },
      });

      if (!restoreError && restoreData?.success && restoreData?.restored) {
        console.log(`[WhatsApp] Session restored for ${account.account_name}`);
        
        // Update account status
        await supabase
          .from("social_accounts")
          .update({
            is_active: true,
            is_verified: true,
            metadata: {
              phone_number: account.metadata?.phone_number ?? null,
              browser_status: "connected",
              last_connected_at: new Date().toISOString(),
              hyperbrowser_session_id: restoreData.sessionId,
            },
          })
          .eq("id", account.id);

        toast({
          title: "Reconectado automaticamente!",
          description: `${account.account_name} está ativo novamente`,
        });
        
        setReconnectAttempts(prev => ({ ...prev, [account.id]: 0 }));
        await fetchAccounts();
        return true;
      }

      // If restore failed, try creating a new session silently
      console.log(`[WhatsApp] Restore failed, creating new session for ${account.account_name}`);
      
      const { data: createData, error: createError } = await supabase.functions.invoke("hyperbrowser-session", {
        body: {
          action: "create_session",
        },
      });

      if (!createError && createData?.success && createData?.sessionId) {
        // Navigate to WhatsApp Web
        await supabase.functions.invoke("hyperbrowser-session", {
          body: {
            action: "navigate",
            sessionId: createData.sessionId,
            url: "https://web.whatsapp.com",
          },
        });

        // Wait a bit and check if already logged in (session might have cookies)
        await new Promise(resolve => setTimeout(resolve, 5000));

        const { data: scrapeData } = await supabase.functions.invoke("hyperbrowser-session", {
          body: {
            action: "scrape_with_screenshot",
            sessionId: createData.sessionId,
            url: "https://web.whatsapp.com",
          },
        });

        const html = scrapeData?.data?.html || "";
        const isConnected =
          html.includes("pane-side") ||
          html.includes('data-testid="chat-list"') ||
          html.includes('data-testid="default-user"');

        if (isConnected) {
          console.log(`[WhatsApp] Auto-login successful for ${account.account_name}`);
          
          // Save session and update account
          await supabase.functions.invoke("hyperbrowser-session", {
            body: {
              action: "save_session",
              sessionId: createData.sessionId,
              accountId: account.id,
            },
          });

          await supabase
            .from("social_accounts")
            .update({
              is_active: true,
              is_verified: true,
              metadata: {
                phone_number: account.metadata?.phone_number ?? null,
                browser_status: "connected",
                last_connected_at: new Date().toISOString(),
                hyperbrowser_session_id: createData.sessionId,
              },
            })
            .eq("id", account.id);

          toast({
            title: "Reconectado automaticamente!",
            description: `${account.account_name} está ativo novamente`,
          });
          
          setReconnectAttempts(prev => ({ ...prev, [account.id]: 0 }));
          await fetchAccounts();
          return true;
        } else {
          // QR code needed, stop session and notify user
          await supabase.functions.invoke("hyperbrowser-session", {
            body: {
              action: "stop_session",
              sessionId: createData.sessionId,
            },
          });

          toast({
            title: "Reconexão requer QR Code",
            description: `${account.account_name}: Clique em 'Restaurar' para escanear`,
            variant: "destructive",
          });
          
          setReconnectAttempts(prev => ({ ...prev, [account.id]: 0 }));
          return false;
        }
      }

      return false;
    } catch (err) {
      console.error("[WhatsApp] Auto-reconnect error:", err);
      return false;
    } finally {
      setAutoReconnecting(prev => ({ ...prev, [account.id]: false }));
    }
  }, [reconnectAttempts, toast, showNotification, user, playAlertSound]);

  const checkAccountStatus = useCallback(async (account: WhatsAppAccount, autoReconnectEnabled = true) => {
    if (!account.metadata?.hyperbrowser_session_id) return;
    
    setCheckingStatus(prev => ({ ...prev, [account.id]: true }));
    
    try {
      const { data, error } = await supabase.functions.invoke("hyperbrowser-session", {
        body: {
          action: "get_session",
          sessionId: account.metadata.hyperbrowser_session_id,
        },
      });

      if (error || !data?.success) {
        // Session is no longer active
        console.log(`[WhatsApp] Account ${account.account_name} session expired`);
        
        // Update status to disconnected first
        await supabase
          .from("social_accounts")
          .update({
            metadata: {
              phone_number: account.metadata?.phone_number ?? null,
              browser_status: "disconnected",
              last_connected_at: account.metadata?.last_connected_at ?? null,
            },
          })
          .eq("id", account.id);
        
        await fetchAccounts();

        // Try auto-reconnect if enabled
        if (autoReconnectEnabled) {
          toast({ 
            title: "Sessão expirada", 
            description: `Tentando reconectar ${account.account_name}...`,
          });
          
          // Small delay before reconnect attempt
          setTimeout(() => {
            autoReconnect(account);
          }, 2000);
        } else {
          toast({ 
            title: "Sessão expirada", 
            description: `${account.account_name} precisa reconectar`,
            variant: "destructive" 
          });
        }
      } else {
        const sessionStatus = data?.session?.status || data?.session?.session?.status;
        if (sessionStatus !== 'active') {
          console.log(`[WhatsApp] Account ${account.account_name} session status: ${sessionStatus}`);
        }
      }
    } catch (err) {
      console.error("[WhatsApp] Check status error:", err);
    } finally {
      setCheckingStatus(prev => ({ ...prev, [account.id]: false }));
      setLastStatusCheck(new Date());
    }
  }, [toast, autoReconnect]);

  // Run periodic check every 5 minutes
  useEffect(() => {
    if (!accounts.length) return;

    const connectedAccounts = accounts.filter(
      a => a.metadata?.browser_status === "connected" && a.metadata?.hyperbrowser_session_id
    );

    if (!connectedAccounts.length) return;

    const checkAll = async () => {
      for (const account of connectedAccounts) {
        // Use the account's auto-reconnect setting (default: true)
        const autoReconnectEnabled = account.metadata?.auto_reconnect_enabled !== false;
        await checkAccountStatus(account, autoReconnectEnabled);
      }
    };

    // Initial check after 30 seconds
    const initialTimeout = setTimeout(checkAll, 30000);
    
    // Then every 5 minutes
    const interval = setInterval(checkAll, 5 * 60 * 1000);

    return () => {
      clearTimeout(initialTimeout);
      clearInterval(interval);
    };
  }, [accounts, checkAccountStatus]);

  // Cleanup hyperbrowser session when dialog closes
  useEffect(() => {
    if (!showQrDialog && hyperbrowserSessionId) {
      stopHyperbrowserSession(hyperbrowserSessionId);
      setHyperbrowserSessionId(null);
      setLiveUrl(null);
      setQrScreenshot(null);
      setQrScreenshotLoading(false);
    }
  }, [showQrDialog]);

  const toScreenshotSrc = (raw: string) => {
    if (!raw) return "";
    if (raw.startsWith("data:")) return raw;
    if (raw.startsWith("http")) return raw;
    return `data:image/png;base64,${raw}`;
  };

  // Poll screenshot to show the QR inside the system AND auto-detect connection
  useEffect(() => {
    if (!showQrDialog || !hyperbrowserSessionId) return;

    let cancelled = false;
    let emptyCount = 0;

    const tick = async () => {
      setQrScreenshotLoading(true);
      try {
        // Use scrape_with_screenshot to get both HTML and screenshot
        const { data, error } = await supabase.functions.invoke("hyperbrowser-session", {
          body: {
            action: "scrape_with_screenshot",
            sessionId: hyperbrowserSessionId,
            url: "https://web.whatsapp.com",
          },
        });

        if (cancelled) return;

        const shot = data?.data?.screenshot || data?.screenshot || null;
        const html = data?.data?.html || data?.html || "";
        const markdown = data?.data?.markdown || data?.markdown || "";
        const scrapeStatus = data?.data?.status || data?.status || null;
        const scrapeJobError = data?.data?.error || data?.error || null;

        // ---------- Blocked Detection (ERR_BLOCKED_BY_RESPONSE) ----------
        // Check for explicitly blocked page indicators (more strict to avoid false positives)
        const hasExplicitBlockError =
          html.includes("ERR_BLOCKED_BY_RESPONSE") ||
          html.includes("net::ERR_BLOCKED") ||
          html.includes("BLOCKED_BY_CLIENT") ||
          html.includes("This site can't be reached") ||
          html.includes("Access Denied") ||
          html.includes("403 Forbidden");

        // If the scrape job is explicitly failing, show a clear error (don't treat as network block)
        if (!error && scrapeStatus === "failed" && !shot) {
          const msg =
            (typeof scrapeJobError === "string" && scrapeJobError.trim().length ? scrapeJobError : null) ||
            "Falha ao capturar o QR Code do WhatsApp. Tente reiniciar a sessão (ou abrir em nova aba se sua rede permitir).";
          setQrCaptureError((prev) => (prev === msg ? prev : msg));
        } else if (shot) {
          setQrCaptureError(null);
        }

        // Check for consecutive empty/failed screenshots (possible network block)
        // Only count as empty if we got NO screenshot AND html is truly empty/error AND job is not failed
        if (!shot && html.length < 50 && !error && scrapeStatus !== "failed") {
          emptyCount++;
          setConsecutiveEmptyScreenshots(emptyCount);
          // Need MORE consecutive failures before declaring blocked (10 instead of 5)
          if (emptyCount >= 10) {
            console.log("[WhatsApp] Detected possible network block (10+ empty responses)");
            setIsWhatsAppBlocked(true);
            setConnectivityError("WhatsApp Web pode estar bloqueado pela rede. Verifique sua conexão ou firewall.");
          }
        } else if (shot) {
          // Reset counter when we get a valid screenshot
          emptyCount = 0;
          setConsecutiveEmptyScreenshots(0);
        }

        // Only mark as blocked if we have explicit block error in HTML
        if (hasExplicitBlockError) {
          console.log("[WhatsApp] WhatsApp Web appears to be blocked (explicit error detected)");
          setIsWhatsAppBlocked(true);
          setConnectivityError("WhatsApp Web bloqueado. Sua rede ou firewall pode estar impedindo o acesso.");
        }

        // Update screenshot if we got a valid one (don't require explicit non-blocked check)
        if (!error && shot) {
          setQrScreenshot(shot);
          setQrCaptureError(null);
          // If we're getting screenshots, we're not blocked
          if (isWhatsAppBlocked && !hasExplicitBlockError) {
            setIsWhatsAppBlocked(false);
            setConnectivityError(null);
          }
        }

        // ---------- Explicit QR Detection ----------
        // WhatsApp landing page indicators (QR code visible):
        const hasQrCode =
          html.includes('data-testid="qrcode"') ||
          html.includes('data-ref="') || // QR canvas
          html.includes("landing-wrapper") ||
          html.includes("_1jJ70") || // old QR container class
          html.includes("landing-main") ||
          markdown.toLowerCase().includes("qr code") ||
          markdown.toLowerCase().includes("vincular") ||
          markdown.toLowerCase().includes("link a device");

        // Connected indicators:
        const isConnected =
          html.includes("pane-side") ||
          html.includes('data-testid="chat-list"') ||
          html.includes('data-testid="default-user"') ||
          html.includes('data-testid="chatlist-header"') ||
          html.includes('data-testid="menu-bar-menu"') ||
          markdown.includes("Mensagens") ||
          markdown.includes("Conversas") ||
          (html.includes("app-wrapper-web") && !html.includes("landing-wrapper") && !hasQrCode);

        // Only auto-confirm if connected AND not showing QR
        if (isConnected && !hasQrCode && qrAccount) {
          console.log("[WhatsApp] Auto-detected connection! (no QR, has chat list)");
          toast({ title: "WhatsApp conectado automaticamente!" });
          void autoConfirmConnection(qrAccount);
        }
      } catch (err) {
        console.error("[WhatsApp] Screenshot/scrape error:", err);
        emptyCount++;
        setConsecutiveEmptyScreenshots(emptyCount);
      } finally {
        if (!cancelled) setQrScreenshotLoading(false);
      }
    };

    void tick();
    const interval = setInterval(() => void tick(), 3500);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [showQrDialog, hyperbrowserSessionId, qrAccount]);

  // Save session state for persistence
  const saveSessionState = useCallback(async (account: WhatsAppAccount, sessionId: string) => {
    try {
      console.log("[WhatsApp] Saving session state for persistence...");
      const { data, error } = await supabase.functions.invoke("hyperbrowser-session", {
        body: {
          action: "save_session",
          sessionId,
          accountId: account.id,
        },
      });

      if (error) {
        console.error("[WhatsApp] Error saving session state:", error);
      } else {
        console.log("[WhatsApp] Session state saved:", data);
      }
    } catch (err) {
      console.error("[WhatsApp] Save session error:", err);
    }
  }, []);

  // Try to restore a saved session
  const tryRestoreSession = useCallback(async (account: WhatsAppAccount): Promise<boolean> => {
    try {
      console.log("[WhatsApp] Trying to restore saved session...");
      const { data, error } = await supabase.functions.invoke("hyperbrowser-session", {
        body: {
          action: "restore_session",
          accountId: account.id,
        },
      });

      if (error) {
        console.log("[WhatsApp] Restore session error:", error);
        return false;
      }

      if (data?.success && data?.restored) {
        console.log("[WhatsApp] Session restored successfully!");
        setHyperbrowserSessionId(data.sessionId);
        setLiveUrl(data.liveUrl);
        toast({ title: "Sessão restaurada!", description: "Conexão anterior recuperada." });
        return true;
      }

      if (data?.needsNewSession) {
        console.log("[WhatsApp] No valid saved session, needs new one");
      }

      return false;
    } catch (err) {
      console.error("[WhatsApp] Restore session error:", err);
      return false;
    }
  }, [toast]);

  // Auto-confirm when connection is detected
  const autoConfirmConnection = useCallback(async (account: WhatsAppAccount) => {
    try {
      // Save session state BEFORE stopping
      if (hyperbrowserSessionId) {
        await saveSessionState(account, hyperbrowserSessionId);
        // Don't stop the session - keep it alive for persistence
        // await stopHyperbrowserSession(hyperbrowserSessionId);
      }

      const existingMetadata = (account.metadata || {}) as { [key: string]: unknown };
      await supabase
        .from("social_accounts")
        .update({
          is_active: true,
          is_verified: true,
          metadata: JSON.parse(JSON.stringify({
            ...existingMetadata,
            phone_number: account.metadata?.phone_number,
            browser_status: "connected",
            last_connected_at: new Date().toISOString(),
            hyperbrowser_session_id: hyperbrowserSessionId || account.metadata?.hyperbrowser_session_id || null,
          })),
        })
        .eq("id", account.id);

      toast({ title: "Sessão salva!", description: "A conexão será mantida." });
      setShowQrDialog(false);
      setConnectingAccountId(null);
      setQrAccount(null);
      setLiveUrl(null);
      setHyperbrowserSessionId(null);
      setQrScreenshot(null);
      await fetchAccounts();
    } catch (error: any) {
      console.error("Auto-confirm connection error:", error);
    }
  }, [hyperbrowserSessionId, saveSessionState, toast]);

  const fetchAccounts = async () => {
    setLoading(true);

    const { data, error } = await supabase
      .from("social_accounts")
      .select("*")
      .eq("user_id", user?.id)
      .eq("platform", "whatsapp")
      .order("created_at", { ascending: false });

    if (error) {
      console.error(error);
      toast({ title: "Erro ao carregar contas", variant: "destructive" });
    }

    if (data) setAccounts(data as WhatsAppAccount[]);

    setLoading(false);
  };

  const createNewAccount = async () => {
    if (!newAccountName.trim()) {
      toast({ title: "Nome da conta é obrigatório", variant: "destructive" });
      return;
    }

    setCreatingAccount(true);

    try {
      const { error } = await supabase.from("social_accounts").insert({
        user_id: user?.id,
        platform: "whatsapp",
        account_name: newAccountName.trim(),
        is_active: false,
        is_verified: false,
        daily_limit: 500,
        hourly_limit: 60,
        metadata: { browser_status: "disconnected" },
      });

      if (error) throw error;

      toast({ title: "Conta criada com sucesso!" });
      setShowNewAccountDialog(false);
      setNewAccountName("");
      await fetchAccounts();
    } catch (error: any) {
      toast({ title: "Erro ao criar conta", description: error.message, variant: "destructive" });
    } finally {
      setCreatingAccount(false);
    }
  };

  // Force close all active sessions (for 429 error recovery)
  const closeAllActiveSessions = useCallback(async () => {
    setClosingAllSessions(true);
    try {
      console.log("[WhatsApp] Force closing all active sessions...");
      const { data, error } = await supabase.functions.invoke("hyperbrowser-session", {
        body: { action: "close_all_sessions" },
      });

      if (error) {
        console.error("[WhatsApp] Error closing sessions:", error);
        toast({ title: "Erro ao fechar sessões", description: error.message, variant: "destructive" });
        return false;
      }

      console.log("[WhatsApp] Close all sessions result:", data);
      
      if (data?.stillActive) {
        toast({ 
          title: "Sessões ainda ativas", 
          description: "Algumas sessões ainda estão ativas. Aguarde mais alguns segundos.", 
          variant: "destructive" 
        });
      } else {
        toast({ title: "Sessões fechadas!", description: "Você já pode tentar conectar novamente." });
      }
      
      setSessionLimitError(false);
      return true;
    } catch (err: any) {
      console.error("[WhatsApp] Close all sessions error:", err);
      toast({ title: "Erro ao fechar sessões", variant: "destructive" });
      return false;
    } finally {
      setClosingAllSessions(false);
    }
  }, [toast]);

  // Connectivity test before opening WhatsApp
  const testConnectivity = useCallback(async (): Promise<boolean> => {
    setConnectivityStatus("testing");
    setConnectivityError(null);
    
    try {
      console.log("[WhatsApp] Testing connectivity...");
      const { data, error } = await supabase.functions.invoke("hyperbrowser-session", {
        body: { action: "connectivity_test" },
      });

      if (error || !data?.success) {
        const errMsg = data?.error || error?.message || "Falha no teste de conectividade";
        console.error("[WhatsApp] Connectivity test failed:", errMsg);
        setConnectivityStatus("error");
        setConnectivityError(errMsg);
        toast({
          title: "Problema de conectividade",
          description: errMsg,
          variant: "destructive",
        });
        return false;
      }

      console.log("[WhatsApp] Connectivity OK:", data);
      setConnectivityStatus("ok");
      return true;
    } catch (err: any) {
      console.error("[WhatsApp] Connectivity test error:", err);
      setConnectivityStatus("error");
      setConnectivityError(err.message || "Erro de rede");
      toast({
        title: "Erro ao testar conectividade",
        description: err.message,
        variant: "destructive",
      });
      return false;
    }
  }, [toast]);

  const startHyperbrowserSession = async (account: WhatsAppAccount) => {
    setHyperbrowserLoading(true);
    setLiveUrl(null);
    setQrScreenshot(null);
    setQrScreenshotLoading(false);
    setSessionLimitError(false);
    setIsWhatsAppBlocked(false);
    setConsecutiveEmptyScreenshots(0);
    setConnectivityError(null);

    try {
      // Test connectivity first
      const isConnectivityOk = await testConnectivity();
      if (!isConnectivityOk) {
        setHyperbrowserLoading(false);
        return;
      }

      console.log("[WhatsApp] Starting Hyperbrowser session...");
      
      const { data, error } = await supabase.functions.invoke("hyperbrowser-session", {
        body: {
          action: "create_session",
        },
      });

      console.log("[WhatsApp] Hyperbrowser response:", data);

      if (error) {
        throw new Error(error.message || "Erro ao criar sessão");
      }

      // Handle 429 error (session limit)
      if (!data?.success && data?.code === 429) {
        console.log("[WhatsApp] Session limit reached (429)");
        setSessionLimitError(true);
        toast({
          title: "Limite de sessões atingido",
          description: "Feche a sessão ativa e tente novamente.",
          variant: "destructive",
        });
        setHyperbrowserLoading(false);
        return;
      }

      if (!data?.success && data?.error) {
        throw new Error(data.error);
      }

      const sessionId = data?.sessionId || data?.session?.id;
      const sessionLiveUrl = data?.liveUrl || data?.session?.liveUrl;

      if (!sessionLiveUrl) {
        throw new Error("URL do navegador não retornada");
      }

      setHyperbrowserSessionId(sessionId);
      setLiveUrl(sessionLiveUrl);

      // Navigate to WhatsApp Web
      if (sessionId) {
        console.log("[WhatsApp] Navigating to WhatsApp Web...");
        await supabase.functions.invoke("hyperbrowser-session", {
          body: {
            action: "navigate",
            sessionId,
            url: "https://web.whatsapp.com",
          },
        });
        
        // Wait for page to load before starting screenshot polling
        console.log("[WhatsApp] Waiting for page to load...");
        await new Promise(resolve => setTimeout(resolve, 4000));
      }

      // Update account metadata
      await supabase
        .from("social_accounts")
        .update({
          metadata: {
            phone_number: account.metadata?.phone_number ?? null,
            browser_status: "connecting",
            hyperbrowser_session_id: sessionId ?? null,
          },
        })
        .eq("id", account.id);

      toast({ title: "Navegador aberto!", description: "Escaneie o QR Code com seu celular." });
    } catch (error: any) {
      console.error("[WhatsApp] Hyperbrowser error:", error);
      toast({
        title: "Erro ao abrir navegador",
        description: error.message || "Tente novamente em alguns segundos",
        variant: "destructive",
      });
    } finally {
      setHyperbrowserLoading(false);
    }
  };

  const stopHyperbrowserSession = async (sessionId: string) => {
    try {
      console.log("[WhatsApp] Stopping Hyperbrowser session:", sessionId);
      await supabase.functions.invoke("hyperbrowser-session", {
        body: {
          action: "stop_session",
          sessionId,
        },
      });
    } catch (error) {
      console.error("[WhatsApp] Error stopping session:", error);
    }
  };

  const startConnection = async (account: WhatsAppAccount) => {
    setConnectingAccountId(account.id);
    setQrAccount(account);
    setShowQrDialog(true);
    setQrTimer(QR_EXPIRATION_SECONDS);
    setIsQrExpired(false);

    try {
      const existingMetadata = (account.metadata || {}) as { [key: string]: unknown };
      await supabase
        .from("social_accounts")
        .update({
          metadata: JSON.parse(JSON.stringify({
            ...existingMetadata,
            phone_number: account.metadata?.phone_number ?? null,
            browser_status: "connecting",
          })),
        })
        .eq("id", account.id);

      await fetchAccounts();
      
      // Try to restore saved session first
      const restored = await tryRestoreSession(account);
      
      if (!restored) {
        // No saved session, start new Hyperbrowser session
        await startHyperbrowserSession(account);
      }
    } catch (error: any) {
      console.error("WhatsApp connect error:", error);
      toast({ title: "Erro ao iniciar conexão", variant: "destructive" });
      setConnectingAccountId(null);
    }
  };

  const confirmConnection = async (account: WhatsAppAccount) => {
    try {
      // Save session state for persistence BEFORE anything else
      if (hyperbrowserSessionId) {
        await saveSessionState(account, hyperbrowserSessionId);
        // Keep session alive for persistence instead of stopping
        // await stopHyperbrowserSession(hyperbrowserSessionId);
      }

      const existingMetadata = (account.metadata || {}) as { [key: string]: unknown };
      await supabase
        .from("social_accounts")
        .update({
          is_active: true,
          is_verified: true,
          metadata: JSON.parse(JSON.stringify({
            ...existingMetadata,
            phone_number: account.metadata?.phone_number ?? null,
            browser_status: "connected",
            last_connected_at: new Date().toISOString(),
            hyperbrowser_session_id: hyperbrowserSessionId || account.metadata?.hyperbrowser_session_id || null,
          })),
        })
        .eq("id", account.id);

      toast({ title: "WhatsApp conectado!", description: "Sessão salva para reconexão automática." });
      setShowQrDialog(false);
      setConnectingAccountId(null);
      setQrAccount(null);
      setLiveUrl(null);
      setHyperbrowserSessionId(null);
      await fetchAccounts();
    } catch (error: any) {
      console.error("Confirm connection error:", error);
      toast({ title: "Erro ao confirmar", description: error.message, variant: "destructive" });
    }
  };

  const disconnectAccount = async (account: WhatsAppAccount) => {
    try {
      const existingMetadata = (account.metadata || {}) as { [key: string]: unknown };
      await supabase
        .from("social_accounts")
        .update({
          is_active: false,
          is_verified: false,
          metadata: JSON.parse(JSON.stringify({
            ...existingMetadata,
            phone_number: account.metadata?.phone_number ?? null,
            browser_status: "disconnected",
          })),
        })
        .eq("id", account.id);

      toast({ title: "Conta desconectada" });
      await fetchAccounts();
    } catch (error) {
      toast({ title: "Erro ao desconectar", variant: "destructive" });
    }
  };

  const deleteAccount = async (account: WhatsAppAccount) => {
    try {
      await supabase.from("social_accounts").delete().eq("id", account.id);
      toast({ title: "Conta removida" });
      await fetchAccounts();
    } catch (error) {
      toast({ title: "Erro ao remover conta", variant: "destructive" });
    }
  };

  // Toggle auto-reconnect setting for an account
  const toggleAutoReconnect = async (account: WhatsAppAccount, enabled: boolean) => {
    try {
      await supabase
        .from("social_accounts")
        .update({
          metadata: {
            ...account.metadata,
            auto_reconnect_enabled: enabled,
          } as unknown as Json,
        })
        .eq("id", account.id);

      toast({
        title: enabled ? "Reconexão automática ativada" : "Reconexão automática desativada",
        description: account.account_name,
      });
      await fetchAccounts();
    } catch (error) {
      toast({ title: "Erro ao atualizar configuração", variant: "destructive" });
    }
  };

  const getStatusBadge = (account: WhatsAppAccount) => {
    const status = account.metadata?.browser_status || "disconnected";

    switch (status) {
      case "connected":
        return (
          <Badge className="bg-green-500/20 text-green-500 border-green-500/30">
            <CheckCircle2 className="w-3 h-3 mr-1" />
            Conectado
          </Badge>
        );
      case "connecting":
        return (
          <Badge className="bg-yellow-500/20 text-yellow-500 border-yellow-500/30">
            <Loader2 className="w-3 h-3 mr-1 animate-spin" />
            Conectando
          </Badge>
        );
      default:
        return (
          <Badge variant="secondary">
            <XCircle className="w-3 h-3 mr-1" />
            Desconectado
          </Badge>
        );
    }
  };

  // Check if account has a saved session
  const hasSavedSession = (account: WhatsAppAccount) => {
    return !!(account.metadata?.session_state?.saved_at || account.metadata?.hyperbrowser_session_id);
  };

  // Get session age for display
  const getSessionAge = (account: WhatsAppAccount) => {
    const savedAt = account.metadata?.session_state?.saved_at || account.metadata?.last_connected_at;
    if (!savedAt) return null;
    
    const saved = new Date(savedAt);
    const now = new Date();
    const diffMs = now.getTime() - saved.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);
    
    if (diffDays > 0) return `${diffDays}d atrás`;
    if (diffHours > 0) return `${diffHours}h atrás`;
    return "Agora";
  };

  return (
    <DashboardLayout
      title="Conexão WhatsApp"
      description="Conecte suas contas usando o WhatsApp Web"
    >
      <div className="space-y-6">
        {/* Header Actions */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Smartphone className="w-6 h-6 text-whatsapp" />
            <h1 className="text-xl font-semibold">Contas WhatsApp</h1>
          </div>

          <div className="flex items-center gap-2">
            <BrowserSessionsPanel />

            <Dialog open={showNewAccountDialog} onOpenChange={setShowNewAccountDialog}>
              <DialogTrigger asChild>
                <Button className="bg-whatsapp hover:bg-whatsapp/90">
                  <Plus className="w-4 h-4 mr-2" />
                  Nova Conta
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Adicionar Conta WhatsApp</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label>Nome da Conta</Label>
                    <Input
                      placeholder="Ex: WhatsApp Comercial"
                      value={newAccountName}
                      onChange={(e) => setNewAccountName(e.target.value)}
                    />
                  </div>
                  <Button
                    onClick={createNewAccount}
                    disabled={creatingAccount}
                    className="w-full bg-whatsapp hover:bg-whatsapp/90"
                  >
                    {creatingAccount ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Plus className="w-4 h-4 mr-2" />
                    )}
                    Criar Conta
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Info Card */}
        <Card className="border-whatsapp/30 bg-whatsapp/5">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <QrCode className="w-8 h-8 text-whatsapp shrink-0" />
              <div>
                <h2 className="font-medium text-whatsapp">Como conectar</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  1. Clique em "Conectar" na conta desejada<br />
                  2. Aguarde o navegador abrir dentro do sistema<br />
                  3. Escaneie o QR Code com seu celular<br />
                  4. A conexão será detectada automaticamente!
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Accounts List */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-whatsapp" />
          </div>
        ) : accounts.length === 0 ? (
          <Card className="glass">
            <CardContent className="py-12 text-center">
              <Smartphone className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="font-medium mb-2">Nenhuma conta configurada</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Adicione sua primeira conta WhatsApp para começar
              </p>
              <Button
                onClick={() => setShowNewAccountDialog(true)}
                className="bg-whatsapp hover:bg-whatsapp/90"
              >
                <Plus className="w-4 h-4 mr-2" />
                Adicionar Conta
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {accounts.map((account) => (
              <Card key={account.id} className="glass">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-full bg-whatsapp/20 flex items-center justify-center">
                        <Smartphone className="w-6 h-6 text-whatsapp" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-medium">{account.account_name}</h3>
                          {/* Session saved indicator */}
                          {hasSavedSession(account) && account.metadata?.browser_status !== "connected" && (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger>
                                  <Badge variant="outline" className="bg-blue-500/10 text-blue-500 border-blue-500/30 text-xs px-1.5 py-0.5">
                                    <Database className="w-3 h-3 mr-1" />
                                    Sessão salva
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <p>Sessão pode ser restaurada automaticamente</p>
                                  <p className="text-xs text-muted-foreground">Salva: {getSessionAge(account)}</p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )}
                          {/* Checking status indicator */}
                          {checkingStatus[account.id] && (
                            <Loader2 className="w-3 h-3 animate-spin text-muted-foreground" />
                          )}
                          {/* Auto-reconnecting indicator */}
                          {autoReconnecting[account.id] && (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger>
                                  <Badge variant="outline" className="bg-orange-500/10 text-orange-500 border-orange-500/30 text-xs px-1.5 py-0.5 animate-pulse">
                                    <RefreshCw className="w-3 h-3 mr-1 animate-spin" />
                                    Reconectando...
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <p>Tentando restaurar a conexão automaticamente</p>
                                  <p className="text-xs text-muted-foreground">Tentativa {reconnectAttempts[account.id] || 1} de 3</p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          {getStatusBadge(account)}
                          {account.metadata?.phone_number && (
                            <span className="text-xs text-muted-foreground">
                              {account.metadata.phone_number}
                            </span>
                          )}
                          {/* Connection age for connected accounts */}
                          {account.metadata?.browser_status === "connected" && account.metadata?.last_connected_at && (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger>
                                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                                    <Clock className="w-3 h-3" />
                                    {getSessionAge(account)}
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <p>Última conexão: {new Date(account.metadata.last_connected_at).toLocaleString()}</p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {/* Auto-reconnect toggle */}
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <div className="flex items-center gap-1.5 mr-2">
                              <Switch
                                checked={account.metadata?.auto_reconnect_enabled !== false}
                                onCheckedChange={(checked) => toggleAutoReconnect(account, checked)}
                                className="data-[state=checked]:bg-whatsapp"
                              />
                              <Settings2 className="w-3.5 h-3.5 text-muted-foreground" />
                            </div>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>Reconexão automática: {account.metadata?.auto_reconnect_enabled !== false ? "Ativada" : "Desativada"}</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>

                      {account.metadata?.browser_status === "connected" ? (
                        <>
                          {/* Check status button */}
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => checkAccountStatus(account, account.metadata?.auto_reconnect_enabled !== false)}
                                  disabled={checkingStatus[account.id]}
                                  className="text-muted-foreground hover:text-foreground"
                                >
                                  {checkingStatus[account.id] ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : (
                                    <Wifi className="w-4 h-4" />
                                  )}
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                <p>Verificar conexão</p>
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => disconnectAccount(account)}
                          >
                            <PowerOff className="w-4 h-4 mr-1" />
                            Desconectar
                          </Button>
                        </>
                      ) : account.metadata?.browser_status === "connecting" &&
                        connectingAccountId === account.id ? (
                        <Button
                          size="sm"
                          onClick={() => confirmConnection(account)}
                          className="bg-green-500 hover:bg-green-600"
                        >
                          <CheckCircle2 className="w-4 h-4 mr-1" />
                          Confirmar
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          onClick={() => startConnection(account)}
                          disabled={!!connectingAccountId}
                          className="bg-whatsapp hover:bg-whatsapp/90"
                        >
                          {connectingAccountId === account.id ? (
                            <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                          ) : hasSavedSession(account) ? (
                            <RefreshCw className="w-4 h-4 mr-1" />
                          ) : (
                            <Power className="w-4 h-4 mr-1" />
                          )}
                          {hasSavedSession(account) ? "Restaurar" : "Conectar"}
                        </Button>
                      )}

                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => deleteAccount(account)}
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* QR Code Dialog with Embedded Browser */}
        <Dialog
          open={showQrDialog}
          onOpenChange={(open) => {
            setShowQrDialog(open);
            if (!open) {
              setConnectingAccountId(null);
              setQrAccount(null);
            }
          }}
        >
          <DialogContent className="max-w-4xl h-[85vh] flex flex-col">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-xl">
                <QrCode className="w-6 h-6 text-whatsapp" />
                Conectar WhatsApp - {qrAccount?.account_name}
              </DialogTitle>
            </DialogHeader>

            <div className="flex-1 flex flex-col gap-4 min-h-0">
              {/* Loading State */}
              {hyperbrowserLoading && (
                <div className="flex-1 flex flex-col items-center justify-center py-12">
                  <Loader2 className="w-16 h-16 animate-spin text-whatsapp mb-4" />
                  <p className="text-lg font-bold">Iniciando navegador...</p>
                  <p className="text-muted-foreground text-sm">Aguarde enquanto abrimos o WhatsApp Web</p>
                </div>
              )}

              {/* Embedded Browser */}
              {!hyperbrowserLoading && liveUrl && (
                <>
                  {/* Blocked Alert */}
                  {isWhatsAppBlocked && (
                    <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-4 flex flex-col gap-3">
                      <div className="flex items-start gap-2">
                        <WifiOff className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
                        <div className="text-sm">
                          <p className="font-medium text-destructive">WhatsApp Web Bloqueado</p>
                          <p className="text-muted-foreground mt-1">
                            {connectivityError || "O acesso ao WhatsApp Web parece estar bloqueado pela sua rede, firewall ou configurações do navegador."}
                          </p>
                        </div>
                      </div>
                      <div className="text-xs text-muted-foreground bg-muted/50 rounded p-3 space-y-1">
                        <p className="font-medium">O que fazer:</p>
                        <ul className="list-disc list-inside space-y-1">
                          <li>Verifique se sua rede permite acesso ao WhatsApp Web</li>
                          <li>Desative VPN ou firewall temporariamente</li>
                          <li>Peça ao administrador de rede para liberar web.whatsapp.com</li>
                          <li>Tente usar outra conexão de internet (ex: dados móveis)</li>
                        </ul>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={async () => {
                            setIsWhatsAppBlocked(false);
                            setConsecutiveEmptyScreenshots(0);
                            await testConnectivity();
                          }}
                          disabled={connectivityStatus === "testing"}
                        >
                          {connectivityStatus === "testing" ? (
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          ) : (
                            <Wifi className="w-4 h-4 mr-2" />
                          )}
                          Testar Conectividade
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={resetQrCode}
                          disabled={hyperbrowserLoading}
                        >
                          <RefreshCw className="w-4 h-4 mr-2" />
                          Reiniciar Sessão
                        </Button>
                      </div>
                    </div>
                  )}

                  {!isWhatsAppBlocked && (
                    <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3 flex items-start gap-2">
                      <AlertTriangle className="w-5 h-5 text-yellow-500 shrink-0 mt-0.5" />
                      <div className="text-sm">
                        <p className="font-medium text-yellow-500">Escaneie o QR Code</p>
                        <p className="text-muted-foreground">
                          Abra o WhatsApp no seu celular → Menu → Aparelhos conectados → Conectar dispositivo
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Timer */}
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${isQrExpired ? 'bg-destructive' : isWhatsAppBlocked ? 'bg-orange-500' : 'bg-whatsapp animate-pulse'}`} />
                      <span className="font-medium">
                        {isQrExpired ? 'Sessão expirada' : isWhatsAppBlocked ? 'Problema de conectividade' : 'Aguardando escaneamento'}
                      </span>
                    </div>
                    {!isQrExpired && !isWhatsAppBlocked && (
                      <span className="text-muted-foreground">
                        Expira em <span className="font-bold text-whatsapp">{qrTimer}s</span>
                      </span>
                    )}
                    {consecutiveEmptyScreenshots > 0 && consecutiveEmptyScreenshots < 10 && (
                      <span className="text-xs text-orange-500">
                        Verificando conexão ({consecutiveEmptyScreenshots}/10)...
                      </span>
                    )}
                  </div>

                  {/* QR screenshot (inside system) */}
                  <div className="flex-1 rounded-lg overflow-hidden border bg-card relative min-h-[400px]">
                    {qrScreenshot && !isWhatsAppBlocked ? (
                      <img
                        src={toScreenshotSrc(qrScreenshot)}
                        alt="QR Code do WhatsApp Web"
                        className="w-full h-full object-contain"
                        loading="eager"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-sm text-muted-foreground gap-2">
                        {isWhatsAppBlocked ? (
                          <>
                            <WifiOff className="w-12 h-12 text-destructive opacity-50" />
                            <span>WhatsApp Web inacessível</span>
                          </>
                        ) : qrCaptureError ? (
                          <>
                            <AlertTriangle className="w-10 h-10 text-yellow-500" />
                            <span className="font-medium">Falha ao gerar QR Code</span>
                            <span className="text-xs text-muted-foreground text-center max-w-md">
                              {qrCaptureError}
                            </span>
                          </>
                        ) : (
                          <>
                            <Loader2 className="w-8 h-8 animate-spin text-whatsapp" />
                            <span>Carregando QR Code…</span>
                          </>
                        )}
                      </div>
                    )}

                    {qrScreenshotLoading && (
                      <div className="absolute inset-0 bg-background/40 flex items-center justify-center">
                        <Loader2 className="w-6 h-6 animate-spin text-whatsapp" />
                      </div>
                    )}
                  </div>

                  {/* Fallback button */}
                  <div className="flex items-center justify-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => window.open(liveUrl, "_blank", "noopener,noreferrer")}
                    >
                      <ExternalLink className="w-4 h-4 mr-2" />
                      Abrir em nova aba
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={resetQrCode}
                      disabled={hyperbrowserLoading}
                    >
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Reiniciar Sessão
                    </Button>
                  </div>
                </>
              )}

              {/* Error state - no liveUrl after loading */}
              {!hyperbrowserLoading && !liveUrl && (
                <div className="flex-1 flex flex-col items-center justify-center py-12">
                  <XCircle className="w-16 h-16 text-destructive mb-4" />
                  <p className="text-lg font-bold">
                    {sessionLimitError ? "Limite de sessões atingido" : "Erro ao iniciar navegador"}
                  </p>
                  <p className="text-muted-foreground text-sm text-center mb-4">
                    {sessionLimitError
                      ? "Seu plano permite apenas 1 sessão ativa. Feche a sessão atual e tente novamente."
                      : connectivityError
                      ? connectivityError
                      : "Não foi possível abrir o navegador. Tente novamente."}
                  </p>
                  
                  {/* Connectivity status indicator */}
                  {connectivityStatus === "error" && (
                    <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-3 mb-4 max-w-md">
                      <div className="flex items-center gap-2 text-destructive text-sm">
                        <WifiOff className="w-4 h-4" />
                        <span className="font-medium">Problema de conectividade detectado</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        {connectivityError || "Não foi possível conectar ao WhatsApp Web ou ao serviço de navegador."}
                      </p>
                    </div>
                  )}
                  
                  <div className="flex gap-2">
                    {sessionLimitError ? (
                      <>
                        <Button
                          onClick={async () => {
                            const closed = await closeAllActiveSessions();
                            if (closed) {
                              toast({
                                title: "Sessões fechadas",
                                description: "Aguarde 10 segundos antes de tentar novamente.",
                              });
                            }
                          }}
                          variant="destructive"
                          disabled={closingAllSessions}
                        >
                          {closingAllSessions ? (
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          ) : (
                            <PowerOff className="w-4 h-4 mr-2" />
                          )}
                          Fechar sessões ativas
                        </Button>
                        <Button
                          onClick={() => qrAccount && startHyperbrowserSession(qrAccount)}
                          className="bg-whatsapp hover:bg-whatsapp/90"
                          disabled={closingAllSessions}
                        >
                          <RefreshCw className="w-4 h-4 mr-2" />
                          Tentar Novamente
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          onClick={async () => {
                            await testConnectivity();
                          }}
                          variant="outline"
                          disabled={connectivityStatus === "testing"}
                        >
                          {connectivityStatus === "testing" ? (
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          ) : (
                            <Wifi className="w-4 h-4 mr-2" />
                          )}
                          Testar Conectividade
                        </Button>
                        <Button
                          onClick={() => qrAccount && startHyperbrowserSession(qrAccount)}
                          className="bg-whatsapp hover:bg-whatsapp/90"
                          disabled={connectivityStatus === "testing"}
                        >
                          <RefreshCw className="w-4 h-4 mr-2" />
                          Tentar Novamente
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center justify-between gap-2 border-t pt-4">
                <Button variant="outline" onClick={() => setShowQrDialog(false)}>
                  Cancelar
                </Button>
                <Button
                  className="bg-whatsapp hover:bg-whatsapp/90"
                  disabled={!liveUrl}
                  onClick={() => {
                    const target =
                      qrAccount || accounts.find((a) => a.id === connectingAccountId) || null;
                    if (target) void confirmConnection(target);
                  }}
                >
                  <CheckCircle2 className="w-4 h-4 mr-2" />
                  Confirmar Conexão
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
