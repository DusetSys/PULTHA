import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ImportRequest {
  provider: "brightdata" | "oxylabs" | "smartproxy" | "webshare" | "custom";
  apiKey?: string;
  username?: string;
  password?: string;
  zone?: string;
  country?: string;
  count?: number;
  customEndpoint?: string;
}

// BrightData API endpoint for getting proxy list
const BRIGHTDATA_API = "https://api.brightdata.com/zone/ips";

// Oxylabs API endpoint
const OXYLABS_API = "https://api.oxylabs.io/v1/proxies";

// SmartProxy API endpoint
const SMARTPROXY_API = "https://api.smartproxy.com/v1/endpoints";

// Webshare API endpoint
const WEBSHARE_API = "https://proxy.webshare.io/api/v2/proxy/list/";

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

    const body: ImportRequest = await req.json();
    const { provider, apiKey, username, password, zone, country, count = 10, customEndpoint } = body;

    console.log(`Importing proxies from provider: ${provider}`);

    let proxies: Array<{
      name: string;
      host: string;
      port: number;
      username?: string;
      password?: string;
      proxy_type: string;
      country_code?: string;
      provider: string;
    }> = [];

    try {
      switch (provider) {
        case "brightdata": {
          if (!apiKey || !zone) {
            throw new Error("BrightData requer API Key e Zone");
          }

          // BrightData residential/datacenter proxy format
          const host = `brd.superproxy.io`;
          const port = 22225;

          // Generate proxy entries with session IDs for rotation
          for (let i = 0; i < count; i++) {
            const sessionId = Math.random().toString(36).substring(7);
            proxies.push({
              name: `BrightData-${country || 'global'}-${i + 1}`,
              host,
              port,
              username: `${zone}-session-${sessionId}${country ? `-country-${country}` : ""}`,
              password: apiKey,
              proxy_type: "http",
              country_code: country?.toUpperCase(),
              provider: "brightdata",
            });
          }
          break;
        }

        case "oxylabs": {
          if (!username || !password) {
            throw new Error("Oxylabs requer Username e Password");
          }

          // Oxylabs residential proxy format
          const host = "pr.oxylabs.io";
          const port = 7777;

          for (let i = 0; i < count; i++) {
            const sessionId = Math.random().toString(36).substring(7);
            proxies.push({
              name: `Oxylabs-${country || 'global'}-${i + 1}`,
              host,
              port,
              username: `customer-${username}-cc-${country || 'any'}-sessid-${sessionId}`,
              password,
              proxy_type: "http",
              country_code: country?.toUpperCase(),
              provider: "oxylabs",
            });
          }
          break;
        }

        case "smartproxy": {
          if (!username || !password) {
            throw new Error("SmartProxy requer Username e Password");
          }

          // SmartProxy residential format
          const host = "gate.smartproxy.com";
          const port = 7000;

          for (let i = 0; i < count; i++) {
            const sessionId = Math.floor(Math.random() * 1000000);
            proxies.push({
              name: `SmartProxy-${country || 'global'}-${i + 1}`,
              host,
              port,
              username: `${username}${country ? `-country-${country}` : ""}-session-${sessionId}`,
              password,
              proxy_type: "http",
              country_code: country?.toUpperCase(),
              provider: "smartproxy",
            });
          }
          break;
        }

        case "webshare": {
          // Use API key from environment or request
          const webshareApiKey = apiKey || Deno.env.get("WEBSHARE_API_KEY");
          
          if (!webshareApiKey) {
            throw new Error("Webshare requer API Key");
          }

          console.log("Fetching proxies from Webshare API...");

          // Fetch proxy list from Webshare API
          const webshareResponse = await fetch(`${WEBSHARE_API}?mode=direct&page=1&page_size=100`, {
            headers: {
              "Authorization": `Token ${webshareApiKey}`,
            },
          });

          if (!webshareResponse.ok) {
            const errorText = await webshareResponse.text();
            console.error("Webshare API error:", errorText);
            throw new Error(`Erro na API Webshare: ${webshareResponse.status}`);
          }

          const webshareData = await webshareResponse.json();
          console.log(`Webshare returned ${webshareData.results?.length || 0} proxies`);

          if (!webshareData.results || webshareData.results.length === 0) {
            throw new Error("Nenhum proxy encontrado na conta Webshare");
          }

          // Process each proxy from Webshare
          for (const wsProxy of webshareData.results) {
            proxies.push({
              name: `Webshare-${wsProxy.country_code || 'global'}-${wsProxy.id?.slice(-6) || Math.random().toString(36).slice(-6)}`,
              host: wsProxy.proxy_address,
              port: wsProxy.port || wsProxy.ports?.http || 80,
              username: wsProxy.username,
              password: wsProxy.password,
              proxy_type: "http",
              country_code: wsProxy.country_code?.toUpperCase() || null,
              provider: "webshare",
            });
          }
          break;
        }

        case "custom": {
          if (!customEndpoint) {
            throw new Error("Endpoint customizado requer URL");
          }

          // Fetch proxy list from custom API
          const response = await fetch(customEndpoint, {
            headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
          });

          if (!response.ok) {
            throw new Error(`Erro ao buscar proxies: ${response.status}`);
          }

          const data = await response.text();
          const lines = data.trim().split("\n");

          for (const line of lines) {
            const parts = line.trim().split(/[:\s@]+/);
            if (parts.length >= 2) {
              const host = parts[0];
              const port = parseInt(parts[1]);
              const proxyUsername = parts[2] || undefined;
              const proxyPassword = parts[3] || undefined;

              if (host && !isNaN(port)) {
                proxies.push({
                  name: `Custom-${host}`,
                  host,
                  port,
                  username: proxyUsername,
                  password: proxyPassword,
                  proxy_type: "http",
                  provider: "custom",
                });
              }
            }
          }
          break;
        }

        default:
          throw new Error(`Provider não suportado: ${provider}`);
      }

      if (proxies.length === 0) {
        throw new Error("Nenhum proxy encontrado");
      }

      // Insert proxies into database
      const proxiesToInsert = proxies.map(p => ({
        user_id: user.id,
        name: p.name,
        proxy_type: p.proxy_type,
        host: p.host,
        port: p.port,
        username: p.username || null,
        password: p.password || null,
        country_code: p.country_code || null,
        provider: p.provider,
      }));

      const { error: insertError } = await supabase
        .from("proxy_pool")
        .insert(proxiesToInsert);

      if (insertError) {
        throw insertError;
      }

      console.log(`Successfully imported ${proxies.length} proxies from ${provider}`);

      return new Response(
        JSON.stringify({
          success: true,
          imported: proxies.length,
          provider,
          message: `${proxies.length} proxies importados com sucesso`,
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    } catch (providerError) {
      console.error(`Error importing from ${provider}:`, providerError);
      throw providerError;
    }
  } catch (error) {
    console.error("Error importing proxies:", error);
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
