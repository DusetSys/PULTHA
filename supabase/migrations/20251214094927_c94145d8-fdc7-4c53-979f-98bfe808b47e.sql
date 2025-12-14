-- Create scheduled_scrapes table for automatic scraping
CREATE TABLE public.scheduled_scrapes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  target TEXT NOT NULL,
  target_type TEXT NOT NULL DEFAULT 'group',
  platform TEXT NOT NULL DEFAULT 'telegram',
  frequency TEXT NOT NULL DEFAULT 'daily',
  last_run_at TIMESTAMP WITH TIME ZONE,
  next_run_at TIMESTAMP WITH TIME ZONE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  total_scraped INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create scrape_history table for tracking scraping sessions
CREATE TABLE public.scrape_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  scheduled_scrape_id UUID REFERENCES public.scheduled_scrapes(id) ON DELETE SET NULL,
  target TEXT NOT NULL,
  target_type TEXT NOT NULL DEFAULT 'group',
  platform TEXT NOT NULL DEFAULT 'telegram',
  contacts_found INTEGER DEFAULT 0,
  contacts_new INTEGER DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  error_message TEXT,
  started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  completed_at TIMESTAMP WITH TIME ZONE
);

-- Add metadata columns to contacts table
ALTER TABLE public.contacts 
ADD COLUMN IF NOT EXISTS scraped_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
ADD COLUMN IF NOT EXISTS source_group TEXT,
ADD COLUMN IF NOT EXISTS source_group_type TEXT,
ADD COLUMN IF NOT EXISTS activity_score INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS is_verified BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMP WITH TIME ZONE;

-- Enable RLS on new tables
ALTER TABLE public.scheduled_scrapes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scrape_history ENABLE ROW LEVEL SECURITY;

-- RLS policies for scheduled_scrapes
CREATE POLICY "Users can view own scheduled scrapes"
ON public.scheduled_scrapes FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create own scheduled scrapes"
ON public.scheduled_scrapes FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own scheduled scrapes"
ON public.scheduled_scrapes FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own scheduled scrapes"
ON public.scheduled_scrapes FOR DELETE
USING (auth.uid() = user_id);

-- RLS policies for scrape_history
CREATE POLICY "Users can view own scrape history"
ON public.scrape_history FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create own scrape history"
ON public.scrape_history FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Trigger for updated_at
CREATE TRIGGER update_scheduled_scrapes_updated_at
BEFORE UPDATE ON public.scheduled_scrapes
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();