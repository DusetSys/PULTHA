import { ReactNode, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  LogOut,
  Zap,
  ArrowLeft,
  MessageCircle,
  X,
} from "lucide-react";
import BadaroChat from "@/components/BadaroChat";
import NotificationsPopover from "@/components/NotificationsPopover";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { usePushNotifications } from "@/hooks/usePushNotifications";

interface DashboardLayoutProps {
  children: ReactNode;
  title: string;
  description?: string;
}

export default function DashboardLayout({ children, title, description }: DashboardLayoutProps) {
  const { userCode, signOut } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [isChatOpen, setIsChatOpen] = useState(false);
  useKeyboardShortcuts();
  usePushNotifications();

  const isDashboard = location.pathname === "/dashboard";

  const handleLogout = async () => {
    await signOut();
    navigate("/auth");
    toast({ title: "Logout realizado", description: "Até logo!" });
  };

  const handleBack = () => {
    navigate("/dashboard");
  };

  return (
    <div className="min-h-screen bg-background safe-area-top safe-area-bottom">
      {/* Background effects */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-0 w-full h-full bg-gradient-warm" />
        <div className="absolute top-1/4 right-1/4 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 left-1/4 w-96 h-96 bg-accent/10 rounded-full blur-3xl" />
      </div>

      {/* Top Header */}
      <header className="fixed top-0 left-0 right-0 z-50 glass-warm border-b border-border">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          {/* Left side - Back button or Logo */}
          <div className="flex items-center gap-3">
            {!isDashboard ? (
              <Button
                variant="ghost"
                onClick={handleBack}
                className="gap-2 text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="w-5 h-5" />
                Voltar
              </Button>
            ) : (
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-r from-primary via-secondary to-primary flex items-center justify-center shadow-neon">
                  <Zap className="w-6 h-6 text-primary-foreground" />
                </div>
                <div>
                  <h1 className="text-lg font-display font-black text-primary">DUSETSYS</h1>
                  <p className="text-xs text-secondary font-bold">TECNOLOGIA</p>
                </div>
              </div>
            )}
          </div>

          {/* Right side - Chat button, notifications, logout */}
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              onClick={() => setIsChatOpen(true)}
              className="gap-2 bg-gradient-to-r from-primary/10 to-secondary/10 border-primary/30 hover:bg-primary/20"
            >
              <MessageCircle className="w-4 h-4 text-primary" />
              <span className="hidden sm:inline font-semibold text-primary">Badaro IA</span>
            </Button>
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-muted/50">
              <span className="text-xs text-muted-foreground">ID:</span>
              <span className="text-sm font-display font-bold text-primary tracking-wider">{userCode}</span>
            </div>
            <NotificationsPopover />
            <Button
              variant="destructive"
              onClick={handleLogout}
              className="gap-2"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Sair</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="pt-20 px-3 sm:px-6 pb-6 relative z-10">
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

      {/* BADARO AI Chat Modal */}
      {isChatOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-background/80 backdrop-blur-sm"
            onClick={() => setIsChatOpen(false)}
          />
          <div className="relative w-full max-w-2xl h-[80vh] bg-card rounded-2xl shadow-2xl border border-border overflow-hidden">
            <div className="absolute top-4 right-4 z-10">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsChatOpen(false)}
                className="rounded-full bg-muted/50 hover:bg-muted"
              >
                <X className="w-5 h-5" />
              </Button>
            </div>
            <BadaroChat embedded />
          </div>
        </div>
      )}
    </div>
  );
}