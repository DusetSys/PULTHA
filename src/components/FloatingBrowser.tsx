import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Monitor,
  X,
  Minus,
  Square,
  Plus,
  RefreshCw,
  ArrowLeft,
  ArrowRight,
  Home,
  Star,
  Bookmark,
  Clock,
  ExternalLink,
  Globe,
  Trash2,
  Maximize2,
  GripHorizontal,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface BrowserTab {
  id: string;
  url: string;
  title: string;
}

interface FloatingBrowserProps {
  isOpen: boolean;
  onClose: () => void;
  initialUrl: string;
  sessionId?: string;
  liveUrl?: string;
  bookmarks: { url: string; title: string; favicon?: string }[];
  history: { url: string; visitedAt: string }[];
  onAddBookmark: (url: string, title: string) => void;
  onRemoveBookmark: (url: string) => void;
  onAddHistory: (url: string) => void;
  onClearHistory: () => void;
  userId?: string;
}

export default function FloatingBrowser({
  isOpen,
  onClose,
  initialUrl,
  bookmarks,
  history,
  onAddBookmark,
  onRemoveBookmark,
  onAddHistory,
  onClearHistory,
}: FloatingBrowserProps) {
  const [isMinimized, setIsMinimized] = useState(false);
  const [isMaximized, setIsMaximized] = useState(true);
  const [position, setPosition] = useState({ x: 50, y: 50 });
  const [size, setSize] = useState({ width: 1200, height: 700 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isResizing, setIsResizing] = useState<string | null>(null);
  const [resizeStart, setResizeStart] = useState({ x: 0, y: 0, width: 0, height: 0, posX: 0, posY: 0 });
  const [tabs, setTabs] = useState<BrowserTab[]>([
    { id: "1", url: initialUrl, title: "Nova aba" }
  ]);
  const [activeTabId, setActiveTabId] = useState("1");
  const [navUrl, setNavUrl] = useState(initialUrl);
  const [browserKey, setBrowserKey] = useState(0);
  const [showBookmarksPanel, setShowBookmarksPanel] = useState(false);
  const [showHistoryPanel, setShowHistoryPanel] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const activeTab = tabs.find(t => t.id === activeTabId);

  // Navigation functions
  const navigateToUrl = (url: string) => {
    let finalUrl = url;
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      finalUrl = "https://" + url;
    }
    
    setNavUrl(finalUrl);
    setTabs(prev => prev.map(t => 
      t.id === activeTabId ? { ...t, url: finalUrl, title: finalUrl } : t
    ));
    setBrowserKey(prev => prev + 1);
    onAddHistory(finalUrl);
    setShowBookmarksPanel(false);
    setShowHistoryPanel(false);
  };

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigateToUrl(navUrl);
  };

  const handleRefresh = () => {
    setBrowserKey(prev => prev + 1);
  };

  const handleHome = () => {
    navigateToUrl("https://www.google.com");
  };

  const handleBack = () => {
    // Browser history navigation not available in iframe
    toast({ title: "Navegação", description: "Use o histórico para voltar" });
  };

  const handleForward = () => {
    toast({ title: "Navegação", description: "Use o histórico para avançar" });
  };

  // Tab management
  const addNewTab = () => {
    const newTab: BrowserTab = {
      id: Date.now().toString(),
      url: "https://www.google.com",
      title: "Nova aba",
    };
    setTabs(prev => [...prev, newTab]);
    setActiveTabId(newTab.id);
    setNavUrl(newTab.url);
  };

  const closeTab = (tabId: string) => {
    if (tabs.length === 1) {
      onClose();
      return;
    }
    const newTabs = tabs.filter(t => t.id !== tabId);
    setTabs(newTabs);
    if (activeTabId === tabId) {
      setActiveTabId(newTabs[newTabs.length - 1].id);
      setNavUrl(newTabs[newTabs.length - 1].url);
    }
  };

  const selectTab = (tabId: string) => {
    setActiveTabId(tabId);
    const tab = tabs.find(t => t.id === tabId);
    if (tab) {
      setNavUrl(tab.url);
    }
  };

  // Bookmark functions
  const handleBookmark = () => {
    const currentUrl = activeTab?.url || navUrl;
    if (!currentUrl) return;
    
    const isBookmarked = bookmarks.some(b => b.url === currentUrl);
    if (isBookmarked) {
      onRemoveBookmark(currentUrl);
      toast({ title: "Favorito removido" });
    } else {
      onAddBookmark(currentUrl, activeTab?.title || currentUrl);
      toast({ title: "Favorito adicionado" });
    }
  };

  const isCurrentUrlBookmarked = () => {
    const currentUrl = activeTab?.url || navUrl;
    return bookmarks.some(b => b.url === currentUrl);
  };

  // Drag and resize handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if (isMaximized) return;
    setIsDragging(true);
    setDragOffset({
      x: e.clientX - position.x,
      y: e.clientY - position.y,
    });
  };

  const handleResizeStart = (direction: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (isMaximized) return;
    setIsResizing(direction);
    setResizeStart({
      x: e.clientX,
      y: e.clientY,
      width: size.width,
      height: size.height,
      posX: position.x,
      posY: position.y,
    });
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging && !isMaximized) {
        setPosition({
          x: e.clientX - dragOffset.x,
          y: e.clientY - dragOffset.y,
        });
      }
      
      if (isResizing && !isMaximized) {
        const deltaX = e.clientX - resizeStart.x;
        const deltaY = e.clientY - resizeStart.y;
        
        let newWidth = resizeStart.width;
        let newHeight = resizeStart.height;
        let newX = resizeStart.posX;
        let newY = resizeStart.posY;
        
        if (isResizing.includes("e")) newWidth = Math.max(400, resizeStart.width + deltaX);
        if (isResizing.includes("w")) {
          newWidth = Math.max(400, resizeStart.width - deltaX);
          newX = resizeStart.posX + deltaX;
        }
        if (isResizing.includes("s")) newHeight = Math.max(300, resizeStart.height + deltaY);
        if (isResizing.includes("n")) {
          newHeight = Math.max(300, resizeStart.height - deltaY);
          newY = resizeStart.posY + deltaY;
        }
        
        setSize({ width: newWidth, height: newHeight });
        setPosition({ x: newX, y: newY });
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      setIsResizing(null);
    };

    if (isDragging || isResizing) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
    }

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDragging, isResizing, dragOffset, resizeStart, isMaximized]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      
      if (e.ctrlKey || e.metaKey) {
        if (e.key === "t") {
          e.preventDefault();
          addNewTab();
        }
        if (e.key === "w") {
          e.preventDefault();
          closeTab(activeTabId);
        }
        if (e.key === "r") {
          e.preventDefault();
          handleRefresh();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, activeTabId]);

  if (!isOpen) return null;

  if (isMinimized) {
    return (
      <div 
        className="fixed bottom-4 left-4 bg-background border rounded-lg shadow-lg p-2 flex items-center gap-2 z-50 cursor-pointer hover:bg-accent"
        onClick={() => setIsMinimized(false)}
      >
        <Monitor className="h-4 w-4" />
        <span className="text-sm font-medium">Navegador</span>
        <Badge variant="secondary" className="text-xs">{tabs.length}</Badge>
      </div>
    );
  }

  const windowStyle = isMaximized
    ? { top: 0, left: 0, right: 0, bottom: 0, width: "100%", height: "100%" }
    : { top: position.y, left: position.x, width: size.width, height: size.height };

  return (
    <div
      ref={containerRef}
      className={`fixed bg-background border rounded-lg shadow-2xl flex flex-col z-50 ${isMaximized ? "" : "resize"}`}
      style={windowStyle}
    >
      {/* Resize handles */}
      {!isMaximized && (
        <>
          <div className="absolute top-0 left-0 w-2 h-2 cursor-nw-resize" onMouseDown={(e) => handleResizeStart("nw", e)} />
          <div className="absolute top-0 right-0 w-2 h-2 cursor-ne-resize" onMouseDown={(e) => handleResizeStart("ne", e)} />
          <div className="absolute bottom-0 left-0 w-2 h-2 cursor-sw-resize" onMouseDown={(e) => handleResizeStart("sw", e)} />
          <div className="absolute bottom-0 right-0 w-2 h-2 cursor-se-resize" onMouseDown={(e) => handleResizeStart("se", e)} />
          <div className="absolute top-0 left-2 right-2 h-1 cursor-n-resize" onMouseDown={(e) => handleResizeStart("n", e)} />
          <div className="absolute bottom-0 left-2 right-2 h-1 cursor-s-resize" onMouseDown={(e) => handleResizeStart("s", e)} />
          <div className="absolute left-0 top-2 bottom-2 w-1 cursor-w-resize" onMouseDown={(e) => handleResizeStart("w", e)} />
          <div className="absolute right-0 top-2 bottom-2 w-1 cursor-e-resize" onMouseDown={(e) => handleResizeStart("e", e)} />
        </>
      )}

      {/* Title bar */}
      <div
        className="flex items-center justify-between px-3 py-2 bg-muted/50 border-b cursor-move select-none"
        onMouseDown={handleMouseDown}
      >
        <div className="flex items-center gap-2">
          <GripHorizontal className="h-4 w-4 text-muted-foreground" />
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
          <Button variant="ghost" size="icon" className="h-6 w-6 hover:bg-red-500 hover:text-white" onClick={onClose}>
            <X className="h-3 w-3" />
          </Button>
        </div>
      </div>

      {/* Tabs bar */}
      <div className="flex items-center bg-muted/30 border-b px-2 py-1 gap-1 overflow-x-auto">
        {tabs.map((tab) => (
          <div
            key={tab.id}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-t text-sm cursor-pointer max-w-[200px] group ${
              activeTabId === tab.id ? "bg-background border-t border-l border-r" : "hover:bg-muted"
            }`}
            onClick={() => selectTab(tab.id)}
          >
            <Globe className="h-3 w-3 flex-shrink-0" />
            <span className="truncate">{tab.title}</span>
            <Button
              variant="ghost"
              size="icon"
              className="h-4 w-4 opacity-0 group-hover:opacity-100 flex-shrink-0"
              onClick={(e) => { e.stopPropagation(); closeTab(tab.id); }}
            >
              <X className="h-2 w-2" />
            </Button>
          </div>
        ))}
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={addNewTab}>
          <Plus className="h-3 w-3" />
        </Button>
      </div>

      {/* Navigation bar */}
      <div className="flex items-center gap-2 px-3 py-2 border-b bg-background">
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleBack}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleForward}>
            <ArrowRight className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleRefresh}>
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleHome}>
            <Home className="h-4 w-4" />
          </Button>
        </div>

        <form onSubmit={handleUrlSubmit} className="flex-1 flex items-center">
          <div className="relative flex-1">
            <Globe className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={navUrl}
              onChange={(e) => setNavUrl(e.target.value)}
              className="pl-9 pr-4 h-8 text-sm"
              placeholder="Digite uma URL..."
            />
          </div>
        </form>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={handleBookmark}
          >
            <Star className={`h-4 w-4 ${isCurrentUrlBookmarked() ? "fill-yellow-400 text-yellow-400" : ""}`} />
          </Button>
          <Button
            variant={showBookmarksPanel ? "secondary" : "ghost"}
            size="icon"
            className="h-7 w-7"
            onClick={() => { setShowBookmarksPanel(!showBookmarksPanel); setShowHistoryPanel(false); }}
          >
            <Bookmark className="h-4 w-4" />
          </Button>
          <Button
            variant={showHistoryPanel ? "secondary" : "ghost"}
            size="icon"
            className="h-7 w-7"
            onClick={() => { setShowHistoryPanel(!showHistoryPanel); setShowBookmarksPanel(false); }}
          >
            <Clock className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => window.open(activeTab?.url || navUrl, "_blank")}
          >
            <ExternalLink className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 relative overflow-hidden">
        {/* Bookmarks panel */}
        {showBookmarksPanel && (
          <div className="absolute top-0 right-0 w-80 h-full bg-background border-l z-10 flex flex-col">
            <div className="flex items-center justify-between p-3 border-b">
              <h3 className="font-semibold">Favoritos</h3>
              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setShowBookmarksPanel(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <ScrollArea className="flex-1">
              <div className="p-2 space-y-1">
                {bookmarks.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">Nenhum favorito</p>
                ) : (
                  bookmarks.map((bookmark, i) => (
                    <div key={i} className="flex items-center gap-2 p-2 rounded hover:bg-muted cursor-pointer group">
                      <img src={bookmark.favicon || `https://www.google.com/s2/favicons?domain=${new URL(bookmark.url).hostname}&sz=16`} className="w-4 h-4" alt="" />
                      <span className="flex-1 text-sm truncate" onClick={() => navigateToUrl(bookmark.url)}>{bookmark.title}</span>
                      <Button variant="ghost" size="icon" className="h-6 w-6 opacity-0 group-hover:opacity-100" onClick={() => onRemoveBookmark(bookmark.url)}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </ScrollArea>
          </div>
        )}

        {/* History panel */}
        {showHistoryPanel && (
          <div className="absolute top-0 right-0 w-80 h-full bg-background border-l z-10 flex flex-col">
            <div className="flex items-center justify-between p-3 border-b">
              <h3 className="font-semibold">Histórico</h3>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="sm" onClick={onClearHistory}>Limpar</Button>
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setShowHistoryPanel(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <ScrollArea className="flex-1">
              <div className="p-2 space-y-1">
                {history.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">Nenhum histórico</p>
                ) : (
                  history.map((entry, i) => (
                    <div 
                      key={i} 
                      className="flex items-center gap-2 p-2 rounded hover:bg-muted cursor-pointer"
                      onClick={() => navigateToUrl(entry.url)}
                    >
                      <Globe className="h-4 w-4 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm truncate">{entry.url}</p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(entry.visitedAt).toLocaleString("pt-BR")}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </ScrollArea>
          </div>
        )}

        {/* Browser iframe */}
        <iframe
          key={browserKey}
          src={activeTab?.url || navUrl}
          className="w-full h-full border-0"
          sandbox="allow-same-origin allow-scripts allow-popups allow-forms allow-modals"
          title="Browser"
        />
      </div>
    </div>
  );
}
