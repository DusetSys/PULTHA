import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface SessionRequest {
  action: "create" | "update" | "status" | "destroy";
  accountId: string;
  platform: string;
  sessionData?: {
    cookies?: string;
    localStorage?: Record<string, string>;
    userAgent?: string;
    fingerprint?: string;
    proxyConfig?: {
      type: string;
      host: string;
      port: string;
      username?: string;
      password?: string;
    };
  };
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

    const body: SessionRequest = await req.json();
    const { action, accountId, platform, sessionData } = body;

    console.log(`Automation session action: ${action} for ${platform} account ${accountId}`);

    // Get current account data
    const { data: account, error: accountError } = await supabase
      .from("social_accounts")
      .select("*")
      .eq("id", accountId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (accountError || !account) {
      return new Response(JSON.stringify({ error: "Conta não encontrada" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let result: Record<string, unknown> = {};

    switch (action) {
      case "create": {
        // Generate a unique session with browser fingerprint
        const fingerprint = generateFingerprint();
        const userAgent = generateUserAgent(platform);
        
        const newMetadata = {
          ...account.metadata,
          automation_session: {
            active: true,
            created_at: new Date().toISOString(),
            fingerprint,
            user_agent: userAgent,
            cookies: sessionData?.cookies || null,
            local_storage: sessionData?.localStorage || {},
            last_activity: new Date().toISOString(),
          },
        };

        await supabase
          .from("social_accounts")
          .update({ metadata: newMetadata, is_verified: false })
          .eq("id", accountId);

        result = {
          success: true,
          message: "Sessão de automação criada",
          session: {
            fingerprint,
            userAgent,
            proxyConfig: account.metadata?.proxy_host ? {
              type: account.metadata.proxy_type,
              host: account.metadata.proxy_host,
              port: account.metadata.proxy_port,
              username: account.metadata.proxy_username,
              password: account.metadata.proxy_password,
            } : null,
          },
        };
        break;
      }

      case "update": {
        // Update session with new data (cookies, localStorage after login)
        const currentSession = account.metadata?.automation_session || {};
        
        const updatedMetadata = {
          ...account.metadata,
          automation_session: {
            ...currentSession,
            cookies: sessionData?.cookies || currentSession.cookies,
            local_storage: sessionData?.localStorage || currentSession.local_storage,
            last_activity: new Date().toISOString(),
            login_verified: true,
          },
        };

        await supabase
          .from("social_accounts")
          .update({ 
            metadata: updatedMetadata, 
            is_verified: true,
            is_active: true,
          })
          .eq("id", accountId);

        result = {
          success: true,
          message: "Sessão atualizada com sucesso",
          verified: true,
        };
        break;
      }

      case "status": {
        const session = account.metadata?.automation_session;
        
        result = {
          success: true,
          hasSession: !!session?.active,
          isVerified: account.is_verified,
          lastActivity: session?.last_activity,
          fingerprint: session?.fingerprint,
          proxyConfigured: !!account.metadata?.proxy_host,
        };
        break;
      }

      case "destroy": {
        const cleanedMetadata = {
          ...account.metadata,
          automation_session: null,
        };

        await supabase
          .from("social_accounts")
          .update({ 
            metadata: cleanedMetadata, 
            is_verified: false,
            is_active: false,
          })
          .eq("id", accountId);

        result = {
          success: true,
          message: "Sessão destruída",
        };
        break;
      }

      default:
        return new Response(JSON.stringify({ error: "Ação inválida" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
    }

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Error in automation session:", error);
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

// Generate unique browser fingerprint
function generateFingerprint(): string {
  const screenResolutions = ["1920x1080", "1366x768", "1536x864", "2560x1440", "1440x900"];
  const timezones = ["America/Sao_Paulo", "America/New_York", "Europe/London", "Asia/Tokyo"];
  const languages = ["pt-BR", "en-US", "es-ES"];
  
  return JSON.stringify({
    screen: screenResolutions[Math.floor(Math.random() * screenResolutions.length)],
    timezone: timezones[Math.floor(Math.random() * timezones.length)],
    language: languages[Math.floor(Math.random() * languages.length)],
    colorDepth: 24,
    deviceMemory: [4, 8, 16][Math.floor(Math.random() * 3)],
    hardwareConcurrency: [4, 8, 12, 16][Math.floor(Math.random() * 4)],
    platform: "Win32",
    webglVendor: "Google Inc. (NVIDIA)",
    webglRenderer: "ANGLE (NVIDIA, NVIDIA GeForce GTX 1650 Direct3D11 vs_5_0 ps_5_0)",
    canvas: Math.random().toString(36).substring(7),
  });
}

// Generate platform-specific user agent
function generateUserAgent(platform: string): string {
  const chromeVersions = ["120.0.6099.130", "121.0.6167.85", "122.0.6261.57"];
  const chromeVersion = chromeVersions[Math.floor(Math.random() * chromeVersions.length)];
  
  const userAgents: Record<string, string[]> = {
    telegram: [
      `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeVersion} Safari/537.36`,
      `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeVersion} Safari/537.36`,
    ],
    instagram: [
      `Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1`,
      `Mozilla/5.0 (Linux; Android 14; SM-G998B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeVersion} Mobile Safari/537.36`,
    ],
    facebook: [
      `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeVersion} Safari/537.36`,
      `Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeVersion} Mobile Safari/537.36`,
    ],
    twitter: [
      `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeVersion} Safari/537.36`,
      `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeVersion} Safari/537.36`,
    ],
    tiktok: [
      `Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1`,
      `Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeVersion} Mobile Safari/537.36`,
    ],
    youtube: [
      `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeVersion} Safari/537.36`,
      `Mozilla/5.0 (Linux; Android 14; Pixel 8 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeVersion} Mobile Safari/537.36`,
    ],
  };
  
  const agents = userAgents[platform] || userAgents.telegram;
  return agents[Math.floor(Math.random() * agents.length)];
}
