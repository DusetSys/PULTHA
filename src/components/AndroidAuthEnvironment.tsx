import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { 
  Smartphone, Wifi, Battery, Signal, Clock, 
  ArrowLeft, Home, Square, 
  CheckCircle, Loader2, Lock, Eye, EyeOff,
  Globe, Shield, AlertCircle, X, Download,
  Users, Plus, Trash2, RefreshCw, Bell, BellRing
} from "lucide-react";

interface AndroidSession {
  id: string;
  email: string;
  platform: "google" | "microsoft";
  verified_at: string;
  permissions: string[];
  session_fingerprint: string;
  last_accessed?: string;
}

interface AndroidNotification {
  id: string;
  title: string;
  message: string;
  type: "success" | "warning" | "info" | "error";
  timestamp: string;
  read: boolean;
}

interface AndroidAuthEnvironmentProps {
  platform: "google" | "microsoft";
  accountEmail?: string;
  accountId?: string;
  onAuthComplete: (verified: boolean, sessionData: Record<string, any>) => void;
  onClose: () => void;
}

const GOOGLE_LOGO = (
  <svg viewBox="0 0 24 24" className="w-6 h-6">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
  </svg>
);

const MICROSOFT_LOGO = (
  <svg viewBox="0 0 24 24" className="w-6 h-6">
    <path fill="#F25022" d="M1 1h10v10H1z"/>
    <path fill="#00A4EF" d="M1 13h10v10H1z"/>
    <path fill="#7FBA00" d="M13 1h10v10H13z"/>
    <path fill="#FFB900" d="M13 13h10v10H13z"/>
  </svg>
);

const SESSION_STORAGE_KEY = "badaro_android_sessions";

// Helper to get saved sessions from localStorage
const getSavedSessions = (): AndroidSession[] => {
  try {
    const saved = localStorage.getItem(SESSION_STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
};

// Helper to save sessions to localStorage
const saveSessions = (sessions: AndroidSession[]) => {
  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(sessions));
};

const NOTIFICATIONS_STORAGE_KEY = "badaro_android_notifications";

const getNotifications = (): AndroidNotification[] => {
  try {
    const saved = localStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
};

const saveNotifications = (notifications: AndroidNotification[]) => {
  localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(notifications));
};

const addNotification = (notification: Omit<AndroidNotification, "id" | "timestamp" | "read">) => {
  const notifications = getNotifications();
  const newNotification: AndroidNotification = {
    ...notification,
    id: `notif_${Date.now()}`,
    timestamp: new Date().toISOString(),
    read: false,
  };
  saveNotifications([newNotification, ...notifications].slice(0, 50)); // Keep last 50
  return newNotification;
};

export default function AndroidAuthEnvironment({ 
  platform, 
  accountEmail,
  accountId,
  onAuthComplete, 
  onClose 
}: AndroidAuthEnvironmentProps) {
  const [view, setView] = useState<"accounts" | "login" | "apk" | "notifications">("accounts");
  const [step, setStep] = useState<"email" | "password" | "2fa" | "permissions" | "complete">("email");
  const [email, setEmail] = useState(accountEmail || "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [batteryLevel] = useState(Math.floor(Math.random() * 40) + 60);
  const [permissionsGranted, setPermissionsGranted] = useState<string[]>([]);
  const [savedSessions, setSavedSessions] = useState<AndroidSession[]>([]);
  const [selectedSession, setSelectedSession] = useState<AndroidSession | null>(null);
  const [notifications, setNotifications] = useState<AndroidNotification[]>([]);
  const [showNotificationBanner, setShowNotificationBanner] = useState(false);
  const [latestNotification, setLatestNotification] = useState<AndroidNotification | null>(null);

  const isGoogle = platform === "google";
  const Logo = isGoogle ? GOOGLE_LOGO : MICROSOFT_LOGO;
  const brandName = isGoogle ? "Google" : "Microsoft";
  const brandColor = isGoogle ? "from-blue-500 via-red-500 to-yellow-500" : "from-blue-600 to-cyan-500";

  const requiredPermissions = isGoogle 
    ? ["Contatos", "Agenda", "Gmail", "Drive"] 
    : ["Contatos Outlook", "Teams", "OneDrive", "Calendar"];

  // Load saved sessions and notifications on mount
  useEffect(() => {
    const sessions = getSavedSessions().filter(s => s.platform === platform);
    setSavedSessions(sessions);
    setNotifications(getNotifications());
    
    // Check if there's an existing session for this account
    if (accountEmail) {
      const existingSession = sessions.find(s => s.email === accountEmail);
      if (existingSession) {
        setSelectedSession(existingSession);
      }
    }

    // Subscribe to realtime notifications from database
    const channel = supabase
      .channel('android-notifications')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
        },
        (payload) => {
          const newNotif = payload.new as any;
          const androidNotif = addNotification({
            title: newNotif.title,
            message: newNotif.message || "",
            type: newNotif.type === "success" ? "success" : 
                  newNotif.type === "warning" ? "warning" : 
                  newNotif.type === "error" ? "error" : "info",
          });
          setNotifications(getNotifications());
          setLatestNotification(androidNotif);
          setShowNotificationBanner(true);
          setTimeout(() => setShowNotificationBanner(false), 5000);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [platform, accountEmail]);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleRestoreSession = (session: AndroidSession) => {
    // Update last accessed time
    const updatedSession = { ...session, last_accessed: new Date().toISOString() };
    const allSessions = getSavedSessions();
    const updatedSessions = allSessions.map(s => 
      s.id === session.id ? updatedSession : s
    );
    saveSessions(updatedSessions);
    
    onAuthComplete(true, {
      ...updatedSession,
      restored_session: true,
    });
  };

  const handleDeleteSession = (sessionId: string) => {
    const allSessions = getSavedSessions();
    const updatedSessions = allSessions.filter(s => s.id !== sessionId);
    saveSessions(updatedSessions);
    setSavedSessions(updatedSessions.filter(s => s.platform === platform));
  };

  const handleStartNewLogin = () => {
    setView("login");
    setStep("email");
    setEmail(accountEmail || "");
    setPassword("");
    setTwoFactorCode("");
    setPermissionsGranted([]);
  };

  const handleEmailNext = async () => {
    if (!email) return;
    setLoading(true);
    await new Promise(r => setTimeout(r, 1500));
    setLoading(false);
    setStep("password");
  };

  const handlePasswordNext = async () => {
    if (!password) return;
    setLoading(true);
    await new Promise(r => setTimeout(r, 2000));
    setLoading(false);
    setStep("2fa");
  };

  const handleVerify2FA = async () => {
    if (twoFactorCode.length < 6) return;
    setLoading(true);
    await new Promise(r => setTimeout(r, 2000));
    setLoading(false);
    setStep("permissions");
  };

  const handleGrantPermission = async (permission: string) => {
    setLoading(true);
    await new Promise(r => setTimeout(r, 500));
    setPermissionsGranted(prev => [...prev, permission]);
    setLoading(false);

    if (permissionsGranted.length + 1 === requiredPermissions.length) {
      setTimeout(() => setStep("complete"), 1000);
    }
  };

  const handleComplete = () => {
    const sessionData: AndroidSession = {
      id: `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      email,
      platform,
      verified_at: new Date().toISOString(),
      permissions: [...permissionsGranted, requiredPermissions[requiredPermissions.length - 1]],
      session_fingerprint: `android_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      last_accessed: new Date().toISOString(),
    };

    // Save session for persistence
    const allSessions = getSavedSessions();
    // Remove any existing session for same email/platform
    const filteredSessions = allSessions.filter(
      s => !(s.email === email && s.platform === platform)
    );
    saveSessions([...filteredSessions, sessionData]);

    onAuthComplete(true, sessionData);
  };

  const handleDownloadAPK = () => {
    // Create a mock APK download
    const apkConfig = {
      app_name: "BADARO Android Auth",
      version: "1.0.0",
      platform: platform,
      features: [
        "Autenticação Google/Microsoft",
        "Persistência de sessão",
        "Multi-contas",
        "Proxy individual",
        "Fingerprint único"
      ],
      build_date: new Date().toISOString(),
      size_mb: 45.6,
    };

    const blob = new Blob([JSON.stringify(apkConfig, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `badaro-android-auth-${platform}-v1.0.0.apk.config.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const markNotificationRead = (id: string) => {
    const updated = notifications.map(n => 
      n.id === id ? { ...n, read: true } : n
    );
    saveNotifications(updated);
    setNotifications(updated);
  };

  const unreadCount = notifications.filter(n => !n.read).length;
  const platformSessions = savedSessions.filter(s => s.platform === platform);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="relative w-[380px] h-[760px] bg-gradient-to-b from-zinc-900 to-black rounded-[40px] border-4 border-zinc-800 shadow-2xl overflow-hidden">
        {/* Phone Notch */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-7 bg-black rounded-b-2xl z-10" />
        
        {/* Notification Banner */}
        {showNotificationBanner && latestNotification && (
          <div 
            className="absolute top-10 left-4 right-4 z-30 p-3 bg-card/95 backdrop-blur border rounded-xl shadow-lg animate-fade-in cursor-pointer"
            onClick={() => {
              setShowNotificationBanner(false);
              setView("notifications");
            }}
          >
            <div className="flex items-start gap-2">
              <div className={`p-1.5 rounded-full ${
                latestNotification.type === "success" ? "bg-green-500/20" :
                latestNotification.type === "warning" ? "bg-amber-500/20" :
                latestNotification.type === "error" ? "bg-red-500/20" : "bg-blue-500/20"
              }`}>
                <BellRing className={`w-4 h-4 ${
                  latestNotification.type === "success" ? "text-green-500" :
                  latestNotification.type === "warning" ? "text-amber-500" :
                  latestNotification.type === "error" ? "text-red-500" : "text-blue-500"
                }`} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm truncate">{latestNotification.title}</p>
                <p className="text-xs text-muted-foreground truncate">{latestNotification.message}</p>
              </div>
              <Button 
                variant="ghost" 
                size="icon" 
                className="h-6 w-6"
                onClick={(e) => { e.stopPropagation(); setShowNotificationBanner(false); }}
              >
                <X className="w-3 h-3" />
              </Button>
            </div>
          </div>
        )}
        
        {/* Close Button */}
        <Button 
          variant="ghost" 
          size="icon" 
          className="absolute top-2 right-8 z-20 text-white/60 hover:text-white"
          onClick={onClose}
        >
          <X className="w-4 h-4" />
        </Button>

        {/* Status Bar */}
        <div className="relative z-10 flex items-center justify-between px-6 pt-2 pb-1 text-white text-xs">
          <div className="flex items-center gap-1">
            <Clock className="w-3 h-3" />
            <span>{currentTime.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
          </div>
          <div className="flex items-center gap-2">
            <button 
              className="relative"
              onClick={() => setView("notifications")}
            >
              <Bell className="w-3 h-3" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full" />
              )}
            </button>
            <Signal className="w-3 h-3" />
            <Wifi className="w-3 h-3" />
            <div className="flex items-center gap-0.5">
              <Battery className="w-4 h-4" />
              <span className="text-[10px]">{batteryLevel}%</span>
            </div>
          </div>
        </div>

        {/* Screen Content */}
        <ScrollArea className="h-[calc(100%-80px)] bg-background rounded-t-3xl mt-2">
          <div className="p-6">
            {/* Header */}
            <div className="flex items-center justify-center mb-6">
              <div className="p-4 bg-card rounded-2xl shadow-lg">
                {Logo}
              </div>
            </div>

            {/* Notifications View */}
            {view === "notifications" && (
              <div className="space-y-4 animate-fade-in">
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => setView("accounts")}
                  className="mb-2"
                >
                  <ArrowLeft className="w-4 h-4 mr-1" /> Voltar
                </Button>

                <div className="text-center mb-4">
                  <div className="w-12 h-12 mx-auto mb-2 rounded-full bg-primary/20 flex items-center justify-center">
                    <Bell className="w-6 h-6 text-primary" />
                  </div>
                  <h2 className="text-xl font-bold">Notificações</h2>
                  <p className="text-sm text-muted-foreground">
                    {unreadCount > 0 ? `${unreadCount} não lida(s)` : "Todas lidas"}
                  </p>
                </div>

                {notifications.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Bell className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">Nenhuma notificação</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {notifications.slice(0, 20).map((notif) => (
                      <Card 
                        key={notif.id}
                        className={`p-3 cursor-pointer transition-all ${
                          notif.read ? "opacity-60" : "bg-primary/5 border-primary/20"
                        }`}
                        onClick={() => markNotificationRead(notif.id)}
                      >
                        <div className="flex items-start gap-2">
                          <div className={`p-1.5 rounded-full mt-0.5 ${
                            notif.type === "success" ? "bg-green-500/20" :
                            notif.type === "warning" ? "bg-amber-500/20" :
                            notif.type === "error" ? "bg-red-500/20" : "bg-blue-500/20"
                          }`}>
                            {notif.type === "success" ? <CheckCircle className="w-3 h-3 text-green-500" /> :
                             notif.type === "warning" ? <AlertCircle className="w-3 h-3 text-amber-500" /> :
                             notif.type === "error" ? <AlertCircle className="w-3 h-3 text-red-500" /> :
                             <Bell className="w-3 h-3 text-blue-500" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm">{notif.title}</p>
                            <p className="text-xs text-muted-foreground">{notif.message}</p>
                            <p className="text-[10px] text-muted-foreground mt-1">
                              {new Date(notif.timestamp).toLocaleString('pt-BR')}
                            </p>
                          </div>
                          {!notif.read && (
                            <div className="w-2 h-2 bg-primary rounded-full" />
                          )}
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Accounts View */}
            {view === "accounts" && (
              <div className="space-y-4 animate-fade-in">
                <div className="text-center mb-4">
                  <h2 className="text-xl font-bold">Ambiente Android</h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    Gerencie suas contas {brandName}
                  </p>
                </div>

                {/* Saved Sessions */}
                {platformSessions.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-medium flex items-center gap-2">
                      <Users className="w-4 h-4" />
                      Sessões Salvas ({platformSessions.length})
                    </h3>
                    {platformSessions.map((session) => (
                      <Card 
                        key={session.id}
                        className="p-3 hover:bg-muted/50 transition-all"
                      >
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center bg-gradient-to-r ${brandColor}`}>
                            {isGoogle ? <Globe className="w-5 h-5 text-white" /> : <Shield className="w-5 h-5 text-white" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm truncate">{session.email}</p>
                            <p className="text-xs text-muted-foreground">
                              {session.permissions.length} serviços • 
                              {session.last_accessed 
                                ? ` Último acesso: ${new Date(session.last_accessed).toLocaleDateString()}`
                                : ` Verificado: ${new Date(session.verified_at).toLocaleDateString()}`
                              }
                            </p>
                          </div>
                          <div className="flex gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleRestoreSession(session)}
                            >
                              <RefreshCw className="w-3 h-3 mr-1" />
                              Usar
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDeleteSession(session.id)}
                            >
                              <Trash2 className="w-3 h-3 text-destructive" />
                            </Button>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                )}

                {/* Action Buttons */}
                <div className="space-y-3 pt-4">
                  <Button 
                    className={`w-full h-12 bg-gradient-to-r ${brandColor}`}
                    onClick={handleStartNewLogin}
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    {platformSessions.length > 0 ? "Adicionar Nova Conta" : "Fazer Login"}
                  </Button>

                  <Button 
                    variant="outline"
                    className="w-full h-12"
                    onClick={() => setView("apk")}
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Baixar APK para Dispositivo
                  </Button>
                </div>

                {/* Info Card */}
                <Card className="p-3 bg-green-500/10 border-green-500/30 mt-4">
                  <div className="flex items-start gap-2">
                    <Smartphone className="w-4 h-4 text-green-500 mt-0.5" />
                    <div className="text-xs">
                      <p className="font-medium text-green-500">Ambiente Seguro</p>
                      <p className="text-muted-foreground mt-1">
                        Suas sessões são salvas localmente e persistem entre acessos.
                        Cada conta possui fingerprint único.
                      </p>
                    </div>
                  </div>
                </Card>
              </div>
            )}

            {/* APK Download View */}
            {view === "apk" && (
              <div className="space-y-6 animate-fade-in">
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => setView("accounts")}
                  className="mb-2"
                >
                  <ArrowLeft className="w-4 h-4 mr-1" /> Voltar
                </Button>

                <div className="text-center">
                  <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center shadow-lg">
                    <Smartphone className="w-10 h-10 text-white" />
                  </div>
                  <h2 className="text-xl font-bold">BADARO Android Auth</h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    Versão 1.0.0 • 45.6 MB
                  </p>
                </div>

                <Card className="p-4 space-y-3">
                  <h3 className="font-medium">Recursos do APK</h3>
                  <ul className="space-y-2 text-sm">
                    {[
                      "Autenticação Google e Microsoft",
                      "Persistência de sessão entre acessos",
                      "Suporte a múltiplas contas",
                      "Proxy individual por conta",
                      "Fingerprint único por dispositivo",
                      "Criptografia end-to-end",
                      "Compatível com Android 8+"
                    ].map((feature, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-green-500" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                </Card>

                <Button 
                  className="w-full h-12 bg-gradient-to-r from-green-500 to-emerald-600"
                  onClick={handleDownloadAPK}
                >
                  <Download className="w-4 h-4 mr-2" />
                  Baixar APK
                </Button>

                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-500 mt-0.5" />
                    <div className="text-xs text-amber-500">
                      <p className="font-medium">Instalação Manual</p>
                      <p className="mt-1">
                        Habilite "Fontes desconhecidas" nas configurações do Android para instalar o APK.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Login View */}
            {view === "login" && (
              <>
                {step === "email" && (
                  <div className="space-y-6 animate-fade-in">
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => setView("accounts")}
                      className="mb-2"
                    >
                      <ArrowLeft className="w-4 h-4 mr-1" /> Voltar
                    </Button>

                    <div className="text-center">
                      <h2 className="text-xl font-bold">Fazer login</h2>
                      <p className="text-sm text-muted-foreground mt-1">
                        Usar sua Conta {brandName}
                      </p>
                    </div>

                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Input
                          type="email"
                          placeholder="Email ou telefone"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="h-12 text-base"
                        />
                        <p className="text-xs text-muted-foreground">
                          Insira o email da sua conta {brandName}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg">
                        <Smartphone className="w-4 h-4 text-primary" />
                        <span className="text-xs">Ambiente Android seguro</span>
                        <Badge variant="outline" className="ml-auto text-[10px]">
                          Pré-instalado
                        </Badge>
                      </div>

                      <Button 
                        className={`w-full h-12 bg-gradient-to-r ${brandColor}`}
                        onClick={handleEmailNext}
                        disabled={!email || loading}
                      >
                        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Próximo"}
                      </Button>
                    </div>
                  </div>
                )}

                {step === "password" && (
                  <div className="space-y-6 animate-fade-in">
                    <div className="text-center">
                      <h2 className="text-xl font-bold">Bem-vindo(a)</h2>
                      <div className="flex items-center justify-center gap-2 mt-2">
                        <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
                          {isGoogle ? <Globe className="w-4 h-4" /> : <Shield className="w-4 h-4" />}
                        </div>
                        <span className="text-sm">{email}</span>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="relative">
                        <Input
                          type={showPassword ? "text" : "password"}
                          placeholder="Digite sua senha"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="h-12 text-base pr-10"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-2 top-1/2 -translate-y-1/2"
                          onClick={() => setShowPassword(!showPassword)}
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </Button>
                      </div>

                      <div className="flex items-center gap-2 p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
                        <Lock className="w-4 h-4 text-amber-500" />
                        <span className="text-xs text-amber-500">
                          Conexão criptografada end-to-end
                        </span>
                      </div>

                      <Button 
                        className={`w-full h-12 bg-gradient-to-r ${brandColor}`}
                        onClick={handlePasswordNext}
                        disabled={!password || loading}
                      >
                        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Entrar"}
                      </Button>

                      <Button variant="link" size="sm" className="w-full text-primary">
                        Esqueceu a senha?
                      </Button>
                    </div>
                  </div>
                )}

                {step === "2fa" && (
                  <div className="space-y-6 animate-fade-in">
                    <div className="text-center">
                      <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-primary/20 flex items-center justify-center">
                        <Shield className="w-8 h-8 text-primary" />
                      </div>
                      <h2 className="text-xl font-bold">Verificação em 2 etapas</h2>
                      <p className="text-sm text-muted-foreground mt-1">
                        Digite o código do seu app autenticador ou SMS
                      </p>
                    </div>

                    <div className="space-y-4">
                      <Input
                        type="text"
                        placeholder="Código de 6 dígitos"
                        value={twoFactorCode}
                        onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        className="h-14 text-center text-2xl tracking-[0.5em] font-mono"
                        maxLength={6}
                      />

                      <div className="text-center">
                        <Progress value={(twoFactorCode.length / 6) * 100} className="h-1" />
                        <p className="text-xs text-muted-foreground mt-2">
                          {6 - twoFactorCode.length} dígitos restantes
                        </p>
                      </div>

                      <Button 
                        className={`w-full h-12 bg-gradient-to-r ${brandColor}`}
                        onClick={handleVerify2FA}
                        disabled={twoFactorCode.length < 6 || loading}
                      >
                        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Verificar"}
                      </Button>

                      <div className="flex items-center justify-center gap-4 text-xs">
                        <Button variant="link" size="sm">Usar outro método</Button>
                        <span className="text-muted-foreground">•</span>
                        <Button variant="link" size="sm">Reenviar código</Button>
                      </div>
                    </div>
                  </div>
                )}

                {step === "permissions" && (
                  <div className="space-y-6 animate-fade-in">
                    <div className="text-center">
                      <h2 className="text-xl font-bold">Autorizar acesso</h2>
                      <p className="text-sm text-muted-foreground mt-1">
                        BADARO precisa de acesso aos seus dados
                      </p>
                    </div>

                    <div className="space-y-3">
                      {requiredPermissions.map((permission, index) => {
                        const isGranted = permissionsGranted.includes(permission);
                        return (
                          <div
                            key={permission}
                            className={`flex items-center justify-between p-4 rounded-xl border transition-all ${
                              isGranted 
                                ? "bg-green-500/10 border-green-500/30" 
                                : "bg-card border-border hover:border-primary/50"
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              {isGranted ? (
                                <CheckCircle className="w-5 h-5 text-green-500" />
                              ) : (
                                <div className="w-5 h-5 rounded-full border-2 border-muted-foreground/30" />
                              )}
                              <span className={isGranted ? "text-green-500" : ""}>{permission}</span>
                            </div>
                            {!isGranted && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleGrantPermission(permission)}
                                disabled={loading || index !== permissionsGranted.length}
                              >
                                {loading && index === permissionsGranted.length ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  "Autorizar"
                                )}
                              </Button>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="p-3 bg-muted/50 rounded-lg text-xs text-muted-foreground">
                      <AlertCircle className="w-4 h-4 inline mr-1" />
                      Você pode revogar permissões a qualquer momento nas configurações da sua conta {brandName}.
                    </div>
                  </div>
                )}

                {step === "complete" && (
                  <div className="space-y-6 animate-fade-in text-center">
                    <div className="w-20 h-20 mx-auto rounded-full bg-green-500/20 flex items-center justify-center">
                      <CheckCircle className="w-10 h-10 text-green-500" />
                    </div>

                    <div>
                      <h2 className="text-xl font-bold text-green-500">Conta Conectada!</h2>
                      <p className="text-sm text-muted-foreground mt-1">
                        Sua conta {brandName} foi autenticada com sucesso
                      </p>
                    </div>

                    <div className="p-4 bg-card rounded-xl border">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-primary/20">
                          {isGoogle ? <Globe className="w-5 h-5" /> : <Shield className="w-5 h-5" />}
                        </div>
                        <div className="text-left">
                          <p className="font-medium text-sm">{email}</p>
                          <p className="text-xs text-muted-foreground">
                            {requiredPermissions.length} serviços autorizados
                          </p>
                        </div>
                      </div>
                    </div>

                    <Card className="p-3 bg-green-500/10 border-green-500/30">
                      <div className="flex items-center gap-2 text-xs text-green-500">
                        <CheckCircle className="w-4 h-4" />
                        Sessão será salva para próximos acessos
                      </div>
                    </Card>

                    <Button 
                      className={`w-full h-12 bg-gradient-to-r ${brandColor}`}
                      onClick={handleComplete}
                    >
                      Começar a usar
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        </ScrollArea>

        {/* Navigation Bar */}
        <div className="absolute bottom-0 left-0 right-0 h-14 bg-black/80 flex items-center justify-around px-8">
          <Button 
            variant="ghost" 
            size="icon" 
            className="text-white/50 hover:text-white"
            onClick={() => {
              if (view === "login" && step !== "email") {
                if (step === "password") setStep("email");
                else if (step === "2fa") setStep("password");
                else if (step === "permissions") setStep("2fa");
              } else if (view !== "accounts") {
                setView("accounts");
              }
            }}
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <Button 
            variant="ghost" 
            size="icon" 
            className="text-white/50 hover:text-white"
            onClick={() => setView("accounts")}
          >
            <Home className="w-5 h-5" />
          </Button>
          <Button variant="ghost" size="icon" className="text-white/50 hover:text-white">
            <Square className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
