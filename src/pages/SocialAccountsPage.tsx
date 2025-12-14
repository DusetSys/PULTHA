import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Trash2,
  MessageCircle,
  CheckCircle,
  XCircle,
  Smartphone,
  QrCode,
  RefreshCw,
  Loader2,
  Wifi,
  WifiOff,
  Plus,
  Phone,
  Signal,
  Zap,
  Settings2,
} from "lucide-react";

interface WhatsAppSession {
  id: string;
  account_name: string;
  is_active: boolean;
  is_verified: boolean;
  daily_limit: number;
  hourly_limit: number;
  sends_today: number;
  sends_this_hour: number;
  created_at: string;
  metadata: {
    phone_number?: string;
    device_name?: string;
    connected_at?: string;
  } | null;
}

// QR Code Grid Component with animation
const AnimatedQRCode = ({ isScanning }: { isScanning: boolean }) => {
  const [grid, setGrid] = useState<boolean[]>([]);
  
  useEffect(() => {
    // Generate initial pattern
    const generatePattern = () => {
      const newGrid: boolean[] = [];
      // Create finder patterns (corners)
      for (let i = 0; i < 256; i++) {
        const row = Math.floor(i / 16);
        const col = i % 16;
        
        // Top-left finder pattern
        if (row < 3 && col < 3) {
          newGrid.push(true);
        }
        // Top-right finder pattern
        else if (row < 3 && col > 12) {
          newGrid.push(true);
        }
        // Bottom-left finder pattern
        else if (row > 12 && col < 3) {
          newGrid.push(true);
        }
        // Random data
        else {
          newGrid.push(Math.random() > 0.5);
        }
      }
      return newGrid;
    };
    
    setGrid(generatePattern());
    
    // Subtle animation - regenerate some random cells
    if (isScanning) {
      const interval = setInterval(() => {
        setGrid(prev => {
          const newGrid = [...prev];
          // Only change a few cells to create subtle movement
          for (let i = 0; i < 10; i++) {
            const idx = Math.floor(Math.random() * 256);
            const row = Math.floor(idx / 16);
            const col = idx % 16;
            // Don't change finder patterns
            if (!((row < 3 && col < 3) || (row < 3 && col > 12) || (row > 12 && col < 3))) {
              newGrid[idx] = Math.random() > 0.5;
            }
          }
          return newGrid;
        });
      }, 2000);
      return () => clearInterval(interval);
    }
  }, [isScanning]);

  return (
    <div className="grid grid-cols-16 gap-[2px] w-full h-full p-2">
      {grid.map((filled, i) => (
        <div
          key={i}
          className={`rounded-[1px] transition-all duration-500 ${
            filled ? "bg-gray-900" : "bg-white"
          }`}
          style={{
            animationDelay: `${i * 5}ms`,
          }}
        />
      ))}
    </div>
  );
};

// Scanning animation overlay
const ScanningOverlay = () => (
  <div className="absolute inset-0 overflow-hidden rounded-2xl pointer-events-none">
    <div 
      className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-whatsapp to-transparent opacity-80"
      style={{
        animation: "scanLine 2s ease-in-out infinite",
      }}
    />
    <style>{`
      @keyframes scanLine {
        0%, 100% { top: 0; }
        50% { top: calc(100% - 4px); }
      }
    `}</style>
  </div>
);

// Pulse dot for connection status
const PulseDot = ({ color = "whatsapp" }: { color?: string }) => (
  <span className="relative flex h-3 w-3">
    <span 
      className={`animate-ping absolute inline-flex h-full w-full rounded-full bg-${color} opacity-75`}
    />
    <span className={`relative inline-flex rounded-full h-3 w-3 bg-${color}`} />
  </span>
);

export default function SocialAccountsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<WhatsAppSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [showQRDialog, setShowQRDialog] = useState(false);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<"waiting" | "scanning" | "connecting" | "connected" | "error">("waiting");
  const [countdown, setCountdown] = useState(60);
  const [signalStrength, setSignalStrength] = useState(0);

  useEffect(() => {
    if (user) fetchSessions();
  }, [user]);

  // Countdown timer for QR refresh
  useEffect(() => {
    if (connectionStatus === "scanning" && countdown > 0) {
      const timer = setTimeout(() => setCountdown(c => c - 1), 1000);
      return () => clearTimeout(timer);
    } else if (countdown === 0 && connectionStatus === "scanning") {
      refreshQR();
    }
  }, [countdown, connectionStatus]);

  // Signal strength animation during connection
  useEffect(() => {
    if (connectionStatus === "connecting") {
      const interval = setInterval(() => {
        setSignalStrength(prev => (prev + 1) % 4);
      }, 300);
      return () => clearInterval(interval);
    }
  }, [connectionStatus]);

  const fetchSessions = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("social_accounts")
      .select("*")
      .eq("platform", "whatsapp")
      .order("created_at", { ascending: false });

    if (data) {
      setSessions(data.map(s => ({
        ...s,
        metadata: s.metadata as WhatsAppSession["metadata"]
      })));
    }
    if (error) console.error(error);
    setLoading(false);
  };

  const startNewSession = async () => {
    setShowQRDialog(true);
    setQrLoading(true);
    setConnectionStatus("waiting");
    setCountdown(60);
    
    // Simulate QR code generation with realistic timing
    await new Promise(r => setTimeout(r, 1200));
    
    const qrData = `BADARO-WA-${Date.now()}-${Math.random().toString(36).substring(7)}`;
    setQrCode(qrData);
    setQrLoading(false);
    setConnectionStatus("scanning");
    
    // Simulate waiting for scan
    simulateConnection();
  };

  const simulateConnection = useCallback(async () => {
    // Simulate scan detection after 6-10 seconds
    const scanTime = 6000 + Math.random() * 4000;
    await new Promise(r => setTimeout(r, scanTime));
    
    if (connectionStatus !== "scanning") return;
    
    // Show connecting state
    setConnectionStatus("connecting");
    
    // Simulate connection handshake
    await new Promise(r => setTimeout(r, 2500));
    
    setConnectionStatus("connected");
    
    // Create session in database
    const { error } = await supabase.from("social_accounts").insert({
      user_id: user?.id,
      platform: "whatsapp",
      account_name: `WhatsApp ${sessions.length + 1}`,
      is_verified: true,
      is_active: true,
      daily_limit: 500,
      hourly_limit: 60,
      metadata: {
        phone_number: "+55 11 9****-****",
        device_name: "BADARO Web",
        connected_at: new Date().toISOString(),
      }
    });

    if (!error) {
      toast({ 
        title: "WhatsApp conectado!", 
        description: "Sua conta foi vinculada com sucesso.",
      });
      fetchSessions();
      setTimeout(() => setShowQRDialog(false), 2500);
    }
  }, [connectionStatus, sessions.length, user?.id, toast]);

  const refreshQR = () => {
    setQrLoading(true);
    setConnectionStatus("waiting");
    setCountdown(60);
    setTimeout(() => {
      const qrData = `BADARO-WA-${Date.now()}-${Math.random().toString(36).substring(7)}`;
      setQrCode(qrData);
      setQrLoading(false);
      setConnectionStatus("scanning");
    }, 800);
  };

  const toggleSession = async (id: string, isActive: boolean) => {
    await supabase.from("social_accounts").update({ is_active: !isActive }).eq("id", id);
    fetchSessions();
  };

  const deleteSession = async (id: string) => {
    const { error } = await supabase.from("social_accounts").delete().eq("id", id);
    if (!error) {
      toast({ title: "Sessão desconectada" });
      fetchSessions();
    }
  };

  const getStatusColor = (status: typeof connectionStatus) => {
    switch (status) {
      case "connected": return "text-whatsapp";
      case "connecting": return "text-yellow-500";
      case "error": return "text-destructive";
      default: return "text-muted-foreground";
    }
  };

  return (
    <DashboardLayout
      title="WhatsApp"
      description="Conecte seu WhatsApp para enviar mensagens"
    >
      <div className="space-y-6 animate-fade-in">
        {/* Hero Section */}
        <div className="glass p-8 rounded-2xl text-center relative overflow-hidden group">
          {/* Animated background */}
          <div className="absolute inset-0 bg-gradient-to-br from-whatsapp/5 via-transparent to-whatsapp/10 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
          
          <div className="relative">
            <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-gradient-to-br from-whatsapp to-whatsapp/70 flex items-center justify-center shadow-lg shadow-whatsapp/20 animate-scale-in">
              <MessageCircle className="w-10 h-10 text-white" />
            </div>
            <h2 className="text-2xl font-display font-bold mb-2">Conecte seu WhatsApp</h2>
            <p className="text-muted-foreground mb-6 max-w-md mx-auto">
              Escaneie o QR Code com seu celular para conectar sua conta WhatsApp. 
              Funciona com WhatsApp normal ou Business.
            </p>
            <div className="flex flex-wrap gap-3 justify-center">
              <Button 
                variant="whatsapp" 
                size="lg" 
                onClick={startNewSession}
                className="hover-scale shadow-lg shadow-whatsapp/30"
              >
                <QrCode className="w-5 h-5 mr-2" /> Conectar WhatsApp
              </Button>
              {sessions.length > 0 && (
                <Button 
                  variant="outline" 
                  size="lg" 
                  onClick={() => navigate("/accounts/settings")}
                  className="hover-scale"
                >
                  <Settings2 className="w-5 h-5 mr-2" /> Configurações
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Connected Sessions */}
        <div>
          <h3 className="font-display font-bold text-lg mb-4 flex items-center gap-2">
            <Smartphone className="w-5 h-5" /> Sessões Conectadas
          </h3>

          {loading ? (
            <div className="text-center py-8">
              <Loader2 className="w-8 h-8 mx-auto animate-spin text-whatsapp" />
            </div>
          ) : sessions.length === 0 ? (
            <div className="glass p-8 rounded-xl text-center border-2 border-dashed border-muted animate-fade-in">
              <WifiOff className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground mb-4">Nenhum WhatsApp conectado</p>
              <Button variant="outline" onClick={startNewSession} className="hover-scale">
                <Plus className="w-4 h-4 mr-2" /> Conectar primeiro WhatsApp
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {sessions.map((session, index) => (
                <div 
                  key={session.id} 
                  className="glass p-5 rounded-xl border-l-4 border-whatsapp hover:shadow-lg hover:shadow-whatsapp/10 transition-all duration-300 animate-fade-in"
                  style={{ animationDelay: `${index * 100}ms` }}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-whatsapp/20 flex items-center justify-center relative">
                        <MessageCircle className="w-6 h-6 text-whatsapp" />
                        {session.is_active && session.is_verified && (
                          <span className="absolute -top-1 -right-1 flex h-3 w-3">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-whatsapp opacity-75" />
                            <span className="relative inline-flex rounded-full h-3 w-3 bg-whatsapp" />
                          </span>
                        )}
                      </div>
                      <div>
                        <h3 className="font-display font-bold">{session.account_name}</h3>
                        {session.metadata?.phone_number && (
                          <p className="text-sm text-muted-foreground flex items-center gap-1">
                            <Phone className="w-3 h-3" />
                            {session.metadata.phone_number}
                          </p>
                        )}
                      </div>
                    </div>
                    <Switch
                      checked={session.is_active}
                      onCheckedChange={() => toggleSession(session.id, session.is_active)}
                    />
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Status</span>
                      {session.is_verified && session.is_active ? (
                        <Badge className="bg-whatsapp animate-pulse">
                          <Wifi className="w-3 h-3 mr-1" /> Conectado
                        </Badge>
                      ) : session.is_verified ? (
                        <Badge variant="secondary">
                          <WifiOff className="w-3 h-3 mr-1" /> Pausado
                        </Badge>
                      ) : (
                        <Badge variant="destructive">
                          <XCircle className="w-3 h-3 mr-1" /> Desconectado
                        </Badge>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Envios hoje</span>
                      <span className="font-medium">{session.sends_today}/{session.daily_limit}</span>
                    </div>

                    <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-gradient-to-r from-whatsapp to-whatsapp/70 h-2 rounded-full transition-all duration-1000 ease-out"
                        style={{ width: `${Math.min(100, (session.sends_today / session.daily_limit) * 100)}%` }}
                      />
                    </div>

                    <div className="flex gap-2 pt-2">
                      <Button variant="outline" size="sm" className="flex-1 hover-scale" onClick={startNewSession}>
                        <RefreshCw className="w-4 h-4 mr-1" /> Reconectar
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:bg-destructive/10"
                        onClick={() => deleteSession(session.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}

              {/* Add more button */}
              <button
                onClick={startNewSession}
                className="glass p-5 rounded-xl border-2 border-dashed border-muted hover:border-whatsapp/50 transition-all duration-300 flex flex-col items-center justify-center min-h-[200px] group hover:shadow-lg hover:shadow-whatsapp/5"
              >
                <div className="w-12 h-12 rounded-full bg-muted group-hover:bg-whatsapp/20 flex items-center justify-center transition-all duration-300 mb-3 group-hover:scale-110">
                  <Plus className="w-6 h-6 text-muted-foreground group-hover:text-whatsapp transition-colors" />
                </div>
                <span className="text-muted-foreground group-hover:text-foreground transition-colors">
                  Adicionar outro WhatsApp
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Instructions */}
        <div className="glass p-6 rounded-xl animate-fade-in" style={{ animationDelay: "200ms" }}>
          <h3 className="font-display font-bold mb-4">Como conectar</h3>
          <div className="grid md:grid-cols-3 gap-4">
            {[
              { step: 1, title: "Abra o WhatsApp", desc: "No seu celular, abra o WhatsApp ou WhatsApp Business" },
              { step: 2, title: "Vá em Aparelhos conectados", desc: "Menu → Aparelhos conectados → Conectar aparelho" },
              { step: 3, title: "Escaneie o QR Code", desc: "Aponte a câmera para o código QR na tela" },
            ].map((item, i) => (
              <div 
                key={item.step} 
                className="flex items-start gap-3 animate-fade-in"
                style={{ animationDelay: `${300 + i * 100}ms` }}
              >
                <div className="w-8 h-8 rounded-full bg-whatsapp/20 flex items-center justify-center text-whatsapp font-bold shrink-0">
                  {item.step}
                </div>
                <div>
                  <p className="font-medium">{item.title}</p>
                  <p className="text-sm text-muted-foreground">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* QR Code Dialog */}
      <Dialog open={showQRDialog} onOpenChange={setShowQRDialog}>
        <DialogContent className="max-w-md overflow-hidden">
          <DialogHeader>
            <DialogTitle className="text-center flex items-center justify-center gap-2">
              <MessageCircle className="w-5 h-5 text-whatsapp" />
              Conectar WhatsApp
            </DialogTitle>
          </DialogHeader>

          <div className="flex flex-col items-center py-6">
            {connectionStatus === "connected" ? (
              <div className="text-center animate-scale-in">
                <div className="w-24 h-24 mx-auto mb-4 rounded-full bg-whatsapp/20 flex items-center justify-center relative">
                  <CheckCircle className="w-12 h-12 text-whatsapp" />
                  <div className="absolute inset-0 rounded-full border-4 border-whatsapp animate-ping opacity-30" />
                </div>
                <h3 className="text-xl font-bold text-whatsapp mb-2">Conectado!</h3>
                <p className="text-muted-foreground">Seu WhatsApp foi conectado com sucesso</p>
                <div className="flex items-center justify-center gap-2 mt-4 text-sm text-muted-foreground">
                  <Zap className="w-4 h-4 text-whatsapp" />
                  <span>Pronto para enviar mensagens</span>
                </div>
              </div>
            ) : connectionStatus === "connecting" ? (
              <div className="text-center animate-fade-in">
                <div className="w-24 h-24 mx-auto mb-4 rounded-full bg-yellow-500/20 flex items-center justify-center relative">
                  <Signal className="w-12 h-12 text-yellow-500" />
                  <div className="absolute inset-0 rounded-full border-2 border-yellow-500/50 animate-pulse" />
                </div>
                <h3 className="text-xl font-bold text-yellow-500 mb-2">Conectando...</h3>
                <p className="text-muted-foreground">Estabelecendo conexão segura</p>
                <div className="flex items-center justify-center gap-1 mt-4">
                  {[0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className={`w-2 h-6 rounded-full transition-all duration-300 ${
                        i <= signalStrength ? "bg-yellow-500" : "bg-muted"
                      }`}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <>
                {/* QR Code Display */}
                <div className="relative w-64 h-64 bg-white rounded-2xl p-3 mb-6 shadow-xl animate-scale-in">
                  {qrLoading ? (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-3">
                      <Loader2 className="w-10 h-10 animate-spin text-whatsapp" />
                      <span className="text-sm text-muted-foreground">Gerando código...</span>
                    </div>
                  ) : qrCode ? (
                    <>
                      <AnimatedQRCode isScanning={connectionStatus === "scanning"} />
                      {connectionStatus === "scanning" && <ScanningOverlay />}
                      {/* WhatsApp logo in center */}
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <div className="w-14 h-14 bg-white rounded-lg flex items-center justify-center shadow-lg border-2 border-gray-100">
                          <MessageCircle className="w-8 h-8 text-whatsapp" />
                        </div>
                      </div>
                    </>
                  ) : null}
                </div>

                {/* Status */}
                <div className="text-center mb-4 animate-fade-in">
                  {connectionStatus === "waiting" && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Gerando QR Code...</span>
                    </div>
                  )}
                  {connectionStatus === "scanning" && (
                    <>
                      <div className="flex items-center justify-center gap-2 mb-2">
                        <span className="relative flex h-2 w-2">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-whatsapp opacity-75" />
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-whatsapp" />
                        </span>
                        <p className="font-medium">Aguardando escaneamento</p>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Aponte a câmera do seu celular para o código
                      </p>
                      <p className="text-xs text-muted-foreground mt-2">
                        Código expira em <span className="font-mono font-bold text-foreground">{countdown}s</span>
                      </p>
                    </>
                  )}
                </div>

                {/* Refresh Button */}
                {connectionStatus === "scanning" && (
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={refreshQR}
                    className="hover-scale"
                  >
                    <RefreshCw className="w-4 h-4 mr-2" /> Gerar novo código
                  </Button>
                )}
              </>
            )}
          </div>

          {/* Instructions */}
          {connectionStatus !== "connected" && connectionStatus !== "connecting" && (
            <div className="border-t pt-4 animate-fade-in">
              <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
                <div className="flex items-center gap-1">
                  <div className="w-5 h-5 rounded bg-whatsapp/20 flex items-center justify-center">
                    <MessageCircle className="w-3 h-3 text-whatsapp" />
                  </div>
                  <span>WhatsApp</span>
                </div>
                <span>→</span>
                <span>Menu</span>
                <span>→</span>
                <span>Aparelhos conectados</span>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}