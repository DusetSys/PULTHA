-- Add sending limits and retry settings to campaigns
ALTER TABLE public.campaigns
ADD COLUMN IF NOT EXISTS max_sends_per_hour integer DEFAULT 60,
ADD COLUMN IF NOT EXISTS max_sends_per_day integer DEFAULT 500,
ADD COLUMN IF NOT EXISTS sends_today integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS sends_this_hour integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS last_hour_reset timestamp with time zone DEFAULT now(),
ADD COLUMN IF NOT EXISTS last_day_reset timestamp with time zone DEFAULT now(),
ADD COLUMN IF NOT EXISTS retry_failed boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS max_retries integer DEFAULT 3,
ADD COLUMN IF NOT EXISTS media_url text,
ADD COLUMN IF NOT EXISTS media_type text;

-- Create table for tracking retries
CREATE TABLE IF NOT EXISTS public.campaign_retries (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  contact_id uuid NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  retry_count integer DEFAULT 0,
  last_error text,
  next_retry_at timestamp with time zone,
  status text DEFAULT 'pending',
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- Enable RLS on campaign_retries
ALTER TABLE public.campaign_retries ENABLE ROW LEVEL SECURITY;

-- RLS policies for campaign_retries
CREATE POLICY "Users can view own campaign retries"
ON public.campaign_retries FOR SELECT
USING (EXISTS (
  SELECT 1 FROM campaigns WHERE campaigns.id = campaign_retries.campaign_id AND campaigns.user_id = auth.uid()
));

CREATE POLICY "Service role can manage retries"
ON public.campaign_retries FOR ALL
USING (true)
WITH CHECK (true);

-- Create index for faster retry lookups
CREATE INDEX IF NOT EXISTS idx_campaign_retries_status ON public.campaign_retries(status, next_retry_at);