import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import {
  Monitor,
  X,
  Minus,
  Maximize2,
  Square,
  RefreshCw,
  Home,
  Globe,
  Plus,
  Loader2,
} from "lucide-react";

interface BrowserTab {
  id: string;
  url: string;
  title: string;
  content: string;
  loading: boolean;
}

interface FloatingBrowserProps {
  isOpen: boolean;
  onClose: () => void;
  initialUrl?: string;
}

const FloatingBrowser = ({
  isOpen,
  onClose,
  initialUrl = "https://www.pilym.com",
}: FloatingBrowserProps) => {
  const [isMinimized, setIsMinimized] = useState(false);
  const [isMaximized, setIsMaximized] = useState(true);
  const [tabs, setTabs] = useState<BrowserTab[]>([
    { id: "1", url: initialUrl, title: "Nova aba", content: "", loading: false }
  ]);
  const [activeTabId, setActiveTabId] = useState("1");
  const [url, setUrl] = useState(initialUrl);

  const activeTab = tabs.find(t => t.id === activeTabId);

  // Listen for navigation messages from iframe
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'navigate' && event.data?.url) {
        const newUrl = event.data.url;
        setUrl(newUrl);
        loadUrl(newUrl, activeTabId);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [activeTabId]);

  const loadUrl = async (targetUrl: string, tabId: string) => {
    // Validate URL before sending
    try {
      new URL(targetUrl);
    } catch {
      console.error('Invalid URL:', targetUrl);
      return;
    }

    setTabs(prev => prev.map(t => 
      t.id === tabId ? { ...t, loading: true, url: targetUrl } : t
    ));

    try {
      const { data, error } = await supabase.functions.invoke('web-proxy', {
        body: { url: targetUrl }
      });

      if (error) throw error;

      const hostname = new URL(targetUrl).hostname;
      setTabs(prev => prev.map(t => 
        t.id === tabId ? { ...t, content: data, title: hostname, loading: false } : t
      ));
    } catch (error) {
      console.error('Error loading URL:', error);
      setTabs(prev => prev.map(t => 
        t.id === tabId ? { 
          ...t, 
          content: `<div style="padding:40px;text-align:center;font-family:sans-serif;"><h2>Erro ao carregar</h2><p>${targetUrl}</p></div>`, 
          loading: false 
        } : t
      ));
    }
  };

  const handleNavigate = (e: React.FormEvent) => {
    e.preventDefault();
    let finalUrl = url;
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      finalUrl = "https://" + url;
    }
    setUrl(finalUrl);
    loadUrl(finalUrl, activeTabId);
  };

  const handleRefresh = () => {
    if (activeTab?.url) {
      loadUrl(activeTab.url, activeTabId);
    }
  };

  const handleHome = () => {
    const homeUrl = "https://www.pilym.com";
    setUrl(homeUrl);
    loadUrl(homeUrl, activeTabId);
  };

  const addNewTab = () => {
    const newTab: BrowserTab = {
      id: Date.now().toString(),
      url: "https://www.pilym.com",
      title: "Nova aba",
      content: "",
      loading: false,
    };
    setTabs(prev => [...prev, newTab]);
    setActiveTabId(newTab.id);
    setUrl(newTab.url);
  };

  const closeTab = (tabId: string, e: React.MouseEvent) => {
    e.stopPropagation();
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
    }
  };

  if (!isOpen) return null;

  if (isMinimized) {
    return (
      <div
        className="fixed bottom-4 left-4 bg-background border rounded-lg shadow-lg p-3 flex items-center gap-2 z-50 cursor-pointer hover:bg-accent"
        onClick={() => setIsMinimized(false)}
      >
        <Monitor className="h-4 w-4" />
        <span className="text-sm font-medium">{tabs.length}</span>
      </div>
    );
  }

  return (
    <div className={`fixed bg-background border rounded-lg shadow-2xl flex flex-col z-50 ${isMaximized ? "inset-4" : "top-10 left-10 w-[900px] h-[600px]"}`}>
      {/* Title bar */}
      <div className="flex items-center justify-between px-3 py-2 bg-muted/50 border-b">
        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={onClose}
            className="gap-2"
          >
            <X className="h-4 w-4" />
            Voltar ao Sistema
          </Button>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setIsMinimized(true)}>
            <Minus className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setIsMaximized(!isMaximized)}>
            {isMaximized ? <Square className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {/* Tabs bar */}
      <div className="flex items-center bg-muted/30 border-b px-1 py-1 gap-1 overflow-x-auto">
        {tabs.map((tab) => (
          <div
            key={tab.id}
            className={`flex items-center gap-1 px-2 py-1 rounded text-xs cursor-pointer max-w-[150px] min-w-[80px] group ${
              activeTabId === tab.id ? "bg-background border" : "hover:bg-muted/50"
            }`}
            onClick={() => selectTab(tab.id)}
          >
            {tab.loading ? (
              <Loader2 className="h-3 w-3 flex-shrink-0 animate-spin" />
            ) : (
              <Globe className="h-3 w-3 flex-shrink-0 text-muted-foreground" />
            )}
            <span className="truncate flex-1">{tab.title}</span>
            <button
              className="h-4 w-4 opacity-0 group-hover:opacity-100 flex-shrink-0 hover:text-destructive"
              onClick={(e) => closeTab(tab.id, e)}
            >
              <X className="h-2 w-2" />
            </button>
          </div>
        ))}
        <Button variant="ghost" size="icon" className="h-6 w-6 flex-shrink-0" onClick={addNewTab}>
          <Plus className="h-3 w-3" />
        </Button>
      </div>

      {/* Navigation bar */}
      <div className="flex items-center gap-2 px-2 py-1.5 border-b bg-background">
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleRefresh} disabled={activeTab?.loading}>
          <RefreshCw className={`h-3 w-3 ${activeTab?.loading ? 'animate-spin' : ''}`} />
        </Button>
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleHome}>
          <Home className="h-3 w-3" />
        </Button>
        <form onSubmit={handleNavigate} className="flex-1">
          <Input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="h-7 text-xs"
            placeholder="URL..."
          />
        </form>
      </div>

      {/* Content */}
      <div className="flex-1 bg-white overflow-auto">
        {activeTab?.loading ? (
          <div className="flex items-center justify-center h-full">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : activeTab?.content ? (
          <iframe
            srcDoc={activeTab.content}
            className="w-full h-full border-0"
            sandbox="allow-same-origin allow-scripts allow-popups allow-forms"
            title="Browser"
          />
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
            <Globe className="h-12 w-12 mb-4" />
            <p>Digite uma URL e pressione Enter</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default FloatingBrowser;
