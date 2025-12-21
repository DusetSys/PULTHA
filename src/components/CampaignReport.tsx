import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import {
  CheckCircle2,
  XCircle,
  Clock,
  Download,
  FileText,
  Phone,
  User,
  TrendingUp,
  BarChart3,
  AlertTriangle,
  Smartphone,
  Activity,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Area,
  AreaChart,
} from "recharts";

interface CampaignReportProps {
  campaignId: string;
  campaignName: string;
  platform: string;
  onClose?: () => void;
  className?: string;
}

interface LogEntry {
  id: string;
  status: string;
  sent_at: string;
  error_message: string | null;
  account_id: string | null;
  account_name: string | null;
  contact: {
    name: string | null;
    phone: string | null;
    username: string | null;
  } | null;
}

interface TimeSeriesData {
  time: string;
  cumulative: number;
  sent: number;
  failed: number;
}

interface AccountStats {
  accountId: string;
  accountName: string;
  sent: number;
  failed: number;
  successRate: number;
}

export default function CampaignReport({
  campaignId,
  campaignName,
  platform,
  onClose,
  className,
}: CampaignReportProps) {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    total: 0,
    sent: 0,
    failed: 0,
    successRate: 0,
    duration: 0,
    avgTimePerMessage: 0,
  });
  const [accountStats, setAccountStats] = useState<AccountStats[]>([]);
  const [errorBreakdown, setErrorBreakdown] = useState<Record<string, number>>({});

  useEffect(() => {
    fetchReport();
  }, [campaignId]);

  const fetchReport = async () => {
    setLoading(true);
    try {
      // Fetch all campaign logs with contact info
      const { data: logsData, error } = await supabase
        .from("campaign_logs")
        .select(`
          id,
          status,
          sent_at,
          error_message,
          account_id,
          account_name,
          contact:contacts(name, phone, username)
        `)
        .eq("campaign_id", campaignId)
        .order("sent_at", { ascending: true });

      if (error) throw error;

      const typedLogs = (logsData || []) as LogEntry[];
      setLogs(typedLogs);

      // Calculate stats
      const sent = typedLogs.filter((l) => l.status === "sent").length;
      const failed = typedLogs.filter((l) => l.status === "failed").length;
      const total = sent + failed;

      // Calculate duration
      let duration = 0;
      let avgTime = 0;
      if (typedLogs.length >= 2) {
        const firstTime = new Date(typedLogs[0].sent_at).getTime();
        const lastTime = new Date(typedLogs[typedLogs.length - 1].sent_at).getTime();
        duration = (lastTime - firstTime) / 1000; // seconds
        avgTime = total > 1 ? duration / (total - 1) : 0;
      }

      setStats({
        total,
        sent,
        failed,
        successRate: total > 0 ? (sent / total) * 100 : 0,
        duration,
        avgTimePerMessage: avgTime,
      });

      // Calculate account stats
      const accountMap = new Map<string, { sent: number; failed: number; name: string }>();
      typedLogs.forEach((log) => {
        const key = log.account_id || "unknown";
        const name = log.account_name || "Conta Padrão";
        const current = accountMap.get(key) || { sent: 0, failed: 0, name };
        if (log.status === "sent") {
          current.sent++;
        } else {
          current.failed++;
        }
        current.name = name;
        accountMap.set(key, current);
      });

      const accStats: AccountStats[] = [];
      accountMap.forEach((value, key) => {
        const total = value.sent + value.failed;
        accStats.push({
          accountId: key,
          accountName: value.name,
          sent: value.sent,
          failed: value.failed,
          successRate: total > 0 ? (value.sent / total) * 100 : 0,
        });
      });
      setAccountStats(accStats);

      // Error breakdown
      const errors: Record<string, number> = {};
      typedLogs
        .filter((l) => l.status === "failed" && l.error_message)
        .forEach((log) => {
          const error = log.error_message || "Erro desconhecido";
          // Simplify error message
          const simpleError = error.length > 50 ? error.substring(0, 50) + "..." : error;
          errors[simpleError] = (errors[simpleError] || 0) + 1;
        });
      setErrorBreakdown(errors);
    } catch (err) {
      console.error("Error fetching report:", err);
    } finally {
      setLoading(false);
    }
  };

  // Calculate time series data for chart
  const timeSeriesData = useMemo((): TimeSeriesData[] => {
    if (logs.length === 0) return [];
    
    // Group by time intervals (every 30 seconds or by minute depending on duration)
    const sortedLogs = [...logs].sort(
      (a, b) => new Date(a.sent_at).getTime() - new Date(b.sent_at).getTime()
    );
    
    const data: TimeSeriesData[] = [];
    let cumulative = 0;
    let lastMinute = "";
    let minuteData = { sent: 0, failed: 0 };

    sortedLogs.forEach((log, index) => {
      const time = new Date(log.sent_at);
      const minute = time.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
      
      if (minute !== lastMinute && lastMinute !== "") {
        // Push previous minute data
        data.push({
          time: lastMinute,
          cumulative: cumulative,
          sent: minuteData.sent,
          failed: minuteData.failed,
        });
        minuteData = { sent: 0, failed: 0 };
      }
      
      lastMinute = minute;
      cumulative++;
      if (log.status === "sent") {
        minuteData.sent++;
      } else {
        minuteData.failed++;
      }
      
      // Push last entry
      if (index === sortedLogs.length - 1) {
        data.push({
          time: minute,
          cumulative: cumulative,
          sent: minuteData.sent,
          failed: minuteData.failed,
        });
      }
    });

    return data;
  }, [logs]);

  const formatDuration = (seconds: number) => {
    if (seconds < 60) return `${seconds.toFixed(0)}s`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${Math.floor(seconds % 60)}s`;
    return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
  };

  const exportCSV = () => {
    const headers = ["Status", "Conta", "Contato", "Telefone/Username", "Horário", "Erro"];
    const rows = logs.map((log) => [
      log.status === "sent" ? "Enviado" : "Falha",
      log.account_name || "Padrão",
      log.contact?.name || "-",
      log.contact?.phone || log.contact?.username || "-",
      new Date(log.sent_at).toLocaleString("pt-BR"),
      log.error_message || "",
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((r) => r.map((c) => `"${c}"`).join(","))].join("\n");

    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csvContent));
    link.setAttribute("download", `relatorio-${campaignName}-${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) {
    return (
      <Card className={cn("border-border/50", className)}>
        <CardContent className="py-12 text-center">
          <div className="animate-pulse">Carregando relatório...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn("border-2 border-primary/20", className)}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-primary" />
            Relatório de Disparo
          </CardTitle>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={exportCSV}>
              <Download className="h-4 w-4 mr-2" />
              Exportar CSV
            </Button>
            {onClose && (
              <Button variant="ghost" size="sm" onClick={onClose}>
                Fechar
              </Button>
            )}
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          {campaignName} • {platform.toUpperCase()}
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Summary Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-muted/50 rounded-lg p-4 text-center">
            <div className="text-3xl font-bold">{stats.total}</div>
            <div className="text-xs text-muted-foreground">Total Processado</div>
          </div>
          <div className="bg-whatsapp/10 rounded-lg p-4 text-center">
            <div className="text-3xl font-bold text-whatsapp">{stats.sent}</div>
            <div className="text-xs text-muted-foreground">Enviados</div>
          </div>
          <div className="bg-destructive/10 rounded-lg p-4 text-center">
            <div className="text-3xl font-bold text-destructive">{stats.failed}</div>
            <div className="text-xs text-muted-foreground">Falhas</div>
          </div>
          <div className="bg-primary/10 rounded-lg p-4 text-center">
            <div className="text-3xl font-bold text-primary">{stats.successRate.toFixed(1)}%</div>
            <div className="text-xs text-muted-foreground">Taxa de Sucesso</div>
          </div>
        </div>

        {/* Time Stats */}
        <div className="grid grid-cols-2 gap-4">
          <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg">
            <Clock className="h-5 w-5 text-muted-foreground" />
            <div>
              <div className="text-sm font-medium">Duração Total</div>
              <div className="text-lg font-bold">{formatDuration(stats.duration)}</div>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg">
            <TrendingUp className="h-5 w-5 text-muted-foreground" />
            <div>
              <div className="text-sm font-medium">Média por Mensagem</div>
              <div className="text-lg font-bold">{stats.avgTimePerMessage.toFixed(1)}s</div>
            </div>
          </div>
        </div>

        {/* Evolution Chart */}
        {timeSeriesData.length > 1 && (
          <>
            <Separator />
            <div className="space-y-3">
              <h3 className="text-sm font-medium flex items-center gap-2">
                <Activity className="h-4 w-4 text-primary" />
                Evolução do Envio
              </h3>
              <div className="h-64 w-full bg-muted/20 rounded-lg p-4">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={timeSeriesData}>
                    <defs>
                      <linearGradient id="colorCumulative" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="colorSent" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(142 76% 36%)" stopOpacity={0.8} />
                        <stop offset="95%" stopColor="hsl(142 76% 36%)" stopOpacity={0.1} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border/30" />
                    <XAxis
                      dataKey="time"
                      tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                      axisLine={{ stroke: "hsl(var(--border))" }}
                    />
                    <YAxis
                      tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                      axisLine={{ stroke: "hsl(var(--border))" }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px",
                        boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                      }}
                      labelStyle={{ color: "hsl(var(--foreground))", fontWeight: "bold" }}
                      formatter={(value: number, name: string) => {
                        const labels: Record<string, string> = {
                          cumulative: "Total Acumulado",
                          sent: "Enviados",
                          failed: "Falhas",
                        };
                        return [value, labels[name] || name];
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="cumulative"
                      stroke="hsl(var(--primary))"
                      strokeWidth={2}
                      fill="url(#colorCumulative)"
                      name="cumulative"
                    />
                    <Line
                      type="monotone"
                      dataKey="sent"
                      stroke="hsl(142 76% 36%)"
                      strokeWidth={2}
                      dot={{ fill: "hsl(142 76% 36%)", r: 3 }}
                      name="sent"
                    />
                    <Line
                      type="monotone"
                      dataKey="failed"
                      stroke="hsl(var(--destructive))"
                      strokeWidth={2}
                      dot={{ fill: "hsl(var(--destructive))", r: 3 }}
                      name="failed"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="flex justify-center gap-6 text-xs">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-primary" />
                  <span className="text-muted-foreground">Total Acumulado</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: "hsl(142 76% 36%)" }} />
                  <span className="text-muted-foreground">Enviados/min</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-destructive" />
                  <span className="text-muted-foreground">Falhas/min</span>
                </div>
              </div>
            </div>
          </>
        )}

        <Separator />

        {/* Account Performance */}
        {accountStats.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-sm font-medium flex items-center gap-2">
              <Smartphone className="h-4 w-4" />
              Desempenho por Conta
            </h3>
            <div className="space-y-2">
              {accountStats.map((acc) => (
                <div
                  key={acc.accountId}
                  className="flex items-center justify-between p-3 bg-muted/30 rounded-lg"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                      <Phone className="h-4 w-4 text-primary" />
                    </div>
                    <div>
                      <div className="font-medium text-sm">{acc.accountName}</div>
                      <div className="text-xs text-muted-foreground">
                        {acc.sent + acc.failed} mensagens
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="text-whatsapp">{acc.sent}</span>
                        <span className="text-muted-foreground">/</span>
                        <span className="text-destructive">{acc.failed}</span>
                      </div>
                      <Progress value={acc.successRate} className="h-1.5 w-20" />
                    </div>
                    <Badge
                      variant={
                        acc.successRate >= 90
                          ? "default"
                          : acc.successRate >= 70
                          ? "secondary"
                          : "destructive"
                      }
                    >
                      {acc.successRate.toFixed(0)}%
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Error Breakdown */}
        {Object.keys(errorBreakdown).length > 0 && (
          <>
            <Separator />
            <div className="space-y-3">
              <h3 className="text-sm font-medium flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-destructive" />
                Tipos de Erro
              </h3>
              <div className="space-y-2">
                {Object.entries(errorBreakdown)
                  .sort((a, b) => b[1] - a[1])
                  .slice(0, 5)
                  .map(([error, count]) => (
                    <div
                      key={error}
                      className="flex items-center justify-between p-2 bg-destructive/5 rounded-lg text-sm"
                    >
                      <span className="text-destructive truncate flex-1 mr-2">{error}</span>
                      <Badge variant="destructive" className="shrink-0">
                        {count}x
                      </Badge>
                    </div>
                  ))}
              </div>
            </div>
          </>
        )}

        <Separator />

        {/* Detailed Log */}
        <div className="space-y-3">
          <h3 className="text-sm font-medium flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Log Detalhado ({logs.length} registros)
          </h3>
          <ScrollArea className="h-60 border rounded-lg">
            <div className="p-2 space-y-1">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className={cn(
                    "flex items-center gap-3 p-2 rounded text-sm",
                    log.status === "sent" ? "bg-whatsapp/5" : "bg-destructive/5"
                  )}
                >
                  {log.status === "sent" ? (
                    <CheckCircle2 className="h-4 w-4 text-whatsapp shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 text-destructive shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <User className="h-3 w-3 text-muted-foreground" />
                      <span className="truncate">
                        {log.contact?.name || log.contact?.phone || log.contact?.username || "Contato"}
                      </span>
                    </div>
                    {log.status === "failed" && log.error_message && (
                      <div className="text-xs text-destructive truncate mt-0.5">
                        {log.error_message}
                      </div>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs text-muted-foreground">
                      {new Date(log.sent_at).toLocaleTimeString("pt-BR")}
                    </div>
                    {log.account_name && (
                      <div className="text-xs text-primary">{log.account_name}</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </div>
      </CardContent>
    </Card>
  );
}
