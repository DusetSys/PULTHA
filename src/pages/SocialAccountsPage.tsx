import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Plus,
  Trash2,
  MessageCircle,
  Send,
  Facebook,
  Instagram,
  Youtube,
  Settings,
  CheckCircle,
  XCircle,
  Smartphone,
  Key,
  RefreshCw,
} from "lucide-react";

interface SocialAccount {
  id: string;
  platform: string;
  account_name: string;
  account_id: string | null;
  is_active: boolean;
  is_verified: boolean;
  daily_limit: number;
  hourly_limit: number;
  sends_today: number;
  sends_this_hour: number;
  created_at: string;
}

const PLATFORMS = [
  { value: "whatsapp", label: "WhatsApp", icon: MessageCircle, color: "text-whatsapp" },
  { value: "telegram", label: "Telegram", icon: Send, color: "text-telegram" },
  { value: "facebook", label: "Facebook", icon: Facebook, color: "text-facebook" },
  { value: "instagram", label: "Instagram", icon: Instagram, color: "text-instagram" },
  { value: "youtube", label: "YouTube", icon: Youtube, color: "text-red-500" },
  { value: "twitter", label: "X (Twitter)", icon: Send, color: "text-foreground" },
  { value: "tiktok", label: "TikTok", icon: Send, color: "text-pink-500" },
];

export default function SocialAccountsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedPlatform, setSelectedPlatform] = useState<string>("whatsapp");

  // Form states
  const [accountName, setAccountName] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [phoneNumberId, setPhoneNumberId] = useState("");
  const [botToken, setBotToken] = useState("");
  const [dailyLimit, setDailyLimit] = useState("500");
  const [hourlyLimit, setHourlyLimit] = useState("60");

  useEffect(() => {
    if (user) fetchAccounts();
  }, [user]);

  const fetchAccounts = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("social_accounts")
      .select("*")
      .order("created_at", { ascending: false });

    if (data) setAccounts(data);
    if (error) console.error(error);
    setLoading(false);
  };

  const createAccount = async () => {
    if (!accountName) {
      toast({ title: "Erro", description: "Digite um nome para a conta", variant: "destructive" });
      return;
    }

    const { error } = await supabase.from("social_accounts").insert({
      user_id: user?.id as string,
      platform: selectedPlatform as "whatsapp" | "telegram" | "facebook" | "instagram" | "tiktok" | "youtube" | "twitter",
      account_name: accountName,
      daily_limit: parseInt(dailyLimit),
      hourly_limit: parseInt(hourlyLimit),
      access_token: selectedPlatform === "whatsapp" ? (accessToken || null) : null,
      phone_number_id: selectedPlatform === "whatsapp" ? (phoneNumberId || null) : null,
      bot_token: selectedPlatform === "telegram" ? (botToken || null) : null,
    });

    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Sucesso", description: "Conta adicionada!" });
      setIsDialogOpen(false);
      resetForm();
      fetchAccounts();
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

  const resetForm = () => {
    setAccountName("");
    setAccessToken("");
    setPhoneNumberId("");
    setBotToken("");
    setDailyLimit("500");
    setHourlyLimit("60");
  };

  const getPlatformIcon = (platform: string) => {
    const p = PLATFORMS.find((pl) => pl.value === platform);
    if (!p) return <MessageCircle className="w-5 h-5" />;
    const Icon = p.icon;
    return <Icon className={`w-5 h-5 ${p.color}`} />;
  };

  const accountsByPlatform = (platform: string) =>
    accounts.filter((a) => a.platform === platform);

  return (
    <DashboardLayout
      title="Contas de Redes Sociais"
      description="Gerencie suas contas Business para envio de mensagens"
    >
      <div className="space-y-6">
        {/* Add Account Button */}
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="whatsapp">
              <Plus className="w-4 h-4 mr-2" /> Adicionar Conta
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Adicionar Conta</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              <div>
                <label className="text-sm font-medium mb-1 block">Plataforma</label>
                <Select value={selectedPlatform} onValueChange={setSelectedPlatform}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PLATFORMS.map((p) => (
                      <SelectItem key={p.value} value={p.value}>
                        <span className="flex items-center gap-2">
                          <p.icon className={`w-4 h-4 ${p.color}`} />
                          {p.label}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium mb-1 block">Nome da Conta *</label>
                <Input
                  placeholder="Ex: WhatsApp Principal"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                />
              </div>

              {selectedPlatform === "whatsapp" && (
                <>
                  <div>
                    <label className="text-sm font-medium mb-1 block">Access Token</label>
                    <Input
                      type="password"
                      placeholder="Token da API Business"
                      value={accessToken}
                      onChange={(e) => setAccessToken(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1 block">Phone Number ID</label>
                    <Input
                      placeholder="ID do número no Meta Business"
                      value={phoneNumberId}
                      onChange={(e) => setPhoneNumberId(e.target.value)}
                    />
                  </div>
                </>
              )}

              {selectedPlatform === "telegram" && (
                <div>
                  <label className="text-sm font-medium mb-1 block">Bot Token</label>
                  <Input
                    type="password"
                    placeholder="Token do @BotFather"
                    value={botToken}
                    onChange={(e) => setBotToken(e.target.value)}
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium mb-1 block">Limite Diário</label>
                  <Input
                    type="number"
                    value={dailyLimit}
                    onChange={(e) => setDailyLimit(e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">Limite por Hora</label>
                  <Input
                    type="number"
                    value={hourlyLimit}
                    onChange={(e) => setHourlyLimit(e.target.value)}
                  />
                </div>
              </div>

              <Button onClick={createAccount} className="w-full" variant="whatsapp">
                Adicionar Conta
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
          {PLATFORMS.map((p) => {
            const count = accountsByPlatform(p.value).length;
            return (
              <div key={p.value} className="glass p-3 rounded-lg text-center">
                <p.icon className={`w-6 h-6 mx-auto mb-1 ${p.color}`} />
                <p className="text-lg font-bold">{count}</p>
                <p className="text-xs text-muted-foreground">{p.label}</p>
              </div>
            );
          })}
        </div>

        {/* Accounts by Platform */}
        <Tabs defaultValue="whatsapp" className="w-full">
          <TabsList className="flex flex-wrap h-auto gap-1 bg-muted/50 p-1">
            {PLATFORMS.map((p) => (
              <TabsTrigger key={p.value} value={p.value} className="flex items-center gap-1.5">
                <p.icon className={`w-4 h-4 ${p.color}`} />
                <span className="hidden sm:inline">{p.label}</span>
                <Badge variant="secondary" className="ml-1 text-xs">
                  {accountsByPlatform(p.value).length}
                </Badge>
              </TabsTrigger>
            ))}
          </TabsList>

          {PLATFORMS.map((platform) => (
            <TabsContent key={platform.value} value={platform.value} className="mt-4">
              {loading ? (
                <div className="text-center py-8 text-muted-foreground">Carregando...</div>
              ) : accountsByPlatform(platform.value).length === 0 ? (
                <div className="glass p-8 rounded-xl text-center">
                  <platform.icon className={`w-12 h-12 mx-auto mb-4 ${platform.color}`} />
                  <p className="text-muted-foreground">Nenhuma conta {platform.label} cadastrada</p>
                  <Button variant="outline" className="mt-4" onClick={() => {
                    setSelectedPlatform(platform.value);
                    setIsDialogOpen(true);
                  }}>
                    <Plus className="w-4 h-4 mr-2" /> Adicionar {platform.label}
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {accountsByPlatform(platform.value).map((account) => (
                    <div key={account.id} className="glass p-4 rounded-xl">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-2">
                          {getPlatformIcon(account.platform)}
                          <div>
                            <h3 className="font-display font-bold">{account.account_name}</h3>
                            {account.account_id && (
                              <p className="text-xs text-muted-foreground">{account.account_id}</p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={account.is_active}
                            onCheckedChange={() => toggleAccount(account.id, account.is_active)}
                          />
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive"
                            onClick={() => deleteAccount(account.id)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">Status</span>
                          {account.is_verified ? (
                            <Badge variant="default" className="bg-green-500">
                              <CheckCircle className="w-3 h-3 mr-1" /> Verificada
                            </Badge>
                          ) : (
                            <Badge variant="secondary">
                              <XCircle className="w-3 h-3 mr-1" /> Não verificada
                            </Badge>
                          )}
                        </div>

                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">Hoje</span>
                          <span>{account.sends_today}/{account.daily_limit}</span>
                        </div>

                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">Esta hora</span>
                          <span>{account.sends_this_hour}/{account.hourly_limit}</span>
                        </div>

                        <div className="w-full bg-muted rounded-full h-2 mt-2">
                          <div
                            className="bg-primary h-2 rounded-full transition-all"
                            style={{ width: `${Math.min(100, (account.sends_today / account.daily_limit) * 100)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
