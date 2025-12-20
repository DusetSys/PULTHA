import { useState, useEffect } from "react";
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
  Zap,
  Database,
  Rocket,
  Users,
  Menu,
  X,
  Settings,
  ChevronDown,
  Shield,
  LogOut,
  Wrench,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import BadaroChatInline from "@/components/BadaroChatInline";
import WhatsAppStatusPanel from "@/components/WhatsAppStatusPanel";
import NotificationsPopover from "@/components/NotificationsPopover";
import { OnboardingModal, useOnboarding } from "@/components/OnboardingModal";
import { SetupWizard } from "@/components/SetupWizard";
import { useAuth } from "@/contexts/AuthContext";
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
  { id: "whatsapp", name: "WhatsApp", icon: <MessageCircle className="w-6 h-6" />, color: "whatsapp", bgClass: "bg-whatsapp", route: "/whatsapp" },
  { id: "telegram", name: "Telegram", icon: <Send className="w-6 h-6" />, color: "telegram", bgClass: "bg-telegram", route: "/social-networks" },
  { id: "instagram", name: "Instagram", icon: <Instagram className="w-6 h-6" />, color: "instagram-pink", bgClass: "bg-gradient-to-r from-instagram-pink to-instagram-orange", route: "/social-networks" },
  { id: "facebook", name: "Facebook", icon: <Facebook className="w-6 h-6" />, color: "facebook", bgClass: "bg-facebook", route: "/social-networks" },
  { id: "twitter", name: "X (Twitter)", icon: <Twitter className="w-6 h-6" />, color: "foreground", bgClass: "bg-foreground/10", route: "/social-networks" },
  { id: "youtube", name: "YouTube", icon: <Youtube className="w-6 h-6" />, color: "youtube", bgClass: "bg-youtube", route: "/social-networks" },
  { id: "tiktok", name: "TikTok", icon: <Music2 className="w-6 h-6" />, color: "tiktok", bgClass: "bg-tiktok", route: "/social-networks" },
];

const features = [
  { 
    id: "social", 
    name: "Redes Sociais", 
    icon: <Users className="w-5 h-5" />, 
    description: "Gerenciar contas e contatos", 
    route: "/social-networks",
    color: "from-pink-500 to-rose-500"
  },
  { 
    id: "scraping", 
    name: "Raspagens", 
    icon: <Database className="w-5 h-5" />, 
    description: "Coletar dados e contatos", 
    route: "/scraping-tools",
    color: "from-blue-500 to-cyan-500"
  },
  { 
    id: "marketing", 
    name: "Marketing", 
    icon: <Rocket className="w-5 h-5" />, 
    description: "Campanhas e disparos", 
    route: "/marketing-tools",
    color: "from-purple-500 to-indigo-500"
  },
  { 
    id: "services", 
    name: "Serviços", 
    icon: <Wrench className="w-5 h-5" />, 
    description: "Ferramentas e utilitários", 
    route: "/services",
    color: "from-orange-500 to-amber-500"
  },
];

export default function Dashboard() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const { isAdmin, signOut } = useAuth();
  const [activePlatform, setActivePlatform] = useState<string | null>(null);
  const [activeFeature, setActiveFeature] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [stats, setStats] = useState<DashboardStats>({ contacts: 0, campaigns: 0, messages: 0, leads: 0 });
  const { showOnboarding, completeOnboarding } = useOnboarding();

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const [contactsRes, campaignsRes, leadsRes] = await Promise.all([
        supabase.from("contacts").select("id", { count: "exact", head: true }),
        supabase.from("campaigns").select("id, sent_count", { count: "exact" }),
        supabase.from("leads").select("id", { count: "exact", head: true }),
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

  const handleLogout = async () => {
    await signOut();
    toast({
      title: "Sessão encerrada",
      description: "Você saiu do sistema com sucesso.",
    });
    navigate("/auth");
  };

  return (
    <>
      {showOnboarding && <OnboardingModal onComplete={completeOnboarding} />}
      <SetupWizard />
      <div className="min-h-screen bg-background safe-area-top safe-area-bottom">
        {/* Background effects */}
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

            {/* System info */}
            <div className="mb-8 p-4 rounded-lg bg-muted/50">
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs text-muted-foreground">SISTEMA</p>
                <NotificationsPopover />
              </div>
              <p className="text-lg font-display font-bold text-primary tracking-widest">INTERNO</p>
              
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className={`inline-flex items-center gap-1 mt-2 px-3 py-1.5 text-xs font-black rounded-lg text-white hover:opacity-90 transition-opacity cursor-pointer ${
                    isAdmin 
                      ? 'bg-gradient-to-r from-admin-primary to-admin-accent shadow-admin' 
                      : 'bg-gradient-to-r from-primary to-secondary'
                  }`}>
                    {isAdmin ? <Shield className="w-3 h-3" /> : <Settings className="w-3 h-3" />}
                    {isAdmin ? 'ADMIN' : 'MENU'}
                    <ChevronDown className="w-3 h-3" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-56">
                  {isAdmin && (
                    <>
                      <DropdownMenuItem onClick={() => navigate("/admin")} className="gap-2">
                        <Shield className="w-4 h-4" />
                        Painel Admin
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                    </>
                  )}
                  <DropdownMenuItem onClick={() => navigate("/settings")} className="gap-2">
                    <Settings className="w-4 h-4" />
                    Configurações
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout} className="gap-2 text-destructive focus:text-destructive">
                    <LogOut className="w-4 h-4" />
                    Sair
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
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

            {/* Features grid - 4 módulos principais */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6 sm:mb-8">
              {features.map((feature) => (
                <button
                  key={feature.id}
                  onClick={() => handleFeatureClick(feature)}
                  className={`glass p-4 sm:p-6 rounded-xl text-left transition-all duration-300 hover:scale-[1.02] hover:shadow-neon active:scale-[0.98] ${
                    activeFeature === feature.id ? 'border-primary shadow-neon' : 'border-border'
                  }`}
                >
                  <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-lg bg-gradient-to-r ${feature.color} flex items-center justify-center mb-3 sm:mb-4 text-white`}>
                    {feature.icon}
                  </div>
                  <h3 className="font-display font-bold text-base sm:text-lg text-foreground mb-1">
                    {feature.name}
                  </h3>
                  <p className="text-xs text-muted-foreground">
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

            {/* WhatsApp Status Panel */}
            <div className="mb-6 sm:mb-8">
              <WhatsAppStatusPanel />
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
