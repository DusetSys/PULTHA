import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { invokeWhatsAppAutomation } from "@/lib/whatsappAutomation";
import { useAuth } from "@/contexts/AuthContext";
import { useSendSession, ActivityLogEntry } from "@/hooks/useSendSession";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Play,
  Pause,
  Square,
  Send,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Settings,
  Activity,
  Zap,
  RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import SendProgressMonitor from "./SendProgressMonitor";
import InvalidNumbersDetector, { detectInvalidNumber } from "./InvalidNumbersDetector";
import AccountRotationIndicator from "./AccountRotationIndicator";
import CampaignReport from "./CampaignReport";

interface Contact {
  id: string;
  name: string | null;
  phone: string | null;
  username: string | null;
}

interface BulkSenderDashboardProps {
  campaignId: string;
  campaignName?: string;
  platform: string;
  messageContent: string;
  contacts: Contact[];
  mediaUrl?: string | null;
  mediaType?: string | null;
  selectedAccountIds?: string[];
  onComplete?: () => void;
  className?: string;
}

type SessionStatus = "idle" | "running" | "paused" | "completed" | "error";

export default function BulkSenderDashboard({
  campaignId,
  campaignName = "Campanha",
  platform,
  messageContent,
  contacts,
  mediaUrl,
  mediaType,
  selectedAccountIds = [],
  onComplete,
  className,
}: BulkSenderDashboardProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const {
    session,
    loading: sessionLoading,
    createSession,
    updateSession,
    addActivityLog,
    startSession,
    pauseSession,
    stopSession,
    incrementSent,
    incrementFailed,
    incrementInvalid,
  } = useSendSession(campaignId);

  // Settings state
  const [delay, setDelay] = useState(5);
  const [maxPerHour, setMaxPerHour] = useState(60);
  const [maxPerDay, setMaxPerDay] = useState(500);
  const [pauseOnLimit, setPauseOnLimit] = useState(true);
  const [detectInvalid, setDetectInvalid] = useState(true);
  const [autoMode, setAutoMode] = useState(false);
  const [autoStarting, setAutoStarting] = useState(false);

  // Local UI state
  const [status, setStatus] = useState<SessionStatus>("idle");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [activityLog, setActivityLog] = useState<ActivityLogEntry[]>([]);
  const [currentAccountId, setCurrentAccountId] = useState<string | null>(null);
  const [sendingActive, setSendingActive] = useState(false);
  const [showReport, setShowReport] = useState(false);
  
  // Real-time progress state
  const [realtimeProgress, setRealtimeProgress] = useState({
    sent: 0,
    failed: 0,
    total: 0,
    currentContact: "",
    startedAt: null as Date | null,
    speed: 0, // messages per minute
  });
  const [autoPausing, setAutoPausing] = useState(false);

  const logScrollRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Sync session state
  useEffect(() => {
    if (session) {
      setStatus(session.status as SessionStatus);
      setCurrentIndex((session.total_sent || 0) + (session.total_failed || 0));
      setActivityLog(session.activity_log || []);
      setCurrentAccountId(session.current_account_id);
      
      if (session.settings) {
        setDelay(session.settings.delay || 5);
        setMaxPerHour(session.settings.maxPerHour || 60);
        setMaxPerDay(session.settings.maxPerDay || 500);
        setPauseOnLimit(session.settings.pauseOnLimit ?? true);
        setDetectInvalid(session.settings.detectInvalid ?? true);
      }
    }
  }, [session]);

  // Auto-scroll activity log
  useEffect(() => {
    if (logScrollRef.current) {
      logScrollRef.current.scrollTop = logScrollRef.current.scrollHeight;
    }
  }, [activityLog]);

  const addLocalLog = useCallback((type: ActivityLogEntry["type"], message: string) => {
    const entry: ActivityLogEntry = {
      timestamp: new Date().toISOString(),
      type,
      message,
    };
    setActivityLog((prev) => [...prev, entry].slice(-100));
    addActivityLog(entry);
  }, [addActivityLog]);

  // Start automatic bulk sending via WhatsApp automation (single session queue)
  const handleAutoStart = async () => {
    setAutoStarting(true);
    addLocalLog("info", "🚀 Iniciando disparo automático em fila única...");
    
    try {
      // First, check if we have a connected WhatsApp account
      if (platform === "whatsapp" && selectedAccountIds.length > 0) {
        // Get account with session
        const { data: account } = await supabase
          .from("social_accounts")
          .select("id, account_name, metadata")
          .eq("id", selectedAccountIds[0])
          .single();

        const metadata = (account?.metadata as Record<string, unknown>) || {};
        const sessionId = metadata.hyperbrowser_session_id;
        const browserStatus = metadata.browser_status;

        // If we have a connected Hyperbrowser session, use automation
        if (sessionId && browserStatus === "connected") {
          addLocalLog("info", "📱 Usando automação WhatsApp Web...");

          // Prepare contacts for bulk send
          const contactsForBulk = contacts.map(c => ({
            id: c.id,
            phone: c.phone || "",
            name: c.name || "",
          })).filter(c => c.phone);

           const { data, error } = await invokeWhatsAppAutomation({
             action: "bulk_send",
             accountId: account?.id,
             campaignId,
             contacts: contactsForBulk,
             messageTemplate: messageContent,
             delaySeconds: delay,
           });

          if (error || !data?.success) {
            addLocalLog("error", `❌ Erro: ${data?.error || error?.message || "Erro desconhecido"}`);
            toast({
              title: "Erro ao iniciar",
              description: data?.error || error?.message || "Erro desconhecido",
              variant: "destructive",
            });
            setAutoStarting(false);
            return;
          }

          setAutoMode(true);
          setStatus("running");
          addLocalLog("success", `✅ Disparo automático iniciado - ${data.totalContacts} contatos em fila única`);
          toast({
            title: "Disparo automático iniciado",
            description: `Processando ${data.totalContacts} contatos em fila (sem abrir múltiplas janelas)`,
          });

          startProgressPolling();
          setAutoStarting(false);
          return;
        }
      }

      // Fallback to API-based bulk send
      addLocalLog("info", "📡 Usando API oficial para envio...");
      
      const { data, error } = await supabase.functions.invoke("bulk-send", {
        body: {
          campaignId,
          delaySeconds: delay,
          maxPerHour,
          maxPerDay,
        },
      });

      if (error || !data?.success) {
        addLocalLog("error", `❌ Erro: ${data?.error || error?.message || "Erro desconhecido"}`);
        toast({
          title: "Erro ao iniciar",
          description: data?.error || error?.message || "Erro desconhecido",
          variant: "destructive",
        });
        setAutoStarting(false);
        return;
      }

      setAutoMode(true);
      setStatus("running");
      addLocalLog("success", `✅ Disparo automático iniciado - ${data.totalContacts} contatos pendentes`);
      toast({
        title: "Disparo automático iniciado",
        description: `Processando ${data.totalContacts} contatos em segundo plano`,
      });

      startProgressPolling();
    } catch (err) {
      addLocalLog("error", `❌ Erro: ${err instanceof Error ? err.message : "Erro desconhecido"}`);
      toast({
        title: "Erro",
        description: err instanceof Error ? err.message : "Erro desconhecido",
        variant: "destructive",
      });
    } finally {
      setAutoStarting(false);
    }
  };

  // Poll for progress updates when in auto mode
  const startProgressPolling = () => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
    }

    const startTime = new Date();
    setRealtimeProgress(prev => ({ ...prev, startedAt: startTime, total: contacts.length }));

    pollingRef.current = setInterval(async () => {
      // Refresh session data
      const { data: sessionData } = await supabase
        .from("send_sessions")
        .select("*")
        .eq("campaign_id", campaignId)
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      if (sessionData) {
        const sent = sessionData.total_sent || 0;
        const failed = sessionData.total_failed || 0;
        const total = sessionData.total_to_send || contacts.length;
        
        // Calculate speed (messages per minute)
        const elapsedMinutes = (Date.now() - startTime.getTime()) / 60000;
        const speed = elapsedMinutes > 0 ? Math.round((sent + failed) / elapsedMinutes) : 0;
        
        setRealtimeProgress(prev => ({
          ...prev,
          sent,
          failed,
          total,
          speed,
        }));
        
        setStatus(sessionData.status as SessionStatus);
        
        if (sessionData.status === "completed" || sessionData.status === "error") {
          if (pollingRef.current) {
            clearInterval(pollingRef.current);
            pollingRef.current = null;
          }
          setAutoMode(false);
          
          if (sessionData.status === "completed") {
            addLocalLog("success", `🎉 Disparo concluído: ${sent} enviados, ${failed} falhas`);
            toast({
              title: "Disparo concluído!",
              description: `${sent} mensagens enviadas com sucesso`,
            });
            onComplete?.();
          }
        }
        
        if (sessionData.status === "paused") {
          addLocalLog("warning", `⏸️ Disparo pausado: ${sent} enviados, ${failed} falhas`);
          if (pollingRef.current) {
            clearInterval(pollingRef.current);
            pollingRef.current = null;
          }
        }
      }
    }, 2000); // Poll every 2 seconds for real-time feel
  };

  // Pause auto send
  const handleAutoPause = async () => {
    setAutoPausing(true);
    addLocalLog("info", "⏸️ Pausando disparo automático...");
    
    try {
      // Update session status to paused
      await supabase
        .from("send_sessions")
        .update({ status: "paused", paused_at: new Date().toISOString() })
        .eq("campaign_id", campaignId)
        .eq("status", "running");

      await supabase
        .from("campaigns")
        .update({ status: "paused" })
        .eq("id", campaignId);

      setStatus("paused");
      setAutoMode(false);
      
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
      
      addLocalLog("success", "⏸️ Disparo pausado com sucesso");
      toast({
        title: "Disparo pausado",
        description: `${realtimeProgress.sent} mensagens enviadas. Você pode retomar a qualquer momento.`,
      });
    } catch (err) {
      addLocalLog("error", `❌ Erro ao pausar: ${err instanceof Error ? err.message : "Erro"}`);
    } finally {
      setAutoPausing(false);
    }
  };

  // Resume auto send
  const handleAutoResume = async () => {
    setAutoStarting(true);
    addLocalLog("info", "▶️ Retomando disparo automático...");
    
    try {
      // The bulk-send function already handles resuming by checking sent contacts
      await handleAutoStart();
    } finally {
      setAutoStarting(false);
    }
  };

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
      }
    };
  }, []);

  const handleStart = async () => {
    if (!session) {
      // Create new session
      await createSession(platform, contacts.length, {
        delay,
        maxPerHour,
        maxPerDay,
        pauseOnLimit,
        detectInvalid,
      });
    }

    setStatus("running");
    setSendingActive(true);
    await startSession();
    addLocalLog("info", "▶️ Disparo manual iniciado");
    
    // Start sending process
    abortControllerRef.current = new AbortController();
    sendMessages();
  };

  const handlePause = async () => {
    setStatus("paused");
    setSendingActive(false);
    abortControllerRef.current?.abort();
    await pauseSession();
    addLocalLog("warning", "⏸️ Disparo pausado pelo usuário");
  };

  const handleStop = async () => {
    setStatus("completed");
    setSendingActive(false);
    abortControllerRef.current?.abort();
    await stopSession();
    addLocalLog("info", "⏹️ Disparo finalizado");
    
    // Update campaign status
    await supabase.from("campaigns").update({
      status: "completed",
      completed_at: new Date().toISOString(),
      sent_count: session?.total_sent || 0,
      failed_count: session?.total_failed || 0,
    }).eq("id", campaignId);
    
    onComplete?.();
  };

  const sendMessages = async () => {
    const startIndex = currentIndex;
    
    for (let i = startIndex; i < contacts.length; i++) {
      // Check if sending was stopped
      if (abortControllerRef.current?.signal.aborted) {
        break;
      }

      const contact = contacts[i];
      setCurrentIndex(i);

      // Personalize message
      const personalizedMessage = messageContent
        .replace(/\{nome\}/gi, contact.name || "")
        .replace(/\{telefone\}/gi, contact.phone || "")
        .replace(/\{username\}/gi, contact.username || "");

      try {
        addLocalLog("info", `📤 Enviando para ${contact.name || contact.phone || contact.username}...`);

        const { data, error } = await supabase.functions.invoke("send-messages", {
          body: {
            campaignId,
            contactId: contact.id,
            platform,
            phone: contact.phone,
            username: contact.username,
            message: personalizedMessage,
            mediaUrl: mediaUrl || undefined,
            mediaType: mediaType || undefined,
          },
        });

        if (error || !data?.success) {
          // Check for limit reached
          if (data?.limitReached) {
            addLocalLog("warning", `⚠️ Limite atingido: ${data.error}`);
            if (pauseOnLimit) {
              await handlePause();
              toast({
                title: "Limite atingido",
                description: data.error,
                variant: "destructive",
              });
              return;
            }
          }

          // Check for invalid number
          if (detectInvalid && data?.error && detectInvalidNumber(data.error)) {
            addLocalLog("error", `❌ Número inválido: ${contact.phone}`);
            await incrementInvalid();
            
            // Register invalid number
            await supabase.from("invalid_numbers").upsert({
              user_id: user?.id,
              phone: contact.phone,
              platform,
              source_campaign_id: campaignId,
              contact_id: contact.id,
              reason: "not_registered",
            }, { onConflict: "user_id,phone,platform" });
          } else {
            addLocalLog("error", `❌ Falha: ${data?.error || error?.message || "Erro desconhecido"}`);
          }
          
          await incrementFailed();
        } else {
          addLocalLog("success", `✅ Enviado para ${contact.name || contact.phone}`);
          await incrementSent();
        }
      } catch (err) {
        addLocalLog("error", `❌ Erro: ${err instanceof Error ? err.message : "Erro desconhecido"}`);
        await incrementFailed();
      }

      // Delay between messages
      if (i < contacts.length - 1 && !abortControllerRef.current?.signal.aborted) {
        await new Promise((resolve) => setTimeout(resolve, delay * 1000));
      }
    }

    // Complete if all sent
    if (!abortControllerRef.current?.signal.aborted) {
      await handleStop();
    }
  };

  const getStatusBadge = () => {
    const badges: Record<SessionStatus, { color: string; icon: React.ReactNode; label: string }> = {
      idle: { color: "bg-muted text-muted-foreground", icon: <Clock className="h-3 w-3" />, label: "AGUARDANDO" },
      running: { color: "bg-whatsapp/20 text-whatsapp", icon: <Zap className="h-3 w-3 animate-pulse" />, label: "ENVIANDO" },
      paused: { color: "bg-yellow-500/20 text-yellow-500", icon: <Pause className="h-3 w-3" />, label: "PAUSADO" },
      completed: { color: "bg-green-500/20 text-green-500", icon: <CheckCircle2 className="h-3 w-3" />, label: "CONCLUÍDO" },
      error: { color: "bg-destructive/20 text-destructive", icon: <XCircle className="h-3 w-3" />, label: "ERRO" },
    };
    const badge = badges[status];
    return (
      <Badge className={cn("gap-1", badge.color)}>
        {badge.icon} {badge.label}
      </Badge>
    );
  };

  const progress = contacts.length > 0
    ? ((session?.total_sent || 0) + (session?.total_failed || 0)) / contacts.length * 100
    : 0;

  const avgTime = session?.total_sent && session.total_sent > 0
    ? delay
    : 0;

  if (sessionLoading) {
    return (
      <Card className={cn("border-border/50", className)}>
        <CardContent className="py-12">
          <div className="flex items-center justify-center gap-2">
            <RefreshCw className="h-5 w-5 animate-spin" />
            <span>Carregando sessão...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className={cn("space-y-4", className)}>
      {/* Main Control Panel */}
      <Card className="border-2 border-primary/20 bg-gradient-to-br from-background to-primary/5">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <Send className="h-5 w-5 text-primary" />
              Painel de Disparo - {platform.toUpperCase()}
            </CardTitle>
            {getStatusBadge()}
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Control Buttons */}
          <div className="flex flex-col gap-3">
            {/* Auto Mode - Primary Option */}
            {(status === "idle" || status === "paused") && !autoMode && (
              <Button
                size="lg"
                className="w-full bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 text-primary-foreground"
                onClick={status === "paused" ? handleAutoResume : handleAutoStart}
                disabled={autoStarting}
              >
                {autoStarting ? (
                  <>
                    <RefreshCw className="h-5 w-5 mr-2 animate-spin" />
                    {status === "paused" ? "RETOMANDO..." : "INICIANDO..."}
                  </>
                ) : (
                  <>
                    <Zap className="h-5 w-5 mr-2" />
                    {status === "paused" ? "▶️ RETOMAR DISPARO" : "🚀 DISPARO AUTOMÁTICO"}
                  </>
                )}
              </Button>
            )}

            {/* Auto Mode Running - Pause/Stop Controls */}
            {autoMode && status === "running" && (
              <div className="flex gap-2">
                <Button
                  size="lg"
                  variant="outline"
                  className="flex-1 border-yellow-500 text-yellow-500 hover:bg-yellow-500/10"
                  onClick={handleAutoPause}
                  disabled={autoPausing}
                >
                  {autoPausing ? (
                    <>
                      <RefreshCw className="h-5 w-5 mr-2 animate-spin" />
                      PAUSANDO...
                    </>
                  ) : (
                    <>
                      <Pause className="h-5 w-5 mr-2" />
                      PAUSAR
                    </>
                  )}
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="border-destructive text-destructive hover:bg-destructive/10"
                  onClick={handleStop}
                >
                  <Square className="h-5 w-5 mr-2" />
                  PARAR
                </Button>
              </div>
            )}

            {/* Manual Mode Buttons */}
            {!autoMode && (
              <div className="flex gap-2">
                {(status === "idle" || status === "paused") ? (
                  <Button
                    size="lg"
                    variant="outline"
                    className="flex-1"
                    onClick={handleStart}
                  >
                    <Play className="h-5 w-5 mr-2" />
                    {status === "paused" ? "CONTINUAR MANUAL" : "DISPARO MANUAL"}
                  </Button>
                ) : status === "running" ? (
                  <Button
                    size="lg"
                    variant="outline"
                    className="flex-1 border-yellow-500 text-yellow-500 hover:bg-yellow-500/10"
                    onClick={handlePause}
                  >
                    <Pause className="h-5 w-5 mr-2" />
                    PAUSAR
                  </Button>
                ) : null}

                {(status === "running" || status === "paused") && (
                  <Button
                    size="lg"
                    variant="outline"
                    className="border-destructive text-destructive hover:bg-destructive/10"
                    onClick={handleStop}
                  >
                    <Square className="h-5 w-5 mr-2" />
                    PARAR
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Real-time Progress Bar */}
          {autoMode && status === "running" && (
            <div className="space-y-3 p-4 bg-primary/5 rounded-lg border border-primary/20">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <RefreshCw className="h-4 w-4 animate-spin text-primary" />
                  <span className="font-medium text-primary">Enviando em tempo real</span>
                </div>
                <Badge variant="outline" className="text-primary border-primary">
                  {realtimeProgress.speed} msg/min
                </Badge>
              </div>
              
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">
                    {realtimeProgress.sent + realtimeProgress.failed} de {realtimeProgress.total || contacts.length}
                  </span>
                  <span className="font-medium">
                    {realtimeProgress.total > 0 
                      ? ((realtimeProgress.sent + realtimeProgress.failed) / realtimeProgress.total * 100).toFixed(1)
                      : 0}%
                  </span>
                </div>
                <Progress 
                  value={realtimeProgress.total > 0 
                    ? (realtimeProgress.sent + realtimeProgress.failed) / realtimeProgress.total * 100 
                    : 0
                  } 
                  className="h-3" 
                />
              </div>
              
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2 bg-whatsapp/10 rounded">
                  <div className="text-lg font-bold text-whatsapp">{realtimeProgress.sent}</div>
                  <div className="text-xs text-muted-foreground">Enviados</div>
                </div>
                <div className="p-2 bg-destructive/10 rounded">
                  <div className="text-lg font-bold text-destructive">{realtimeProgress.failed}</div>
                  <div className="text-xs text-muted-foreground">Falhas</div>
                </div>
                <div className="p-2 bg-muted/50 rounded">
                  <div className="text-lg font-bold">{(realtimeProgress.total || contacts.length) - realtimeProgress.sent - realtimeProgress.failed}</div>
                  <div className="text-xs text-muted-foreground">Pendentes</div>
                </div>
              </div>
              
              {realtimeProgress.startedAt && (
                <div className="text-xs text-muted-foreground text-center">
                  Tempo decorrido: {Math.floor((Date.now() - realtimeProgress.startedAt.getTime()) / 60000)} min
                </div>
              )}
            </div>
          )}

          {/* Standard Progress Bar (when not in auto mode) */}
          {!autoMode && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Progresso</span>
                <span className="font-medium">{progress.toFixed(1)}%</span>
              </div>
              <Progress value={progress} className="h-4" />
            </div>
          )}

          {/* Stats Grid */}
          <div className="grid grid-cols-4 gap-4">
            <div className="text-center p-3 bg-muted/50 rounded-lg">
              <div className="text-2xl font-bold text-whatsapp">{autoMode ? realtimeProgress.sent : (session?.total_sent || 0)}</div>
              <div className="text-xs text-muted-foreground">Enviados</div>
            </div>
            <div className="text-center p-3 bg-muted/50 rounded-lg">
              <div className="text-2xl font-bold">{contacts.length}</div>
              <div className="text-xs text-muted-foreground">Total</div>
            </div>
            <div className="text-center p-3 bg-muted/50 rounded-lg">
              <div className="text-2xl font-bold text-destructive">{autoMode ? realtimeProgress.failed : (session?.total_failed || 0)}</div>
              <div className="text-xs text-muted-foreground">Falhas</div>
            </div>
            <div className="text-center p-3 bg-muted/50 rounded-lg">
              <div className="text-2xl font-bold text-yellow-500">{session?.invalid_detected || 0}</div>
              <div className="text-xs text-muted-foreground">Inválidos</div>
            </div>
          </div>

          {/* Activity Log */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Activity className="h-4 w-4" />
              Log de Atividades
            </div>
            <ScrollArea 
              ref={logScrollRef}
              className="h-40 bg-black/90 rounded-lg p-3 font-mono text-xs"
            >
              {activityLog.map((entry, idx) => (
                <div
                  key={idx}
                  className={cn(
                    "py-0.5",
                    entry.type === "success" && "text-whatsapp",
                    entry.type === "error" && "text-destructive",
                    entry.type === "warning" && "text-yellow-500",
                    entry.type === "info" && "text-muted-foreground"
                  )}
                >
                  <span className="text-muted-foreground/60">
                    {new Date(entry.timestamp).toLocaleTimeString("pt-BR")}
                  </span>{" "}
                  {entry.message}
                </div>
              ))}
              {activityLog.length === 0 && (
                <div className="text-muted-foreground">Aguardando início...</div>
              )}
            </ScrollArea>
          </div>

          <Separator />

          {/* Settings */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Settings className="h-4 w-4" />
              Configurações
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Delay entre mensagens: {delay}s</Label>
                <Slider
                  value={[delay]}
                  onValueChange={([v]) => setDelay(v)}
                  min={3}
                  max={30}
                  step={1}
                  disabled={status === "running"}
                />
              </div>

              <div className="space-y-2">
                <Label>Limite por hora</Label>
                <Input
                  type="number"
                  value={maxPerHour}
                  onChange={(e) => setMaxPerHour(parseInt(e.target.value) || 60)}
                  disabled={status === "running"}
                />
              </div>

              <div className="space-y-2">
                <Label>Limite por dia</Label>
                <Input
                  type="number"
                  value={maxPerDay}
                  onChange={(e) => setMaxPerDay(parseInt(e.target.value) || 500)}
                  disabled={status === "running"}
                />
              </div>

              <div className="space-y-4 pt-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="pause-limit">Pausar ao atingir limite</Label>
                  <Switch
                    id="pause-limit"
                    checked={pauseOnLimit}
                    onCheckedChange={setPauseOnLimit}
                    disabled={status === "running"}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="detect-invalid">Detectar números inválidos</Label>
                  <Switch
                    id="detect-invalid"
                    checked={detectInvalid}
                    onCheckedChange={setDetectInvalid}
                    disabled={status === "running"}
                  />
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Show Report when completed */}
      {(status === "completed" || showReport) && (
        <CampaignReport
          campaignId={campaignId}
          campaignName={campaignName}
          platform={platform}
          onClose={() => setShowReport(false)}
        />
      )}

      {/* Button to show report */}
      {status !== "completed" && !showReport && (session?.total_sent || 0) > 0 && (
        <Button
          variant="outline"
          className="w-full"
          onClick={() => setShowReport(true)}
        >
          Ver Relatório Parcial
        </Button>
      )}

      {/* Side Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <SendProgressMonitor
          campaignId={campaignId}
          totalContacts={contacts.length}
        />
        
        <InvalidNumbersDetector
          campaignId={campaignId}
          platform={platform}
        />
        
        <AccountRotationIndicator
          platform={platform}
          currentAccountId={currentAccountId}
          selectedAccountIds={selectedAccountIds}
        />
      </div>
    </div>
  );
}
