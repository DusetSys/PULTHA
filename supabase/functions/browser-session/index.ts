import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface BrowserSessionRequest {
  action: "create" | "launch" | "close" | "status" | "list" | "install" | "uninstall" | "get_pricing";
  sessionId?: string;
  browserType?: string;
  countryCode?: string;
  language?: string;
}

// Browser configurations
const BROWSER_CONFIGS: Record<string, { name: string; versions: string[]; template: string }> = {
  chrome: {
    name: "Google Chrome",
    versions: ["120.0.0.0", "121.0.0.0", "122.0.0.0", "123.0.0.0", "124.0.0.0"],
    template: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/{VERSION} Safari/537.36"
  },
  firefox: {
    name: "Mozilla Firefox",
    versions: ["121.0", "122.0", "123.0", "124.0", "125.0"],
    template: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:{VERSION}) Gecko/20100101 Firefox/{VERSION}"
  },
  edge: {
    name: "Microsoft Edge",
    versions: ["120.0.0.0", "121.0.0.0", "122.0.0.0", "123.0.0.0"],
    template: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/{VERSION} Safari/537.36 Edg/{VERSION}"
  },
  safari: {
    name: "Apple Safari",
    versions: ["17.2", "17.3", "17.4", "17.5"],
    template: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_2_1) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/{VERSION} Safari/605.1.15"
  },
  opera: {
    name: "Opera",
    versions: ["106.0.0.0", "107.0.0.0", "108.0.0.0"],
    template: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36 OPR/{VERSION}"
  },
  brave: {
    name: "Brave",
    versions: ["1.62", "1.63", "1.64", "1.65"],
    template: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
  },
  vivaldi: {
    name: "Vivaldi",
    versions: ["6.5.3206.42", "6.5.3206.48", "6.6.3271.45"],
    template: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36 Vivaldi/{VERSION}"
  },
  duckduckgo: {
    name: "DuckDuckGo",
    versions: ["1.0"],
    template: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
  },
  tor: {
    name: "Tor Browser",
    versions: ["115.0"],
    template: "Mozilla/5.0 (Windows NT 10.0; rv:109.0) Gecko/20100101 Firefox/{VERSION}"
  },
  chromium: {
    name: "Chromium",
    versions: ["120.0.0.0", "121.0.0.0", "122.0.0.0"],
    template: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/{VERSION} Safari/537.36"
  },
  samsung: {
    name: "Samsung Internet",
    versions: ["23.0", "24.0", "25.0"],
    template: "Mozilla/5.0 (Linux; Android 13; SM-S908B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/{VERSION} Chrome/122.0.0.0 Mobile Safari/537.36"
  },
  uc: {
    name: "UC Browser",
    versions: ["13.4.0.1306", "13.5.0.1311"],
    template: "Mozilla/5.0 (Linux; U; Android 13; en-US) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/122.0.0.0 UCBrowser/{VERSION} Mobile Safari/537.36"
  }
};

// Country timezone mappings
const COUNTRY_TIMEZONES: Record<string, string> = {
  BR: "America/Sao_Paulo",
  US: "America/New_York",
  GB: "Europe/London",
  DE: "Europe/Berlin",
  FR: "Europe/Paris",
  ES: "Europe/Madrid",
  IT: "Europe/Rome",
  PT: "Europe/Lisbon",
  JP: "Asia/Tokyo",
  KR: "Asia/Seoul",
  CN: "Asia/Shanghai",
  RU: "Europe/Moscow",
  IN: "Asia/Kolkata",
  AU: "Australia/Sydney",
  CA: "America/Toronto",
  MX: "America/Mexico_City",
  AR: "America/Buenos_Aires",
  NL: "Europe/Amsterdam",
  SE: "Europe/Stockholm",
  NO: "Europe/Oslo",
  PL: "Europe/Warsaw",
  TR: "Europe/Istanbul",
  AE: "Asia/Dubai",
  SG: "Asia/Singapore",
  HK: "Asia/Hong_Kong",
};

// Screen resolutions
const RESOLUTIONS = [
  "1920x1080", "2560x1440", "1366x768", "1536x864", 
  "1440x900", "1280x720", "1600x900", "1280x800"
];

// Generate unique fingerprint
function generateFingerprint(): string {
  const components = [
    Math.random().toString(36).substring(2, 15),
    Date.now().toString(36),
    Math.floor(Math.random() * 16) + 4, // cores
    [24, 30, 32][Math.floor(Math.random() * 3)], // color depth
    Math.floor(Math.random() * 720) - 360, // timezone offset
    Math.random().toString(36).substring(2, 8),
  ];
  return btoa(components.join("-")).substring(0, 32);
}

// Generate user agent for browser type
function generateUserAgent(browserType: string): string {
  const config = BROWSER_CONFIGS[browserType] || BROWSER_CONFIGS.chrome;
  const version = config.versions[Math.floor(Math.random() * config.versions.length)];
  return config.template.replace(/{VERSION}/g, version);
}

// Generate browser session data
function generateSessionData(browserType: string, countryCode: string, language: string) {
  const resolution = RESOLUTIONS[Math.floor(Math.random() * RESOLUTIONS.length)];
  const [width, height] = resolution.split("x").map(Number);
  
  return {
    language: language,
    timezone: COUNTRY_TIMEZONES[countryCode] || "UTC",
    resolution: resolution,
    screen_width: width,
    screen_height: height,
    color_depth: [24, 30, 32][Math.floor(Math.random() * 3)],
    platform: ["Win32", "MacIntel", "Linux x86_64"][Math.floor(Math.random() * 3)],
    hardware_concurrency: Math.floor(Math.random() * 12) + 4,
    device_memory: [4, 8, 16, 32][Math.floor(Math.random() * 4)],
    max_touch_points: 0,
    webgl_vendor: "Google Inc. (NVIDIA)",
    webgl_renderer: "ANGLE (NVIDIA, NVIDIA GeForce GTX 1080 Ti Direct3D11)",
    fonts: ["Arial", "Helvetica", "Times New Roman", "Georgia", "Verdana", "Trebuchet MS"],
    plugins: ["PDF Viewer", "Chrome PDF Viewer", "Chromium PDF Viewer"],
    do_not_track: Math.random() > 0.5 ? "1" : null,
    cookies_enabled: true,
    indexed_db_enabled: true,
    local_storage_enabled: true,
    session_storage_enabled: true,
    created_at: new Date().toISOString(),
  };
}

serve(async (req) => {
  // Handle CORS
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // DB client (service role)
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    });

    // Get auth header
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      console.error("[Browser Session] Missing authorization header");
      return new Response(
        JSON.stringify({ success: false, error: "Não autenticado", code: "NO_AUTH" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Auth client (anon key + forwarded Authorization header)
    const supabaseAuth = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });

    const token = authHeader.replace(/^Bearer\s+/i, "");

    const extractUserIdFromJwt = (jwt: string): string | null => {
      try {
        const parts = jwt.split(".");
        if (parts.length < 2) return null;
        const payload = parts[1]
          .replace(/-/g, "+")
          .replace(/_/g, "/");
        const json = JSON.parse(atob(payload));
        return typeof json?.sub === "string" ? json.sub : null;
      } catch {
        return null;
      }
    };

    let user = null as any;
    const { data: userData, error: authError } = await supabaseAuth.auth.getUser();
    user = userData?.user ?? null;

    // Fallback: if auth session lookup fails but JWT was already verified by the platform,
    // use the JWT `sub` claim to avoid breaking the app.
    if (!user && authError?.message?.includes("Auth session missing") && token) {
      const sub = extractUserIdFromJwt(token);
      if (sub) {
        console.warn("[Browser Session] Auth session missing; falling back to JWT sub claim");
        user = { id: sub };
      }
    }

    if (!user) {
      console.error("[Browser Session] Auth error:", authError?.message || "No user found");
      return new Response(
        JSON.stringify({ success: false, error: "Sessão expirada. Faça login novamente.", code: "SESSION_EXPIRED" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const request: BrowserSessionRequest = await req.json();
    console.log(`[Browser Session] Action: ${request.action}, User: ${user.id}`);

    let result: any;

    switch (request.action) {
      case "create": {
        if (!request.browserType) {
          throw new Error("Missing browserType");
        }

        const browserConfig = BROWSER_CONFIGS[request.browserType];
        if (!browserConfig) {
          throw new Error(`Unsupported browser type: ${request.browserType}`);
        }

        const language = request.language || "pt-BR";
        const fingerprint = generateFingerprint();
        const userAgent = generateUserAgent(request.browserType);
        const sessionData = generateSessionData(request.browserType, request.countryCode || "BR", language);

        // Find available proxy for this country (only if countryCode is provided)
        let proxy = null;
        if (request.countryCode) {
          const { data: proxyData } = await supabase
            .from("proxy_pool")
            .select("*")
            .eq("country_code", request.countryCode)
            .eq("is_active", true)
            .eq("is_healthy", true)
            .order("assigned_accounts", { ascending: true })
            .limit(1)
            .single();
          proxy = proxyData;
        }

        // Create browser session
        const { data: session, error: sessionError } = await supabase
          .from("browser_sessions")
          .insert({
            user_id: user.id,
            browser_type: request.browserType,
            browser_name: browserConfig.name,
            proxy_country: request.countryCode || null,
            proxy_language: language,
            proxy_id: proxy?.id || null,
            user_agent: userAgent,
            fingerprint: fingerprint,
            session_data: sessionData,
            is_active: true,
          })
          .select()
          .single();

        if (sessionError) {
          throw new Error(`Failed to create session: ${sessionError.message}`);
        }

        // Update proxy assigned count if proxy was found
        if (proxy) {
          await supabase
            .from("proxy_pool")
            .update({ assigned_accounts: (proxy.assigned_accounts || 0) + 1 })
            .eq("id", proxy.id);
        }

        console.log(`[Browser Session] Created session ${session.id} with proxy ${proxy?.id || 'none'}`);

        result = {
          success: true,
          session: session,
          proxy: proxy ? {
            id: proxy.id,
            host: proxy.host,
            port: proxy.port,
            username: proxy.username,
            password: proxy.password,
            type: proxy.proxy_type,
          } : null,
          browserConfig: {
            userAgent: userAgent,
            fingerprint: fingerprint,
            ...sessionData,
          },
        };
        break;
      }

      case "launch": {
        if (!request.sessionId) {
          throw new Error("Missing sessionId");
        }

        // Get session
        const { data: session, error: sessionError } = await supabase
          .from("browser_sessions")
          .select("*, proxy_pool(*)")
          .eq("id", request.sessionId)
          .eq("user_id", user.id)
          .single();

        if (sessionError || !session) {
          throw new Error("Session not found");
        }

        // Update last used
        await supabase
          .from("browser_sessions")
          .update({ last_used_at: new Date().toISOString() })
          .eq("id", request.sessionId);

        const proxy = session.proxy_pool;

        console.log(`[Browser Session] Launching session ${session.id}`);

        result = {
          success: true,
          session: {
            id: session.id,
            browser_type: session.browser_type,
            browser_name: session.browser_name,
            fingerprint: session.fingerprint,
            user_agent: session.user_agent,
          },
          proxy: proxy ? {
            id: proxy.id,
            host: proxy.host,
            port: proxy.port,
            username: proxy.username,
            password: proxy.password,
            type: proxy.proxy_type,
            proxyString: proxy.username && proxy.password 
              ? `${proxy.proxy_type}://${proxy.username}:${proxy.password}@${proxy.host}:${proxy.port}`
              : `${proxy.proxy_type}://${proxy.host}:${proxy.port}`,
          } : null,
          config: {
            userAgent: session.user_agent,
            fingerprint: session.fingerprint,
            ...session.session_data,
          },
          launchCommand: generateLaunchCommand(session, proxy),
        };
        break;
      }

      case "close": {
        if (!request.sessionId) {
          throw new Error("Missing sessionId");
        }

        // Get session to find proxy
        const { data: session } = await supabase
          .from("browser_sessions")
          .select("proxy_id")
          .eq("id", request.sessionId)
          .eq("user_id", user.id)
          .single();

        // Update session status
        await supabase
          .from("browser_sessions")
          .update({ is_active: false })
          .eq("id", request.sessionId);

        // Decrement proxy assigned count
        if (session?.proxy_id) {
          const { data: proxy } = await supabase
            .from("proxy_pool")
            .select("assigned_accounts")
            .eq("id", session.proxy_id)
            .single();

          if (proxy) {
            await supabase
              .from("proxy_pool")
              .update({ assigned_accounts: Math.max(0, (proxy.assigned_accounts || 1) - 1) })
              .eq("id", session.proxy_id);
          }
        }

        console.log(`[Browser Session] Closed session ${request.sessionId}`);

        result = { success: true, message: "Session closed" };
        break;
      }

      case "status": {
        if (!request.sessionId) {
          throw new Error("Missing sessionId");
        }

        const { data: session, error } = await supabase
          .from("browser_sessions")
          .select("*, proxy_pool(*)")
          .eq("id", request.sessionId)
          .eq("user_id", user.id)
          .single();

        if (error || !session) {
          throw new Error("Session not found");
        }

        result = {
          success: true,
          session: session,
          isActive: session.is_active,
          hasProxy: !!session.proxy_id,
          proxyHealthy: session.proxy_pool?.is_healthy || false,
        };
        break;
      }

      case "list": {
        const { data: sessions, error } = await supabase
          .from("browser_sessions")
          .select("*, proxy_pool(id, host, port, is_healthy, country_code)")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false });

        if (error) {
          throw new Error(`Failed to fetch sessions: ${error.message}`);
        }

        result = {
          success: true,
          sessions: sessions || [],
          total: sessions?.length || 0,
        };
        break;
      }

      case "install": {
        if (!request.sessionId) {
          throw new Error("Missing sessionId");
        }

        // Get pricing
        const { data: pricing } = await supabase
          .from("pricing_configs")
          .select("price_per_environment")
          .eq("platform", "browser_environment")
          .eq("is_active", true)
          .single();

        const pricePerDay = pricing?.price_per_environment || 0.50;

        // Get user credits
        const { data: userCredits } = await supabase
          .from("user_credits")
          .select("balance")
          .eq("user_id", user.id)
          .single();

        const currentBalance = userCredits?.balance || 0;

        if (currentBalance < pricePerDay) {
          throw new Error(`Saldo insuficiente. Necessário: R$ ${pricePerDay.toFixed(2)}, Disponível: R$ ${currentBalance.toFixed(2)}`);
        }

        // Get session
        const { data: session, error: sessionError } = await supabase
          .from("browser_sessions")
          .select("*")
          .eq("id", request.sessionId)
          .eq("user_id", user.id)
          .single();

        if (sessionError || !session) {
          throw new Error("Session not found");
        }

        if (session.is_installed) {
          throw new Error("Browser já está instalado");
        }

        const now = new Date();
        const nextBilling = new Date(now.getTime() + 24 * 60 * 60 * 1000);

        // Deduct credits
        const newBalance = currentBalance - pricePerDay;
        await supabase
          .from("user_credits")
          .update({ balance: newBalance, updated_at: now.toISOString() })
          .eq("user_id", user.id);

        // Record transaction
        await supabase
          .from("credit_transactions")
          .insert({
            user_id: user.id,
            amount: -pricePerDay,
            balance_after: newBalance,
            type: "debit",
            description: `Instalação de navegador: ${session.browser_name} (${session.proxy_country})`,
            reference_type: "browser_session",
            reference_id: session.id,
          });

        // Update session as installed
        await supabase
          .from("browser_sessions")
          .update({
            is_installed: true,
            installed_at: now.toISOString(),
            last_billed_at: now.toISOString(),
            next_billing_at: nextBilling.toISOString(),
            total_cost: pricePerDay,
          })
          .eq("id", request.sessionId);

        console.log(`[Browser Session] Installed ${request.sessionId}, charged R$ ${pricePerDay}`);

        result = {
          success: true,
          message: "Navegador instalado com sucesso",
          charged: pricePerDay,
          newBalance: newBalance,
          nextBillingAt: nextBilling.toISOString(),
        };
        break;
      }

      case "uninstall": {
        if (!request.sessionId) {
          throw new Error("Missing sessionId");
        }

        const { data: session } = await supabase
          .from("browser_sessions")
          .select("*, proxy_pool(assigned_accounts)")
          .eq("id", request.sessionId)
          .eq("user_id", user.id)
          .single();

        if (!session) {
          throw new Error("Session not found");
        }

        if (session.proxy_id && session.proxy_pool) {
          await supabase
            .from("proxy_pool")
            .update({ assigned_accounts: Math.max(0, (session.proxy_pool.assigned_accounts || 1) - 1) })
            .eq("id", session.proxy_id);
        }

        await supabase
          .from("browser_sessions")
          .delete()
          .eq("id", request.sessionId);

        console.log(`[Browser Session] Uninstalled session ${request.sessionId}`);

        result = {
          success: true,
          message: "Navegador desinstalado com sucesso",
        };
        break;
      }

      case "get_pricing": {
        const { data: pricing } = await supabase
          .from("pricing_configs")
          .select("price_per_environment")
          .eq("platform", "browser_environment")
          .eq("is_active", true)
          .single();

        result = {
          success: true,
          pricePerDay: pricing?.price_per_environment || 0.50,
        };
        break;
      }

      default:
        throw new Error(`Unknown action: ${request.action}`);
    }

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("[Browser Session] Error:", error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : "Unknown error" 
      }),
      {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});

// Generate launch command based on browser type
function generateLaunchCommand(session: any, proxy: any): string {
  const proxyArg = proxy 
    ? `--proxy-server="${proxy.proxy_type}://${proxy.host}:${proxy.port}"`
    : "";
  
  const userAgentArg = `--user-agent="${session.user_agent}"`;
  const windowSize = session.session_data?.resolution?.replace("x", ",") || "1920,1080";
  
  const commands: Record<string, string> = {
    chrome: `google-chrome ${proxyArg} ${userAgentArg} --window-size=${windowSize} --disable-blink-features=AutomationControlled`,
    firefox: `firefox ${proxy ? `--proxy-server=${proxy.host}:${proxy.port}` : ""} --width=${windowSize.split(",")[0]} --height=${windowSize.split(",")[1]}`,
    edge: `msedge ${proxyArg} ${userAgentArg} --window-size=${windowSize}`,
    chromium: `chromium ${proxyArg} ${userAgentArg} --window-size=${windowSize}`,
    brave: `brave ${proxyArg} ${userAgentArg} --window-size=${windowSize}`,
    opera: `opera ${proxyArg} ${userAgentArg}`,
    vivaldi: `vivaldi ${proxyArg} ${userAgentArg}`,
  };

  return commands[session.browser_type] || commands.chrome;
}
