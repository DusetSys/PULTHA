import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  // Handle CORS
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    console.log("[Browser Billing] Starting billing process...");

    // Get pricing configuration
    const { data: pricing } = await supabase
      .from("pricing_configs")
      .select("price_per_environment, is_active")
      .eq("platform", "browser_environment")
      .single();

    if (!pricing?.is_active) {
      console.log("[Browser Billing] Billing is inactive, skipping...");
      return new Response(
        JSON.stringify({ success: true, message: "Billing inactive", processed: 0 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const pricePerDay = pricing.price_per_environment || 0.50;
    const now = new Date();

    // Get all installed browsers that need billing (next_billing_at <= now)
    const { data: browsersToBill, error: fetchError } = await supabase
      .from("browser_sessions")
      .select("id, user_id, browser_name, proxy_country, next_billing_at, total_cost")
      .eq("is_installed", true)
      .lte("next_billing_at", now.toISOString());

    if (fetchError) {
      throw new Error(`Failed to fetch browsers: ${fetchError.message}`);
    }

    console.log(`[Browser Billing] Found ${browsersToBill?.length || 0} browsers to bill`);

    let processed = 0;
    let failed = 0;
    const results: { sessionId: string; status: string; error?: string }[] = [];

    for (const browser of browsersToBill || []) {
      try {
        // Get user credits
        const { data: userCredits } = await supabase
          .from("user_credits")
          .select("balance")
          .eq("user_id", browser.user_id)
          .single();

        const currentBalance = userCredits?.balance || 0;

        if (currentBalance < pricePerDay) {
          // Insufficient balance - uninstall browser
          console.log(`[Browser Billing] User ${browser.user_id} has insufficient balance for browser ${browser.id}`);
          
          // Mark as uninstalled
          await supabase
            .from("browser_sessions")
            .update({
              is_installed: false,
              is_active: false,
              updated_at: now.toISOString()
            })
            .eq("id", browser.id);

          // Create notification
          await supabase
            .from("notifications")
            .insert({
              user_id: browser.user_id,
              title: "Navegador Desinstalado",
              message: `Seu navegador ${browser.browser_name} (${browser.proxy_country}) foi desinstalado por saldo insuficiente.`,
              type: "warning",
              data: { browser_id: browser.id }
            });

          results.push({ sessionId: browser.id, status: "uninstalled_insufficient_balance" });
          continue;
        }

        // Deduct credits
        const newBalance = currentBalance - pricePerDay;
        await supabase
          .from("user_credits")
          .update({ balance: newBalance, updated_at: now.toISOString() })
          .eq("user_id", browser.user_id);

        // Record transaction
        await supabase
          .from("credit_transactions")
          .insert({
            user_id: browser.user_id,
            amount: -pricePerDay,
            balance_after: newBalance,
            type: "debit",
            description: `Renovação automática: ${browser.browser_name} (${browser.proxy_country})`,
            reference_type: "browser_session",
            reference_id: browser.id,
          });

        // Update browser billing info
        const nextBilling = new Date(now.getTime() + 24 * 60 * 60 * 1000);
        const newTotalCost = (browser.total_cost || 0) + pricePerDay;

        await supabase
          .from("browser_sessions")
          .update({
            last_billed_at: now.toISOString(),
            next_billing_at: nextBilling.toISOString(),
            total_cost: newTotalCost,
            updated_at: now.toISOString()
          })
          .eq("id", browser.id);

        console.log(`[Browser Billing] Billed browser ${browser.id} for user ${browser.user_id}: R$ ${pricePerDay}`);
        
        processed++;
        results.push({ sessionId: browser.id, status: "billed" });

      } catch (error) {
        console.error(`[Browser Billing] Error billing browser ${browser.id}:`, error);
        failed++;
        results.push({ 
          sessionId: browser.id, 
          status: "error", 
          error: error instanceof Error ? error.message : "Unknown error" 
        });
      }
    }

    console.log(`[Browser Billing] Completed: ${processed} billed, ${failed} failed`);

    return new Response(
      JSON.stringify({
        success: true,
        processed,
        failed,
        pricePerDay,
        results,
        timestamp: now.toISOString()
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("[Browser Billing] Error:", error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : "Unknown error" 
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
