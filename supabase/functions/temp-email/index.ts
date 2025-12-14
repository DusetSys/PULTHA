import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const GUERRILLA_API_BASE = "https://api.guerrillamail.com/ajax.php";

interface GuerrillaResponse {
  email_addr?: string;
  email_timestamp?: number;
  alias?: string;
  sid_token?: string;
  list?: any[];
  email_id?: string;
  mail_from?: string;
  mail_subject?: string;
  mail_body?: string;
  mail_timestamp?: number;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { action, sid_token, email_id, email_user } = await req.json();
    
    console.log(`Temp email action: ${action}, sid_token: ${sid_token ? 'present' : 'none'}`);

    let url = GUERRILLA_API_BASE;
    const params = new URLSearchParams();

    switch (action) {
      case "get_email_address":
        // Get a new random email address
        params.append("f", "get_email_address");
        params.append("ip", "127.0.0.1");
        params.append("agent", "Mozilla/5.0");
        if (sid_token) {
          params.append("sid_token", sid_token);
        }
        break;

      case "set_email_user":
        // Set custom email user (before @)
        params.append("f", "set_email_user");
        params.append("email_user", email_user || "");
        if (sid_token) {
          params.append("sid_token", sid_token);
        }
        break;

      case "check_email":
        // Check for new emails
        params.append("f", "check_email");
        params.append("seq", "0");
        if (sid_token) {
          params.append("sid_token", sid_token);
        }
        break;

      case "get_email_list":
        // Get list of emails
        params.append("f", "get_email_list");
        params.append("offset", "0");
        if (sid_token) {
          params.append("sid_token", sid_token);
        }
        break;

      case "fetch_email":
        // Fetch full email content
        params.append("f", "fetch_email");
        params.append("email_id", email_id || "");
        if (sid_token) {
          params.append("sid_token", sid_token);
        }
        break;

      case "forget_me":
        // Delete the email session
        params.append("f", "forget_me");
        if (sid_token) {
          params.append("sid_token", sid_token);
        }
        break;

      default:
        return new Response(
          JSON.stringify({ error: "Invalid action" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
    }

    url = `${GUERRILLA_API_BASE}?${params.toString()}`;
    
    console.log(`Calling Guerrilla Mail API: ${action}`);
    
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Accept": "application/json",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      },
    });

    if (!response.ok) {
      console.error(`Guerrilla Mail API error: ${response.status}`);
      throw new Error(`API error: ${response.status}`);
    }

    const data: GuerrillaResponse = await response.json();
    console.log(`Guerrilla Mail response:`, JSON.stringify(data).substring(0, 200));

    return new Response(
      JSON.stringify({ success: true, data }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: any) {
    console.error("Temp email error:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
};

serve(handler);
