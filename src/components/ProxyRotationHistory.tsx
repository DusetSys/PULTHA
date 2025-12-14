import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, History, RotateCcw, ArrowRight, Clock, TrendingUp, Calendar, Shuffle } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Legend, PieChart, Pie, Cell } from "recharts";
import { format, subDays, startOfDay, endOfDay } from "date-fns";
import { ptBR } from "date-fns/locale";

interface RotationLog {
  id: string;
  proxy_id: string | null;
  old_proxy_id: string | null;
  account_id: string | null;
  action: string;
  reason: string | null;
  created_at: string;
}

interface Proxy {
  id: string;
  name: string;
  host: string;
}

interface Account {
  id: string;
  account_name: string;
  platform: string;
}

const COLORS = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899'];

export default function ProxyRotationHistory() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState<RotationLog[]>([]);
  const [proxies, setProxies] = useState<Proxy[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [period, setPeriod] = useState("7");
  const [timelineData, setTimelineData] = useState<any[]>([]);
  const [actionDistribution, setActionDistribution] = useState<any[]>([]);
  const [hourlyDistribution, setHourlyDistribution] = useState<any[]>([]);

  useEffect(() => {
    if (user) {
      fetchData();
    }
  }, [user, period]);

  const fetchData = async () => {
    setLoading(true);
    const days = parseInt(period);
    const startDate = startOfDay(subDays(new Date(), days)).toISOString();

    const [logsRes, proxiesRes, accountsRes] = await Promise.all([
      supabase
        .from("proxy_rotation_logs")
        .select("*")
        .eq("user_id", user?.id)
        .gte("created_at", startDate)
        .order("created_at", { ascending: false }),
      supabase
        .from("proxy_pool")
        .select("id, name, host")
        .eq("user_id", user?.id),
      supabase
        .from("social_accounts")
        .select("id, account_name, platform")
        .eq("user_id", user?.id),
    ]);

    const logsData = logsRes.data || [];
    setLogs(logsData);
    setProxies(proxiesRes.data || []);
    setAccounts(accountsRes.data || []);

    // Process timeline data (rotations per day)
    const dailyMap = new Map<string, number>();
    for (let i = days; i >= 0; i--) {
      const date = format(subDays(new Date(), i), "yyyy-MM-dd");
      dailyMap.set(date, 0);
    }
    
    logsData.forEach((log) => {
      const date = format(new Date(log.created_at), "yyyy-MM-dd");
      if (dailyMap.has(date)) {
        dailyMap.set(date, (dailyMap.get(date) || 0) + 1);
      }
    });

    setTimelineData(
      Array.from(dailyMap.entries()).map(([date, count]) => ({
        date: format(new Date(date), "dd/MM", { locale: ptBR }),
        rotações: count,
      }))
    );

    // Action distribution
    const actionMap = new Map<string, number>();
    logsData.forEach((log) => {
      const action = log.action || "unknown";
      actionMap.set(action, (actionMap.get(action) || 0) + 1);
    });

    setActionDistribution(
      Array.from(actionMap.entries()).map(([name, value]) => ({
        name: name === "rotate" ? "Manual" : name === "auto_rotate" ? "Automática" : name === "assign" ? "Atribuição" : name,
        value,
      }))
    );

    // Hourly distribution
    const hourlyMap = new Map<number, number>();
    for (let i = 0; i < 24; i++) {
      hourlyMap.set(i, 0);
    }
    
    logsData.forEach((log) => {
      const hour = new Date(log.created_at).getHours();
      hourlyMap.set(hour, (hourlyMap.get(hour) || 0) + 1);
    });

    setHourlyDistribution(
      Array.from(hourlyMap.entries()).map(([hour, count]) => ({
        hora: `${hour.toString().padStart(2, "0")}h`,
        rotações: count,
      }))
    );

    setLoading(false);
  };

  const getProxyName = (proxyId: string | null) => {
    if (!proxyId) return "N/A";
    const proxy = proxies.find((p) => p.id === proxyId);
    return proxy?.name || "Removido";
  };

  const getAccountName = (accountId: string | null) => {
    if (!accountId) return "N/A";
    const account = accounts.find((a) => a.id === accountId);
    return account?.account_name || "Removida";
  };

  const getActionBadge = (action: string) => {
    switch (action) {
      case "rotate":
        return <Badge className="bg-blue-500/20 text-blue-500 border-blue-500/30">Manual</Badge>;
      case "auto_rotate":
        return <Badge className="bg-purple-500/20 text-purple-500 border-purple-500/30">Automática</Badge>;
      case "assign":
        return <Badge className="bg-green-500/20 text-green-500 border-green-500/30">Atribuição</Badge>;
      default:
        return <Badge variant="outline">{action}</Badge>;
    }
  };

  const totalRotations = logs.length;
  const autoRotations = logs.filter((l) => l.action === "auto_rotate").length;
  const manualRotations = logs.filter((l) => l.action === "rotate").length;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Period Selector & Stats */}
      <div className="flex flex-col md:flex-row justify-between gap-4">
        <div className="flex items-center gap-4">
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-40">
              <Calendar className="w-4 h-4 mr-2" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Últimos 7 dias</SelectItem>
              <SelectItem value="14">Últimos 14 dias</SelectItem>
              <SelectItem value="30">Últimos 30 dias</SelectItem>
              <SelectItem value="60">Últimos 60 dias</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex gap-4">
          <div className="flex items-center gap-2 px-4 py-2 bg-muted/50 rounded-lg">
            <Shuffle className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium">{totalRotations} rotações</span>
          </div>
          <div className="flex items-center gap-2 px-4 py-2 bg-purple-500/10 rounded-lg">
            <RotateCcw className="w-4 h-4 text-purple-500" />
            <span className="text-sm font-medium text-purple-500">{autoRotations} auto</span>
          </div>
          <div className="flex items-center gap-2 px-4 py-2 bg-blue-500/10 rounded-lg">
            <History className="w-4 h-4 text-blue-500" />
            <span className="text-sm font-medium text-blue-500">{manualRotations} manual</span>
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Timeline Chart */}
        <Card className="glass">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="w-5 h-5 text-primary" />
              Rotações por Dia
            </CardTitle>
            <CardDescription>Evolução das rotações no período</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <AreaChart data={timelineData}>
                <defs>
                  <linearGradient id="colorRotations" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="rotações"
                  stroke="hsl(var(--primary))"
                  fill="url(#colorRotations)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Hourly Distribution */}
        <Card className="glass">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock className="w-5 h-5 text-orange-500" />
              Distribuição por Hora
            </CardTitle>
            <CardDescription>Horários com mais rotações</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={hourlyDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="hora" stroke="hsl(var(--muted-foreground))" fontSize={10} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                  }}
                />
                <Bar dataKey="rotações" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Action Distribution Pie */}
        <Card className="glass">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Shuffle className="w-5 h-5 text-purple-500" />
              Tipos de Rotação
            </CardTitle>
            <CardDescription>Distribuição por tipo de ação</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={actionDistribution}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                >
                  {actionDistribution.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Recent Rotations Timeline */}
        <Card className="glass">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <History className="w-5 h-5 text-blue-500" />
              Timeline de Rotações
            </CardTitle>
            <CardDescription>Últimas rotações realizadas</CardDescription>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[250px] pr-4">
              {logs.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                  <RotateCcw className="w-12 h-12 mb-2 opacity-50" />
                  <p>Nenhuma rotação no período</p>
                </div>
              ) : (
                <div className="relative">
                  {/* Timeline line */}
                  <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-border" />
                  
                  <div className="space-y-4">
                    {logs.slice(0, 20).map((log, index) => (
                      <div key={log.id} className="relative pl-10">
                        {/* Timeline dot */}
                        <div 
                          className={`absolute left-2.5 w-3 h-3 rounded-full border-2 ${
                            log.action === "auto_rotate" 
                              ? "bg-purple-500 border-purple-500" 
                              : log.action === "rotate"
                              ? "bg-blue-500 border-blue-500"
                              : "bg-green-500 border-green-500"
                          }`}
                          style={{ top: "6px" }}
                        />
                        
                        <div className="bg-muted/30 rounded-lg p-3">
                          <div className="flex items-center justify-between mb-2">
                            {getActionBadge(log.action)}
                            <span className="text-xs text-muted-foreground">
                              {format(new Date(log.created_at), "dd/MM HH:mm", { locale: ptBR })}
                            </span>
                          </div>
                          
                          <div className="flex items-center gap-2 text-sm">
                            <span className="text-muted-foreground">{getAccountName(log.account_id)}</span>
                            <ArrowRight className="w-3 h-3 text-muted-foreground" />
                            <span className="font-medium">{getProxyName(log.proxy_id)}</span>
                          </div>
                          
                          {log.reason && (
                            <p className="text-xs text-muted-foreground mt-1">{log.reason}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
