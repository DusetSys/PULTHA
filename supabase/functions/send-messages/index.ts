import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface SendMessageRequest {
  campaignId: string;
  contactId: string;
  platform: "whatsapp" | "telegram";
  phone?: string;
  username?: string;
  message: string;
}

interface SystemConfig {
  key: string;
  value: string;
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
  data?.forEach((config: SystemConfig) => {
    configs[config.key] = config.value || "";
  });

  return configs;
}

async function sendWhatsAppMessage(
  phone: string,
  message: string,
  accessToken: string,
  phoneNumberId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    // Format phone number (remove special chars, ensure country code)
    const formattedPhone = phone.replace(/\D/g, "");
    
    console.log(`Sending WhatsApp message to ${formattedPhone}`);

    const response = await fetch(
      `https://graph.facebook.com/v18.0/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: formattedPhone,
          type: "text",
          text: { body: message },
        }),
      }
    );

    const result = await response.json();

    if (!response.ok) {
      console.error("WhatsApp API error:", result);
      return {
        success: false,
        error: result.error?.message || "WhatsApp API error",
      };
    }

    console.log("WhatsApp message sent successfully:", result);
    return { success: true };
  } catch (error) {
    console.error("WhatsApp send error:", error);
    return { success: false, error: String(error) };
  }
}

async function sendTelegramMessage(
  chatId: string,
  message: string,
  botToken: string
): Promise<{ success: boolean; error?: string }> {
  try {
    console.log(`Sending Telegram message to ${chatId}`);

    const response = await fetch(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          chat_id: chatId,
          text: message,
          parse_mode: "HTML",
        }),
      }
    );

    const result = await response.json();

    if (!result.ok) {
      console.error("Telegram API error:", result);
      return {
        success: false,
        error: result.description || "Telegram API error",
      };
    }

    console.log("Telegram message sent successfully:", result);
    return { success: true };
  } catch (error) {
    console.error("Telegram send error:", error);
    return { success: false, error: String(error) };
  }
}

async function logCampaignMessage(
  supabase: any,
  campaignId: string,
  contactId: string,
  status: string,
  errorMessage?: string
) {
  const { error } = await supabase.from("campaign_logs").insert({
    campaign_id: campaignId,
    contact_id: contactId,
    status,
    error_message: errorMessage,
  });

  if (error) {
    console.error("Error logging campaign message:", error);
  }
}

async function updateCampaignStats(
  supabase: any,
  campaignId: string,
  success: boolean
) {
  const { data: campaign } = await supabase
    .from("campaigns")
    .select("sent_count, failed_count")
    .eq("id", campaignId)
    .single();

  if (campaign) {
    const updates = success
      ? { sent_count: (campaign.sent_count || 0) + 1 }
      : { failed_count: (campaign.failed_count || 0) + 1 };

    await supabase.from("campaigns").update(updates).eq("id", campaignId);
  }
}

serve(async (req: Request) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { campaignId, contactId, platform, phone, username, message }: SendMessageRequest =
      await req.json();

    console.log(`Processing message for campaign ${campaignId}, contact ${contactId}, platform ${platform}`);

    // Get system configs
    const configs = await getConfigs(supabase);

    let result: { success: boolean; error?: string };

    if (platform === "whatsapp") {
      const accessToken = configs["whatsapp_access_token"];
      const phoneNumberId = configs["whatsapp_phone_number_id"];

      if (!accessToken || !phoneNumberId) {
        throw new Error("WhatsApp API credentials not configured");
      }

      if (!phone) {
        throw new Error("Phone number is required for WhatsApp");
      }

      result = await sendWhatsAppMessage(phone, message, accessToken, phoneNumberId);
    } else if (platform === "telegram") {
      const botToken = configs["telegram_bot_token"];

      if (!botToken) {
        throw new Error("Telegram Bot token not configured");
      }

      // For Telegram, we need the chat_id (username or numeric ID)
      const chatId = username || phone;
      if (!chatId) {
        throw new Error("Chat ID (username or phone) is required for Telegram");
      }

      result = await sendTelegramMessage(chatId, message, botToken);
    } else {
      throw new Error(`Unsupported platform: ${platform}`);
    }

    // Log the result
    await logCampaignMessage(
      supabase,
      campaignId,
      contactId,
      result.success ? "sent" : "failed",
      result.error
    );

    // Update campaign stats
    await updateCampaignStats(supabase, campaignId, result.success);

    return new Response(
      JSON.stringify({
        success: result.success,
        error: result.error,
      }),
      {
        status: result.success ? 200 : 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in send-messages function:", error);
    return new Response(
      JSON.stringify({ success: false, error: String(error) }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
