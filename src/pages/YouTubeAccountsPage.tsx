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
  Youtube,
  XCircle,
  RefreshCw,
  Loader2,
  Wifi,
  WifiOff,
  Plus,
  ExternalLink,
} from "lucide-react";

interface YouTubeAccount {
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
    channel_name?: string;
    channel_id?: string;
    connected_at?: string;
  } | null;
}

export default function YouTubeAccountsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [accounts, setAccounts] = useState<YouTubeAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  
  const [newAccount, setNewAccount] = useState({
    name: "",
    apiKey: "",
    channelId: "",
  });

  useEffect(() => {
    if (user) fetchAccounts();
  }, [user]);

  const fetchAccounts = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("social_accounts")
      .select("*")
      .eq("platform", "youtube")
      .order("created_at", { ascending: false });

    if (data) {
      setAccounts(data.map(s => ({
        ...s,
        metadata: s.metadata as YouTubeAccount["metadata"]
      })));
    }
    if (error) console.error(error);
    setLoading(false);
  };

  const handleAddAccount = async () => {
    if (!newAccount.name || !newAccount.apiKey) {
      toast({ title: "Erro", description: "Preencha todos os campos obrigatórios", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.from("social_accounts").insert({
        user_id: user?.id,
        platform: "youtube",
        account_name: newAccount.name,
        access_token: newAccount.apiKey,
        account_id: newAccount.channelId || null,
        is_verified: true,
        is_active: true,
        daily_limit: 200,
        hourly_limit: 30,
        metadata: {
          channel_name: newAccount.name,
          channel_id: newAccount.channelId,
          connected_at: new Date().toISOString(),
        }
      });

      if (error) throw error;

      toast({ title: "Sucesso!", description: "Canal YouTube adicionado com sucesso" });
      setShowAddDialog(false);
      setNewAccount({ name: "", apiKey: "", channelId: "" });
      fetchAccounts();
    } catch (error) {
      toast({ title: "Erro", description: "Erro ao adicionar canal", variant: "destructive" });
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
      toast({ title: "Canal removido" });
      fetchAccounts();
    }
  };

  return (
    <DashboardLayout
      title="YouTube"
      description="Configure seus canais do YouTube"
    >
      <div className="space-y-6 animate-fade-in">
        {/* Hero Section */}
        <div className="glass p-8 rounded-2xl text-center relative overflow-hidden group">
          <div className="absolute inset-0 bg-gradient-to-br from-youtube/5 via-transparent to-youtube/10 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
          
          <div className="relative">
            <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-youtube flex items-center justify-center shadow-lg shadow-youtube/20 animate-scale-in">
              <Youtube className="w-10 h-10 text-white" />
            </div>
            <h2 className="text-2xl font-display font-bold mb-2">Conecte seu YouTube</h2>
            <p className="text-muted-foreground mb-6 max-w-md mx-auto">
              Adicione seu canal do YouTube para gerenciar comentários e interações.
            </p>
            <Button 
              variant="outline"
              size="lg" 
              onClick={() => setShowAddDialog(true)}
              className="hover-scale border-youtube text-youtube hover:bg-youtube/10"
            >
              <Plus className="w-5 h-5 mr-2" /> Adicionar Canal
            </Button>
          </div>
        </div>

        {/* Connected Accounts */}
        <div>
          <h3 className="font-display font-bold text-lg mb-4 flex items-center gap-2">
            <Youtube className="w-5 h-5 text-youtube" /> Canais Conectados
          </h3>

          {loading ? (
            <div className="text-center py-8">
              <Loader2 className="w-8 h-8 mx-auto animate-spin text-youtube" />
            </div>
          ) : accounts.length === 0 ? (
            <div className="glass p-8 rounded-xl text-center border-2 border-dashed border-muted animate-fade-in">
              <WifiOff className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground mb-4">Nenhum canal YouTube conectado</p>
              <Button variant="outline" onClick={() => setShowAddDialog(true)} className="hover-scale">
                <Plus className="w-4 h-4 mr-2" /> Adicionar primeiro canal
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {accounts.map((account, index) => (
                <div 
                  key={account.id} 
                  className="glass p-5 rounded-xl border-l-4 border-youtube hover:shadow-lg hover:shadow-youtube/10 transition-all duration-300 animate-fade-in"
                  style={{ animationDelay: `${index * 100}ms` }}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-youtube/20 flex items-center justify-center relative">
                        <Youtube className="w-6 h-6 text-youtube" />
                        {account.is_active && account.is_verified && (
                          <span className="absolute -top-1 -right-1 flex h-3 w-3">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-youtube opacity-75" />
                            <span className="relative inline-flex rounded-full h-3 w-3 bg-youtube" />
                          </span>
                        )}
                      </div>
                      <div>
                        <h3 className="font-display font-bold">{account.account_name}</h3>
                        {account.metadata?.channel_id && (
                          <p className="text-sm text-muted-foreground">ID: {account.metadata.channel_id}</p>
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
                        <Badge className="bg-youtube">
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
                      <span className="text-muted-foreground">Interações hoje</span>
                      <span className="font-medium">{account.sends_today}/{account.daily_limit}</span>
                    </div>

                    <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-youtube h-2 rounded-full transition-all duration-1000 ease-out"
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
            <CardTitle>Como configurar o YouTube</CardTitle>
            <CardDescription>Siga os passos para conectar seu canal</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid md:grid-cols-3 gap-4">
              {[
                { step: 1, title: "Acesse Google Cloud", desc: "Crie um projeto no console.cloud.google.com" },
                { step: 2, title: "Ative YouTube Data API", desc: "Habilite a API e crie credenciais" },
                { step: 3, title: "Obtenha a API Key", desc: "Cole a chave API na plataforma" },
              ].map((item) => (
                <div key={item.step} className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-youtube/20 flex items-center justify-center flex-shrink-0">
                    <span className="text-youtube font-bold">{item.step}</span>
                  </div>
                  <div>
                    <h4 className="font-medium">{item.title}</h4>
                    <p className="text-sm text-muted-foreground">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
            <Button variant="link" className="text-youtube p-0" asChild>
              <a href="https://console.cloud.google.com" target="_blank" rel="noopener noreferrer">
                <ExternalLink className="w-4 h-4 mr-1" /> Acessar Google Cloud Console
              </a>
            </Button>
          </CardContent>
        </Card>

        {/* Add Account Dialog */}
        <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Youtube className="w-5 h-5 text-youtube" /> Adicionar Canal YouTube
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Nome do canal *</Label>
                <Input
                  placeholder="Ex: Meu Canal"
                  value={newAccount.name}
                  onChange={(e) => setNewAccount({ ...newAccount, name: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>API Key *</Label>
                <Input
                  type="password"
                  placeholder="Cole sua YouTube API Key"
                  value={newAccount.apiKey}
                  onChange={(e) => setNewAccount({ ...newAccount, apiKey: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Channel ID (opcional)</Label>
                <Input
                  placeholder="ID do canal"
                  value={newAccount.channelId}
                  onChange={(e) => setNewAccount({ ...newAccount, channelId: e.target.value })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowAddDialog(false)}>
                Cancelar
              </Button>
              <Button onClick={handleAddAccount} disabled={saving} className="bg-youtube hover:bg-youtube/90">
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
