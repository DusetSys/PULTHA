import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const HYPERBROWSER_API_KEY = Deno.env.get("HYPERBROWSER_API_KEY");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

interface RequestPayload {
  action: "create_session" | "get_status" | "close_session" | "list_accounts";
  accountId?: string;
  accountName?: string;
}

// ==================== HYPERBROWSER HELPERS ====================

async function createHyperbrowserSession(): Promise<{ sessionId: string; liveUrl: string } | null> {
  console.log("[HYPERBROWSER] Criando nova sessão...");
  
  const response = await fetch("https://app.hyperbrowser.ai/api/v2/sessions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": HYPERBROWSER_API_KEY!,
    },
    body: JSON.stringify({
      useStealth: true,
      useProxy: true,
      solveCaptchas: true,
      operatingSystem: "linux",
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    console.error("[HYPERBROWSER] Erro ao criar sessão:", text);
    return null;
  }

  const data = await response.json();
  console.log("[HYPERBROWSER] Sessão criada:", data.id);
  
  // Get live URL
  const liveUrl = await getSessionLiveUrl(data.id);
  
  return { sessionId: data.id, liveUrl: liveUrl || "" };
}

async function getSessionLiveUrl(sessionId: string): Promise<string | null> {
  const response = await fetch(
    `https://app.hyperbrowser.ai/api/v2/sessions/${sessionId}/live-url`,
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
  
  const response = await fetch(
    `https://app.hyperbrowser.ai/api/v2/sessions/${sessionId}/scrape`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": HYPERBROWSER_API_KEY!,
      },
      body: JSON.stringify({
        url: "https://web.whatsapp.com",
        waitFor: 5000,
        actions: [],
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
      `https://app.hyperbrowser.ai/api/v2/sessions/${sessionId}/scrape`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": HYPERBROWSER_API_KEY!,
        },
        body: JSON.stringify({
          url: "https://web.whatsapp.com",
          waitFor: 3000,
          actions: [],
        }),
      }
    );

    if (!response.ok) {
      return { status: "error" };
    }

    const data = await response.json();
    const html = data.data?.html || "";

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
    `https://app.hyperbrowser.ai/api/v2/sessions/${sessionId}`,
    {
      method: "DELETE",
      headers: { "x-api-key": HYPERBROWSER_API_KEY! },
    }
  );

  return response.ok;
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
    const supabaseUser = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authError,
    } = await supabaseUser.auth.getUser();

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

    // ==================== CREATE SESSION ====================
    if (payload.action === "create_session") {
      if (!payload.accountName) {
        return new Response(JSON.stringify({ error: "Nome da conta é obrigatório" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Create Hyperbrowser session
      const session = await createHyperbrowserSession();
      if (!session) {
        return new Response(JSON.stringify({ error: "Erro ao criar sessão do navegador" }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Navigate to WhatsApp
      await navigateToWhatsApp(session.sessionId);

      // Create account in DB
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
