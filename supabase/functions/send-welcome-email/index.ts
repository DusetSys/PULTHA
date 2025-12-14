import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface WelcomeEmailRequest {
  leadId: string;
  formId: string;
}

serve(async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    if (!resendApiKey) {
      console.error("RESEND_API_KEY not configured");
      return new Response(
        JSON.stringify({ success: false, error: "Email service not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { leadId, formId }: WelcomeEmailRequest = await req.json();

    // Get form settings
    const { data: form, error: formError } = await supabase
      .from("opt_in_forms")
      .select("*")
      .eq("id", formId)
      .single();

    if (formError || !form) {
      console.error("Form not found:", formError);
      return new Response(
        JSON.stringify({ success: false, error: "Form not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!form.welcome_email_enabled) {
      console.log("Welcome email disabled for this form");
      return new Response(
        JSON.stringify({ success: true, skipped: true, message: "Welcome email disabled" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get lead data
    const { data: lead, error: leadError } = await supabase
      .from("leads")
      .select("*")
      .eq("id", leadId)
      .single();

    if (leadError || !lead) {
      console.error("Lead not found:", leadError);
      return new Response(
        JSON.stringify({ success: false, error: "Lead not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!lead.email) {
      console.log("Lead has no email address");
      return new Response(
        JSON.stringify({ success: true, skipped: true, message: "Lead has no email" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Replace variables in email body
    let emailBody = form.welcome_email_body || `
      <h1>Bem-vindo, ${lead.name || ""}!</h1>
      <p>Obrigado por se cadastrar em ${form.title}.</p>
      <p>Em breve entraremos em contato.</p>
      <br>
      <p>Atenciosamente,<br>${form.from_name}</p>
    `;

    // Replace variables
    emailBody = emailBody
      .replace(/\{nome\}/gi, lead.name || "")
      .replace(/\{email\}/gi, lead.email || "")
      .replace(/\{telefone\}/gi, lead.phone || "")
      .replace(/\{formulario\}/gi, form.title || "");

    // Add custom data variables
    if (lead.custom_data) {
      Object.entries(lead.custom_data as Record<string, string>).forEach(([key, value]) => {
        emailBody = emailBody.replace(new RegExp(`\\{${key}\\}`, "gi"), value || "");
      });
    }

    console.log(`Sending welcome email to ${lead.email}`);

    // Send email using Resend API directly
    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: `${form.from_name} <${form.from_email || "onboarding@resend.dev"}>`,
        to: [lead.email],
        subject: form.welcome_email_subject || "Bem-vindo!",
        html: emailBody,
      }),
    });

    const emailResult = await emailResponse.json();

    if (!emailResponse.ok) {
      console.error("Email send error:", emailResult);
      return new Response(
        JSON.stringify({ success: false, error: emailResult.message || "Failed to send email" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("Email sent successfully:", emailResult);

    return new Response(
      JSON.stringify({ success: true, emailId: emailResult.id }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("Error sending welcome email:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
