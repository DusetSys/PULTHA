import { useState, useRef, useEffect, useCallback } from "react";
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
  Lock,
  Star,
  Bookmark,
  Clock,
  ExternalLink,
  Globe,
  Trash2,
  Maximize2,
  GripHorizontal,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

interface BrowserTab {
  id: string;
  url: string;
  title: string;
  sessionId?: string;
  liveUrl?: string;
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

const STORAGE_KEY = "floating_browser_state";

export default function FloatingBrowser({
  isOpen,
  onClose,
  initialUrl,
  sessionId,
  liveUrl,
  bookmarks,
  history,
  onAddBookmark,
  onRemoveBookmark,
  onAddHistory,
  onClearHistory,
  userId,
}: FloatingBrowserProps) {
  const [isMinimized, setIsMinimized] = useState(false);
  const [isMaximized, setIsMaximized] = useState(true);
  const [position, setPosition] = useState({ x: 50, y: 50 });
  const [size, setSize] = useState({ width: 1200, height: 700 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isResizing, setIsResizing] = useState<string | null>(null);
  const [resizeStart, setResizeStart] = useState({ x: 0, y: 0, width: 0, height: 0, posX: 0, posY: 0 });
  const [tabs, setTabs] = useState<BrowserTab[]>([]);
  const [activeTabId, setActiveTabId] = useState("1");
  const [navUrl, setNavUrl] = useState(initialUrl);
  const [browserKey, setBrowserKey] = useState(0);
  const [showBookmarksPanel, setShowBookmarksPanel] = useState(false);
  const [showHistoryPanel, setShowHistoryPanel] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const [initialized, setInitialized] = useState(false);

  const activeTab = tabs.find((t) => t.id === activeTabId);

  // Load saved state from localStorage
  useEffect(() => {
    if (!isOpen || initialized) return;
    
    const storageKey = userId ? `${STORAGE_KEY}_${userId}` : STORAGE_KEY;
    const saved = localStorage.getItem(storageKey);
    
    if (saved) {
      try {
        const state = JSON.parse(saved);
        if (state.tabs && state.tabs.length > 0) {
          // Update tabs with new session info
          const updatedTabs = state.tabs.map((tab: BrowserTab, index: number) => ({
            ...tab,
            sessionId: index === 0 ? sessionId : tab.sessionId,
            liveUrl: index === 0 ? liveUrl : tab.liveUrl,
          }));
          setTabs(updatedTabs);
          setActiveTabId(state.activeTabId || updatedTabs[0].id);
          if (state.position) setPosition(state.position);
          if (state.size) setSize(state.size);
          if (state.isMaximized !== undefined) setIsMaximized(state.isMaximized);
          toast({ title: "Abas restauradas", description: `${updatedTabs.length} aba(s) recuperada(s)` });
        } else {
          setTabs([{ id: "1", url: initialUrl, title: "Nova aba", sessionId, liveUrl }]);
        }
      } catch (e) {
        setTabs([{ id: "1", url: initialUrl, title: "Nova aba", sessionId, liveUrl }]);
      }
    } else {
      setTabs([{ id: "1", url: initialUrl, title: "Nova aba", sessionId, liveUrl }]);
    }
    setInitialized(true);
  }, [isOpen, userId, sessionId, liveUrl, initialUrl, initialized]);

  // Save state to localStorage
  useEffect(() => {
    if (!initialized || tabs.length === 0) return;
    
    const storageKey = userId ? `${STORAGE_KEY}_${userId}` : STORAGE_KEY;
    const state = {
      tabs: tabs.map(t => ({ id: t.id, url: t.url, title: t.title })),
      activeTabId,
      position,
      size,
      isMaximized,
    };
    localStorage.setItem(storageKey, JSON.stringify(state));
  }, [tabs, activeTabId, position, size, isMaximized, userId, initialized]);

  useEffect(() => {
    if (activeTab) {
      setNavUrl(activeTab.url);
    }
  }, [activeTabId, activeTab?.url]);

  useEffect(() => {
    if (liveUrl && sessionId && initialized) {
      setTabs((prev) =>
        prev.map((tab) =>
          tab.id === activeTabId
            ? { ...tab, liveUrl, sessionId, url: tab.url || liveUrl }
            : tab
        )
      );
    }
  }, [liveUrl, sessionId, initialized]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!isOpen || isMinimized) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+T - New tab
      if (e.ctrlKey && e.key === "t") {
        e.preventDefault();
        addNewTab();
        toast({ title: "Nova aba", description: "Ctrl+T" });
      }
      // Ctrl+W - Close tab
      if (e.ctrlKey && e.key === "w") {
        e.preventDefault();
        closeTab(activeTabId);
        toast({ title: "Aba fechada", description: "Ctrl+W" });
      }
      // Ctrl+Tab - Next tab
      if (e.ctrlKey && e.key === "Tab" && !e.shiftKey) {
        e.preventDefault();
        const currentIndex = tabs.findIndex(t => t.id === activeTabId);
        const nextIndex = (currentIndex + 1) % tabs.length;
        setActiveTabId(tabs[nextIndex].id);
      }
      // Ctrl+Shift+Tab - Previous tab
      if (e.ctrlKey && e.shiftKey && e.key === "Tab") {
        e.preventDefault();
        const currentIndex = tabs.findIndex(t => t.id === activeTabId);
        const prevIndex = currentIndex === 0 ? tabs.length - 1 : currentIndex - 1;
        setActiveTabId(tabs[prevIndex].id);
      }
      // Escape - Minimize
      if (e.key === "Escape") {
        setIsMinimized(true);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isMinimized, tabs, activeTabId]);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (isMaximized) return;
    setIsDragging(true);
    setDragOffset({
      x: e.clientX - position.x,
      y: e.clientY - position.y,
    });
  };

  // Resize handlers
  const handleResizeStart = (direction: string) => (e: React.MouseEvent) => {
    if (isMaximized) return;
    e.preventDefault();
    e.stopPropagation();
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
          x: Math.max(0, Math.min(window.innerWidth - size.width, e.clientX - dragOffset.x)),
          y: Math.max(0, Math.min(window.innerHeight - size.height, e.clientY - dragOffset.y)),
        });
      }

      if (isResizing && !isMaximized) {
        const deltaX = e.clientX - resizeStart.x;
        const deltaY = e.clientY - resizeStart.y;
        const minWidth = 400;
        const minHeight = 300;

        let newWidth = resizeStart.width;
        let newHeight = resizeStart.height;
        let newX = resizeStart.posX;
        let newY = resizeStart.posY;

        if (isResizing.includes("e")) {
          newWidth = Math.max(minWidth, resizeStart.width + deltaX);
        }
        if (isResizing.includes("w")) {
          const proposedWidth = resizeStart.width - deltaX;
          if (proposedWidth >= minWidth) {
            newWidth = proposedWidth;
            newX = resizeStart.posX + deltaX;
          }
        }
        if (isResizing.includes("s")) {
          newHeight = Math.max(minHeight, resizeStart.height + deltaY);
        }
        if (isResizing.includes("n")) {
          const proposedHeight = resizeStart.height - deltaY;
          if (proposedHeight >= minHeight) {
            newHeight = proposedHeight;
            newY = resizeStart.posY + deltaY;
          }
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
  }, [isDragging, isResizing, dragOffset, resizeStart, isMaximized, size]);

  const addNewTab = useCallback(() => {
    const newId = Date.now().toString();
    const newTab: BrowserTab = {
      id: newId,
      url: "https://www.google.com",
      title: "Nova aba",
      sessionId: sessionId,
      liveUrl: liveUrl,
    };
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newId);
  }, [sessionId, liveUrl]);

  const closeTab = useCallback((tabId: string) => {
    if (tabs.length === 1) {
      onClose();
      return;
    }
    const newTabs = tabs.filter((t) => t.id !== tabId);
    setTabs(newTabs);
    if (activeTabId === tabId) {
      setActiveTabId(newTabs[newTabs.length - 1].id);
    }
  }, [tabs, activeTabId, onClose]);

  const navigateToUrl = async (url: string) => {
    if (!activeTab?.sessionId) {
      toast({
        title: "Erro",
        description: "Sessão Hyperbrowser não encontrada",
        variant: "destructive",
      });
      return;
    }

    try {
      const { data, error } = await supabase.functions.invoke(
        "hyperbrowser-session",
        {
          body: {
            action: "navigate",
            sessionId: activeTab.sessionId,
            url: url,
          },
        }
      );

      if (error) throw error;
      if (!data.success) throw new Error(data.error || "Falha na navegação");

      setTabs((prev) =>
        prev.map((tab) =>
          tab.id === activeTabId ? { ...tab, url, title: url } : tab
        )
      );
      setNavUrl(url);
      onAddHistory(url);
      toast({ title: "Navegando...", description: url });
    } catch (error: any) {
      console.error("Navigation error:", error);
      toast({
        title: "Erro na navegação",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const isCurrentUrlBookmarked = () => {
    return bookmarks.some((b) => b.url === (activeTab?.url || navUrl));
  };

  const handleBookmark = () => {
    const currentUrl = activeTab?.url || navUrl;
    if (isCurrentUrlBookmarked()) {
      onRemoveBookmark(currentUrl);
    } else {
      onAddBookmark(currentUrl, activeTab?.title || currentUrl);
    }
  };

  if (!isOpen) return null;

  // Minimized bar
  if (isMinimized) {
    return (
      <div
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[9999] bg-card border-2 border-primary rounded-lg shadow-2xl flex items-center gap-2 px-4 py-2 cursor-pointer hover:bg-muted transition-colors"
        onClick={() => setIsMinimized(false)}
      >
        <Monitor className="h-5 w-5 text-primary" />
        <span className="font-medium text-sm">Navegador Virtual</span>
        <Badge variant="secondary" className="text-xs">
          {tabs.length} aba{tabs.length > 1 ? "s" : ""}
        </Badge>
        <span className="text-xs text-muted-foreground">Clique para restaurar</span>
        <Button
          size="icon"
          variant="ghost"
          className="h-6 w-6"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  const windowStyle = isMaximized
    ? {
        top: 0,
        left: 0,
        width: "100vw",
        height: "100vh",
      }
    : {
        top: position.y,
        left: position.x,
        width: size.width,
        height: size.height,
      };

  const resizeHandleClass = "absolute bg-transparent hover:bg-primary/20 transition-colors";

  return (
    <div
      ref={containerRef}
      className="fixed z-[9999] bg-card border-2 border-border rounded-lg shadow-2xl flex flex-col overflow-hidden"
      style={windowStyle}
    >
      {/* Resize handles - only show when not maximized */}
      {!isMaximized && (
        <>
          {/* Corners */}
          <div
            className={`${resizeHandleClass} top-0 left-0 w-3 h-3 cursor-nw-resize rounded-tl-lg`}
            onMouseDown={handleResizeStart("nw")}
          />
          <div
            className={`${resizeHandleClass} top-0 right-0 w-3 h-3 cursor-ne-resize rounded-tr-lg`}
            onMouseDown={handleResizeStart("ne")}
          />
          <div
            className={`${resizeHandleClass} bottom-0 left-0 w-3 h-3 cursor-sw-resize rounded-bl-lg`}
            onMouseDown={handleResizeStart("sw")}
          />
          <div
            className={`${resizeHandleClass} bottom-0 right-0 w-3 h-3 cursor-se-resize rounded-br-lg`}
            onMouseDown={handleResizeStart("se")}
          />
          {/* Edges */}
          <div
            className={`${resizeHandleClass} top-0 left-3 right-3 h-1 cursor-n-resize`}
            onMouseDown={handleResizeStart("n")}
          />
          <div
            className={`${resizeHandleClass} bottom-0 left-3 right-3 h-1 cursor-s-resize`}
            onMouseDown={handleResizeStart("s")}
          />
          <div
            className={`${resizeHandleClass} left-0 top-3 bottom-3 w-1 cursor-w-resize`}
            onMouseDown={handleResizeStart("w")}
          />
          <div
            className={`${resizeHandleClass} right-0 top-3 bottom-3 w-1 cursor-e-resize`}
            onMouseDown={handleResizeStart("e")}
          />
        </>
      )}

      {/* Title bar - draggable */}
      <div
        className={`flex items-center justify-between px-2 py-1 bg-muted/80 border-b select-none ${
          !isMaximized ? "cursor-move" : ""
        }`}
        onMouseDown={handleMouseDown}
      >
        <div className="flex items-center gap-2">
          {!isMaximized && <GripHorizontal className="h-4 w-4 text-muted-foreground" />}
          <Monitor className="h-4 w-4 text-green-600" />
          <span className="text-xs font-medium">Navegador Virtual</span>
          {activeTab?.sessionId && (
            <Badge variant="outline" className="text-[10px] h-4">
              Session: {activeTab.sessionId.slice(0, 6)}...
            </Badge>
          )}
          <span className="text-[10px] text-muted-foreground hidden sm:inline">
            Ctrl+T: nova aba | Ctrl+W: fechar | Esc: minimizar
          </span>
        </div>
        <div className="flex items-center gap-1">
          <Button
            size="icon"
            variant="ghost"
            className="h-6 w-6 hover:bg-yellow-500/20"
            onClick={() => setIsMinimized(true)}
            title="Minimizar (Esc)"
          >
            <Minus className="h-3 w-3" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-6 w-6 hover:bg-blue-500/20"
            onClick={() => setIsMaximized(!isMaximized)}
            title={isMaximized ? "Restaurar (arrastar bordas)" : "Maximizar"}
          >
            {isMaximized ? (
              <Square className="h-3 w-3" />
            ) : (
              <Maximize2 className="h-3 w-3" />
            )}
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-6 w-6 hover:bg-red-500/20"
            onClick={onClose}
            title="Fechar"
          >
            <X className="h-3 w-3" />
          </Button>
        </div>
      </div>

      {/* Tabs bar */}
      <div className="flex items-center bg-muted/50 border-b px-1">
        <div className="flex-1 overflow-x-auto">
          <div className="flex items-center gap-1 py-1">
            {tabs.map((tab) => (
              <div
                key={tab.id}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-t-md text-xs max-w-[200px] cursor-pointer transition-colors ${
                  tab.id === activeTabId
                    ? "bg-background border border-b-0"
                    : "bg-muted/50 hover:bg-muted"
                }`}
                onClick={() => setActiveTabId(tab.id)}
              >
                <img
                  src={`https://www.google.com/s2/favicons?domain=${
                    tab.url ? new URL(tab.url).hostname : "google.com"
                  }&sz=16`}
                  alt=""
                  className="w-3 h-3 flex-shrink-0"
                  onError={(e) => (e.currentTarget.style.display = "none")}
                />
                <span className="truncate flex-1">
                  {tab.title || tab.url || "Nova aba"}
                </span>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-4 w-4 p-0 opacity-60 hover:opacity-100 flex-shrink-0"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeTab(tab.id);
                  }}
                  title="Fechar aba (Ctrl+W)"
                >
                  <X className="h-2.5 w-2.5" />
                </Button>
              </div>
            ))}
          </div>
        </div>
        <Button
          size="icon"
          variant="ghost"
          className="h-7 w-7 ml-1 flex-shrink-0"
          onClick={addNewTab}
          title="Nova aba (Ctrl+T)"
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      {/* Navigation bar */}
      <div className="flex items-center gap-2 px-2 py-1.5 border-b bg-background">
        <div className="flex items-center gap-1">
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7"
            onClick={() => setBrowserKey((prev) => prev + 1)}
            title="Voltar"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Button size="icon" variant="ghost" className="h-7 w-7" disabled>
            <ArrowRight className="h-4 w-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7"
            onClick={() => setBrowserKey((prev) => prev + 1)}
            title="Recarregar"
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7"
            onClick={() => navigateToUrl("https://www.google.com")}
            title="Home"
          >
            <Home className="h-4 w-4" />
          </Button>
        </div>

        {/* URL bar */}
        <div className="flex-1 flex items-center gap-2">
          <div className="flex-1 relative">
            <Lock className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-green-600" />
            <Input
              value={navUrl}
              onChange={(e) => setNavUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && navUrl.trim()) {
                  let url = navUrl.trim();
                  if (!url.startsWith("http://") && !url.startsWith("https://")) {
                    url = "https://" + url;
                  }
                  navigateToUrl(url);
                }
              }}
              placeholder="Digite uma URL"
              className="pl-7 h-7 text-xs font-mono bg-muted/50"
            />
          </div>
          <Button
            size="sm"
            variant="secondary"
            className="h-7 gap-1 text-xs"
            onClick={() => {
              let url = navUrl.trim();
              if (!url.startsWith("http://") && !url.startsWith("https://")) {
                url = "https://" + url;
              }
              navigateToUrl(url);
            }}
          >
            <Globe className="h-3 w-3" />
            Ir
          </Button>

          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7"
            onClick={handleBookmark}
            title={isCurrentUrlBookmarked() ? "Remover favorito" : "Favoritar"}
          >
            {isCurrentUrlBookmarked() ? (
              <Star className="h-4 w-4 fill-yellow-500 text-yellow-500" />
            ) : (
              <Star className="h-4 w-4" />
            )}
          </Button>

          {/* Bookmarks */}
          <div className="relative">
            <Button
              size="icon"
              variant={showBookmarksPanel ? "secondary" : "ghost"}
              className="h-7 w-7"
              onClick={() => {
                setShowBookmarksPanel(!showBookmarksPanel);
                setShowHistoryPanel(false);
              }}
            >
              <Bookmark className="h-4 w-4" />
            </Button>
            {showBookmarksPanel && (
              <div className="absolute right-0 top-9 z-50 w-72 bg-popover border rounded-lg shadow-lg">
                <div className="p-2 border-b flex items-center justify-between">
                  <span className="text-xs font-medium">
                    Favoritos ({bookmarks.length})
                  </span>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-5 w-5"
                    onClick={() => setShowBookmarksPanel(false)}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
                <ScrollArea className="max-h-48">
                  {bookmarks.length === 0 ? (
                    <p className="p-2 text-xs text-muted-foreground text-center">
                      Nenhum favorito
                    </p>
                  ) : (
                    <div className="p-1">
                      {bookmarks.map((b, i) => (
                        <div
                          key={i}
                          className="flex items-center gap-2 p-1.5 hover:bg-muted rounded cursor-pointer text-xs group"
                          onClick={() => navigateToUrl(b.url)}
                        >
                          <img
                            src={`https://www.google.com/s2/favicons?domain=${
                              new URL(b.url).hostname
                            }&sz=16`}
                            alt=""
                            className="w-3 h-3"
                          />
                          <span className="truncate flex-1">{b.title}</span>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-4 w-4 p-0 opacity-0 group-hover:opacity-100"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRemoveBookmark(b.url);
                            }}
                          >
                            <Trash2 className="h-2.5 w-2.5" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </ScrollArea>
              </div>
            )}
          </div>

          {/* History */}
          <div className="relative">
            <Button
              size="icon"
              variant={showHistoryPanel ? "secondary" : "ghost"}
              className="h-7 w-7"
              onClick={() => {
                setShowHistoryPanel(!showHistoryPanel);
                setShowBookmarksPanel(false);
              }}
            >
              <Clock className="h-4 w-4" />
            </Button>
            {showHistoryPanel && (
              <div className="absolute right-0 top-9 z-50 w-72 bg-popover border rounded-lg shadow-lg">
                <div className="p-2 border-b flex items-center justify-between">
                  <span className="text-xs font-medium">
                    Histórico ({history.length})
                  </span>
                  <div className="flex gap-1">
                    {history.length > 0 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-5 text-[10px] px-1"
                        onClick={onClearHistory}
                      >
                        Limpar
                      </Button>
                    )}
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-5 w-5"
                      onClick={() => setShowHistoryPanel(false)}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
                <ScrollArea className="max-h-48">
                  {history.length === 0 ? (
                    <p className="p-2 text-xs text-muted-foreground text-center">
                      Nenhum histórico
                    </p>
                  ) : (
                    <div className="p-1">
                      {history.map((h, i) => (
                        <div
                          key={i}
                          className="flex items-center gap-2 p-1.5 hover:bg-muted rounded cursor-pointer text-xs"
                          onClick={() => navigateToUrl(h.url)}
                        >
                          <img
                            src={`https://www.google.com/s2/favicons?domain=${
                              new URL(h.url).hostname
                            }&sz=16`}
                            alt=""
                            className="w-3 h-3"
                          />
                          <span className="truncate flex-1">{h.url}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </ScrollArea>
              </div>
            )}
          </div>

          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7"
            onClick={() =>
              window.open(activeTab?.liveUrl || activeTab?.url, "_blank")
            }
            title="Abrir em nova janela"
          >
            <ExternalLink className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Browser content */}
      <div
        className="flex-1 bg-white"
        onClick={() => {
          setShowBookmarksPanel(false);
          setShowHistoryPanel(false);
        }}
      >
        {activeTab?.liveUrl && (
          <iframe
            key={`${activeTabId}-${browserKey}`}
            src={activeTab.liveUrl}
            className="w-full h-full border-0"
            title="Navegador Virtual"
            sandbox="allow-same-origin allow-scripts allow-popups allow-forms allow-modals allow-top-navigation"
            allow="clipboard-read; clipboard-write"
          />
        )}
      </div>
    </div>
  );
}
