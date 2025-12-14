-- Tabela de planos/produtos
CREATE TABLE public.plans (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  price_monthly DECIMAL(10,2) NOT NULL DEFAULT 0,
  price_yearly DECIMAL(10,2),
  max_contacts INTEGER DEFAULT 500,
  max_campaigns_per_month INTEGER DEFAULT 10,
  max_messages_per_day INTEGER DEFAULT 100,
  max_lists INTEGER DEFAULT 5,
  features JSONB DEFAULT '[]'::jsonb,
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Assinaturas dos usuários
CREATE TABLE public.subscriptions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  plan_id UUID REFERENCES public.plans(id),
  status TEXT DEFAULT 'active',
  starts_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  ends_at TIMESTAMP WITH TIME ZONE,
  payment_method TEXT,
  payment_reference TEXT,
  auto_renew BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Histórico de pagamentos
CREATE TABLE public.payments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  subscription_id UUID REFERENCES public.subscriptions(id),
  amount DECIMAL(10,2) NOT NULL,
  currency TEXT DEFAULT 'BRL',
  status TEXT DEFAULT 'pending',
  payment_method TEXT,
  payment_reference TEXT,
  paid_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Uso mensal do usuário
CREATE TABLE public.usage_tracking (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  month_year TEXT NOT NULL,
  contacts_count INTEGER DEFAULT 0,
  campaigns_count INTEGER DEFAULT 0,
  messages_sent INTEGER DEFAULT 0,
  lists_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(user_id, month_year)
);

-- RLS para plans (público pode ver planos ativos)
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active plans" ON public.plans
  FOR SELECT USING (is_active = true);

CREATE POLICY "Admins can manage plans" ON public.plans
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

-- RLS para subscriptions
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own subscriptions" ON public.subscriptions
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all subscriptions" ON public.subscriptions
  FOR SELECT USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can manage subscriptions" ON public.subscriptions
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

-- RLS para payments
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own payments" ON public.payments
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all payments" ON public.payments
  FOR SELECT USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can manage payments" ON public.payments
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

-- RLS para usage_tracking
ALTER TABLE public.usage_tracking ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own usage" ON public.usage_tracking
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "System can manage usage" ON public.usage_tracking
  FOR ALL USING (true);

-- Trigger para atualizar updated_at
CREATE TRIGGER update_plans_updated_at
  BEFORE UPDATE ON public.plans
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_subscriptions_updated_at
  BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_usage_tracking_updated_at
  BEFORE UPDATE ON public.usage_tracking
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Inserir planos padrão
INSERT INTO public.plans (name, description, price_monthly, price_yearly, max_contacts, max_campaigns_per_month, max_messages_per_day, max_lists, features, sort_order) VALUES
('Gratuito', 'Ideal para testar o sistema', 0, 0, 100, 3, 50, 2, '["Até 100 contatos", "3 campanhas/mês", "50 mensagens/dia", "Suporte por email"]'::jsonb, 1),
('Igreja Pequena', 'Para congregações de até 500 membros', 49.90, 479.00, 500, 10, 200, 5, '["Até 500 contatos", "10 campanhas/mês", "200 mensagens/dia", "5 listas", "Templates ilimitados", "Suporte prioritário"]'::jsonb, 2),
('Igreja Média', 'Para congregações de até 2000 membros', 99.90, 959.00, 2000, 30, 500, 15, '["Até 2000 contatos", "30 campanhas/mês", "500 mensagens/dia", "15 listas", "Templates ilimitados", "Relatórios avançados", "Suporte prioritário"]'::jsonb, 3),
('Igreja Grande', 'Para congregações de até 5000 membros', 199.90, 1919.00, 5000, 100, 1500, 50, '["Até 5000 contatos", "100 campanhas/mês", "1500 mensagens/dia", "50 listas", "Templates ilimitados", "Relatórios avançados", "API access", "Suporte dedicado"]'::jsonb, 4),
('Escola', 'Plano especial para escolas', 149.90, 1439.00, 3000, 50, 1000, 30, '["Até 3000 contatos", "50 campanhas/mês", "1000 mensagens/dia", "30 listas", "Segmentação por turma", "Comunicados automáticos", "Suporte dedicado"]'::jsonb, 5),
('Rede', 'Para redes de igrejas e escolas', 499.90, 4799.00, 20000, 500, 5000, 200, '["Até 20000 contatos", "500 campanhas/mês", "5000 mensagens/dia", "200 listas", "Multi-unidades", "Dashboard consolidado", "API completa", "Gerente de conta"]'::jsonb, 6);