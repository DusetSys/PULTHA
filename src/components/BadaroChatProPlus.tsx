import { useState } from "react";
import { Button } from "@/components/ui/button";
import { 
  Maximize2, Minimize2, ExternalLink, RefreshCw, Sparkles
} from "lucide-react";
import badaroBear from "@/assets/badaro-bear.png";

interface BadaroChatProPlusProps {
  onBack: () => void;
}

export default function BadaroChatProPlus({ onBack }: BadaroChatProPlusProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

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

  return (
    <div className={`glass rounded-2xl flex flex-col overflow-hidden border border-primary/20 transition-all duration-300 ${
      isExpanded ? 'h-[700px]' : 'h-[500px]'
    }`}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-border bg-gradient-to-r from-purple-500/20 via-pink-500/20 to-orange-500/20">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl overflow-hidden relative">
            <img src={badaroBear} alt="BADARO" className="w-full h-full object-cover" />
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
            onClick={onBack}
            className="text-xs font-bold border-primary/30 hover:bg-primary/10"
          >
            ← Voltar PRO
          </Button>
          <Button variant="ghost" size="icon" onClick={refreshIframe} title="Recarregar">
            <RefreshCw className="w-4 h-4 text-muted-foreground" />
          </Button>
          <Button variant="ghost" size="icon" onClick={openInNewTab} title="Abrir em nova aba">
            <ExternalLink className="w-4 h-4 text-muted-foreground" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setIsExpanded(!isExpanded)} title={isExpanded ? "Minimizar" : "Expandir"}>
            {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </Button>
        </div>
      </div>

      {/* Iframe Container */}
      <div className="flex-1 relative bg-background">
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/80 z-10">
            <div className="flex flex-col items-center gap-3">
              <div className="w-16 h-16 rounded-xl overflow-hidden animate-pulse">
                <img src={badaroBear} alt="BADARO" className="w-full h-full object-cover" />
              </div>
              <p className="text-sm text-muted-foreground font-semibold">
                Carregando BADARO PRO+...
              </p>
              <div className="flex gap-1">
                <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <div className="w-2 h-2 bg-pink-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <div className="w-2 h-2 bg-orange-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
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
          ⚡ BADARO PRO+ • Integrado com MyHub AI • Recursos Ilimitados
        </p>
      </div>
    </div>
  );
}
