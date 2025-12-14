import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "https://esm.sh/resend@2.0.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

// Thresholds for alerts (percentage of limit)
const ALERT_THRESHOLDS = {
  warning: 0.75,  // 75% of limit
  critical: 0.90, // 90% of limit
  blocked: 1.0,   // 100% of limit
};

interface AlertRequest {
  action: 'check' | 'send_alert' | 'configure';
  userId?: string;
  platform?: string;
  currentUsage?: number;
  limit?: number;
  alertType?: 'warning' | 'critical' | 'blocked';
  email?: string;
  config?: {
    warningThreshold?: number;
    criticalThreshold?: number;
    emailEnabled?: boolean;
    notificationEnabled?: boolean;
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('Missing authorization header');
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser(
      authHeader.replace('Bearer ', '')
    );

    if (authError || !user) {
      throw new Error('Unauthorized');
    }

    const request: AlertRequest = await req.json();
    console.log(`[RateLimitAlerts] Action: ${request.action}, User: ${user.id}`);

    switch (request.action) {
      case 'check': {
        // Check all platforms for rate limit status
        const { data: accounts, error: accountsError } = await supabase
          .from('social_accounts')
          .select('*')
          .eq('user_id', user.id)
          .eq('is_active', true);

        if (accountsError) throw accountsError;

        // Get user's alert config
        const { data: alertConfig } = await supabase
          .from('proxy_alert_configs')
          .select('*')
          .eq('user_id', user.id)
          .single();

        const alerts: Array<{
          platform: string;
          accountName: string;
          usage: number;
          limit: number;
          percentage: number;
          alertLevel: 'ok' | 'warning' | 'critical' | 'blocked';
          message: string;
        }> = [];

        const platformLimits: Record<string, { hourly: number; daily: number }> = {
          whatsapp: { hourly: 60, daily: 1000 },
          telegram: { hourly: 120, daily: 2000 },
          instagram: { hourly: 30, daily: 500 },
          facebook: { hourly: 30, daily: 500 },
          twitter: { hourly: 50, daily: 1000 },
          youtube: { hourly: 20, daily: 200 },
          tiktok: { hourly: 20, daily: 300 },
        };

        for (const account of accounts || []) {
          const limits = platformLimits[account.platform.toLowerCase()] || platformLimits.whatsapp;
          const dailyUsage = account.sends_today || 0;
          const dailyLimit = account.daily_limit || limits.daily;
          const hourlyUsage = account.sends_this_hour || 0;
          const hourlyLimit = account.hourly_limit || limits.hourly;

          // Check daily limit
          const dailyPercentage = dailyUsage / dailyLimit;
          let dailyAlertLevel: 'ok' | 'warning' | 'critical' | 'blocked' = 'ok';
          let dailyMessage = 'Dentro do limite';

          if (dailyPercentage >= ALERT_THRESHOLDS.blocked) {
            dailyAlertLevel = 'blocked';
            dailyMessage = 'Limite diário atingido! Envios bloqueados.';
          } else if (dailyPercentage >= ALERT_THRESHOLDS.critical) {
            dailyAlertLevel = 'critical';
            dailyMessage = `CRÍTICO: ${((1 - dailyPercentage) * 100).toFixed(0)}% restante do limite diário`;
          } else if (dailyPercentage >= ALERT_THRESHOLDS.warning) {
            dailyAlertLevel = 'warning';
            dailyMessage = `Atenção: ${((1 - dailyPercentage) * 100).toFixed(0)}% restante do limite diário`;
          }

          alerts.push({
            platform: account.platform,
            accountName: account.account_name,
            usage: dailyUsage,
            limit: dailyLimit,
            percentage: dailyPercentage * 100,
            alertLevel: dailyAlertLevel,
            message: dailyMessage,
          });

          // Check hourly limit
          const hourlyPercentage = hourlyUsage / hourlyLimit;
          let hourlyAlertLevel: 'ok' | 'warning' | 'critical' | 'blocked' = 'ok';
          let hourlyMessage = 'Dentro do limite';

          if (hourlyPercentage >= ALERT_THRESHOLDS.blocked) {
            hourlyAlertLevel = 'blocked';
            hourlyMessage = 'Limite por hora atingido! Aguarde próxima hora.';
          } else if (hourlyPercentage >= ALERT_THRESHOLDS.critical) {
            hourlyAlertLevel = 'critical';
            hourlyMessage = `CRÍTICO: ${((1 - hourlyPercentage) * 100).toFixed(0)}% restante do limite por hora`;
          } else if (hourlyPercentage >= ALERT_THRESHOLDS.warning) {
            hourlyAlertLevel = 'warning';
            hourlyMessage = `Atenção: ${((1 - hourlyPercentage) * 100).toFixed(0)}% restante do limite por hora`;
          }

          if (hourlyAlertLevel !== 'ok') {
            alerts.push({
              platform: account.platform,
              accountName: account.account_name + ' (por hora)',
              usage: hourlyUsage,
              limit: hourlyLimit,
              percentage: hourlyPercentage * 100,
              alertLevel: hourlyAlertLevel,
              message: hourlyMessage,
            });
          }
        }

        // Filter only alerts that need attention
        const activeAlerts = alerts.filter(a => a.alertLevel !== 'ok');

        // Send email alerts if configured
        if (activeAlerts.length > 0 && alertConfig?.email_alerts) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('email')
            .eq('id', user.id)
            .single();

          if (profile?.email) {
            const criticalAlerts = activeAlerts.filter(a => a.alertLevel === 'critical' || a.alertLevel === 'blocked');
            
            if (criticalAlerts.length > 0) {
              // Send email for critical alerts
              await sendAlertEmail(profile.email, criticalAlerts);
            }
          }
        }

        // Create notifications for alerts
        for (const alert of activeAlerts) {
          await supabase.from('notifications').insert({
            user_id: user.id,
            title: `Rate Limit ${alert.alertLevel === 'blocked' ? 'Bloqueado' : 'Alerta'}`,
            message: `${alert.accountName} (${alert.platform}): ${alert.message}`,
            type: alert.alertLevel === 'blocked' ? 'error' : 'warning',
            data: { alertLevel: alert.alertLevel, percentage: alert.percentage },
          });
        }

        return new Response(
          JSON.stringify({ 
            success: true, 
            alerts: activeAlerts,
            summary: {
              total: alerts.length,
              warnings: alerts.filter(a => a.alertLevel === 'warning').length,
              critical: alerts.filter(a => a.alertLevel === 'critical').length,
              blocked: alerts.filter(a => a.alertLevel === 'blocked').length,
            }
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      case 'send_alert': {
        const { platform, currentUsage, limit, alertType, email } = request;
        
        if (!platform || !email) {
          throw new Error('Platform and email are required');
        }

        const percentage = ((currentUsage || 0) / (limit || 1)) * 100;
        
        const alertInfo = {
          platform,
          accountName: platform,
          usage: currentUsage || 0,
          limit: limit || 0,
          percentage,
          alertLevel: alertType || 'warning',
          message: `Rate limit ${alertType}: ${percentage.toFixed(1)}% do limite utilizado`,
        };

        await sendAlertEmail(email, [alertInfo]);

        return new Response(
          JSON.stringify({ success: true, message: 'Alert email sent' }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      case 'configure': {
        const { config } = request;
        
        // Upsert alert config
        const { error: upsertError } = await supabase
          .from('proxy_alert_configs')
          .upsert({
            user_id: user.id,
            enabled: true,
            email_alerts: config?.emailEnabled ?? true,
            notification_alerts: config?.notificationEnabled ?? true,
            latency_threshold_ms: 2000,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'user_id' });

        if (upsertError) throw upsertError;

        return new Response(
          JSON.stringify({ success: true, message: 'Alert configuration saved' }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      default:
        throw new Error('Invalid action');
    }

  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('[RateLimitAlerts] Error:', errorMessage);
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

async function sendAlertEmail(email: string, alerts: Array<{
  platform: string;
  accountName: string;
  usage: number;
  limit: number;
  percentage: number;
  alertLevel: string;
  message: string;
}>) {
  const hasCritical = alerts.some(a => a.alertLevel === 'critical' || a.alertLevel === 'blocked');
  
  const alertRows = alerts.map(alert => `
    <tr style="border-bottom: 1px solid #eee;">
      <td style="padding: 12px; font-weight: bold;">${alert.platform}</td>
      <td style="padding: 12px;">${alert.accountName}</td>
      <td style="padding: 12px;">${alert.usage}/${alert.limit}</td>
      <td style="padding: 12px;">
        <span style="
          padding: 4px 8px; 
          border-radius: 4px; 
          font-size: 12px;
          background-color: ${alert.alertLevel === 'blocked' ? '#dc2626' : alert.alertLevel === 'critical' ? '#f59e0b' : '#3b82f6'};
          color: white;
        ">
          ${alert.percentage.toFixed(1)}%
        </span>
      </td>
      <td style="padding: 12px; color: ${alert.alertLevel === 'blocked' ? '#dc2626' : '#f59e0b'};">
        ${alert.message}
      </td>
    </tr>
  `).join('');

  try {
    await resend.emails.send({
      from: 'BADARO System <onboarding@resend.dev>',
      to: [email],
      subject: `${hasCritical ? '🚨 CRÍTICO' : '⚠️ Alerta'}: Rate Limits Próximos do Limite`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
        </head>
        <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #25D366, #128C7E); padding: 20px; border-radius: 12px 12px 0 0;">
            <h1 style="color: white; margin: 0; font-size: 24px;">BADARO - Alerta de Rate Limit</h1>
          </div>
          
          <div style="background: #fff; border: 1px solid #e5e5e5; border-top: none; padding: 20px; border-radius: 0 0 12px 12px;">
            <p style="color: #333; font-size: 16px;">
              ${hasCritical 
                ? '🚨 <strong>Atenção!</strong> Algumas contas estão próximas ou atingiram o limite de envio.' 
                : '⚠️ Algumas contas estão se aproximando do limite de envio.'}
            </p>
            
            <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
              <thead>
                <tr style="background: #f5f5f5;">
                  <th style="padding: 12px; text-align: left;">Plataforma</th>
                  <th style="padding: 12px; text-align: left;">Conta</th>
                  <th style="padding: 12px; text-align: left;">Uso</th>
                  <th style="padding: 12px; text-align: left;">%</th>
                  <th style="padding: 12px; text-align: left;">Status</th>
                </tr>
              </thead>
              <tbody>
                ${alertRows}
              </tbody>
            </table>
            
            <div style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 12px; margin: 20px 0; border-radius: 4px;">
              <strong>💡 Dica:</strong> Considere pausar campanhas ou aguardar o reset dos limites para evitar bloqueios.
            </div>
            
            <p style="color: #666; font-size: 14px;">
              Acesse o painel de monitoramento para mais detalhes e configurar suas preferências de alerta.
            </p>
          </div>
          
          <p style="color: #999; font-size: 12px; text-align: center; margin-top: 20px;">
            Este é um email automático do sistema BADARO. Não responda a este email.
          </p>
        </body>
        </html>
      `,
    });
    console.log('[RateLimitAlerts] Email sent to:', email);
  } catch (emailError) {
    console.error('[RateLimitAlerts] Email error:', emailError);
  }
}
