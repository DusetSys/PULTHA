-- Create function to get storage statistics (simpler version using count only)
CREATE OR REPLACE FUNCTION public.get_storage_statistics()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result jsonb;
  contacts_count bigint;
  campaign_logs_count bigint;
  scrape_history_count bigint;
  notifications_count bigint;
  proxy_health_count bigint;
  proxy_rotation_count bigint;
  scraping_analytics_count bigint;
  validations_count bigint;
  transactions_count bigint;
BEGIN
  SELECT COUNT(*) INTO contacts_count FROM contacts;
  SELECT COUNT(*) INTO campaign_logs_count FROM campaign_logs;
  SELECT COUNT(*) INTO scrape_history_count FROM scrape_history;
  SELECT COUNT(*) INTO notifications_count FROM notifications;
  SELECT COUNT(*) INTO proxy_health_count FROM proxy_health_history;
  SELECT COUNT(*) INTO proxy_rotation_count FROM proxy_rotation_logs;
  SELECT COUNT(*) INTO scraping_analytics_count FROM scraping_analytics;
  SELECT COUNT(*) INTO validations_count FROM number_validations;
  SELECT COUNT(*) INTO transactions_count FROM credit_transactions;
  
  result := jsonb_build_object(
    'contacts', jsonb_build_object('count', contacts_count, 'estimated_size_kb', contacts_count * 2),
    'campaign_logs', jsonb_build_object('count', campaign_logs_count, 'estimated_size_kb', campaign_logs_count * 1),
    'scrape_history', jsonb_build_object('count', scrape_history_count, 'estimated_size_kb', scrape_history_count * 1),
    'notifications', jsonb_build_object('count', notifications_count, 'estimated_size_kb', notifications_count * 1),
    'proxy_health_history', jsonb_build_object('count', proxy_health_count, 'estimated_size_kb', proxy_health_count * 1),
    'proxy_rotation_logs', jsonb_build_object('count', proxy_rotation_count, 'estimated_size_kb', proxy_rotation_count * 1),
    'scraping_analytics', jsonb_build_object('count', scraping_analytics_count, 'estimated_size_kb', scraping_analytics_count * 1),
    'number_validations', jsonb_build_object('count', validations_count, 'estimated_size_kb', validations_count * 1),
    'credit_transactions', jsonb_build_object('count', transactions_count, 'estimated_size_kb', transactions_count * 1)
  );
  
  RETURN result;
END;
$$;