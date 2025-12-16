import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { 
  User, 
  ArrowRight, 
  RefreshCw, 
  CheckCircle2, 
  AlertCircle,
  Clock
} from "lucide-react";
import { cn } from "@/lib/utils";

interface SocialAccount {
  id: string;
  account_name: string;
  platform: string;
  is_active: boolean;
  hourly_limit: number | null;
  daily_limit: number | null;
  sends_this_hour: number | null;
  sends_today: number | null;
}

interface AccountRotationIndicatorProps {
  platform: string;
  currentAccountId?: string | null;
  selectedAccountIds?: string[];
  className?: string;
  onAccountChange?: (accountId: string) => void;
}

export default function AccountRotationIndicator({
  platform,
  currentAccountId,
  selectedAccountIds = [],
  className,
  onAccountChange,
}: AccountRotationIndicatorProps) {
  const { user } = useAuth();
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [rotationHistory, setRotationHistory] = useState<Array<{
    time: string;
    from: string;
    to: string;
    reason: string;
  }>>([]);

  const fetchAccounts = async () => {
    if (!user) return;

    let query = supabase
      .from("social_accounts")
      .select("*")
      .eq("user_id", user.id)
      .eq("platform", platform)
      .eq("is_active", true);

    if (selectedAccountIds.length > 0) {
      query = query.in("id", selectedAccountIds);
    }

    const { data, error } = await query;

    if (!error && data) {
      setAccounts(data);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchAccounts();

    // Subscribe to account changes
    const channel = supabase
      .channel(`social_accounts_rotation_${user?.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "social_accounts",
          filter: `user_id=eq.${user?.id}`,
        },
        () => {
          fetchAccounts();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, platform, selectedAccountIds]);

  const currentAccount = accounts.find((a) => a.id === currentAccountId);
  
  const getCapacityInfo = (account: SocialAccount) => {
    const hourlyLimit = account.hourly_limit || 60;
    const dailyLimit = account.daily_limit || 500;
    const sendsThisHour = account.sends_this_hour || 0;
    const sendsToday = account.sends_today || 0;

    const hourlyRemaining = Math.max(0, hourlyLimit - sendsThisHour);
    const dailyRemaining = Math.max(0, dailyLimit - sendsToday);

    const hourlyPercent = (sendsThisHour / hourlyLimit) * 100;
    const dailyPercent = (sendsToday / dailyLimit) * 100;

    return {
      hourlyLimit,
      dailyLimit,
      sendsThisHour,
      sendsToday,
      hourlyRemaining,
      dailyRemaining,
      hourlyPercent,
      dailyPercent,
      canSend: hourlyRemaining > 0 && dailyRemaining > 0,
    };
  };

  const getNextAccount = (): SocialAccount | null => {
    const availableAccounts = accounts.filter((a) => {
      if (a.id === currentAccountId) return false;
      const capacity = getCapacityInfo(a);
      return capacity.canSend;
    });

    if (availableAccounts.length === 0) return null;

    // Sort by available capacity (weighted)
    return availableAccounts.sort((a, b) => {
      const capA = getCapacityInfo(a);
      const capB = getCapacityInfo(b);
      return capB.hourlyRemaining + capB.dailyRemaining - (capA.hourlyRemaining + capA.dailyRemaining);
    })[0];
  };

  const getTotalCapacity = () => {
    return accounts.reduce((total, acc) => {
      const cap = getCapacityInfo(acc);
      return total + Math.min(cap.hourlyRemaining, cap.dailyRemaining);
    }, 0);
  };

  const nextAccount = getNextAccount();

  const addRotationHistory = (from: string, to: string, reason: string) => {
    setRotationHistory((prev) => [
      {
        time: new Date().toLocaleTimeString("pt-BR"),
        from,
        to,
        reason,
      },
      ...prev,
    ].slice(0, 10));
  };

  if (loading) {
    return (
      <Card className={cn("border-border/50", className)}>
        <CardContent className="py-6">
          <div className="flex items-center justify-center">
            <RefreshCw className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn("border-border/50", className)}>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <RefreshCw className="h-4 w-4 text-primary" />
          Rotação de Contas
          <Badge variant="outline" className="ml-auto">
            {accounts.length} {accounts.length === 1 ? "conta" : "contas"}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Current Account */}
        {currentAccount && (
          <div className="p-3 bg-whatsapp/10 rounded-lg border border-whatsapp/20">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-full bg-whatsapp/20 flex items-center justify-center">
                <User className="h-4 w-4 text-whatsapp" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium">{currentAccount.account_name}</p>
                <p className="text-xs text-muted-foreground">Conta Ativa</p>
              </div>
              <Badge className="bg-whatsapp text-white">
                <CheckCircle2 className="h-3 w-3 mr-1" />
                Ativo
              </Badge>
            </div>
            
            {/* Capacity Bars */}
            {(() => {
              const cap = getCapacityInfo(currentAccount);
              return (
                <div className="space-y-2">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span>Hora: {cap.sendsThisHour}/{cap.hourlyLimit}</span>
                      <span className="text-whatsapp">{cap.hourlyRemaining} restantes</span>
                    </div>
                    <Progress 
                      value={cap.hourlyPercent} 
                      className="h-1.5"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span>Dia: {cap.sendsToday}/{cap.dailyLimit}</span>
                      <span className="text-whatsapp">{cap.dailyRemaining} restantes</span>
                    </div>
                    <Progress 
                      value={cap.dailyPercent} 
                      className="h-1.5"
                    />
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* Next Account Preview */}
        {nextAccount && (
          <div className="flex items-center gap-2">
            <ArrowRight className="h-4 w-4 text-muted-foreground" />
            <div className="flex-1 p-2 bg-muted/50 rounded-lg">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-sm">{nextAccount.account_name}</p>
                  <p className="text-xs text-muted-foreground">
                    Próxima conta ({getCapacityInfo(nextAccount).hourlyRemaining} envios/hora disponíveis)
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Total Capacity */}
        <div className="p-2 bg-primary/5 rounded-lg flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Capacidade Total</span>
          <Badge variant="outline" className="font-mono">
            {getTotalCapacity()} envios disponíveis
          </Badge>
        </div>

        {/* All Accounts List */}
        <div className="space-y-1">
          <span className="text-xs font-medium text-muted-foreground">Todas as Contas</span>
          {accounts.map((account) => {
            const cap = getCapacityInfo(account);
            const isActive = account.id === currentAccountId;
            
            return (
              <div
                key={account.id}
                className={cn(
                  "flex items-center gap-2 p-2 rounded-lg transition-colors",
                  isActive ? "bg-whatsapp/10" : "bg-muted/30 hover:bg-muted/50"
                )}
              >
                <div className={cn(
                  "w-2 h-2 rounded-full",
                  cap.canSend ? "bg-whatsapp" : "bg-destructive"
                )} />
                <span className="text-sm flex-1 truncate">{account.account_name}</span>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  <span>{cap.hourlyRemaining}</span>
                  <span>/</span>
                  <span>{cap.dailyRemaining}</span>
                </div>
                {!cap.canSend && (
                  <AlertCircle className="h-4 w-4 text-destructive" />
                )}
              </div>
            );
          })}
        </div>

        {/* Rotation History */}
        {rotationHistory.length > 0 && (
          <div className="space-y-1">
            <span className="text-xs font-medium text-muted-foreground">Histórico de Rotação</span>
            <div className="space-y-1 max-h-24 overflow-y-auto">
              {rotationHistory.map((entry, idx) => (
                <div key={idx} className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="font-mono">{entry.time}</span>
                  <span className="truncate">
                    {entry.from} → {entry.to}
                  </span>
                  <Badge variant="outline" className="text-[10px]">{entry.reason}</Badge>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
