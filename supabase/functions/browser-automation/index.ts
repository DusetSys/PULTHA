import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface AutomationRequest {
  action: 'start_session' | 'stop_session' | 'send_message' | 'check_status' | 'get_screenshot';
  accountId?: string;
  sessionId?: string;
  platform?: string;
  credentials?: {
    email?: string;
    password?: string;
  };
  proxy?: {
    type: string;
    host: string;
    port: string;
    username?: string;
    password?: string;
  } | null;
  message?: {
    recipient: string;
    content: string;
    mediaUrl?: string;
  };
}

interface BrowserSession {
  id: string;
  accountId: string;
  platform: string;
  status: 'starting' | 'running' | 'stopped' | 'error';
  browserFingerprint: string;
  userAgent: string;
  viewport: { width: number; height: number };
  proxy: AutomationRequest['proxy'];
  createdAt: string;
  lastActivity: string;
}

// Simulated browser sessions storage (in production, use Redis or database)
const activeSessions = new Map<string, BrowserSession>();

// Platform-specific configurations
const PLATFORM_CONFIGS = {
  whatsapp: {
    loginUrl: 'https://web.whatsapp.com',
    selectors: {
      qrCode: 'canvas[aria-label="Scan me!"]',
      chatInput: 'div[data-tab="10"]',
      sendButton: 'button[aria-label="Send"]',
    },
    userAgents: [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    ],
  },
  telegram: {
    loginUrl: 'https://web.telegram.org/k/',
    selectors: {
      phoneInput: 'input[type="tel"]',
      codeInput: 'input.input-field-input',
      chatInput: '.input-message-input',
      sendButton: '.btn-send',
    },
    userAgents: [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    ],
  },
  instagram: {
    loginUrl: 'https://www.instagram.com/accounts/login/',
    selectors: {
      usernameInput: 'input[name="username"]',
      passwordInput: 'input[name="password"]',
      loginButton: 'button[type="submit"]',
      dmButton: 'svg[aria-label="Direct"]',
    },
    userAgents: [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1',
    ],
  },
  facebook: {
    loginUrl: 'https://www.facebook.com/login',
    selectors: {
      emailInput: 'input[name="email"]',
      passwordInput: 'input[name="pass"]',
      loginButton: 'button[name="login"]',
    },
    userAgents: [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    ],
  },
  twitter: {
    loginUrl: 'https://twitter.com/i/flow/login',
    selectors: {
      usernameInput: 'input[autocomplete="username"]',
      passwordInput: 'input[name="password"]',
      nextButton: '[role="button"]',
    },
    userAgents: [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    ],
  },
  youtube: {
    loginUrl: 'https://accounts.google.com/signin',
    selectors: {
      emailInput: 'input[type="email"]',
      passwordInput: 'input[type="password"]',
      nextButton: '#identifierNext',
    },
    userAgents: [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    ],
  },
  tiktok: {
    loginUrl: 'https://www.tiktok.com/login/phone-or-email/email',
    selectors: {
      emailInput: 'input[name="username"]',
      passwordInput: 'input[type="password"]',
      loginButton: 'button[type="submit"]',
    },
    userAgents: [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1',
    ],
  },
};

// Generate unique browser fingerprint
function generateFingerprint(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let fingerprint = '';
  for (let i = 0; i < 32; i++) {
    fingerprint += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return fingerprint;
}

// Get random user agent for platform
function getRandomUserAgent(platform: string): string {
  const config = PLATFORM_CONFIGS[platform as keyof typeof PLATFORM_CONFIGS];
  if (!config) return PLATFORM_CONFIGS.whatsapp.userAgents[0];
  return config.userAgents[Math.floor(Math.random() * config.userAgents.length)];
}

// Get random viewport size
function getRandomViewport(): { width: number; height: number } {
  const viewports = [
    { width: 1920, height: 1080 },
    { width: 1366, height: 768 },
    { width: 1440, height: 900 },
    { width: 1536, height: 864 },
  ];
  return viewports[Math.floor(Math.random() * viewports.length)];
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Não autorizado' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Token inválido' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const request: AutomationRequest = await req.json();
    console.log(`[browser-automation] Action: ${request.action}, Platform: ${request.platform}`);

    switch (request.action) {
      case 'start_session': {
        if (!request.accountId || !request.platform) {
          return new Response(JSON.stringify({ error: 'accountId e platform são obrigatórios' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        const sessionId = `session_${Date.now()}_${Math.random().toString(36).substring(7)}`;
        const session: BrowserSession = {
          id: sessionId,
          accountId: request.accountId,
          platform: request.platform,
          status: 'starting',
          browserFingerprint: generateFingerprint(),
          userAgent: getRandomUserAgent(request.platform),
          viewport: getRandomViewport(),
          proxy: request.proxy,
          createdAt: new Date().toISOString(),
          lastActivity: new Date().toISOString(),
        };

        activeSessions.set(sessionId, session);

        console.log(`[browser-automation] Starting session ${sessionId} for ${request.platform}`);
        console.log(`[browser-automation] User Agent: ${session.userAgent}`);
        console.log(`[browser-automation] Viewport: ${session.viewport.width}x${session.viewport.height}`);
        console.log(`[browser-automation] Proxy: ${request.proxy ? `${request.proxy.type}://${request.proxy.host}:${request.proxy.port}` : 'None'}`);

        // Simulate browser startup (in production, would launch Playwright/Puppeteer)
        await new Promise(resolve => setTimeout(resolve, 2000));

        // Simulate login process
        console.log(`[browser-automation] Navigating to ${PLATFORM_CONFIGS[request.platform as keyof typeof PLATFORM_CONFIGS]?.loginUrl}`);
        await new Promise(resolve => setTimeout(resolve, 1500));

        if (request.credentials?.email && request.credentials?.password) {
          console.log(`[browser-automation] Filling login credentials for ${request.credentials.email}`);
          await new Promise(resolve => setTimeout(resolve, 1000));
          
          console.log(`[browser-automation] Submitting login form`);
          await new Promise(resolve => setTimeout(resolve, 2000));
        }

        // Update session status
        session.status = 'running';
        session.lastActivity = new Date().toISOString();
        activeSessions.set(sessionId, session);

        console.log(`[browser-automation] Session ${sessionId} is now running`);

        return new Response(JSON.stringify({
          success: true,
          sessionId,
          session: {
            id: session.id,
            status: session.status,
            platform: session.platform,
            viewport: session.viewport,
            hasProxy: !!session.proxy,
          }
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'stop_session': {
        if (!request.sessionId) {
          return new Response(JSON.stringify({ error: 'sessionId é obrigatório' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        const session = activeSessions.get(request.sessionId);

        // IMPORTANT: Edge functions are stateless and can cold-start between calls.
        // If the session is not found, treat it as already stopped (idempotent).
        if (!session) {
          console.warn(`[browser-automation] Session ${request.sessionId} not found (already stopped)`);
          return new Response(
            JSON.stringify({
              success: true,
              message: 'Sessão já estava encerrada',
              sessionId: request.sessionId,
            }),
            {
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          );
        }

        console.log(`[browser-automation] Stopping session ${request.sessionId}`);

        // Simulate browser shutdown
        await new Promise(resolve => setTimeout(resolve, 1000));

        session.status = 'stopped';
        activeSessions.delete(request.sessionId);

        console.log(`[browser-automation] Session ${request.sessionId} stopped`);

        return new Response(JSON.stringify({
          success: true,
          message: 'Sessão encerrada',
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'send_message': {
        if (!request.sessionId || !request.message) {
          return new Response(JSON.stringify({ error: 'sessionId e message são obrigatórios' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        const session = activeSessions.get(request.sessionId);
        if (!session || session.status !== 'running') {
          return new Response(JSON.stringify({ error: 'Sessão não está ativa' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        console.log(`[browser-automation] Sending message to ${request.message.recipient}`);
        
        // Simulate message sending with realistic delay
        const delay = 1000 + Math.random() * 2000;
        await new Promise(resolve => setTimeout(resolve, delay));

        // Simulate success (95% success rate)
        const success = Math.random() > 0.05;

        session.lastActivity = new Date().toISOString();
        activeSessions.set(request.sessionId, session);

        if (success) {
          console.log(`[browser-automation] Message sent successfully to ${request.message.recipient}`);
          return new Response(JSON.stringify({
            success: true,
            message: 'Mensagem enviada',
            timestamp: new Date().toISOString(),
          }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        } else {
          console.log(`[browser-automation] Failed to send message to ${request.message.recipient}`);
          return new Response(JSON.stringify({
            success: false,
            error: 'Falha ao enviar mensagem',
          }), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
      }

      case 'check_status': {
        if (!request.sessionId) {
          return new Response(JSON.stringify({ error: 'sessionId é obrigatório' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        const session = activeSessions.get(request.sessionId);
        if (!session) {
          return new Response(JSON.stringify({
            exists: false,
            status: 'not_found',
          }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        return new Response(JSON.stringify({
          exists: true,
          status: session.status,
          platform: session.platform,
          lastActivity: session.lastActivity,
          hasProxy: !!session.proxy,
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'get_screenshot': {
        if (!request.sessionId) {
          return new Response(JSON.stringify({ error: 'sessionId é obrigatório' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        const session = activeSessions.get(request.sessionId);
        if (!session || session.status !== 'running') {
          return new Response(JSON.stringify({ error: 'Sessão não está ativa' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        // In production, this would return an actual screenshot
        console.log(`[browser-automation] Capturing screenshot for session ${request.sessionId}`);

        return new Response(JSON.stringify({
          success: true,
          message: 'Screenshot não disponível na versão simulada',
          // screenshot: base64EncodedImage
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      default:
        return new Response(JSON.stringify({ error: 'Ação inválida' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
    }

  } catch (error) {
    console.error('[browser-automation] Error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Erro desconhecido';
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
