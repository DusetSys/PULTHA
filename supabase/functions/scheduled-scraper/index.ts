import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface ScheduledScrape {
  id: string;
  user_id: string;
  name: string;
  target: string;
  target_type: string;
  platform: string;
  frequency: string;
  last_run_at: string | null;
  next_run_at: string | null;
  is_active: boolean;
  total_scraped: number;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { action, ...params } = await req.json();

    console.log(`Scheduled scraper action: ${action}`);

    let result;

    switch (action) {
      case 'run_scheduled':
        result = await runScheduledScrapes(supabase);
        break;
      case 'run_single':
        result = await runSingleScrape(supabase, params.scheduleId);
        break;
      case 'create_schedule':
        result = await createSchedule(supabase, params);
        break;
      case 'update_schedule':
        result = await updateSchedule(supabase, params.scheduleId, params);
        break;
      case 'delete_schedule':
        result = await deleteSchedule(supabase, params.scheduleId);
        break;
      case 'get_schedules':
        result = await getSchedules(supabase, params.userId);
        break;
      case 'get_history':
        result = await getHistory(supabase, params.userId, params.limit);
        break;
      case 'run_keyword_monitors':
        result = await runKeywordMonitors(supabase);
        break;
      case 'run_all_scheduled':
        // Run both scrapes and keyword monitors
        const scrapeResults = await runScheduledScrapes(supabase);
        const monitorResults = await runKeywordMonitors(supabase);
        result = { scrapes: scrapeResults, monitors: monitorResults };
        break;
      default:
        throw new Error(`Unknown action: ${action}`);
    }

    return new Response(
      JSON.stringify({ success: true, data: result }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Scheduled scraper error:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

async function runScheduledScrapes(supabase: any) {
  const now = new Date();
  
  // Get all active schedules that are due
  const { data: schedules, error } = await supabase
    .from('scheduled_scrapes')
    .select('*')
    .eq('is_active', true)
    .or(`next_run_at.is.null,next_run_at.lte.${now.toISOString()}`);

  if (error) throw error;

  const results = [];

  for (const schedule of schedules || []) {
    try {
      const scrapeResult = await executeScrape(supabase, schedule);
      results.push({
        scheduleId: schedule.id,
        success: true,
        ...scrapeResult
      });
    } catch (err) {
      results.push({
        scheduleId: schedule.id,
        success: false,
        error: err instanceof Error ? err.message : 'Unknown error'
      });
    }
  }

  return { executed: results.length, results };
}

async function runSingleScrape(supabase: any, scheduleId: string) {
  const { data: schedule, error } = await supabase
    .from('scheduled_scrapes')
    .select('*')
    .eq('id', scheduleId)
    .single();

  if (error || !schedule) {
    throw new Error('Schedule not found');
  }

  return await executeScrape(supabase, schedule);
}

async function executeScrape(supabase: any, schedule: ScheduledScrape) {
  // Create history entry
  const { data: historyEntry, error: historyError } = await supabase
    .from('scrape_history')
    .insert({
      user_id: schedule.user_id,
      scheduled_scrape_id: schedule.id,
      target: schedule.target,
      target_type: schedule.target_type,
      platform: schedule.platform,
      status: 'running'
    })
    .select()
    .single();

  if (historyError) throw historyError;

  try {
    // Get bot token for Telegram
    const { data: configData } = await supabase
      .from('system_configs')
      .select('value')
      .eq('key', 'TELEGRAM_BOT_TOKEN')
      .single();

    const botToken = configData?.value;

    if (!botToken) {
      throw new Error('Bot token not configured');
    }

    // Execute the actual scrape (using Bot API)
    const participants = await scrapeParticipants(botToken, schedule.target);
    
    // Save contacts
    let newContacts = 0;
    for (const participant of participants) {
      const { data: existing } = await supabase
        .from('contacts')
        .select('id')
        .eq('user_id', schedule.user_id)
        .eq('username', participant.username)
        .eq('platform', 'telegram')
        .single();

      if (!existing && participant.username) {
        await supabase.from('contacts').insert({
          user_id: schedule.user_id,
          name: participant.name,
          username: participant.username,
          platform: 'telegram',
          source: `Auto-scraped from ${schedule.name}`,
          source_group: schedule.target,
          source_group_type: schedule.target_type,
          scraped_at: new Date().toISOString(),
          status: 'active'
        });
        newContacts++;
      }
    }

    // Calculate next run time
    const nextRun = calculateNextRun(schedule.frequency);

    // Update schedule
    await supabase
      .from('scheduled_scrapes')
      .update({
        last_run_at: new Date().toISOString(),
        next_run_at: nextRun.toISOString(),
        total_scraped: schedule.total_scraped + newContacts
      })
      .eq('id', schedule.id);

    // Update history entry
    await supabase
      .from('scrape_history')
      .update({
        status: 'completed',
        contacts_found: participants.length,
        contacts_new: newContacts,
        completed_at: new Date().toISOString()
      })
      .eq('id', historyEntry.id);

    return {
      contactsFound: participants.length,
      contactsNew: newContacts,
      nextRun: nextRun.toISOString()
    };

  } catch (error) {
    // Update history with error
    await supabase
      .from('scrape_history')
      .update({
        status: 'failed',
        error_message: error instanceof Error ? error.message : 'Unknown error',
        completed_at: new Date().toISOString()
      })
      .eq('id', historyEntry.id);

    throw error;
  }
}

async function scrapeParticipants(botToken: string, target: string) {
  // Get administrators (Bot API limitation)
  const response = await fetch(
    `https://api.telegram.org/bot${botToken}/getChatAdministrators?chat_id=${target}`
  );
  const data = await response.json();

  if (!data.ok) {
    throw new Error(data.description || 'Failed to get participants');
  }

  return (data.result || [])
    .filter((admin: any) => !admin.user.is_bot)
    .map((admin: any) => ({
      id: admin.user.id,
      name: [admin.user.first_name, admin.user.last_name].filter(Boolean).join(' '),
      username: admin.user.username,
      status: admin.status
    }));
}

function calculateNextRun(frequency: string): Date {
  const now = new Date();
  
  switch (frequency) {
    case 'hourly':
      return new Date(now.getTime() + 60 * 60 * 1000);
    case 'daily':
      return new Date(now.getTime() + 24 * 60 * 60 * 1000);
    case 'weekly':
      return new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    case 'monthly':
      const nextMonth = new Date(now);
      nextMonth.setMonth(nextMonth.getMonth() + 1);
      return nextMonth;
    default:
      return new Date(now.getTime() + 24 * 60 * 60 * 1000);
  }
}

async function createSchedule(supabase: any, params: any) {
  const nextRun = calculateNextRun(params.frequency);
  
  const { data, error } = await supabase
    .from('scheduled_scrapes')
    .insert({
      user_id: params.userId,
      name: params.name,
      target: params.target,
      target_type: params.targetType || 'group',
      platform: params.platform || 'telegram',
      frequency: params.frequency,
      next_run_at: nextRun.toISOString(),
      is_active: true
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

async function updateSchedule(supabase: any, scheduleId: string, params: any) {
  const updates: any = {};
  
  if (params.name) updates.name = params.name;
  if (params.target) updates.target = params.target;
  if (params.targetType) updates.target_type = params.targetType;
  if (params.frequency) {
    updates.frequency = params.frequency;
    updates.next_run_at = calculateNextRun(params.frequency).toISOString();
  }
  if (typeof params.isActive === 'boolean') updates.is_active = params.isActive;

  const { data, error } = await supabase
    .from('scheduled_scrapes')
    .update(updates)
    .eq('id', scheduleId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

async function deleteSchedule(supabase: any, scheduleId: string) {
  const { error } = await supabase
    .from('scheduled_scrapes')
    .delete()
    .eq('id', scheduleId);

  if (error) throw error;
  return { deleted: true };
}

async function getSchedules(supabase: any, userId: string) {
  const { data, error } = await supabase
    .from('scheduled_scrapes')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

async function getHistory(supabase: any, userId: string, limit = 50) {
  const { data, error } = await supabase
    .from('scrape_history')
    .select('*, scheduled_scrapes(name)')
    .eq('user_id', userId)
    .order('started_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data || [];
}

// ============= Keyword Monitor Functions =============

async function runKeywordMonitors(supabase: any) {
  const now = new Date();
  
  console.log('Running keyword monitor checks...');
  
  // Get all active monitors that are due for checking
  const { data: monitors, error } = await supabase
    .from('keyword_monitors')
    .select('*')
    .eq('is_active', true)
    .or(`next_check_at.is.null,next_check_at.lte.${now.toISOString()}`);

  if (error) {
    console.error('Error fetching monitors:', error);
    throw error;
  }

  console.log(`Found ${monitors?.length || 0} monitors to check`);
  
  const results = [];

  for (const monitor of monitors || []) {
    try {
      const checkResult = await checkKeywordMonitor(supabase, monitor);
      results.push({
        monitorId: monitor.id,
        keyword: monitor.keyword,
        success: true,
        ...checkResult
      });
    } catch (err) {
      console.error(`Error checking monitor ${monitor.id}:`, err);
      results.push({
        monitorId: monitor.id,
        keyword: monitor.keyword,
        success: false,
        error: err instanceof Error ? err.message : 'Unknown error'
      });
    }
  }

  return { checked: results.length, results };
}

async function checkKeywordMonitor(supabase: any, monitor: any) {
  const platforms = monitor.platforms || ['all'];
  let newMentions = 0;
  
  console.log(`Checking monitor: ${monitor.keyword} on platforms: ${platforms.join(', ')}`);

  for (const platform of platforms) {
    try {
      const mentions = await searchPlatform(monitor.keyword, platform, monitor.location_city, monitor.location_country);
      
      for (const mention of mentions) {
        // Check if mention already exists
        const { data: existing } = await supabase
          .from('keyword_mentions')
          .select('id')
          .eq('monitor_id', monitor.id)
          .eq('url', mention.url)
          .single();

        if (!existing) {
          await supabase.from('keyword_mentions').insert({
            monitor_id: monitor.id,
            user_id: monitor.user_id,
            platform: mention.platform,
            url: mention.url,
            title: mention.title,
            snippet: mention.snippet,
            username: mention.username,
            is_read: false
          });
          newMentions++;
        }
      }
    } catch (err) {
      console.error(`Error searching platform ${platform}:`, err);
    }
  }

  // Calculate next check time
  const nextCheck = calculateNextCheck(monitor.check_frequency);

  // Update monitor
  await supabase
    .from('keyword_monitors')
    .update({
      last_checked_at: new Date().toISOString(),
      next_check_at: nextCheck.toISOString(),
      total_mentions: (monitor.total_mentions || 0) + newMentions
    })
    .eq('id', monitor.id);

  // Create notification if new mentions found
  if (newMentions > 0) {
    await supabase.from('notifications').insert({
      user_id: monitor.user_id,
      type: 'keyword_mention',
      title: `Novas menções: "${monitor.keyword}"`,
      message: `Encontradas ${newMentions} novas menções para sua palavra-chave.`,
      data: { monitorId: monitor.id, newMentions }
    });
  }

  return { newMentions, nextCheck: nextCheck.toISOString() };
}

async function searchPlatform(keyword: string, platform: string, city?: string, country?: string): Promise<any[]> {
  const mentions: any[] = [];
  
  // Build search query
  let searchQuery = keyword;
  if (city) searchQuery += ` ${city}`;
  if (country) searchQuery += ` ${country}`;
  
  // Add platform-specific search modifiers
  const platformSites: Record<string, string> = {
    'facebook': 'site:facebook.com',
    'instagram': 'site:instagram.com',
    'twitter': 'site:twitter.com OR site:x.com',
    'linkedin': 'site:linkedin.com',
    'youtube': 'site:youtube.com',
    'tiktok': 'site:tiktok.com',
    'reddit': 'site:reddit.com'
  };

  if (platform !== 'all' && platformSites[platform]) {
    searchQuery = `${platformSites[platform]} ${searchQuery}`;
  }

  try {
    // Use DuckDuckGo API
    const encodedQuery = encodeURIComponent(searchQuery);
    const response = await fetch(
      `https://api.duckduckgo.com/?q=${encodedQuery}&format=json&no_html=1&skip_disambig=1`
    );
    
    if (!response.ok) {
      console.warn(`DuckDuckGo search failed for: ${searchQuery}`);
      return mentions;
    }

    const data = await response.json();
    
    // Process results
    const results = [
      ...(data.RelatedTopics || []).slice(0, 5),
      ...(data.Results || []).slice(0, 5)
    ];

    for (const result of results) {
      if (result.FirstURL && result.Text) {
        mentions.push({
          platform: detectPlatform(result.FirstURL) || platform,
          url: result.FirstURL,
          title: result.Text?.substring(0, 100) || '',
          snippet: result.Text || '',
          username: extractUsername(result.FirstURL)
        });
      }
    }

    // Also try HTML search for more results
    const htmlResponse = await fetch(
      `https://html.duckduckgo.com/html/?q=${encodedQuery}`,
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; BADARO/1.0)'
        }
      }
    );
    
    if (htmlResponse.ok) {
      const html = await htmlResponse.text();
      const linkMatches = html.match(/href="(https?:\/\/[^"]+)"/g) || [];
      const titleMatches = html.match(/<a[^>]*class="result__a"[^>]*>([^<]+)<\/a>/g) || [];
      
      for (let i = 0; i < Math.min(linkMatches.length, 10); i++) {
        const url = linkMatches[i]?.replace(/href="|"/g, '');
        if (url && !url.includes('duckduckgo.com') && !mentions.find(m => m.url === url)) {
          mentions.push({
            platform: detectPlatform(url) || platform,
            url,
            title: titleMatches[i]?.replace(/<[^>]+>/g, '') || '',
            snippet: '',
            username: extractUsername(url)
          });
        }
      }
    }

  } catch (err) {
    console.error(`Search error for ${searchQuery}:`, err);
  }

  return mentions.slice(0, 20);
}

function detectPlatform(url: string): string | null {
  if (url.includes('facebook.com')) return 'facebook';
  if (url.includes('instagram.com')) return 'instagram';
  if (url.includes('twitter.com') || url.includes('x.com')) return 'twitter';
  if (url.includes('linkedin.com')) return 'linkedin';
  if (url.includes('youtube.com')) return 'youtube';
  if (url.includes('tiktok.com')) return 'tiktok';
  if (url.includes('reddit.com')) return 'reddit';
  if (url.includes('t.me') || url.includes('telegram')) return 'telegram';
  return null;
}

function extractUsername(url: string): string | null {
  try {
    const urlObj = new URL(url);
    const pathParts = urlObj.pathname.split('/').filter(Boolean);
    if (pathParts.length > 0) {
      return pathParts[0].replace('@', '');
    }
  } catch {
    // ignore invalid URLs
  }
  return null;
}

function calculateNextCheck(frequency: string): Date {
  const now = new Date();
  
  switch (frequency) {
    case 'hourly':
      return new Date(now.getTime() + 60 * 60 * 1000);
    case 'every_6_hours':
      return new Date(now.getTime() + 6 * 60 * 60 * 1000);
    case 'daily':
      return new Date(now.getTime() + 24 * 60 * 60 * 1000);
    case 'weekly':
      return new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    default:
      return new Date(now.getTime() + 24 * 60 * 60 * 1000);
  }
}
