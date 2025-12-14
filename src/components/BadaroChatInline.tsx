import { useState, useRef, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Send, Sparkles, Loader2, Copy, Check, 
  MessageCircle, Palette, Code, FileText, TrendingUp,
  Wand2, Image, Megaphone, Lightbulb, Trash2,
  Download, RefreshCw, Maximize2, Minimize2, History, Plus, Zap,
  Volume2, VolumeX, Square, Mic, MicOff, Music, AudioWaveform
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import badaroBear from "@/assets/badaro-bear.png";
import BadaroChatProPlus from "./BadaroChatProPlus";
import AudioLibrary from "./AudioLibrary";
import AudioWaveformPlayer from "./AudioWaveformPlayer";
import { Library, Save } from "lucide-react";

interface Message {
  role: "user" | "assistant";
  content: string;
  image?: string;
}

interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  updated_at: string;
}

const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/badaro-chat`;

const CATEGORIES = [
  { id: "chat", label: "Chat", icon: MessageCircle, color: "text-primary" },
  { id: "marketing", label: "Marketing", icon: Megaphone, color: "text-whatsapp" },
  { id: "design", label: "Design", icon: Palette, color: "text-instagram-pink" },
  { id: "image", label: "Imagens", icon: Image, color: "text-youtube" },
  { id: "audio", label: "Áudio", icon: Music, color: "text-purple-500" },
  { id: "code", label: "Código", icon: Code, color: "text-telegram" },
  { id: "content", label: "Conteúdo", icon: FileText, color: "text-facebook" },
  { id: "strategy", label: "Estratégia", icon: TrendingUp, color: "text-yellow-500" },
];

const VOICES = [
  // English voices
  { id: "nPczCjzI2devNBz1zQrb", name: "Brian", gender: "Masculina", lang: "EN" },
  { id: "EXAVITQu4vr4xnSDxMaL", name: "Sarah", gender: "Feminina", lang: "EN" },
  { id: "JBFqnCBsd6RMkjVDRZzb", name: "George", gender: "Masculina", lang: "EN" },
  { id: "XrExE9yKIg1WjnnlVkGX", name: "Matilda", gender: "Feminina", lang: "EN" },
  { id: "pFZP5JQG7iQjIQuC4Bku", name: "Lily", gender: "Feminina", lang: "EN" },
  { id: "onwK4e9ZLuTAKqWW03F9", name: "Daniel", gender: "Masculina", lang: "EN" },
  // Portuguese voices
  { id: "pqHfZKP75CvOlQylNhV4", name: "Bill (PT)", gender: "Masculina", lang: "PT" },
  { id: "TX3LPaxmHKxFdv7VOQHJ", name: "Liam (PT)", gender: "Masculina", lang: "PT" },
  // Spanish voices
  { id: "Xb7hH8MSUJpSbSDYk0k2", name: "Alice (ES)", gender: "Feminina", lang: "ES" },
  { id: "bIHbv24MWmeRgasZH58o", name: "Will (ES)", gender: "Masculina", lang: "ES" },
  // French voices
  { id: "N2lVS1w4EtoT3dr4eOWO", name: "Callum (FR)", gender: "Masculina", lang: "FR" },
  { id: "SAz9YHcvj6GT2YYXdXww", name: "River (FR)", gender: "Feminina", lang: "FR" },
];

const STT_LANGUAGES = [
  { code: "pt", name: "Português" },
  { code: "en", name: "English" },
  { code: "es", name: "Español" },
  { code: "fr", name: "Français" },
];

const SUGGESTIONS: Record<string, string[]> = {
  chat: [
    "Como posso melhorar minhas campanhas de marketing?",
    "Quais são as melhores práticas para WhatsApp Marketing?",
    "Como aumentar o engajamento no Instagram?",
  ],
  marketing: [
    "Crie uma campanha viral para lançamento de produto no Instagram",
    "Monte um funil de vendas completo para WhatsApp",
    "Sugira 10 ideias de conteúdo para TikTok que viralizam",
  ],
  design: [
    "Crie um prompt para Midjourney de uma logo moderna tech",
    "Sugira uma paleta de cores para uma marca de luxo",
    "Descreva um layout perfeito para landing page de SaaS",
  ],
  image: [
    "Gere uma imagem de um logo futurista para empresa de tecnologia",
    "Crie uma imagem de um banner para Instagram com tema de verão",
    "Gere uma ilustração de mascote fofo para marca de alimentos",
  ],
  audio: [
    "Gere um efeito sonoro de notificação para app",
    "Crie uma música de fundo animada para vídeo de marketing",
    "Gere um jingle curto de 5 segundos para marca",
  ],
  code: [
    "Crie uma estratégia de automação para disparos em massa",
    "Sugira fluxo de chatbot para atendimento automático",
    "Monte um workflow de integração entre plataformas",
  ],
  content: [
    "Escreva um artigo SEO sobre marketing digital",
    "Crie 5 roteiros para Reels de 30 segundos",
    "Monte um calendário editorial mensal completo",
  ],
  strategy: [
    "Analise estratégia de crescimento para Instagram",
    "Crie plano de ação para alcançar 10k seguidores",
    "Monte proposta comercial para serviço de marketing",
  ],
};

export default function BadaroChatInline() {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [activeCategory, setActiveCategory] = useState("chat");
  const [isExpanded, setIsExpanded] = useState(false);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [chatSessions, setChatSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [aiVersion, setAiVersion] = useState<"pro" | "proplus">("pro");
  const [currentProvider, setCurrentProvider] = useState<string | null>(null);
  const [playingAudioIndex, setPlayingAudioIndex] = useState<number | null>(null);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState<number | null>(null);
  const [selectedVoice, setSelectedVoice] = useState(VOICES[0].id);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isGeneratingMedia, setIsGeneratingMedia] = useState(false);
  const [sttLanguage, setSttLanguage] = useState("pt");
  const [isSavingAudio, setIsSavingAudio] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Load chat sessions and user preferences on mount
  useEffect(() => {
    if (user) {
      loadChatSessions();
      loadUserPreferences();
    }
  }, [user]);

  // Auto-save messages when they change
  useEffect(() => {
    if (user && messages.length > 0 && currentSessionId) {
      saveCurrentSession();
    }
  }, [messages, currentSessionId]);

  // Load user preferences from database
  const loadUserPreferences = async () => {
    if (!user) return;
    try {
      const { data } = await supabase
        .from("user_preferences")
        .select("ai_version, selected_voice, stt_language")
        .eq("user_id", user.id)
        .maybeSingle();
      
      if (data) {
        if (data.ai_version) setAiVersion(data.ai_version as "pro" | "proplus");
        if (data.selected_voice) setSelectedVoice(data.selected_voice);
        if (data.stt_language) setSttLanguage(data.stt_language);
      }
    } catch (error) {
      // No preferences yet, use default
    }
  };

  // Save user preferences to database
  const saveUserPreferences = async (updates: { 
    ai_version?: string; 
    selected_voice?: string; 
    stt_language?: string 
  }) => {
    if (!user) return;
    try {
      const { error } = await supabase
        .from("user_preferences")
        .upsert({
          user_id: user.id,
          ...updates,
          updated_at: new Date().toISOString()
        }, { onConflict: "user_id" });
      
      if (error) throw error;
    } catch (error) {
      console.error("Error saving preferences:", error);
    }
  };

  // Handle AI version change with persistence
  const handleAiVersionChange = (version: "pro" | "proplus") => {
    setAiVersion(version);
    saveUserPreferences({ ai_version: version });
  };

  // Handle voice change with persistence
  const handleVoiceChange = (voiceId: string) => {
    setSelectedVoice(voiceId);
    saveUserPreferences({ selected_voice: voiceId });
  };

  // Handle STT language change with persistence
  const handleSttLanguageChange = (lang: string) => {
    setSttLanguage(lang);
    saveUserPreferences({ stt_language: lang });
  };

  const loadChatSessions = async () => {
    try {
      const { data, error } = await supabase
        .from("badaro_chat_history")
        .select("*")
        .eq("user_id", user?.id)
        .order("updated_at", { ascending: false })
        .limit(20);

      if (error) throw error;
      
      const sessions = (data || []).map((item: any) => ({
        id: item.id,
        title: item.title || "Nova conversa",
        messages: item.messages as Message[],
        updated_at: item.updated_at,
      }));
      
      setChatSessions(sessions);
    } catch (error) {
      console.error("Error loading chat sessions:", error);
    }
  };

  const saveCurrentSession = async () => {
    if (!user || messages.length === 0) return;

    try {
      const title = messages[0]?.content?.slice(0, 50) || "Nova conversa";
      
      if (currentSessionId) {
        await supabase
          .from("badaro_chat_history")
          .update({ 
            messages: messages as any,
            title,
            updated_at: new Date().toISOString()
          })
          .eq("id", currentSessionId);
      }
    } catch (error) {
      console.error("Error saving session:", error);
    }
  };

  const createNewSession = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from("badaro_chat_history")
        .insert({
          user_id: user.id,
          messages: [],
          title: "Nova conversa"
        })
        .select()
        .single();

      if (error) throw error;
      
      setCurrentSessionId(data.id);
      setMessages([]);
      setShowHistory(false);
      loadChatSessions();
    } catch (error) {
      console.error("Error creating session:", error);
    }
  };

  const loadSession = (session: ChatSession) => {
    setCurrentSessionId(session.id);
    setMessages(session.messages);
    setShowHistory(false);
  };

  const deleteSession = async (sessionId: string) => {
    try {
      await supabase
        .from("badaro_chat_history")
        .delete()
        .eq("id", sessionId);
      
      if (currentSessionId === sessionId) {
        setCurrentSessionId(null);
        setMessages([]);
      }
      
      loadChatSessions();
      toast({ title: "Conversa excluída" });
    } catch (error) {
      console.error("Error deleting session:", error);
    }
  };

  const generateImage = async (prompt: string) => {
    setIsGeneratingImage(true);
    try {
      const resp = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/badaro-chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({ 
          messages: [{ role: "user", content: prompt }],
          mode: "image"
        }),
      });

      if (!resp.ok) {
        throw new Error("Falha ao gerar imagem");
      }

      const data = await resp.json();
      return data.image;
    } catch (error) {
      console.error("Image generation error:", error);
      throw error;
    } finally {
      setIsGeneratingImage(false);
    }
  };

  const streamChat = useCallback(async (userMessages: Message[]) => {
    const resp = await fetch(CHAT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
      },
      body: JSON.stringify({ 
        messages: userMessages.map(m => ({ role: m.role, content: m.content })),
        mode: activeCategory === "strategy" ? "complex" : "chat"
      }),
    });

    if (!resp.ok || !resp.body) {
      const errorData = await resp.json().catch(() => ({}));
      throw new Error(errorData.error || "Falha ao conectar com BADARO");
    }

    // Get provider from response header
    const provider = resp.headers.get("X-AI-Provider");
    if (provider) {
      setCurrentProvider(provider);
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

    // Create new session if none exists
    if (!currentSessionId && user) {
      const { data } = await supabase
        .from("badaro_chat_history")
        .insert({
          user_id: user.id,
          messages: [],
          title: messageText.slice(0, 50)
        })
        .select()
        .single();
      
      if (data) {
        setCurrentSessionId(data.id);
      }
    }

    const userMsg: Message = { role: "user", content: messageText };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    try {
      if (activeCategory === "image") {
        const imageUrl = await generateImage(messageText);
        if (imageUrl) {
          setMessages((prev) => [...prev, { 
            role: "assistant", 
            content: `🎨 Imagem gerada com sucesso!\n\nPrompt: "${messageText}"`,
            image: imageUrl
          }]);
        } else {
          await streamChat([...messages, userMsg]);
        }
      } else if (activeCategory === "audio") {
        // Detect if music or SFX based on prompt
        const isMusic = messageText.toLowerCase().includes('música') || 
                       messageText.toLowerCase().includes('music') ||
                       messageText.toLowerCase().includes('jingle') ||
                       messageText.toLowerCase().includes('trilha');
        
        const audioBase64 = await generateAudioMedia(messageText, isMusic ? 'music' : 'sfx');
        if (audioBase64) {
          const audioDataUrl = `data:audio/mpeg;base64,${audioBase64}`;
          setMessages((prev) => [...prev, { 
            role: "assistant", 
            content: `🎵 ${isMusic ? 'Música' : 'Efeito sonoro'} gerado com sucesso!\n\nPrompt: "${messageText}"`,
            image: audioDataUrl // Reusing image field for audio
          }]);
        } else {
          await streamChat([...messages, userMsg]);
        }
      } else {
        await streamChat([...messages, userMsg]);
      }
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

  const downloadImage = (imageUrl: string) => {
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = `badaro-image-${Date.now()}.png`;
    link.click();
    toast({ title: "Download iniciado", description: "Imagem sendo baixada..." });
  };

  const playAudio = async (text: string, index: number) => {
    // Stop current audio if playing
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
      if (playingAudioIndex === index) {
        setPlayingAudioIndex(null);
        return;
      }
    }

    setIsGeneratingAudio(index);
    
    try {
      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/elevenlabs-tts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({ 
          text: text.substring(0, 3000),
          voiceId: selectedVoice
        }),
      });

      if (!response.ok) {
        throw new Error('Falha ao gerar áudio');
      }

      const data = await response.json();
      
      if (data.audioContent) {
        const audioBlob = new Blob(
          [Uint8Array.from(atob(data.audioContent), c => c.charCodeAt(0))],
          { type: 'audio/mpeg' }
        );
        const audioUrl = URL.createObjectURL(audioBlob);
        const audio = new Audio(audioUrl);
        
        audio.onended = () => {
          setPlayingAudioIndex(null);
          audioRef.current = null;
        };
        
        audio.onerror = () => {
          setPlayingAudioIndex(null);
          audioRef.current = null;
          toast({ title: "Erro", description: "Falha ao reproduzir áudio", variant: "destructive" });
        };

        audioRef.current = audio;
        setPlayingAudioIndex(index);
        await audio.play();
      }
    } catch (error) {
      console.error('Audio generation error:', error);
      toast({ 
        title: "Erro", 
        description: error instanceof Error ? error.message : "Falha ao gerar áudio", 
        variant: "destructive" 
      });
    } finally {
      setIsGeneratingAudio(null);
    }
  };

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
      setPlayingAudioIndex(null);
    }
  };

  // Voice Recording (STT)
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach(track => track.stop());
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        await transcribeAudio(audioBlob);
      };

      mediaRecorder.start();
      setIsRecording(true);
      toast({ title: "Gravando...", description: "Fale sua mensagem" });
    } catch (error) {
      console.error('Recording error:', error);
      toast({ title: "Erro", description: "Não foi possível acessar o microfone", variant: "destructive" });
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const transcribeAudio = async (audioBlob: Blob) => {
    setIsTranscribing(true);
    try {
      const reader = new FileReader();
      reader.readAsDataURL(audioBlob);
      
      reader.onloadend = async () => {
        const base64Audio = reader.result as string;
        
        const formData = new FormData();
        formData.append('audioBase64', base64Audio);
        formData.append('language', sttLanguage);

        const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/elevenlabs-stt`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: formData,
        });

        if (!response.ok) {
          throw new Error('Falha na transcrição');
        }

        const data = await response.json();
        if (data.text) {
          setInput(data.text);
          toast({ title: "Transcrição concluída", description: data.text.substring(0, 50) + "..." });
        }
        setIsTranscribing(false);
      };
    } catch (error) {
      console.error('Transcription error:', error);
      toast({ title: "Erro", description: "Falha ao transcrever áudio", variant: "destructive" });
      setIsTranscribing(false);
    }
  };

  // Save audio to library
  const saveAudioToLibrary = async (audioContent: string, prompt: string, audioType: 'sfx' | 'music', index: number) => {
    if (!user) return;
    setIsSavingAudio(index);
    
    try {
      const name = prompt.substring(0, 50) || `Audio ${Date.now()}`;
      const base64Content = audioContent.replace('data:audio/mpeg;base64,', '');
      
      const { error } = await supabase
        .from("audio_library")
        .insert({
          user_id: user.id,
          name,
          audio_type: audioType,
          audio_content: base64Content,
          prompt,
          duration_seconds: audioType === 'music' ? 30 : 5,
        });

      if (error) throw error;
      toast({ title: "Salvo na biblioteca!", description: "Áudio disponível para reutilização" });
    } catch (error) {
      console.error('Save audio error:', error);
      toast({ title: "Erro", description: "Falha ao salvar áudio", variant: "destructive" });
    } finally {
      setIsSavingAudio(null);
    }
  };

  // Generate Audio/Music
  const generateAudioMedia = async (prompt: string, type: 'sfx' | 'music') => {
    setIsGeneratingMedia(true);
    try {
      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/elevenlabs-audio`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({ 
          prompt,
          duration: type === 'music' ? 30 : 5,
          type
        }),
      });

      if (!response.ok) {
        throw new Error(`Falha ao gerar ${type === 'music' ? 'música' : 'efeito sonoro'}`);
      }

      const data = await response.json();
      return data.audioContent;
    } catch (error) {
      console.error('Audio generation error:', error);
      throw error;
    } finally {
      setIsGeneratingMedia(false);
    }
  };

  const clearChat = () => {
    setMessages([]);
    setCurrentSessionId(null);
    toast({ title: "Chat limpo", description: "Histórico de conversa apagado" });
  };

  // If using PRO+, render the iframe component (AFTER all hooks and function definitions)
  if (aiVersion === "proplus") {
    return <BadaroChatProPlus onBack={() => handleAiVersionChange("pro")} />;
  }

  return (
    <div className={`glass rounded-2xl flex flex-col overflow-hidden border border-primary/20 transition-all duration-300 ${
      isExpanded ? 'h-[700px]' : 'h-[500px]'
    }`}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-border bg-gradient-to-r from-whatsapp/10 via-telegram/10 to-facebook/10">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl overflow-hidden relative">
            <img src={badaroBear} alt="BADARO" className="w-full h-full object-cover" />
            <Sparkles className="w-4 h-4 text-yellow-400 absolute -top-1 -right-1 animate-pulse" />
          </div>
          <div>
            <h3 className="font-display font-bold text-lg text-foreground flex items-center gap-2">
              BADARO IA
              <span className="text-xs px-2 py-0.5 bg-gradient-to-r from-whatsapp to-telegram rounded-full text-white font-bold">
                PRO
              </span>
              {currentProvider && (
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                  currentProvider === 'openai' ? 'bg-green-500/20 text-green-500' :
                  currentProvider === 'anthropic' ? 'bg-orange-500/20 text-orange-500' :
                  currentProvider === 'gemini' ? 'bg-blue-500/20 text-blue-500' :
                  currentProvider === 'perplexity' ? 'bg-cyan-500/20 text-cyan-500' :
                  'bg-primary/20 text-primary'
                }`}>
                  {currentProvider === 'openai' ? '🧠 GPT' :
                   currentProvider === 'anthropic' ? '🔮 Claude' :
                   currentProvider === 'gemini' ? '💎 Gemini' :
                   currentProvider === 'perplexity' ? '🔍 Perplexity' :
                   '✨ Lovable'}
                </span>
              )}
            </h3>
            <p className="text-xs text-muted-foreground font-semibold">
              Seu assistente de marketing com IA
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {/* PRO+ Switch Button */}
          <Button 
            variant="outline" 
            size="default" 
            onClick={() => handleAiVersionChange("proplus")}
            className="text-sm font-bold bg-gradient-to-r from-purple-500/10 via-pink-500/10 to-orange-500/10 border-purple-500/30 hover:border-purple-500/50 hover:bg-purple-500/20 gap-2 pl-1.5 pr-3"
            title="Usar BADARO IA PRO+"
          >
            <img src={badaroBear} alt="" className="w-7 h-7 rounded-lg border border-purple-500/30" />
            <span className="flex items-center gap-1">
              BADARO IA
              <span className="text-xs px-1.5 py-0.5 bg-gradient-to-r from-purple-500 via-pink-500 to-orange-500 rounded-full text-white">
                PRO+
              </span>
            </span>
          </Button>
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => setShowHistory(!showHistory)} 
            title="Histórico"
            className={showHistory ? "bg-muted" : ""}
          >
            <History className="w-4 h-4 text-muted-foreground" />
          </Button>
          <Button variant="ghost" size="icon" onClick={createNewSession} title="Nova conversa">
            <Plus className="w-4 h-4 text-muted-foreground" />
          </Button>
          {messages.length > 0 && (
            <Button variant="ghost" size="icon" onClick={clearChat} title="Limpar chat">
              <Trash2 className="w-4 h-4 text-muted-foreground" />
            </Button>
          )}
          <Button variant="ghost" size="icon" onClick={() => setIsExpanded(!isExpanded)} title={isExpanded ? "Minimizar" : "Expandir"}>
            {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </Button>
        </div>
      </div>

      {/* History Panel */}
      {showHistory && (
        <div className="border-b border-border bg-muted/30 p-3 max-h-[200px] overflow-y-auto">
          <p className="text-xs text-muted-foreground mb-2 font-semibold">Conversas Anteriores</p>
          {chatSessions.length === 0 ? (
            <p className="text-xs text-muted-foreground">Nenhuma conversa salva</p>
          ) : (
            <div className="space-y-1">
              {chatSessions.map((session) => (
                <div 
                  key={session.id}
                  className={`flex items-center justify-between p-2 rounded-lg cursor-pointer hover:bg-muted transition-colors ${
                    currentSessionId === session.id ? "bg-muted" : ""
                  }`}
                  onClick={() => loadSession(session)}
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{session.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(session.updated_at).toLocaleDateString("pt-BR")}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 shrink-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteSession(session.id);
                    }}
                  >
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Category Tabs */}
      <div className="p-2 border-b border-border bg-muted/30">
        <Tabs value={activeCategory} onValueChange={setActiveCategory}>
          <TabsList className="w-full h-auto flex flex-wrap gap-1 bg-transparent justify-start">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              return (
                <TabsTrigger
                  key={cat.id}
                  value={cat.id}
                  className="text-xs py-1.5 px-3 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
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
              <div className="w-20 h-20 mx-auto mb-3 rounded-2xl overflow-hidden relative">
                <img src={badaroBear} alt="BADARO" className="w-full h-full object-cover" />
                <div className="absolute inset-0 rounded-2xl bg-gradient-to-r from-whatsapp via-telegram to-facebook opacity-20 animate-pulse" />
              </div>
              <h4 className="font-display font-bold text-lg text-foreground mb-1">
                Olá! Sou o BADARO
              </h4>
              <p className="text-sm text-muted-foreground font-medium">
                {activeCategory === "image" 
                  ? "Descreva a imagem que você quer criar!" 
                  : activeCategory === "audio"
                  ? "Descreva o efeito sonoro ou música para gerar!"
                  : "Escolha uma sugestão ou digite sua pergunta"}
              </p>
            </div>
            
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground uppercase font-semibold flex items-center gap-2">
                <Lightbulb className="w-3 h-3" />
                Sugestões:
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
                <div className="flex items-start gap-2 max-w-[90%]">
                  {msg.role === "assistant" && (
                    <img src={badaroBear} alt="BADARO" className="w-8 h-8 rounded-lg shrink-0" />
                  )}
                  <div
                    className={`p-3 rounded-2xl ${
                      msg.role === "user"
                        ? "bg-gradient-to-r from-primary to-primary/80 text-primary-foreground rounded-br-md"
                        : "bg-muted text-foreground rounded-bl-md border border-border"
                    }`}
                  >
                    <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                    
                    {msg.image && !msg.image.startsWith('data:audio') && (
                      <div className="mt-3 space-y-2">
                        <img 
                          src={msg.image} 
                          alt="Imagem gerada" 
                          className="rounded-lg max-w-full h-auto border border-border"
                        />
                        <div className="flex gap-2">
                          <Button 
                            size="sm" 
                            variant="outline" 
                            onClick={() => downloadImage(msg.image!)}
                            className="text-xs"
                          >
                            <Download className="w-3 h-3 mr-1" />
                            Baixar
                          </Button>
                          <Button 
                            size="sm" 
                            variant="outline" 
                            onClick={() => handleSend(msg.content.split('"')[1] || "")}
                            className="text-xs"
                          >
                            <RefreshCw className="w-3 h-3 mr-1" />
                            Regenerar
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Audio Player with Waveform Visualizer */}
                    {msg.image && msg.image.startsWith('data:audio') && (
                      <div className="mt-3 space-y-2">
                        <AudioWaveformPlayer
                          audioSrc={msg.image}
                          title={msg.content.split('"')[1] || "Áudio gerado"}
                          onDownload={() => {
                            const link = document.createElement('a');
                            link.href = msg.image!;
                            link.download = `badaro-audio-${Date.now()}.mp3`;
                            link.click();
                          }}
                        />
                        <div className="flex gap-2 flex-wrap mt-2">
                          <Button 
                            size="sm" 
                            variant="outline" 
                            onClick={() => handleSend(msg.content.split('"')[1] || "")}
                            className="text-xs"
                          >
                            <RefreshCw className="w-3 h-3 mr-1" />
                            Regenerar
                          </Button>
                          <Button 
                            size="sm" 
                            variant="outline" 
                            onClick={() => {
                              const prompt = msg.content.split('"')[1] || "";
                              const isMusic = msg.content.includes('Música');
                              saveAudioToLibrary(msg.image!, prompt, isMusic ? 'music' : 'sfx', i);
                            }}
                            disabled={isSavingAudio === i}
                            className="text-xs"
                          >
                            {isSavingAudio === i ? (
                              <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                            ) : (
                              <Save className="w-3 h-3 mr-1" />
                            )}
                            Salvar na Biblioteca
                          </Button>
                        </div>
                      </div>
                    )}
                    
                    {msg.role === "assistant" && msg.content && !msg.image && (
                      <div className="mt-2 flex items-center gap-3">
                        <button
                          onClick={() => copyMessage(msg.content, i)}
                          className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
                        >
                          {copiedIndex === i ? (
                            <>
                              <Check className="w-3 h-3 text-green-500" /> Copiado!
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" /> Copiar
                            </>
                          )}
                        </button>
                        
                        {/* Audio TTS Button */}
                        <button
                          onClick={() => playingAudioIndex === i ? stopAudio() : playAudio(msg.content, i)}
                          disabled={isGeneratingAudio === i}
                          className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors disabled:opacity-50"
                          title={playingAudioIndex === i ? "Parar áudio" : "Ouvir resposta"}
                        >
                          {isGeneratingAudio === i ? (
                            <>
                              <Loader2 className="w-3 h-3 animate-spin" /> Gerando...
                            </>
                          ) : playingAudioIndex === i ? (
                            <>
                              <Square className="w-3 h-3 text-red-500" /> Parar
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-3 h-3" /> Ouvir
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
            {(isLoading || isGeneratingImage) && messages[messages.length - 1]?.role === "user" && (
              <div className="flex justify-start">
                <div className="flex items-start gap-2">
                  <img src={badaroBear} alt="BADARO" className="w-8 h-8 rounded-lg" />
                  <div className="bg-muted p-3 rounded-2xl rounded-bl-md flex items-center gap-2">
                    <Loader2 className="w-5 h-5 animate-spin text-primary" />
                    <span className="text-xs text-muted-foreground">
                      {isGeneratingImage ? "Gerando imagem..." : "Pensando..."}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </ScrollArea>

      {/* Input */}
      <div className="p-4 border-t border-border bg-muted/20">
        {/* Voice Selector and STT Language */}
        <div className="flex items-center gap-4 mb-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Voz TTS:</span>
            <Select value={selectedVoice} onValueChange={handleVoiceChange}>
              <SelectTrigger className="w-[150px] h-7 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {VOICES.map((voice) => (
                  <SelectItem key={voice.id} value={voice.id} className="text-xs">
                    {voice.name} ({voice.gender})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Idioma STT:</span>
            <Select value={sttLanguage} onValueChange={handleSttLanguageChange}>
              <SelectTrigger className="w-[120px] h-7 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STT_LANGUAGES.map((lang) => (
                  <SelectItem key={lang.code} value={lang.code} className="text-xs">
                    {lang.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <AudioLibrary />
        </div>

        <div className="flex gap-2">
          {/* Voice Input Button */}
          <Button
            variant={isRecording ? "destructive" : "outline"}
            size="icon"
            onClick={isRecording ? stopRecording : startRecording}
            disabled={isTranscribing}
            className="h-[44px] w-[44px] shrink-0"
            title={isRecording ? "Parar gravação" : "Gravar mensagem por voz"}
          >
            {isTranscribing ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : isRecording ? (
              <MicOff className="w-5 h-5" />
            ) : (
              <Mic className="w-5 h-5" />
            )}
          </Button>

          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              activeCategory === "image" 
                ? "Descreva a imagem que quer criar..." 
                : activeCategory === "audio"
                ? "Descreva o áudio/música para gerar..."
                : "Digite sua mensagem..."
            }
            disabled={isLoading || isGeneratingImage || isGeneratingMedia}
            className="flex-1 bg-background min-h-[44px] max-h-[120px] resize-none"
            rows={1}
          />
          <Button 
            onClick={() => handleSend()} 
            disabled={isLoading || isGeneratingImage || isGeneratingMedia || !input.trim()} 
            size="icon"
            className="bg-gradient-to-r from-primary to-secondary hover:opacity-90 h-[44px] w-[44px]"
          >
            {isLoading || isGeneratingImage || isGeneratingMedia ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : activeCategory === "image" ? (
              <Image className="w-5 h-5" />
            ) : activeCategory === "audio" ? (
              <Music className="w-5 h-5" />
            ) : (
              <Send className="w-5 h-5" />
            )}
          </Button>
        </div>
        <p className="text-[10px] text-muted-foreground text-center mt-2">
          Powered by Lovable AI + ElevenLabs • {activeCategory === "image" ? "Gemini Image" : activeCategory === "audio" ? "ElevenLabs Audio" : "Gemini Flash"}
        </p>
      </div>
    </div>
  );
}
