import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface HyperbrowserRequest {
  action: 'create_session' | 'stop_session' | 'navigate' | 'screenshot' | 'scrape' | 'scrape_with_screenshot' | 'get_session' | 'speed_test' | 'save_session' | 'restore_session' | 'close_all_sessions' | 'connectivity_test';
  sessionId?: string;
  url?: string;
  browserSessionId?: string;
  proxyCountry?: string;
  userAgent?: string;
  accountId?: string;
}

// Helper function to safely parse API responses
async function parseApiResponse(response: Response, context: string): Promise<{ ok: boolean; data?: any; error?: string }> {
  const contentType = response.headers.get('content-type') || '';
  const responseText = await response.text();
  
  console.log(`${context} - Status: ${response.status}, Content-Type: ${contentType}`);
  
  if (!response.ok) {
    console.error(`${context} - Error response: ${responseText.substring(0, 500)}`);
    return { 
      ok: false, 
      error: `API returned ${response.status}: ${contentType.includes('html') ? 'HTML error page (check API key and endpoint)' : responseText.substring(0, 200)}` 
    };
  }
  
  if (!contentType.includes('application/json')) {
    console.error(`${context} - Non-JSON response: ${responseText.substring(0, 500)}`);
    return { 
      ok: false, 
      error: `Expected JSON but got ${contentType}. Response: ${responseText.substring(0, 100)}` 
    };
  }
  
  try {
    const data = JSON.parse(responseText);
    return { ok: true, data };
  } catch (e) {
    console.error(`${context} - JSON parse error: ${e}`);
    return { ok: false, error: `Failed to parse JSON: ${responseText.substring(0, 100)}` };
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const HYPERBROWSER_API_KEY = Deno.env.get('HYPERBROWSER_API_KEY');
    
    if (!HYPERBROWSER_API_KEY) {
      console.error('HYPERBROWSER_API_KEY not configured');
      return new Response(
        JSON.stringify({ error: 'Hyperbrowser API key not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    // DB client (service role)
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    });

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ success: false, error: 'Não autenticado', code: 'NO_AUTH' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Auth client (anon key + forwarded Authorization header)
    const supabaseAuth = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });

    const token = authHeader.replace(/^Bearer\s+/i, '');

    const extractUserIdFromJwt = (jwt: string): string | null => {
      try {
        const parts = jwt.split('.');
        if (parts.length < 2) return null;
        const payload = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const json = JSON.parse(atob(payload));
        return typeof json?.sub === 'string' ? json.sub : null;
      } catch {
        return null;
      }
    };

    let user = null as any;
    const { data: userData, error: authError } = await supabaseAuth.auth.getUser();
    user = userData?.user ?? null;

    if (!user && authError?.message?.includes('Auth session missing') && token) {
      const sub = extractUserIdFromJwt(token);
      if (sub) {
        console.warn('[Hyperbrowser] Auth session missing; falling back to JWT sub claim');
        user = { id: sub };
      }
    }

    if (!user) {
      return new Response(
        JSON.stringify({ success: false, error: 'Sessão expirada. Faça login novamente.', code: 'SESSION_EXPIRED' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const request: HyperbrowserRequest = await req.json();
    // CORRECT BASE URL - NOT /api/v1
    const baseUrl = 'https://api.hyperbrowser.ai/api';

    console.log(`Hyperbrowser action: ${request.action} for user ${user.id}`);

    switch (request.action) {
      case 'create_session': {
        // Free plan allows only 1 active session.
        // Strategy:
        // 1) Reuse an existing active session for this browserSessionId (if present)
        // 2) Otherwise, stop any known active sessions (DB + API list), wait briefly, then create a new one.

        const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

        // 1) Reuse existing session for this BrowserSession (best UX on free plan)
        if (request.browserSessionId) {
          try {
            const { data: bsRow, error: bsErr } = await supabase
              .from('browser_sessions')
              .select('session_data, is_active')
              .eq('id', request.browserSessionId)
              .maybeSingle();

            if (!bsErr && bsRow?.session_data) {
              const existingId = bsRow.session_data?.hyperbrowser_session_id || bsRow.session_data?.id;
              const existingWs = bsRow.session_data?.hyperbrowser_ws_url || bsRow.session_data?.wsEndpoint;
              const existingLiveUrl = bsRow.session_data?.live_url || bsRow.session_data?.liveUrl;

              if (existingId) {
                const checkResp = await fetch(`${baseUrl}/session/${existingId}`, {
                  method: 'GET',
                  headers: { 'x-api-key': HYPERBROWSER_API_KEY },
                });
                const checked = await parseApiResponse(checkResp, 'get_existing_session');

                // API sometimes returns the session at root, sometimes under { session }
                const sessionObj = checked.data?.session ?? checked.data;
                const status = sessionObj?.status;

                if (checked.ok && status === 'active') {
                  return new Response(
                    JSON.stringify({
                      success: true,
                      reused: true,
                      session: sessionObj,
                      sessionId: existingId,
                      wsEndpoint: sessionObj?.wsEndpoint || existingWs,
                      liveUrl: sessionObj?.liveUrl || existingLiveUrl,
                    }),
                    { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
                  );
                }
              }
            }
          } catch (e) {
            console.log('Could not reuse existing session:', e);
          }
        }

        // 2) Stop any known active sessions from DB (sessions previously created by our app)
        try {
          const { data: dbSessions, error: dbErr } = await supabase
            .from('browser_sessions')
            .select('id, session_data')
            .eq('user_id', user.id)
            .eq('is_active', true);

          if (!dbErr && dbSessions?.length) {
            const idsToStop = Array.from(
              new Set(
                dbSessions
                  .map((s: any) => s?.session_data?.hyperbrowser_session_id || s?.session_data?.id)
                  .filter(Boolean)
              )
            ) as string[];

            if (idsToStop.length) {
              console.log(`Stopping ${idsToStop.length} Hyperbrowser session(s) found in DB...`);
              for (const hbId of idsToStop) {
                const stopResp = await fetch(`${baseUrl}/session/${hbId}/stop`, {
                  method: 'PUT',
                  headers: { 'x-api-key': HYPERBROWSER_API_KEY },
                });
                const stopped = await parseApiResponse(stopResp, `stop_db_session_${hbId}`);
                if (!stopped.ok) console.log(`Stop failed for ${hbId}: ${stopped.error}`);
              }

              // Best-effort: reflect that we stopped things
              await supabase
                .from('browser_sessions')
                .update({ is_active: false })
                .eq('user_id', user.id)
                .eq('is_active', true);
            }
          }
        } catch (e) {
          console.log('Could not stop sessions from DB:', e);
        }

        // 3) Stop any other active sessions reported by Hyperbrowser API
        try {
          const listResp = await fetch(`${baseUrl}/sessions?status=active&pageSize=50`, {
            method: 'GET',
            headers: { 'x-api-key': HYPERBROWSER_API_KEY },
          });
          const listed = await parseApiResponse(listResp, 'list_sessions');

          if (listed.ok) {
            const activeSessions = (listed.data?.sessions || []).filter((s: any) => s?.status === 'active');
            if (activeSessions.length) {
              console.log(`Stopping ${activeSessions.length} active session(s) from API list...`);
              for (const s of activeSessions) {
                const stopResp = await fetch(`${baseUrl}/session/${s.id}/stop`, {
                  method: 'PUT',
                  headers: { 'x-api-key': HYPERBROWSER_API_KEY },
                });
                const stopped = await parseApiResponse(stopResp, `stop_list_session_${s.id}`);
                if (!stopped.ok) console.log(`Stop failed for ${s.id}: ${stopped.error}`);
              }
            }
          } else {
            console.log(`Could not list sessions: ${listed.error}`);
          }
        } catch (e) {
          console.log('Could not list/stop sessions via API:', e);
        }

        // 4) Wait briefly for the stop(s) to take effect (avoids immediate 429 on free plan)
        for (let attempt = 1; attempt <= 5; attempt++) {
          await sleep(800);
          try {
            const listResp = await fetch(`${baseUrl}/sessions?status=active&pageSize=10`, {
              method: 'GET',
              headers: { 'x-api-key': HYPERBROWSER_API_KEY },
            });
            const listed = await parseApiResponse(listResp, `list_sessions_wait_${attempt}`);
            if (!listed.ok) break;

            const activeSessions = (listed.data?.sessions || []).filter((s: any) => s?.status === 'active');
            if (activeSessions.length === 0) break;
            console.log(`Still ${activeSessions.length} active session(s) after stop, waiting...`);
          } catch {
            break;
          }
        }

        // Build session config with proxy if available
        const sessionConfig: any = {};

        // Fetch proxy settings from browser_sessions if browserSessionId provided
        if (request.browserSessionId) {
          try {
            const { data: browserSession, error: bsError } = await supabase
              .from('browser_sessions')
              .select('proxy_id')
              .eq('id', request.browserSessionId)
              .maybeSingle();

            if (!bsError && browserSession?.proxy_id) {
              const { data: proxyData, error: proxyError } = await supabase
                .from('proxy_pool')
                .select('*')
                .eq('id', browserSession.proxy_id)
                .maybeSingle();

              if (!proxyError && proxyData && proxyData.is_active && proxyData.is_healthy) {
                sessionConfig.proxy = {
                  type: proxyData.proxy_type === 'socks5' ? 'socks5' : 'http',
                  server: `${proxyData.host}:${proxyData.port}`,
                  username: proxyData.username || undefined,
                  password: proxyData.password || undefined,
                };
                console.log(`[Hyperbrowser] Using proxy: ${proxyData.name} (${proxyData.host}:${proxyData.port})`);
              } else if (proxyError) {
                console.log(`[Hyperbrowser] Could not fetch proxy: ${proxyError.message}`);
              } else if (proxyData && (!proxyData.is_active || !proxyData.is_healthy)) {
                console.log(`[Hyperbrowser] Proxy ${proxyData.name} is inactive or unhealthy, skipping`);
              }
            }
          } catch (e) {
            console.log('[Hyperbrowser] Error fetching proxy settings:', e);
          }
        }

        console.log('Creating Hyperbrowser session with config:', JSON.stringify(sessionConfig));

        const createResponse = await fetch(`${baseUrl}/session`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': HYPERBROWSER_API_KEY,
          },
          body: JSON.stringify(sessionConfig),
        });

        const parsed = await parseApiResponse(createResponse, 'create_session');

        if (!parsed.ok) {
          // Return 200 + success:false for expected quota/plan errors so the frontend can show a toast
          // without supabase.functions.invoke throwing a FunctionsHttpError.
          const err = parsed.error || 'Unknown error';

          if (
            err.includes('API returned 429') ||
            err.includes('Maximum number of active sessions') ||
            err.includes('Maximum')
          ) {
            return new Response(
              JSON.stringify({
                success: false,
                code: 429,
                error: 'Maximum active sessions reached (free plan = 1). Close the current session and wait ~10s, then retry.',
                raw: err,
              }),
              { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }

          if (err.includes('API returned 402') || err.toLowerCase().includes('free plan')) {
            return new Response(
              JSON.stringify({
                success: false,
                code: 402,
                error: 'Your current Hyperbrowser plan does not support this feature (e.g., proxies).',
                raw: err,
              }),
              { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }

          return new Response(
            JSON.stringify({ error: err }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        const createData = parsed.data;
        console.log('Hyperbrowser create response:', JSON.stringify(createData));

        if (request.browserSessionId) {
          await supabase
            .from('browser_sessions')
            .update({
              session_data: {
                ...createData,
                hyperbrowser_session_id: createData.id,
                hyperbrowser_ws_url: createData.wsEndpoint,
                live_url: createData.liveUrl,
                status: 'active',
              },
              is_active: true,
              last_used_at: new Date().toISOString(),
            })
            .eq('id', request.browserSessionId);
        }

        return new Response(
          JSON.stringify({
            success: true,
            session: createData,
            sessionId: createData.id,
            wsEndpoint: createData.wsEndpoint,
            liveUrl: createData.liveUrl,
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      case 'close_all_sessions': {
        // Force close ALL active sessions (for 429 recovery)
        const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
        let closedCount = 0;

        console.log('[Hyperbrowser] Closing all active sessions...');

        // 1) Close sessions from DB
        try {
          const { data: dbSessions } = await supabase
            .from('browser_sessions')
            .select('id, session_data')
            .eq('user_id', user.id)
            .eq('is_active', true);

          if (dbSessions?.length) {
            for (const s of dbSessions) {
              const hbId = s?.session_data?.hyperbrowser_session_id || s?.session_data?.id;
              if (hbId) {
                try {
                  await fetch(`${baseUrl}/session/${hbId}/stop`, {
                    method: 'PUT',
                    headers: { 'x-api-key': HYPERBROWSER_API_KEY },
                  });
                  closedCount++;
                } catch (e) {
                  console.log(`Failed to stop session ${hbId}:`, e);
                }
              }
            }

            await supabase
              .from('browser_sessions')
              .update({ is_active: false })
              .eq('user_id', user.id)
              .eq('is_active', true);
          }
        } catch (e) {
          console.log('Error closing DB sessions:', e);
        }

        // 2) Close sessions from API list
        try {
          const listResp = await fetch(`${baseUrl}/sessions?status=active&pageSize=50`, {
            method: 'GET',
            headers: { 'x-api-key': HYPERBROWSER_API_KEY },
          });
          const listed = await parseApiResponse(listResp, 'list_for_close_all');

          if (listed.ok) {
            const activeSessions = (listed.data?.sessions || []).filter((s: any) => s?.status === 'active');
            for (const s of activeSessions) {
              try {
                await fetch(`${baseUrl}/session/${s.id}/stop`, {
                  method: 'PUT',
                  headers: { 'x-api-key': HYPERBROWSER_API_KEY },
                });
                closedCount++;
              } catch (e) {
                console.log(`Failed to stop API session ${s.id}:`, e);
              }
            }
          }
        } catch (e) {
          console.log('Error closing API sessions:', e);
        }

        // Wait longer and verify sessions are closed
        let stillActive = true;
        for (let attempt = 1; attempt <= 8; attempt++) {
          await sleep(1500);
          try {
            const checkResp = await fetch(`${baseUrl}/sessions?status=active&pageSize=10`, {
              method: 'GET',
              headers: { 'x-api-key': HYPERBROWSER_API_KEY },
            });
            const checked = await parseApiResponse(checkResp, `verify_closed_${attempt}`);
            if (checked.ok) {
              const activeSessions = (checked.data?.sessions || []).filter((s: any) => s?.status === 'active');
              if (activeSessions.length === 0) {
                console.log(`[Hyperbrowser] All sessions closed after ${attempt} checks`);
                stillActive = false;
                break;
              }
              console.log(`[Hyperbrowser] Still ${activeSessions.length} active after ${attempt} checks, retrying stop...`);
              // Try to stop any remaining
              for (const s of activeSessions) {
                try {
                  await fetch(`${baseUrl}/session/${s.id}/stop`, {
                    method: 'PUT',
                    headers: { 'x-api-key': HYPERBROWSER_API_KEY },
                  });
                } catch {}
              }
            }
          } catch (e) {
            console.log(`[Hyperbrowser] Error checking sessions:`, e);
            break;
          }
        }

        return new Response(
          JSON.stringify({ success: true, closedCount, stillActive }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      case 'connectivity_test': {
        // Test connectivity to WhatsApp Web and Hyperbrowser API
        console.log('[Hyperbrowser] Running connectivity test...');

        const results: { whatsapp: boolean; hyperbrowser: boolean; errors: string[] } = {
          whatsapp: false,
          hyperbrowser: false,
          errors: [],
        };

        // Test Hyperbrowser API
        try {
          const apiResp = await fetch(`${baseUrl}/sessions?pageSize=1`, {
            method: 'GET',
            headers: { 'x-api-key': HYPERBROWSER_API_KEY },
          });
          results.hyperbrowser = apiResp.ok;
          if (!apiResp.ok) {
            results.errors.push(`Hyperbrowser API: ${apiResp.status}`);
          }
        } catch (e: any) {
          results.errors.push(`Hyperbrowser API: ${e.message}`);
        }

        // Test WhatsApp Web (simple HEAD request)
        try {
          const waResp = await fetch('https://web.whatsapp.com', {
            method: 'HEAD',
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            },
          });
          results.whatsapp = waResp.ok || waResp.status === 302 || waResp.status === 301;
          if (!results.whatsapp) {
            results.errors.push(`WhatsApp Web: ${waResp.status}`);
          }
        } catch (e: any) {
          results.errors.push(`WhatsApp Web: ${e.message}`);
        }

        const success = results.hyperbrowser && results.whatsapp;

        return new Response(
          JSON.stringify({
            success,
            ...results,
            error: success ? null : results.errors.join('; '),
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }


      case 'stop_session': {
        if (!request.sessionId) {
          return new Response(
            JSON.stringify({ error: 'Session ID required' }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        console.log(`Stopping Hyperbrowser session: ${request.sessionId}`);

        const stopResponse = await fetch(`${baseUrl}/session/${request.sessionId}/stop`, {
          method: 'PUT',
          headers: {
            'x-api-key': HYPERBROWSER_API_KEY,
          },
        });

        const parsed = await parseApiResponse(stopResponse, 'stop_session');

        if (request.browserSessionId) {
          await supabase
            .from('browser_sessions')
            .update({
              is_active: false,
              session_data: {
                status: 'stopped',
                stopped_at: new Date().toISOString(),
              },
            })
            .eq('id', request.browserSessionId);
        }

        return new Response(
          JSON.stringify({ success: true, data: parsed.data || null }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      case 'get_session': {
        if (!request.sessionId) {
          return new Response(
            JSON.stringify({ error: 'Session ID required' }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        const getResponse = await fetch(`${baseUrl}/session/${request.sessionId}`, {
          method: 'GET',
          headers: {
            'x-api-key': HYPERBROWSER_API_KEY,
          },
        });

        const parsed = await parseApiResponse(getResponse, 'get_session');

        if (!parsed.ok) {
          return new Response(
            JSON.stringify({ error: parsed.error }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        return new Response(
          JSON.stringify({ success: true, session: parsed.data }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      case 'navigate': {
        if (!request.sessionId || !request.url) {
          return new Response(
            JSON.stringify({ error: 'Session ID and URL required' }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        console.log(`Navigating session ${request.sessionId} to ${request.url}`);

        const navResponse = await fetch(`${baseUrl}/scrape`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': HYPERBROWSER_API_KEY,
          },
          body: JSON.stringify({
            url: request.url,
            sessionId: request.sessionId,
            scrapeOptions: {
              formats: ['html'],
            },
          }),
        });

        const parsed = await parseApiResponse(navResponse, 'navigate');

        if (!parsed.ok) {
          return new Response(
            JSON.stringify({ error: parsed.error }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        return new Response(
          JSON.stringify({ success: true, data: parsed.data }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      case 'screenshot': {
        if (!request.sessionId) {
          return new Response(
            JSON.stringify({ error: 'Session ID required' }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
        const screenshotUrl = request.url || 'about:blank';

        // Create scrape job
        const startResponse = await fetch(`${baseUrl}/scrape`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': HYPERBROWSER_API_KEY,
          },
          body: JSON.stringify({
            url: screenshotUrl,
            sessionId: request.sessionId,
            scrapeOptions: {
              formats: ['screenshot'],
              timeout: 15000,
              waitFor: 1500,
            },
          }),
        });

        const started = await parseApiResponse(startResponse, 'screenshot_start');

        if (!started.ok) {
          return new Response(
            JSON.stringify({ error: started.error }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        // Hyperbrowser may return a jobId (async) OR the result directly depending on endpoint behavior.
        const jobId = started.data?.jobId || started.data?.id;
        const immediateScreenshot =
          started.data?.data?.screenshot ||
          started.data?.screenshot ||
          started.data?.data?.[0]?.screenshot ||
          null;

        if (immediateScreenshot) {
          return new Response(
            JSON.stringify({ success: true, screenshot: immediateScreenshot }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        if (!jobId) {
          return new Response(
            JSON.stringify({ success: false, error: 'Screenshot jobId not returned' }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        // Poll result
        let last: any = null;
        for (let attempt = 1; attempt <= 12; attempt++) {
          await sleep(700);

          const getResponse = await fetch(`${baseUrl}/scrape/${jobId}`, {
            method: 'GET',
            headers: { 'x-api-key': HYPERBROWSER_API_KEY },
          });

          const got = await parseApiResponse(getResponse, `screenshot_get_${attempt}`);
          if (!got.ok) {
            last = { success: false, error: got.error };
            continue;
          }

          const status = got.data?.status;
          const shot =
            got.data?.data?.screenshot ||
            got.data?.screenshot ||
            got.data?.data?.[0]?.screenshot ||
            null;

          last = { status, screenshot: shot };

          if (shot || status === 'completed') break;
        }

        if (!last?.screenshot) {
          return new Response(
            JSON.stringify({ success: true, status: last?.status || 'pending', screenshot: null, jobId }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        return new Response(
          JSON.stringify({ success: true, status: last?.status || 'completed', screenshot: last.screenshot, jobId }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      case 'scrape': {
        if (!request.url) {
          return new Response(
            JSON.stringify({ error: 'URL required' }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        const scrapeConfig: any = {
          url: request.url,
          scrapeOptions: {
            formats: ['markdown', 'html', 'links'],
          },
        };

        if (request.sessionId) {
          scrapeConfig.sessionId = request.sessionId;
        }

        console.log(`Scraping ${request.url}`);

        const scrapeResponse = await fetch(`${baseUrl}/scrape`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': HYPERBROWSER_API_KEY,
          },
          body: JSON.stringify(scrapeConfig),
        });

        const parsed = await parseApiResponse(scrapeResponse, 'scrape');

        if (!parsed.ok) {
          return new Response(
            JSON.stringify({ error: parsed.error }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        return new Response(
          JSON.stringify({ success: true, data: parsed.data }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      case 'scrape_with_screenshot': {
        if (!request.url) {
          return new Response(
            JSON.stringify({ error: 'URL required' }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

        // Verify session is active before scraping
        if (request.sessionId) {
          try {
            const sessionCheckResp = await fetch(`${baseUrl}/session/${request.sessionId}`, {
              method: 'GET',
              headers: { 'x-api-key': HYPERBROWSER_API_KEY },
            });
            const sessionCheck = await parseApiResponse(sessionCheckResp, 'session_check_before_scrape');
            const sessionObj = sessionCheck.data?.session ?? sessionCheck.data;
            const sessionStatus = sessionObj?.status;
            
            if (!sessionCheck.ok || sessionStatus !== 'active') {
              console.log(`Session ${request.sessionId} is not active (status: ${sessionStatus})`);
              return new Response(
                JSON.stringify({ 
                  success: false, 
                  error: 'Session not active', 
                  sessionStatus,
                  data: { html: null, markdown: null, links: null, screenshot: null, status: 'session_inactive' }
                }),
                { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
              );
            }
          } catch (e) {
            console.error('Session check error:', e);
          }
        }

        const extract = (d: any) => {
          const html = d?.data?.html ?? d?.html ?? null;
          const markdown = d?.data?.markdown ?? d?.markdown ?? null;
          const links = d?.data?.links ?? d?.links ?? null;
          const screenshot =
            d?.data?.screenshot ??
            d?.screenshot ??
            d?.data?.[0]?.screenshot ??
            null;

          return { html, markdown, links, screenshot };
        };

        const scrapeWithSSConfig: any = {
          url: request.url,
          scrapeOptions: {
            // Keep this lightweight — WhatsApp is heavy and often fails when extracting markdown/links.
            formats: ['html', 'screenshot'],
            timeout: 30000,
            waitFor: 5000,
          },
        };

        if (request.sessionId) {
          scrapeWithSSConfig.sessionId = request.sessionId;
        }

        console.log(`Scraping with screenshot: ${request.url}`);

        const scrapeWithSSResponse = await fetch(`${baseUrl}/scrape`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': HYPERBROWSER_API_KEY,
          },
          body: JSON.stringify(scrapeWithSSConfig),
        });

        const parsed = await parseApiResponse(scrapeWithSSResponse, 'scrape_with_screenshot');

        if (!parsed.ok) {
          return new Response(
            JSON.stringify({ error: parsed.error }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        const jobId = parsed.data?.jobId || parsed.data?.id;
        let status = parsed.data?.status;
        let result = extract(parsed.data);
        let jobError: string | null =
          parsed.data?.error ? String(parsed.data.error).slice(0, 500) :
          parsed.data?.message ? String(parsed.data.message).slice(0, 500) :
          null;

        // Some API responses include the result immediately.
        if (result.screenshot || result.html || result.markdown) {
          return new Response(
            JSON.stringify({
              success: true,
              data: { ...result, jobId: jobId ?? null, status: status ?? 'completed', error: jobError },
              screenshot: result.screenshot,
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        if (!jobId) {
          return new Response(
            JSON.stringify({ success: false, error: 'Scrape jobId not returned' }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        // Poll result
        for (let attempt = 1; attempt <= 12; attempt++) {
          await sleep(700);

          const getResponse = await fetch(`${baseUrl}/scrape/${jobId}`, {
            method: 'GET',
            headers: { 'x-api-key': HYPERBROWSER_API_KEY },
          });

          const got = await parseApiResponse(getResponse, `scrape_with_screenshot_get_${attempt}`);
          if (!got.ok) continue;

          status = got.data?.status ?? status;

          if (status === 'failed') {
            const rawErr =
              got.data?.error ??
              got.data?.message ??
              got.data?.data?.error ??
              got.data?.data?.message ??
              null;

            jobError = rawErr
              ? String(rawErr).slice(0, 500)
              : (jobError ?? 'Scrape job failed');

            console.log(`[scrape_with_screenshot] Job ${jobId} failed: ${jobError}`);
          }

          const extracted = extract(got.data);

          result = {
            html: extracted.html ?? result.html,
            markdown: extracted.markdown ?? result.markdown,
            links: extracted.links ?? result.links,
            screenshot: extracted.screenshot ?? result.screenshot,
          };

          if (status === 'failed') break;
          if (result.screenshot || result.html || result.markdown || status === 'completed') break;
        }

        return new Response(
          JSON.stringify({
            success: true,
            data: { ...result, jobId, status: status ?? 'pending', error: jobError },
            screenshot: result.screenshot,
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      case 'save_session': {
        // Save session state for persistence (cookies, localStorage, etc.)
        if (!request.sessionId || !request.accountId) {
          return new Response(
            JSON.stringify({ error: 'Session ID and Account ID required' }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        console.log(`Saving session state for account ${request.accountId}`);

        try {
          // Get current session info
          const getResponse = await fetch(`${baseUrl}/session/${request.sessionId}`, {
            method: 'GET',
            headers: { 'x-api-key': HYPERBROWSER_API_KEY },
          });

          const sessionData = await parseApiResponse(getResponse, 'get_session_for_save');

          if (!sessionData.ok) {
            return new Response(
              JSON.stringify({ success: false, error: sessionData.error }),
              { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }

          // Extract cookies and storage from the session using scrape
          const scrapeResponse = await fetch(`${baseUrl}/scrape`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-api-key': HYPERBROWSER_API_KEY,
            },
            body: JSON.stringify({
              url: 'https://web.whatsapp.com',
              sessionId: request.sessionId,
              scrapeOptions: {
                formats: ['html'],
                includeCookies: true,
              },
            }),
          });

          const scrapeData = await parseApiResponse(scrapeResponse, 'scrape_for_session');
          
          // Save session state to social_accounts metadata
          const sessionState = {
            hyperbrowser_session_id: request.sessionId,
            saved_at: new Date().toISOString(),
            session_info: sessionData.data?.session || sessionData.data,
            cookies: scrapeData.data?.cookies || null,
            user_agent: sessionData.data?.session?.userAgent || sessionData.data?.userAgent,
          };

          const { error: updateError } = await supabase
            .from('social_accounts')
            .update({
              metadata: {
                browser_status: 'connected',
                session_state: sessionState,
                last_connected_at: new Date().toISOString(),
              },
            })
            .eq('id', request.accountId);

          if (updateError) {
            console.error('Error saving session state:', updateError);
            return new Response(
              JSON.stringify({ success: false, error: 'Failed to save session state' }),
              { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }

          return new Response(
            JSON.stringify({ success: true, message: 'Session state saved' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        } catch (e) {
          console.error('Save session error:', e);
          return new Response(
            JSON.stringify({ success: false, error: e instanceof Error ? e.message : 'Unknown error' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
      }

      case 'restore_session': {
        // Restore a previously saved session
        if (!request.accountId) {
          return new Response(
            JSON.stringify({ error: 'Account ID required' }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        console.log(`Restoring session for account ${request.accountId}`);

        try {
          // Get saved session state from social_accounts
          const { data: accountData, error: accountError } = await supabase
            .from('social_accounts')
            .select('metadata')
            .eq('id', request.accountId)
            .maybeSingle();

          if (accountError || !accountData) {
            return new Response(
              JSON.stringify({ success: false, error: 'Account not found' }),
              { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }

          const sessionState = accountData.metadata?.session_state;
          
          if (!sessionState) {
            return new Response(
              JSON.stringify({ success: false, error: 'No saved session found', needsNewSession: true }),
              { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }

          // Check if saved session is still valid (less than 7 days old)
          const savedAt = new Date(sessionState.saved_at);
          const now = new Date();
          const daysSinceSave = (now.getTime() - savedAt.getTime()) / (1000 * 60 * 60 * 24);

          if (daysSinceSave > 7) {
            return new Response(
              JSON.stringify({ 
                success: false, 
                error: 'Session expired (older than 7 days)', 
                needsNewSession: true 
              }),
              { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }

          // Try to check if the old session is still active
          const oldSessionId = sessionState.hyperbrowser_session_id;
          if (oldSessionId) {
            const checkResponse = await fetch(`${baseUrl}/session/${oldSessionId}`, {
              method: 'GET',
              headers: { 'x-api-key': HYPERBROWSER_API_KEY },
            });
            
            const checkData = await parseApiResponse(checkResponse, 'check_old_session');
            
            if (checkData.ok && (checkData.data?.status === 'active' || checkData.data?.session?.status === 'active')) {
              // Session still active! Return it
              const session = checkData.data?.session || checkData.data;
              return new Response(
                JSON.stringify({
                  success: true,
                  restored: true,
                  sessionId: oldSessionId,
                  session,
                  liveUrl: session?.liveUrl,
                  wsEndpoint: session?.wsEndpoint,
                }),
                { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
              );
            }
          }

          // Old session is not active, need to create a new one
          // The cookies and user agent from the saved state can help maintain the "logged in" state
          return new Response(
            JSON.stringify({
              success: false,
              error: 'Saved session is no longer active',
              needsNewSession: true,
              savedState: {
                userAgent: sessionState.user_agent,
                savedAt: sessionState.saved_at,
              },
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        } catch (e) {
          console.error('Restore session error:', e);
          return new Response(
            JSON.stringify({ success: false, error: e instanceof Error ? e.message : 'Unknown error' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
      }

      default:
        return new Response(
          JSON.stringify({ error: 'Invalid action' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
    }
  } catch (error) {
    console.error('Hyperbrowser error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
