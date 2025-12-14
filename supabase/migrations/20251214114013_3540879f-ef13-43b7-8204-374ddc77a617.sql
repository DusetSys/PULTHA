-- Tabela para persistir sessões MTProto
CREATE TABLE public.telegram_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  phone_number TEXT NOT NULL,
  phone_code_hash TEXT,
  session_data JSONB,
  auth_status TEXT DEFAULT 'pending',
  expires_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, phone_number)
);

-- Enable RLS
ALTER TABLE public.telegram_sessions ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can manage own sessions"
ON public.telegram_sessions
FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Trigger para updated_at
CREATE TRIGGER update_telegram_sessions_updated_at
BEFORE UPDATE ON public.telegram_sessions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Tabela para estatísticas de scraping expandidas
CREATE TABLE public.scraping_analytics (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  platform TEXT NOT NULL,
  action_type TEXT NOT NULL,
  target_identifier TEXT,
  records_extracted INTEGER DEFAULT 0,
  success_rate NUMERIC(5,2) DEFAULT 0,
  execution_time_ms INTEGER DEFAULT 0,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.scraping_analytics ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can view own analytics"
ON public.scraping_analytics
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "System can insert analytics"
ON public.scraping_analytics
FOR INSERT
WITH CHECK (true);

-- Índices para performance
CREATE INDEX idx_scraping_analytics_user_platform ON public.scraping_analytics(user_id, platform);
CREATE INDEX idx_scraping_analytics_created_at ON public.scraping_analytics(created_at DESC);
CREATE INDEX idx_telegram_sessions_user ON public.telegram_sessions(user_id);