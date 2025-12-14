import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface PlatformCounts {
  [key: string]: number;
}

export function usePlatformAccountCounts() {
  const { user } = useAuth();
  const [counts, setCounts] = useState<PlatformCounts>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setCounts({});
      setLoading(false);
      return;
    }

    const fetchCounts = async () => {
      try {
        const { data, error } = await supabase
          .from("social_accounts")
          .select("platform")
          .eq("user_id", user.id);

        if (error) throw error;

        const platformCounts: PlatformCounts = {};
        data?.forEach((account) => {
          platformCounts[account.platform] = (platformCounts[account.platform] || 0) + 1;
        });

        setCounts(platformCounts);
      } catch (error) {
        console.error("Error fetching platform counts:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchCounts();

    // Subscribe to realtime updates
    const channel = supabase
      .channel("social_accounts_changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "social_accounts",
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          fetchCounts();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  return { counts, loading };
}
