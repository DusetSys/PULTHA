import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";

const KEEP_ALIVE_INTERVAL_MS = 5 * 60 * 1000; // 5 minutos

/**
 * Mantém o servidor Puppeteer "acordado" enquanto o app estiver aberto.
 * (Sem um agendador no backend, não é possível manter 24/7 se ninguém estiver usando o app.)
 */
export function usePuppeteerKeepAlive(enabled: boolean = true) {
  const intervalRef = useRef<number | null>(null);
  const lastPingRef = useRef<Date | null>(null);

  useEffect(() => {
    if (!enabled) {
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    let cancelled = false;

    const pingServer = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!data.session) return; // não pingar sem login

        const { error } = await supabase.functions.invoke("puppeteer-whatsapp", {
          body: { action: "health_check" },
        });

        if (cancelled) return;

        if (!error) {
          lastPingRef.current = new Date();
        }
      } catch {
        // silencioso: não queremos poluir o console do usuário
      }
    };

    // ping inicial
    void pingServer();

    intervalRef.current = window.setInterval(() => {
      void pingServer();
    }, KEEP_ALIVE_INTERVAL_MS);

    return () => {
      cancelled = true;
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [enabled]);

  return { lastPing: lastPingRef.current };
}
