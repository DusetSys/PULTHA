-- Adicionar novo role 'funcional' ao enum app_role
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'funcional';

-- Atualizar a função de limpeza para excluir dados de usuários funcionais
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
  
  -- Delete old contacts (except from 'funcional' users)
  IF settings.delete_contacts THEN
    DELETE FROM contacts 
    WHERE created_at < cutoff_time
    AND user_id NOT IN (
      SELECT user_id FROM user_roles WHERE role = 'funcional'
    );
  END IF;
  
  -- Delete old campaign logs (except from 'funcional' users)
  IF settings.delete_campaign_logs THEN
    DELETE FROM campaign_logs 
    WHERE sent_at < cutoff_time
    AND campaign_id IN (
      SELECT id FROM campaigns 
      WHERE user_id NOT IN (
        SELECT user_id FROM user_roles WHERE role = 'funcional'
      )
    );
  END IF;
  
  -- Delete old scrape history (except from 'funcional' users)
  IF settings.delete_scrape_history THEN
    DELETE FROM scrape_history 
    WHERE started_at < cutoff_time
    AND user_id NOT IN (
      SELECT user_id FROM user_roles WHERE role = 'funcional'
    );
  END IF;
  
  -- Delete old notifications (except from 'funcional' users)
  IF settings.delete_notifications THEN
    DELETE FROM notifications 
    WHERE created_at < cutoff_time
    AND user_id NOT IN (
      SELECT user_id FROM user_roles WHERE role = 'funcional'
    );
  END IF;
  
  -- Delete old logs (except from 'funcional' users)
  IF settings.delete_logs THEN
    DELETE FROM proxy_health_history 
    WHERE checked_at < cutoff_time
    AND user_id NOT IN (
      SELECT user_id FROM user_roles WHERE role = 'funcional'
    );
    
    DELETE FROM proxy_rotation_logs 
    WHERE created_at < cutoff_time
    AND user_id NOT IN (
      SELECT user_id FROM user_roles WHERE role = 'funcional'
    );
    
    DELETE FROM scraping_analytics 
    WHERE created_at < cutoff_time
    AND user_id NOT IN (
      SELECT user_id FROM user_roles WHERE role = 'funcional'
    );
    
    DELETE FROM number_validations 
    WHERE created_at < cutoff_time
    AND user_id NOT IN (
      SELECT user_id FROM user_roles WHERE role = 'funcional'
    );
    
    DELETE FROM credit_transactions 
    WHERE created_at < cutoff_time
    AND user_id NOT IN (
      SELECT user_id FROM user_roles WHERE role = 'funcional'
    );
  END IF;
  
  -- Update last cleanup time
  UPDATE data_retention_settings SET last_cleanup_at = now(), updated_at = now();
END;
$$;