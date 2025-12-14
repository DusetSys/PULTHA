import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface MonitorRequest {
  action: 'create' | 'update' | 'delete' | 'toggle' | 'check_now' | 'run_scheduled' | 'get_mentions' | 'mark_read';
  monitorId?: string;
  userId?: string;
  keyword?: string;
  platforms?: string[];
  locationCity?: string;
  locationCountry?: string;
  checkFrequency?: string;
  mentionIds?: string[];
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const request = await req.json() as MonitorRequest;
    const { action } = request;

    console.log(`Keyword monitor action: ${action}`);

    let result: any;

    switch (action) {
      case 'create':
        result = await createMonitor(supabase, request);
        break;
      case 'update':
        result = await updateMonitor(supabase, request);
        break;
      case 'delete':
        result = await deleteMonitor(supabase, request.monitorId!);
        break;
      case 'toggle':
        result = await toggleMonitor(supabase, request.monitorId!);
        break;
      case 'check_now':
        result = await checkMonitorNow(supabase, request.monitorId!, request.userId!);
        break;
      case 'run_scheduled':
        result = await runScheduledChecks(supabase);
        break;
      case 'get_mentions':
        result = await getMentions(supabase, request.monitorId!, request.userId!);
        break;
      case 'mark_read':
        result = await markMentionsRead(supabase, request.mentionIds!, request.userId!);
        break;
      default:
        throw new Error(`Unknown action: ${action}`);
    }

    return new Response(
      JSON.stringify({ success: true, data: result }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Keyword monitor error:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

async function createMonitor(supabase: any, request: MonitorRequest) {
  const nextCheck = calculateNextCheck(request.checkFrequency || 'hourly');
  
  const { data, error } = await supabase
    .from('keyword_monitors')
    .insert({
      user_id: request.userId,
      keyword: request.keyword,
      platforms: request.platforms || ['all'],
      location_city: request.locationCity,
      location_country: request.locationCountry,
      check_frequency: request.checkFrequency || 'hourly',
      next_check_at: nextCheck,
      is_active: true
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

async function updateMonitor(supabase: any, request: MonitorRequest) {
  const updates: any = {};
  if (request.keyword) updates.keyword = request.keyword;
  if (request.platforms) updates.platforms = request.platforms;
  if (request.locationCity !== undefined) updates.location_city = request.locationCity;
  if (request.locationCountry !== undefined) updates.location_country = request.locationCountry;
  if (request.checkFrequency) {
    updates.check_frequency = request.checkFrequency;
    updates.next_check_at = calculateNextCheck(request.checkFrequency);
  }

  const { data, error } = await supabase
    .from('keyword_monitors')
    .update(updates)
    .eq('id', request.monitorId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

async function deleteMonitor(supabase: any, monitorId: string) {
  const { error } = await supabase
    .from('keyword_monitors')
    .delete()
    .eq('id', monitorId);

  if (error) throw error;
  return { deleted: true };
}

async function toggleMonitor(supabase: any, monitorId: string) {
  // Get current state
  const { data: monitor, error: fetchError } = await supabase
    .from('keyword_monitors')
    .select('is_active, check_frequency')
    .eq('id', monitorId)
    .single();

  if (fetchError) throw fetchError;

  const newState = !monitor.is_active;
  const updates: any = { is_active: newState };
  
  if (newState) {
    updates.next_check_at = calculateNextCheck(monitor.check_frequency);
  }

  const { data, error } = await supabase
    .from('keyword_monitors')
    .update(updates)
    .eq('id', monitorId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

async function checkMonitorNow(supabase: any, monitorId: string, userId: string) {
  // Get monitor details
  const { data: monitor, error: fetchError } = await supabase
    .from('keyword_monitors')
    .select('*')
    .eq('id', monitorId)
    .single();

  if (fetchError) throw fetchError;

  // Perform search
  const mentions = await searchForKeyword(monitor);

  // Save new mentions
  let newMentionsCount = 0;
  for (const mention of mentions) {
    // Check if URL already exists for this monitor
    const { data: existing } = await supabase
      .from('keyword_mentions')
      .select('id')
      .eq('monitor_id', monitorId)
      .eq('url', mention.url)
      .single();

    if (!existing) {
      await supabase.from('keyword_mentions').insert({
        monitor_id: monitorId,
        user_id: userId,
        title: mention.title,
        url: mention.url,
        snippet: mention.snippet,
        platform: mention.platform,
        username: mention.username
      });
      newMentionsCount++;
    }
  }

  // Update monitor
  await supabase
    .from('keyword_monitors')
    .update({
      last_checked_at: new Date().toISOString(),
      next_check_at: calculateNextCheck(monitor.check_frequency),
      total_mentions: monitor.total_mentions + newMentionsCount
    })
    .eq('id', monitorId);

  // Create notification if new mentions found
  if (newMentionsCount > 0) {
    await supabase.from('notifications').insert({
      user_id: userId,
      type: 'info',
      title: `${newMentionsCount} nova(s) menção(ões)`,
      message: `Encontramos ${newMentionsCount} nova(s) menção(ões) para "${monitor.keyword}"`,
      data: { monitorId, keyword: monitor.keyword, count: newMentionsCount }
    });
  }

  return {
    searched: true,
    totalFound: mentions.length,
    newMentions: newMentionsCount,
    keyword: monitor.keyword
  };
}

async function runScheduledChecks(supabase: any) {
  // Get all active monitors due for check
  const now = new Date().toISOString();
  
  const { data: monitors, error } = await supabase
    .from('keyword_monitors')
    .select('*')
    .eq('is_active', true)
    .lte('next_check_at', now);

  if (error) throw error;

  let totalChecked = 0;
  let totalNewMentions = 0;

  for (const monitor of monitors || []) {
    try {
      const result = await checkMonitorNow(supabase, monitor.id, monitor.user_id);
      totalChecked++;
      totalNewMentions += result.newMentions;
    } catch (e) {
      console.error(`Error checking monitor ${monitor.id}:`, e);
    }
  }

  return {
    monitorsChecked: totalChecked,
    totalNewMentions
  };
}

async function getMentions(supabase: any, monitorId: string, userId: string) {
  const { data, error } = await supabase
    .from('keyword_mentions')
    .select('*')
    .eq('monitor_id', monitorId)
    .eq('user_id', userId)
    .order('found_at', { ascending: false })
    .limit(100);

  if (error) throw error;
  return data;
}

async function markMentionsRead(supabase: any, mentionIds: string[], userId: string) {
  const { error } = await supabase
    .from('keyword_mentions')
    .update({ is_read: true })
    .in('id', mentionIds)
    .eq('user_id', userId);

  if (error) throw error;
  return { marked: mentionIds.length };
}

function calculateNextCheck(frequency: string): string {
  const now = new Date();
  
  switch (frequency) {
    case 'hourly':
      now.setHours(now.getHours() + 1);
      break;
    case 'every_6_hours':
      now.setHours(now.getHours() + 6);
      break;
    case 'daily':
      now.setDate(now.getDate() + 1);
      break;
    case 'weekly':
      now.setDate(now.getDate() + 7);
      break;
    default:
      now.setHours(now.getHours() + 1);
  }
  
  return now.toISOString();
}

async function searchForKeyword(monitor: any): Promise<any[]> {
  const results: any[] = [];
  const platforms = monitor.platforms || ['all'];
  
  let searchQuery = monitor.keyword;
  if (monitor.location_city) searchQuery += ` ${monitor.location_city}`;
  if (monitor.location_country) searchQuery += ` ${monitor.location_country}`;

  // Build platform-specific queries
  const queries: string[] = [];
  
  if (platforms.includes('all')) {
    queries.push(
      `site:facebook.com ${searchQuery}`,
      `site:instagram.com ${searchQuery}`,
      `site:twitter.com OR site:x.com ${searchQuery}`,
      `site:linkedin.com ${searchQuery}`,
      `site:youtube.com ${searchQuery}`,
      `site:tiktok.com ${searchQuery}`
    );
  } else {
    if (platforms.includes('facebook')) queries.push(`site:facebook.com ${searchQuery}`);
    if (platforms.includes('instagram')) queries.push(`site:instagram.com ${searchQuery}`);
    if (platforms.includes('twitter')) queries.push(`site:twitter.com OR site:x.com ${searchQuery}`);
    if (platforms.includes('linkedin')) queries.push(`site:linkedin.com ${searchQuery}`);
    if (platforms.includes('youtube')) queries.push(`site:youtube.com ${searchQuery}`);
    if (platforms.includes('tiktok')) queries.push(`site:tiktok.com ${searchQuery}`);
  }

  // Perform searches
  for (const query of queries) {
    try {
      const searchResults = await searchDuckDuckGo(query, 10);
      
      for (const result of searchResults) {
        // Determine platform from URL
        let platform = 'web';
        if (result.url.includes('facebook.com')) platform = 'facebook';
        else if (result.url.includes('instagram.com')) platform = 'instagram';
        else if (result.url.includes('twitter.com') || result.url.includes('x.com')) platform = 'twitter';
        else if (result.url.includes('linkedin.com')) platform = 'linkedin';
        else if (result.url.includes('youtube.com')) platform = 'youtube';
        else if (result.url.includes('tiktok.com')) platform = 'tiktok';

        // Extract username from URL
        let username = '';
        try {
          const urlPath = new URL(result.url).pathname;
          const segments = urlPath.split('/').filter(s => s && !['in', 'company', 'p', 'reel', 'watch', 'channel', 'status'].includes(s));
          if (segments.length > 0) {
            username = segments[0].replace('@', '');
          }
        } catch (e) {}

        results.push({
          title: result.title,
          url: result.url,
          snippet: result.snippet,
          platform,
          username
        });
      }
    } catch (error) {
      console.error(`Search error for query "${query}":`, error);
    }
  }

  // Deduplicate by URL
  const seen = new Set<string>();
  return results.filter(r => {
    if (seen.has(r.url)) return false;
    seen.add(r.url);
    return true;
  });
}

async function searchDuckDuckGo(query: string, limit: number): Promise<any[]> {
  const results: any[] = [];
  
  try {
    const encodedQuery = encodeURIComponent(query);
    const response = await fetch(`https://html.duckduckgo.com/html/?q=${encodedQuery}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7',
      }
    });

    const html = await response.text();
    
    // Parse results
    const linkMatches = html.matchAll(/href="(https?:\/\/[^"]+)"/g);
    const allLinks = [...linkMatches].map(m => m[1]);
    
    const filteredLinks = allLinks.filter(link => 
      !link.includes('duckduckgo.com') && 
      !link.includes('duck.co') &&
      !link.includes('spreadprivacy') &&
      (link.includes('facebook.com') || 
       link.includes('instagram.com') || 
       link.includes('twitter.com') || 
       link.includes('x.com') ||
       link.includes('linkedin.com') ||
       link.includes('youtube.com') ||
       link.includes('tiktok.com'))
    );

    for (const link of filteredLinks.slice(0, limit)) {
      results.push({
        title: new URL(link).pathname.split('/').filter(s => s).pop() || 'Post',
        url: link,
        snippet: ''
      });
    }
  } catch (error) {
    console.error('DuckDuckGo search error:', error);
  }

  return results;
}
