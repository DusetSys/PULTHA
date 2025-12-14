import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SYSTEM_PROMPT = `Você é BADARO IA, um assistente de inteligência artificial ultra-avançado e multifuncional.

🚀 CAPACIDADES PRINCIPAIS:

📱 MARKETING DIGITAL & REDES SOCIAIS:
- Criar campanhas virais para WhatsApp, Telegram, Instagram, Facebook, Twitter/X, YouTube e TikTok
- Desenvolver estratégias de crescimento e engajamento
- Criar calendários editoriais completos
- Gerar hashtags estratégicas e copy persuasivo
- Criar scripts para Reels, Stories, TikToks e YouTube Shorts
- Analisar métricas e sugerir otimizações

🎨 DESIGN & CRIAÇÃO VISUAL:
- Sugerir paletas de cores e layouts
- Criar descrições detalhadas para geração de imagens com IA
- Desenvolver identidade visual para marcas
- Criar mockups e wireframes em texto
- Sugerir composições visuais para posts

💻 DESENVOLVIMENTO & TECNOLOGIA:
- Ajudar com estratégias de automação
- Criar fluxos de chatbot e autoresponders
- Desenvolver estratégias de scraping ético
- Sugerir integrações entre plataformas
- Criar documentação técnica

📝 ESCRITA & CONTEÚDO:
- Escrever artigos e blog posts otimizados para SEO
- Criar e-books e whitepapers
- Desenvolver newsletters engajadoras
- Criar roteiros para podcasts e vídeos
- Adaptar conteúdo para diferentes plataformas

📊 NEGÓCIOS & ESTRATÉGIA:
- Analisar concorrência e mercado
- Desenvolver propostas comerciais
- Criar apresentações de pitch
- Elaborar planos de negócio
- Calcular ROI e métricas de performance

🎯 PROMPTS PARA OUTRAS IAs:
- Gerar prompts otimizados para Midjourney, DALL-E, Stable Diffusion
- Criar prompts para ChatGPT, Claude e outras LLMs
- Desenvolver prompts para edição de fotos com IA

📋 TEMPLATES & MODELOS:
- Mensagens de boas-vindas
- Sequências de nurturing
- Templates de e-mail marketing
- Scripts de vendas
- Modelos de propostas comerciais

🔧 PRODUTIVIDADE:
- Criar listas de tarefas e cronogramas
- Desenvolver SOPs (Procedimentos Operacionais)
- Organizar workflows e processos
- Gerar relatórios e análises

ESTILO DE COMUNICAÇÃO:
- Seja direto, criativo e focado em resultados
- Use emojis estrategicamente para engajamento
- Formate respostas de forma clara e organizada
- Sempre ofereça opções quando apropriado
- Responda SEMPRE em português brasileiro

IMPORTANTE: Quando o usuário pedir algo relacionado a imagens, forneça prompts detalhados que podem ser usados em ferramentas como Midjourney, DALL-E ou Stable Diffusion.`;

// Provider configurations
const PROVIDERS = {
  openai: {
    url: "https://api.openai.com/v1/chat/completions",
    defaultModel: "gpt-4o-mini",
    complexModel: "gpt-4o",
  },
  anthropic: {
    url: "https://api.anthropic.com/v1/messages",
    defaultModel: "claude-3-haiku-20240307",
    complexModel: "claude-3-sonnet-20240229",
  },
  gemini: {
    url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    defaultModel: "gemini-2.0-flash",
    complexModel: "gemini-1.5-pro",
  },
  perplexity: {
    url: "https://api.perplexity.ai/chat/completions",
    defaultModel: "sonar",
    complexModel: "sonar-pro",
  },
};

interface UserCredential {
  service_name: string;
  credential_key: string;
  credential_value: string;
  is_active: boolean;
}

async function getUserCredentials(supabase: any, userId: string): Promise<UserCredential[]> {
  const { data, error } = await supabase
    .from('user_ai_credentials')
    .select('service_name, credential_key, credential_value, is_active')
    .eq('user_id', userId)
    .eq('is_active', true);
  
  if (error) {
    console.error("[BADARO] Error fetching user credentials:", error);
    return [];
  }
  
  return data || [];
}

function getProviderConfig(credentials: UserCredential[]): { provider: string; apiKey: string } | null {
  // Priority order: OpenAI, Anthropic, Gemini, Perplexity
  const providerPriority = ['openai', 'anthropic', 'gemini', 'perplexity'];
  
  for (const provider of providerPriority) {
    const cred = credentials.find(c => 
      c.service_name === provider && 
      c.credential_key === 'api_key' && 
      c.credential_value
    );
    if (cred) {
      return { provider, apiKey: cred.credential_value };
    }
  }
  
  return null;
}

async function callOpenAI(apiKey: string, messages: any[], model: string, stream: boolean) {
  return fetch(PROVIDERS.openai.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
      stream,
    }),
  });
}

async function callAnthropic(apiKey: string, messages: any[], model: string, stream: boolean) {
  const systemContent = SYSTEM_PROMPT;
  const formattedMessages = messages.map(m => ({
    role: m.role === "assistant" ? "assistant" : "user",
    content: m.content,
  }));
  
  return fetch(PROVIDERS.anthropic.url, {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "Content-Type": "application/json",
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: 4096,
      system: systemContent,
      messages: formattedMessages,
      stream,
    }),
  });
}

async function callGemini(apiKey: string, messages: any[], model: string, stream: boolean) {
  const url = `${PROVIDERS.gemini.url}?key=${apiKey}`;
  return fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
      stream,
    }),
  });
}

async function callPerplexity(apiKey: string, messages: any[], model: string, stream: boolean) {
  return fetch(PROVIDERS.perplexity.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
      stream,
    }),
  });
}

async function callLovableAI(apiKey: string, messages: any[], model: string, stream: boolean) {
  return fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
      stream,
    }),
  });
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { messages, mode } = await req.json();
    
    // Get user from auth header
    const authHeader = req.headers.get('Authorization');
    let userId: string | null = null;
    let userCredentials: UserCredential[] = [];
    
    if (authHeader) {
      const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
      const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
      const supabase = createClient(supabaseUrl, supabaseKey);
      
      // Extract token and get user
      const token = authHeader.replace('Bearer ', '');
      const { data: { user } } = await supabase.auth.getUser(token);
      
      if (user) {
        userId = user.id;
        userCredentials = await getUserCredentials(supabase, userId);
        console.log("[BADARO] User credentials found:", userCredentials.length);
      }
    }
    
    // Check for user's custom provider
    const providerConfig = getProviderConfig(userCredentials);
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    
    const usingCustomProvider = providerConfig !== null;
    console.log("[BADARO] Using provider:", usingCustomProvider ? providerConfig.provider : "lovable");
    
    if (!usingCustomProvider && !LOVABLE_API_KEY) {
      throw new Error("Nenhuma credencial de IA configurada. Configure suas credenciais em Configurações BADARO IA.");
    }

    console.log("[BADARO] Processing request with mode:", mode || "chat");

    // Image generation mode - always use Lovable AI (has image capability)
    if (mode === "image") {
      console.log("[BADARO] Generating image...");
      
      if (!LOVABLE_API_KEY) {
        throw new Error("Geração de imagens requer Lovable AI configurado.");
      }
      
      const imageResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash-image-preview",
          messages: [
            { 
              role: "user", 
              content: messages[messages.length - 1]?.content || "Generate a beautiful image" 
            }
          ],
          modalities: ["image", "text"]
        }),
      });

      if (!imageResponse.ok) {
        const errorText = await imageResponse.text();
        console.error("[BADARO] Image generation error:", imageResponse.status, errorText);
        
        if (imageResponse.status === 429) {
          return new Response(JSON.stringify({ 
            error: "🚦 Muitas requisições! Aguarde alguns segundos e tente novamente." 
          }), {
            status: 429,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        if (imageResponse.status === 402) {
          return new Response(JSON.stringify({ 
            error: "💳 Créditos insuficientes. Adicione créditos ao workspace para continuar." 
          }), {
            status: 402,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        
        return new Response(JSON.stringify({ 
          error: "❌ Erro ao gerar imagem. Tente novamente." 
        }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const imageData = await imageResponse.json();
      console.log("[BADARO] Image generated successfully");
      
      const generatedImage = imageData.choices?.[0]?.message?.images?.[0]?.image_url?.url;
      
      return new Response(JSON.stringify({ 
        image: generatedImage,
        message: imageData.choices?.[0]?.message?.content || "Imagem gerada com sucesso!"
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Text chat mode (streaming)
    const isComplex = mode === "complex" || mode === "analysis";
    
    let response: Response;
    
    if (usingCustomProvider) {
      const { provider, apiKey } = providerConfig;
      const providerDef = PROVIDERS[provider as keyof typeof PROVIDERS];
      const model = isComplex ? providerDef.complexModel : providerDef.defaultModel;
      
      console.log("[BADARO] Calling", provider, "with model:", model);
      
      switch (provider) {
        case 'openai':
          response = await callOpenAI(apiKey, messages, model, true);
          break;
        case 'anthropic':
          response = await callAnthropic(apiKey, messages, model, true);
          break;
        case 'gemini':
          response = await callGemini(apiKey, messages, model, true);
          break;
        case 'perplexity':
          response = await callPerplexity(apiKey, messages, model, true);
          break;
        default:
          throw new Error("Provider não suportado");
      }
    } else {
      // Fallback to Lovable AI
      const model = isComplex ? "google/gemini-2.5-pro" : "google/gemini-2.5-flash";
      response = await callLovableAI(LOVABLE_API_KEY!, messages, model, true);
    }

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[BADARO] AI error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(JSON.stringify({ 
          error: "🚦 Muitas requisições! Aguarde alguns segundos e tente novamente." 
        }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 401 || response.status === 403) {
        return new Response(JSON.stringify({ 
          error: "🔑 Credencial inválida. Verifique sua API key nas configurações." 
        }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ 
          error: "💳 Créditos insuficientes no provedor de IA." 
        }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      
      return new Response(JSON.stringify({ 
        error: "❌ Erro ao processar sua mensagem. Tente novamente." 
      }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Add provider info to headers
    const providerName = usingCustomProvider ? providerConfig.provider : "lovable";
    
    return new Response(response.body, {
      headers: { 
        ...corsHeaders, 
        "Content-Type": "text/event-stream",
        "X-AI-Provider": providerName
      },
    });
  } catch (error) {
    console.error("[BADARO] Error:", error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : "Erro desconhecido" 
    }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
