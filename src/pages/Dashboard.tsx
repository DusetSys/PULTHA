import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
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
  Bot,
  Database,
  Rocket,
  Settings,
  Users,
  BarChart3,
  Menu,
  X,
  FileSpreadsheet
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import BadaroChat from "@/components/BadaroChat";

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
  { id: "whatsapp", name: "WhatsApp", icon: <MessageCircle className="w-6 h-6" />, color: "whatsapp", bgClass: "bg-whatsapp", route: "/whatsapp-settings" },
  { id: "telegram", name: "Telegram", icon: <Send className="w-6 h-6" />, color: "telegram", bgClass: "bg-telegram", route: "/telegram-accounts" },
  { id: "instagram", name: "Instagram", icon: <Instagram className="w-6 h-6" />, color: "instagram-pink", bgClass: "bg-gradient-to-r from-instagram-pink to-instagram-orange", route: "/instagram-accounts" },
  { id: "facebook", name: "Facebook", icon: <Facebook className="w-6 h-6" />, color: "facebook", bgClass: "bg-facebook", route: "/facebook-accounts" },
  { id: "twitter", name: "X (Twitter)", icon: <Twitter className="w-6 h-6" />, color: "foreground", bgClass: "bg-foreground/10", route: "/twitter-accounts" },
  { id: "youtube", name: "YouTube", icon: <Youtube className="w-6 h-6" />, color: "youtube", bgClass: "bg-youtube", route: "/youtube-accounts" },
  { id: "tiktok", name: "TikTok", icon: <Music2 className="w-6 h-6" />, color: "tiktok", bgClass: "bg-tiktok", route: "/tiktok-accounts" },
];

const features = [
  { id: "scraping", name: "Raspagem", icon: <Database className="w-5 h-5" />, description: "Coletar dados de redes sociais", route: "/scraping" },
  { id: "formatting", name: "Formatação", icon: <FileSpreadsheet className="w-5 h-5" />, description: "Formatar e organizar dados", route: "/contacts-cleaner" },
  { id: "automation", name: "Automação", icon: <Rocket className="w-5 h-5" />, description: "Disparos em massa automatizados", route: "/campaigns" },
  { id: "analytics", name: "Analytics", icon: <BarChart3 className="w-5 h-5" />, description: "Análise de resultados", route: "/analytics" },
  { id: "contacts", name: "Contatos", icon: <Users className="w-5 h-5" />, description: "Gerenciar lista de contatos", route: "/contacts" },
];

export default function Dashboard() {
  const { user, userCode, isAdmin, signOut } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [activePlatform, setActivePlatform] = useState<string | null>(null);
  const [activeFeature, setActiveFeature] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [stats, setStats] = useState<DashboardStats>({ contacts: 0, campaigns: 0, messages: 0, leads: 0 });

  useEffect(() => {
    if (user) {
      fetchStats();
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

  const handleQuickAction = (platformId: string) => {
    const platform = platforms.find(p => p.id === platformId);
    if (platform?.route) {
      navigate(platform.route);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Background effects */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-whatsapp/5 via-transparent to-facebook/5" />
        <div className="absolute top-1/4 right-1/4 w-96 h-96 bg-telegram/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 left-1/4 w-96 h-96 bg-instagram-pink/5 rounded-full blur-3xl" />
      </div>

      {/* Mobile menu button */}
      <button
        onClick={() => setIsSidebarOpen(!isSidebarOpen)}
        className="lg:hidden fixed top-4 left-4 z-50 p-2 rounded-lg bg-card/80 backdrop-blur-sm border border-border"
      >
        {isSidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
      </button>

      {/* Sidebar */}
      <aside className={`fixed top-0 left-0 h-full w-72 glass border-r border-border z-40 transform transition-transform duration-300 lg:translate-x-0 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-6">
          {/* Logo */}
          <div className="flex items-center gap-3 mb-8">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-r from-whatsapp via-telegram to-facebook flex items-center justify-center">
              <Zap className="w-7 h-7 text-foreground" />
            </div>
            <div>
              <h1 className="text-xl font-display font-bold text-gradient-social">DUSETSYS</h1>
              <p className="text-xs text-muted-foreground font-semibold">TECNOLOGIA</p>
            </div>
          </div>

          {/* User info */}
          <div className="mb-8 p-4 rounded-lg bg-muted/50">
            <p className="text-xs text-muted-foreground mb-1">SEU ID</p>
            <p className="text-lg font-display font-bold text-primary tracking-widest">{userCode}</p>
            {isAdmin && (
              <span className="inline-block mt-2 px-2 py-1 text-xs font-bold bg-gradient-to-r from-whatsapp to-telegram rounded text-foreground">
                ADMIN
              </span>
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

          {/* BADARO AI */}
          <button
            onClick={() => {
              const chatButton = document.querySelector('[data-badaro-chat]') as HTMLButtonElement;
              if (chatButton) chatButton.click();
            }}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-lg bg-gradient-to-r from-primary/20 to-secondary/20 border border-primary/30 text-foreground hover:shadow-neon transition-all duration-300 mb-6"
          >
            <Bot className="w-6 h-6 text-primary" />
            <div className="text-left">
              <span className="font-display font-bold block">BADARO IA</span>
              <span className="text-xs text-muted-foreground">Assistente Inteligente</span>
            </div>
          </button>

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
      <main className="lg:ml-72 p-6 pt-20 lg:pt-6 relative z-10">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-4xl font-display font-bold text-foreground mb-2">
              Bem-vindo ao <span className="text-gradient-social">DUSETSYS</span>
            </h1>
            <p className="text-lg text-muted-foreground font-medium">
              Sistema completo de marketing para redes sociais
            </p>
          </div>

          {/* Features grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
            {features.map((feature) => (
              <button
                key={feature.id}
                onClick={() => handleFeatureClick(feature)}
                className={`glass p-6 rounded-xl text-left transition-all duration-300 hover:scale-[1.02] hover:shadow-neon ${
                  activeFeature === feature.id ? 'border-primary shadow-neon' : 'border-border'
                }`}
              >
                <div className="w-12 h-12 rounded-lg bg-gradient-to-r from-primary/20 to-secondary/20 flex items-center justify-center mb-4">
                  {feature.icon}
                </div>
                <h3 className="font-display font-bold text-xl text-foreground mb-1">
                  {feature.name}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {feature.description}
                </p>
              </button>
            ))}
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <div className="glass p-5 rounded-xl text-center cursor-pointer hover:shadow-neon transition-all" onClick={() => navigate("/contacts")}>
              <p className="text-4xl font-display font-bold text-whatsapp">{stats.contacts}</p>
              <p className="text-sm text-muted-foreground uppercase font-bold">Contatos</p>
            </div>
            <div className="glass p-5 rounded-xl text-center cursor-pointer hover:shadow-neon transition-all" onClick={() => navigate("/campaigns")}>
              <p className="text-4xl font-display font-bold text-telegram">{stats.campaigns}</p>
              <p className="text-sm text-muted-foreground uppercase font-bold">Campanhas</p>
            </div>
            <div className="glass p-5 rounded-xl text-center cursor-pointer hover:shadow-neon transition-all" onClick={() => navigate("/analytics")}>
              <p className="text-4xl font-display font-bold text-facebook">{stats.messages}</p>
              <p className="text-sm text-muted-foreground uppercase font-bold">Mensagens</p>
            </div>
            <div className="glass p-5 rounded-xl text-center cursor-pointer hover:shadow-neon transition-all" onClick={() => navigate("/leads")}>
              <p className="text-4xl font-display font-bold text-instagram-pink">{stats.leads}</p>
              <p className="text-sm text-muted-foreground uppercase font-bold">Leads</p>
            </div>
          </div>

          {/* Quick actions */}
          <div className="glass p-6 rounded-xl">
            <h2 className="font-display font-bold text-xl text-foreground mb-4">
              Ações Rápidas
            </h2>
            <div className="flex flex-wrap gap-3">
              <Button variant="whatsapp" onClick={() => handleQuickAction("whatsapp")}>
                <MessageCircle className="w-5 h-5 mr-2" />
                WhatsApp
              </Button>
              <Button variant="telegram" onClick={() => handleQuickAction("telegram")}>
                <Send className="w-5 h-5 mr-2" />
                Telegram
              </Button>
              <Button variant="instagram" onClick={() => handleQuickAction("instagram")}>
                <Instagram className="w-5 h-5 mr-2" />
                Instagram
              </Button>
              <Button variant="facebook" onClick={() => handleQuickAction("facebook")}>
                <Facebook className="w-5 h-5 mr-2" />
                Facebook
              </Button>
            </div>
          </div>
        </div>
      </main>

      {/* Overlay for mobile sidebar */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-background/80 backdrop-blur-sm z-30 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* BADARO AI Chat */}
      <BadaroChat />
    </div>
  );
}
