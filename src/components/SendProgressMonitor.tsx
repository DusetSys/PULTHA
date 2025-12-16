import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  Clock, 
  Send, 
  TrendingUp,
  Zap
} from "lucide-react";
import { cn } from "@/lib/utils";

interface SendProgressMonitorProps {
  campaignId: string;
  totalContacts: number;
  className?: string;
}

interface CampaignLog {
  id: string;
  status: string;
  sent_at: string;
  error_message: string | null;
  contact_id: string;
}

export default function SendProgressMonitor({
  campaignId,
  totalContacts,
  className,
}: SendProgressMonitorProps) {
  const [logs, setLogs] = useState<CampaignLog[]>([]);
  const [stats, setStats] = useState({
    sent: 0,
    failed: 0,
    pending: 0,
    avgTime: 0,
  });
  const [lastSentTime, setLastSentTime] = useState<Date | null>(null);
  const [sendTimes, setSendTimes] = useState<number[]>([]);

  // Fetch initial logs
  useEffect(() => {
    const fetchLogs = async () => {
      const { data } = await supabase
        .from("campaign_logs")
        .select("*")
        .eq("campaign_id", campaignId)
        .order("sent_at", { ascending: false })
        .limit(100);

      if (data) {
        setLogs(data);
        calculateStats(data);
      }
    };

    fetchLogs();
  }, [campaignId]);

  // Subscribe to realtime updates
  useEffect(() => {
    const channel = supabase
      .channel(`campaign_logs_${campaignId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "campaign_logs",
          filter: `campaign_id=eq.${campaignId}`,
        },
        (payload) => {
          const newLog = payload.new as CampaignLog;
          setLogs((prev) => [newLog, ...prev].slice(0, 100));
          
          // Calculate time between sends
          if (lastSentTime) {
            const timeDiff = Date.now() - lastSentTime.getTime();
            setSendTimes((prev) => [...prev.slice(-20), timeDiff]);
          }
          setLastSentTime(new Date());
          
          // Update stats
          setStats((prev) => ({
            ...prev,
            sent: newLog.status === "sent" ? prev.sent + 1 : prev.sent,
            failed: newLog.status === "failed" ? prev.failed + 1 : prev.failed,
            pending: Math.max(0, totalContacts - prev.sent - prev.failed - 1),
          }));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [campaignId, lastSentTime, totalContacts]);

  // Calculate average time
  useEffect(() => {
    if (sendTimes.length > 0) {
      const avg = sendTimes.reduce((a, b) => a + b, 0) / sendTimes.length;
      setStats((prev) => ({ ...prev, avgTime: avg / 1000 }));
    }
  }, [sendTimes]);

  const calculateStats = (data: CampaignLog[]) => {
    const sent = data.filter((l) => l.status === "sent").length;
    const failed = data.filter((l) => l.status === "failed").length;
    setStats({
      sent,
      failed,
      pending: Math.max(0, totalContacts - sent - failed),
      avgTime: 0,
    });
  };

  const progress = totalContacts > 0 
    ? ((stats.sent + stats.failed) / totalContacts) * 100 
    : 0;

  const successRate = stats.sent + stats.failed > 0
    ? (stats.sent / (stats.sent + stats.failed)) * 100
    : 0;

  return (
    <Card className={cn("border-border/50", className)}>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Zap className="h-4 w-4 text-primary" />
          Monitor de Progresso
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Progress Bar */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Progresso</span>
            <span className="font-medium">{progress.toFixed(1)}%</span>
          </div>
          <Progress value={progress} className="h-3" />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{stats.sent + stats.failed} de {totalContacts}</span>
            <span>Restantes: {stats.pending}</span>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-whatsapp/10 rounded-lg p-3 text-center">
            <div className="flex items-center justify-center gap-1 text-whatsapp">
              <CheckCircle2 className="h-4 w-4" />
              <span className="text-2xl font-bold">{stats.sent}</span>
            </div>
            <span className="text-xs text-muted-foreground">Enviados</span>
          </div>

          <div className="bg-destructive/10 rounded-lg p-3 text-center">
            <div className="flex items-center justify-center gap-1 text-destructive">
              <XCircle className="h-4 w-4" />
              <span className="text-2xl font-bold">{stats.failed}</span>
            </div>
            <span className="text-xs text-muted-foreground">Falhas</span>
          </div>

          <div className="bg-yellow-500/10 rounded-lg p-3 text-center">
            <div className="flex items-center justify-center gap-1 text-yellow-500">
              <Clock className="h-4 w-4" />
              <span className="text-2xl font-bold">{stats.pending}</span>
            </div>
            <span className="text-xs text-muted-foreground">Pendentes</span>
          </div>

          <div className="bg-primary/10 rounded-lg p-3 text-center">
            <div className="flex items-center justify-center gap-1 text-primary">
              <TrendingUp className="h-4 w-4" />
              <span className="text-2xl font-bold">{stats.avgTime.toFixed(1)}s</span>
            </div>
            <span className="text-xs text-muted-foreground">Média</span>
          </div>
        </div>

        {/* Success Rate */}
        <div className="flex items-center justify-between p-2 bg-muted/50 rounded-lg">
          <span className="text-sm text-muted-foreground">Taxa de Sucesso</span>
          <Badge 
            variant={successRate >= 90 ? "default" : successRate >= 70 ? "secondary" : "destructive"}
          >
            {successRate.toFixed(1)}%
          </Badge>
        </div>

        {/* Recent Activity */}
        <div className="space-y-2">
          <span className="text-xs font-medium text-muted-foreground">Atividade Recente</span>
          <div className="space-y-1 max-h-32 overflow-y-auto">
            {logs.slice(0, 5).map((log) => (
              <div
                key={log.id}
                className={cn(
                  "flex items-center gap-2 text-xs p-1.5 rounded",
                  log.status === "sent" 
                    ? "bg-whatsapp/5 text-whatsapp" 
                    : "bg-destructive/5 text-destructive"
                )}
              >
                {log.status === "sent" ? (
                  <Send className="h-3 w-3" />
                ) : (
                  <AlertTriangle className="h-3 w-3" />
                )}
                <span className="truncate flex-1">
                  {log.status === "sent" ? "Enviado" : log.error_message || "Falha"}
                </span>
                <span className="text-muted-foreground">
                  {new Date(log.sent_at).toLocaleTimeString("pt-BR", {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}
                </span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
