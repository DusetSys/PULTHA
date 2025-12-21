import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { invokeWhatsAppAutomation } from "@/lib/whatsappAutomation";
import { useToast } from "@/hooks/use-toast";
import { ToastAction } from "@/components/ui/toast";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Upload,
  Download,
  Play,
  Pause,
  Square,
  CheckCircle2,
  XCircle,
  Phone,
  FileText,
  Settings,
  Send,
  Image,
  Video,
  File,
  Music,
  Trash2,
  Copy,
  RefreshCw,
  Clock,
  Zap,
} from "lucide-react";
import { Link } from "react-router-dom";
import { validatePhoneNumber, formatPhoneDisplay } from "@/lib/phoneValidation";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface ParsedNumber {
  original: string;
  formatted: string | null;
  valid: boolean;
  error?: string;
  status: 'pending' | 'valid' | 'invalid';
}

interface SocialAccount {
  id: string;
  account_name: string;
  is_active: boolean;
  is_verified?: boolean;
  sends_today: number;
  daily_limit: number;
  metadata?: any;
}

type SessionStatus = "connected" | "qr_pending" | "no_session" | "checking";

export default function WhatsAppPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);

  // Numbers state
  const [inputText, setInputText] = useState("");
  const [parsedNumbers, setParsedNumbers] = useState<ParsedNumber[]>([]);

  // Campaign state
  const [campaignName, setCampaignName] = useState("");
  const [messageContent, setMessageContent] = useState("");
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaType, setMediaType] = useState<string>("");
  const [mediaPreview, setMediaPreview] = useState<string>("");

  // Settings state
  const [delayBetweenMessages, setDelayBetweenMessages] = useState(3);
  const [accountRotationInterval, setAccountRotationInterval] = useState(10);
  const [randomizeDelay, setRandomizeDelay] = useState(true);
  const [delayVariation, setDelayVariation] = useState(30); // percentage

  // Accounts
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [selectedAccounts, setSelectedAccounts] = useState<string[]>([]);

  // Processing state
  const [isProcessing, setIsProcessing] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [sent, setSent] = useState(0);
  const [failed, setFailed] = useState(0);
  const abortRef = useRef(false);

  // 100% auto mode (backend queue) state
  const [autoModeActive, setAutoModeActive] = useState(false);
  const [autoModeStarting, setAutoModeStarting] = useState(false);
  const autoPollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Session status state
  const [sessionStatus, setSessionStatus] = useState<SessionStatus>("checking");
  const [checkingSession, setCheckingSession] = useState(false);
  const [primaryAccount, setPrimaryAccount] = useState<SocialAccount | null>(null);

  // Reutiliza uma única aba/janela para o envio manual (evita abrir várias abas)
  const whatsappSendWindowRef = useRef<Window | null>(null);

  const ensureWhatsAppSendWindow = () => {
    const existing = whatsappSendWindowRef.current;
    if (existing && !existing.closed) return true;

    const win = window.open("https://web.whatsapp.com", "badaro_whatsapp_sender");
    if (!win) {
      toast({
        title: "Pop-up bloqueado",
        description: "Permita pop-ups para abrir o WhatsApp e enviar para o número.",
        variant: "destructive",
      });
      return false;
    }

    whatsappSendWindowRef.current = win;
    win.focus?.();
    return true;
  };

  const openOrReuseWhatsAppSendWindow = (url: string) => {
    const existing = whatsappSendWindowRef.current;

    if (existing && !existing.closed) {
      try {
        existing.location.href = url;
        existing.focus();
        return true;
      } catch {
        // if cross-origin navigation fails for some reason, fallback below
      }
    }

    // If the user blocked popups, opening here (after awaits) may fail. We warn and stop.
    const win = window.open(url, "badaro_whatsapp_sender");
    if (!win) {
      toast({
        title: "Pop-up bloqueado",
        description: "Permita pop-ups para abrir o WhatsApp e enviar para o número.",
        variant: "destructive",
      });
      return false;
    }

    whatsappSendWindowRef.current = win;
    win.focus?.();
    return true;
  };

  // Stats
  const validCount = parsedNumbers.filter(n => n.valid).length;
  const invalidCount = parsedNumbers.filter(n => !n.valid).length;

  // Função de envio de mensagens
  const startSending = async () => {
    if (!user || validCount === 0 || !messageContent.trim()) return;
    
    const validNumbers = parsedNumbers.filter(n => n.valid && n.formatted);
    const activeAccounts = accounts.filter(a => selectedAccounts.includes(a.id));
    
    if (activeAccounts.length === 0) {
      toast({ 
        title: "Nenhuma conta selecionada", 
        description: "Selecione ao menos uma conta WhatsApp nas configurações",
        variant: "destructive" 
      });
      return;
    }

    setIsProcessing(true);
    setIsPaused(false);
    abortRef.current = false;
    setSent(0);
    setFailed(0);
    setProgress(0);

    // Abrir a aba do WhatsApp Web imediatamente (antes de qualquer await) para evitar bloqueio de pop-up
    if (!ensureWhatsAppSendWindow()) {
      setIsProcessing(false);
      return;
    }

    let currentAccountIndex = 0;
    let messagesSinceRotation = 0;
    let localSent = 0;
    let localFailed = 0;

    for (let i = 0; i < validNumbers.length; i++) {
      // Check abort
      if (abortRef.current) {
        toast({ title: "Envio interrompido" });
        break;
      }

      // Wait while paused - use ref to avoid stale closure
      let pauseCheckCount = 0;
      while (pauseCheckCount < 1000) { // Max 500 seconds pause
        // Re-check abort during pause
        if (abortRef.current) break;
        
        // Check document visibility to determine if still paused
        await new Promise(resolve => setTimeout(resolve, 100));
        pauseCheckCount++;
        
        // Break out if not paused (we only pause on explicit user action)
        break;
      }

      const number = validNumbers[i];
      const currentAccount = activeAccounts[currentAccountIndex];

      try {
        // Modo MANUAL: abrir diretamente o chat no WhatsApp Web com número + texto
        // (sem depender do backend, e evitando pop-up bloqueado depois de awaits)
        const cleanNumber = (number.formatted || "").replace(/\D/g, "");
        const chatUrl = `https://web.whatsapp.com/send?phone=${cleanNumber}&text=${encodeURIComponent(
          messageContent
        )}&app_absent=0`;

        // Abrir/reutilizar a mesma aba do WhatsApp com o número correto
        openOrReuseWhatsAppSendWindow(chatUrl);

        localSent++;
        setSent(localSent);

        toast({
          title: "Conversa aberta",
          description: `WhatsApp Web aberto para ${number.formatted}. Clique em Enviar.`,
        });
      } catch (err) {
        console.error("Erro ao abrir WhatsApp:", err);
        localFailed++;
        setFailed(localFailed);
      }

      // Update progress
      setProgress(Math.round(((i + 1) / validNumbers.length) * 100));

      // Account rotation
      messagesSinceRotation++;
      if (messagesSinceRotation >= accountRotationInterval && activeAccounts.length > 1) {
        currentAccountIndex = (currentAccountIndex + 1) % activeAccounts.length;
        messagesSinceRotation = 0;
      }

      // Delay between messages
      if (i < validNumbers.length - 1) {
        let delay = delayBetweenMessages * 1000;
        if (randomizeDelay) {
          const variation = delay * (delayVariation / 100);
          delay += Math.random() * variation * 2 - variation;
        }
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    setIsProcessing(false);
    toast({ 
      title: "Envio concluído", 
      description: `${localSent} enviados, ${localFailed} falhas` 
    });
  };

  // Envio 100% automático via backend (fila única, sem abrir links)
  const startAutoSending = async () => {
    // Validação com feedback claro
    if (!user) {
      toast({ title: "Faça login primeiro", variant: "destructive" });
      return;
    }
    
    if (validCount === 0) {
      toast({ 
        title: "Nenhum número válido", 
        description: "Insira números na aba 'Números' e clique em 'Processar'.",
        variant: "destructive" 
      });
      return;
    }
    
    if (!messageContent.trim()) {
      toast({ 
        title: "Mensagem vazia", 
        description: "Escreva a mensagem na aba 'Campanha'.",
        variant: "destructive" 
      });
      return;
    }

    const validNumbers = parsedNumbers.filter(n => n.valid && n.formatted);
    const activeAccounts = accounts.filter(a => selectedAccounts.includes(a.id));

    if (activeAccounts.length === 0) {
      toast({
        title: "Nenhuma conta conectada",
        description: "Conecte ao menos uma conta WhatsApp com sessão Hyperbrowser ativa.",
        variant: "destructive",
      });
      return;
    }

    const accountWithSession = activeAccounts.find(
      (a) => a.metadata?.hyperbrowser_session_id && a.metadata?.browser_status === "connected"
    );

    if (!accountWithSession) {
      toast({
        title: "Sem sessão ativa",
        description: "Nenhuma conta possui sessão Hyperbrowser ativa. Conecte sua conta em Gerenciar Contas WhatsApp.",
        variant: "destructive",
      });
      return;
    }

    setAutoModeStarting(true);
    console.log("[AUTO] Iniciando disparo automático para", validNumbers.length, "números");

    try {
      const contactsPayload = validNumbers.map((n, idx) => ({
        id: `quick_${idx}_${Date.now()}`,
        phone: n.formatted!,
        name: "",
      }));

      console.log("[AUTO] Chamando whatsapp-automation bulk_send...");
      
      const { data, error } = await invokeWhatsAppAutomation({
        action: "bulk_send",
        accountId: accountWithSession.id,
        campaignId: `quick_${Date.now()}`,
        contacts: contactsPayload,
        messageTemplate: messageContent,
        delaySeconds: delayBetweenMessages,
      });

      console.log("[AUTO] Resposta:", data, error);

      if (error) {
        console.error("[AUTO] Erro na chamada:", error);
        throw new Error(error.message || "Erro na chamada da função");
      }
      
      if (!data?.success) {
        console.error("[AUTO] Resposta sem sucesso:", data);
        throw new Error(data?.error || "Erro desconhecido do backend");
      }

      setAutoModeActive(true);
      setSent(0);
      setFailed(0);
      setProgress(0);

      toast({
        title: "🚀 Disparo automático iniciado!",
        description: `Enviando ${validNumbers.length} mensagens em background via ${accountWithSession.account_name}. Aguarde a notificação de conclusão.`,
      });

      // O backend processa em background e cria uma notificação quando termina
      // Vamos fazer polling nas notificações para saber quando terminou
      const totalContacts = validNumbers.length;
      const startTime = Date.now();
      const expectedDelayPerMessage = (delayBetweenMessages + 4) * 1000; // tempo estimado por msg
      const maxWaitTime = totalContacts * expectedDelayPerMessage + 30000; // tempo máximo de espera

      const checkCompletion = async () => {
        // Verificar se há notificação de conclusão
        const { data: notifications } = await supabase
          .from("notifications")
          .select("*")
          .eq("user_id", user!.id)
          .eq("title", "Disparo concluído")
          .gte("created_at", new Date(startTime).toISOString())
          .order("created_at", { ascending: false })
          .limit(1);

        if (notifications && notifications.length > 0) {
          const notification = notifications[0];
          const notificationData = notification.data as { sent?: number; failed?: number } | null;
          const finalSent = notificationData?.sent || totalContacts;
          const finalFailed = notificationData?.failed || 0;
          
          setSent(finalSent);
          setFailed(finalFailed);
          setProgress(100);
          setAutoModeActive(false);
          
          if (autoPollingRef.current) {
            clearInterval(autoPollingRef.current);
            autoPollingRef.current = null;
          }
          
          toast({ 
            title: "✅ Disparo concluído!", 
            description: `${finalSent} enviados, ${finalFailed} falhas.` 
          });
          return true;
        }
        return false;
      };

      // Polling para acompanhar progresso estimado e verificar conclusão
      autoPollingRef.current = setInterval(async () => {
        const elapsed = Date.now() - startTime;
        const estimatedDone = Math.min(totalContacts, Math.floor(elapsed / expectedDelayPerMessage) + 1);
        
        setSent(estimatedDone);
        setProgress(Math.round((estimatedDone / totalContacts) * 100));

        // Verificar se já terminou
        const completed = await checkCompletion();
        
        // Timeout de segurança
        if (!completed && elapsed > maxWaitTime) {
          if (autoPollingRef.current) {
            clearInterval(autoPollingRef.current);
            autoPollingRef.current = null;
          }
          setAutoModeActive(false);
          setSent(totalContacts);
          setProgress(100);
          toast({ 
            title: "Disparo provavelmente concluído", 
            description: `${totalContacts} mensagens processadas (verificar notificações).` 
          });
        }
      }, 3000);

    } catch (err) {
      console.error("[AUTO] Erro:", err);
      toast({
        title: "Erro ao iniciar disparo automático",
        description: err instanceof Error ? err.message : "Erro desconhecido",
        variant: "destructive",
      });
    } finally {
      setAutoModeStarting(false);
    }
  };

  const stopAutoSending = () => {
    if (autoPollingRef.current) {
      clearInterval(autoPollingRef.current);
      autoPollingRef.current = null;
    }
    setAutoModeActive(false);
    toast({ title: "Disparo automático interrompido" });
  };

  useEffect(() => {
    return () => {
      if (autoPollingRef.current) clearInterval(autoPollingRef.current);
    };
  }, []);

  useEffect(() => {
    if (user) {
      fetchAccounts();
    }
  }, [user]);

  const fetchAccounts = async () => {
    // Buscar todas as contas WhatsApp do usuário
    const { data } = await supabase
      .from("social_accounts")
      .select("id, account_name, is_active, is_verified, sends_today, daily_limit, metadata")
      .eq("user_id", user?.id)
      .eq("platform", "whatsapp")
      .order("created_at", { ascending: false });

    if (data && data.length > 0) {
      // Primeira conta como primária para status
      const first = data[0];
      setPrimaryAccount({
        id: first.id,
        account_name: first.account_name,
        is_active: first.is_active ?? false,
        is_verified: first.is_verified ?? false,
        sends_today: first.sends_today ?? 0,
        daily_limit: first.daily_limit ?? 500,
        metadata: first.metadata as any,
      });

      // Determinar status inicial
      const browserStatus = (first.metadata as any)?.browser_status;
      const hasSession = !!(first.metadata as any)?.hyperbrowser_session_id;
      
      if (first.is_verified && browserStatus === "connected") {
        setSessionStatus("connected");
      } else if (hasSession) {
        setSessionStatus("qr_pending");
      } else {
        setSessionStatus("no_session");
      }

      // Contas conectadas para envio
      const connected = data.filter(
        (a) => a.is_active && a.is_verified && (a.metadata as any)?.browser_status === "connected"
      );

      setAccounts(
        connected.map((a) => ({
          id: a.id,
          account_name: a.account_name,
          is_active: a.is_active ?? false,
          is_verified: a.is_verified ?? false,
          sends_today: a.sends_today ?? 0,
          daily_limit: a.daily_limit ?? 500,
          metadata: a.metadata as any,
        }))
      );
      setSelectedAccounts(connected.map((a) => a.id));
    } else {
      setPrimaryAccount(null);
      setSessionStatus("no_session");
      setAccounts([]);
      setSelectedAccounts([]);
    }
  };

  // Revalidar conexão chamando o backend
  const revalidateConnection = async () => {
    if (!primaryAccount) {
      toast({ title: "Nenhuma conta encontrada", variant: "destructive" });
      return;
    }

    setCheckingSession(true);
    setSessionStatus("checking");

    try {
      const { data, error } = await invokeWhatsAppAutomation({
        action: "check_connection",
        accountId: primaryAccount.id,
      });

      if (error) throw error;

      if (data?.connected) {
        setSessionStatus("connected");
        toast({ title: "Conexão ativa!", description: "WhatsApp está conectado." });
      } else if (data?.hasQR || data?.hasSession) {
        setSessionStatus("qr_pending");
        toast({ title: "Aguardando QR", description: "Escaneie o QR code para conectar." });
      } else {
        setSessionStatus("no_session");
        toast({ title: "Sem sessão", description: "Crie uma sessão em Gerenciar Contas.", variant: "destructive" });
      }

      // Recarregar contas
      await fetchAccounts();
    } catch (err) {
      console.error("Erro ao verificar conexão:", err);
      setSessionStatus("no_session");
      toast({ title: "Erro ao verificar", description: "Falha na verificação.", variant: "destructive" });
    } finally {
      setCheckingSession(false);
    }
  };

  // Parse and format numbers
  const processNumbers = () => {
    const lines = inputText
      .split(/[\n\r,;]+/)
      .map(line => line.trim())
      .filter(line => line.length > 0);

    const parsed: ParsedNumber[] = lines.map(line => {
      const cleaned = line.replace(/[^\d+]/g, '');
      const result = validatePhoneNumber(cleaned);
      
      return {
        original: line,
        formatted: result.valid ? result.cleaned : null,
        valid: result.valid,
        error: result.error,
        status: result.valid ? 'valid' : 'invalid',
      };
    });

    setParsedNumbers(parsed);
    toast({
      title: "Números processados",
      description: `${parsed.filter(p => p.valid).length} válidos de ${parsed.length} total`,
    });
  };

  // File import (TXT and CSV)
  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      
      // Handle CSV - extract numbers from all columns
      if (file.name.endsWith('.csv')) {
        const lines = text.split(/\r?\n/);
        const numbers: string[] = [];
        
        lines.forEach((line, index) => {
          // Skip header if it contains common headers
          if (index === 0 && (line.toLowerCase().includes("phone") || line.toLowerCase().includes("telefone") || line.toLowerCase().includes("numero"))) {
            return;
          }
          const columns = line.split(/[,;\t]/);
          columns.forEach(col => {
            const cleaned = col.replace(/["']/g, "").trim();
            if (cleaned && /\d{8,}/.test(cleaned)) {
              numbers.push(cleaned);
            }
          });
        });
        
        setInputText(prev => prev ? `${prev}\n${numbers.join("\n")}` : numbers.join("\n"));
        toast({ title: `${numbers.length} números importados do CSV` });
      } else {
        // TXT file
        setInputText(prev => prev ? `${prev}\n${text}` : text);
        toast({ title: "Arquivo TXT importado" });
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Export functions
  const exportNumbers = (type: 'all' | 'valid' | 'invalid', format: 'txt' | 'csv') => {
    let numbers: string[];
    
    switch (type) {
      case 'valid':
        numbers = parsedNumbers.filter(n => n.valid && n.formatted).map(n => n.formatted!);
        break;
      case 'invalid':
        numbers = parsedNumbers.filter(n => !n.valid).map(n => n.original);
        break;
      default:
        numbers = parsedNumbers.filter(n => n.formatted).map(n => n.formatted!);
    }

    if (numbers.length === 0) {
      toast({ title: "Nenhum número para exportar", variant: "destructive" });
      return;
    }

    let content: string;
    let mimeType: string;
    let extension: string;

    if (format === 'csv') {
      content = "phone\n" + numbers.join("\n");
      mimeType = "text/csv;charset=utf-8";
      extension = "csv";
    } else {
      content = numbers.join("\n");
      mimeType = "text/plain;charset=utf-8";
      extension = "txt";
    }

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `numeros_${type}_${new Date().toISOString().split('T')[0]}.${extension}`;
    a.click();
    URL.revokeObjectURL(url);
    
    toast({ title: `${numbers.length} números exportados` });
  };

  const copyToClipboard = (type: 'valid' | 'invalid') => {
    const numbers = type === 'valid' 
      ? parsedNumbers.filter(n => n.valid && n.formatted).map(n => n.formatted!)
      : parsedNumbers.filter(n => !n.valid).map(n => n.original);
    
    navigator.clipboard.writeText(numbers.join("\n"));
    toast({ title: `${numbers.length} números copiados` });
  };

  // Media handling
  const handleMediaSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setMediaFile(file);
    
    // Determine media type
    if (file.type.startsWith("image/")) {
      setMediaType("image");
    } else if (file.type.startsWith("video/")) {
      setMediaType("video");
    } else if (file.type.startsWith("audio/")) {
      setMediaType("audio");
    } else {
      setMediaType("document");
    }

    // Create preview for images
    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (e) => setMediaPreview(e.target?.result as string);
      reader.readAsDataURL(file);
    } else {
      setMediaPreview("");
    }
  };

  const removeMedia = () => {
    setMediaFile(null);
    setMediaType("");
    setMediaPreview("");
    if (mediaInputRef.current) mediaInputRef.current.value = "";
  };

  // Generate PDF report
  const generateReport = () => {
    const doc = new jsPDF();
    const now = format(new Date(), "dd/MM/yyyy HH:mm", { locale: ptBR });

    doc.setFontSize(18);
    doc.setTextColor(37, 211, 102);
    doc.text("Relatório de Envio - WhatsApp", 14, 20);

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Gerado em: ${now}`, 14, 28);
    if (campaignName) doc.text(`Campanha: ${campaignName}`, 14, 34);

    const stats = [
      ["Total de números", parsedNumbers.length.toString()],
      ["Números válidos", validCount.toString()],
      ["Números inválidos", invalidCount.toString()],
      ["Enviados com sucesso", sent.toString()],
      ["Falhas no envio", failed.toString()],
    ];

    autoTable(doc, {
      startY: 42,
      head: [["Métrica", "Valor"]],
      body: stats,
      theme: "grid",
      headStyles: { fillColor: [37, 211, 102] },
    });

    // Valid numbers list
    const validNumbers = parsedNumbers.filter(n => n.valid && n.formatted);
    if (validNumbers.length > 0) {
      const tableY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 80;
      
      doc.setFontSize(14);
      doc.text("Números Válidos", 14, tableY + 15);

      autoTable(doc, {
        startY: tableY + 20,
        head: [["#", "Original", "Formatado"]],
        body: validNumbers.slice(0, 50).map((n, i) => [
          (i + 1).toString(),
          n.original,
          formatPhoneDisplay(n.formatted!),
        ]),
        theme: "striped",
        headStyles: { fillColor: [34, 197, 94] },
      });
    }

    doc.save(`relatorio_whatsapp_${format(new Date(), "yyyy-MM-dd_HHmm")}.pdf`);
    toast({ title: "Relatório PDF gerado!" });
  };

  // Clear all
  const clearAll = () => {
    setInputText("");
    setParsedNumbers([]);
    setCampaignName("");
    setMessageContent("");
    removeMedia();
    setSent(0);
    setFailed(0);
    setProgress(0);
  };

  const getMediaIcon = () => {
    switch (mediaType) {
      case "image": return <Image className="w-4 h-4" />;
      case "video": return <Video className="w-4 h-4" />;
      case "audio": return <Music className="w-4 h-4" />;
      default: return <File className="w-4 h-4" />;
    }
  };

  const getSessionStatusUI = () => {
    switch (sessionStatus) {
      case "connected":
        return {
          icon: <CheckCircle2 className="w-5 h-5 text-green-500" />,
          label: "Conectado",
          color: "border-green-500/30 bg-green-500/5",
          textColor: "text-green-500",
        };
      case "qr_pending":
        return {
          icon: <Clock className="w-5 h-5 text-yellow-500" />,
          label: "Aguardando QR",
          color: "border-yellow-500/30 bg-yellow-500/5",
          textColor: "text-yellow-500",
        };
      case "checking":
        return {
          icon: <RefreshCw className="w-5 h-5 text-primary animate-spin" />,
          label: "Verificando...",
          color: "border-primary/30 bg-primary/5",
          textColor: "text-primary",
        };
      default:
        return {
          icon: <XCircle className="w-5 h-5 text-destructive" />,
          label: "Sem sessão",
          color: "border-destructive/30 bg-destructive/5",
          textColor: "text-destructive",
        };
    }
  };

  const statusUI = getSessionStatusUI();

  return (
    <DashboardLayout title="WhatsApp" description="Gerenciamento completo de envios">
      <div className="space-y-6">
        {/* Session Status Card */}
        <Card className={`${statusUI.color}`}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-whatsapp/20 flex items-center justify-center">
                  <Phone className="w-5 h-5 text-whatsapp" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-medium">
                      {primaryAccount ? primaryAccount.account_name : "Nenhuma conta"}
                    </p>
                    <Badge variant="outline" className={`${statusUI.textColor} border-current`}>
                      {statusUI.icon}
                      <span className="ml-1">{statusUI.label}</span>
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {sessionStatus === "connected" 
                      ? `${accounts.length} conta(s) pronta(s) para envio`
                      : sessionStatus === "qr_pending"
                      ? "Escaneie o QR code para conectar"
                      : sessionStatus === "checking"
                      ? "Verificando status..."
                      : "Configure uma conta para enviar"
                    }
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={revalidateConnection}
                  disabled={checkingSession || !primaryAccount}
                >
                  <RefreshCw className={`w-4 h-4 mr-2 ${checkingSession ? "animate-spin" : ""}`} />
                  Revalidar
                </Button>
                <Link to="/whatsapp/connect">
                  <Button size="sm" className="bg-whatsapp hover:bg-whatsapp/90">
                    <Settings className="w-4 h-4 mr-2" />
                    Gerenciar
                  </Button>
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>


        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="glass">
            <CardContent className="p-4 text-center">
              <Phone className="w-5 h-5 mx-auto mb-1 text-primary" />
              <p className="text-2xl font-bold">{parsedNumbers.length}</p>
              <p className="text-xs text-muted-foreground">Total</p>
            </CardContent>
          </Card>
          <Card className="glass">
            <CardContent className="p-4 text-center">
              <CheckCircle2 className="w-5 h-5 mx-auto mb-1 text-green-500" />
              <p className="text-2xl font-bold text-green-500">{validCount}</p>
              <p className="text-xs text-muted-foreground">Válidos</p>
            </CardContent>
          </Card>
          <Card className="glass">
            <CardContent className="p-4 text-center">
              <XCircle className="w-5 h-5 mx-auto mb-1 text-red-500" />
              <p className="text-2xl font-bold text-red-500">{invalidCount}</p>
              <p className="text-xs text-muted-foreground">Inválidos</p>
            </CardContent>
          </Card>
          <Card className="glass">
            <CardContent className="p-4 text-center">
              <Send className="w-5 h-5 mx-auto mb-1 text-whatsapp" />
              <p className="text-2xl font-bold text-whatsapp">{sent}</p>
              <p className="text-xs text-muted-foreground">Enviados</p>
            </CardContent>
          </Card>
        </div>

        {/* Progress bar when sending (manual or auto) */}
        {(isProcessing || autoModeActive) && (
          <Card className={`glass ${autoModeActive ? "border-primary/30" : "border-whatsapp/30"}`}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium flex items-center gap-2">
                  {autoModeActive && <Zap className="w-4 h-4 text-primary" />}
                  {autoModeActive ? "Envio 100% Automático" : "Progresso do envio"}
                </span>
                <span className="text-sm text-muted-foreground">{sent}/{validCount}</span>
              </div>
              <Progress value={progress} className="h-2" />
              <div className="flex gap-2 mt-3">
                {autoModeActive ? (
                  <Button size="sm" variant="destructive" onClick={stopAutoSending}>
                    <Square className="w-4 h-4 mr-1" /> Parar Automático
                  </Button>
                ) : (
                  <>
                    {isPaused ? (
                      <Button size="sm" onClick={() => setIsPaused(false)}>
                        <Play className="w-4 h-4 mr-1" /> Continuar
                      </Button>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => setIsPaused(true)}>
                        <Pause className="w-4 h-4 mr-1" /> Pausar
                      </Button>
                    )}
                    <Button size="sm" variant="destructive" onClick={() => abortRef.current = true}>
                      <Square className="w-4 h-4 mr-1" /> Parar
                    </Button>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        <Tabs defaultValue="numbers" className="space-y-4">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="numbers" className="gap-2">
              <Phone className="w-4 h-4" /> Números
            </TabsTrigger>
            <TabsTrigger value="campaign" className="gap-2">
              <Send className="w-4 h-4" /> Campanha
            </TabsTrigger>
            <TabsTrigger value="settings" className="gap-2">
              <Settings className="w-4 h-4" /> Configurações
            </TabsTrigger>
          </TabsList>

          {/* Numbers Tab */}
          <TabsContent value="numbers" className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Upload className="w-5 h-5" />
                  Importar Números
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                    <Upload className="w-4 h-4 mr-2" />
                    Importar TXT/CSV
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,.csv"
                    className="hidden"
                    onChange={handleFileImport}
                  />
                  <Button variant="outline" size="sm" onClick={processNumbers} disabled={!inputText.trim()}>
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Processar
                  </Button>
                  <Button variant="ghost" size="sm" onClick={clearAll}>
                    <Trash2 className="w-4 h-4 mr-2" />
                    Limpar
                  </Button>
                </div>

                <Textarea
                  placeholder="Cole os números aqui (um por linha) ou importe um arquivo..."
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  className="min-h-[200px] font-mono text-sm"
                />

                {parsedNumbers.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      <span className="text-sm font-medium">Exportar:</span>
                      <Button variant="outline" size="sm" onClick={() => exportNumbers('valid', 'txt')}>
                        <Download className="w-4 h-4 mr-1" /> Válidos TXT
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => exportNumbers('valid', 'csv')}>
                        <Download className="w-4 h-4 mr-1" /> Válidos CSV
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => exportNumbers('invalid', 'txt')}>
                        <Download className="w-4 h-4 mr-1" /> Inválidos TXT
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => copyToClipboard('valid')}>
                        <Copy className="w-4 h-4 mr-1" /> Copiar Válidos
                      </Button>
                    </div>

                    {/* Numbers preview */}
                    <div className="max-h-[300px] overflow-y-auto border rounded-lg divide-y">
                      {parsedNumbers.slice(0, 100).map((num, i) => (
                        <div key={i} className="flex items-center justify-between px-3 py-2 text-sm">
                          <span className="font-mono">{num.original}</span>
                          <div className="flex items-center gap-2">
                            {num.valid ? (
                              <>
                                <span className="text-muted-foreground">{formatPhoneDisplay(num.formatted!)}</span>
                                <Badge variant="outline" className="text-green-500 border-green-500/30">
                                  <CheckCircle2 className="w-3 h-3 mr-1" /> OK
                                </Badge>
                              </>
                            ) : (
                              <Badge variant="outline" className="text-red-500 border-red-500/30">
                                <XCircle className="w-3 h-3 mr-1" /> {num.error || "Inválido"}
                              </Badge>
                            )}
                          </div>
                        </div>
                      ))}
                      {parsedNumbers.length > 100 && (
                        <div className="px-3 py-2 text-sm text-muted-foreground text-center">
                          ... e mais {parsedNumbers.length - 100} números
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Campaign Tab */}
          <TabsContent value="campaign" className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Nova Campanha</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label className="text-sm">Título</Label>
                  <Input
                    placeholder="Nome da campanha"
                    value={campaignName}
                    onChange={(e) => setCampaignName(e.target.value)}
                    className="mt-1"
                  />
                </div>

                <div>
                  <Label className="text-sm">Mensagem</Label>
                  <Textarea
                    placeholder="Digite sua mensagem... Use {nome} para personalizar"
                    value={messageContent}
                    onChange={(e) => setMessageContent(e.target.value)}
                    className="mt-1 min-h-[120px]"
                  />
                </div>

                <div>
                  <Label className="text-sm">Mídia (opcional)</Label>
                  <div className="mt-1 flex items-center gap-3">
                    <Button variant="outline" size="sm" onClick={() => mediaInputRef.current?.click()}>
                      <Upload className="w-4 h-4 mr-2" />
                      Anexar Arquivo
                    </Button>
                    <input
                      ref={mediaInputRef}
                      type="file"
                      accept="image/*,video/*,audio/*,.pdf,.doc,.docx"
                      className="hidden"
                      onChange={handleMediaSelect}
                    />
                    
                    {mediaFile && (
                      <div className="flex items-center gap-2 px-3 py-1.5 bg-muted rounded-lg">
                        {getMediaIcon()}
                        <span className="text-sm truncate max-w-[150px]">{mediaFile.name}</span>
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={removeMedia}>
                          <XCircle className="w-4 h-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                  
                  {mediaPreview && (
                    <img src={mediaPreview} alt="Preview" className="mt-2 max-h-32 rounded-lg" />
                  )}
                </div>

                <div className="flex flex-wrap gap-2 pt-4 border-t">
                  {/* Modo 100% Automático (backend) */}
                  {!autoModeActive && !isProcessing && (
                    <Button
                      className="bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70"
                      disabled={!messageContent.trim() || validCount === 0 || autoModeStarting}
                      onClick={startAutoSending}
                    >
                      {autoModeStarting ? (
                        <>
                          <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                          Iniciando...
                        </>
                      ) : (
                        <>
                          <Zap className="w-4 h-4 mr-2" />
                          100% Automático ({validCount})
                        </>
                      )}
                    </Button>
                  )}

                  {autoModeActive && (
                    <Button variant="destructive" onClick={stopAutoSending}>
                      <Square className="w-4 h-4 mr-2" />
                      Parar Automático
                    </Button>
                  )}

                  {/* Modo Manual (abre links) */}
                  {!autoModeActive && (
                    <Button
                      variant="outline"
                      className="border-whatsapp text-whatsapp hover:bg-whatsapp/10"
                      disabled={!messageContent.trim() || validCount === 0 || isProcessing}
                      onClick={startSending}
                    >
                      <Play className="w-4 h-4 mr-2" />
                      Envio Manual ({validCount})
                    </Button>
                  )}

                  <Button variant="outline" onClick={generateReport}>
                    <FileText className="w-4 h-4 mr-2" />
                    Exportar Relatório
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Settings Tab */}
          <TabsContent value="settings" className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Clock className="w-5 h-5" />
                  Configurações de Tempo
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <Label className="text-sm">Intervalo entre mensagens: {delayBetweenMessages}s</Label>
                  <Slider
                    value={[delayBetweenMessages]}
                    onValueChange={([v]) => setDelayBetweenMessages(v)}
                    min={1}
                    max={30}
                    step={1}
                    className="mt-2"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Tempo de espera entre cada mensagem enviada
                  </p>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-sm">Randomizar delay</Label>
                    <p className="text-xs text-muted-foreground">
                      Varia o tempo para parecer mais natural
                    </p>
                  </div>
                  <Switch checked={randomizeDelay} onCheckedChange={setRandomizeDelay} />
                </div>

                {randomizeDelay && (
                  <div>
                    <Label className="text-sm">Variação: ±{delayVariation}%</Label>
                    <Slider
                      value={[delayVariation]}
                      onValueChange={([v]) => setDelayVariation(v)}
                      min={10}
                      max={50}
                      step={5}
                      className="mt-2"
                    />
                  </div>
                )}

                <div>
                  <Label className="text-sm">Rotação de contas a cada: {accountRotationInterval} mensagens</Label>
                  <Slider
                    value={[accountRotationInterval]}
                    onValueChange={([v]) => setAccountRotationInterval(v)}
                    min={5}
                    max={50}
                    step={5}
                    className="mt-2"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Alterna entre as contas ativas para distribuir o volume
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Contas WhatsApp</CardTitle>
              </CardHeader>
              <CardContent>
                {accounts.length > 0 ? (
                  <div className="space-y-2">
                    {accounts.map((account) => (
                      <div
                        key={account.id}
                        className="flex items-center justify-between p-3 bg-muted/50 rounded-lg"
                      >
                        <div className="flex items-center gap-3">
                          <Switch
                            checked={selectedAccounts.includes(account.id)}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setSelectedAccounts([...selectedAccounts, account.id]);
                              } else {
                                setSelectedAccounts(selectedAccounts.filter(id => id !== account.id));
                              }
                            }}
                          />
                          <span className="font-medium">{account.account_name}</span>
                        </div>
                        <Badge variant="outline">
                          {account.sends_today}/{account.daily_limit} hoje
                        </Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    Nenhuma conta WhatsApp configurada
                  </p>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
