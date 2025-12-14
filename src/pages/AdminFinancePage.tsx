import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '@/components/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  Users,
  UserMinus,
  ArrowUpRight,
  ArrowDownRight,
  CreditCard,
  Calendar,
  BarChart3,
  PieChart,
} from 'lucide-react';
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart as RechartsPie,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { format, subMonths, startOfMonth, endOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface FinancialMetrics {
  mrr: number;
  mrrGrowth: number;
  arr: number;
  activeSubscribers: number;
  newSubscribers: number;
  churnedSubscribers: number;
  churnRate: number;
  averageRevenuePerUser: number;
  totalRevenue: number;
  pendingPayments: number;
}

interface MonthlyData {
  month: string;
  mrr: number;
  subscribers: number;
  churn: number;
  newSubs: number;
}

interface PlanDistribution {
  name: string;
  value: number;
  revenue: number;
  color: string;
}

interface RecentPayment {
  id: string;
  user_code: string;
  plan_name: string;
  amount: number;
  status: string;
  paid_at: string | null;
  created_at: string;
}

const PLAN_COLORS = ['#22c55e', '#3b82f6', '#8b5cf6', '#f59e0b', '#ec4899', '#06b6d4'];

export default function AdminFinancePage() {
  const { isAdmin, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState('6');
  const [metrics, setMetrics] = useState<FinancialMetrics>({
    mrr: 0,
    mrrGrowth: 0,
    arr: 0,
    activeSubscribers: 0,
    newSubscribers: 0,
    churnedSubscribers: 0,
    churnRate: 0,
    averageRevenuePerUser: 0,
    totalRevenue: 0,
    pendingPayments: 0,
  });
  const [monthlyData, setMonthlyData] = useState<MonthlyData[]>([]);
  const [planDistribution, setPlanDistribution] = useState<PlanDistribution[]>([]);
  const [recentPayments, setRecentPayments] = useState<RecentPayment[]>([]);

  useEffect(() => {
    if (!authLoading && !isAdmin) {
      toast.error('Acesso negado. Apenas administradores.');
      navigate('/dashboard');
      return;
    }

    if (isAdmin) {
      fetchFinancialData();
    }
  }, [isAdmin, authLoading, navigate, period]);

  const fetchFinancialData = async () => {
    setLoading(true);
    await Promise.all([
      fetchMetrics(),
      fetchMonthlyData(),
      fetchPlanDistribution(),
      fetchRecentPayments(),
    ]);
    setLoading(false);
  };

  const fetchMetrics = async () => {
    try {
      // Get active subscriptions with plans
      const { data: subscriptions } = await supabase
        .from('subscriptions')
        .select('id, user_id, status, starts_at, ends_at, plan:plans(price_monthly)')
        .eq('status', 'active');

      // Get last month subscriptions for comparison
      const lastMonthStart = startOfMonth(subMonths(new Date(), 1));
      const lastMonthEnd = endOfMonth(subMonths(new Date(), 1));

      const { data: lastMonthSubs } = await supabase
        .from('subscriptions')
        .select('id, plan:plans(price_monthly)')
        .eq('status', 'active')
        .lte('starts_at', lastMonthEnd.toISOString());

      // Calculate MRR
      const currentMRR = subscriptions?.reduce(
        (acc, sub) => acc + ((sub.plan as any)?.price_monthly || 0),
        0
      ) || 0;

      const lastMRR = lastMonthSubs?.reduce(
        (acc, sub) => acc + ((sub.plan as any)?.price_monthly || 0),
        0
      ) || 0;

      const mrrGrowth = lastMRR > 0 ? ((currentMRR - lastMRR) / lastMRR) * 100 : 0;

      // Get churned (cancelled) subscriptions this month
      const thisMonthStart = startOfMonth(new Date());
      const { data: churnedSubs } = await supabase
        .from('subscriptions')
        .select('id')
        .eq('status', 'cancelled')
        .gte('updated_at', thisMonthStart.toISOString());

      // Get new subscriptions this month
      const { data: newSubs } = await supabase
        .from('subscriptions')
        .select('id')
        .gte('starts_at', thisMonthStart.toISOString());

      // Get pending payments
      const { data: pendingPayments } = await supabase
        .from('payments')
        .select('amount')
        .eq('status', 'pending');

      const pendingTotal = pendingPayments?.reduce((acc, p) => acc + Number(p.amount), 0) || 0;

      // Calculate metrics
      const activeCount = subscriptions?.length || 0;
      const churnedCount = churnedSubs?.length || 0;
      const churnRate = activeCount > 0 ? (churnedCount / (activeCount + churnedCount)) * 100 : 0;
      const arpu = activeCount > 0 ? currentMRR / activeCount : 0;

      // Get total revenue from completed payments
      const { data: completedPayments } = await supabase
        .from('payments')
        .select('amount')
        .eq('status', 'completed');

      const totalRevenue = completedPayments?.reduce((acc, p) => acc + Number(p.amount), 0) || 0;

      setMetrics({
        mrr: currentMRR,
        mrrGrowth,
        arr: currentMRR * 12,
        activeSubscribers: activeCount,
        newSubscribers: newSubs?.length || 0,
        churnedSubscribers: churnedCount,
        churnRate,
        averageRevenuePerUser: arpu,
        totalRevenue,
        pendingPayments: pendingTotal,
      });
    } catch (error) {
      console.error('Error fetching metrics:', error);
    }
  };

  const fetchMonthlyData = async () => {
    try {
      const months = parseInt(period);
      const data: MonthlyData[] = [];

      for (let i = months - 1; i >= 0; i--) {
        const date = subMonths(new Date(), i);
        const monthStart = startOfMonth(date);
        const monthEnd = endOfMonth(date);

        // Get subscriptions active during this month
        const { data: subs } = await supabase
          .from('subscriptions')
          .select('id, plan:plans(price_monthly)')
          .lte('starts_at', monthEnd.toISOString())
          .or(`ends_at.is.null,ends_at.gte.${monthStart.toISOString()}`);

        // Get new subs this month
        const { data: newSubs } = await supabase
          .from('subscriptions')
          .select('id')
          .gte('starts_at', monthStart.toISOString())
          .lte('starts_at', monthEnd.toISOString());

        // Get churned this month
        const { data: churned } = await supabase
          .from('subscriptions')
          .select('id')
          .eq('status', 'cancelled')
          .gte('updated_at', monthStart.toISOString())
          .lte('updated_at', monthEnd.toISOString());

        const mrr = subs?.reduce(
          (acc, sub) => acc + ((sub.plan as any)?.price_monthly || 0),
          0
        ) || 0;

        data.push({
          month: format(date, 'MMM', { locale: ptBR }),
          mrr,
          subscribers: subs?.length || 0,
          newSubs: newSubs?.length || 0,
          churn: churned?.length || 0,
        });
      }

      setMonthlyData(data);
    } catch (error) {
      console.error('Error fetching monthly data:', error);
    }
  };

  const fetchPlanDistribution = async () => {
    try {
      const { data: plans } = await supabase.from('plans').select('id, name, price_monthly');

      const { data: subscriptions } = await supabase
        .from('subscriptions')
        .select('plan_id')
        .eq('status', 'active');

      const distribution: PlanDistribution[] = (plans || []).map((plan, index) => {
        const count = subscriptions?.filter(s => s.plan_id === plan.id).length || 0;
        return {
          name: plan.name,
          value: count,
          revenue: count * plan.price_monthly,
          color: PLAN_COLORS[index % PLAN_COLORS.length],
        };
      }).filter(p => p.value > 0);

      setPlanDistribution(distribution);
    } catch (error) {
      console.error('Error fetching plan distribution:', error);
    }
  };

  const fetchRecentPayments = async () => {
    try {
      const { data: payments } = await supabase
        .from('payments')
        .select('id, user_id, amount, status, paid_at, created_at, subscription:subscriptions(plan:plans(name))')
        .order('created_at', { ascending: false })
        .limit(10);

      if (!payments) return;

      const userIds = payments.map(p => p.user_id);
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, user_code')
        .in('id', userIds);

      const formattedPayments: RecentPayment[] = payments.map(p => ({
        id: p.id,
        user_code: profiles?.find(pr => pr.id === p.user_id)?.user_code || '-',
        plan_name: (p.subscription as any)?.plan?.name || '-',
        amount: Number(p.amount),
        status: p.status || 'pending',
        paid_at: p.paid_at,
        created_at: p.created_at,
      }));

      setRecentPayments(formattedPayments);
    } catch (error) {
      console.error('Error fetching payments:', error);
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(value);
  };

  if (authLoading || loading) {
    return (
      <DashboardLayout title="Dashboard Financeiro" description="Carregando...">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      title="Dashboard Financeiro"
      description="Métricas de receita, crescimento e retenção"
    >
      <div className="space-y-6">
        {/* Period Selector */}
        <div className="flex justify-end">
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="3">3 meses</SelectItem>
              <SelectItem value="6">6 meses</SelectItem>
              <SelectItem value="12">12 meses</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Main Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="glass">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground uppercase">MRR</p>
                  <p className="text-2xl font-display font-bold">{formatCurrency(metrics.mrr)}</p>
                  <div className="flex items-center mt-1">
                    {metrics.mrrGrowth >= 0 ? (
                      <ArrowUpRight className="h-4 w-4 text-whatsapp" />
                    ) : (
                      <ArrowDownRight className="h-4 w-4 text-destructive" />
                    )}
                    <span className={`text-sm ${metrics.mrrGrowth >= 0 ? 'text-whatsapp' : 'text-destructive'}`}>
                      {Math.abs(metrics.mrrGrowth).toFixed(1)}%
                    </span>
                  </div>
                </div>
                <div className="p-3 rounded-full bg-primary/20">
                  <DollarSign className="h-6 w-6 text-primary" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="glass">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground uppercase">ARR</p>
                  <p className="text-2xl font-display font-bold">{formatCurrency(metrics.arr)}</p>
                  <p className="text-sm text-muted-foreground mt-1">Anual projetado</p>
                </div>
                <div className="p-3 rounded-full bg-whatsapp/20">
                  <TrendingUp className="h-6 w-6 text-whatsapp" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="glass">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground uppercase">Assinantes</p>
                  <p className="text-2xl font-display font-bold">{metrics.activeSubscribers}</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    +{metrics.newSubscribers} este mês
                  </p>
                </div>
                <div className="p-3 rounded-full bg-telegram/20">
                  <Users className="h-6 w-6 text-telegram" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="glass">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground uppercase">Churn Rate</p>
                  <p className="text-2xl font-display font-bold">{metrics.churnRate.toFixed(1)}%</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {metrics.churnedSubscribers} cancelamentos
                  </p>
                </div>
                <div className="p-3 rounded-full bg-destructive/20">
                  <UserMinus className="h-6 w-6 text-destructive" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Secondary Metrics */}
        <div className="grid grid-cols-3 gap-4">
          <Card className="glass">
            <CardContent className="pt-6 text-center">
              <CreditCard className="h-8 w-8 mx-auto mb-2 text-facebook" />
              <p className="text-2xl font-display font-bold">{formatCurrency(metrics.averageRevenuePerUser)}</p>
              <p className="text-xs text-muted-foreground uppercase">ARPU</p>
            </CardContent>
          </Card>
          <Card className="glass">
            <CardContent className="pt-6 text-center">
              <BarChart3 className="h-8 w-8 mx-auto mb-2 text-whatsapp" />
              <p className="text-2xl font-display font-bold">{formatCurrency(metrics.totalRevenue)}</p>
              <p className="text-xs text-muted-foreground uppercase">Receita Total</p>
            </CardContent>
          </Card>
          <Card className="glass">
            <CardContent className="pt-6 text-center">
              <Calendar className="h-8 w-8 mx-auto mb-2 text-accent" />
              <p className="text-2xl font-display font-bold">{formatCurrency(metrics.pendingPayments)}</p>
              <p className="text-xs text-muted-foreground uppercase">Pendente</p>
            </CardContent>
          </Card>
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* MRR Evolution */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-primary" />
                Evolução do MRR
              </CardTitle>
              <CardDescription>Receita mensal recorrente ao longo do tempo</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthlyData}>
                    <defs>
                      <linearGradient id="mrrGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" />
                    <YAxis stroke="hsl(var(--muted-foreground))" tickFormatter={(v) => `R$${v}`} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '8px',
                      }}
                      formatter={(value: number) => [formatCurrency(value), 'MRR']}
                    />
                    <Area
                      type="monotone"
                      dataKey="mrr"
                      stroke="hsl(var(--primary))"
                      fill="url(#mrrGradient)"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Subscribers Growth */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5 text-telegram" />
                Crescimento de Assinantes
              </CardTitle>
              <CardDescription>Novos vs cancelamentos</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" />
                    <YAxis stroke="hsl(var(--muted-foreground))" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '8px',
                      }}
                    />
                    <Legend />
                    <Bar dataKey="newSubs" name="Novos" fill="hsl(var(--whatsapp))" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="churn" name="Cancelados" fill="hsl(var(--destructive))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Plan Distribution & Recent Payments */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Plan Distribution */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <PieChart className="h-5 w-5 text-accent" />
                Distribuição por Plano
              </CardTitle>
              <CardDescription>Assinantes por tipo de plano</CardDescription>
            </CardHeader>
            <CardContent>
              {planDistribution.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-muted-foreground">
                  Nenhuma assinatura ativa
                </div>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <RechartsPie>
                      <Pie
                        data={planDistribution}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {planDistribution.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px',
                        }}
                        formatter={(value: number, name: string, props: any) => [
                          `${value} assinantes (${formatCurrency(props.payload.revenue)}/mês)`,
                          props.payload.name,
                        ]}
                      />
                      <Legend />
                    </RechartsPie>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recent Payments */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-facebook" />
                Pagamentos Recentes
              </CardTitle>
              <CardDescription>Últimas transações</CardDescription>
            </CardHeader>
            <CardContent>
              {recentPayments.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground">
                  Nenhum pagamento registrado
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Usuário</TableHead>
                      <TableHead>Plano</TableHead>
                      <TableHead>Valor</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentPayments.map((payment) => (
                      <TableRow key={payment.id}>
                        <TableCell>
                          <span className="font-display tracking-widest">{payment.user_code}</span>
                        </TableCell>
                        <TableCell>{payment.plan_name}</TableCell>
                        <TableCell>{formatCurrency(payment.amount)}</TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              payment.status === 'completed'
                                ? 'default'
                                : payment.status === 'pending'
                                ? 'secondary'
                                : 'destructive'
                            }
                          >
                            {payment.status === 'completed'
                              ? 'Pago'
                              : payment.status === 'pending'
                              ? 'Pendente'
                              : 'Falhou'}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
