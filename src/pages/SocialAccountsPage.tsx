import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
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

export default function SocialAccountsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<WhatsAppSession[]>([]);
  const [loading, setLoading] = useState(true);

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

  // Redirecionar para a página de conexão real do WhatsApp
  const startNewSession = () => {
    navigate("/whatsapp/connect");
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

    </DashboardLayout>
  );
}