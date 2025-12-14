import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Loader2, Shuffle, Eye, Trash2, CheckCircle, Shield, 
  Users, Server, AlertTriangle, Sparkles, RefreshCw
} from "lucide-react";

interface DistributionPreview {
  proxyName: string;
  proxyHost: string;
  currentLoad: number;
  newAssignments: number;
  accounts: string[];
}

interface ProxyLoad {
  proxyId: string;
  proxyName: string;
  assignedAccounts: number;
}

const PLATFORMS = [
  { value: "all", label: "Todas as Plataformas" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "telegram", label: "Telegram" },
  { value: "instagram", label: "Instagram" },
  { value: "facebook", label: "Facebook" },
  { value: "twitter", label: "Twitter/X" },
  { value: "youtube", label: "YouTube" },
  { value: "tiktok", label: "TikTok" },
];

export default function ProxyDistributionPanel() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [platform, setPlatform] = useState("all");
  const [onlyUnassigned, setOnlyUnassigned] = useState(true);
  const [preview, setPreview] = useState<DistributionPreview[] | null>(null);
  const [proxyLoads, setProxyLoads] = useState<ProxyLoad[]>([]);
  const [stats, setStats] = useState({ proxies: 0, accounts: 0, unassigned: 0 });

  useEffect(() => {
    if (user) fetchStats();
  }, [user]);

  const fetchStats = async () => {
    const [proxiesRes, accountsRes] = await Promise.all([
      supabase
        .from("proxy_pool")
        .select("id, name, assigned_accounts, is_active, is_healthy")
        .eq("user_id", user?.id)
        .eq("is_active", true)
        .eq("is_healthy", true),
      supabase
        .from("social_accounts")
        .select("id, metadata")
        .eq("user_id", user?.id)
        .eq("is_active", true),
    ]);

    const proxies = proxiesRes.data || [];
    const accounts = accountsRes.data || [];
    const unassigned = accounts.filter(a => {
      const metadata = a.metadata as Record<string, unknown> | null;
      return !metadata?.proxy_id;
    }).length;

    setStats({
      proxies: proxies.length,
      accounts: accounts.length,
      unassigned,
    });

    setProxyLoads(proxies.map(p => ({
      proxyId: p.id,
      proxyName: p.name,
      assignedAccounts: p.assigned_accounts || 0,
    })));
  };

  const handlePreview = async () => {
    setPreviewing(true);
    setPreview(null);

    try {
      const { data, error } = await supabase.functions.invoke('auto-distribute-proxies', {
        body: {
          action: 'preview',
          platformFilter: platform,
          onlyUnassigned,
        }
      });

      if (error) throw error;

      if (data.success && data.preview) {
        setPreview(data.distribution);
        toast({ 
          title: "Prévia gerada", 
          description: `${data.totalAccounts} conta(s) serão distribuídas entre ${data.totalProxies} proxy(ies)` 
        });
      } else {
        toast({ 
          title: "Erro", 
          description: data.error || "Erro ao gerar prévia", 
          variant: "destructive" 
        });
      }
    } catch (error) {
      console.error("Preview error:", error);
      toast({ title: "Erro", description: "Falha ao gerar prévia", variant: "destructive" });
    } finally {
      setPreviewing(false);
    }
  };

  const handleDistribute = async () => {
    setLoading(true);

    try {
      const { data, error } = await supabase.functions.invoke('auto-distribute-proxies', {
        body: {
          action: 'distribute',
          platformFilter: platform,
          onlyUnassigned,
        }
      });

      if (error) throw error;

      if (data.success) {
        toast({ 
          title: "Distribuição concluída!", 
          description: data.message 
        });
        setPreview(null);
        fetchStats();
      } else {
        toast({ 
          title: "Erro", 
          description: data.error || "Erro na distribuição", 
          variant: "destructive" 
        });
      }
    } catch (error) {
      console.error("Distribute error:", error);
      toast({ title: "Erro", description: "Falha na distribuição", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleClear = async () => {
    setLoading(true);

    try {
      const { data, error } = await supabase.functions.invoke('auto-distribute-proxies', {
        body: {
          action: 'clear',
          platformFilter: platform,
        }
      });

      if (error) throw error;

      if (data.success) {
        toast({ 
          title: "Proxies removidos", 
          description: data.message 
        });
        setPreview(null);
        fetchStats();
      } else {
        toast({ 
          title: "Erro", 
          description: data.error || "Erro ao limpar", 
          variant: "destructive" 
        });
      }
    } catch (error) {
      console.error("Clear error:", error);
      toast({ title: "Erro", description: "Falha ao limpar proxies", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const maxLoad = Math.max(...proxyLoads.map(p => p.assignedAccounts), 1);

  return (
    <Card className="glass">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-primary" />
          Distribuição Automática de Proxies
        </CardTitle>
        <CardDescription>
          Distribua proxies de forma balanceada entre suas contas sociais
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
          <Card className="bg-blue-500/10 border-blue-500/30">
            <CardContent className="p-4 text-center">
              <Server className="w-6 h-6 mx-auto mb-2 text-blue-500" />
              <p className="text-2xl font-bold">{stats.proxies}</p>
              <p className="text-xs text-muted-foreground">Proxies Ativos</p>
            </CardContent>
          </Card>
          <Card className="bg-green-500/10 border-green-500/30">
            <CardContent className="p-4 text-center">
              <Users className="w-6 h-6 mx-auto mb-2 text-green-500" />
              <p className="text-2xl font-bold">{stats.accounts}</p>
              <p className="text-xs text-muted-foreground">Contas Ativas</p>
            </CardContent>
          </Card>
          <Card className="bg-yellow-500/10 border-yellow-500/30">
            <CardContent className="p-4 text-center">
              <AlertTriangle className="w-6 h-6 mx-auto mb-2 text-yellow-500" />
              <p className="text-2xl font-bold">{stats.unassigned}</p>
              <p className="text-xs text-muted-foreground">Sem Proxy</p>
            </CardContent>
          </Card>
        </div>

        {/* Current Distribution */}
        {proxyLoads.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-sm font-medium">Distribuição Atual</Label>
              <Button variant="ghost" size="sm" onClick={fetchStats}>
                <RefreshCw className="w-4 h-4" />
              </Button>
            </div>
            <div className="space-y-2">
              {proxyLoads.map(proxy => (
                <div key={proxy.proxyId} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2">
                      <Shield className="w-3 h-3 text-blue-500" />
                      {proxy.proxyName}
                    </span>
                    <Badge variant="outline">{proxy.assignedAccounts} contas</Badge>
                  </div>
                  <Progress 
                    value={(proxy.assignedAccounts / maxLoad) * 100} 
                    className="h-2"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Options */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Plataforma</Label>
            <Select value={platform} onValueChange={setPlatform}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PLATFORMS.map(p => (
                  <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Opções</Label>
            <div className="flex items-center gap-2 h-10">
              <Switch 
                id="only-unassigned"
                checked={onlyUnassigned} 
                onCheckedChange={setOnlyUnassigned} 
              />
              <Label htmlFor="only-unassigned" className="text-sm text-muted-foreground">
                Apenas sem proxy
              </Label>
            </div>
          </div>
        </div>

        {/* Preview */}
        {preview && preview.length > 0 && (
          <div className="space-y-3 p-4 rounded-lg bg-muted/50 border">
            <Label className="text-sm font-medium flex items-center gap-2">
              <Eye className="w-4 h-4" />
              Prévia da Distribuição
            </Label>
            <ScrollArea className="h-[200px]">
              <div className="space-y-3">
                {preview.map((item, idx) => (
                  <div key={idx} className="p-3 rounded-lg bg-background/50">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-medium text-sm">{item.proxyName}</span>
                      <Badge variant="secondary">
                        +{item.newAssignments} contas
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mb-1">
                      {item.proxyHost}
                    </p>
                    {item.accounts.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {item.accounts.slice(0, 5).map((acc, i) => (
                          <Badge key={i} variant="outline" className="text-xs">
                            {acc}
                          </Badge>
                        ))}
                        {item.accounts.length > 5 && (
                          <Badge variant="outline" className="text-xs">
                            +{item.accounts.length - 5} mais
                          </Badge>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap gap-2">
          <Button 
            variant="outline" 
            onClick={handlePreview}
            disabled={previewing || loading || stats.proxies === 0}
          >
            {previewing ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Eye className="w-4 h-4 mr-2" />}
            Prévia
          </Button>
          <Button 
            onClick={handleDistribute}
            disabled={loading || stats.proxies === 0 || stats.unassigned === 0}
            className="bg-primary"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Shuffle className="w-4 h-4 mr-2" />}
            Distribuir Automaticamente
          </Button>
          <Button 
            variant="destructive" 
            onClick={handleClear}
            disabled={loading}
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Trash2 className="w-4 h-4 mr-2" />}
            Limpar Todos
          </Button>
        </div>

        {stats.proxies === 0 && (
          <p className="text-sm text-yellow-500 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            Adicione proxies ao pool primeiro para usar a distribuição automática
          </p>
        )}
      </CardContent>
    </Card>
  );
}
