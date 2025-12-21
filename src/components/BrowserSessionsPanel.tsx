import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Monitor,
  Loader2,
  Power,
  Trash2,
  RefreshCw,
  ExternalLink,
  AlertTriangle,
} from "lucide-react";

interface BrowserSession {
  id: string;
  browser_name: string;
  browser_type: string;
  is_active: boolean;
  session_data: {
    hyperbrowser_session_id?: string;
    live_url?: string;
    liveUrl?: string;
    status?: string;
  } | null;
  created_at: string;
  last_used_at: string | null;
}

export default function BrowserSessionsPanel() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [sessions, setSessions] = useState<BrowserSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [stopping, setStopping] = useState<string | null>(null);
  const [showPanel, setShowPanel] = useState(false);

  const fetchSessions = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    try {
      const { data, error } = await supabase
        .from("browser_sessions")
        .select("*")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setSessions((data || []) as BrowserSession[]);
    } catch (err) {
      console.error("Error fetching sessions:", err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (showPanel && user) {
      void fetchSessions();
    }
  }, [showPanel, user, fetchSessions]);

  const stopSession = async (session: BrowserSession) => {
    const hbSessionId = session.session_data?.hyperbrowser_session_id;
    if (!hbSessionId) {
      // Just mark as inactive in DB
      await supabase.from("browser_sessions").update({ is_active: false }).eq("id", session.id);
      toast({ title: "Sessão encerrada" });
      void fetchSessions();
      return;
    }

    setStopping(session.id);

    try {
      await supabase.functions.invoke("hyperbrowser-session", {
        body: {
          action: "stop_session",
          sessionId: hbSessionId,
        },
      });

      await supabase.from("browser_sessions").update({ is_active: false }).eq("id", session.id);
      toast({ title: "Sessão encerrada com sucesso!" });
      void fetchSessions();
    } catch (error: any) {
      console.error("Error stopping session:", error);
      toast({ title: "Erro ao encerrar sessão", variant: "destructive" });
    } finally {
      setStopping(null);
    }
  };

  const stopAllSessions = async () => {
    setStopping("all");

    try {
      // Stop all active sessions
      for (const session of sessions) {
        const hbSessionId = session.session_data?.hyperbrowser_session_id;
        if (hbSessionId) {
          await supabase.functions.invoke("hyperbrowser-session", {
            body: { action: "stop_session", sessionId: hbSessionId },
          });
        }
      }

      // Mark all as inactive
      await supabase
        .from("browser_sessions")
        .update({ is_active: false })
        .eq("user_id", user?.id)
        .eq("is_active", true);

      toast({ title: "Todas as sessões foram encerradas!" });
      void fetchSessions();
    } catch (error: any) {
      console.error("Error stopping all sessions:", error);
      toast({ title: "Erro ao encerrar sessões", variant: "destructive" });
    } finally {
      setStopping(null);
    }
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <Dialog open={showPanel} onOpenChange={setShowPanel}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Monitor className="w-4 h-4" />
          Sessões de Navegador
          {sessions.length > 0 && (
            <Badge variant="destructive" className="ml-1 text-xs px-1.5">
              {sessions.length}
            </Badge>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Monitor className="w-5 h-5" />
            Sessões de Navegador Ativas
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Warning about free tier */}
          <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3 flex items-start gap-2">
            <AlertTriangle className="w-5 h-5 text-yellow-500 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-medium text-yellow-500">Limite de sessões</p>
              <p className="text-muted-foreground">
                O plano gratuito permite apenas 1 sessão ativa por vez. Encerre sessões antigas
                para liberar uma nova.
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between">
            <Button variant="outline" size="sm" onClick={() => fetchSessions()} disabled={loading}>
              <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
              Atualizar
            </Button>

            {sessions.length > 0 && (
              <Button
                variant="destructive"
                size="sm"
                onClick={stopAllSessions}
                disabled={stopping === "all"}
              >
                {stopping === "all" ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4 mr-2" />
                )}
                Encerrar Todas
              </Button>
            )}
          </div>

          {/* Sessions list */}
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : sessions.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-8 text-center text-muted-foreground">
                <Monitor className="w-10 h-10 mx-auto mb-2 opacity-50" />
                <p>Nenhuma sessão ativa no momento</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {sessions.map((session) => (
                <Card key={session.id} className="bg-muted/30">
                  <CardContent className="p-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <Monitor className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium text-sm">
                          {session.browser_name || "Navegador"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Criado: {formatDate(session.created_at)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {session.session_data?.live_url || session.session_data?.liveUrl ? (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            window.open(
                              session.session_data?.live_url || session.session_data?.liveUrl,
                              "_blank"
                            )
                          }
                        >
                          <ExternalLink className="w-4 h-4" />
                        </Button>
                      ) : null}

                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => stopSession(session)}
                        disabled={stopping === session.id}
                      >
                        {stopping === session.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Power className="w-4 h-4" />
                        )}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
