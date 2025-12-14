import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Loader2,
  Chrome,
  Smartphone,
  Shield,
  CheckCircle,
  XCircle,
  RefreshCw,
  Eye,
  EyeOff,
  Copy,
  ExternalLink,
  AlertTriangle,
  Monitor,
  Fingerprint,
  Globe,
  Lock,
  LogIn,
  QrCode,
} from "lucide-react";

interface AutomationLoginPanelProps {
  account: {
    id: string;
    account_name: string;
    platform: string;
    is_verified: boolean;
    metadata: Record<string, any> | null;
  };
  onUpdate: () => void;
  platformIcon: React.ReactNode;
  platformColor: string;
}

const PLATFORM_LOGIN_URLS: Record<string, { desktop: string; mobile: string }> = {
  telegram: {
    desktop: "https://web.telegram.org/k/",
    mobile: "https://web.telegram.org/a/",
  },
  instagram: {
    desktop: "https://www.instagram.com/accounts/login/",
    mobile: "https://www.instagram.com/accounts/login/",
  },
  facebook: {
    desktop: "https://www.facebook.com/login/",
    mobile: "https://m.facebook.com/login/",
  },
  twitter: {
    desktop: "https://twitter.com/i/flow/login",
    mobile: "https://mobile.twitter.com/i/flow/login",
  },
  tiktok: {
    desktop: "https://www.tiktok.com/login",
    mobile: "https://www.tiktok.com/login",
  },
  youtube: {
    desktop: "https://accounts.google.com/signin/v2/identifier?service=youtube",
    mobile: "https://m.youtube.com/signin",
  },
};

const PLATFORM_INSTRUCTIONS: Record<string, string[]> = {
  telegram: [
    "1. Abra o link do Telegram Web",
    "2. Use QR Code ou número de telefone para login",
    "3. Após login, a sessão será salva automaticamente",
    "4. Mantenha a aba aberta para o sistema capturar os cookies",
  ],
  instagram: [
    "1. Acesse a página de login do Instagram",
    "2. Entre com usuário e senha",
    "3. Complete verificação 2FA se solicitado",
    "4. Aguarde redirecionamento para o feed",
  ],
  facebook: [
    "1. Acesse o login do Facebook",
    "2. Entre com email/telefone e senha",
    "3. Complete verificação se necessário",
    "4. Sessão será capturada após login",
  ],
  twitter: [
    "1. Acesse o login do X/Twitter",
    "2. Entre com suas credenciais",
    "3. Complete verificação de segurança",
    "4. Aguarde a página inicial carregar",
  ],
  tiktok: [
    "1. Acesse o login do TikTok",
    "2. Use QR Code, telefone ou email",
    "3. Complete verificação CAPTCHA",
    "4. Aguarde o feed carregar",
  ],
  youtube: [
    "1. Faça login com conta Google",
    "2. Complete verificação 2FA se ativo",
    "3. Aceite os termos se solicitado",
    "4. Aguarde o YouTube carregar",
  ],
};

export default function AutomationLoginPanel({
  account,
  onUpdate,
  platformIcon,
  platformColor,
}: AutomationLoginPanelProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [showLoginDialog, setShowLoginDialog] = useState(false);
  const [loginMode, setLoginMode] = useState<"desktop" | "mobile">("desktop");
  const [showCredentials, setShowCredentials] = useState(false);
  const [sessionStatus, setSessionStatus] = useState<{
    hasSession: boolean;
    isVerified: boolean;
    lastActivity?: string;
    fingerprint?: string;
    proxyConfigured?: boolean;
  } | null>(null);

  const session = account.metadata?.automation_session;
  const hasProxy = !!account.metadata?.proxy_host;
  const loginUrls = PLATFORM_LOGIN_URLS[account.platform] || PLATFORM_LOGIN_URLS.telegram;
  const instructions = PLATFORM_INSTRUCTIONS[account.platform] || PLATFORM_INSTRUCTIONS.telegram;

  const createSession = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("automation-session", {
        body: {
          action: "create",
          accountId: account.id,
          platform: account.platform,
        },
      });

      if (error) throw error;

      toast({
        title: "Sessão Criada",
        description: "Pronta para login. Use o botão abaixo para abrir a página.",
      });
      
      setSessionStatus({
        hasSession: true,
        isVerified: false,
        fingerprint: data.session?.fingerprint,
        proxyConfigured: !!data.session?.proxyConfig,
      });
      
      onUpdate();
    } catch (error) {
      toast({
        title: "Erro",
        description: "Erro ao criar sessão de automação",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const checkStatus = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("automation-session", {
        body: {
          action: "status",
          accountId: account.id,
          platform: account.platform,
        },
      });

      if (error) throw error;

      setSessionStatus(data);
      
      if (data.isVerified) {
        toast({ title: "Conta verificada!", description: "Login confirmado com sucesso" });
      }
      
      onUpdate();
    } catch (error) {
      toast({
        title: "Erro",
        description: "Erro ao verificar status",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const markAsVerified = async () => {
    setLoading(true);
    try {
      const { error } = await supabase.functions.invoke("automation-session", {
        body: {
          action: "update",
          accountId: account.id,
          platform: account.platform,
          sessionData: {
            cookies: "manual_verification",
          },
        },
      });

      if (error) throw error;

      toast({
        title: "Conta Verificada!",
        description: "Login confirmado manualmente",
      });
      
      onUpdate();
      setShowLoginDialog(false);
    } catch (error) {
      toast({
        title: "Erro",
        description: "Erro ao confirmar login",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const destroySession = async () => {
    setLoading(true);
    try {
      const { error } = await supabase.functions.invoke("automation-session", {
        body: {
          action: "destroy",
          accountId: account.id,
          platform: account.platform,
        },
      });

      if (error) throw error;

      toast({ title: "Sessão encerrada" });
      setSessionStatus(null);
      onUpdate();
    } catch (error) {
      toast({
        title: "Erro",
        description: "Erro ao encerrar sessão",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copiado!" });
  };

  const openLoginPage = () => {
    const url = loginMode === "desktop" ? loginUrls.desktop : loginUrls.mobile;
    window.open(url, "_blank");
  };

  return (
    <Card className="glass">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center"
              style={{ backgroundColor: `hsl(var(--${platformColor}) / 0.2)` }}
            >
              {platformIcon}
            </div>
            <div>
              <CardTitle className="text-base">{account.account_name}</CardTitle>
              <CardDescription className="text-xs">
                Automação via Login
              </CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {account.is_verified ? (
              <Badge variant="outline" className="text-green-500 border-green-500">
                <CheckCircle className="w-3 h-3 mr-1" /> Logado
              </Badge>
            ) : (
              <Badge variant="outline" className="text-yellow-500 border-yellow-500">
                <AlertTriangle className="w-3 h-3 mr-1" /> Pendente
              </Badge>
            )}
            {hasProxy && (
              <Badge variant="outline" className="text-blue-500 border-blue-500">
                <Shield className="w-3 h-3 mr-1" /> Proxy
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Session Info */}
        {session?.active && (
          <div className="bg-muted/50 p-3 rounded-lg space-y-2 text-xs">
            <div className="flex items-center gap-2">
              <Fingerprint className="w-4 h-4 text-purple-500" />
              <span className="text-muted-foreground">Fingerprint ativo</span>
            </div>
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-blue-500" />
              <span className="text-muted-foreground font-mono truncate">
                {session.user_agent?.substring(0, 50)}...
              </span>
            </div>
            {session.last_activity && (
              <div className="flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-green-500" />
                <span className="text-muted-foreground">
                  Última atividade: {new Date(session.last_activity).toLocaleString("pt-BR")}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Proxy Warning */}
        {!hasProxy && (
          <Alert className="border-yellow-500/50 bg-yellow-500/10">
            <AlertTriangle className="w-4 h-4 text-yellow-500" />
            <AlertDescription className="text-xs text-yellow-500">
              Recomendado: Configure um proxy para evitar bloqueios
            </AlertDescription>
          </Alert>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-2">
          {!session?.active ? (
            <Button
              onClick={createSession}
              disabled={loading}
              style={{ backgroundColor: `hsl(var(--${platformColor}))` }}
              className="flex-1"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Fingerprint className="w-4 h-4 mr-2" />
              )}
              Iniciar Sessão
            </Button>
          ) : (
            <>
              <Button
                onClick={() => setShowLoginDialog(true)}
                disabled={loading}
                style={{ backgroundColor: `hsl(var(--${platformColor}))` }}
                className="flex-1"
              >
                <LogIn className="w-4 h-4 mr-2" />
                {account.is_verified ? "Reconectar" : "Fazer Login"}
              </Button>
              <Button
                variant="outline"
                onClick={checkStatus}
                disabled={loading}
              >
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              </Button>
              <Button
                variant="destructive"
                size="icon"
                onClick={destroySession}
                disabled={loading}
              >
                <XCircle className="w-4 h-4" />
              </Button>
            </>
          )}
        </div>
      </CardContent>

      {/* Login Dialog */}
      <Dialog open={showLoginDialog} onOpenChange={setShowLoginDialog}>
        <DialogContent className="glass max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {platformIcon}
              Login - {account.account_name}
            </DialogTitle>
            <DialogDescription>
              Siga as instruções para fazer login na sua conta
            </DialogDescription>
          </DialogHeader>

          <Tabs value={loginMode} onValueChange={(v) => setLoginMode(v as "desktop" | "mobile")}>
            <TabsList className="w-full">
              <TabsTrigger value="desktop" className="flex-1">
                <Monitor className="w-4 h-4 mr-2" /> Desktop
              </TabsTrigger>
              <TabsTrigger value="mobile" className="flex-1">
                <Smartphone className="w-4 h-4 mr-2" /> Mobile
              </TabsTrigger>
            </TabsList>

            <TabsContent value="desktop" className="space-y-4 mt-4">
              <Alert>
                <Chrome className="w-4 h-4" />
                <AlertDescription>
                  Será aberta uma nova aba para login via navegador
                </AlertDescription>
              </Alert>
            </TabsContent>

            <TabsContent value="mobile" className="space-y-4 mt-4">
              <Alert>
                <Smartphone className="w-4 h-4" />
                <AlertDescription>
                  Use a versão mobile para emular dispositivo móvel
                </AlertDescription>
              </Alert>
            </TabsContent>
          </Tabs>

          {/* Instructions */}
          <div className="space-y-3 mt-4">
            <h4 className="font-medium text-sm">Instruções:</h4>
            <ScrollArea className="h-32">
              <ol className="space-y-2 text-sm text-muted-foreground">
                {instructions.map((instruction, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-primary font-medium">{i + 1}.</span>
                    {instruction.substring(3)}
                  </li>
                ))}
              </ol>
            </ScrollArea>
          </div>

          {/* Credentials Preview */}
          {account.metadata?.email && (
            <div className="space-y-2 bg-muted/50 p-3 rounded-lg">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Credenciais salvas:</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowCredentials(!showCredentials)}
                >
                  {showCredentials ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </Button>
              </div>
              {showCredentials && (
                <div className="space-y-1 text-xs font-mono">
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">Email:</span>
                    <span>{account.metadata.email}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-5 w-5"
                      onClick={() => copyToClipboard(account.metadata.email)}
                    >
                      <Copy className="w-3 h-3" />
                    </Button>
                  </div>
                  {account.metadata.password && (
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground">Senha:</span>
                      <span>{account.metadata.password}</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-5 w-5"
                        onClick={() => copyToClipboard(account.metadata.password)}
                      >
                        <Copy className="w-3 h-3" />
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Proxy Info */}
          {hasProxy && (
            <div className="flex items-center gap-2 text-xs bg-blue-500/10 p-2 rounded">
              <Shield className="w-4 h-4 text-blue-500" />
              <span>
                Proxy: {account.metadata.proxy_type}://{account.metadata.proxy_host}:{account.metadata.proxy_port}
              </span>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowLoginDialog(false)}>
              Cancelar
            </Button>
            <Button
              variant="outline"
              onClick={openLoginPage}
              className="gap-2"
            >
              <ExternalLink className="w-4 h-4" />
              Abrir Página de Login
            </Button>
            <Button
              onClick={markAsVerified}
              disabled={loading}
              style={{ backgroundColor: `hsl(var(--${platformColor}))` }}
            >
              {loading ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <CheckCircle className="w-4 h-4 mr-2" />
              )}
              Confirmar Login
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
