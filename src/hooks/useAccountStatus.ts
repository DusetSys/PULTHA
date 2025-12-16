import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface AccountStatus {
  id: string;
  platform: string;
  account_name: string;
  is_active: boolean;
  is_verified: boolean;
  last_used?: string;
  status: "online" | "warning" | "offline" | "pending";
  statusMessage: string;
}

export interface PlatformStatus {
  platform: string;
  total: number;
  online: number;
  warning: number;
  offline: number;
  pending: number;
  accounts: AccountStatus[];
}

export function useAccountStatus() {
  const { user } = useAuth();
  const [accounts, setAccounts] = useState<AccountStatus[]>([]);
  const [platformStatuses, setPlatformStatuses] = useState<Record<string, PlatformStatus>>({});
  const [loading, setLoading] = useState(true);
  const [hasAnyAccount, setHasAnyAccount] = useState(false);

  useEffect(() => {
    if (!user) {
      setAccounts([]);
      setPlatformStatuses({});
      setLoading(false);
      return;
    }

    const fetchAccounts = async () => {
      try {
        const { data, error } = await supabase
          .from("social_accounts")
          .select("*")
          .eq("user_id", user.id);

        if (error) throw error;

        const accountStatuses: AccountStatus[] = (data || []).map((account) => {
          let status: AccountStatus["status"] = "pending";
          let statusMessage = "Aguardando verificação";

          if (account.is_verified && account.is_active) {
            // Check if used recently (within 24 hours)
            const lastUsed = account.last_hour_reset ? new Date(account.last_hour_reset) : null;
            const hoursSinceUse = lastUsed ? (Date.now() - lastUsed.getTime()) / (1000 * 60 * 60) : 999;

            if (hoursSinceUse < 24) {
              status = "online";
              statusMessage = "Funcionando normalmente";
            } else if (hoursSinceUse < 72) {
              status = "warning";
              statusMessage = "Sem atividade recente";
            } else {
              status = "warning";
              statusMessage = "Verificar conexão";
            }
          } else if (!account.is_verified) {
            status = "pending";
            statusMessage = "Pendente de verificação";
          } else if (!account.is_active) {
            status = "offline";
            statusMessage = "Conta desativada";
          }

          return {
            id: account.id,
            platform: account.platform,
            account_name: account.account_name,
            is_active: account.is_active || false,
            is_verified: account.is_verified || false,
            last_used: account.last_hour_reset || undefined,
            status,
            statusMessage,
          };
        });

        setAccounts(accountStatuses);
        setHasAnyAccount(accountStatuses.length > 0);

        // Group by platform
        const grouped: Record<string, PlatformStatus> = {};
        accountStatuses.forEach((account) => {
          if (!grouped[account.platform]) {
            grouped[account.platform] = {
              platform: account.platform,
              total: 0,
              online: 0,
              warning: 0,
              offline: 0,
              pending: 0,
              accounts: [],
            };
          }
          grouped[account.platform].total++;
          grouped[account.platform][account.status]++;
          grouped[account.platform].accounts.push(account);
        });

        setPlatformStatuses(grouped);
      } catch (error) {
        console.error("Error fetching account statuses:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchAccounts();

    // Subscribe to realtime updates
    const channel = supabase
      .channel("account_status_changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "social_accounts",
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          fetchAccounts();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  const getOverallHealth = () => {
    if (accounts.length === 0) return { percentage: 0, label: "Sem contas" };
    const online = accounts.filter((a) => a.status === "online").length;
    const percentage = Math.round((online / accounts.length) * 100);
    
    if (percentage >= 80) return { percentage, label: "Excelente" };
    if (percentage >= 60) return { percentage, label: "Bom" };
    if (percentage >= 40) return { percentage, label: "Atenção" };
    return { percentage, label: "Crítico" };
  };

  return {
    accounts,
    platformStatuses,
    loading,
    hasAnyAccount,
    getOverallHealth,
  };
}
