-- Create browser_sessions table for storing virtual browser configurations
CREATE TABLE public.browser_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  browser_type TEXT NOT NULL,
  browser_name TEXT NOT NULL,
  proxy_country TEXT,
  proxy_language TEXT,
  proxy_id UUID REFERENCES public.proxy_pool(id) ON DELETE SET NULL,
  session_data JSONB DEFAULT '{}'::jsonb,
  user_agent TEXT,
  fingerprint TEXT,
  is_active BOOLEAN DEFAULT true,
  last_used_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.browser_sessions ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view own browser sessions"
  ON public.browser_sessions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own browser sessions"
  ON public.browser_sessions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own browser sessions"
  ON public.browser_sessions FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own browser sessions"
  ON public.browser_sessions FOR DELETE
  USING (auth.uid() = user_id);

-- Create index for faster queries
CREATE INDEX idx_browser_sessions_user_id ON public.browser_sessions(user_id);
CREATE INDEX idx_browser_sessions_browser_type ON public.browser_sessions(browser_type);