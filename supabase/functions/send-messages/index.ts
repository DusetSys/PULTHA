import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

interface SendMessageRequest {
  campaignId?: string;
  contactId?: string;
  platform: "whatsapp" | "telegram";
  phone?: string;
  username?: string;
  message: string;
  mediaUrl?: string;
  mediaType?: "image" | "video" | "document";
  isRetry?: boolean;
  // For direct sending (without campaign)
  accountId?: string;
  campaignName?: string;
}

interface SystemConfig {
  key: string;
  value: string;
}

interface Campaign {
  max_sends_per_hour: number;
  max_sends_per_day: number;
  sends_today: number;
  sends_this_hour: number;
  last_hour_reset: string;
  last_day_reset: string;
  retry_failed: boolean;
  max_retries: number;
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

async function checkAndUpdateLimits(supabase: any, campaignId: string): Promise<{ allowed: boolean; reason?: string }> {
  const { data: campaign, error } = await supabase
    .from("campaigns")
    .select("max_sends_per_hour, max_sends_per_day, sends_today, sends_this_hour, last_hour_reset, last_day_reset")
    .eq("id", campaignId)
    .single();

  if (error || !campaign) {
    console.error("Error fetching campaign limits:", error);
    return { allowed: false, reason: "Campaign not found" };
  }

  const now = new Date();
  const lastHourReset = new Date(campaign.last_hour_reset);
  const lastDayReset = new Date(campaign.last_day_reset);

  let sendsThisHour = campaign.sends_this_hour || 0;
  let sendsToday = campaign.sends_today || 0;
  let needsUpdate = false;
  const updates: Record<string, unknown> = {};

  // Reset hourly counter if an hour has passed
  if (now.getTime() - lastHourReset.getTime() >= 3600000) {
    sendsThisHour = 0;
    updates.sends_this_hour = 0;
    updates.last_hour_reset = now.toISOString();
    needsUpdate = true;
    console.log("Hourly limit reset");
  }

  // Reset daily counter if a day has passed
  if (now.getTime() - lastDayReset.getTime() >= 86400000) {
    sendsToday = 0;
    updates.sends_today = 0;
    updates.last_day_reset = now.toISOString();
    needsUpdate = true;
    console.log("Daily limit reset");
  }

  // Check limits
  if (sendsThisHour >= (campaign.max_sends_per_hour || 60)) {
    return { allowed: false, reason: `Limite por hora atingido (${campaign.max_sends_per_hour}/hora)` };
  }

  if (sendsToday >= (campaign.max_sends_per_day || 500)) {
    return { allowed: false, reason: `Limite diário atingido (${campaign.max_sends_per_day}/dia)` };
  }

  // Increment counters
  updates.sends_this_hour = sendsThisHour + 1;
  updates.sends_today = sendsToday + 1;

  await supabase.from("campaigns").update(updates).eq("id", campaignId);

  return { allowed: true };
}

async function createNotification(
  supabase: any,
  userId: string,
  type: string,
  title: string,
  message: string,
  data: Record<string, unknown> = {}
): Promise<void> {
  const { error } = await supabase.from("notifications").insert({
    user_id: userId,
    type,
    title,
    message,
    data,
  });

  if (error) {
    console.error("Error creating notification:", error);
  } else {
    console.log(`Notification created for user ${userId}: ${title}`);
  }
}

async function sendEmailNotification(
  userEmail: string,
  contactName: string,
  campaignName: string,
  errorMessage: string,
  retryCount: number
): Promise<void> {
  if (!RESEND_API_KEY) {
    console.log("RESEND_API_KEY not configured, skipping email notification");
    return;
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "BADARO System <onboarding@resend.dev>",
        to: [userEmail],
        subject: `⚠️ Falha definitiva no envio - Campanha "${campaignName}"`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%); padding: 20px; border-radius: 8px 8px 0 0;">
              <h1 style="color: white; margin: 0; font-size: 24px;">⚠️ Falha Definitiva no Envio</h1>
            </div>
            <div style="background: #1a1a2e; padding: 30px; border-radius: 0 0 8px 8px; color: #e0e0e0;">
              <p style="margin-bottom: 20px;">Uma mensagem não pôde ser entregue após todas as tentativas de reenvio.</p>
              
              <div style="background: #252540; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
                <p style="margin: 0 0 10px 0;"><strong style="color: #a78bfa;">Campanha:</strong> ${campaignName}</p>
                <p style="margin: 0 0 10px 0;"><strong style="color: #a78bfa;">Contato:</strong> ${contactName}</p>
                <p style="margin: 0 0 10px 0;"><strong style="color: #a78bfa;">Tentativas:</strong> ${retryCount}</p>
                <p style="margin: 0;"><strong style="color: #a78bfa;">Erro:</strong> <span style="color: #f87171;">${errorMessage}</span></p>
              </div>
              
              <p style="color: #9ca3af; font-size: 14px;">
                Você pode tentar reenviar manualmente acessando a página de Retries no sistema BADARO.
              </p>
            </div>
            <div style="text-align: center; padding: 20px; color: #6b7280; font-size: 12px;">
              <p>Este é um email automático do sistema BADARO.</p>
            </div>
          </div>
        `,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error("Error sending email notification:", errorData);
    } else {
      console.log(`Email notification sent to ${userEmail}`);
    }
  } catch (error) {
    console.error("Failed to send email notification:", error);
  }
}

async function scheduleRetry(
  supabase: any,
  campaignId: string,
  contactId: string,
  errorMessage: string,
  maxRetries: number,
  userId: string,
  contactName: string,
  campaignName: string
): Promise<void> {
  // Check if there's already a retry entry
  const { data: existing } = await supabase
    .from("campaign_retries")
    .select("id, retry_count")
    .eq("campaign_id", campaignId)
    .eq("contact_id", contactId)
    .single();

  const retryCount = existing?.retry_count || 0;

  if (retryCount >= maxRetries) {
    console.log(`Max retries (${maxRetries}) reached for contact ${contactId}`);
    if (existing) {
      await supabase
        .from("campaign_retries")
        .update({ status: "failed", last_error: errorMessage })
        .eq("id", existing.id);
    }

    // Create in-app notification for definitive failure
    await createNotification(
      supabase,
      userId,
      "error",
      "Falha definitiva no envio",
      `Mensagem para ${contactName || "contato"} na campanha "${campaignName}" falhou após ${maxRetries} tentativas. Erro: ${errorMessage}`,
      {
        campaign_id: campaignId,
        contact_id: contactId,
        error: errorMessage,
        retry_count: retryCount,
      }
    );

    // Get user email for email notification
    const { data: profile } = await supabase
      .from("profiles")
      .select("email")
      .eq("id", userId)
      .single();

    if (profile?.email) {
      await sendEmailNotification(
        profile.email,
        contactName,
        campaignName,
        errorMessage,
        retryCount
      );
    }

    return;
  }

  // Calculate next retry time with exponential backoff (5min, 15min, 45min)
  const delayMinutes = Math.pow(3, retryCount) * 5;
  const nextRetryAt = new Date(Date.now() + delayMinutes * 60000);

  if (existing) {
    await supabase
      .from("campaign_retries")
      .update({
        retry_count: retryCount + 1,
        last_error: errorMessage,
        next_retry_at: nextRetryAt.toISOString(),
        status: "pending",
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id);
  } else {
    await supabase.from("campaign_retries").insert({
      campaign_id: campaignId,
      contact_id: contactId,
      retry_count: 1,
      last_error: errorMessage,
      next_retry_at: nextRetryAt.toISOString(),
      status: "pending",
    });
  }

  console.log(`Retry scheduled for contact ${contactId} at ${nextRetryAt.toISOString()}`);
}

async function sendWhatsAppMessage(
  phone: string,
  message: string,
  accessToken: string,
  phoneNumberId: string,
  mediaUrl?: string,
  mediaType?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const formattedPhone = phone.replace(/\D/g, "");
    console.log(`Sending WhatsApp message to ${formattedPhone}`);

    let body: Record<string, unknown>;

    if (mediaUrl && mediaType) {
      // Send media message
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
      // Send text message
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
  botToken: string,
  mediaUrl?: string,
  mediaType?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    console.log(`Sending Telegram message to ${chatId}`);

    let endpoint: string;
    let body: Record<string, unknown>;

    if (mediaUrl && mediaType) {
      // Send media message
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
      // Send text message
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
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const requestData: SendMessageRequest = await req.json();
    const { campaignId, contactId, platform, phone, username, message, mediaUrl, mediaType, isRetry, accountId } = requestData;

    console.log(`Processing ${platform} message${campaignId ? ` for campaign ${campaignId}` : ' (direct send)'}${isRetry ? " (retry)" : ""}`);

    // Get configurations
    const configs = await getConfigs(supabase);
    let result: { success: boolean; error?: string } = { success: false };

    // DIRECT SEND MODE (without campaign - from WhatsAppPage)
    if (accountId && !campaignId) {
      console.log(`Direct send mode to ${phone} using account ${accountId}`);
      
      // Get account credentials
      const { data: account, error: accountError } = await supabase
        .from("social_accounts")
        .select("access_token, phone_number_id, bot_token, metadata, sends_today, user_id")
        .eq("id", accountId)
        .single();

      if (accountError || !account) {
        console.error("Account not found:", accountError);
        return new Response(
          JSON.stringify({ success: false, error: "Conta não encontrada" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (platform === "whatsapp") {
        const accessToken = account.access_token || configs["whatsapp_access_token"];
        const phoneNumberId = account.phone_number_id || configs["whatsapp_phone_number_id"];

        if (accessToken && phoneNumberId && phone) {
          // Use official WhatsApp Cloud API
          result = await sendWhatsAppMessage(phone, message, accessToken, phoneNumberId, mediaUrl, mediaType);
        } else {
          // Check if account is connected (via manual WhatsApp Web flow)
          const browserStatus = account.metadata?.browser_status;
          const hyperbrowserSessionId = account.metadata?.hyperbrowser_session_id;
          const isVerified = account.metadata?.is_verified;
          
          // Accept multiple valid connected statuses
          const validConnectedStatuses = ['connected', 'online', 'authenticated', 'active', 'ready'];
          const isManuallyConnected = validConnectedStatuses.includes(browserStatus?.toLowerCase?.() || '') || isVerified === true;
          const hasHyperbrowserSession = !!hyperbrowserSessionId;
          
          // If has Hyperbrowser session, use automation
          if (hasHyperbrowserSession && isManuallyConnected) {
            console.log(`[HYPERBROWSER] Sending WhatsApp message via automation to ${phone}`);
            
            try {
              const HYPERBROWSER_API_KEY = Deno.env.get('HYPERBROWSER_API_KEY');
              
              if (!HYPERBROWSER_API_KEY) {
                throw new Error('Hyperbrowser API key not configured');
              }

              // First, validate that the session still exists
              console.log(`[HYPERBROWSER] Validating session ${hyperbrowserSessionId}...`);
              const sessionCheckResponse = await fetch(`https://api.hyperbrowser.ai/api/session/${hyperbrowserSessionId}`, {
                method: 'GET',
                headers: {
                  'x-api-key': HYPERBROWSER_API_KEY,
                },
              });
              
              if (!sessionCheckResponse.ok) {
                const sessionStatus = sessionCheckResponse.status;
                console.error(`[HYPERBROWSER] Session validation failed with status ${sessionStatus}`);
                
                // Session expired or doesn't exist - update account status
                console.log(`[HYPERBROWSER] Marking account ${accountId} as disconnected due to expired session`);
                await supabase
                  .from('social_accounts')
                  .update({
                    metadata: {
                      ...account.metadata,
                      browser_status: 'session_expired',
                      hyperbrowser_session_id: null,
                      session_expired_at: new Date().toISOString(),
                    }
                  })
                  .eq('id', accountId);
                
                result = { 
                  success: false, 
                  error: 'Sessão WhatsApp expirou. Por favor, reconecte a conta em /whatsapp/connect.' 
                };
                // Session is valid; send via Hyperbrowser Browser-Use agent (task API)
                const formattedPhone = (phone || '').replace(/\D/g, "");
                if (!formattedPhone) {
                  throw new Error('Phone number is required');
                }

                // Escape message for the prompt
                const escapedMessage = message.replace(/"/g, '\\"').replace(/\n/g, '\\n');
                
                const browserUseTask = [
                  `IMPORTANT: Follow these steps IN ORDER.`,
                  ``,
                  `1. Navigate to: https://web.whatsapp.com/send?phone=${formattedPhone}`,
                  `2. Wait up to 20 seconds for the chat interface to fully load.`,
                  `3. CHECK: Do you see a QR code or login/scan prompt?`,
                  `   - If YES: Reply EXACTLY with "SEND_FAILED: NOT_LOGGED_IN" and stop.`,
                  `   - If NO: Continue to step 4.`,
                  `4. Locate the message input field (usually at bottom of screen, with placeholder text like "Type a message").`,
                  `5. Click on the input field to focus it.`,
                  `6. Type this EXACT message (copy character by character):`,
                  `   "${escapedMessage}"`,
                  `7. Find and click the SEND button (green circle with arrow/paper plane icon on the right side of input).`,
                  `8. VERIFICATION: Wait 3-5 seconds, then look at the chat area on the right side.`,
                  `   - Find the LAST message bubble (the most recent message, usually at the bottom).`,
                  `   - Check if it contains the text you just sent: "${escapedMessage.substring(0, 50)}..."`,
                  `   - Look for a single checkmark (✓) or double checkmark (✓✓) next to your message.`,
                  `9. RESULT:`,
                  `   - If you see your message in the chat with checkmark(s): Reply EXACTLY "VERIFIED_SENT"`,
                  `   - If you see an error popup or red icon: Reply EXACTLY "SEND_FAILED: ERROR_POPUP"`,
                  `   - If you cannot find your message after 5 seconds: Reply EXACTLY "SEND_FAILED: NOT_VERIFIED"`,
                  `   - If the page shows "Phone number shared via url is invalid": Reply EXACTLY "SEND_FAILED: INVALID_NUMBER"`,
                ].join('\n');

                console.log(`[HYPERBROWSER] Starting Browser-Use task for ${formattedPhone}...`);

                const startResponse = await fetch('https://api.hyperbrowser.ai/api/task/browser-use', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    'x-api-key': HYPERBROWSER_API_KEY,
                  },
                  body: JSON.stringify({
                    task: browserUseTask,
                    sessionId: hyperbrowserSessionId,
                    keepBrowserOpen: true,
                    llm: 'gemini-2.5-flash',
                    maxSteps: 20,
                  }),
                });

                const startText = await startResponse.text();
                if (!startResponse.ok) {
                  console.error('[HYPERBROWSER] Failed to start Browser-Use task:', startText);
                  throw new Error(`Falha ao iniciar automação (${startResponse.status})`);
                }

                let started: any;
                try {
                  started = JSON.parse(startText);
                } catch {
                  console.error('[HYPERBROWSER] Non-JSON start response:', startText);
                  throw new Error('Falha ao iniciar automação (resposta inválida)');
                }

                const jobId = started?.jobId || started?.id;
                if (!jobId) {
                  console.error('[HYPERBROWSER] Browser-Use start response missing jobId:', started);
                  throw new Error('Falha ao iniciar automação (jobId ausente)');
                }

                console.log(`[HYPERBROWSER] Browser-Use task started: ${jobId}`);

                const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

                // Poll status (keep short to avoid function timeouts)
                let status = started?.status || 'pending';
                for (let attempt = 1; attempt <= 18; attempt++) {
                  await sleep(2500);

                  const statusResp = await fetch(`https://api.hyperbrowser.ai/api/task/browser-use/${jobId}/status`, {
                    method: 'GET',
                    headers: {
                      'x-api-key': HYPERBROWSER_API_KEY,
                    },
                  });

                  const statusText = await statusResp.text();
                  if (!statusResp.ok) {
                    console.warn(`[HYPERBROWSER] Status poll failed (${statusResp.status}): ${statusText.substring(0, 200)}`);
                    continue;
                  }

                  try {
                    const statusJson = JSON.parse(statusText);
                    status = statusJson?.status || status;
                  } catch {
                    console.warn('[HYPERBROWSER] Status poll returned non-JSON');
                  }

                  console.log(`[HYPERBROWSER] Browser-Use status (${attempt}/18): ${status}`);
                  if (status === 'completed' || status === 'failed') break;
                }

                // Fetch full result
                const fullResp = await fetch(`https://api.hyperbrowser.ai/api/task/browser-use/${jobId}`, {
                  method: 'GET',
                  headers: {
                    'x-api-key': HYPERBROWSER_API_KEY,
                  },
                });

                const fullText = await fullResp.text();
                if (!fullResp.ok) {
                  console.error(`[HYPERBROWSER] Failed to fetch Browser-Use result (${fullResp.status}):`, fullText);
                  throw new Error(`Automação falhou ao obter resultado (${fullResp.status})`);
                }

                let full: any;
                try {
                  full = JSON.parse(fullText);
                } catch {
                  console.error('[HYPERBROWSER] Non-JSON Browser-Use result:', fullText);
                  throw new Error('Automação falhou (resposta inválida)');
                }

                const finalResult: string = full?.data?.finalResult || '';
                const finalError: string = full?.error || '';

                console.log('[HYPERBROWSER] Browser-Use finalResult (preview):', finalResult.substring(0, 250));
                if (finalError) console.log('[HYPERBROWSER] Browser-Use error:', finalError);

                // Parse result keywords for verification
                const verifiedSent = finalResult.includes('VERIFIED_SENT');
                const sentOk = finalResult.includes('SENT_OK') || verifiedSent;
                const notLoggedIn = finalResult.includes('SEND_FAILED: NOT_LOGGED_IN') ||
                  /qr|login|log in|scan/i.test(finalResult) ||
                  /qr|login|log in|scan/i.test(finalError);
                const invalidNumber = finalResult.includes('SEND_FAILED: INVALID_NUMBER') ||
                  /invalid|inválido/i.test(finalResult);
                const notVerified = finalResult.includes('SEND_FAILED: NOT_VERIFIED');
                const errorPopup = finalResult.includes('SEND_FAILED: ERROR_POPUP');

                if (status === 'completed' && (verifiedSent || sentOk)) {
                  console.log(`[HYPERBROWSER] Message ${verifiedSent ? 'VERIFIED' : 'sent'} to ${formattedPhone}`);
                  result = { success: true };
                } else if (notLoggedIn) {
                  await supabase
                    .from('social_accounts')
                    .update({
                      metadata: {
                        ...account.metadata,
                        browser_status: 'needs_qr',
                        last_error: 'NOT_LOGGED_IN',
                        last_error_at: new Date().toISOString(),
                      },
                    })
                    .eq('id', accountId);

                  result = {
                    success: false,
                    error: 'WhatsApp não está logado nesta sessão. Reconecte a conta e escaneie o QR em /whatsapp/connect.',
                  };
                } else if (invalidNumber) {
                  result = {
                    success: false,
                    error: `Número inválido: ${formattedPhone}. Verifique o formato do telefone.`,
                  };
                } else if (notVerified) {
                  result = {
                    success: false,
                    error: 'Mensagem não verificada: não foi possível confirmar o envio no chat. Tente novamente.',
                  };
                } else if (errorPopup) {
                  result = {
                    success: false,
                    error: 'Erro ao enviar: WhatsApp exibiu um popup de erro. Verifique a conexão.',
                  };
                } else {
                  result = {
                    success: false,
                    error: `Falha na automação (${status}). ${finalError || finalResult.substring(0, 100) || 'Erro desconhecido'}`.trim(),
                  };
                }
              }
              
            } catch (automationError) {
              console.error('[HYPERBROWSER] Automation error:', automationError);
              result = { success: false, error: String(automationError) };
            }
          } else if (isManuallyConnected && !hasHyperbrowserSession) {
            // Account is connected manually but no automation - generate WhatsApp link for manual send
            const formattedPhone = (phone || '').replace(/\D/g, "");
            const encodedMessage = encodeURIComponent(message);
            const whatsappLink = `https://wa.me/${formattedPhone}?text=${encodedMessage}`;
            
            console.log(`[MANUAL] Account connected manually. Generated link for ${formattedPhone}`);
            
            // Return success with the link for frontend to handle
            result = { 
              success: true, 
              error: undefined,
            };
            
            // Store the link in response for frontend
            return new Response(
              JSON.stringify({ 
                success: true, 
                manual: true,
                whatsappLink,
                message: `Abra o link para enviar: ${whatsappLink}`
              }),
              { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          } else {
            // No connection at all
            const hasSession = hasHyperbrowserSession;
            console.log(`[ERROR] WhatsApp not connected for account ${accountId}. Status: ${browserStatus}, hasSession: ${hasSession}, isManuallyConnected: ${isManuallyConnected}`);
            result = { 
              success: false, 
              error: 'Conta WhatsApp não conectada. Conecte a conta primeiro em /whatsapp/connect.'
            };
          }
        }
      } else if (platform === "telegram") {
        const botToken = account.bot_token || configs["telegram_bot_token"];
        const chatId = username || phone;

        if (botToken && chatId) {
          result = await sendTelegramMessage(chatId, message, botToken, mediaUrl, mediaType);
        } else {
          console.log(`[ERROR] Telegram bot token not configured`);
          result = { success: false, error: 'Token do bot Telegram não configurado' };
        }
      } else {
        return new Response(
          JSON.stringify({ success: false, error: `Plataforma não suportada: ${platform}` }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Update account send counts only on success
      if (result.success) {
        const newSendsToday = (account.sends_today || 0) + 1;
        await supabase
          .from("social_accounts")
          .update({ 
            sends_today: newSendsToday,
            updated_at: new Date().toISOString()
          })
          .eq("id", accountId);
      }

      return new Response(
        JSON.stringify({ success: result.success, error: result.error }),
        { status: result.success ? 200 : 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // CAMPAIGN MODE (original logic)
    if (!campaignId || !contactId) {
      return new Response(
        JSON.stringify({ success: false, error: "campaignId e contactId são obrigatórios para envio via campanha" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check sending limits
    const limitCheck = await checkAndUpdateLimits(supabase, campaignId);
    if (!limitCheck.allowed) {
      console.log(`Limit reached: ${limitCheck.reason}`);
      return new Response(
        JSON.stringify({ success: false, error: limitCheck.reason, limitReached: true }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get campaign settings for retry config and user info
    const { data: campaignSettings } = await supabase
      .from("campaigns")
      .select("retry_failed, max_retries, name, user_id")
      .eq("id", campaignId)
      .single();

    // Get contact info for notification
    const { data: contactInfo } = await supabase
      .from("contacts")
      .select("name, phone, username")
      .eq("id", contactId)
      .single();

    const contactName = contactInfo?.name || contactInfo?.phone || contactInfo?.username || "Contato";

    if (platform === "whatsapp") {
      const accessToken = configs["whatsapp_access_token"];
      const phoneNumberId = configs["whatsapp_phone_number_id"];

      if (!accessToken || !phoneNumberId) {
        throw new Error("WhatsApp API credentials not configured");
      }

      if (!phone) {
        throw new Error("Phone number is required for WhatsApp");
      }

      result = await sendWhatsAppMessage(phone, message, accessToken, phoneNumberId, mediaUrl, mediaType);
    } else if (platform === "telegram") {
      const botToken = configs["telegram_bot_token"];

      if (!botToken) {
        throw new Error("Telegram Bot token not configured");
      }

      const chatId = username || phone;
      if (!chatId) {
        throw new Error("Chat ID (username or phone) is required for Telegram");
      }

      result = await sendTelegramMessage(chatId, message, botToken, mediaUrl, mediaType);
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

    // Schedule retry if failed and retry is enabled
    if (!result.success && campaignSettings?.retry_failed && !isRetry) {
      await scheduleRetry(
        supabase,
        campaignId,
        contactId,
        result.error || "Unknown error",
        campaignSettings.max_retries || 3,
        campaignSettings.user_id,
        contactName,
        campaignSettings.name || "Campanha"
      );
    }

    // If this was a retry and it succeeded, update the retry record
    if (result.success && isRetry) {
      await supabase
        .from("campaign_retries")
        .update({ status: "completed" })
        .eq("campaign_id", campaignId)
        .eq("contact_id", contactId);
    }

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
