import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import {
  MessageCircle,
  Send,
  Instagram,
  Facebook,
  Twitter,
  Youtube,
  Music2,
  Trash2,
  CheckCircle,
  XCircle,
  RefreshCw,
  Loader2,
  Wifi,
  WifiOff,
  Plus,
  Shield,
  Globe,
  Eye,
  EyeOff,
  Zap,
  AlertTriangle,
  Bot,
  Play,
  Square,
  Monitor,
  Smartphone,
  Settings2,
  Network,
  Clock,
  TrendingUp,
  Phone,
  Disc,
  Linkedin,
  Image,
  MessageSquare,
  Tv,
  Music,
  BookOpen,
  HelpCircle,
  Ghost,
  Headphones,
  QrCode,
  ExternalLink,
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
    automation_session_id?: string;
    browser_status?: string;
    last_automation_check?: string;
    [key: string]: any;
  } | null;
}

interface Platform {
  id: string;
  name: string;
  icon: React.ReactNode;
  color: string;
  bgClass: string;
}

// All Social Platforms with official brand colors
const PLATFORMS: Platform[] = [
  // Messaging
  { id: "whatsapp", name: "WhatsApp", icon: <Phone className="w-5 h-5" />, color: "whatsapp", bgClass: "bg-whatsapp" },
  { id: "telegram", name: "Telegram", icon: <Send className="w-5 h-5" />, color: "telegram", bgClass: "bg-telegram" },
  { id: "messenger", name: "Messenger", icon: <MessageCircle className="w-5 h-5" />, color: "messenger", bgClass: "bg-messenger" },
  { id: "viber", name: "Viber", icon: <Phone className="w-5 h-5" />, color: "viber", bgClass: "bg-viber" },
  { id: "wechat", name: "WeChat", icon: <MessageCircle className="w-5 h-5" />, color: "wechat", bgClass: "bg-wechat" },
  { id: "discord", name: "Discord", icon: <Disc className="w-5 h-5" />, color: "discord", bgClass: "bg-discord" },
  // Social
  { id: "instagram", name: "Instagram", icon: <Instagram className="w-5 h-5" />, color: "instagram-pink", bgClass: "bg-gradient-to-r from-instagram-pink to-instagram-orange" },
  { id: "facebook", name: "Facebook", icon: <Facebook className="w-5 h-5" />, color: "facebook", bgClass: "bg-facebook" },
  { id: "twitter", name: "X (Twitter)", icon: <Twitter className="w-5 h-5" />, color: "twitter", bgClass: "bg-foreground" },
  { id: "threads", name: "Threads", icon: <MessageSquare className="w-5 h-5" />, color: "threads", bgClass: "bg-foreground" },
  { id: "linkedin", name: "LinkedIn", icon: <Linkedin className="w-5 h-5" />, color: "linkedin", bgClass: "bg-linkedin" },
  { id: "pinterest", name: "Pinterest", icon: <Image className="w-5 h-5" />, color: "pinterest", bgClass: "bg-pinterest" },
  { id: "snapchat", name: "Snapchat", icon: <Ghost className="w-5 h-5" />, color: "snapchat", bgClass: "bg-snapchat" },
  { id: "reddit", name: "Reddit", icon: <MessageSquare className="w-5 h-5" />, color: "reddit", bgClass: "bg-reddit" },
  { id: "tumblr", name: "Tumblr", icon: <BookOpen className="w-5 h-5" />, color: "tumblr", bgClass: "bg-tumblr" },
  { id: "quora", name: "Quora", icon: <HelpCircle className="w-5 h-5" />, color: "quora", bgClass: "bg-quora" },
  // Video
  { id: "youtube", name: "YouTube", icon: <Youtube className="w-5 h-5" />, color: "youtube", bgClass: "bg-youtube" },
  { id: "tiktok", name: "TikTok", icon: <Music2 className="w-5 h-5" />, color: "tiktok", bgClass: "bg-tiktok" },
  { id: "twitch", name: "Twitch", icon: <Tv className="w-5 h-5" />, color: "twitch", bgClass: "bg-twitch" },
  { id: "capcut", name: "CapCut", icon: <Music2 className="w-5 h-5" />, color: "capcut", bgClass: "bg-capcut" },
  // Audio
  { id: "spotify", name: "Spotify", icon: <Headphones className="w-5 h-5" />, color: "spotify", bgClass: "bg-spotify" },
  // Cloud
  { id: "google", name: "Google", icon: <Globe className="w-5 h-5" />, color: "primary", bgClass: "bg-gradient-to-r from-blue-500 via-red-500 to-yellow-500" },
  { id: "microsoft", name: "Microsoft", icon: <Shield className="w-5 h-5" />, color: "primary", bgClass: "bg-gradient-to-r from-blue-600 to-cyan-500" },
];

const PROXY_TYPES = [
  { value: "http", label: "HTTP" },
  { value: "https", label: "HTTPS" },
  { value: "socks4", label: "SOCKS4" },
  { value: "socks5", label: "SOCKS5" },
];

export default function UnifiedAccountsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPlatform, setSelectedPlatform] = useState<string>("all");
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showAutomationDialog, setShowAutomationDialog] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState<SocialAccount | null>(null);
  const [saving, setSaving] = useState(false);
  const [automationLoading, setAutomationLoading] = useState(false);
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  const [refreshing, setRefreshing] = useState(false);
  const [showWhatsAppDialog, setShowWhatsAppDialog] = useState(false);
  const [whatsAppAccount, setWhatsAppAccount] = useState<SocialAccount | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<"waiting" | "scanning" | "connected">("waiting");
  const [qrCountdown, setQrCountdown] = useState(60);
  const [isPolling, setIsPolling] = useState(false);
  const [liveUrl, setLiveUrl] = useState<string | null>(null);
  const [hyperbrowserLoading, setHyperbrowserLoading] = useState(false);

  const [newAccount, setNewAccount] = useState({
    platform: "whatsapp",
    name: "",
    email: "",
    password: "",
    proxy_type: "http",
    proxy_host: "",
    proxy_port: "",
    proxy_username: "",
    proxy_password: "",
  });

  useEffect(() => {
    if (user) fetchAccounts();
  }, [user]);

  // Real-time subscription para atualização de status
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel('social-accounts-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'social_accounts',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          console.log('[Realtime] Account change:', payload);
          
          if (payload.eventType === 'UPDATE') {
            const updated = payload.new as SocialAccount;
            setAccounts(prev => prev.map(acc => 
              acc.id === updated.id 
                ? { ...updated, metadata: updated.metadata as SocialAccount["metadata"] }
                : acc
            ));
          } else if (payload.eventType === 'INSERT') {
            const newAcc = payload.new as SocialAccount;
            setAccounts(prev => [...prev, { ...newAcc, metadata: newAcc.metadata as SocialAccount["metadata"] }]);
          } else if (payload.eventType === 'DELETE') {
            const deleted = payload.old as { id: string };
            setAccounts(prev => prev.filter(acc => acc.id !== deleted.id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  // Polling para verificar conexão do WhatsApp
  useEffect(() => {
    if (!showWhatsAppDialog || !whatsAppAccount || connectionStatus === "connected") {
      setIsPolling(false);
      return;
    }

    setIsPolling(true);
    const pollInterval = setInterval(async () => {
      console.log('[WhatsApp Polling] Checking connection status...');
      
      const { data } = await supabase
        .from("social_accounts")
        .select("is_verified, metadata")
        .eq("id", whatsAppAccount.id)
        .single();
      
      if (data) {
        const metadata = data.metadata as SocialAccount["metadata"];
        const isConnected = data.is_verified && metadata?.browser_status === "connected";
        const connectedAt = metadata?.connected_at;
        
        // Check if connection was made recently (within last 2 minutes)
        if (isConnected && connectedAt) {
          const connectionTime = new Date(connectedAt).getTime();
          const now = Date.now();
          const twoMinutesAgo = now - (2 * 60 * 1000);
          
          if (connectionTime > twoMinutesAgo) {
            console.log('[WhatsApp Polling] Connection detected!');
            setConnectionStatus("connected");
            toast({ title: "WhatsApp conectado!", description: "Conexão detectada automaticamente" });
            fetchAccounts();
            setIsPolling(false);
          }
        }
      }
    }, 3000); // Poll every 3 seconds

    return () => {
      clearInterval(pollInterval);
      setIsPolling(false);
    };
  }, [showWhatsAppDialog, whatsAppAccount, connectionStatus]);

  // Countdown timer para QR Code
  useEffect(() => {
    if (!showWhatsAppDialog || connectionStatus !== "scanning") {
      return;
    }

    const timer = setInterval(() => {
      setQrCountdown(prev => {
        if (prev <= 1) {
          return 60; // Reset countdown
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [showWhatsAppDialog, connectionStatus]);

  // Atalho de teclado Ctrl+Shift+Q para abrir WhatsApp Web
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'q') {
        e.preventDefault();
        // Copia o link como fallback (alguns navegadores bloqueiam abertura direta)
        navigator.clipboard?.writeText("https://web.whatsapp.com").catch(() => undefined);
        window.open("https://web.whatsapp.com", "_blank", "noopener,noreferrer");
        if (showWhatsAppDialog) {
          toast({
            title: "Abrindo WhatsApp Web…",
            description: "Se aparecer bloqueado, cole o link que já foi copiado na barra de endereço.",
          });
          setConnectionStatus("scanning");
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showWhatsAppDialog]);

  const fetchAccounts = async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    
    const { data, error } = await supabase
      .from("social_accounts")
      .select("*")
      .eq("user_id", user?.id)
      .order("platform", { ascending: true })
      .order("created_at", { ascending: false });

    if (data) {
      setAccounts(data.map(s => ({
        ...s,
        metadata: s.metadata as SocialAccount["metadata"]
      })));
    }
    if (error) console.error(error);
    
    if (isRefresh) {
      setRefreshing(false);
      toast({ title: "Atualizado", description: "Status das contas atualizado" });
    } else {
      setLoading(false);
    }
  };

  const handleRefresh = () => {
    fetchAccounts(true);
  };

  const handleAddAccount = async () => {
    if (!newAccount.name || !newAccount.platform) {
      toast({ title: "Erro", description: "Nome e plataforma são obrigatórios", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      // Verificar sessão antes de inserir
      const { data: { session: authSession } } = await supabase.auth.getSession();
      const currentUserId = authSession?.user?.id;
      
      if (!currentUserId) {
        toast({ title: "Erro", description: "Sessão expirada. Faça login novamente.", variant: "destructive" });
        setSaving(false);
        return;
      }

      const metadata: SocialAccount["metadata"] = {
        email: newAccount.email || undefined,
        password: newAccount.password || undefined,
        proxy_type: newAccount.proxy_host ? newAccount.proxy_type : undefined,
        proxy_host: newAccount.proxy_host || undefined,
        proxy_port: newAccount.proxy_port || undefined,
        proxy_username: newAccount.proxy_username || undefined,
        proxy_password: newAccount.proxy_password || undefined,
      };

      const { error } = await supabase.from("social_accounts").insert({
        user_id: currentUserId,
        platform: newAccount.platform,
        account_name: newAccount.name,
        is_verified: false,
        is_active: true,
        daily_limit: 500,
        hourly_limit: 60,
        metadata,
      });

      if (error) throw error;

      toast({ title: "Sucesso!", description: "Conta adicionada com sucesso" });
      setShowAddDialog(false);
      resetNewAccount();
      fetchAccounts();
    } catch (error) {
      console.error("Erro ao adicionar conta:", error);
      toast({ title: "Erro", description: "Erro ao adicionar conta", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const resetNewAccount = () => {
    setNewAccount({
      platform: "whatsapp",
      name: "",
      email: "",
      password: "",
      proxy_type: "http",
      proxy_host: "",
      proxy_port: "",
      proxy_username: "",
      proxy_password: "",
    });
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

  const startAutomation = async (account: SocialAccount) => {
    setSelectedAccount(account);
    setShowAutomationDialog(true);
    setAutomationLoading(true);

    try {
      // Verificar se usuário ainda está autenticado
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast({ 
          title: "Sessão expirada", 
          description: "Por favor, faça login novamente", 
          variant: "destructive" 
        });
        window.location.href = "/auth";
        return;
      }

      const response = await supabase.functions.invoke("browser-automation", {
        body: {
          action: "start_session",
          accountId: account.id,
          platform: account.platform,
          credentials: {
            email: account.metadata?.email,
            password: account.metadata?.password,
          },
          proxy: account.metadata?.proxy_host ? {
            type: account.metadata.proxy_type,
            host: account.metadata.proxy_host,
            port: account.metadata.proxy_port,
            username: account.metadata.proxy_username,
            password: account.metadata.proxy_password,
          } : null,
        },
      });

      if (response.error) {
        // Se erro de autenticação, redirecionar para login
        if (response.error.message?.includes("401") || response.error.message?.includes("Token")) {
          toast({ 
            title: "Sessão expirada", 
            description: "Por favor, faça login novamente", 
            variant: "destructive" 
          });
          window.location.href = "/auth";
          return;
        }
        throw response.error;
      }

      // Update account with automation session
      await supabase.from("social_accounts").update({
        metadata: {
          ...account.metadata,
          automation_session_id: response.data.sessionId,
          browser_status: "running",
          last_automation_check: new Date().toISOString(),
        },
        is_verified: true,
      }).eq("id", account.id);

      toast({ title: "Automação iniciada!", description: "O navegador está conectado à sua conta" });
      fetchAccounts();
    } catch (error) {
      console.error("Automation error:", error);
      toast({ title: "Erro", description: "Falha ao iniciar automação", variant: "destructive" });
    } finally {
      setAutomationLoading(false);
    }
  };

  const stopAutomation = async (account: SocialAccount) => {
    try {
      // Tenta parar a sessão no edge function (pode falhar se sessão já não existir)
      const response = await supabase.functions.invoke("browser-automation", {
        body: {
          action: "stop_session",
          sessionId: account.metadata?.automation_session_id,
        },
      });

      // Ignora erros esperados (sessão não encontrada é normal em edge functions stateless)
      const isExpectedError = response.error?.message?.includes("404") || 
                              response.error?.message?.includes("não encontrada") ||
                              response.error?.message?.includes("not found");
      if (response.error && !isExpectedError) {
        console.warn("Stop automation warning:", response.error);
      }

      // Sempre atualiza o banco para marcar como parado
      await supabase.from("social_accounts").update({
        metadata: {
          ...account.metadata,
          automation_session_id: null,
          browser_status: "stopped",
        },
      }).eq("id", account.id);

      toast({ title: "Automação parada" });
      fetchAccounts();
    } catch (error) {
      console.error("Stop automation error:", error);
      // Mesmo com erro, tenta atualizar o banco
      await supabase.from("social_accounts").update({
        metadata: {
          ...account.metadata,
          automation_session_id: null,
          browser_status: "stopped",
        },
      }).eq("id", account.id);
      
      toast({ title: "Automação parada" });
      fetchAccounts();
    }
  };

  const openWhatsAppWeb = async (account: SocialAccount) => {
    setWhatsAppAccount(account);
    setConnectionStatus("waiting");
    setQrCountdown(60);
    setLiveUrl(null);
    setShowWhatsAppDialog(true);
    setHyperbrowserLoading(true);

    try {
      // Check if account already has an active session
      const existingSessionId = account.metadata?.hyperbrowser_session_id;
      if (existingSessionId) {
        // Try to get existing session
        const { data: sessionCheck } = await supabase.functions.invoke('hyperbrowser-session', {
          body: {
            action: 'get_session',
            sessionId: existingSessionId,
          }
        });
        
        if (sessionCheck?.success && sessionCheck?.session?.status === 'active') {
          const existingLiveUrl = sessionCheck.session?.liveUrl || account.metadata?.live_url;
          if (existingLiveUrl) {
            setLiveUrl(existingLiveUrl);
            setConnectionStatus("scanning");
            setHyperbrowserLoading(false);
            return;
          }
        }
      }

      // Create new Hyperbrowser session
      console.log('[WhatsApp] Creating Hyperbrowser session...');
      const { data, error } = await supabase.functions.invoke('hyperbrowser-session', {
        body: {
          action: 'create_session',
        }
      });

      console.log('[WhatsApp] Hyperbrowser response:', data, error);

      if (error) throw error;
      if (!data.success) throw new Error(data.error || 'Falha ao criar sessão');

      const sessionId = data.sessionId;
      const liveViewUrl = data.liveUrl;

      if (!liveViewUrl) {
        console.error('[WhatsApp] No liveUrl in response:', data);
        throw new Error('A URL do navegador não foi retornada. Tente novamente.');
      }

      console.log('[WhatsApp] Session created:', sessionId, 'LiveURL:', liveViewUrl);

      // Update account with session info
      await supabase
        .from("social_accounts")
        .update({
          metadata: {
            ...account.metadata,
            browser_status: 'connecting',
            hyperbrowser_session_id: sessionId,
            live_url: liveViewUrl,
          },
        })
        .eq("id", account.id);

      // Navigate to WhatsApp Web
      console.log('[WhatsApp] Navigating to WhatsApp Web...');
      await supabase.functions.invoke('hyperbrowser-session', {
        body: {
          action: 'navigate',
          sessionId: sessionId,
          url: 'https://web.whatsapp.com',
        }
      });

      setLiveUrl(liveViewUrl);
      setConnectionStatus("scanning");
      toast({ title: "Navegador aberto!", description: "Escaneie o QR Code" });
      
    } catch (error: any) {
      console.error('Hyperbrowser connection error:', error);
      
      // Fallback to manual mode
      toast({ 
        title: "Modo manual ativado", 
        description: "Abra o WhatsApp Web manualmente e escaneie o QR code",
        variant: "destructive" 
      });
      setConnectionStatus("waiting");
    } finally {
      setHyperbrowserLoading(false);
    }
  };

  const handleOpenWhatsAppManually = () => {
    // Copia URL como fallback (se abrir em nova aba ficar bloqueado)
    navigator.clipboard?.writeText("https://web.whatsapp.com").catch(() => undefined);
    window.open("https://web.whatsapp.com", "_blank", "noopener,noreferrer");
    toast({
      title: "Link copiado",
      description: "Se abrir bloqueado, cole na barra de endereço e pressione Enter.",
    });
    setConnectionStatus("scanning");
  };

  const confirmWhatsAppConnection = async () => {
    if (!whatsAppAccount) return;
    
    setConnectionStatus("connected");
    
    // Get current metadata to preserve hyperbrowser_session_id
    const currentMetadata = whatsAppAccount.metadata || {};
    
    // Update account as verified with all existing metadata
    await supabase.from("social_accounts").update({
      is_verified: true,
      is_active: true,
      metadata: {
        ...currentMetadata,
        connected_at: new Date().toISOString(),
        browser_status: "connected",
      },
    }).eq("id", whatsAppAccount.id);
    
    toast({ title: "WhatsApp conectado!", description: "Sua conta foi vinculada com sucesso" });
    fetchAccounts();
    
    setTimeout(() => {
      setShowWhatsAppDialog(false);
      setWhatsAppAccount(null);
      setLiveUrl(null);
    }, 1500);
  };

  const filteredAccounts = selectedPlatform === "all" 
    ? accounts 
    : accounts.filter(a => a.platform === selectedPlatform);

  const getPlatformStats = (platformId: string) => {
    const platformAccounts = accounts.filter(a => a.platform === platformId);
    return {
      total: platformAccounts.length,
      active: platformAccounts.filter(a => a.is_active && a.is_verified).length,
      sendsToday: platformAccounts.reduce((acc, a) => acc + a.sends_today, 0),
    };
  };

  const getPlatformIcon = (platformId: string) => {
    return PLATFORMS.find(p => p.id === platformId)?.icon || <Globe className="w-5 h-5" />;
  };

  const getPlatformColor = (platformId: string) => {
    return PLATFORMS.find(p => p.id === platformId)?.color || "primary";
  };

  return (
    <DashboardLayout
      title="Central de Contas"
      description="Gerencie todas as suas contas sociais em um só lugar"
    >
      <div className="space-y-6">
        {/* Overview Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="glass">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Globe className="w-5 h-5 text-primary" />
                Total de Contas
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-display font-bold text-primary">{accounts.length}</div>
              <p className="text-sm text-muted-foreground font-medium">Em todas as plataformas</p>
            </CardContent>
          </Card>

          <Card className="glass">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Wifi className="w-5 h-5 text-whatsapp" />
                Contas Ativas
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-display font-bold text-whatsapp">
                {accounts.filter(a => a.is_active && a.is_verified).length}
              </div>
              <p className="text-sm text-muted-foreground font-medium">Prontas para uso</p>
            </CardContent>
          </Card>

          <Card className="glass">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Shield className="w-5 h-5 text-telegram" />
                Com Proxy
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-display font-bold text-telegram">
                {accounts.filter(a => a.metadata?.proxy_host).length}
              </div>
              <p className="text-sm text-muted-foreground font-medium">IPs protegidos</p>
            </CardContent>
          </Card>

          <Card className="glass">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Zap className="w-5 h-5 text-instagram-pink" />
                Envios Hoje
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-display font-bold text-instagram-pink">
                {accounts.reduce((acc, a) => acc + a.sends_today, 0)}
              </div>
              <p className="text-sm text-muted-foreground font-medium">Total em todas as contas</p>
            </CardContent>
          </Card>
        </div>

        {/* Platform Quick Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3">
          {PLATFORMS.map((platform) => {
            const stats = getPlatformStats(platform.id);
            return (
              <button
                key={platform.id}
                onClick={() => setSelectedPlatform(platform.id === selectedPlatform ? "all" : platform.id)}
                className={`glass p-4 rounded-xl text-center transition-all duration-300 hover:scale-105 ${
                  selectedPlatform === platform.id ? "ring-2 ring-primary shadow-neon" : ""
                }`}
              >
                <div className={`w-10 h-10 mx-auto mb-2 rounded-lg ${platform.bgClass} flex items-center justify-center`}>
                  <div className="text-white">{platform.icon}</div>
                </div>
                <p className="text-sm font-bold">{platform.name}</p>
                <p className="text-2xl font-display font-bold">{stats.total}</p>
                <p className="text-xs text-muted-foreground">{stats.active} ativas</p>
              </button>
            );
          })}
        </div>

        {/* Main Content */}
        <Tabs defaultValue="accounts" className="space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <TabsList>
              <TabsTrigger value="accounts" className="font-bold">
                <Smartphone className="w-4 h-4 mr-2" /> Contas
              </TabsTrigger>
              <TabsTrigger value="automation" className="font-bold">
                <Bot className="w-4 h-4 mr-2" /> Automação
              </TabsTrigger>
              <TabsTrigger value="proxies" className="font-bold">
                <Network className="w-4 h-4 mr-2" /> Proxies
              </TabsTrigger>
            </TabsList>

            <div className="flex gap-2">
              <Button 
                variant="outline" 
                onClick={handleRefresh} 
                disabled={refreshing}
                className="font-bold"
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${refreshing ? "animate-spin" : ""}`} /> 
                Atualizar
              </Button>
              <Button onClick={() => setShowAddDialog(true)} className="font-bold">
                <Plus className="w-4 h-4 mr-2" /> Nova Conta
              </Button>
            </div>
          </div>

          <TabsContent value="accounts">
            {loading ? (
              <div className="text-center py-12">
                <Loader2 className="w-10 h-10 mx-auto animate-spin text-primary" />
                <p className="mt-4 text-muted-foreground font-medium">Carregando contas...</p>
              </div>
            ) : filteredAccounts.length === 0 ? (
              <Card className="glass text-center py-12 border-2 border-dashed">
                <WifiOff className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
                <p className="text-xl font-bold mb-2">Nenhuma conta encontrada</p>
                <p className="text-muted-foreground mb-6">
                  {selectedPlatform === "all" 
                    ? "Adicione sua primeira conta social" 
                    : `Nenhuma conta ${PLATFORMS.find(p => p.id === selectedPlatform)?.name} cadastrada`}
                </p>
                <Button onClick={() => setShowAddDialog(true)}>
                  <Plus className="w-4 h-4 mr-2" /> Adicionar Conta
                </Button>
              </Card>
            ) : (
              <ScrollArea className="h-[600px]">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pr-4">
                  {filteredAccounts.map((account, index) => {
                    const platform = PLATFORMS.find(p => p.id === account.platform);
                    const usagePercent = Math.min(100, (account.sends_today / account.daily_limit) * 100);
                    
                    return (
                      <Card 
                        key={account.id}
                        className={`glass hover:shadow-lg transition-all duration-300 border-l-4`}
                        style={{ 
                          borderLeftColor: `hsl(var(--${platform?.color || "primary"}))`,
                          animationDelay: `${index * 50}ms` 
                        }}
                      >
                        <CardHeader className="pb-3">
                          <div className="flex items-start justify-between">
                            <div className="flex items-center gap-3">
                              <div 
                                className={`w-12 h-12 rounded-xl ${platform?.bgClass || "bg-muted"} flex items-center justify-center relative`}
                              >
                                <div className="text-white">{platform?.icon}</div>
                                {account.is_active && account.is_verified && (
                                  <span className="absolute -top-1 -right-1 flex h-3 w-3">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-500 opacity-75" />
                                    <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500" />
                                  </span>
                                )}
                              </div>
                              <div>
                                <CardTitle className="text-base font-bold">{account.account_name}</CardTitle>
                                <CardDescription className="text-sm">
                                  {account.metadata?.email || account.account_id || platform?.name}
                                </CardDescription>
                              </div>
                            </div>
                            <Switch
                              checked={account.is_active}
                              onCheckedChange={() => toggleAccount(account.id, account.is_active)}
                            />
                          </div>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          {/* Status Badges */}
                          <div className="flex flex-wrap gap-2">
                            {account.is_verified ? (
                              <Badge variant="outline" className="text-green-500 border-green-500 font-bold">
                                <CheckCircle className="w-3 h-3 mr-1" /> Verificado
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-yellow-500 border-yellow-500 font-bold">
                                <AlertTriangle className="w-3 h-3 mr-1" /> Pendente
                              </Badge>
                            )}
                            {account.metadata?.proxy_host && (
                              <Badge variant="outline" className="text-blue-500 border-blue-500 font-bold">
                                <Shield className="w-3 h-3 mr-1" /> Proxy
                              </Badge>
                            )}
                            {account.metadata?.browser_status === "running" ? (
                              <Badge variant="outline" className="text-green-500 border-green-500 font-bold animate-pulse">
                                <span className="relative flex h-2 w-2 mr-2">
                                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                                  <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                                </span>
                                Online
                              </Badge>
                            ) : account.metadata?.browser_status === "stopped" ? (
                              <Badge variant="outline" className="text-muted-foreground border-muted font-bold">
                                <span className="relative flex h-2 w-2 mr-2">
                                  <span className="relative inline-flex rounded-full h-2 w-2 bg-muted-foreground"></span>
                                </span>
                                Offline
                              </Badge>
                            ) : null}
                          </div>

                          {/* Usage Stats */}
                          <div className="space-y-2">
                            <div className="flex justify-between text-sm">
                              <span className="text-muted-foreground font-medium">Envios hoje</span>
                              <span className="font-bold">{account.sends_today}/{account.daily_limit}</span>
                            </div>
                            <Progress value={usagePercent} className="h-2" />
                          </div>

                          {/* Actions */}
                          <div className="flex gap-2 pt-2">
                            {account.platform === "whatsapp" ? (
                              <Button 
                                variant="outline" 
                                size="sm" 
                                className="flex-1 font-bold bg-whatsapp/10 border-whatsapp/30 hover:bg-whatsapp/20 text-whatsapp"
                                onClick={() => openWhatsAppWeb(account)}
                              >
                                <QrCode className="w-4 h-4 mr-1" /> Conectar WhatsApp
                              </Button>
                            ) : account.metadata?.browser_status === "running" ? (
                              <Button 
                                variant="outline" 
                                size="sm" 
                                className="flex-1 font-bold"
                                onClick={() => stopAutomation(account)}
                              >
                                <Square className="w-4 h-4 mr-1" /> Parar
                              </Button>
                            ) : (
                              <Button 
                                variant="outline" 
                                size="sm" 
                                className="flex-1 font-bold"
                                onClick={() => startAutomation(account)}
                              >
                                <Play className="w-4 h-4 mr-1" /> Iniciar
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

                  {/* Add Card */}
                  <button
                    onClick={() => setShowAddDialog(true)}
                    className="glass p-6 rounded-xl border-2 border-dashed border-muted hover:border-primary/50 transition-all duration-300 flex flex-col items-center justify-center min-h-[280px] group"
                  >
                    <div className="w-14 h-14 rounded-xl bg-muted group-hover:bg-primary/20 flex items-center justify-center transition-all mb-4">
                      <Plus className="w-7 h-7 text-muted-foreground group-hover:text-primary" />
                    </div>
                    <span className="font-bold text-muted-foreground group-hover:text-foreground">
                      Adicionar Conta
                    </span>
                  </button>
                </div>
              </ScrollArea>
            )}
          </TabsContent>

          <TabsContent value="automation">
            <Card className="glass">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 font-bold text-xl">
                  <Bot className="w-6 h-6 text-primary" />
                  Automação de Browser
                </CardTitle>
                <CardDescription className="text-base">
                  Sistema de automação utilizando navegador headless para login e envio de mensagens em todas as plataformas.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid md:grid-cols-3 gap-4">
                  <div className="glass p-4 rounded-xl">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 rounded-lg bg-green-500/20 flex items-center justify-center">
                        <Play className="w-5 h-5 text-green-500" />
                      </div>
                      <div>
                        <p className="font-bold">Sessões Ativas</p>
                        <p className="text-2xl font-display font-bold">
                          {accounts.filter(a => a.metadata?.browser_status === "running").length}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="glass p-4 rounded-xl">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center">
                        <Monitor className="w-5 h-5 text-blue-500" />
                      </div>
                      <div>
                        <p className="font-bold">Navegadores</p>
                        <p className="text-2xl font-display font-bold">Chromium</p>
                      </div>
                    </div>
                  </div>

                  <div className="glass p-4 rounded-xl">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 rounded-lg bg-purple-500/20 flex items-center justify-center">
                        <TrendingUp className="w-5 h-5 text-purple-500" />
                      </div>
                      <div>
                        <p className="font-bold">Mensagens/Hora</p>
                        <p className="text-2xl font-display font-bold">
                          {accounts.reduce((acc, a) => acc + a.sends_this_hour, 0)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-muted/50 p-4 rounded-xl">
                  <h4 className="font-bold mb-3 flex items-center gap-2">
                    <Clock className="w-4 h-4" /> Como funciona a automação
                  </h4>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    <li className="flex items-start gap-2">
                      <CheckCircle className="w-4 h-4 text-green-500 mt-0.5" />
                      <span>Navegador Chromium headless roda em ambiente seguro na nuvem</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle className="w-4 h-4 text-green-500 mt-0.5" />
                      <span>Login automático nas plataformas usando suas credenciais</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle className="w-4 h-4 text-green-500 mt-0.5" />
                      <span>Suporte a proxy para cada conta (maior segurança)</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle className="w-4 h-4 text-green-500 mt-0.5" />
                      <span>Envio de mensagens respeitando limites das plataformas</span>
                    </li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="proxies">
            <Card className="glass">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 font-bold text-xl">
                  <Network className="w-6 h-6 text-telegram" />
                  Configuração de Proxies
                </CardTitle>
                <CardDescription className="text-base">
                  Configure proxies para proteger suas contas e evitar bloqueios.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {accounts.filter(a => a.metadata?.proxy_host).length === 0 ? (
                    <div className="text-center py-8">
                      <Shield className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                      <p className="text-lg font-bold mb-2">Nenhum proxy configurado</p>
                      <p className="text-muted-foreground mb-4">
                        Adicione proxies às suas contas para maior segurança
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {accounts.filter(a => a.metadata?.proxy_host).map(account => (
                        <div key={account.id} className="glass p-4 rounded-xl flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className={`w-10 h-10 rounded-lg ${PLATFORMS.find(p => p.id === account.platform)?.bgClass} flex items-center justify-center`}>
                              {getPlatformIcon(account.platform)}
                            </div>
                            <div>
                              <p className="font-bold">{account.account_name}</p>
                              <p className="text-sm text-muted-foreground">
                                {account.metadata?.proxy_type?.toUpperCase()} - {account.metadata?.proxy_host}:{account.metadata?.proxy_port}
                              </p>
                            </div>
                          </div>
                          <Badge variant="outline" className="text-green-500 border-green-500 font-bold">
                            <Wifi className="w-3 h-3 mr-1" /> Conectado
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Add Account Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">Nova Conta Social</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="font-bold">Plataforma</Label>
              <Select value={newAccount.platform} onValueChange={(v) => setNewAccount({ ...newAccount, platform: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PLATFORMS.map(p => (
                    <SelectItem key={p.id} value={p.id}>
                      <div className="flex items-center gap-2">
                        {p.icon}
                        <span className="font-medium">{p.name}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="font-bold">Nome da Conta</Label>
              <Input
                value={newAccount.name}
                onChange={(e) => setNewAccount({ ...newAccount, name: e.target.value })}
                placeholder="Ex: Conta Principal"
              />
            </div>

            <div>
              <Label className="font-bold">Email/Usuário</Label>
              <Input
                type="email"
                value={newAccount.email}
                onChange={(e) => setNewAccount({ ...newAccount, email: e.target.value })}
                placeholder="email@exemplo.com"
              />
            </div>

            <div>
              <Label className="font-bold">Senha</Label>
              <div className="relative">
                <Input
                  type={showPasswords["new"] ? "text" : "password"}
                  value={newAccount.password}
                  onChange={(e) => setNewAccount({ ...newAccount, password: e.target.value })}
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPasswords({ ...showPasswords, new: !showPasswords["new"] })}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPasswords["new"] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="border-t pt-4">
              <p className="text-sm font-bold mb-3 flex items-center gap-2">
                <Shield className="w-4 h-4" /> Configuração de Proxy (Opcional)
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-sm">Tipo</Label>
                  <Select value={newAccount.proxy_type} onValueChange={(v) => setNewAccount({ ...newAccount, proxy_type: v })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PROXY_TYPES.map(t => (
                        <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-sm">Host</Label>
                  <Input
                    value={newAccount.proxy_host}
                    onChange={(e) => setNewAccount({ ...newAccount, proxy_host: e.target.value })}
                    placeholder="proxy.example.com"
                  />
                </div>
                <div>
                  <Label className="text-sm">Porta</Label>
                  <Input
                    value={newAccount.proxy_port}
                    onChange={(e) => setNewAccount({ ...newAccount, proxy_port: e.target.value })}
                    placeholder="8080"
                  />
                </div>
                <div>
                  <Label className="text-sm">Usuário</Label>
                  <Input
                    value={newAccount.proxy_username}
                    onChange={(e) => setNewAccount({ ...newAccount, proxy_username: e.target.value })}
                    placeholder="user"
                  />
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>Cancelar</Button>
            <Button onClick={handleAddAccount} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Adicionar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Automation Dialog */}
      <Dialog open={showAutomationDialog} onOpenChange={setShowAutomationDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Bot className="w-6 h-6 text-primary" />
              Iniciando Automação
            </DialogTitle>
          </DialogHeader>
          <div className="py-6 text-center">
            {automationLoading ? (
              <>
                <Loader2 className="w-16 h-16 mx-auto animate-spin text-primary mb-4" />
                <p className="text-lg font-bold">Conectando ao navegador...</p>
                <p className="text-muted-foreground">Aguarde enquanto iniciamos a sessão de automação</p>
              </>
            ) : (
              <>
                <CheckCircle className="w-16 h-16 mx-auto text-green-500 mb-4" />
                <p className="text-lg font-bold">Automação Ativa!</p>
                <p className="text-muted-foreground">A conta está pronta para enviar mensagens</p>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* WhatsApp Connection Dialog */}
      <Dialog open={showWhatsAppDialog} onOpenChange={(open) => {
        if (!open) {
          setLiveUrl(null);
          setConnectionStatus("waiting");
        }
        setShowWhatsAppDialog(open);
      }}>
        <DialogContent className={liveUrl ? "max-w-4xl h-[85vh]" : "max-w-md"}>
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Phone className="w-6 h-6 text-whatsapp" />
              Conectar WhatsApp
            </DialogTitle>
          </DialogHeader>
          
          <div className="flex-1 flex flex-col gap-4">
            {/* Loading State */}
            {hyperbrowserLoading && (
              <div className="flex-1 flex flex-col items-center justify-center py-12">
                <Loader2 className="w-16 h-16 animate-spin text-whatsapp mb-4" />
                <p className="text-lg font-bold">Iniciando navegador...</p>
                <p className="text-muted-foreground text-sm">Aguarde enquanto abrimos o WhatsApp Web</p>
              </div>
            )}

            {/* Hyperbrowser iframe - when we have a live URL */}
            {!hyperbrowserLoading && liveUrl && connectionStatus === "scanning" && (
              <>
                <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3 flex items-start gap-2">
                  <AlertTriangle className="w-5 h-5 text-yellow-500 shrink-0 mt-0.5" />
                  <div className="text-sm">
                    <p className="font-medium text-yellow-500">Escaneie o QR Code</p>
                    <p className="text-muted-foreground">
                      Abra o WhatsApp no seu celular → Configurações → Dispositivos conectados → Conectar dispositivo
                    </p>
                  </div>
                </div>
                
                {/* Primary: Open in new tab - most reliable method */}
                <div className="bg-primary/10 border border-primary/30 rounded-lg p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="text-center sm:text-left">
                    <p className="font-medium">WhatsApp Web está pronto!</p>
                    <p className="text-sm text-muted-foreground">
                      Clique no botão para abrir e escanear o QR Code
                    </p>
                  </div>
                  <Button 
                    size="lg" 
                    onClick={() => window.open(liveUrl, '_blank')}
                    className="bg-whatsapp hover:bg-whatsapp/90 min-w-[200px]"
                  >
                    <ExternalLink className="w-5 h-5 mr-2" />
                    Abrir WhatsApp Web
                  </Button>
                </div>
                
                {/* Secondary: iframe attempt (may be blocked by X-Frame-Options) */}
                <div className="flex-1 rounded-lg overflow-hidden border bg-card min-h-[350px] relative">
                  <iframe
                    src={liveUrl}
                    className="w-full h-full absolute inset-0"
                    style={{ minHeight: '350px' }}
                    title="WhatsApp Web"
                    allow="clipboard-read; clipboard-write"
                    sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"
                  />
                  <div className="absolute bottom-2 left-2 right-2 text-center">
                    <p className="text-xs text-muted-foreground bg-background/80 rounded px-2 py-1 inline-block">
                      Se não carregar, use o botão "Abrir WhatsApp Web" acima
                    </p>
                  </div>
                </div>
              </>
            )}

            {/* Manual mode fallback - when no live URL */}
            {!hyperbrowserLoading && !liveUrl && (
              <div className="py-6 space-y-6">
                <div className="flex flex-col items-center">
                  {connectionStatus === "waiting" && (
                    <>
                      <div className="w-20 h-20 rounded-full bg-whatsapp/20 flex items-center justify-center mb-4">
                        <ExternalLink className="w-10 h-10 text-whatsapp" />
                      </div>
                      <p className="text-lg font-bold">Modo Manual</p>
                      <p className="text-muted-foreground text-sm text-center mb-4">
                        Não foi possível abrir o navegador automático. Clique abaixo para abrir manualmente.
                      </p>
                      <Button
                        onClick={handleOpenWhatsAppManually}
                        className="bg-whatsapp hover:bg-whatsapp/90"
                      >
                        <ExternalLink className="w-5 h-5 mr-2" />
                        Abrir WhatsApp Web
                      </Button>
                    </>
                  )}
                  
                  {connectionStatus === "scanning" && (
                    <>
                      <div className="w-20 h-20 rounded-full bg-whatsapp/20 flex items-center justify-center mb-4 animate-pulse relative">
                        <QrCode className="w-10 h-10 text-whatsapp" />
                        <div className="absolute -top-1 -right-1 w-7 h-7 rounded-full bg-whatsapp text-white text-xs font-bold flex items-center justify-center">
                          {qrCountdown}
                        </div>
                      </div>
                      <p className="text-lg font-bold">Escaneie o QR Code</p>
                      <p className="text-muted-foreground text-sm text-center">
                        Abra o WhatsApp no seu celular e escaneie o código QR na outra aba
                      </p>
                      
                      {isPolling && (
                        <div className="flex items-center gap-2 mt-3 text-xs text-muted-foreground">
                          <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-whatsapp opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-whatsapp"></span>
                          </span>
                          Verificando conexão automaticamente...
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Instructions */}
                {connectionStatus === "scanning" && (
                  <div className="bg-muted/50 p-4 rounded-xl space-y-2">
                    <h4 className="font-bold text-sm">Como escanear:</h4>
                    <ol className="text-sm text-muted-foreground space-y-1">
                      <li className="flex items-start gap-2">
                        <span className="font-bold text-whatsapp">1.</span>
                        Abra o WhatsApp no seu celular
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="font-bold text-whatsapp">2.</span>
                        Vá em Menu → Aparelhos conectados
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="font-bold text-whatsapp">3.</span>
                        Toque em "Conectar aparelho"
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="font-bold text-whatsapp">4.</span>
                        Escaneie o QR Code na aba aberta
                      </li>
                    </ol>
                  </div>
                )}
              </div>
            )}

            {/* Connected state */}
            {connectionStatus === "connected" && (
              <div className="flex-1 flex flex-col items-center justify-center py-12">
                <div className="w-20 h-20 rounded-full bg-whatsapp/20 flex items-center justify-center mb-4">
                  <CheckCircle className="w-10 h-10 text-whatsapp" />
                </div>
                <p className="text-lg font-bold text-whatsapp">Conectado!</p>
                <p className="text-muted-foreground text-sm text-center">
                  WhatsApp vinculado com sucesso
                </p>
              </div>
            )}
          </div>

          <DialogFooter className="flex gap-2">
            {connectionStatus === "scanning" && (
              <>
                {liveUrl && (
                  <Button variant="outline" onClick={() => window.open(liveUrl, '_blank')}>
                    <ExternalLink className="w-4 h-4 mr-2" />
                    Abrir em Nova Aba
                  </Button>
                )}
                {!liveUrl && (
                  <Button variant="outline" onClick={handleOpenWhatsAppManually}>
                    <ExternalLink className="w-4 h-4 mr-2" />
                    Reabrir WhatsApp Web
                  </Button>
                )}
                <Button 
                  className="bg-whatsapp hover:bg-whatsapp/90"
                  onClick={confirmWhatsAppConnection}
                >
                  <CheckCircle className="w-4 h-4 mr-2" /> Estou Conectado
                </Button>
              </>
            )}
            {connectionStatus === "connected" && (
              <Button 
                className="w-full bg-whatsapp hover:bg-whatsapp/90"
                onClick={() => setShowWhatsAppDialog(false)}
              >
                Fechar
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
