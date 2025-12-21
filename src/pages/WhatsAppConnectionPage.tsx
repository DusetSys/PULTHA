import { useEffect, useState } from "react";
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
} from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import BrowserSessionsPanel from "@/components/BrowserSessionsPanel";
import PuppeteerWhatsAppPanel from "@/components/PuppeteerWhatsAppPanel";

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
  metadata: AccountMetadata | null;
}

export default function WhatsAppConnectionPage() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [accounts, setAccounts] = useState<WhatsAppAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [newAccountName, setNewAccountName] = useState("");
  const [showNewAccountDialog, setShowNewAccountDialog] = useState(false);
  const [creatingAccount, setCreatingAccount] = useState(false);

  useEffect(() => {
    if (user) void fetchAccounts();
  }, [user]);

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
    const status = account.metadata?.browser_status || "disconnected";

    switch (status) {
      case "connected":
        return (
          <Badge className="bg-green-500/20 text-green-500 border-green-500/30">
            <CheckCircle2 className="w-3 h-3 mr-1" />
            Conectado
          </Badge>
        );
      case "connecting":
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

  return (
    <DashboardLayout
      title="Conexão WhatsApp"
      description="Conecte suas contas usando o WhatsApp Web"
    >
      <div className="space-y-6">
        {/* Header Actions */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Smartphone className="w-6 h-6 text-whatsapp" />
            <h1 className="text-xl font-semibold">Contas WhatsApp</h1>
          </div>

          <div className="flex items-center gap-2">
            <BrowserSessionsPanel />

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
        </div>

        {/* Puppeteer Panel - Self-hosted server */}
        {accounts.length > 0 && (
          <PuppeteerWhatsAppPanel
            accountId={accounts[0].id}
            accountName={accounts[0].account_name}
            onConnected={async (phoneNumber) => {
              const account = accounts[0];
              await supabase
                .from("social_accounts")
                .update({
                  is_active: true,
                  is_verified: true,
                  metadata: JSON.parse(JSON.stringify({
                    ...account.metadata,
                    phone_number: phoneNumber || account.metadata?.phone_number,
                    browser_status: "connected",
                    last_connected_at: new Date().toISOString(),
                    connection_type: "puppeteer",
                  })),
                })
                .eq("id", account.id);
              toast({ title: "WhatsApp conectado via Puppeteer!" });
              await fetchAccounts();
            }}
            onDisconnected={async () => {
              const account = accounts[0];
              await supabase
                .from("social_accounts")
                .update({
                  is_active: false,
                  metadata: JSON.parse(JSON.stringify({
                    ...account.metadata,
                    browser_status: "disconnected",
                  })),
                })
                .eq("id", account.id);
              await fetchAccounts();
            }}
          />
        )}

        {/* Info Card */}
        <Card className="border-whatsapp/30 bg-whatsapp/5">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <QrCode className="w-8 h-8 text-whatsapp shrink-0" />
              <div>
                <h2 className="font-medium text-whatsapp">Como conectar</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  1. Clique em "Conectar via Puppeteer" acima<br />
                  2. Aguarde o QR Code aparecer<br />
                  3. Escaneie o QR Code com seu celular<br />
                  4. A conexão será detectada automaticamente!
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
                          {account.metadata?.browser_status === "connected" && account.metadata?.last_connected_at && (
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
                      {account.metadata?.browser_status === "connected" && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => disconnectAccount(account)}
                        >
                          <PowerOff className="w-4 h-4 mr-1" />
                          Desconectar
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
      </div>
    </DashboardLayout>
  );
}
