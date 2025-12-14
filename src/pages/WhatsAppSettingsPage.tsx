import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import DashboardLayout from "@/components/DashboardLayout";
import WhatsAppUsageCharts from "@/components/WhatsAppUsageCharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  MessageCircle,
  Settings2,
  Gauge,
  Clock,
  Save,
  Loader2,
  Phone,
  AlertTriangle,
  CheckCircle,
  ArrowLeft,
  Zap,
  Shield,
  Timer,
  TrendingUp,
  BarChart3,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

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

interface SessionSettings {
  account_name: string;
  daily_limit: number;
  hourly_limit: number;
  delay_between_messages: number;
  is_active: boolean;
}

export default function WhatsAppSettingsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<WhatsAppSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [selectedSession, setSelectedSession] = useState<WhatsAppSession | null>(null);
  const [settings, setSettings] = useState<SessionSettings>({
    account_name: "",
    daily_limit: 500,
    hourly_limit: 60,
    delay_between_messages: 3,
    is_active: true,
  });
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);

  useEffect(() => {
    if (user) fetchSessions();
  }, [user]);

  // Check for 80% limit alerts
  useEffect(() => {
    sessions.forEach((session) => {
      const dailyUsage = (session.sends_today / session.daily_limit) * 100;
      const hourlyUsage = (session.sends_this_hour / session.hourly_limit) * 100;
      
      if (dailyUsage >= 80 && dailyUsage < 100) {
        toast({
          title: `⚠️ Alerta de Limite - ${session.account_name}`,
          description: `${Math.round(dailyUsage)}% do limite diário atingido (${session.sends_today}/${session.daily_limit})`,
          variant: "destructive",
        });
      }
      
      if (hourlyUsage >= 80 && hourlyUsage < 100) {
        toast({
          title: `⚠️ Limite por Hora - ${session.account_name}`,
          description: `${Math.round(hourlyUsage)}% do limite horário atingido`,
        });
      }
    });
  }, [sessions]);

  const fetchSessions = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("social_accounts")
      .select("*")
      .eq("platform", "whatsapp")
      .order("created_at", { ascending: false });

    if (data) {
      setSessions(
        data.map((s) => ({
          ...s,
          metadata: s.metadata as WhatsAppSession["metadata"],
        }))
      );
    }
    if (error) console.error(error);
    setLoading(false);
  };

  const openSettings = (session: WhatsAppSession) => {
    setSelectedSession(session);
    setSettings({
      account_name: session.account_name,
      daily_limit: session.daily_limit,
      hourly_limit: session.hourly_limit,
      delay_between_messages: 3, // Default, as it's not stored per session
      is_active: session.is_active,
    });
  };

  const saveSettings = async () => {
    if (!selectedSession) return;

    setSaving(selectedSession.id);

    const { error } = await supabase
      .from("social_accounts")
      .update({
        account_name: settings.account_name,
        daily_limit: settings.daily_limit,
        hourly_limit: settings.hourly_limit,
        is_active: settings.is_active,
      })
      .eq("id", selectedSession.id);

    if (!error) {
      toast({
        title: "Configurações salvas!",
        description: `Limites atualizados para ${settings.account_name}`,
      });
      fetchSessions();
      setSelectedSession(null);
    } else {
      toast({
        title: "Erro ao salvar",
        description: error.message,
        variant: "destructive",
      });
    }

    setSaving(null);
  };

  const resetDailyCounter = async (sessionId: string) => {
    const { error } = await supabase
      .from("social_accounts")
      .update({
        sends_today: 0,
        sends_this_hour: 0,
        last_day_reset: new Date().toISOString(),
        last_hour_reset: new Date().toISOString(),
      })
      .eq("id", sessionId);

    if (!error) {
      toast({ title: "Contadores resetados!" });
      fetchSessions();
      setShowConfirmDialog(false);
    }
  };

  const getUsagePercentage = (current: number, max: number) => {
    return Math.min(100, Math.round((current / max) * 100));
  };

  const getUsageColor = (percentage: number) => {
    if (percentage >= 90) return "text-destructive";
    if (percentage >= 70) return "text-yellow-500";
    return "text-whatsapp";
  };

  return (
    <DashboardLayout
      title="Configurações WhatsApp"
      description="Ajuste limites de envio e configurações das suas sessões"
    >
      <div className="space-y-6 animate-fade-in">
        {/* Back Button */}
        <Button
          variant="ghost"
          onClick={() => navigate("/accounts")}
          className="hover-scale"
        >
          <ArrowLeft className="w-4 h-4 mr-2" /> Voltar para Sessões
        </Button>

        {/* Overview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="glass border-l-4 border-whatsapp">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-whatsapp" />
                Sessões Ativas
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-whatsapp">
                {sessions.filter((s) => s.is_active).length}
              </div>
              <p className="text-xs text-muted-foreground">
                de {sessions.length} total
              </p>
            </CardContent>
          </Card>

          <Card className="glass border-l-4 border-blue-500">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-blue-500" />
                Envios Hoje
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-blue-500">
                {sessions.reduce((acc, s) => acc + s.sends_today, 0)}
              </div>
              <p className="text-xs text-muted-foreground">
                Limite total: {sessions.reduce((acc, s) => acc + s.daily_limit, 0)}
              </p>
            </CardContent>
          </Card>

          <Card className="glass border-l-4 border-purple-500">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Shield className="w-4 h-4 text-purple-500" />
                Proteção
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-purple-500">Ativa</div>
              <p className="text-xs text-muted-foreground">
                Limites anti-ban configurados
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Usage Charts Section */}
        <div>
          <h3 className="font-display font-bold text-lg mb-4 flex items-center gap-2">
            <BarChart3 className="w-5 h-5" /> Histórico de Uso
          </h3>
          <WhatsAppUsageCharts sessions={sessions} />
        </div>

        {/* Sessions List */}
        <div>
          <h3 className="font-display font-bold text-lg mb-4 flex items-center gap-2">
            <Settings2 className="w-5 h-5" /> Configurações por Sessão
          </h3>

          {loading ? (
            <div className="text-center py-8">
              <Loader2 className="w-8 h-8 mx-auto animate-spin text-whatsapp" />
            </div>
          ) : sessions.length === 0 ? (
            <Card className="glass text-center py-12">
              <MessageCircle className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground mb-4">
                Nenhuma sessão WhatsApp encontrada
              </p>
              <Button variant="whatsapp" onClick={() => navigate("/accounts")}>
                Conectar WhatsApp
              </Button>
            </Card>
          ) : (
            <div className="grid gap-4">
              {sessions.map((session, index) => {
                const dailyUsage = getUsagePercentage(
                  session.sends_today,
                  session.daily_limit
                );
                const hourlyUsage = getUsagePercentage(
                  session.sends_this_hour,
                  session.hourly_limit
                );

                return (
                  <Card
                    key={session.id}
                    className="glass hover:shadow-lg transition-all duration-300 animate-fade-in"
                    style={{ animationDelay: `${index * 100}ms` }}
                  >
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-full bg-whatsapp/20 flex items-center justify-center relative">
                            <MessageCircle className="w-6 h-6 text-whatsapp" />
                            {session.is_active && (
                              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-whatsapp opacity-75" />
                                <span className="relative inline-flex rounded-full h-3 w-3 bg-whatsapp" />
                              </span>
                            )}
                          </div>
                          <div>
                            <CardTitle className="text-lg">
                              {session.account_name}
                            </CardTitle>
                            <CardDescription className="flex items-center gap-1">
                              <Phone className="w-3 h-3" />
                              {session.metadata?.phone_number || "Número oculto"}
                            </CardDescription>
                          </div>
                        </div>
                        <Badge
                          variant={session.is_active ? "default" : "secondary"}
                          className={session.is_active ? "bg-whatsapp" : ""}
                        >
                          {session.is_active ? "Ativo" : "Pausado"}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {/* Usage Stats */}
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground flex items-center gap-1">
                              <Clock className="w-3 h-3" /> Diário
                            </span>
                            <span className={getUsageColor(dailyUsage)}>
                              {session.sends_today}/{session.daily_limit}
                            </span>
                          </div>
                          <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                            <div
                              className={`h-2 rounded-full transition-all duration-500 ${
                                dailyUsage >= 90
                                  ? "bg-destructive"
                                  : dailyUsage >= 70
                                  ? "bg-yellow-500"
                                  : "bg-whatsapp"
                              }`}
                              style={{ width: `${dailyUsage}%` }}
                            />
                          </div>
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground flex items-center gap-1">
                              <Timer className="w-3 h-3" /> Por Hora
                            </span>
                            <span className={getUsageColor(hourlyUsage)}>
                              {session.sends_this_hour}/{session.hourly_limit}
                            </span>
                          </div>
                          <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                            <div
                              className={`h-2 rounded-full transition-all duration-500 ${
                                hourlyUsage >= 90
                                  ? "bg-destructive"
                                  : hourlyUsage >= 70
                                  ? "bg-yellow-500"
                                  : "bg-whatsapp"
                              }`}
                              style={{ width: `${hourlyUsage}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Quick Info */}
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <div className="flex items-center gap-1">
                          <Gauge className="w-3 h-3" />
                          <span>Limite: {session.daily_limit}/dia</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Zap className="w-3 h-3" />
                          <span>{session.hourly_limit}/hora</span>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex gap-2 pt-2">
                        <Button
                          variant="outline"
                          className="flex-1 hover-scale"
                          onClick={() => openSettings(session)}
                        >
                          <Settings2 className="w-4 h-4 mr-2" /> Configurar
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setSelectedSession(session);
                            setShowConfirmDialog(true);
                          }}
                          title="Resetar contadores"
                        >
                          <Clock className="w-4 h-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Tips Section */}
        <Card className="glass border-yellow-500/30 bg-yellow-500/5">
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-yellow-500" />
              Dicas para Evitar Bloqueios
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="text-sm text-muted-foreground space-y-2">
              <li className="flex items-start gap-2">
                <CheckCircle className="w-4 h-4 text-whatsapp shrink-0 mt-0.5" />
                <span>
                  Mantenha o limite diário abaixo de 500 mensagens para contas novas
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle className="w-4 h-4 text-whatsapp shrink-0 mt-0.5" />
                <span>
                  Use intervalos de pelo menos 3 segundos entre mensagens
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle className="w-4 h-4 text-whatsapp shrink-0 mt-0.5" />
                <span>
                  Evite enviar mais de 60 mensagens por hora para reduzir suspeitas
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle className="w-4 h-4 text-whatsapp shrink-0 mt-0.5" />
                <span>
                  Varie o conteúdo das mensagens para parecer mais natural
                </span>
              </li>
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* Settings Dialog */}
      <Dialog
        open={!!selectedSession && !showConfirmDialog}
        onOpenChange={() => setSelectedSession(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings2 className="w-5 h-5 text-whatsapp" />
              Configurações de {settings.account_name}
            </DialogTitle>
            <DialogDescription>
              Ajuste os limites de envio para esta sessão
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 py-4">
            {/* Account Name */}
            <div className="space-y-2">
              <Label htmlFor="account_name">Nome da Sessão</Label>
              <Input
                id="account_name"
                value={settings.account_name}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, account_name: e.target.value }))
                }
                placeholder="WhatsApp 1"
              />
            </div>

            {/* Daily Limit */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-muted-foreground" />
                  Limite Diário
                </Label>
                <span className="text-sm font-mono font-bold text-whatsapp">
                  {settings.daily_limit}
                </span>
              </div>
              <Slider
                value={[settings.daily_limit]}
                onValueChange={([value]) =>
                  setSettings((s) => ({ ...s, daily_limit: value }))
                }
                min={50}
                max={1000}
                step={10}
                className="[&_[role=slider]]:bg-whatsapp"
              />
              <p className="text-xs text-muted-foreground">
                Máximo de mensagens por dia (recomendado: 300-500)
              </p>
            </div>

            {/* Hourly Limit */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="flex items-center gap-2">
                  <Timer className="w-4 h-4 text-muted-foreground" />
                  Limite por Hora
                </Label>
                <span className="text-sm font-mono font-bold text-whatsapp">
                  {settings.hourly_limit}
                </span>
              </div>
              <Slider
                value={[settings.hourly_limit]}
                onValueChange={([value]) =>
                  setSettings((s) => ({ ...s, hourly_limit: value }))
                }
                min={10}
                max={120}
                step={5}
                className="[&_[role=slider]]:bg-whatsapp"
              />
              <p className="text-xs text-muted-foreground">
                Máximo de mensagens por hora (recomendado: 40-60)
              </p>
            </div>

            {/* Delay Between Messages */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="flex items-center gap-2">
                  <Gauge className="w-4 h-4 text-muted-foreground" />
                  Intervalo entre Mensagens
                </Label>
                <span className="text-sm font-mono font-bold text-whatsapp">
                  {settings.delay_between_messages}s
                </span>
              </div>
              <Slider
                value={[settings.delay_between_messages]}
                onValueChange={([value]) =>
                  setSettings((s) => ({ ...s, delay_between_messages: value }))
                }
                min={1}
                max={30}
                step={1}
                className="[&_[role=slider]]:bg-whatsapp"
              />
              <p className="text-xs text-muted-foreground">
                Segundos de espera entre cada mensagem (recomendado: 3-5s)
              </p>
            </div>

            {/* Active Switch */}
            <div className="flex items-center justify-between py-2">
              <div className="space-y-0.5">
                <Label>Sessão Ativa</Label>
                <p className="text-xs text-muted-foreground">
                  Desative para pausar temporariamente
                </p>
              </div>
              <Switch
                checked={settings.is_active}
                onCheckedChange={(checked) =>
                  setSettings((s) => ({ ...s, is_active: checked }))
                }
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedSession(null)}>
              Cancelar
            </Button>
            <Button
              variant="whatsapp"
              onClick={saveSettings}
              disabled={!!saving}
              className="hover-scale"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-2" />
              )}
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm Reset Dialog */}
      <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-yellow-500" />
              Resetar Contadores
            </DialogTitle>
            <DialogDescription>
              Isso irá zerar os contadores de envio de hoje e desta hora para{" "}
              <strong>{selectedSession?.account_name}</strong>. Use apenas se
              necessário.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowConfirmDialog(false)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={() =>
                selectedSession && resetDailyCounter(selectedSession.id)
              }
            >
              Resetar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
