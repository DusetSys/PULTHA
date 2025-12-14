import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface NotifyRequest {
  userCode: string;
  userId: string;
}

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    if (!resendApiKey) {
      console.log("RESEND_API_KEY not configured, skipping email notification");
      return new Response(
        JSON.stringify({ success: true, skipped: true, reason: "Email not configured" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { userCode, userId }: NotifyRequest = await req.json();

    console.log(`New user signup: ${userCode} (${userId})`);

    // Get admin emails
    const { data: admins } = await supabase
      .from("user_roles")
      .select("user_id")
      .eq("role", "admin");

    if (!admins || admins.length === 0) {
      console.log("No admins found");
      return new Response(
        JSON.stringify({ success: true, skipped: true, reason: "No admins" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get admin profiles with emails
    const adminIds = admins.map(a => a.user_id);
    const { data: profiles } = await supabase
      .from("profiles")
      .select("email")
      .in("id", adminIds);

    const adminEmails = profiles?.filter(p => p.email).map(p => p.email) || [];

    if (adminEmails.length === 0) {
      console.log("No admin emails found");
      return new Response(
        JSON.stringify({ success: true, skipped: true, reason: "No admin emails" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Notifying admins: ${adminEmails.join(", ")}`);

    // Create notification in database for all admins
    for (const adminId of adminIds) {
      await supabase.from("notifications").insert({
        user_id: adminId,
        type: "info",
        title: "Novo Cadastro Pendente",
        message: `Usuário ${userCode} aguardando aprovação`,
        data: { userId, userCode },
      });
    }

    // Send email notification (only if RESEND is properly configured with a domain)
    try {
      const emailResponse = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: "BADARO System <onboarding@resend.dev>",
          to: adminEmails,
          subject: `[BADARO] Novo Cadastro Pendente: ${userCode}`,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <h1 style="color: #10b981; border-bottom: 2px solid #10b981; padding-bottom: 10px;">
                Novo Cadastro Pendente
              </h1>
              <p>Um novo usuário se cadastrou e está aguardando aprovação:</p>
              <div style="background: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
                <p style="margin: 0;"><strong>ID do Usuário:</strong> ${userCode}</p>
              </div>
              <p>Acesse o painel de administração para aprovar ou rejeitar este usuário.</p>
              <hr style="margin: 20px 0; border: none; border-top: 1px solid #e5e7eb;">
              <p style="color: #6b7280; font-size: 12px;">
                Este é um email automático do sistema BADARO.
              </p>
            </div>
          `,
        }),
      });

      const emailResult = await emailResponse.json();
      console.log("Email result:", emailResult);
    } catch (emailError) {
      console.log("Email send failed (possibly domain not verified):", emailError);
    }

    return new Response(
      JSON.stringify({ success: true }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("Error notifying new signup:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
