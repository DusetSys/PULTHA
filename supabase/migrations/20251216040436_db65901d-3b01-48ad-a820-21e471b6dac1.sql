-- Add billing columns to browser_sessions
ALTER TABLE public.browser_sessions 
ADD COLUMN IF NOT EXISTS is_installed boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS installed_at timestamp with time zone,
ADD COLUMN IF NOT EXISTS last_billed_at timestamp with time zone,
ADD COLUMN IF NOT EXISTS next_billing_at timestamp with time zone,
ADD COLUMN IF NOT EXISTS total_cost numeric DEFAULT 0;

-- Create browser environment pricing config
INSERT INTO public.pricing_configs (platform, price_per_message, price_per_validation, is_active)
VALUES ('browser_environment', 0, 0.50, true)
ON CONFLICT DO NOTHING;

-- Add price_per_environment column if not exists
ALTER TABLE public.pricing_configs 
ADD COLUMN IF NOT EXISTS price_per_environment numeric DEFAULT 0.50;

-- Update browser_environment pricing
UPDATE public.pricing_configs 
SET price_per_environment = 0.50 
WHERE platform = 'browser_environment';