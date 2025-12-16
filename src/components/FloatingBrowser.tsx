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
  Globe,
  Plus,
} from "lucide-react";

interface BrowserTab {
  id: string;
  url: string;
  title: string;
}

interface FloatingBrowserProps {
  isOpen: boolean;
  onClose: () => void;
  initialUrl?: string;
}

const FloatingBrowser = ({
  isOpen,
  onClose,
  initialUrl = "https://www.wikipedia.org",
}: FloatingBrowserProps) => {
  const [isMinimized, setIsMinimized] = useState(false);
  const [isMaximized, setIsMaximized] = useState(true);
  const [tabs, setTabs] = useState<BrowserTab[]>([
    { id: "1", url: initialUrl, title: "Nova aba" }
  ]);
  const [activeTabId, setActiveTabId] = useState("1");
  const [url, setUrl] = useState(initialUrl);
  const [key, setKey] = useState(0);

  const activeTab = tabs.find(t => t.id === activeTabId);

  const handleNavigate = (e: React.FormEvent) => {
    e.preventDefault();
    let finalUrl = url;
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      finalUrl = "https://" + url;
    }
    setTabs(prev => prev.map(t => 
      t.id === activeTabId ? { ...t, url: finalUrl, title: new URL(finalUrl).hostname } : t
    ));
    setUrl(finalUrl);
    setKey(prev => prev + 1);
  };

  const handleRefresh = () => setKey(prev => prev + 1);

  const handleHome = () => {
    const homeUrl = "https://www.wikipedia.org";
    setTabs(prev => prev.map(t => 
      t.id === activeTabId ? { ...t, url: homeUrl, title: "Wikipedia" } : t
    ));
    setUrl(homeUrl);
    setKey(prev => prev + 1);
  };

  const addNewTab = () => {
    const newTab: BrowserTab = {
      id: Date.now().toString(),
      url: "https://www.wikipedia.org",
      title: "Nova aba",
    };
    setTabs(prev => [...prev, newTab]);
    setActiveTabId(newTab.id);
    setUrl(newTab.url);
    setKey(prev => prev + 1);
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
      setKey(prev => prev + 1);
    }
  };

  const selectTab = (tabId: string) => {
    setActiveTabId(tabId);
    const tab = tabs.find(t => t.id === tabId);
    if (tab) {
      setUrl(tab.url);
      setKey(prev => prev + 1);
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
    <div className={`fixed bg-background border rounded-lg shadow-2xl flex flex-col z-50 ${isMaximized ? "inset-0" : "top-10 left-10 w-[900px] h-[600px]"}`}>
      {/* Title bar */}
      <div className="flex items-center justify-between px-3 py-1.5 bg-muted/50 border-b">
        <div className="flex items-center gap-2">
          <Monitor className="h-4 w-4" />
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
            <Globe className="h-3 w-3 flex-shrink-0 text-muted-foreground" />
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
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleRefresh}>
          <RefreshCw className="h-3 w-3" />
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
      <div className="flex-1 bg-white">
        <iframe
          key={key}
          src={activeTab?.url || url}
          className="w-full h-full border-0"
          sandbox="allow-same-origin allow-scripts allow-popups allow-forms allow-downloads"
          title="Browser"
        />
      </div>
    </div>
  );
};

export default FloatingBrowser;
