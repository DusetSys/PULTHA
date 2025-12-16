import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  Legend
} from "recharts";
import { Globe, Mail, Phone, CheckCircle2, XCircle, TrendingUp, Calendar } from "lucide-react";
import { format, subDays, startOfDay, endOfDay } from "date-fns";
import { ptBR } from "date-fns/locale";

interface ScrapingAnalytics {
  id: string;
  action_type: string;
  platform: string;
  target_identifier: string | null;
  records_extracted: number | null;
  success_rate: number | null;
  metadata: any;
  created_at: string;
}

interface DailyStats {
  date: string;
  total: number;
  emails: number;
  phones: number;
  validationRate: number;
}

const COLORS = ['#10b981', '#f59e0b', '#ef4444', '#6366f1', '#8b5cf6'];

export default function ScrapingAnalyticsDashboard() {
  const { user } = useAuth();
  const [analytics, setAnalytics] = useState<ScrapingAnalytics[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<string>("7");
  const [dailyStats, setDailyStats] = useState<DailyStats[]>([]);

  useEffect(() => {
    if (user) {
      fetchAnalytics();
    }
  }, [user, period]);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const startDate = startOfDay(subDays(new Date(), parseInt(period)));
      
      const { data, error } = await supabase
        .from("scraping_analytics")
        .select("*")
        .gte("created_at", startDate.toISOString())
        .order("created_at", { ascending: false });

      if (error) throw error;
      setAnalytics(data || []);
      
      // Calculate daily stats
      const days = parseInt(period);
      const stats: DailyStats[] = [];
      
      for (let i = days - 1; i >= 0; i--) {
        const day = subDays(new Date(), i);
        const dayStart = startOfDay(day);
        const dayEnd = endOfDay(day);
        
        const dayData = (data || []).filter(a => {
          const date = new Date(a.created_at);
          return date >= dayStart && date <= dayEnd;
        });
        
        let totalEmails = 0;
        let totalPhones = 0;
        let totalValidationRate = 0;
        let validationCount = 0;
        
        dayData.forEach(d => {
          const meta = d.metadata as any;
          if (meta) {
            totalEmails += meta.emails_valid || meta.emails_found || 0;
            totalPhones += meta.phones_found || 0;
          }
          if (d.success_rate) {
            totalValidationRate += d.success_rate;
            validationCount++;
          }
        });
        
        stats.push({
          date: format(day, "dd/MM", { locale: ptBR }),
          total: dayData.reduce((sum, d) => sum + (d.records_extracted || 0), 0),
          emails: totalEmails,
          phones: totalPhones,
          validationRate: validationCount > 0 ? Math.round(totalValidationRate / validationCount) : 0,
        });
      }
      
      setDailyStats(stats);
    } catch (error) {
      console.error("Error fetching analytics:", error);
    } finally {
      setLoading(false);
    }
  };

  // Calculate summary stats
  const totalContacts = analytics.reduce((sum, a) => sum + (a.records_extracted || 0), 0);
  const totalScrapes = analytics.length;
  const avgSuccessRate = analytics.length > 0
    ? Math.round(analytics.reduce((sum, a) => sum + (a.success_rate || 0), 0) / analytics.length)
    : 0;
  
  // Calculate email/phone breakdown
  let totalEmails = 0;
  let totalPhones = 0;
  let totalValid = 0;
  let totalInvalid = 0;
  
  analytics.forEach(a => {
    const meta = a.metadata as any;
    if (meta) {
      totalEmails += meta.emails_valid || meta.emails_found || 0;
      totalPhones += meta.phones_found || 0;
      totalValid += meta.emails_valid || 0;
      totalInvalid += meta.emails_invalid || 0;
    }
  });

  const validationPieData = [
    { name: "Válidos", value: totalValid, color: "#10b981" },
    { name: "Inválidos", value: totalInvalid, color: "#ef4444" },
  ].filter(d => d.value > 0);

  const contactTypePieData = [
    { name: "Emails", value: totalEmails, color: "#6366f1" },
    { name: "Telefones", value: totalPhones, color: "#8b5cf6" },
  ].filter(d => d.value > 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with period selector */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-primary" />
            Analytics de Scraping
          </h3>
          <p className="text-sm text-muted-foreground">
            Métricas de extração de contatos
          </p>
        </div>
        <Select value={period} onValueChange={setPeriod}>
          <SelectTrigger className="w-40">
            <Calendar className="w-4 h-4 mr-2" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7">Últimos 7 dias</SelectItem>
            <SelectItem value="14">Últimos 14 dias</SelectItem>
            <SelectItem value="30">Últimos 30 dias</SelectItem>
            <SelectItem value="90">Últimos 90 dias</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="glass">
          <CardContent className="p-4 text-center">
            <Globe className="w-6 h-6 mx-auto mb-2 text-purple-500" />
            <p className="text-2xl font-bold">{totalScrapes}</p>
            <p className="text-xs text-muted-foreground">Scrapes Realizados</p>
          </CardContent>
        </Card>
        <Card className="glass">
          <CardContent className="p-4 text-center">
            <CheckCircle2 className="w-6 h-6 mx-auto mb-2 text-green-500" />
            <p className="text-2xl font-bold">{totalContacts}</p>
            <p className="text-xs text-muted-foreground">Contatos Extraídos</p>
          </CardContent>
        </Card>
        <Card className="glass">
          <CardContent className="p-4 text-center">
            <Mail className="w-6 h-6 mx-auto mb-2 text-blue-500" />
            <p className="text-2xl font-bold">{totalEmails}</p>
            <p className="text-xs text-muted-foreground">Emails Válidos</p>
          </CardContent>
        </Card>
        <Card className="glass">
          <CardContent className="p-4 text-center">
            <TrendingUp className="w-6 h-6 mx-auto mb-2 text-emerald-500" />
            <p className="text-2xl font-bold">{avgSuccessRate}%</p>
            <p className="text-xs text-muted-foreground">Taxa de Validação</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Daily Contacts Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Contatos por Dia</CardTitle>
            <CardDescription>Extração diária de contatos</CardDescription>
          </CardHeader>
          <CardContent>
            {dailyStats.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={dailyStats}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="date" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))', 
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }} 
                  />
                  <Bar dataKey="emails" stackId="a" fill="#6366f1" name="Emails" />
                  <Bar dataKey="phones" stackId="a" fill="#8b5cf6" name="Telefones" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[200px] text-muted-foreground">
                Nenhum dado disponível
              </div>
            )}
          </CardContent>
        </Card>

        {/* Validation Rate Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Taxa de Validação</CardTitle>
            <CardDescription>Evolução da taxa de validação SMTP</CardDescription>
          </CardHeader>
          <CardContent>
            {dailyStats.some(d => d.validationRate > 0) ? (
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={dailyStats}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="date" fontSize={12} />
                  <YAxis fontSize={12} domain={[0, 100]} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))', 
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }} 
                    formatter={(value: number) => [`${value}%`, 'Taxa']}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="validationRate" 
                    stroke="#10b981" 
                    strokeWidth={2}
                    dot={{ fill: '#10b981' }}
                    name="Taxa de Validação"
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[200px] text-muted-foreground">
                Nenhum dado de validação disponível
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Pie Charts Row */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Validation Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Resultado da Validação SMTP</CardTitle>
            <CardDescription>Emails válidos vs inválidos</CardDescription>
          </CardHeader>
          <CardContent>
            {validationPieData.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={validationPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {validationPieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[200px] text-muted-foreground">
                Nenhum dado disponível
              </div>
            )}
          </CardContent>
        </Card>

        {/* Contact Types Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Tipos de Contato</CardTitle>
            <CardDescription>Distribuição emails vs telefones</CardDescription>
          </CardHeader>
          <CardContent>
            {contactTypePieData.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={contactTypePieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {contactTypePieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[200px] text-muted-foreground">
                Nenhum dado disponível
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Scrapes Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Scrapes Recentes</CardTitle>
          <CardDescription>Histórico das últimas extrações</CardDescription>
        </CardHeader>
        <CardContent>
          {analytics.length > 0 ? (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {analytics.slice(0, 10).map((a) => {
                const meta = a.metadata as any;
                return (
                  <div 
                    key={a.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-muted/50 text-sm"
                  >
                    <div className="flex items-center gap-3">
                      <Globe className="w-4 h-4 text-purple-500" />
                      <div>
                        <p className="font-medium truncate max-w-xs" title={a.target_identifier || ''}>
                          {a.target_identifier?.replace(/^https?:\/\//, '').split('/')[0] || 'N/A'}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(a.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div className="flex items-center gap-1">
                          <Mail className="w-3 h-3 text-blue-500" />
                          <span>{meta?.emails_valid || meta?.emails_found || 0}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Phone className="w-3 h-3 text-purple-500" />
                          <span>{meta?.phones_found || 0}</span>
                        </div>
                      </div>
                      <Badge 
                        variant={a.success_rate && a.success_rate >= 70 ? "default" : "secondary"}
                        className={a.success_rate && a.success_rate >= 70 ? "bg-green-500" : ""}
                      >
                        {a.success_rate || 0}%
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <Globe className="w-12 h-12 mx-auto mb-2 opacity-50" />
              <p>Nenhum scrape realizado ainda</p>
              <p className="text-xs">Faça um scrape de página web para ver as estatísticas</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
