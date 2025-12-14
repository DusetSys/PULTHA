import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from "recharts";
import { Activity, Clock, TrendingUp, Wifi, WifiOff, Loader2 } from "lucide-react";

interface HealthRecord {
  id: string;
  proxy_id: string;
  is_healthy: boolean;
  latency_ms: number | null;
  success_rate: number | null;
  checked_at: string;
}

interface ProxyInfo {
  id: string;
  name: string;
  host: string;
  port: number;
  is_healthy: boolean;
  latency_ms: number | null;
}

interface ProxyHealthChartsProps {
  proxies: ProxyInfo[];
}

export default function ProxyHealthCharts({ proxies }: ProxyHealthChartsProps) {
  const { user } = useAuth();
  const [healthHistory, setHealthHistory] = useState<HealthRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProxy, setSelectedProxy] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      fetchHealthHistory();
      setupRealtimeSubscription();
    }
  }, [user]);

  const fetchHealthHistory = async () => {
    const { data, error } = await supabase
      .from("proxy_health_history")
      .select("*")
      .eq("user_id", user?.id)
      .order("checked_at", { ascending: false })
      .limit(500);

    if (data) {
      setHealthHistory(data);
    }
    setLoading(false);
  };

  const setupRealtimeSubscription = () => {
    const channel = supabase
      .channel("proxy-health-realtime")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "proxy_health_history",
        },
        (payload) => {
          const newRecord = payload.new as HealthRecord;
          if (newRecord.proxy_id) {
            setHealthHistory((prev) => [newRecord, ...prev].slice(0, 500));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  };

  const getChartData = (proxyId: string | null) => {
    const records = proxyId 
      ? healthHistory.filter(h => h.proxy_id === proxyId)
      : healthHistory;

    const grouped = records.reduce((acc, record) => {
      const time = new Date(record.checked_at);
      const key = `${time.getHours().toString().padStart(2, "0")}:${Math.floor(time.getMinutes() / 5) * 5}`;
      
      if (!acc[key]) {
        acc[key] = { time: key, latency: 0, count: 0, healthy: 0, total: 0 };
      }
      
      acc[key].latency += record.latency_ms || 0;
      acc[key].count++;
      acc[key].healthy += record.is_healthy ? 1 : 0;
      acc[key].total++;
      
      return acc;
    }, {} as Record<string, { time: string; latency: number; count: number; healthy: number; total: number }>);

    return Object.values(grouped)
      .map(g => ({
        time: g.time,
        latency: Math.round(g.latency / g.count),
        successRate: Math.round((g.healthy / g.total) * 100),
      }))
      .slice(-24)
      .reverse();
  };

  const getProxyStats = () => {
    const stats = proxies.map(proxy => {
      const proxyRecords = healthHistory.filter(h => h.proxy_id === proxy.id);
      const avgLatency = proxyRecords.reduce((acc, r) => acc + (r.latency_ms || 0), 0) / (proxyRecords.length || 1);
      const successRate = (proxyRecords.filter(r => r.is_healthy).length / (proxyRecords.length || 1)) * 100;
      
      return {
        ...proxy,
        avgLatency: Math.round(avgLatency),
        successRate: Math.round(successRate),
        checks: proxyRecords.length,
      };
    });

    return stats;
  };

  const chartData = getChartData(selectedProxy);
  const proxyStats = getProxyStats();

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Latency Chart */}
      <Card className="glass">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-purple-500" />
            Latência ao Longo do Tempo
          </CardTitle>
          <CardDescription>
            Tempo de resposta médio dos proxies em milissegundos
          </CardDescription>
        </CardHeader>
        <CardContent>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={250}>
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="latencyGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="time" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} unit="ms" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                  }}
                  formatter={(value: number) => [`${value}ms`, "Latência"]}
                />
                <Area
                  type="monotone"
                  dataKey="latency"
                  stroke="hsl(var(--primary))"
                  fill="url(#latencyGradient)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              Nenhum dado de latência disponível ainda
            </div>
          )}
        </CardContent>
      </Card>

      {/* Success Rate Chart */}
      <Card className="glass">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-green-500" />
            Taxa de Sucesso ao Longo do Tempo
          </CardTitle>
          <CardDescription>
            Porcentagem de conexões bem-sucedidas
          </CardDescription>
        </CardHeader>
        <CardContent>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="time" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} domain={[0, 100]} unit="%" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                  }}
                  formatter={(value: number) => [`${value}%`, "Taxa de Sucesso"]}
                />
                <Line
                  type="monotone"
                  dataKey="successRate"
                  stroke="#22c55e"
                  strokeWidth={2}
                  dot={{ fill: "#22c55e", strokeWidth: 2 }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              Nenhum dado de taxa de sucesso disponível ainda
            </div>
          )}
        </CardContent>
      </Card>

      {/* Individual Proxy Stats */}
      <Card className="glass">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-blue-500" />
            Status Individual dos Proxies
          </CardTitle>
          <CardDescription>
            Clique em um proxy para ver dados específicos
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[300px]">
            <div className="space-y-2">
              <button
                onClick={() => setSelectedProxy(null)}
                className={`w-full p-3 rounded-lg border text-left transition-all ${
                  selectedProxy === null
                    ? "border-primary bg-primary/10"
                    : "border-border hover:border-primary/50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium">Todos os Proxies</span>
                  <Badge variant="outline">{proxies.length} total</Badge>
                </div>
              </button>

              {proxyStats.map((proxy) => (
                <button
                  key={proxy.id}
                  onClick={() => setSelectedProxy(proxy.id)}
                  className={`w-full p-3 rounded-lg border text-left transition-all ${
                    selectedProxy === proxy.id
                      ? "border-primary bg-primary/10"
                      : "border-border hover:border-primary/50"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      {proxy.is_healthy ? (
                        <Wifi className="w-4 h-4 text-green-500" />
                      ) : (
                        <WifiOff className="w-4 h-4 text-destructive" />
                      )}
                      <span className="font-medium">{proxy.name}</span>
                    </div>
                    <Badge variant={proxy.is_healthy ? "default" : "destructive"}>
                      {proxy.is_healthy ? "Online" : "Offline"}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-3 gap-4 text-sm text-muted-foreground">
                    <div>
                      <span className="block text-xs">Latência Média</span>
                      <span className="font-medium text-foreground">{proxy.avgLatency}ms</span>
                    </div>
                    <div>
                      <span className="block text-xs">Taxa de Sucesso</span>
                      <span className={`font-medium ${proxy.successRate >= 90 ? "text-green-500" : proxy.successRate >= 70 ? "text-yellow-500" : "text-destructive"}`}>
                        {proxy.successRate}%
                      </span>
                    </div>
                    <div>
                      <span className="block text-xs">Verificações</span>
                      <span className="font-medium text-foreground">{proxy.checks}</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}
