import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { 
  Maximize2, Minimize2, ExternalLink, RefreshCw, Sparkles, X, Copy, Check, Loader2, Settings
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import badaroBear from "@/assets/badaro-bear.png";

interface BadaroChatProPlusProps {
  onBack: () => void;
}

interface Credentials {
  email: string;
  password: string;
  maskedPassword: string;
}

export default function BadaroChatProPlus({ onBack }: BadaroChatProPlusProps) {
  const navigate = useNavigate();
  const [isExpanded, setIsExpanded] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [showCredentials, setShowCredentials] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [credentials, setCredentials] = useState<Credentials | null>(null);
  const [loadingCredentials, setLoadingCredentials] = useState(false);
  const { toast } = useToast();

  // Fetch credentials from backend when panel is opened
  useEffect(() => {
    if (showCredentials && !credentials) {
      fetchCredentials();
    }
  }, [showCredentials]);

  const fetchCredentials = async () => {
    setLoadingCredentials(true);
    try {
      const { data, error } = await supabase.functions.invoke('myhub-credentials');
      
      if (error) throw error;
      
      setCredentials(data);
    } catch (error) {
      console.error("Error fetching credentials:", error);
      toast({
        title: "Erro",
        description: "Não foi possível carregar as credenciais",
        variant: "destructive"
      });
    } finally {
      setLoadingCredentials(false);
    }
  };

  const handleIframeLoad = () => {
    setIsLoading(false);
  };

  const refreshIframe = () => {
    setIsLoading(true);
    const iframe = document.getElementById('myhub-iframe') as HTMLIFrameElement;
    if (iframe) {
      iframe.src = iframe.src;
    }
  };

  const openInNewTab = () => {
    window.open('https://myhub.ia.br/chat', '_blank');
  };

  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
  };

  const copyToClipboard = async (text: string, field: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedField(field);
    toast({ title: "Copiado!", description: `${field} copiado para a área de transferência` });
    setTimeout(() => setCopiedField(null), 2000);
  };

  const quickLogin = async () => {
    if (!credentials) {
      await fetchCredentials();
    }
    if (credentials) {
      // Copy email first
      await navigator.clipboard.writeText(credentials.email);
      toast({ 
        title: "📧 Email copiado!", 
        description: "Cole no campo de login do MyHub. A senha será copiada em 3 segundos..." 
      });
      
      // After 3 seconds, copy password
      setTimeout(async () => {
        await navigator.clipboard.writeText(credentials.password);
        toast({ 
          title: "🔑 Senha copiada!", 
          description: "Agora cole no campo de senha do MyHub" 
        });
      }, 3000);
    }
  };

  const openLoginInNewTab = () => {
    window.open('https://myhub.ia.br/login', '_blank');
    quickLogin();
  };

  // Fullscreen mode - renders as a fixed overlay
  if (isFullscreen) {
    return (
      <div className="fixed inset-0 z-50 bg-background flex flex-col">
        {/* Fullscreen Header */}
        <div className="flex items-center justify-between p-3 border-b border-border bg-gradient-to-r from-purple-500/20 via-pink-500/20 to-orange-500/20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl overflow-hidden relative">
              <img src={badaroBear} alt="BADARO" className="w-full h-full object-cover" />
              <Sparkles className="w-3 h-3 text-purple-400 absolute -top-1 -right-1 animate-pulse" />
            </div>
            <div>
              <h3 className="font-display font-bold text-foreground flex items-center gap-2">
                BADARO IA
                <span className="text-xs px-2 py-0.5 bg-gradient-to-r from-purple-500 via-pink-500 to-orange-500 rounded-full text-white font-bold">
                  PRO+ FULLSCREEN
                </span>
              </h3>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setShowCredentials(!showCredentials)}
              className="text-xs font-bold"
            >
              🔑 Login
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => { setIsFullscreen(false); navigate("/badaro-settings"); }}
              className="text-xs font-bold"
              title="Configurações"
            >
              <Settings className="w-3 h-3 mr-1" />
              Config
            </Button>
            <Button variant="ghost" size="icon" onClick={refreshIframe} title="Recarregar">
              <RefreshCw className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={openInNewTab} title="Abrir em nova aba">
              <ExternalLink className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={toggleFullscreen} title="Sair tela cheia">
              <Minimize2 className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={onBack} title="Voltar para PRO">
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Credentials Panel */}
        {showCredentials && (
          <div className="p-3 bg-muted/50 border-b border-border flex items-center gap-4 flex-wrap">
            <span className="text-xs font-bold text-muted-foreground">Credenciais MyHub:</span>
            {loadingCredentials ? (
              <div className="flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="text-xs">Carregando...</span>
              </div>
            ) : credentials ? (
              <>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold">Email:</span>
                  <code className="text-xs bg-background px-2 py-1 rounded">{credentials.email}</code>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-6 w-6"
                    onClick={() => copyToClipboard(credentials.email, "Email")}
                  >
                    {copiedField === "Email" ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3" />}
                  </Button>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold">Senha:</span>
                  <code className="text-xs bg-background px-2 py-1 rounded">{credentials.maskedPassword}</code>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-6 w-6"
                    onClick={() => copyToClipboard(credentials.password, "Senha")}
                  >
                    {copiedField === "Senha" ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3" />}
                  </Button>
                </div>
                <Button 
                  variant="default" 
                  size="sm" 
                  onClick={openLoginInNewTab}
                  className="text-xs font-bold bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
                >
                  🚀 Login Rápido
                </Button>
              </>
            ) : (
              <span className="text-xs text-destructive">Credenciais não configuradas</span>
            )}
          </div>
        )}

        {/* Fullscreen Iframe */}
        <div className="flex-1 relative">
          {isLoading && (
            <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-purple-500/10 via-pink-500/10 to-orange-500/10 z-10 backdrop-blur-sm">
              <div className="flex flex-col items-center gap-4 p-8 rounded-2xl bg-background/80 border border-purple-500/20 shadow-xl">
                {/* Animated bear with glow */}
                <div className="relative">
                  <div className="absolute inset-0 bg-gradient-to-r from-purple-500 via-pink-500 to-orange-500 rounded-2xl blur-xl opacity-50 animate-pulse" />
                  <div className="relative w-24 h-24 rounded-2xl overflow-hidden border-2 border-purple-500/30 shadow-lg">
                    <img src={badaroBear} alt="BADARO" className="w-full h-full object-cover animate-pulse" />
                  </div>
                  <Sparkles className="absolute -top-2 -right-2 w-6 h-6 text-purple-400 animate-bounce" />
                </div>
                
                {/* Loading text with gradient */}
                <div className="text-center">
                  <h4 className="font-display font-bold text-lg bg-gradient-to-r from-purple-500 via-pink-500 to-orange-500 bg-clip-text text-transparent">
                    BADARO IA PRO+
                  </h4>
                  <p className="text-sm text-muted-foreground font-semibold mt-1">
                    Conectando ao MyHub AI...
                  </p>
                </div>
                
                {/* Progress bar */}
                <div className="w-48 h-1.5 bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-purple-500 via-pink-500 to-orange-500 rounded-full animate-[loading_1.5s_ease-in-out_infinite]" 
                       style={{ width: '60%', animation: 'loading 1.5s ease-in-out infinite' }} />
                </div>
                
                {/* Animated dots */}
                <div className="flex gap-2">
                  <div className="w-3 h-3 bg-purple-500 rounded-full animate-bounce shadow-lg shadow-purple-500/50" style={{ animationDelay: '0ms' }} />
                  <div className="w-3 h-3 bg-pink-500 rounded-full animate-bounce shadow-lg shadow-pink-500/50" style={{ animationDelay: '150ms' }} />
                  <div className="w-3 h-3 bg-orange-500 rounded-full animate-bounce shadow-lg shadow-orange-500/50" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            </div>
          )}
          
          <iframe
            id="myhub-iframe"
            src="https://myhub.ia.br/chat"
            className="w-full h-full border-0"
            onLoad={handleIframeLoad}
            title="BADARO PRO+ - MyHub AI"
            allow="microphone; camera; clipboard-read; clipboard-write"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"
          />
        </div>
      </div>
    );
  }

  return (
    <div className={`glass rounded-2xl flex flex-col overflow-hidden border border-primary/20 transition-all duration-300 ${
      isExpanded ? 'h-[700px]' : 'h-[500px]'
    }`}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-border bg-gradient-to-r from-purple-500/20 via-pink-500/20 to-orange-500/20">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl overflow-hidden relative">
            <img 
              src={badaroBear} 
              alt="BADARO" 
              className="w-full h-full object-cover rounded-xl border-2 border-primary/30"
            />
            <Sparkles className="w-4 h-4 text-purple-400 absolute -top-1 -right-1 animate-pulse" />
          </div>
          <div>
            <h3 className="font-display font-bold text-lg text-foreground flex items-center gap-2">
              BADARO IA
              <span className="text-xs px-2 py-0.5 bg-gradient-to-r from-purple-500 via-pink-500 to-orange-500 rounded-full text-white font-bold">
                PRO+
              </span>
            </h3>
            <p className="text-xs text-muted-foreground font-semibold">
              Powered by MyHub AI • Recursos Avançados
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => setShowCredentials(!showCredentials)}
            className="text-xs font-bold"
          >
            🔑
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={onBack}
            className="text-xs font-bold border-primary/30 hover:bg-primary/10"
          >
            ← PRO
          </Button>
          <Button variant="ghost" size="icon" onClick={refreshIframe} title="Recarregar">
            <RefreshCw className="w-4 h-4 text-muted-foreground" />
          </Button>
          <Button variant="ghost" size="icon" onClick={openInNewTab} title="Abrir em nova aba">
            <ExternalLink className="w-4 h-4 text-muted-foreground" />
          </Button>
          <Button variant="ghost" size="icon" onClick={toggleFullscreen} title="Tela cheia">
            <Maximize2 className="w-4 h-4 text-muted-foreground" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setIsExpanded(!isExpanded)} title={isExpanded ? "Minimizar" : "Expandir"}>
            {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </Button>
        </div>
      </div>

      {/* Credentials Panel */}
      {showCredentials && (
        <div className="p-3 bg-muted/50 border-b border-border flex items-center gap-4 flex-wrap">
          <span className="text-xs font-bold text-muted-foreground">Credenciais:</span>
          {loadingCredentials ? (
            <div className="flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="text-xs">Carregando...</span>
            </div>
          ) : credentials ? (
            <>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold">Email:</span>
                <code className="text-xs bg-background px-2 py-1 rounded">{credentials.email}</code>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-6 w-6"
                  onClick={() => copyToClipboard(credentials.email, "Email")}
                >
                  {copiedField === "Email" ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3" />}
                </Button>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold">Senha:</span>
                <code className="text-xs bg-background px-2 py-1 rounded">{credentials.maskedPassword}</code>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-6 w-6"
                  onClick={() => copyToClipboard(credentials.password, "Senha")}
                >
                  {copiedField === "Senha" ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3" />}
                </Button>
              </div>
              <Button 
                variant="default" 
                size="sm" 
                onClick={openLoginInNewTab}
                className="text-xs font-bold bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
              >
                🚀 Login Rápido
              </Button>
            </>
          ) : (
            <span className="text-xs text-destructive">Credenciais não configuradas</span>
          )}
        </div>
      )}

      {/* Iframe Container */}
      <div className="flex-1 relative bg-background">
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-purple-500/10 via-pink-500/10 to-orange-500/10 z-10 backdrop-blur-sm">
            <div className="flex flex-col items-center gap-4 p-6 rounded-2xl bg-background/80 border border-purple-500/20 shadow-xl">
              {/* Animated bear with glow */}
              <div className="relative">
                <div className="absolute inset-0 bg-gradient-to-r from-purple-500 via-pink-500 to-orange-500 rounded-xl blur-lg opacity-50 animate-pulse" />
                <div className="relative w-20 h-20 rounded-xl overflow-hidden border-2 border-purple-500/30 shadow-lg">
                  <img src={badaroBear} alt="BADARO" className="w-full h-full object-cover animate-pulse" />
                </div>
                <Sparkles className="absolute -top-2 -right-2 w-5 h-5 text-purple-400 animate-bounce" />
              </div>
              
              {/* Loading text with gradient */}
              <div className="text-center">
                <h4 className="font-display font-bold bg-gradient-to-r from-purple-500 via-pink-500 to-orange-500 bg-clip-text text-transparent">
                  BADARO IA PRO+
                </h4>
                <p className="text-xs text-muted-foreground font-semibold mt-1">
                  Conectando ao MyHub AI...
                </p>
              </div>
              
              {/* Progress bar */}
              <div className="w-40 h-1 bg-muted rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-purple-500 via-pink-500 to-orange-500 rounded-full" 
                     style={{ width: '60%', animation: 'loading 1.5s ease-in-out infinite' }} />
              </div>
              
              {/* Animated dots */}
              <div className="flex gap-1.5">
                <div className="w-2.5 h-2.5 bg-purple-500 rounded-full animate-bounce shadow-lg shadow-purple-500/50" style={{ animationDelay: '0ms' }} />
                <div className="w-2.5 h-2.5 bg-pink-500 rounded-full animate-bounce shadow-lg shadow-pink-500/50" style={{ animationDelay: '150ms' }} />
                <div className="w-2.5 h-2.5 bg-orange-500 rounded-full animate-bounce shadow-lg shadow-orange-500/50" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </div>
        )}
        
        <iframe
          id="myhub-iframe"
          src="https://myhub.ia.br/chat"
          className="w-full h-full border-0"
          onLoad={handleIframeLoad}
          title="BADARO PRO+ - MyHub AI"
          allow="microphone; camera; clipboard-read; clipboard-write"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"
        />
      </div>

      {/* Footer */}
      <div className="p-2 border-t border-border bg-muted/20">
        <p className="text-[10px] text-muted-foreground text-center font-semibold">
          ⚡ BADARO PRO+ • Integrado com MyHub AI • Clique em 🔑 para ver credenciais
        </p>
      </div>
    </div>
  );
}
