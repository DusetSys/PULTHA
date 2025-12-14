import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Bell, Mail, Clock, AlertTriangle, Loader2, Save, RotateCcw, Timer } from "lucide-react";

interface AlertConfig {
  id?: string;
  enabled: boolean;
  alert_on_offline: boolean;
  alert_on_high_latency: boolean;
  latency_threshold_ms: number;
  email_alerts: boolean;
  notification_alerts: boolean;
}

interface RotationConfig {
  id?: string;
  enabled: boolean;
  interval_minutes: number;
  last_rotation_at: string | null;
  next_rotation_at: string | null;
}

export default function ProxyAlertSettings() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [alertConfig, setAlertConfig] = useState<AlertConfig>({
    enabled: true,
    alert_on_offline: true,
    alert_on_high_latency: true,
    latency_threshold_ms: 2000,
    email_alerts: true,
    notification_alerts: true,
  });

  const [rotationConfig, setRotationConfig] = useState<RotationConfig>({
    enabled: false,
    interval_minutes: 30,
    last_rotation_at: null,
    next_rotation_at: null,
  });

  useEffect(() => {
    if (user) {
      fetchConfigs();
    }
  }, [user]);

  const fetchConfigs = async () => {
    setLoading(true);
    
    const [alertRes, rotationRes] = await Promise.all([
      supabase
        .from("proxy_alert_configs")
        .select("*")
        .eq("user_id", user?.id)
        .single(),
      supabase
        .from("proxy_rotation_configs")
        .select("*")
        .eq("user_id", user?.id)
        .single(),
    ]);

    if (alertRes.data) {
      setAlertConfig(alertRes.data);
    }

    if (rotationRes.data) {
      setRotationConfig(rotationRes.data);
    }

    setLoading(false);
  };

  const saveAlertConfig = async () => {
    setSaving(true);
    try {
      const data = {
        user_id: user?.id,
        ...alertConfig,
      };

      if (alertConfig.id) {
        await supabase
          .from("proxy_alert_configs")
          .update(data)
          .eq("id", alertConfig.id);
      } else {
        await supabase
          .from("proxy_alert_configs")
          .insert(data);
      }

      toast({ title: "Configurações de alerta salvas!" });
      fetchConfigs();
    } catch (error) {
      toast({ title: "Erro ao salvar", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const saveRotationConfig = async () => {
    setSaving(true);
    try {
      const nextRotation = rotationConfig.enabled
        ? new Date(Date.now() + rotationConfig.interval_minutes * 60 * 1000).toISOString()
        : null;

      const data = {
        user_id: user?.id,
        enabled: rotationConfig.enabled,
        interval_minutes: rotationConfig.interval_minutes,
        next_rotation_at: nextRotation,
      };

      if (rotationConfig.id) {
        await supabase
          .from("proxy_rotation_configs")
          .update(data)
          .eq("id", rotationConfig.id);
      } else {
        await supabase
          .from("proxy_rotation_configs")
          .insert(data);
      }

      toast({ 
        title: rotationConfig.enabled 
          ? `Rotação automática ativada! Próxima em ${rotationConfig.interval_minutes} min` 
          : "Rotação automática desativada"
      });
      fetchConfigs();
    } catch (error) {
      toast({ title: "Erro ao salvar", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Alert Configuration */}
      <Card className="glass">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-yellow-500" />
            Configurações de Alertas
          </CardTitle>
          <CardDescription>
            Configure quando e como você quer ser notificado sobre problemas com proxies
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div>
              <p className="font-medium">Alertas Ativados</p>
              <p className="text-sm text-muted-foreground">
                Receber notificações sobre problemas
              </p>
            </div>
            <Switch
              checked={alertConfig.enabled}
              onCheckedChange={(enabled) => setAlertConfig({ ...alertConfig, enabled })}
            />
          </div>

          {alertConfig.enabled && (
            <div className="space-y-4 p-4 border rounded-lg bg-muted/30">
              {/* Alert Types */}
              <div className="space-y-4">
                <h4 className="font-medium text-sm">Tipos de Alerta</h4>
                
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-destructive" />
                    <span>Proxy Offline</span>
                  </div>
                  <Switch
                    checked={alertConfig.alert_on_offline}
                    onCheckedChange={(v) => setAlertConfig({ ...alertConfig, alert_on_offline: v })}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-yellow-500" />
                    <span>Latência Alta</span>
                  </div>
                  <Switch
                    checked={alertConfig.alert_on_high_latency}
                    onCheckedChange={(v) => setAlertConfig({ ...alertConfig, alert_on_high_latency: v })}
                  />
                </div>

                {alertConfig.alert_on_high_latency && (
                  <div className="space-y-2">
                    <Label>Limite de Latência (ms)</Label>
                    <Input
                      type="number"
                      value={alertConfig.latency_threshold_ms}
                      onChange={(e) => setAlertConfig({ 
                        ...alertConfig, 
                        latency_threshold_ms: parseInt(e.target.value) || 2000 
                      })}
                    />
                    <p className="text-xs text-muted-foreground">
                      Alertar quando latência ultrapassar este valor
                    </p>
                  </div>
                )}
              </div>

              {/* Notification Channels */}
              <div className="space-y-4 pt-4 border-t">
                <h4 className="font-medium text-sm">Canais de Notificação</h4>
                
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-blue-500" />
                    <span>Notificações no Sistema</span>
                  </div>
                  <Switch
                    checked={alertConfig.notification_alerts}
                    onCheckedChange={(v) => setAlertConfig({ ...alertConfig, notification_alerts: v })}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-green-500" />
                    <span>Alertas por Email</span>
                  </div>
                  <Switch
                    checked={alertConfig.email_alerts}
                    onCheckedChange={(v) => setAlertConfig({ ...alertConfig, email_alerts: v })}
                  />
                </div>
              </div>
            </div>
          )}

          <Button onClick={saveAlertConfig} disabled={saving}>
            {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            Salvar Configurações de Alerta
          </Button>
        </CardContent>
      </Card>

      {/* Rotation Configuration */}
      <Card className="glass">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <RotateCcw className="w-5 h-5 text-purple-500" />
            Rotação Automática com Cron Job
          </CardTitle>
          <CardDescription>
            Configure a rotação automática de proxies via cron job
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div>
              <p className="font-medium">Rotação Automática</p>
              <p className="text-sm text-muted-foreground">
                Rotacionar proxies automaticamente em intervalos regulares
              </p>
            </div>
            <Switch
              checked={rotationConfig.enabled}
              onCheckedChange={(enabled) => setRotationConfig({ ...rotationConfig, enabled })}
            />
          </div>

          {rotationConfig.enabled && (
            <div className="space-y-4 p-4 border rounded-lg bg-muted/30">
              <div className="space-y-2">
                <Label>Intervalo de Rotação</Label>
                <Select
                  value={rotationConfig.interval_minutes.toString()}
                  onValueChange={(v) => setRotationConfig({ 
                    ...rotationConfig, 
                    interval_minutes: parseInt(v) 
                  })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="5">5 minutos</SelectItem>
                    <SelectItem value="10">10 minutos</SelectItem>
                    <SelectItem value="15">15 minutos</SelectItem>
                    <SelectItem value="30">30 minutos</SelectItem>
                    <SelectItem value="60">1 hora</SelectItem>
                    <SelectItem value="120">2 horas</SelectItem>
                    <SelectItem value="360">6 horas</SelectItem>
                    <SelectItem value="720">12 horas</SelectItem>
                    <SelectItem value="1440">24 horas</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {rotationConfig.last_rotation_at && (
                <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg">
                  <Timer className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">
                    Última rotação: {new Date(rotationConfig.last_rotation_at).toLocaleString()}
                  </span>
                </div>
              )}

              {rotationConfig.next_rotation_at && (
                <div className="flex items-center gap-2 p-3 bg-green-500/10 border border-green-500/30 rounded-lg">
                  <Timer className="w-4 h-4 text-green-500" />
                  <span className="text-sm text-green-500">
                    Próxima rotação: {new Date(rotationConfig.next_rotation_at).toLocaleString()}
                  </span>
                </div>
              )}

              <div className="p-3 bg-blue-500/10 border border-blue-500/30 rounded-lg">
                <p className="text-sm text-blue-500">
                  <strong>Cron Job Configurado:</strong> O sistema executará a rotação automaticamente
                  a cada {rotationConfig.interval_minutes} minutos usando a edge function "proxy-rotation".
                </p>
              </div>
            </div>
          )}

          <Button onClick={saveRotationConfig} disabled={saving}>
            {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            Salvar Configurações de Rotação
          </Button>
        </CardContent>
      </Card>

      {/* Cron Job Instructions */}
      <Card className="glass">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Timer className="w-5 h-5 text-orange-500" />
            Configuração do Cron Job
          </CardTitle>
          <CardDescription>
            Execute o SQL abaixo no Supabase para ativar o cron job
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="p-4 bg-muted rounded-lg font-mono text-xs overflow-x-auto">
            <pre>{`-- Ativar extensões necessárias
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Cron para monitoramento a cada 5 minutos
SELECT cron.schedule(
  'proxy-monitor-every-5min',
  '*/5 * * * *',
  $$
  SELECT net.http_post(
    url:='https://knuetwehakmculzrjevt.supabase.co/functions/v1/proxy-monitor',
    headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtudWV0d2VoYWttY3VsenJqZXZ0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjU2NzUxOTEsImV4cCI6MjA4MTI1MTE5MX0.7DqGL0UV7y35WF_Ppgs08teMbQAQOaE4uPu6tf6OI-g"}'::jsonb,
    body:='{}'::jsonb
  ) as request_id;
  $$
);

-- Cron para rotação automática a cada 30 minutos
SELECT cron.schedule(
  'proxy-rotation-every-30min',
  '*/30 * * * *',
  $$
  SELECT net.http_post(
    url:='https://knuetwehakmculzrjevt.supabase.co/functions/v1/proxy-rotation',
    headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtudWV0d2VoYWttY3VsenJqZXZ0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjU2NzUxOTEsImV4cCI6MjA4MTI1MTE5MX0.7DqGL0UV7y35WF_Ppgs08teMbQAQOaE4uPu6tf6OI-g"}'::jsonb,
    body:='{}'::jsonb
  ) as request_id;
  $$
);`}</pre>
          </div>
          <p className="text-xs text-muted-foreground mt-4">
            Copie e execute este SQL no SQL Editor do Supabase para ativar os cron jobs.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
