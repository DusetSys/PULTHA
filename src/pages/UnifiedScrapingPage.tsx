import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { 
  Send, Globe, Eye, Search, Play, Pause, 
  Loader2, Users, MessageCircle, Clock,
  Target, Bell, RefreshCw, Download, Filter
} from "lucide-react";

export default function UnifiedScrapingPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("telegram");
  const [isLoading, setIsLoading] = useState(false);

  // Telegram states
  const [telegramTarget, setTelegramTarget] = useState("");
  const [telegramType, setTelegramType] = useState("group");

  // Web states
  const [webUrl, setWebUrl] = useState("");
  const [webSelector, setWebSelector] = useState("");

  // Monitor states
  const [monitorKeyword, setMonitorKeyword] = useState("");
  const [monitorPlatforms, setMonitorPlatforms] = useState<string[]>([]);
  const [monitorActive, setMonitorActive] = useState(false);

  const handleTelegramScrape = async () => {
    if (!telegramTarget) {
      toast({ title: "Erro", description: "Digite o nome do grupo/canal", variant: "destructive" });
      return;
    }
    setIsLoading(true);
    toast({ title: "Raspagem iniciada", description: `Coletando dados do Telegram: ${telegramTarget}` });
    
    // Simulate scraping
    setTimeout(() => {
      setIsLoading(false);
      toast({ title: "Raspagem concluída", description: "15 contatos coletados com sucesso!" });
    }, 3000);
  };

  const handleWebScrape = async () => {
    if (!webUrl) {
      toast({ title: "Erro", description: "Digite a URL para raspar", variant: "destructive" });
      return;
    }
    setIsLoading(true);
    toast({ title: "Raspagem web iniciada", description: `Analisando: ${webUrl}` });
    
    setTimeout(() => {
      setIsLoading(false);
      toast({ title: "Raspagem concluída", description: "Dados extraídos com sucesso!" });
    }, 3000);
  };

  const handleStartMonitor = () => {
    if (!monitorKeyword) {
      toast({ title: "Erro", description: "Digite uma palavra-chave para monitorar", variant: "destructive" });
      return;
    }
    setMonitorActive(true);
    toast({ title: "Monitoramento ativado", description: `Monitorando: "${monitorKeyword}"` });
  };

  const togglePlatform = (platform: string) => {
    setMonitorPlatforms(prev => 
      prev.includes(platform) 
        ? prev.filter(p => p !== platform)
        : [...prev, platform]
    );
  };

  return (
    <DashboardLayout title="Central de Scraping" description="Raspagem de dados, web scraping e monitoramento em um só lugar">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-display font-bold text-foreground">
              Central de <span className="text-gradient-social">Scraping</span>
            </h1>
            <p className="text-muted-foreground mt-1">
              Raspagem de dados, web scraping e monitoramento em um só lugar
            </p>
          </div>
          <div className="flex gap-2">
            <Badge variant="outline" className="text-whatsapp border-whatsapp">
              <Users className="w-3 h-3 mr-1" />
              1,234 contatos
            </Badge>
            <Badge variant="outline" className="text-telegram border-telegram">
              <Eye className="w-3 h-3 mr-1" />
              3 monitores ativos
            </Badge>
          </div>
        </div>

        {/* Main Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid grid-cols-3 w-full max-w-lg bg-muted/50">
            <TabsTrigger value="telegram" className="flex items-center gap-2">
              <Send className="w-4 h-4" />
              Telegram
            </TabsTrigger>
            <TabsTrigger value="web" className="flex items-center gap-2">
              <Globe className="w-4 h-4" />
              Web
            </TabsTrigger>
            <TabsTrigger value="monitor" className="flex items-center gap-2">
              <Eye className="w-4 h-4" />
              Monitoramento
            </TabsTrigger>
          </TabsList>

          {/* Telegram Scraping */}
          <TabsContent value="telegram" className="space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              <Card className="glass border-telegram/30">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Send className="w-5 h-5 text-telegram" />
                    Raspagem do Telegram
                  </CardTitle>
                  <CardDescription>
                    Extraia membros de grupos e canais do Telegram
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Tipo de Alvo</Label>
                    <Select value={telegramType} onValueChange={setTelegramType}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="group">Grupo</SelectItem>
                        <SelectItem value="channel">Canal</SelectItem>
                        <SelectItem value="supergroup">Supergrupo</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div className="space-y-2">
                    <Label>Nome/Username do {telegramType === "group" ? "Grupo" : "Canal"}</Label>
                    <Input 
                      placeholder="@nomedogrupo ou link t.me/..."
                      value={telegramTarget}
                      onChange={(e) => setTelegramTarget(e.target.value)}
                    />
                  </div>

                  <div className="flex gap-2">
                    <Button 
                      onClick={handleTelegramScrape} 
                      disabled={isLoading}
                      className="flex-1 bg-telegram hover:bg-telegram/90"
                    >
                      {isLoading ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <Play className="w-4 h-4 mr-2" />
                      )}
                      Iniciar Raspagem
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <Card className="glass">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Clock className="w-5 h-5" />
                    Raspagens Recentes
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[200px]">
                    <div className="space-y-3">
                      {[
                        { name: "@cryptobrasil", count: 1234, status: "completed" },
                        { name: "@marketingdigital", count: 567, status: "completed" },
                        { name: "@investidores2024", count: 890, status: "running" },
                      ].map((item, i) => (
                        <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                          <div>
                            <p className="font-medium text-sm">{item.name}</p>
                            <p className="text-xs text-muted-foreground">{item.count} membros</p>
                          </div>
                          <Badge variant={item.status === "completed" ? "default" : "secondary"}>
                            {item.status === "running" && <Loader2 className="w-3 h-3 mr-1 animate-spin" />}
                            {item.status === "completed" ? "Concluído" : "Em andamento"}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Web Scraping */}
          <TabsContent value="web" className="space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              <Card className="glass border-primary/30">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Globe className="w-5 h-5 text-primary" />
                    Web Scraping
                  </CardTitle>
                  <CardDescription>
                    Extraia dados de qualquer página web
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>URL da Página</Label>
                    <Input 
                      placeholder="https://exemplo.com/pagina"
                      value={webUrl}
                      onChange={(e) => setWebUrl(e.target.value)}
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label>Seletor CSS (opcional)</Label>
                    <Input 
                      placeholder=".classe ou #id"
                      value={webSelector}
                      onChange={(e) => setWebSelector(e.target.value)}
                    />
                  </div>

                  <Button 
                    onClick={handleWebScrape} 
                    disabled={isLoading}
                    className="w-full"
                  >
                    {isLoading ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Search className="w-4 h-4 mr-2" />
                    )}
                    Raspar Página
                  </Button>
                </CardContent>
              </Card>

              <Card className="glass">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Target className="w-5 h-5" />
                    Configurações Avançadas
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-sm">Usar Proxy</p>
                      <p className="text-xs text-muted-foreground">Evita bloqueios de IP</p>
                    </div>
                    <Switch />
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-sm">JavaScript Rendering</p>
                      <p className="text-xs text-muted-foreground">Para páginas dinâmicas</p>
                    </div>
                    <Switch />
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-sm">Salvar Screenshots</p>
                      <p className="text-xs text-muted-foreground">Captura visual da página</p>
                    </div>
                    <Switch />
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Monitoring */}
          <TabsContent value="monitor" className="space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              <Card className="glass border-youtube/30">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Eye className="w-5 h-5 text-youtube" />
                    Monitoramento de Palavras-Chave
                  </CardTitle>
                  <CardDescription>
                    Monitore menções em tempo real nas redes sociais
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Palavra-chave ou Frase</Label>
                    <Input 
                      placeholder="marketing digital"
                      value={monitorKeyword}
                      onChange={(e) => setMonitorKeyword(e.target.value)}
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label>Plataformas</Label>
                    <div className="flex flex-wrap gap-2">
                      {["Twitter", "Instagram", "Facebook", "YouTube", "TikTok", "Reddit"].map(platform => (
                        <Badge
                          key={platform}
                          variant={monitorPlatforms.includes(platform) ? "default" : "outline"}
                          className="cursor-pointer"
                          onClick={() => togglePlatform(platform)}
                        >
                          {platform}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button 
                      onClick={handleStartMonitor}
                      disabled={monitorActive}
                      className="flex-1 bg-youtube hover:bg-youtube/90"
                    >
                      {monitorActive ? (
                        <>
                          <Pause className="w-4 h-4 mr-2" />
                          Ativo
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4 mr-2" />
                          Iniciar Monitoramento
                        </>
                      )}
                    </Button>
                    {monitorActive && (
                      <Button 
                        variant="outline" 
                        onClick={() => setMonitorActive(false)}
                      >
                        Parar
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card className="glass">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Bell className="w-5 h-5" />
                    Menções Encontradas
                  </CardTitle>
                  <div className="flex gap-2 mt-2">
                    <Button variant="outline" size="sm">
                      <Filter className="w-3 h-3 mr-1" />
                      Filtrar
                    </Button>
                    <Button variant="outline" size="sm">
                      <Download className="w-3 h-3 mr-1" />
                      Exportar
                    </Button>
                    <Button variant="outline" size="sm">
                      <RefreshCw className="w-3 h-3 mr-1" />
                      Atualizar
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[250px]">
                    <div className="space-y-3">
                      {[
                        { platform: "Twitter", user: "@usuario1", text: "Falando sobre marketing digital...", time: "2min" },
                        { platform: "Instagram", user: "@influencer", text: "Novo curso de marketing...", time: "15min" },
                        { platform: "YouTube", user: "Canal Tech", text: "Marketing digital em 2024", time: "1h" },
                      ].map((mention, i) => (
                        <div key={i} className="p-3 rounded-lg bg-muted/50 space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className="text-xs">
                                {mention.platform}
                              </Badge>
                              <span className="font-medium text-sm">{mention.user}</span>
                            </div>
                            <span className="text-xs text-muted-foreground">{mention.time}</span>
                          </div>
                          <p className="text-sm text-muted-foreground">{mention.text}</p>
                          <div className="flex gap-2">
                            <Button variant="ghost" size="sm" className="h-7 text-xs">
                              <MessageCircle className="w-3 h-3 mr-1" />
                              Ver
                            </Button>
                            <Button variant="ghost" size="sm" className="h-7 text-xs">
                              <Users className="w-3 h-3 mr-1" />
                              Adicionar
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
