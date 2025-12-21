import { useState, useRef, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { 
  Upload, 
  Play, 
  Pause, 
  Square, 
  FileText, 
  Send, 
  CheckCircle2, 
  XCircle, 
  Clock,
  AlertCircle,
  Loader2,
  Download,
  Trash2,
  Users,
  Settings2,
  Minimize2,
  Maximize2,
  Image,
  Video,
  File,
  X,
} from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

interface BulkSendLog {
  phone: string;
  status: "pending" | "sending" | "success" | "failed";
  error?: string;
  time?: string;
}

interface WhatsAppBulkSenderProps {
  onComplete?: () => void;
}

interface MediaFile {
  file: File;
  preview: string;
  type: "image" | "video" | "document";
  uploadedUrl?: string;
}

export function WhatsAppBulkSender({ onComplete }: WhatsAppBulkSenderProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);
  
  // Numbers state
  const [numbers, setNumbers] = useState<string[]>([]);
  const [rawInput, setRawInput] = useState("");
  
  // Message state
  const [message, setMessage] = useState("");
  
  // Media state
  const [mediaFiles, setMediaFiles] = useState<MediaFile[]>([]);
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);
  
  // Sending state
  const [isSending, setIsSending] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [sendLog, setSendLog] = useState<BulkSendLog[]>([]);
  
  // Settings
  const [delaySeconds, setDelaySeconds] = useState(5);
  const [showSettings, setShowSettings] = useState(false);
  const [minimizedMode, setMinimizedMode] = useState(true);
  const [lastConfirmation, setLastConfirmation] = useState<{
    phone: string;
    status: string;
    message: string;
  } | null>(null);

  // Control refs for pause/stop
  const pauseRef = useRef(false);
  const stopRef = useRef(false);
  const whatsappTabRef = useRef<Window | null>(null);
  const pendingResolveRef = useRef<((value: { success: boolean; isInvalid?: boolean }) => void) | null>(null);
  const currentPhoneRef = useRef<string>("");

  // Listen for confirmation messages from extension
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'BADARO_SEND_CONFIRMATION') {
        const { phone, status, message } = event.data;
        console.log('[BulkSender] Recebeu confirmação:', event.data);
        
        setLastConfirmation({ phone, status, message });
        
        // Resolve pending promise if phone matches
        if (pendingResolveRef.current && currentPhoneRef.current === phone) {
          const isSuccess = status === 'success';
          const isInvalid = status === 'invalid_number';
          pendingResolveRef.current({ success: isSuccess, isInvalid });
          pendingResolveRef.current = null;
        }
      }
    };

    window.addEventListener('message', handleMessage);
    
    // Also listen via BroadcastChannel
    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel('badaro_whatsapp_channel');
      channel.onmessage = (event) => {
        if (event.data?.type === 'BADARO_SEND_CONFIRMATION') {
          handleMessage({ data: event.data } as MessageEvent);
        }
      };
    } catch (e) {
      console.log('[BulkSender] BroadcastChannel não suportado');
    }

    return () => {
      window.removeEventListener('message', handleMessage);
      channel?.close();
    };
  }, []);
  // Parse numbers from input
  const parseNumbers = (input: string): string[] => {
    const lines = input.split(/[\n,;]/)
      .map(line => line.trim())
      .filter(line => line.length > 0);
    
    // Clean each number - remove non-digits except +
    return lines.map(num => {
      const cleaned = num.replace(/[^\d+]/g, "");
      // Ensure it starts with country code
      if (cleaned.startsWith("+")) return cleaned.slice(1);
      return cleaned;
    }).filter(num => num.length >= 10);
  };

  // Handle file upload for numbers
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      const parsed = parseNumbers(content);
      setNumbers(parsed);
      setRawInput(parsed.join("\n"));
      toast({
        title: "Números importados",
        description: `${parsed.length} números carregados do arquivo`,
      });
    };
    reader.readAsText(file);
    
    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // Handle media file upload - only 1 file allowed
  const handleMediaUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    // Only take the first file
    const file = files[0];
    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");
    const type = isImage ? "image" : isVideo ? "video" : "document";

    const preview = isImage || isVideo 
      ? URL.createObjectURL(file) 
      : "";

    // Clear previous media
    mediaFiles.forEach(m => {
      if (m.preview) URL.revokeObjectURL(m.preview);
    });

    setMediaFiles([{ file, preview, type }]);

    // Reset input
    if (mediaInputRef.current) {
      mediaInputRef.current.value = "";
    }

    toast({
      title: "Mídia adicionada",
      description: `${file.name} será anexada nas mensagens`,
    });
  };

  // Upload media to Supabase storage
  const uploadMediaToStorage = async (): Promise<string[]> => {
    if (!user?.id || mediaFiles.length === 0) return [];

    setIsUploadingMedia(true);
    const urls: string[] = [];

    try {
      for (const media of mediaFiles) {
        if (media.uploadedUrl) {
          urls.push(media.uploadedUrl);
          continue;
        }

        const fileExt = media.file.name.split(".").pop();
        const fileName = `${user.id}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from("whatsapp-media")
          .upload(fileName, media.file);

        if (uploadError) {
          console.error("Upload error:", uploadError);
          throw uploadError;
        }

        const { data: urlData } = supabase.storage
          .from("whatsapp-media")
          .getPublicUrl(fileName);

        urls.push(urlData.publicUrl);
        
        // Update media with uploaded URL
        setMediaFiles(prev => prev.map(m => 
          m === media ? { ...m, uploadedUrl: urlData.publicUrl } : m
        ));
      }

      return urls;
    } finally {
      setIsUploadingMedia(false);
    }
  };

  // Remove media
  const removeMedia = (index: number) => {
    setMediaFiles(prev => {
      const updated = [...prev];
      if (updated[index].preview) {
        URL.revokeObjectURL(updated[index].preview);
      }
      updated.splice(index, 1);
      return updated;
    });
  };

  // Get media icon
  const getMediaIcon = (type: string) => {
    switch (type) {
      case "image": return <Image className="w-4 h-4" />;
      case "video": return <Video className="w-4 h-4" />;
      default: return <File className="w-4 h-4" />;
    }
  };

  // Handle manual input
  const handleInputChange = (value: string) => {
    setRawInput(value);
    const parsed = parseNumbers(value);
    setNumbers(parsed);
  };

  // Initialize send log
  const initializeSendLog = () => {
    const log: BulkSendLog[] = numbers.map(phone => ({
      phone,
      status: "pending",
    }));
    setSendLog(log);
    setCurrentIndex(0);
  };

  // Send single message via WhatsApp Web - reuses same tab
  const sendSingleMessage = async (
    phone: string, 
    msg: string, 
    mediaUrl?: string, 
    mediaType?: string
  ): Promise<{ success: boolean; isInvalid?: boolean }> => {
    return new Promise((resolve) => {
      let waUrl = `https://web.whatsapp.com/send?phone=${phone}&autosend=true`;
      
      // Add message if provided
      if (msg) {
        waUrl += `&text=${encodeURIComponent(msg)}`;
      }
      
      // Add media URL if provided
      if (mediaUrl) {
        waUrl += `&mediaUrl=${encodeURIComponent(mediaUrl)}&mediaType=${encodeURIComponent(mediaType || '')}`;
      }
      
      // Store current phone for matching confirmations
      currentPhoneRef.current = phone;
      
      // Window size based on minimized mode
      const windowFeatures = minimizedMode 
        ? "width=400,height=300,left=9999,top=9999" 
        : "width=1200,height=800";
      
      // Reuse existing tab or open new one
      if (whatsappTabRef.current && !whatsappTabRef.current.closed) {
        // Navigate existing tab to new URL
        whatsappTabRef.current.location.href = waUrl;
        if (!minimizedMode) {
          whatsappTabRef.current.focus();
        }
      } else {
        // Open new tab and save reference
        whatsappTabRef.current = window.open(waUrl, "whatsapp_bulk_sender", windowFeatures);
      }
      
      // Focus back on main window in minimized mode
      if (minimizedMode) {
        setTimeout(() => window.focus(), 100);
      }
      
      // Set up timeout fallback - longer for media
      const timeoutMs = mediaUrl ? 30000 : 15000;
      const timeoutId = setTimeout(() => {
        if (pendingResolveRef.current) {
          console.log('[BulkSender] Timeout - assumindo sucesso');
          pendingResolveRef.current = null;
          resolve({ success: true });
        }
      }, timeoutMs);
      
      // Store resolve function for confirmation callback
      pendingResolveRef.current = (result) => {
        clearTimeout(timeoutId);
        resolve(result);
      };
    });
  };

  // Start bulk sending
  const handleStart = async () => {
    if (numbers.length === 0) {
      toast({ title: "Adicione números primeiro", variant: "destructive" });
      return;
    }
    if (!message.trim() && mediaFiles.length === 0) {
      toast({ title: "Digite uma mensagem ou adicione mídia", variant: "destructive" });
      return;
    }
    if (mediaFiles.length > 0 && !user?.id) {
      toast({
        title: "Faça login para enviar mídia",
        description: "A mídia precisa ser enviada para o servidor antes do envio.",
        variant: "destructive",
      });
      return;
    }

    setIsSending(true);
    setIsPaused(false);
    pauseRef.current = false;
    stopRef.current = false;
    
    if (sendLog.length === 0 || currentIndex === 0) {
      initializeSendLog();
    }

    // Upload media first if there are any
    let uploadedMedia: { url: string; type: string }[] = [];
    if (mediaFiles.length > 0) {
      toast({ title: "Enviando mídias para o servidor..." });
      try {
        const urls = await uploadMediaToStorage();
        uploadedMedia = mediaFiles.map((m, idx) => ({
          url: urls[idx] || '',
          type: m.file.type
        })).filter(m => m.url);
      } catch (error) {
        toast({ 
          title: "Erro ao enviar mídias", 
          description: "Verifique sua conexão e tente novamente",
          variant: "destructive" 
        });
        setIsSending(false);
        return;
      }
    }

    toast({
      title: "Envio iniciado",
      description: `Enviando para ${numbers.length} números`,
    });

    // Start sending loop
    for (let i = currentIndex; i < numbers.length; i++) {
      // Check for stop
      if (stopRef.current) {
        toast({ title: "Envio cancelado" });
        break;
      }

      // Check for pause
      while (pauseRef.current) {
        await new Promise(resolve => setTimeout(resolve, 500));
        if (stopRef.current) break;
      }

      if (stopRef.current) break;

      setCurrentIndex(i);
      
      // Update status to sending
      setSendLog(prev => prev.map((log, idx) => 
        idx === i ? { ...log, status: "sending" } : log
      ));

      try {
        // Get first media if any (WhatsApp only allows 1 media per message)
        const firstMedia = uploadedMedia.length > 0 ? uploadedMedia[0] : undefined;
        
        const result = await sendSingleMessage(
          numbers[i], 
          message.trim(),
          firstMedia?.url,
          firstMedia?.type
        );
        
        setSendLog(prev => prev.map((log, idx) => 
          idx === i ? { 
            ...log, 
            status: result.success ? "success" : "failed",
            time: new Date().toLocaleTimeString(),
            error: result.success ? undefined : (result.isInvalid ? "Número inválido" : "Falha no envio"),
          } : log
        ));
      } catch (error) {
        setSendLog(prev => prev.map((log, idx) => 
          idx === i ? { 
            ...log, 
            status: "failed",
            time: new Date().toLocaleTimeString(),
            error: error instanceof Error ? error.message : "Erro desconhecido",
          } : log
        ));
      }

      // Wait before next message - longer for media
      if (i < numbers.length - 1 && !stopRef.current) {
        const delay = uploadedMedia.length > 0 ? Math.max(delaySeconds, 8) : delaySeconds;
        await new Promise(resolve => setTimeout(resolve, delay * 1000));
      }
    }

    setIsSending(false);
    setIsPaused(false);
    
    // Close WhatsApp tab automatically
    if (whatsappTabRef.current && !whatsappTabRef.current.closed) {
      whatsappTabRef.current.close();
      whatsappTabRef.current = null;
    }
    
    if (!stopRef.current) {
      const successCount = sendLog.filter(l => l.status === "success").length + 1;
      toast({
        title: "Envio concluído!",
        description: `${successCount}/${numbers.length} mensagens enviadas`,
      });
      onComplete?.();
    }
  };

  // Pause sending
  const handlePause = () => {
    pauseRef.current = true;
    setIsPaused(true);
    toast({ title: "Envio pausado" });
  };

  // Resume sending
  const handleResume = () => {
    pauseRef.current = false;
    setIsPaused(false);
    toast({ title: "Envio retomado" });
  };

  // Stop sending
  const handleStop = () => {
    stopRef.current = true;
    pauseRef.current = false;
    setIsSending(false);
    setIsPaused(false);
    toast({ title: "Envio cancelado" });
  };

  // Clear all
  const handleClear = () => {
    setNumbers([]);
    setRawInput("");
    setMessage("");
    setSendLog([]);
    setCurrentIndex(0);
    // Clear media previews
    mediaFiles.forEach(m => {
      if (m.preview) URL.revokeObjectURL(m.preview);
    });
    setMediaFiles([]);
  };

  // Export results
  const handleExportResults = () => {
    const successNumbers = sendLog.filter(l => l.status === "success").map(l => l.phone);
    const failedNumbers = sendLog.filter(l => l.status === "failed").map(l => `${l.phone} - ${l.error || "Falha"}`);
    
    const content = [
      "=== ENVIADOS COM SUCESSO ===",
      ...successNumbers,
      "",
      "=== FALHAS ===",
      ...failedNumbers,
    ].join("\n");

    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `whatsapp-envio-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Stats
  const successCount = sendLog.filter(l => l.status === "success").length;
  const failedCount = sendLog.filter(l => l.status === "failed").length;
  const pendingCount = sendLog.filter(l => l.status === "pending").length;
  const progress = numbers.length > 0 ? ((currentIndex + (isSending ? 0 : 1)) / numbers.length) * 100 : 0;

  return (
    <div className="space-y-6">
      {/* Import Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="w-5 h-5" /> Importar Números
          </CardTitle>
          <CardDescription>
            Importe números de um arquivo TXT ou cole diretamente
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={isSending}
              className="flex-1"
            >
              <FileText className="w-4 h-4 mr-2" />
              Importar TXT
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.csv"
              onChange={handleFileUpload}
              className="hidden"
            />
            <Button
              variant="outline"
              onClick={handleClear}
              disabled={isSending}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>

          <div>
            <label className="text-sm font-medium flex items-center gap-2">
              Números (um por linha)
              {numbers.length > 0 && (
                <Badge variant="secondary">
                  <Users className="w-3 h-3 mr-1" />
                  {numbers.length} números
                </Badge>
              )}
            </label>
            <Textarea
              placeholder="+5511999999999&#10;+5521988888888&#10;+5531977777777"
              value={rawInput}
              onChange={(e) => handleInputChange(e.target.value)}
              className="mt-1 min-h-[120px] font-mono text-sm"
              disabled={isSending}
            />
          </div>
        </CardContent>
      </Card>

      {/* Message & Media Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Send className="w-5 h-5" /> Mensagem e Mídia
          </CardTitle>
          <CardDescription>
            Adicione texto e uma imagem ou vídeo (será anexada diretamente no WhatsApp)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            placeholder="Digite sua mensagem aqui...&#10;&#10;Dica: Use {nome} para personalizar (se houver no arquivo)"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="min-h-[120px]"
            disabled={isSending}
          />

          {/* Media Upload Section */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => mediaInputRef.current?.click()}
                disabled={isSending || isUploadingMedia || mediaFiles.length >= 1}
              >
                {isUploadingMedia ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Image className="w-4 h-4 mr-2" />
                )}
                {mediaFiles.length >= 1 ? "Mídia adicionada" : "Adicionar Mídia"}
              </Button>
              <input
                ref={mediaInputRef}
                type="file"
                accept="image/*,video/*"
                onChange={handleMediaUpload}
                className="hidden"
              />
              {mediaFiles.length > 0 && (
                <Badge variant="secondary" className="flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  1 arquivo (máx.)
                </Badge>
              )}
            </div>

            {/* Media Preview */}
            {mediaFiles.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {mediaFiles.map((media, idx) => (
                  <div 
                    key={idx}
                    className="relative group rounded-lg border bg-muted/30 overflow-hidden"
                  >
                    {media.type === "image" && (
                      <img 
                        src={media.preview} 
                        alt="Preview"
                        className="w-full h-20 object-cover"
                      />
                    )}
                    {media.type === "video" && (
                      <video 
                        src={media.preview}
                        className="w-full h-20 object-cover"
                      />
                    )}
                    {media.type === "document" && (
                      <div className="w-full h-20 flex items-center justify-center">
                        <File className="w-8 h-8 text-muted-foreground" />
                      </div>
                    )}
                    <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-xs p-1 truncate flex items-center gap-1">
                      {getMediaIcon(media.type)}
                      <span className="truncate">{media.file.name}</span>
                    </div>
                    <Button
                      variant="destructive"
                      size="icon"
                      className="absolute top-1 right-1 w-6 h-6 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => removeMedia(idx)}
                      disabled={isSending}
                    >
                      <X className="w-3 h-3" />
                    </Button>
                    {media.uploadedUrl && (
                      <div className="absolute top-1 left-1">
                        <CheckCircle2 className="w-4 h-4 text-green-500" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Settings */}
          <Collapsible open={showSettings} onOpenChange={setShowSettings}>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="w-full justify-between">
                <span className="flex items-center gap-2">
                  <Settings2 className="w-4 h-4" />
                  Configurações
                </span>
                <Badge variant="outline">{delaySeconds}s entre envios</Badge>
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="pt-4 space-y-4">
              {/* Minimized Mode Toggle */}
              <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                <div className="flex items-center gap-3">
                  {minimizedMode ? (
                    <Minimize2 className="w-5 h-5 text-primary" />
                  ) : (
                    <Maximize2 className="w-5 h-5 text-muted-foreground" />
                  )}
                  <div>
                    <p className="text-sm font-medium">Modo Minimizado</p>
                    <p className="text-xs text-muted-foreground">
                      Janela do WhatsApp fica em segundo plano
                    </p>
                  </div>
                </div>
                <Button
                  variant={minimizedMode ? "default" : "outline"}
                  size="sm"
                  onClick={() => setMinimizedMode(!minimizedMode)}
                  disabled={isSending}
                >
                  {minimizedMode ? "Ativado" : "Desativado"}
                </Button>
              </div>

              <div>
                <label className="text-sm font-medium flex items-center justify-between">
                  <span>Intervalo entre mensagens</span>
                  <span className="text-muted-foreground">{delaySeconds} segundos</span>
                </label>
                <Slider
                  value={[delaySeconds]}
                  onValueChange={([value]) => setDelaySeconds(value)}
                  min={3}
                  max={30}
                  step={1}
                  className="mt-2"
                  disabled={isSending}
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Intervalos maiores reduzem risco de bloqueio
                </p>
              </div>
            </CollapsibleContent>
          </Collapsible>
        </CardContent>
      </Card>

      {/* Control Section */}
      <Card>
        <CardContent className="pt-6">
          {/* Progress */}
          {sendLog.length > 0 && (
            <div className="mb-4 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>Progresso</span>
                <span className="text-muted-foreground">
                  {currentIndex + (isSending ? 1 : 0)}/{numbers.length}
                </span>
              </div>
              <Progress value={progress} className="h-2" />
              <div className="flex gap-2 text-xs">
                <Badge variant="outline" className="bg-green-500/10 text-green-500">
                  <CheckCircle2 className="w-3 h-3 mr-1" />
                  {successCount}
                </Badge>
                <Badge variant="outline" className="bg-red-500/10 text-red-500">
                  <XCircle className="w-3 h-3 mr-1" />
                  {failedCount}
                </Badge>
                <Badge variant="outline">
                  <Clock className="w-3 h-3 mr-1" />
                  {pendingCount}
                </Badge>
              </div>
              
              {/* Real-time confirmation indicator */}
              {isSending && lastConfirmation && (
                <div className={`mt-2 p-2 rounded-lg text-xs flex items-center gap-2 animate-pulse ${
                  lastConfirmation.status === 'success' 
                    ? 'bg-green-500/10 text-green-500' 
                    : 'bg-red-500/10 text-red-500'
                }`}>
                  {lastConfirmation.status === 'success' ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <XCircle className="w-4 h-4" />
                  )}
                  <span className="font-mono">{lastConfirmation.phone}</span>
                  <span>- {lastConfirmation.message}</span>
                </div>
              )}
            </div>
          )}

          {/* Control Buttons */}
          <div className="flex gap-2">
            {!isSending ? (
              <Button
                onClick={handleStart}
                disabled={numbers.length === 0 || !message.trim()}
                className="flex-1 bg-whatsapp hover:bg-whatsapp/90"
              >
                <Play className="w-4 h-4 mr-2" />
                Iniciar Envio ({numbers.length})
              </Button>
            ) : (
              <>
                {!isPaused ? (
                  <Button onClick={handlePause} variant="outline" className="flex-1">
                    <Pause className="w-4 h-4 mr-2" />
                    Pausar
                  </Button>
                ) : (
                  <Button onClick={handleResume} className="flex-1 bg-whatsapp hover:bg-whatsapp/90">
                    <Play className="w-4 h-4 mr-2" />
                    Retomar
                  </Button>
                )}
                <Button onClick={handleStop} variant="destructive">
                  <Square className="w-4 h-4 mr-2" />
                  Parar
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Log Section */}
      {sendLog.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Log de Envios</CardTitle>
            <Button variant="ghost" size="sm" onClick={handleExportResults}>
              <Download className="w-4 h-4 mr-2" />
              Exportar
            </Button>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[250px]">
              {sendLog.map((log, idx) => (
                <div 
                  key={idx} 
                  className={`flex items-center justify-between py-2 px-2 rounded-md mb-1 ${
                    log.status === "sending" ? "bg-primary/10" : ""
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {log.status === "sending" && (
                      <Loader2 className="w-4 h-4 animate-spin text-primary" />
                    )}
                    {log.status === "success" && (
                      <CheckCircle2 className="w-4 h-4 text-green-500" />
                    )}
                    {log.status === "failed" && (
                      <XCircle className="w-4 h-4 text-red-500" />
                    )}
                    {log.status === "pending" && (
                      <Clock className="w-4 h-4 text-muted-foreground" />
                    )}
                    <span className="font-mono text-sm">{log.phone}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {log.time && (
                      <span className="text-xs text-muted-foreground">{log.time}</span>
                    )}
                    {log.error && (
                      <span className="text-xs text-red-500">{log.error}</span>
                    )}
                  </div>
                </div>
              ))}
            </ScrollArea>
          </CardContent>
        </Card>
      )}

      {/* Warning */}
      <Card className="border-yellow-500/50 bg-yellow-500/5">
        <CardContent className="py-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-yellow-500 mt-0.5" />
            <div className="text-sm">
              <p className="font-medium text-yellow-500">Atenção</p>
              <p className="text-muted-foreground">
                O envio em massa abre várias janelas do WhatsApp Web. Certifique-se de que a extensão 
                está instalada para envio automático. Intervalos muito curtos podem causar bloqueio temporário.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
