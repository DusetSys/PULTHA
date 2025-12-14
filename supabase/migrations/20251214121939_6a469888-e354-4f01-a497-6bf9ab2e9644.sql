-- Tabela para contas de redes sociais (múltiplas contas Business)
CREATE TABLE public.social_accounts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('whatsapp', 'telegram', 'facebook', 'instagram', 'tiktok', 'youtube', 'twitter')),
  account_name TEXT NOT NULL,
  account_id TEXT,
  access_token TEXT,
  phone_number_id TEXT,
  bot_token TEXT,
  is_active BOOLEAN DEFAULT true,
  is_verified BOOLEAN DEFAULT false,
  daily_limit INTEGER DEFAULT 500,
  hourly_limit INTEGER DEFAULT 60,
  sends_today INTEGER DEFAULT 0,
  sends_this_hour INTEGER DEFAULT 0,
  last_hour_reset TIMESTAMP WITH TIME ZONE,
  last_day_reset TIMESTAMP WITH TIME ZONE,
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabela para validação de números
CREATE TABLE public.number_validations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  phone TEXT NOT NULL,
  platform TEXT NOT NULL DEFAULT 'whatsapp',
  is_valid BOOLEAN,
  validation_date TIMESTAMP WITH TIME ZONE DEFAULT now(),
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabela para configurações de randomização de contas
CREATE TABLE public.campaign_account_rules (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES public.social_accounts(id) ON DELETE CASCADE,
  weight INTEGER DEFAULT 1,
  max_messages INTEGER,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabela para configurações de preços (admin)
CREATE TABLE public.pricing_configs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  platform TEXT NOT NULL,
  price_per_message DECIMAL(10, 4) NOT NULL DEFAULT 0.01,
  price_per_validation DECIMAL(10, 4) NOT NULL DEFAULT 0.005,
  is_active BOOLEAN DEFAULT true,
  updated_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabela para saldo e transações do usuário
CREATE TABLE public.user_credits (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE,
  balance DECIMAL(10, 2) NOT NULL DEFAULT 0,
  total_spent DECIMAL(10, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabela para histórico de transações
CREATE TABLE public.credit_transactions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  amount DECIMAL(10, 2) NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('credit', 'debit')),
  description TEXT,
  reference_type TEXT,
  reference_id UUID,
  balance_after DECIMAL(10, 2) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.social_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.number_validations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_account_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pricing_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_credits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_transactions ENABLE ROW LEVEL SECURITY;

-- Policies for social_accounts
CREATE POLICY "Users can view their own accounts" ON public.social_accounts
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create their own accounts" ON public.social_accounts
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own accounts" ON public.social_accounts
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete their own accounts" ON public.social_accounts
  FOR DELETE USING (auth.uid() = user_id);

-- Policies for number_validations
CREATE POLICY "Users can view their own validations" ON public.number_validations
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create validations" ON public.number_validations
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Policies for campaign_account_rules
CREATE POLICY "Users can manage campaign rules" ON public.campaign_account_rules
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.campaigns c WHERE c.id = campaign_id AND c.user_id = auth.uid())
  );

-- Policies for pricing_configs (admin only for write, public for read)
CREATE POLICY "Anyone can view pricing" ON public.pricing_configs
  FOR SELECT USING (true);
CREATE POLICY "Only admins can modify pricing" ON public.pricing_configs
  FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- Policies for user_credits
CREATE POLICY "Users can view their own credits" ON public.user_credits
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create their own credits" ON public.user_credits
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own credits" ON public.user_credits
  FOR UPDATE USING (auth.uid() = user_id);

-- Policies for credit_transactions
CREATE POLICY "Users can view their own transactions" ON public.credit_transactions
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create transactions" ON public.credit_transactions
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Triggers for updated_at
CREATE TRIGGER update_social_accounts_updated_at
  BEFORE UPDATE ON public.social_accounts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_pricing_configs_updated_at
  BEFORE UPDATE ON public.pricing_configs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_user_credits_updated_at
  BEFORE UPDATE ON public.user_credits
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default pricing
INSERT INTO public.pricing_configs (platform, price_per_message, price_per_validation) VALUES
  ('whatsapp', 0.02, 0.01),
  ('telegram', 0.01, 0.005),
  ('facebook', 0.025, 0.01),
  ('instagram', 0.025, 0.01),
  ('tiktok', 0.03, 0.015),
  ('youtube', 0.02, 0.01),
  ('twitter', 0.02, 0.01);