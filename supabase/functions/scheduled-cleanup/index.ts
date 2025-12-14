import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log("Starting scheduled data cleanup...");
    
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get retention settings
    const { data: settings, error: settingsError } = await supabase
      .from('data_retention_settings')
      .select('*')
      .limit(1)
      .maybeSingle();

    if (settingsError) {
      console.error("Error fetching settings:", settingsError);
      throw settingsError;
    }

    if (!settings || !settings.is_active) {
      console.log("Data retention is not active, skipping cleanup");
      return new Response(
        JSON.stringify({ success: true, message: "Cleanup not active", deleted: 0 }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const cutoffTime = new Date();
    cutoffTime.setHours(cutoffTime.getHours() - settings.retention_hours);
    const cutoffISO = cutoffTime.toISOString();
    
    console.log(`Cleanup cutoff time: ${cutoffISO} (${settings.retention_hours} hours ago)`);
    
    let totalDeleted = 0;

    // Delete old contacts
    if (settings.delete_contacts) {
      const { data, error } = await supabase
        .from('contacts')
        .delete()
        .lt('created_at', cutoffISO)
        .select('id');
      
      if (!error && data) {
        console.log(`Deleted ${data.length} old contacts`);
        totalDeleted += data.length;
      }
    }

    // Delete old campaign logs
    if (settings.delete_campaign_logs) {
      const { data, error } = await supabase
        .from('campaign_logs')
        .delete()
        .lt('sent_at', cutoffISO)
        .select('id');
      
      if (!error && data) {
        console.log(`Deleted ${data.length} old campaign logs`);
        totalDeleted += data.length;
      }
    }

    // Delete old scrape history
    if (settings.delete_scrape_history) {
      const { data, error } = await supabase
        .from('scrape_history')
        .delete()
        .lt('started_at', cutoffISO)
        .select('id');
      
      if (!error && data) {
        console.log(`Deleted ${data.length} old scrape history`);
        totalDeleted += data.length;
      }
    }

    // Delete old notifications
    if (settings.delete_notifications) {
      const { data, error } = await supabase
        .from('notifications')
        .delete()
        .lt('created_at', cutoffISO)
        .select('id');
      
      if (!error && data) {
        console.log(`Deleted ${data.length} old notifications`);
        totalDeleted += data.length;
      }
    }

    // Delete old logs
    if (settings.delete_logs) {
      // Proxy health history
      const { data: phData } = await supabase
        .from('proxy_health_history')
        .delete()
        .lt('checked_at', cutoffISO)
        .select('id');
      if (phData) totalDeleted += phData.length;

      // Proxy rotation logs
      const { data: prData } = await supabase
        .from('proxy_rotation_logs')
        .delete()
        .lt('created_at', cutoffISO)
        .select('id');
      if (prData) totalDeleted += prData.length;

      // Scraping analytics
      const { data: saData } = await supabase
        .from('scraping_analytics')
        .delete()
        .lt('created_at', cutoffISO)
        .select('id');
      if (saData) totalDeleted += saData.length;

      // Number validations
      const { data: nvData } = await supabase
        .from('number_validations')
        .delete()
        .lt('created_at', cutoffISO)
        .select('id');
      if (nvData) totalDeleted += nvData.length;

      // Credit transactions
      const { data: ctData } = await supabase
        .from('credit_transactions')
        .delete()
        .lt('created_at', cutoffISO)
        .select('id');
      if (ctData) totalDeleted += ctData.length;

      console.log(`Deleted logs from various tables`);
    }

    // Update last cleanup time
    await supabase
      .from('data_retention_settings')
      .update({ 
        last_cleanup_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('id', settings.id);

    console.log(`Cleanup complete. Total deleted: ${totalDeleted}`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: "Cleanup completed", 
        deleted: totalDeleted,
        cutoff_time: cutoffISO
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (err) {
    const error = err as Error;
    console.error("Error in scheduled cleanup:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
