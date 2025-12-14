import { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { 
  Trash2, 
  Clock, 
  Shield, 
  Save,
  Loader2,
  AlertTriangle,
  Users,
  MessageSquare,
  FileText,
  Bell,
  Image,
  Database,
  Play
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface RetentionSettings {
  id: string;
  retention_hours: number;
  delete_contacts: boolean;
  delete_images: boolean;
  delete_logs: boolean;
  delete_campaign_logs: boolean;
  delete_scrape_history: boolean;
  delete_notifications: boolean;
  is_active: boolean;
  last_cleanup_at: string | null;
}

export default function AdminDataRetentionPage() {
  const { user } = useAuth();
  const [settings, setSettings] = useState<RetentionSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isRunning, setIsRunning] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const { data, error } = await supabase
        .from('data_retention_settings')
        .select('*')
        .limit(1)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          // No settings found, create default
          const { data: newData, error: insertError } = await supabase
            .from('data_retention_settings')
            .insert({ retention_hours: 24, is_active: false })
            .select()
            .single();
          
          if (insertError) throw insertError;
          setSettings(newData);
        } else {
          throw error;
        }
      } else {
        setSettings(data);
      }
    } catch (error) {
      console.error('Error fetching settings:', error);
      toast.error('Erro ao carregar configurações');
    } finally {
      setIsLoading(false);
    }
  };

  const saveSettings = async () => {
    if (!settings) return;
    
    setIsSaving(true);
    try {
      const { error } = await supabase
        .from('data_retention_settings')
        .update({
          retention_hours: settings.retention_hours,
          delete_contacts: settings.delete_contacts,
          delete_images: settings.delete_images,
          delete_logs: settings.delete_logs,
          delete_campaign_logs: settings.delete_campaign_logs,
          delete_scrape_history: settings.delete_scrape_history,
          delete_notifications: settings.delete_notifications,
          is_active: settings.is_active,
          updated_at: new Date().toISOString()
        })
        .eq('id', settings.id);

      if (error) throw error;
      toast.success('Configurações salvas com sucesso!');
    } catch (error) {
      console.error('Error saving settings:', error);
      toast.error('Erro ao salvar configurações');
    } finally {
      setIsSaving(false);
    }
  };

  const runCleanupNow = async () => {
    setIsRunning(true);
    try {
      const { error } = await supabase.rpc('cleanup_old_data');
      
      if (error) throw error;
      
      toast.success('Limpeza executada com sucesso!');
      await fetchSettings();
    } catch (error) {
      console.error('Error running cleanup:', error);
      toast.error('Erro ao executar limpeza');
    } finally {
      setIsRunning(false);
    }
  };

  if (isLoading) {
    return (
        <DashboardLayout title="Retenção de Dados">
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Retenção de Dados" description="Configure a limpeza automática de dados antigos">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
              <Database className="h-8 w-8 text-primary" />
              Retenção de Dados
            </h1>
            <p className="text-muted-foreground mt-1">
              Configure a limpeza automática de dados antigos do sistema
            </p>
          </div>
          <Badge variant={settings?.is_active ? "default" : "secondary"} className="text-lg px-4 py-2">
            {settings?.is_active ? "Ativo" : "Inativo"}
          </Badge>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Configuração de Tempo
              </CardTitle>
              <CardDescription>
                Defina após quantas horas os dados serão excluídos
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Limpeza Automática</Label>
                  <p className="text-sm text-muted-foreground">
                    Ativa a exclusão automática de dados
                  </p>
                </div>
                <Switch
                  checked={settings?.is_active || false}
                  onCheckedChange={(checked) => 
                    setSettings(prev => prev ? { ...prev, is_active: checked } : null)
                  }
                />
              </div>

              <Separator />

              <div className="space-y-2">
                <Label htmlFor="retention_hours">Período de Retenção (horas)</Label>
                <Input
                  id="retention_hours"
                  type="number"
                  min={1}
                  max={8760}
                  value={settings?.retention_hours || 24}
                  onChange={(e) => 
                    setSettings(prev => prev ? { ...prev, retention_hours: parseInt(e.target.value) || 24 } : null)
                  }
                />
                <p className="text-sm text-muted-foreground">
                  Dados mais antigos que {settings?.retention_hours || 24} horas serão excluídos
                </p>
              </div>

              {settings?.last_cleanup_at && (
                <div className="bg-muted/50 p-3 rounded-lg">
                  <p className="text-sm text-muted-foreground">
                    Última limpeza: {format(new Date(settings.last_cleanup_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Trash2 className="h-5 w-5" />
                Tipos de Dados
              </CardTitle>
              <CardDescription>
                Selecione quais tipos de dados serão excluídos
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <Label>Contatos</Label>
                </div>
                <Switch
                  checked={settings?.delete_contacts || false}
                  onCheckedChange={(checked) => 
                    setSettings(prev => prev ? { ...prev, delete_contacts: checked } : null)
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Image className="h-4 w-4 text-muted-foreground" />
                  <Label>Imagens/Mídia</Label>
                </div>
                <Switch
                  checked={settings?.delete_images || false}
                  onCheckedChange={(checked) => 
                    setSettings(prev => prev ? { ...prev, delete_images: checked } : null)
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-muted-foreground" />
                  <Label>Logs de Campanhas</Label>
                </div>
                <Switch
                  checked={settings?.delete_campaign_logs || false}
                  onCheckedChange={(checked) => 
                    setSettings(prev => prev ? { ...prev, delete_campaign_logs: checked } : null)
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <Label>Histórico de Scraping</Label>
                </div>
                <Switch
                  checked={settings?.delete_scrape_history || false}
                  onCheckedChange={(checked) => 
                    setSettings(prev => prev ? { ...prev, delete_scrape_history: checked } : null)
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-muted-foreground" />
                  <Label>Notificações</Label>
                </div>
                <Switch
                  checked={settings?.delete_notifications || false}
                  onCheckedChange={(checked) => 
                    setSettings(prev => prev ? { ...prev, delete_notifications: checked } : null)
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Database className="h-4 w-4 text-muted-foreground" />
                  <Label>Logs do Sistema</Label>
                </div>
                <Switch
                  checked={settings?.delete_logs || false}
                  onCheckedChange={(checked) => 
                    setSettings(prev => prev ? { ...prev, delete_logs: checked } : null)
                  }
                />
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="border-yellow-500/50 bg-yellow-500/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-yellow-600">
              <AlertTriangle className="h-5 w-5" />
              Dados Preservados
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">
              Os seguintes dados <strong>nunca</strong> serão excluídos automaticamente:
            </p>
            <ul className="mt-2 list-disc list-inside text-muted-foreground space-y-1">
              <li>Contas de usuário cadastradas</li>
              <li>Perfis de usuário</li>
              <li>Configurações do sistema</li>
              <li>Planos e assinaturas</li>
              <li>Métodos de pagamento</li>
              <li>Saldo de créditos</li>
            </ul>
          </CardContent>
        </Card>

        <div className="flex gap-4">
          <Button 
            onClick={saveSettings} 
            disabled={isSaving}
            className="flex-1"
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            Salvar Configurações
          </Button>
          <Button 
            variant="destructive"
            onClick={runCleanupNow}
            disabled={isRunning || !settings?.is_active}
          >
            {isRunning ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Play className="h-4 w-4 mr-2" />
            )}
            Executar Limpeza Agora
          </Button>
        </div>
      </div>
    </DashboardLayout>
  );
}
