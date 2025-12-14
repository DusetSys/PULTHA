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
  MessageCircle,
  Send,
  TrendingUp,
  Users,
  CheckCircle,
  XCircle,
  Clock,
  Target,
} from "lucide-react";

interface Campaign {
  id: string;
  name: string;
  platform: string;
  status: string;
  total_contacts: number;
  sent_count: number;
  failed_count: number;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
}

interface Stats {
  totalCampaigns: number;
  totalSent: number;
  totalFailed: number;
  successRate: number;
  totalContacts: number;
  activeCampaigns: number;
}

export default function AnalyticsPage() {
  const { user, isAdmin } = useAuth();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState("30");
  const [stats, setStats] = useState<Stats>({
    totalCampaigns: 0,
    totalSent: 0,
    totalFailed: 0,
    successRate: 0,
    totalContacts: 0,
    activeCampaigns: 0,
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

      const { data } = await supabase
        .from("campaigns")
        .select("*")
        .gte("created_at", startDate.toISOString())
        .order("created_at", { ascending: true });

      if (data) {
        setCampaigns(data);
        calculateStats(data);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
    }
    setLoading(false);
  };

  const calculateStats = (data: Campaign[]) => {
    const totalSent = data.reduce((acc, c) => acc + (c.sent_count || 0), 0);
    const totalFailed = data.reduce((acc, c) => acc + (c.failed_count || 0), 0);
    const totalContacts = data.reduce((acc, c) => acc + (c.total_contacts || 0), 0);
    const activeCampaigns = data.filter((c) => c.status === "running").length;

    setStats({
      totalCampaigns: data.length,
      totalSent,
      totalFailed,
      successRate: totalSent + totalFailed > 0 ? (totalSent / (totalSent + totalFailed)) * 100 : 0,
      totalContacts,
      activeCampaigns,
    });
  };

  // Data for charts
  const platformData = [
    {
      name: "WhatsApp",
      campanhas: campaigns.filter((c) => c.platform === "whatsapp").length,
      enviados: campaigns.filter((c) => c.platform === "whatsapp").reduce((acc, c) => acc + (c.sent_count || 0), 0),
    },
    {
      name: "Telegram",
      campanhas: campaigns.filter((c) => c.platform === "telegram").length,
      enviados: campaigns.filter((c) => c.platform === "telegram").reduce((acc, c) => acc + (c.sent_count || 0), 0),
    },
  ];

  const statusData = [
    { name: "Rascunho", value: campaigns.filter((c) => c.status === "draft").length, color: "hsl(var(--muted-foreground))" },
    { name: "Agendado", value: campaigns.filter((c) => c.status === "scheduled").length, color: "hsl(220, 90%, 56%)" },
    { name: "Executando", value: campaigns.filter((c) => c.status === "running").length, color: "hsl(142, 71%, 45%)" },
    { name: "Pausado", value: campaigns.filter((c) => c.status === "paused").length, color: "hsl(45, 93%, 47%)" },
    { name: "Concluído", value: campaigns.filter((c) => c.status === "completed").length, color: "hsl(160, 60%, 45%)" },
    { name: "Falhou", value: campaigns.filter((c) => c.status === "failed").length, color: "hsl(0, 84%, 60%)" },
  ].filter((d) => d.value > 0);

  const timelineData = campaigns.reduce((acc: { date: string; campanhas: number; enviados: number }[], campaign) => {
    const date = new Date(campaign.created_at).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
    const existing = acc.find((d) => d.date === date);
    if (existing) {
      existing.campanhas += 1;
      existing.enviados += campaign.sent_count || 0;
    } else {
      acc.push({ date, campanhas: 1, enviados: campaign.sent_count || 0 });
    }
    return acc;
  }, []);

  const performanceData = campaigns
    .filter((c) => c.sent_count > 0 || c.failed_count > 0)
    .slice(0, 10)
    .map((c) => ({
      name: c.name.length > 15 ? c.name.substring(0, 15) + "..." : c.name,
      sucesso: c.sent_count,
      falha: c.failed_count,
    }));

  return (
    <DashboardLayout title="Analytics" description="Análise de desempenho das campanhas">
      <div className="space-y-6">
        {/* Period selector */}
        <div className="flex justify-end">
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

        {/* Stats cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <div className="glass p-4 rounded-xl">
            <div className="flex items-center gap-2 mb-2">
              <Target className="w-5 h-5 text-primary" />
              <span className="text-xs text-muted-foreground">Campanhas</span>
            </div>
            <p className="text-2xl font-display font-bold">{stats.totalCampaigns}</p>
          </div>
          <div className="glass p-4 rounded-xl">
            <div className="flex items-center gap-2 mb-2">
              <Clock className="w-5 h-5 text-telegram" />
              <span className="text-xs text-muted-foreground">Ativas</span>
            </div>
            <p className="text-2xl font-display font-bold text-telegram">{stats.activeCampaigns}</p>
          </div>
          <div className="glass p-4 rounded-xl">
            <div className="flex items-center gap-2 mb-2">
              <Users className="w-5 h-5 text-facebook" />
              <span className="text-xs text-muted-foreground">Contatos</span>
            </div>
            <p className="text-2xl font-display font-bold">{stats.totalContacts}</p>
          </div>
          <div className="glass p-4 rounded-xl">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle className="w-5 h-5 text-whatsapp" />
              <span className="text-xs text-muted-foreground">Enviados</span>
            </div>
            <p className="text-2xl font-display font-bold text-whatsapp">{stats.totalSent}</p>
          </div>
          <div className="glass p-4 rounded-xl">
            <div className="flex items-center gap-2 mb-2">
              <XCircle className="w-5 h-5 text-destructive" />
              <span className="text-xs text-muted-foreground">Falhas</span>
            </div>
            <p className="text-2xl font-display font-bold text-destructive">{stats.totalFailed}</p>
          </div>
          <div className="glass p-4 rounded-xl">
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="w-5 h-5 text-green-500" />
              <span className="text-xs text-muted-foreground">Taxa Sucesso</span>
            </div>
            <p className="text-2xl font-display font-bold text-green-500">{stats.successRate.toFixed(1)}%</p>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-8 text-muted-foreground">Carregando dados...</div>
        ) : campaigns.length === 0 ? (
          <div className="glass p-8 rounded-xl text-center">
            <TrendingUp className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">Nenhuma campanha encontrada no período selecionado</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Platform comparison */}
            <div className="glass p-6 rounded-xl">
              <h3 className="font-display font-bold mb-4 flex items-center gap-2">
                <MessageCircle className="w-5 h-5 text-whatsapp" />
                Campanhas por Plataforma
              </h3>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={platformData}>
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
                  <Legend />
                  <Bar dataKey="campanhas" name="Campanhas" fill="hsl(142, 71%, 45%)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="enviados" name="Enviados" fill="hsl(220, 90%, 56%)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Status distribution */}
            <div className="glass p-6 rounded-xl">
              <h3 className="font-display font-bold mb-4 flex items-center gap-2">
                <Target className="w-5 h-5 text-primary" />
                Status das Campanhas
              </h3>
              {statusData.length > 0 ? (
                <ResponsiveContainer width="100%" height={250}>
                  <PieChart>
                    <Pie
                      data={statusData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={90}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {statusData.map((entry, index) => (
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
                  Sem dados de status
                </div>
              )}
            </div>

            {/* Timeline */}
            <div className="glass p-6 rounded-xl">
              <h3 className="font-display font-bold mb-4 flex items-center gap-2">
                <Clock className="w-5 h-5 text-telegram" />
                Evolução no Tempo
              </h3>
              {timelineData.length > 1 ? (
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={timelineData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" />
                    <YAxis stroke="hsl(var(--muted-foreground))" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px",
                      }}
                    />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="campanhas"
                      name="Campanhas"
                      stroke="hsl(142, 71%, 45%)"
                      strokeWidth={2}
                      dot={{ fill: "hsl(142, 71%, 45%)" }}
                    />
                    <Line
                      type="monotone"
                      dataKey="enviados"
                      name="Enviados"
                      stroke="hsl(220, 90%, 56%)"
                      strokeWidth={2}
                      dot={{ fill: "hsl(220, 90%, 56%)" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[250px] flex items-center justify-center text-muted-foreground">
                  Dados insuficientes para gráfico de linha
                </div>
              )}
            </div>

            {/* Performance by campaign */}
            <div className="glass p-6 rounded-xl">
              <h3 className="font-display font-bold mb-4 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-green-500" />
                Desempenho por Campanha
              </h3>
              {performanceData.length > 0 ? (
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={performanceData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis type="number" stroke="hsl(var(--muted-foreground))" />
                    <YAxis dataKey="name" type="category" width={100} stroke="hsl(var(--muted-foreground))" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px",
                      }}
                    />
                    <Legend />
                    <Bar dataKey="sucesso" name="Sucesso" stackId="a" fill="hsl(142, 71%, 45%)" />
                    <Bar dataKey="falha" name="Falha" stackId="a" fill="hsl(0, 84%, 60%)" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[250px] flex items-center justify-center text-muted-foreground">
                  Nenhuma campanha com envios
                </div>
              )}
            </div>
          </div>
        )}

        {/* Top campaigns table */}
        {campaigns.length > 0 && (
          <div className="glass p-6 rounded-xl">
            <h3 className="font-display font-bold mb-4">Campanhas Recentes</h3>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Nome</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Plataforma</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Status</th>
                    <th className="text-right py-3 px-4 text-sm font-medium text-muted-foreground">Contatos</th>
                    <th className="text-right py-3 px-4 text-sm font-medium text-muted-foreground">Enviados</th>
                    <th className="text-right py-3 px-4 text-sm font-medium text-muted-foreground">Taxa</th>
                  </tr>
                </thead>
                <tbody>
                  {campaigns.slice(0, 10).map((campaign) => {
                    const rate = campaign.total_contacts > 0
                      ? ((campaign.sent_count / campaign.total_contacts) * 100).toFixed(1)
                      : "0.0";
                    return (
                      <tr key={campaign.id} className="border-b border-border/50 hover:bg-muted/50">
                        <td className="py-3 px-4 font-medium">{campaign.name}</td>
                        <td className="py-3 px-4">
                          {campaign.platform === "whatsapp" ? (
                            <span className="flex items-center gap-1 text-whatsapp">
                              <MessageCircle className="w-4 h-4" /> WhatsApp
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-telegram">
                              <Send className="w-4 h-4" /> Telegram
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-1 rounded text-xs font-medium ${
                            campaign.status === "completed" ? "bg-green-500/20 text-green-500" :
                            campaign.status === "running" ? "bg-whatsapp/20 text-whatsapp" :
                            campaign.status === "failed" ? "bg-destructive/20 text-destructive" :
                            "bg-muted text-muted-foreground"
                          }`}>
                            {campaign.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">{campaign.total_contacts}</td>
                        <td className="py-3 px-4 text-right text-whatsapp">{campaign.sent_count}</td>
                        <td className="py-3 px-4 text-right font-bold">{rate}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
