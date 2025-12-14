-- Update cleanup function to also exclude admin users
CREATE OR REPLACE FUNCTION public.cleanup_old_data()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  
  -- Delete old contacts (except from 'funcional' and 'admin' users)
  IF settings.delete_contacts THEN
    DELETE FROM contacts 
    WHERE created_at < cutoff_time
    AND user_id NOT IN (
      SELECT user_id FROM user_roles WHERE role IN ('funcional', 'admin')
    );
  END IF;
  
  -- Delete old campaign logs (except from 'funcional' and 'admin' users)
  IF settings.delete_campaign_logs THEN
    DELETE FROM campaign_logs 
    WHERE sent_at < cutoff_time
    AND campaign_id IN (
      SELECT id FROM campaigns 
      WHERE user_id NOT IN (
        SELECT user_id FROM user_roles WHERE role IN ('funcional', 'admin')
      )
    );
  END IF;
  
  -- Delete old scrape history (except from 'funcional' and 'admin' users)
  IF settings.delete_scrape_history THEN
    DELETE FROM scrape_history 
    WHERE started_at < cutoff_time
    AND user_id NOT IN (
      SELECT user_id FROM user_roles WHERE role IN ('funcional', 'admin')
    );
  END IF;
  
  -- Delete old notifications (except from 'funcional' and 'admin' users)
  IF settings.delete_notifications THEN
    DELETE FROM notifications 
    WHERE created_at < cutoff_time
    AND user_id NOT IN (
      SELECT user_id FROM user_roles WHERE role IN ('funcional', 'admin')
    );
  END IF;
  
  -- Delete old logs (except from 'funcional' and 'admin' users)
  IF settings.delete_logs THEN
    DELETE FROM proxy_health_history 
    WHERE checked_at < cutoff_time
    AND user_id NOT IN (
      SELECT user_id FROM user_roles WHERE role IN ('funcional', 'admin')
    );
    
    DELETE FROM proxy_rotation_logs 
    WHERE created_at < cutoff_time
    AND user_id NOT IN (
      SELECT user_id FROM user_roles WHERE role IN ('funcional', 'admin')
    );
    
    DELETE FROM scraping_analytics 
    WHERE created_at < cutoff_time
    AND user_id NOT IN (
      SELECT user_id FROM user_roles WHERE role IN ('funcional', 'admin')
    );
    
    DELETE FROM number_validations 
    WHERE created_at < cutoff_time
    AND user_id NOT IN (
      SELECT user_id FROM user_roles WHERE role IN ('funcional', 'admin')
    );
    
    DELETE FROM credit_transactions 
    WHERE created_at < cutoff_time
    AND user_id NOT IN (
      SELECT user_id FROM user_roles WHERE role IN ('funcional', 'admin')
    );
  END IF;
  
  -- Update last cleanup time
  UPDATE data_retention_settings SET last_cleanup_at = now(), updated_at = now();
END;
$function$;

-- Create function to get storage stats per user
CREATE OR REPLACE FUNCTION public.get_user_storage_stats(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  result jsonb;
  contacts_count bigint;
  campaign_logs_count bigint;
  scrape_history_count bigint;
  notifications_count bigint;
  campaigns_count bigint;
  lists_count bigint;
BEGIN
  SELECT COUNT(*) INTO contacts_count FROM contacts WHERE user_id = p_user_id;
  SELECT COUNT(*) INTO campaign_logs_count FROM campaign_logs WHERE campaign_id IN (SELECT id FROM campaigns WHERE user_id = p_user_id);
  SELECT COUNT(*) INTO scrape_history_count FROM scrape_history WHERE user_id = p_user_id;
  SELECT COUNT(*) INTO notifications_count FROM notifications WHERE user_id = p_user_id;
  SELECT COUNT(*) INTO campaigns_count FROM campaigns WHERE user_id = p_user_id;
  SELECT COUNT(*) INTO lists_count FROM contact_lists WHERE user_id = p_user_id;
  
  result := jsonb_build_object(
    'contacts', jsonb_build_object('count', contacts_count, 'estimated_size_kb', contacts_count * 2),
    'campaign_logs', jsonb_build_object('count', campaign_logs_count, 'estimated_size_kb', campaign_logs_count * 1),
    'scrape_history', jsonb_build_object('count', scrape_history_count, 'estimated_size_kb', scrape_history_count * 1),
    'notifications', jsonb_build_object('count', notifications_count, 'estimated_size_kb', notifications_count * 1),
    'campaigns', jsonb_build_object('count', campaigns_count, 'estimated_size_kb', campaigns_count * 2),
    'contact_lists', jsonb_build_object('count', lists_count, 'estimated_size_kb', lists_count * 1)
  );
  
  RETURN result;
END;
$function$;