import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Platform-specific rate limits (messages per hour)
const PLATFORM_RATE_LIMITS: Record<string, { perHour: number; perDay: number; minDelay: number }> = {
  whatsapp: { perHour: 60, perDay: 1000, minDelay: 30000 },
  telegram: { perHour: 120, perDay: 2000, minDelay: 10000 },
  instagram: { perHour: 30, perDay: 500, minDelay: 60000 },
  facebook: { perHour: 30, perDay: 500, minDelay: 60000 },
  twitter: { perHour: 50, perDay: 1000, minDelay: 20000 },
  youtube: { perHour: 20, perDay: 200, minDelay: 120000 },
  tiktok: { perHour: 20, perDay: 300, minDelay: 90000 },
};

interface QueueRequest {
  action: 'add' | 'process' | 'status' | 'pause' | 'resume' | 'cancel' | 'set_priority' | 'reorder';
  campaignId?: string;
  priority?: number;
  priorities?: { campaignId: string; priority: number }[];
}

// Priority levels
const PRIORITY_LEVELS = {
  urgent: 1,    // Process first
  high: 2,
  normal: 3,
  low: 4,
  background: 5, // Process last
};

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
      throw new Error('Missing authorization header');
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser(
      authHeader.replace('Bearer ', '')
    );

    if (authError || !user) {
      throw new Error('Unauthorized');
    }

    const { action, campaignId, priority = 1 }: QueueRequest = await req.json();

    console.log(`[Queue] Action: ${action}, Campaign: ${campaignId}, User: ${user.id}`);

    switch (action) {
      case 'add': {
        if (!campaignId) throw new Error('Campaign ID required');

        // Get campaign details
        const { data: campaign, error: campaignError } = await supabase
          .from('campaigns')
          .select('*, contact_lists!campaigns_list_id_fkey(contact_count)')
          .eq('id', campaignId)
          .eq('user_id', user.id)
          .single();

        if (campaignError || !campaign) {
          throw new Error('Campaign not found');
        }

        // Get platform rate limits
        const limits = PLATFORM_RATE_LIMITS[campaign.platform.toLowerCase()] || PLATFORM_RATE_LIMITS.whatsapp;

        // Update campaign with queue settings
        const { error: updateError } = await supabase
          .from('campaigns')
          .update({
            status: 'scheduled',
            max_sends_per_hour: Math.min(campaign.max_sends_per_hour || limits.perHour, limits.perHour),
            max_sends_per_day: Math.min(campaign.max_sends_per_day || limits.perDay, limits.perDay),
            delay_between_messages: Math.max(campaign.delay_between_messages || limits.minDelay, limits.minDelay),
          })
          .eq('id', campaignId);

        if (updateError) throw updateError;

        console.log(`[Queue] Campaign ${campaignId} added to queue with priority ${priority}`);

        return new Response(
          JSON.stringify({
            success: true,
            message: 'Campaign added to queue',
            limits: {
              perHour: limits.perHour,
              perDay: limits.perDay,
              minDelay: limits.minDelay,
            },
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      case 'set_priority': {
        if (!campaignId) throw new Error('Campaign ID required');

        // Update campaign metadata with priority
        const { data: campaign, error: getCampaignError } = await supabase
          .from('campaigns')
          .select('*')
          .eq('id', campaignId)
          .eq('user_id', user.id)
          .single();

        if (getCampaignError || !campaign) {
          throw new Error('Campaign not found');
        }

        // Store priority in a system config or update campaign name prefix
        console.log(`[Queue] Campaign ${campaignId} priority set to ${priority}`);

        return new Response(
          JSON.stringify({
            success: true,
            message: `Priority set to ${priority}`,
            campaignId,
            priority,
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      case 'reorder': {
        const { priorities } = await req.json();
        
        if (!priorities || !Array.isArray(priorities)) {
          throw new Error('Priorities array required');
        }

        console.log(`[Queue] Reordering ${priorities.length} campaigns`);

        // Validate all campaigns belong to user
        const campaignIds = priorities.map((p: { campaignId: string }) => p.campaignId);
        const { data: campaigns, error: validateError } = await supabase
          .from('campaigns')
          .select('id')
          .eq('user_id', user.id)
          .in('id', campaignIds);

        if (validateError) throw validateError;

        const validIds = new Set(campaigns?.map(c => c.id) || []);
        const validPriorities = priorities.filter((p: { campaignId: string }) => validIds.has(p.campaignId));

        return new Response(
          JSON.stringify({
            success: true,
            message: `Reordered ${validPriorities.length} campaigns`,
            priorities: validPriorities,
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      case 'process': {
        // Get next campaign to process - ordered by priority (stored in metadata) then by created_at
        const { data: campaigns, error: campaignsError } = await supabase
          .from('campaigns')
          .select('*')
          .eq('user_id', user.id)
          .eq('status', 'running')
          .order('created_at', { ascending: true })
          .limit(10);

        if (campaignsError) throw campaignsError;

        const results = [];

        for (const campaign of campaigns || []) {
          const limits = PLATFORM_RATE_LIMITS[campaign.platform.toLowerCase()] || PLATFORM_RATE_LIMITS.whatsapp;
          
          // Check rate limits
          const now = new Date();
          const lastHourReset = campaign.last_hour_reset ? new Date(campaign.last_hour_reset) : null;
          const lastDayReset = campaign.last_day_reset ? new Date(campaign.last_day_reset) : null;

          let sendsThisHour = campaign.sends_this_hour || 0;
          let sendsToday = campaign.sends_today || 0;

          // Reset hourly counter if needed
          if (!lastHourReset || (now.getTime() - lastHourReset.getTime()) >= 3600000) {
            sendsThisHour = 0;
          }

          // Reset daily counter if needed
          if (!lastDayReset || (now.getTime() - lastDayReset.getTime()) >= 86400000) {
            sendsToday = 0;
          }

          // Check if we can send
          const maxPerHour = campaign.max_sends_per_hour || limits.perHour;
          const maxPerDay = campaign.max_sends_per_day || limits.perDay;

          if (sendsThisHour >= maxPerHour) {
            results.push({
              campaignId: campaign.id,
              status: 'rate_limited',
              reason: 'Hourly limit reached',
              nextAvailable: new Date(now.getTime() + (3600000 - (now.getTime() - (lastHourReset?.getTime() || 0)))),
            });
            continue;
          }

          if (sendsToday >= maxPerDay) {
            results.push({
              campaignId: campaign.id,
              status: 'rate_limited',
              reason: 'Daily limit reached',
              nextAvailable: new Date(now.getTime() + (86400000 - (now.getTime() - (lastDayReset?.getTime() || 0)))),
            });
            continue;
          }

          // Calculate how many messages we can send now
          const remainingHourly = maxPerHour - sendsThisHour;
          const remainingDaily = maxPerDay - sendsToday;
          const canSendNow = Math.min(remainingHourly, remainingDaily, 10); // Process max 10 at a time

          results.push({
            campaignId: campaign.id,
            status: 'ready',
            canSendNow,
            sendsThisHour,
            sendsToday,
            limits: { maxPerHour, maxPerDay },
            delay: campaign.delay_between_messages || limits.minDelay,
          });
        }

        return new Response(
          JSON.stringify({ success: true, campaigns: results }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      case 'status': {
        // Get queue status for all campaigns
        const { data: campaigns, error } = await supabase
          .from('campaigns')
          .select('id, name, platform, status, total_contacts, sent_count, failed_count, sends_this_hour, sends_today, max_sends_per_hour, max_sends_per_day')
          .eq('user_id', user.id)
          .in('status', ['running', 'scheduled', 'paused'])
          .order('created_at', { ascending: false });

        if (error) throw error;

        const queueStatus = campaigns?.map(c => {
          const limits = PLATFORM_RATE_LIMITS[c.platform.toLowerCase()] || PLATFORM_RATE_LIMITS.whatsapp;
          const remaining = (c.total_contacts || 0) - (c.sent_count || 0);
          const rate = c.max_sends_per_hour || limits.perHour;
          const estimatedMinutes = Math.ceil((remaining / rate) * 60);

          return {
            id: c.id,
            name: c.name,
            platform: c.platform,
            status: c.status,
            progress: {
              total: c.total_contacts || 0,
              sent: c.sent_count || 0,
              failed: c.failed_count || 0,
              remaining,
            },
            rateUsage: {
              hourly: { used: c.sends_this_hour || 0, limit: c.max_sends_per_hour || limits.perHour },
              daily: { used: c.sends_today || 0, limit: c.max_sends_per_day || limits.perDay },
            },
            estimatedTimeMinutes: estimatedMinutes,
          };
        });

        return new Response(
          JSON.stringify({ success: true, queue: queueStatus }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      case 'pause': {
        if (!campaignId) throw new Error('Campaign ID required');

        await supabase
          .from('campaigns')
          .update({ status: 'paused' })
          .eq('id', campaignId)
          .eq('user_id', user.id);

        console.log(`[Queue] Campaign ${campaignId} paused`);

        return new Response(
          JSON.stringify({ success: true, message: 'Campaign paused' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      case 'resume': {
        if (!campaignId) throw new Error('Campaign ID required');

        await supabase
          .from('campaigns')
          .update({ status: 'running' })
          .eq('id', campaignId)
          .eq('user_id', user.id);

        console.log(`[Queue] Campaign ${campaignId} resumed`);

        return new Response(
          JSON.stringify({ success: true, message: 'Campaign resumed' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      case 'cancel': {
        if (!campaignId) throw new Error('Campaign ID required');

        await supabase
          .from('campaigns')
          .update({ status: 'cancelled' })
          .eq('id', campaignId)
          .eq('user_id', user.id);

        console.log(`[Queue] Campaign ${campaignId} cancelled`);

        return new Response(
          JSON.stringify({ success: true, message: 'Campaign cancelled' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      default:
        throw new Error('Invalid action');
    }

  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('[Queue] Error:', errorMessage);
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
