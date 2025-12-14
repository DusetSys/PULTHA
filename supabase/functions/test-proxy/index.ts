import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ProxyTestRequest {
  proxyId?: string;
  proxyType: string;
  host: string;
  port: number;
  username?: string;
  password?: string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Não autorizado" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser(
      authHeader.replace("Bearer ", "")
    );

    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Não autorizado" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body: ProxyTestRequest = await req.json();
    const { proxyId, proxyType, host, port, username, password } = body;

    console.log(`Testing proxy: ${proxyType}://${host}:${port}`);

    const startTime = Date.now();
    let isHealthy = false;
    let latencyMs = 0;
    let errorMessage = "";

    try {
      // Test connectivity by making a request through the proxy
      // Since Deno doesn't support proxy natively, we'll test TCP connectivity
      const conn = await Deno.connect({
        hostname: host,
        port: port,
        transport: "tcp",
      });
      
      latencyMs = Date.now() - startTime;
      isHealthy = true;
      
      conn.close();
      
      console.log(`Proxy ${host}:${port} is healthy. Latency: ${latencyMs}ms`);
    } catch (connError) {
      latencyMs = Date.now() - startTime;
      isHealthy = false;
      errorMessage = connError instanceof Error ? connError.message : "Erro de conexão";
      console.error(`Proxy ${host}:${port} failed:`, errorMessage);
    }

    // Update proxy in database if proxyId provided
    if (proxyId) {
      const updateData: Record<string, unknown> = {
        is_healthy: isHealthy,
        last_health_check: new Date().toISOString(),
        latency_ms: latencyMs,
      };

      // Update success rate
      const { data: currentProxy } = await supabase
        .from("proxy_pool")
        .select("total_requests, failed_requests")
        .eq("id", proxyId)
        .single();

      if (currentProxy) {
        const totalRequests = (currentProxy.total_requests || 0) + 1;
        const failedRequests = (currentProxy.failed_requests || 0) + (isHealthy ? 0 : 1);
        const successRate = ((totalRequests - failedRequests) / totalRequests) * 100;

        updateData.total_requests = totalRequests;
        updateData.failed_requests = failedRequests;
        updateData.success_rate = Math.round(successRate * 100) / 100;
      }

      await supabase
        .from("proxy_pool")
        .update(updateData)
        .eq("id", proxyId);
    }

    return new Response(
      JSON.stringify({
        success: true,
        isHealthy,
        latencyMs,
        error: errorMessage || null,
        testedAt: new Date().toISOString(),
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error testing proxy:", error);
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
