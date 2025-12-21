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
  Image,
  Video,
  X,
  FlaskConical,
  ArrowRight,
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

interface MediaFile {
  file: File;
  type: "image" | "video";
  preview: string;
}

interface TestStep {
  id: string;
  label: string;
  status: "pending" | "running" | "success" | "error";
  detail?: string;
}

interface WhatsAppBulkSenderProps {
  onComplete?: () => void;
}

export function WhatsAppBulkSender({ onComplete }: WhatsAppBulkSenderProps) {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);
  
  // Numbers state
  const [numbers, setNumbers] = useState<string[]>([]);
  const [rawInput, setRawInput] = useState("");
  
  // Message state
  const [message, setMessage] = useState("");
  
  // Media state
  const [mediaFile, setMediaFile] = useState<MediaFile | null>(null);
  
  // Sending state
  const [isSending, setIsSending] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [sendLog, setSendLog] = useState<BulkSendLog[]>([]);
  
  // Settings
  const [delayMin, setDelayMin] = useState(5);
  const [delayMax, setDelayMax] = useState(10);
  const [useRandomDelay, setUseRandomDelay] = useState(true);
  const [closeTabAfterSend, setCloseTabAfterSend] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [minimizedMode, setMinimizedMode] = useState(true);
  const [lastConfirmation, setLastConfirmation] = useState<{
    phone: string;
    status: string;
    message: string;
  } | null>(null);

  // Test mode state
  const [testMode, setTestMode] = useState(false);
  const [testNumber, setTestNumber] = useState("");
  const [testRunning, setTestRunning] = useState(false);
  const [testSteps, setTestSteps] = useState<TestStep[]>([]);

  // Control refs for pause/stop
  const pauseRef = useRef(false);
  const stopRef = useRef(false);
  const pendingResolveRef = useRef<
    ((value: { success: boolean; isInvalid?: boolean }) => void) | null
  >(null);
  const currentPhoneRef = useRef<string>("");

  // Readiness tracking (important for media, since postMessage can be lost while the tab is still about:blank)
  const readyPhonesRef = useRef<Set<string>>(new Set());
  const readyWaitersRef = useRef<Map<string, () => void>>(new Map());

  // Tabs opened by the sender (used to close everything at the end)
  const openedTabsRef = useRef<Window[]>([]);

  // Listen for messages from extension via BroadcastChannel
  useEffect(() => {
    const handleExtensionEvent = (data: any) => {
      if (!data?.type) return;

      console.log("[BulkSender] Evento recebido:", data.type);

      if (data.type === "BADARO_EXTENSION_READY" || data.type === "BADARO_PONG") {
        const phone = typeof data.phone === "string" ? data.phone : "";

        if (phone) {
          readyPhonesRef.current.add(phone);
          const waiter = readyWaitersRef.current.get(phone);
          if (waiter) {
            readyWaitersRef.current.delete(phone);
            waiter();
          }
        }

        console.log(
          "[BulkSender] Extensão pronta",
          phone ? `para ${phone}` : "",
          data.type === "BADARO_PONG" ? "(pong)" : ""
        );
      }

      if (data.type === "BADARO_SEND_CONFIRMATION") {
        const { phone, status, message } = data;
        console.log("[BulkSender] Confirmação:", phone, status);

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


    // Also listen via window message
    const onWindowMessage = (event: MessageEvent) => handleExtensionEvent(event.data);
    window.addEventListener("message", onWindowMessage);

    return () => {
      window.removeEventListener("message", onWindowMessage);

      // Close WhatsApp tab(s)
      closeWhatsAppTab();
    };
  }, []);

  // Function to close WhatsApp tab(s)
  const closeWhatsAppTab = () => {
    const tabs = openedTabsRef.current;
    const closedCount = tabs.filter((t) => t && !t.closed).length;
    openedTabsRef.current = [];

    for (const tab of tabs) {
      if (!tab || tab.closed) continue;
      try {
        tab.postMessage({ type: "BADARO_CLOSE_TAB" }, "https://web.whatsapp.com");
      } catch (e) {}
      try {
        tab.close();
      } catch (e) {}
    }

    return closedCount;
  };

  const waitForExtensionReady = (phone: string, timeoutMs = 15000) => {
    return new Promise<boolean>((resolve) => {
      if (!phone) return resolve(false);

      if (readyPhonesRef.current.has(phone)) {
        return resolve(true);
      }

      const timeoutId = window.setTimeout(() => {
        readyWaitersRef.current.delete(phone);
        resolve(false);
      }, timeoutMs);

      readyWaitersRef.current.set(phone, () => {
        window.clearTimeout(timeoutId);
        resolve(true);
      });
    });
  };

  // Handle manual close all tabs
  const handleCloseAllTabs = () => {
    const count = closeWhatsAppTab();
    toast({
      title: count > 0 ? "Abas fechadas" : "Nenhuma aba aberta",
      description: count > 0 ? `${count} aba(s) do WhatsApp foram fechadas` : undefined,
    });
  };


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

  // Handle media file upload
  const handleMediaUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");

    if (!isImage && !isVideo) {
      toast({
        title: "Formato inválido",
        description: "Apenas imagens e vídeos são suportados",
        variant: "destructive",
      });
      return;
    }

    // Check file size (max 16MB for WhatsApp)
    if (file.size > 16 * 1024 * 1024) {
      toast({
        title: "Arquivo muito grande",
        description: "O tamanho máximo é 16MB",
        variant: "destructive",
      });
      return;
    }

    const preview = URL.createObjectURL(file);
    setMediaFile({
      file,
      type: isImage ? "image" : "video",
      preview,
    });

    toast({
      title: isImage ? "Imagem adicionada" : "Vídeo adicionado",
      description: file.name,
    });

    // Reset input
    if (mediaInputRef.current) {
      mediaInputRef.current.value = "";
    }
  };

  // Remove media
  const handleRemoveMedia = () => {
    if (mediaFile) {
      URL.revokeObjectURL(mediaFile.preview);
      setMediaFile(null);
    }
  };

  // Convert file to base64
  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  // Send single message - opens a new tab for each send (stable mode)
  const sendSingleMessage = async (
    phone: string,
    msg: string,
    media?: MediaFile | null
  ): Promise<{ success: boolean; isInvalid?: boolean }> => {
    return new Promise(async (resolve) => {
      currentPhoneRef.current = phone;

      // Build URL - use command mode (more reliable than URL prefill)
      const hasMedia = !!media;
      const waUrl = `https://web.whatsapp.com/send?phone=${phone}`;

      const windowFeatures = minimizedMode
        ? "width=500,height=400,left=9999,top=9999,toolbar=no,menubar=no"
        : "width=1200,height=800";

      let timeoutId: number | undefined;
      let pingIntervalId: number | undefined;
      // If media, convert to base64 first
      let mediaBase64: string | undefined;
      if (hasMedia && media) {
        try {
          mediaBase64 = await fileToBase64(media.file);
        } catch (e) {
          console.error("[BulkSender] Erro ao converter mídia:", e);
        }
      }

      // Open a fresh tab for this number
      console.log("[BulkSender] Abrindo aba para envio:", phone, hasMedia ? "(com mídia)" : "");
      const tab = window.open(
        waUrl,
        `badaro_whatsapp_send_${Date.now()}`,
        windowFeatures
      );

      if (!tab) {
        console.error("[BulkSender] Popup bloqueado");
        resolve({ success: false });
        return;
      }

      openedTabsRef.current.push(tab);

      // Focus back on main window
      if (minimizedMode) {
        setTimeout(() => window.focus(), 100);
      }

      let settled = false;

      const maxRetries = 3;
      const waitMsPerAttempt = 15000;

      // Resolver seguro: evita que um envio antigo finalize o envio atual
      const finish = (result: { success: boolean; isInvalid?: boolean }) => {
        if (settled) return;
        settled = true;

        if (timeoutId) window.clearTimeout(timeoutId);
        if (pingIntervalId) window.clearInterval(pingIntervalId);

        if (pendingResolveRef.current === finish) {
          pendingResolveRef.current = null;
        }

        // Close this tab right after confirmation if setting is enabled
        if (closeTabAfterSend && tab && !tab.closed) {
          try {
            tab.postMessage({ type: "BADARO_CLOSE_TAB" }, "https://web.whatsapp.com");
          } catch (e) {}
          try {
            tab.close();
          } catch (e) {}
        }

        console.log("[BulkSender] Resultado recebido para", phone, result);
        resolve(result);
      };

      // Define resolver BEFORE anything else
      pendingResolveRef.current = finish;

      // Set timeout BEFORE waiting for extension
      // (precisa cobrir todas as tentativas de espera + um buffer)
      const timeout = (hasMedia ? 25000 : 15000) + maxRetries * waitMsPerAttempt;
      timeoutId = window.setTimeout(() => {
        console.log("[BulkSender] Timeout para:", phone);

        if (tab && !tab.closed) {
          try {
            tab.postMessage({ type: "BADARO_CLOSE_TAB" }, "https://web.whatsapp.com");
          } catch (e) {}
          try {
            tab.close();
          } catch (e) {}
        }

        finish({ success: false });
      }, timeout);

      // Ping a aba para receber um PONG mesmo quando window.opener for null (COOP/noopener)
      pingIntervalId = window.setInterval(() => {
        try {
          if (!tab || tab.closed) return;
          tab.postMessage({ type: "BADARO_PING", phone }, "https://web.whatsapp.com");
        } catch (e) {}
      }, 800);

      // Wait for extension with retry
      let ready = false;

      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        if (settled) return;

        console.log(
          `[BulkSender] Tentativa ${attempt}/${maxRetries} de aguardar extensão para`,
          phone
        );

        ready = await waitForExtensionReady(phone, waitMsPerAttempt);

        if (settled) return;

        if (ready) {
          console.log("[BulkSender] Extensão pronta para", phone);
          break;
        }

        if (attempt < maxRetries && tab && !tab.closed) {
          console.log("[BulkSender] Extensão não pronta, tentando reload...", phone);
          try {
            tab.location.reload();
            await new Promise((r) => setTimeout(r, 2000)); // Wait for reload
          } catch (e) {
            console.log("[BulkSender] Não foi possível recarregar aba:", e);
          }
        }
      }

      // Para de pingar quando já deu (ou falhou)
      if (pingIntervalId) window.clearInterval(pingIntervalId);

      if (!ready) {
        console.log(
          "[BulkSender] Extensão não ficou pronta após",
          maxRetries,
          "tentativas para",
          phone
        );

        if (tab && !tab.closed) {
          try {
            tab.postMessage({ type: "BADARO_CLOSE_TAB" }, "https://web.whatsapp.com");
          } catch (e) {}
          try {
            tab.close();
          } catch (e) {}
        }

        finish({ success: false });
        return;
      }

      if (tab.closed) {
        console.log("[BulkSender] Aba foi fechada antes de enviar comando para", phone);
        finish({ success: false });
        return;
      }

      // Clear the ready state to avoid reusing from old tab
      readyPhonesRef.current.delete(phone);

      // Send command to extension
      try {
        if (hasMedia && mediaBase64) {
          console.log("[BulkSender] Enviando comando BADARO_SEND_MEDIA para", phone);
          tab.postMessage(
            {
              type: "BADARO_SEND_MEDIA",
              phone,
              message: msg,
              mediaBase64,
              mediaType: media.type,
              mimeType: media.file.type,
            },
            "https://web.whatsapp.com"
          );
        } else {
          console.log("[BulkSender] Enviando comando BADARO_SEND_TEXT para", phone);
          tab.postMessage(
            {
              type: "BADARO_SEND_TEXT",
              phone,
              message: msg,
            },
            "https://web.whatsapp.com"
          );
        }
      } catch (e) {
        console.error("[BulkSender] Erro ao enviar comando para extensão:", e);
      }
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
        const result = await sendSingleMessage(numbers[i], message, mediaFile);
        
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

      // Wait before next message with random delay
      if (i < numbers.length - 1 && !stopRef.current) {
        const delay = useRandomDelay 
          ? Math.floor(Math.random() * (delayMax - delayMin + 1)) + delayMin
          : delayMin;
        console.log(`[BulkSender] Aguardando ${delay}s antes do próximo envio`);
        await new Promise(resolve => setTimeout(resolve, delay * 1000));
      }
    }

    setIsSending(false);
    setIsPaused(false);
    
    // Close WhatsApp tab automatically
    console.log("[BulkSender] Fechando aba do WhatsApp...");
    closeWhatsAppTab();
    
    if (!stopRef.current) {
      const successCount = sendLog.filter(l => l.status === "success").length + 1;
      toast({
        title: "Envio concluído!",
        description: `${successCount}/${numbers.length} mensagens enviadas`,
      });
      onComplete?.();
    }
  };

  // Test single number with step-by-step feedback
  const handleTestSend = async () => {
    const phone = testNumber.replace(/[^\d+]/g, "").replace(/^\+/, "");
    if (!phone || phone.length < 10) {
      toast({ title: "Número inválido", variant: "destructive" });
      return;
    }
    if (!message.trim()) {
      toast({ title: "Digite uma mensagem", variant: "destructive" });
      return;
    }

    setTestRunning(true);
    const hasMedia = !!mediaFile;

    // Initialize steps
    const initialSteps: TestStep[] = [
      { id: "open", label: "Abrindo aba do WhatsApp", status: "pending" },
      { id: "ready", label: "Aguardando extensão", status: "pending" },
      {
        id: "command",
        label: hasMedia ? "Enviando comando de mídia" : "Enviando comando de texto",
        status: "pending",
      },
      { id: "confirm", label: "Aguardando confirmação", status: "pending" },
    ];
    setTestSteps(initialSteps);

    const updateStep = (id: string, status: TestStep["status"], detail?: string) => {
      setTestSteps((prev) => prev.map((s) => (s.id === id ? { ...s, status, detail } : s)));
    };

    // Step 1: Open tab
    updateStep("open", "running");

    const waUrl = `https://web.whatsapp.com/send?phone=${phone}`;
    const tab = window.open(waUrl, `badaro_test_${Date.now()}`, "width=1200,height=800");

    if (!tab) {
      updateStep("open", "error", "Popup bloqueado");
      setTestRunning(false);
      return;
    }
    openedTabsRef.current.push(tab);
    updateStep("open", "success", "Aba aberta");

    // Step 2: Wait for extension ready
    updateStep("ready", "running");
    const ready = await waitForExtensionReady(phone, 20000);
    if (!ready) {
      updateStep("ready", "error", "Timeout (extensão não respondeu)");
      setTestRunning(false);
      return;
    }
    updateStep("ready", "success", "Extensão pronta");

    // one-time token (avoid reusing readiness from an old tab)
    readyPhonesRef.current.delete(phone);

    // Step 3: Send command
    updateStep("command", "running");

    let mediaBase64: string | undefined;
    if (hasMedia && mediaFile) {
      try {
        mediaBase64 = await fileToBase64(mediaFile.file);
      } catch {
        updateStep("command", "error", "Erro ao converter mídia");
        setTestRunning(false);
        return;
      }
    }

    try {
      if (hasMedia && mediaFile && mediaBase64) {
        tab.postMessage(
          {
            type: "BADARO_SEND_MEDIA",
            phone,
            message,
            mediaBase64,
            mediaType: mediaFile.type,
            mimeType: mediaFile.file.type,
          },
          "https://web.whatsapp.com"
        );
      } else {
        tab.postMessage(
          {
            type: "BADARO_SEND_TEXT",
            phone,
            message,
          },
          "https://web.whatsapp.com"
        );
      }
      updateStep("command", "success", "Comando enviado");
    } catch {
      updateStep("command", "error", "Falha no postMessage");
      setTestRunning(false);
      return;
    }

    // Final step: Wait for confirmation
    updateStep("confirm", "running");
    currentPhoneRef.current = phone;

    const result = await new Promise<{ success: boolean; isInvalid?: boolean }>((resolve) => {
      const timeoutId = window.setTimeout(() => {
        if (pendingResolveRef.current) {
          pendingResolveRef.current = null;
          resolve({ success: false });
        }
      }, hasMedia ? 40000 : 30000);

      pendingResolveRef.current = (res) => {
        window.clearTimeout(timeoutId);
        resolve(res);
      };
    });

    if (result.success) {
      updateStep("confirm", "success", "Mensagem enviada!");
      toast({ title: "Teste concluído com sucesso!" });
    } else if (result.isInvalid) {
      updateStep("confirm", "error", "Número inválido");
    } else {
      updateStep("confirm", "error", "Timeout ou falha");
    }

    // Close tab
    if (closeTabAfterSend && tab && !tab.closed) {
      try {
        tab.close();
      } catch {}
    }

    setTestRunning(false);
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
    handleRemoveMedia();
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

          {/* Media Upload Section */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => mediaInputRef.current?.click()}
                disabled={isSending || !!mediaFile}
                className="flex-1"
              >
                <Image className="w-4 h-4 mr-2" />
                Imagem
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => mediaInputRef.current?.click()}
                disabled={isSending || !!mediaFile}
                className="flex-1"
              >
                <Video className="w-4 h-4 mr-2" />
                Vídeo
              </Button>
              <input
                ref={mediaInputRef}
                type="file"
                accept="image/*,video/*"
                onChange={handleMediaUpload}
                className="hidden"
              />
            </div>

            {/* Media Preview */}
            {mediaFile && (
              <div className="relative rounded-lg border bg-muted/30 p-2">
                <div className="flex items-center gap-3">
                  {mediaFile.type === "image" ? (
                    <img
                      src={mediaFile.preview}
                      alt="Preview"
                      className="w-16 h-16 object-cover rounded"
                    />
                  ) : (
                    <video
                      src={mediaFile.preview}
                      className="w-16 h-16 object-cover rounded"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {mediaFile.file.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {mediaFile.type === "image" ? "Imagem" : "Vídeo"} • {(mediaFile.file.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={handleRemoveMedia}
                    disabled={isSending}
                    className="shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
                <p className="text-xs text-amber-600 mt-2 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" />
                  Mídia será enviada com a mensagem via extensão
                </p>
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
                <Badge variant="outline">{useRandomDelay ? `${delayMin}-${delayMax}s` : `${delayMin}s`} entre envios</Badge>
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

              {/* Single Tab Info */}
              <div className="flex items-center gap-3 p-3 rounded-lg border bg-green-500/10 border-green-500/20">
                <CheckCircle2 className="w-5 h-5 text-green-500" />
                <div>
                  <p className="text-sm font-medium text-green-600">Aba Única Ativa</p>
                  <p className="text-xs text-muted-foreground">
                    Uma única aba é usada para todos os envios
                  </p>
                </div>
              </div>

              {/* Close Tab After Send Toggle */}
              <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                <div className="flex items-center gap-2">
                  <XCircle className="w-4 h-4 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium">Fechar aba após envio</p>
                    <p className="text-xs text-muted-foreground">
                      Fecha automaticamente cada aba após confirmar o envio
                    </p>
                  </div>
                </div>
                <Button
                  variant={closeTabAfterSend ? "default" : "outline"}
                  size="sm"
                  onClick={() => setCloseTabAfterSend(!closeTabAfterSend)}
                  disabled={isSending}
                >
                  {closeTabAfterSend ? "Ativado" : "Desativado"}
                </Button>
              </div>

              {/* Manual Close All Tabs Button */}
              {!closeTabAfterSend && (
                <div className="flex items-center justify-between p-3 rounded-lg border bg-orange-500/10 border-orange-500/30">
                  <div className="flex items-center gap-2">
                    <XCircle className="w-4 h-4 text-orange-500" />
                    <div>
                      <p className="text-sm font-medium">Fechar abas manualmente</p>
                      <p className="text-xs text-muted-foreground">
                        Fecha todas as abas do WhatsApp abertas
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleCloseAllTabs}
                    className="border-orange-500/50 text-orange-600 hover:bg-orange-500/10"
                  >
                    Fechar Todas
                  </Button>
                </div>
              )}

              {/* Random Delay Toggle */}
              <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium">Delay Aleatório</p>
                    <p className="text-xs text-muted-foreground">
                      Varia o intervalo para parecer mais natural
                    </p>
                  </div>
                </div>
                <Button
                  variant={useRandomDelay ? "default" : "outline"}
                  size="sm"
                  onClick={() => setUseRandomDelay(!useRandomDelay)}
                  disabled={isSending}
                >
                  {useRandomDelay ? "Ativado" : "Desativado"}
                </Button>
              </div>

              {useRandomDelay ? (
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium flex items-center justify-between">
                      <span>Intervalo mínimo</span>
                      <span className="text-muted-foreground">{delayMin}s</span>
                    </label>
                    <Slider
                      value={[delayMin]}
                      onValueChange={([value]) => {
                        setDelayMin(value);
                        if (value > delayMax) setDelayMax(value);
                      }}
                      min={3}
                      max={30}
                      step={1}
                      className="mt-2"
                      disabled={isSending}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium flex items-center justify-between">
                      <span>Intervalo máximo</span>
                      <span className="text-muted-foreground">{delayMax}s</span>
                    </label>
                    <Slider
                      value={[delayMax]}
                      onValueChange={([value]) => {
                        setDelayMax(value);
                        if (value < delayMin) setDelayMin(value);
                      }}
                      min={3}
                      max={60}
                      step={1}
                      className="mt-2"
                      disabled={isSending}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Delay entre {delayMin}s e {delayMax}s (aleatório)
                  </p>
                </div>
              ) : (
                <div>
                  <label className="text-sm font-medium flex items-center justify-between">
                    <span>Intervalo fixo</span>
                    <span className="text-muted-foreground">{delayMin}s</span>
                  </label>
                  <Slider
                    value={[delayMin]}
                    onValueChange={([value]) => setDelayMin(value)}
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
              )}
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
              <>
                <Button
                  onClick={handleStart}
                  disabled={numbers.length === 0 || !message.trim()}
                  className="flex-1 bg-whatsapp hover:bg-whatsapp/90"
                >
                  <Play className="w-4 h-4 mr-2" />
                  Iniciar Envio ({numbers.length})
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setTestMode(!testMode)}
                  className={testMode ? "border-primary" : ""}
                >
                  <FlaskConical className="w-4 h-4" />
                </Button>
              </>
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

          {/* Test Mode Panel */}
          {testMode && !isSending && (
            <div className="mt-4 p-4 rounded-lg border bg-muted/30 space-y-4">
              <div className="flex items-center gap-2">
                <FlaskConical className="w-5 h-5 text-primary" />
                <span className="font-medium">Teste 1 Número</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Envie uma mensagem de teste para um único número e acompanhe cada etapa do processo.
              </p>

              <div className="flex gap-2">
                <Input
                  placeholder="Ex: 5511999999999"
                  value={testNumber}
                  onChange={(e) => setTestNumber(e.target.value)}
                  className="font-mono"
                  disabled={testRunning}
                />
                <Button
                  onClick={handleTestSend}
                  disabled={testRunning || !message.trim() || !testNumber}
                  className="shrink-0"
                >
                  {testRunning ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Play className="w-4 h-4 mr-1" />
                      Testar
                    </>
                  )}
                </Button>
              </div>

              {/* Test Steps */}
              {testSteps.length > 0 && (
                <div className="space-y-2 pt-2 border-t">
                  {testSteps.map((step, idx) => (
                    <div key={step.id} className="flex items-center gap-3">
                      <div className="w-5 h-5 flex items-center justify-center">
                        {step.status === "pending" && (
                          <div className="w-2 h-2 rounded-full bg-muted-foreground/30" />
                        )}
                        {step.status === "running" && (
                          <Loader2 className="w-4 h-4 animate-spin text-primary" />
                        )}
                        {step.status === "success" && (
                          <CheckCircle2 className="w-4 h-4 text-green-500" />
                        )}
                        {step.status === "error" && (
                          <XCircle className="w-4 h-4 text-red-500" />
                        )}
                      </div>
                      <div className="flex-1 flex items-center gap-2">
                        <span
                          className={`text-sm ${
                            step.status === "pending"
                              ? "text-muted-foreground"
                              : step.status === "error"
                              ? "text-red-500"
                              : ""
                          }`}
                        >
                          {step.label}
                        </span>
                        {step.detail && (
                          <>
                            <ArrowRight className="w-3 h-3 text-muted-foreground" />
                            <span
                              className={`text-xs ${
                                step.status === "error" ? "text-red-500" : "text-muted-foreground"
                              }`}
                            >
                              {step.detail}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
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
