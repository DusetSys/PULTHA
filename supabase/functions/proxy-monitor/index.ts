import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    console.log("Starting proxy health check and alerts...");

    // Get all active proxies
    const { data: proxies, error: proxiesError } = await supabase
      .from("proxy_pool")
      .select("*")
      .eq("is_active", true);

    if (proxiesError || !proxies || proxies.length === 0) {
      console.log("No active proxies found");
      return new Response(JSON.stringify({ message: "No active proxies" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get alert configurations
    const { data: alertConfigs } = await supabase
      .from("proxy_alert_configs")
      .select("*")
      .eq("enabled", true);

    const alertConfigMap = new Map(alertConfigs?.map(c => [c.user_id, c]) || []);
    const alertsToSend: Array<{ userId: string; proxyName: string; type: string; message: string }> = [];

    // Test each proxy
    for (const proxy of proxies) {
      const startTime = Date.now();
      let isHealthy = false;
      let latencyMs = 0;

      try {
        const conn = await Deno.connect({
          hostname: proxy.host,
          port: proxy.port,
          transport: "tcp",
        });
        latencyMs = Date.now() - startTime;
        isHealthy = true;
        conn.close();
      } catch (error) {
        latencyMs = Date.now() - startTime;
        isHealthy = false;
        console.error(`Proxy ${proxy.host}:${proxy.port} failed:`, error);
      }

      // Update proxy status
      const totalRequests = (proxy.total_requests || 0) + 1;
      const failedRequests = (proxy.failed_requests || 0) + (isHealthy ? 0 : 1);
      const successRate = ((totalRequests - failedRequests) / totalRequests) * 100;

      await supabase.from("proxy_pool").update({
        is_healthy: isHealthy,
        last_health_check: new Date().toISOString(),
        latency_ms: latencyMs,
        total_requests: totalRequests,
        failed_requests: failedRequests,
        success_rate: Math.round(successRate * 100) / 100,
      }).eq("id", proxy.id);

      // Insert health history
      await supabase.from("proxy_health_history").insert({
        proxy_id: proxy.id,
        user_id: proxy.user_id,
        is_healthy: isHealthy,
        latency_ms: latencyMs,
        success_rate: successRate,
      });

      // Check for alerts
      const alertConfig = alertConfigMap.get(proxy.user_id);
      if (alertConfig) {
        // Alert if proxy went offline
        if (!isHealthy && alertConfig.alert_on_offline && proxy.is_healthy) {
          alertsToSend.push({
            userId: proxy.user_id,
            proxyName: proxy.name,
            type: "offline",
            message: `Proxy "${proxy.name}" (${proxy.host}:${proxy.port}) ficou offline`,
          });
        }

        // Alert if latency is too high
        if (isHealthy && alertConfig.alert_on_high_latency && 
            latencyMs > (alertConfig.latency_threshold_ms || 2000)) {
          alertsToSend.push({
            userId: proxy.user_id,
            proxyName: proxy.name,
            type: "high_latency",
            message: `Proxy "${proxy.name}" com latência alta: ${latencyMs}ms (limite: ${alertConfig.latency_threshold_ms}ms)`,
          });
        }
      }
    }

    // Send notifications
    for (const alert of alertsToSend) {
      const alertConfig = alertConfigMap.get(alert.userId);

      // Create in-app notification
      if (alertConfig?.notification_alerts) {
        await supabase.from("notifications").insert({
          user_id: alert.userId,
          type: alert.type === "offline" ? "error" : "warning",
          title: alert.type === "offline" ? "Proxy Offline" : "Latência Alta",
          message: alert.message,
          data: { proxy_name: alert.proxyName, alert_type: alert.type },
        });
      }

      // Send email alert
      if (alertConfig?.email_alerts) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("email")
          .eq("id", alert.userId)
          .single();

        if (profile?.email) {
          const resendApiKey = Deno.env.get("RESEND_API_KEY");
          if (resendApiKey) {
            try {
              await fetch("https://api.resend.com/emails", {
                method: "POST",
                headers: {
                  "Authorization": `Bearer ${resendApiKey}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  from: "BADARO System <noreply@badaro.system>",
                  to: [profile.email],
                  subject: `⚠️ Alerta de Proxy: ${alert.type === "offline" ? "Offline" : "Latência Alta"}`,
                  html: `
                    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
                      <h2 style="color: ${alert.type === "offline" ? "#ef4444" : "#f59e0b"};">
                        ${alert.type === "offline" ? "🔴 Proxy Offline" : "⚠️ Latência Alta"}
                      </h2>
                      <p>${alert.message}</p>
                      <p style="color: #666;">
                        Acesse o painel do BADARO para verificar e tomar as ações necessárias.
                      </p>
                      <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
                      <p style="color: #999; font-size: 12px;">
                        Esta é uma mensagem automática do sistema BADARO.
                      </p>
                    </div>
                  `,
                }),
              });
              console.log(`Email alert sent to ${profile.email}`);
            } catch (emailError) {
              console.error("Failed to send email:", emailError);
            }
          }
        }
      }
    }

    console.log(`Health check complete. ${proxies.length} proxies checked, ${alertsToSend.length} alerts sent.`);

    return new Response(
      JSON.stringify({
        success: true,
        proxiesChecked: proxies.length,
        alertsSent: alertsToSend.length,
        timestamp: new Date().toISOString(),
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in proxy monitor:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : "Erro interno",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
