import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { useWhatsAppLocalSession, LocalWhatsAppSession } from "@/hooks/useWhatsAppLocalSession";
import { WhatsAppExtensionGuide } from "@/components/WhatsAppExtensionGuide";
import { 
  Plus, 
  RefreshCw, 
  Trash2, 
  Smartphone, 
  Wifi, 
  WifiOff,
  QrCode,
  Loader2,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Search,
  Send,
  MessageSquare,
  Save,
  HardDrive,
  Users,
} from "lucide-react";
import { WhatsAppBulkSender } from "@/components/WhatsAppBulkSender";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface WhatsAppAccount {
  id: string;
  account_name: string;
  is_active: boolean;
  is_verified: boolean;
  metadata: {
    session_id?: string;
    live_url?: string;
    status?: "waiting_qr" | "connected" | "disconnected" | "loading" | "error";
    connected_at?: string;
  } | null;
  created_at: string;
  sends_today?: number;
  sends_this_hour?: number;
}

interface ValidationResult {
  phone: string;
  valid: boolean;
  error?: string;
}

export default function WhatsAppPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  
  // Local session storage hook
  const { 
    localSessions, 
    saveSession, 
    markConnected, 
    markDisconnected,
    removeSession, 
    clearAllSessions 
  } = useWhatsAppLocalSession(user?.id);
  
  // Accounts state
  const [accounts, setAccounts] = useState<WhatsAppAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [newAccountName, setNewAccountName] = useState("");
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [saveAccountName, setSaveAccountName] = useState("");
  const [saveAccountPhone, setSaveAccountPhone] = useState("");
  
  // Validation state
  const [validationNumbers, setValidationNumbers] = useState("");
  const [validating, setValidating] = useState(false);
  const [validationResults, setValidationResults] = useState<ValidationResult[]>([]);
  const [selectedAccountForValidation, setSelectedAccountForValidation] = useState<string>("");
  const [validationProgress, setValidationProgress] = useState(0);
  
  // Send state
  const [sendPhone, setSendPhone] = useState("");
  const [sendMessage, setSendMessage] = useState("");
  const [selectedAccountForSend, setSelectedAccountForSend] = useState<string>("");
  const [sending, setSending] = useState(false);
  const [sendLog, setSendLog] = useState<Array<{ phone: string; success: boolean; error?: string; time: string }>>([]);
  
  // Combine local sessions as connected accounts
  const connectedLocalSessions = localSessions.filter(s => s.isConnected);
  const connectedAccounts = accounts.filter(a => a.is_active);

  useEffect(() => {
    if (user) {
      fetchAccounts();
    }
  }, [user]);

  const fetchAccounts = async () => {
    try {
      const { data, error } = await supabase.functions.invoke("whatsapp-v2", {
        body: { action: "list_accounts" },
      });

      if (error) throw error;
      setAccounts(data.accounts || []);
      
      // Auto-select first connected account
      const connected = (data.accounts || []).filter((a: WhatsAppAccount) => a.is_active);
      if (connected.length > 0) {
        if (!selectedAccountForValidation) setSelectedAccountForValidation(connected[0].id);
        if (!selectedAccountForSend) setSelectedAccountForSend(connected[0].id);
      }
    } catch (err) {
      console.error("Erro ao buscar contas:", err);
      toast({
        title: "Erro",
        description: "Não foi possível carregar as contas",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCreateAccount = () => {
    // Open WhatsApp Web directly
    window.open("https://web.whatsapp.com", "_blank", "width=1200,height=800");
    toast({
      title: "WhatsApp Web aberto",
      description: "Escaneie o QR Code e depois salve a sessão localmente.",
    });
    setShowAddDialog(false);
    setNewAccountName("");
    // Show save dialog after a short delay
    setTimeout(() => setShowSaveDialog(true), 2000);
  };

  const handleSaveLocalSession = () => {
    if (!saveAccountName.trim()) {
      toast({ title: "Informe um nome para a sessão", variant: "destructive" });
      return;
    }

    saveSession({
      name: saveAccountName.trim(),
      phone: saveAccountPhone.trim() || undefined,
      isConnected: true,
    });

    toast({
      title: "Sessão salva!",
      description: "A sessão foi salva localmente no navegador.",
    });

    setShowSaveDialog(false);
    setSaveAccountName("");
    setSaveAccountPhone("");
  };

  const handleOpenLocalSession = (session: LocalWhatsAppSession) => {
    window.open("https://web.whatsapp.com", "_blank", "width=1200,height=800");
    toast({
      title: "WhatsApp Web aberto",
      description: `Sessão "${session.name}" - verifique se ainda está conectado.`,
    });
  };

  const handleToggleLocalConnection = (session: LocalWhatsAppSession) => {
    if (session.isConnected) {
      markDisconnected(session.id);
      toast({ title: "Marcado como desconectado" });
    } else {
      markConnected(session.id);
      toast({ title: "Marcado como conectado" });
    }
  };

  const handleDeleteLocalSession = (session: LocalWhatsAppSession) => {
    if (!confirm(`Remover a sessão "${session.name}"?`)) return;
    removeSession(session.id);
    toast({ title: "Sessão removida" });
  };

  const handleDisconnect = async (account: WhatsAppAccount) => {
    try {
      const { data, error } = await supabase.functions.invoke("whatsapp-v2", {
        body: { action: "close_session", accountId: account.id },
      });

      if (error) throw error;

      toast({ title: "Desconectado", description: "Sessão encerrada." });
      fetchAccounts();
    } catch (err) {
      toast({
        title: "Erro",
        description: err instanceof Error ? err.message : "Erro ao desconectar",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (account: WhatsAppAccount) => {
    if (!confirm(`Deletar a conta "${account.account_name}"?`)) return;

    try {
      if (account.metadata?.session_id) {
        await supabase.functions.invoke("whatsapp-v2", {
          body: { action: "close_session", accountId: account.id },
        });
      }

      const { error } = await supabase
        .from("social_accounts")
        .delete()
        .eq("id", account.id);

      if (error) throw error;

      toast({ title: "Conta deletada" });
      fetchAccounts();
    } catch (err) {
      toast({
        title: "Erro",
        description: err instanceof Error ? err.message : "Erro ao deletar",
        variant: "destructive",
      });
    }
  };

  const handleCleanupAll = async () => {
    if (!confirm("Isso vai deletar todas as contas e sessões locais. Continuar?")) return;

    try {
      // Delete all WhatsApp accounts from DB
      const { error } = await supabase
        .from("social_accounts")
        .delete()
        .eq("user_id", user?.id)
        .eq("platform", "whatsapp");

      if (error) throw error;

      // Clear local sessions
      clearAllSessions();

      toast({
        title: "Limpeza concluída",
        description: "Todas as contas e sessões foram removidas.",
      });

      fetchAccounts();
    } catch (err) {
      toast({
        title: "Erro ao limpar",
        description: err instanceof Error ? err.message : "Erro desconhecido",
        variant: "destructive",
      });
    }
  };

  // ==================== VALIDATION ====================
  const handleValidateNumbers = async () => {
    if (!selectedAccountForValidation) {
      toast({ title: "Selecione uma conta conectada", variant: "destructive" });
      return;
    }

    const phones = validationNumbers
      .split(/[\n,;]/)
      .map(p => p.trim())
      .filter(p => p.length > 0);

    if (phones.length === 0) {
      toast({ title: "Informe pelo menos um número", variant: "destructive" });
      return;
    }

    setValidating(true);
    setValidationResults([]);
    setValidationProgress(0);

    try {
      // Validate in batches of 10
      const batchSize = 10;
      const allResults: ValidationResult[] = [];

      for (let i = 0; i < phones.length; i += batchSize) {
        const batch = phones.slice(i, i + batchSize);
        
        const { data, error } = await supabase.functions.invoke("whatsapp-v2", {
          body: { 
            action: "validate_numbers", 
            accountId: selectedAccountForValidation,
            phones: batch,
          },
        });

        if (error) throw error;

        if (data.results) {
          allResults.push(...data.results);
          setValidationResults([...allResults]);
        }

        setValidationProgress(Math.min(100, ((i + batchSize) / phones.length) * 100));
      }

      const validCount = allResults.filter(r => r.valid).length;
      toast({
        title: "Validação concluída",
        description: `${validCount}/${allResults.length} números válidos`,
      });
    } catch (err) {
      toast({
        title: "Erro na validação",
        description: err instanceof Error ? err.message : "Erro desconhecido",
        variant: "destructive",
      });
    } finally {
      setValidating(false);
      setValidationProgress(100);
    }
  };

  // ==================== SEND MESSAGE ====================
  const handleSendMessage = async () => {
    if (!sendPhone.trim() || !sendMessage.trim()) {
      toast({ title: "Informe o número e a mensagem", variant: "destructive" });
      return;
    }

    setSending(true);

    // Clean phone number
    const cleanPhone = sendPhone.trim().replace(/\D/g, "");
    const encodedMessage = encodeURIComponent(sendMessage.trim());
    
    // Open WhatsApp Web with autosend parameter for the extension
    const waUrl = `https://web.whatsapp.com/send?phone=${cleanPhone}&text=${encodedMessage}&autosend=true`;
    window.open(waUrl, "_blank", "width=1200,height=800");

    const logEntry = {
      phone: sendPhone,
      success: true,
      time: new Date().toLocaleTimeString(),
    };

    setSendLog(prev => [logEntry, ...prev].slice(0, 50));

    toast({ 
      title: "Mensagem enviada!", 
      description: "A extensão enviará automaticamente. Se não instalou, clique em Enviar manualmente.",
    });
    
    setSendPhone("");
    setSendMessage("");
    setSending(false);
  };

  const getStatusBadge = (account: WhatsAppAccount) => {
    const status = account.metadata?.status || (account.is_active ? "connected" : "disconnected");
    
    switch (status) {
      case "connected":
        return <Badge className="bg-whatsapp text-white"><Wifi className="w-3 h-3 mr-1" /> Online</Badge>;
      case "waiting_qr":
        return <Badge variant="outline" className="border-yellow-500 text-yellow-500"><QrCode className="w-3 h-3 mr-1" /> Aguardando QR</Badge>;
      case "loading":
        return <Badge variant="outline"><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Carregando</Badge>;
      case "error":
        return <Badge variant="destructive"><AlertCircle className="w-3 h-3 mr-1" /> Erro</Badge>;
      default:
        return <Badge variant="secondary"><WifiOff className="w-3 h-3 mr-1" /> Offline</Badge>;
    }
  };

  if (loading) {
    return (
      <DashboardLayout title="WhatsApp" description="Gerenciar conexões WhatsApp">
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-whatsapp" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="WhatsApp" description="Conexões, Validação e Disparo">
      <Tabs defaultValue="connections" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4 max-w-lg">
          <TabsTrigger value="connections" className="gap-2">
            <Smartphone className="w-4 h-4" /> Conexões
          </TabsTrigger>
          <TabsTrigger value="validation" className="gap-2">
            <Search className="w-4 h-4" /> Validação
          </TabsTrigger>
          <TabsTrigger value="send" className="gap-2">
            <Send className="w-4 h-4" /> Enviar
          </TabsTrigger>
          <TabsTrigger value="bulk" className="gap-2">
            <Users className="w-4 h-4" /> Em Massa
          </TabsTrigger>
        </TabsList>

        {/* ==================== CONNECTIONS TAB ==================== */}
        <TabsContent value="connections" className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-foreground">Suas Sessões</h2>
              <p className="text-muted-foreground">
                {localSessions.length} sessão local • {connectedLocalSessions.length} conectada{connectedLocalSessions.length !== 1 ? "s" : ""}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <Button variant="outline" onClick={() => setShowSaveDialog(true)}>
                <Save className="w-4 h-4 mr-2" /> Salvar Sessão
              </Button>
              <Button variant="destructive" onClick={handleCleanupAll}>
                <Trash2 className="w-4 h-4 mr-2" /> Limpar tudo
              </Button>
              <Button onClick={() => setShowAddDialog(true)} className="bg-whatsapp hover:bg-whatsapp/90">
                <Plus className="w-4 h-4 mr-2" /> Nova Conexão
              </Button>
            </div>
          </div>

          {/* Local Sessions */}
          {localSessions.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-muted-foreground" />
                <h3 className="font-medium text-foreground">Sessões Salvas Localmente</h3>
              </div>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {localSessions.map((session) => (
                  <Card key={session.id} className="relative overflow-hidden">
                    <div className={`absolute top-0 left-0 right-0 h-1 ${session.isConnected ? "bg-whatsapp" : "bg-muted"}`} />
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center ${session.isConnected ? "bg-whatsapp/20" : "bg-muted"}`}>
                            <HardDrive className={`w-5 h-5 ${session.isConnected ? "text-whatsapp" : "text-muted-foreground"}`} />
                          </div>
                          <div>
                            <CardTitle className="text-base">{session.name}</CardTitle>
                            {session.isConnected ? (
                              <Badge className="bg-whatsapp text-white"><Wifi className="w-3 h-3 mr-1" /> Online</Badge>
                            ) : (
                              <Badge variant="secondary"><WifiOff className="w-3 h-3 mr-1" /> Offline</Badge>
                            )}
                          </div>
                        </div>
                      </div>
                      {session.phone && (
                        <p className="text-xs text-muted-foreground mt-2 font-mono">{session.phone}</p>
                      )}
                      {session.lastActivityAt && (
                        <p className="text-xs text-muted-foreground">
                          Última atividade: {new Date(session.lastActivityAt).toLocaleString("pt-BR")}
                        </p>
                      )}
                    </CardHeader>
                    <CardContent>
                      <div className="flex gap-2 mt-2">
                        <Button 
                          variant="outline" 
                          size="sm" 
                          onClick={() => handleOpenLocalSession(session)}
                          className="flex-1"
                        >
                          <ExternalLink className="w-4 h-4 mr-1" /> Abrir
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => handleToggleLocalConnection(session)}
                        >
                          {session.isConnected ? <WifiOff className="w-4 h-4" /> : <Wifi className="w-4 h-4" />}
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => handleDeleteLocalSession(session)}
                          className="text-destructive hover:text-destructive hover:bg-destructive/10"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {localSessions.length === 0 && (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <HardDrive className="w-16 h-16 text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">Nenhuma sessão salva</h3>
                <p className="text-muted-foreground mb-4 text-center max-w-md">
                  Conecte ao WhatsApp Web e salve a sessão localmente para acesso rápido.
                  A sessão fica salva no seu navegador.
                </p>
                <Button onClick={() => setShowAddDialog(true)} className="bg-whatsapp hover:bg-whatsapp/90">
                  <Plus className="w-4 h-4 mr-2" /> Conectar WhatsApp
                </Button>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ==================== VALIDATION TAB ==================== */}
        <TabsContent value="validation" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Search className="w-5 h-5" /> Validar Números
              </CardTitle>
              <CardDescription>
                Verifique se os números estão registrados no WhatsApp
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium">Conta para validação</label>
                <Select value={selectedAccountForValidation} onValueChange={setSelectedAccountForValidation}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Selecione uma conta conectada" />
                  </SelectTrigger>
                  <SelectContent>
                    {connectedAccounts.map((acc) => (
                      <SelectItem key={acc.id} value={acc.id}>
                        {acc.account_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium">Números (um por linha ou separados por vírgula)</label>
                <Textarea
                  placeholder="+5511999999999&#10;+5521988888888&#10;+5531977777777"
                  value={validationNumbers}
                  onChange={(e) => setValidationNumbers(e.target.value)}
                  className="mt-1 min-h-[120px] font-mono text-sm"
                />
              </div>

              {validating && (
                <div className="space-y-2">
                  <Progress value={validationProgress} className="h-2" />
                  <p className="text-sm text-muted-foreground text-center">
                    Validando... {Math.round(validationProgress)}%
                  </p>
                </div>
              )}

              <Button 
                onClick={handleValidateNumbers} 
                disabled={validating || !selectedAccountForValidation}
                className="w-full bg-whatsapp hover:bg-whatsapp/90"
              >
                {validating ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Validando...</>
                ) : (
                  <><Search className="w-4 h-4 mr-2" /> Validar Números</>
                )}
              </Button>

              {validationResults.length > 0 && (
                <div className="mt-4">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-medium">Resultados</h4>
                    <div className="flex gap-2 text-sm">
                      <Badge className="bg-green-500/20 text-green-500">
                        {validationResults.filter(r => r.valid).length} válidos
                      </Badge>
                      <Badge className="bg-red-500/20 text-red-500">
                        {validationResults.filter(r => !r.valid).length} inválidos
                      </Badge>
                    </div>
                  </div>
                  <ScrollArea className="h-[200px] border rounded-md p-2">
                    {validationResults.map((result, idx) => (
                      <div key={idx} className="flex items-center justify-between py-1 border-b last:border-0">
                        <span className="font-mono text-sm">{result.phone}</span>
                        {result.valid ? (
                          <Badge variant="outline" className="border-green-500 text-green-500">
                            <CheckCircle2 className="w-3 h-3 mr-1" /> Válido
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="border-red-500 text-red-500">
                            <XCircle className="w-3 h-3 mr-1" /> Inválido
                          </Badge>
                        )}
                      </div>
                    ))}
                  </ScrollArea>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ==================== SEND TAB ==================== */}
        <TabsContent value="send" className="space-y-6">
          {/* Extension Install Banner */}
          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-full bg-primary/10">
                    <Send className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium">Envio Automático</p>
                    <p className="text-sm text-muted-foreground">
                      Instale a extensão para enviar mensagens automaticamente
                    </p>
                  </div>
                </div>
                <WhatsAppExtensionGuide />
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare className="w-5 h-5" /> Enviar Mensagem
                </CardTitle>
                <CardDescription>
                  Envie uma mensagem de teste para um número
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm font-medium">Conta para envio</label>
                  <Select value={selectedAccountForSend} onValueChange={setSelectedAccountForSend}>
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Selecione uma conta conectada" />
                    </SelectTrigger>
                    <SelectContent>
                      {connectedAccounts.map((acc) => (
                        <SelectItem key={acc.id} value={acc.id}>
                          {acc.account_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-sm font-medium">Número (com código do país)</label>
                  <Input
                    placeholder="+5511999999999"
                    value={sendPhone}
                    onChange={(e) => setSendPhone(e.target.value)}
                    className="mt-1 font-mono"
                  />
                </div>

                <div>
                  <label className="text-sm font-medium">Mensagem</label>
                  <Textarea
                    placeholder="Digite sua mensagem..."
                    value={sendMessage}
                    onChange={(e) => setSendMessage(e.target.value)}
                    className="mt-1 min-h-[100px]"
                  />
                </div>

                <Button 
                  onClick={handleSendMessage} 
                  disabled={sending || !selectedAccountForSend}
                  className="w-full bg-whatsapp hover:bg-whatsapp/90"
                >
                  {sending ? (
                    <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Enviando...</>
                  ) : (
                    <><Send className="w-4 h-4 mr-2" /> Enviar Mensagem</>
                  )}
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Log de Envios</CardTitle>
                <CardDescription>Últimos envios realizados</CardDescription>
              </CardHeader>
              <CardContent>
                {sendLog.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Send className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p>Nenhum envio ainda</p>
                  </div>
                ) : (
                  <ScrollArea className="h-[280px]">
                    {sendLog.map((log, idx) => (
                      <div key={idx} className="flex items-center justify-between py-2 border-b last:border-0">
                        <div>
                          <p className="font-mono text-sm">{log.phone}</p>
                          <p className="text-xs text-muted-foreground">{log.time}</p>
                        </div>
                        {log.success ? (
                          <Badge className="bg-green-500/20 text-green-500">
                            <CheckCircle2 className="w-3 h-3 mr-1" /> Enviado
                          </Badge>
                        ) : (
                          <Badge className="bg-red-500/20 text-red-500">
                            <XCircle className="w-3 h-3 mr-1" /> Falha
                          </Badge>
                        )}
                      </div>
                    ))}
                  </ScrollArea>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ==================== BULK SEND TAB ==================== */}
        <TabsContent value="bulk" className="space-y-6">
          {/* Extension Install Banner */}
          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-full bg-primary/10">
                    <Users className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium">Envio em Massa</p>
                    <p className="text-sm text-muted-foreground">
                      Importe números de um arquivo TXT e envie mensagens automaticamente
                    </p>
                  </div>
                </div>
                <WhatsAppExtensionGuide />
              </div>
            </CardContent>
          </Card>

          <WhatsAppBulkSender />
        </TabsContent>
      </Tabs>

      {/* Open WhatsApp Web Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Abrir WhatsApp Web</DialogTitle>
            <DialogDescription>
              Você será redirecionado para web.whatsapp.com. Escaneie o QR Code para conectar.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>
              Cancelar
            </Button>
            <Button onClick={handleCreateAccount} className="bg-whatsapp hover:bg-whatsapp/90">
              <ExternalLink className="w-4 h-4 mr-2" />
              Abrir WhatsApp Web
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Save Local Session Dialog */}
      <Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Save className="w-5 h-5" /> Salvar Sessão Localmente
            </DialogTitle>
            <DialogDescription>
              Salve sua sessão do WhatsApp Web para acesso rápido. A sessão fica armazenada no seu navegador.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <label className="text-sm font-medium">Nome da sessão *</label>
              <Input
                placeholder="Ex: Meu WhatsApp Principal"
                value={saveAccountName}
                onChange={(e) => setSaveAccountName(e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Número (opcional)</label>
              <Input
                placeholder="+55 11 99999-9999"
                value={saveAccountPhone}
                onChange={(e) => setSaveAccountPhone(e.target.value)}
                className="mt-1 font-mono"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Ajuda a identificar qual conta está conectada.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSaveDialog(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSaveLocalSession} className="bg-whatsapp hover:bg-whatsapp/90">
              <Save className="w-4 h-4 mr-2" />
              Salvar Sessão
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
