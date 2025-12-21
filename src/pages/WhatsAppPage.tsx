import { useState, useEffect, useRef } from "react";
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
} from "lucide-react";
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
  
  // Accounts state
  const [accounts, setAccounts] = useState<WhatsAppAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newAccountName, setNewAccountName] = useState("");
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [connectingAccount, setConnectingAccount] = useState<WhatsAppAccount | null>(null);
  const [liveUrl, setLiveUrl] = useState<string | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  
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
  
  const statusPollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const connectedAccounts = accounts.filter(a => a.is_active);

  useEffect(() => {
    if (user) {
      fetchAccounts();
    }
    return () => {
      if (statusPollingRef.current) {
        clearInterval(statusPollingRef.current);
      }
    };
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

  const handleCreateAccount = async () => {
    if (!newAccountName.trim()) {
      toast({ title: "Nome obrigatório", variant: "destructive" });
      return;
    }

    setCreating(true);
    try {
      const { data, error } = await supabase.functions.invoke("whatsapp-v2", {
        body: { action: "create_session", accountName: newAccountName.trim() },
      });

      if (error) throw error;

      if (data.success) {
        setShowAddDialog(false);
        setNewAccountName("");
        setConnectingAccount(data.account);
        setLiveUrl(data.liveUrl);
        startStatusPolling(data.account.id);
        
        toast({
          title: "Sessão criada!",
          description: "Escaneie o QR code no navegador que abrirá.",
        });

        fetchAccounts();
      } else {
        throw new Error(data.error);
      }
    } catch (err) {
      toast({
        title: "Erro",
        description: err instanceof Error ? err.message : "Erro ao criar conta",
        variant: "destructive",
      });
    } finally {
      setCreating(false);
    }
  };

  const startStatusPolling = (accountId: string) => {
    if (statusPollingRef.current) {
      clearInterval(statusPollingRef.current);
    }

    statusPollingRef.current = setInterval(async () => {
      await checkAccountStatus(accountId);
    }, 5000);
  };

  const checkAccountStatus = async (accountId: string) => {
    setCheckingStatus(true);
    try {
      const { data, error } = await supabase.functions.invoke("whatsapp-v2", {
        body: { action: "get_status", accountId },
      });

      if (error) throw error;

      if (data.status === "connected") {
        if (statusPollingRef.current) {
          clearInterval(statusPollingRef.current);
          statusPollingRef.current = null;
        }
        setConnectingAccount(null);
        setLiveUrl(null);
        
        toast({
          title: "Conectado!",
          description: "WhatsApp conectado com sucesso.",
        });
        
        fetchAccounts();
      } else if (data.liveUrl) {
        setLiveUrl(data.liveUrl);
      }
    } catch (err) {
      console.error("Erro ao verificar status:", err);
    } finally {
      setCheckingStatus(false);
    }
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
    if (!confirm("Isso vai encerrar sessões e deletar todas as contas WhatsApp antigas. Continuar?")) return;

    try {
      const { data, error } = await supabase.functions.invoke("whatsapp-v2", {
        body: { action: "cleanup_all" },
      });

      if (error) throw error;

      toast({
        title: "Limpeza concluída",
        description: `Sessões fechadas: ${data?.sessionsClosed ?? 0} • Contas removidas: ${data?.accountsDeleted ?? 0}`,
      });

      setConnectingAccount(null);
      setLiveUrl(null);

      if (statusPollingRef.current) {
        clearInterval(statusPollingRef.current);
        statusPollingRef.current = null;
      }

      fetchAccounts();
    } catch (err) {
      toast({
        title: "Erro ao limpar",
        description: err instanceof Error ? err.message : "Erro desconhecido",
        variant: "destructive",
      });
    }
  };

  const openLiveView = () => {
    if (liveUrl) {
      window.open(liveUrl, "_blank", "width=1200,height=800");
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
    if (!selectedAccountForSend) {
      toast({ title: "Selecione uma conta conectada", variant: "destructive" });
      return;
    }

    if (!sendPhone.trim() || !sendMessage.trim()) {
      toast({ title: "Informe o número e a mensagem", variant: "destructive" });
      return;
    }

    setSending(true);

    try {
      const { data, error } = await supabase.functions.invoke("whatsapp-v2", {
        body: { 
          action: "send_message", 
          accountId: selectedAccountForSend,
          phone: sendPhone.trim(),
          message: sendMessage.trim(),
        },
      });

      if (error) throw error;

      const logEntry = {
        phone: sendPhone,
        success: data.success,
        error: data.error,
        time: new Date().toLocaleTimeString(),
      };

      setSendLog(prev => [logEntry, ...prev].slice(0, 50));

      if (data.success) {
        toast({ title: "Mensagem enviada!" });
        setSendPhone("");
        setSendMessage("");
      } else {
        toast({
          title: "Falha no envio",
          description: data.error,
          variant: "destructive",
        });
      }
    } catch (err) {
      toast({
        title: "Erro ao enviar",
        description: err instanceof Error ? err.message : "Erro desconhecido",
        variant: "destructive",
      });
    } finally {
      setSending(false);
    }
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
        <TabsList className="grid w-full grid-cols-3 max-w-md">
          <TabsTrigger value="connections" className="gap-2">
            <Smartphone className="w-4 h-4" /> Conexões
          </TabsTrigger>
          <TabsTrigger value="validation" className="gap-2" disabled={connectedAccounts.length === 0}>
            <Search className="w-4 h-4" /> Validação
          </TabsTrigger>
          <TabsTrigger value="send" className="gap-2" disabled={connectedAccounts.length === 0}>
            <Send className="w-4 h-4" /> Enviar
          </TabsTrigger>
        </TabsList>

        {/* ==================== CONNECTIONS TAB ==================== */}
        <TabsContent value="connections" className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-foreground">Suas Contas</h2>
              <p className="text-muted-foreground">
                {accounts.length} conta{accounts.length !== 1 ? "s" : ""} • {connectedAccounts.length} online
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <Button variant="outline" onClick={fetchAccounts}>
                <RefreshCw className="w-4 h-4 mr-2" /> Atualizar
              </Button>
              <Button variant="destructive" onClick={handleCleanupAll}>
                <Trash2 className="w-4 h-4 mr-2" /> Limpar tudo
              </Button>
              <Button onClick={() => setShowAddDialog(true)} className="bg-whatsapp hover:bg-whatsapp/90">
                <Plus className="w-4 h-4 mr-2" /> Nova Conta
              </Button>
            </div>
          </div>

          {accounts.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Smartphone className="w-16 h-16 text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">Nenhuma conta WhatsApp</h3>
                <p className="text-muted-foreground mb-4 text-center">
                  Adicione sua primeira conta para usar validação e disparo.
                </p>
                <Button onClick={() => setShowAddDialog(true)} className="bg-whatsapp hover:bg-whatsapp/90">
                  <Plus className="w-4 h-4 mr-2" /> Adicionar Conta
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {accounts.map((account) => (
                <Card key={account.id} className="relative overflow-hidden">
                  <div className={`absolute top-0 left-0 right-0 h-1 ${account.is_active ? "bg-whatsapp" : "bg-muted"}`} />
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${account.is_active ? "bg-whatsapp/20" : "bg-muted"}`}>
                          <Smartphone className={`w-5 h-5 ${account.is_active ? "text-whatsapp" : "text-muted-foreground"}`} />
                        </div>
                        <div>
                          <CardTitle className="text-base">{account.account_name}</CardTitle>
                          {getStatusBadge(account)}
                        </div>
                      </div>
                    </div>
                    {account.is_active && (
                      <p className="text-xs text-muted-foreground mt-2">
                        Hoje: {account.sends_today || 0} msgs • Hora: {account.sends_this_hour || 0} msgs
                      </p>
                    )}
                  </CardHeader>
                  <CardContent>
                    <div className="flex gap-2 mt-2">
                      {account.is_active ? (
                        <Button 
                          variant="outline" 
                          size="sm" 
                          onClick={() => handleDisconnect(account)}
                          className="flex-1"
                        >
                          <WifiOff className="w-4 h-4 mr-1" /> Desconectar
                        </Button>
                      ) : (
                        <Button 
                          variant="outline" 
                          size="sm" 
                          onClick={() => {
                            setNewAccountName(account.account_name);
                            setShowAddDialog(true);
                          }}
                          className="flex-1"
                        >
                          <RefreshCw className="w-4 h-4 mr-1" /> Reconectar
                        </Button>
                      )}
                      <Button 
                        variant="ghost" 
                        size="sm"
                        onClick={() => handleDelete(account)}
                        className="text-destructive hover:text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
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
      </Tabs>

      {/* Add Account Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adicionar Conta WhatsApp</DialogTitle>
            <DialogDescription>
              Uma sessão de navegador será criada para você escanear o QR code.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <label className="text-sm font-medium">Nome da conta</label>
              <Input
                placeholder="Ex: Meu WhatsApp Principal"
                value={newAccountName}
                onChange={(e) => setNewAccountName(e.target.value)}
                className="mt-1"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>
              Cancelar
            </Button>
            <Button onClick={handleCreateAccount} disabled={creating} className="bg-whatsapp hover:bg-whatsapp/90">
              {creating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
              Criar Sessão
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Connection Dialog */}
      <Dialog open={!!connectingAccount && !!liveUrl} onOpenChange={() => {
        if (statusPollingRef.current) {
          clearInterval(statusPollingRef.current);
          statusPollingRef.current = null;
        }
        setConnectingAccount(null);
        setLiveUrl(null);
      }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <QrCode className="w-5 h-5 text-whatsapp" />
              Conectar WhatsApp
            </DialogTitle>
            <DialogDescription>
              Clique no botão abaixo para abrir o navegador e escanear o QR code.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="bg-muted/50 p-4 rounded-lg text-center">
              <div className="flex items-center justify-center gap-2 mb-4">
                {checkingStatus ? (
                  <Loader2 className="w-5 h-5 animate-spin text-whatsapp" />
                ) : (
                  <QrCode className="w-5 h-5 text-muted-foreground" />
                )}
                <span className="text-sm">
                  {checkingStatus ? "Verificando conexão..." : "Aguardando escaneamento do QR code..."}
                </span>
              </div>
              <Button onClick={openLiveView} className="bg-whatsapp hover:bg-whatsapp/90">
                <ExternalLink className="w-4 h-4 mr-2" />
                Abrir Navegador
              </Button>
            </div>
            
            <div className="text-sm text-muted-foreground space-y-2">
              <p><strong>Instruções:</strong></p>
              <ol className="list-decimal list-inside space-y-1">
                <li>Clique em "Abrir Navegador"</li>
                <li>Aguarde o QR code aparecer</li>
                <li>Abra o WhatsApp no celular</li>
                <li>Vá em Configurações → Dispositivos conectados</li>
                <li>Escaneie o QR code</li>
              </ol>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
