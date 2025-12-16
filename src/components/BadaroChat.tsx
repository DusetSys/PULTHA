import { useState, useRef, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Bot, Send, X, Sparkles, Loader2, Copy, Check, 
  MessageCircle, Palette, Code, FileText, TrendingUp,
  Wand2, Image, Megaphone, Lightbulb, Trash2
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import badaroBear from "@/assets/badaro-bear.png";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/badaro-chat`;

const CATEGORIES = [
  { id: "marketing", label: "Marketing", icon: Megaphone, color: "text-whatsapp" },
  { id: "design", label: "Design", icon: Palette, color: "text-instagram-pink" },
  { id: "code", label: "Código", icon: Code, color: "text-telegram" },
  { id: "content", label: "Conteúdo", icon: FileText, color: "text-facebook" },
  { id: "strategy", label: "Estratégia", icon: TrendingUp, color: "text-youtube" },
];

const SUGGESTIONS: Record<string, string[]> = {
  marketing: [
    "Crie uma campanha viral para lançamento de produto no Instagram",
    "Monte um funil de vendas completo para WhatsApp",
    "Sugira 10 ideias de conteúdo para TikTok que viralizam",
    "Crie uma sequência de e-mail marketing para nutrição de leads",
  ],
  design: [
    "Crie um prompt para Midjourney de uma logo moderna tech",
    "Sugira uma paleta de cores para uma marca de luxo",
    "Descreva um layout perfeito para landing page de SaaS",
    "Crie prompt para DALL-E de banner para redes sociais",
  ],
  code: [
    "Crie uma estratégia de automação para disparos em massa",
    "Sugira fluxo de chatbot para atendimento automático",
    "Monte um workflow de integração entre plataformas",
    "Crie documentação para API de mensagens",
  ],
  content: [
    "Escreva um artigo SEO sobre marketing digital",
    "Crie 5 roteiros para Reels de 30 segundos",
    "Monte um calendário editorial mensal completo",
    "Escreva copy persuasivo para anúncio no Facebook",
  ],
  strategy: [
    "Analise estratégia de crescimento para Instagram",
    "Crie plano de ação para alcançar 10k seguidores",
    "Monte proposta comercial para serviço de marketing",
    "Calcule ROI esperado para campanha de tráfego pago",
  ],
};

interface BadaroChatProps {
  embedded?: boolean;
}

export default function BadaroChat({ embedded = false }: BadaroChatProps) {
  const [isOpen, setIsOpen] = useState(embedded);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [activeCategory, setActiveCategory] = useState("marketing");
  const scrollRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const streamChat = useCallback(async (userMessages: Message[]) => {
    const resp = await fetch(CHAT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
      },
      body: JSON.stringify({ 
        messages: userMessages,
        mode: activeCategory === "strategy" ? "complex" : "chat"
      }),
    });

    if (!resp.ok || !resp.body) {
      const errorData = await resp.json().catch(() => ({}));
      throw new Error(errorData.error || "Falha ao conectar com BADARO");
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let textBuffer = "";
    let assistantContent = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      
      textBuffer += decoder.decode(value, { stream: true });

      let newlineIndex: number;
      while ((newlineIndex = textBuffer.indexOf("\n")) !== -1) {
        let line = textBuffer.slice(0, newlineIndex);
        textBuffer = textBuffer.slice(newlineIndex + 1);

        if (line.endsWith("\r")) line = line.slice(0, -1);
        if (line.startsWith(":") || line.trim() === "") continue;
        if (!line.startsWith("data: ")) continue;

        const jsonStr = line.slice(6).trim();
        if (jsonStr === "[DONE]") break;

        try {
          const parsed = JSON.parse(jsonStr);
          const content = parsed.choices?.[0]?.delta?.content;
          if (content) {
            assistantContent += content;
            setMessages((prev) => {
              const last = prev[prev.length - 1];
              if (last?.role === "assistant") {
                return prev.map((m, i) =>
                  i === prev.length - 1 ? { ...m, content: assistantContent } : m
                );
              }
              return [...prev, { role: "assistant", content: assistantContent }];
            });
          }
        } catch {
          textBuffer = line + "\n" + textBuffer;
          break;
        }
      }
    }
  }, [activeCategory]);

  const handleSend = async (text?: string) => {
    const messageText = text || input.trim();
    if (!messageText || isLoading) return;

    const userMsg: Message = { role: "user", content: messageText };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    try {
      await streamChat([...messages, userMsg]);
    } catch (error) {
      console.error("Chat error:", error);
      toast({
        title: "Erro",
        description: error instanceof Error ? error.message : "Erro ao enviar mensagem",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const copyMessage = async (content: string, index: number) => {
    await navigator.clipboard.writeText(content);
    setCopiedIndex(index);
    toast({ title: "Copiado!", description: "Texto copiado para a área de transferência" });
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const clearChat = () => {
    setMessages([]);
    toast({ title: "Chat limpo", description: "Histórico de conversa apagado" });
  };

  // If embedded, render chat content directly without floating button
  if (embedded) {
    return (
      <div className="w-full h-full flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border bg-gradient-to-r from-whatsapp/10 via-telegram/10 to-facebook/10">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl overflow-hidden relative">
              <img src={badaroBear} alt="BADARO IA" className="w-full h-full object-cover" />
              <Sparkles className="w-4 h-4 text-yellow-400 absolute -top-1 -right-1 animate-pulse" />
            </div>
            <div>
              <h3 className="font-display font-bold text-lg text-foreground flex items-center gap-2">
                BADARO IA
                <span className="text-xs px-2 py-0.5 bg-gradient-to-r from-whatsapp to-telegram rounded-full text-white font-bold">
                  PRO
                </span>
              </h3>
              <p className="text-xs text-muted-foreground font-semibold">Assistente Multifuncional</p>
            </div>
          </div>
          {messages.length > 0 && (
            <Button variant="ghost" size="icon" onClick={clearChat} title="Limpar chat">
              <Trash2 className="w-4 h-4 text-muted-foreground" />
            </Button>
          )}
        </div>

        {/* Category Tabs */}
        <div className="p-2 border-b border-border bg-muted/30">
          <Tabs value={activeCategory} onValueChange={setActiveCategory}>
            <TabsList className="w-full h-auto flex-wrap gap-1 bg-transparent">
              {CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                return (
                  <TabsTrigger
                    key={cat.id}
                    value={cat.id}
                    className="flex-1 min-w-[60px] text-xs py-1.5 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
                  >
                    <Icon className={`w-3 h-3 mr-1 ${cat.color}`} />
                    {cat.label}
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </Tabs>
        </div>

        {/* Messages */}
        <ScrollArea className="flex-1 p-4" ref={scrollRef}>
          {messages.length === 0 ? (
            <div className="space-y-4">
              <div className="text-center py-4">
                <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-gradient-to-r from-whatsapp/20 via-telegram/20 to-facebook/20 flex items-center justify-center relative">
                  <Wand2 className="w-10 h-10 text-primary" />
                  <div className="absolute inset-0 rounded-2xl bg-gradient-to-r from-whatsapp via-telegram to-facebook opacity-20 animate-pulse" />
                </div>
                <h4 className="font-display font-bold text-xl text-foreground mb-1">
                  Olá! Sou o BADARO IA
                </h4>
                <p className="text-sm text-muted-foreground font-medium mb-2">
                  Assistente multifuncional para marketing, design, código e muito mais!
                </p>
              </div>
              
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground uppercase font-semibold flex items-center gap-2">
                  <Sparkles className="w-3 h-3" />
                  Sugestões de {CATEGORIES.find(c => c.id === activeCategory)?.label}:
                </p>
                {SUGGESTIONS[activeCategory]?.map((suggestion, i) => (
                  <button
                    key={i}
                    onClick={() => handleSend(suggestion)}
                    className="w-full text-left p-3 rounded-lg bg-muted/50 hover:bg-muted text-sm text-foreground transition-all hover:translate-x-1 border border-transparent hover:border-primary/20"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((msg, i) => (
                <div
                  key={i}
                  className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[90%] p-3 rounded-2xl ${
                      msg.role === "user"
                        ? "bg-gradient-to-r from-primary to-primary/80 text-primary-foreground rounded-br-md"
                        : "bg-muted text-foreground rounded-bl-md border border-border"
                    }`}
                  >
                    <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                    {msg.role === "assistant" && msg.content && (
                      <button
                        onClick={() => copyMessage(msg.content, i)}
                        className="mt-2 text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
                      >
                        {copiedIndex === i ? (
                          <>
                            <Check className="w-3 h-3 text-green-500" /> Copiado!
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" /> Copiar resposta
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {isLoading && messages[messages.length - 1]?.role === "user" && (
                <div className="flex justify-start">
                  <div className="bg-muted p-3 rounded-2xl rounded-bl-md flex items-center gap-2">
                    <Loader2 className="w-5 h-5 animate-spin text-primary" />
                    <span className="text-xs text-muted-foreground">BADARO está pensando...</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </ScrollArea>

        {/* Input */}
        <div className="p-4 border-t border-border bg-muted/20">
          <div className="flex gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Digite sua mensagem..."
              disabled={isLoading}
              className="flex-1 bg-background"
            />
            <Button 
              onClick={() => handleSend()} 
              disabled={isLoading || !input.trim()} 
              size="icon"
              className="bg-gradient-to-r from-primary to-secondary hover:opacity-90"
            >
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Send className="w-5 h-5" />
              )}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Floating button when not open
  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-r from-whatsapp via-telegram to-facebook flex items-center justify-center shadow-neon hover:scale-110 transition-all duration-300 animate-float group safe-area-bottom overflow-hidden"
      >
        <img src={badaroBear} alt="BADARO IA" className="w-10 h-10 sm:w-12 sm:h-12 object-cover rounded-full" />
        <span className="absolute -top-1 -right-1 w-4 h-4 bg-green-500 rounded-full animate-pulse" />
      </button>
    );
  }

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 w-[calc(100vw-32px)] sm:w-[420px] max-w-[420px] h-[calc(100vh-120px)] sm:h-[650px] max-h-[650px] glass rounded-2xl flex flex-col overflow-hidden shadow-2xl border border-primary/30 safe-area-bottom">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-border bg-gradient-to-r from-whatsapp/10 via-telegram/10 to-facebook/10">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl overflow-hidden relative">
            <img src={badaroBear} alt="BADARO IA" className="w-full h-full object-cover" />
            <Sparkles className="w-4 h-4 text-yellow-400 absolute -top-1 -right-1 animate-pulse" />
          </div>
          <div>
            <h3 className="font-display font-bold text-lg text-foreground flex items-center gap-2">
              BADARO IA
              <span className="text-xs px-2 py-0.5 bg-gradient-to-r from-whatsapp to-telegram rounded-full text-white font-bold">
                PRO
              </span>
            </h3>
            <p className="text-xs text-muted-foreground font-semibold">Assistente Multifuncional</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <Button variant="ghost" size="icon" onClick={clearChat} title="Limpar chat">
              <Trash2 className="w-4 h-4 text-muted-foreground" />
            </Button>
          )}
          <Button variant="ghost" size="icon" onClick={() => setIsOpen(false)}>
            <X className="w-5 h-5" />
          </Button>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="p-2 border-b border-border bg-muted/30">
        <Tabs value={activeCategory} onValueChange={setActiveCategory}>
          <TabsList className="w-full h-auto flex-wrap gap-1 bg-transparent">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              return (
                <TabsTrigger
                  key={cat.id}
                  value={cat.id}
                  className="flex-1 min-w-[60px] text-xs py-1.5 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
                >
                  <Icon className={`w-3 h-3 mr-1 ${cat.color}`} />
                  {cat.label}
                </TabsTrigger>
              );
            })}
          </TabsList>
        </Tabs>
      </div>

      {/* Messages */}
      <ScrollArea className="flex-1 p-4" ref={scrollRef}>
        {messages.length === 0 ? (
          <div className="space-y-4">
            <div className="text-center py-4">
              <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-gradient-to-r from-whatsapp/20 via-telegram/20 to-facebook/20 flex items-center justify-center relative">
                <Wand2 className="w-10 h-10 text-primary" />
                <div className="absolute inset-0 rounded-2xl bg-gradient-to-r from-whatsapp via-telegram to-facebook opacity-20 animate-pulse" />
              </div>
              <h4 className="font-display font-bold text-xl text-foreground mb-1">
                Olá! Sou o BADARO IA
              </h4>
              <p className="text-sm text-muted-foreground font-medium mb-2">
                Assistente multifuncional para marketing, design, código e muito mais!
              </p>
              <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Image className="w-3 h-3" /> Prompts de Imagem
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Lightbulb className="w-3 h-3" /> Estratégias
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <MessageCircle className="w-3 h-3" /> Campanhas
                </span>
              </div>
            </div>
            
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground uppercase font-semibold flex items-center gap-2">
                <Sparkles className="w-3 h-3" />
                Sugestões de {CATEGORIES.find(c => c.id === activeCategory)?.label}:
              </p>
              {SUGGESTIONS[activeCategory]?.map((suggestion, i) => (
                <button
                  key={i}
                  onClick={() => handleSend(suggestion)}
                  className="w-full text-left p-3 rounded-lg bg-muted/50 hover:bg-muted text-sm text-foreground transition-all hover:translate-x-1 border border-transparent hover:border-primary/20"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[90%] p-3 rounded-2xl ${
                    msg.role === "user"
                      ? "bg-gradient-to-r from-primary to-primary/80 text-primary-foreground rounded-br-md"
                      : "bg-muted text-foreground rounded-bl-md border border-border"
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                  {msg.role === "assistant" && msg.content && (
                    <button
                      onClick={() => copyMessage(msg.content, i)}
                      className="mt-2 text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
                    >
                      {copiedIndex === i ? (
                        <>
                          <Check className="w-3 h-3 text-green-500" /> Copiado!
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" /> Copiar resposta
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            ))}
            {isLoading && messages[messages.length - 1]?.role === "user" && (
              <div className="flex justify-start">
                <div className="bg-muted p-3 rounded-2xl rounded-bl-md flex items-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin text-primary" />
                  <span className="text-xs text-muted-foreground">BADARO está pensando...</span>
                </div>
              </div>
            )}
          </div>
        )}
      </ScrollArea>

      {/* Input */}
      <div className="p-4 border-t border-border bg-muted/20">
        <div className="flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Digite sua mensagem..."
            disabled={isLoading}
            className="flex-1 bg-background"
          />
          <Button 
            onClick={() => handleSend()} 
            disabled={isLoading || !input.trim()} 
            size="icon"
            className="bg-gradient-to-r from-primary to-secondary hover:opacity-90"
          >
            {isLoading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Send className="w-5 h-5" />
            )}
          </Button>
        </div>
        <p className="text-[10px] text-muted-foreground text-center mt-2">
          Powered by Lovable AI • Gemini 2.5 Flash & Pro
        </p>
      </div>
    </div>
  );
}
