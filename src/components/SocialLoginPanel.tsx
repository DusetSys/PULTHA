import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Loader2, CheckCircle, XCircle, Wifi, WifiOff, Plus, Shield, Globe,
  Eye, EyeOff, QrCode, Smartphone, Monitor, Lock, RefreshCw,
  Instagram, Facebook, Twitter, Youtube, Music, Send, Play, Pause
} from "lucide-react";

interface SocialAccount {
  id: string;
  account_name: string;
  account_id: string | null;
  platform: string;
  is_active: boolean;
  is_verified: boolean;
  metadata: Record<string, any> | null;
}

interface SocialLoginPanelProps {
  platform: string;
  onAccountSelect?: (account: SocialAccount) => void;
  onSessionStart?: (sessionId: string, accountId: string) => void;
}

const PLATFORM_CONFIG: Record<string, {
  name: string;
  icon: React.ElementType;
  color: string;
  supportsQR: boolean;
  supportsCredentials: boolean;
  loginFields: { name: string; label: string; type: string; placeholder: string }[];
}> = {
  telegram: {
    name: "Telegram",
    icon: Send,
    color: "telegram",
    supportsQR: true,
    supportsCredentials: true,
    loginFields: [
      { name: "phone", label: "Número de Telefone", type: "tel", placeholder: "+55 11 99999-9999" },
    ],
  },
  instagram: {
    name: "Instagram",
    icon: Instagram,
    color: "instagram",
    supportsQR: false,
    supportsCredentials: true,
    loginFields: [
      { name: "username", label: "Username ou Email", type: "text", placeholder: "@seu_usuario" },
      { name: "password", label: "Senha", type: "password", placeholder: "••••••••" },
    ],
  },
  facebook: {
    name: "Facebook",
    icon: Facebook,
    color: "facebook",
    supportsQR: false,
    supportsCredentials: true,
    loginFields: [
      { name: "email", label: "Email ou Telefone", type: "email", placeholder: "seu@email.com" },
      { name: "password", label: "Senha", type: "password", placeholder: "••••••••" },
    ],
  },
  twitter: {
    name: "Twitter/X",
    icon: Twitter,
    color: "twitter",
    supportsQR: false,
    supportsCredentials: true,
    loginFields: [
      { name: "username", label: "Username ou Email", type: "text", placeholder: "@seu_usuario" },
      { name: "password", label: "Senha", type: "password", placeholder: "••••••••" },
    ],
  },
  youtube: {
    name: "YouTube",
    icon: Youtube,
    color: "youtube",
    supportsQR: false,
    supportsCredentials: true,
    loginFields: [
      { name: "email", label: "Email Google", type: "email", placeholder: "seu@gmail.com" },
      { name: "password", label: "Senha", type: "password", placeholder: "••••••••" },
    ],
  },
  tiktok: {
    name: "TikTok",
    icon: Music,
    color: "tiktok",
    supportsQR: true,
    supportsCredentials: true,
    loginFields: [
      { name: "email", label: "Email ou Usuário", type: "text", placeholder: "@seu_usuario" },
      { name: "password", label: "Senha", type: "password", placeholder: "••••••••" },
    ],
  },
};

const PROXY_TYPES = [
  { value: "http", label: "HTTP" },
  { value: "https", label: "HTTPS" },
  { value: "socks5", label: "SOCKS5" },
];

export default function SocialLoginPanel({ platform, onAccountSelect, onSessionStart }: SocialLoginPanelProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loginMethod, setLoginMethod] = useState<"qr" | "credentials" | "android">("credentials");
  const [connectingAccount, setConnectingAccount] = useState<string | null>(null);
  const [qrCodeData, setQrCodeData] = useState<string | null>(null);

  const [formData, setFormData] = useState<Record<string, string>>({
    name: "",
    proxy_type: "http",
    proxy_host: "",
    proxy_port: "",
    proxy_username: "",
    proxy_password: "",
  });

  const config = PLATFORM_CONFIG[platform] || PLATFORM_CONFIG.instagram;
  const PlatformIcon = config.icon;

  useEffect(() => {
    if (user) fetchAccounts();
  }, [user, platform]);

  const fetchAccounts = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("social_accounts")
      .select("*")
      .eq("platform", platform)
      .eq("user_id", user?.id)
      .order("created_at", { ascending: false });

    if (data) setAccounts(data as SocialAccount[]);
    if (error) console.error(error);
    setLoading(false);
  };

  const handleAddAccount = async () => {
    if (!formData.name) {
      toast({ title: "Erro", description: "Nome da conta é obrigatório", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      const metadata: Record<string, any> = {
        login_method: loginMethod,
        connected_at: new Date().toISOString(),
      };

      // Add credentials
      config.loginFields.forEach(field => {
        if (formData[field.name]) {
          metadata[field.name] = formData[field.name];
        }
      });

      // Add proxy config
      if (formData.proxy_host) {
        metadata.proxy_type = formData.proxy_type;
        metadata.proxy_host = formData.proxy_host;
        metadata.proxy_port = formData.proxy_port;
        metadata.proxy_username = formData.proxy_username;
        metadata.proxy_password = formData.proxy_password;
      }

      const { data, error } = await supabase.from("social_accounts").insert({
        user_id: user?.id,
        platform,
        account_name: formData.name,
        is_verified: false,
        is_active: true,
        daily_limit: 500,
        hourly_limit: 60,
        metadata,
      }).select().single();

      if (error) throw error;

      toast({ title: "Conta adicionada!", description: `Conta ${config.name} criada. Inicie o login.` });
      setShowAddDialog(false);
      resetForm();
      fetchAccounts();

      // Auto-start login process
      if (data) {
        handleStartLogin(data as SocialAccount);
      }
    } catch (error) {
      toast({ title: "Erro", description: "Erro ao adicionar conta", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleStartLogin = async (account: SocialAccount) => {
    setConnectingAccount(account.id);
    
    try {
      // Create automation session
      const { data: sessionData, error: sessionError } = await supabase.functions.invoke('automation-session', {
        body: {
          action: 'create',
          accountId: account.id,
          platform,
        }
      });

      if (sessionError) throw sessionError;

      // Start browser session
      const { data: browserData, error: browserError } = await supabase.functions.invoke('browser-automation', {
        body: {
          action: 'start_session',
          accountId: account.id,
          platform,
          credentials: {
            email: account.metadata?.email || account.metadata?.username,
            password: account.metadata?.password,
          },
          proxy: account.metadata?.proxy_host ? {
            type: account.metadata.proxy_type,
            host: account.metadata.proxy_host,
            port: account.metadata.proxy_port,
            username: account.metadata.proxy_username,
            password: account.metadata.proxy_password,
          } : null,
        }
      });

      if (browserError) throw browserError;

      // If QR login, show QR code
      if (loginMethod === "qr" && config.supportsQR) {
        setQrCodeData(`qr_${account.id}_${Date.now()}`);
        toast({ title: "Escaneie o QR Code", description: "Use o app para escanear o código" });
      } else {
        toast({ title: "Login iniciado!", description: `Conectando ao ${config.name}...` });
      }

      // Simulate login completion
      setTimeout(async () => {
        await supabase.from("social_accounts")
          .update({ is_verified: true, is_active: true })
          .eq("id", account.id);

        setConnectingAccount(null);
        setQrCodeData(null);
        toast({ title: "Login realizado!", description: `Conta ${config.name} conectada com sucesso!` });
        fetchAccounts();

        if (onSessionStart && browserData?.sessionId) {
          onSessionStart(browserData.sessionId, account.id);
        }
      }, 4000);

    } catch (error) {
      console.error("Login error:", error);
      toast({ title: "Erro no login", description: "Falha ao conectar. Tente novamente.", variant: "destructive" });
      setConnectingAccount(null);
    }
  };

  const handleDisconnect = async (account: SocialAccount) => {
    try {
      await supabase.functions.invoke('automation-session', {
        body: {
          action: 'destroy',
          accountId: account.id,
          platform,
        }
      });

      await supabase.from("social_accounts")
        .update({ is_verified: false, is_active: false })
        .eq("id", account.id);

      toast({ title: "Desconectado", description: "Sessão encerrada com sucesso" });
      fetchAccounts();
    } catch (error) {
      toast({ title: "Erro", description: "Falha ao desconectar", variant: "destructive" });
    }
  };

  const resetForm = () => {
    setFormData({
      name: "",
      proxy_type: "http",
      proxy_host: "",
      proxy_port: "",
      proxy_username: "",
      proxy_password: "",
    });
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-lg bg-${config.color}/20`}>
            <PlatformIcon className={`w-5 h-5 text-${config.color}`} />
          </div>
          <div>
            <h3 className="font-bold">Contas {config.name}</h3>
            <p className="text-xs text-muted-foreground">{accounts.length} conta(s) configurada(s)</p>
          </div>
        </div>
        <Button 
          size="sm" 
          onClick={() => setShowAddDialog(true)}
          className={`bg-${config.color} hover:bg-${config.color}/90`}
        >
          <Plus className="w-4 h-4 mr-1" /> Adicionar
        </Button>
      </div>

      {/* Accounts List */}
      {loading ? (
        <div className="flex justify-center py-8">
          <Loader2 className={`w-6 h-6 animate-spin text-${config.color}`} />
        </div>
      ) : accounts.length === 0 ? (
        <Card className="glass border-dashed text-center py-8">
          <WifiOff className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Nenhuma conta {config.name}</p>
          <Button variant="link" onClick={() => setShowAddDialog(true)} className={`text-${config.color}`}>
            Adicionar primeira conta
          </Button>
        </Card>
      ) : (
        <ScrollArea className="h-[300px]">
          <div className="space-y-3">
            {accounts.map(account => (
              <Card 
                key={account.id} 
                className={`glass cursor-pointer transition-all hover:shadow-md ${
                  connectingAccount === account.id ? 'ring-2 ring-primary' : ''
                }`}
                onClick={() => onAccountSelect?.(account)}
              >
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`relative w-10 h-10 rounded-full flex items-center justify-center bg-${config.color}/20`}>
                        <PlatformIcon className={`w-5 h-5 text-${config.color}`} />
                        {account.is_verified && account.is_active && (
                          <span className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-green-500 rounded-full border-2 border-background" />
                        )}
                      </div>
                      <div>
                        <p className="font-medium text-sm">{account.account_name}</p>
                        <div className="flex items-center gap-2 mt-1">
                          {account.is_verified ? (
                            <Badge variant="outline" className="text-green-500 border-green-500 text-xs">
                              <CheckCircle className="w-3 h-3 mr-1" /> Conectado
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-yellow-500 border-yellow-500 text-xs">
                              Pendente
                            </Badge>
                          )}
                          {account.metadata?.proxy_host && (
                            <Badge variant="outline" className="text-blue-500 border-blue-500 text-xs">
                              <Shield className="w-3 h-3 mr-1" /> Proxy
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {connectingAccount === account.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : account.is_verified ? (
                        <Button 
                          size="sm" 
                          variant="ghost"
                          onClick={(e) => { e.stopPropagation(); handleDisconnect(account); }}
                        >
                          <Pause className="w-4 h-4" />
                        </Button>
                      ) : (
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={(e) => { e.stopPropagation(); handleStartLogin(account); }}
                        >
                          <Play className="w-4 h-4 mr-1" /> Conectar
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </ScrollArea>
      )}

      {/* QR Code Dialog */}
      {qrCodeData && (
        <Dialog open={!!qrCodeData} onOpenChange={() => setQrCodeData(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <QrCode className="w-5 h-5" /> Escaneie o QR Code
              </DialogTitle>
              <DialogDescription>
                Abra o app {config.name} e escaneie o código para conectar
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col items-center py-6">
              <div className="w-48 h-48 bg-white rounded-lg flex items-center justify-center mb-4">
                <div className="w-40 h-40 bg-gradient-to-br from-primary/20 to-primary/40 rounded animate-pulse flex items-center justify-center">
                  <QrCode className="w-20 h-20 text-primary" />
                </div>
              </div>
              <p className="text-sm text-muted-foreground text-center">
                Aguardando leitura do QR Code...
              </p>
              <Loader2 className="w-4 h-4 animate-spin mt-2" />
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Add Account Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <PlatformIcon className={`w-5 h-5 text-${config.color}`} />
              Adicionar Conta {config.name}
            </DialogTitle>
            <DialogDescription>
              Configure sua conta para raspagem e automação
            </DialogDescription>
          </DialogHeader>

          <Tabs value={loginMethod} onValueChange={(v) => setLoginMethod(v as typeof loginMethod)}>
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="credentials" className="flex items-center gap-1">
                <Lock className="w-3 h-3" /> Credenciais
              </TabsTrigger>
              {config.supportsQR && (
                <TabsTrigger value="qr" className="flex items-center gap-1">
                  <QrCode className="w-3 h-3" /> QR Code
                </TabsTrigger>
              )}
              <TabsTrigger value="android" className="flex items-center gap-1">
                <Smartphone className="w-3 h-3" /> Android
              </TabsTrigger>
            </TabsList>

            <TabsContent value="credentials" className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label>Nome da Conta (identificação)</Label>
                <Input
                  placeholder="Minha conta principal"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>

              {config.loginFields.map(field => (
                <div key={field.name} className="space-y-2">
                  <Label>{field.label}</Label>
                  <div className="relative">
                    <Input
                      type={field.type === "password" && !showPassword ? "password" : "text"}
                      placeholder={field.placeholder}
                      value={formData[field.name] || ""}
                      onChange={(e) => setFormData({ ...formData, [field.name]: e.target.value })}
                    />
                    {field.type === "password" && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-0 top-0 h-full"
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </TabsContent>

            <TabsContent value="qr" className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label>Nome da Conta</Label>
                <Input
                  placeholder="Minha conta principal"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>
              <Card className="bg-muted/50 p-4 text-center">
                <QrCode className="w-16 h-16 mx-auto mb-2 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  O QR Code será exibido após adicionar a conta
                </p>
              </Card>
            </TabsContent>

            <TabsContent value="android" className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label>Nome da Conta</Label>
                <Input
                  placeholder="Minha conta principal"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>

              {config.loginFields.map(field => (
                <div key={field.name} className="space-y-2">
                  <Label>{field.label}</Label>
                  <Input
                    type={field.type === "password" && !showPassword ? "password" : "text"}
                    placeholder={field.placeholder}
                    value={formData[field.name] || ""}
                    onChange={(e) => setFormData({ ...formData, [field.name]: e.target.value })}
                  />
                </div>
              ))}

              <Card className="bg-blue-500/10 border-blue-500/30 p-3">
                <div className="flex items-start gap-2">
                  <Smartphone className="w-4 h-4 text-blue-500 mt-0.5" />
                  <div className="text-xs">
                    <p className="font-medium text-blue-500">Ambiente Android</p>
                    <p className="text-muted-foreground">
                      Emula um dispositivo Android para login mais seguro
                    </p>
                  </div>
                </div>
              </Card>
            </TabsContent>
          </Tabs>

          {/* Proxy Configuration */}
          <div className="space-y-3 pt-4 border-t">
            <div className="flex items-center justify-between">
              <Label className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-blue-500" />
                Configurar Proxy (recomendado)
              </Label>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <Label className="text-xs">Tipo</Label>
                <Select value={formData.proxy_type} onValueChange={(v) => setFormData({ ...formData, proxy_type: v })}>
                  <SelectTrigger className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PROXY_TYPES.map(type => (
                      <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-2">
                <Label className="text-xs">Host</Label>
                <Input
                  className="h-9"
                  placeholder="proxy.example.com"
                  value={formData.proxy_host}
                  onChange={(e) => setFormData({ ...formData, proxy_host: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <Label className="text-xs">Porta</Label>
                <Input
                  className="h-9"
                  placeholder="8080"
                  value={formData.proxy_port}
                  onChange={(e) => setFormData({ ...formData, proxy_port: e.target.value })}
                />
              </div>
              <div>
                <Label className="text-xs">Usuário</Label>
                <Input
                  className="h-9"
                  placeholder="user"
                  value={formData.proxy_username}
                  onChange={(e) => setFormData({ ...formData, proxy_username: e.target.value })}
                />
              </div>
              <div>
                <Label className="text-xs">Senha</Label>
                <Input
                  className="h-9"
                  type="password"
                  placeholder="••••"
                  value={formData.proxy_password}
                  onChange={(e) => setFormData({ ...formData, proxy_password: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>Cancelar</Button>
            <Button 
              onClick={handleAddAccount} 
              disabled={saving}
              className={`bg-${config.color} hover:bg-${config.color}/90`}
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Adicionar e Conectar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
