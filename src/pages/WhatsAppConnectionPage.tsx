import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import type { Json } from "@/integrations/supabase/types";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Smartphone,
  QrCode,
  Loader2,
  CheckCircle2,
  XCircle,
  Plus,
  PowerOff,
  Trash2,
  RefreshCw,
  ExternalLink,
  MoreVertical,
  Edit2,
  Globe,
  MessageSquare,
  Monitor,
  Zap,
  Play,
  Eye,
  AlertTriangle,
  Stethoscope,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface AccountMetadata {
  browser_status?: "disconnected" | "connecting" | "connected";
  phone_number?: string;
  last_connected_at?: string;
  connection_type?: string;
  hyperbrowser_session_id?: string;
  hyperbrowser_live_url?: string;
}

interface WhatsAppAccount {
  id: string;
  account_name: string;
  is_active: boolean;
  is_verified: boolean;
  metadata: AccountMetadata | null;
}

export default function WhatsAppConnectionPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [accounts, setAccounts] = useState<WhatsAppAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [newAccountName, setNewAccountName] = useState("");
  const [showNewAccountDialog, setShowNewAccountDialog] = useState(false);
  const [creatingAccount, setCreatingAccount] = useState(false);
  
  // Connection flow state
  const [connectingAccountId, setConnectingAccountId] = useState<string | null>(null);
  const [showConnectDialog, setShowConnectDialog] = useState(false);
  const [checkingConnection, setCheckingConnection] = useState(false);
  const [sessionLiveUrl, setSessionLiveUrl] = useState<string | null>(null);

  // Diagnostic state
  const [showDiagnosticDialog, setShowDiagnosticDialog] = useState(false);
  const [diagnosing, setDiagnosing] = useState(false);
  const [diagnosticResult, setDiagnosticResult] = useState<{
    success: boolean;
    error?: string;
    sessionId?: string;
    liveUrl?: string;
  } | null>(null);

  // Fetch accounts on mount
  useEffect(() => {
    if (user) void fetchAccounts();
  }, [user]);

  // Poll connection status while dialog is open
  useEffect(() => {
    if (!showConnectDialog || !connectingAccountId) return;

    const interval = setInterval(async () => {
      await checkConnectionStatus(connectingAccountId);
    }, 5000);

    return () => clearInterval(interval);
  }, [showConnectDialog, connectingAccountId]);

  const fetchAccounts = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("social_accounts")
        .select("*")
        .eq("user_id", user.id)
        .eq("platform", "whatsapp")
        .order("created_at", { ascending: false });

      if (error) throw error;

      const mapped: WhatsAppAccount[] = (data || []).map((row) => ({
        id: row.id,
        account_name: row.account_name,
        is_active: row.is_active ?? false,
        is_verified: row.is_verified ?? false,
        metadata: (row.metadata ?? null) as AccountMetadata | null,
      }));

      setAccounts(mapped);
    } catch (error) {
      console.error("Error fetching accounts:", error);
    } finally {
      setLoading(false);
    }
  };

  const callAutomation = async (action: string, accountId: string, extraData?: Record<string, any>) => {
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    
    // If session expired, try to refresh it
    if (!session || sessionError) {
      const { data: refreshData, error: refreshError } = await supabase.auth.refreshSession();
      if (refreshError || !refreshData.session) {
        toast({
          title: "Sessão expirada",
          description: "Por favor, faça login novamente.",
          variant: "destructive",
        });
        throw new Error("Sessão expirada. Faça login novamente.");
      }
    }
    
    // Get fresh session after possible refresh
    const { data: { session: currentSession } } = await supabase.auth.getSession();
    
    if (!currentSession?.access_token) {
      throw new Error("Não foi possível obter token de autenticação.");
    }
    
    const response = await supabase.functions.invoke("whatsapp-automation", {
      body: { action, accountId, ...extraData },
      headers: { Authorization: `Bearer ${currentSession.access_token}` },
    });

    if (response.error) {
      throw new Error(response.error.message);
    }

    return response.data;
  };

  const openManualWhatsAppWeb = () => {
    window.open("https://web.whatsapp.com", "_blank");
    toast({
      title: "WhatsApp Web aberto",
      description: "Escaneie o QR code manualmente no WhatsApp Web.",
    });
  };

  const startConnection = async (accountId: string) => {
    setConnectingAccountId(accountId);
    setShowConnectDialog(true);
    setCheckingConnection(true);

    try {
      // Create Hyperbrowser session and navigate to WhatsApp Web
      const result = await callAutomation("create_session", accountId);
      
      if (result.success) {
        setSessionLiveUrl(result.liveUrl);
        
        // Open the live view in a new tab
        if (result.liveUrl) {
          window.open(result.liveUrl, "_blank");
        }

        toast({
          title: "Sessão criada!",
          description: "Escaneie o QR code na janela aberta para conectar.",
        });

        await fetchAccounts();
      } else {
        throw new Error(result.error || "Falha ao criar sessão");
      }
    } catch (error) {
      console.error("Error starting connection:", error);
      
      // Fallback: open WhatsApp Web in a new tab for manual connection
      toast({
        title: "Hyperbrowser indisponível",
        description: "Abrindo WhatsApp Web para conexão manual...",
        variant: "destructive",
      });
      
      openManualWhatsAppWeb();
      setShowConnectDialog(false);
      setConnectingAccountId(null);
    } finally {
      setCheckingConnection(false);
    }
  };

  const checkConnectionStatus = async (accountId: string) => {
    try {
      const result = await callAutomation("check_connection", accountId);
      
      if (result.connected) {
        toast({
          title: "WhatsApp conectado!",
          description: "Sua conta está pronta para usar.",
        });
        setShowConnectDialog(false);
        setConnectingAccountId(null);
        setSessionLiveUrl(null);
        await fetchAccounts();
      }
    } catch (error) {
      console.error("Error checking connection:", error);
    }
  };

  const openSessionView = async (accountId: string) => {
    try {
      const result = await callAutomation("get_session_url", accountId);
      
      if (result.liveUrl) {
        window.open(result.liveUrl, "_blank");
      } else {
        toast({
          title: "Sessão não encontrada",
          description: "Inicie uma nova conexão para criar uma sessão.",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Erro",
        description: "Não foi possível abrir a sessão.",
        variant: "destructive",
      });
    }
  };

  const testConnection = async (account: WhatsAppAccount) => {
    setCheckingConnection(true);
    
    try {
      const result = await callAutomation("check_connection", account.id);
      
      if (result.connected) {
        toast({
          title: "Conexão ativa!",
          description: "WhatsApp está conectado e funcionando.",
        });
      } else if (result.hasQR) {
        toast({
          title: "Aguardando QR code",
          description: "Escaneie o QR code para conectar.",
        });
      } else if (!result.hasSession) {
        toast({
          title: "Sem sessão ativa",
          description: "Clique em 'Conectar' para iniciar uma sessão.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Desconectado",
          description: "A sessão existe mas não está conectada ao WhatsApp.",
          variant: "destructive",
        });
      }
      
      await fetchAccounts();
    } catch (error) {
      toast({
        title: "Erro ao verificar",
        description: "Não foi possível verificar a conexão.",
        variant: "destructive",
      });
    } finally {
      setCheckingConnection(false);
    }
  };

  const createAndConnect = async () => {
    if (!user || !newAccountName.trim()) return;

    setCreatingAccount(true);

    try {
      // Create the account
      const { data: newAccount, error } = await supabase
        .from("social_accounts")
        .insert({
          user_id: user.id,
          platform: "whatsapp",
          account_name: newAccountName.trim(),
          is_active: false,
          is_verified: false,
          metadata: {
            browser_status: "disconnected",
            connection_type: "hyperbrowser",
          } as unknown as Json,
        })
        .select()
        .single();

      if (error) throw error;

      setShowNewAccountDialog(false);
      setNewAccountName("");
      
      await fetchAccounts();
      
      // Start connection for the new account
      await startConnection(newAccount.id);
    } catch (error) {
      toast({ title: "Erro ao criar conta", variant: "destructive" });
    } finally {
      setCreatingAccount(false);
    }
  };

  const disconnectAccount = async (account: WhatsAppAccount) => {
    try {
      await callAutomation("close_session", account.id);
      
      toast({ title: "Conta desconectada" });
      await fetchAccounts();
    } catch (error) {
      toast({ title: "Erro ao desconectar", variant: "destructive" });
    }
  };

  const deleteAccount = async (account: WhatsAppAccount) => {
    try {
      // Close session first if exists
      if (account.metadata?.hyperbrowser_session_id) {
        await callAutomation("close_session", account.id).catch(() => {});
      }
      
      await supabase.from("social_accounts").delete().eq("id", account.id);
      toast({ title: "Conta removida" });
      await fetchAccounts();
    } catch (error) {
      toast({ title: "Erro ao remover conta", variant: "destructive" });
    }
  };

  const renameAccount = async (account: WhatsAppAccount) => {
    const newName = prompt("Novo nome da conta:", account.account_name);
    if (newName && newName.trim()) {
      await supabase
        .from("social_accounts")
        .update({ account_name: newName.trim() })
        .eq("id", account.id);
      toast({ title: "Nome atualizado" });
      await fetchAccounts();
    }
  };

  const getStatusBadge = (account: WhatsAppAccount) => {
    const hasSession = !!account.metadata?.hyperbrowser_session_id;
    
    if (account.is_verified && account.metadata?.browser_status === "connected") {
      return (
        <Badge className="bg-green-500/20 text-green-500 border-green-500/30">
          <CheckCircle2 className="w-3 h-3 mr-1" />
          Conectado
        </Badge>
      );
    }
    
    if (hasSession && account.metadata?.browser_status === "connecting") {
      return (
        <Badge className="bg-yellow-500/20 text-yellow-500 border-yellow-500/30">
          <Loader2 className="w-3 h-3 mr-1 animate-spin" />
          Aguardando QR
        </Badge>
      );
    }
    
    return (
      <Badge variant="secondary">
        <XCircle className="w-3 h-3 mr-1" />
        Desconectado
      </Badge>
    );
  };

  // Diagnostic function
  const runDiagnostic = async () => {
    if (!user) return;

    setDiagnosing(true);
    setDiagnosticResult(null);

    try {
      if (accounts.length === 0) {
        setDiagnosticResult({ success: false, error: "Nenhuma conta encontrada. Crie uma conta primeiro." });
        return;
      }

      const data = await callAutomation("create_session", accounts[0].id);
      setDiagnosticResult(data);

      if (data?.success) {
        toast({
          title: "Automação funcionando!",
          description: "A sessão foi criada com sucesso.",
        });
      }
    } catch (error) {
      setDiagnosticResult({
        success: false,
        error: error instanceof Error ? error.message : "Erro desconhecido ao conectar",
      });
    } finally {
      setDiagnosing(false);
    }
  };

  const connectedCount = accounts.filter(a => a.is_verified).length;

  return (
    <DashboardLayout
      title="Conexão WhatsApp"
      description="Conecte suas contas usando automação do navegador"
    >
      <div className="space-y-6 max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-whatsapp/20 flex items-center justify-center">
              <MessageSquare className="w-6 h-6 text-whatsapp" />
            </div>
            <div>
              <h1 className="text-xl font-semibold">Contas WhatsApp</h1>
              <p className="text-sm text-muted-foreground">
                {connectedCount} conta{connectedCount !== 1 ? 's' : ''} conectada{connectedCount !== 1 ? 's' : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setShowDiagnosticDialog(true);
                setDiagnosticResult(null);
              }}
            >
              <Stethoscope className="w-4 h-4 mr-2" />
              Diagnosticar
            </Button>

            <Button variant="outline" size="sm" onClick={() => fetchAccounts()} disabled={loading}>
              <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
              Atualizar
            </Button>

            <Button 
              onClick={() => setShowNewAccountDialog(true)}
              className="bg-whatsapp hover:bg-whatsapp/90"
            >
              <Plus className="w-4 h-4 mr-2" />
              Adicionar Conta
            </Button>
          </div>
        </div>

        {/* Instructions Card */}
        <Card className="border-whatsapp/30 bg-gradient-to-br from-whatsapp/5 to-whatsapp/10">
          <CardContent className="p-6">
            <div className="space-y-4">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-whatsapp/20 flex items-center justify-center shrink-0">
                  <Monitor className="w-6 h-6 text-whatsapp" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-lg mb-2">Automação via Navegador</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    O sistema abre uma sessão de navegador em nuvem com o WhatsApp Web. 
                    Você escaneia o QR code uma vez e a sessão fica salva para envios automáticos.
                  </p>
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div className="bg-background/50 rounded-lg p-3 border border-border/50">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="bg-whatsapp text-white w-5 h-5 rounded-full flex items-center justify-center text-xs">1</span>
                        <span className="text-sm font-medium">Crie a conta</span>
                      </div>
                      <p className="text-xs text-muted-foreground">Dê um nome para identificar</p>
                    </div>
                    <div className="bg-background/50 rounded-lg p-3 border border-border/50">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="bg-whatsapp text-white w-5 h-5 rounded-full flex items-center justify-center text-xs">2</span>
                        <span className="text-sm font-medium">Escaneie o QR</span>
                      </div>
                      <p className="text-xs text-muted-foreground">No navegador que abrir</p>
                    </div>
                    <div className="bg-background/50 rounded-lg p-3 border border-border/50">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="bg-whatsapp text-white w-5 h-5 rounded-full flex items-center justify-center text-xs">3</span>
                        <span className="text-sm font-medium">Pronto!</span>
                      </div>
                      <p className="text-xs text-muted-foreground">Envie mensagens automáticas</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Accounts List */}
        <div className="space-y-4">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-whatsapp" />
            </div>
          ) : accounts.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-12 text-center">
                <Smartphone className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="font-medium mb-2">Nenhuma conta configurada</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Adicione sua primeira conta WhatsApp para começar
                </p>
                <Button
                  onClick={() => setShowNewAccountDialog(true)}
                  className="bg-whatsapp hover:bg-whatsapp/90"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Adicionar Conta
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3">
              {accounts.map((account) => {
                const isConnected = account.is_verified && account.metadata?.browser_status === "connected";
                const hasSession = !!account.metadata?.hyperbrowser_session_id;
                
                return (
                  <Card key={account.id} className={`transition-all ${isConnected ? "border-green-500/30" : ""}`}>
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                            isConnected ? "bg-green-500/20" : "bg-whatsapp/20"
                          }`}>
                            <Smartphone className={`w-6 h-6 ${isConnected ? "text-green-500" : "text-whatsapp"}`} />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="font-medium">{account.account_name}</h3>
                              {hasSession && (
                                <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                                  <Monitor className="w-2.5 h-2.5 mr-0.5" />
                                  Automação
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              {getStatusBadge(account)}
                              {account.metadata?.phone_number && (
                                <span className="text-xs text-muted-foreground">
                                  {account.metadata.phone_number}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {/* Test Connection Button */}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => testConnection(account)}
                            disabled={checkingConnection}
                            className="text-muted-foreground hover:text-foreground"
                          >
                            {checkingConnection ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Zap className="w-4 h-4" />
                            )}
                            <span className="ml-1 hidden sm:inline">Verificar</span>
                          </Button>

                          {/* View Session Button */}
                          {hasSession && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openSessionView(account.id)}
                              className="text-muted-foreground hover:text-foreground"
                            >
                              <Eye className="w-4 h-4" />
                              <span className="ml-1 hidden sm:inline">Ver</span>
                            </Button>
                          )}

                          {!isConnected ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => startConnection(account.id)}
                              disabled={connectingAccountId === account.id}
                              className="border-whatsapp text-whatsapp hover:bg-whatsapp/10"
                            >
                              {connectingAccountId === account.id ? (
                                <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                              ) : (
                                <Play className="w-4 h-4 mr-1" />
                              )}
                              Conectar
                            </Button>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => disconnectAccount(account)}
                            >
                              <PowerOff className="w-4 h-4 mr-1" />
                              Desconectar
                            </Button>
                          )}

                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon">
                                <MoreVertical className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => renameAccount(account)}>
                                <Edit2 className="w-4 h-4 mr-2" />
                                Renomear
                              </DropdownMenuItem>
                              {hasSession && (
                                <DropdownMenuItem onClick={() => openSessionView(account.id)}>
                                  <Eye className="w-4 h-4 mr-2" />
                                  Ver Sessão
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem onClick={() => openManualWhatsAppWeb()}>
                                <Globe className="w-4 h-4 mr-2" />
                                Conexão Manual
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => disconnectAccount(account)}>
                                <RefreshCw className="w-4 h-4 mr-2" />
                                Reiniciar Sessão
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem 
                                onClick={() => deleteAccount(account)}
                                className="text-destructive focus:text-destructive"
                              >
                                <Trash2 className="w-4 h-4 mr-2" />
                                Excluir Conta
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* New Account Dialog */}
      <Dialog open={showNewAccountDialog} onOpenChange={setShowNewAccountDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="w-5 h-5 text-whatsapp" />
              Adicionar Conta WhatsApp
            </DialogTitle>
            <DialogDescription>
              Uma sessão de navegador será criada para você escanear o QR code.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Nome da Conta</Label>
              <Input
                placeholder="Ex: WhatsApp Comercial"
                value={newAccountName}
                onChange={(e) => setNewAccountName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && createAndConnect()}
              />
              <p className="text-xs text-muted-foreground">
                Dê um nome para identificar esta conta
              </p>
            </div>
            <Button
              onClick={createAndConnect}
              disabled={creatingAccount || !newAccountName.trim()}
              className="w-full bg-whatsapp hover:bg-whatsapp/90"
            >
              {creatingAccount ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Play className="w-4 h-4 mr-2" />
              )}
              Criar e Conectar
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Connection Dialog */}
      <Dialog open={showConnectDialog} onOpenChange={(open) => {
        if (!open) {
          setShowConnectDialog(false);
          setConnectingAccountId(null);
          setSessionLiveUrl(null);
        }
      }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <QrCode className="w-5 h-5 text-whatsapp" />
              Escaneie o QR Code
            </DialogTitle>
            <DialogDescription>
              Uma janela com o WhatsApp Web foi aberta. Escaneie o QR code com seu celular.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="bg-whatsapp/10 border border-whatsapp/30 rounded-lg p-4">
              <div className="flex items-center justify-center mb-4">
                <Loader2 className="w-8 h-8 animate-spin text-whatsapp" />
              </div>
              <p className="text-center text-sm text-muted-foreground">
                Verificando conexão automaticamente...
              </p>
            </div>

            <ol className="text-sm space-y-2">
              <li className="flex items-start gap-2">
                <span className="bg-whatsapp text-white w-5 h-5 rounded-full flex items-center justify-center text-xs shrink-0">1</span>
                <span>Abra o <strong>WhatsApp</strong> no celular</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="bg-whatsapp text-white w-5 h-5 rounded-full flex items-center justify-center text-xs shrink-0">2</span>
                <span>Toque em <strong>Menu (⋮) → Dispositivos conectados</strong></span>
              </li>
              <li className="flex items-start gap-2">
                <span className="bg-whatsapp text-white w-5 h-5 rounded-full flex items-center justify-center text-xs shrink-0">3</span>
                <span>Toque em <strong>Conectar um dispositivo</strong></span>
              </li>
              <li className="flex items-start gap-2">
                <span className="bg-whatsapp text-white w-5 h-5 rounded-full flex items-center justify-center text-xs shrink-0">4</span>
                <span>Escaneie o QR Code na janela aberta</span>
              </li>
            </ol>

            <div className="flex flex-col gap-2">
              {sessionLiveUrl && (
                <Button
                  variant="outline"
                  onClick={() => window.open(sessionLiveUrl, "_blank")}
                  className="w-full"
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  Reabrir Janela do WhatsApp
                </Button>
              )}
              
              <Button
                variant="outline"
                onClick={() => {
                  setShowConnectDialog(false);
                  setConnectingAccountId(null);
                  setSessionLiveUrl(null);
                }}
              >
                Fechar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Diagnostic Dialog */}
      <Dialog open={showDiagnosticDialog} onOpenChange={setShowDiagnosticDialog}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Stethoscope className="w-5 h-5 text-primary" />
              Diagnóstico do Hyperbrowser
            </DialogTitle>
            <DialogDescription>
              Teste a conexão com o serviço de automação e veja erros detalhados.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {!diagnosticResult && !diagnosing && (
              <div className="text-center py-6">
                <Stethoscope className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-sm text-muted-foreground mb-4">
                  Clique no botão abaixo para testar a criação de uma sessão do Hyperbrowser.
                  Isso mostrará erros detalhados caso haja problemas.
                </p>
                <Button onClick={runDiagnostic} disabled={diagnosing}>
                  <Play className="w-4 h-4 mr-2" />
                  Executar Diagnóstico
                </Button>
              </div>
            )}

            {diagnosing && (
              <div className="text-center py-8">
                <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary mb-4" />
                <p className="text-sm text-muted-foreground">
                  Testando conexão com Hyperbrowser...
                </p>
              </div>
            )}

            {diagnosticResult && (
              <div className="space-y-4">
                {diagnosticResult.success ? (
                  <Alert className="border-green-500/50 bg-green-500/10">
                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                    <AlertTitle className="text-green-500">Sucesso!</AlertTitle>
                    <AlertDescription>
                      O Hyperbrowser está funcionando corretamente.
                      {diagnosticResult.sessionId && (
                        <div className="mt-2 text-xs">
                          <strong>Session ID:</strong> {diagnosticResult.sessionId}
                        </div>
                      )}
                    </AlertDescription>
                  </Alert>
                ) : (
                  <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertTitle>Erro ao criar sessão</AlertTitle>
                    <AlertDescription>
                      <div className="mt-2">
                        <strong>Mensagem de erro:</strong>
                        <pre className="mt-1 p-2 bg-destructive/10 rounded text-xs whitespace-pre-wrap break-all">
                          {diagnosticResult.error}
                        </pre>
                      </div>
                    </AlertDescription>
                  </Alert>
                )}

                {!diagnosticResult.success && (
                  <div className="bg-muted/50 rounded-lg p-4 space-y-2">
                    <h4 className="font-medium text-sm">Possíveis causas:</h4>
                    <ul className="text-xs text-muted-foreground space-y-1">
                      <li>• <strong>402 - Proxy/Captcha:</strong> Seu plano do Hyperbrowser não suporta proxies ou resolução de captchas.</li>
                      <li>• <strong>401 - Não autorizado:</strong> A chave de API (HYPERBROWSER_API_KEY) está inválida ou expirada.</li>
                      <li>• <strong>404 - Endpoint não encontrado:</strong> A URL da API pode estar incorreta.</li>
                      <li>• <strong>500 - Erro interno:</strong> Problema no servidor do Hyperbrowser.</li>
                    </ul>
                    <div className="pt-2 border-t border-border mt-2">
                      <p className="text-xs text-muted-foreground">
                        Verifique se a chave <code className="bg-muted px-1 py-0.5 rounded">HYPERBROWSER_API_KEY</code> está 
                        configurada corretamente nas secrets do projeto.
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setDiagnosticResult(null);
                    }}
                    className="flex-1"
                  >
                    Testar Novamente
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setShowDiagnosticDialog(false)}
                    className="flex-1"
                  >
                    Fechar
                  </Button>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
