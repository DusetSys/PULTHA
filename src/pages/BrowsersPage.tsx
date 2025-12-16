import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "@/hooks/use-toast";
import { 
  Globe, 
  Play,
  Monitor,
  Shield,
  MapPin,
  RefreshCw,
  Wifi,
  WifiOff,
  Loader2,
  X,
  Chrome
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ScrapingAnalyticsDashboard from "@/components/ScrapingAnalyticsDashboard";
import FloatingBrowser from "@/components/FloatingBrowser";

interface Proxy {
  id: string;
  name: string;
  host: string;
  port: number;
  username: string | null;
  password: string | null;
  proxy_type: string;
  country_code: string | null;
  is_active: boolean;
  is_healthy: boolean | null;
  latency_ms: number | null;
}

// Browser options
const BROWSER_OPTIONS = [
  { 
    id: "chrome", 
    name: "Google Chrome", 
    icon: "🌐", 
    color: "#4285F4",
    description: "Navegador mais popular" 
  },
  { 
    id: "edge", 
    name: "Microsoft Edge", 
    icon: "🌊", 
    color: "#0078D7",
    description: "Baseado em Chromium" 
  },
];

// Country flags mapping
const COUNTRY_FLAGS: Record<string, string> = {
  BR: "🇧🇷",
  US: "🇺🇸",
  GB: "🇬🇧",
  DE: "🇩🇪",
  FR: "🇫🇷",
  ES: "🇪🇸",
  IT: "🇮🇹",
  PT: "🇵🇹",
  JP: "🇯🇵",
  NL: "🇳🇱",
  CA: "🇨🇦",
  AU: "🇦🇺",
};

const COUNTRY_NAMES: Record<string, string> = {
  BR: "Brasil",
  US: "Estados Unidos",
  GB: "Reino Unido",
  DE: "Alemanha",
  FR: "França",
  ES: "Espanha",
  IT: "Itália",
  PT: "Portugal",
  JP: "Japão",
  NL: "Holanda",
  CA: "Canadá",
  AU: "Austrália",
};

export default function BrowsersPage() {
  const { user } = useAuth();
  const [proxies, setProxies] = useState<Proxy[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("browser");
  
  // Selection modal
  const [showSelectionModal, setShowSelectionModal] = useState(false);
  const [selectedBrowserType, setSelectedBrowserType] = useState<string>("chrome");
  const [selectedProxyId, setSelectedProxyId] = useState<string>("none");
  
  // Browser state
  const [showBrowser, setShowBrowser] = useState(false);
  const [activeProxy, setActiveProxy] = useState<Proxy | null>(null);
  const [activeBrowserType, setActiveBrowserType] = useState<string>("chrome");
  const [proxyEnabled, setProxyEnabled] = useState(true);
  const [browserKey, setBrowserKey] = useState(0);
  const [browserBookmarks, setBrowserBookmarks] = useState<{url: string; title: string; favicon?: string}[]>([]);
  const [browserHistory, setBrowserHistory] = useState<{url: string; visitedAt: string}[]>([]);

  useEffect(() => {
    if (user) {
      fetchProxies();
      loadBrowserBookmarks();
      loadBrowserHistory();
    }
  }, [user]);

  const loadBrowserBookmarks = () => {
    const saved = localStorage.getItem(`browser_bookmarks_${user?.id}`);
    if (saved) setBrowserBookmarks(JSON.parse(saved));
  };

  const loadBrowserHistory = () => {
    const saved = localStorage.getItem(`browser_history_${user?.id}`);
    if (saved) setBrowserHistory(JSON.parse(saved));
  };

  const addBookmark = (url: string, title: string) => {
    const newBookmark = { url, title, favicon: `https://www.google.com/s2/favicons?domain=${new URL(url).hostname}&sz=32` };
    const updated = [newBookmark, ...browserBookmarks.filter(b => b.url !== url)];
    localStorage.setItem(`browser_bookmarks_${user?.id}`, JSON.stringify(updated));
    setBrowserBookmarks(updated);
  };

  const removeBookmark = (url: string) => {
    const updated = browserBookmarks.filter(b => b.url !== url);
    localStorage.setItem(`browser_bookmarks_${user?.id}`, JSON.stringify(updated));
    setBrowserBookmarks(updated);
  };

  const addToHistory = (url: string) => {
    const newEntry = { url, visitedAt: new Date().toISOString() };
    const updated = [newEntry, ...browserHistory.filter(h => h.url !== url)].slice(0, 100);
    localStorage.setItem(`browser_history_${user?.id}`, JSON.stringify(updated));
    setBrowserHistory(updated);
  };

  const clearHistory = () => {
    localStorage.setItem(`browser_history_${user?.id}`, JSON.stringify([]));
    setBrowserHistory([]);
  };

  const fetchProxies = async () => {
    try {
      const { data, error } = await supabase
        .from("proxy_pool")
        .select("*")
        .eq("is_active", true)
        .order("country_code", { ascending: true });

      if (error) throw error;
      setProxies(data || []);
    } catch (error) {
      console.error("Error fetching proxies:", error);
      toast({ title: "Erro", description: "Falha ao carregar proxies", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const openSelectionModal = () => {
    setSelectedBrowserType("chrome");
    setSelectedProxyId("none");
    setShowSelectionModal(true);
  };

  const confirmAndOpenBrowser = () => {
    const proxy = selectedProxyId !== "none" ? proxies.find(p => p.id === selectedProxyId) : null;
    
    setActiveBrowserType(selectedBrowserType);
    setActiveProxy(proxy || null);
    setProxyEnabled(!!proxy);
    setBrowserKey(prev => prev + 1);
    setShowSelectionModal(false);
    setShowBrowser(true);
    
    const browserName = BROWSER_OPTIONS.find(b => b.id === selectedBrowserType)?.name || "Navegador";
    const proxyInfo = proxy ? `${proxy.name} (${proxy.host}:${proxy.port})` : "Sem proxy";
    
    toast({ 
      title: `${browserName} aberto!`, 
      description: proxyInfo 
    });
  };

  const closeBrowser = () => {
    setShowBrowser(false);
    setActiveProxy(null);
  };

  const toggleProxy = () => {
    setProxyEnabled(!proxyEnabled);
    toast({
      title: proxyEnabled ? "Proxy desligado" : "Proxy ligado",
      description: proxyEnabled ? "Conexão direta ativa" : `Conectado via ${activeProxy?.name}`,
    });
  };

  const getCountryDisplay = (countryCode: string | null) => {
    if (!countryCode) return { flag: "🌐", name: "Desconhecido" };
    return {
      flag: COUNTRY_FLAGS[countryCode] || "🌐",
      name: COUNTRY_NAMES[countryCode] || countryCode,
    };
  };

  // Group proxies by country
  const groupedProxies = proxies.reduce((acc, proxy) => {
    const country = proxy.country_code || "OTHER";
    if (!acc[country]) acc[country] = [];
    acc[country].push(proxy);
    return acc;
  }, {} as Record<string, Proxy[]>);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 md:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold flex items-center gap-2">
            <Monitor className="h-8 w-8 text-primary" />
            Navegador Virtual
          </h1>
          <p className="text-muted-foreground mt-1">
            Navegue na web usando seus proxies configurados
          </p>
        </div>

        <div className="flex gap-2">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={fetchProxies}
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Atualizar
          </Button>
          <Button onClick={openSelectionModal}>
            <Play className="h-4 w-4 mr-2" />
            Abrir Navegador
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="browser">
            <Chrome className="h-4 w-4 mr-2" />
            Navegador
          </TabsTrigger>
          <TabsTrigger value="analytics">
            <Monitor className="h-4 w-4 mr-2" />
            Analytics
          </TabsTrigger>
        </TabsList>

        <TabsContent value="browser" className="space-y-6">
          {/* Active Browser Status */}
          {showBrowser && (
            <Card className="border-primary/50 bg-primary/5">
              <CardContent className="p-4">
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-3 w-3 bg-green-500 rounded-full animate-pulse" />
                    <span className="font-medium">
                      {BROWSER_OPTIONS.find(b => b.id === activeBrowserType)?.icon}{" "}
                      {BROWSER_OPTIONS.find(b => b.id === activeBrowserType)?.name} ativo
                    </span>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    {activeProxy && (
                      <Button
                        variant={proxyEnabled ? "default" : "outline"}
                        size="sm"
                        onClick={toggleProxy}
                        className="gap-2"
                      >
                        {proxyEnabled ? (
                          <>
                            <Shield className="h-4 w-4" />
                            {getCountryDisplay(activeProxy.country_code).flag} Proxy Ativo
                          </>
                        ) : (
                          <>
                            <WifiOff className="h-4 w-4" />
                            Proxy Desligado
                          </>
                        )}
                      </Button>
                    )}
                    {!activeProxy && (
                      <Badge variant="outline">
                        <Globe className="h-3 w-3 mr-1" />
                        Conexão Direta
                      </Badge>
                    )}
                    <Button variant="ghost" size="sm" onClick={closeBrowser}>
                      <X className="h-4 w-4 mr-1" />
                      Fechar
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Proxies Info */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Proxies Disponíveis ({proxies.length})
              </CardTitle>
              <CardDescription>
                Configure seus proxies no Gerenciador de Proxies para usar aqui
              </CardDescription>
            </CardHeader>
            <CardContent>
              {proxies.length === 0 ? (
                <div className="text-center py-8">
                  <WifiOff className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">
                    Nenhum proxy configurado. Você ainda pode usar o navegador em modo direto.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
                  {Object.entries(groupedProxies).map(([country, countryProxies]) => {
                    const { flag, name } = getCountryDisplay(country === "OTHER" ? null : country);
                    const healthyCount = countryProxies.filter(p => p.is_healthy).length;
                    return (
                      <div key={country} className="text-center p-3 rounded-lg bg-muted/50">
                        <span className="text-2xl">{flag}</span>
                        <p className="text-sm font-medium mt-1">{name}</p>
                        <p className="text-xs text-muted-foreground">
                          {healthyCount}/{countryProxies.length} online
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics">
          <ScrapingAnalyticsDashboard />
        </TabsContent>
      </Tabs>

      {/* Selection Modal */}
      <Dialog open={showSelectionModal} onOpenChange={setShowSelectionModal}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Monitor className="h-5 w-5" />
              Configurar Navegador
            </DialogTitle>
            <DialogDescription>
              Escolha o navegador e proxy antes de abrir
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 py-4">
            {/* Browser Selection */}
            <div className="space-y-3">
              <Label className="text-sm font-medium">Navegador</Label>
              <RadioGroup 
                value={selectedBrowserType} 
                onValueChange={setSelectedBrowserType}
                className="grid grid-cols-2 gap-3"
              >
                {BROWSER_OPTIONS.map((browser) => (
                  <div key={browser.id}>
                    <RadioGroupItem
                      value={browser.id}
                      id={browser.id}
                      className="peer sr-only"
                    />
                    <Label
                      htmlFor={browser.id}
                      className="flex flex-col items-center justify-center rounded-lg border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer"
                    >
                      <span className="text-3xl mb-2">{browser.icon}</span>
                      <span className="font-medium">{browser.name}</span>
                      <span className="text-xs text-muted-foreground">{browser.description}</span>
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            </div>

            {/* Proxy Selection */}
            <div className="space-y-3">
              <Label className="text-sm font-medium">Proxy</Label>
              <RadioGroup 
                value={selectedProxyId} 
                onValueChange={setSelectedProxyId}
              >
                <ScrollArea className="h-[200px] rounded-md border p-2">
                  {/* No proxy option */}
                  <div className="flex items-center space-x-3 p-2 rounded hover:bg-muted/50">
                    <RadioGroupItem value="none" id="proxy-none" />
                    <Label htmlFor="proxy-none" className="flex items-center gap-2 cursor-pointer flex-1">
                      <Globe className="h-4 w-4" />
                      <div>
                        <p className="font-medium">Sem Proxy</p>
                        <p className="text-xs text-muted-foreground">Conexão direta</p>
                      </div>
                    </Label>
                  </div>

                  {/* Proxy options grouped by country */}
                  {Object.entries(groupedProxies).map(([country, countryProxies]) => {
                    const { flag, name } = getCountryDisplay(country === "OTHER" ? null : country);
                    return (
                      <div key={country} className="mt-3">
                        <p className="text-xs font-medium text-muted-foreground mb-2 px-2">
                          {flag} {name}
                        </p>
                        {countryProxies.map((proxy) => (
                          <div 
                            key={proxy.id} 
                            className={`flex items-center space-x-3 p-2 rounded hover:bg-muted/50 ${!proxy.is_healthy ? 'opacity-50' : ''}`}
                          >
                            <RadioGroupItem 
                              value={proxy.id} 
                              id={`proxy-${proxy.id}`}
                              disabled={!proxy.is_healthy}
                            />
                            <Label 
                              htmlFor={`proxy-${proxy.id}`} 
                              className="flex items-center gap-2 cursor-pointer flex-1"
                            >
                              <div className={`h-2 w-2 rounded-full ${proxy.is_healthy ? 'bg-green-500' : 'bg-red-500'}`} />
                              <div className="flex-1">
                                <p className="font-medium text-sm">{proxy.name}</p>
                                <p className="text-xs text-muted-foreground">
                                  {proxy.host}:{proxy.port}
                                  {proxy.latency_ms && ` • ${proxy.latency_ms}ms`}
                                </p>
                              </div>
                              <Badge variant={proxy.is_healthy ? "default" : "destructive"} className="text-xs">
                                {proxy.is_healthy ? "Online" : "Offline"}
                              </Badge>
                            </Label>
                          </div>
                        ))}
                      </div>
                    );
                  })}

                  {proxies.length === 0 && (
                    <p className="text-center text-muted-foreground py-4 text-sm">
                      Nenhum proxy configurado
                    </p>
                  )}
                </ScrollArea>
              </RadioGroup>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowSelectionModal(false)}>
              Cancelar
            </Button>
            <Button onClick={confirmAndOpenBrowser}>
              <Play className="h-4 w-4 mr-2" />
              Abrir Navegador
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Floating Browser */}
      {showBrowser && (
        <FloatingBrowser
          key={browserKey}
          isOpen={showBrowser}
          onClose={closeBrowser}
          initialUrl="https://www.google.com"
          bookmarks={browserBookmarks}
          history={browserHistory}
          onAddBookmark={addBookmark}
          onRemoveBookmark={removeBookmark}
          onAddHistory={addToHistory}
          onClearHistory={clearHistory}
          userId={user?.id}
        />
      )}
    </div>
  );
}
