import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import {
  BarChart3,
  TrendingUp,
  Clock,
  Calendar,
  Loader2,
  MessageCircle,
} from "lucide-react";
import { format, subDays, startOfDay, eachDayOfInterval, eachHourOfInterval, startOfToday, endOfToday } from "date-fns";
import { ptBR } from "date-fns/locale";

interface WhatsAppSession {
  id: string;
  account_name: string;
  sends_today: number;
  sends_this_hour: number;
  daily_limit: number;
  hourly_limit: number;
}

interface UsageData {
  date: string;
  sends: number;
  session_id: string;
}

interface HourlyData {
  hour: string;
  sends: number;
}

interface DailyData {
  date: string;
  sends: number;
  displayDate: string;
}

interface Props {
  sessions: WhatsAppSession[];
}

// Generate mock historical data for demo purposes
// In production, this would come from the whatsapp_usage_history table
const generateMockData = (sessions: WhatsAppSession[], days: number) => {
  const data: DailyData[] = [];
  const today = startOfDay(new Date());
  
  for (let i = days - 1; i >= 0; i--) {
    const date = subDays(today, i);
    const baseAmount = Math.floor(Math.random() * 200) + 50;
    const sessionMultiplier = sessions.length;
    
    data.push({
      date: format(date, "yyyy-MM-dd"),
      displayDate: format(date, "dd/MM", { locale: ptBR }),
      sends: Math.floor(baseAmount * sessionMultiplier * (Math.random() * 0.5 + 0.75)),
    });
  }
  
  return data;
};

const generateMockHourlyData = (sessions: WhatsAppSession[]) => {
  const data: HourlyData[] = [];
  
  for (let h = 0; h < 24; h++) {
    // Simulate business hours having more activity
    let baseAmount = 0;
    if (h >= 8 && h <= 12) {
      baseAmount = Math.floor(Math.random() * 30) + 20;
    } else if (h >= 14 && h <= 18) {
      baseAmount = Math.floor(Math.random() * 40) + 25;
    } else if (h >= 19 && h <= 21) {
      baseAmount = Math.floor(Math.random() * 20) + 10;
    } else {
      baseAmount = Math.floor(Math.random() * 5);
    }
    
    data.push({
      hour: `${h.toString().padStart(2, "0")}:00`,
      sends: baseAmount * sessions.length,
    });
  }
  
  return data;
};

const generateMockSessionData = (sessions: WhatsAppSession[], days: number) => {
  const data: { date: string; displayDate: string; [key: string]: string | number }[] = [];
  const today = startOfDay(new Date());
  
  for (let i = days - 1; i >= 0; i--) {
    const date = subDays(today, i);
    const entry: { date: string; displayDate: string; [key: string]: string | number } = {
      date: format(date, "yyyy-MM-dd"),
      displayDate: format(date, "dd/MM", { locale: ptBR }),
    };
    
    sessions.forEach((session) => {
      entry[session.id] = Math.floor(Math.random() * (session.daily_limit * 0.8)) + 20;
    });
    
    data.push(entry);
  }
  
  return data;
};

const COLORS = ["#25D366", "#128C7E", "#075E54", "#34B7F1", "#00A884"];

export default function WhatsAppUsageCharts({ sessions }: Props) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState<"7" | "14" | "30">("7");
  const [selectedSession, setSelectedSession] = useState<string>("all");
  const [dailyData, setDailyData] = useState<DailyData[]>([]);
  const [hourlyData, setHourlyData] = useState<HourlyData[]>([]);
  const [sessionData, setSessionData] = useState<any[]>([]);

  useEffect(() => {
    if (sessions.length > 0) {
      loadData();
    }
  }, [sessions, dateRange, selectedSession]);

  const loadData = async () => {
    setLoading(true);
    
    // In production, fetch from whatsapp_usage_history table
    // For now, generate mock data for demonstration
    const days = parseInt(dateRange);
    
    // Simulate API delay
    await new Promise((r) => setTimeout(r, 500));
    
    setDailyData(generateMockData(sessions, days));
    setHourlyData(generateMockHourlyData(sessions));
    setSessionData(generateMockSessionData(sessions, days));
    
    setLoading(false);
  };

  const totalSendsToday = sessions.reduce((acc, s) => acc + s.sends_today, 0);
  const avgDaily = dailyData.length > 0 
    ? Math.round(dailyData.reduce((acc, d) => acc + d.sends, 0) / dailyData.length)
    : 0;
  const peakHour = hourlyData.reduce((max, h) => h.sends > max.sends ? h : max, hourlyData[0] || { hour: "00:00", sends: 0 });

  if (sessions.length === 0) {
    return null;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Stats Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="glass">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-whatsapp" />
              Hoje
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-whatsapp">{totalSendsToday}</div>
            <p className="text-xs text-muted-foreground">mensagens enviadas</p>
          </CardContent>
        </Card>

        <Card className="glass">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-blue-500" />
              Média Diária
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-500">{avgDaily}</div>
            <p className="text-xs text-muted-foreground">últimos {dateRange} dias</p>
          </CardContent>
        </Card>

        <Card className="glass">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Clock className="w-4 h-4 text-purple-500" />
              Horário Pico
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-500">{peakHour?.hour || "--"}</div>
            <p className="text-xs text-muted-foreground">{peakHour?.sends || 0} envios em média</p>
          </CardContent>
        </Card>

        <Card className="glass">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Calendar className="w-4 h-4 text-orange-500" />
              Período
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Select value={dateRange} onValueChange={(v) => setDateRange(v as "7" | "14" | "30")}>
              <SelectTrigger className="h-8 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7">7 dias</SelectItem>
                <SelectItem value="14">14 dias</SelectItem>
                <SelectItem value="30">30 dias</SelectItem>
              </SelectContent>
            </Select>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <Tabs defaultValue="daily" className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <TabsList>
            <TabsTrigger value="daily" className="gap-2">
              <Calendar className="w-4 h-4" /> Diário
            </TabsTrigger>
            <TabsTrigger value="hourly" className="gap-2">
              <Clock className="w-4 h-4" /> Por Hora
            </TabsTrigger>
            <TabsTrigger value="sessions" className="gap-2">
              <BarChart3 className="w-4 h-4" /> Por Sessão
            </TabsTrigger>
          </TabsList>

          {sessions.length > 1 && (
            <Select value={selectedSession} onValueChange={setSelectedSession}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Todas as sessões" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as sessões</SelectItem>
                {sessions.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.account_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        {loading ? (
          <Card className="glass">
            <CardContent className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-whatsapp" />
            </CardContent>
          </Card>
        ) : (
          <>
            <TabsContent value="daily">
              <Card className="glass">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-whatsapp" />
                    Envios por Dia
                  </CardTitle>
                  <CardDescription>
                    Total de mensagens enviadas nos últimos {dateRange} dias
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={dailyData}>
                        <defs>
                          <linearGradient id="colorSends" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#25D366" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#25D366" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis 
                          dataKey="displayDate" 
                          stroke="hsl(var(--muted-foreground))"
                          fontSize={12}
                        />
                        <YAxis 
                          stroke="hsl(var(--muted-foreground))"
                          fontSize={12}
                        />
                        <Tooltip 
                          contentStyle={{ 
                            backgroundColor: "hsl(var(--card))",
                            border: "1px solid hsl(var(--border))",
                            borderRadius: "8px",
                          }}
                          labelStyle={{ color: "hsl(var(--foreground))" }}
                        />
                        <Area
                          type="monotone"
                          dataKey="sends"
                          stroke="#25D366"
                          strokeWidth={2}
                          fillOpacity={1}
                          fill="url(#colorSends)"
                          name="Envios"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="hourly">
              <Card className="glass">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Clock className="w-5 h-5 text-purple-500" />
                    Distribuição por Hora
                  </CardTitle>
                  <CardDescription>
                    Padrão de envios ao longo do dia (média)
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={hourlyData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis 
                          dataKey="hour" 
                          stroke="hsl(var(--muted-foreground))"
                          fontSize={10}
                          interval={2}
                        />
                        <YAxis 
                          stroke="hsl(var(--muted-foreground))"
                          fontSize={12}
                        />
                        <Tooltip 
                          contentStyle={{ 
                            backgroundColor: "hsl(var(--card))",
                            border: "1px solid hsl(var(--border))",
                            borderRadius: "8px",
                          }}
                          labelStyle={{ color: "hsl(var(--foreground))" }}
                        />
                        <Bar
                          dataKey="sends"
                          fill="#8b5cf6"
                          radius={[4, 4, 0, 0]}
                          name="Envios"
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="sessions">
              <Card className="glass">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BarChart3 className="w-5 h-5 text-blue-500" />
                    Comparativo por Sessão
                  </CardTitle>
                  <CardDescription>
                    Envios de cada sessão WhatsApp nos últimos {dateRange} dias
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={sessionData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis 
                          dataKey="displayDate" 
                          stroke="hsl(var(--muted-foreground))"
                          fontSize={12}
                        />
                        <YAxis 
                          stroke="hsl(var(--muted-foreground))"
                          fontSize={12}
                        />
                        <Tooltip 
                          contentStyle={{ 
                            backgroundColor: "hsl(var(--card))",
                            border: "1px solid hsl(var(--border))",
                            borderRadius: "8px",
                          }}
                          labelStyle={{ color: "hsl(var(--foreground))" }}
                        />
                        <Legend />
                        {sessions.map((session, index) => (
                          <Bar
                            key={session.id}
                            dataKey={session.id}
                            name={session.account_name}
                            fill={COLORS[index % COLORS.length]}
                            radius={[4, 4, 0, 0]}
                            stackId="a"
                          />
                        ))}
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  
                  {/* Session Legend */}
                  <div className="flex flex-wrap gap-3 mt-4 pt-4 border-t">
                    {sessions.map((session, index) => (
                      <Badge 
                        key={session.id} 
                        variant="outline"
                        className="gap-2"
                        style={{ borderColor: COLORS[index % COLORS.length] }}
                      >
                        <div 
                          className="w-3 h-3 rounded-full" 
                          style={{ backgroundColor: COLORS[index % COLORS.length] }}
                        />
                        {session.account_name}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </>
        )}
      </Tabs>
    </div>
  );
}
