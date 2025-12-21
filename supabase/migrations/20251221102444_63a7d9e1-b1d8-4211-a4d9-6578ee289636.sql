-- Add account_id column to campaign_logs to track which account sent each message
ALTER TABLE public.campaign_logs 
ADD COLUMN IF NOT EXISTS account_id uuid REFERENCES public.social_accounts(id),
ADD COLUMN IF NOT EXISTS account_name text;

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_campaign_logs_account_id ON public.campaign_logs(account_id);
CREATE INDEX IF NOT EXISTS idx_campaign_logs_campaign_status ON public.campaign_logs(campaign_id, status);