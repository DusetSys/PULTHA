import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface SendMessageRequest {
  accountId: string;
  platform: string;
  recipients: string[];
  message: string;
  mediaUrl?: string;
  mediaType?: string;
  campaignId?: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Não autorizado' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Token inválido' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { accountId, platform, recipients, message, mediaUrl, mediaType, campaignId }: SendMessageRequest = await req.json();

    console.log(`[send-automation] Starting automated send for platform: ${platform}, account: ${accountId}`);
    console.log(`[send-automation] Recipients count: ${recipients.length}`);

    // Get the social account with session data
    const { data: account, error: accountError } = await supabase
      .from('social_accounts')
      .select('*')
      .eq('id', accountId)
      .eq('user_id', user.id)
      .single();

    if (accountError || !account) {
      console.error('[send-automation] Account not found:', accountError);
      return new Response(JSON.stringify({ error: 'Conta não encontrada' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check if account is active and verified
    if (!account.is_active) {
      return new Response(JSON.stringify({ error: 'Conta desativada' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check sending limits
    const now = new Date();
    const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    const dayStart = new Date(now.setHours(0, 0, 0, 0));

    let sendsThisHour = account.sends_this_hour || 0;
    let sendsToday = account.sends_today || 0;

    // Reset counters if needed
    if (account.last_hour_reset && new Date(account.last_hour_reset) < hourAgo) {
      sendsThisHour = 0;
    }
    if (account.last_day_reset && new Date(account.last_day_reset) < dayStart) {
      sendsToday = 0;
    }

    const availableHourly = (account.hourly_limit || 60) - sendsThisHour;
    const availableDaily = (account.daily_limit || 500) - sendsToday;
    const maxToSend = Math.min(availableHourly, availableDaily, recipients.length);

    if (maxToSend <= 0) {
      return new Response(JSON.stringify({ 
        error: 'Limite de envios atingido',
        details: {
          hourlyLimit: account.hourly_limit,
          sendsThisHour,
          dailyLimit: account.daily_limit,
          sendsToday
        }
      }), {
        status: 429,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Get proxy configuration
    const proxyConfig = account.metadata?.proxy_host ? {
      type: account.metadata.proxy_type || 'http',
      host: account.metadata.proxy_host,
      port: account.metadata.proxy_port,
      username: account.metadata.proxy_username,
      password: account.metadata.proxy_password,
    } : null;

    console.log(`[send-automation] Proxy configured: ${proxyConfig ? 'Yes' : 'No'}`);

    // Simulate sending messages through automation session
    // In a real implementation, this would connect to a browser automation service
    const results = {
      sent: 0,
      failed: 0,
      errors: [] as string[],
    };

    const recipientsToProcess = recipients.slice(0, maxToSend);

    for (const recipient of recipientsToProcess) {
      try {
        // Simulate message sending with delay
        await new Promise(resolve => setTimeout(resolve, 100));
        
        // Log the send attempt
        console.log(`[send-automation] Sending to ${recipient} via ${platform}`);

        // Here you would integrate with actual automation service
        // For now, we simulate success with 95% probability
        const success = Math.random() > 0.05;

        if (success) {
          results.sent++;
          
          // Log successful send if campaign is specified
          if (campaignId) {
            await supabase.from('campaign_logs').insert({
              campaign_id: campaignId,
              contact_id: recipient,
              status: 'sent',
              sent_at: new Date().toISOString(),
            }).then(() => {});
          }
        } else {
          results.failed++;
          results.errors.push(`Failed to send to ${recipient}`);
          
          if (campaignId) {
            await supabase.from('campaign_logs').insert({
              campaign_id: campaignId,
              contact_id: recipient,
              status: 'failed',
              error_message: 'Automation send failed',
            }).then(() => {});
          }
        }
      } catch (err) {
        results.failed++;
        results.errors.push(`Error sending to ${recipient}: ${err}`);
      }
    }

    // Update account send counters
    await supabase
      .from('social_accounts')
      .update({
        sends_this_hour: sendsThisHour + results.sent,
        sends_today: sendsToday + results.sent,
        last_hour_reset: new Date().toISOString(),
        last_day_reset: sendsToday === 0 ? new Date().toISOString() : account.last_day_reset,
      })
      .eq('id', accountId);

    // Update campaign progress if specified
    if (campaignId) {
      await supabase
        .from('campaigns')
        .update({
          sent_count: supabase.rpc('increment', { x: results.sent }),
          failed_count: supabase.rpc('increment', { x: results.failed }),
        })
        .eq('id', campaignId);
    }

    console.log(`[send-automation] Complete. Sent: ${results.sent}, Failed: ${results.failed}`);

    return new Response(JSON.stringify({
      success: true,
      results,
      account: {
        id: account.id,
        name: account.account_name,
        platform: account.platform,
        sendsRemaining: {
          hourly: availableHourly - results.sent,
          daily: availableDaily - results.sent,
        }
      }
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('[send-automation] Error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Erro desconhecido';
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
