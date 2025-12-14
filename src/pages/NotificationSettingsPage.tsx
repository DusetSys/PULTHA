import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { 
  Bell, 
  MessageSquare, 
  Search, 
  Rocket, 
  AlertTriangle,
  Shield,
  Save,
  Loader2
} from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface NotificationPreferences {
  push_enabled: boolean;
  campaign_alerts: boolean;
  campaign_completed: boolean;
  campaign_failed: boolean;
  keyword_mentions: boolean;
  proxy_alerts: boolean;
  system_alerts: boolean;
  rate_limit_warnings: boolean;
}

const defaultPreferences: NotificationPreferences = {
  push_enabled: true,
  campaign_alerts: true,
  campaign_completed: true,
  campaign_failed: true,
  keyword_mentions: true,
  proxy_alerts: true,
  system_alerts: true,
  rate_limit_warnings: true,
};

export default function NotificationSettingsPage() {
  const { user } = useAuth();
  const [preferences, setPreferences] = useState<NotificationPreferences>(defaultPreferences);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pushPermission, setPushPermission] = useState<NotificationPermission>("default");

  useEffect(() => {
    if (user) {
      loadPreferences();
      checkPushPermission();
    }
  }, [user]);

  const checkPushPermission = () => {
    if ("Notification" in window) {
      setPushPermission(Notification.permission);
    }
  };

  const loadPreferences = async () => {
    try {
      // Load from localStorage for now (could be moved to Supabase later)
      const stored = localStorage.getItem(`notification_prefs_${user?.id}`);
      if (stored) {
        setPreferences(JSON.parse(stored));
      }
    } catch (error) {
      console.error("Error loading preferences:", error);
    } finally {
      setLoading(false);
    }
  };

  const savePreferences = async () => {
    setSaving(true);
    try {
      localStorage.setItem(`notification_prefs_${user?.id}`, JSON.stringify(preferences));
      toast({
        title: "Preferências salvas",
        description: "Suas configurações de notificação foram atualizadas.",
      });
    } catch (error) {
      toast({
        title: "Erro ao salvar",
        description: "Não foi possível salvar suas preferências.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const requestPushPermission = async () => {
    if ("Notification" in window) {
      const permission = await Notification.requestPermission();
      setPushPermission(permission);
      if (permission === "granted") {
        setPreferences((prev) => ({ ...prev, push_enabled: true }));
        toast({
          title: "Notificações ativadas",
          description: "Você receberá alertas push do sistema.",
        });
      } else {
        toast({
          title: "Permissão negada",
          description: "Você não receberá notificações push.",
          variant: "destructive",
        });
      }
    }
  };

  const updatePreference = (key: keyof NotificationPreferences, value: boolean) => {
    setPreferences((prev) => ({ ...prev, [key]: value }));
  };

  if (loading) {
    return (
      <DashboardLayout title="Configurações de Notificações" description="Personalize seus alertas">
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout 
      title="Configurações de Notificações" 
      description="Personalize quais alertas você deseja receber"
    >
      <div className="space-y-6 max-w-2xl">
        {/* Push Notifications */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              Notificações Push
            </CardTitle>
            <CardDescription>
              Receba alertas em tempo real no seu navegador ou dispositivo
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {pushPermission === "default" && (
              <div className="p-4 bg-muted rounded-lg">
                <p className="text-sm text-muted-foreground mb-3">
                  Ative as notificações push para receber alertas mesmo quando não estiver na página.
                </p>
                <Button onClick={requestPushPermission}>
                  <Bell className="h-4 w-4 mr-2" />
                  Ativar Notificações Push
                </Button>
              </div>
            )}
            {pushPermission === "granted" && (
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Notificações Push Ativadas</Label>
                  <p className="text-sm text-muted-foreground">
                    Você receberá alertas no navegador
                  </p>
                </div>
                <Switch
                  checked={preferences.push_enabled}
                  onCheckedChange={(checked) => updatePreference("push_enabled", checked)}
                />
              </div>
            )}
            {pushPermission === "denied" && (
              <div className="p-4 bg-destructive/10 rounded-lg">
                <p className="text-sm text-destructive">
                  Notificações push foram bloqueadas. Para ativá-las, acesse as configurações do seu navegador.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Campaign Alerts */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Rocket className="h-5 w-5" />
              Alertas de Campanhas
            </CardTitle>
            <CardDescription>
              Notificações sobre o progresso e status das suas campanhas
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Campanha Iniciada</Label>
                <p className="text-sm text-muted-foreground">
                  Receber alerta quando uma campanha começar
                </p>
              </div>
              <Switch
                checked={preferences.campaign_alerts}
                onCheckedChange={(checked) => updatePreference("campaign_alerts", checked)}
              />
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Campanha Concluída</Label>
                <p className="text-sm text-muted-foreground">
                  Receber alerta quando uma campanha terminar com sucesso
                </p>
              </div>
              <Switch
                checked={preferences.campaign_completed}
                onCheckedChange={(checked) => updatePreference("campaign_completed", checked)}
              />
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Campanha com Falhas</Label>
                <p className="text-sm text-muted-foreground">
                  Receber alerta quando uma campanha tiver erros
                </p>
              </div>
              <Switch
                checked={preferences.campaign_failed}
                onCheckedChange={(checked) => updatePreference("campaign_failed", checked)}
              />
            </div>
          </CardContent>
        </Card>

        {/* Keyword Mentions */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Search className="h-5 w-5" />
              Menções de Palavras-chave
            </CardTitle>
            <CardDescription>
              Alertas quando suas palavras-chave monitoradas forem encontradas
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Novas Menções</Label>
                <p className="text-sm text-muted-foreground">
                  Receber alerta quando uma nova menção for encontrada
                </p>
              </div>
              <Switch
                checked={preferences.keyword_mentions}
                onCheckedChange={(checked) => updatePreference("keyword_mentions", checked)}
              />
            </div>
          </CardContent>
        </Card>

        {/* System Alerts */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Alertas do Sistema
            </CardTitle>
            <CardDescription>
              Notificações sobre proxies, limites e status do sistema
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Alertas de Proxy</Label>
                <p className="text-sm text-muted-foreground">
                  Receber alerta quando proxies ficarem offline ou com alta latência
                </p>
              </div>
              <Switch
                checked={preferences.proxy_alerts}
                onCheckedChange={(checked) => updatePreference("proxy_alerts", checked)}
              />
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Avisos de Rate Limit</Label>
                <p className="text-sm text-muted-foreground">
                  Receber alerta quando atingir limites de envio
                </p>
              </div>
              <Switch
                checked={preferences.rate_limit_warnings}
                onCheckedChange={(checked) => updatePreference("rate_limit_warnings", checked)}
              />
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Alertas Gerais</Label>
                <p className="text-sm text-muted-foreground">
                  Outras notificações importantes do sistema
                </p>
              </div>
              <Switch
                checked={preferences.system_alerts}
                onCheckedChange={(checked) => updatePreference("system_alerts", checked)}
              />
            </div>
          </CardContent>
        </Card>

        {/* Save Button */}
        <div className="flex justify-end">
          <Button onClick={savePreferences} disabled={saving} size="lg">
            {saving ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            Salvar Preferências
          </Button>
        </div>
      </div>
    </DashboardLayout>
  );
}
