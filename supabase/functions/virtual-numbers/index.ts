import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Provider API configurations
const PROVIDERS = {
  fivesim: {
    baseUrl: 'https://5sim.net/v1',
    authHeader: 'Bearer',
  },
  smsactivate: {
    baseUrl: 'https://api.sms-activate.org/stubs/handler_api.php',
    authHeader: 'api_key',
  },
  smsman: {
    baseUrl: 'https://api.sms-man.com/stubs/handler_api.php',
    authHeader: 'token',
  },
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const authHeader = req.headers.get('Authorization');
    let userId: string | null = null;
    
    if (authHeader) {
      const token = authHeader.replace('Bearer ', '');
      const { data: { user } } = await supabase.auth.getUser(token);
      userId = user?.id || null;
    }

    const { action, provider = 'fivesim', country, operator, product, orderId, limit = 50 } = await req.json();
    console.log(`Virtual Numbers - Provider: ${provider}, Action: ${action}`, { country, operator, product, orderId });

    // Handle global actions first (before provider-specific routing)
    if (action === 'get_providers') {
      return new Response(JSON.stringify({
        providers: [
          { id: 'fivesim', name: '5SIM', configured: !!Deno.env.get('FIVESIM_API_KEY') },
          { id: 'smsactivate', name: 'SMS-Activate', configured: !!Deno.env.get('SMSACTIVATE_API_KEY') },
          { id: 'smsman', name: 'SMS-Man', configured: !!Deno.env.get('SMSMAN_API_KEY') },
        ]
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'get_history' && userId) {
      const { data: orders, error } = await supabase
        .from('virtual_number_orders')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(limit);
      
      if (error) throw error;
      return new Response(JSON.stringify({ orders: orders || [] }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Get provider API key
    const apiKeyEnvName = `${provider.toUpperCase()}_API_KEY`;
    const apiKey = Deno.env.get(apiKeyEnvName);
    
    if (!apiKey) {
      throw new Error(`${provider.toUpperCase()} API Key não configurada`);
    }

    // Route to appropriate provider handler
    switch (provider) {
      case 'fivesim':
        return await handleFiveSim(action, apiKey, { country, operator, product, orderId }, supabase, userId);
      case 'smsactivate':
        return await handleSmsActivate(action, apiKey, { country, product, orderId }, supabase, userId);
      case 'smsman':
        return await handleSmsMan(action, apiKey, { country, product, orderId }, supabase, userId);
      default:
        throw new Error(`Provedor desconhecido: ${provider}`);
    }

  } catch (error) {
    console.error('Virtual Numbers Error:', error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : 'Erro desconhecido' 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

// ==================== FIVESIM HANDLER ====================
async function handleFiveSim(
  action: string, 
  apiKey: string, 
  params: { country?: string; operator?: string; product?: string; orderId?: number },
  supabase: any,
  userId: string | null
) {
  const baseUrl = 'https://5sim.net/v1';
  const headers = {
    'Authorization': `Bearer ${apiKey}`,
    'Accept': 'application/json',
  };

  let response;
  let data;

  switch (action) {
    case 'get_balance':
      response = await fetch(`${baseUrl}/user/profile`, { headers });
      const balanceText = await response.text();
      console.log('5SIM get_balance response:', balanceText);
      
      if (!balanceText || balanceText.trim() === '') {
        console.log('5SIM returned empty response - API key may be invalid');
        return jsonResponse({ balance: 0, currency: 'RUB', rating: 0, error: 'API key inválida ou resposta vazia' });
      }
      
      try {
        data = JSON.parse(balanceText);
      } catch {
        console.log('5SIM JSON parse error:', balanceText);
        return jsonResponse({ balance: 0, currency: 'RUB', rating: 0, error: `Erro ao processar resposta: ${balanceText.substring(0, 100)}` });
      }
      return jsonResponse({ balance: data.balance || 0, currency: 'RUB', rating: data.rating });

    case 'get_countries':
      response = await fetch(`${baseUrl}/guest/countries`, { headers });
      const countriesText = await response.text();
      if (!countriesText || countriesText.trim() === '') {
        return jsonResponse({});
      }
      try {
        data = JSON.parse(countriesText);
      } catch {
        return jsonResponse({});
      }
      return jsonResponse(data);

    case 'get_products':
      response = await fetch(`${baseUrl}/guest/products/${params.country}/${params.operator || 'any'}`, { headers });
      const productsText = await response.text();
      if (!productsText || productsText.trim() === '') {
        return jsonResponse({});
      }
      try {
        data = JSON.parse(productsText);
      } catch {
        return jsonResponse({});
      }
      return jsonResponse(data);

    case 'buy_number':
      const buyUrl = `${baseUrl}/user/buy/activation/${params.country}/${params.operator || 'any'}/${params.product}`;
      response = await fetch(buyUrl, { headers });
      data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.message || 'Erro ao comprar número');
      }

      // Save to history
      if (userId) {
        await supabase.from('virtual_number_orders').insert({
          user_id: userId,
          provider: 'fivesim',
          order_id: String(data.id),
          phone_number: data.phone,
          country: params.country,
          service: params.product,
          status: data.status,
          price: data.price,
          currency: 'RUB',
          metadata: { operator: data.operator, expires: data.expires }
        });
      }

      return jsonResponse({
        id: data.id,
        phone: data.phone,
        operator: data.operator,
        product: data.product,
        price: data.price,
        status: data.status,
        expires: data.expires,
        country: data.country
      });

    case 'check_sms':
      response = await fetch(`${baseUrl}/user/check/${params.orderId}`, { headers });
      data = await response.json();

      // Update history if SMS received
      if (userId && data.sms?.length > 0) {
        const lastSms = data.sms[data.sms.length - 1];
        await supabase.from('virtual_number_orders')
          .update({ 
            status: data.status,
            sms_code: lastSms.code,
            sms_text: lastSms.text,
            updated_at: new Date().toISOString()
          })
          .eq('order_id', String(params.orderId))
          .eq('user_id', userId);
      }

      return jsonResponse({
        id: data.id,
        phone: data.phone,
        status: data.status,
        sms: data.sms || [],
        expires: data.expires
      });

    case 'cancel_order':
      response = await fetch(`${baseUrl}/user/cancel/${params.orderId}`, { headers });
      data = await response.json();

      if (userId) {
        await supabase.from('virtual_number_orders')
          .update({ status: 'CANCELED', updated_at: new Date().toISOString() })
          .eq('order_id', String(params.orderId))
          .eq('user_id', userId);
      }

      return jsonResponse({ success: true, status: data.status });

    case 'finish_order':
      response = await fetch(`${baseUrl}/user/finish/${params.orderId}`, { headers });
      data = await response.json();

      if (userId) {
        await supabase.from('virtual_number_orders')
          .update({ status: 'FINISHED', completed_at: new Date().toISOString(), updated_at: new Date().toISOString() })
          .eq('order_id', String(params.orderId))
          .eq('user_id', userId);
      }

      return jsonResponse({ success: true, status: data.status });

    case 'get_orders':
      response = await fetch(`${baseUrl}/user/orders?category=activation`, { headers });
      const ordersText = await response.text();
      if (!ordersText || ordersText.trim() === '') {
        return jsonResponse({ data: [] });
      }
      try {
        data = JSON.parse(ordersText);
      } catch {
        return jsonResponse({ data: [] });
      }
      return jsonResponse(data);

    default:
      throw new Error(`Ação 5SIM desconhecida: ${action}`);
  }
}

// ==================== SMS-ACTIVATE HANDLER ====================
async function handleSmsActivate(
  action: string, 
  apiKey: string, 
  params: { country?: string; product?: string; orderId?: string },
  supabase: any,
  userId: string | null
) {
  const baseUrl = 'https://api.sms-activate.org/stubs/handler_api.php';

  switch (action) {
    case 'get_balance':
      const balanceResp = await fetch(`${baseUrl}?api_key=${apiKey}&action=getBalance`);
      const balanceText = await balanceResp.text();
      if (!balanceText || balanceText.trim() === '') {
        return jsonResponse({ balance: 0, currency: 'RUB', error: 'Resposta vazia' });
      }
      const balance = parseFloat(balanceText.replace('ACCESS_BALANCE:', '') || '0');
      return jsonResponse({ balance: isNaN(balance) ? 0 : balance, currency: 'RUB' });

    case 'get_countries':
      const countriesResp = await fetch(`${baseUrl}?api_key=${apiKey}&action=getCountries`);
      const countriesText = await countriesResp.text();
      if (!countriesText || countriesText.trim() === '') {
        return jsonResponse({});
      }
      try {
        const countriesData = JSON.parse(countriesText);
        return jsonResponse(countriesData);
      } catch {
        return jsonResponse({});
      }

    case 'get_products':
      const productsResp = await fetch(`${baseUrl}?api_key=${apiKey}&action=getServices&country=${params.country || '0'}`);
      const productsText = await productsResp.text();
      if (!productsText || productsText.trim() === '') {
        return jsonResponse({});
      }
      try {
        const productsData = JSON.parse(productsText);
        return jsonResponse(productsData);
      } catch {
        return jsonResponse({});
      }

    case 'buy_number':
      const buyResp = await fetch(`${baseUrl}?api_key=${apiKey}&action=getNumber&service=${params.product}&country=${params.country || '0'}`);
      const buyText = await buyResp.text();
      
      if (buyText.startsWith('ACCESS_NUMBER')) {
        const [_, id, phone] = buyText.split(':');
        
        if (userId) {
          await supabase.from('virtual_number_orders').insert({
            user_id: userId,
            provider: 'smsactivate',
            order_id: id,
            phone_number: phone,
            country: params.country,
            service: params.product,
            status: 'PENDING',
            currency: 'RUB',
          });
        }

        return jsonResponse({ id: parseInt(id), phone, status: 'PENDING', product: params.product });
      }
      throw new Error(buyText);

    case 'check_sms':
      const checkResp = await fetch(`${baseUrl}?api_key=${apiKey}&action=getStatus&id=${params.orderId}`);
      const checkText = await checkResp.text();
      
      let status = 'PENDING';
      let sms: any[] = [];
      
      if (checkText.startsWith('STATUS_OK')) {
        const code = checkText.split(':')[1];
        status = 'RECEIVED';
        sms = [{ code, text: code, created_at: new Date().toISOString() }];

        if (userId) {
          await supabase.from('virtual_number_orders')
            .update({ status: 'RECEIVED', sms_code: code, updated_at: new Date().toISOString() })
            .eq('order_id', params.orderId)
            .eq('user_id', userId);
        }
      }

      return jsonResponse({ id: params.orderId, status, sms });

    case 'cancel_order':
      await fetch(`${baseUrl}?api_key=${apiKey}&action=setStatus&status=8&id=${params.orderId}`);
      
      if (userId) {
        await supabase.from('virtual_number_orders')
          .update({ status: 'CANCELED', updated_at: new Date().toISOString() })
          .eq('order_id', params.orderId)
          .eq('user_id', userId);
      }

      return jsonResponse({ success: true, status: 'CANCELED' });

    case 'finish_order':
      await fetch(`${baseUrl}?api_key=${apiKey}&action=setStatus&status=6&id=${params.orderId}`);
      
      if (userId) {
        await supabase.from('virtual_number_orders')
          .update({ status: 'FINISHED', completed_at: new Date().toISOString(), updated_at: new Date().toISOString() })
          .eq('order_id', params.orderId)
          .eq('user_id', userId);
      }

      return jsonResponse({ success: true, status: 'FINISHED' });

    default:
      throw new Error(`Ação SMS-Activate desconhecida: ${action}`);
  }
}

// ==================== SMS-MAN HANDLER ====================
async function handleSmsMan(
  action: string, 
  apiKey: string, 
  params: { country?: string; product?: string; orderId?: string },
  supabase: any,
  userId: string | null
) {
  const baseUrl = 'https://api.sms-man.com/stubs/handler_api.php';

  switch (action) {
    case 'get_balance':
      const balanceResp = await fetch(`${baseUrl}?token=${apiKey}&action=getBalance`);
      const balanceText = await balanceResp.text();
      console.log('SMS-Man get_balance response:', balanceText);
      if (!balanceText || balanceText.trim() === '') {
        return jsonResponse({ balance: 0, currency: 'RUB', error: 'Resposta vazia' });
      }
      try {
        const balanceData = JSON.parse(balanceText);
        return jsonResponse({ balance: parseFloat(balanceData.balance || 0), currency: 'RUB' });
      } catch {
        return jsonResponse({ balance: 0, currency: 'RUB', error: `Erro ao processar resposta` });
      }

    case 'get_countries':
      const countriesResp = await fetch(`${baseUrl}?token=${apiKey}&action=getCountries`);
      const countriesText = await countriesResp.text();
      if (!countriesText || countriesText.trim() === '') {
        return jsonResponse({});
      }
      try {
        const countriesData = JSON.parse(countriesText);
        return jsonResponse(countriesData);
      } catch {
        return jsonResponse({});
      }

    case 'get_products':
      const productsResp = await fetch(`${baseUrl}?token=${apiKey}&action=getServices&country_id=${params.country || '1'}`);
      const productsText = await productsResp.text();
      if (!productsText || productsText.trim() === '') {
        return jsonResponse({});
      }
      try {
        const productsData = JSON.parse(productsText);
        return jsonResponse(productsData);
      } catch {
        return jsonResponse({});
      }

    case 'buy_number':
      const buyResp = await fetch(`${baseUrl}?token=${apiKey}&action=getNumber&service=${params.product}&country_id=${params.country || '1'}`);
      const buyData = await buyResp.json();
      
      if (buyData.request_id) {
        if (userId) {
          await supabase.from('virtual_number_orders').insert({
            user_id: userId,
            provider: 'smsman',
            order_id: buyData.request_id,
            phone_number: buyData.number,
            country: params.country,
            service: params.product,
            status: 'PENDING',
            currency: 'RUB',
          });
        }

        return jsonResponse({ id: buyData.request_id, phone: buyData.number, status: 'PENDING', product: params.product });
      }
      throw new Error(buyData.error_msg || 'Erro ao comprar número');

    case 'check_sms':
      const checkResp = await fetch(`${baseUrl}?token=${apiKey}&action=getStatus&request_id=${params.orderId}`);
      const checkData = await checkResp.json();
      
      let status = 'PENDING';
      let sms: any[] = [];
      
      if (checkData.sms_code) {
        status = 'RECEIVED';
        sms = [{ code: checkData.sms_code, text: checkData.sms_code, created_at: new Date().toISOString() }];

        if (userId) {
          await supabase.from('virtual_number_orders')
            .update({ status: 'RECEIVED', sms_code: checkData.sms_code, updated_at: new Date().toISOString() })
            .eq('order_id', params.orderId)
            .eq('user_id', userId);
        }
      }

      return jsonResponse({ id: params.orderId, status, sms });

    case 'cancel_order':
      await fetch(`${baseUrl}?token=${apiKey}&action=setStatus&status=8&request_id=${params.orderId}`);
      
      if (userId) {
        await supabase.from('virtual_number_orders')
          .update({ status: 'CANCELED', updated_at: new Date().toISOString() })
          .eq('order_id', params.orderId)
          .eq('user_id', userId);
      }

      return jsonResponse({ success: true, status: 'CANCELED' });

    case 'finish_order':
      await fetch(`${baseUrl}?token=${apiKey}&action=setStatus&status=6&request_id=${params.orderId}`);
      
      if (userId) {
        await supabase.from('virtual_number_orders')
          .update({ status: 'FINISHED', completed_at: new Date().toISOString(), updated_at: new Date().toISOString() })
          .eq('order_id', params.orderId)
          .eq('user_id', userId);
      }

      return jsonResponse({ success: true, status: 'FINISHED' });

    default:
      throw new Error(`Ação SMS-Man desconhecida: ${action}`);
  }
}

function jsonResponse(data: any) {
  return new Response(JSON.stringify(data), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
