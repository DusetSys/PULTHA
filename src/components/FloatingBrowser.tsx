import { useState, useRef, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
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
  FolderPlus,
  Palette,
  Cloud,
  CloudOff,
  Loader2,
  AlertTriangle,
  Settings,
  RotateCcw,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

interface BrowserTab {
  id: string;
  url: string;
  title: string;
  sessionId?: string;
  liveUrl?: string;
  groupId?: string;
}

interface TabGroup {
  id: string;
  name: string;
  color: string;
  isCollapsed: boolean;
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

const TAB_GROUP_COLORS = [
  { name: "Cinza", color: "bg-gray-500", hex: "#6b7280" },
  { name: "Vermelho", color: "bg-red-500", hex: "#ef4444" },
  { name: "Laranja", color: "bg-orange-500", hex: "#f97316" },
  { name: "Amarelo", color: "bg-yellow-500", hex: "#eab308" },
  { name: "Verde", color: "bg-green-500", hex: "#22c55e" },
  { name: "Azul", color: "bg-blue-500", hex: "#3b82f6" },
  { name: "Roxo", color: "bg-purple-500", hex: "#a855f7" },
  { name: "Rosa", color: "bg-pink-500", hex: "#ec4899" },
];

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
  const [tabGroups, setTabGroups] = useState<TabGroup[]>([]);
  const [activeTabId, setActiveTabId] = useState("1");
  const [navUrl, setNavUrl] = useState(initialUrl);
  const [browserKey, setBrowserKey] = useState(0);
  const [showBookmarksPanel, setShowBookmarksPanel] = useState(false);
  const [showHistoryPanel, setShowHistoryPanel] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncEnabled, setSyncEnabled] = useState(true);
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);
  const [useDirectMode, setUseDirectMode] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [retryMessage, setRetryMessage] = useState("");
  const [showRetrySettings, setShowRetrySettings] = useState(false);
  const [speedTestRunning, setSpeedTestRunning] = useState(false);
  const [speedTestResult, setSpeedTestResult] = useState<{
    tests: Array<{ name: string; latency: number; success: boolean; status: string; count?: number }>;
    summary: { totalTime: number; avgLatency: number; status: string; recommendation: string };
  } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [initialized, setInitialized] = useState(false);
  const syncTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const loadTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  // Configurable retry settings - load from localStorage
  const [maxRetries, setMaxRetries] = useState(() => {
    const saved = localStorage.getItem('browser-max-retries');
    return saved ? parseInt(saved) : 3;
  });
  const [retryInterval, setRetryInterval] = useState(() => {
    const saved = localStorage.getItem('browser-retry-interval');
    return saved ? parseInt(saved) : 5;
  });
  
  // Save settings to localStorage when changed
  useEffect(() => {
    localStorage.setItem('browser-max-retries', maxRetries.toString());
  }, [maxRetries]);
  
  useEffect(() => {
    localStorage.setItem('browser-retry-interval', retryInterval.toString());
  }, [retryInterval]);

  // Check if this is first time opening browser
  const [isFirstOpen, setIsFirstOpen] = useState(() => {
    return !localStorage.getItem('browser-speed-tested');
  });
  const [autoTestCompleted, setAutoTestCompleted] = useState(false);

  // Speed test function
  const runSpeedTest = async (isAutomatic = false) => {
    setSpeedTestRunning(true);
    setSpeedTestResult(null);
    
    try {
      const { data, error } = await supabase.functions.invoke("hyperbrowser-session", {
        body: { action: "speed_test" },
      });
      
      if (error) throw error;
      
      if (data.success) {
        setSpeedTestResult({
          tests: data.tests,
          summary: data.summary,
        });
        
        // Mark as tested for first-time auto test
        if (isAutomatic) {
          localStorage.setItem('browser-speed-tested', 'true');
          setIsFirstOpen(false);
          setAutoTestCompleted(true);
        }
        
        toast({
          title: `Teste concluído: ${data.summary.status}`,
          description: data.summary.recommendation,
          variant: data.summary.status === 'error' ? 'destructive' : 'default',
        });
      } else {
        throw new Error(data.error || 'Speed test failed');
      }
    } catch (err: any) {
      console.error('Speed test error:', err);
      if (isAutomatic) {
        // Don't block on auto test failure
        setAutoTestCompleted(true);
      }
      toast({
        title: "Erro no teste de velocidade",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setSpeedTestRunning(false);
    }
  };

  // Auto speed test on first open
  useEffect(() => {
    if (isOpen && isFirstOpen && !speedTestRunning && !autoTestCompleted) {
      toast({
        title: "Primeira abertura detectada",
        description: "Executando teste de velocidade automático...",
      });
      runSpeedTest(true);
    }
  }, [isOpen, isFirstOpen, autoTestCompleted]);

  const activeTab = tabs.find((t) => t.id === activeTabId);

  // Auto retry and fallback logic
  useEffect(() => {
    if (!isOpen || useDirectMode || activeTab?.liveUrl) return;
    
    setIsLoading(true);
    setLoadError(false);
    
    const attemptConnection = () => {
      if (retryCount < maxRetries) {
        setRetryMessage(`Tentativa ${retryCount + 1} de ${maxRetries}...`);
        
        loadTimeoutRef.current = setTimeout(() => {
          if (!activeTab?.liveUrl) {
            setRetryCount((prev) => prev + 1);
            toast({
              title: `Tentativa ${retryCount + 1} falhou`,
              description: retryCount + 1 < maxRetries 
                ? `Tentando novamente... (${retryCount + 2}/${maxRetries})`
                : "Última tentativa...",
            });
          }
        }, retryInterval * 1000);
      } else {
        // All retries exhausted, fallback to direct mode
        setLoadError(true);
        setUseDirectMode(true);
        setRetryMessage("");
        toast({
          title: "Fallback ativado",
          description: `Após ${maxRetries} tentativas, usando modo direto.`,
          variant: "destructive",
        });
      }
    };

    attemptConnection();

    return () => {
      if (loadTimeoutRef.current) clearTimeout(loadTimeoutRef.current);
    };
  }, [isOpen, activeTabId, activeTab?.liveUrl, useDirectMode, retryCount, maxRetries, retryInterval]);

  // Clear loading state and reset retries when liveUrl is available
  useEffect(() => {
    if (activeTab?.liveUrl) {
      setIsLoading(false);
      setLoadError(false);
      setRetryCount(0);
      setRetryMessage("");
      if (loadTimeoutRef.current) clearTimeout(loadTimeoutRef.current);
    }
  }, [activeTab?.liveUrl]);

  // Load from Supabase on mount
  useEffect(() => {
    if (!isOpen || initialized || !userId) return;
    loadFromSupabase();
  }, [isOpen, userId, initialized]);

  // Real-time sync listener
  useEffect(() => {
    if (!userId || !syncEnabled) return;

    const channel = supabase
      .channel('browser-tabs-sync')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'browser_tabs_sync',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          // Don't update if we just synced (avoid loops)
          const lastSync = payload.new.last_synced_at;
          if (lastSyncTime && new Date(lastSync).getTime() - lastSyncTime.getTime() < 1000) {
            return;
          }
          
          const newTabs = (payload.new.tabs as BrowserTab[]) || [];
          const newGroups = (payload.new.tab_groups as TabGroup[]) || [];
          
          if (newTabs.length > 0) {
            // Update tabs with current session info for the first tab
            const updatedTabs = newTabs.map((tab, index) => ({
              ...tab,
              sessionId: index === 0 ? sessionId : tab.sessionId,
              liveUrl: index === 0 ? liveUrl : tab.liveUrl,
            }));
            setTabs(updatedTabs);
            setTabGroups(newGroups);
            toast({ title: "Abas sincronizadas", description: "Atualizado de outro dispositivo" });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, syncEnabled, sessionId, liveUrl, lastSyncTime]);

  const loadFromSupabase = async () => {
    if (!userId) return;
    
    try {
      const { data, error } = await supabase
        .from('browser_tabs_sync')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (error && error.code !== 'PGRST116') {
        console.error('Error loading tabs:', error);
      }

      if (data) {
        const savedTabs = (data.tabs as unknown as BrowserTab[]) || [];
        const savedGroups = (data.tab_groups as unknown as TabGroup[]) || [];
        
        if (savedTabs.length > 0) {
          const updatedTabs = savedTabs.map((tab, index) => ({
            ...tab,
            sessionId: index === 0 ? sessionId : tab.sessionId,
            liveUrl: index === 0 ? liveUrl : tab.liveUrl,
          }));
          setTabs(updatedTabs);
          setTabGroups(savedGroups);
          setActiveTabId(data.active_tab_id || updatedTabs[0].id);
          if (data.window_position) setPosition(data.window_position as { x: number; y: number });
          if (data.window_size) setSize(data.window_size as { width: number; height: number });
          if (data.is_maximized !== undefined) setIsMaximized(data.is_maximized);
          toast({ title: "Abas restauradas", description: `${updatedTabs.length} aba(s) sincronizadas` });
        } else {
          setTabs([{ id: "1", url: initialUrl, title: "Nova aba", sessionId, liveUrl }]);
        }
      } else {
        setTabs([{ id: "1", url: initialUrl, title: "Nova aba", sessionId, liveUrl }]);
      }
    } catch (err) {
      console.error('Error loading tabs:', err);
      setTabs([{ id: "1", url: initialUrl, title: "Nova aba", sessionId, liveUrl }]);
    }
    
    setInitialized(true);
  };

  const saveToSupabase = useCallback(async () => {
    if (!userId || !initialized || !syncEnabled) return;

    // Debounce saves
    if (syncTimeoutRef.current) {
      clearTimeout(syncTimeoutRef.current);
    }

    syncTimeoutRef.current = setTimeout(async () => {
      setIsSyncing(true);
      try {
        const syncData = {
          user_id: userId,
          tabs: JSON.parse(JSON.stringify(tabs.map(t => ({ id: t.id, url: t.url, title: t.title, groupId: t.groupId })))),
          tab_groups: JSON.parse(JSON.stringify(tabGroups)),
          active_tab_id: activeTabId,
          window_position: position,
          window_size: size,
          is_maximized: isMaximized,
          last_synced_at: new Date().toISOString(),
        };

        const { data: existing } = await supabase
          .from('browser_tabs_sync')
          .select('id')
          .eq('user_id', userId)
          .single();

        if (existing) {
          await supabase
            .from('browser_tabs_sync')
            .update(syncData)
            .eq('user_id', userId);
        } else {
          await supabase
            .from('browser_tabs_sync')
            .insert([syncData]);
        }

        setLastSyncTime(new Date());
      } catch (err) {
        console.error('Error saving tabs:', err);
      }
      setIsSyncing(false);
    }, 1000);
  }, [userId, initialized, syncEnabled, tabs, tabGroups, activeTabId, position, size, isMaximized]);

  // Auto-save on changes
  useEffect(() => {
    if (initialized && tabs.length > 0) {
      saveToSupabase();
    }
  }, [tabs, tabGroups, activeTabId, position, size, isMaximized, saveToSupabase]);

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
      if (e.ctrlKey && e.key === "t") {
        e.preventDefault();
        addNewTab();
      }
      if (e.ctrlKey && e.key === "w") {
        e.preventDefault();
        closeTab(activeTabId);
      }
      if (e.ctrlKey && e.key === "Tab" && !e.shiftKey) {
        e.preventDefault();
        const currentIndex = tabs.findIndex(t => t.id === activeTabId);
        const nextIndex = (currentIndex + 1) % tabs.length;
        setActiveTabId(tabs[nextIndex].id);
      }
      if (e.ctrlKey && e.shiftKey && e.key === "Tab") {
        e.preventDefault();
        const currentIndex = tabs.findIndex(t => t.id === activeTabId);
        const prevIndex = currentIndex === 0 ? tabs.length - 1 : currentIndex - 1;
        setActiveTabId(tabs[prevIndex].id);
      }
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

        if (isResizing.includes("e")) newWidth = Math.max(minWidth, resizeStart.width + deltaX);
        if (isResizing.includes("w")) {
          const proposedWidth = resizeStart.width - deltaX;
          if (proposedWidth >= minWidth) {
            newWidth = proposedWidth;
            newX = resizeStart.posX + deltaX;
          }
        }
        if (isResizing.includes("s")) newHeight = Math.max(minHeight, resizeStart.height + deltaY);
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

  const addNewTab = useCallback((groupId?: string) => {
    const newId = Date.now().toString();
    const newTab: BrowserTab = {
      id: newId,
      url: "https://www.google.com",
      title: "Nova aba",
      sessionId: sessionId,
      liveUrl: liveUrl,
      groupId,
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

  const createTabGroup = (name: string, color: string) => {
    const newGroup: TabGroup = {
      id: Date.now().toString(),
      name,
      color,
      isCollapsed: false,
    };
    setTabGroups((prev) => [...prev, newGroup]);
    return newGroup.id;
  };

  const addTabToGroup = (tabId: string, groupId: string) => {
    setTabs((prev) =>
      prev.map((tab) =>
        tab.id === tabId ? { ...tab, groupId } : tab
      )
    );
  };

  const removeTabFromGroup = (tabId: string) => {
    setTabs((prev) =>
      prev.map((tab) =>
        tab.id === tabId ? { ...tab, groupId: undefined } : tab
      )
    );
  };

  const toggleGroupCollapse = (groupId: string) => {
    setTabGroups((prev) =>
      prev.map((g) =>
        g.id === groupId ? { ...g, isCollapsed: !g.isCollapsed } : g
      )
    );
  };

  const deleteGroup = (groupId: string) => {
    setTabs((prev) =>
      prev.map((tab) =>
        tab.groupId === groupId ? { ...tab, groupId: undefined } : tab
      )
    );
    setTabGroups((prev) => prev.filter((g) => g.id !== groupId));
  };

  const navigateToUrl = async (url: string) => {
    if (!activeTab?.sessionId) {
      toast({ title: "Erro", description: "Sessão não encontrada", variant: "destructive" });
      return;
    }

    try {
      const { data, error } = await supabase.functions.invoke("hyperbrowser-session", {
        body: { action: "navigate", sessionId: activeTab.sessionId, url },
      });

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
      toast({ title: "Erro na navegação", description: error.message, variant: "destructive" });
    }
  };

  const isCurrentUrlBookmarked = () => bookmarks.some((b) => b.url === (activeTab?.url || navUrl));

  const handleBookmark = () => {
    const currentUrl = activeTab?.url || navUrl;
    if (isCurrentUrlBookmarked()) {
      onRemoveBookmark(currentUrl);
    } else {
      onAddBookmark(currentUrl, activeTab?.title || currentUrl);
    }
  };

  const getGroupColor = (groupId?: string) => {
    if (!groupId) return null;
    const group = tabGroups.find((g) => g.id === groupId);
    return group ? TAB_GROUP_COLORS.find((c) => c.color === group.color)?.hex : null;
  };

  if (!isOpen) return null;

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
        {syncEnabled && (
          <Cloud className="h-4 w-4 text-green-500" />
        )}
        <Button
          size="icon"
          variant="ghost"
          className="h-6 w-6"
          onClick={(e) => { e.stopPropagation(); onClose(); }}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  const windowStyle = isMaximized
    ? { top: 0, left: 0, width: "100vw", height: "100vh" }
    : { top: position.y, left: position.x, width: size.width, height: size.height };

  const resizeHandleClass = "absolute bg-transparent hover:bg-primary/20 transition-colors";

  // Group tabs by groupId
  const ungroupedTabs = tabs.filter((t) => !t.groupId);
  const groupedTabs = tabGroups.map((group) => ({
    ...group,
    tabs: tabs.filter((t) => t.groupId === group.id),
  }));

  return (
    <div
      ref={containerRef}
      className="fixed z-[9999] bg-card border-2 border-border rounded-lg shadow-2xl flex flex-col overflow-hidden"
      style={windowStyle}
    >
      {/* Resize handles */}
      {!isMaximized && (
        <>
          <div className={`${resizeHandleClass} top-0 left-0 w-3 h-3 cursor-nw-resize rounded-tl-lg`} onMouseDown={handleResizeStart("nw")} />
          <div className={`${resizeHandleClass} top-0 right-0 w-3 h-3 cursor-ne-resize rounded-tr-lg`} onMouseDown={handleResizeStart("ne")} />
          <div className={`${resizeHandleClass} bottom-0 left-0 w-3 h-3 cursor-sw-resize rounded-bl-lg`} onMouseDown={handleResizeStart("sw")} />
          <div className={`${resizeHandleClass} bottom-0 right-0 w-3 h-3 cursor-se-resize rounded-br-lg`} onMouseDown={handleResizeStart("se")} />
          <div className={`${resizeHandleClass} top-0 left-3 right-3 h-1 cursor-n-resize`} onMouseDown={handleResizeStart("n")} />
          <div className={`${resizeHandleClass} bottom-0 left-3 right-3 h-1 cursor-s-resize`} onMouseDown={handleResizeStart("s")} />
          <div className={`${resizeHandleClass} left-0 top-3 bottom-3 w-1 cursor-w-resize`} onMouseDown={handleResizeStart("w")} />
          <div className={`${resizeHandleClass} right-0 top-3 bottom-3 w-1 cursor-e-resize`} onMouseDown={handleResizeStart("e")} />
        </>
      )}

      {/* Title bar */}
      <div
        className={`flex items-center justify-between px-2 py-1 bg-muted/80 border-b select-none ${!isMaximized ? "cursor-move" : ""}`}
        onMouseDown={handleMouseDown}
      >
        <div className="flex items-center gap-2">
          {!isMaximized && <GripHorizontal className="h-4 w-4 text-muted-foreground" />}
          <Monitor className="h-4 w-4 text-green-600" />
          <span className="text-xs font-medium">Navegador Virtual</span>
          {isSyncing ? (
            <RefreshCw className="h-3 w-3 animate-spin text-blue-500" />
          ) : syncEnabled ? (
            <Cloud className="h-3 w-3 text-green-500" />
          ) : (
            <CloudOff className="h-3 w-3 text-muted-foreground" />
          )}
          <span className="text-[10px] text-muted-foreground hidden sm:inline">
            Ctrl+T: nova | Ctrl+W: fechar
          </span>
        </div>
        <div className="flex items-center gap-1">
          <Button
            size="icon"
            variant="ghost"
            className="h-6 w-6"
            onClick={() => setSyncEnabled(!syncEnabled)}
            title={syncEnabled ? "Desativar sincronização" : "Ativar sincronização"}
          >
            {syncEnabled ? <Cloud className="h-3 w-3" /> : <CloudOff className="h-3 w-3" />}
          </Button>
          <Button size="icon" variant="ghost" className="h-6 w-6 hover:bg-yellow-500/20" onClick={() => setIsMinimized(true)}>
            <Minus className="h-3 w-3" />
          </Button>
          <Button size="icon" variant="ghost" className="h-6 w-6 hover:bg-blue-500/20" onClick={() => setIsMaximized(!isMaximized)}>
            {isMaximized ? <Square className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
          </Button>
          <Button size="icon" variant="ghost" className="h-6 w-6 hover:bg-red-500/20" onClick={onClose}>
            <X className="h-3 w-3" />
          </Button>
        </div>
      </div>

      {/* Tabs bar with groups */}
      <div className="flex items-center bg-muted/50 border-b px-1">
        <div className="flex-1 overflow-x-auto">
          <div className="flex items-center gap-1 py-1">
            {/* Grouped tabs */}
            {groupedTabs.map((group) => (
              <div key={group.id} className="flex items-center">
                <div
                  className="flex items-center gap-1 px-2 py-1 rounded-t-md text-xs cursor-pointer"
                  style={{ backgroundColor: TAB_GROUP_COLORS.find(c => c.color === group.color)?.hex + '30' }}
                  onClick={() => toggleGroupCollapse(group.id)}
                >
                  <div className={`w-2 h-2 rounded-full ${group.color}`} />
                  <span className="font-medium">{group.name}</span>
                  <span className="text-muted-foreground">({group.tabs.length})</span>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-4 w-4 p-0"
                    onClick={(e) => { e.stopPropagation(); deleteGroup(group.id); }}
                  >
                    <X className="h-2 w-2" />
                  </Button>
                </div>
                {!group.isCollapsed && group.tabs.map((tab) => (
                  <div
                    key={tab.id}
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-t-md text-xs max-w-[180px] cursor-pointer transition-colors border-b-2 ${
                      tab.id === activeTabId ? "bg-background" : "bg-muted/30 hover:bg-muted"
                    }`}
                    style={{ borderBottomColor: getGroupColor(tab.groupId) || 'transparent' }}
                    onClick={() => setActiveTabId(tab.id)}
                  >
                    <img src={`https://www.google.com/s2/favicons?domain=${tab.url ? new URL(tab.url).hostname : "google.com"}&sz=16`} alt="" className="w-3 h-3" onError={(e) => (e.currentTarget.style.display = "none")} />
                    <span className="truncate flex-1">{tab.title || "Nova aba"}</span>
                    <Button size="icon" variant="ghost" className="h-4 w-4 p-0 opacity-60 hover:opacity-100" onClick={(e) => { e.stopPropagation(); closeTab(tab.id); }}>
                      <X className="h-2.5 w-2.5" />
                    </Button>
                  </div>
                ))}
              </div>
            ))}
            
            {/* Ungrouped tabs */}
            {ungroupedTabs.map((tab) => (
              <DropdownMenu key={tab.id}>
                <div
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-t-md text-xs max-w-[180px] cursor-pointer transition-colors ${
                    tab.id === activeTabId ? "bg-background border border-b-0" : "bg-muted/50 hover:bg-muted"
                  }`}
                  onClick={() => setActiveTabId(tab.id)}
                  onContextMenu={(e) => e.preventDefault()}
                >
                  <img src={`https://www.google.com/s2/favicons?domain=${tab.url ? new URL(tab.url).hostname : "google.com"}&sz=16`} alt="" className="w-3 h-3" onError={(e) => (e.currentTarget.style.display = "none")} />
                  <span className="truncate flex-1">{tab.title || "Nova aba"}</span>
                  <DropdownMenuTrigger asChild>
                    <Button size="icon" variant="ghost" className="h-4 w-4 p-0 opacity-60 hover:opacity-100" onClick={(e) => e.stopPropagation()}>
                      <Palette className="h-2.5 w-2.5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <Button size="icon" variant="ghost" className="h-4 w-4 p-0 opacity-60 hover:opacity-100" onClick={(e) => { e.stopPropagation(); closeTab(tab.id); }}>
                    <X className="h-2.5 w-2.5" />
                  </Button>
                </div>
                <DropdownMenuContent className="z-[10000] bg-popover">
                  <DropdownMenuItem onClick={() => {
                    const groupId = createTabGroup("Novo grupo", "bg-blue-500");
                    addTabToGroup(tab.id, groupId);
                  }}>
                    <FolderPlus className="h-4 w-4 mr-2" />
                    Criar grupo com esta aba
                  </DropdownMenuItem>
                  {tabGroups.length > 0 && (
                    <>
                      <DropdownMenuSeparator />
                      {tabGroups.map((group) => (
                        <DropdownMenuItem key={group.id} onClick={() => addTabToGroup(tab.id, group.id)}>
                          <div className={`w-3 h-3 rounded-full ${group.color} mr-2`} />
                          Adicionar a "{group.name}"
                        </DropdownMenuItem>
                      ))}
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            ))}
          </div>
        </div>
        
        {/* New tab and group buttons */}
        <div className="flex items-center gap-1 ml-1">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon" variant="ghost" className="h-7 w-7" title="Criar grupo">
                <FolderPlus className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="z-[10000] bg-popover">
              <div className="p-2 text-xs font-medium">Escolha uma cor:</div>
              <div className="grid grid-cols-4 gap-1 p-2">
                {TAB_GROUP_COLORS.map((color) => (
                  <Button
                    key={color.color}
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6"
                    onClick={() => createTabGroup("Grupo", color.color)}
                  >
                    <div className={`w-4 h-4 rounded-full ${color.color}`} />
                  </Button>
                ))}
              </div>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => addNewTab()} title="Nova aba (Ctrl+T)">
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Navigation bar */}
      <div className="flex items-center gap-2 px-2 py-1.5 border-b bg-background">
        <div className="flex items-center gap-1">
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setBrowserKey((prev) => prev + 1)}><ArrowLeft className="h-4 w-4" /></Button>
          <Button size="icon" variant="ghost" className="h-7 w-7" disabled><ArrowRight className="h-4 w-4" /></Button>
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setBrowserKey((prev) => prev + 1)}><RefreshCw className="h-4 w-4" /></Button>
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => navigateToUrl("https://www.google.com")}><Home className="h-4 w-4" /></Button>
        </div>

        <div className="flex-1 flex items-center gap-2">
          <div className="flex-1 relative">
            <Lock className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-green-600" />
            <Input
              value={navUrl}
              onChange={(e) => setNavUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && navUrl.trim()) {
                  let url = navUrl.trim();
                  if (!url.startsWith("http://") && !url.startsWith("https://")) url = "https://" + url;
                  navigateToUrl(url);
                }
              }}
              placeholder="Digite uma URL"
              className="pl-7 h-7 text-xs font-mono bg-muted/50"
            />
          </div>
          <Button size="sm" variant="secondary" className="h-7 gap-1 text-xs" onClick={() => {
            let url = navUrl.trim();
            if (!url.startsWith("http://") && !url.startsWith("https://")) url = "https://" + url;
            navigateToUrl(url);
          }}>
            <Globe className="h-3 w-3" />Ir
          </Button>

          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={handleBookmark}>
            {isCurrentUrlBookmarked() ? <Star className="h-4 w-4 fill-yellow-500 text-yellow-500" /> : <Star className="h-4 w-4" />}
          </Button>

          <div className="relative">
            <Button size="icon" variant={showBookmarksPanel ? "secondary" : "ghost"} className="h-7 w-7" onClick={() => { setShowBookmarksPanel(!showBookmarksPanel); setShowHistoryPanel(false); }}>
              <Bookmark className="h-4 w-4" />
            </Button>
            {showBookmarksPanel && (
              <div className="absolute right-0 top-9 z-[10000] w-72 bg-popover border rounded-lg shadow-lg">
                <div className="p-2 border-b flex items-center justify-between">
                  <span className="text-xs font-medium">Favoritos ({bookmarks.length})</span>
                  <Button size="icon" variant="ghost" className="h-5 w-5" onClick={() => setShowBookmarksPanel(false)}><X className="h-3 w-3" /></Button>
                </div>
                <ScrollArea className="max-h-48">
                  {bookmarks.length === 0 ? (
                    <p className="p-2 text-xs text-muted-foreground text-center">Nenhum favorito</p>
                  ) : (
                    <div className="p-1">
                      {bookmarks.map((b, i) => (
                        <div key={i} className="flex items-center gap-2 p-1.5 hover:bg-muted rounded cursor-pointer text-xs group" onClick={() => navigateToUrl(b.url)}>
                          <img src={`https://www.google.com/s2/favicons?domain=${new URL(b.url).hostname}&sz=16`} alt="" className="w-3 h-3" />
                          <span className="truncate flex-1">{b.title}</span>
                          <Button size="icon" variant="ghost" className="h-4 w-4 p-0 opacity-0 group-hover:opacity-100" onClick={(e) => { e.stopPropagation(); onRemoveBookmark(b.url); }}>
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

          <div className="relative">
            <Button size="icon" variant={showHistoryPanel ? "secondary" : "ghost"} className="h-7 w-7" onClick={() => { setShowHistoryPanel(!showHistoryPanel); setShowBookmarksPanel(false); }}>
              <Clock className="h-4 w-4" />
            </Button>
            {showHistoryPanel && (
              <div className="absolute right-0 top-9 z-[10000] w-72 bg-popover border rounded-lg shadow-lg">
                <div className="p-2 border-b flex items-center justify-between">
                  <span className="text-xs font-medium">Histórico ({history.length})</span>
                  <div className="flex gap-1">
                    {history.length > 0 && <Button size="sm" variant="ghost" className="h-5 text-[10px] px-1" onClick={onClearHistory}>Limpar</Button>}
                    <Button size="icon" variant="ghost" className="h-5 w-5" onClick={() => setShowHistoryPanel(false)}><X className="h-3 w-3" /></Button>
                  </div>
                </div>
                <ScrollArea className="max-h-48">
                  {history.length === 0 ? (
                    <p className="p-2 text-xs text-muted-foreground text-center">Nenhum histórico</p>
                  ) : (
                    <div className="p-1">
                      {history.map((h, i) => (
                        <div key={i} className="flex items-center gap-2 p-1.5 hover:bg-muted rounded cursor-pointer text-xs" onClick={() => navigateToUrl(h.url)}>
                          <img src={`https://www.google.com/s2/favicons?domain=${new URL(h.url).hostname}&sz=16`} alt="" className="w-3 h-3" />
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
            size="sm" 
            variant={useDirectMode ? "default" : "outline"} 
            className="h-7 gap-1 text-xs"
            onClick={() => setUseDirectMode(!useDirectMode)}
            title={useDirectMode ? "Modo direto (sem proxy)" : "Clique para modo direto"}
          >
            {useDirectMode ? "🔓 Direto" : "🔒 Proxy"}
          </Button>

          {/* Retry settings popover */}
          <Popover open={showRetrySettings} onOpenChange={setShowRetrySettings}>
            <PopoverTrigger asChild>
              <Button size="icon" variant="ghost" className="h-7 w-7" title="Configurações de conexão">
                <Settings className="h-4 w-4" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-72 z-[10000]" align="end">
              <div className="space-y-4">
                <h4 className="font-medium text-sm">Configurações de Conexão</h4>
                
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs">Máximo de tentativas</Label>
                    <span className="text-xs font-mono bg-muted px-2 py-0.5 rounded">{maxRetries}</span>
                  </div>
                  <Slider
                    value={[maxRetries]}
                    onValueChange={(value) => setMaxRetries(value[0])}
                    min={1}
                    max={10}
                    step={1}
                    className="w-full"
                  />
                </div>
                
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs">Intervalo entre tentativas</Label>
                    <span className="text-xs font-mono bg-muted px-2 py-0.5 rounded">{retryInterval}s</span>
                  </div>
                  <Slider
                    value={[retryInterval]}
                    onValueChange={(value) => setRetryInterval(value[0])}
                    min={2}
                    max={30}
                    step={1}
                    className="w-full"
                  />
                </div>
                
                <div className="pt-2 border-t space-y-2">
                  <Button 
                    size="sm" 
                    variant="outline" 
                    className="w-full text-xs"
                    onClick={() => {
                      setMaxRetries(3);
                      setRetryInterval(5);
                      toast({ title: "Configurações resetadas", description: "Valores padrão restaurados" });
                    }}
                  >
                    <RotateCcw className="h-3 w-3 mr-2" />
                    Restaurar padrões
                  </Button>
                  
                  <Button 
                    size="sm" 
                    variant="outline" 
                    className="w-full text-xs"
                    onClick={() => {
                      localStorage.removeItem('browser-speed-tested');
                      setIsFirstOpen(true);
                      setAutoTestCompleted(false);
                      setSpeedTestResult(null);
                      toast({ 
                        title: "Teste automático resetado", 
                        description: "O teste de velocidade será executado na próxima abertura" 
                      });
                    }}
                  >
                    <Globe className="h-3 w-3 mr-2" />
                    Resetar teste automático
                  </Button>
                </div>
              </div>
            </PopoverContent>
          </Popover>

          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => window.open(activeTab?.liveUrl || activeTab?.url, "_blank")}>
            <ExternalLink className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Browser content */}
      <div className="flex-1 bg-white relative" onClick={() => { setShowBookmarksPanel(false); setShowHistoryPanel(false); }}>
        {/* Loading overlay with retry progress */}
        {isLoading && !useDirectMode && !activeTab?.liveUrl && (
          <div className="absolute inset-0 bg-background/80 backdrop-blur-sm flex flex-col items-center justify-center z-10">
            {!speedTestResult && !speedTestRunning && (
              <>
                <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
                <p className="text-lg font-medium">Carregando navegador...</p>
                <p className="text-sm text-muted-foreground mt-2">
                  {retryMessage || "Conectando ao Hyperbrowser"}
                </p>
              </>
            )}
            
            {speedTestRunning && (
              <>
                <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
                <p className="text-lg font-medium">Testando velocidade...</p>
                <p className="text-sm text-muted-foreground mt-2">
                  Verificando conexão com Hyperbrowser
                </p>
              </>
            )}
            
            {/* Speed test results */}
            {speedTestResult && (
              <div className="bg-card border rounded-lg p-4 w-80 mb-4">
                <h4 className="font-medium text-sm mb-3 flex items-center gap-2">
                  <Globe className="h-4 w-4" />
                  Resultado do Teste
                </h4>
                <div className="space-y-2">
                  {speedTestResult.tests.map((test, i) => (
                    <div key={i} className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">{test.name}</span>
                      <div className="flex items-center gap-2">
                        {test.latency > 0 && (
                          <span className="font-mono">{test.latency}ms</span>
                        )}
                        <div className={`w-2 h-2 rounded-full ${
                          test.status === 'online' || test.status === 'available' || test.status === 'ready'
                            ? 'bg-green-500'
                            : test.status === 'busy'
                            ? 'bg-yellow-500'
                            : test.status === 'slow' || test.status === 'warning'
                            ? 'bg-orange-500'
                            : 'bg-red-500'
                        }`} />
                      </div>
                    </div>
                  ))}
                  <div className="border-t pt-2 mt-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">Latência média</span>
                      <span className={`font-mono font-medium ${
                        speedTestResult.summary.avgLatency < 500 ? 'text-green-600' :
                        speedTestResult.summary.avgLatency < 1000 ? 'text-yellow-600' :
                        'text-red-600'
                      }`}>{speedTestResult.summary.avgLatency}ms</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {speedTestResult.summary.recommendation}
                    </p>
                  </div>
                </div>
              </div>
            )}
            
            {/* Retry progress indicator */}
            {!speedTestRunning && !speedTestResult && (
              <>
                <div className="flex items-center gap-2 mt-4">
                  {Array.from({ length: maxRetries }).map((_, i) => (
                    <div
                      key={i}
                      className={`w-3 h-3 rounded-full transition-colors ${
                        i < retryCount
                          ? "bg-destructive"
                          : i === retryCount
                          ? "bg-primary animate-pulse"
                          : "bg-muted"
                      }`}
                    />
                  ))}
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  {retryCount < maxRetries 
                    ? `Tentativa ${retryCount + 1} de ${maxRetries}`
                    : "Alternando para modo direto..."}
                </p>
              </>
            )}

            {/* Action buttons */}
            <div className="flex items-center gap-2 mt-4">
              <Button 
                variant="secondary" 
                size="sm"
                disabled={speedTestRunning}
                onClick={() => runSpeedTest(false)}
              >
                <Globe className="h-4 w-4 mr-2" />
                {speedTestRunning ? 'Testando...' : 'Testar velocidade'}
              </Button>
              <Button 
                variant="secondary" 
                size="sm" 
                disabled={speedTestRunning}
                onClick={() => {
                  if (loadTimeoutRef.current) clearTimeout(loadTimeoutRef.current);
                  setRetryCount(0);
                  setSpeedTestResult(null);
                  setRetryMessage("Reiniciando conexão...");
                  toast({ title: "Reconectando", description: "Iniciando nova tentativa de conexão" });
                }}
              >
                <RotateCcw className="h-4 w-4 mr-2" />
                Forçar retry
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                disabled={speedTestRunning}
                onClick={() => {
                  setUseDirectMode(true);
                  setIsLoading(false);
                  setRetryCount(0);
                  setSpeedTestResult(null);
                }}
              >
                <AlertTriangle className="h-4 w-4 mr-2" />
                Modo direto
              </Button>
            </div>
          </div>
        )}

        {useDirectMode ? (
          <iframe
            key={`direct-${activeTabId}-${browserKey}`}
            src={activeTab?.url || "https://www.google.com"}
            className="w-full h-full border-0"
            title="Navegador Virtual (Direto)"
            sandbox="allow-same-origin allow-scripts allow-popups allow-forms allow-modals allow-top-navigation"
            allow="clipboard-read; clipboard-write"
            onLoad={() => setIsLoading(false)}
          />
        ) : activeTab?.liveUrl ? (
          <iframe
            key={`${activeTabId}-${browserKey}`}
            src={activeTab.liveUrl}
            className="w-full h-full border-0"
            title="Navegador Virtual"
            sandbox="allow-same-origin allow-scripts allow-popups allow-forms allow-modals allow-top-navigation"
            allow="clipboard-read; clipboard-write"
            onLoad={() => setIsLoading(false)}
            onError={() => {
              setLoadError(true);
              setUseDirectMode(true);
              toast({
                title: "Erro no Hyperbrowser",
                description: "Alternando para modo direto",
                variant: "destructive",
              });
            }}
          />
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
            <Loader2 className="h-8 w-8 animate-spin mb-4" />
            <p>Aguardando sessão do Hyperbrowser...</p>
          </div>
        )}
      </div>
    </div>
  );
}
