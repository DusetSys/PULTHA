import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface ScrapeRequest {
  action: 'get_dialogs' | 'get_participants' | 'get_messages' | 'search_contacts';
  target?: string; // group/channel username or ID
  limit?: number;
  userId: string;
}

// Note: Full Telegram API (MTProto) requires a specialized library
// For this implementation, we'll use the Bot API for basic scraping
// and provide structure for future MTProto integration

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const telegramApiId = Deno.env.get('TELEGRAM_API_ID');
    const telegramApiHash = Deno.env.get('TELEGRAM_API_HASH');
    const botToken = await getBotToken(supabaseUrl, supabaseServiceKey);

    if (!telegramApiId || !telegramApiHash) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Telegram API credentials not configured' 
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { action, target, limit = 100, userId } = await req.json() as ScrapeRequest;

    console.log(`Telegram scraper action: ${action}, target: ${target}, limit: ${limit}`);

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    let result;

    switch (action) {
      case 'get_dialogs':
        result = await getDialogs(botToken);
        break;
      case 'get_participants':
        if (!target) {
          throw new Error('Target group/channel is required');
        }
        result = await getParticipants(botToken, target, limit);
        break;
      case 'get_messages':
        if (!target) {
          throw new Error('Target group/channel is required');
        }
        result = await getMessages(botToken, target, limit);
        break;
      case 'search_contacts':
        result = await searchContacts(botToken, target || '');
        break;
      default:
        throw new Error(`Unknown action: ${action}`);
    }

    // Save scraped contacts to database if applicable
    if ('contacts' in result && result.contacts && result.contacts.length > 0 && userId) {
      await saveContacts(supabase, result.contacts, userId);
    }

    return new Response(
      JSON.stringify({ success: true, data: result }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Telegram scraper error:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

async function getBotToken(supabaseUrl: string, supabaseServiceKey: string): Promise<string | null> {
  const supabase = createClient(supabaseUrl, supabaseServiceKey);
  const { data } = await supabase
    .from('system_configs')
    .select('value')
    .eq('key', 'TELEGRAM_BOT_TOKEN')
    .single();
  
  return data?.value || null;
}

async function getDialogs(botToken: string | null) {
  if (!botToken) {
    return { 
      dialogs: [],
      message: 'Bot token not configured. Configure in Settings to enable dialog fetching.',
      requiresBotToken: true
    };
  }

  // Get bot updates to find chats it's part of
  const response = await fetch(`https://api.telegram.org/bot${botToken}/getUpdates?limit=100`);
  const data = await response.json();

  if (!data.ok) {
    throw new Error(data.description || 'Failed to get updates');
  }

  // Extract unique chats from updates
  const chatsMap = new Map();
  
  for (const update of data.result || []) {
    const message = update.message || update.channel_post;
    if (message?.chat) {
      const chat = message.chat;
      if (!chatsMap.has(chat.id)) {
        chatsMap.set(chat.id, {
          id: chat.id,
          title: chat.title || chat.first_name || chat.username || 'Unknown',
          type: chat.type,
          username: chat.username,
          memberCount: null
        });
      }
    }
  }

  return { dialogs: Array.from(chatsMap.values()) };
}

async function getParticipants(botToken: string | null, target: string, limit: number) {
  if (!botToken) {
    return { 
      participants: [],
      contacts: [],
      message: 'Bot token not configured. Configure in Settings to enable participant fetching.',
      requiresBotToken: true
    };
  }

  // Try to get chat info first
  const chatResponse = await fetch(`https://api.telegram.org/bot${botToken}/getChat?chat_id=${target}`);
  const chatData = await chatResponse.json();

  if (!chatData.ok) {
    throw new Error(chatData.description || 'Failed to get chat info');
  }

  // Get administrators (only works for groups/supergroups/channels)
  const adminsResponse = await fetch(`https://api.telegram.org/bot${botToken}/getChatAdministrators?chat_id=${target}`);
  const adminsData = await adminsResponse.json();

  let participants: any[] = [];
  let contacts: any[] = [];

  if (adminsData.ok) {
    participants = adminsData.result.map((admin: any) => ({
      id: admin.user.id,
      firstName: admin.user.first_name,
      lastName: admin.user.last_name,
      username: admin.user.username,
      isBot: admin.user.is_bot,
      status: admin.status,
      canBeContacted: !admin.user.is_bot
    }));

    // Convert to contacts format
    contacts = participants
      .filter(p => !p.isBot && p.username)
      .map(p => ({
        name: [p.firstName, p.lastName].filter(Boolean).join(' ') || p.username,
        username: p.username,
        platform: 'telegram',
        source: `Scraped from ${chatData.result.title || target}`,
        notes: `Admin status: ${p.status}`
      }));
  }

  // Get member count if available
  const memberCountResponse = await fetch(`https://api.telegram.org/bot${botToken}/getChatMemberCount?chat_id=${target}`);
  const memberCountData = await memberCountResponse.json();

  return {
    chat: {
      id: chatData.result.id,
      title: chatData.result.title,
      type: chatData.result.type,
      username: chatData.result.username,
      memberCount: memberCountData.ok ? memberCountData.result : null
    },
    participants,
    contacts,
    note: 'Bot API only allows fetching administrators. For full member list, MTProto API integration is needed.'
  };
}

async function getMessages(botToken: string | null, target: string, limit: number) {
  if (!botToken) {
    return { 
      messages: [],
      contacts: [],
      message: 'Bot token not configured. Configure in Settings to enable message fetching.',
      requiresBotToken: true
    };
  }

  // Note: Bot API doesn't provide a direct way to fetch message history
  // This would require MTProto API for full functionality
  // For now, we can only access messages through webhooks/updates
  
  return {
    messages: [],
    contacts: [],
    note: 'Message history fetching requires MTProto API integration. Bot API can only receive new messages through updates.',
    suggestion: 'Add the bot to your target group/channel and wait for new messages to be captured.'
  };
}

async function searchContacts(botToken: string | null, query: string) {
  // Telegram Bot API doesn't support contact search
  // This would require MTProto API
  return {
    contacts: [],
    note: 'Contact search requires MTProto API integration. Bot API does not support this feature.'
  };
}

async function saveContacts(supabase: any, contacts: any[], userId: string) {
  for (const contact of contacts) {
    // Check if contact already exists
    const { data: existing } = await supabase
      .from('contacts')
      .select('id')
      .eq('user_id', userId)
      .eq('username', contact.username)
      .eq('platform', 'telegram')
      .single();

    if (!existing) {
      await supabase
        .from('contacts')
        .insert({
          user_id: userId,
          name: contact.name,
          username: contact.username,
          platform: 'telegram',
          source: contact.source,
          notes: contact.notes,
          status: 'active'
        });
    }
  }
}
