import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const HYPERBROWSER_API_KEY = Deno.env.get("HYPERBROWSER_API_KEY");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

interface RequestPayload {
  action:
    | "create_session"
    | "get_status"
    | "close_session"
    | "list_accounts"
    | "validate_numbers"
    | "send_message"
    | "cleanup_all";
  accountId?: string;
  accountName?: string;
  phones?: string[];
  phone?: string;
  message?: string;
  mediaUrl?: string;
  mediaType?: string;
  contactId?: string;
  campaignId?: string;
}

// ==================== HYPERBROWSER HELPERS ====================

async function createHyperbrowserSession(): Promise<{ sessionId: string; liveUrl: string }> {
  console.log("[HYPERBROWSER] Criando nova sessão...");

  if (!HYPERBROWSER_API_KEY) {
    throw new Error("HYPERBROWSER_API_KEY não configurada");
  }

  const response = await fetch("https://app.hyperbrowser.ai/api/session", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": HYPERBROWSER_API_KEY,
    },
    // IMPORTANTE: plano grátis do Hyperbrowser NÃO suporta solver de captcha.
    // Deixamos como false para permitir o fluxo manual (usuário resolve no live view).
    body: JSON.stringify({
      useStealth: true,
      useProxy: false,
      solveCaptchas: false,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    console.error("[HYPERBROWSER] Erro ao criar sessão:", text);

    let message = text;
    try {
      const parsed = JSON.parse(text);
      message = parsed?.message || parsed?.error || message;
    } catch {
      // ignore
    }

    throw new Error(message);
  }

  const data = await response.json();
  console.log("[HYPERBROWSER] Sessão criada:", data.id);

  // liveUrl já vem na resposta da API
  return { sessionId: data.id, liveUrl: data.liveUrl || "" };
}

async function closeHyperbrowserSession(sessionId: string): Promise<void> {
  console.log("[HYPERBROWSER] Fechando sessão:", sessionId);
  try {
    await fetch(`https://app.hyperbrowser.ai/api/session/${sessionId}/stop`, {
      method: "PUT",
      headers: { "x-api-key": HYPERBROWSER_API_KEY! },
    });
  } catch (err) {
    console.error("[HYPERBROWSER] Erro ao fechar sessão:", err);
  }
}

async function getSessionLiveUrl(sessionId: string): Promise<string | null> {
  const response = await fetch(
    `https://app.hyperbrowser.ai/api/session/${sessionId}`,
    {
      method: "GET",
      headers: { "x-api-key": HYPERBROWSER_API_KEY! },
    }
  );

  if (!response.ok) return null;
  const data = await response.json();
  return data.liveUrl || null;
}

async function navigateToWhatsApp(sessionId: string): Promise<boolean> {
  console.log("[HYPERBROWSER] Navegando para WhatsApp Web...");
  
  // Usar scrape endpoint para navegar
  const response = await fetch(
    `https://app.hyperbrowser.ai/api/scrape`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": HYPERBROWSER_API_KEY!,
      },
      body: JSON.stringify({
        url: "https://web.whatsapp.com",
        sessionId: sessionId,
        waitFor: 5000,
      }),
    }
  );

  return response.ok;
}

async function checkConnectionStatus(sessionId: string): Promise<{
  status: "qr_code" | "connected" | "loading" | "error";
  phoneNumber?: string;
}> {
  console.log("[HYPERBROWSER] Verificando status de conexão...");

  try {
    const response = await fetch(
      `https://app.hyperbrowser.ai/api/scrape`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": HYPERBROWSER_API_KEY!,
        },
        body: JSON.stringify({
          url: "https://web.whatsapp.com",
          sessionId: sessionId,
          waitFor: 3000,
        }),
      }
    );

    if (!response.ok) {
      return { status: "error" };
    }

    const data = await response.json();
    const html = data.data?.html || data.html || "";

    // Check for QR code canvas
    if (html.includes('data-ref="') || html.includes("canvas")) {
      return { status: "qr_code" };
    }

    // Check for logged in indicators
    if (
      html.includes('data-icon="menu"') ||
      html.includes("_aigs") ||
      html.includes("side") ||
      html.includes("pane-side")
    ) {
      return { status: "connected" };
    }

    return { status: "loading" };
  } catch (err) {
    console.error("[HYPERBROWSER] Erro ao verificar status:", err);
    return { status: "error" };
  }
}

async function closeSession(sessionId: string): Promise<boolean> {
  console.log("[HYPERBROWSER] Fechando sessão:", sessionId);
  
  const response = await fetch(
    `https://app.hyperbrowser.ai/api/session/${sessionId}/stop`,
    {
      method: "PUT",
      headers: { "x-api-key": HYPERBROWSER_API_KEY! },
    }
  );

  return response.ok;
}

// ==================== VALIDATION HELPERS ====================

async function validatePhoneOnWhatsApp(sessionId: string, phone: string): Promise<{ valid: boolean; error?: string }> {
  console.log(`[HYPERBROWSER] Validando número: ${phone}`);
  
  try {
    // Format phone for WhatsApp URL
    const cleanPhone = phone.replace(/\D/g, "");
    const waUrl = `https://web.whatsapp.com/send?phone=${cleanPhone}`;
    
    const response = await fetch("https://app.hyperbrowser.ai/api/scrape", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": HYPERBROWSER_API_KEY!,
      },
      body: JSON.stringify({
        url: waUrl,
        sessionId: sessionId,
        waitFor: 5000,
      }),
    });

    if (!response.ok) {
      return { valid: false, error: "Erro ao verificar número" };
    }

    const data = await response.json();
    const html = data.data?.html || data.html || "";

    // Check for invalid number indicators
    if (
      html.includes("Phone number shared via url is invalid") ||
      html.includes("número inválido") ||
      html.includes("invalid-link")
    ) {
      return { valid: false, error: "Número não registrado no WhatsApp" };
    }

    // Check for chat input (valid number)
    if (
      html.includes('data-testid="conversation-compose-box-input"') ||
      html.includes("_amk0") ||
      html.includes("conversation-panel")
    ) {
      return { valid: true };
    }

    // Not sure, assume valid but with warning
    return { valid: true };
  } catch (err) {
    console.error("[HYPERBROWSER] Erro na validação:", err);
    return { valid: false, error: "Erro ao validar número" };
  }
}

// ==================== SEND MESSAGE HELPER ====================

async function sendWhatsAppMessage(
  sessionId: string,
  phone: string,
  message: string
): Promise<{ success: boolean; error?: string }> {
  console.log(`[HYPERBROWSER] Enviando mensagem para: ${phone}`);
  
  try {
    const cleanPhone = phone.replace(/\D/g, "");
    const encodedMessage = encodeURIComponent(message);
    const waUrl = `https://web.whatsapp.com/send?phone=${cleanPhone}&text=${encodedMessage}`;
    
    // Navigate to WhatsApp with phone and message
    const navResponse = await fetch("https://app.hyperbrowser.ai/api/scrape", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": HYPERBROWSER_API_KEY!,
      },
      body: JSON.stringify({
        url: waUrl,
        sessionId: sessionId,
        waitFor: 5000,
      }),
    });

    if (!navResponse.ok) {
      return { success: false, error: "Erro ao navegar para conversa" };
    }

    const navData = await navResponse.json();
    const html = navData.data?.html || navData.html || "";

    // Check for invalid number
    if (
      html.includes("Phone number shared via url is invalid") ||
      html.includes("número inválido") ||
      html.includes("invalid-link")
    ) {
      return { success: false, error: "Número não registrado no WhatsApp" };
    }

    // Wait a bit and then press Enter using browser action
    await new Promise(r => setTimeout(r, 2000));
    
    // Use browser action to click send button
    const actionResponse = await fetch("https://app.hyperbrowser.ai/api/browser-action", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": HYPERBROWSER_API_KEY!,
      },
      body: JSON.stringify({
        sessionId: sessionId,
        action: "press",
        key: "Enter",
      }),
    });

    if (!actionResponse.ok) {
      // Fallback: try clicking send button via scrape
      console.log("[HYPERBROWSER] Tentando clicar no botão enviar...");
      const clickResponse = await fetch("https://app.hyperbrowser.ai/api/scrape", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": HYPERBROWSER_API_KEY!,
        },
        body: JSON.stringify({
          url: "about:blank", // Just execute on current page
          sessionId: sessionId,
          waitFor: 1000,
          script: `
            const sendBtn = document.querySelector('[data-testid="send"]') || 
                           document.querySelector('button[aria-label*="Send"]') ||
                           document.querySelector('span[data-icon="send"]')?.closest('button');
            if (sendBtn) sendBtn.click();
          `,
        }),
      });
    }

    // Wait for message to send
    await new Promise(r => setTimeout(r, 2000));

    return { success: true };
  } catch (err) {
    console.error("[HYPERBROWSER] Erro ao enviar:", err);
    return { success: false, error: err instanceof Error ? err.message : "Erro ao enviar" };
  }
}

// ==================== MAIN HANDLER ====================

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Auth
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Não autorizado" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    
    // Extract token from Authorization header
    const token = authHeader.replace('Bearer ', '');
    
    // Use getUser with the token directly
    const {
      data: { user },
      error: authError,
    } = await supabaseAdmin.auth.getUser(token);

    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Token inválido" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const payload: RequestPayload = await req.json();
    console.log(`[WHATSAPP-V2] Action: ${payload.action}, User: ${user.id}`);

    // ==================== LIST ACCOUNTS ====================
    if (payload.action === "list_accounts") {
      const { data: accounts, error } = await supabaseAdmin
        .from("social_accounts")
        .select("*")
        .eq("user_id", user.id)
        .eq("platform", "whatsapp")
        .order("created_at", { ascending: false });

      if (error) {
        return new Response(JSON.stringify({ error: error.message }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ success: true, accounts }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ==================== CLEANUP ALL (DELETE OLD STUFF) ====================
    if (payload.action === "cleanup_all") {
      const result = await cleanupUserWhatsAppSessions(supabaseAdmin, user.id, {
        deleteAccounts: true,
      });

      return new Response(JSON.stringify({ success: true, ...result }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ==================== CREATE SESSION ====================
    if (payload.action === "create_session") {
      if (!payload.accountName) {
        return new Response(JSON.stringify({ error: "Nome da conta é obrigatório" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Clean up previous WhatsApp sessions (Hyperbrowser free plan allows only 1 active session)
      await cleanupUserWhatsAppSessions(supabaseAdmin, user.id);
      // Give Hyperbrowser a moment to release the slot
      await sleep(1500);

      // Create Hyperbrowser session
      let session: { sessionId: string; liveUrl: string };
      try {
        session = await createHyperbrowserSession();
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Erro ao criar sessão";
        const status = msg.toLowerCase().includes("upgrade") ? 402 : 500;

        return new Response(JSON.stringify({
          error: msg,
          code: "HYPERBROWSER_CREATE_SESSION_FAILED",
        }), {
          status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Navigate to WhatsApp
      await navigateToWhatsApp(session.sessionId);

      const { data: account, error: insertError } = await supabaseAdmin
        .from("social_accounts")
        .insert({
          user_id: user.id,
          platform: "whatsapp",
          account_name: payload.accountName,
          is_active: false,
          is_verified: false,
          metadata: {
            session_id: session.sessionId,
            live_url: session.liveUrl,
            status: "waiting_qr",
            created_at: new Date().toISOString(),
          },
        })
        .select()
        .single();

      if (insertError) {
        // Cleanup session on error
        await closeSession(session.sessionId);
        return new Response(JSON.stringify({ error: insertError.message }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(
        JSON.stringify({
          success: true,
          account,
          liveUrl: session.liveUrl,
          sessionId: session.sessionId,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ==================== GET STATUS ====================
    if (payload.action === "get_status") {
      if (!payload.accountId) {
        return new Response(JSON.stringify({ error: "accountId é obrigatório" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Get account
      const { data: account, error: fetchError } = await supabaseAdmin
        .from("social_accounts")
        .select("*")
        .eq("id", payload.accountId)
        .eq("user_id", user.id)
        .single();

      if (fetchError || !account) {
        return new Response(JSON.stringify({ error: "Conta não encontrada" }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const metadata = (account.metadata as Record<string, unknown>) || {};
      const sessionId = metadata.session_id as string;

      if (!sessionId) {
        return new Response(
          JSON.stringify({ success: true, status: "disconnected", account }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Check connection status
      const connectionStatus = await checkConnectionStatus(sessionId);

      // Update account if connected
      if (connectionStatus.status === "connected" && !account.is_active) {
        await supabaseAdmin
          .from("social_accounts")
          .update({
            is_active: true,
            is_verified: true,
            metadata: {
              ...metadata,
              status: "connected",
              connected_at: new Date().toISOString(),
            },
          })
          .eq("id", account.id);
      }

      // Get fresh live URL if needed
      let liveUrl = metadata.live_url as string;
      if (!liveUrl && sessionId) {
        liveUrl = (await getSessionLiveUrl(sessionId)) || "";
      }

      return new Response(
        JSON.stringify({
          success: true,
          status: connectionStatus.status,
          liveUrl,
          account: {
            ...account,
            metadata: { ...metadata, status: connectionStatus.status },
          },
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ==================== CLOSE SESSION ====================
    if (payload.action === "close_session") {
      if (!payload.accountId) {
        return new Response(JSON.stringify({ error: "accountId é obrigatório" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Get account
      const { data: account, error: fetchError } = await supabaseAdmin
        .from("social_accounts")
        .select("*")
        .eq("id", payload.accountId)
        .eq("user_id", user.id)
        .single();

      if (fetchError || !account) {
        return new Response(JSON.stringify({ error: "Conta não encontrada" }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const metadata = (account.metadata as Record<string, unknown>) || {};
      const sessionId = metadata.session_id as string;

      // Close Hyperbrowser session
      if (sessionId) {
        await closeSession(sessionId);
      }

      // Update account
      await supabaseAdmin
        .from("social_accounts")
        .update({
          is_active: false,
          metadata: {
            ...metadata,
            session_id: null,
            live_url: null,
            status: "disconnected",
            disconnected_at: new Date().toISOString(),
          },
        })
        .eq("id", account.id);

      return new Response(
        JSON.stringify({ success: true, message: "Sessão encerrada" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ==================== VALIDATE NUMBERS ====================
    if (payload.action === "validate_numbers") {
      if (!payload.accountId || !payload.phones || payload.phones.length === 0) {
        return new Response(JSON.stringify({ error: "accountId e phones são obrigatórios" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Get account
      const { data: account, error: fetchError } = await supabaseAdmin
        .from("social_accounts")
        .select("*")
        .eq("id", payload.accountId)
        .eq("user_id", user.id)
        .eq("is_active", true)
        .single();

      if (fetchError || !account) {
        return new Response(JSON.stringify({ error: "Conta não encontrada ou não está conectada" }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const metadata = (account.metadata as Record<string, unknown>) || {};
      const sessionId = metadata.session_id as string;

      if (!sessionId) {
        return new Response(JSON.stringify({ error: "Sessão não encontrada. Reconecte a conta." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const results: Array<{ phone: string; valid: boolean; error?: string }> = [];

      for (const phone of payload.phones) {
        const result = await validatePhoneOnWhatsApp(sessionId, phone);
        results.push({ phone, ...result });

        // Store validation result
        await supabaseAdmin.from("number_validations").upsert({
          user_id: user.id,
          phone,
          platform: "whatsapp",
          is_valid: result.valid,
          error_message: result.error || null,
          validation_date: new Date().toISOString(),
        }, { onConflict: "user_id,phone,platform" });

        // Small delay between validations
        await new Promise(r => setTimeout(r, 1500));
      }

      const validCount = results.filter(r => r.valid).length;
      const invalidCount = results.filter(r => !r.valid).length;

      return new Response(
        JSON.stringify({
          success: true,
          results,
          summary: { total: results.length, valid: validCount, invalid: invalidCount },
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ==================== SEND MESSAGE ====================
    if (payload.action === "send_message") {
      if (!payload.accountId || !payload.phone || !payload.message) {
        return new Response(JSON.stringify({ error: "accountId, phone e message são obrigatórios" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Get account
      const { data: account, error: fetchError } = await supabaseAdmin
        .from("social_accounts")
        .select("*")
        .eq("id", payload.accountId)
        .eq("user_id", user.id)
        .eq("is_active", true)
        .single();

      if (fetchError || !account) {
        return new Response(JSON.stringify({ error: "Conta não encontrada ou não está conectada" }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const metadata = (account.metadata as Record<string, unknown>) || {};
      const sessionId = metadata.session_id as string;

      if (!sessionId) {
        return new Response(JSON.stringify({ error: "Sessão não encontrada. Reconecte a conta." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Send message
      const result = await sendWhatsAppMessage(sessionId, payload.phone, payload.message);

      // Log the attempt
      if (payload.campaignId && payload.contactId) {
        await supabaseAdmin.from("campaign_logs").insert({
          campaign_id: payload.campaignId,
          contact_id: payload.contactId,
          account_id: payload.accountId,
          account_name: account.account_name,
          status: result.success ? "sent" : "failed",
          error_message: result.error || null,
          sent_at: new Date().toISOString(),
        });
      }

      // Update account send counters
      const now = new Date();
      const lastHourReset = new Date(account.last_hour_reset || 0);
      const lastDayReset = new Date(account.last_day_reset || 0);
      
      let sendsThisHour = account.sends_this_hour || 0;
      let sendsToday = account.sends_today || 0;
      
      // Reset hourly counter if needed
      if (now.getTime() - lastHourReset.getTime() > 3600000) {
        sendsThisHour = 0;
      }
      
      // Reset daily counter if needed
      if (now.getDate() !== lastDayReset.getDate()) {
        sendsToday = 0;
      }

      if (result.success) {
        sendsThisHour++;
        sendsToday++;
        
        await supabaseAdmin.from("social_accounts").update({
          sends_this_hour: sendsThisHour,
          sends_today: sendsToday,
          last_hour_reset: sendsThisHour === 1 ? now.toISOString() : account.last_hour_reset,
          last_day_reset: sendsToday === 1 ? now.toISOString() : account.last_day_reset,
        }).eq("id", account.id);
      }

      return new Response(
        JSON.stringify({
          success: result.success,
          error: result.error,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(JSON.stringify({ error: "Ação desconhecida" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("[WHATSAPP-V2] Erro:", err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Erro interno" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function cleanupUserWhatsAppSessions(
  supabaseAdmin: any,
  userId: string,
  opts: { deleteAccounts?: boolean } = {}
): Promise<{ accountsFound: number; sessionsClosed: number; accountsDeleted: number }> {
  const { data: accounts, error } = await supabaseAdmin
    .from("social_accounts")
    .select("id, metadata")
    .eq("user_id", userId)
    .eq("platform", "whatsapp");

  if (error) {
    console.error("[CLEANUP] Erro ao buscar contas:", error);
    return { accountsFound: 0, sessionsClosed: 0, accountsDeleted: 0 };
  }

  const list = accounts || [];
  let sessionsClosed = 0;

  for (const acc of list) {
    const meta = (acc.metadata as any) || {};
    const sessionId = meta.session_id || meta.hyperbrowser_session_id;
    if (sessionId) {
      console.log("[CLEANUP] Fechando sessão antiga:", sessionId);
      const ok = await closeSession(sessionId);
      if (ok) sessionsClosed++;
    }
  }

  // Always mark as disconnected + clear session pointers
  if (list.length > 0) {
    await supabaseAdmin
      .from("social_accounts")
      .update({
        is_active: false,
        metadata: {
          session_id: null,
          live_url: null,
          status: "disconnected",
          disconnected_at: new Date().toISOString(),
        },
      })
      .eq("user_id", userId)
      .eq("platform", "whatsapp");
  }

  let accountsDeleted = 0;
  if (opts.deleteAccounts && list.length > 0) {
    const { error: delError } = await supabaseAdmin
      .from("social_accounts")
      .delete()
      .eq("user_id", userId)
      .eq("platform", "whatsapp");

    if (delError) {
      console.error("[CLEANUP] Erro ao deletar contas:", delError);
    } else {
      accountsDeleted = list.length;
    }
  }

  return { accountsFound: list.length, sessionsClosed, accountsDeleted };
}
