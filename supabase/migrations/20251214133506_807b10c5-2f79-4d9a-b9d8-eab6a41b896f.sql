-- Create proxy pool table
CREATE TABLE public.proxy_pool (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  proxy_type TEXT NOT NULL DEFAULT 'http',
  host TEXT NOT NULL,
  port INTEGER NOT NULL,
  username TEXT,
  password TEXT,
  is_active BOOLEAN DEFAULT true,
  is_healthy BOOLEAN DEFAULT true,
  last_health_check TIMESTAMP WITH TIME ZONE,
  latency_ms INTEGER,
  success_rate NUMERIC DEFAULT 100,
  total_requests INTEGER DEFAULT 0,
  failed_requests INTEGER DEFAULT 0,
  assigned_accounts INTEGER DEFAULT 0,
  country_code TEXT,
  provider TEXT,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.proxy_pool ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view own proxies" ON public.proxy_pool
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create own proxies" ON public.proxy_pool
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own proxies" ON public.proxy_pool
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own proxies" ON public.proxy_pool
  FOR DELETE USING (auth.uid() = user_id);

-- Create trigger for updated_at
CREATE TRIGGER update_proxy_pool_updated_at
  BEFORE UPDATE ON public.proxy_pool
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create proxy rotation log table
CREATE TABLE public.proxy_rotation_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  proxy_id UUID REFERENCES public.proxy_pool(id) ON DELETE CASCADE,
  account_id UUID REFERENCES public.social_accounts(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  old_proxy_id UUID,
  reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.proxy_rotation_logs ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view own rotation logs" ON public.proxy_rotation_logs
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "System can insert rotation logs" ON public.proxy_rotation_logs
  FOR INSERT WITH CHECK (true);