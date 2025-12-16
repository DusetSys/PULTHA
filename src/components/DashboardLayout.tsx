import { useState, ReactNode } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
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
  Bell,
  Monitor,
} from "lucide-react";
import BadaroChat from "@/components/BadaroChat";
import NotificationsPopover from "@/components/NotificationsPopover";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { usePushNotifications } from "@/hooks/usePushNotifications";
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
  useKeyboardShortcuts();
  usePushNotifications();

  const handleLogout = async () => {
    await signOut();
    navigate("/auth");
    toast({ title: "Logout realizado", description: "Até logo!" });
  };

  const handleNavClick = (path: string) => {
    navigate(path);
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

          {/* Spacer */}
          <div className="flex-1" />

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