import { useState, ReactNode } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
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
  Settings,
  Users,
  BarChart3,
  Menu,
  X,
  Home,
  ScanSearch,
  UserPlus,
  CreditCard,
  Package,
  Globe,
  Wallet,
  CheckCircle,
  Smartphone,
  Shield,
  Activity,
  ChevronDown,
  UserCheck,
  Link2,
  Phone,
  Ghost,
  Image,
  MessageSquare,
  Tv,
  Music,
  Disc,
} from "lucide-react";
import BadaroChat from "@/components/BadaroChat";
import NotificationsPopover from "@/components/NotificationsPopover";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface DashboardLayoutProps {
  children: ReactNode;
  title: string;
  description?: string;
}

const platforms = [
  { id: "whatsapp", name: "WhatsApp", icon: Phone, color: "whatsapp", bgClass: "bg-whatsapp" },
  { id: "telegram", name: "Telegram", icon: Send, color: "telegram", bgClass: "bg-telegram" },
  { id: "instagram", name: "Instagram", icon: Instagram, color: "instagram-pink", bgClass: "bg-gradient-to-r from-instagram-pink to-instagram-orange" },
  { id: "facebook", name: "Facebook", icon: Facebook, color: "facebook", bgClass: "bg-facebook" },
  { id: "messenger", name: "Messenger", icon: MessageCircle, color: "facebook", bgClass: "bg-blue-500" },
  { id: "twitter", name: "X (Twitter)", icon: Twitter, color: "foreground", bgClass: "bg-foreground/10" },
  { id: "threads", name: "Threads", icon: MessageSquare, color: "foreground", bgClass: "bg-foreground/10" },
  { id: "youtube", name: "YouTube", icon: Youtube, color: "youtube", bgClass: "bg-youtube" },
  { id: "tiktok", name: "TikTok", icon: Music2, color: "tiktok", bgClass: "bg-tiktok" },
  { id: "discord", name: "Discord", icon: Disc, color: "discord", bgClass: "bg-discord" },
  { id: "viber", name: "Viber", icon: Phone, color: "viber", bgClass: "bg-viber" },
  { id: "capcut", name: "CapCut", icon: Music2, color: "tiktok", bgClass: "bg-tiktok" },
  { id: "pinterest", name: "Pinterest", icon: Image, color: "destructive", bgClass: "bg-red-600" },
  { id: "snapchat", name: "Snapchat", icon: Ghost, color: "warning", bgClass: "bg-yellow-400" },
  { id: "wechat", name: "WeChat", icon: MessageCircle, color: "whatsapp", bgClass: "bg-green-500" },
  { id: "reddit", name: "Reddit", icon: MessageSquare, color: "orange", bgClass: "bg-orange-500" },
  { id: "twitch", name: "Twitch", icon: Tv, color: "purple", bgClass: "bg-purple-500" },
  { id: "spotify", name: "Spotify", icon: Music, color: "whatsapp", bgClass: "bg-green-500" },
];

// User nav items - operational tools only
const navItems = [
  { id: "dashboard", name: "Dashboard", icon: Home, path: "/dashboard" },
  { id: "monitor", name: "Monitor", icon: Activity, path: "/monitor", highlight: true },
  { id: "accounts", name: "Contas Unificadas", icon: Smartphone, path: "/accounts", highlight: true },
  { id: "accounts-config", name: "Configurar Login", icon: Settings, path: "/accounts-config", highlight: true },
  { id: "cloud-scraping", name: "Google & Microsoft", icon: Globe, path: "/cloud-scraping", highlight: true },
  { id: "proxies", name: "Proxies", icon: Shield, path: "/proxies" },
  { id: "contacts", name: "Contatos", icon: Users, path: "/contacts" },
  { id: "validation", name: "Validação", icon: CheckCircle, path: "/validation" },
  { id: "leads", name: "Leads & Opt-in", icon: UserPlus, path: "/leads" },
  { id: "lists", name: "Listas", icon: Database, path: "/lists" },
  { id: "campaigns", name: "Campanhas", icon: Rocket, path: "/campaigns" },
  { id: "scraping-central", name: "Central Scraping", icon: ScanSearch, path: "/scraping-central", highlight: true },
  { id: "keyword-monitor", name: "Monitoramento", icon: Globe, path: "/keyword-monitor" },
  { id: "analytics", name: "Analytics", icon: BarChart3, path: "/analytics" },
  { id: "my-referrals", name: "Meus Convites", icon: Link2, path: "/my-referrals" },
  { id: "credits", name: "Créditos", icon: Wallet, path: "/credits" },
  { id: "plans", name: "Planos", icon: CreditCard, path: "/plans" },
];

export default function DashboardLayout({ children, title, description }: DashboardLayoutProps) {
  const { userCode, isAdmin, signOut } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  useKeyboardShortcuts();

  const handleLogout = async () => {
    await signOut();
    navigate("/auth");
    toast({ title: "Logout realizado", description: "Até logo!" });
  };

  const handleNavClick = (path: string) => {
    navigate(path);
    setIsSidebarOpen(false);
  };

  const handlePlatformClick = (platformId: string) => {
    if (platformId === "whatsapp") {
      navigate("/accounts");
    } else {
      navigate(`/platform/${platformId}`);
    }
    setIsSidebarOpen(false);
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
      <aside
        className={`fixed top-0 left-0 h-full w-72 glass border-r border-border z-40 transform transition-transform duration-300 lg:translate-x-0 ${
          isSidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="p-6 h-full flex flex-col">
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

          {/* User info with Admin dropdown */}
          <div className="mb-6 p-4 rounded-lg bg-muted/50">
            <div className="flex items-center justify-between mb-1">
              <p className="text-xs text-muted-foreground">SEU ID</p>
              <NotificationsPopover />
            </div>
            <p className="text-lg font-display font-bold text-primary tracking-widest">{userCode}</p>
            {isAdmin && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="inline-flex items-center gap-1 mt-2 px-2 py-1 text-xs font-bold bg-gradient-to-r from-whatsapp to-telegram rounded text-foreground hover:opacity-90 transition-opacity cursor-pointer">
                    <Shield className="w-3 h-3" />
                    ADMIN
                    <ChevronDown className="w-3 h-3" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-56">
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
                  <DropdownMenuItem onClick={() => navigate("/admin/user-approvals")} className="gap-2">
                    <UserCheck className="w-4 h-4" />
                    Aprovação de Usuários
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate("/admin/users")} className="gap-2">
                    <Users className="w-4 h-4" />
                    Gerenciar Usuários
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate("/admin/data-retention")} className="gap-2">
                    <Database className="w-4 h-4" />
                    Retenção de Dados
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate("/settings")} className="gap-2">
                    <Settings className="w-4 h-4" />
                    Configurações
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>

          {/* Navigation - Operational tools only */}
          <div className="mb-6">
            <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              Menu
            </h2>
            <div className="space-y-1 max-h-[280px] overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                const isHighlighted = 'highlight' in item && item.highlight;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNavClick(item.path)}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all duration-300 ${
                      isActive
                        ? "bg-primary text-primary-foreground shadow-neon"
                        : isHighlighted
                        ? "bg-gradient-to-r from-telegram/20 to-whatsapp/20 border border-telegram/30 text-telegram hover:bg-telegram/30"
                        : "hover:bg-muted text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="font-medium text-sm">{item.name}</span>
                    {isHighlighted && !isActive && (
                      <span className="ml-auto px-1.5 py-0.5 text-[10px] bg-telegram text-white rounded font-bold">NEW</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Platforms */}
          <div className="mb-6 flex-1 overflow-auto">
            <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              Plataformas
            </h2>
            <div className="space-y-1">
              {platforms.map((platform) => {
                const Icon = platform.icon;
                return (
                  <button
                    key={platform.id}
                    onClick={() => handlePlatformClick(platform.id)}
                    className="w-full flex items-center gap-3 px-4 py-2 rounded-lg transition-all duration-300 hover:bg-muted text-muted-foreground hover:text-foreground"
                  >
                    <Icon className="w-4 h-4" />
                    <span className="text-sm">{platform.name}</span>
                  </button>
                );
              })}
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
      <main className="lg:ml-72 p-6 pt-20 lg:pt-6 relative z-10">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-4xl font-display font-bold text-foreground mb-2">
              {title}
            </h1>
            {description && <p className="text-lg text-muted-foreground font-medium">{description}</p>}
          </div>

          {children}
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