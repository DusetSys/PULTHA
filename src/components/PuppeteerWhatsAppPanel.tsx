import { useState, useEffect, useRef } from "react";
import { usePuppeteerWhatsApp } from "@/hooks/usePuppeteerWhatsApp";
import { useAlertSound } from "@/hooks/useAlertSound";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Loader2,
  QrCode,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Camera,
  Power,
  Wifi,
  WifiOff,
  Server,
} from "lucide-react";

interface PuppeteerWhatsAppPanelProps {
  accountId: string;
  accountName: string;
  onConnected?: (phoneNumber?: string) => void;
  onDisconnected?: () => void;
}

export default function PuppeteerWhatsAppPanel({
  accountId,
  accountName,
  onConnected,
  onDisconnected,
}: PuppeteerWhatsAppPanelProps) {
  const {
    loading,
    session,
    serverStatus,
    serverMessage,
    checkServerHealth,
    createSession,
    checkStatus,
    takeScreenshot,
    closeSession,
  } = usePuppeteerWhatsApp();

  const { playAlertSound } = useAlertSound();
  const prevServerStatus = useRef(serverStatus);

  const [showDialog, setShowDialog] = useState(false);
  const [pollingActive, setPollingActive] = useState(false);
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [wakeUpActive, setWakeUpActive] = useState(false);
  const [wakeUpTimeLeft, setWakeUpTimeLeft] = useState(0);
  const pendingConnectRef = useRef(false);

  // Play sound when server comes online
  useEffect(() => {
    if (prevServerStatus.current !== "online" && serverStatus === "online") {
      playAlertSound("success");
    }
    prevServerStatus.current = serverStatus;
  }, [serverStatus, playAlertSound]);

  // Check server health on mount
  useEffect(() => {
    checkServerHealth();
  }, [checkServerHealth]);

  // Se o usuário clicou em conectar enquanto estava "iniciando",
  // tenta automaticamente criar a sessão assim que o servidor ficar online.
  useEffect(() => {
    if (!pendingConnectRef.current) return;
    if (serverStatus !== "online") return;

    pendingConnectRef.current = false;
    setPollingActive(true);
    const sessionId = `wa_${accountId}_${Date.now()}`;
    void createSession(sessionId);
  }, [serverStatus, accountId, createSession]);

  // Wake up server: retry every 5s for up to 3 minutes
  useEffect(() => {
    if (!wakeUpActive) return;

    if (serverStatus === "online") {
      setWakeUpActive(false);
      setWakeUpTimeLeft(0);
      return;
    }

    if (wakeUpTimeLeft <= 0) {
      setWakeUpActive(false);
      return;
    }

    const interval = window.setInterval(() => {
      setWakeUpTimeLeft((prev) => prev - 1);
    }, 1000);

    const retryTimeout = window.setTimeout(() => {
      void checkServerHealth();
    }, 5000);

    return () => {
      window.clearInterval(interval);
      window.clearTimeout(retryTimeout);
    };
  }, [wakeUpActive, wakeUpTimeLeft, serverStatus, checkServerHealth]);

  // Poll for connection status when waiting for QR scan
  useEffect(() => {
    if (!session?.sessionId || session.status !== "waiting_scan" || !pollingActive) {
      return;
    }

    const interval = window.setInterval(async () => {
      const updated = await checkStatus(session.sessionId);
      if (updated?.status === "connected") {
        setPollingActive(false);
        onConnected?.(updated.phoneNumber);
      }
    }, 3000);

    return () => window.clearInterval(interval);
  }, [session, pollingActive, checkStatus, onConnected]);

  const startWakeUp = () => {
    setWakeUpActive(true);
    setWakeUpTimeLeft(180);
    void checkServerHealth();
  };

  const handleConnect = async () => {
    setShowDialog(true);
    setScreenshot(null);

    if (serverStatus !== "online") {
      // Auto-wake + auto-connect
      pendingConnectRef.current = true;
      setPollingActive(false);
      if (!wakeUpActive) startWakeUp();
      return;
    }

    setPollingActive(true);
    const sessionId = `wa_${accountId}_${Date.now()}`;
    await createSession(sessionId);
  };

  const handleRefreshQr = async () => {
    if (!session?.sessionId) return;
    await closeSession(session.sessionId);
    const sessionId = `wa_${accountId}_${Date.now()}`;
    await createSession(sessionId);
  };

  const handleTakeScreenshot = async () => {
    if (!session?.sessionId) return;
    const img = await takeScreenshot(session.sessionId);
    if (img) setScreenshot(img);
  };

  const handleDisconnect = async () => {
    if (session?.sessionId) {
      await closeSession(session.sessionId);
    }
    pendingConnectRef.current = false;
    setShowDialog(false);
    setPollingActive(false);
    setScreenshot(null);
    onDisconnected?.();
  };

  const handleCheckHealth = async () => {
    setCheckingHealth(true);
    await checkServerHealth();
    setCheckingHealth(false);
  };

  const handleWakeUp = () => {
    pendingConnectRef.current = false;
    startWakeUp();
  };

  const handleClose = () => {
    pendingConnectRef.current = false;
    setShowDialog(false);
    setPollingActive(false);
    if (session?.status !== "connected" && session?.sessionId) {
      closeSession(session.sessionId);
    }
  };

  const statusLabel =
    serverStatus === "checking"
      ? "Verificando..."
      : serverStatus === "starting"
      ? "Iniciando..."
      : serverStatus === "online"
      ? "Online"
      : "Offline";

  const statusVariantClass =
    serverStatus === "online"
      ? "bg-green-500/10 text-green-500 border-green-500/30"
      : serverStatus === "offline"
      ? "bg-red-500/10 text-red-500 border-red-500/30"
      : "bg-muted";

  return (
    <>
      <Card className="glass border-whatsapp/30">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm flex items-center gap-2">
              <Server className="w-4 h-4" />
              Servidor Puppeteer
            </CardTitle>
            <Badge variant="outline" className={statusVariantClass}>
              {serverStatus === "checking" || serverStatus === "starting" ? (
                <Loader2 className="w-3 h-3 mr-1 animate-spin" />
              ) : serverStatus === "online" ? (
                <Wifi className="w-3 h-3 mr-1" />
              ) : (
                <WifiOff className="w-3 h-3 mr-1" />
              )}
              {statusLabel}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="pt-2">
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={handleConnect}
              disabled={loading}
              className="bg-whatsapp hover:bg-whatsapp/90 flex-1"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <QrCode className="w-4 h-4 mr-2" />
              )}
              Conectar via Puppeteer
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleCheckHealth}
              disabled={checkingHealth}
            >
              {checkingHealth ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
            </Button>
          </div>

          {(serverStatus === "starting" || serverStatus === "offline") && !wakeUpActive && (
            <div className="mt-3">
              <Button variant="secondary" size="sm" onClick={handleWakeUp} className="w-full">
                <Power className="w-4 h-4 mr-2" />
                Acordar Servidor
              </Button>
              <p className="text-xs text-muted-foreground mt-1">
                {serverMessage || "Clique para iniciar tentativas automáticas por 3 min"}
              </p>
            </div>
          )}

          {wakeUpActive && (
            <div className="mt-3 p-3 rounded-lg bg-muted/50 border">
              <div className="flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-primary" />
                <span className="text-sm font-medium">
                  Acordando servidor{pendingConnectRef.current ? " e preparando conexão..." : "..."}
                </span>
                <Badge variant="outline" className="ml-auto">
                  {wakeUpTimeLeft}s
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Tentando conectar automaticamente...
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showDialog} onOpenChange={handleClose}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <QrCode className="w-5 h-5 text-whatsapp" />
              {accountName} - Puppeteer
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {(loading || (pendingConnectRef.current && serverStatus !== "online")) && (
              <div className="flex flex-col items-center justify-center py-8">
                <Loader2 className="w-12 h-12 animate-spin text-whatsapp mb-4" />
                <p className="text-muted-foreground">
                  {serverStatus !== "online" ? "Aguardando servidor iniciar..." : "Iniciando navegador..."}
                </p>
              </div>
            )}

            {!loading && session?.status === "waiting_scan" && session.qrCode && (
              <div className="flex flex-col items-center gap-4">
                <div className="bg-white p-4 rounded-lg">
                  <img
                    src={session.qrCode}
                    alt="QR Code WhatsApp"
                    className="w-64 h-64"
                    loading="lazy"
                  />
                </div>
                <p className="text-sm text-muted-foreground text-center">
                  Abra o WhatsApp no celular → Configurações → Aparelhos conectados → Conectar aparelho
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={handleRefreshQr}>
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Novo QR Code
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleTakeScreenshot}>
                    <Camera className="w-4 h-4 mr-2" />
                    Screenshot
                  </Button>
                </div>
              </div>
            )}

            {!loading && session?.status === "connected" && (
              <div className="flex flex-col items-center gap-4 py-4">
                <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8 text-green-500" />
                </div>
                <div className="text-center">
                  <p className="font-medium text-lg">Conectado!</p>
                  {session.phoneNumber && <p className="text-muted-foreground">{session.phoneNumber}</p>}
                </div>
                <Button variant="destructive" size="sm" onClick={handleDisconnect}>
                  <Power className="w-4 h-4 mr-2" />
                  Desconectar
                </Button>
              </div>
            )}

            {!loading && session?.status === "disconnected" && (
              <div className="flex flex-col items-center gap-4 py-4">
                <div className="w-16 h-16 rounded-full bg-destructive/20 flex items-center justify-center">
                  <XCircle className="w-8 h-8 text-destructive" />
                </div>
                <p className="text-muted-foreground">Sessão desconectada</p>
                <Button onClick={handleConnect} className="bg-whatsapp hover:bg-whatsapp/90">
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Tentar novamente
                </Button>
              </div>
            )}

            {screenshot && (
              <div className="border rounded-lg overflow-hidden">
                <img src={screenshot} alt="Screenshot do WhatsApp Web" className="w-full" loading="lazy" />
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}


  const statusLabel =
    serverStatus === "checking"
      ? "Verificando..."
      : serverStatus === "starting"
      ? "Iniciando..."
      : serverStatus === "online"
      ? "Online"
      : "Offline";

  const statusVariantClass =
    serverStatus === "online"
      ? "bg-green-500/10 text-green-500 border-green-500/30"
      : serverStatus === "offline"
      ? "bg-red-500/10 text-red-500 border-red-500/30"
      : "bg-muted";

  const canConnect = serverStatus === "online";

  return (
    <>
      <Card className="glass border-whatsapp/30">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm flex items-center gap-2">
              <Server className="w-4 h-4" />
              Servidor Puppeteer
            </CardTitle>
            <Badge variant="outline" className={statusVariantClass}>
              {serverStatus === "checking" || serverStatus === "starting" ? (
                <Loader2 className="w-3 h-3 mr-1 animate-spin" />
              ) : serverStatus === "online" ? (
                <Wifi className="w-3 h-3 mr-1" />
              ) : (
                <WifiOff className="w-3 h-3 mr-1" />
              )}
              {statusLabel}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="pt-2">
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={handleConnect}
              disabled={loading || !canConnect}
              className="bg-whatsapp hover:bg-whatsapp/90 flex-1"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <QrCode className="w-4 h-4 mr-2" />
              )}
              Conectar via Puppeteer
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleCheckHealth}
              disabled={checkingHealth}
            >
              {checkingHealth ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
            </Button>
          </div>

          {(serverStatus === "starting" || serverStatus === "offline") && !wakeUpActive && (
            <div className="mt-3">
              <Button
                variant="secondary"
                size="sm"
                onClick={handleWakeUp}
                className="w-full"
              >
                <Power className="w-4 h-4 mr-2" />
                Acordar Servidor
              </Button>
              <p className="text-xs text-muted-foreground mt-1">
                {serverMessage || "Clique para iniciar tentativas automáticas por 60s"}
              </p>
            </div>
          )}

          {wakeUpActive && (
            <div className="mt-3 p-3 rounded-lg bg-muted/50 border">
              <div className="flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-primary" />
                <span className="text-sm font-medium">Acordando servidor...</span>
                <Badge variant="outline" className="ml-auto">
                  {wakeUpTimeLeft}s
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Tentando conectar automaticamente...
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showDialog} onOpenChange={handleClose}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <QrCode className="w-5 h-5 text-whatsapp" />
              {accountName} - Puppeteer
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {loading && (
              <div className="flex flex-col items-center justify-center py-8">
                <Loader2 className="w-12 h-12 animate-spin text-whatsapp mb-4" />
                <p className="text-muted-foreground">Iniciando navegador...</p>
              </div>
            )}

            {!loading && session?.status === "waiting_scan" && session.qrCode && (
              <div className="flex flex-col items-center gap-4">
                <div className="bg-white p-4 rounded-lg">
                  <img
                    src={session.qrCode}
                    alt="QR Code WhatsApp"
                    className="w-64 h-64"
                    loading="lazy"
                  />
                </div>
                <p className="text-sm text-muted-foreground text-center">
                  Abra o WhatsApp no celular → Configurações → Aparelhos conectados → Conectar aparelho
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={handleRefreshQr}>
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Novo QR Code
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleTakeScreenshot}>
                    <Camera className="w-4 h-4 mr-2" />
                    Screenshot
                  </Button>
                </div>
              </div>
            )}

            {!loading && session?.status === "connected" && (
              <div className="flex flex-col items-center gap-4 py-4">
                <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8 text-green-500" />
                </div>
                <div className="text-center">
                  <p className="font-medium text-lg">Conectado!</p>
                  {session.phoneNumber && <p className="text-muted-foreground">{session.phoneNumber}</p>}
                </div>
                <Button variant="destructive" size="sm" onClick={handleDisconnect}>
                  <Power className="w-4 h-4 mr-2" />
                  Desconectar
                </Button>
              </div>
            )}

            {!loading && session?.status === "disconnected" && (
              <div className="flex flex-col items-center gap-4 py-4">
                <div className="w-16 h-16 rounded-full bg-destructive/20 flex items-center justify-center">
                  <XCircle className="w-8 h-8 text-destructive" />
                </div>
                <p className="text-muted-foreground">Sessão desconectada</p>
                <Button onClick={handleConnect} className="bg-whatsapp hover:bg-whatsapp/90">
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Tentar novamente
                </Button>
              </div>
            )}

            {screenshot && (
              <div className="border rounded-lg overflow-hidden">
                <img src={screenshot} alt="Screenshot do WhatsApp Web" className="w-full" loading="lazy" />
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
