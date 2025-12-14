import { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  Activity,
  Pause,
  Play,
  RefreshCw,
  Wifi,
  WifiOff,
  Clock,
  Send,
  Users,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Zap,
  TrendingUp,
  MessageCircle,
  Bot,
  Shield,
} from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";

interface ActiveSession {
  id: string;
  platform: string;
  accountName: string;
  status: "active" | "paused" | "error" | "idle";
  messagesQueued: number;
  messagesSent: number;
  messagesFailed: number;
  rateLimit: number;
  currentRate: number;
  proxyHealth: "healthy" | "slow" | "offline";
  lastActivity: string;
}

interface QueueItem {
  id: string;
  campaignId: string;
  campaignName: string;
  platform: string;
  totalContacts: number;
  processed: number;
  status: "pending" | "processing" | "paused" | "completed" | "failed";
  priority: number;
  estimatedTime: string;
}

export default function AutomationMonitorPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [activeSessions, setActiveSessions] = useState<ActiveSession[]>([]);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [stats, setStats] = useState({
    totalSent: 0,
    totalFailed: 0,
    totalQueued: 0,
    activeAccounts: 0,
    avgResponseTime: 0,
  });
  const [realtimeData, setRealtimeData] = useState<{ time: string; sent: number; failed: number }[]>([]);
  const [platformStats, setPlatformStats] = useState<{ platform: string; sent: number; limit: number }[]>([]);

  useEffect(() => {
    fetchData();
    // Simulate real-time updates
    const interval = setInterval(() => {
      updateRealtimeData();
    }, 5000);
    return () => clearInterval(interval);
  }, [user]);

  const fetchData = async () => {
    if (!user) return;

    // Fetch campaigns as queue items
    const { data: campaigns } = await supabase
      .from("campaigns")
      .select("*")
      .eq("user_id", user.id)
      .in("status", ["running", "scheduled", "paused"])
      .order("created_at", { ascending: false });

    if (campaigns) {
      const queueItems: QueueItem[] = campaigns.map((c) => ({
        id: c.id,
        campaignId: c.id,
        campaignName: c.name,
        platform: c.platform,
        totalContacts: c.total_contacts || 0,
        processed: c.sent_count || 0,
        status: c.status === "running" ? "processing" : c.status === "scheduled" ? "pending" : "paused",
        priority: 1,
        estimatedTime: calculateEstimatedTime(c.total_contacts || 0, c.sent_count || 0, c.max_sends_per_hour || 60),
      }));
      setQueue(queueItems);
    }

    // Fetch social accounts as sessions
    const { data: accounts } = await supabase
      .from("social_accounts")
      .select("*")
      .eq("user_id", user.id)
      .eq("is_active", true);

    if (accounts) {
      const sessions: ActiveSession[] = accounts.map((a) => ({
        id: a.id,
        platform: a.platform,
        accountName: a.account_name,
        status: "active",
        messagesQueued: 0,
        messagesSent: a.sends_today || 0,
        messagesFailed: 0,
        rateLimit: a.daily_limit || 1000,
        currentRate: a.sends_this_hour || 0,
        proxyHealth: "healthy",
        lastActivity: a.updated_at,
      }));
      setActiveSessions(sessions);
    }

    // Calculate stats
    const totalSent = campaigns?.reduce((acc, c) => acc + (c.sent_count || 0), 0) || 0;
    const totalFailed = campaigns?.reduce((acc, c) => acc + (c.failed_count || 0), 0) || 0;
    const totalQueued = campaigns?.reduce((acc, c) => acc + ((c.total_contacts || 0) - (c.sent_count || 0)), 0) || 0;

    setStats({
      totalSent,
      totalFailed,
      totalQueued,
      activeAccounts: accounts?.length || 0,
      avgResponseTime: 150,
    });

    // Platform stats
    const platformData = [
      { platform: "WhatsApp", sent: 0, limit: 1000 },
      { platform: "Telegram", sent: 0, limit: 2000 },
      { platform: "Instagram", sent: 0, limit: 500 },
      { platform: "Facebook", sent: 0, limit: 500 },
    ];

    accounts?.forEach((a) => {
      const idx = platformData.findIndex((p) => p.platform.toLowerCase() === a.platform);
      if (idx >= 0) {
        platformData[idx].sent += a.sends_today || 0;
      }
    });

    setPlatformStats(platformData);
  };

  const calculateEstimatedTime = (total: number, sent: number, rate: number): string => {
    const remaining = total - sent;
    const hours = remaining / rate;
    if (hours < 1) return `${Math.ceil(hours * 60)}min`;
    return `${hours.toFixed(1)}h`;
  };

  const updateRealtimeData = () => {
    const now = new Date();
    const timeStr = now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    const sent = Math.floor(Math.random() * 20);
    const failed = Math.floor(Math.random() * 3);

    setRealtimeData((prev) => {
      const newData = [...prev, { time: timeStr, sent, failed }];
      return newData.slice(-12);
    });
  };

  const handlePauseSession = (sessionId: string) => {
    setActiveSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, status: s.status === "paused" ? "active" : "paused" } : s))
    );
    toast({ title: "Sessão atualizada" });
  };

  const handlePauseQueue = async (queueId: string) => {
    const item = queue.find((q) => q.id === queueId);
    if (!item) return;

    const newStatus = item.status === "paused" ? "running" : "paused";
    await supabase.from("campaigns").update({ status: newStatus }).eq("id", queueId);

    setQueue((prev) =>
      prev.map((q) =>
        q.id === queueId ? { ...q, status: newStatus === "running" ? "processing" : "paused" } : q
      )
    );
    toast({ title: `Campanha ${newStatus === "paused" ? "pausada" : "retomada"}` });
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "active":
      case "processing":
        return <Activity className="w-4 h-4 text-whatsapp animate-pulse" />;
      case "paused":
        return <Pause className="w-4 h-4 text-yellow-500" />;
      case "error":
      case "failed":
        return <XCircle className="w-4 h-4 text-destructive" />;
      case "completed":
        return <CheckCircle className="w-4 h-4 text-whatsapp" />;
      default:
        return <Clock className="w-4 h-4 text-muted-foreground" />;
    }
  };

  const getProxyIcon = (health: string) => {
    switch (health) {
      case "healthy":
        return <Wifi className="w-4 h-4 text-whatsapp" />;
      case "slow":
        return <Wifi className="w-4 h-4 text-yellow-500" />;
      default:
        return <WifiOff className="w-4 h-4 text-destructive" />;
    }
  };

  return (
    <DashboardLayout title="Monitor de Automação" description="Monitoramento em tempo real das sessões ativas">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        <Card className="glass">
          <CardContent className="p-4 text-center">
            <Send className="w-8 h-8 text-whatsapp mx-auto mb-2" />
            <p className="text-3xl font-display font-bold text-whatsapp">{stats.totalSent}</p>
            <p className="text-sm text-muted-foreground font-bold uppercase">Enviadas</p>
          </CardContent>
        </Card>
        <Card className="glass">
          <CardContent className="p-4 text-center">
            <Clock className="w-8 h-8 text-telegram mx-auto mb-2" />
            <p className="text-3xl font-display font-bold text-telegram">{stats.totalQueued}</p>
            <p className="text-sm text-muted-foreground font-bold uppercase">Na Fila</p>
          </CardContent>
        </Card>
        <Card className="glass">
          <CardContent className="p-4 text-center">
            <XCircle className="w-8 h-8 text-destructive mx-auto mb-2" />
            <p className="text-3xl font-display font-bold text-destructive">{stats.totalFailed}</p>
            <p className="text-sm text-muted-foreground font-bold uppercase">Falhas</p>
          </CardContent>
        </Card>
        <Card className="glass">
          <CardContent className="p-4 text-center">
            <Bot className="w-8 h-8 text-facebook mx-auto mb-2" />
            <p className="text-3xl font-display font-bold text-facebook">{stats.activeAccounts}</p>
            <p className="text-sm text-muted-foreground font-bold uppercase">Contas Ativas</p>
          </CardContent>
        </Card>
        <Card className="glass">
          <CardContent className="p-4 text-center">
            <Zap className="w-8 h-8 text-instagram-pink mx-auto mb-2" />
            <p className="text-3xl font-display font-bold text-instagram-pink">{stats.avgResponseTime}ms</p>
            <p className="text-sm text-muted-foreground font-bold uppercase">Latência</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="realtime" className="space-y-4">
        <TabsList className="glass">
          <TabsTrigger value="realtime" className="font-bold">Tempo Real</TabsTrigger>
          <TabsTrigger value="sessions" className="font-bold">Sessões Ativas</TabsTrigger>
          <TabsTrigger value="queue" className="font-bold">Fila de Envio</TabsTrigger>
          <TabsTrigger value="limits" className="font-bold">Rate Limits</TabsTrigger>
        </TabsList>

        <TabsContent value="realtime" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Real-time Chart */}
            <Card className="glass">
              <CardHeader>
                <CardTitle className="font-display font-bold flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-whatsapp" />
                  Envios em Tempo Real
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={realtimeData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="time" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                    <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px",
                      }}
                    />
                    <Line type="monotone" dataKey="sent" stroke="hsl(var(--whatsapp))" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="failed" stroke="hsl(var(--destructive))" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Platform Distribution */}
            <Card className="glass">
              <CardHeader>
                <CardTitle className="font-display font-bold flex items-center gap-2">
                  <MessageCircle className="w-5 h-5 text-telegram" />
                  Envios por Plataforma
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={platformStats}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="platform" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                    <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px",
                      }}
                    />
                    <Bar dataKey="sent" fill="hsl(var(--whatsapp))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="sessions" className="space-y-4">
          <Card className="glass">
            <CardHeader>
              <CardTitle className="font-display font-bold flex items-center gap-2">
                <Activity className="w-5 h-5 text-whatsapp" />
                Sessões de Automação Ativas
              </CardTitle>
            </CardHeader>
            <CardContent>
              {activeSessions.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Bot className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p className="font-bold">Nenhuma sessão ativa</p>
                  <p className="text-sm">Configure contas em "Contas Unificadas"</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {activeSessions.map((session) => (
                    <div key={session.id} className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
                      <div className="flex items-center gap-4">
                        {getStatusIcon(session.status)}
                        <div>
                          <p className="font-bold text-lg">{session.accountName}</p>
                          <p className="text-sm text-muted-foreground">
                            {session.platform} • {session.messagesSent} enviadas hoje
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2">
                          {getProxyIcon(session.proxyHealth)}
                          <span className="text-sm font-bold">{session.proxyHealth}</span>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-bold">{session.currentRate}/{session.rateLimit}</p>
                          <p className="text-xs text-muted-foreground">msgs/hora</p>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handlePauseSession(session.id)}
                        >
                          {session.status === "paused" ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="queue" className="space-y-4">
          <Card className="glass">
            <CardHeader>
              <CardTitle className="font-display font-bold flex items-center gap-2">
                <Clock className="w-5 h-5 text-telegram" />
                Fila de Envio em Massa
              </CardTitle>
            </CardHeader>
            <CardContent>
              {queue.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Send className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p className="font-bold">Nenhuma campanha na fila</p>
                  <p className="text-sm">Crie uma campanha para começar</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {queue.map((item) => (
                    <div key={item.id} className="p-4 rounded-lg bg-muted/50">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-3">
                          {getStatusIcon(item.status)}
                          <div>
                            <p className="font-bold text-lg">{item.campaignName}</p>
                            <p className="text-sm text-muted-foreground">
                              {item.platform} • Prioridade: {item.priority}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <Badge variant={item.status === "processing" ? "default" : "secondary"}>
                            {item.status}
                          </Badge>
                          <span className="text-sm font-bold text-muted-foreground">
                            ~{item.estimatedTime} restante
                          </span>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handlePauseQueue(item.id)}
                          >
                            {item.status === "paused" ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                          </Button>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="font-bold">{item.processed} de {item.totalContacts}</span>
                          <span className="text-muted-foreground">
                            {((item.processed / item.totalContacts) * 100).toFixed(1)}%
                          </span>
                        </div>
                        <Progress value={(item.processed / item.totalContacts) * 100} className="h-2" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="limits" className="space-y-4">
          <Card className="glass">
            <CardHeader>
              <CardTitle className="font-display font-bold flex items-center gap-2">
                <Shield className="w-5 h-5 text-facebook" />
                Rate Limits por Plataforma
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {platformStats.map((platform) => (
                  <div key={platform.platform} className="p-4 rounded-lg bg-muted/50">
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-bold text-lg">{platform.platform}</span>
                      <Badge variant={platform.sent >= platform.limit * 0.9 ? "destructive" : "secondary"}>
                        {platform.sent}/{platform.limit}
                      </Badge>
                    </div>
                    <Progress value={(platform.sent / platform.limit) * 100} className="h-3" />
                    <div className="flex justify-between mt-2 text-sm text-muted-foreground">
                      <span>Enviadas hoje</span>
                      <span>{((platform.sent / platform.limit) * 100).toFixed(1)}% do limite</span>
                    </div>
                    {platform.sent >= platform.limit * 0.9 && (
                      <div className="flex items-center gap-2 mt-2 text-yellow-500">
                        <AlertTriangle className="w-4 h-4" />
                        <span className="text-sm font-bold">Próximo do limite diário</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <div className="flex justify-center mt-6">
        <Button onClick={fetchData} className="font-bold">
          <RefreshCw className="w-4 h-4 mr-2" />
          Atualizar Dados
        </Button>
      </div>
    </DashboardLayout>
  );
}
