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
  Send,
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
  Bot,
} from "lucide-react";

interface TelegramAccount {
  id: string;
  account_name: string;
  account_id: string | null;
  bot_token: string | null;
  is_active: boolean;
  is_verified: boolean;
  daily_limit: number;
  hourly_limit: number;
  sends_today: number;
  sends_this_hour: number;
  created_at: string;
  metadata: {
    bot_username?: string;
    connected_at?: string;
  } | null;
}

export default function TelegramAccountsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [accounts, setAccounts] = useState<TelegramAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  
  const [newAccount, setNewAccount] = useState({
    name: "",
    botToken: "",
    chatId: "",
  });

  useEffect(() => {
    if (user) fetchAccounts();
  }, [user]);

  const fetchAccounts = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("social_accounts")
      .select("*")
      .eq("platform", "telegram")
      .order("created_at", { ascending: false });

    if (data) {
      setAccounts(data.map(s => ({
        ...s,
        metadata: s.metadata as TelegramAccount["metadata"]
      })));
    }
    if (error) console.error(error);
    setLoading(false);
  };

  const handleAddAccount = async () => {
    if (!newAccount.name || !newAccount.botToken) {
      toast({ title: "Erro", description: "Preencha todos os campos obrigatórios", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      // Validate bot token by calling Telegram API
      const response = await fetch(`https://api.telegram.org/bot${newAccount.botToken}/getMe`);
      const botInfo = await response.json();
      
      if (!botInfo.ok) {
        throw new Error("Token inválido");
      }

      const { error } = await supabase.from("social_accounts").insert({
        user_id: user?.id,
        platform: "telegram",
        account_name: newAccount.name,
        bot_token: newAccount.botToken,
        account_id: newAccount.chatId || null,
        is_verified: true,
        is_active: true,
        daily_limit: 1000,
        hourly_limit: 100,
        metadata: {
          bot_username: botInfo.result.username,
          connected_at: new Date().toISOString(),
        }
      });

      if (error) throw error;

      toast({ title: "Sucesso!", description: `Bot @${botInfo.result.username} adicionado com sucesso` });
      setShowAddDialog(false);
      setNewAccount({ name: "", botToken: "", chatId: "" });
      fetchAccounts();
    } catch (error) {
      toast({ title: "Erro", description: error instanceof Error ? error.message : "Erro ao adicionar bot", variant: "destructive" });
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
      toast({ title: "Bot removido" });
      fetchAccounts();
    }
  };

  return (
    <DashboardLayout
      title="Telegram"
      description="Configure seus bots e contas do Telegram"
    >
      <div className="space-y-6 animate-fade-in">
        {/* Hero Section */}
        <div className="glass p-8 rounded-2xl text-center relative overflow-hidden group">
          <div className="absolute inset-0 bg-gradient-to-br from-telegram/5 via-transparent to-telegram/10 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
          
          <div className="relative">
            <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-gradient-to-br from-telegram to-telegram/70 flex items-center justify-center shadow-lg shadow-telegram/20 animate-scale-in">
              <Send className="w-10 h-10 text-white" />
            </div>
            <h2 className="text-2xl font-display font-bold mb-2">Conecte seu Telegram</h2>
            <p className="text-muted-foreground mb-6 max-w-md mx-auto">
              Adicione bots do Telegram para enviar mensagens e gerenciar grupos/canais.
            </p>
            <Button 
              variant="telegram"
              size="lg" 
              onClick={() => setShowAddDialog(true)}
              className="hover-scale"
            >
              <Bot className="w-5 h-5 mr-2" /> Adicionar Bot
            </Button>
          </div>
        </div>

        {/* Connected Accounts */}
        <div>
          <h3 className="font-display font-bold text-lg mb-4 flex items-center gap-2">
            <Bot className="w-5 h-5 text-telegram" /> Bots Conectados
          </h3>

          {loading ? (
            <div className="text-center py-8">
              <Loader2 className="w-8 h-8 mx-auto animate-spin text-telegram" />
            </div>
          ) : accounts.length === 0 ? (
            <div className="glass p-8 rounded-xl text-center border-2 border-dashed border-muted animate-fade-in">
              <WifiOff className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground mb-4">Nenhum bot Telegram conectado</p>
              <Button variant="outline" onClick={() => setShowAddDialog(true)} className="hover-scale">
                <Plus className="w-4 h-4 mr-2" /> Adicionar primeiro bot
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {accounts.map((account, index) => (
                <div 
                  key={account.id} 
                  className="glass p-5 rounded-xl border-l-4 border-telegram hover:shadow-lg hover:shadow-telegram/10 transition-all duration-300 animate-fade-in"
                  style={{ animationDelay: `${index * 100}ms` }}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-telegram/20 flex items-center justify-center relative">
                        <Bot className="w-6 h-6 text-telegram" />
                        {account.is_active && account.is_verified && (
                          <span className="absolute -top-1 -right-1 flex h-3 w-3">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-telegram opacity-75" />
                            <span className="relative inline-flex rounded-full h-3 w-3 bg-telegram" />
                          </span>
                        )}
                      </div>
                      <div>
                        <h3 className="font-display font-bold">{account.account_name}</h3>
                        {account.metadata?.bot_username && (
                          <p className="text-sm text-muted-foreground">@{account.metadata.bot_username}</p>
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
                        <Badge className="bg-telegram">
                          <Wifi className="w-3 h-3 mr-1" /> Online
                        </Badge>
                      ) : account.is_verified ? (
                        <Badge variant="secondary">
                          <WifiOff className="w-3 h-3 mr-1" /> Pausado
                        </Badge>
                      ) : (
                        <Badge variant="destructive">
                          <XCircle className="w-3 h-3 mr-1" /> Offline
                        </Badge>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Envios hoje</span>
                      <span className="font-medium">{account.sends_today}/{account.daily_limit}</span>
                    </div>

                    <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-gradient-to-r from-telegram to-telegram/70 h-2 rounded-full transition-all duration-1000 ease-out"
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
            <CardTitle>Como criar um Bot no Telegram</CardTitle>
            <CardDescription>Siga os passos para conectar seu bot</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid md:grid-cols-3 gap-4">
              {[
                { step: 1, title: "Abra o @BotFather", desc: "Pesquise @BotFather no Telegram" },
                { step: 2, title: "Crie o Bot", desc: "Use /newbot e siga as instruções" },
                { step: 3, title: "Copie o Token", desc: "Cole o token aqui para conectar" },
              ].map((item) => (
                <div key={item.step} className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-telegram/20 flex items-center justify-center flex-shrink-0">
                    <span className="text-telegram font-bold">{item.step}</span>
                  </div>
                  <div>
                    <h4 className="font-medium">{item.title}</h4>
                    <p className="text-sm text-muted-foreground">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
            <Button variant="link" className="text-telegram p-0" asChild>
              <a href="https://t.me/BotFather" target="_blank" rel="noopener noreferrer">
                <ExternalLink className="w-4 h-4 mr-1" /> Abrir @BotFather
              </a>
            </Button>
          </CardContent>
        </Card>

        {/* Add Bot Dialog */}
        <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Bot className="w-5 h-5 text-telegram" /> Adicionar Bot Telegram
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Nome do Bot *</Label>
                <Input
                  placeholder="Ex: Bot de Marketing"
                  value={newAccount.name}
                  onChange={(e) => setNewAccount({ ...newAccount, name: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Bot Token *</Label>
                <Input
                  type="password"
                  placeholder="Cole o token do @BotFather"
                  value={newAccount.botToken}
                  onChange={(e) => setNewAccount({ ...newAccount, botToken: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Chat ID padrão (opcional)</Label>
                <Input
                  placeholder="ID do grupo/canal"
                  value={newAccount.chatId}
                  onChange={(e) => setNewAccount({ ...newAccount, chatId: e.target.value })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowAddDialog(false)}>
                Cancelar
              </Button>
              <Button onClick={handleAddAccount} disabled={saving} variant="telegram">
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
