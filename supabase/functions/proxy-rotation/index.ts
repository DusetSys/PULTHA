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

    console.log("Starting automatic proxy rotation...");

    // Get all users with auto-rotation enabled (stored in system_configs or proxy settings)
    const { data: proxies } = await supabase
      .from("proxy_pool")
      .select("*, user_id")
      .eq("is_active", true)
      .eq("is_healthy", true);

    if (!proxies || proxies.length === 0) {
      console.log("No active healthy proxies found");
      return new Response(JSON.stringify({ message: "No proxies to rotate" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Group proxies by user
    const proxyByUser: Record<string, typeof proxies> = {};
    for (const proxy of proxies) {
      if (!proxyByUser[proxy.user_id]) proxyByUser[proxy.user_id] = [];
      proxyByUser[proxy.user_id].push(proxy);
    }

    let totalRotated = 0;

    for (const userId of Object.keys(proxyByUser)) {
      const userProxies = proxyByUser[userId];
      if (userProxies.length < 2) continue;

      // Get accounts with proxies for this user
      const { data: accounts } = await supabase
        .from("social_accounts")
        .select("id, account_name, platform, metadata")
        .eq("user_id", userId);

      if (!accounts) continue;

      const accountsWithProxy = accounts.filter((a: any) => a.metadata?.proxy_id);

      for (const account of accountsWithProxy) {
        const metadata = account.metadata as any;
        const currentProxyId = metadata?.proxy_id;
        const currentIndex = userProxies.findIndex((p: any) => p.id === currentProxyId);
        const nextProxy = userProxies[(currentIndex + 1) % userProxies.length];

        if (nextProxy.id === currentProxyId) continue;

        // Update account with new proxy
        await supabase.from("social_accounts").update({
          metadata: {
            ...metadata,
            proxy_id: nextProxy.id,
            proxy_host: nextProxy.host,
            proxy_port: nextProxy.port.toString(),
            proxy_type: nextProxy.proxy_type,
            proxy_username: nextProxy.username,
            proxy_password: nextProxy.password,
          }
        }).eq("id", account.id);

        // Log rotation
        await supabase.from("proxy_rotation_logs").insert({
          user_id: userId,
          proxy_id: nextProxy.id,
          account_id: account.id,
          action: "auto_rotate",
          old_proxy_id: currentProxyId,
          reason: "Rotação automática agendada",
        });

        totalRotated++;
      }
    }

    console.log(`Rotation complete. ${totalRotated} accounts updated.`);

    return new Response(
      JSON.stringify({
        success: true,
        rotatedCount: totalRotated,
        timestamp: new Date().toISOString(),
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in proxy rotation:", error);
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
