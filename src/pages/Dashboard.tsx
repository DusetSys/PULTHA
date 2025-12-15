import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { 
  MessageCircle, 
  Send, 
  Instagram, 
  Facebook, 
  Twitter, 
  Youtube, 
  Music2,
  LogOut,
  Zap,
  Database,
  Rocket,
  Users,
  BarChart3,
  Menu,
  X,
  FileSpreadsheet,
  Settings,
  Package,
  CreditCard,
  Wallet,
  ChevronDown,
  Shield,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import BadaroChatInline from "@/components/BadaroChatInline";
import NotificationsPopover from "@/components/NotificationsPopover";
import { OnboardingModal, useOnboarding } from "@/components/OnboardingModal";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface SocialPlatform {
  id: string;
  name: string;
  icon: React.ReactNode;
  color: string;
  bgClass: string;
  route?: string;
}

interface DashboardStats {
  contacts: number;
  campaigns: number;
  messages: number;
  leads: number;
}

const platforms: SocialPlatform[] = [
  { id: "whatsapp", name: "WhatsApp", icon: <MessageCircle className="w-6 h-6" />, color: "whatsapp", bgClass: "bg-whatsapp", route: "/accounts" },
  { id: "telegram", name: "Telegram", icon: <Send className="w-6 h-6" />, color: "telegram", bgClass: "bg-telegram", route: "/platform/telegram" },
  { id: "instagram", name: "Instagram", icon: <Instagram className="w-6 h-6" />, color: "instagram-pink", bgClass: "bg-gradient-to-r from-instagram-pink to-instagram-orange", route: "/platform/instagram" },
  { id: "facebook", name: "Facebook", icon: <Facebook className="w-6 h-6" />, color: "facebook", bgClass: "bg-facebook", route: "/platform/facebook" },
  { id: "twitter", name: "X (Twitter)", icon: <Twitter className="w-6 h-6" />, color: "foreground", bgClass: "bg-foreground/10", route: "/platform/twitter" },
  { id: "youtube", name: "YouTube", icon: <Youtube className="w-6 h-6" />, color: "youtube", bgClass: "bg-youtube", route: "/platform/youtube" },
  { id: "tiktok", name: "TikTok", icon: <Music2 className="w-6 h-6" />, color: "tiktok", bgClass: "bg-tiktok", route: "/platform/tiktok" },
];

const features = [
  { id: "scraping", name: "Raspagem", icon: <Database className="w-5 h-5" />, description: "Coletar dados de redes sociais", route: "/scraping-central" },
  { id: "formatting", name: "Formatação", icon: <FileSpreadsheet className="w-5 h-5" />, description: "Formatar e organizar dados", route: "/contacts" },
  { id: "automation", name: "Automação", icon: <Rocket className="w-5 h-5" />, description: "Disparos em massa automatizados", route: "/campaigns" },
  { id: "analytics", name: "Analytics", icon: <BarChart3 className="w-5 h-5" />, description: "Análise de resultados", route: "/analytics" },
  { id: "contacts", name: "Contatos", icon: <Users className="w-5 h-5" />, description: "Gerenciar lista de contatos", route: "/contacts" },
];

export default function Dashboard() {
  const { user, userCode, isAdmin, isProtectedUser, isApproved, isFuncional, signOut } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [activePlatform, setActivePlatform] = useState<string | null>(null);
  const [activeFeature, setActiveFeature] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [stats, setStats] = useState<DashboardStats>({ contacts: 0, campaigns: 0, messages: 0, leads: 0 });
  const [approvalDate, setApprovalDate] = useState<string | null>(null);
  const { showOnboarding, completeOnboarding } = useOnboarding();

  useEffect(() => {
    if (user) {
      fetchStats();
      fetchApprovalDate();
    }
  }, [user]);

  const fetchStats = async () => {
    try {
      const [contactsRes, campaignsRes, leadsRes] = await Promise.all([
        supabase.from("contacts").select("id", { count: "exact", head: true }).eq("user_id", user?.id),
        supabase.from("campaigns").select("id, sent_count", { count: "exact" }).eq("user_id", user?.id),
        supabase.from("leads").select("id", { count: "exact", head: true }).eq("user_id", user?.id),
      ]);

      const totalMessages = campaignsRes.data?.reduce((acc, c) => acc + (c.sent_count || 0), 0) || 0;

      setStats({
        contacts: contactsRes.count || 0,
        campaigns: campaignsRes.count || 0,
        messages: totalMessages,
        leads: leadsRes.count || 0,
      });
    } catch (error) {
      console.error("Error fetching stats:", error);
    }
  };

  const fetchApprovalDate = async () => {
    try {
      const { data } = await supabase
        .from("pending_user_approvals")
        .select("reviewed_at")
        .eq("user_id", user?.id)
        .eq("status", "approved")
        .single();
      
      if (data?.reviewed_at) {
        setApprovalDate(data.reviewed_at);
      }
    } catch (error) {
      // User might not have approval record (e.g., admin)
    }
  };

  const handleLogout = async () => {
    await signOut();
    navigate("/auth");
    toast({
      title: "Logout realizado",
      description: "Até logo!",
    });
  };

  const handlePlatformClick = (platform: SocialPlatform) => {
    setActivePlatform(platform.id);
    if (platform.route) {
      navigate(platform.route);
    } else {
      toast({
        title: `${platform.name} selecionado`,
        description: "Funcionalidade em desenvolvimento",
      });
    }
  };

  const handleFeatureClick = (feature: typeof features[0]) => {
    setActiveFeature(feature.id);
    if (feature.route) {
      navigate(feature.route);
    }
  };

  return (
    <>
      {/* Onboarding Modal for first-time PWA users */}
      {showOnboarding && <OnboardingModal onComplete={completeOnboarding} />}
      
      <div className="min-h-screen bg-background safe-area-top safe-area-bottom">
      {/* Background effects - Warm Sand/Beige/Rose */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-0 w-full h-full bg-gradient-warm" />
        <div className="absolute top-1/4 right-1/4 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 left-1/4 w-96 h-96 bg-accent/10 rounded-full blur-3xl" />
      </div>

      {/* Mobile menu button */}
      <button
        onClick={() => setIsSidebarOpen(!isSidebarOpen)}
        className="lg:hidden fixed top-4 left-4 z-50 p-3 rounded-lg bg-card/90 backdrop-blur-sm border border-border shadow-lg active:scale-95 transition-transform"
        aria-label={isSidebarOpen ? "Fechar menu" : "Abrir menu"}
      >
        {isSidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
      </button>

      {/* Sidebar */}
      <aside className={`fixed top-0 left-0 h-full w-72 glass-warm border-r border-border z-40 transform transition-transform duration-300 lg:translate-x-0 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-6">
          {/* Logo */}
          <div className="flex items-center gap-3 mb-8">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-r from-primary via-secondary to-primary flex items-center justify-center shadow-neon">
              <Zap className="w-7 h-7 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-xl font-display font-black text-primary">DUSETSYS</h1>
              <p className="text-xs text-secondary font-bold">TECNOLOGIA</p>
            </div>
          </div>

          {/* User info with Admin dropdown */}
          <div className="mb-8 p-4 rounded-lg bg-muted/50">
            <div className="flex items-center justify-between mb-1">
              <p className="text-xs text-muted-foreground">SEU ID</p>
              <NotificationsPopover />
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <p className="text-lg font-display font-bold text-primary tracking-widest">{userCode}</p>
                {isApproved || isAdmin || isFuncional ? (
                  <Badge variant="outline" className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 text-[10px] px-1.5 py-0.5">
                    <CheckCircle2 className="w-3 h-3 mr-1" />
                    Aprovado
                  </Badge>
                ) : (
                  <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20 text-[10px] px-1.5 py-0.5">
                    <Clock className="w-3 h-3 mr-1" />
                    Pendente
                  </Badge>
                )}
              </div>
              {approvalDate && (isApproved || isAdmin || isFuncional) && (
                <p className="text-[10px] text-muted-foreground">
                  Aprovado em {new Date(approvalDate).toLocaleDateString('pt-BR')}
                </p>
              )}
            </div>
            
            {/* Protected user indicator */}
            {isProtectedUser && (
              <div className="mt-2 flex items-center gap-2 px-2 py-1.5 rounded-md bg-purple-500/10 border border-purple-500/20">
                <Shield className="w-3.5 h-3.5 text-purple-400" />
                <span className="text-xs text-purple-400 font-medium">
                  Dados protegidos
                </span>
              </div>
            )}
            
            {isAdmin && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="inline-flex items-center gap-1 mt-2 px-3 py-1.5 text-xs font-black bg-gradient-to-r from-admin-primary to-admin-accent rounded-lg text-white hover:opacity-90 transition-opacity cursor-pointer shadow-admin">
                    <Shield className="w-3 h-3" />
                    ADMIN
                    <ChevronDown className="w-3 h-3" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-56 admin-border">
                  <DropdownMenuItem onClick={() => navigate("/admin")} className="gap-2">
                    <Users className="w-4 h-4" />
                    Painel Admin
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => navigate("/admin/plans")} className="gap-2">
                    <Package className="w-4 h-4" />
                    Gerenciar Planos
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate("/admin/finance")} className="gap-2">
                    <CreditCard className="w-4 h-4" />
                    Financeiro
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate("/admin/pricing")} className="gap-2">
                    <Wallet className="w-4 h-4" />
                    Preços
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate("/admin/payments")} className="gap-2">
                    <CreditCard className="w-4 h-4" />
                    Métodos de Pagamento
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => navigate("/settings")} className="gap-2">
                    <Settings className="w-4 h-4" />
                    Configurações
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>

          {/* Social platforms */}
          <div className="mb-6">
            <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              Plataformas
            </h2>
            <div className="space-y-2">
              {platforms.map((platform) => (
                <button
                  key={platform.id}
                  onClick={() => handlePlatformClick(platform)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-300 hover:scale-[1.02] ${
                    activePlatform === platform.id
                      ? `${platform.bgClass} text-foreground shadow-lg`
                      : 'hover:bg-muted text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {platform.icon}
                  <span className="font-medium">{platform.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Logout */}
          <Button
            variant="ghost"
            onClick={handleLogout}
            className="w-full justify-start text-muted-foreground hover:text-destructive"
          >
            <LogOut className="w-5 h-5 mr-2" />
            Sair
          </Button>
        </div>
      </aside>

      {/* Main content */}
      <main className="lg:ml-72 p-4 sm:p-6 pt-20 lg:pt-6 relative z-10 min-h-screen">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="mb-6 sm:mb-8">
            <h1 className="text-2xl sm:text-4xl md:text-5xl font-display font-black text-primary mb-2 leading-tight">
              Bem-vindo ao <span className="text-gradient-social">DUSETSYS</span>
            </h1>
            <p className="text-base sm:text-lg text-secondary font-bold">
              Sistema completo de marketing para redes sociais
            </p>
          </div>

          {/* Features grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 mb-6 sm:mb-8">
            {features.map((feature) => (
              <button
                key={feature.id}
                onClick={() => handleFeatureClick(feature)}
                className={`glass p-4 sm:p-6 rounded-xl text-left transition-all duration-300 hover:scale-[1.02] hover:shadow-neon active:scale-[0.98] ${
                  activeFeature === feature.id ? 'border-primary shadow-neon' : 'border-border'
                }`}
              >
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg bg-gradient-to-r from-primary/20 to-secondary/20 flex items-center justify-center mb-3 sm:mb-4">
                  {feature.icon}
                </div>
                <h3 className="font-display font-bold text-lg sm:text-xl text-foreground mb-1">
                  {feature.name}
                </h3>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  {feature.description}
                </p>
              </button>
            ))}
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6 sm:mb-8">
            <div className="glass p-4 sm:p-5 rounded-xl text-center cursor-pointer hover:shadow-neon transition-all active:scale-[0.98]" onClick={() => navigate("/contacts")}>
              <p className="text-2xl sm:text-4xl font-display font-bold text-whatsapp">{stats.contacts.toLocaleString()}</p>
              <p className="text-xs sm:text-sm text-muted-foreground uppercase font-bold">Contatos</p>
            </div>
            <div className="glass p-4 sm:p-5 rounded-xl text-center cursor-pointer hover:shadow-neon transition-all active:scale-[0.98]" onClick={() => navigate("/campaigns")}>
              <p className="text-2xl sm:text-4xl font-display font-bold text-telegram">{stats.campaigns}</p>
              <p className="text-xs sm:text-sm text-muted-foreground uppercase font-bold">Campanhas</p>
            </div>
            <div className="glass p-4 sm:p-5 rounded-xl text-center cursor-pointer hover:shadow-neon transition-all active:scale-[0.98]" onClick={() => navigate("/analytics")}>
              <p className="text-2xl sm:text-4xl font-display font-bold text-facebook">{stats.messages}</p>
              <p className="text-xs sm:text-sm text-muted-foreground uppercase font-bold">Mensagens</p>
            </div>
            <div className="glass p-4 sm:p-5 rounded-xl text-center cursor-pointer hover:shadow-neon transition-all active:scale-[0.98]" onClick={() => navigate("/leads")}>
              <p className="text-2xl sm:text-4xl font-display font-bold text-instagram-pink">{stats.leads}</p>
              <p className="text-xs sm:text-sm text-muted-foreground uppercase font-bold">Leads</p>
            </div>
          </div>

          {/* BADARO AI Chat Inline */}
          <BadaroChatInline />
        </div>
      </main>

      {/* Overlay for mobile sidebar */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-background/80 backdrop-blur-sm z-30 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
    </div>
    </>
  );
}