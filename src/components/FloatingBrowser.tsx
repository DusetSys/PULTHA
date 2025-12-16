import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Monitor,
  X,
  Minus,
  Maximize2,
  Square,
  RefreshCw,
  Home,
  ExternalLink,
  Globe,
} from "lucide-react";

interface FloatingBrowserProps {
  isOpen: boolean;
  onClose: () => void;
  initialUrl?: string;
}

const FloatingBrowser = ({
  isOpen,
  onClose,
  initialUrl = "https://www.google.com",
}: FloatingBrowserProps) => {
  const [isMinimized, setIsMinimized] = useState(false);
  const [isMaximized, setIsMaximized] = useState(true);
  const [url, setUrl] = useState(initialUrl);
  const [currentUrl, setCurrentUrl] = useState(initialUrl);
  const [key, setKey] = useState(0);

  const handleNavigate = (e: React.FormEvent) => {
    e.preventDefault();
    let finalUrl = url;
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      finalUrl = "https://" + url;
    }
    setCurrentUrl(finalUrl);
    setUrl(finalUrl);
    setKey(prev => prev + 1);
  };

  const handleRefresh = () => {
    setKey(prev => prev + 1);
  };

  const handleHome = () => {
    setCurrentUrl("https://www.google.com");
    setUrl("https://www.google.com");
    setKey(prev => prev + 1);
  };

  const openInNewTab = () => {
    window.open(currentUrl, "_blank");
  };

  if (!isOpen) return null;

  if (isMinimized) {
    return (
      <div
        className="fixed bottom-4 left-4 bg-background border rounded-lg shadow-lg p-3 flex items-center gap-2 z-50 cursor-pointer hover:bg-accent"
        onClick={() => setIsMinimized(false)}
      >
        <Monitor className="h-4 w-4" />
        <span className="text-sm font-medium">Navegador</span>
      </div>
    );
  }

  return (
    <div
      className={`fixed bg-background border rounded-lg shadow-2xl flex flex-col z-50 ${
        isMaximized ? "inset-0" : "top-10 left-10 w-[900px] h-[600px]"
      }`}
    >
      {/* Title bar */}
      <div className="flex items-center justify-between px-3 py-2 bg-muted/50 border-b">
        <div className="flex items-center gap-2">
          <Monitor className="h-4 w-4" />
          <span className="text-sm font-medium">Navegador</span>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setIsMinimized(true)}>
            <Minus className="h-3 w-3" />
          </Button>
          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setIsMaximized(!isMaximized)}>
            {isMaximized ? <Square className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
          </Button>
          <Button variant="ghost" size="icon" className="h-6 w-6 hover:bg-destructive hover:text-destructive-foreground" onClick={onClose}>
            <X className="h-3 w-3" />
          </Button>
        </div>
      </div>

      {/* Navigation bar */}
      <div className="flex items-center gap-2 px-3 py-2 border-b bg-background">
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleRefresh}>
          <RefreshCw className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleHome}>
          <Home className="h-4 w-4" />
        </Button>

        <form onSubmit={handleNavigate} className="flex-1 flex items-center">
          <div className="relative flex-1">
            <Globe className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="pl-9 pr-4 h-8 text-sm"
              placeholder="Digite uma URL..."
            />
          </div>
        </form>

        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={openInNewTab}>
          <ExternalLink className="h-4 w-4" />
        </Button>
      </div>

      {/* Browser content */}
      <div className="flex-1 bg-white relative">
        <iframe
          key={key}
          src={currentUrl}
          className="w-full h-full border-0"
          sandbox="allow-same-origin allow-scripts allow-popups allow-forms allow-downloads"
          title="Browser"
        />
      </div>
    </div>
  );
};

export default FloatingBrowser;
