-- Tabela para histórico de monitoramento de proxies
CREATE TABLE public.proxy_health_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  proxy_id UUID NOT NULL REFERENCES public.proxy_pool(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  is_healthy BOOLEAN NOT NULL DEFAULT true,
  latency_ms INTEGER,
  success_rate NUMERIC,
  checked_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabela para configurações de alertas de proxy
CREATE TABLE public.proxy_alert_configs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  enabled BOOLEAN DEFAULT true,
  alert_on_offline BOOLEAN DEFAULT true,
  alert_on_high_latency BOOLEAN DEFAULT true,
  latency_threshold_ms INTEGER DEFAULT 2000,
  email_alerts BOOLEAN DEFAULT true,
  notification_alerts BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id)
);

-- Tabela para configuração de rotação automática
CREATE TABLE public.proxy_rotation_configs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  enabled BOOLEAN DEFAULT false,
  interval_minutes INTEGER DEFAULT 30,
  last_rotation_at TIMESTAMP WITH TIME ZONE,
  next_rotation_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id)
);

-- Enable RLS
ALTER TABLE public.proxy_health_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proxy_alert_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proxy_rotation_configs ENABLE ROW LEVEL SECURITY;

-- RLS policies for proxy_health_history
CREATE POLICY "Users can view own proxy history" ON public.proxy_health_history
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "System can insert proxy history" ON public.proxy_health_history
  FOR INSERT WITH CHECK (true);

-- RLS policies for proxy_alert_configs
CREATE POLICY "Users can manage own alert configs" ON public.proxy_alert_configs
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- RLS policies for proxy_rotation_configs
CREATE POLICY "Users can manage own rotation configs" ON public.proxy_rotation_configs
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Trigger for updated_at
CREATE TRIGGER update_proxy_alert_configs_updated_at
  BEFORE UPDATE ON public.proxy_alert_configs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_proxy_rotation_configs_updated_at
  BEFORE UPDATE ON public.proxy_rotation_configs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Index para performance
CREATE INDEX idx_proxy_health_history_proxy_id ON public.proxy_health_history(proxy_id);
CREATE INDEX idx_proxy_health_history_checked_at ON public.proxy_health_history(checked_at DESC);

-- Enable realtime for proxy_health_history
ALTER PUBLICATION supabase_realtime ADD TABLE public.proxy_health_history;