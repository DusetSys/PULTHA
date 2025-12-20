import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Zap,
  Check,
  Crown,
  Star,
  Rocket,
  MessageCircle,
  Users,
  Calendar,
  Send,
} from "lucide-react";

interface Plan {
  id: string;
  name: string;
  description: string | null;
  price_monthly: number;
  price_yearly: number | null;
  max_contacts: number | null;
  max_lists: number | null;
  max_messages_per_day: number | null;
  max_campaigns_per_month: number | null;
  features: any;
  is_active: boolean;
}

interface Subscription {
  id: string;
  plan_id: string | null;
  status: string | null;
  starts_at: string | null;
  ends_at: string | null;
}

export default function PlansPage() {
  const { user } = useAuth();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");

  useEffect(() => {
    fetchPlans();
    if (user?.id) {
      fetchSubscription();
    }
  }, [user?.id]);

  const fetchPlans = async () => {
    const { data } = await supabase
      .from("plans")
      .select("*")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });

    if (data) {
      setPlans(data);
    }
    setLoading(false);
  };

  const fetchSubscription = async () => {
    const { data } = await supabase
      .from("subscriptions")
      .select("*")
      .eq("user_id", user?.id)
      .eq("status", "active")
      .single();

    if (data) {
      setSubscription(data);
    }
  };

  const getPlanIcon = (index: number) => {
    const icons = [Star, Crown, Rocket];
    return icons[index] || Star;
  };

  const getPlanGradient = (index: number) => {
    const gradients = [
      "from-slate-500 to-slate-600",
      "from-primary to-primary/80",
      "from-amber-500 to-orange-500",
    ];
    return gradients[index] || gradients[0];
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(price);
  };

  const getFeatures = (plan: Plan) => {
    const features = [];
    
    if (plan.max_contacts) {
      features.push({ icon: Users, text: `${plan.max_contacts.toLocaleString()} contatos` });
    }
    if (plan.max_lists) {
      features.push({ icon: Calendar, text: `${plan.max_lists} listas` });
    }
    if (plan.max_messages_per_day) {
      features.push({ icon: MessageCircle, text: `${plan.max_messages_per_day} msgs/dia` });
    }
    if (plan.max_campaigns_per_month) {
      features.push({ icon: Send, text: `${plan.max_campaigns_per_month} campanhas/mês` });
    }

    // Add custom features from JSON
    if (plan.features && Array.isArray(plan.features)) {
      plan.features.forEach((f: string) => {
        features.push({ icon: Check, text: f });
      });
    }

    return features;
  };

  return (
    <DashboardLayout title="Planos" description="Upgrade e recursos premium">
      <div className="space-y-6">
        {/* Billing Toggle */}
        <div className="flex justify-center">
          <div className="inline-flex items-center gap-2 p-1 rounded-lg bg-muted">
            <Button
              variant={billingCycle === "monthly" ? "default" : "ghost"}
              size="sm"
              onClick={() => setBillingCycle("monthly")}
            >
              Mensal
            </Button>
            <Button
              variant={billingCycle === "yearly" ? "default" : "ghost"}
              size="sm"
              onClick={() => setBillingCycle("yearly")}
            >
              Anual
              <Badge variant="secondary" className="ml-2 text-xs">
                -20%
              </Badge>
            </Button>
          </div>
        </div>

        {/* Plans Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {loading ? (
            <div className="col-span-full text-center py-12">Carregando planos...</div>
          ) : plans.length === 0 ? (
            <div className="col-span-full text-center py-12 text-muted-foreground">
              Nenhum plano disponível no momento
            </div>
          ) : (
            plans.map((plan, index) => {
              const Icon = getPlanIcon(index);
              const isCurrentPlan = subscription?.plan_id === plan.id;
              const price = billingCycle === "yearly" && plan.price_yearly 
                ? plan.price_yearly / 12 
                : plan.price_monthly;
              const features = getFeatures(plan);

              return (
                <Card
                  key={plan.id}
                  className={`relative overflow-hidden ${
                    index === 1 ? "border-primary shadow-lg scale-105" : "border-muted"
                  }`}
                >
                  {index === 1 && (
                    <div className="absolute top-0 left-0 right-0 bg-primary text-primary-foreground text-xs text-center py-1">
                      Mais Popular
                    </div>
                  )}
                  
                  <CardHeader className={index === 1 ? "pt-8" : ""}>
                    <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${getPlanGradient(index)} flex items-center justify-center mb-4`}>
                      <Icon className="w-6 h-6 text-white" />
                    </div>
                    <CardTitle className="text-xl">{plan.name}</CardTitle>
                    <CardDescription>{plan.description}</CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-6">
                    <div>
                      <span className="text-4xl font-bold">{formatPrice(price)}</span>
                      <span className="text-muted-foreground">/mês</span>
                      {billingCycle === "yearly" && plan.price_yearly && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Cobrado {formatPrice(plan.price_yearly)} anualmente
                        </p>
                      )}
                    </div>

                    <ul className="space-y-3">
                      {features.map((feature, i) => (
                        <li key={i} className="flex items-center gap-2 text-sm">
                          <feature.icon className="w-4 h-4 text-primary" />
                          {feature.text}
                        </li>
                      ))}
                    </ul>

                    <Button
                      className="w-full"
                      variant={isCurrentPlan ? "outline" : index === 1 ? "default" : "outline"}
                      disabled={isCurrentPlan}
                    >
                      {isCurrentPlan ? (
                        "Plano Atual"
                      ) : (
                        <>
                          <Zap className="w-4 h-4 mr-2" />
                          Assinar
                        </>
                      )}
                    </Button>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>

        {/* Current Subscription Info */}
        {subscription && (
          <Card className="border-primary/30 bg-primary/5">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Crown className="w-5 h-5 text-primary" />
                Sua Assinatura
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Status</p>
                  <Badge variant="default" className="mt-1">
                    {subscription.status === "active" ? "Ativa" : subscription.status}
                  </Badge>
                </div>
                {subscription.ends_at && (
                  <div className="text-right">
                    <p className="text-sm text-muted-foreground">Válida até</p>
                    <p className="font-medium">
                      {new Date(subscription.ends_at).toLocaleDateString("pt-BR")}
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
