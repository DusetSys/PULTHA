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

// Helper to safely fetch from Puppeteer server with timeout and error handling
async function fetchPuppeteer(endpoint: string, options: RequestInit = {}): Promise<{ success: boolean; data?: any; error?: string }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000); // 30s timeout

  try {
    console.log(`[puppeteer-whatsapp] Fetching: ${PUPPETEER_SERVER_URL}${endpoint}`);
    
    const response = await fetch(`${PUPPETEER_SERVER_URL}${endpoint}`, {
      ...options,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    const contentType = response.headers.get('content-type') || '';
    const text = await response.text();

    console.log(`[puppeteer-whatsapp] Response status: ${response.status}, content-type: ${contentType}`);

    // Check if response is HTML (server error page)
    if (text.startsWith('<!DOCTYPE') || text.startsWith('<html') || contentType.includes('text/html')) {
      const lowerText = text.toLowerCase();
      const looksUnavailable =
        response.status === 502 ||
        lowerText.includes('service is currently unavailable') ||
        lowerText.includes("render’s documentation") ||
        lowerText.includes("render's documentation") ||
        lowerText.includes('502 bad gateway');

      if (looksUnavailable) {
        console.error('[puppeteer-whatsapp] Upstream unavailable (HTML/502)');
        return {
          success: false,
          error:
            'Servidor Puppeteer indisponível no momento (502). Verifique o serviço do Puppeteer e tente novamente.',
        };
      }

      console.error('[puppeteer-whatsapp] Server returned HTML instead of JSON - server may be starting up');
      return {
        success: false,
        error: 'Servidor Puppeteer está iniciando. Aguarde 30 segundos e tente novamente.',
      };
    }

    // Try to parse JSON
    try {
      const data = JSON.parse(text);
      return { success: true, data };
    } catch {
      console.error('[puppeteer-whatsapp] Failed to parse response as JSON:', text.substring(0, 200));
      return {
        success: false,
        error: 'Resposta inválida do servidor Puppeteer',
      };
    }
  } catch (err: unknown) {
    clearTimeout(timeoutId);
    
    const error = err as Error;
    if (error.name === 'AbortError') {
      return {
        success: false,
        error: 'Timeout: Servidor Puppeteer não respondeu em 30 segundos. O servidor pode estar iniciando.',
      };
    }

    console.error('[puppeteer-whatsapp] Fetch error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erro de conexão com servidor Puppeteer',
    };
  }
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
        const result = await fetchPuppeteer('/health');

        if (!result.success) {
          const msg = result.error || 'Servidor Puppeteer indisponível';
          const lower = msg.toLowerCase();
          const isStarting = lower.includes('iniciando') || lower.includes('timeout');

          return new Response(
            JSON.stringify({
              status: isStarting ? 'starting' : 'offline',
              error: msg,
              message: isStarting
                ? 'Servidor Puppeteer está iniciando. Aguarde alguns segundos e tente novamente.'
                : 'Servidor Puppeteer não está disponível.',
              retryAfterSeconds: isStarting ? 8 : null,
            }),
            {
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          );
        }

        return new Response(JSON.stringify(result.data), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'create_session': {
        const sessionId = request.sessionId || `wa_${user.id}_${Date.now()}`;
        
        const result = await fetchPuppeteer('/session/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId }),
        });
        
        if (!result.success) {
          return new Response(JSON.stringify({ 
            success: false, 
            error: result.error 
          }), {
            status: 503,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        const data = result.data;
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

        const result = await fetchPuppeteer('/session/status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: request.sessionId }),
        });
        
        if (!result.success) {
          return new Response(JSON.stringify({ 
            success: false, 
            status: 'error',
            error: result.error 
          }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        const data = result.data;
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

        const result = await fetchPuppeteer('/session/screenshot', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: request.sessionId }),
        });
        
        if (!result.success) {
          return new Response(JSON.stringify({ 
            success: false, 
            error: result.error 
          }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        const data = result.data;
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

        const result = await fetchPuppeteer('/session/close', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: request.sessionId }),
        });
        
        if (!result.success) {
          return new Response(JSON.stringify({ 
            success: false, 
            error: result.error 
          }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        const data = result.data;
        return new Response(JSON.stringify({
          success: data.success,
          message: data.message,
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'close_all_sessions': {
        const result = await fetchPuppeteer('/session/close-all', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });
        
        if (!result.success) {
          return new Response(JSON.stringify({ 
            success: false, 
            error: result.error 
          }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        const data = result.data;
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
