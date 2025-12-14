import { useState, useEffect } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { 
  Save, 
  User, 
  Bell, 
  Bot, 
  Volume2, 
  Mic, 
  Loader2,
  Settings,
  Globe
} from 'lucide-react';

interface NotificationPreferences {
  pushEnabled: boolean;
  campaignComplete: boolean;
  campaignErrors: boolean;
  keywordMentions: boolean;
  newMentions: boolean;
  systemAlerts: boolean;
  proxyAlerts: boolean;
}

interface AIPreferences {
  ai_version: 'pro' | 'proplus';
  selected_voice: string;
  stt_language: string;
}

const VOICES = [
  // Português Brasileiro
  { id: 'ThT5KcBeYPX3keUQqHPh', name: 'Dorothy (PT-BR)', lang: 'pt' },
  { id: 'AZnzlk1XvdvUeBnXmlld', name: 'Domi (PT-BR)', lang: 'pt' },
  { id: 'MF3mGyEYCl7XYWbV9V6O', name: 'Elli (PT-BR)', lang: 'pt' },
  { id: 'TxGEqnHWrfWFTfGW9XjX', name: 'Josh (PT-BR)', lang: 'pt' },
  { id: 'VR6AewLTigWG4xSOukaG', name: 'Arnold (PT-BR)', lang: 'pt' },
  { id: 'pNInz6obpgDQGcFmaJgB', name: 'Adam (PT-BR)', lang: 'pt' },
  { id: 'yoZ06aMxZJJ28mfd3POQ', name: 'Sam (PT-BR)', lang: 'pt' },
  // Español
  { id: 'ErXwobaYiN019PkySvjV', name: 'Antoni (ES)', lang: 'es' },
  { id: 'GBv7mTt0atIp3Br8iCZE', name: 'Thomas (ES)', lang: 'es' },
  { id: 'Zlb1dXrM653N07WRdFW3', name: 'Joseph (ES)', lang: 'es' },
  { id: 'g5CIjZEefAph4nQFvHAz', name: 'Ethan (ES)', lang: 'es' },
  { id: 'oWAxZDx7w5VEj9dCyTzz', name: 'Grace (ES)', lang: 'es' },
  { id: 'SOYHLrjzK2X1ezoPC6cr', name: 'Harry (ES)', lang: 'es' },
  // English
  { id: 'nPczCjzI2devNBz1zQrb', name: 'Brian (EN)', lang: 'en' },
  { id: 'EXAVITQu4vr4xnSDxMaL', name: 'Bella (EN)', lang: 'en' },
  { id: 'pFZP5JQG7iQjIQuC4Bku', name: 'Lily (EN)', lang: 'en' },
  { id: '9BWtsMINqrJLrRacOk9x', name: 'Aria (EN)', lang: 'en' },
  { id: 'TX3LPaxmHKxFdv7VOQHJ', name: 'Liam (EN)', lang: 'en' },
  { id: 'onwK4e9ZLuTAKqWW03F9', name: 'Daniel (EN)', lang: 'en' },
  { id: 'XrExE9yKIg1WjnnlVkGX', name: 'Matilda (EN)', lang: 'en' },
  { id: 'bIHbv24MWmeRgasZH58o', name: 'Will (EN)', lang: 'en' },
  { id: 'JBFqnCBsd6RMkjVDRZzb', name: 'George (EN)', lang: 'en' },
  { id: 'jsCqWAovK2LkecY7zXl4', name: 'Freya (EN)', lang: 'en' },
  { id: 'cgSgspJ2msm6clMCkdW9', name: 'Jessica (EN)', lang: 'en' },
  { id: 'FGY2WhTYpPnrIDTdsKH5', name: 'Laura (EN)', lang: 'en' },
  { id: 'pMsXgVXv3BLzUgSXRplE', name: 'Serena (EN)', lang: 'en' },
  { id: 'IKne3meq5aSn9XLyUdCD', name: 'Charlie (EN)', lang: 'en' },
];

const STT_LANGUAGES = [
  { code: 'pt', name: 'Português' },
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Español' },
  { code: 'fr', name: 'Français' },
  { code: 'de', name: 'Deutsch' },
  { code: 'it', name: 'Italiano' },
  { code: 'ja', name: '日本語' },
  { code: 'ko', name: '한국어' },
  { code: 'zh', name: '中文' },
  { code: 'ru', name: 'Русский' },
  { code: 'ar', name: 'العربية' },
];

const defaultNotificationPrefs: NotificationPreferences = {
  pushEnabled: true,
  campaignComplete: true,
  campaignErrors: true,
  keywordMentions: true,
  newMentions: true,
  systemAlerts: true,
  proxyAlerts: true,
};

const defaultAIPrefs: AIPreferences = {
  ai_version: 'pro',
  selected_voice: 'ThT5KcBeYPX3keUQqHPh', // Dorothy (PT-BR)
  stt_language: 'pt',
};

export default function UserPreferencesPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPreferences>(defaultNotificationPrefs);
  const [aiPrefs, setAIPrefs] = useState<AIPreferences>(defaultAIPrefs);
  const [pushPermission, setPushPermission] = useState<NotificationPermission>('default');

  useEffect(() => {
    if (user) {
      loadAllPreferences();
      checkPushPermission();
    }
  }, [user]);

  const checkPushPermission = () => {
    if ('Notification' in window) {
      setPushPermission(Notification.permission);
    }
  };

  const loadAllPreferences = async () => {
    setLoading(true);
    try {
      // Load notification preferences from localStorage
      const storedNotificationPrefs = localStorage.getItem(`notification_prefs_${user?.id}`);
      if (storedNotificationPrefs) {
        setNotificationPrefs(JSON.parse(storedNotificationPrefs));
      }

      // Load AI preferences from database
      const { data } = await supabase
        .from('user_preferences')
        .select('ai_version, selected_voice, stt_language')
        .eq('user_id', user?.id)
        .maybeSingle();

      if (data) {
        setAIPrefs({
          ai_version: (data.ai_version as 'pro' | 'proplus') || 'pro',
          selected_voice: data.selected_voice || 'nPczCjzI2devNBz1zQrb',
          stt_language: data.stt_language || 'pt',
        });
      }
    } catch (error) {
      console.error('Error loading preferences:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveAllPreferences = async () => {
    setSaving(true);
    try {
      // Save notification preferences to localStorage
      localStorage.setItem(`notification_prefs_${user?.id}`, JSON.stringify(notificationPrefs));

      // Save AI preferences to database
      const { error } = await supabase
        .from('user_preferences')
        .upsert({
          user_id: user?.id,
          ai_version: aiPrefs.ai_version,
          selected_voice: aiPrefs.selected_voice,
          stt_language: aiPrefs.stt_language,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id' });

      if (error) throw error;

      toast.success('Preferências salvas com sucesso!');
    } catch (error) {
      console.error('Error saving preferences:', error);
      toast.error('Erro ao salvar preferências');
    } finally {
      setSaving(false);
    }
  };

  const requestPushPermission = async () => {
    if ('Notification' in window) {
      const permission = await Notification.requestPermission();
      setPushPermission(permission);
      if (permission === 'granted') {
        toast.success('Notificações push habilitadas!');
      } else if (permission === 'denied') {
        toast.error('Permissão de notificações negada');
      }
    }
  };

  const updateNotificationPref = (key: keyof NotificationPreferences, value: boolean) => {
    setNotificationPrefs(prev => ({ ...prev, [key]: value }));
  };

  if (loading) {
    return (
      <DashboardLayout
        title="Preferências do Usuário"
        description="Carregando..."
      >
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      title="Preferências do Usuário"
      description="Gerencie todas as suas configurações pessoais em um só lugar"
    >
      <div className="space-y-6 max-w-4xl">
        {/* Profile Info */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <User className="h-6 w-6 text-primary" />
              </div>
              <div>
                <CardTitle className="text-lg">Informações da Conta</CardTitle>
                <CardDescription>Seus dados de identificação no sistema</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-muted-foreground text-xs">Código do Usuário</Label>
                <p className="font-mono text-lg font-bold">{user?.user_metadata?.user_code || 'N/A'}</p>
              </div>
              <div>
                <Label className="text-muted-foreground text-xs">Email</Label>
                <p className="text-sm">{user?.email || 'N/A'}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* BADARO IA Preferences */}
        <Card className="border-purple-500/20">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-500/10 rounded-lg">
                <Bot className="h-6 w-6 text-purple-500" />
              </div>
              <div>
                <CardTitle className="text-lg">BADARO IA</CardTitle>
                <CardDescription>Configure a versão e preferências do assistente IA</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-3">
              <Label className="flex items-center gap-2">
                <Settings className="h-4 w-4" />
                Versão do Assistente
              </Label>
              <Select 
                value={aiPrefs.ai_version} 
                onValueChange={(v) => setAIPrefs(prev => ({ ...prev, ai_version: v as 'pro' | 'proplus' }))}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pro">BADARO PRO (Lovable AI)</SelectItem>
                  <SelectItem value="proplus">BADARO PRO+ (MyHub)</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                PRO usa Lovable AI integrado. PRO+ usa MyHub.ia.br com recursos avançados.
              </p>
            </div>

            <div className="space-y-3">
              <Label className="flex items-center gap-2">
                <Volume2 className="h-4 w-4" />
                Voz TTS (Text-to-Speech)
              </Label>
              <Select 
                value={aiPrefs.selected_voice} 
                onValueChange={(v) => setAIPrefs(prev => ({ ...prev, selected_voice: v }))}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {VOICES.map(voice => (
                    <SelectItem key={voice.id} value={voice.id}>
                      {voice.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Voz usada para gerar áudio das mensagens do assistente.
              </p>
            </div>

            <div className="space-y-3">
              <Label className="flex items-center gap-2">
                <Mic className="h-4 w-4" />
                Idioma STT (Speech-to-Text)
              </Label>
              <Select 
                value={aiPrefs.stt_language} 
                onValueChange={(v) => setAIPrefs(prev => ({ ...prev, stt_language: v }))}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STT_LANGUAGES.map(lang => (
                    <SelectItem key={lang.code} value={lang.code}>
                      {lang.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Idioma para reconhecimento de voz quando você fala com o assistente.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Notification Preferences */}
        <Card className="border-orange-500/20">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-orange-500/10 rounded-lg">
                <Bell className="h-6 w-6 text-orange-500" />
              </div>
              <div>
                <CardTitle className="text-lg">Notificações</CardTitle>
                <CardDescription>Configure alertas e notificações do sistema</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Push Notifications */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Notificações Push</Label>
                <p className="text-xs text-muted-foreground">
                  Receber notificações do navegador
                </p>
              </div>
              <div className="flex items-center gap-2">
                {pushPermission === 'granted' ? (
                  <span className="text-xs text-green-500 font-medium">Habilitado</span>
                ) : pushPermission === 'denied' ? (
                  <span className="text-xs text-destructive font-medium">Bloqueado</span>
                ) : (
                  <Button size="sm" variant="outline" onClick={requestPushPermission}>
                    Habilitar
                  </Button>
                )}
                <Switch
                  checked={notificationPrefs.pushEnabled}
                  onCheckedChange={(v) => updateNotificationPref('pushEnabled', v)}
                  disabled={pushPermission !== 'granted'}
                />
              </div>
            </div>

            <div className="border-t border-border pt-4 space-y-4">
              <h4 className="text-sm font-medium">Alertas de Campanhas</h4>
              
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className="text-sm">Campanha Concluída</Label>
                  <p className="text-xs text-muted-foreground">Notificar quando uma campanha terminar</p>
                </div>
                <Switch
                  checked={notificationPrefs.campaignComplete}
                  onCheckedChange={(v) => updateNotificationPref('campaignComplete', v)}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className="text-sm">Erros em Campanhas</Label>
                  <p className="text-xs text-muted-foreground">Alertar sobre falhas de envio</p>
                </div>
                <Switch
                  checked={notificationPrefs.campaignErrors}
                  onCheckedChange={(v) => updateNotificationPref('campaignErrors', v)}
                />
              </div>
            </div>

            <div className="border-t border-border pt-4 space-y-4">
              <h4 className="text-sm font-medium">Monitoramento</h4>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className="text-sm">Menções de Palavras-Chave</Label>
                  <p className="text-xs text-muted-foreground">Notificar sobre novas menções encontradas</p>
                </div>
                <Switch
                  checked={notificationPrefs.keywordMentions}
                  onCheckedChange={(v) => updateNotificationPref('keywordMentions', v)}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className="text-sm">Alertas de Proxy</Label>
                  <p className="text-xs text-muted-foreground">Notificar quando proxies ficarem offline</p>
                </div>
                <Switch
                  checked={notificationPrefs.proxyAlerts}
                  onCheckedChange={(v) => updateNotificationPref('proxyAlerts', v)}
                />
              </div>
            </div>

            <div className="border-t border-border pt-4 space-y-4">
              <h4 className="text-sm font-medium">Sistema</h4>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className="text-sm">Alertas do Sistema</Label>
                  <p className="text-xs text-muted-foreground">Notificações importantes do sistema</p>
                </div>
                <Switch
                  checked={notificationPrefs.systemAlerts}
                  onCheckedChange={(v) => updateNotificationPref('systemAlerts', v)}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Save Button */}
        <div className="flex justify-end sticky bottom-4">
          <Button onClick={saveAllPreferences} disabled={saving} size="lg" className="shadow-lg">
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Salvando...
              </>
            ) : (
              <>
                <Save className="h-4 w-4 mr-2" />
                Salvar Todas as Preferências
              </>
            )}
          </Button>
        </div>
      </div>
    </DashboardLayout>
  );
}
