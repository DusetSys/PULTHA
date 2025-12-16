import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
  Chrome,
  Loader2,
  X
} from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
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
  
  // Browser state
  const [showBrowser, setShowBrowser] = useState(false);
  const [selectedProxy, setSelectedProxy] = useState<Proxy | null>(null);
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

  const openBrowserWithProxy = (proxy: Proxy) => {
    setSelectedProxy(proxy);
    setBrowserKey(prev => prev + 1);
    setShowBrowser(true);
    toast({ 
      title: "Navegador aberto!", 
      description: `Conectado via ${proxy.name} (${proxy.host}:${proxy.port})` 
    });
  };

  const openBrowserDirect = () => {
    setSelectedProxy(null);
    setBrowserKey(prev => prev + 1);
    setShowBrowser(true);
    toast({ 
      title: "Navegador aberto!", 
      description: "Modo direto (sem proxy)" 
    });
  };

  const closeBrowser = () => {
    setShowBrowser(false);
    setSelectedProxy(null);
  };

  const getCountryDisplay = (countryCode: string | null) => {
    if (!countryCode) return { flag: "🌐", name: "Desconhecido" };
    return {
      flag: COUNTRY_FLAGS[countryCode] || "🌐",
      name: COUNTRY_NAMES[countryCode] || countryCode,
    };
  };

  const getProxyString = (proxy: Proxy): string => {
    if (proxy.username && proxy.password) {
      return `${proxy.proxy_type}://${proxy.username}:${proxy.password}@${proxy.host}:${proxy.port}`;
    }
    return `${proxy.proxy_type}://${proxy.host}:${proxy.port}`;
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
          <Button 
            onClick={openBrowserDirect}
            variant="secondary"
          >
            <Globe className="h-4 w-4 mr-2" />
            Abrir Sem Proxy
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
          {/* Status Card */}
          {showBrowser && (
            <Card className="border-primary/50 bg-primary/5">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-3 w-3 bg-green-500 rounded-full animate-pulse" />
                    <span className="font-medium">Navegador ativo</span>
                    {selectedProxy ? (
                      <Badge variant="secondary">
                        {getCountryDisplay(selectedProxy.country_code).flag} {selectedProxy.name}
                      </Badge>
                    ) : (
                      <Badge variant="outline">Conexão Direta</Badge>
                    )}
                  </div>
                  <Button variant="ghost" size="sm" onClick={closeBrowser}>
                    <X className="h-4 w-4 mr-1" />
                    Fechar
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Proxies List */}
          <div className="space-y-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Seus Proxies ({proxies.length})
            </h2>

            {proxies.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center">
                  <WifiOff className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="font-semibold text-lg mb-2">Nenhum proxy configurado</h3>
                  <p className="text-muted-foreground mb-4">
                    Adicione proxies na página de Gerenciador de Proxies para usar o navegador virtual com diferentes localizações.
                  </p>
                  <Button variant="outline" onClick={openBrowserDirect}>
                    <Globe className="h-4 w-4 mr-2" />
                    Usar Sem Proxy
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <ScrollArea className="h-[500px]">
                <div className="space-y-6 pr-4">
                  {Object.entries(groupedProxies).map(([country, countryProxies]) => {
                    const { flag, name } = getCountryDisplay(country === "OTHER" ? null : country);
                    return (
                      <div key={country} className="space-y-3">
                        <h3 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                          <span className="text-lg">{flag}</span>
                          {name} ({countryProxies.length})
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                          {countryProxies.map((proxy) => (
                            <Card 
                              key={proxy.id} 
                              className={`cursor-pointer transition-all hover:shadow-md hover:border-primary/50 ${
                                selectedProxy?.id === proxy.id ? 'border-primary ring-2 ring-primary/20' : ''
                              }`}
                              onClick={() => openBrowserWithProxy(proxy)}
                            >
                              <CardContent className="p-4">
                                <div className="flex items-start justify-between mb-3">
                                  <div className="flex items-center gap-2">
                                    <div className={`h-2 w-2 rounded-full ${proxy.is_healthy ? 'bg-green-500' : 'bg-red-500'}`} />
                                    <span className="font-medium truncate max-w-[150px]">{proxy.name}</span>
                                  </div>
                                  <Badge variant={proxy.is_healthy ? "default" : "destructive"} className="text-xs">
                                    {proxy.is_healthy ? "Online" : "Offline"}
                                  </Badge>
                                </div>
                                
                                <div className="space-y-2 text-sm text-muted-foreground">
                                  <div className="flex items-center gap-2">
                                    <Wifi className="h-3 w-3" />
                                    <span className="font-mono text-xs">{proxy.host}:{proxy.port}</span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <Shield className="h-3 w-3" />
                                    <span className="uppercase">{proxy.proxy_type}</span>
                                  </div>
                                  {proxy.latency_ms && (
                                    <div className="flex items-center gap-2">
                                      <MapPin className="h-3 w-3" />
                                      <span>{proxy.latency_ms}ms</span>
                                    </div>
                                  )}
                                </div>

                                <Button 
                                  className="w-full mt-3" 
                                  size="sm"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openBrowserWithProxy(proxy);
                                  }}
                                  disabled={!proxy.is_healthy}
                                >
                                  <Play className="h-4 w-4 mr-2" />
                                  Abrir Navegador
                                </Button>
                              </CardContent>
                            </Card>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            )}
          </div>
        </TabsContent>

        <TabsContent value="analytics">
          <ScrapingAnalyticsDashboard />
        </TabsContent>
      </Tabs>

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
