import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface SendSession {
  id: string;
  user_id: string;
  campaign_id: string;
  platform: string;
  status: "idle" | "running" | "paused" | "completed" | "error";
  current_account_id: string | null;
  total_to_send: number;
  total_sent: number;
  total_failed: number;
  invalid_detected: number;
  started_at: string | null;
  paused_at: string | null;
  completed_at: string | null;
  last_activity_at: string | null;
  settings: {
    delay: number;
    maxPerHour: number;
    maxPerDay: number;
    pauseOnLimit: boolean;
    detectInvalid: boolean;
  };
  activity_log: Array<{
    timestamp: string;
    type: "info" | "success" | "error" | "warning";
    message: string;
  }>;
}

export interface ActivityLogEntry {
  timestamp: string;
  type: "info" | "success" | "error" | "warning";
  message: string;
}

export function useSendSession(campaignId: string | undefined) {
  const { user } = useAuth();
  const [session, setSession] = useState<SendSession | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchSession = useCallback(async () => {
    if (!campaignId || !user) return;

    const { data, error } = await supabase
      .from("send_sessions")
      .select("*")
      .eq("campaign_id", campaignId)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!error && data) {
      setSession(data as unknown as SendSession);
    }
    setLoading(false);
  }, [campaignId, user]);

  useEffect(() => {
    fetchSession();
  }, [fetchSession]);

  // Subscribe to realtime updates
  useEffect(() => {
    if (!campaignId || !user) return;

    const channel = supabase
      .channel(`send_session_${campaignId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "send_sessions",
          filter: `campaign_id=eq.${campaignId}`,
        },
        (payload) => {
          if (payload.new) {
            setSession(payload.new as unknown as SendSession);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [campaignId, user]);

  const createSession = useCallback(
    async (platform: string, totalContacts: number, settings: SendSession["settings"]) => {
      if (!user || !campaignId) return null;

      const { data, error } = await supabase
        .from("send_sessions")
        .insert({
          user_id: user.id,
          campaign_id: campaignId,
          platform,
          status: "idle",
          total_to_send: totalContacts,
          settings,
          activity_log: [
            {
              timestamp: new Date().toISOString(),
              type: "info",
              message: "Sessão de disparo criada",
            },
          ],
        })
        .select()
        .single();

      if (!error && data) {
        setSession(data as unknown as SendSession);
        return data as unknown as SendSession;
      }
      return null;
    },
    [user, campaignId]
  );

  const updateSession = useCallback(
    async (updates: Partial<SendSession>) => {
      if (!session) return;

      const { error } = await supabase
        .from("send_sessions")
        .update({
          ...updates,
          last_activity_at: new Date().toISOString(),
        })
        .eq("id", session.id);

      if (!error) {
        setSession((prev) => (prev ? { ...prev, ...updates } : null));
      }
    },
    [session]
  );

  const addActivityLog = useCallback(
    async (entry: ActivityLogEntry) => {
      if (!session) return;

      const newLog: ActivityLogEntry[] = [...(session.activity_log || []), entry].slice(-100);

      await supabase
        .from("send_sessions")
        .update({
          activity_log: newLog as unknown as null,
          last_activity_at: new Date().toISOString(),
        })
        .eq("id", session.id);

      setSession((prev) => (prev ? { ...prev, activity_log: newLog } : null));
    },
    [session]
  );

  const startSession = useCallback(async () => {
    if (!session) return;
    await updateSession({
      status: "running",
      started_at: new Date().toISOString(),
      paused_at: null,
    });
    await addActivityLog({
      timestamp: new Date().toISOString(),
      type: "info",
      message: "▶️ Disparo iniciado",
    });
  }, [session, updateSession, addActivityLog]);

  const pauseSession = useCallback(async () => {
    if (!session) return;
    await updateSession({
      status: "paused",
      paused_at: new Date().toISOString(),
    });
    await addActivityLog({
      timestamp: new Date().toISOString(),
      type: "warning",
      message: "⏸️ Disparo pausado",
    });
  }, [session, updateSession, addActivityLog]);

  const stopSession = useCallback(async () => {
    if (!session) return;
    await updateSession({
      status: "completed",
      completed_at: new Date().toISOString(),
    });
    await addActivityLog({
      timestamp: new Date().toISOString(),
      type: "info",
      message: "⏹️ Disparo finalizado",
    });
  }, [session, updateSession, addActivityLog]);

  const incrementSent = useCallback(async () => {
    if (!session) return;
    await supabase
      .from("send_sessions")
      .update({
        total_sent: (session.total_sent || 0) + 1,
        last_activity_at: new Date().toISOString(),
      })
      .eq("id", session.id);
  }, [session]);

  const incrementFailed = useCallback(async () => {
    if (!session) return;
    await supabase
      .from("send_sessions")
      .update({
        total_failed: (session.total_failed || 0) + 1,
        last_activity_at: new Date().toISOString(),
      })
      .eq("id", session.id);
  }, [session]);

  const incrementInvalid = useCallback(async () => {
    if (!session) return;
    await supabase
      .from("send_sessions")
      .update({
        invalid_detected: (session.invalid_detected || 0) + 1,
        last_activity_at: new Date().toISOString(),
      })
      .eq("id", session.id);
  }, [session]);

  return {
    session,
    loading,
    createSession,
    updateSession,
    addActivityLog,
    startSession,
    pauseSession,
    stopSession,
    incrementSent,
    incrementFailed,
    incrementInvalid,
    refetch: fetchSession,
  };
}
