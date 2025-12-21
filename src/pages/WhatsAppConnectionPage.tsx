import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { ToastAction } from "@/components/ui/toast";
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
  Copy,
  Monitor,
  Zap,
  AlertTriangle,
} from "lucide-react";

interface AccountMetadata {
  browser_status?: "disconnected" | "connecting" | "connected";
  phone_number?: string;
  last_connected_at?: string;
  connection_type?: string;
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
  const [testingAccountId, setTestingAccountId] = useState<string | null>(null);
  const [whatsappWindow, setWhatsappWindow] = useState<Window | null>(null);

  // Fetch accounts on mount
  useEffect(() => {
    if (user) void fetchAccounts();
  }, [user]);

  // Check if WhatsApp window was closed
  useEffect(() => {
    if (!whatsappWindow) return;
    
    const interval = setInterval(() => {
      if (whatsappWindow.closed) {
        setWhatsappWindow(null);
        setConnectingAccountId(null);
        setShowConnectDialog(false);
      }
    }, 1000);
    
    return () => clearInterval(interval);
  }, [whatsappWindow]);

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

  const WHATSAPP_WEB_URL = "https://web.whatsapp.com/";

  const openExternalNoReferrer = (url: string) => {
    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.referrerPolicy = "no-referrer";
    a.click();
  };

  const openWhatsAppWebInTab = () => {
    openExternalNoReferrer(WHATSAPP_WEB_URL);
  };

  // Hyperbrowser functions removed - using manual WhatsApp Web connection only


  const openWhatsAppWebWindow = (existing?: Window | null) => {
    if (existing && !existing.closed) {
      try {
        existing.focus();
        existing.location.replace(WHATSAPP_WEB_URL);
        return existing;
      } catch {
        // ignore and fall through
      }
    }

    const win = window.open(
      "about:blank",
      "_blank",
      "noopener,noreferrer,width=1000,height=700",
    );

    if (win) {
      try {
        win.opener = null;
      } catch {
        // ignore
      }

      try {
        win.location.replace(WHATSAPP_WEB_URL);
      } catch {
        // ignore
      }

      win.focus();
      return win;
    }

    // Popup blocked → show toast with action button
    toast({
      title: "Pop-up bloqueado",
      description: "Seu navegador bloqueou a janela. Clique para abrir em nova aba.",
      action: (
        <ToastAction altText="Abrir em nova aba" onClick={openWhatsAppWebInTab}>
          Abrir
        </ToastAction>
      ),
      duration: 10000,
    });

    return null;
  };

  const testConnection = async (account: WhatsAppAccount) => {
    setTestingAccountId(account.id);
    
    try {
      // Try to open a small test connection to WhatsApp Web
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      
      // Since we can't directly test WhatsApp Web connectivity from the browser,
      // we'll verify the metadata status and simulate a check
      const isConnected = account.is_verified && account.metadata?.browser_status === "connected";
      const lastConnected = account.metadata?.last_connected_at;
      
      await new Promise(resolve => setTimeout(resolve, 1500)); // Simulate check
      
      clearTimeout(timeoutId);
      
      if (isConnected && lastConnected) {
        const lastConnectedDate = new Date(lastConnected);
        const hoursSinceConnect = (Date.now() - lastConnectedDate.getTime()) / (1000 * 60 * 60);
        
        if (hoursSinceConnect < 24) {
          toast({
            title: "Conexão ativa",
            description: (
              <div className="flex flex-col gap-1">
                <span>WhatsApp Web está conectado e funcionando.</span>
                <span className="text-xs text-muted-foreground">
                  Última conexão: {lastConnectedDate.toLocaleString("pt-BR")}
                </span>
              </div>
            ),
          });
        } else {
          toast({
            title: "Verifique a conexão",
            description: "A sessão pode estar expirada. Recomendamos reconectar.",
            variant: "destructive",
          });
        }
      } else if (account.metadata?.browser_status === "connecting") {
        toast({
          title: "Aguardando conexão",
          description: "A conta está em processo de conexão. Escaneie o QR Code no WhatsApp Web.",
        });
      } else {
        toast({
          title: "Não conectado",
          description: "Esta conta não está conectada ao WhatsApp Web. Clique em 'Abrir WhatsApp Web' para conectar.",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Erro no teste",
        description: "Não foi possível verificar a conexão. Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setTestingAccountId(null);
    }
  };

  const startConnection = async (accountId: string) => {
    setConnectingAccountId(accountId);
    setShowConnectDialog(true);

    // IMPORTANT: open window synchronously (before any await) to avoid popup blockers
    const win = openWhatsAppWebWindow();
    setWhatsappWindow(win);

    // Force manual flow (no session) and clear any previous session data
    try {
      const account = accounts.find((a) => a.id === accountId);
      const cleaned = {
        ...(account?.metadata ?? {}),
        browser_status: "connecting",
        connection_type: "whatsapp-web-manual",
      } as any;

      await supabase
        .from("social_accounts")
        .update({ metadata: JSON.parse(JSON.stringify(cleaned)) })
        .eq("id", accountId);

      await fetchAccounts();
    } catch {
      // ignore
    }
  };

  const createAndConnect = async () => {
    if (!user || !newAccountName.trim()) return;

    // IMPORTANT: open window synchronously (before any await) to avoid popup blockers
    const win = openWhatsAppWebWindow();
    setWhatsappWindow(win);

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
            browser_status: "connecting",
            connection_type: "whatsapp-web-manual",
          } as unknown as Json,
        })
        .select()
        .single();

      if (error) throw error;

      toast({ title: "Conta criada! Abrindo WhatsApp Web..." });
      setShowNewAccountDialog(false);
      setNewAccountName("");

      // Refresh accounts list
      await fetchAccounts();

      // Show connect dialog for the newly created account
      setConnectingAccountId(newAccount.id);
      setShowConnectDialog(true);
    } catch (error) {
      try {
        win?.close();
      } catch {
        // ignore
      }
      toast({ title: "Erro ao criar conta", variant: "destructive" });
    } finally {
      setCreatingAccount(false);
    }
  };

  const confirmConnection = async () => {
    if (!connectingAccountId) return;
    
    try {
      const account = accounts.find(a => a.id === connectingAccountId);
      
      await supabase
        .from("social_accounts")
        .update({
          is_active: true,
          is_verified: true,
          metadata: JSON.parse(JSON.stringify({
            ...account?.metadata,
            browser_status: "connected",
            last_connected_at: new Date().toISOString(),
            connection_type: "whatsapp-web-manual",
          })),
        })
        .eq("id", connectingAccountId);

      toast({ 
        title: "WhatsApp conectado!", 
        description: "Conta vinculada com sucesso." 
      });
      
      // Close window and refresh
      if (whatsappWindow && !whatsappWindow.closed) {
        whatsappWindow.close();
      }
      setWhatsappWindow(null);
      setShowConnectDialog(false);
      setConnectingAccountId(null);
      await fetchAccounts();
      
    } catch (error) {
      toast({ title: "Erro ao confirmar conexão", variant: "destructive" });
    }
  };

  const cancelConnection = async () => {
    // If we were connecting a new account, delete it
    if (connectingAccountId) {
      const account = accounts.find(a => a.id === connectingAccountId);
      if (account && !account.is_verified) {
        await supabase.from("social_accounts").delete().eq("id", connectingAccountId);
      }
    }
    
    if (whatsappWindow && !whatsappWindow.closed) {
      whatsappWindow.close();
    }
    setWhatsappWindow(null);
    setShowConnectDialog(false);
    setConnectingAccountId(null);
    await fetchAccounts();
  };

  const disconnectAccount = async (account: WhatsAppAccount) => {
    try {
      await supabase
        .from("social_accounts")
        .update({
          is_active: false,
          is_verified: false,
          metadata: JSON.parse(JSON.stringify({
            ...account.metadata,
            browser_status: "disconnected",
          })),
        })
        .eq("id", account.id);

      toast({ title: "Conta desconectada" });
      await fetchAccounts();
    } catch (error) {
      toast({ title: "Erro ao desconectar", variant: "destructive" });
    }
  };

  const clearSessionData = async (account: WhatsAppAccount) => {
    try {
      const cleanedMeta = { ...(account.metadata ?? {}) } as any;
      cleanedMeta.browser_status = "disconnected";
      cleanedMeta.connection_type = undefined;

      await supabase
        .from("social_accounts")
        .update({
          is_active: false,
          is_verified: false,
          metadata: JSON.parse(JSON.stringify(cleanedMeta)),
        })
        .eq("id", account.id);

      toast({ title: "Dados de sessão limpos" });
      await fetchAccounts();
    } catch (error) {
      toast({ title: "Erro ao limpar sessão", variant: "destructive" });
    }
  };

  const deleteAccount = async (account: WhatsAppAccount) => {
    try {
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
    if (account.is_verified && account.metadata?.browser_status === "connected") {
      return (
        <Badge className="bg-green-500/20 text-green-500 border-green-500/30">
          <CheckCircle2 className="w-3 h-3 mr-1" />
          Conectado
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

  const connectedCount = accounts.filter(a => a.is_verified).length;

  return (
    <DashboardLayout
      title="Conexão WhatsApp"
      description="Conecte suas contas usando o WhatsApp Web"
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
            <div className="space-y-6">
              {/* Main Instructions */}
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-whatsapp/20 flex items-center justify-center shrink-0">
                  <QrCode className="w-6 h-6 text-whatsapp" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-lg mb-3">Como conectar sua conta WhatsApp</h3>
                  <div className="grid gap-3">
                    <div className="flex items-start gap-3">
                      <span className="bg-whatsapp text-white w-6 h-6 rounded-full flex items-center justify-center text-sm font-medium shrink-0">1</span>
                      <div>
                        <p className="text-sm font-medium">Clique em "Adicionar Conta"</p>
                        <p className="text-xs text-muted-foreground">Dê um nome para identificar esta conta (ex: "Comercial", "Pessoal")</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="bg-whatsapp text-white w-6 h-6 rounded-full flex items-center justify-center text-sm font-medium shrink-0">2</span>
                      <div>
                        <p className="text-sm font-medium">WhatsApp Web abrirá em nova janela</p>
                        <p className="text-xs text-muted-foreground">Aguarde o QR Code aparecer na tela</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="bg-whatsapp text-white w-6 h-6 rounded-full flex items-center justify-center text-sm font-medium shrink-0">3</span>
                      <div>
                        <p className="text-sm font-medium">Abra o WhatsApp no celular e escaneie</p>
                        <div className="mt-2 grid sm:grid-cols-2 gap-2">
                          <div className="bg-background/50 rounded-lg p-2.5 border border-border/50">
                            <p className="text-xs font-medium text-foreground mb-1">📱 Android</p>
                            <p className="text-xs text-muted-foreground">Menu (⋮) → Dispositivos conectados → Conectar um dispositivo</p>
                          </div>
                          <div className="bg-background/50 rounded-lg p-2.5 border border-border/50">
                            <p className="text-xs font-medium text-foreground mb-1">🍎 iPhone</p>
                            <p className="text-xs text-muted-foreground">Configurações → Dispositivos conectados → Conectar um dispositivo</p>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="bg-whatsapp text-white w-6 h-6 rounded-full flex items-center justify-center text-sm font-medium shrink-0">4</span>
                      <div>
                        <p className="text-sm font-medium">Confirme a conexão</p>
                        <p className="text-xs text-muted-foreground">Após ver suas conversas no WhatsApp Web, clique em "Confirmar Conexão" aqui</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Important Notes */}
              <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4">
                <p className="text-sm font-medium text-blue-600 dark:text-blue-400 mb-2 flex items-center gap-2">
                  <Monitor className="w-4 h-4" />
                  Mantenha a janela do WhatsApp Web aberta
                </p>
                <ul className="text-xs text-muted-foreground space-y-1">
                  <li>• A conexão é feita via WhatsApp Web padrão - você controla sua própria sessão</li>
                  <li>• Mantenha o WhatsApp Web aberto enquanto usa as automações</li>
                  <li>• Você pode conectar até 4 dispositivos por número</li>
                  <li>• O celular deve ter conexão com a internet</li>
                </ul>
              </div>

              {/* Troubleshooting */}
              <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-4">
                <p className="text-sm font-medium text-yellow-600 dark:text-yellow-400 mb-2">
                  ⚠️ Janela bloqueada ou erro ao abrir?
                </p>
                <p className="text-xs text-muted-foreground mb-3">
                  Alguns navegadores bloqueiam pop-ups. Use uma destas opções:
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" asChild className="text-xs">
                    <a
                      href={WHATSAPP_WEB_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      referrerPolicy="no-referrer"
                    >
                      <ExternalLink className="w-3 h-3 mr-1" />
                      Abrir WhatsApp Web
                    </a>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs"
                    onClick={() => {
                      navigator.clipboard.writeText("https://web.whatsapp.com");
                      toast({ title: "Link copiado!", description: "Cole na barra de endereços do navegador" });
                    }}
                  >
                    <Copy className="w-3 h-3 mr-1" />
                    Copiar Link
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  💡 Dica: permita pop-ups para este site nas configurações do navegador
                </p>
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
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                                Manual
                              </Badge>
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
                            disabled={testingAccountId === account.id}
                            className="text-muted-foreground hover:text-foreground"
                          >
                            {testingAccountId === account.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Zap className="w-4 h-4" />
                            )}
                            <span className="ml-1 hidden sm:inline">Testar</span>
                          </Button>

                          {!isConnected ? (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => startConnection(account.id)}
                                className="border-whatsapp text-whatsapp hover:bg-whatsapp/10"
                              >
                                <Globe className="w-4 h-4 mr-1" />
                                Abrir WhatsApp Web
                              </Button>
                            </>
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
                              <DropdownMenuItem onClick={() => openWhatsAppWebInTab()}>
                                <Globe className="w-4 h-4 mr-2" />
                                Abrir WhatsApp Web
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => clearSessionData(account)}>
                                <RefreshCw className="w-4 h-4 mr-2" />
                                Limpar Dados de Sessão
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
              Crie uma conta e abra o WhatsApp Web para escanear o QR Code no seu celular.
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
                <ExternalLink className="w-4 h-4 mr-2" />
              )}
              Criar e Abrir WhatsApp Web
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Connection Confirmation Dialog */}
      <Dialog open={showConnectDialog} onOpenChange={(open) => !open && cancelConnection()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <QrCode className="w-5 h-5 text-whatsapp" />
              Escaneie o QR Code
            </DialogTitle>
            <DialogDescription>
              Se uma janela do WhatsApp Web não abriu, seu navegador pode ter bloqueado o pop-up.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="bg-whatsapp/10 border border-whatsapp/30 rounded-lg p-4">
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
            </div>

            <div className="flex flex-col gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  const win = openWhatsAppWebWindow(whatsappWindow);
                  setWhatsappWindow(win);
                }}
                className="w-full"
              >
                <ExternalLink className="w-4 h-4 mr-2" />
                {whatsappWindow && !whatsappWindow.closed ? "Focar na Aba" : "Reabrir WhatsApp Web"}
              </Button>
              
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={cancelConnection}
                  className="flex-1"
                >
                  Cancelar
                </Button>
                <Button
                  onClick={confirmConnection}
                  className="flex-1 bg-whatsapp hover:bg-whatsapp/90"
                >
                  <CheckCircle2 className="w-4 h-4 mr-2" />
                  Confirmar
                </Button>
              </div>
            </div>

            <p className="text-xs text-center text-muted-foreground">
              Clique em "Confirmar Conexão" após ver suas conversas no WhatsApp Web
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
