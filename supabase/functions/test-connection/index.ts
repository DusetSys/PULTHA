import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface TestConnectionRequest {
  platform: "whatsapp" | "telegram";
}

async function getConfigs(supabase: any): Promise<Record<string, string>> {
  const { data, error } = await supabase
    .from("system_configs")
    .select("key, value");

  if (error) {
    console.error("Error fetching configs:", error);
    throw new Error("Failed to fetch system configurations");
  }

  const configs: Record<string, string> = {};
  data?.forEach((config: { key: string; value: string }) => {
    configs[config.key] = config.value || "";
  });

  return configs;
}

async function testWhatsApp(accessToken: string, phoneNumberId: string): Promise<{ success: boolean; error?: string; details?: string }> {
  try {
    if (!accessToken || !phoneNumberId) {
      return { success: false, error: "Credenciais não configuradas" };
    }

    console.log("Testing WhatsApp connection...");
    
    // Test by getting phone number info
    const response = await fetch(
      `https://graph.facebook.com/v18.0/${phoneNumberId}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    const result = await response.json();

    if (!response.ok) {
      console.error("WhatsApp test error:", result);
      return {
        success: false,
        error: result.error?.message || "Erro na API do WhatsApp",
        details: result.error?.error_user_msg || JSON.stringify(result.error),
      };
    }

    console.log("WhatsApp test success:", result);
    return {
      success: true,
      details: `Número verificado: ${result.verified_name || result.display_phone_number || phoneNumberId}`,
    };
  } catch (error) {
    console.error("WhatsApp test exception:", error);
    return { success: false, error: String(error) };
  }
}

async function testTelegram(botToken: string): Promise<{ success: boolean; error?: string; details?: string }> {
  try {
    if (!botToken) {
      return { success: false, error: "Token do bot não configurado" };
    }

    console.log("Testing Telegram connection...");

    const response = await fetch(
      `https://api.telegram.org/bot${botToken}/getMe`,
      {
        method: "GET",
      }
    );

    const result = await response.json();

    if (!result.ok) {
      console.error("Telegram test error:", result);
      return {
        success: false,
        error: result.description || "Erro na API do Telegram",
      };
    }

    console.log("Telegram test success:", result);
    return {
      success: true,
      details: `Bot conectado: @${result.result.username} (${result.result.first_name})`,
    };
  } catch (error) {
    console.error("Telegram test exception:", error);
    return { success: false, error: String(error) };
  }
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { platform }: TestConnectionRequest = await req.json();

    console.log(`Testing connection for platform: ${platform}`);

    const configs = await getConfigs(supabase);

    let result: { success: boolean; error?: string; details?: string };

    if (platform === "whatsapp") {
      result = await testWhatsApp(
        configs["whatsapp_access_token"],
        configs["whatsapp_phone_number_id"]
      );
    } else if (platform === "telegram") {
      result = await testTelegram(configs["telegram_bot_token"]);
    } else {
      throw new Error(`Plataforma não suportada: ${platform}`);
    }

    return new Response(JSON.stringify(result), {
      status: result.success ? 200 : 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error in test-connection function:", error);
    return new Response(
      JSON.stringify({ success: false, error: String(error) }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
