import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Search,
  Download,
  TrendingUp,
  Clock,
  Database,
  Target,
  Zap,
  Globe,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface ScrapingAnalytic {
  id: string;
  platform: string;
  action_type: string;
  target_identifier: string | null;
  records_extracted: number;
  success_rate: number;
  execution_time_ms: number;
  created_at: string;
}

interface Stats {
  totalScrapes: number;
  totalRecords: number;
  avgSuccessRate: number;
  avgExecutionTime: number;
  platformBreakdown: { name: string; value: number; color: string }[];
}

const platformColors: Record<string, string> = {
  telegram: "hsl(200, 80%, 55%)",
  whatsapp: "hsl(142, 71%, 45%)",
  instagram: "hsl(340, 82%, 52%)",
  facebook: "hsl(220, 80%, 50%)",
  youtube: "hsl(0, 80%, 50%)",
  x: "hsl(0, 0%, 20%)",
  google: "hsl(45, 100%, 51%)",
  web: "hsl(260, 60%, 50%)",
};

export default function ScrapingAnalyticsPage() {
  const { user } = useAuth();
  const [analytics, setAnalytics] = useState<ScrapingAnalytic[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState("30");
  const [stats, setStats] = useState<Stats>({
    totalScrapes: 0,
    totalRecords: 0,
    avgSuccessRate: 0,
    avgExecutionTime: 0,
    platformBreakdown: [],
  });

  useEffect(() => {
    if (user) {
      fetchData();
    }
  }, [user, period]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - parseInt(period));

      const { data, error } = await supabase
        .from("scraping_analytics")
        .select("*")
        .gte("created_at", startDate.toISOString())
        .order("created_at", { ascending: false });

      if (error) throw error;

      if (data) {
        setAnalytics(data);
        calculateStats(data);
      }
    } catch (error) {
      console.error("Error fetching analytics:", error);
    }
    setLoading(false);
  };

  const calculateStats = (data: ScrapingAnalytic[]) => {
    const totalRecords = data.reduce((acc, a) => acc + (a.records_extracted || 0), 0);
    const avgSuccessRate = data.length > 0
      ? data.reduce((acc, a) => acc + (Number(a.success_rate) || 0), 0) / data.length
      : 0;
    const avgExecutionTime = data.length > 0
      ? data.reduce((acc, a) => acc + (a.execution_time_ms || 0), 0) / data.length
      : 0;

    const platformCounts: Record<string, number> = {};
    data.forEach(a => {
      platformCounts[a.platform] = (platformCounts[a.platform] || 0) + 1;
    });

    const platformBreakdown = Object.entries(platformCounts).map(([name, value]) => ({
      name: name.charAt(0).toUpperCase() + name.slice(1),
      value,
      color: platformColors[name] || "hsl(var(--muted-foreground))",
    }));

    setStats({
      totalScrapes: data.length,
      totalRecords,
      avgSuccessRate,
      avgExecutionTime,
      platformBreakdown,
    });
  };

  const timelineData = analytics.reduce((acc: { date: string; scrapes: number; records: number }[], analytic) => {
    const date = new Date(analytic.created_at).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
    const existing = acc.find((d) => d.date === date);
    if (existing) {
      existing.scrapes += 1;
      existing.records += analytic.records_extracted || 0;
    } else {
      acc.push({ date, scrapes: 1, records: analytic.records_extracted || 0 });
    }
    return acc;
  }, []).reverse();

  const actionData = analytics.reduce((acc: Record<string, number>, a) => {
    acc[a.action_type] = (acc[a.action_type] || 0) + 1;
    return acc;
  }, {});

  const actionChartData = Object.entries(actionData).map(([name, value]) => ({
    name: name.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
    value,
  }));

  const exportData = () => {
    const csv = [
      ["Plataforma", "Ação", "Alvo", "Registros", "Taxa Sucesso", "Tempo (ms)", "Data"].join(","),
      ...analytics.map(a => [
        a.platform,
        a.action_type,
        a.target_identifier || "",
        a.records_extracted,
        a.success_rate,
        a.execution_time_ms,
        new Date(a.created_at).toLocaleString("pt-BR"),
      ].join(","))
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `scraping-analytics-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardLayout title="Scraping Analytics" description="Estatísticas detalhadas de extração de dados">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-4">
            <Select value={period} onValueChange={setPeriod}>
              <SelectTrigger className="w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7">Últimos 7 dias</SelectItem>
                <SelectItem value="30">Últimos 30 dias</SelectItem>
                <SelectItem value="90">Últimos 90 dias</SelectItem>
                <SelectItem value="365">Último ano</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button onClick={exportData} variant="outline" className="flex items-center gap-2">
            <Download className="w-4 h-4" />
            Exportar CSV
          </Button>
        </div>

        {/* Stats cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="glass p-4 rounded-xl">
            <div className="flex items-center gap-2 mb-2">
              <Search className="w-5 h-5 text-primary" />
              <span className="text-xs text-muted-foreground">Total Scrapes</span>
            </div>
            <p className="text-2xl font-display font-bold">{stats.totalScrapes}</p>
          </div>
          <div className="glass p-4 rounded-xl">
            <div className="flex items-center gap-2 mb-2">
              <Database className="w-5 h-5 text-whatsapp" />
              <span className="text-xs text-muted-foreground">Registros Extraídos</span>
            </div>
            <p className="text-2xl font-display font-bold text-whatsapp">{stats.totalRecords.toLocaleString()}</p>
          </div>
          <div className="glass p-4 rounded-xl">
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="w-5 h-5 text-green-500" />
              <span className="text-xs text-muted-foreground">Taxa Sucesso Média</span>
            </div>
            <p className="text-2xl font-display font-bold text-green-500">{stats.avgSuccessRate.toFixed(1)}%</p>
          </div>
          <div className="glass p-4 rounded-xl">
            <div className="flex items-center gap-2 mb-2">
              <Zap className="w-5 h-5 text-telegram" />
              <span className="text-xs text-muted-foreground">Tempo Médio</span>
            </div>
            <p className="text-2xl font-display font-bold">{(stats.avgExecutionTime / 1000).toFixed(2)}s</p>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-8 text-muted-foreground">Carregando dados...</div>
        ) : analytics.length === 0 ? (
          <div className="glass p-8 rounded-xl text-center">
            <Globe className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">Nenhuma atividade de scraping encontrada no período</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Platform breakdown */}
            <div className="glass p-6 rounded-xl">
              <h3 className="font-display font-bold mb-4 flex items-center gap-2">
                <Target className="w-5 h-5 text-primary" />
                Distribuição por Plataforma
              </h3>
              {stats.platformBreakdown.length > 0 ? (
                <ResponsiveContainer width="100%" height={250}>
                  <PieChart>
                    <Pie
                      data={stats.platformBreakdown}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={90}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {stats.platformBreakdown.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px",
                      }}
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[250px] flex items-center justify-center text-muted-foreground">
                  Sem dados
                </div>
              )}
            </div>

            {/* Action types */}
            <div className="glass p-6 rounded-xl">
              <h3 className="font-display font-bold mb-4 flex items-center gap-2">
                <Zap className="w-5 h-5 text-telegram" />
                Tipos de Ação
              </h3>
              {actionChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={actionChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" />
                    <YAxis stroke="hsl(var(--muted-foreground))" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px",
                      }}
                    />
                    <Bar dataKey="value" name="Execuções" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[250px] flex items-center justify-center text-muted-foreground">
                  Sem dados
                </div>
              )}
            </div>

            {/* Timeline */}
            <div className="glass p-6 rounded-xl lg:col-span-2">
              <h3 className="font-display font-bold mb-4 flex items-center gap-2">
                <Clock className="w-5 h-5 text-green-500" />
                Evolução no Tempo
              </h3>
              {timelineData.length > 1 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={timelineData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" />
                    <YAxis yAxisId="left" stroke="hsl(var(--muted-foreground))" />
                    <YAxis yAxisId="right" orientation="right" stroke="hsl(var(--muted-foreground))" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px",
                      }}
                    />
                    <Legend />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="scrapes"
                      name="Scrapes"
                      stroke="hsl(var(--primary))"
                      strokeWidth={2}
                      dot={{ fill: "hsl(var(--primary))" }}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="records"
                      name="Registros"
                      stroke="hsl(142, 71%, 45%)"
                      strokeWidth={2}
                      dot={{ fill: "hsl(142, 71%, 45%)" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                  Dados insuficientes para gráfico de linha
                </div>
              )}
            </div>
          </div>
        )}

        {/* Recent activity table */}
        {analytics.length > 0 && (
          <div className="glass p-6 rounded-xl">
            <h3 className="font-display font-bold mb-4">Atividade Recente</h3>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Plataforma</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Ação</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Alvo</th>
                    <th className="text-right py-3 px-4 text-sm font-medium text-muted-foreground">Registros</th>
                    <th className="text-right py-3 px-4 text-sm font-medium text-muted-foreground">Tempo</th>
                    <th className="text-right py-3 px-4 text-sm font-medium text-muted-foreground">Data</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.slice(0, 20).map((analytic) => (
                    <tr key={analytic.id} className="border-b border-border/50 hover:bg-muted/50">
                      <td className="py-3 px-4">
                        <span
                          className="px-2 py-1 rounded text-xs font-medium capitalize"
                          style={{ 
                            backgroundColor: `${platformColors[analytic.platform]}20`,
                            color: platformColors[analytic.platform]
                          }}
                        >
                          {analytic.platform}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-medium">
                        {analytic.action_type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                      </td>
                      <td className="py-3 px-4 text-muted-foreground">
                        {analytic.target_identifier || "-"}
                      </td>
                      <td className="py-3 px-4 text-right text-whatsapp font-bold">
                        {analytic.records_extracted}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {(analytic.execution_time_ms / 1000).toFixed(2)}s
                      </td>
                      <td className="py-3 px-4 text-right text-muted-foreground">
                        {new Date(analytic.created_at).toLocaleString("pt-BR")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
