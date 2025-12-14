-- Table for monitored keywords
CREATE TABLE public.keyword_monitors (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  keyword TEXT NOT NULL,
  platforms TEXT[] DEFAULT ARRAY['all']::TEXT[],
  location_city TEXT,
  location_country TEXT,
  is_active BOOLEAN DEFAULT true,
  check_frequency TEXT DEFAULT 'hourly',
  last_checked_at TIMESTAMP WITH TIME ZONE,
  next_check_at TIMESTAMP WITH TIME ZONE,
  total_mentions INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Table for found mentions/alerts
CREATE TABLE public.keyword_mentions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  monitor_id UUID NOT NULL REFERENCES public.keyword_monitors(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  title TEXT,
  url TEXT NOT NULL,
  snippet TEXT,
  platform TEXT NOT NULL,
  username TEXT,
  is_read BOOLEAN DEFAULT false,
  found_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.keyword_monitors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.keyword_mentions ENABLE ROW LEVEL SECURITY;

-- RLS policies for keyword_monitors
CREATE POLICY "Users can view own monitors" ON public.keyword_monitors
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create own monitors" ON public.keyword_monitors
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own monitors" ON public.keyword_monitors
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own monitors" ON public.keyword_monitors
  FOR DELETE USING (auth.uid() = user_id);

-- RLS policies for keyword_mentions
CREATE POLICY "Users can view own mentions" ON public.keyword_mentions
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "System can insert mentions" ON public.keyword_mentions
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Users can update own mentions" ON public.keyword_mentions
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own mentions" ON public.keyword_mentions
  FOR DELETE USING (auth.uid() = user_id);

-- Trigger for updated_at
CREATE TRIGGER update_keyword_monitors_updated_at
  BEFORE UPDATE ON public.keyword_monitors
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Index for faster queries
CREATE INDEX idx_keyword_monitors_user_active ON public.keyword_monitors(user_id, is_active);
CREATE INDEX idx_keyword_mentions_monitor ON public.keyword_mentions(monitor_id, found_at DESC);
CREATE INDEX idx_keyword_mentions_user_unread ON public.keyword_mentions(user_id, is_read);