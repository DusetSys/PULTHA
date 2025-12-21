import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const PUPPETEER_SERVER_URL = 'https://whatsapp-puppeteer-server.onrender.com';

interface PuppeteerRequest {
  action: 'create_session' | 'check_status' | 'screenshot' | 'close_session' | 'close_all_sessions' | 'health_check';
  sessionId?: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'No authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const request: PuppeteerRequest = await req.json();
    console.log(`[puppeteer-whatsapp] Action: ${request.action}, User: ${user.id}`);

    switch (request.action) {
      case 'health_check': {
        const response = await fetch(`${PUPPETEER_SERVER_URL}/health`);
        const data = await response.json();
        return new Response(JSON.stringify(data), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'create_session': {
        const sessionId = request.sessionId || `wa_${user.id}_${Date.now()}`;
        
        const response = await fetch(`${PUPPETEER_SERVER_URL}/session/create`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId }),
        });
        
        const data = await response.json();
        console.log(`[puppeteer-whatsapp] Session created: ${sessionId}, Status: ${data.status}`);
        
        return new Response(JSON.stringify({
          success: true,
          sessionId: data.sessionId,
          status: data.status,
          qrCode: data.qrCode,
          phoneNumber: data.phoneNumber,
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'check_status': {
        if (!request.sessionId) {
          return new Response(JSON.stringify({ error: 'sessionId required' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        const response = await fetch(`${PUPPETEER_SERVER_URL}/session/status`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: request.sessionId }),
        });
        
        const data = await response.json();
        
        return new Response(JSON.stringify({
          success: true,
          status: data.status,
          qrCode: data.qrCode,
          phoneNumber: data.phoneNumber,
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'screenshot': {
        if (!request.sessionId) {
          return new Response(JSON.stringify({ error: 'sessionId required' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        const response = await fetch(`${PUPPETEER_SERVER_URL}/session/screenshot`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: request.sessionId }),
        });
        
        const data = await response.json();
        
        return new Response(JSON.stringify({
          success: data.success,
          screenshot: data.screenshot,
          error: data.error,
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'close_session': {
        if (!request.sessionId) {
          return new Response(JSON.stringify({ error: 'sessionId required' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        const response = await fetch(`${PUPPETEER_SERVER_URL}/session/close`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: request.sessionId }),
        });
        
        const data = await response.json();
        
        return new Response(JSON.stringify({
          success: data.success,
          message: data.message,
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'close_all_sessions': {
        const response = await fetch(`${PUPPETEER_SERVER_URL}/session/close-all`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });
        
        const data = await response.json();
        
        return new Response(JSON.stringify({
          success: data.success,
          closedCount: data.closedCount,
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      default:
        return new Response(JSON.stringify({ error: 'Invalid action' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
    }
  } catch (error) {
    console.error('[puppeteer-whatsapp] Error:', error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : 'Unknown error' 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
