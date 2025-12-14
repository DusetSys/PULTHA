import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import SocialLoginPanel from "@/components/SocialLoginPanel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  Instagram, Facebook, Twitter, Youtube, Music, Send,
  Settings2, Shield, Monitor, Smartphone, RefreshCw
} from "lucide-react";
import { useNavigate } from "react-router-dom";

const PLATFORMS = [
  { id: "whatsapp", name: "WhatsApp", icon: Settings2, color: "whatsapp", description: "Contatos e grupos" },
  { id: "telegram", name: "Telegram", icon: Send, color: "telegram", description: "Grupos, canais e contatos" },
  { id: "instagram", name: "Instagram", icon: Instagram, color: "instagram", description: "Seguidores e DMs" },
  { id: "facebook", name: "Facebook", icon: Facebook, color: "facebook", description: "Páginas e grupos" },
  { id: "twitter", name: "Twitter/X", icon: Twitter, color: "twitter", description: "Seguidores e menções" },
  { id: "youtube", name: "YouTube", icon: Youtube, color: "youtube", description: "Inscritos e comentários" },
  { id: "tiktok", name: "TikTok", icon: Music, color: "tiktok", description: "Seguidores e vídeos" },
  { id: "google", name: "Google", icon: Shield, color: "primary", description: "Gmail e Google Contacts" },
  { id: "microsoft", name: "Microsoft", icon: Monitor, color: "primary", description: "Outlook e contatos" },
];

export default function SocialAccountsConfigPage() {
  const [selectedPlatform, setSelectedPlatform] = useState("instagram");
  const navigate = useNavigate();

  const handleSessionStart = (sessionId: string, accountId: string) => {
    console.log(`Session started: ${sessionId} for account ${accountId}`);
    // Optionally navigate to scraping page
  };

  return (
    <DashboardLayout 
      title="Configurar Contas" 
      description="Configure suas contas de redes sociais para raspagem e automação"
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-display font-bold text-foreground">
              Configurar <span className="text-gradient-social">Contas Sociais</span>
            </h1>
            <p className="text-muted-foreground mt-1">
              Login via QR Code, credenciais ou ambiente Android com proxy individual
            </p>
          </div>
          <Button variant="outline" onClick={() => navigate("/scraping-central")}>
            <Monitor className="w-4 h-4 mr-2" />
            Central de Scraping
          </Button>
        </div>

        {/* Features Info */}
        <div className="grid md:grid-cols-3 gap-4">
          <Card className="glass p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-500/20">
                <Shield className="w-5 h-5 text-green-500" />
              </div>
              <div>
                <p className="font-medium text-sm">Proxy Individual</p>
                <p className="text-xs text-muted-foreground">IP único por conta</p>
              </div>
            </div>
          </Card>
          <Card className="glass p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-500/20">
                <Monitor className="w-5 h-5 text-blue-500" />
              </div>
              <div>
                <p className="font-medium text-sm">Login Web</p>
                <p className="text-xs text-muted-foreground">Navegador headless</p>
              </div>
            </div>
          </Card>
          <Card className="glass p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-purple-500/20">
                <Smartphone className="w-5 h-5 text-purple-500" />
              </div>
              <div>
                <p className="font-medium text-sm">Modo Android</p>
                <p className="text-xs text-muted-foreground">Emulação de dispositivo</p>
              </div>
            </div>
          </Card>
        </div>

        {/* Platform Tabs */}
        <Tabs value={selectedPlatform} onValueChange={setSelectedPlatform}>
          <TabsList className="flex flex-wrap h-auto gap-2 bg-transparent p-0">
            {PLATFORMS.map(platform => {
              const Icon = platform.icon;
              return (
                <TabsTrigger
                  key={platform.id}
                  value={platform.id}
                  className={`data-[state=active]:bg-${platform.color} data-[state=active]:text-white border border-border`}
                >
                  <Icon className="w-4 h-4 mr-2" />
                  {platform.name}
                </TabsTrigger>
              );
            })}
          </TabsList>

          {PLATFORMS.map(platform => (
            <TabsContent key={platform.id} value={platform.id} className="mt-6">
              <div className="grid lg:grid-cols-3 gap-6">
                {/* Main Login Panel */}
                <div className="lg:col-span-2">
                  <Card className="glass">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <platform.icon className={`w-5 h-5 text-${platform.color}`} />
                        Contas {platform.name}
                      </CardTitle>
                      <CardDescription>{platform.description}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <SocialLoginPanel 
                        platform={platform.id}
                        onSessionStart={handleSessionStart}
                      />
                    </CardContent>
                  </Card>
                </div>

                {/* Info Sidebar */}
                <div className="space-y-4">
                  <Card className="glass">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <Settings2 className="w-4 h-4" />
                        Recursos Disponíveis
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span>Raspagem de seguidores</span>
                        <Badge variant="outline" className="text-green-500">✓</Badge>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span>Envio de mensagens</span>
                        <Badge variant="outline" className="text-green-500">✓</Badge>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span>Monitoramento</span>
                        <Badge variant="outline" className="text-green-500">✓</Badge>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span>Múltiplas contas</span>
                        <Badge variant="outline" className="text-green-500">Até 100</Badge>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="glass border-primary/30">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <Shield className="w-4 h-4 text-blue-500" />
                        Segurança
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2 text-xs text-muted-foreground">
                      <p>• Cada conta usa IP diferente via proxy</p>
                      <p>• Fingerprint único por sessão</p>
                      <p>• User-agent realista por plataforma</p>
                      <p>• Delays humanizados entre ações</p>
                      <p>• Rotação automática de sessão</p>
                    </CardContent>
                  </Card>

                  <Card className="glass">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <RefreshCw className="w-4 h-4" />
                        Limites Recomendados
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2 text-xs text-muted-foreground">
                      <div className="flex justify-between">
                        <span>Mensagens/hora:</span>
                        <span className="font-medium text-foreground">50-60</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Mensagens/dia:</span>
                        <span className="font-medium text-foreground">400-500</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Delay entre msgs:</span>
                        <span className="font-medium text-foreground">3-5s</span>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
