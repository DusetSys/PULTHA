import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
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

export default function SocialAccountsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [sessions, setSessions] = useState<WhatsAppSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [showQRDialog, setShowQRDialog] = useState(false);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<"waiting" | "scanning" | "connected" | "error">("waiting");

  useEffect(() => {
    if (user) fetchSessions();
  }, [user]);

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
    
    // Generate a mock QR code (in production, this would come from a WhatsApp Web integration service)
    await new Promise(r => setTimeout(r, 1500));
    
    // Generate QR code data (simulated)
    const qrData = `BADARO-WA-${Date.now()}-${Math.random().toString(36).substring(7)}`;
    setQrCode(qrData);
    setQrLoading(false);
    setConnectionStatus("scanning");
    
    // Simulate waiting for scan
    simulateConnection();
  };

  const simulateConnection = async () => {
    // In production, this would poll a backend service for connection status
    await new Promise(r => setTimeout(r, 8000));
    
    // Simulate successful connection
    if (connectionStatus === "scanning") {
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
        toast({ title: "WhatsApp conectado com sucesso!" });
        fetchSessions();
        setTimeout(() => setShowQRDialog(false), 2000);
      }
    }
  };

  const refreshQR = () => {
    setQrLoading(true);
    setConnectionStatus("waiting");
    setTimeout(() => {
      const qrData = `BADARO-WA-${Date.now()}-${Math.random().toString(36).substring(7)}`;
      setQrCode(qrData);
      setQrLoading(false);
      setConnectionStatus("scanning");
    }, 1000);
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

  return (
    <DashboardLayout
      title="WhatsApp"
      description="Conecte seu WhatsApp para enviar mensagens"
    >
      <div className="space-y-6">
        {/* Hero Section */}
        <div className="glass p-8 rounded-2xl text-center">
          <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-gradient-to-br from-whatsapp to-whatsapp/70 flex items-center justify-center">
            <MessageCircle className="w-10 h-10 text-white" />
          </div>
          <h2 className="text-2xl font-display font-bold mb-2">Conecte seu WhatsApp</h2>
          <p className="text-muted-foreground mb-6 max-w-md mx-auto">
            Escaneie o QR Code com seu celular para conectar sua conta WhatsApp. 
            Funciona com WhatsApp normal ou Business.
          </p>
          <Button variant="whatsapp" size="lg" onClick={startNewSession}>
            <QrCode className="w-5 h-5 mr-2" /> Conectar WhatsApp
          </Button>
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
            <div className="glass p-8 rounded-xl text-center border-2 border-dashed border-muted">
              <WifiOff className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground mb-4">Nenhum WhatsApp conectado</p>
              <Button variant="outline" onClick={startNewSession}>
                <Plus className="w-4 h-4 mr-2" /> Conectar primeiro WhatsApp
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {sessions.map((session) => (
                <div key={session.id} className="glass p-5 rounded-xl border-l-4 border-whatsapp">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-whatsapp/20 flex items-center justify-center">
                        <MessageCircle className="w-6 h-6 text-whatsapp" />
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
                        <Badge className="bg-whatsapp">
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

                    <div className="w-full bg-muted rounded-full h-2">
                      <div
                        className="bg-whatsapp h-2 rounded-full transition-all"
                        style={{ width: `${Math.min(100, (session.sends_today / session.daily_limit) * 100)}%` }}
                      />
                    </div>

                    <div className="flex gap-2 pt-2">
                      <Button variant="outline" size="sm" className="flex-1" onClick={startNewSession}>
                        <RefreshCw className="w-4 h-4 mr-1" /> Reconectar
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive"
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
                className="glass p-5 rounded-xl border-2 border-dashed border-muted hover:border-whatsapp/50 transition-colors flex flex-col items-center justify-center min-h-[200px] group"
              >
                <div className="w-12 h-12 rounded-full bg-muted group-hover:bg-whatsapp/20 flex items-center justify-center transition-colors mb-3">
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
        <div className="glass p-6 rounded-xl">
          <h3 className="font-display font-bold mb-4">Como conectar</h3>
          <div className="grid md:grid-cols-3 gap-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-whatsapp/20 flex items-center justify-center text-whatsapp font-bold shrink-0">
                1
              </div>
              <div>
                <p className="font-medium">Abra o WhatsApp</p>
                <p className="text-sm text-muted-foreground">No seu celular, abra o WhatsApp ou WhatsApp Business</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-whatsapp/20 flex items-center justify-center text-whatsapp font-bold shrink-0">
                2
              </div>
              <div>
                <p className="font-medium">Vá em Aparelhos conectados</p>
                <p className="text-sm text-muted-foreground">Menu → Aparelhos conectados → Conectar aparelho</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-whatsapp/20 flex items-center justify-center text-whatsapp font-bold shrink-0">
                3
              </div>
              <div>
                <p className="font-medium">Escaneie o QR Code</p>
                <p className="text-sm text-muted-foreground">Aponte a câmera para o código QR na tela</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* QR Code Dialog */}
      <Dialog open={showQRDialog} onOpenChange={setShowQRDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-center flex items-center justify-center gap-2">
              <MessageCircle className="w-5 h-5 text-whatsapp" />
              Conectar WhatsApp
            </DialogTitle>
          </DialogHeader>

          <div className="flex flex-col items-center py-6">
            {connectionStatus === "connected" ? (
              <div className="text-center">
                <div className="w-24 h-24 mx-auto mb-4 rounded-full bg-whatsapp/20 flex items-center justify-center">
                  <CheckCircle className="w-12 h-12 text-whatsapp" />
                </div>
                <h3 className="text-xl font-bold text-whatsapp mb-2">Conectado!</h3>
                <p className="text-muted-foreground">Seu WhatsApp foi conectado com sucesso</p>
              </div>
            ) : (
              <>
                {/* QR Code Display */}
                <div className="relative w-64 h-64 bg-white rounded-2xl p-4 mb-6">
                  {qrLoading ? (
                    <div className="w-full h-full flex items-center justify-center">
                      <Loader2 className="w-12 h-12 animate-spin text-whatsapp" />
                    </div>
                  ) : qrCode ? (
                    <div className="w-full h-full flex items-center justify-center">
                      {/* Simulated QR Code Pattern */}
                      <div className="grid grid-cols-8 gap-1 w-full h-full p-2">
                        {Array.from({ length: 64 }).map((_, i) => (
                          <div
                            key={i}
                            className={`rounded-sm ${
                              Math.random() > 0.5 ? "bg-black" : "bg-white"
                            }`}
                          />
                        ))}
                      </div>
                      {/* WhatsApp logo in center */}
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-14 h-14 bg-white rounded-lg flex items-center justify-center shadow-lg">
                          <MessageCircle className="w-8 h-8 text-whatsapp" />
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>

                {/* Status */}
                <div className="text-center mb-4">
                  {connectionStatus === "waiting" && (
                    <p className="text-muted-foreground">Gerando QR Code...</p>
                  )}
                  {connectionStatus === "scanning" && (
                    <>
                      <p className="font-medium mb-1">Escaneie o QR Code</p>
                      <p className="text-sm text-muted-foreground">
                        Aponte a câmera do seu celular para a tela
                      </p>
                    </>
                  )}
                </div>

                {/* Refresh Button */}
                {connectionStatus === "scanning" && (
                  <Button variant="outline" size="sm" onClick={refreshQR}>
                    <RefreshCw className="w-4 h-4 mr-2" /> Gerar novo código
                  </Button>
                )}
              </>
            )}
          </div>

          {/* Instructions */}
          {connectionStatus !== "connected" && (
            <div className="border-t pt-4">
              <p className="text-xs text-center text-muted-foreground">
                No WhatsApp, vá em <strong>Menu → Aparelhos conectados</strong> e escaneie este código
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
