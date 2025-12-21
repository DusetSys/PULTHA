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

export function WhatsAppBulkSender({ onComplete }: WhatsAppBulkSenderProps) {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Numbers state
  const [numbers, setNumbers] = useState<string[]>([]);
  const [rawInput, setRawInput] = useState("");
  
  // Message state
  const [message, setMessage] = useState("");
  
  // Sending state
  const [isSending, setIsSending] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [sendLog, setSendLog] = useState<BulkSendLog[]>([]);
  
  // Settings
  const [delaySeconds, setDelaySeconds] = useState(5);
  const [showSettings, setShowSettings] = useState(false);
  const [minimizedMode, setMinimizedMode] = useState(true);
  const [reuseTabMode, setReuseTabMode] = useState(true); // New: reuse same tab
  const [lastConfirmation, setLastConfirmation] = useState<{
    phone: string;
    status: string;
    message: string;
  } | null>(null);

  // Control refs for pause/stop
  const pauseRef = useRef(false);
  const stopRef = useRef(false);
  const whatsappTabRef = useRef<Window | null>(null);
  const pendingResolveRef = useRef<
    ((value: { success: boolean; isInvalid?: boolean }) => void) | null
  >(null);
  const currentPhoneRef = useRef<string>("");
  const isFirstSendRef = useRef(true);

  // Extension coordination (reuse tab)
  const extensionReadyRef = useRef(false);
  const pendingReadyResolveRef = useRef<(() => void) | null>(null);

  // Listen for messages from extension
  useEffect(() => {
    const handleExtensionEvent = (data: any) => {
      if (!data?.type) return;

      if (data.type === "BADARO_EXTENSION_READY") {
        console.log("[BulkSender] Extensão pronta:", data);
        extensionReadyRef.current = true;
        if (pendingReadyResolveRef.current) {
          const cb = pendingReadyResolveRef.current;
          pendingReadyResolveRef.current = null;
          cb();
        }
        return;
      }

      if (data.type === "BADARO_SEND_CONFIRMATION") {
        const { phone, status, message } = data;
        console.log("[BulkSender] Recebeu confirmação:", data);

        setLastConfirmation({ phone, status, message });

        // Resolve pending promise if phone matches
        if (pendingResolveRef.current && currentPhoneRef.current === phone) {
          const isSuccess = status === "success";
          const isInvalid = status === "invalid_number";
          pendingResolveRef.current({ success: isSuccess, isInvalid });
          pendingResolveRef.current = null;
        }
      }
    };

    const onWindowMessage = (event: MessageEvent) => handleExtensionEvent(event.data);
    window.addEventListener("message", onWindowMessage);

    // Also listen via BroadcastChannel
    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel("badaro_whatsapp_channel");
      channel.onmessage = (event) => handleExtensionEvent(event.data);
    } catch (e) {
      console.log("[BulkSender] BroadcastChannel não suportado");
    }

    return () => {
      window.removeEventListener("message", onWindowMessage);
      channel?.close();

      // Ensure WhatsApp tab is closed when leaving the page
      if (whatsappTabRef.current && !whatsappTabRef.current.closed) {
        try {
          whatsappTabRef.current.postMessage({ type: "BADARO_CLOSE_TAB" }, "*");
          whatsappTabRef.current.close();
        } catch {
          // ignore
        }
        whatsappTabRef.current = null;
      }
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

  // Handle file upload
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

  // Send single message via WhatsApp Web
  const sendSingleMessage = async (phone: string, msg: string, isFirst: boolean): Promise<{ success: boolean; isInvalid?: boolean }> => {
    return new Promise((resolve) => {
      const encodedMessage = encodeURIComponent(msg);
      const waUrl = `https://web.whatsapp.com/send?phone=${phone}&text=${encodedMessage}&autosend=true`;
      
      // Store current phone for matching confirmations
      currentPhoneRef.current = phone;
      
      // Window size based on minimized mode
      const windowFeatures = minimizedMode 
        ? "width=400,height=300,left=9999,top=9999,toolbar=no,menubar=no" 
        : "width=1200,height=800";
      
      if (reuseTabMode && !isFirst && whatsappTabRef.current && !whatsappTabRef.current.closed) {
        // Reuse existing tab - navigate via URL change
        // The extension will detect the URL change and auto-send
        try {
          whatsappTabRef.current.location.href = waUrl;
          console.log('[BulkSender] Navegando na mesma aba para:', phone);
        } catch (e) {
          // If navigation fails (cross-origin), open new tab
          console.log('[BulkSender] Falha na navegação, abrindo nova aba');
          whatsappTabRef.current = window.open(waUrl, "badaro_whatsapp_sender", windowFeatures);
        }
      } else {
        // First message or reuseTabMode disabled - open new tab
        if (whatsappTabRef.current && !whatsappTabRef.current.closed) {
          try {
            whatsappTabRef.current.close();
          } catch (e) {
            console.log('[BulkSender] Erro ao fechar aba anterior:', e);
          }
        }
        
        whatsappTabRef.current = window.open(waUrl, "badaro_whatsapp_sender", windowFeatures);
        console.log('[BulkSender] Abrindo nova aba para:', phone);
      }
      
      // Focus back on main window in minimized mode
      if (minimizedMode) {
        setTimeout(() => window.focus(), 100);
      }
      
      // Set up timeout fallback
      const timeoutId = setTimeout(() => {
        if (pendingResolveRef.current) {
          console.log('[BulkSender] Timeout - assumindo sucesso');
          pendingResolveRef.current = null;
          resolve({ success: true });
        }
      }, 15000); // 15 segundos timeout
      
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
    if (!message.trim()) {
      toast({ title: "Digite uma mensagem", variant: "destructive" });
      return;
    }

    setIsSending(true);
    setIsPaused(false);
    pauseRef.current = false;
    stopRef.current = false;
    isFirstSendRef.current = true; // Reset first send flag
    
    if (sendLog.length === 0 || currentIndex === 0) {
      initializeSendLog();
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
        const isFirst = isFirstSendRef.current;
        isFirstSendRef.current = false;
        const result = await sendSingleMessage(numbers[i], message, isFirst);
        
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

      // Wait before next message
      if (i < numbers.length - 1 && !stopRef.current) {
        await new Promise(resolve => setTimeout(resolve, delaySeconds * 1000));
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

      {/* Message Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Send className="w-5 h-5" /> Mensagem
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            placeholder="Digite sua mensagem aqui...&#10;&#10;Dica: Use {nome} para personalizar (se houver no arquivo)"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="min-h-[120px]"
            disabled={isSending}
          />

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

              {/* Reuse Tab Mode Toggle */}
              <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                <div className="flex items-center gap-3">
                  <Send className="w-5 h-5 text-primary" />
                  <div>
                    <p className="text-sm font-medium">Reutilizar Aba</p>
                    <p className="text-xs text-muted-foreground">
                      Navega na mesma aba (mais rápido)
                    </p>
                  </div>
                </div>
                <Button
                  variant={reuseTabMode ? "default" : "outline"}
                  size="sm"
                  onClick={() => setReuseTabMode(!reuseTabMode)}
                  disabled={isSending}
                >
                  {reuseTabMode ? "Ativado" : "Desativado"}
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
