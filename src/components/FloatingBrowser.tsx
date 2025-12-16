import { useState, useRef } from "react";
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
  Plus,
} from "lucide-react";

interface BrowserTab {
  id: string;
  url: string;
  title: string;
  windowRef: Window | null;
}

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
  const [tabs, setTabs] = useState<BrowserTab[]>([
    { id: "1", url: initialUrl, title: "Nova aba", windowRef: null }
  ]);
  const [activeTabId, setActiveTabId] = useState("1");
  const [url, setUrl] = useState(initialUrl);

  const activeTab = tabs.find(t => t.id === activeTabId);

  const openWindow = (targetUrl: string, tabId: string) => {
    const windowFeatures = "width=1200,height=800,menubar=yes,toolbar=yes,location=yes,status=yes,scrollbars=yes,resizable=yes";
    const newWindow = window.open(targetUrl, `browser_${tabId}`, windowFeatures);
    
    setTabs(prev => prev.map(t => 
      t.id === tabId ? { ...t, url: targetUrl, title: targetUrl, windowRef: newWindow } : t
    ));
  };

  const handleNavigate = (e: React.FormEvent) => {
    e.preventDefault();
    let finalUrl = url;
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      finalUrl = "https://" + url;
    }
    setUrl(finalUrl);
    openWindow(finalUrl, activeTabId);
  };

  const handleRefresh = () => {
    if (activeTab?.windowRef && !activeTab.windowRef.closed) {
      activeTab.windowRef.location.reload();
    } else {
      openWindow(activeTab?.url || url, activeTabId);
    }
  };

  const handleHome = () => {
    const homeUrl = "https://www.google.com";
    setUrl(homeUrl);
    openWindow(homeUrl, activeTabId);
  };

  const addNewTab = () => {
    const newTab: BrowserTab = {
      id: Date.now().toString(),
      url: "https://www.google.com",
      title: "Nova aba",
      windowRef: null,
    };
    setTabs(prev => [...prev, newTab]);
    setActiveTabId(newTab.id);
    setUrl(newTab.url);
  };

  const closeTab = (tabId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const tab = tabs.find(t => t.id === tabId);
    if (tab?.windowRef && !tab.windowRef.closed) {
      tab.windowRef.close();
    }
    
    if (tabs.length === 1) {
      onClose();
      return;
    }
    const newTabs = tabs.filter(t => t.id !== tabId);
    setTabs(newTabs);
    if (activeTabId === tabId) {
      const newActiveTab = newTabs[newTabs.length - 1];
      setActiveTabId(newActiveTab.id);
      setUrl(newActiveTab.url);
    }
  };

  const selectTab = (tabId: string) => {
    setActiveTabId(tabId);
    const tab = tabs.find(t => t.id === tabId);
    if (tab) {
      setUrl(tab.url);
      // Focus the window if it exists
      if (tab.windowRef && !tab.windowRef.closed) {
        tab.windowRef.focus();
      }
    }
  };

  const handleClose = () => {
    // Close all windows
    tabs.forEach(tab => {
      if (tab.windowRef && !tab.windowRef.closed) {
        tab.windowRef.close();
      }
    });
    onClose();
  };

  if (!isOpen) return null;

  if (isMinimized) {
    return (
      <div
        className="fixed bottom-4 left-4 bg-background border rounded-lg shadow-lg p-3 flex items-center gap-2 z-50 cursor-pointer hover:bg-accent"
        onClick={() => setIsMinimized(false)}
      >
        <Monitor className="h-4 w-4" />
        <span className="text-sm font-medium">Navegador ({tabs.length})</span>
      </div>
    );
  }

  return (
    <div
      className={`fixed bg-background border rounded-lg shadow-2xl flex flex-col z-50 ${
        isMaximized ? "inset-0" : "top-10 left-10 w-[900px] h-[500px]"
      }`}
    >
      {/* Title bar */}
      <div className="flex items-center justify-between px-3 py-2 bg-muted/50 border-b">
        <div className="flex items-center gap-2">
          <Monitor className="h-4 w-4" />
          <span className="text-sm font-medium">Navegador Virtual</span>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setIsMinimized(true)}>
            <Minus className="h-3 w-3" />
          </Button>
          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setIsMaximized(!isMaximized)}>
            {isMaximized ? <Square className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
          </Button>
          <Button variant="ghost" size="icon" className="h-6 w-6 hover:bg-destructive hover:text-destructive-foreground" onClick={handleClose}>
            <X className="h-3 w-3" />
          </Button>
        </div>
      </div>

      {/* Tabs bar */}
      <div className="flex items-center bg-muted/30 border-b px-2 py-1 gap-1 overflow-x-auto">
        {tabs.map((tab) => (
          <div
            key={tab.id}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-t text-sm cursor-pointer max-w-[180px] min-w-[100px] group transition-colors ${
              activeTabId === tab.id 
                ? "bg-background border-t border-l border-r border-border" 
                : "hover:bg-muted/50"
            }`}
            onClick={() => selectTab(tab.id)}
          >
            <Globe className="h-3 w-3 flex-shrink-0 text-muted-foreground" />
            <span className="truncate flex-1 text-xs">{tab.title}</span>
            {tab.windowRef && !tab.windowRef.closed && (
              <div className="h-2 w-2 bg-green-500 rounded-full flex-shrink-0" />
            )}
            <Button
              variant="ghost"
              size="icon"
              className="h-4 w-4 opacity-0 group-hover:opacity-100 flex-shrink-0 hover:bg-destructive/20"
              onClick={(e) => closeTab(tab.id, e)}
            >
              <X className="h-2 w-2" />
            </Button>
          </div>
        ))}
        <Button variant="ghost" size="icon" className="h-7 w-7 flex-shrink-0" onClick={addNewTab}>
          <Plus className="h-3 w-3" />
        </Button>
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
              placeholder="Digite uma URL e pressione Enter..."
            />
          </div>
        </form>

        <Button variant="default" size="sm" onClick={() => openWindow(url, activeTabId)}>
          <ExternalLink className="h-4 w-4 mr-2" />
          Abrir
        </Button>
      </div>

      {/* Info content */}
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-muted/10">
        <Monitor className="h-20 w-20 text-muted-foreground mb-4" />
        <h3 className="text-xl font-semibold mb-2">Navegador Virtual</h3>
        <p className="text-muted-foreground mb-6 max-w-md">
          Digite uma URL acima e clique em "Abrir" para navegar em uma nova janela.
          Cada aba abre uma janela separada que funciona como um navegador independente.
        </p>
        <div className="flex gap-3">
          <Button onClick={handleHome} variant="outline">
            <Home className="h-4 w-4 mr-2" />
            Abrir Google
          </Button>
          <Button onClick={() => openWindow("https://www.youtube.com", activeTabId)}>
            <Globe className="h-4 w-4 mr-2" />
            Abrir YouTube
          </Button>
        </div>
      </div>
    </div>
  );
};

export default FloatingBrowser;
