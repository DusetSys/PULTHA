import { useState, ReactNode, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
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
  Linkedin,
  BookOpen,
  HelpCircle,
  Search,
  Bell,
  UserCog,
  Monitor,
} from "lucide-react";
import BadaroChat from "@/components/BadaroChat";
import NotificationsPopover from "@/components/NotificationsPopover";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { usePlatformAccountCounts } from "@/hooks/usePlatformAccountCounts";
import { useCategoryStates } from "@/hooks/useCategoryStates";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

interface DashboardLayoutProps {
  children: ReactNode;
  title: string;
  description?: string;
}

// Plataformas organizadas por categoria com cores
const platformCategories = [
  {
    name: "Mensagens",
    icon: MessageCircle,
    defaultOpen: true,
    platforms: [
      { id: "whatsapp", name: "WhatsApp", icon: Phone, bgClass: "bg-whatsapp", textClass: "text-whatsapp" },
      { id: "telegram", name: "Telegram", icon: Send, bgClass: "bg-telegram", textClass: "text-telegram" },
      { id: "messenger", name: "Messenger", icon: MessageCircle, bgClass: "bg-blue-500", textClass: "text-blue-500" },
      { id: "viber", name: "Viber", icon: Phone, bgClass: "bg-viber", textClass: "text-viber" },
      { id: "wechat", name: "WeChat", icon: MessageCircle, bgClass: "bg-green-500", textClass: "text-green-500" },
      { id: "discord", name: "Discord", icon: Disc, bgClass: "bg-discord", textClass: "text-discord" },
    ]
  },
  {
    name: "Social",
    icon: Users,
    defaultOpen: true,
    platforms: [
      { id: "instagram", name: "Instagram", icon: Instagram, bgClass: "bg-gradient-to-r from-instagram-pink to-instagram-orange", textClass: "text-instagram-pink" },
      { id: "facebook", name: "Facebook", icon: Facebook, bgClass: "bg-facebook", textClass: "text-facebook" },
      { id: "twitter", name: "X (Twitter)", icon: Twitter, bgClass: "bg-foreground/10", textClass: "text-foreground" },
      { id: "threads", name: "Threads", icon: MessageSquare, bgClass: "bg-foreground/10", textClass: "text-foreground" },
      { id: "linkedin", name: "LinkedIn", icon: Linkedin, bgClass: "bg-blue-600", textClass: "text-blue-600" },
      { id: "pinterest", name: "Pinterest", icon: Image, bgClass: "bg-red-600", textClass: "text-red-600" },
      { id: "snapchat", name: "Snapchat", icon: Ghost, bgClass: "bg-yellow-400", textClass: "text-yellow-500" },
      { id: "reddit", name: "Reddit", icon: MessageSquare, bgClass: "bg-orange-500", textClass: "text-orange-500" },
      { id: "tumblr", name: "Tumblr", icon: BookOpen, bgClass: "bg-blue-900", textClass: "text-blue-400" },
      { id: "quora", name: "Quora", icon: HelpCircle, bgClass: "bg-red-700", textClass: "text-red-500" },
    ]
  },
  {
    name: "Vídeo",
    icon: Youtube,
    defaultOpen: false,
    platforms: [
      { id: "youtube", name: "YouTube", icon: Youtube, bgClass: "bg-youtube", textClass: "text-youtube" },
      { id: "tiktok", name: "TikTok", icon: Music2, bgClass: "bg-tiktok", textClass: "text-tiktok" },
      { id: "twitch", name: "Twitch", icon: Tv, bgClass: "bg-purple-500", textClass: "text-purple-500" },
      { id: "capcut", name: "CapCut", icon: Music2, bgClass: "bg-tiktok", textClass: "text-tiktok" },
    ]
  },
  {
    name: "Áudio",
    icon: Music,
    defaultOpen: false,
    platforms: [
      { id: "spotify", name: "Spotify", icon: Music, bgClass: "bg-green-500", textClass: "text-green-500" },
    ]
  },
];

// Simplified nav items - 4 main areas for users
const navItems = [
  { id: "dashboard", name: "Dashboard", icon: Home, path: "/dashboard" },
  { id: "social-networks", name: "Redes Sociais", icon: Smartphone, path: "/social-networks", highlight: true },
  { id: "scraping-tools", name: "Raspagens", icon: ScanSearch, path: "/scraping-tools", highlight: true },
  { id: "marketing-tools", name: "Marketing", icon: Rocket, path: "/marketing-tools", highlight: true },
  { id: "services", name: "Serviços", icon: Settings, path: "/services", highlight: true },
];

// Admin-only items (shown in admin dropdown, not main nav)
const adminNavItems = [
  { id: "proxies", name: "Proxies", icon: Shield, path: "/proxies" },
  { id: "monitor", name: "Monitor", icon: Activity, path: "/monitor" },
  { id: "notifications", name: "Notificações", icon: Bell, path: "/notifications" },
  { id: "accounts", name: "Contas Unificadas", icon: Smartphone, path: "/accounts" },
  { id: "accounts-config", name: "Configurar Login", icon: Settings, path: "/accounts-config" },
  { id: "cloud-scraping", name: "Google & Microsoft", icon: Globe, path: "/cloud-scraping" },
  { id: "virtual-numbers", name: "Números Virtuais", icon: Phone, path: "/virtual-numbers" },
  { id: "contacts", name: "Contatos", icon: Users, path: "/contacts" },
  { id: "validation", name: "Validação", icon: CheckCircle, path: "/validation" },
  { id: "leads", name: "Leads & Opt-in", icon: UserPlus, path: "/leads" },
  { id: "lists", name: "Listas", icon: Database, path: "/lists" },
  { id: "campaigns", name: "Campanhas", icon: Rocket, path: "/campaigns" },
  { id: "scraping-central", name: "Central Scraping", icon: ScanSearch, path: "/scraping-central" },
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
  const [platformSearch, setPlatformSearch] = useState("");
  const { counts: platformCounts } = usePlatformAccountCounts();
  const { isOpen, toggleCategory } = useCategoryStates({
    "Mensagens": true,
    "Social": true,
    "Vídeo": false,
    "Áudio": false,
  });
  useKeyboardShortcuts();
  usePushNotifications();

  // Filter platforms based on search
  const filteredCategories = useMemo(() => {
    if (!platformSearch.trim()) return platformCategories;
    
    const searchLower = platformSearch.toLowerCase();
    return platformCategories
      .map((category) => ({
        ...category,
        platforms: category.platforms.filter((p) =>
          p.name.toLowerCase().includes(searchLower)
        ),
      }))
      .filter((category) => category.platforms.length > 0);
  }, [platformSearch]);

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
      <aside
        className={`fixed top-0 left-0 h-full w-72 glass-warm border-r border-border z-40 transform transition-transform duration-300 lg:translate-x-0 ${
          isSidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="p-6 h-full flex flex-col">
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
          <div className="mb-6 p-4 rounded-lg bg-muted/50">
            <div className="flex items-center justify-between mb-1">
              <p className="text-xs text-muted-foreground">SEU ID</p>
              <NotificationsPopover />
            </div>
            <p className="text-lg font-display font-bold text-primary tracking-widest">{userCode}</p>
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
                  <DropdownMenuItem onClick={() => navigate("/admin")} className="gap-2 font-bold">
                    <Users className="w-4 h-4 text-admin-primary" />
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
                  <DropdownMenuItem onClick={() => navigate("/admin/browser-pricing")} className="gap-2">
                    <Monitor className="w-4 h-4" />
                    Preços Navegadores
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

          {/* Navigation - Simplified for users */}
          <div className="mb-6">
            <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              Menu Principal
            </h2>
            <div className="space-y-2">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                const isHighlighted = 'highlight' in item && item.highlight;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNavClick(item.path)}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-300 ${
                      isActive
                        ? "bg-primary text-primary-foreground shadow-neon"
                        : isHighlighted
                        ? "bg-gradient-to-r from-telegram/20 to-whatsapp/20 border border-telegram/30 text-telegram hover:bg-telegram/30"
                        : "hover:bg-muted text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="font-semibold">{item.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Admin extra navigation */}
          {isAdmin && (
            <div className="mb-6">
              <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                Acesso Completo (Admin)
              </h2>
              <div className="space-y-1 max-h-[200px] overflow-y-auto">
                {adminNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = location.pathname === item.path;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleNavClick(item.path)}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-all duration-300 text-sm ${
                        isActive
                          ? "bg-admin-primary/20 text-admin-primary border border-admin-primary/30"
                          : "hover:bg-muted text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Platform Search */}
          <div className="mb-3 px-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Buscar plataforma..."
                value={platformSearch}
                onChange={(e) => setPlatformSearch(e.target.value)}
                className="pl-9 h-8 text-sm bg-muted/50 border-0"
              />
            </div>
          </div>

          {/* Platforms by Category */}
          <div className="mb-6 flex-1 overflow-auto space-y-1">
            {filteredCategories.map((category) => {
              const CategoryIcon = category.icon;
              const categoryOpen = isOpen(category.name);
              return (
                <Collapsible 
                  key={category.name} 
                  open={platformSearch ? true : categoryOpen}
                  onOpenChange={() => !platformSearch && toggleCategory(category.name)}
                >
                  <CollapsibleTrigger className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-muted/50 transition-colors group">
                    <div className="flex items-center gap-2">
                      <CategoryIcon className="w-4 h-4 text-muted-foreground" />
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        {category.name}
                      </span>
                      <span className="text-[10px] text-muted-foreground/60 bg-muted px-1.5 py-0.5 rounded">
                        {category.platforms.length}
                      </span>
                    </div>
                    <ChevronDown className="w-4 h-4 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180" />
                  </CollapsibleTrigger>
                  <CollapsibleContent className="animate-accordion-down">
                    <div className="space-y-0.5 mt-1 ml-2">
                      {category.platforms.map((platform) => {
                        const Icon = platform.icon;
                        const count = platformCounts[platform.id] || 0;
                        return (
                          <button
                            key={platform.id}
                            onClick={() => handlePlatformClick(platform.id)}
                            className="w-full flex items-center gap-3 px-3 py-1.5 rounded-lg transition-all duration-300 hover:bg-muted text-muted-foreground hover:text-foreground group/item"
                          >
                            <div className={`w-6 h-6 rounded-md ${platform.bgClass} flex items-center justify-center flex-shrink-0`}>
                              <Icon className="w-3.5 h-3.5 text-white" />
                            </div>
                            <span className="text-sm flex-1 text-left">{platform.name}</span>
                            {count > 0 && (
                              <span className="text-[10px] font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded-full">
                                {count}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              );
            })}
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
      <main className="lg:ml-72 p-3 sm:p-6 pt-16 sm:pt-20 lg:pt-6 relative z-10">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="mb-4 sm:mb-8">
            <h1 className="text-2xl sm:text-4xl font-display font-bold text-foreground mb-1 sm:mb-2">
              {title}
            </h1>
            {description && <p className="text-sm sm:text-lg text-muted-foreground font-medium">{description}</p>}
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