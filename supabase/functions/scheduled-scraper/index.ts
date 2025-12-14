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
