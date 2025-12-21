import { useEffect, useState, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import type { Json } from "@/integrations/supabase/types";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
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
  Plus,
  PowerOff,
  Trash2,
  Clock,
  ArrowRight,
  Globe,
  ScanLine,
  RefreshCw,
  ExternalLink,
  Wifi,
  Radio,
  MoreVertical,
  Settings,
  Edit2,
  Link,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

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

const CONNECTION_STEPS = [
  {
    step: 1,
    title: "Abrir WhatsApp Web",
    description: "Clique no botão abaixo para abrir o WhatsApp Web em uma nova aba",
    icon: Globe,
  },
  {
    step: 2,
    title: "Escanear QR Code",
    description: "No seu celular, abra WhatsApp > Menu (⋮) > Dispositivos conectados > Conectar dispositivo",
    icon: ScanLine,
  },
  {
    step: 3,
    title: "Aguardar Detecção",
    description: "Após escanear, a conexão será detectada automaticamente",
    icon: Radio,
  },
];

export default function WhatsAppConnectionPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [accounts, setAccounts] = useState<WhatsAppAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [newAccountName, setNewAccountName] = useState("");
  const [showNewAccountDialog, setShowNewAccountDialog] = useState(false);
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [confirmingConnection, setConfirmingConnection] = useState<string | null>(null);
  const [currentStep, setCurrentStep] = useState(1);
  const [isWaitingForConnection, setIsWaitingForConnection] = useState(false);
  const [waitingProgress, setWaitingProgress] = useState(0);
  const [waitingSeconds, setWaitingSeconds] = useState(0);
  const whatsappWindowRef = useRef<Window | null>(null);
  const checkIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Fetch accounts on mount
  useEffect(() => {
    if (user) void fetchAccounts();
  }, [user]);

  // Real-time subscription for automatic connection detection
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel('whatsapp-connection-changes')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'social_accounts',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const updated = payload.new as any;
          if (updated.platform === 'whatsapp' && updated.is_verified) {
            console.log('[WhatsApp] Connection detected via realtime!');
            toast({ 
              title: "WhatsApp Conectado!", 
              description: "Conexão detectada automaticamente." 
            });
            setIsWaitingForConnection(false);
            setCurrentStep(1);
            fetchAccounts();
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  // Waiting timer and progress
  useEffect(() => {
    if (!isWaitingForConnection) {
      setWaitingProgress(0);
      setWaitingSeconds(0);
      if (checkIntervalRef.current) {
        clearInterval(checkIntervalRef.current);
        checkIntervalRef.current = null;
      }
      return;
    }

    const maxWaitTime = 120; // 2 minutes max
    let elapsed = 0;

    checkIntervalRef.current = setInterval(() => {
      elapsed += 1;
      setWaitingSeconds(elapsed);
      setWaitingProgress((elapsed / maxWaitTime) * 100);

      // Check if WhatsApp window was closed
      if (whatsappWindowRef.current && whatsappWindowRef.current.closed) {
        console.log('[WhatsApp] Window closed, prompting user');
        // Don't stop waiting, user might have connected
      }

      if (elapsed >= maxWaitTime) {
        setIsWaitingForConnection(false);
        toast({
          title: "Tempo esgotado",
          description: "Clique em 'Conectar' na conta para confirmar manualmente.",
          variant: "destructive"
        });
      }
    }, 1000);

    return () => {
      if (checkIntervalRef.current) {
        clearInterval(checkIntervalRef.current);
      }
    };
  }, [isWaitingForConnection]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (checkIntervalRef.current) {
        clearInterval(checkIntervalRef.current);
      }
    };
  }, []);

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

  const createNewAccount = async () => {
    if (!user || !newAccountName.trim()) return;
    setCreatingAccount(true);
    try {
      const { error } = await supabase.from("social_accounts").insert({
        user_id: user.id,
        platform: "whatsapp",
        account_name: newAccountName.trim(),
        is_active: false,
        is_verified: false,
        metadata: { browser_status: "disconnected" } as unknown as Json,
      });

      if (error) throw error;

      toast({ title: "Conta criada com sucesso!" });
      setNewAccountName("");
      setShowNewAccountDialog(false);
      await fetchAccounts();
    } catch (error) {
      toast({ title: "Erro ao criar conta", variant: "destructive" });
    } finally {
      setCreatingAccount(false);
    }
  };

  const openWhatsAppWeb = () => {
    const win = window.open("https://web.whatsapp.com", "_blank", "noopener,noreferrer");
    whatsappWindowRef.current = win;
    setCurrentStep(2);
    setIsWaitingForConnection(true);
    toast({
      title: "WhatsApp Web aberto",
      description: "Escaneie o QR Code e aguarde a detecção automática."
    });
  };

  const stopWaiting = () => {
    setIsWaitingForConnection(false);
    setCurrentStep(1);
  };

  const confirmConnection = async (account: WhatsAppAccount) => {
    setConfirmingConnection(account.id);
    try {
      await supabase
        .from("social_accounts")
        .update({
          is_active: true,
          is_verified: true,
          metadata: JSON.parse(JSON.stringify({
            ...account.metadata,
            browser_status: "connected",
            last_connected_at: new Date().toISOString(),
            connection_type: "whatsapp-web",
          })),
        })
        .eq("id", account.id);

      toast({ 
        title: "WhatsApp conectado!", 
        description: "Sua conta foi vinculada com sucesso." 
      });
      setCurrentStep(1);
      await fetchAccounts();
    } catch (error) {
      toast({ title: "Erro ao confirmar conexão", variant: "destructive" });
    } finally {
      setConfirmingConnection(null);
    }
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

  const deleteAccount = async (account: WhatsAppAccount) => {
    try {
      await supabase.from("social_accounts").delete().eq("id", account.id);
      toast({ title: "Conta removida" });
      await fetchAccounts();
    } catch (error) {
      toast({ title: "Erro ao remover conta", variant: "destructive" });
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

  const getSessionAge = (account: WhatsAppAccount) => {
    const savedAt = account.metadata?.last_connected_at;
    if (!savedAt) return null;
    
    const saved = new Date(savedAt);
    const now = new Date();
    const diffMs = now.getTime() - saved.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);
    
    if (diffDays > 0) return `${diffDays}d atrás`;
    if (diffHours > 0) return `${diffHours}h atrás`;
    return "Agora";
  };

  const disconnectedAccounts = accounts.filter(
    a => !a.is_verified || a.metadata?.browser_status !== "connected"
  );

  return (
    <DashboardLayout
      title="Conexão WhatsApp"
      description="Conecte suas contas usando o WhatsApp Web"
    >
      <div className="space-y-6 max-w-4xl mx-auto">
        {/* Header Actions */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Smartphone className="w-6 h-6 text-whatsapp" />
            <h1 className="text-xl font-semibold">Contas WhatsApp</h1>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => fetchAccounts()} disabled={loading}>
              <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
              Atualizar
            </Button>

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
                    disabled={creatingAccount || !newAccountName.trim()}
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
        </div>

        {/* Connection Steps Card */}
        <Card className="border-whatsapp/30 bg-gradient-to-br from-whatsapp/5 to-whatsapp/10">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-whatsapp">
              <QrCode className="w-6 h-6" />
              Como Conectar
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Steps */}
            <div className="grid gap-4 md:grid-cols-3">
              {CONNECTION_STEPS.map((item, index) => {
                const Icon = item.icon;
                const isActive = currentStep === item.step;
                const isCompleted = currentStep > item.step;
                
                return (
                  <div
                    key={item.step}
                    className={`relative p-4 rounded-xl border-2 transition-all ${
                      isActive 
                        ? "border-whatsapp bg-whatsapp/10 shadow-lg" 
                        : isCompleted 
                          ? "border-green-500/50 bg-green-500/5" 
                          : "border-muted bg-muted/20"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                        isActive 
                          ? "bg-whatsapp text-white" 
                          : isCompleted 
                            ? "bg-green-500 text-white" 
                            : "bg-muted text-muted-foreground"
                      }`}>
                        {isCompleted ? (
                          <CheckCircle2 className="w-5 h-5" />
                        ) : (
                          <Icon className="w-5 h-5" />
                        )}
                      </div>
                      <div>
                        <p className={`font-semibold text-sm ${isActive ? "text-whatsapp" : ""}`}>
                          Passo {item.step}
                        </p>
                        <p className="font-medium">{item.title}</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {item.description}
                        </p>
                      </div>
                    </div>
                    
                    {/* Arrow connector */}
                    {index < CONNECTION_STEPS.length - 1 && (
                      <div className="hidden md:block absolute -right-4 top-1/2 -translate-y-1/2 z-10">
                        <ArrowRight className="w-6 h-6 text-muted-foreground" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Action Buttons or Waiting State */}
            {isWaitingForConnection ? (
              <div className="pt-4 border-t border-whatsapp/20 space-y-4">
                {/* Waiting Animation */}
                <div className="flex items-center gap-4 p-4 bg-whatsapp/10 rounded-xl border border-whatsapp/30">
                  <div className="relative">
                    <div className="w-12 h-12 rounded-full bg-whatsapp/20 flex items-center justify-center">
                      <Radio className="w-6 h-6 text-whatsapp animate-pulse" />
                    </div>
                    <div className="absolute inset-0 rounded-full border-2 border-whatsapp/50 animate-ping" />
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-whatsapp flex items-center gap-2">
                      <Wifi className="w-4 h-4 animate-pulse" />
                      Aguardando conexão...
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Escaneie o QR Code no WhatsApp Web. A conexão será detectada automaticamente.
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <Progress value={waitingProgress} className="h-2 flex-1" />
                      <span className="text-xs text-muted-foreground w-12">
                        {Math.floor(waitingSeconds / 60)}:{(waitingSeconds % 60).toString().padStart(2, '0')}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex gap-3">
                  <Button
                    onClick={stopWaiting}
                    variant="outline"
                    size="sm"
                  >
                    <XCircle className="w-4 h-4 mr-2" />
                    Cancelar
                  </Button>
                  
                  {disconnectedAccounts.length > 0 && (
                    <Button
                      onClick={() => disconnectedAccounts[0] && confirmConnection(disconnectedAccounts[0])}
                      variant="outline"
                      size="sm"
                      className="border-whatsapp text-whatsapp hover:bg-whatsapp/10"
                      disabled={confirmingConnection !== null}
                    >
                      {confirmingConnection ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 mr-2" />
                      )}
                      Confirmar Manualmente
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-3 pt-4 border-t border-whatsapp/20">
                <Button
                  onClick={openWhatsAppWeb}
                  className="bg-whatsapp hover:bg-whatsapp/90 gap-2"
                  size="lg"
                  disabled={accounts.length === 0}
                >
                  <Globe className="w-5 h-5" />
                  Abrir WhatsApp Web
                  <ExternalLink className="w-4 h-4" />
                </Button>

                {accounts.length === 0 && (
                  <p className="text-sm text-muted-foreground self-center">
                    Adicione uma conta primeiro para conectar
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Accounts List */}
        <div className="space-y-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Smartphone className="w-5 h-5" />
            Suas Contas
          </h2>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-whatsapp" />
            </div>
          ) : accounts.length === 0 ? (
            <Card className="glass border-dashed">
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
            <div className="grid gap-4">
              {accounts.map((account) => {
                const isConnected = account.is_verified && account.metadata?.browser_status === "connected";
                
                return (
                  <Card key={account.id} className={`glass transition-all ${isConnected ? "border-green-500/30" : ""}`}>
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                            isConnected ? "bg-green-500/20" : "bg-whatsapp/20"
                          }`}>
                            <Smartphone className={`w-6 h-6 ${isConnected ? "text-green-500" : "text-whatsapp"}`} />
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
                              {isConnected && account.metadata?.last_connected_at && (
                                <TooltipProvider>
                                  <Tooltip>
                                    <TooltipTrigger>
                                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                                        <Clock className="w-3 h-3" />
                                        {getSessionAge(account)}
                                      </span>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      <p>Última conexão: {new Date(account.metadata.last_connected_at).toLocaleString()}</p>
                                    </TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {!isConnected ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                openWhatsAppWeb();
                              }}
                              className="border-whatsapp text-whatsapp hover:bg-whatsapp/10"
                            >
                              <Link className="w-4 h-4 mr-1" />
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
                              {!isConnected && (
                                <>
                                  <DropdownMenuItem onClick={() => confirmConnection(account)}>
                                    <CheckCircle2 className="w-4 h-4 mr-2" />
                                    Confirmar Conexão Manual
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                </>
                              )}
                              <DropdownMenuItem onClick={() => {
                                const newName = prompt("Novo nome da conta:", account.account_name);
                                if (newName && newName.trim()) {
                                  supabase
                                    .from("social_accounts")
                                    .update({ account_name: newName.trim() })
                                    .eq("id", account.id)
                                    .then(() => {
                                      toast({ title: "Nome atualizado" });
                                      fetchAccounts();
                                    });
                                }
                              }}>
                                <Edit2 className="w-4 h-4 mr-2" />
                                Renomear
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => {
                                window.open("https://web.whatsapp.com", "_blank");
                              }}>
                                <Globe className="w-4 h-4 mr-2" />
                                Abrir WhatsApp Web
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
    </DashboardLayout>
  );
}
