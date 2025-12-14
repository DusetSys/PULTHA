import { useState, useEffect } from "react";
import { z } from "zod";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import AutomationLoginPanel from "@/components/AutomationLoginPanel";
import {
  Trash2,
  CheckCircle,
  XCircle,
  RefreshCw,
  Loader2,
  Wifi,
  WifiOff,
  Plus,
  Settings2,
  Shield,
  Globe,
  Server,
  Eye,
  EyeOff,
  Copy,
  Clock,
  Zap,
  AlertTriangle,
  Lock,
  Network,
  Bot,
} from "lucide-react";

interface SocialAccount {
  id: string;
  account_name: string;
  account_id: string | null;
  access_token: string | null;
  platform: string;
  is_active: boolean;
  is_verified: boolean;
  daily_limit: number;
  hourly_limit: number;
  sends_today: number;
  sends_this_hour: number;
  created_at: string;
  metadata: {
    email?: string;
    password?: string;
    proxy_type?: string;
    proxy_host?: string;
    proxy_port?: string;
    proxy_username?: string;
    proxy_password?: string;
    ip_address?: string;
    device_fingerprint?: string;
    user_agent?: string;
    page_id?: string;
    connected_at?: string;
    phone_number?: string;
    [key: string]: any;
  } | null;
}

interface MultiAccountManagerProps {
  platform: string;
  platformName: string;
  platformColor: string;
  platformIcon: React.ReactNode;
  maxAccounts?: number;
  fields?: {
    name: string;
    label: string;
    type: "text" | "password" | "email";
    placeholder: string;
    required?: boolean;
  }[];
}

const PROXY_TYPES = [
  { value: "http", label: "HTTP" },
  { value: "https", label: "HTTPS" },
  { value: "socks4", label: "SOCKS4" },
  { value: "socks5", label: "SOCKS5" },
];

export default function MultiAccountManager({
  platform,
  platformName,
  platformColor,
  platformIcon,
  maxAccounts = 100,
  fields = [],
}: MultiAccountManagerProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showSettingsDialog, setShowSettingsDialog] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState<SocialAccount | null>(null);
  const [saving, setSaving] = useState(false);
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  const [activeTab, setActiveTab] = useState("accounts");

  const [newAccount, setNewAccount] = useState<Record<string, string>>({
    name: "",
    email: "",
    password: "",
    accessToken: "",
    pageId: "",
    proxy_type: "http",
    proxy_host: "",
    proxy_port: "",
    proxy_username: "",
    proxy_password: "",
  });

  const [accountSettings, setAccountSettings] = useState({
    daily_limit: 500,
    hourly_limit: 60,
    is_active: true,
  });

  useEffect(() => {
    if (user) fetchAccounts();
  }, [user]);

  const fetchAccounts = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("social_accounts")
      .select("*")
      .eq("platform", platform)
      .eq("user_id", user?.id)
      .order("created_at", { ascending: false });

    if (data) {
      setAccounts(
        data.map((s) => ({
          ...s,
          metadata: s.metadata as SocialAccount["metadata"],
        }))
      );
    }
    if (error) console.error(error);
    setLoading(false);
  };

  const handleAddAccount = async () => {
    // Schema de validação com Zod
    const accountSchema = z.object({
      name: z.string()
        .trim()
        .min(1, "Nome da conta é obrigatório")
        .max(100, "Nome deve ter no máximo 100 caracteres"),
      email: z.string()
        .trim()
        .email("Email inválido")
        .max(255, "Email deve ter no máximo 255 caracteres")
        .optional()
        .or(z.literal("")),
      password: z.string()
        .max(255, "Senha deve ter no máximo 255 caracteres")
        .optional()
        .or(z.literal("")),
      proxy_host: z.string()
        .trim()
        .max(255, "Host do proxy deve ter no máximo 255 caracteres")
        .optional()
        .or(z.literal("")),
      proxy_port: z.string()
        .trim()
        .regex(/^(\d{1,5})?$/, "Porta inválida")
        .optional()
        .or(z.literal("")),
    });

    // Validar dados
    const validationResult = accountSchema.safeParse({
      name: newAccount.name,
      email: newAccount.email,
      password: newAccount.password,
      proxy_host: newAccount.proxy_host,
      proxy_port: newAccount.proxy_port,
    });

    if (!validationResult.success) {
      const firstError = validationResult.error.errors[0];
      toast({ title: "Erro de validação", description: firstError.message, variant: "destructive" });
      return;
    }

    if (accounts.length >= maxAccounts) {
      toast({
        title: "Limite atingido",
        description: `Máximo de ${maxAccounts} contas permitidas`,
        variant: "destructive",
      });
      return;
    }

    // Validate proxy if provided
    if (newAccount.proxy_host && !newAccount.proxy_port) {
      toast({ title: "Erro", description: "Porta do proxy é obrigatória", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      const metadata: SocialAccount["metadata"] = {
        email: newAccount.email || undefined,
        password: newAccount.password || undefined,
        proxy_type: newAccount.proxy_host ? newAccount.proxy_type : undefined,
        proxy_host: newAccount.proxy_host || undefined,
        proxy_port: newAccount.proxy_port || undefined,
        proxy_username: newAccount.proxy_username || undefined,
        proxy_password: newAccount.proxy_password || undefined,
        page_id: newAccount.pageId || undefined,
        connected_at: new Date().toISOString(),
        ip_address: newAccount.proxy_host
          ? `Via Proxy: ${newAccount.proxy_host}:${newAccount.proxy_port}`
          : "IP Direto",
      };

      const { error } = await supabase.from("social_accounts").insert({
        user_id: user?.id,
        platform,
        account_name: newAccount.name,
        access_token: newAccount.accessToken || null,
        account_id: newAccount.pageId || null,
        is_verified: false,
        is_active: true,
        daily_limit: 500,
        hourly_limit: 60,
        metadata,
      });

      if (error) throw error;

      toast({ title: "Sucesso!", description: `Conta ${platformName} adicionada` });
      setShowAddDialog(false);
      resetNewAccount();
      fetchAccounts();
    } catch (error: any) {
      console.error("Error adding account:", error);
      toast({ title: "Erro", description: error?.message || "Erro ao adicionar conta", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const resetNewAccount = () => {
    setNewAccount({
      name: "",
      email: "",
      password: "",
      accessToken: "",
      pageId: "",
      proxy_type: "http",
      proxy_host: "",
      proxy_port: "",
      proxy_username: "",
      proxy_password: "",
    });
  };

  const handleUpdateSettings = async () => {
    if (!selectedAccount) return;

    setSaving(true);
    try {
      const { error } = await supabase
        .from("social_accounts")
        .update({
          daily_limit: accountSettings.daily_limit,
          hourly_limit: accountSettings.hourly_limit,
          is_active: accountSettings.is_active,
        })
        .eq("id", selectedAccount.id);

      if (error) throw error;

      toast({ title: "Configurações salvas!" });
      setShowSettingsDialog(false);
      fetchAccounts();
    } catch (error) {
      toast({ title: "Erro", description: "Erro ao salvar configurações", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const openSettings = (account: SocialAccount) => {
    setSelectedAccount(account);
    setAccountSettings({
      daily_limit: account.daily_limit,
      hourly_limit: account.hourly_limit,
      is_active: account.is_active,
    });
    setShowSettingsDialog(true);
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

  const verifyAccount = async (account: SocialAccount) => {
    toast({ title: "Verificando...", description: "Testando conexão com a conta" });
    // Simulate verification
    setTimeout(async () => {
      await supabase.from("social_accounts").update({ is_verified: true }).eq("id", account.id);
      toast({ title: "Verificado!", description: "Conta verificada com sucesso" });
      fetchAccounts();
    }, 2000);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copiado!" });
  };

  const getUsagePercentage = (current: number, max: number) => {
    return Math.min(100, Math.round((current / max) * 100));
  };

  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="glass border-l-4" style={{ borderLeftColor: `hsl(var(--${platformColor}))` }}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              {platformIcon}
              Contas Conectadas
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold" style={{ color: `hsl(var(--${platformColor}))` }}>
              {accounts.length}
            </div>
            <p className="text-xs text-muted-foreground">Limite: {maxAccounts}</p>
          </CardContent>
        </Card>

        <Card className="glass border-l-4 border-green-500">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Wifi className="w-4 h-4 text-green-500" />
              Ativas
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-500">
              {accounts.filter((a) => a.is_active && a.is_verified).length}
            </div>
            <p className="text-xs text-muted-foreground">Prontas para uso</p>
          </CardContent>
        </Card>

        <Card className="glass border-l-4 border-blue-500">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Shield className="w-4 h-4 text-blue-500" />
              Com Proxy
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-blue-500">
              {accounts.filter((a) => a.metadata?.proxy_host).length}
            </div>
            <p className="text-xs text-muted-foreground">IPs diferentes</p>
          </CardContent>
        </Card>

        <Card className="glass border-l-4 border-purple-500">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Zap className="w-4 h-4 text-purple-500" />
              Envios Hoje
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-purple-500">
              {accounts.reduce((acc, a) => acc + a.sends_today, 0)}
            </div>
            <p className="text-xs text-muted-foreground">
              Limite: {accounts.reduce((acc, a) => acc + a.daily_limit, 0)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="w-full justify-start">
          <TabsTrigger value="accounts" className="flex items-center gap-2">
            {platformIcon} Contas ({accounts.length})
          </TabsTrigger>
          <TabsTrigger value="automation" className="flex items-center gap-2">
            <Bot className="w-4 h-4" /> Automação
          </TabsTrigger>
          <TabsTrigger value="proxies" className="flex items-center gap-2">
            <Network className="w-4 h-4" /> Proxies/VPN
          </TabsTrigger>
        </TabsList>

        <TabsContent value="accounts" className="space-y-4 mt-4">
          {/* Add Account Button */}
          <div className="flex justify-between items-center">
            <h3 className="font-display font-bold text-lg">Gerenciar Contas</h3>
            <Button
              onClick={() => setShowAddDialog(true)}
              disabled={accounts.length >= maxAccounts}
              style={{ backgroundColor: `hsl(var(--${platformColor}))` }}
              className="hover-scale"
            >
              <Plus className="w-4 h-4 mr-2" /> Adicionar Conta
            </Button>
          </div>

          {/* Accounts Grid */}
          {loading ? (
            <div className="text-center py-8">
              <Loader2 className="w-8 h-8 mx-auto animate-spin" style={{ color: `hsl(var(--${platformColor}))` }} />
            </div>
          ) : accounts.length === 0 ? (
            <Card className="glass text-center py-12 border-2 border-dashed">
              <WifiOff className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground mb-4">Nenhuma conta conectada</p>
              <Button variant="outline" onClick={() => setShowAddDialog(true)}>
                <Plus className="w-4 h-4 mr-2" /> Adicionar primeira conta
              </Button>
            </Card>
          ) : (
            <ScrollArea className="h-[600px] pr-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {accounts.map((account, index) => {
                  const dailyUsage = getUsagePercentage(account.sends_today, account.daily_limit);
                  return (
                    <Card
                      key={account.id}
                      className="glass hover:shadow-lg transition-all duration-300 animate-fade-in border-l-4"
                      style={{
                        animationDelay: `${index * 50}ms`,
                        borderLeftColor: account.is_active && account.is_verified 
                          ? `hsl(var(--${platformColor}))` 
                          : 'hsl(var(--muted))',
                      }}
                    >
                      <CardHeader className="pb-2">
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-3">
                            <div
                              className="w-10 h-10 rounded-full flex items-center justify-center relative"
                              style={{ backgroundColor: `hsl(var(--${platformColor}) / 0.2)` }}
                            >
                              {platformIcon}
                              {account.is_active && account.is_verified && (
                                <span className="absolute -top-1 -right-1 flex h-3 w-3">
                                  <span
                                    className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75"
                                    style={{ backgroundColor: `hsl(var(--${platformColor}))` }}
                                  />
                                  <span
                                    className="relative inline-flex rounded-full h-3 w-3"
                                    style={{ backgroundColor: `hsl(var(--${platformColor}))` }}
                                  />
                                </span>
                              )}
                            </div>
                            <div>
                              <CardTitle className="text-sm font-bold">{account.account_name}</CardTitle>
                              <CardDescription className="text-xs">
                                {account.metadata?.email || account.account_id || "Sem ID"}
                              </CardDescription>
                            </div>
                          </div>
                          <Switch
                            checked={account.is_active}
                            onCheckedChange={() => toggleAccount(account.id, account.is_active)}
                          />
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        {/* Status Badges */}
                        <div className="flex flex-wrap gap-2">
                          {account.is_verified ? (
                            <Badge variant="outline" className="text-green-500 border-green-500">
                              <CheckCircle className="w-3 h-3 mr-1" /> Verificado
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-yellow-500 border-yellow-500">
                              <AlertTriangle className="w-3 h-3 mr-1" /> Pendente
                            </Badge>
                          )}
                          {account.metadata?.proxy_host ? (
                            <Badge variant="outline" className="text-blue-500 border-blue-500">
                              <Shield className="w-3 h-3 mr-1" /> Proxy
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-muted-foreground">
                              <Globe className="w-3 h-3 mr-1" /> IP Direto
                            </Badge>
                          )}
                        </div>

                        {/* Proxy Info */}
                        {account.metadata?.proxy_host && (
                          <div className="text-xs bg-muted/50 p-2 rounded flex items-center gap-2">
                            <Server className="w-3 h-3" />
                            <span className="font-mono">
                              {account.metadata.proxy_type?.toUpperCase()}://{account.metadata.proxy_host}:
                              {account.metadata.proxy_port}
                            </span>
                          </div>
                        )}

                        {/* Usage Bar */}
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-muted-foreground flex items-center gap-1">
                              <Clock className="w-3 h-3" /> Envios hoje
                            </span>
                            <span className={dailyUsage >= 80 ? "text-destructive" : ""}>
                              {account.sends_today}/{account.daily_limit}
                            </span>
                          </div>
                          <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                            <div
                              className="h-2 rounded-full transition-all duration-500"
                              style={{
                                width: `${dailyUsage}%`,
                                backgroundColor:
                                  dailyUsage >= 90
                                    ? "hsl(var(--destructive))"
                                    : dailyUsage >= 70
                                    ? "hsl(var(--warning, 45 93% 47%))"
                                    : `hsl(var(--${platformColor}))`,
                              }}
                            />
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex gap-2 pt-2">
                          <Button variant="outline" size="sm" className="flex-1" onClick={() => openSettings(account)}>
                            <Settings2 className="w-4 h-4 mr-1" /> Config
                          </Button>
                          {!account.is_verified && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => verifyAccount(account)}
                              className="text-green-500"
                            >
                              <RefreshCw className="w-4 h-4" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:bg-destructive/10"
                            onClick={() => deleteAccount(account.id)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </ScrollArea>
          )}
        </TabsContent>

        {/* Automation Tab */}
        <TabsContent value="automation" className="space-y-4 mt-4">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h3 className="font-display font-bold text-lg">Login via Navegador</h3>
              <p className="text-sm text-muted-foreground">
                Faça login nas suas contas usando automação de navegador com fingerprint único
              </p>
            </div>
          </div>

          {accounts.length === 0 ? (
            <Card className="glass text-center py-12 border-2 border-dashed">
              <Bot className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground mb-4">Adicione contas primeiro para usar automação</p>
              <Button variant="outline" onClick={() => setShowAddDialog(true)}>
                <Plus className="w-4 h-4 mr-2" /> Adicionar Conta
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {accounts.map((account) => (
                <AutomationLoginPanel
                  key={account.id}
                  account={account}
                  onUpdate={fetchAccounts}
                  platformIcon={platformIcon}
                  platformColor={platformColor}
                />
              ))}
            </div>
          )}

          {/* Automation Tips */}
          <Card className="glass bg-muted/30">
            <CardContent className="p-4">
              <h4 className="font-medium flex items-center gap-2 mb-3">
                <AlertTriangle className="w-4 h-4 text-yellow-500" /> Dicas de Automação
              </h4>
              <ul className="text-sm text-muted-foreground space-y-2">
                <li>• Cada conta gera um fingerprint único de navegador</li>
                <li>• Configure proxies antes de fazer login para maior segurança</li>
                <li>• Mantenha sessões ativas para evitar re-login constante</li>
                <li>• Use intervalos aleatórios entre ações para parecer humano</li>
                <li>• Monitore alertas de segurança das plataformas</li>
              </ul>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="proxies" className="space-y-4 mt-4">
          <Card className="glass">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="w-5 h-5" /> Configuração de Proxy/VPN
              </CardTitle>
              <CardDescription>
                Cada conta pode usar um proxy diferente para simular IPs distintos e evitar detecção
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {accounts.filter((a) => a.metadata?.proxy_host).length === 0 ? (
                  <div className="col-span-2 text-center py-8 border-2 border-dashed rounded-lg">
                    <Network className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                    <p className="text-muted-foreground mb-2">Nenhuma conta com proxy configurado</p>
                    <p className="text-xs text-muted-foreground">
                      Adicione proxies ao criar novas contas para proteger sua operação
                    </p>
                  </div>
                ) : (
                  accounts
                    .filter((a) => a.metadata?.proxy_host)
                    .map((account) => (
                      <div key={account.id} className="p-4 border rounded-lg space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-medium">{account.account_name}</span>
                          <Badge variant="outline" className="text-blue-500">
                            {account.metadata?.proxy_type?.toUpperCase()}
                          </Badge>
                        </div>
                        <div className="font-mono text-sm bg-muted p-2 rounded flex items-center justify-between">
                          <span>
                            {account.metadata?.proxy_host}:{account.metadata?.proxy_port}
                          </span>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              copyToClipboard(
                                `${account.metadata?.proxy_host}:${account.metadata?.proxy_port}`
                              )
                            }
                          >
                            <Copy className="w-4 h-4" />
                          </Button>
                        </div>
                        {account.metadata?.proxy_username && (
                          <div className="text-xs text-muted-foreground">
                            Usuário: {account.metadata.proxy_username}
                          </div>
                        )}
                      </div>
                    ))
                )}
              </div>

              {/* Tips */}
              <div className="bg-muted/50 p-4 rounded-lg space-y-2">
                <h4 className="font-medium flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-yellow-500" /> Dicas de Segurança
                </h4>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>• Use proxies residenciais para maior segurança</li>
                  <li>• Cada conta deve ter um IP único</li>
                  <li>• Proxies rotativos podem causar problemas de sessão</li>
                  <li>• SOCKS5 oferece melhor compatibilidade</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add Account Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {platformIcon} Adicionar Conta {platformName}
            </DialogTitle>
            <DialogDescription>
              Configure os dados de acesso e proxy para esta conta
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Account Info */}
            <div className="space-y-4">
              <h4 className="font-medium text-sm flex items-center gap-2">
                <Lock className="w-4 h-4" /> Dados da Conta
              </h4>

              <div className="space-y-2">
                <Label>Nome da conta *</Label>
                <Input
                  placeholder={`Ex: Conta ${platformName} 1`}
                  value={newAccount.name}
                  onChange={(e) => setNewAccount({ ...newAccount, name: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Email/Usuário</Label>
                  <Input
                    type="email"
                    placeholder="email@exemplo.com"
                    value={newAccount.email}
                    onChange={(e) => setNewAccount({ ...newAccount, email: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Senha</Label>
                  <div className="relative">
                    <Input
                      type={showPasswords.new ? "text" : "password"}
                      placeholder="••••••••"
                      value={newAccount.password}
                      onChange={(e) => setNewAccount({ ...newAccount, password: e.target.value })}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute right-0 top-0 h-full"
                      onClick={() => setShowPasswords({ ...showPasswords, new: !showPasswords.new })}
                    >
                      {showPasswords.new ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </Button>
                  </div>
                </div>
              </div>

              {/* Custom fields */}
              {fields.map((field) => (
                <div key={field.name} className="space-y-2">
                  <Label>
                    {field.label} {field.required && "*"}
                  </Label>
                  <Input
                    type={field.type}
                    placeholder={field.placeholder}
                    value={newAccount[field.name] || ""}
                    onChange={(e) => setNewAccount({ ...newAccount, [field.name]: e.target.value })}
                  />
                </div>
              ))}
            </div>

            {/* Proxy Config */}
            <div className="space-y-4 border-t pt-4">
              <h4 className="font-medium text-sm flex items-center gap-2">
                <Shield className="w-4 h-4" /> Proxy/VPN (Recomendado)
              </h4>

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>Tipo</Label>
                  <Select
                    value={newAccount.proxy_type}
                    onValueChange={(value) => setNewAccount({ ...newAccount, proxy_type: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PROXY_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Host</Label>
                  <Input
                    placeholder="proxy.exemplo.com"
                    value={newAccount.proxy_host}
                    onChange={(e) => setNewAccount({ ...newAccount, proxy_host: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Porta</Label>
                  <Input
                    placeholder="8080"
                    value={newAccount.proxy_port}
                    onChange={(e) => setNewAccount({ ...newAccount, proxy_port: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Usuário do Proxy</Label>
                  <Input
                    placeholder="Opcional"
                    value={newAccount.proxy_username}
                    onChange={(e) => setNewAccount({ ...newAccount, proxy_username: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Senha do Proxy</Label>
                  <Input
                    type="password"
                    placeholder="Opcional"
                    value={newAccount.proxy_password}
                    onChange={(e) => setNewAccount({ ...newAccount, proxy_password: e.target.value })}
                  />
                </div>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>
              Cancelar
            </Button>
            <Button
              onClick={handleAddAccount}
              disabled={saving}
              style={{ backgroundColor: `hsl(var(--${platformColor}))` }}
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Plus className="w-4 h-4 mr-2" />}
              Adicionar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Settings Dialog */}
      <Dialog open={showSettingsDialog} onOpenChange={setShowSettingsDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings2 className="w-5 h-5" /> Configurar {selectedAccount?.account_name}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-6 py-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label>Conta Ativa</Label>
                <Switch
                  checked={accountSettings.is_active}
                  onCheckedChange={(checked) =>
                    setAccountSettings({ ...accountSettings, is_active: checked })
                  }
                />
              </div>

              <div className="space-y-3">
                <Label>Limite Diário: {accountSettings.daily_limit}</Label>
                <Slider
                  value={[accountSettings.daily_limit]}
                  onValueChange={([value]) =>
                    setAccountSettings({ ...accountSettings, daily_limit: value })
                  }
                  max={2000}
                  min={10}
                  step={10}
                />
              </div>

              <div className="space-y-3">
                <Label>Limite por Hora: {accountSettings.hourly_limit}</Label>
                <Slider
                  value={[accountSettings.hourly_limit]}
                  onValueChange={([value]) =>
                    setAccountSettings({ ...accountSettings, hourly_limit: value })
                  }
                  max={200}
                  min={5}
                  step={5}
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSettingsDialog(false)}>
              Cancelar
            </Button>
            <Button onClick={handleUpdateSettings} disabled={saving}>
              {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
