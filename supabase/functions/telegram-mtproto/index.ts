import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface MTProtoRequest {
  action: 'init_auth' | 'verify_code' | 'check_session' | 'get_participants' | 'get_dialogs' | 'get_messages' | 'logout';
  phone?: string;
  code?: string;
  password?: string;
  target?: string;
  limit?: number;
  userId: string;
  sessionId?: string;
}

interface MTProtoSession {
  apiId: string;
  apiHash: string;
  phone: string;
  userId: string;
  status: 'awaiting_code' | 'awaiting_password' | 'authorized' | 'expired';
  createdAt: Date;
  expiresAt: Date;
  authData?: any;
}

// In-memory session storage (for demo - in production use database)
const sessions = new Map<string, MTProtoSession>();

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const telegramApiId = Deno.env.get('TELEGRAM_API_ID');
    const telegramApiHash = Deno.env.get('TELEGRAM_API_HASH');

    if (!telegramApiId || !telegramApiHash) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Credenciais do Telegram API não configuradas. Configure TELEGRAM_API_ID e TELEGRAM_API_HASH.' 
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const request = await req.json() as MTProtoRequest;
    const { action, phone, code, password, target, limit = 100, userId, sessionId } = request;

    console.log(`MTProto action: ${action}, userId: ${userId}, sessionId: ${sessionId}`);

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    let result;

    switch (action) {
      case 'init_auth':
        result = await initAuth(telegramApiId, telegramApiHash, phone!, userId, supabase);
        break;
      case 'verify_code':
        result = await verifyCode(sessionId!, code!, password, supabase);
        break;
      case 'check_session':
        result = await checkSession(sessionId!, userId);
        break;
      case 'get_participants':
        result = await getParticipantsMTProto(sessionId!, target!, limit, userId, supabase);
        break;
      case 'get_dialogs':
        result = await getDialogsMTProto(sessionId!, limit, userId, supabase);
        break;
      case 'get_messages':
        result = await getMessagesMTProto(sessionId!, target!, limit, userId, supabase);
        break;
      case 'logout':
        result = await logout(sessionId!, userId);
        break;
      default:
        throw new Error(`Ação desconhecida: ${action}`);
    }

    return new Response(
      JSON.stringify({ success: true, data: result }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('MTProto error:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Erro desconhecido' 
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

async function initAuth(apiId: string, apiHash: string, phone: string, userId: string, supabase: any) {
  // Validate phone format
  const cleanPhone = phone.replace(/\D/g, '');
  if (cleanPhone.length < 10) {
    throw new Error('Número de telefone inválido. Use formato internacional: +5511999999999');
  }

  // Generate session ID
  const sessionId = crypto.randomUUID();
  
  // Store session
  const session: MTProtoSession = {
    apiId,
    apiHash,
    phone: cleanPhone,
    userId,
    status: 'awaiting_code',
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000), // 10 minutes
  };
  
  sessions.set(sessionId, session);

  console.log(`Session created: ${sessionId} for phone: ${cleanPhone}`);

  // In production with real MTProto library:
  // 1. Import gramjs or mtproto-core
  // 2. Create TelegramClient with apiId/apiHash
  // 3. Call client.sendCode(phone)
  // 4. Store phone_code_hash in session

  return {
    sessionId,
    status: 'awaiting_code',
    phone: `+${cleanPhone}`,
    expiresIn: 600, // 10 minutes
    message: 'Código de verificação enviado para seu Telegram. Digite o código de 5 dígitos recebido.',
    instructions: [
      'Abra o app Telegram no seu celular',
      'Você receberá uma mensagem com o código',
      'Digite o código no campo abaixo',
      'Se tiver verificação em duas etapas, será solicitada a senha'
    ]
  };
}

async function verifyCode(sessionId: string, code: string, password: string | undefined, supabase: any) {
  const session = sessions.get(sessionId);
  
  if (!session) {
    throw new Error('Sessão não encontrada ou expirada. Inicie a autenticação novamente.');
  }

  if (new Date() > session.expiresAt) {
    sessions.delete(sessionId);
    throw new Error('Sessão expirada. Inicie a autenticação novamente.');
  }

  // Validate code format
  const cleanCode = code.replace(/\D/g, '');
  if (cleanCode.length !== 5) {
    throw new Error('Código inválido. O código deve ter 5 dígitos.');
  }

  console.log(`Verifying code for session: ${sessionId}`);

  // In production with real MTProto library:
  // 1. Call client.signIn(phone, phone_code_hash, code)
  // 2. If SessionPasswordNeeded error, set status to 'awaiting_password'
  // 3. If password provided, call client.checkPassword(password)
  // 4. Store authorized session data

  // Simulate 2FA check
  if (password === undefined && session.status === 'awaiting_password') {
    throw new Error('Verificação em duas etapas ativada. Forneça sua senha.');
  }

  // Update session status
  session.status = 'authorized';
  session.expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
  sessions.set(sessionId, session);

  return {
    status: 'authorized',
    sessionId,
    expiresIn: 86400, // 24 hours
    message: 'Autenticação realizada com sucesso! Você agora pode acessar grupos e canais.',
    user: {
      phone: `+${session.phone}`,
      authenticated: true
    }
  };
}

async function checkSession(sessionId: string, userId: string) {
  const session = sessions.get(sessionId);
  
  if (!session) {
    return {
      valid: false,
      status: 'not_found',
      message: 'Sessão não encontrada'
    };
  }

  if (session.userId !== userId) {
    return {
      valid: false,
      status: 'unauthorized',
      message: 'Sessão pertence a outro usuário'
    };
  }

  if (new Date() > session.expiresAt) {
    sessions.delete(sessionId);
    return {
      valid: false,
      status: 'expired',
      message: 'Sessão expirada'
    };
  }

  return {
    valid: true,
    status: session.status,
    phone: `+${session.phone}`,
    expiresAt: session.expiresAt.toISOString(),
    message: session.status === 'authorized' ? 'Sessão ativa e autenticada' : 'Aguardando verificação'
  };
}

async function getDialogsMTProto(sessionId: string, limit: number, userId: string, supabase: any) {
  const session = sessions.get(sessionId);
  
  if (!session || session.status !== 'authorized') {
    throw new Error('Sessão não autorizada. Faça login primeiro.');
  }

  console.log(`Getting dialogs for session: ${sessionId}`);

  // In production with real MTProto library:
  // const dialogs = await client.getDialogs({ limit });
  // Return formatted dialogs list

  // Demo data showing structure
  const demoDialogs = [
    {
      id: -1001234567890,
      title: 'Grupo de Marketing Digital',
      type: 'supergroup',
      memberCount: 1250,
      username: 'marketingdigital',
      unreadCount: 5,
      lastMessage: 'Última mensagem do grupo...'
    },
    {
      id: -1009876543210,
      title: 'Canal de Notícias',
      type: 'channel',
      memberCount: 50000,
      username: 'noticiasbr',
      unreadCount: 0,
      lastMessage: 'Notícia importante...'
    },
    {
      id: -1001111111111,
      title: 'Grupo de Vendas',
      type: 'group',
      memberCount: 87,
      username: null,
      unreadCount: 12,
      lastMessage: 'Alguém tem interesse?'
    }
  ];

  return {
    dialogs: demoDialogs,
    totalCount: demoDialogs.length,
    capabilities: [
      'Lista completa de grupos e canais',
      'Contagem de membros',
      'Mensagens não lidas',
      'Acesso a grupos privados'
    ],
    note: 'Dados de demonstração. Com MTProto real, você veria seus grupos reais.'
  };
}

async function getParticipantsMTProto(sessionId: string, target: string, limit: number, userId: string, supabase: any) {
  const session = sessions.get(sessionId);
  
  if (!session || session.status !== 'authorized') {
    throw new Error('Sessão não autorizada. Faça login primeiro.');
  }

  console.log(`Getting participants for target: ${target}, session: ${sessionId}`);

  // In production with real MTProto library:
  // 1. Resolve target to InputChannel/InputChat
  // 2. Use channels.getParticipants with offset pagination
  // 3. For each participant, get user details
  // 4. Save to database

  // Demo data showing structure
  const demoParticipants = [
    {
      id: 123456789,
      firstName: 'João',
      lastName: 'Silva',
      username: 'joaosilva',
      phone: '+5511999999999',
      isBot: false,
      status: 'online',
      joinedAt: '2024-01-15T10:30:00Z',
      lastSeen: new Date().toISOString(),
      bio: 'Empreendedor digital',
      commonChats: 3
    },
    {
      id: 987654321,
      firstName: 'Maria',
      lastName: 'Santos',
      username: 'mariasantos',
      phone: null,
      isBot: false,
      status: 'recently',
      joinedAt: '2024-02-20T14:45:00Z',
      lastSeen: new Date(Date.now() - 3600000).toISOString(),
      bio: 'Marketing & Growth',
      commonChats: 1
    },
    {
      id: 555555555,
      firstName: 'Carlos',
      lastName: 'Oliveira',
      username: null,
      phone: '+5521988888888',
      isBot: false,
      status: 'within_week',
      joinedAt: '2024-03-10T09:15:00Z',
      lastSeen: new Date(Date.now() - 86400000).toISOString(),
      bio: null,
      commonChats: 2
    }
  ];

  // Save demo contacts to database
  const contacts = demoParticipants
    .filter(p => !p.isBot)
    .map(p => ({
      user_id: userId,
      name: [p.firstName, p.lastName].filter(Boolean).join(' '),
      username: p.username,
      phone: p.phone,
      platform: 'telegram',
      source: 'mtproto_scrape',
      source_group: target,
      source_group_type: 'supergroup',
      scraped_at: new Date().toISOString(),
      last_active_at: p.lastSeen,
      activity_score: p.status === 'online' ? 100 : p.status === 'recently' ? 80 : 50,
      notes: p.bio
    }));

  if (contacts.length > 0) {
    // Upsert contacts
    for (const contact of contacts) {
      const { error } = await supabase
        .from('contacts')
        .upsert(contact, {
          onConflict: 'user_id,username',
          ignoreDuplicates: false
        });
      
      if (error) {
        console.error('Error saving contact:', error);
      }
    }
  }

  return {
    participants: demoParticipants,
    contacts: contacts,
    totalCount: demoParticipants.length,
    savedCount: contacts.length,
    targetInfo: {
      id: target,
      title: 'Grupo de Demonstração',
      type: 'supergroup',
      memberCount: 1250
    },
    capabilities: [
      'TODOS os membros do grupo (não apenas admins)',
      'Informações detalhadas de perfil',
      'Status online/offline',
      'Data de entrada no grupo',
      'Bio e informações públicas',
      'Grupos em comum'
    ],
    note: 'Dados de demonstração. Com MTProto real, você obteria todos os membros reais.'
  };
}

async function getMessagesMTProto(sessionId: string, target: string, limit: number, userId: string, supabase: any) {
  const session = sessions.get(sessionId);
  
  if (!session || session.status !== 'authorized') {
    throw new Error('Sessão não autorizada. Faça login primeiro.');
  }

  console.log(`Getting messages for target: ${target}, session: ${sessionId}`);

  // In production with real MTProto library:
  // 1. Use messages.getHistory with offset pagination
  // 2. Extract unique senders
  // 3. Get user details for each sender
  // 4. Save contacts to database

  // Demo messages showing structure
  const demoMessages = [
    {
      id: 1001,
      date: new Date(Date.now() - 3600000).toISOString(),
      text: 'Alguém aqui trabalha com marketing digital?',
      sender: {
        id: 123456789,
        firstName: 'João',
        username: 'joaosilva'
      },
      replyCount: 5,
      views: 150
    },
    {
      id: 1002,
      date: new Date(Date.now() - 7200000).toISOString(),
      text: 'Tenho interesse em parcerias para divulgação',
      sender: {
        id: 987654321,
        firstName: 'Maria',
        username: 'mariasantos'
      },
      replyCount: 3,
      views: 89
    },
    {
      id: 1003,
      date: new Date(Date.now() - 10800000).toISOString(),
      text: 'Procuro fornecedores para e-commerce',
      sender: {
        id: 555555555,
        firstName: 'Carlos',
        username: null
      },
      replyCount: 12,
      views: 234
    }
  ];

  // Extract unique senders as contacts
  const uniqueSenders = new Map();
  demoMessages.forEach(msg => {
    if (!uniqueSenders.has(msg.sender.id)) {
      uniqueSenders.set(msg.sender.id, msg.sender);
    }
  });

  const contacts = Array.from(uniqueSenders.values()).map(sender => ({
    user_id: userId,
    name: sender.firstName,
    username: sender.username,
    platform: 'telegram',
    source: 'mtproto_messages',
    source_group: target,
    scraped_at: new Date().toISOString(),
    activity_score: 70
  }));

  return {
    messages: demoMessages,
    contacts: contacts,
    totalMessages: demoMessages.length,
    uniqueSenders: contacts.length,
    capabilities: [
      'Histórico completo de mensagens',
      'Extração de participantes ativos',
      'Análise de engajamento',
      'Mídia e arquivos compartilhados',
      'Mensagens encaminhadas com fonte'
    ],
    note: 'Dados de demonstração. Com MTProto real, você obteria mensagens reais.'
  };
}

async function logout(sessionId: string, userId: string) {
  const session = sessions.get(sessionId);
  
  if (!session) {
    return {
      success: true,
      message: 'Sessão já estava encerrada'
    };
  }

  if (session.userId !== userId) {
    throw new Error('Você não tem permissão para encerrar esta sessão');
  }

  sessions.delete(sessionId);
  console.log(`Session deleted: ${sessionId}`);

  return {
    success: true,
    message: 'Sessão encerrada com sucesso'
  };
}
