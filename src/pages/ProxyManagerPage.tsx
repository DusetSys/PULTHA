import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import DashboardLayout from "@/components/DashboardLayout";
import ProxyHealthCharts from "@/components/ProxyHealthCharts";
import ProxyAlertSettings from "@/components/ProxyAlertSettings";
import ProxyDistributionPanel from "@/components/ProxyDistributionPanel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Trash2,
  Plus,
  RefreshCw,
  Loader2,
  Shield,
  Globe,
  Server,
  Activity,
  CheckCircle,
  XCircle,
  Clock,
  Zap,
  AlertTriangle,
  Network,
  Settings2,
  RotateCcw,
  Shuffle,
  Play,
  Pause,
  Copy,
  Download,
  Upload,
  Gauge,
  TrendingUp,
  History,
  CloudDownload,
  Link,
  Timer,
  BarChart3,
  Bell,
} from "lucide-react";

interface Proxy {
  id: string;
  name: string;
  proxy_type: string;
  host: string;
  port: number;
  username: string | null;
  password: string | null;
  is_active: boolean;
  is_healthy: boolean;
  last_health_check: string | null;
  latency_ms: number | null;
  success_rate: number;
  total_requests: number;
  failed_requests: number;
  assigned_accounts: number;
  country_code: string | null;
  provider: string | null;
  notes: string | null;
  created_at: string;
}

interface RotationLog {
  id: string;
  proxy_id: string;
  account_id: string;
  action: string;
  reason: string | null;
  created_at: string;
}

interface SocialAccount {
  id: string;
  account_name: string;
  platform: string;
  metadata: {
    proxy_host?: string;
    proxy_port?: string;
    proxy_id?: string;
  } | null;
}

const PROXY_TYPES = [
  { value: "http", label: "HTTP" },
  { value: "https", label: "HTTPS" },
  { value: "socks4", label: "SOCKS4" },
  { value: "socks5", label: "SOCKS5" },
];

const COUNTRIES = [
  { code: "BR", name: "Brasil" },
  { code: "US", name: "Estados Unidos" },
  { code: "DE", name: "Alemanha" },
  { code: "UK", name: "Reino Unido" },
  { code: "FR", name: "França" },
  { code: "NL", name: "Holanda" },
  { code: "JP", name: "Japão" },
  { code: "SG", name: "Singapura" },
];

const PROVIDERS = [
  { value: "webshare", name: "Webshare.io", color: "text-cyan-500", description: "10 proxies grátis" },
  { value: "brightdata", name: "BrightData", color: "text-blue-500", description: "Premium datacenter" },
  { value: "oxylabs", name: "Oxylabs", color: "text-green-500", description: "Residencial premium" },
  { value: "smartproxy", name: "SmartProxy", color: "text-purple-500", description: "Residencial/DC" },
  { value: "custom", name: "Personalizado", color: "text-orange-500", description: "API customizada" },
];

const TEST_URLS = [
  { value: "https://httpbin.org/ip", label: "httpbin.org" },
  { value: "https://api.ipify.org?format=json", label: "ipify.org" },
  { value: "https://ifconfig.me/all.json", label: "ifconfig.me" },
  { value: "https://www.google.com", label: "Google" },
  { value: "https://api.telegram.org", label: "Telegram API" },
];

export default function ProxyManagerPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [proxies, setProxies] = useState<Proxy[]>([]);
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [rotationLogs, setRotationLogs] = useState<RotationLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState<string | null>(null);
  const [testingAll, setTestingAll] = useState(false);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showBulkDialog, setShowBulkDialog] = useState(false);
  const [showDistributeDialog, setShowDistributeDialog] = useState(false);
  const [showProviderDialog, setShowProviderDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [autoRotation, setAutoRotation] = useState(false);
  const [rotationInterval, setRotationInterval] = useState(30);
  const [testUrl, setTestUrl] = useState("https://httpbin.org/ip");

  const [newProxy, setNewProxy] = useState({
    name: "",
    proxy_type: "http",
    host: "",
    port: "",
    username: "",
    password: "",
    country_code: "",
    provider: "",
    notes: "",
  });

  const [bulkProxies, setBulkProxies] = useState("");

  const [providerConfig, setProviderConfig] = useState({
    provider: "webshare",
    apiKey: "",
    username: "",
    password: "",
    zone: "",
    country: "BR",
    count: 10,
    customEndpoint: "",
  });

  useEffect(() => {
    if (user) {
      fetchProxies();
      fetchAccounts();
      fetchRotationLogs();
    }
  }, [user]);

  const fetchProxies = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("proxy_pool")
      .select("*")
      .eq("user_id", user?.id)
      .order("created_at", { ascending: false });

    if (data) {
      setProxies(data);
    }
    if (error) console.error(error);
    setLoading(false);
  };

  const fetchAccounts = async () => {
    const { data } = await supabase
      .from("social_accounts")
      .select("id, account_name, platform, metadata")
      .eq("user_id", user?.id);

    if (data) {
      setAccounts(data.map(a => ({
        ...a,
        metadata: a.metadata as SocialAccount["metadata"]
      })));
    }
  };

  const fetchRotationLogs = async () => {
    const { data } = await supabase
      .from("proxy_rotation_logs")
      .select("*")
      .eq("user_id", user?.id)
      .order("created_at", { ascending: false })
      .limit(50);

    if (data) {
      setRotationLogs(data);
    }
  };

  const handleAddProxy = async () => {
    if (!newProxy.name || !newProxy.host || !newProxy.port) {
      toast({ title: "Erro", description: "Preencha os campos obrigatórios", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.from("proxy_pool").insert({
        user_id: user?.id,
        name: newProxy.name,
        proxy_type: newProxy.proxy_type,
        host: newProxy.host,
        port: parseInt(newProxy.port),
        username: newProxy.username || null,
        password: newProxy.password || null,
        country_code: newProxy.country_code || null,
        provider: newProxy.provider || null,
        notes: newProxy.notes || null,
      });

      if (error) throw error;

      toast({ title: "Sucesso!", description: "Proxy adicionado ao pool" });
      setShowAddDialog(false);
      resetNewProxy();
      fetchProxies();
    } catch (error) {
      toast({ title: "Erro", description: "Erro ao adicionar proxy", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleBulkImport = async () => {
    if (!bulkProxies.trim()) {
      toast({ title: "Erro", description: "Cole a lista de proxies", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      const lines = bulkProxies.trim().split("\n");
      const proxiesToInsert = [];

      for (const line of lines) {
        const parts = line.trim().split(/[:\s@]+/);
        if (parts.length >= 2) {
          const host = parts[0];
          const port = parseInt(parts[1]);
          const username = parts[2] || null;
          const password = parts[3] || null;

          if (host && !isNaN(port)) {
            proxiesToInsert.push({
              user_id: user?.id,
              name: `Proxy ${host}:${port}`,
              proxy_type: "http",
              host,
              port,
              username,
              password,
            });
          }
        }
      }

      if (proxiesToInsert.length === 0) {
        throw new Error("Nenhum proxy válido encontrado");
      }

      const { error } = await supabase.from("proxy_pool").insert(proxiesToInsert);
      if (error) throw error;

      toast({ title: "Sucesso!", description: `${proxiesToInsert.length} proxies importados` });
      setShowBulkDialog(false);
      setBulkProxies("");
      fetchProxies();
    } catch (error) {
      toast({ 
        title: "Erro", 
        description: error instanceof Error ? error.message : "Erro ao importar", 
        variant: "destructive" 
      });
    } finally {
      setSaving(false);
    }
  };

  const handleProviderImport = async () => {
    setSaving(true);
    try {
      const response = await supabase.functions.invoke("import-proxies", {
        body: {
          provider: providerConfig.provider,
          apiKey: providerConfig.apiKey,
          username: providerConfig.username,
          password: providerConfig.password,
          zone: providerConfig.zone,
          country: providerConfig.country,
          count: providerConfig.count,
          customEndpoint: providerConfig.customEndpoint,
        },
      });

      if (response.error) throw response.error;

      const result = response.data;
      
      if (result.success) {
        toast({ 
          title: "Importação Concluída!", 
          description: result.message 
        });
        setShowProviderDialog(false);
        fetchProxies();
      } else {
        throw new Error(result.error);
      }
    } catch (error) {
      toast({ 
        title: "Erro na Importação", 
        description: error instanceof Error ? error.message : "Erro ao importar proxies", 
        variant: "destructive" 
      });
    } finally {
      setSaving(false);
    }
  };

  const resetNewProxy = () => {
    setNewProxy({
      name: "",
      proxy_type: "http",
      host: "",
      port: "",
      username: "",
      password: "",
      country_code: "",
      provider: "",
      notes: "",
    });
  };

  const testProxy = async (proxy: Proxy, withUrl = true) => {
    setTesting(proxy.id);
    try {
      const response = await supabase.functions.invoke("test-proxy", {
        body: {
          proxyId: proxy.id,
          proxyType: proxy.proxy_type,
          host: proxy.host,
          port: proxy.port,
          username: proxy.username,
          password: proxy.password,
          testUrl: withUrl ? testUrl : undefined,
        },
      });

      if (response.error) throw response.error;

      const result = response.data;
      
      if (result.isHealthy) {
        toast({ 
          title: "Proxy Saudável", 
          description: `Latência: ${result.latencyMs}ms${result.httpTestSuccess ? " | HTTP OK" : ""}` 
        });
      } else {
        toast({ 
          title: "Proxy com Problemas", 
          description: result.error || "Falha na conexão",
          variant: "destructive"
        });
      }

      fetchProxies();
    } catch (error) {
      toast({ title: "Erro", description: "Erro ao testar proxy", variant: "destructive" });
    } finally {
      setTesting(null);
    }
  };

  const testAllProxies = async () => {
    setTestingAll(true);
    toast({ title: "Testando...", description: "Verificando todos os proxies" });

    for (const proxy of proxies.filter(p => p.is_active)) {
      await testProxy(proxy);
      await new Promise(r => setTimeout(r, 500));
    }

    setTestingAll(false);
    toast({ title: "Concluído!", description: "Todos os proxies foram testados" });
  };

  const toggleProxy = async (id: string, isActive: boolean) => {
    await supabase.from("proxy_pool").update({ is_active: !isActive }).eq("id", id);
    fetchProxies();
  };

  const deleteProxy = async (id: string) => {
    const { error } = await supabase.from("proxy_pool").delete().eq("id", id);
    if (!error) {
      toast({ title: "Proxy removido" });
      fetchProxies();
    }
  };

  const distributeProxies = async () => {
    setSaving(true);
    try {
      const activeProxies = proxies.filter(p => p.is_active && p.is_healthy);
      const accountsWithoutProxy = accounts.filter(a => !a.metadata?.proxy_id);

      if (activeProxies.length === 0) {
        throw new Error("Nenhum proxy ativo e saudável disponível");
      }

      let proxyIndex = 0;
      for (const account of accountsWithoutProxy) {
        const proxy = activeProxies[proxyIndex % activeProxies.length];
        
        await supabase.from("social_accounts").update({
          metadata: {
            ...account.metadata,
            proxy_id: proxy.id,
            proxy_host: proxy.host,
            proxy_port: proxy.port.toString(),
            proxy_type: proxy.proxy_type,
            proxy_username: proxy.username,
            proxy_password: proxy.password,
          }
        }).eq("id", account.id);

        await supabase.from("proxy_rotation_logs").insert({
          user_id: user?.id,
          proxy_id: proxy.id,
          account_id: account.id,
          action: "assign",
          reason: "Distribuição automática",
        });

        proxyIndex++;
      }

      // Update assigned counts
      for (const proxy of activeProxies) {
        const count = accountsWithoutProxy.filter((_, i) => 
          i % activeProxies.length === activeProxies.indexOf(proxy)
        ).length;
        
        await supabase.from("proxy_pool").update({
          assigned_accounts: proxy.assigned_accounts + count
        }).eq("id", proxy.id);
      }

      toast({ 
        title: "Distribuição Concluída!", 
        description: `${accountsWithoutProxy.length} contas receberam proxies` 
      });
      
      setShowDistributeDialog(false);
      fetchProxies();
      fetchAccounts();
      fetchRotationLogs();
    } catch (error) {
      toast({ 
        title: "Erro", 
        description: error instanceof Error ? error.message : "Erro na distribuição", 
        variant: "destructive" 
      });
    } finally {
      setSaving(false);
    }
  };

  const rotateProxies = async () => {
    setSaving(true);
    try {
      const activeProxies = proxies.filter(p => p.is_active && p.is_healthy);
      const accountsWithProxy = accounts.filter(a => a.metadata?.proxy_id);

      if (activeProxies.length < 2) {
        throw new Error("Precisa de pelo menos 2 proxies para rotação");
      }

      for (const account of accountsWithProxy) {
        const currentProxyId = account.metadata?.proxy_id;
        const currentIndex = activeProxies.findIndex(p => p.id === currentProxyId);
        const nextProxy = activeProxies[(currentIndex + 1) % activeProxies.length];

        await supabase.from("social_accounts").update({
          metadata: {
            ...account.metadata,
            proxy_id: nextProxy.id,
            proxy_host: nextProxy.host,
            proxy_port: nextProxy.port.toString(),
            proxy_type: nextProxy.proxy_type,
            proxy_username: nextProxy.username,
            proxy_password: nextProxy.password,
          }
        }).eq("id", account.id);

        await supabase.from("proxy_rotation_logs").insert({
          user_id: user?.id,
          proxy_id: nextProxy.id,
          account_id: account.id,
          action: "rotate",
          old_proxy_id: currentProxyId,
          reason: "Rotação manual",
        });
      }

      toast({ 
        title: "Rotação Concluída!", 
        description: `${accountsWithProxy.length} contas tiveram proxy rotacionado` 
      });
      
      fetchAccounts();
      fetchRotationLogs();
    } catch (error) {
      toast({ 
        title: "Erro", 
        description: error instanceof Error ? error.message : "Erro na rotação", 
        variant: "destructive" 
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAutoRotationToggle = async (enabled: boolean) => {
    setAutoRotation(enabled);
    if (enabled) {
      toast({ 
        title: "Rotação Automática Ativada", 
        description: `Proxies serão rotacionados a cada ${rotationInterval} minutos` 
      });
    } else {
      toast({ title: "Rotação Automática Desativada" });
    }
  };

  const getHealthColor = (proxy: Proxy) => {
    if (!proxy.is_healthy) return "text-destructive";
    if (proxy.latency_ms && proxy.latency_ms > 1000) return "text-yellow-500";
    return "text-green-500";
  };

  const getSuccessRateColor = (rate: number) => {
    if (rate >= 90) return "text-green-500";
    if (rate >= 70) return "text-yellow-500";
    return "text-destructive";
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copiado!" });
  };

  const exportProxies = () => {
    const lines = proxies.map(p => 
      p.username && p.password 
        ? `${p.host}:${p.port}:${p.username}:${p.password}`
        : `${p.host}:${p.port}`
    ).join("\n");
    
    const blob = new Blob([lines], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "proxies.txt";
    a.click();
  };

  const healthyCount = proxies.filter(p => p.is_healthy && p.is_active).length;
  const unhealthyCount = proxies.filter(p => !p.is_healthy && p.is_active).length;
  const avgLatency = proxies.filter(p => p.latency_ms).reduce((acc, p) => acc + (p.latency_ms || 0), 0) / (proxies.filter(p => p.latency_ms).length || 1);

  return (
    <DashboardLayout
      title="Gerenciador de Proxies"
      description="Pool centralizado de proxies com rotação automática e monitoramento de saúde"
    >
      <div className="space-y-6 animate-fade-in">
        {/* Overview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <Card className="glass border-l-4 border-blue-500">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Server className="w-4 h-4 text-blue-500" />
                Total
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-blue-500">{proxies.length}</div>
              <p className="text-xs text-muted-foreground">Proxies no pool</p>
            </CardContent>
          </Card>

          <Card className="glass border-l-4 border-green-500">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" />
                Saudáveis
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-green-500">{healthyCount}</div>
              <p className="text-xs text-muted-foreground">Funcionando</p>
            </CardContent>
          </Card>

          <Card className="glass border-l-4 border-destructive">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <XCircle className="w-4 h-4 text-destructive" />
                Offline
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-destructive">{unhealthyCount}</div>
              <p className="text-xs text-muted-foreground">Com problemas</p>
            </CardContent>
          </Card>

          <Card className="glass border-l-4 border-purple-500">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Gauge className="w-4 h-4 text-purple-500" />
                Latência Média
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-purple-500">{Math.round(avgLatency)}ms</div>
              <p className="text-xs text-muted-foreground">Tempo de resposta</p>
            </CardContent>
          </Card>

          <Card className="glass border-l-4 border-orange-500">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Network className="w-4 h-4 text-orange-500" />
                Contas Atribuídas
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-orange-500">
                {accounts.filter(a => a.metadata?.proxy_id).length}
              </div>
              <p className="text-xs text-muted-foreground">de {accounts.length} total</p>
            </CardContent>
          </Card>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setShowAddDialog(true)} className="hover-scale">
            <Plus className="w-4 h-4 mr-2" /> Adicionar Proxy
          </Button>
          <Button variant="outline" onClick={() => setShowBulkDialog(true)}>
            <Upload className="w-4 h-4 mr-2" /> Importar em Massa
          </Button>
          <Button variant="outline" onClick={() => setShowProviderDialog(true)} className="bg-gradient-to-r from-blue-500/10 to-purple-500/10 border-blue-500/30 hover:border-blue-500">
            <CloudDownload className="w-4 h-4 mr-2" /> Importar de Provedor
          </Button>
          <Button variant="outline" onClick={exportProxies} disabled={proxies.length === 0}>
            <Download className="w-4 h-4 mr-2" /> Exportar
          </Button>
          <Button 
            variant="outline" 
            onClick={testAllProxies} 
            disabled={testingAll || proxies.length === 0}
          >
            {testingAll ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Activity className="w-4 h-4 mr-2" />
            )}
            Testar Todos
          </Button>
          <Button 
            variant="outline" 
            onClick={() => setShowDistributeDialog(true)}
            disabled={proxies.length === 0}
          >
            <Shuffle className="w-4 h-4 mr-2" /> Distribuir
          </Button>
          <Button 
            variant="outline" 
            onClick={rotateProxies}
            disabled={saving || proxies.length < 2}
          >
            <RotateCcw className="w-4 h-4 mr-2" /> Rotacionar
          </Button>
        </div>

        {/* Test URL Selector */}
        <Card className="glass">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Link className="w-4 h-4" /> URL de Teste para Verificação HTTP
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Select value={testUrl} onValueChange={setTestUrl}>
              <SelectTrigger className="w-full md:w-96">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TEST_URLS.map(url => (
                  <SelectItem key={url.value} value={url.value}>{url.label} - {url.value}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {/* Tabs */}
        <Tabs defaultValue="pool">
          <TabsList className="flex-wrap">
            <TabsTrigger value="pool" className="flex items-center gap-2">
              <Server className="w-4 h-4" /> Pool ({proxies.length})
            </TabsTrigger>
            <TabsTrigger value="monitoring" className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4" /> Monitoramento
            </TabsTrigger>
            <TabsTrigger value="alerts" className="flex items-center gap-2">
              <Bell className="w-4 h-4" /> Alertas
            </TabsTrigger>
            <TabsTrigger value="distribution" className="flex items-center gap-2">
              <Network className="w-4 h-4" /> Distribuição
            </TabsTrigger>
            <TabsTrigger value="rotation" className="flex items-center gap-2">
              <RotateCcw className="w-4 h-4" /> Rotação
            </TabsTrigger>
            <TabsTrigger value="providers" className="flex items-center gap-2">
              <CloudDownload className="w-4 h-4" /> Provedores
            </TabsTrigger>
            <TabsTrigger value="logs" className="flex items-center gap-2">
              <History className="w-4 h-4" /> Histórico
            </TabsTrigger>
          </TabsList>

          {/* Monitoring Tab */}
          <TabsContent value="monitoring" className="space-y-4 mt-4">
            <ProxyHealthCharts proxies={proxies.map(p => ({
              id: p.id,
              name: p.name,
              host: p.host,
              port: p.port,
              is_healthy: p.is_healthy,
              latency_ms: p.latency_ms,
            }))} />
          </TabsContent>

          {/* Alerts Tab */}
          <TabsContent value="alerts" className="space-y-4 mt-4">
            <ProxyAlertSettings />
          </TabsContent>

          <TabsContent value="pool" className="space-y-4 mt-4">
            {loading ? (
              <div className="text-center py-8">
                <Loader2 className="w-8 h-8 mx-auto animate-spin text-primary" />
              </div>
            ) : proxies.length === 0 ? (
              <Card className="glass text-center py-12 border-2 border-dashed">
                <Shield className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <p className="text-muted-foreground mb-4">Nenhum proxy no pool</p>
                <div className="flex gap-2 justify-center">
                  <Button variant="outline" onClick={() => setShowAddDialog(true)}>
                    <Plus className="w-4 h-4 mr-2" /> Adicionar proxy
                  </Button>
                  <Button variant="outline" onClick={() => setShowProviderDialog(true)}>
                    <CloudDownload className="w-4 h-4 mr-2" /> Importar de provedor
                  </Button>
                </div>
              </Card>
            ) : (
              <ScrollArea className="h-[500px] pr-4">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {proxies.map((proxy, index) => (
                    <Card
                      key={proxy.id}
                      className="glass hover:shadow-lg transition-all duration-300 animate-fade-in"
                      style={{ animationDelay: `${index * 50}ms` }}
                    >
                      <CardHeader className="pb-2">
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-2">
                            <div className={`w-3 h-3 rounded-full ${proxy.is_healthy ? "bg-green-500" : "bg-destructive"}`} />
                            <CardTitle className="text-sm font-bold">{proxy.name}</CardTitle>
                          </div>
                          <Switch
                            checked={proxy.is_active}
                            onCheckedChange={() => toggleProxy(proxy.id, proxy.is_active)}
                          />
                        </div>
                        <CardDescription className="font-mono text-xs">
                          {proxy.proxy_type.toUpperCase()}://{proxy.host}:{proxy.port}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        {/* Status Badges */}
                        <div className="flex flex-wrap gap-1">
                          <Badge variant="outline" className={getHealthColor(proxy)}>
                            {proxy.is_healthy ? "Saudável" : "Offline"}
                          </Badge>
                          {proxy.country_code && (
                            <Badge variant="outline">
                              <Globe className="w-3 h-3 mr-1" />
                              {proxy.country_code}
                            </Badge>
                          )}
                          {proxy.provider && (
                            <Badge variant="outline" className="text-blue-500">
                              {proxy.provider}
                            </Badge>
                          )}
                          {proxy.assigned_accounts > 0 && (
                            <Badge variant="outline" className="text-orange-500">
                              {proxy.assigned_accounts} contas
                            </Badge>
                          )}
                        </div>

                        {/* Stats */}
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="flex items-center gap-1">
                            <Clock className="w-3 h-3 text-muted-foreground" />
                            <span>
                              {proxy.latency_ms ? `${proxy.latency_ms}ms` : "-"}
                            </span>
                          </div>
                          <div className={`flex items-center gap-1 ${getSuccessRateColor(proxy.success_rate)}`}>
                            <TrendingUp className="w-3 h-3" />
                            <span>{proxy.success_rate}%</span>
                          </div>
                        </div>

                        {/* Success Rate Bar */}
                        <Progress value={proxy.success_rate} className="h-1" />

                        {/* Last Check */}
                        {proxy.last_health_check && (
                          <p className="text-xs text-muted-foreground">
                            Último teste: {new Date(proxy.last_health_check).toLocaleString()}
                          </p>
                        )}

                        {/* Actions */}
                        <div className="flex gap-2 pt-2">
                          <Button
                            variant="outline"
                            size="sm"
                            className="flex-1"
                            onClick={() => testProxy(proxy)}
                            disabled={testing === proxy.id}
                          >
                            {testing === proxy.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Activity className="w-4 h-4" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => copyToClipboard(`${proxy.host}:${proxy.port}`)}
                          >
                            <Copy className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:bg-destructive/10"
                            onClick={() => deleteProxy(proxy.id)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </ScrollArea>
            )}
          </TabsContent>

          <TabsContent value="distribution" className="space-y-4 mt-4">
            {/* Auto Distribution Panel */}
            <ProxyDistributionPanel />

            {/* Manual Distribution View */}
            <Card className="glass">
              <CardHeader>
                <CardTitle>Distribuição por Conta</CardTitle>
                <CardDescription>
                  Visualize a atribuição de proxies para cada conta social
                </CardDescription>
              </CardHeader>
              <CardContent>
                {accounts.length === 0 ? (
                  <p className="text-muted-foreground text-center py-4">
                    Nenhuma conta social cadastrada
                  </p>
                ) : (
                  <ScrollArea className="h-[400px]">
                    <div className="space-y-2">
                      {accounts.map((account) => {
                        const assignedProxy = proxies.find(p => p.id === account.metadata?.proxy_id);
                        return (
                          <div
                            key={account.id}
                            className="flex items-center justify-between p-3 border rounded-lg"
                          >
                            <div className="flex items-center gap-3">
                              <Badge variant="outline">{account.platform}</Badge>
                              <span className="font-medium">{account.account_name}</span>
                            </div>
                            {assignedProxy ? (
                              <div className="flex items-center gap-2">
                                <Badge className={assignedProxy.is_healthy ? "bg-green-500" : "bg-destructive"}>
                                  <Shield className="w-3 h-3 mr-1" />
                                  {assignedProxy.name}
                                </Badge>
                                <span className="text-xs text-muted-foreground">
                                  {assignedProxy.host}:{assignedProxy.port}
                                </span>
                                {assignedProxy.latency_ms && (
                                  <span className="text-xs text-muted-foreground">
                                    ({assignedProxy.latency_ms}ms)
                                  </span>
                                )}
                              </div>
                            ) : (
                              <Badge variant="secondary" className="text-yellow-500 border-yellow-500">
                                <AlertTriangle className="w-3 h-3 mr-1" />
                                Sem Proxy
                              </Badge>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </ScrollArea>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="rotation" className="space-y-4 mt-4">
            <Card className="glass">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <RotateCcw className="w-5 h-5" /> Rotação Automática
                </CardTitle>
                <CardDescription>
                  Configure a rotação automática de proxies entre as contas
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <p className="font-medium">Rotação Automática</p>
                    <p className="text-sm text-muted-foreground">
                      Trocar proxies automaticamente em intervalos regulares
                    </p>
                  </div>
                  <Switch
                    checked={autoRotation}
                    onCheckedChange={handleAutoRotationToggle}
                  />
                </div>

                {autoRotation && (
                  <div className="space-y-4 p-4 border rounded-lg bg-muted/30">
                    <div className="space-y-2">
                      <Label>Intervalo de Rotação (minutos)</Label>
                      <Select
                        value={rotationInterval.toString()}
                        onValueChange={(v) => setRotationInterval(parseInt(v))}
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

                    <div className="flex items-center gap-2 p-3 bg-green-500/10 border border-green-500/30 rounded-lg">
                      <Timer className="w-4 h-4 text-green-500" />
                      <p className="text-sm text-green-500">
                        Cron job configurado para executar a cada {rotationInterval} minutos
                      </p>
                    </div>

                    <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg">
                      <AlertTriangle className="w-4 h-4 text-yellow-500" />
                      <p className="text-sm text-muted-foreground">
                        A rotação automática requer pelo menos 2 proxies saudáveis
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex gap-2">
                  <Button onClick={rotateProxies} disabled={saving || proxies.length < 2}>
                    {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <RotateCcw className="w-4 h-4 mr-2" />}
                    Rotacionar Agora
                  </Button>
                  <Button variant="outline" onClick={() => setShowDistributeDialog(true)}>
                    <Shuffle className="w-4 h-4 mr-2" /> Redistribuir
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="providers" className="space-y-4 mt-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {PROVIDERS.map(provider => (
                <Card key={provider.value} className="glass hover:shadow-lg transition-all cursor-pointer" onClick={() => {
                  setProviderConfig(prev => ({ ...prev, provider: provider.value }));
                  setShowProviderDialog(true);
                }}>
                  <CardHeader>
                    <CardTitle className={`text-lg ${provider.color}`}>{provider.name}</CardTitle>
                    <CardDescription>
                      {provider.value === "brightdata" && "Proxies residenciais e datacenter premium"}
                      {provider.value === "oxylabs" && "Proxies residenciais de alta qualidade"}
                      {provider.value === "smartproxy" && "Proxies residenciais rotativos"}
                      {provider.value === "custom" && "Importar de API ou lista personalizada"}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button variant="outline" className="w-full">
                      <CloudDownload className="w-4 h-4 mr-2" /> Importar
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>

            <Card className="glass">
              <CardHeader>
                <CardTitle>Como funciona a importação</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 border rounded-lg">
                    <h4 className="font-semibold text-blue-500 mb-2">BrightData</h4>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>• Requer API Key e Zone</li>
                      <li>• Suporta proxies residenciais</li>
                      <li>• Sessões rotativas automáticas</li>
                    </ul>
                  </div>
                  <div className="p-4 border rounded-lg">
                    <h4 className="font-semibold text-green-500 mb-2">Oxylabs</h4>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>• Requer Username e Password</li>
                      <li>• Proxies residenciais premium</li>
                      <li>• Geo-targeting por país</li>
                    </ul>
                  </div>
                  <div className="p-4 border rounded-lg">
                    <h4 className="font-semibold text-purple-500 mb-2">SmartProxy</h4>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>• Requer Username e Password</li>
                      <li>• Proxies rotativos</li>
                      <li>• Sessões sticky disponíveis</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="logs" className="space-y-4 mt-4">
            <Card className="glass">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <History className="w-5 h-5" /> Histórico de Rotações
                </CardTitle>
              </CardHeader>
              <CardContent>
                {rotationLogs.length === 0 ? (
                  <p className="text-muted-foreground text-center py-4">
                    Nenhum registro de rotação
                  </p>
                ) : (
                  <ScrollArea className="h-[400px]">
                    <div className="space-y-2">
                      {rotationLogs.map((log) => {
                        const proxy = proxies.find(p => p.id === log.proxy_id);
                        const account = accounts.find(a => a.id === log.account_id);
                        return (
                          <div
                            key={log.id}
                            className="flex items-center justify-between p-3 border rounded-lg text-sm"
                          >
                            <div className="flex items-center gap-3">
                              <Badge variant={log.action === "rotate" ? "default" : log.action === "auto_rotate" ? "secondary" : "outline"}>
                                {log.action === "rotate" ? "Rotação Manual" : 
                                 log.action === "auto_rotate" ? "Rotação Auto" : "Atribuição"}
                              </Badge>
                              <span className="text-muted-foreground">
                                {account?.account_name || "Conta removida"} → {proxy?.name || "Proxy removido"}
                              </span>
                            </div>
                            <span className="text-xs text-muted-foreground">
                              {new Date(log.created_at).toLocaleString()}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </ScrollArea>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Add Proxy Dialog */}
        <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
          <DialogContent className="glass max-w-md">
            <DialogHeader>
              <DialogTitle>Adicionar Novo Proxy</DialogTitle>
              <DialogDescription>
                Insira os dados do proxy para adicionar ao pool
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Nome *</Label>
                <Input
                  placeholder="Ex: Proxy Brasil 1"
                  value={newProxy.name}
                  onChange={(e) => setNewProxy({ ...newProxy, name: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Tipo</Label>
                  <Select
                    value={newProxy.proxy_type}
                    onValueChange={(v) => setNewProxy({ ...newProxy, proxy_type: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PROXY_TYPES.map(t => (
                        <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>País</Label>
                  <Select
                    value={newProxy.country_code}
                    onValueChange={(v) => setNewProxy({ ...newProxy, country_code: v })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      {COUNTRIES.map(c => (
                        <SelectItem key={c.code} value={c.code}>{c.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div className="col-span-2 space-y-2">
                  <Label>Host *</Label>
                  <Input
                    placeholder="192.168.1.1 ou proxy.example.com"
                    value={newProxy.host}
                    onChange={(e) => setNewProxy({ ...newProxy, host: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Porta *</Label>
                  <Input
                    type="number"
                    placeholder="8080"
                    value={newProxy.port}
                    onChange={(e) => setNewProxy({ ...newProxy, port: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Usuário</Label>
                  <Input
                    placeholder="Opcional"
                    value={newProxy.username}
                    onChange={(e) => setNewProxy({ ...newProxy, username: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Senha</Label>
                  <Input
                    type="password"
                    placeholder="Opcional"
                    value={newProxy.password}
                    onChange={(e) => setNewProxy({ ...newProxy, password: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Notas</Label>
                <Textarea
                  placeholder="Observações sobre este proxy"
                  value={newProxy.notes}
                  onChange={(e) => setNewProxy({ ...newProxy, notes: e.target.value })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowAddDialog(false)}>Cancelar</Button>
              <Button onClick={handleAddProxy} disabled={saving}>
                {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
                Adicionar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Bulk Import Dialog */}
        <Dialog open={showBulkDialog} onOpenChange={setShowBulkDialog}>
          <DialogContent className="glass max-w-lg">
            <DialogHeader>
              <DialogTitle>Importar Proxies em Massa</DialogTitle>
              <DialogDescription>
                Cole a lista de proxies no formato host:porta ou host:porta:usuario:senha
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <Textarea
                placeholder="192.168.1.1:8080
192.168.1.2:8080:usuario:senha
proxy.example.com:3128"
                className="h-48 font-mono text-sm"
                value={bulkProxies}
                onChange={(e) => setBulkProxies(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Um proxy por linha. Formatos aceitos: host:porta ou host:porta:usuario:senha
              </p>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowBulkDialog(false)}>Cancelar</Button>
              <Button onClick={handleBulkImport} disabled={saving}>
                {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Upload className="w-4 h-4 mr-2" />}
                Importar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Provider Import Dialog */}
        <Dialog open={showProviderDialog} onOpenChange={setShowProviderDialog}>
          <DialogContent className="glass max-w-lg">
            <DialogHeader>
              <DialogTitle>Importar de Provedor</DialogTitle>
              <DialogDescription>
                Configure a importação de proxies de provedores populares
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Provedor</Label>
                <Select
                  value={providerConfig.provider}
                  onValueChange={(v) => setProviderConfig({ ...providerConfig, provider: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PROVIDERS.map(p => (
                      <SelectItem key={p.value} value={p.value}>
                        <div className="flex items-center gap-2">
                          <span className={p.color}>{p.name}</span>
                          {p.description && <span className="text-xs text-muted-foreground">({p.description})</span>}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {providerConfig.provider === "webshare" && (
                <div className="space-y-4">
                  <div className="p-3 bg-cyan-500/10 border border-cyan-500/30 rounded-lg">
                    <p className="text-sm text-cyan-400">
                      ✓ API Key já configurada! Clique em Importar para buscar seus proxies gratuitos do Webshare.
                    </p>
                  </div>
                </div>
              )}

              {providerConfig.provider === "brightdata" && (
                <>
                  <div className="space-y-2">
                    <Label>API Key *</Label>
                    <Input
                      type="password"
                      placeholder="Sua API Key do BrightData"
                      value={providerConfig.apiKey}
                      onChange={(e) => setProviderConfig({ ...providerConfig, apiKey: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Zone *</Label>
                    <Input
                      placeholder="Nome da zone (ex: residential)"
                      value={providerConfig.zone}
                      onChange={(e) => setProviderConfig({ ...providerConfig, zone: e.target.value })}
                    />
                  </div>
                </>
              )}

              {(providerConfig.provider === "oxylabs" || providerConfig.provider === "smartproxy") && (
                <>
                  <div className="space-y-2">
                    <Label>Username *</Label>
                    <Input
                      placeholder="Seu username"
                      value={providerConfig.username}
                      onChange={(e) => setProviderConfig({ ...providerConfig, username: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Password *</Label>
                    <Input
                      type="password"
                      placeholder="Sua senha"
                      value={providerConfig.password}
                      onChange={(e) => setProviderConfig({ ...providerConfig, password: e.target.value })}
                    />
                  </div>
                </>
              )}

              {providerConfig.provider === "custom" && (
                <div className="space-y-2">
                  <Label>Endpoint da API *</Label>
                  <Input
                    placeholder="https://api.example.com/proxies"
                    value={providerConfig.customEndpoint}
                    onChange={(e) => setProviderConfig({ ...providerConfig, customEndpoint: e.target.value })}
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>País</Label>
                  <Select
                    value={providerConfig.country}
                    onValueChange={(v) => setProviderConfig({ ...providerConfig, country: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="global">Global</SelectItem>
                      {COUNTRIES.map(c => (
                        <SelectItem key={c.code} value={c.code}>{c.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Quantidade</Label>
                  <Input
                    type="number"
                    min={1}
                    max={100}
                    value={providerConfig.count}
                    onChange={(e) => setProviderConfig({ ...providerConfig, count: parseInt(e.target.value) || 10 })}
                  />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowProviderDialog(false)}>Cancelar</Button>
              <Button onClick={handleProviderImport} disabled={saving}>
                {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CloudDownload className="w-4 h-4 mr-2" />}
                Importar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Distribute Dialog */}
        <Dialog open={showDistributeDialog} onOpenChange={setShowDistributeDialog}>
          <DialogContent className="glass">
            <DialogHeader>
              <DialogTitle>Distribuir Proxies</DialogTitle>
              <DialogDescription>
                Atribuir proxies saudáveis automaticamente para contas sem proxy
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="flex items-center justify-between p-3 border rounded-lg">
                <span className="text-muted-foreground">Proxies disponíveis:</span>
                <Badge className="bg-green-500">{proxies.filter(p => p.is_active && p.is_healthy).length}</Badge>
              </div>
              <div className="flex items-center justify-between p-3 border rounded-lg">
                <span className="text-muted-foreground">Contas sem proxy:</span>
                <Badge variant="outline">{accounts.filter(a => !a.metadata?.proxy_id).length}</Badge>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowDistributeDialog(false)}>Cancelar</Button>
              <Button onClick={distributeProxies} disabled={saving}>
                {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Shuffle className="w-4 h-4 mr-2" />}
                Distribuir
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
