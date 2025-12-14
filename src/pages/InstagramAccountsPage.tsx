import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  Trash2,
  Instagram,
  CheckCircle,
  XCircle,
  RefreshCw,
  Loader2,
  Wifi,
  WifiOff,
  Plus,
  Key,
  Settings2,
  ExternalLink,
} from "lucide-react";

interface InstagramAccount {
  id: string;
  account_name: string;
  account_id: string | null;
  is_active: boolean;
  is_verified: boolean;
  daily_limit: number;
  hourly_limit: number;
  sends_today: number;
  sends_this_hour: number;
  created_at: string;
  metadata: {
    username?: string;
    connected_at?: string;
  } | null;
}

export default function InstagramAccountsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [accounts, setAccounts] = useState<InstagramAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  
  const [newAccount, setNewAccount] = useState({
    name: "",
    accessToken: "",
    businessId: "",
  });

  useEffect(() => {
    if (user) fetchAccounts();
  }, [user]);

  const fetchAccounts = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("social_accounts")
      .select("*")
      .eq("platform", "instagram")
      .order("created_at", { ascending: false });

    if (data) {
      setAccounts(data.map(s => ({
        ...s,
        metadata: s.metadata as InstagramAccount["metadata"]
      })));
    }
    if (error) console.error(error);
    setLoading(false);
  };

  const handleAddAccount = async () => {
    if (!newAccount.name || !newAccount.accessToken) {
      toast({ title: "Erro", description: "Preencha todos os campos obrigatórios", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.from("social_accounts").insert({
        user_id: user?.id,
        platform: "instagram",
        account_name: newAccount.name,
        access_token: newAccount.accessToken,
        account_id: newAccount.businessId || null,
        is_verified: true,
        is_active: true,
        daily_limit: 300,
        hourly_limit: 40,
        metadata: {
          username: newAccount.name,
          connected_at: new Date().toISOString(),
        }
      });

      if (error) throw error;

      toast({ title: "Sucesso!", description: "Conta Instagram adicionada com sucesso" });
      setShowAddDialog(false);
      setNewAccount({ name: "", accessToken: "", businessId: "" });
      fetchAccounts();
    } catch (error) {
      toast({ title: "Erro", description: "Erro ao adicionar conta", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const toggleAccount = async (id: string, isActive: boolean) => {
    await supabase.from("social_accounts").update({ is_active: !isActive }).eq("id", id);
    fetchAccounts();
  };

  const deleteAccount = async (id: string) => {
    const { error } = await supabase.from("social_accounts").delete().eq("id", id);
    if (!error) {
      toast({ title: "Conta removida" });
      fetchAccounts();
    }
  };

  return (
    <DashboardLayout
      title="Instagram"
      description="Configure suas contas e perfis do Instagram"
    >
      <div className="space-y-6 animate-fade-in">
        {/* Hero Section */}
        <div className="glass p-8 rounded-2xl text-center relative overflow-hidden group">
          <div className="absolute inset-0 bg-gradient-to-br from-instagram-pink/5 via-transparent to-instagram-orange/10 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
          
          <div className="relative">
            <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-gradient-to-br from-instagram-pink to-instagram-orange flex items-center justify-center shadow-lg shadow-instagram-pink/20 animate-scale-in">
              <Instagram className="w-10 h-10 text-white" />
            </div>
            <h2 className="text-2xl font-display font-bold mb-2">Conecte seu Instagram</h2>
            <p className="text-muted-foreground mb-6 max-w-md mx-auto">
              Adicione sua conta do Instagram Business para enviar mensagens e gerenciar campanhas.
            </p>
            <Button 
              variant="outline"
              size="lg" 
              onClick={() => setShowAddDialog(true)}
              className="hover-scale border-instagram-pink text-instagram-pink hover:bg-instagram-pink/10"
            >
              <Plus className="w-5 h-5 mr-2" /> Adicionar Conta
            </Button>
          </div>
        </div>

        {/* Connected Accounts */}
        <div>
          <h3 className="font-display font-bold text-lg mb-4 flex items-center gap-2">
            <Instagram className="w-5 h-5 text-instagram-pink" /> Contas Conectadas
          </h3>

          {loading ? (
            <div className="text-center py-8">
              <Loader2 className="w-8 h-8 mx-auto animate-spin text-instagram-pink" />
            </div>
          ) : accounts.length === 0 ? (
            <div className="glass p-8 rounded-xl text-center border-2 border-dashed border-muted animate-fade-in">
              <WifiOff className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground mb-4">Nenhuma conta Instagram conectada</p>
              <Button variant="outline" onClick={() => setShowAddDialog(true)} className="hover-scale">
                <Plus className="w-4 h-4 mr-2" /> Adicionar primeira conta
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {accounts.map((account, index) => (
                <div 
                  key={account.id} 
                  className="glass p-5 rounded-xl border-l-4 border-instagram-pink hover:shadow-lg hover:shadow-instagram-pink/10 transition-all duration-300 animate-fade-in"
                  style={{ animationDelay: `${index * 100}ms` }}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-gradient-to-r from-instagram-pink/20 to-instagram-orange/20 flex items-center justify-center relative">
                        <Instagram className="w-6 h-6 text-instagram-pink" />
                        {account.is_active && account.is_verified && (
                          <span className="absolute -top-1 -right-1 flex h-3 w-3">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-instagram-pink opacity-75" />
                            <span className="relative inline-flex rounded-full h-3 w-3 bg-instagram-pink" />
                          </span>
                        )}
                      </div>
                      <div>
                        <h3 className="font-display font-bold">{account.account_name}</h3>
                        {account.metadata?.username && (
                          <p className="text-sm text-muted-foreground">@{account.metadata.username}</p>
                        )}
                      </div>
                    </div>
                    <Switch
                      checked={account.is_active}
                      onCheckedChange={() => toggleAccount(account.id, account.is_active)}
                    />
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Status</span>
                      {account.is_verified && account.is_active ? (
                        <Badge className="bg-gradient-to-r from-instagram-pink to-instagram-orange">
                          <Wifi className="w-3 h-3 mr-1" /> Conectado
                        </Badge>
                      ) : account.is_verified ? (
                        <Badge variant="secondary">
                          <WifiOff className="w-3 h-3 mr-1" /> Pausado
                        </Badge>
                      ) : (
                        <Badge variant="destructive">
                          <XCircle className="w-3 h-3 mr-1" /> Desconectado
                        </Badge>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Envios hoje</span>
                      <span className="font-medium">{account.sends_today}/{account.daily_limit}</span>
                    </div>

                    <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-gradient-to-r from-instagram-pink to-instagram-orange h-2 rounded-full transition-all duration-1000 ease-out"
                        style={{ width: `${Math.min(100, (account.sends_today / account.daily_limit) * 100)}%` }}
                      />
                    </div>

                    <div className="flex gap-2 pt-2">
                      <Button variant="outline" size="sm" className="flex-1 hover-scale">
                        <RefreshCw className="w-4 h-4 mr-1" /> Verificar
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:bg-destructive/10"
                        onClick={() => deleteAccount(account.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Instructions */}
        <Card className="glass animate-fade-in" style={{ animationDelay: "200ms" }}>
          <CardHeader>
            <CardTitle>Como configurar o Instagram</CardTitle>
            <CardDescription>Siga os passos para conectar sua conta</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid md:grid-cols-3 gap-4">
              {[
                { step: 1, title: "Conta Business", desc: "Converta seu Instagram para conta Business" },
                { step: 2, title: "Vincule ao Facebook", desc: "Conecte a uma página do Facebook" },
                { step: 3, title: "Obtenha o Access Token", desc: "Gere o token via Facebook Developers" },
              ].map((item) => (
                <div key={item.step} className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-r from-instagram-pink/20 to-instagram-orange/20 flex items-center justify-center flex-shrink-0">
                    <span className="text-instagram-pink font-bold">{item.step}</span>
                  </div>
                  <div>
                    <h4 className="font-medium">{item.title}</h4>
                    <p className="text-sm text-muted-foreground">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
            <Button variant="link" className="text-instagram-pink p-0" asChild>
              <a href="https://developers.facebook.com" target="_blank" rel="noopener noreferrer">
                <ExternalLink className="w-4 h-4 mr-1" /> Acessar Facebook Developers
              </a>
            </Button>
          </CardContent>
        </Card>

        {/* Add Account Dialog */}
        <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Instagram className="w-5 h-5 text-instagram-pink" /> Adicionar Conta Instagram
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Nome/Username *</Label>
                <Input
                  placeholder="Ex: @minha_conta"
                  value={newAccount.name}
                  onChange={(e) => setNewAccount({ ...newAccount, name: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Access Token *</Label>
                <Input
                  type="password"
                  placeholder="Cole seu token de acesso"
                  value={newAccount.accessToken}
                  onChange={(e) => setNewAccount({ ...newAccount, accessToken: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Instagram Business ID (opcional)</Label>
                <Input
                  placeholder="ID da conta business"
                  value={newAccount.businessId}
                  onChange={(e) => setNewAccount({ ...newAccount, businessId: e.target.value })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowAddDialog(false)}>
                Cancelar
              </Button>
              <Button onClick={handleAddAccount} disabled={saving} className="bg-gradient-to-r from-instagram-pink to-instagram-orange hover:opacity-90">
                {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Plus className="w-4 h-4 mr-2" />}
                Adicionar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
