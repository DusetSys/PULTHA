import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Bot, Key, Save, Trash2, Plus, Eye, EyeOff, Loader2, 
  CheckCircle2, XCircle, Sparkles, Settings, Shield, Zap
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import badaroBear from "@/assets/badaro-bear.png";

interface Credential {
  id: string;
  service_name: string;
  credential_key: string;
  credential_value: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface ServiceConfig {
  name: string;
  displayName: string;
  description: string;
  icon: string;
  color: string;
  fields: { key: string; label: string; placeholder: string; type: string }[];
}

const AI_SERVICES: ServiceConfig[] = [
  {
    name: "myhub",
    displayName: "MyHub AI (PRO+)",
    description: "Credenciais para acesso ao MyHub IA",
    icon: "🤖",
    color: "from-purple-500 to-pink-500",
    fields: [
      { key: "email", label: "Email", placeholder: "seu@email.com", type: "email" },
      { key: "password", label: "Senha", placeholder: "••••••••", type: "password" }
    ]
  },
  {
    name: "openai",
    displayName: "OpenAI (ChatGPT)",
    description: "API Key para integração com GPT-4, DALL-E",
    icon: "🧠",
    color: "from-green-500 to-emerald-500",
    fields: [
      { key: "api_key", label: "API Key", placeholder: "sk-...", type: "password" }
    ]
  },
  {
    name: "anthropic",
    displayName: "Anthropic (Claude)",
    description: "API Key para integração com Claude",
    icon: "🔮",
    color: "from-orange-500 to-amber-500",
    fields: [
      { key: "api_key", label: "API Key", placeholder: "sk-ant-...", type: "password" }
    ]
  },
  {
    name: "perplexity",
    displayName: "Perplexity AI",
    description: "API Key para busca inteligente com IA",
    icon: "🔍",
    color: "from-blue-500 to-cyan-500",
    fields: [
      { key: "api_key", label: "API Key", placeholder: "pplx-...", type: "password" }
    ]
  },
  {
    name: "gemini",
    displayName: "Google Gemini",
    description: "API Key para Gemini Pro e Flash",
    icon: "💎",
    color: "from-blue-600 to-indigo-600",
    fields: [
      { key: "api_key", label: "API Key", placeholder: "AIza...", type: "password" }
    ]
  },
  {
    name: "midjourney",
    displayName: "Midjourney",
    description: "Credenciais para geração de imagens",
    icon: "🎨",
    color: "from-violet-500 to-purple-600",
    fields: [
      { key: "api_key", label: "API Key / Token", placeholder: "mj-...", type: "password" }
    ]
  },
  {
    name: "stability",
    displayName: "Stability AI",
    description: "API Key para Stable Diffusion",
    icon: "🖼️",
    color: "from-pink-500 to-rose-500",
    fields: [
      { key: "api_key", label: "API Key", placeholder: "sk-...", type: "password" }
    ]
  },
  {
    name: "elevenlabs",
    displayName: "ElevenLabs",
    description: "API Key para síntese de voz",
    icon: "🎙️",
    color: "from-teal-500 to-green-500",
    fields: [
      { key: "api_key", label: "API Key", placeholder: "xi-...", type: "password" }
    ]
  }
];

export default function BadaroAISettingsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState<string | null>(null);
  const [isValidating, setIsValidating] = useState<string | null>(null);
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  const [formData, setFormData] = useState<Record<string, Record<string, string>>>({});
  const [activeTab, setActiveTab] = useState("myhub");

  useEffect(() => {
    if (user) {
      loadCredentials();
    }
  }, [user]);

  const loadCredentials = async () => {
    try {
      const { data, error } = await supabase
        .from("user_ai_credentials")
        .select("*")
        .order("service_name");

      if (error) throw error;

      setCredentials(data || []);

      // Pre-fill form data with existing credentials
      const initialFormData: Record<string, Record<string, string>> = {};
      (data || []).forEach((cred: Credential) => {
        if (!initialFormData[cred.service_name]) {
          initialFormData[cred.service_name] = {};
        }
        initialFormData[cred.service_name][cred.credential_key] = cred.credential_value;
      });
      setFormData(initialFormData);
    } catch (error) {
      console.error("Error loading credentials:", error);
      toast({
        title: "Erro",
        description: "Não foi possível carregar as credenciais",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const validateApiKey = async (serviceName: string): Promise<boolean> => {
    const serviceFormData = formData[serviceName] || {};
    const apiKey = serviceFormData.api_key;
    
    if (!apiKey || serviceName === 'myhub') {
      return true; // Skip validation for myhub or empty keys
    }

    setIsValidating(serviceName);
    try {
      let isValid = false;
      
      switch (serviceName) {
        case 'openai':
          const openaiResp = await fetch('https://api.openai.com/v1/models', {
            headers: { 'Authorization': `Bearer ${apiKey}` }
          });
          isValid = openaiResp.ok;
          break;
          
        case 'anthropic':
          // Anthropic doesn't have a simple validation endpoint, so we try a minimal request
          const anthropicResp = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
              'x-api-key': apiKey,
              'Content-Type': 'application/json',
              'anthropic-version': '2023-06-01'
            },
            body: JSON.stringify({
              model: 'claude-3-haiku-20240307',
              max_tokens: 1,
              messages: [{ role: 'user', content: 'hi' }]
            })
          });
          isValid = anthropicResp.ok || anthropicResp.status === 400; // 400 means key is valid but request malformed
          break;
          
        case 'gemini':
          const geminiResp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
          isValid = geminiResp.ok;
          break;
          
        case 'perplexity':
          const perplexityResp = await fetch('https://api.perplexity.ai/chat/completions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              model: 'sonar',
              messages: [{ role: 'user', content: 'hi' }]
            })
          });
          isValid = perplexityResp.ok;
          break;
          
        default:
          isValid = true; // Skip validation for other services
      }

      if (!isValid) {
        toast({
          title: "Chave inválida",
          description: "A API key informada não é válida. Verifique e tente novamente.",
          variant: "destructive"
        });
      }
      
      return isValid;
    } catch (error) {
      console.error("Validation error:", error);
      toast({
        title: "Erro de validação",
        description: "Não foi possível validar a API key. Verifique sua conexão.",
        variant: "destructive"
      });
      return false;
    } finally {
      setIsValidating(null);
    }
  };

  const saveCredentials = async (serviceName: string) => {
    if (!user) return;

    // Validate API key first
    const isValid = await validateApiKey(serviceName);
    if (!isValid) return;

    setIsSaving(serviceName);
    try {
      const service = AI_SERVICES.find(s => s.name === serviceName);
      if (!service) return;

      const serviceFormData = formData[serviceName] || {};

      for (const field of service.fields) {
        const value = serviceFormData[field.key];
        if (!value) continue;

        const existingCred = credentials.find(
          c => c.service_name === serviceName && c.credential_key === field.key
        );

        if (existingCred) {
          // Update existing
          const { error } = await supabase
            .from("user_ai_credentials")
            .update({ 
              credential_value: value,
              updated_at: new Date().toISOString()
            })
            .eq("id", existingCred.id);

          if (error) throw error;
        } else {
          // Insert new
          const { error } = await supabase
            .from("user_ai_credentials")
            .insert({
              user_id: user.id,
              service_name: serviceName,
              credential_key: field.key,
              credential_value: value
            });

          if (error) throw error;
        }
      }

      toast({
        title: "Salvo!",
        description: `Credenciais do ${service.displayName} salvas com sucesso`
      });

      loadCredentials();
    } catch (error) {
      console.error("Error saving credentials:", error);
      toast({
        title: "Erro",
        description: "Não foi possível salvar as credenciais",
        variant: "destructive"
      });
    } finally {
      setIsSaving(null);
    }
  };

  const deleteCredentials = async (serviceName: string) => {
    if (!user) return;

    try {
      const { error } = await supabase
        .from("user_ai_credentials")
        .delete()
        .eq("service_name", serviceName);

      if (error) throw error;

      // Clear form data
      setFormData(prev => {
        const newData = { ...prev };
        delete newData[serviceName];
        return newData;
      });

      toast({
        title: "Removido",
        description: "Credenciais removidas com sucesso"
      });

      loadCredentials();
    } catch (error) {
      console.error("Error deleting credentials:", error);
      toast({
        title: "Erro",
        description: "Não foi possível remover as credenciais",
        variant: "destructive"
      });
    }
  };

  const toggleActive = async (credentialId: string, currentState: boolean) => {
    try {
      const { error } = await supabase
        .from("user_ai_credentials")
        .update({ is_active: !currentState })
        .eq("id", credentialId);

      if (error) throw error;

      loadCredentials();
    } catch (error) {
      console.error("Error toggling credential:", error);
    }
  };

  const hasCredentials = (serviceName: string) => {
    return credentials.some(c => c.service_name === serviceName);
  };

  const getServiceCredentials = (serviceName: string) => {
    return credentials.filter(c => c.service_name === serviceName);
  };

  const updateFormField = (serviceName: string, fieldKey: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [serviceName]: {
        ...(prev[serviceName] || {}),
        [fieldKey]: value
      }
    }));
  };

  const togglePasswordVisibility = (fieldId: string) => {
    setShowPasswords(prev => ({
      ...prev,
      [fieldId]: !prev[fieldId]
    }));
  };

  if (isLoading) {
    return (
      <DashboardLayout title="Configurações BADARO IA">
        <div className="flex items-center justify-center min-h-[400px]">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Configurações BADARO IA" description="Gerencie suas credenciais de serviços de IA externos">
      <div className="space-y-6 p-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl overflow-hidden relative">
            <img src={badaroBear} alt="BADARO" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-r from-primary/20 to-secondary/20" />
            <Sparkles className="w-5 h-5 text-yellow-400 absolute -top-1 -right-1 animate-pulse" />
          </div>
          <div>
            <h1 className="text-3xl font-display font-black text-foreground flex items-center gap-3">
              <Settings className="w-8 h-8 text-primary" />
              Configurações BADARO IA
            </h1>
            <p className="text-muted-foreground font-semibold">
              Gerencie suas credenciais de serviços de IA externos
            </p>
          </div>
        </div>

        {/* Security Notice */}
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="p-4 flex items-center gap-3">
            <Shield className="w-6 h-6 text-primary" />
            <div>
              <p className="font-bold text-foreground">Suas credenciais são armazenadas de forma segura</p>
              <p className="text-sm text-muted-foreground">
                Apenas você pode visualizar e editar suas credenciais. Elas são protegidas por RLS no banco de dados.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Services Grid */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="w-full flex-wrap h-auto gap-1 bg-muted/50 p-2">
            {AI_SERVICES.map((service) => (
              <TabsTrigger 
                key={service.name} 
                value={service.name}
                className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              >
                <span className="mr-1">{service.icon}</span>
                {service.displayName.split(" ")[0]}
                {hasCredentials(service.name) && (
                  <CheckCircle2 className="w-3 h-3 ml-1 text-green-500" />
                )}
              </TabsTrigger>
            ))}
          </TabsList>

          {AI_SERVICES.map((service) => (
            <TabsContent key={service.name} value={service.name}>
              <Card>
                <CardHeader className={`bg-gradient-to-r ${service.color} text-white rounded-t-lg`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-3xl">{service.icon}</span>
                      <div>
                        <CardTitle className="text-xl">{service.displayName}</CardTitle>
                        <CardDescription className="text-white/80">
                          {service.description}
                        </CardDescription>
                      </div>
                    </div>
                    {hasCredentials(service.name) && (
                      <Badge variant="secondary" className="bg-white/20 text-white border-0">
                        <CheckCircle2 className="w-3 h-3 mr-1" />
                        Configurado
                      </Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="p-6 space-y-4">
                  {service.fields.map((field) => {
                    const fieldId = `${service.name}-${field.key}`;
                    const isPassword = field.type === "password";
                    const showPassword = showPasswords[fieldId];

                    return (
                      <div key={field.key} className="space-y-2">
                        <Label htmlFor={fieldId} className="font-bold">
                          {field.label}
                        </Label>
                        <div className="flex gap-2">
                          <div className="relative flex-1">
                            <Input
                              id={fieldId}
                              type={isPassword && !showPassword ? "password" : "text"}
                              placeholder={field.placeholder}
                              value={formData[service.name]?.[field.key] || ""}
                              onChange={(e) => updateFormField(service.name, field.key, e.target.value)}
                              className="pr-10"
                            />
                            {isPassword && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="absolute right-0 top-0 h-full px-3"
                                onClick={() => togglePasswordVisibility(fieldId)}
                              >
                                {showPassword ? (
                                  <EyeOff className="w-4 h-4" />
                                ) : (
                                  <Eye className="w-4 h-4" />
                                )}
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {/* Active toggles for existing credentials */}
                  {getServiceCredentials(service.name).length > 0 && (
                    <div className="pt-4 border-t">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={getServiceCredentials(service.name).every(c => c.is_active)}
                            onCheckedChange={() => {
                              const creds = getServiceCredentials(service.name);
                              const allActive = creds.every(c => c.is_active);
                              creds.forEach(c => toggleActive(c.id, allActive));
                            }}
                          />
                          <Label className="font-semibold">
                            Serviço ativo
                          </Label>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Última atualização: {new Date(getServiceCredentials(service.name)[0]?.updated_at).toLocaleDateString("pt-BR")}
                        </p>
                      </div>
                    </div>
                  )}

                   {/* Action Buttons */}
                  <div className="flex gap-2 pt-4">
                    <Button
                      onClick={() => saveCredentials(service.name)}
                      disabled={isSaving === service.name || isValidating === service.name}
                      className="flex-1"
                    >
                      {isSaving === service.name || isValidating === service.name ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <Save className="w-4 h-4 mr-2" />
                      )}
                      {isValidating === service.name ? "Validando..." : "Salvar Credenciais"}
                    </Button>
                    {service.name !== 'myhub' && formData[service.name]?.api_key && (
                      <Button
                        variant="outline"
                        onClick={() => validateApiKey(service.name)}
                        disabled={isValidating === service.name}
                        title="Testar conexão"
                      >
                        <Zap className="w-4 h-4" />
                      </Button>
                    )}
                    {hasCredentials(service.name) && (
                      <Button
                        variant="destructive"
                        onClick={() => deleteCredentials(service.name)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          ))}
        </Tabs>

        {/* Summary */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Key className="w-5 h-5 text-primary" />
              Resumo de Serviços Configurados
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {AI_SERVICES.map((service) => {
                const configured = hasCredentials(service.name);
                const serviceCreds = getServiceCredentials(service.name);
                const isActive = serviceCreds.every(c => c.is_active);

                return (
                  <div 
                    key={service.name}
                    className={`p-4 rounded-xl border-2 transition-all cursor-pointer hover:scale-105 ${
                      configured 
                        ? isActive 
                          ? "border-green-500 bg-green-500/10" 
                          : "border-yellow-500 bg-yellow-500/10"
                        : "border-muted bg-muted/20"
                    }`}
                    onClick={() => setActiveTab(service.name)}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-2xl">{service.icon}</span>
                      {configured ? (
                        isActive ? (
                          <CheckCircle2 className="w-4 h-4 text-green-500" />
                        ) : (
                          <XCircle className="w-4 h-4 text-yellow-500" />
                        )
                      ) : (
                        <Plus className="w-4 h-4 text-muted-foreground" />
                      )}
                    </div>
                    <p className="font-bold text-sm truncate">
                      {service.displayName.split(" ")[0]}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {configured 
                        ? isActive ? "Ativo" : "Inativo" 
                        : "Não configurado"}
                    </p>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
