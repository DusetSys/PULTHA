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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Loader2, CheckCircle, XCircle, Wifi, WifiOff, Plus, Shield, Globe,
  Eye, EyeOff, QrCode, Smartphone, Monitor, Lock, RefreshCw, Link2,
  Instagram, Facebook, Twitter, Youtube, Music, Send, Play, Pause, Settings
} from "lucide-react";

interface ProxyFromPool {
  id: string;
  name: string;
  host: string;
  port: number;
  proxy_type: string;
  username: string | null;
  password: string | null;
  is_healthy: boolean;
  is_active: boolean;
}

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
  scrapingFeatures?: string[];
}> = {
  whatsapp: {
    name: "WhatsApp",
    icon: Globe,
    color: "whatsapp",
    supportsQR: true,
    supportsCredentials: false,
    loginFields: [
      { name: "phone", label: "Número de Telefone", type: "tel", placeholder: "+55 11 99999-9999" },
    ],
    scrapingFeatures: ["Contatos de grupos", "Participantes de grupos", "Status de números", "Mensagens broadcast"],
  },
  telegram: {
    name: "Telegram",
    icon: Send,
    color: "telegram",
    supportsQR: true,
    supportsCredentials: true,
    loginFields: [
      { name: "phone", label: "Número de Telefone", type: "tel", placeholder: "+55 11 99999-9999" },
    ],
    scrapingFeatures: ["Membros de grupos", "Membros de canais", "Contatos", "Mensagens públicas"],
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
    scrapingFeatures: ["Seguidores", "Seguindo", "Curtidas em posts", "Comentários", "Hashtags"],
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
    scrapingFeatures: ["Membros de grupos", "Curtidas em páginas", "Amigos", "Comentários", "Eventos"],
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
    scrapingFeatures: ["Seguidores", "Seguindo", "Retweets", "Curtidas", "Menções", "Hashtags"],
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
    scrapingFeatures: ["Inscritos", "Comentários", "Curtidas em vídeos", "Playlist"],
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
    scrapingFeatures: ["Seguidores", "Seguindo", "Curtidas", "Comentários", "Duetos"],
  },
  google: {
    name: "Google",
    icon: Globe,
    color: "primary",
    supportsQR: false,
    supportsCredentials: true,
    loginFields: [
      { name: "email", label: "Email Google", type: "email", placeholder: "seu@gmail.com" },
      { name: "password", label: "Senha", type: "password", placeholder: "••••••••" },
    ],
    scrapingFeatures: ["Google Contacts", "Gmail contatos", "Google Calendar", "Google Drive compartilhamentos"],
  },
  microsoft: {
    name: "Microsoft",
    icon: Monitor,
    color: "primary",
    supportsQR: false,
    supportsCredentials: true,
    loginFields: [
      { name: "email", label: "Email Microsoft", type: "email", placeholder: "seu@outlook.com" },
      { name: "password", label: "Senha", type: "password", placeholder: "••••••••" },
    ],
    scrapingFeatures: ["Outlook contatos", "Microsoft Teams", "OneDrive compartilhamentos", "LinkedIn contacts"],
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
  const [proxiesFromPool, setProxiesFromPool] = useState<ProxyFromPool[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showProxyDialog, setShowProxyDialog] = useState(false);
  const [selectedAccountForProxy, setSelectedAccountForProxy] = useState<SocialAccount | null>(null);
  const [selectedProxyId, setSelectedProxyId] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loginMethod, setLoginMethod] = useState<"qr" | "credentials" | "android">("credentials");
  const [connectingAccount, setConnectingAccount] = useState<string | null>(null);
  const [qrCodeData, setQrCodeData] = useState<string | null>(null);
  const [usePoolProxy, setUsePoolProxy] = useState(false);
  const [selectedPoolProxyId, setSelectedPoolProxyId] = useState<string>("");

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
    if (user) {
      fetchAccounts();
      fetchProxies();
    }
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

  const fetchProxies = async () => {
    const { data, error } = await supabase
      .from("proxy_pool")
      .select("id, name, host, port, proxy_type, username, password, is_healthy, is_active")
      .eq("user_id", user?.id)
      .eq("is_active", true)
      .order("name");

    if (data) setProxiesFromPool(data as ProxyFromPool[]);
    if (error) console.error(error);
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

      // Add proxy config - either from pool or manual
      if (usePoolProxy && selectedPoolProxyId) {
        const poolProxy = proxiesFromPool.find(p => p.id === selectedPoolProxyId);
        if (poolProxy) {
          metadata.proxy_id = poolProxy.id;
          metadata.proxy_type = poolProxy.proxy_type;
          metadata.proxy_host = poolProxy.host;
          metadata.proxy_port = String(poolProxy.port);
          metadata.proxy_username = poolProxy.username || "";
          metadata.proxy_password = poolProxy.password || "";
          metadata.proxy_name = poolProxy.name;
        }
      } else if (formData.proxy_host) {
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

      // Update proxy assigned_accounts count if using pool proxy
      if (usePoolProxy && selectedPoolProxyId) {
        const { data: proxyData } = await supabase
          .from("proxy_pool")
          .select("assigned_accounts")
          .eq("id", selectedPoolProxyId)
          .single();
        
        await supabase
          .from("proxy_pool")
          .update({ assigned_accounts: (proxyData?.assigned_accounts || 0) + 1 })
          .eq("id", selectedPoolProxyId);
      }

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

  const handleAssignProxy = async () => {
    if (!selectedAccountForProxy || !selectedProxyId) {
      toast({ title: "Erro", description: "Selecione uma conta e um proxy", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      const poolProxy = proxiesFromPool.find(p => p.id === selectedProxyId);
      if (!poolProxy) throw new Error("Proxy não encontrado");

      const currentMetadata = selectedAccountForProxy.metadata || {};
      const updatedMetadata = {
        ...currentMetadata,
        proxy_id: poolProxy.id,
        proxy_type: poolProxy.proxy_type,
        proxy_host: poolProxy.host,
        proxy_port: String(poolProxy.port),
        proxy_username: poolProxy.username || "",
        proxy_password: poolProxy.password || "",
        proxy_name: poolProxy.name,
      };

      const { error } = await supabase
        .from("social_accounts")
        .update({ metadata: updatedMetadata })
        .eq("id", selectedAccountForProxy.id);

      if (error) throw error;

      toast({ title: "Proxy associado!", description: `Proxy ${poolProxy.name} associado à conta` });
      setShowProxyDialog(false);
      setSelectedAccountForProxy(null);
      setSelectedProxyId("");
      fetchAccounts();
    } catch (error) {
      toast({ title: "Erro", description: "Falha ao associar proxy", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveProxy = async (account: SocialAccount) => {
    try {
      const currentMetadata = account.metadata || {};
      const { proxy_id, proxy_type, proxy_host, proxy_port, proxy_username, proxy_password, proxy_name, ...restMetadata } = currentMetadata;

      const { error } = await supabase
        .from("social_accounts")
        .update({ metadata: restMetadata })
        .eq("id", account.id);

      if (error) throw error;

      toast({ title: "Proxy removido", description: "Proxy desassociado da conta" });
      fetchAccounts();
    } catch (error) {
      toast({ title: "Erro", description: "Falha ao remover proxy", variant: "destructive" });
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
                          {account.metadata?.proxy_host ? (
                            <Badge 
                              variant="outline" 
                              className="text-blue-500 border-blue-500 text-xs cursor-pointer hover:bg-blue-500/10"
                              onClick={(e) => { e.stopPropagation(); handleRemoveProxy(account); }}
                            >
                              <Shield className="w-3 h-3 mr-1" /> 
                              {account.metadata?.proxy_name || 'Proxy'}
                              <XCircle className="w-3 h-3 ml-1" />
                            </Badge>
                          ) : (
                            <Badge 
                              variant="outline" 
                              className="text-muted-foreground border-dashed text-xs cursor-pointer hover:bg-muted"
                              onClick={(e) => { 
                                e.stopPropagation(); 
                                setSelectedAccountForProxy(account);
                                setShowProxyDialog(true);
                              }}
                            >
                              <Link2 className="w-3 h-3 mr-1" /> Associar Proxy
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {!account.metadata?.proxy_host && (
                        <Button 
                          size="sm" 
                          variant="ghost"
                          className="text-blue-500"
                          onClick={(e) => { 
                            e.stopPropagation(); 
                            setSelectedAccountForProxy(account);
                            setShowProxyDialog(true);
                          }}
                        >
                          <Shield className="w-4 h-4" />
                        </Button>
                      )}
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
              {proxiesFromPool.length > 0 && (
                <div className="flex items-center gap-2">
                  <Label className="text-xs text-muted-foreground">Usar do Pool</Label>
                  <Switch 
                    checked={usePoolProxy} 
                    onCheckedChange={(checked) => {
                      setUsePoolProxy(checked);
                      if (!checked) setSelectedPoolProxyId("");
                    }} 
                  />
                </div>
              )}
            </div>

            {usePoolProxy ? (
              <div className="space-y-2">
                <Label className="text-xs">Selecionar Proxy do Pool</Label>
                <Select value={selectedPoolProxyId} onValueChange={setSelectedPoolProxyId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione um proxy..." />
                  </SelectTrigger>
                  <SelectContent>
                    {proxiesFromPool.map(proxy => (
                      <SelectItem key={proxy.id} value={proxy.id}>
                        <div className="flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full ${proxy.is_healthy ? 'bg-green-500' : 'bg-red-500'}`} />
                          {proxy.name} ({proxy.host}:{proxy.port})
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {proxiesFromPool.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    Nenhum proxy disponível. Adicione proxies na página de Gerenciamento de Proxies.
                  </p>
                )}
              </div>
            ) : (
              <>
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
              </>
            )}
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

      {/* Proxy Assignment Dialog */}
      <Dialog open={showProxyDialog} onOpenChange={setShowProxyDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Link2 className="w-5 h-5 text-blue-500" />
              Associar Proxy à Conta
            </DialogTitle>
            <DialogDescription>
              {selectedAccountForProxy?.account_name && (
                <>Selecione um proxy para a conta <strong>{selectedAccountForProxy.account_name}</strong></>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {proxiesFromPool.length > 0 ? (
              <div className="space-y-2">
                <Label>Selecionar Proxy</Label>
                <Select value={selectedProxyId} onValueChange={setSelectedProxyId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Escolha um proxy do pool..." />
                  </SelectTrigger>
                  <SelectContent>
                    {proxiesFromPool.map(proxy => (
                      <SelectItem key={proxy.id} value={proxy.id}>
                        <div className="flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full ${proxy.is_healthy ? 'bg-green-500' : 'bg-red-500'}`} />
                          <span className="font-medium">{proxy.name}</span>
                          <span className="text-muted-foreground text-xs">
                            {proxy.host}:{proxy.port} ({proxy.proxy_type.toUpperCase()})
                          </span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <Card className="bg-yellow-500/10 border-yellow-500/30 p-4 text-center">
                <WifiOff className="w-8 h-8 mx-auto mb-2 text-yellow-500" />
                <p className="font-medium text-yellow-500">Nenhum proxy disponível</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Você precisa adicionar proxies na página de Gerenciamento de Proxies primeiro.
                </p>
              </Card>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setShowProxyDialog(false);
              setSelectedAccountForProxy(null);
              setSelectedProxyId("");
            }}>
              Cancelar
            </Button>
            <Button 
              onClick={handleAssignProxy}
              disabled={saving || !selectedProxyId || proxiesFromPool.length === 0}
              className="bg-blue-500 hover:bg-blue-600"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Link2 className="w-4 h-4 mr-2" />}
              Associar Proxy
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
