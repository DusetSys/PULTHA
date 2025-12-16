import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface HyperbrowserRequest {
  action: 'create_session' | 'stop_session' | 'navigate' | 'screenshot' | 'scrape' | 'scrape_with_screenshot' | 'get_session';
  sessionId?: string;
  url?: string;
  browserSessionId?: string;
  proxyCountry?: string;
  userAgent?: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const HYPERBROWSER_API_KEY = Deno.env.get('HYPERBROWSER_API_KEY');
    
    if (!HYPERBROWSER_API_KEY) {
      return new Response(
        JSON.stringify({ error: 'Hyperbrowser API key not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const request: HyperbrowserRequest = await req.json();
    const baseUrl = 'https://app.hyperbrowser.ai/api/v1';

    console.log(`Hyperbrowser action: ${request.action} for user ${user.id}`);

    switch (request.action) {
      case 'create_session': {
        // Create a new browser session with Hyperbrowser
        const sessionConfig: any = {
          profile: {
            persistProfile: true,
          },
        };

        // Add proxy configuration if specified
        if (request.proxyCountry) {
          sessionConfig.proxy = {
            type: 'hyperbrowser',
            country: request.proxyCountry,
          };
        }

        // Add custom user agent if specified
        if (request.userAgent) {
          sessionConfig.profile.userAgent = request.userAgent;
        }

        console.log('Creating Hyperbrowser session with config:', JSON.stringify(sessionConfig));

        const createResponse = await fetch(`${baseUrl}/sessions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': HYPERBROWSER_API_KEY,
          },
          body: JSON.stringify(sessionConfig),
        });

        const createData = await createResponse.json();
        console.log('Hyperbrowser create response:', JSON.stringify(createData));

        if (!createResponse.ok) {
          return new Response(
            JSON.stringify({ 
              error: 'Failed to create Hyperbrowser session', 
              details: createData 
            }),
            { status: createResponse.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        // Update browser_sessions table with Hyperbrowser session info
        if (request.browserSessionId) {
          await supabase
            .from('browser_sessions')
            .update({
              session_data: {
                ...createData,
                hyperbrowser_session_id: createData.id,
                hyperbrowser_ws_url: createData.wsEndpoint,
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

      case 'stop_session': {
        if (!request.sessionId) {
          return new Response(
            JSON.stringify({ error: 'Session ID required' }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        console.log(`Stopping Hyperbrowser session: ${request.sessionId}`);

        const stopResponse = await fetch(`${baseUrl}/sessions/${request.sessionId}/stop`, {
          method: 'POST',
          headers: {
            'x-api-key': HYPERBROWSER_API_KEY,
          },
        });

        const stopData = await stopResponse.json();
        console.log('Hyperbrowser stop response:', JSON.stringify(stopData));

        // Update browser_sessions if linked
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
          JSON.stringify({ success: true, data: stopData }),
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

        const getResponse = await fetch(`${baseUrl}/sessions/${request.sessionId}`, {
          method: 'GET',
          headers: {
            'x-api-key': HYPERBROWSER_API_KEY,
          },
        });

        const sessionData = await getResponse.json();

        return new Response(
          JSON.stringify({ success: true, session: sessionData }),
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

        // Use scrape endpoint for navigation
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

        const navData = await navResponse.json();

        return new Response(
          JSON.stringify({ success: true, data: navData }),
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

        const screenshotUrl = request.url || 'about:blank';
        
        const screenshotResponse = await fetch(`${baseUrl}/scrape`, {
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
            },
          }),
        });

        const screenshotData = await screenshotResponse.json();

        return new Response(
          JSON.stringify({ success: true, data: screenshotData }),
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

        const scrapeData = await scrapeResponse.json();

        return new Response(
          JSON.stringify({ success: true, data: scrapeData }),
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

        const scrapeWithSSConfig: any = {
          url: request.url,
          scrapeOptions: {
            formats: ['markdown', 'html', 'links', 'screenshot'],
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

        const scrapeWithSSData = await scrapeWithSSResponse.json();
        console.log('Scrape with screenshot response received');

        return new Response(
          JSON.stringify({ success: true, data: scrapeWithSSData }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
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
