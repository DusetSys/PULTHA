import { useState, useEffect, useRef } from "react";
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
  AreaChart,
  Area,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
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
  FileText,
  Filter,
  Calendar,
  RefreshCw,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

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
  growthRate: number;
  previousRecords: number;
}

interface PlatformComparison {
  platform: string;
  scrapes: number;
  records: number;
  successRate: number;
  avgTime: number;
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
  const { toast } = useToast();
  const [analytics, setAnalytics] = useState<ScrapingAnalytic[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState("30");
  const [platformFilter, setPlatformFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [stats, setStats] = useState<Stats>({
    totalScrapes: 0,
    totalRecords: 0,
    avgSuccessRate: 0,
    avgExecutionTime: 0,
    platformBreakdown: [],
    growthRate: 0,
    previousRecords: 0,
  });
  const [platformComparison, setPlatformComparison] = useState<PlatformComparison[]>([]);
  const reportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (user) {
      fetchData();
    }
  }, [user, period, platformFilter, startDate, endDate]);

  const fetchData = async () => {
    setLoading(true);
    try {
      let startDateFilter: Date;
      let endDateFilter: Date = new Date();

      if (startDate && endDate) {
        startDateFilter = new Date(startDate);
        endDateFilter = new Date(endDate);
        endDateFilter.setHours(23, 59, 59, 999);
      } else {
        startDateFilter = new Date();
        startDateFilter.setDate(startDateFilter.getDate() - parseInt(period));
      }

      let query = supabase
        .from("scraping_analytics")
        .select("*")
        .gte("created_at", startDateFilter.toISOString())
        .lte("created_at", endDateFilter.toISOString())
        .order("created_at", { ascending: false });

      if (platformFilter !== "all") {
        query = query.eq("platform", platformFilter);
      }

      const { data, error } = await query;

      if (error) throw error;

      // Fetch previous period for growth comparison
      const prevStartDate = new Date(startDateFilter);
      const periodDays = parseInt(period);
      prevStartDate.setDate(prevStartDate.getDate() - periodDays);

      const { data: prevData } = await supabase
        .from("scraping_analytics")
        .select("records_extracted")
        .gte("created_at", prevStartDate.toISOString())
        .lt("created_at", startDateFilter.toISOString());

      if (data) {
        setAnalytics(data);
        const prevRecords = prevData?.reduce((acc, a) => acc + (a.records_extracted || 0), 0) || 0;
        calculateStats(data, prevRecords);
        calculatePlatformComparison(data);
      }
    } catch (error) {
      console.error("Error fetching analytics:", error);
      toast({
        title: "Erro",
        description: "Falha ao carregar dados",
        variant: "destructive",
      });
    }
    setLoading(false);
  };

  const calculateStats = (data: ScrapingAnalytic[], prevRecords: number) => {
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

    const growthRate = prevRecords > 0 
      ? ((totalRecords - prevRecords) / prevRecords) * 100 
      : totalRecords > 0 ? 100 : 0;

    setStats({
      totalScrapes: data.length,
      totalRecords,
      avgSuccessRate,
      avgExecutionTime,
      platformBreakdown,
      growthRate,
      previousRecords: prevRecords,
    });
  };

  const calculatePlatformComparison = (data: ScrapingAnalytic[]) => {
    const platformMap: Record<string, { scrapes: number; records: number; successRateSum: number; timeSum: number }> = {};
    
    data.forEach(a => {
      if (!platformMap[a.platform]) {
        platformMap[a.platform] = { scrapes: 0, records: 0, successRateSum: 0, timeSum: 0 };
      }
      platformMap[a.platform].scrapes += 1;
      platformMap[a.platform].records += a.records_extracted || 0;
      platformMap[a.platform].successRateSum += Number(a.success_rate) || 0;
      platformMap[a.platform].timeSum += a.execution_time_ms || 0;
    });

    const comparison = Object.entries(platformMap).map(([platform, data]) => ({
      platform: platform.charAt(0).toUpperCase() + platform.slice(1),
      scrapes: data.scrapes,
      records: data.records,
      successRate: data.scrapes > 0 ? data.successRateSum / data.scrapes : 0,
      avgTime: data.scrapes > 0 ? data.timeSum / data.scrapes / 1000 : 0,
    }));

    setPlatformComparison(comparison);
  };

  const filteredAnalytics = analytics.filter(a => 
    searchTerm === "" || 
    a.target_identifier?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.action_type.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const timelineData = filteredAnalytics.reduce((acc: { date: string; scrapes: number; records: number; successRate: number }[], analytic) => {
    const date = new Date(analytic.created_at).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
    const existing = acc.find((d) => d.date === date);
    if (existing) {
      existing.scrapes += 1;
      existing.records += analytic.records_extracted || 0;
      existing.successRate = (existing.successRate + Number(analytic.success_rate)) / 2;
    } else {
      acc.push({ 
        date, 
        scrapes: 1, 
        records: analytic.records_extracted || 0,
        successRate: Number(analytic.success_rate) || 0
      });
    }
    return acc;
  }, []).reverse();

  const actionData = filteredAnalytics.reduce((acc: Record<string, number>, a) => {
    acc[a.action_type] = (acc[a.action_type] || 0) + 1;
    return acc;
  }, {});

  const actionChartData = Object.entries(actionData).map(([name, value]) => ({
    name: name.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
    value,
  }));

  const radarData = platformComparison.map(p => ({
    platform: p.platform,
    Scrapes: p.scrapes,
    Registros: Math.min(p.records / 10, 100),
    "Taxa Sucesso": p.successRate,
    Velocidade: Math.max(0, 100 - p.avgTime * 10),
  }));

  const exportCSV = () => {
    const csv = [
      ["Plataforma", "Ação", "Alvo", "Registros", "Taxa Sucesso", "Tempo (ms)", "Data"].join(","),
      ...filteredAnalytics.map(a => [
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
    
    toast({
      title: "Exportação concluída",
      description: "Arquivo CSV baixado com sucesso",
    });
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    
    // Header
    doc.setFillColor(37, 99, 235);
    doc.rect(0, 0, pageWidth, 40, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(24);
    doc.setFont("helvetica", "bold");
    doc.text("BADARO - Scraping Analytics", 14, 25);
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Relatório gerado em ${new Date().toLocaleString("pt-BR")}`, 14, 35);

    // Reset text color
    doc.setTextColor(0, 0, 0);
    
    // Summary stats
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("Resumo do Período", 14, 55);
    
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    const summaryY = 65;
    doc.text(`Período: Últimos ${period} dias`, 14, summaryY);
    doc.text(`Total de Scrapes: ${stats.totalScrapes}`, 14, summaryY + 7);
    doc.text(`Registros Extraídos: ${stats.totalRecords.toLocaleString()}`, 14, summaryY + 14);
    doc.text(`Taxa de Sucesso Média: ${stats.avgSuccessRate.toFixed(1)}%`, 14, summaryY + 21);
    doc.text(`Tempo Médio de Execução: ${(stats.avgExecutionTime / 1000).toFixed(2)}s`, 14, summaryY + 28);
    doc.text(`Crescimento vs Período Anterior: ${stats.growthRate >= 0 ? '+' : ''}${stats.growthRate.toFixed(1)}%`, 14, summaryY + 35);

    // Platform comparison table
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("Comparação por Plataforma", 14, summaryY + 55);

    autoTable(doc, {
      startY: summaryY + 60,
      head: [["Plataforma", "Scrapes", "Registros", "Taxa Sucesso", "Tempo Médio"]],
      body: platformComparison.map(p => [
        p.platform,
        p.scrapes.toString(),
        p.records.toLocaleString(),
        `${p.successRate.toFixed(1)}%`,
        `${p.avgTime.toFixed(2)}s`,
      ]),
      theme: "grid",
      headStyles: { 
        fillColor: [37, 99, 235],
        textColor: [255, 255, 255],
        fontStyle: "bold"
      },
      alternateRowStyles: { fillColor: [245, 247, 250] },
    });

    // Recent activity
    const tableEndY = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY || 150;
    
    if (tableEndY + 60 > doc.internal.pageSize.getHeight()) {
      doc.addPage();
    }

    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("Atividade Recente", 14, tableEndY + 20);

    autoTable(doc, {
      startY: tableEndY + 25,
      head: [["Plataforma", "Ação", "Alvo", "Registros", "Data"]],
      body: filteredAnalytics.slice(0, 30).map(a => [
        a.platform,
        a.action_type.replace(/_/g, ' '),
        a.target_identifier?.substring(0, 20) || "-",
        a.records_extracted.toString(),
        new Date(a.created_at).toLocaleDateString("pt-BR"),
      ]),
      theme: "grid",
      headStyles: { 
        fillColor: [37, 99, 235],
        textColor: [255, 255, 255],
        fontStyle: "bold"
      },
      alternateRowStyles: { fillColor: [245, 247, 250] },
    });

    // Footer
    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(128, 128, 128);
      doc.text(
        `BADARO Marketing System - Página ${i} de ${pageCount}`,
        pageWidth / 2,
        doc.internal.pageSize.getHeight() - 10,
        { align: "center" }
      );
    }

    doc.save(`scraping-analytics-report-${new Date().toISOString().split("T")[0]}.pdf`);
    
    toast({
      title: "PDF gerado",
      description: "Relatório exportado com sucesso",
    });
  };

  const clearFilters = () => {
    setPeriod("30");
    setPlatformFilter("all");
    setSearchTerm("");
    setStartDate("");
    setEndDate("");
  };

  const availablePlatforms = [...new Set(analytics.map(a => a.platform))];

  return (
    <DashboardLayout title="Scraping Analytics" description="Estatísticas detalhadas de extração de dados">
      <div className="space-y-6" ref={reportRef}>
        {/* Filters */}
        <div className="glass p-4 rounded-xl space-y-4">
          <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <Filter className="w-4 h-4" />
            Filtros Avançados
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            <Select value={period} onValueChange={setPeriod}>
              <SelectTrigger>
                <SelectValue placeholder="Período" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7">Últimos 7 dias</SelectItem>
                <SelectItem value="30">Últimos 30 dias</SelectItem>
                <SelectItem value="90">Últimos 90 dias</SelectItem>
                <SelectItem value="365">Último ano</SelectItem>
              </SelectContent>
            </Select>

            <Select value={platformFilter} onValueChange={setPlatformFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Plataforma" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas Plataformas</SelectItem>
                {availablePlatforms.map(p => (
                  <SelectItem key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-muted-foreground" />
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="flex-1"
                placeholder="Data início"
              />
            </div>

            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-muted-foreground" />
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="flex-1"
                placeholder="Data fim"
              />
            </div>

            <div className="flex gap-2">
              <Input
                placeholder="Buscar..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="flex-1"
              />
              <Button variant="outline" size="icon" onClick={clearFilters}>
                <RefreshCw className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Export buttons */}
        <div className="flex justify-end gap-2">
          <Button onClick={exportCSV} variant="outline" className="flex items-center gap-2">
            <Download className="w-4 h-4" />
            Exportar CSV
          </Button>
          <Button onClick={exportPDF} className="flex items-center gap-2 bg-gradient-to-r from-telegram to-whatsapp hover:opacity-90">
            <FileText className="w-4 h-4" />
            Exportar PDF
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
            <div className={`flex items-center gap-1 text-xs mt-1 ${stats.growthRate >= 0 ? 'text-green-500' : 'text-red-500'}`}>
              {stats.growthRate >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
              {Math.abs(stats.growthRate).toFixed(1)}% vs período anterior
            </div>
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
        ) : filteredAnalytics.length === 0 ? (
          <div className="glass p-8 rounded-xl text-center">
            <Globe className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">Nenhuma atividade de scraping encontrada no período</p>
          </div>
        ) : (
          <>
            {/* Platform Comparison Table */}
            <div className="glass p-6 rounded-xl">
              <h3 className="font-display font-bold mb-4 flex items-center gap-2">
                <Target className="w-5 h-5 text-primary" />
                Comparação por Plataforma
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Plataforma</th>
                      <th className="text-right py-3 px-4 text-sm font-medium text-muted-foreground">Scrapes</th>
                      <th className="text-right py-3 px-4 text-sm font-medium text-muted-foreground">Registros</th>
                      <th className="text-right py-3 px-4 text-sm font-medium text-muted-foreground">Taxa Sucesso</th>
                      <th className="text-right py-3 px-4 text-sm font-medium text-muted-foreground">Tempo Médio</th>
                    </tr>
                  </thead>
                  <tbody>
                    {platformComparison.map((p) => (
                      <tr key={p.platform} className="border-b border-border/50 hover:bg-muted/50">
                        <td className="py-3 px-4">
                          <span
                            className="px-2 py-1 rounded text-xs font-medium"
                            style={{ 
                              backgroundColor: `${platformColors[p.platform.toLowerCase()]}20`,
                              color: platformColors[p.platform.toLowerCase()]
                            }}
                          >
                            {p.platform}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-bold">{p.scrapes}</td>
                        <td className="py-3 px-4 text-right text-whatsapp font-bold">{p.records.toLocaleString()}</td>
                        <td className="py-3 px-4 text-right">
                          <span className={p.successRate >= 80 ? 'text-green-500' : p.successRate >= 50 ? 'text-yellow-500' : 'text-red-500'}>
                            {p.successRate.toFixed(1)}%
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">{p.avgTime.toFixed(2)}s</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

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
                    <BarChart data={actionChartData} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis type="number" stroke="hsl(var(--muted-foreground))" />
                      <YAxis dataKey="name" type="category" stroke="hsl(var(--muted-foreground))" width={100} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "hsl(var(--card))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: "8px",
                        }}
                      />
                      <Bar dataKey="value" name="Execuções" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[250px] flex items-center justify-center text-muted-foreground">
                    Sem dados
                  </div>
                )}
              </div>

              {/* Radar Chart - Platform Performance */}
              {radarData.length > 0 && (
                <div className="glass p-6 rounded-xl">
                  <h3 className="font-display font-bold mb-4 flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-green-500" />
                    Performance por Plataforma
                  </h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <RadarChart data={radarData}>
                      <PolarGrid stroke="hsl(var(--border))" />
                      <PolarAngleAxis dataKey="platform" stroke="hsl(var(--muted-foreground))" />
                      <PolarRadiusAxis stroke="hsl(var(--muted-foreground))" />
                      <Radar name="Taxa Sucesso" dataKey="Taxa Sucesso" stroke="hsl(142, 71%, 45%)" fill="hsl(142, 71%, 45%)" fillOpacity={0.3} />
                      <Radar name="Velocidade" dataKey="Velocidade" stroke="hsl(200, 80%, 55%)" fill="hsl(200, 80%, 55%)" fillOpacity={0.3} />
                      <Legend />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Success Rate Area Chart */}
              <div className="glass p-6 rounded-xl">
                <h3 className="font-display font-bold mb-4 flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-green-500" />
                  Taxa de Sucesso ao Longo do Tempo
                </h3>
                {timelineData.length > 1 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <AreaChart data={timelineData}>
                      <defs>
                        <linearGradient id="successGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="hsl(142, 71%, 45%)" stopOpacity={0.8}/>
                          <stop offset="95%" stopColor="hsl(142, 71%, 45%)" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" />
                      <YAxis stroke="hsl(var(--muted-foreground))" domain={[0, 100]} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "hsl(var(--card))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: "8px",
                        }}
                        formatter={(value: number) => [`${value.toFixed(1)}%`, "Taxa de Sucesso"]}
                      />
                      <Area 
                        type="monotone" 
                        dataKey="successRate" 
                        name="Taxa de Sucesso"
                        stroke="hsl(142, 71%, 45%)" 
                        fillOpacity={1} 
                        fill="url(#successGradient)" 
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                    Dados insuficientes
                  </div>
                )}
              </div>
            </div>

            {/* Timeline */}
            <div className="glass p-6 rounded-xl">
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

            {/* Recent activity table */}
            <div className="glass p-6 rounded-xl">
              <h3 className="font-display font-bold mb-4">Atividade Recente ({filteredAnalytics.length} registros)</h3>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Plataforma</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Ação</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Alvo</th>
                      <th className="text-right py-3 px-4 text-sm font-medium text-muted-foreground">Registros</th>
                      <th className="text-right py-3 px-4 text-sm font-medium text-muted-foreground">Taxa</th>
                      <th className="text-right py-3 px-4 text-sm font-medium text-muted-foreground">Tempo</th>
                      <th className="text-right py-3 px-4 text-sm font-medium text-muted-foreground">Data</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAnalytics.slice(0, 20).map((analytic) => (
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
                        <td className="py-3 px-4 text-muted-foreground max-w-[150px] truncate">
                          {analytic.target_identifier || "-"}
                        </td>
                        <td className="py-3 px-4 text-right text-whatsapp font-bold">
                          {analytic.records_extracted}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <span className={Number(analytic.success_rate) >= 80 ? 'text-green-500' : Number(analytic.success_rate) >= 50 ? 'text-yellow-500' : 'text-red-500'}>
                            {Number(analytic.success_rate).toFixed(0)}%
                          </span>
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
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
