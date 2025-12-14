-- Create table for WhatsApp usage history
CREATE TABLE public.whatsapp_usage_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES public.social_accounts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  hour INTEGER NULL, -- 0-23 for hourly tracking, NULL for daily summary
  sends_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(session_id, date, hour)
);

-- Enable RLS
ALTER TABLE public.whatsapp_usage_history ENABLE ROW LEVEL SECURITY;

-- Users can view their own usage history
CREATE POLICY "Users can view own usage history"
ON public.whatsapp_usage_history
FOR SELECT
USING (auth.uid() = user_id);

-- System can insert/update usage history
CREATE POLICY "System can manage usage history"
ON public.whatsapp_usage_history
FOR ALL
USING (true)
WITH CHECK (true);

-- Create index for faster queries
CREATE INDEX idx_whatsapp_usage_session_date ON public.whatsapp_usage_history(session_id, date);
CREATE INDEX idx_whatsapp_usage_user_date ON public.whatsapp_usage_history(user_id, date);

-- Add trigger for updated_at
CREATE TRIGGER update_whatsapp_usage_history_updated_at
BEFORE UPDATE ON public.whatsapp_usage_history
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();