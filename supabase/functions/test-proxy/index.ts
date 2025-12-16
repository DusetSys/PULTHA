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
  testUrl?: string;
}

const TEST_URLS = [
  "https://httpbin.org/ip",
  "https://api.ipify.org?format=json",
  "https://ifconfig.me/all.json",
];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Não autorizado" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Helper to extract user ID from JWT
    const extractUserIdFromJwt = (token: string): string | null => {
      try {
        const parts = token.replace("Bearer ", "").split(".");
        if (parts.length !== 3) return null;
        const payload = JSON.parse(atob(parts[1]));
        return payload.sub || null;
      } catch {
        return null;
      }
    };

    // Create auth client with anon key for user validation
    const supabaseAuth = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    const { data: { user }, error: authError } = await supabaseAuth.auth.getUser();
    
    let userId = user?.id;
    
    // Fallback: extract from JWT if auth fails
    if (!userId && authError?.message?.includes("session")) {
      userId = extractUserIdFromJwt(authHeader) ?? undefined;
      if (userId) {
        console.log("[Test Proxy] Using JWT fallback for user:", userId);
      }
    }

    if (!userId) {
      console.error("[Test Proxy] Auth error:", authError?.message || "No user found");
      return new Response(
        JSON.stringify({ success: false, error: "Sessão expirada. Faça login novamente.", code: "SESSION_EXPIRED" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const body: ProxyTestRequest = await req.json();
    const { proxyId, proxyType, host, port, username, password, testUrl } = body;

    console.log(`Testing proxy: ${proxyType}://${host}:${port}`);
    console.log(`Test URL: ${testUrl || "TCP connection test"}`);

    const startTime = Date.now();
    let isHealthy = false;
    let latencyMs = 0;
    let errorMessage = "";
    let externalIp = "";
    let httpTestSuccess = false;

    // Step 1: Test TCP connectivity
    try {
      const conn = await Deno.connect({
        hostname: host,
        port: port,
        transport: "tcp",
      });
      
      latencyMs = Date.now() - startTime;
      isHealthy = true;
      conn.close();
      
      console.log(`TCP connection to ${host}:${port} successful. Latency: ${latencyMs}ms`);
    } catch (connError) {
      latencyMs = Date.now() - startTime;
      isHealthy = false;
      errorMessage = connError instanceof Error ? connError.message : "Erro de conexão TCP";
      console.error(`TCP connection to ${host}:${port} failed:`, errorMessage);
    }

    // Step 2: If TCP is successful, try HTTP test through proxy
    if (isHealthy && testUrl) {
      const httpStartTime = Date.now();
      try {
        // Build proxy URL
        let proxyUrl = `${proxyType}://`;
        if (username && password) {
          proxyUrl += `${encodeURIComponent(username)}:${encodeURIComponent(password)}@`;
        }
        proxyUrl += `${host}:${port}`;

        console.log(`Testing HTTP through proxy to: ${testUrl}`);

        // Note: Deno doesn't natively support HTTP proxy, so we test connectivity
        // For full proxy testing, we'd need a different approach
        // Here we verify the proxy accepts connections and responds

        // Test if proxy responds to HTTP CONNECT
        const encoder = new TextEncoder();
        const decoder = new TextDecoder();
        
        const conn = await Deno.connect({
          hostname: host,
          port: port,
          transport: "tcp",
        });

        // Parse target URL
        const targetUrl = new URL(testUrl);
        const connectRequest = `CONNECT ${targetUrl.host}:443 HTTP/1.1\r\nHost: ${targetUrl.host}:443\r\n`;
        
        // Add proxy auth if provided
        let authHeader = "";
        if (username && password) {
          const auth = btoa(`${username}:${password}`);
          authHeader = `Proxy-Authorization: Basic ${auth}\r\n`;
        }
        
        const fullRequest = connectRequest + authHeader + "\r\n";
        await conn.write(encoder.encode(fullRequest));

        // Read response
        const buffer = new Uint8Array(1024);
        const bytesRead = await conn.read(buffer);
        
        if (bytesRead && bytesRead > 0) {
          const response = decoder.decode(buffer.subarray(0, bytesRead));
          console.log(`Proxy response: ${response.substring(0, 100)}`);
          
          if (response.includes("200") || response.includes("Connection established")) {
            httpTestSuccess = true;
            latencyMs = Date.now() - httpStartTime;
            console.log(`HTTP CONNECT test successful. Latency: ${latencyMs}ms`);
          } else if (response.includes("407")) {
            errorMessage = "Proxy requires authentication";
          } else if (response.includes("403")) {
            errorMessage = "Proxy access forbidden";
          }
        }

        conn.close();
      } catch (httpError) {
        console.error(`HTTP test failed:`, httpError);
        // TCP was successful, so proxy is partially working
        if (!errorMessage) {
          errorMessage = "HTTP test failed, but TCP connection works";
        }
      }
    }

    // Step 3: Alternative simple connection test to external service
    if (isHealthy && !httpTestSuccess) {
      try {
        // Try connecting to a well-known IP to verify internet access
        const testConn = await Deno.connect({
          hostname: "1.1.1.1",
          port: 443,
          transport: "tcp",
        });
        testConn.close();
        console.log("External connectivity verified via 1.1.1.1");
      } catch {
        console.log("Could not verify external connectivity");
      }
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
        httpTestSuccess,
        externalIp: externalIp || null,
        error: errorMessage || null,
        testedAt: new Date().toISOString(),
        testUrl: testUrl || "TCP only",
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
