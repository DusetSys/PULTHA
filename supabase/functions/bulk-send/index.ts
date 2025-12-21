import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface BulkSendRequest {
  campaignId: string;
  delaySeconds?: number;
  maxPerHour?: number;
  maxPerDay?: number;
}

interface Contact {
  id: string;
  name: string | null;
  phone: string | null;
  username: string | null;
}

interface Campaign {
  id: string;
  name: string;
  platform: string;
  message_content: string;
  media_url: string | null;
  media_type: string | null;
  list_id: string | null;
  user_id: string;
  sends_today: number;
  sends_this_hour: number;
  last_hour_reset: string;
  last_day_reset: string;
  max_sends_per_hour: number;
  max_sends_per_day: number;
  retry_failed: boolean;
  max_retries: number;
}

// Get system configs
async function getConfigs(supabase: any): Promise<Record<string, string>> {
  const { data, error } = await supabase
    .from("system_configs")
    .select("key, value");

  if (error) {
    console.error("Error fetching configs:", error);
    return {};
  }

  const configs: Record<string, string> = {};
  data?.forEach((config: { key: string; value: string }) => {
    configs[config.key] = config.value || "";
  });

  return configs;
}

// Send WhatsApp message
async function sendWhatsAppMessage(
  phone: string,
  message: string,
  accessToken: string,
  phoneNumberId: string,
  mediaUrl?: string | null,
  mediaType?: string | null
): Promise<{ success: boolean; error?: string }> {
  try {
    const formattedPhone = phone.replace(/\D/g, "");
    console.log(`[Bulk Send] Sending WhatsApp to ${formattedPhone}`);

    let body: Record<string, unknown>;

    if (mediaUrl && mediaType) {
      const mediaTypeMap: Record<string, string> = {
        image: "image",
        video: "video",
        document: "document",
      };

      body = {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: formattedPhone,
        type: mediaTypeMap[mediaType] || "image",
        [mediaTypeMap[mediaType] || "image"]: {
          link: mediaUrl,
          caption: message,
        },
      };
    } else {
      body = {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: formattedPhone,
        type: "text",
        text: { body: message },
      };
    }

    const response = await fetch(
      `https://graph.facebook.com/v18.0/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      }
    );

    const result = await response.json();

    if (!response.ok) {
      console.error("[Bulk Send] WhatsApp API error:", result);
      return {
        success: false,
        error: result.error?.message || "WhatsApp API error",
      };
    }

    return { success: true };
  } catch (error) {
    console.error("[Bulk Send] WhatsApp send error:", error);
    return { success: false, error: String(error) };
  }
}

// Send Telegram message
async function sendTelegramMessage(
  chatId: string,
  message: string,
  botToken: string,
  mediaUrl?: string | null,
  mediaType?: string | null
): Promise<{ success: boolean; error?: string }> {
  try {
    console.log(`[Bulk Send] Sending Telegram to ${chatId}`);

    let endpoint: string;
    let body: Record<string, unknown>;

    if (mediaUrl && mediaType) {
      const endpoints: Record<string, string> = {
        image: "sendPhoto",
        video: "sendVideo",
        document: "sendDocument",
      };

      const mediaFields: Record<string, string> = {
        image: "photo",
        video: "video",
        document: "document",
      };

      endpoint = endpoints[mediaType] || "sendPhoto";
      body = {
        chat_id: chatId,
        [mediaFields[mediaType] || "photo"]: mediaUrl,
        caption: message,
        parse_mode: "HTML",
      };
    } else {
      endpoint = "sendMessage";
      body = {
        chat_id: chatId,
        text: message,
        parse_mode: "HTML",
      };
    }

    const response = await fetch(
      `https://api.telegram.org/bot${botToken}/${endpoint}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      }
    );

    const result = await response.json();

    if (!result.ok) {
      console.error("[Bulk Send] Telegram API error:", result);
      return {
        success: false,
        error: result.description || "Telegram API error",
      };
    }

    return { success: true };
  } catch (error) {
    console.error("[Bulk Send] Telegram send error:", error);
    return { success: false, error: String(error) };
  }
}

// Log campaign message with account info
async function logCampaignMessage(
  supabase: any,
  campaignId: string,
  contactId: string,
  status: string,
  errorMessage?: string,
  accountId?: string,
  accountName?: string
) {
  await supabase.from("campaign_logs").insert({
    campaign_id: campaignId,
    contact_id: contactId,
    status,
    error_message: errorMessage,
    account_id: accountId || null,
    account_name: accountName || "API Oficial",
  });
}

// Update session progress
async function updateSessionProgress(
  supabase: any,
  sessionId: string,
  totalSent: number,
  totalFailed: number,
  status: string,
  logEntry?: { timestamp: string; type: string; message: string }
) {
  const updates: Record<string, unknown> = {
    total_sent: totalSent,
    total_failed: totalFailed,
    status,
    updated_at: new Date().toISOString(),
    last_activity_at: new Date().toISOString(),
  };

  if (status === "completed") {
    updates.completed_at = new Date().toISOString();
  }

  await supabase.from("send_sessions").update(updates).eq("id", sessionId);
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  try {
    const { campaignId, delaySeconds = 5, maxPerHour = 60, maxPerDay = 500 }: BulkSendRequest = await req.json();

    if (!campaignId) {
      return new Response(
        JSON.stringify({ success: false, error: "campaignId é obrigatório" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`[Bulk Send] Starting bulk send for campaign ${campaignId}`);

    // Get campaign
    const { data: campaign, error: campaignError } = await supabase
      .from("campaigns")
      .select("*")
      .eq("id", campaignId)
      .single();

    if (campaignError || !campaign) {
      console.error("[Bulk Send] Campaign not found:", campaignError);
      return new Response(
        JSON.stringify({ success: false, error: "Campanha não encontrada" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!campaign.message_content) {
      return new Response(
        JSON.stringify({ success: false, error: "Campanha sem mensagem configurada" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!campaign.list_id) {
      return new Response(
        JSON.stringify({ success: false, error: "Campanha sem lista de contatos" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get contacts from list
    const { data: members } = await supabase
      .from("contact_list_members")
      .select("contact_id")
      .eq("list_id", campaign.list_id);

    if (!members || members.length === 0) {
      return new Response(
        JSON.stringify({ success: false, error: "Lista de contatos vazia" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const contactIds = members.map((m: { contact_id: string }) => m.contact_id);

    const { data: contacts } = await supabase
      .from("contacts")
      .select("id, name, phone, username")
      .in("id", contactIds);

    if (!contacts || contacts.length === 0) {
      return new Response(
        JSON.stringify({ success: false, error: "Nenhum contato encontrado" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Filter valid contacts
    const validContacts = contacts.filter((c: Contact) => {
      if (campaign.platform === "whatsapp") {
        return c.phone && c.phone.length >= 10;
      }
      if (campaign.platform === "telegram") {
        return c.username || c.phone;
      }
      return true;
    });

    console.log(`[Bulk Send] Found ${validContacts.length} valid contacts`);

    // Get already sent contacts (to skip them)
    const { data: existingLogs } = await supabase
      .from("campaign_logs")
      .select("contact_id")
      .eq("campaign_id", campaignId)
      .eq("status", "sent");

    const sentContactIds = new Set((existingLogs || []).map((l: { contact_id: string }) => l.contact_id));
    const pendingContacts = validContacts.filter((c: Contact) => !sentContactIds.has(c.id));

    console.log(`[Bulk Send] ${pendingContacts.length} contacts pending (${sentContactIds.size} already sent)`);

    if (pendingContacts.length === 0) {
      // All contacts already sent
      await supabase.from("campaigns").update({
        status: "completed",
        completed_at: new Date().toISOString(),
      }).eq("id", campaignId);

      return new Response(
        JSON.stringify({ 
          success: true, 
          message: "Todos os contatos já foram enviados",
          totalSent: sentContactIds.size,
          totalPending: 0 
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get configs
    const configs = await getConfigs(supabase);

    // Update campaign status to running
    await supabase.from("campaigns").update({
      status: "running",
      started_at: new Date().toISOString(),
      total_contacts: validContacts.length,
    }).eq("id", campaignId);

    // Create or get send session
    let sessionId: string;
    const { data: existingSession } = await supabase
      .from("send_sessions")
      .select("id")
      .eq("campaign_id", campaignId)
      .in("status", ["idle", "paused", "running"])
      .single();

    if (existingSession) {
      sessionId = existingSession.id;
      await supabase.from("send_sessions").update({
        status: "running",
        started_at: new Date().toISOString(),
      }).eq("id", sessionId);
    } else {
      const { data: newSession } = await supabase
        .from("send_sessions")
        .insert({
          campaign_id: campaignId,
          platform: campaign.platform,
          user_id: campaign.user_id,
          status: "running",
          total_to_send: pendingContacts.length,
          total_sent: 0,
          total_failed: 0,
          started_at: new Date().toISOString(),
          settings: { delay: delaySeconds, maxPerHour, maxPerDay },
        })
        .select("id")
        .single();
      
      sessionId = newSession?.id;
    }

    // Process contacts in background
    const backgroundTask = async () => {
      let totalSent = sentContactIds.size;
      let totalFailed = campaign.failed_count || 0;
      let sendsThisHour = campaign.sends_this_hour || 0;
      let sendsToday = campaign.sends_today || 0;
      const startTime = Date.now();

      console.log(`[Bulk Send] Starting background processing of ${pendingContacts.length} contacts`);

      for (let i = 0; i < pendingContacts.length; i++) {
        const contact = pendingContacts[i] as Contact;
        
        // Check hourly limit
        if (sendsThisHour >= maxPerHour) {
          console.log(`[Bulk Send] Hourly limit reached (${maxPerHour}), pausing...`);
          await updateSessionProgress(supabase, sessionId, totalSent, totalFailed, "paused");
          await supabase.from("campaigns").update({ status: "paused" }).eq("id", campaignId);
          break;
        }

        // Check daily limit
        if (sendsToday >= maxPerDay) {
          console.log(`[Bulk Send] Daily limit reached (${maxPerDay}), pausing...`);
          await updateSessionProgress(supabase, sessionId, totalSent, totalFailed, "paused");
          await supabase.from("campaigns").update({ status: "paused" }).eq("id", campaignId);
          break;
        }

        // Personalize message
        const personalizedMessage = campaign.message_content
          .replace(/\{nome\}/gi, contact.name || "")
          .replace(/\{telefone\}/gi, contact.phone || "")
          .replace(/\{username\}/gi, contact.username || "");

        let result: { success: boolean; error?: string } = { success: false };

        try {
          if (campaign.platform === "whatsapp") {
            const accessToken = configs["whatsapp_access_token"];
            const phoneNumberId = configs["whatsapp_phone_number_id"];

            if (accessToken && phoneNumberId && contact.phone) {
              result = await sendWhatsAppMessage(
                contact.phone,
                personalizedMessage,
                accessToken,
                phoneNumberId,
                campaign.media_url,
                campaign.media_type
              );
            } else {
              result = { success: false, error: "WhatsApp não configurado ou telefone inválido" };
            }
          } else if (campaign.platform === "telegram") {
            const botToken = configs["telegram_bot_token"];
            const chatId = contact.username || contact.phone;

            if (botToken && chatId) {
              result = await sendTelegramMessage(
                chatId,
                personalizedMessage,
                botToken,
                campaign.media_url,
                campaign.media_type
              );
            } else {
              result = { success: false, error: "Telegram não configurado ou chat ID inválido" };
            }
          }

          // Log result with account info
          await logCampaignMessage(
            supabase,
            campaignId,
            contact.id,
            result.success ? "sent" : "failed",
            result.error,
            undefined, // accountId - using API oficial
            "API Oficial"
          );

          if (result.success) {
            totalSent++;
            sendsThisHour++;
            sendsToday++;
            console.log(`[Bulk Send] ✅ Sent to ${contact.name || contact.phone} (${i + 1}/${pendingContacts.length})`);
          } else {
            totalFailed++;
            console.log(`[Bulk Send] ❌ Failed to ${contact.name || contact.phone}: ${result.error}`);
          }

          // Update progress every 5 messages
          if ((i + 1) % 5 === 0 || i === pendingContacts.length - 1) {
            await updateSessionProgress(supabase, sessionId, totalSent, totalFailed, "running");
            await supabase.from("campaigns").update({
              sent_count: totalSent,
              failed_count: totalFailed,
              sends_this_hour: sendsThisHour,
              sends_today: sendsToday,
            }).eq("id", campaignId);
          }

        } catch (error) {
          console.error(`[Bulk Send] Error sending to ${contact.phone}:`, error);
          totalFailed++;
          await logCampaignMessage(supabase, campaignId, contact.id, "failed", String(error), undefined, "API Oficial");
        }

        // Delay between messages
        if (i < pendingContacts.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, delaySeconds * 1000));
        }
      }

      // Complete
      const elapsedSeconds = Math.round((Date.now() - startTime) / 1000);
      console.log(`[Bulk Send] Completed in ${elapsedSeconds}s - Sent: ${totalSent}, Failed: ${totalFailed}`);

      await updateSessionProgress(supabase, sessionId, totalSent, totalFailed, "completed");
      await supabase.from("campaigns").update({
        status: "completed",
        completed_at: new Date().toISOString(),
        sent_count: totalSent,
        failed_count: totalFailed,
      }).eq("id", campaignId);

      // Create completion notification
      await supabase.from("notifications").insert({
        user_id: campaign.user_id,
        type: "success",
        title: "Disparo concluído",
        message: `Campanha "${campaign.name}" finalizada: ${totalSent} enviados, ${totalFailed} falhas`,
        data: { campaign_id: campaignId, sent: totalSent, failed: totalFailed },
      });
    };

    // Start background task
    (globalThis as any).EdgeRuntime?.waitUntil?.(backgroundTask()) ?? backgroundTask();

    return new Response(
      JSON.stringify({
        success: true,
        message: "Disparo automático iniciado",
        totalContacts: pendingContacts.length,
        sessionId,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("[Bulk Send] Error:", error);
    return new Response(
      JSON.stringify({ success: false, error: String(error) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
