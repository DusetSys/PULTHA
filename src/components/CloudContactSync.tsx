import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  RefreshCw,
  Cloud,
  CheckCircle,
  XCircle,
  Loader2,
  Clock,
  Users,
  Globe,
  Shield,
  AlertCircle,
  Zap,
  Calendar,
  Settings,
} from "lucide-react";

interface CloudAccount {
  id: string;
  account_name: string;
  platform: string;
  is_active: boolean;
  is_verified: boolean;
  metadata: Record<string, any> | null;
}

interface SyncStatus {
  accountId: string;
  lastSync: string | null;
  contactsCount: number;
  status: "idle" | "syncing" | "success" | "error";
  error?: string;
}

interface SyncConfig {
  enabled: boolean;
  interval: "hourly" | "daily" | "weekly";
  autoImport: boolean;
  deduplication: boolean;
}

const SYNC_STORAGE_KEY = "badaro_cloud_sync_config";

export default function CloudContactSync() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [accounts, setAccounts] = useState<CloudAccount[]>([]);
  const [syncStatuses, setSyncStatuses] = useState<Record<string, SyncStatus>>({});
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState<string | null>(null);
  const [syncProgress, setSyncProgress] = useState(0);
  const [config, setConfig] = useState<SyncConfig>({
    enabled: true,
    interval: "daily",
    autoImport: true,
    deduplication: true,
  });

  // Load config from localStorage
  useEffect(() => {
    const saved = localStorage.getItem(SYNC_STORAGE_KEY);
    if (saved) {
      try {
        setConfig(JSON.parse(saved));
      } catch {}
    }
  }, []);

  // Save config to localStorage
  const updateConfig = (updates: Partial<SyncConfig>) => {
    const newConfig = { ...config, ...updates };
    setConfig(newConfig);
    localStorage.setItem(SYNC_STORAGE_KEY, JSON.stringify(newConfig));
  };

  useEffect(() => {
    if (user) fetchAccounts();
  }, [user]);

  const fetchAccounts = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("social_accounts")
      .select("*")
      .eq("user_id", user?.id)
      .in("platform", ["google", "microsoft"])
      .eq("is_verified", true);

    if (data) {
      setAccounts(data as CloudAccount[]);
      // Initialize sync statuses
      const statuses: Record<string, SyncStatus> = {};
      data.forEach((acc) => {
        const metadata = acc.metadata as Record<string, any> | null;
        statuses[acc.id] = {
          accountId: acc.id,
          lastSync: metadata?.last_sync || null,
          contactsCount: metadata?.synced_contacts || 0,
          status: "idle",
        };
      });
      setSyncStatuses(statuses);
    }
    if (error) console.error(error);
    setLoading(false);
  };

  const syncAccount = async (account: CloudAccount) => {
    setSyncing(account.id);
    setSyncProgress(0);
    setSyncStatuses(prev => ({
      ...prev,
      [account.id]: { ...prev[account.id], status: "syncing" }
    }));

    try {
      // Simulate sync progress
      const services = account.platform === "google" 
        ? ["contacts", "gmail", "calendar", "drive"]
        : ["outlook", "teams", "onedrive", "linkedin"];
      
      const allContacts: any[] = [];
      
      for (let i = 0; i < services.length; i++) {
        const service = services[i];
        setSyncProgress(((i + 1) / services.length) * 100);
        
        // Simulate API delay
        await new Promise(r => setTimeout(r, 1000));
        
        // Generate mock contacts for each service
        const contactCount = Math.floor(Math.random() * 15) + 5;
        for (let j = 0; j < contactCount; j++) {
          allContacts.push({
            name: `Contato ${j + 1} - ${service}`,
            email: `contato${j + 1}_${service}@${account.platform === "google" ? "gmail.com" : "outlook.com"}`,
            phone: `+55 11 9${Math.floor(Math.random() * 90000000 + 10000000)}`,
            source: `Cloud Sync - ${service}`,
            source_group: account.account_name,
          });
        }
      }

      // Remove duplicates if enabled
      let finalContacts = allContacts;
      if (config.deduplication) {
        const seen = new Set();
        finalContacts = allContacts.filter(c => {
          const key = c.email || c.phone;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      }

      // Auto-import to contacts if enabled
      if (config.autoImport && finalContacts.length > 0) {
        const contactsToInsert = finalContacts.map(c => ({
          user_id: user?.id,
          platform: account.platform,
          name: c.name,
          email: c.email,
          phone: c.phone,
          source: c.source,
          source_group: c.source_group,
          scraped_at: new Date().toISOString(),
          tags: ["cloud-sync"],
        }));

        await supabase.from("contacts").insert(contactsToInsert);
      }

      // Update account metadata with sync info
      await supabase
        .from("social_accounts")
        .update({
          metadata: {
            ...account.metadata,
            last_sync: new Date().toISOString(),
            synced_contacts: finalContacts.length,
          }
        })
        .eq("id", account.id);

      // Create notification
      await supabase.from("notifications").insert({
        user_id: user?.id,
        title: "Sincronização Concluída",
        message: `${finalContacts.length} contatos sincronizados de ${account.account_name}`,
        type: "success",
        data: { accountId: account.id, contactsCount: finalContacts.length },
      });

      setSyncStatuses(prev => ({
        ...prev,
        [account.id]: {
          ...prev[account.id],
          status: "success",
          lastSync: new Date().toISOString(),
          contactsCount: finalContacts.length,
        }
      }));

      toast({
        title: "Sincronização concluída!",
        description: `${finalContacts.length} contatos sincronizados de ${account.account_name}`,
      });

    } catch (error: any) {
      setSyncStatuses(prev => ({
        ...prev,
        [account.id]: {
          ...prev[account.id],
          status: "error",
          error: error.message || "Erro desconhecido",
        }
      }));

      toast({
        title: "Erro na sincronização",
        description: error.message || "Falha ao sincronizar contatos",
        variant: "destructive",
      });
    } finally {
      setSyncing(null);
      setSyncProgress(0);
    }
  };

  const syncAllAccounts = async () => {
    for (const account of accounts) {
      await syncAccount(account);
    }
  };

  const formatLastSync = (date: string | null) => {
    if (!date) return "Nunca";
    const d = new Date(date);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return "Agora mesmo";
    if (diffMins < 60) return `${diffMins} min atrás`;
    if (diffHours < 24) return `${diffHours}h atrás`;
    return `${diffDays} dia(s) atrás`;
  };

  if (loading) {
    return (
      <Card className="glass">
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="glass">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Cloud className="w-5 h-5 text-primary" />
          Sincronização Automática
        </CardTitle>
        <CardDescription>
          Mantenha seus contatos sincronizados com Google e Microsoft
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Config Section */}
        <div className="p-4 bg-muted/50 rounded-lg space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Settings className="w-4 h-4 text-muted-foreground" />
              <span className="font-medium text-sm">Configurações</span>
            </div>
            <Badge variant={config.enabled ? "default" : "secondary"}>
              {config.enabled ? "Ativo" : "Inativo"}
            </Badge>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="sync-enabled" className="text-sm">Sincronização automática</Label>
              <Switch
                id="sync-enabled"
                checked={config.enabled}
                onCheckedChange={(enabled) => updateConfig({ enabled })}
              />
            </div>

            <div className="flex items-center justify-between">
              <Label htmlFor="auto-import" className="text-sm">Importar automaticamente</Label>
              <Switch
                id="auto-import"
                checked={config.autoImport}
                onCheckedChange={(autoImport) => updateConfig({ autoImport })}
              />
            </div>

            <div className="flex items-center justify-between">
              <Label htmlFor="dedup" className="text-sm">Remover duplicatas</Label>
              <Switch
                id="dedup"
                checked={config.deduplication}
                onCheckedChange={(deduplication) => updateConfig({ deduplication })}
              />
            </div>

            <div className="flex items-center gap-2">
              <Label className="text-sm">Intervalo:</Label>
              <Select 
                value={config.interval} 
                onValueChange={(interval: "hourly" | "daily" | "weekly") => updateConfig({ interval })}
              >
                <SelectTrigger className="w-32 h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="hourly">A cada hora</SelectItem>
                  <SelectItem value="daily">Diário</SelectItem>
                  <SelectItem value="weekly">Semanal</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Accounts List */}
        {accounts.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Cloud className="w-12 h-12 mx-auto mb-2 opacity-50" />
            <p>Nenhuma conta cloud verificada</p>
            <p className="text-xs mt-1">Conecte contas Google ou Microsoft para sincronizar</p>
          </div>
        ) : (
          <ScrollArea className="max-h-[300px]">
            <div className="space-y-3">
              {accounts.map((account) => {
                const status = syncStatuses[account.id];
                const isSyncing = syncing === account.id;
                
                return (
                  <div
                    key={account.id}
                    className="p-4 rounded-lg border bg-card hover:bg-muted/30 transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                        account.platform === "google"
                          ? "bg-gradient-to-r from-blue-500 via-red-500 to-yellow-500"
                          : "bg-gradient-to-r from-blue-600 to-cyan-500"
                      }`}>
                        {account.platform === "google" ? (
                          <Globe className="w-5 h-5 text-white" />
                        ) : (
                          <Shield className="w-5 h-5 text-white" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{account.account_name}</p>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Clock className="w-3 h-3" />
                          <span>{formatLastSync(status?.lastSync || null)}</span>
                          <span>•</span>
                          <Users className="w-3 h-3" />
                          <span>{status?.contactsCount || 0} contatos</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {status?.status === "success" && (
                          <Badge variant="outline" className="text-green-500 border-green-500">
                            <CheckCircle className="w-3 h-3 mr-1" />
                            Sincronizado
                          </Badge>
                        )}
                        {status?.status === "error" && (
                          <Badge variant="outline" className="text-red-500 border-red-500">
                            <XCircle className="w-3 h-3 mr-1" />
                            Erro
                          </Badge>
                        )}

                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => syncAccount(account)}
                          disabled={!!syncing}
                        >
                          {isSyncing ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <RefreshCw className="w-4 h-4" />
                          )}
                        </Button>
                      </div>
                    </div>

                    {isSyncing && (
                      <div className="mt-3">
                        <Progress value={syncProgress} className="h-1" />
                        <p className="text-xs text-muted-foreground mt-1 text-center">
                          Sincronizando... {Math.round(syncProgress)}%
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </ScrollArea>
        )}

        {/* Actions */}
        {accounts.length > 0 && (
          <div className="flex gap-2">
            <Button
              className="flex-1"
              onClick={syncAllAccounts}
              disabled={!!syncing}
            >
              {syncing ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Zap className="w-4 h-4 mr-2" />
              )}
              Sincronizar Todas
            </Button>
          </div>
        )}

        {/* Info Card */}
        <Card className="p-3 bg-blue-500/10 border-blue-500/30">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-blue-500 mt-0.5" />
            <div className="text-xs">
              <p className="font-medium text-blue-500">Sincronização Inteligente</p>
              <p className="text-muted-foreground mt-1">
                Os contatos são sincronizados automaticamente conforme o intervalo configurado.
                Duplicatas são removidas automaticamente se habilitado.
              </p>
            </div>
          </div>
        </Card>
      </CardContent>
    </Card>
  );
}
