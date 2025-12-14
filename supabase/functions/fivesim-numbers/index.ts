import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const FIVESIM_API = 'https://5sim.net/v1';

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const apiKey = Deno.env.get('FIVESIM_API_KEY');
    if (!apiKey) {
      throw new Error('FIVESIM_API_KEY não configurada');
    }

    const { action, country, operator, product, orderId } = await req.json();
    console.log(`FIVESIM action: ${action}`, { country, operator, product, orderId });

    const headers = {
      'Authorization': `Bearer ${apiKey}`,
      'Accept': 'application/json',
    };

    let response;
    let data;

    switch (action) {
      case 'get_balance':
        response = await fetch(`${FIVESIM_API}/user/profile`, { headers });
        data = await response.json();
        console.log('Balance response:', data);
        return new Response(JSON.stringify({ 
          balance: data.balance,
          rating: data.rating,
          email: data.email
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });

      case 'get_countries':
        response = await fetch(`${FIVESIM_API}/guest/countries`, { headers });
        data = await response.json();
        console.log('Countries count:', Object.keys(data).length);
        return new Response(JSON.stringify(data), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });

      case 'get_products':
        response = await fetch(`${FIVESIM_API}/guest/products/${country}/${operator || 'any'}`, { headers });
        data = await response.json();
        console.log('Products count:', Object.keys(data).length);
        return new Response(JSON.stringify(data), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });

      case 'get_prices':
        response = await fetch(`${FIVESIM_API}/guest/prices?country=${country}&product=${product}`, { headers });
        data = await response.json();
        console.log('Prices response:', data);
        return new Response(JSON.stringify(data), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });

      case 'buy_number':
        const buyUrl = `${FIVESIM_API}/user/buy/activation/${country}/${operator || 'any'}/${product}`;
        console.log('Buy URL:', buyUrl);
        response = await fetch(buyUrl, { headers });
        data = await response.json();
        console.log('Buy response:', data);
        
        if (!response.ok) {
          throw new Error(data.message || 'Erro ao comprar número');
        }
        
        return new Response(JSON.stringify({
          id: data.id,
          phone: data.phone,
          operator: data.operator,
          product: data.product,
          price: data.price,
          status: data.status,
          expires: data.expires,
          country: data.country
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });

      case 'check_sms':
        response = await fetch(`${FIVESIM_API}/user/check/${orderId}`, { headers });
        data = await response.json();
        console.log('Check SMS response:', data);
        return new Response(JSON.stringify({
          id: data.id,
          phone: data.phone,
          status: data.status,
          sms: data.sms || [],
          expires: data.expires
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });

      case 'cancel_order':
        response = await fetch(`${FIVESIM_API}/user/cancel/${orderId}`, { headers });
        data = await response.json();
        console.log('Cancel response:', data);
        return new Response(JSON.stringify({ success: true, status: data.status }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });

      case 'finish_order':
        response = await fetch(`${FIVESIM_API}/user/finish/${orderId}`, { headers });
        data = await response.json();
        console.log('Finish response:', data);
        return new Response(JSON.stringify({ success: true, status: data.status }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });

      case 'get_orders':
        response = await fetch(`${FIVESIM_API}/user/orders?category=activation`, { headers });
        data = await response.json();
        console.log('Orders count:', data.Data?.length || 0);
        return new Response(JSON.stringify(data), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });

      default:
        throw new Error(`Ação desconhecida: ${action}`);
    }

  } catch (error) {
    console.error('FIVESIM Error:', error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : 'Erro desconhecido' 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
