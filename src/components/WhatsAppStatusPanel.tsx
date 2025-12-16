import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { 
  MessageCircle, 
  Wifi, 
  WifiOff, 
  Clock, 
  RefreshCw,
  ExternalLink,
  ChevronRight
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

interface WhatsAppAccount {
  id: string;
  account_name: string;
  is_verified: boolean;
  is_active: boolean;
  metadata: {
    browser_status?: string;
    connected_at?: string;
    phone?: string;
  } | null;
  updated_at: string;
}

export default function WhatsAppStatusPanel() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [accounts, setAccounts] = useState<WhatsAppAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (user) {
      fetchAccounts();
      
      // Set up realtime subscription
      const channel = supabase
        .channel('whatsapp-status-dashboard')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'social_accounts',
            filter: `user_id=eq.${user.id}`
          },
          () => {
            fetchAccounts();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [user]);

  const fetchAccounts = async () => {
    try {
      const { data, error } = await supabase
        .from("social_accounts")
        .select("id, account_name, is_verified, is_active, metadata, updated_at")
        .eq("user_id", user?.id)
        .eq("platform", "whatsapp")
        .order("created_at", { ascending: false });

      if (error) throw error;
      
      setAccounts((data || []).map(acc => ({
        ...acc,
        metadata: acc.metadata as WhatsAppAccount['metadata']
      })));
    } catch (error) {
      console.error("Error fetching WhatsApp accounts:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchAccounts();
    setTimeout(() => setRefreshing(false), 500);
  };

  const getConnectionStatus = (account: WhatsAppAccount) => {
    const metadata = account.metadata;
    const browserStatus = metadata?.browser_status;
    const connectedAt = metadata?.connected_at;
    
    if (account.is_verified && browserStatus === "connected") {
      // Check if connected recently (within last 5 minutes)
      if (connectedAt) {
        const connectedDate = new Date(connectedAt);
        const now = new Date();
        const diffMinutes = (now.getTime() - connectedDate.getTime()) / (1000 * 60);
        
        if (diffMinutes < 5) {
          return { status: "online", label: "Online", color: "text-whatsapp" };
        }
      }
      return { status: "connected", label: "Conectado", color: "text-whatsapp" };
    }
    
    if (account.is_active && !account.is_verified) {
      return { status: "pending", label: "Aguardando conexão", color: "text-yellow-500" };
    }
    
    if (!account.is_active) {
      return { status: "inactive", label: "Inativo", color: "text-muted-foreground" };
    }
    
    return { status: "offline", label: "Desconectado", color: "text-destructive" };
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "online":
      case "connected":
        return <Wifi className="w-4 h-4" />;
      case "pending":
        return <Clock className="w-4 h-4" />;
      default:
        return <WifiOff className="w-4 h-4" />;
    }
  };

  if (loading) {
    return (
      <div className="glass rounded-xl p-4 sm:p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-lg bg-whatsapp/20 flex items-center justify-center">
            <MessageCircle className="w-5 h-5 text-whatsapp" />
          </div>
          <div>
            <h3 className="font-display font-bold text-lg">WhatsApp</h3>
            <p className="text-xs text-muted-foreground">Carregando...</p>
          </div>
        </div>
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="h-16 bg-muted/50 rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (accounts.length === 0) {
    return (
      <div className="glass rounded-xl p-4 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-whatsapp/20 flex items-center justify-center">
              <MessageCircle className="w-5 h-5 text-whatsapp" />
            </div>
            <div>
              <h3 className="font-display font-bold text-lg">WhatsApp</h3>
              <p className="text-xs text-muted-foreground">Status das contas</p>
            </div>
          </div>
        </div>
        
        <div className="text-center py-6">
          <div className="w-16 h-16 mx-auto rounded-full bg-muted/50 flex items-center justify-center mb-3">
            <MessageCircle className="w-8 h-8 text-muted-foreground" />
          </div>
          <p className="text-muted-foreground mb-4">Nenhuma conta WhatsApp cadastrada</p>
          <Button 
            onClick={() => navigate("/unified-accounts")}
            className="bg-whatsapp hover:bg-whatsapp/90"
          >
            <MessageCircle className="w-4 h-4 mr-2" />
            Adicionar WhatsApp
          </Button>
        </div>
      </div>
    );
  }

  const connectedCount = accounts.filter(a => a.is_verified).length;
  const totalCount = accounts.length;

  return (
    <div className="glass rounded-xl p-4 sm:p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-whatsapp/20 flex items-center justify-center">
            <MessageCircle className="w-5 h-5 text-whatsapp" />
          </div>
          <div>
            <h3 className="font-display font-bold text-lg">WhatsApp</h3>
            <p className="text-xs text-muted-foreground">
              {connectedCount}/{totalCount} {connectedCount === 1 ? "conectada" : "conectadas"}
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={handleRefresh}
            disabled={refreshing}
            className="h-8 w-8"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/unified-accounts")}
            className="text-xs"
          >
            Gerenciar
            <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </div>
      </div>

      {/* Status summary bar */}
      <div className="h-2 bg-muted rounded-full overflow-hidden mb-4">
        <div 
          className="h-full bg-whatsapp transition-all duration-500"
          style={{ width: `${(connectedCount / totalCount) * 100}%` }}
        />
      </div>

      {/* Accounts list */}
      <div className="space-y-2 max-h-64 overflow-y-auto">
        {accounts.map((account) => {
          const { status, label, color } = getConnectionStatus(account);
          const metadata = account.metadata;
          
          return (
            <div
              key={account.id}
              className={`flex items-center justify-between p-3 rounded-lg transition-colors ${
                status === "online" || status === "connected"
                  ? "bg-whatsapp/10 border border-whatsapp/20"
                  : "bg-muted/30 border border-transparent"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className={`relative flex-shrink-0`}>
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                    status === "online" || status === "connected" 
                      ? "bg-whatsapp/20" 
                      : "bg-muted"
                  }`}>
                    <MessageCircle className={`w-5 h-5 ${
                      status === "online" || status === "connected"
                        ? "text-whatsapp"
                        : "text-muted-foreground"
                    }`} />
                  </div>
                  {/* Status indicator dot */}
                  <div className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-background ${
                    status === "online" ? "bg-whatsapp animate-pulse" :
                    status === "connected" ? "bg-whatsapp" :
                    status === "pending" ? "bg-yellow-500" :
                    "bg-muted-foreground"
                  }`} />
                </div>
                
                <div className="min-w-0">
                  <p className="font-medium text-sm truncate">{account.account_name}</p>
                  {metadata?.phone && (
                    <p className="text-xs text-muted-foreground truncate">{metadata.phone}</p>
                  )}
                </div>
              </div>
              
              <div className="flex items-center gap-2 flex-shrink-0">
                <div className={`flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium ${color} ${
                  status === "online" || status === "connected"
                    ? "bg-whatsapp/10"
                    : "bg-muted/50"
                }`}>
                  {getStatusIcon(status)}
                  <span className="hidden sm:inline">{label}</span>
                </div>
                
                {(status === "offline" || status === "pending") && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => navigate("/unified-accounts")}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick stats */}
      {accounts.length > 0 && (
        <div className="mt-4 pt-4 border-t border-border grid grid-cols-3 gap-2 text-center">
          <div>
            <p className="text-lg font-bold text-whatsapp">{connectedCount}</p>
            <p className="text-xs text-muted-foreground">Online</p>
          </div>
          <div>
            <p className="text-lg font-bold text-yellow-500">
              {accounts.filter(a => !a.is_verified && a.is_active).length}
            </p>
            <p className="text-xs text-muted-foreground">Pendentes</p>
          </div>
          <div>
            <p className="text-lg font-bold text-muted-foreground">
              {accounts.filter(a => !a.is_active).length}
            </p>
            <p className="text-xs text-muted-foreground">Inativos</p>
          </div>
        </div>
      )}
    </div>
  );
}
