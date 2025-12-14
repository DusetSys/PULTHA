import { useState, useEffect } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Check, Crown, Users, Send, MessageCircle, Calendar, Zap, Church, GraduationCap, Building2 } from 'lucide-react';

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
  plan_id: string;
  status: string;
  starts_at: string;
  ends_at: string | null;
  plan?: {
    id: string;
    name: string;
    max_contacts: number | null;
    max_campaigns_per_month: number | null;
    max_messages_per_day: number | null;
  };
}

const getPlanIcon = (planName: string) => {
  if (planName.toLowerCase().includes('escola')) return <GraduationCap className="h-6 w-6" />;
  if (planName.toLowerCase().includes('rede')) return <Building2 className="h-6 w-6" />;
  if (planName.toLowerCase().includes('igreja')) return <Church className="h-6 w-6" />;
  return <Zap className="h-6 w-6" />;
};

const getPlanColor = (index: number) => {
  const colors = [
    'from-muted/50 to-muted/30',
    'from-whatsapp/20 to-whatsapp/10',
    'from-telegram/20 to-telegram/10',
    'from-primary/20 to-primary/10',
    'from-facebook/20 to-facebook/10',
    'from-accent/20 to-accent/10',
  ];
  return colors[index % colors.length];
};

export default function PlansPage() {
  const { user } = useAuth();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [currentSubscription, setCurrentSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');

  useEffect(() => {
    if (user) {
      fetchPlans();
      fetchSubscription();
    }
  }, [user]);

  const fetchPlans = async () => {
    try {
      const { data, error } = await supabase
        .from('plans')
        .select('*')
        .eq('is_active', true)
        .order('sort_order');

      if (error) throw error;

      const formattedPlans = data?.map(plan => ({
        ...plan,
        features: Array.isArray(plan.features) ? plan.features : JSON.parse(plan.features as string || '[]'),
      })) || [];

      setPlans(formattedPlans);
    } catch (error) {
      console.error('Error fetching plans:', error);
      toast.error('Erro ao carregar planos');
    }
  };

  const fetchSubscription = async () => {
    try {
      const { data, error } = await supabase
        .from('subscriptions')
        .select('id, plan_id, status, starts_at, ends_at, plan:plans(id, name, max_contacts, max_campaigns_per_month, max_messages_per_day)')
        .eq('user_id', user?.id)
        .eq('status', 'active')
        .single();

      if (error && error.code !== 'PGRST116') throw error;

      if (data) {
        setCurrentSubscription({
          ...data,
          plan: data.plan as Subscription['plan'],
        });
      }
    } catch (error) {
      console.error('Error fetching subscription:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectPlan = async (plan: Plan) => {
    if (plan.price_monthly === 0) {
      // Free plan - just activate
      try {
        const { error } = await supabase.from('subscriptions').upsert({
          user_id: user?.id,
          plan_id: plan.id,
          status: 'active',
          starts_at: new Date().toISOString(),
        }, { onConflict: 'user_id' });

        if (error) throw error;

        toast.success('Plano gratuito ativado!');
        fetchSubscription();
      } catch (error) {
        console.error('Error activating plan:', error);
        toast.error('Erro ao ativar plano');
      }
    } else {
      // Paid plan - show payment info
      toast.info('Entre em contato para ativar este plano: contato@badaro.system');
    }
  };

  if (loading) {
    return (
      <DashboardLayout title="Planos" description="Carregando...">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      title="Planos e Assinaturas"
      description="Escolha o plano ideal para sua igreja ou escola"
    >
      <div className="space-y-8">
        {/* Current Plan */}
        {currentSubscription && (
          <Card className="border-primary/30 bg-gradient-to-r from-primary/10 to-transparent">
            <CardHeader>
              <div className="flex items-center gap-3">
                <Crown className="h-6 w-6 text-primary" />
                <div>
                  <CardTitle>Seu Plano Atual</CardTitle>
                  <CardDescription>
                    {currentSubscription.plan?.name || 'Plano Ativo'}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                <div className="p-3 rounded-lg bg-muted/50">
                  <Users className="h-5 w-5 mx-auto mb-1 text-muted-foreground" />
                  <p className="text-xl font-bold">{currentSubscription.plan?.max_contacts || '∞'}</p>
                  <p className="text-xs text-muted-foreground">Contatos</p>
                </div>
                <div className="p-3 rounded-lg bg-muted/50">
                  <Send className="h-5 w-5 mx-auto mb-1 text-muted-foreground" />
                  <p className="text-xl font-bold">{currentSubscription.plan?.max_campaigns_per_month || '∞'}</p>
                  <p className="text-xs text-muted-foreground">Campanhas/mês</p>
                </div>
                <div className="p-3 rounded-lg bg-muted/50">
                  <MessageCircle className="h-5 w-5 mx-auto mb-1 text-muted-foreground" />
                  <p className="text-xl font-bold">{currentSubscription.plan?.max_messages_per_day || '∞'}</p>
                  <p className="text-xs text-muted-foreground">Msgs/dia</p>
                </div>
                <div className="p-3 rounded-lg bg-muted/50">
                  <Calendar className="h-5 w-5 mx-auto mb-1 text-muted-foreground" />
                  <p className="text-xl font-bold">
                    {currentSubscription.ends_at
                      ? new Date(currentSubscription.ends_at).toLocaleDateString('pt-BR')
                      : 'Ilimitado'}
                  </p>
                  <p className="text-xs text-muted-foreground">Válido até</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Billing Toggle */}
        <div className="flex justify-center">
          <div className="inline-flex items-center gap-2 p-1 rounded-lg bg-muted">
            <Button
              variant={billingCycle === 'monthly' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setBillingCycle('monthly')}
            >
              Mensal
            </Button>
            <Button
              variant={billingCycle === 'yearly' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setBillingCycle('yearly')}
            >
              Anual
              <Badge variant="secondary" className="ml-2 text-xs">-20%</Badge>
            </Button>
          </div>
        </div>

        {/* Plans Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {plans.map((plan, index) => {
            const isCurrentPlan = currentSubscription?.plan_id === plan.id;
            const price = billingCycle === 'yearly' && plan.price_yearly
              ? plan.price_yearly / 12
              : plan.price_monthly;

            return (
              <Card
                key={plan.id}
                className={`relative overflow-hidden transition-all duration-300 hover:scale-[1.02] ${
                  isCurrentPlan ? 'ring-2 ring-primary' : ''
                }`}
              >
                <div className={`absolute inset-0 bg-gradient-to-br ${getPlanColor(index)} opacity-50`} />
                
                <CardHeader className="relative">
                  <div className="flex items-center justify-between">
                    <div className="p-2 rounded-lg bg-background/50">
                      {getPlanIcon(plan.name)}
                    </div>
                    {isCurrentPlan && (
                      <Badge variant="default" className="bg-primary">
                        Atual
                      </Badge>
                    )}
                  </div>
                  <CardTitle className="text-xl mt-3">{plan.name}</CardTitle>
                  <CardDescription>{plan.description}</CardDescription>
                </CardHeader>

                <CardContent className="relative">
                  <div className="mb-6">
                    <span className="text-4xl font-display font-bold">
                      {price === 0 ? 'Grátis' : `R$${price.toFixed(2).replace('.', ',')}`}
                    </span>
                    {price > 0 && (
                      <span className="text-muted-foreground">/mês</span>
                    )}
                    {billingCycle === 'yearly' && plan.price_yearly && (
                      <p className="text-sm text-muted-foreground mt-1">
                        R${plan.price_yearly.toFixed(2).replace('.', ',')} cobrado anualmente
                      </p>
                    )}
                  </div>

                  <div className="space-y-3">
                    {plan.features.map((feature, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <Check className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                        <span className="text-sm">{feature}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>

                <CardFooter className="relative">
                  <Button
                    className="w-full"
                    variant={isCurrentPlan ? 'outline' : 'default'}
                    disabled={isCurrentPlan}
                    onClick={() => handleSelectPlan(plan)}
                  >
                    {isCurrentPlan ? 'Plano Atual' : price === 0 ? 'Ativar Grátis' : 'Contratar'}
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>

        {/* Contact Info */}
        <Card className="text-center">
          <CardContent className="py-8">
            <h3 className="text-xl font-display font-bold mb-2">
              Precisa de um plano personalizado?
            </h3>
            <p className="text-muted-foreground mb-4">
              Entre em contato para criarmos um plano sob medida para sua rede de igrejas ou escolas.
            </p>
            <Button variant="outline" onClick={() => window.open('mailto:contato@badaro.system')}>
              Falar com nossa equipe
            </Button>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
