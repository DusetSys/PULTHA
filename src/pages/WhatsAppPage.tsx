import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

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
}

export default function WhatsAppPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [accounts, setAccounts] = useState<WhatsAppAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newAccountName, setNewAccountName] = useState("");
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [connectingAccount, setConnectingAccount] = useState<WhatsAppAccount | null>(null);
  const [liveUrl, setLiveUrl] = useState<string | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  
  const statusPollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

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
      // Close session first
      if (account.metadata?.session_id) {
        await supabase.functions.invoke("whatsapp-v2", {
          body: { action: "close_session", accountId: account.id },
        });
      }

      // Delete from DB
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

  const openLiveView = () => {
    if (liveUrl) {
      window.open(liveUrl, "_blank", "width=1200,height=800");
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
    <DashboardLayout title="WhatsApp" description="Gerenciar conexões WhatsApp">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Suas Contas</h2>
            <p className="text-muted-foreground">
              {accounts.length} conta{accounts.length !== 1 ? "s" : ""} cadastrada{accounts.length !== 1 ? "s" : ""}
            </p>
          </div>
          <Button onClick={() => setShowAddDialog(true)} className="bg-whatsapp hover:bg-whatsapp/90">
            <Plus className="w-4 h-4 mr-2" /> Nova Conta
          </Button>
        </div>

        {/* Accounts Grid */}
        {accounts.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Smartphone className="w-16 h-16 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">Nenhuma conta WhatsApp</h3>
              <p className="text-muted-foreground mb-4 text-center">
                Adicione sua primeira conta para começar a usar o disparo automático.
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
                </CardHeader>
                <CardContent>
                  <div className="flex gap-2 mt-4">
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
                          setConnectingAccount(account);
                          handleCreateAccount();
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
                Clique no botão abaixo para abrir o navegador e escanear o QR code com seu celular.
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
      </div>
    </DashboardLayout>
  );
}
