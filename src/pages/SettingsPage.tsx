import { useState, useEffect } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Save, Eye, EyeOff, MessageCircle, Send, CheckCircle, XCircle, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface Config {
  key: string;
  value: string;
  description: string;
}

const CONFIG_KEYS = {
  WHATSAPP_ACCESS_TOKEN: {
    key: 'whatsapp_access_token',
    label: 'WhatsApp Access Token',
    description: 'Token de acesso da API WhatsApp Business',
  },
  WHATSAPP_PHONE_NUMBER_ID: {
    key: 'whatsapp_phone_number_id',
    label: 'WhatsApp Phone Number ID',
    description: 'ID do número de telefone do WhatsApp Business',
  },
  TELEGRAM_BOT_TOKEN: {
    key: 'telegram_bot_token',
    label: 'Telegram Bot Token',
    description: 'Token do bot Telegram (obtido via @BotFather)',
  },
};

export default function SettingsPage() {
  const { user, isAdmin, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [configs, setConfigs] = useState<Record<string, string>>({
    whatsapp_access_token: '',
    whatsapp_phone_number_id: '',
    telegram_bot_token: '',
  });
  const [showTokens, setShowTokens] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingWhatsApp, setTestingWhatsApp] = useState(false);
  const [testingTelegram, setTestingTelegram] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<Record<string, { success: boolean; message: string } | null>>({
    whatsapp: null,
    telegram: null,
  });

  useEffect(() => {
    if (!authLoading && !isAdmin) {
      toast.error('Acesso negado. Apenas administradores.');
      navigate('/dashboard');
      return;
    }

    if (user && isAdmin) {
      fetchConfigs();
    }
  }, [user, isAdmin, authLoading, navigate]);

  const fetchConfigs = async () => {
    try {
      const { data, error } = await supabase
        .from('system_configs')
        .select('key, value');

      if (error) throw error;

      const configMap: Record<string, string> = {
        whatsapp_access_token: '',
        whatsapp_phone_number_id: '',
        telegram_bot_token: '',
      };

      data?.forEach((item) => {
        configMap[item.key] = item.value || '';
      });

      setConfigs(configMap);
    } catch (error) {
      console.error('Error fetching configs:', error);
      toast.error('Erro ao carregar configurações');
    } finally {
      setLoading(false);
    }
  };

  const saveConfig = async (key: string, value: string, description: string) => {
    setSaving(true);
    try {
      const { error } = await supabase
        .from('system_configs')
        .upsert(
          {
            key,
            value,
            description,
            updated_by: user?.id,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'key' }
        );

      if (error) throw error;

      toast.success('Configuração salva com sucesso!');
    } catch (error) {
      console.error('Error saving config:', error);
      toast.error('Erro ao salvar configuração');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      const updates = Object.entries(CONFIG_KEYS).map(([_, config]) => ({
        key: config.key,
        value: configs[config.key],
        description: config.description,
        updated_by: user?.id,
        updated_at: new Date().toISOString(),
      }));

      const { error } = await supabase
        .from('system_configs')
        .upsert(updates, { onConflict: 'key' });

      if (error) throw error;

      toast.success('Todas as configurações foram salvas!');
    } catch (error) {
      console.error('Error saving configs:', error);
      toast.error('Erro ao salvar configurações');
    } finally {
      setSaving(false);
    }
  };

  const toggleShowToken = (key: string) => {
    setShowTokens((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const testConnection = async (platform: 'whatsapp' | 'telegram') => {
    if (platform === 'whatsapp') {
      setTestingWhatsApp(true);
    } else {
      setTestingTelegram(true);
    }

    try {
      const { data, error } = await supabase.functions.invoke('test-connection', {
        body: { platform },
      });

      if (error) throw error;

      setConnectionStatus((prev) => ({
        ...prev,
        [platform]: {
          success: data.success,
          message: data.success ? data.details : data.error,
        },
      }));

      if (data.success) {
        toast.success(`${platform === 'whatsapp' ? 'WhatsApp' : 'Telegram'}: ${data.details}`);
      } else {
        toast.error(`${platform === 'whatsapp' ? 'WhatsApp' : 'Telegram'}: ${data.error}`);
      }
    } catch (error) {
      console.error('Test connection error:', error);
      setConnectionStatus((prev) => ({
        ...prev,
        [platform]: {
          success: false,
          message: String(error),
        },
      }));
      toast.error(`Erro ao testar ${platform === 'whatsapp' ? 'WhatsApp' : 'Telegram'}`);
    } finally {
      if (platform === 'whatsapp') {
        setTestingWhatsApp(false);
      } else {
        setTestingTelegram(false);
      }
    }
  };

  if (authLoading || loading) {
    return (
      <DashboardLayout
        title="Configurações"
        description="Carregando..."
      >
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      title="Configurações"
      description="Configure as APIs de envio de mensagens"
    >
      <div className="space-y-6">
        {/* WhatsApp Config */}
        <Card className="border-green-500/20">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-500/10 rounded-lg">
                <MessageCircle className="h-6 w-6 text-green-500" />
              </div>
              <div>
                <CardTitle className="text-lg">WhatsApp Business API</CardTitle>
                <CardDescription>
                  Configure suas credenciais do WhatsApp Business
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="whatsapp_access_token">
                {CONFIG_KEYS.WHATSAPP_ACCESS_TOKEN.label}
              </Label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    id="whatsapp_access_token"
                    type={showTokens['whatsapp_access_token'] ? 'text' : 'password'}
                    value={configs.whatsapp_access_token}
                    onChange={(e) =>
                      setConfigs((prev) => ({
                        ...prev,
                        whatsapp_access_token: e.target.value,
                      }))
                    }
                    placeholder="Insira o Access Token"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                    onClick={() => toggleShowToken('whatsapp_access_token')}
                  >
                    {showTokens['whatsapp_access_token'] ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Obtenha em: Meta for Developers → Seu App → WhatsApp → API Setup
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="whatsapp_phone_number_id">
                {CONFIG_KEYS.WHATSAPP_PHONE_NUMBER_ID.label}
              </Label>
              <Input
                id="whatsapp_phone_number_id"
                value={configs.whatsapp_phone_number_id}
                onChange={(e) =>
                  setConfigs((prev) => ({
                    ...prev,
                    whatsapp_phone_number_id: e.target.value,
                  }))
                }
                placeholder="Insira o Phone Number ID"
              />
              <p className="text-xs text-muted-foreground">
                ID numérico do seu número de telefone registrado
              </p>
            </div>

            {/* WhatsApp Test Button */}
            <div className="pt-2 border-t border-border">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {connectionStatus.whatsapp && (
                    connectionStatus.whatsapp.success ? (
                      <div className="flex items-center gap-2 text-green-500 text-sm">
                        <CheckCircle className="h-4 w-4" />
                        <span>{connectionStatus.whatsapp.message}</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-destructive text-sm">
                        <XCircle className="h-4 w-4" />
                        <span>{connectionStatus.whatsapp.message}</span>
                      </div>
                    )
                  )}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => testConnection('whatsapp')}
                  disabled={testingWhatsApp || !configs.whatsapp_access_token || !configs.whatsapp_phone_number_id}
                >
                  {testingWhatsApp ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Testando...
                    </>
                  ) : (
                    'Testar Conexão'
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Telegram Config */}
        <Card className="border-blue-500/20">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-500/10 rounded-lg">
                <Send className="h-6 w-6 text-blue-500" />
              </div>
              <div>
                <CardTitle className="text-lg">Telegram Bot API</CardTitle>
                <CardDescription>
                  Configure seu bot do Telegram
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="telegram_bot_token">
                {CONFIG_KEYS.TELEGRAM_BOT_TOKEN.label}
              </Label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    id="telegram_bot_token"
                    type={showTokens['telegram_bot_token'] ? 'text' : 'password'}
                    value={configs.telegram_bot_token}
                    onChange={(e) =>
                      setConfigs((prev) => ({
                        ...prev,
                        telegram_bot_token: e.target.value,
                      }))
                    }
                    placeholder="Insira o Bot Token"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                    onClick={() => toggleShowToken('telegram_bot_token')}
                  >
                    {showTokens['telegram_bot_token'] ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Obtenha em: Telegram → @BotFather → /newbot ou /token
              </p>
            </div>

            {/* Telegram Test Button */}
            <div className="pt-2 border-t border-border">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {connectionStatus.telegram && (
                    connectionStatus.telegram.success ? (
                      <div className="flex items-center gap-2 text-blue-500 text-sm">
                        <CheckCircle className="h-4 w-4" />
                        <span>{connectionStatus.telegram.message}</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-destructive text-sm">
                        <XCircle className="h-4 w-4" />
                        <span>{connectionStatus.telegram.message}</span>
                      </div>
                    )
                  )}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => testConnection('telegram')}
                  disabled={testingTelegram || !configs.telegram_bot_token}
                >
                  {testingTelegram ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Testando...
                    </>
                  ) : (
                    'Testar Conexão'
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Save Button */}
        <div className="flex justify-end">
          <Button onClick={handleSaveAll} disabled={saving} size="lg">
            <Save className="h-4 w-4 mr-2" />
            {saving ? 'Salvando...' : 'Salvar Todas Configurações'}
          </Button>
        </div>
      </div>
    </DashboardLayout>
  );
}
