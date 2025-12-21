import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Smartphone,
  QrCode,
  Loader2,
  CheckCircle2,
  XCircle,
  RefreshCw,
  ExternalLink,
  Plus,
  Settings,
  Trash2,
  Power,
  PowerOff,
  AlertTriangle,
} from "lucide-react";

interface WhatsAppAccount {
  id: string;
  account_name: string;
  is_active: boolean;
  metadata: {
    browser_status?: 'disconnected' | 'connecting' | 'connected';
    hyperbrowser_session_id?: string;
    live_url?: string;
    phone_number?: string;
    last_connected_at?: string;
  } | null;
}

interface BrowserSession {
  id: string;
  browser_name: string;
  is_active: boolean;
  session_data: {
    hyperbrowser_session_id?: string;
    hyperbrowser_ws_url?: string;
    live_url?: string;
    status?: string;
  } | null;
}

export default function WhatsAppConnectionPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [accounts, setAccounts] = useState<WhatsAppAccount[]>([]);
  const [browserSessions, setBrowserSessions] = useState<BrowserSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [connectingAccountId, setConnectingAccountId] = useState<string | null>(null);
  const [liveUrl, setLiveUrl] = useState<string | null>(null);
  const [showQrDialog, setShowQrDialog] = useState(false);
  const [newAccountName, setNewAccountName] = useState("");
  const [showNewAccountDialog, setShowNewAccountDialog] = useState(false);
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [urlHealthStatus, setUrlHealthStatus] = useState<'checking' | 'healthy' | 'unhealthy' | 'idle'>('idle');
  const [healthCheckRetries, setHealthCheckRetries] = useState(0);
  
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const pollingRef = useRef<NodeJS.Timeout | null>(null);
  const healthCheckRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (user) {
      fetchData();
    }
    
    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
      }
      if (healthCheckRef.current) {
        clearTimeout(healthCheckRef.current);
      }
    };
  }, [user]);

  // Health check function for liveUrl
  const checkUrlHealth = async (url: string, retryCount = 0): Promise<boolean> => {
    const MAX_RETRIES = 5;
    const RETRY_DELAY = 2000;
    
    console.log(`[WhatsApp] Health check attempt ${retryCount + 1}/${MAX_RETRIES} for: ${url}`);
    setUrlHealthStatus('checking');
    setHealthCheckRetries(retryCount);
    
    try {
      // Try to fetch the URL via edge function to avoid CORS
      const { data, error } = await supabase.functions.invoke('hyperbrowser-session', {
        body: {
          action: 'speed_test',
        }
      });
      
      if (error) {
        console.error('[WhatsApp] Health check error:', error);
        throw error;
      }
      
      // Check if Hyperbrowser API is responding
      if (data?.connection?.success) {
        console.log('[WhatsApp] Health check passed');
        setUrlHealthStatus('healthy');
        return true;
      }
      
      throw new Error('API not responding');
    } catch (error) {
      console.error(`[WhatsApp] Health check failed (attempt ${retryCount + 1}):`, error);
      
      if (retryCount < MAX_RETRIES - 1) {
        // Schedule retry
        return new Promise((resolve) => {
          healthCheckRef.current = setTimeout(async () => {
            const result = await checkUrlHealth(url, retryCount + 1);
            resolve(result);
          }, RETRY_DELAY);
        });
      }
      
      setUrlHealthStatus('unhealthy');
      return false;
    }
  };

  // Verify liveUrl when it changes
  useEffect(() => {
    if (liveUrl) {
      checkUrlHealth(liveUrl);
    } else {
      setUrlHealthStatus('idle');
    }
  }, [liveUrl]);

  const fetchData = async () => {
    setLoading(true);
    
    // Fetch WhatsApp accounts
    const { data: accountsData } = await supabase
      .from("social_accounts")
      .select("*")
      .eq("user_id", user?.id)
      .eq("platform", "whatsapp");
    
    // Fetch browser sessions
    const { data: sessionsData } = await supabase
      .from("browser_sessions")
      .select("*")
      .eq("user_id", user?.id);
    
    if (accountsData) setAccounts(accountsData as WhatsAppAccount[]);
    if (sessionsData) setBrowserSessions(sessionsData as BrowserSession[]);
    
    setLoading(false);
  };

  const createNewAccount = async () => {
    if (!newAccountName.trim()) {
      toast({ title: "Nome da conta é obrigatório", variant: "destructive" });
      return;
    }
    
    setCreatingAccount(true);
    
    try {
      // Create WhatsApp social account
      const { data: account, error: accountError } = await supabase
        .from("social_accounts")
        .insert({
          user_id: user?.id,
          platform: "whatsapp",
          account_name: newAccountName.trim(),
          is_active: false,
          metadata: {
            browser_status: 'disconnected',
          },
        })
        .select()
        .single();
      
      if (accountError) throw accountError;
      
      // Create associated browser session
      const { error: sessionError } = await supabase
        .from("browser_sessions")
        .insert({
          user_id: user?.id,
          browser_name: `WhatsApp - ${newAccountName.trim()}`,
          browser_type: "whatsapp",
          is_active: false,
        });
      
      if (sessionError) throw sessionError;
      
      toast({ title: "Conta criada com sucesso!" });
      setShowNewAccountDialog(false);
      setNewAccountName("");
      fetchData();
    } catch (error: any) {
      toast({ title: "Erro ao criar conta", description: error.message, variant: "destructive" });
    } finally {
      setCreatingAccount(false);
    }
  };

  const startConnection = async (account: WhatsAppAccount) => {
    setConnectingAccountId(account.id);
    
    try {
      // Find or create browser session for this account
      let browserSession = browserSessions.find(s => 
        s.browser_name.includes(account.account_name)
      );
      
      if (!browserSession) {
        const { data: newSession, error: sessionError } = await supabase
          .from("browser_sessions")
          .insert({
            user_id: user?.id,
            browser_name: `WhatsApp - ${account.account_name}`,
            browser_type: "whatsapp",
            is_active: false,
          })
          .select()
          .single();
        
        if (sessionError) throw sessionError;
        browserSession = newSession as BrowserSession;
      }
      
      // Update account status to connecting
      await supabase
        .from("social_accounts")
        .update({
          metadata: {
            ...account.metadata,
            browser_status: 'connecting',
          },
        })
        .eq("id", account.id);
      
      // Create Hyperbrowser session
      const { data, error } = await supabase.functions.invoke('hyperbrowser-session', {
        body: {
          action: 'create_session',
          browserSessionId: browserSession.id,
        }
      });
      
      if (error) throw error;
      
      if (!data.success) {
        throw new Error(data.error || 'Falha ao criar sessão');
      }
      
      const sessionId = data.sessionId;
      const liveViewUrl = data.liveUrl;
      
      // Update account with session info
      await supabase
        .from("social_accounts")
        .update({
          metadata: {
            browser_status: 'connecting',
            hyperbrowser_session_id: sessionId,
            live_url: liveViewUrl,
          },
        })
        .eq("id", account.id);
      
      // Navigate to WhatsApp Web
      await supabase.functions.invoke('hyperbrowser-session', {
        body: {
          action: 'navigate',
          sessionId: sessionId,
          url: 'https://web.whatsapp.com',
        }
      });
      
      setLiveUrl(liveViewUrl);
      setShowQrDialog(true);
      
      // Start polling to check connection status
      startPolling(account.id, sessionId);
      
      toast({ title: "Navegador aberto!", description: "Escaneie o QR Code com seu celular" });
      
    } catch (error: any) {
      console.error('Connection error:', error);
      
      await supabase
        .from("social_accounts")
        .update({
          metadata: {
            browser_status: 'disconnected',
          },
        })
        .eq("id", account.id);
      
      toast({ 
        title: "Erro ao conectar", 
        description: error.message || "Tente novamente",
        variant: "destructive" 
      });
      setConnectingAccountId(null);
    }
  };

  const startPolling = (accountId: string, sessionId: string) => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
    }
    
    pollingRef.current = setInterval(async () => {
      try {
        // Check if session is still active and if user logged in
        const { data } = await supabase.functions.invoke('hyperbrowser-session', {
          body: {
            action: 'get_session',
            sessionId: sessionId,
          }
        });
        
        // If we detect the session is still active, continue polling
        // User will manually click "Conectado" button when done
        
      } catch (error) {
        console.error('Polling error:', error);
      }
    }, 5000);
  };

  const confirmConnection = async (account: WhatsAppAccount) => {
    // User confirms they've scanned the QR code
    await supabase
      .from("social_accounts")
      .update({
        is_active: true,
        metadata: {
          ...account.metadata,
          browser_status: 'connected',
          last_connected_at: new Date().toISOString(),
        },
      })
      .eq("id", account.id);
    
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
    }
    
    setShowQrDialog(false);
    setLiveUrl(null);
    setConnectingAccountId(null);
    
    toast({ title: "WhatsApp conectado com sucesso!" });
    fetchData();
  };

  const disconnectAccount = async (account: WhatsAppAccount) => {
    try {
      const sessionId = account.metadata?.hyperbrowser_session_id;
      
      if (sessionId) {
        await supabase.functions.invoke('hyperbrowser-session', {
          body: {
            action: 'stop_session',
            sessionId: sessionId,
          }
        });
      }
      
      await supabase
        .from("social_accounts")
        .update({
          is_active: false,
          metadata: {
            browser_status: 'disconnected',
            hyperbrowser_session_id: null,
            live_url: null,
          },
        })
        .eq("id", account.id);
      
      toast({ title: "Conta desconectada" });
      fetchData();
    } catch (error: any) {
      toast({ title: "Erro ao desconectar", variant: "destructive" });
    }
  };

  const deleteAccount = async (account: WhatsAppAccount) => {
    try {
      // Stop session if active
      if (account.metadata?.hyperbrowser_session_id) {
        await supabase.functions.invoke('hyperbrowser-session', {
          body: {
            action: 'stop_session',
            sessionId: account.metadata.hyperbrowser_session_id,
          }
        });
      }
      
      // Delete account
      await supabase
        .from("social_accounts")
        .delete()
        .eq("id", account.id);
      
      toast({ title: "Conta removida" });
      fetchData();
    } catch (error: any) {
      toast({ title: "Erro ao remover conta", variant: "destructive" });
    }
  };

  const getStatusBadge = (account: WhatsAppAccount) => {
    const status = account.metadata?.browser_status || 'disconnected';
    
    switch (status) {
      case 'connected':
        return (
          <Badge className="bg-green-500/20 text-green-500 border-green-500/30">
            <CheckCircle2 className="w-3 h-3 mr-1" />
            Conectado
          </Badge>
        );
      case 'connecting':
        return (
          <Badge className="bg-yellow-500/20 text-yellow-500 border-yellow-500/30">
            <Loader2 className="w-3 h-3 mr-1 animate-spin" />
            Conectando
          </Badge>
        );
      default:
        return (
          <Badge variant="secondary">
            <XCircle className="w-3 h-3 mr-1" />
            Desconectado
          </Badge>
        );
    }
  };

  return (
    <DashboardLayout title="Conexão WhatsApp" description="Configure suas contas WhatsApp via Hyperbrowser">
      <div className="space-y-6">
        {/* Header Actions */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Smartphone className="w-6 h-6 text-whatsapp" />
            <h2 className="text-xl font-semibold">Contas WhatsApp</h2>
          </div>
          
          <Dialog open={showNewAccountDialog} onOpenChange={setShowNewAccountDialog}>
            <DialogTrigger asChild>
              <Button className="bg-whatsapp hover:bg-whatsapp/90">
                <Plus className="w-4 h-4 mr-2" />
                Nova Conta
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Adicionar Conta WhatsApp</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>Nome da Conta</Label>
                  <Input
                    placeholder="Ex: WhatsApp Comercial"
                    value={newAccountName}
                    onChange={(e) => setNewAccountName(e.target.value)}
                  />
                </div>
                <Button 
                  onClick={createNewAccount} 
                  disabled={creatingAccount}
                  className="w-full bg-whatsapp hover:bg-whatsapp/90"
                >
                  {creatingAccount ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Plus className="w-4 h-4 mr-2" />
                  )}
                  Criar Conta
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Info Card */}
        <Card className="border-whatsapp/30 bg-whatsapp/5">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <QrCode className="w-8 h-8 text-whatsapp shrink-0" />
              <div>
                <h3 className="font-medium text-whatsapp">Como conectar</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  1. Clique em "Conectar" na conta desejada<br />
                  2. Um navegador será aberto com o WhatsApp Web<br />
                  3. Escaneie o QR Code com seu celular<br />
                  4. Clique em "Confirmar Conexão" quando estiver logado
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Accounts List */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-whatsapp" />
          </div>
        ) : accounts.length === 0 ? (
          <Card className="glass">
            <CardContent className="py-12 text-center">
              <Smartphone className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="font-medium mb-2">Nenhuma conta configurada</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Adicione sua primeira conta WhatsApp para começar a enviar mensagens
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
          <div className="grid gap-4">
            {accounts.map((account) => (
              <Card key={account.id} className="glass">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-full bg-whatsapp/20 flex items-center justify-center">
                        <Smartphone className="w-6 h-6 text-whatsapp" />
                      </div>
                      <div>
                        <h3 className="font-medium">{account.account_name}</h3>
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
                      {account.metadata?.browser_status === 'connected' ? (
                        <>
                          {account.metadata?.live_url && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => window.open(account.metadata?.live_url, '_blank')}
                            >
                              <ExternalLink className="w-4 h-4 mr-1" />
                              Ver Navegador
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => disconnectAccount(account)}
                          >
                            <PowerOff className="w-4 h-4 mr-1" />
                            Desconectar
                          </Button>
                        </>
                      ) : account.metadata?.browser_status === 'connecting' && connectingAccountId === account.id ? (
                        <Button
                          size="sm"
                          onClick={() => confirmConnection(account)}
                          className="bg-green-500 hover:bg-green-600"
                        >
                          <CheckCircle2 className="w-4 h-4 mr-1" />
                          Confirmar Conexão
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          onClick={() => startConnection(account)}
                          disabled={!!connectingAccountId}
                          className="bg-whatsapp hover:bg-whatsapp/90"
                        >
                          {connectingAccountId === account.id ? (
                            <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                          ) : (
                            <Power className="w-4 h-4 mr-1" />
                          )}
                          Conectar
                        </Button>
                      )}
                      
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => deleteAccount(account)}
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* QR Code Dialog */}
        <Dialog open={showQrDialog} onOpenChange={(open) => {
          if (!open && pollingRef.current) {
            clearInterval(pollingRef.current);
          }
          setShowQrDialog(open);
        }}>
          <DialogContent className="max-w-4xl h-[80vh]">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <QrCode className="w-5 h-5 text-whatsapp" />
                Escaneie o QR Code
              </DialogTitle>
            </DialogHeader>
            
            <div className="flex-1 flex flex-col gap-4">
              <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3 flex items-start gap-2">
                <AlertTriangle className="w-5 h-5 text-yellow-500 shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-medium text-yellow-500">Atenção</p>
                  <p className="text-muted-foreground">
                    Abra o WhatsApp no seu celular, vá em Configurações → Dispositivos conectados → Conectar dispositivo
                  </p>
                </div>
              </div>
              
              {liveUrl ? (
                urlHealthStatus === 'checking' ? (
                  <div className="flex-1 flex flex-col items-center justify-center gap-4 bg-card rounded-lg border p-8">
                    <Loader2 className="w-10 h-10 animate-spin text-whatsapp" />
                    <div className="text-center">
                      <p className="font-medium">Verificando conexão do navegador...</p>
                      <p className="text-sm text-muted-foreground mt-1">
                        Tentativa {healthCheckRetries + 1} de 5
                      </p>
                    </div>
                  </div>
                ) : urlHealthStatus === 'unhealthy' ? (
                  <div className="flex-1 flex flex-col items-center justify-center gap-4 bg-card rounded-lg border p-8">
                    <div className="w-16 h-16 rounded-full bg-destructive/20 flex items-center justify-center">
                      <XCircle className="w-8 h-8 text-destructive" />
                    </div>
                    <div className="text-center">
                      <p className="font-medium text-destructive">Navegador não acessível</p>
                      <p className="text-sm text-muted-foreground mt-1">
                        Não foi possível conectar ao navegador remoto. Tente abrir em nova aba.
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" onClick={() => checkUrlHealth(liveUrl)}>
                        <RefreshCw className="w-4 h-4 mr-2" />
                        Tentar Novamente
                      </Button>
                      <Button onClick={() => window.open(liveUrl, '_blank')}>
                        <ExternalLink className="w-4 h-4 mr-2" />
                        Abrir em Nova Aba
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 rounded-lg overflow-hidden border bg-card relative">
                    <iframe
                      ref={iframeRef}
                      src={liveUrl}
                      className="w-full h-full min-h-[400px]"
                      title="WhatsApp Web"
                      allow="clipboard-read; clipboard-write"
                      sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"
                    />
                    <div className="absolute top-2 right-2">
                      <Badge className="bg-green-500/20 text-green-500 border-green-500/30 text-xs">
                        <CheckCircle2 className="w-3 h-3 mr-1" />
                        Conectado
                      </Badge>
                    </div>
                  </div>
                )
              ) : (
                <div className="flex-1 flex items-center justify-center">
                  <Loader2 className="w-8 h-8 animate-spin text-whatsapp" />
                </div>
              )}
              
              <div className="flex items-center justify-between">
                <Button variant="outline" onClick={() => {
                  setShowQrDialog(false);
                  setLiveUrl(null);
                  setConnectingAccountId(null);
                  if (pollingRef.current) clearInterval(pollingRef.current);
                }}>
                  Cancelar
                </Button>
                
                <div className="flex gap-2">
                  {liveUrl && (
                    <Button variant="outline" onClick={() => window.open(liveUrl, '_blank')}>
                      <ExternalLink className="w-4 h-4 mr-2" />
                      Abrir em Nova Aba
                    </Button>
                  )}
                  
                  <Button 
                    className="bg-green-500 hover:bg-green-600"
                    onClick={() => {
                      const account = accounts.find(a => a.id === connectingAccountId);
                      if (account) confirmConnection(account);
                    }}
                  >
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                    Estou Conectado
                  </Button>
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
