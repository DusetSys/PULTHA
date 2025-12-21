import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface WhatsAppAutomationRequest {
  action: "create_session" | "get_session_url" | "check_connection" | "send_message" | "close_session" | "get_qr_status" | "bulk_send";
  accountId: string;
  recipient?: string;
  message?: string;
  mediaUrl?: string;
  // For bulk_send
  campaignId?: string;
  contacts?: Array<{ id: string; phone: string; name?: string }>;
  messageTemplate?: string;
  delaySeconds?: number;
}

const HYPERBROWSER_API_KEY = Deno.env.get("HYPERBROWSER_API_KEY");
const HYPERBROWSER_API_URL = "https://app.hyperbrowser.ai/api";

type CreateSessionResult =
  | { ok: true; sessionId: string; wsEndpoint: string; liveUrl: string }
  | { ok: false; error: string; status?: number };

// Close all active sessions for the user
async function closeAllActiveSessions(supabase: any, userId: string): Promise<void> {
  try {
    // Get all accounts with active sessions
    const { data: accounts } = await supabase
      .from("social_accounts")
      .select("id, metadata")
      .eq("user_id", userId)
      .eq("platform", "whatsapp");

    if (!accounts) return;

    for (const account of accounts) {
      const metadata = (account.metadata || {}) as Record<string, any>;
      const sessionId = metadata.hyperbrowser_session_id;
      
      if (sessionId) {
        console.log(`[WhatsApp Automation] Closing existing session: ${sessionId}`);
        await closeSession(sessionId);
        
        // Clear session from metadata
        await supabase
          .from("social_accounts")
          .update({
            metadata: {
              ...metadata,
              hyperbrowser_session_id: null,
              hyperbrowser_live_url: null,
              browser_status: "disconnected",
            },
          })
          .eq("id", account.id);
      }
    }
  } catch (error) {
    console.error("[WhatsApp Automation] Error closing active sessions:", error);
  }
}

// Create a new Hyperbrowser session
async function createHyperbrowserSession(): Promise<CreateSessionResult> {
  if (!HYPERBROWSER_API_KEY) {
    console.error("[WhatsApp Automation] HYPERBROWSER_API_KEY not configured");
    return { ok: false, error: "HYPERBROWSER_API_KEY não configurada" };
  }

  try {
    console.log("[WhatsApp Automation] Creating Hyperbrowser session...");

    // Keep body minimal. Some free-plan keys error if proxy/captcha flags are present.
    const response = await fetch(`${HYPERBROWSER_API_URL}/session`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": HYPERBROWSER_API_KEY,
      },
      body: JSON.stringify({}),
    });

    if (!response.ok) {
      const errorText = await response.text();
      let message = errorText;
      try {
        const parsed = JSON.parse(errorText);
        message = parsed?.message || parsed?.error || errorText;
      } catch {
        // ignore
      }

      console.error("[WhatsApp Automation] Failed to create session:", response.status, errorText);
      return { ok: false, status: response.status, error: message || `Request failed (${response.status})` };
    }

    const data = await response.json().catch(() => ({} as any));
    const sessionId = data.sessionId || data.id;

    if (!sessionId) {
      console.error("[WhatsApp Automation] Unexpected create session response:", data);
      return { ok: false, error: "Resposta inesperada ao criar sessão do Hyperbrowser" };
    }

    const liveUrl = data.liveUrl || data.sessionUrl || `https://app.hyperbrowser.ai/session/${sessionId}`;
    const wsEndpoint = data.wsEndpoint || "";

    console.log("[WhatsApp Automation] Session created:", sessionId);

    return { ok: true, sessionId, wsEndpoint, liveUrl };
  } catch (error) {
    console.error("[WhatsApp Automation] Error creating session:", error);
    return { ok: false, error: error instanceof Error ? error.message : "Erro desconhecido" };
  }
}

// Get live view URL for a session
async function getSessionLiveUrl(sessionId: string): Promise<string | null> {
  if (!HYPERBROWSER_API_KEY) return null;

  try {
    const response = await fetch(`${HYPERBROWSER_API_URL}/session/${sessionId}`, {
      headers: {
        "x-api-key": HYPERBROWSER_API_KEY,
      },
    });

    if (!response.ok) {
      console.error("[WhatsApp Automation] Failed to get session:", response.status);
      return null;
    }

    const data = await response.json();
    return data.liveUrl || `https://app.hyperbrowser.ai/session/${sessionId}`;
  } catch (error) {
    console.error("[WhatsApp Automation] Error getting session URL:", error);
    return null;
  }
}

// Navigate to WhatsApp Web
async function navigateToWhatsApp(sessionId: string): Promise<boolean> {
  if (!HYPERBROWSER_API_KEY) return false;

  try {
    console.log("[WhatsApp Automation] Navigating to WhatsApp Web...");
    
    // Use Hyperbrowser's scrape endpoint to navigate
    const response = await fetch(`${HYPERBROWSER_API_URL}/scrape`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": HYPERBROWSER_API_KEY,
      },
      body: JSON.stringify({
        sessionId,
        url: "https://web.whatsapp.com",
        waitFor: 5000, // Wait 5 seconds for page to load
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[WhatsApp Automation] Failed to navigate:", response.status, errorText);
      return false;
    }

    console.log("[WhatsApp Automation] Navigated to WhatsApp Web");
    return true;
  } catch (error) {
    console.error("[WhatsApp Automation] Error navigating:", error);
    return false;
  }
}

// Check if QR code is present or if logged in
async function checkConnectionStatus(
  sessionId: string,
): Promise<{ connected: boolean; hasQR: boolean; screenshot?: string }> {
  if (!HYPERBROWSER_API_KEY) {
    return { connected: false, hasQR: false };
  }

  const scrape = async (body: Record<string, unknown>) => {
    const response = await fetch(`${HYPERBROWSER_API_URL}/scrape`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": HYPERBROWSER_API_KEY,
      },
      body: JSON.stringify(body),
    });

    const json = response.ok ? await response.json().catch(() => ({})) : {};
    return { ok: response.ok, json } as { ok: boolean; json: any };
  };

  try {
    // 1) First try to detect the "logged-in" UI by waiting for a known selector.
    // WhatsApp Web is a SPA; plain HTML string checks are unreliable.
    const loggedInAttempt = await scrape({
      sessionId,
      url: "https://web.whatsapp.com",
      waitFor: 2000,
      actions: [{ type: "wait", selector: "#pane-side", timeout: 6000 }],
    });

    if (loggedInAttempt.ok) {
      return { connected: true, hasQR: false };
    }

    // 2) If not logged in, try to detect the QR screen.
    const qrAttempt = await scrape({
      sessionId,
      url: "https://web.whatsapp.com",
      waitFor: 2000,
      screenshot: true,
      actions: [{ type: "wait", selector: "canvas", timeout: 6000 }],
    });

    const screenshot = qrAttempt?.json?.screenshot;
    if (qrAttempt.ok) {
      return { connected: false, hasQR: true, screenshot };
    }

    // 3) Fallback: we couldn't confirm either state.
    return { connected: false, hasQR: false, screenshot };
  } catch (error) {
    console.error("[WhatsApp Automation] Error checking status:", error);
    return { connected: false, hasQR: false };
  }
}

// Send a message via WhatsApp Web automation
async function sendWhatsAppMessage(
  sessionId: string,
  recipient: string,
  message: string
): Promise<{ success: boolean; error?: string }> {
  if (!HYPERBROWSER_API_KEY) {
    return { success: false, error: "Hyperbrowser not configured" };
  }

  try {
    // Clean phone number
    const cleanNumber = recipient.replace(/\D/g, "");

    // Navigate to chat via WhatsApp Web deep link
    const chatUrl = `https://web.whatsapp.com/send?phone=${cleanNumber}&text=${encodeURIComponent(message)}&app_absent=0`;

    console.log(`[WhatsApp Automation] Sending message to ${cleanNumber}`);

    // Multiple selectors for the send button (WhatsApp changes these frequently)
    const sendButtonSelectors = [
      'button[data-testid="compose-btn-send"]',
      'span[data-icon="send"]',
      'button[aria-label="Enviar"]',
      'button[aria-label="Send"]',
      'button[aria-label="Enviar mensagem"]',
      'button[aria-label="Send message"]',
      '[data-testid="send"]',
    ];

    // First, navigate to the chat URL and wait for the page to load
    const navResponse = await fetch(`${HYPERBROWSER_API_URL}/scrape`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": HYPERBROWSER_API_KEY,
      },
      body: JSON.stringify({
        sessionId,
        url: chatUrl,
        waitFor: 8000,
        actions: [
          // Wait for the conversation UI to load
          { type: "wait", selector: "#main", timeout: 20000 },
        ],
      }),
    });

    if (!navResponse.ok) {
      const errorText = await navResponse.text();
      console.error("[WhatsApp Automation] Navigation failed:", errorText);
      return { success: false, error: `Navigation failed: ${navResponse.status}` };
    }

    // Small delay to ensure text is populated in the input
    await new Promise(resolve => setTimeout(resolve, 1500));

    // Now try to click the send button
    let sendSuccess = false;
    let lastError = "";

    for (const selector of sendButtonSelectors) {
      try {
        console.log(`[WhatsApp Automation] Trying selector: ${selector}`);
        
        const clickResponse = await fetch(`${HYPERBROWSER_API_URL}/scrape`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": HYPERBROWSER_API_KEY,
          },
          body: JSON.stringify({
            sessionId,
            url: chatUrl, // Stay on same page
            waitFor: 2000,
            actions: [
              { type: "wait", selector: selector, timeout: 5000 },
              { type: "click", selector: selector },
            ],
          }),
        });

        if (clickResponse.ok) {
          const clickData = await clickResponse.json().catch(() => ({}));
          
          // If we got here without error, the click likely succeeded
          if (!clickData?.error && clickData?.status !== "failed") {
            console.log(`[WhatsApp Automation] Click succeeded with selector: ${selector}`);
            sendSuccess = true;
            break;
          }
          
          lastError = clickData?.error || "Click action failed";
        } else {
          lastError = `HTTP ${clickResponse.status}`;
        }
      } catch (e) {
        lastError = e instanceof Error ? e.message : "Unknown click error";
        console.log(`[WhatsApp Automation] Selector ${selector} failed: ${lastError}`);
      }
    }

    if (!sendSuccess) {
      console.error("[WhatsApp Automation] All send button selectors failed:", lastError);
      return { success: false, error: `Não consegui clicar no botão enviar: ${lastError}` };
    }

    // Wait a moment for the message to be sent
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Consider success if we clicked without error (confirmation checks are unreliable)
    console.log("[WhatsApp Automation] Message sent successfully (click confirmed)");
    return { success: true };
  } catch (error) {
    console.error("[WhatsApp Automation] Error sending message:", error);
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}

// Close a Hyperbrowser session
async function closeSession(sessionId: string): Promise<boolean> {
  if (!HYPERBROWSER_API_KEY) return false;

  try {
    const response = await fetch(`${HYPERBROWSER_API_URL}/session/${sessionId}`, {
      method: "DELETE",
      headers: {
        "x-api-key": HYPERBROWSER_API_KEY,
      },
    });

    console.log(`[WhatsApp Automation] Session ${sessionId} closed:`, response.ok);
    return response.ok;
  } catch (error) {
    console.error("[WhatsApp Automation] Error closing session:", error);
    return false;
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Auth check
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ success: false, error: "Não autenticado" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseAuth = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    });

    const { data: userData } = await supabaseAuth.auth.getUser();
    const user = userData?.user;

    if (!user) {
      return new Response(
        JSON.stringify({ success: false, error: "Sessão expirada" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const request: WhatsAppAutomationRequest = await req.json();
    console.log(`[WhatsApp Automation] Action: ${request.action}, Account: ${request.accountId}`);

    // Verify account belongs to user
    const { data: account, error: accountError } = await supabase
      .from("social_accounts")
      .select("*")
      .eq("id", request.accountId)
      .eq("user_id", user.id)
      .eq("platform", "whatsapp")
      .single();

    if (accountError || !account) {
      return new Response(
        JSON.stringify({ success: false, error: "Conta não encontrada" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const metadata = (account.metadata || {}) as Record<string, any>;

    switch (request.action) {
      case "create_session": {
        // First, close any existing sessions to avoid 429 error (max sessions reached)
        console.log("[WhatsApp Automation] Closing existing sessions before creating new one...");
        await closeAllActiveSessions(supabase, user.id);

        // Create new Hyperbrowser session
        let session = await createHyperbrowserSession();

        // If we still get 429, wait a moment and try once more
        if (!session.ok && session.status === 429) {
          console.log("[WhatsApp Automation] Got 429, waiting 2s and retrying...");
          await new Promise((resolve) => setTimeout(resolve, 2000));
          session = await createHyperbrowserSession();
        }

        if (!session.ok) {
          return new Response(
            JSON.stringify({
              success: false,
              error: session.error || "Falha ao criar sessão do navegador.",
            }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
          );
        }

        // Navigate to WhatsApp Web
        await navigateToWhatsApp(session.sessionId);

        // Update account with session info
        await supabase
          .from("social_accounts")
          .update({
            metadata: {
              ...metadata,
              hyperbrowser_session_id: session.sessionId,
              hyperbrowser_live_url: session.liveUrl,
              browser_status: "connecting",
              connection_type: "hyperbrowser",
              session_created_at: new Date().toISOString(),
            },
          })
          .eq("id", request.accountId);

        return new Response(
          JSON.stringify({
            success: true,
            sessionId: session.sessionId,
            liveUrl: session.liveUrl,
            message: "Sessão criada. Escaneie o QR code para conectar.",
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      case "get_session_url": {
        const sessionId = metadata.hyperbrowser_session_id;
        
        if (!sessionId) {
          return new Response(
            JSON.stringify({ success: false, error: "Nenhuma sessão ativa" }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const liveUrl = await getSessionLiveUrl(sessionId);
        
        return new Response(
          JSON.stringify({
            success: true,
            sessionId,
            liveUrl: liveUrl || metadata.hyperbrowser_live_url,
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      case "check_connection": {
        const sessionId = metadata.hyperbrowser_session_id;
        
        if (!sessionId) {
          return new Response(
            JSON.stringify({ 
              success: true, 
              connected: false, 
              hasSession: false,
              message: "Nenhuma sessão ativa" 
            }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const status = await checkConnectionStatus(sessionId);
        console.log(`[WhatsApp Automation] check_connection result: connected=${status.connected}, hasQR=${status.hasQR}`);

        // Update account status based on connection
        if (status.connected) {
          await supabase
            .from("social_accounts")
            .update({
              is_active: true,
              is_verified: true,
              metadata: {
                ...metadata,
                browser_status: "connected",
                connected_at: new Date().toISOString(),
                last_connected_at: new Date().toISOString(),
              },
            })
            .eq("id", request.accountId);
        } else if (status.hasQR) {
          await supabase
            .from("social_accounts")
            .update({
              metadata: {
                ...metadata,
                browser_status: "connecting",
              },
            })
            .eq("id", request.accountId);
        }

        return new Response(
          JSON.stringify({
            success: true,
            connected: status.connected,
            hasQR: status.hasQR,
            hasSession: true,
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      case "send_message": {
        if (!request.recipient || !request.message) {
          return new Response(
            JSON.stringify({ success: false, error: "Destinatário e mensagem são obrigatórios" }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const sessionId = metadata.hyperbrowser_session_id;
        
        if (!sessionId) {
          return new Response(
            JSON.stringify({ success: false, error: "Nenhuma sessão ativa. Conecte primeiro." }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        // Check if connected
        const status = await checkConnectionStatus(sessionId);
        
        if (!status.connected) {
          return new Response(
            JSON.stringify({ success: false, error: "WhatsApp não está conectado. Escaneie o QR code." }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        // Send the message
        const result = await sendWhatsAppMessage(sessionId, request.recipient, request.message);
        
        return new Response(
          JSON.stringify(result),
          { 
            status: result.success ? 200 : 500,
            headers: { ...corsHeaders, "Content-Type": "application/json" } 
          }
        );
      }

      case "close_session": {
        const sessionId = metadata.hyperbrowser_session_id;
        
        if (sessionId) {
          await closeSession(sessionId);
        }

        // Update account to disconnected
        await supabase
          .from("social_accounts")
          .update({
            is_active: false,
            is_verified: false,
            metadata: {
              ...metadata,
              hyperbrowser_session_id: null,
              hyperbrowser_live_url: null,
              browser_status: "disconnected",
            },
          })
          .eq("id", request.accountId);

        return new Response(
          JSON.stringify({ success: true, message: "Sessão encerrada" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      case "bulk_send": {
        // Bulk send using single session - no multiple tabs
        if (!request.campaignId || !request.contacts || !request.messageTemplate) {
          return new Response(
            JSON.stringify({ success: false, error: "campaignId, contacts e messageTemplate são obrigatórios" }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const sessionId = metadata.hyperbrowser_session_id;
        
        if (!sessionId) {
          return new Response(
            JSON.stringify({ success: false, error: "Nenhuma sessão ativa. Conecte primeiro." }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        // Check if connected
        const bulkStatus = await checkConnectionStatus(sessionId);
        
        if (!bulkStatus.connected) {
          return new Response(
            JSON.stringify({ success: false, error: "WhatsApp não está conectado. Escaneie o QR code." }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const delayMs = (request.delaySeconds || 5) * 1000;
        const contacts = request.contacts;
        const template = request.messageTemplate;
        const campaignId = request.campaignId;
        
        // Check if campaignId is a valid UUID (for logging purposes)
        const isValidUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(campaignId || "");
        
        console.log(`[WhatsApp Automation] Starting bulk send for ${contacts.length} contacts`);
        console.log(`[WhatsApp Automation] Campaign ID: ${campaignId} (valid UUID: ${isValidUuid})`);

        // Process in background to return immediately
        const backgroundBulkSend = async () => {
          let sent = 0;
          let failed = 0;

          for (let i = 0; i < contacts.length; i++) {
            const contact = contacts[i];
            
            // Personalize message
            const personalizedMessage = template
              .replace(/\{nome\}/gi, contact.name || "")
              .replace(/\{telefone\}/gi, contact.phone || "");

            console.log(`[WhatsApp Automation] Sending ${i + 1}/${contacts.length} to ${contact.phone}`);

            try {
              const sendResult = await sendWhatsAppMessage(sessionId, contact.phone, personalizedMessage);
              
              // Only log to campaign_logs if campaignId is a valid UUID
              if (isValidUuid) {
                // Check if contact.id is also a valid UUID
                const isContactIdValid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(contact.id || "");
                
                if (isContactIdValid) {
                  await supabase.from("campaign_logs").insert({
                    campaign_id: campaignId,
                    contact_id: contact.id,
                    status: sendResult.success ? "sent" : "failed",
                    error_message: sendResult.error || null,
                    account_id: request.accountId,
                    account_name: account.account_name,
                  });
                }
              }

              if (sendResult.success) {
                sent++;
                console.log(`[WhatsApp Automation] ✅ Sent to ${contact.phone}`);
              } else {
                failed++;
                console.log(`[WhatsApp Automation] ❌ Failed ${contact.phone}: ${sendResult.error}`);
              }

              // Update session progress every 5 messages (only if valid campaign)
              if (isValidUuid && ((i + 1) % 5 === 0 || i === contacts.length - 1)) {
                await supabase
                  .from("send_sessions")
                  .update({
                    total_sent: sent,
                    total_failed: failed,
                    last_activity_at: new Date().toISOString(),
                  })
                  .eq("campaign_id", campaignId)
                  .eq("status", "running");

                await supabase
                  .from("campaigns")
                  .update({
                    sent_count: sent,
                    failed_count: failed,
                  })
                  .eq("id", campaignId);
              }

            } catch (err) {
              failed++;
              console.error(`[WhatsApp Automation] Error sending to ${contact.phone}:`, err);
              
              // Only log errors if valid UUIDs
              if (isValidUuid) {
                const isContactIdValid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(contact.id || "");
                if (isContactIdValid) {
                  await supabase.from("campaign_logs").insert({
                    campaign_id: campaignId,
                    contact_id: contact.id,
                    status: "failed",
                    error_message: String(err),
                    account_id: request.accountId,
                    account_name: account.account_name,
                  });
                }
              }
            }

            // Delay between messages (except for last one)
            if (i < contacts.length - 1) {
              await new Promise((resolve) => setTimeout(resolve, delayMs));
            }
          }

          // Mark campaign as completed (only if valid campaign)
          if (isValidUuid) {
            await supabase
              .from("send_sessions")
              .update({
                status: "completed",
                completed_at: new Date().toISOString(),
                total_sent: sent,
                total_failed: failed,
              })
              .eq("campaign_id", campaignId);

            await supabase
              .from("campaigns")
              .update({
                status: "completed",
                completed_at: new Date().toISOString(),
                sent_count: sent,
                failed_count: failed,
              })
              .eq("id", campaignId);
          }

          // Create notification
          await supabase.from("notifications").insert({
            user_id: user.id,
            type: "success",
            title: "Disparo concluído",
            message: `Campanha finalizada: ${sent} enviados, ${failed} falhas`,
            data: { campaign_id: isValidUuid ? campaignId : null, sent, failed },
          });

          console.log(`[WhatsApp Automation] Bulk send completed: ${sent} sent, ${failed} failed`);
        };

        // Run in background
        (globalThis as any).EdgeRuntime?.waitUntil?.(backgroundBulkSend()) ?? backgroundBulkSend();

        return new Response(
          JSON.stringify({
            success: true,
            message: "Disparo automático iniciado em fila única",
            totalContacts: contacts.length,
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      default:
        return new Response(
          JSON.stringify({ success: false, error: "Ação inválida" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
    }
  } catch (error) {
    console.error("[WhatsApp Automation] Error:", error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : "Erro desconhecido" 
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
