import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '@/components/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Plus, Edit, Trash2, CreditCard, Users, TrendingUp, Package } from 'lucide-react';

interface Plan {
  id: string;
  name: string;
  description: string | null;
  price_monthly: number;
  price_yearly: number | null;
  max_contacts: number | null;
  max_campaigns_per_month: number | null;
  max_messages_per_day: number | null;
  max_lists: number | null;
  features: string[];
  is_active: boolean;
  sort_order: number;
}

interface Subscription {
  id: string;
  user_id: string;
  plan_id: string;
  status: string;
  starts_at: string;
  ends_at: string | null;
  plan?: { name: string; price_monthly: number } | null;
  profile?: { user_code: string };
}

const emptyPlan: Omit<Plan, 'id'> = {
  name: '',
  description: '',
  price_monthly: 0,
  price_yearly: null,
  max_contacts: 100,
  max_campaigns_per_month: 5,
  max_messages_per_day: 50,
  max_lists: 3,
  features: [],
  is_active: true,
  sort_order: 0,
};

export default function AdminPlansPage() {
  const { isAdmin, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [featuresText, setFeaturesText] = useState('');
  const [stats, setStats] = useState({
    totalPlans: 0,
    activePlans: 0,
    totalSubscribers: 0,
    monthlyRevenue: 0,
  });

  useEffect(() => {
    if (!authLoading && !isAdmin) {
      toast.error('Acesso negado. Apenas administradores.');
      navigate('/dashboard');
      return;
    }

    if (isAdmin) {
      fetchData();
    }
  }, [isAdmin, authLoading, navigate]);

  const fetchData = async () => {
    await Promise.all([fetchPlans(), fetchSubscriptions(), fetchStats()]);
    setLoading(false);
  };

  const fetchPlans = async () => {
    const { data, error } = await supabase
      .from('plans')
      .select('*')
      .order('sort_order');

    if (error) {
      console.error('Error fetching plans:', error);
      return;
    }

    const formattedPlans = data?.map(plan => ({
      ...plan,
      features: Array.isArray(plan.features) ? plan.features : JSON.parse(plan.features as string || '[]'),
    })) || [];

    setPlans(formattedPlans);
  };

  const fetchSubscriptions = async () => {
    const { data, error } = await supabase
      .from('subscriptions')
      .select('id, user_id, plan_id, status, starts_at, ends_at, plan:plans(name, price_monthly)')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching subscriptions:', error);
      return;
    }

    // Get user codes for each subscription
    const userIds = data?.map(s => s.user_id) || [];
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, user_code')
      .in('id', userIds);

    const subscriptionsWithProfiles = data?.map(sub => ({
      ...sub,
      profile: profiles?.find(p => p.id === sub.user_id),
    })) || [];

    setSubscriptions(subscriptionsWithProfiles);
  };

  const fetchStats = async () => {
    const [plansRes, subsRes] = await Promise.all([
      supabase.from('plans').select('id, is_active, price_monthly'),
      supabase.from('subscriptions').select('id, status, plan:plans(price_monthly)'),
    ]);

    const activePlans = plansRes.data?.filter(p => p.is_active).length || 0;
    const activeSubscriptions = subsRes.data?.filter(s => s.status === 'active') || [];
    const monthlyRevenue = activeSubscriptions.reduce(
      (acc, s) => acc + ((s.plan as any)?.price_monthly || 0),
      0
    );

    setStats({
      totalPlans: plansRes.data?.length || 0,
      activePlans,
      totalSubscribers: activeSubscriptions.length,
      monthlyRevenue,
    });
  };

  const openEditDialog = (plan?: Plan) => {
    if (plan) {
      setEditingPlan(plan);
      setFeaturesText(plan.features.join('\n'));
    } else {
      setEditingPlan(null);
      setFeaturesText('');
    }
    setIsDialogOpen(true);
  };

  const handleSavePlan = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    const planData = {
      name: formData.get('name') as string,
      description: formData.get('description') as string,
      price_monthly: parseFloat(formData.get('price_monthly') as string) || 0,
      price_yearly: parseFloat(formData.get('price_yearly') as string) || null,
      max_contacts: parseInt(formData.get('max_contacts') as string) || 100,
      max_campaigns_per_month: parseInt(formData.get('max_campaigns_per_month') as string) || 5,
      max_messages_per_day: parseInt(formData.get('max_messages_per_day') as string) || 50,
      max_lists: parseInt(formData.get('max_lists') as string) || 3,
      features: featuresText.split('\n').filter(f => f.trim()),
      is_active: true,
      sort_order: editingPlan?.sort_order || plans.length,
    };

    try {
      if (editingPlan) {
        const { error } = await supabase
          .from('plans')
          .update(planData)
          .eq('id', editingPlan.id);

        if (error) throw error;
        toast.success('Plano atualizado!');
      } else {
        const { error } = await supabase.from('plans').insert(planData);
        if (error) throw error;
        toast.success('Plano criado!');
      }

      setIsDialogOpen(false);
      fetchPlans();
      fetchStats();
    } catch (error) {
      console.error('Error saving plan:', error);
      toast.error('Erro ao salvar plano');
    }
  };

  const togglePlanStatus = async (plan: Plan) => {
    const { error } = await supabase
      .from('plans')
      .update({ is_active: !plan.is_active })
      .eq('id', plan.id);

    if (error) {
      toast.error('Erro ao atualizar status');
      return;
    }

    toast.success(plan.is_active ? 'Plano desativado' : 'Plano ativado');
    fetchPlans();
    fetchStats();
  };

  const deletePlan = async (planId: string) => {
    if (!confirm('Tem certeza que deseja excluir este plano?')) return;

    const { error } = await supabase.from('plans').delete().eq('id', planId);

    if (error) {
      toast.error('Erro ao excluir plano');
      return;
    }

    toast.success('Plano excluído');
    fetchPlans();
    fetchStats();
  };

  if (authLoading || loading) {
    return (
      <DashboardLayout title="Gerenciar Planos" description="Carregando...">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      title="Gerenciar Planos"
      description="Configure produtos, preços e assinaturas"
    >
      <div className="space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="glass">
            <CardContent className="pt-6 text-center">
              <Package className="h-8 w-8 mx-auto mb-2 text-primary" />
              <p className="text-3xl font-display font-bold">{stats.totalPlans}</p>
              <p className="text-xs text-muted-foreground uppercase">Total de Planos</p>
            </CardContent>
          </Card>
          <Card className="glass">
            <CardContent className="pt-6 text-center">
              <TrendingUp className="h-8 w-8 mx-auto mb-2 text-whatsapp" />
              <p className="text-3xl font-display font-bold">{stats.activePlans}</p>
              <p className="text-xs text-muted-foreground uppercase">Planos Ativos</p>
            </CardContent>
          </Card>
          <Card className="glass">
            <CardContent className="pt-6 text-center">
              <Users className="h-8 w-8 mx-auto mb-2 text-telegram" />
              <p className="text-3xl font-display font-bold">{stats.totalSubscribers}</p>
              <p className="text-xs text-muted-foreground uppercase">Assinantes</p>
            </CardContent>
          </Card>
          <Card className="glass">
            <CardContent className="pt-6 text-center">
              <CreditCard className="h-8 w-8 mx-auto mb-2 text-facebook" />
              <p className="text-3xl font-display font-bold">
                R${stats.monthlyRevenue.toFixed(0)}
              </p>
              <p className="text-xs text-muted-foreground uppercase">Receita/Mês</p>
            </CardContent>
          </Card>
        </div>

        {/* Plans Section */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Planos</CardTitle>
            <Button onClick={() => openEditDialog()}>
              <Plus className="h-4 w-4 mr-2" />
              Novo Plano
            </Button>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Preço Mensal</TableHead>
                  <TableHead>Preço Anual</TableHead>
                  <TableHead>Limites</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {plans.map((plan) => (
                  <TableRow key={plan.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium">{plan.name}</p>
                        <p className="text-sm text-muted-foreground truncate max-w-[200px]">
                          {plan.description}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>
                      {plan.price_monthly === 0
                        ? 'Grátis'
                        : `R$${plan.price_monthly.toFixed(2).replace('.', ',')}`}
                    </TableCell>
                    <TableCell>
                      {plan.price_yearly
                        ? `R$${plan.price_yearly.toFixed(2).replace('.', ',')}`
                        : '-'}
                    </TableCell>
                    <TableCell>
                      <div className="text-sm text-muted-foreground">
                        {plan.max_contacts} contatos, {plan.max_campaigns_per_month} camp/mês
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={plan.is_active ? 'default' : 'secondary'}>
                        {plan.is_active ? 'Ativo' : 'Inativo'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-2 justify-end">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditDialog(plan)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => togglePlanStatus(plan)}
                        >
                          <Switch checked={plan.is_active} />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive"
                          onClick={() => deletePlan(plan.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Subscriptions Section */}
        <Card>
          <CardHeader>
            <CardTitle>Assinaturas Recentes</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Usuário</TableHead>
                  <TableHead>Plano</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Início</TableHead>
                  <TableHead>Término</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {subscriptions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                      Nenhuma assinatura encontrada
                    </TableCell>
                  </TableRow>
                ) : (
                  subscriptions.slice(0, 20).map((sub) => (
                    <TableRow key={sub.id}>
                      <TableCell>
                        <span className="font-display tracking-widest">
                          {sub.profile?.user_code || '-'}
                        </span>
                      </TableCell>
                      <TableCell>{sub.plan?.name || '-'}</TableCell>
                      <TableCell>
                        <Badge
                          variant={sub.status === 'active' ? 'default' : 'secondary'}
                        >
                          {sub.status === 'active' ? 'Ativo' : sub.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {new Date(sub.starts_at).toLocaleDateString('pt-BR')}
                      </TableCell>
                      <TableCell>
                        {sub.ends_at
                          ? new Date(sub.ends_at).toLocaleDateString('pt-BR')
                          : 'Indefinido'}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Edit/Create Plan Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingPlan ? 'Editar Plano' : 'Novo Plano'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSavePlan} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Nome do Plano</Label>
                <Input
                  id="name"
                  name="name"
                  defaultValue={editingPlan?.name}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="price_monthly">Preço Mensal (R$)</Label>
                <Input
                  id="price_monthly"
                  name="price_monthly"
                  type="number"
                  step="0.01"
                  defaultValue={editingPlan?.price_monthly || 0}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Descrição</Label>
              <Textarea
                id="description"
                name="description"
                defaultValue={editingPlan?.description || ''}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="price_yearly">Preço Anual (R$)</Label>
                <Input
                  id="price_yearly"
                  name="price_yearly"
                  type="number"
                  step="0.01"
                  defaultValue={editingPlan?.price_yearly || ''}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="max_contacts">Máx. Contatos</Label>
                <Input
                  id="max_contacts"
                  name="max_contacts"
                  type="number"
                  defaultValue={editingPlan?.max_contacts || 100}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="max_campaigns_per_month">Campanhas/Mês</Label>
                <Input
                  id="max_campaigns_per_month"
                  name="max_campaigns_per_month"
                  type="number"
                  defaultValue={editingPlan?.max_campaigns_per_month || 5}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="max_messages_per_day">Msgs/Dia</Label>
                <Input
                  id="max_messages_per_day"
                  name="max_messages_per_day"
                  type="number"
                  defaultValue={editingPlan?.max_messages_per_day || 50}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="max_lists">Máx. Listas</Label>
                <Input
                  id="max_lists"
                  name="max_lists"
                  type="number"
                  defaultValue={editingPlan?.max_lists || 3}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="features">Recursos (um por linha)</Label>
              <Textarea
                id="features"
                value={featuresText}
                onChange={(e) => setFeaturesText(e.target.value)}
                rows={5}
                placeholder="Até 100 contatos&#10;3 campanhas/mês&#10;Suporte por email"
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit">
                {editingPlan ? 'Salvar' : 'Criar Plano'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
