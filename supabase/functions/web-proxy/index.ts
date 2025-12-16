import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { url } = await req.json();

    if (!url) {
      return new Response(
        JSON.stringify({ error: 'URL is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate URL format
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url);
    } catch {
      return new Response(
        JSON.stringify({ error: 'Invalid URL format' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Fetching URL:', url);

    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7',
      },
    });

    const contentType = response.headers.get('content-type') || 'text/html';
    let content = await response.text();

    const baseUrl = parsedUrl;
    
    // Rewrite relative URLs to absolute
    content = content
      .replace(/href="\/(?!\/)/g, `href="${baseUrl.origin}/`)
      .replace(/src="\/(?!\/)/g, `src="${baseUrl.origin}/`)
      .replace(/action="\/(?!\/)/g, `action="${baseUrl.origin}/`);

    // Inject script to handle link clicks and send them to parent
    const linkInterceptScript = `
<script>
(function() {
  // Handle all link clicks
  document.addEventListener('click', function(e) {
    var target = e.target;
    while (target && target.tagName !== 'A') {
      target = target.parentElement;
    }
    if (target && target.tagName === 'A') {
      var href = target.getAttribute('href');
      if (href && !href.startsWith('javascript:') && !href.startsWith('#')) {
        e.preventDefault();
        e.stopPropagation();
        
        var absoluteUrl;
        try {
          // Resolve relative URLs against current base
          absoluteUrl = new URL(href, '${baseUrl.href}').href;
        } catch(err) {
          absoluteUrl = href;
        }
        
        // Send message to parent window
        window.parent.postMessage({ type: 'navigate', url: absoluteUrl }, '*');
      }
    }
  }, true);
  
  // Handle form submissions
  document.addEventListener('submit', function(e) {
    var form = e.target;
    if (form.tagName === 'FORM') {
      var action = form.getAttribute('action') || window.location.href;
      var absoluteUrl;
      try {
        absoluteUrl = new URL(action, '${baseUrl.href}').href;
      } catch(err) {
        absoluteUrl = action;
      }
      
      if (form.method.toLowerCase() === 'get') {
        e.preventDefault();
        var formData = new FormData(form);
        var params = new URLSearchParams(formData);
        var finalUrl = absoluteUrl + (absoluteUrl.includes('?') ? '&' : '?') + params.toString();
        window.parent.postMessage({ type: 'navigate', url: finalUrl }, '*');
      }
    }
  }, true);
})();
</script>
`;

    // Inject base tag and script
    if (content.includes('<head>')) {
      content = content.replace('<head>', `<head><base href="${baseUrl.origin}/" target="_self">${linkInterceptScript}`);
    } else if (content.includes('<html>')) {
      content = content.replace('<html>', `<html><head><base href="${baseUrl.origin}/" target="_self">${linkInterceptScript}</head>`);
    } else {
      content = `<head><base href="${baseUrl.origin}/" target="_self">${linkInterceptScript}</head>` + content;
    }

    console.log('Successfully fetched and processed URL');

    return new Response(content, {
      headers: {
        ...corsHeaders,
        'Content-Type': contentType,
        'X-Frame-Options': 'ALLOWALL',
      },
    });
  } catch (error) {
    console.error('Proxy error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
