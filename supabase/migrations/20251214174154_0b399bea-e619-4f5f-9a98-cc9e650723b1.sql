-- Create table for data retention settings (admin configurable)
CREATE TABLE public.data_retention_settings (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  retention_hours integer NOT NULL DEFAULT 24,
  delete_contacts boolean NOT NULL DEFAULT true,
  delete_images boolean NOT NULL DEFAULT true,
  delete_logs boolean NOT NULL DEFAULT true,
  delete_campaign_logs boolean NOT NULL DEFAULT true,
  delete_scrape_history boolean NOT NULL DEFAULT true,
  delete_notifications boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT false,
  last_cleanup_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.data_retention_settings ENABLE ROW LEVEL SECURITY;

-- Only admins can manage retention settings
CREATE POLICY "Only admins can view retention settings"
ON public.data_retention_settings
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Only admins can manage retention settings"
ON public.data_retention_settings
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

-- Insert default settings
INSERT INTO public.data_retention_settings (retention_hours, is_active)
VALUES (24, false);

-- Create function to cleanup old data
CREATE OR REPLACE FUNCTION public.cleanup_old_data()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  settings RECORD;
  cutoff_time timestamp with time zone;
BEGIN
  -- Get retention settings
  SELECT * INTO settings FROM data_retention_settings LIMIT 1;
  
  IF settings IS NULL OR NOT settings.is_active THEN
    RETURN;
  END IF;
  
  cutoff_time := now() - (settings.retention_hours || ' hours')::interval;
  
  -- Delete old contacts (except keeping user accounts)
  IF settings.delete_contacts THEN
    DELETE FROM contacts WHERE created_at < cutoff_time;
  END IF;
  
  -- Delete old campaign logs
  IF settings.delete_campaign_logs THEN
    DELETE FROM campaign_logs WHERE sent_at < cutoff_time;
  END IF;
  
  -- Delete old scrape history
  IF settings.delete_scrape_history THEN
    DELETE FROM scrape_history WHERE started_at < cutoff_time;
  END IF;
  
  -- Delete old notifications
  IF settings.delete_notifications THEN
    DELETE FROM notifications WHERE created_at < cutoff_time;
  END IF;
  
  -- Delete old logs (proxy health, rotation logs, etc)
  IF settings.delete_logs THEN
    DELETE FROM proxy_health_history WHERE checked_at < cutoff_time;
    DELETE FROM proxy_rotation_logs WHERE created_at < cutoff_time;
    DELETE FROM scraping_analytics WHERE created_at < cutoff_time;
    DELETE FROM number_validations WHERE created_at < cutoff_time;
    DELETE FROM credit_transactions WHERE created_at < cutoff_time;
  END IF;
  
  -- Update last cleanup time
  UPDATE data_retention_settings SET last_cleanup_at = now(), updated_at = now();
END;
$$;