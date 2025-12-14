import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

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

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { messages, mode } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    console.log("[BADARO] Processing request with mode:", mode || "chat");

    // Image generation mode
    if (mode === "image") {
      console.log("[BADARO] Generating image...");
      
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
    let model = "google/gemini-2.5-flash";
    if (mode === "complex" || mode === "analysis") {
      model = "google/gemini-2.5-pro";
    }

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...messages,
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[BADARO] AI gateway error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(JSON.stringify({ 
          error: "🚦 Muitas requisições! Aguarde alguns segundos e tente novamente." 
        }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ 
          error: "💳 Créditos insuficientes. Adicione créditos ao workspace para continuar." 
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

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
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
