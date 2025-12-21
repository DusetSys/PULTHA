import { useEffect, useRef } from 'react';

const PUPPETEER_SERVER_URL = 'https://whatsapp-puppeteer-server.onrender.com';
const KEEP_ALIVE_INTERVAL = 5 * 60 * 1000; // 5 minutos

export const usePuppeteerKeepAlive = (enabled: boolean = true) => {
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastPingRef = useRef<Date | null>(null);

  useEffect(() => {
    if (!enabled) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    const pingServer = async () => {
      try {
        const response = await fetch(`${PUPPETEER_SERVER_URL}/health`, {
          method: 'GET',
          signal: AbortSignal.timeout(10000),
        });
        
        if (response.ok) {
          lastPingRef.current = new Date();
          console.log('[KeepAlive] Servidor Puppeteer mantido ativo:', lastPingRef.current.toLocaleTimeString());
        }
      } catch (error) {
        console.log('[KeepAlive] Ping falhou (servidor pode estar dormindo):', error);
      }
    };

    // Ping inicial
    pingServer();

    // Configurar intervalo
    intervalRef.current = setInterval(pingServer, KEEP_ALIVE_INTERVAL);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [enabled]);

  return {
    lastPing: lastPingRef.current,
  };
};
