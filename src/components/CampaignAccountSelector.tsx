import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { MessageCircle, Send, Users, Shuffle, AlertCircle } from "lucide-react";

interface SocialAccount {
  id: string;
  account_name: string;
  platform: string;
  is_active: boolean;
  daily_limit: number;
  hourly_limit: number;
  sends_today: number;
  sends_this_hour: number;
}

interface AccountRule {
  accountId: string;
  weight: number;
  maxMessages: number | null;
}

interface CampaignAccountSelectorProps {
  platform: string;
  selectedAccounts: AccountRule[];
  onAccountsChange: (accounts: AccountRule[]) => void;
  maxContacts?: number;
}

export default function CampaignAccountSelector({
  platform,
  selectedAccounts,
  onAccountsChange,
  maxContacts = 0,
}: CampaignAccountSelectorProps) {
  const { user } = useAuth();
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user && platform) {
      fetchAccounts();
    }
  }, [user, platform]);

  const fetchAccounts = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("social_accounts")
      .select("id, account_name, platform, is_active, daily_limit, hourly_limit, sends_today, sends_this_hour")
      .eq("platform", platform)
      .eq("is_active", true);

    if (data) {
      setAccounts(data);
    }
    setLoading(false);
  };

  const toggleAccount = (accountId: string) => {
    const isSelected = selectedAccounts.some((a) => a.accountId === accountId);
    
    if (isSelected) {
      onAccountsChange(selectedAccounts.filter((a) => a.accountId !== accountId));
    } else {
      onAccountsChange([
        ...selectedAccounts,
        { accountId, weight: 1, maxMessages: null },
      ]);
    }
  };

  const updateAccountRule = (accountId: string, field: "weight" | "maxMessages", value: number | null) => {
    onAccountsChange(
      selectedAccounts.map((a) =>
        a.accountId === accountId ? { ...a, [field]: value } : a
      )
    );
  };

  const getAvailableCapacity = (account: SocialAccount) => {
    const dailyRemaining = account.daily_limit - account.sends_today;
    const hourlyRemaining = account.hourly_limit - account.sends_this_hour;
    return Math.min(dailyRemaining, hourlyRemaining);
  };

  const getTotalCapacity = () => {
    return selectedAccounts.reduce((total, rule) => {
      const account = accounts.find((a) => a.id === rule.accountId);
      if (!account) return total;
      const capacity = rule.maxMessages ?? getAvailableCapacity(account);
      return total + capacity;
    }, 0);
  };

  const totalCapacity = getTotalCapacity();
  const hasEnoughCapacity = maxContacts === 0 || totalCapacity >= maxContacts;

  if (loading) {
    return (
      <div className="text-center py-4 text-muted-foreground text-sm">
        Carregando contas...
      </div>
    );
  }

  if (accounts.length === 0) {
    return (
      <div className="text-center py-4 border border-dashed rounded-lg">
        <AlertCircle className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
        <p className="text-sm text-muted-foreground">
          Nenhuma conta {platform === "whatsapp" ? "WhatsApp" : "Telegram"} configurada
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          Adicione contas em "Contas Unificadas"
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Shuffle className="w-4 h-4" />
          Rotação de Contas
        </div>
        {selectedAccounts.length > 0 && (
          <Badge variant={hasEnoughCapacity ? "secondary" : "destructive"} className="text-xs">
            Capacidade: {totalCapacity} msgs
          </Badge>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        Selecione múltiplas contas para alternar durante o disparo
      </p>

      <div className="space-y-2 max-h-48 overflow-y-auto">
        {accounts.map((account) => {
          const isSelected = selectedAccounts.some((a) => a.accountId === account.id);
          const rule = selectedAccounts.find((a) => a.accountId === account.id);
          const availableCapacity = getAvailableCapacity(account);

          return (
            <div
              key={account.id}
              className={`p-3 rounded-lg border transition-colors ${
                isSelected
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-primary/50"
              }`}
            >
              <div
                className="flex items-center gap-3 cursor-pointer"
                onClick={() => toggleAccount(account.id)}
              >
                <Checkbox checked={isSelected} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    {platform === "whatsapp" ? (
                      <MessageCircle className="w-4 h-4 text-whatsapp shrink-0" />
                    ) : (
                      <Send className="w-4 h-4 text-telegram shrink-0" />
                    )}
                    <span className="font-medium text-sm truncate">
                      {account.account_name}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Users className="w-3 h-3" />
                      {availableCapacity} disponíveis
                    </span>
                    <span>
                      ({account.sends_today}/{account.daily_limit} hoje)
                    </span>
                  </div>
                </div>
              </div>

              {isSelected && (
                <div className="mt-3 pt-3 border-t border-border/50 grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">
                      Peso (prioridade)
                    </label>
                    <Input
                      type="number"
                      min="1"
                      max="10"
                      value={rule?.weight || 1}
                      onChange={(e) =>
                        updateAccountRule(account.id, "weight", parseInt(e.target.value) || 1)
                      }
                      className="h-8 text-sm"
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">
                      Máx mensagens
                    </label>
                    <Input
                      type="number"
                      min="1"
                      placeholder="Auto"
                      value={rule?.maxMessages || ""}
                      onChange={(e) =>
                        updateAccountRule(
                          account.id,
                          "maxMessages",
                          e.target.value ? parseInt(e.target.value) : null
                        )
                      }
                      className="h-8 text-sm"
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {selectedAccounts.length > 1 && (
        <div className="p-2 rounded-lg bg-whatsapp/10 text-xs text-whatsapp flex items-center gap-2">
          <Shuffle className="w-4 h-4" />
          <span>
            Rotação ativa: {selectedAccounts.length} contas serão alternadas
          </span>
        </div>
      )}

      {!hasEnoughCapacity && maxContacts > 0 && (
        <div className="p-2 rounded-lg bg-destructive/10 text-xs text-destructive flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          <span>
            Capacidade insuficiente para {maxContacts} contatos
          </span>
        </div>
      )}
    </div>
  );
}
