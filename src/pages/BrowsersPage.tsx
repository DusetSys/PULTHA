import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import { 
  Globe, 
  Plus, 
  Trash2, 
  Play, 
  Settings,
  Monitor,
  Shield,
  Zap,
  RefreshCw,
  MapPin,
  Languages,
  Copy,
  Terminal,
  ExternalLink,
  X,
  Square,
  Save,
  Star,
  StarOff,
  Bookmark,
  FolderOpen,
  Search,
  FileText,
  Link2,
  Download,
  Loader2,
  Mail,
  Phone,
  Image,
  UserPlus,
  BarChart3,
  ArrowLeft,
  ArrowRight,
  Home,
  Lock,
  Clock,
  History,
  StopCircle,
  CircleDot
} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ScrapingAnalyticsDashboard from "@/components/ScrapingAnalyticsDashboard";

// Browser definitions with icons and colors
const BROWSERS = [
  { id: "chrome", name: "Google Chrome", icon: "🌐", color: "#4285F4", description: "Navegador mais popular do mundo" },
  { id: "firefox", name: "Mozilla Firefox", icon: "🦊", color: "#FF7139", description: "Navegador open-source focado em privacidade" },
  { id: "edge", name: "Microsoft Edge", icon: "🌊", color: "#0078D7", description: "Navegador da Microsoft baseado em Chromium" },
  { id: "safari", name: "Apple Safari", icon: "🧭", color: "#006CFF", description: "Navegador nativo da Apple" },
  { id: "opera", name: "Opera", icon: "🔴", color: "#FF1B2D", description: "Navegador com VPN integrada" },
  { id: "brave", name: "Brave", icon: "🦁", color: "#FB542B", description: "Navegador focado em privacidade e bloqueio de ads" },
  { id: "vivaldi", name: "Vivaldi", icon: "🎵", color: "#EF3939", description: "Navegador altamente personalizável" },
  { id: "duckduckgo", name: "DuckDuckGo", icon: "🦆", color: "#DE5833", description: "Navegador focado em privacidade total" },
  { id: "tor", name: "Tor Browser", icon: "🧅", color: "#7D4698", description: "Navegador para anonimato máximo" },
  { id: "chromium", name: "Chromium", icon: "💠", color: "#4587F3", description: "Base open-source do Chrome" },
  { id: "samsung", name: "Samsung Internet", icon: "📱", color: "#1428A0", description: "Navegador Samsung para mobile" },
  { id: "uc", name: "UC Browser", icon: "🐿️", color: "#FF6600", description: "Navegador popular na Ásia" },
];

// Countries with proxy support
const COUNTRIES = [
  { code: "BR", name: "Brasil", flag: "🇧🇷", language: "pt-BR" },
  { code: "US", name: "Estados Unidos", flag: "🇺🇸", language: "en-US" },
  { code: "GB", name: "Reino Unido", flag: "🇬🇧", language: "en-GB" },
  { code: "DE", name: "Alemanha", flag: "🇩🇪", language: "de-DE" },
  { code: "FR", name: "França", flag: "🇫🇷", language: "fr-FR" },
  { code: "ES", name: "Espanha", flag: "🇪🇸", language: "es-ES" },
  { code: "IT", name: "Itália", flag: "🇮🇹", language: "it-IT" },
  { code: "PT", name: "Portugal", flag: "🇵🇹", language: "pt-PT" },
  { code: "JP", name: "Japão", flag: "🇯🇵", language: "ja-JP" },
  { code: "KR", name: "Coreia do Sul", flag: "🇰🇷", language: "ko-KR" },
  { code: "CN", name: "China", flag: "🇨🇳", language: "zh-CN" },
  { code: "RU", name: "Rússia", flag: "🇷🇺", language: "ru-RU" },
  { code: "IN", name: "Índia", flag: "🇮🇳", language: "hi-IN" },
  { code: "AU", name: "Austrália", flag: "🇦🇺", language: "en-AU" },
  { code: "CA", name: "Canadá", flag: "🇨🇦", language: "en-CA" },
  { code: "MX", name: "México", flag: "🇲🇽", language: "es-MX" },
  { code: "AR", name: "Argentina", flag: "🇦🇷", language: "es-AR" },
  { code: "NL", name: "Holanda", flag: "🇳🇱", language: "nl-NL" },
  { code: "SE", name: "Suécia", flag: "🇸🇪", language: "sv-SE" },
  { code: "NO", name: "Noruega", flag: "🇳🇴", language: "nb-NO" },
  { code: "PL", name: "Polônia", flag: "🇵🇱", language: "pl-PL" },
  { code: "TR", name: "Turquia", flag: "🇹🇷", language: "tr-TR" },
  { code: "AE", name: "Emirados Árabes", flag: "🇦🇪", language: "ar-AE" },
  { code: "SG", name: "Singapura", flag: "🇸🇬", language: "en-SG" },
  { code: "HK", name: "Hong Kong", flag: "🇭🇰", language: "zh-HK" },
];

interface BrowserSession {
  id: string;
  browser_type: string;
  browser_name: string;
  proxy_country: string | null;
  proxy_language: string | null;
  proxy_id: string | null;
  session_data: any;
  user_agent: string | null;
  fingerprint: string | null;
  is_active: boolean;
  is_installed: boolean;
  installed_at: string | null;
  last_billed_at: string | null;
  next_billing_at: string | null;
  total_cost: number;
  last_used_at: string | null;
  created_at: string;
  proxy_pool?: any;
}

interface LaunchResult {
  session: any;
  proxy: {
    host: string;
    port: number;
    username?: string;
    password?: string;
    type: string;
    proxyString: string;
  } | null;
  config: any;
  launchCommand: string;
  hyperbrowser?: {
    sessionId: string;
    liveUrl: string;
    wsEndpoint: string;
  };
}

interface BrowserProfile {
  id: string;
  name: string;
  browser_type: string;
  country_code: string;
  language: string;
  is_favorite: boolean;
  created_at: string;
}

export default function BrowsersPage() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<BrowserSession[]>([]);
  const [profiles, setProfiles] = useState<BrowserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [launching, setLaunching] = useState<string | null>(null);
  const [installing, setInstalling] = useState<string | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showLaunchDialog, setShowLaunchDialog] = useState(false);
  const [showSaveProfileDialog, setShowSaveProfileDialog] = useState(false);
  const [launchResult, setLaunchResult] = useState<LaunchResult | null>(null);
  const [selectedBrowser, setSelectedBrowser] = useState<string>("");
  const [selectedCountry, setSelectedCountry] = useState<string>("");
  const [profileName, setProfileName] = useState<string>("");
  const [sessionToSave, setSessionToSave] = useState<BrowserSession | null>(null);
  const [availableProxies, setAvailableProxies] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState("sessions");
  const [pricePerDay, setPricePerDay] = useState<number>(0.50);
  const [scrapeUrl, setScrapeUrl] = useState<string>("");
  const [scraping, setScraping] = useState(false);
  const [scrapeResult, setScrapeResult] = useState<any>(null);
  const [extractedContacts, setExtractedContacts] = useState<{ emails: string[]; phones: string[]; invalidEmails: string[]; invalidPhones: string[] }>({ emails: [], phones: [], invalidEmails: [], invalidPhones: [] });
  const [savingContacts, setSavingContacts] = useState(false);
  const [showEmbeddedBrowser, setShowEmbeddedBrowser] = useState(false);
  const [embeddedBrowserUrl, setEmbeddedBrowserUrl] = useState<string>("");
  const [browserNavUrl, setBrowserNavUrl] = useState<string>("");
  const [browserKey, setBrowserKey] = useState(0);
  const [browserBookmarks, setBrowserBookmarks] = useState<{url: string; title: string; favicon?: string}[]>([]);
  const [browserHistory, setBrowserHistory] = useState<{url: string; visitedAt: string}[]>([]);
  const [showBookmarksPanel, setShowBookmarksPanel] = useState(false);
  const [showHistoryPanel, setShowHistoryPanel] = useState(false);
  const [retryCountdown, setRetryCountdown] = useState<number | null>(null);
  const [stoppingSession, setStoppingSession] = useState<string | null>(null);
  const [refreshingStatus, setRefreshingStatus] = useState<string | null>(null);
  const [hyperSessionStatuses, setHyperSessionStatuses] = useState<Record<string, 'active' | 'stopped' | 'unknown'>>({});

  useEffect(() => {
    if (user) {
      fetchSessions();
      fetchProxies();
      loadProfiles();
      fetchPricing();
      loadBrowserBookmarks();
      loadBrowserHistory();
    }
  }, [user]);

  const fetchSessions = async () => {
    try {
      const { data, error } = await supabase
        .from("browser_sessions")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setSessions(data || []);
    } catch (error) {
      console.error("Error fetching sessions:", error);
    } finally {
      setLoading(false);
    }
  };

  const loadProfiles = () => {
    const saved = localStorage.getItem(`browser_profiles_${user?.id}`);
    if (saved) {
      setProfiles(JSON.parse(saved));
    }
  };

  const saveProfilesToStorage = (newProfiles: BrowserProfile[]) => {
    localStorage.setItem(`browser_profiles_${user?.id}`, JSON.stringify(newProfiles));
    setProfiles(newProfiles);
  };

  // Browser bookmarks functions
  const loadBrowserBookmarks = () => {
    const saved = localStorage.getItem(`browser_bookmarks_${user?.id}`);
    if (saved) {
      setBrowserBookmarks(JSON.parse(saved));
    }
  };

  const saveBrowserBookmarks = (bookmarks: {url: string; title: string; favicon?: string}[]) => {
    localStorage.setItem(`browser_bookmarks_${user?.id}`, JSON.stringify(bookmarks));
    setBrowserBookmarks(bookmarks);
  };

  const addBookmark = () => {
    const currentUrl = browserNavUrl || embeddedBrowserUrl;
    if (!currentUrl) return;
    
    if (browserBookmarks.some(b => b.url === currentUrl)) {
      toast({ title: "Já nos favoritos", description: "Esta URL já está salva", variant: "destructive" });
      return;
    }
    
    const newBookmark = {
      url: currentUrl,
      title: new URL(currentUrl).hostname,
      favicon: `https://www.google.com/s2/favicons?domain=${new URL(currentUrl).hostname}&sz=32`
    };
    
    saveBrowserBookmarks([newBookmark, ...browserBookmarks]);
    toast({ title: "Favorito adicionado", description: currentUrl });
  };

  const removeBookmark = (url: string) => {
    saveBrowserBookmarks(browserBookmarks.filter(b => b.url !== url));
    toast({ title: "Favorito removido" });
  };

  const isCurrentUrlBookmarked = () => {
    const currentUrl = browserNavUrl || embeddedBrowserUrl;
    return browserBookmarks.some(b => b.url === currentUrl);
  };

  // Browser history functions
  const loadBrowserHistory = () => {
    const saved = localStorage.getItem(`browser_history_${user?.id}`);
    if (saved) {
      setBrowserHistory(JSON.parse(saved));
    }
  };

  const saveBrowserHistory = (history: {url: string; visitedAt: string}[]) => {
    localStorage.setItem(`browser_history_${user?.id}`, JSON.stringify(history));
    setBrowserHistory(history);
  };

  const addToHistory = (url: string) => {
    const newEntry = { url, visitedAt: new Date().toISOString() };
    const filtered = browserHistory.filter(h => h.url !== url);
    const updated = [newEntry, ...filtered].slice(0, 100); // Keep last 100
    saveBrowserHistory(updated);
  };

  const clearHistory = () => {
    saveBrowserHistory([]);
    toast({ title: "Histórico limpo" });
  };

  const navigateToUrl = async (url: string) => {
    const sessionId = launchResult?.hyperbrowser?.sessionId;
    if (!sessionId) {
      toast({ title: "Erro", description: "Sessão Hyperbrowser não encontrada", variant: "destructive" });
      return;
    }

    setBrowserNavUrl(url);
    try {
      const { data, error } = await supabase.functions.invoke("hyperbrowser-session", {
        body: {
          action: "navigate",
          sessionId: sessionId,
          url: url,
        },
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error || "Falha na navegação");

      addToHistory(url);
      toast({ title: "Navegando...", description: url });
    } catch (error: any) {
      console.error("Navigation error:", error);
      toast({ title: "Erro na navegação", description: error.message, variant: "destructive" });
    }
    addToHistory(url);
    setShowBookmarksPanel(false);
    setShowHistoryPanel(false);
  };

  const fetchPricing = async () => {
    try {
      const { data, error } = await supabase.functions.invoke("browser-session", {
        body: { action: "get_pricing" },
      });
      if (data?.success) {
        setPricePerDay(data.pricePerDay);
      }
    } catch (error) {
      console.error("Error fetching pricing:", error);
    }
  };

  const installBrowser = async (sessionId: string) => {
    setInstalling(sessionId);
    try {
      const { data, error } = await supabase.functions.invoke("browser-session", {
        body: { action: "install", sessionId },
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error);

      // Update local state
      setSessions(prev => prev.map(s => 
        s.id === sessionId ? { 
          ...s, 
          is_installed: true, 
          installed_at: new Date().toISOString(),
          next_billing_at: data.nextBillingAt,
        } : s
      ));

      toast({ 
        title: "Navegador instalado!", 
        description: `Cobrado R$ ${data.charged.toFixed(2)}. Próxima cobrança em 24h.` 
      });
    } catch (error: any) {
      toast({ 
        title: "Erro ao instalar", 
        description: error.message || "Falha ao instalar navegador", 
        variant: "destructive" 
      });
    } finally {
      setInstalling(null);
    }
  };

  const uninstallBrowser = async (sessionId: string) => {
    if (!confirm("Tem certeza que deseja desinstalar este navegador? Esta ação é irreversível.")) {
      return;
    }
    
    setInstalling(sessionId);
    try {
      const { data, error } = await supabase.functions.invoke("browser-session", {
        body: { action: "uninstall", sessionId },
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error);

      // Remove from local state
      setSessions(prev => prev.filter(s => s.id !== sessionId));

      toast({ title: "Navegador desinstalado" });
    } catch (error: any) {
      toast({ 
        title: "Erro ao desinstalar", 
        description: error.message || "Falha ao desinstalar navegador", 
        variant: "destructive" 
      });
    } finally {
      setInstalling(null);
    }
  };

  const fetchProxies = async () => {
    try {
      const { data, error } = await supabase
        .from("proxy_pool")
        .select("*")
        .eq("is_active", true)
        .eq("is_healthy", true);

      if (error) throw error;
      setAvailableProxies(data || []);
    } catch (error) {
      console.error("Error fetching proxies:", error);
    }
  };

  const generateFingerprint = () => {
    const components = [
      Math.random().toString(36).substring(2, 15),
      Date.now().toString(36),
      navigator.hardwareConcurrency || 4,
      screen.colorDepth || 24,
      new Date().getTimezoneOffset(),
    ];
    return btoa(components.join("-")).substring(0, 32);
  };

  const generateUserAgent = (browserType: string, language: string) => {
    const chromeVersions = ["120.0.0.0", "121.0.0.0", "122.0.0.0", "123.0.0.0"];
    const firefoxVersions = ["121.0", "122.0", "123.0", "124.0"];
    const edgeVersions = ["120.0.0.0", "121.0.0.0", "122.0.0.0"];
    const safariVersions = ["17.2", "17.3", "17.4"];
    
    const randomVersion = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)];
    
    const userAgents: Record<string, string> = {
      chrome: `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${randomVersion(chromeVersions)} Safari/537.36`,
      firefox: `Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:${randomVersion(firefoxVersions)}) Gecko/20100101 Firefox/${randomVersion(firefoxVersions)}`,
      edge: `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${randomVersion(edgeVersions)} Safari/537.36 Edg/${randomVersion(edgeVersions)}`,
      safari: `Mozilla/5.0 (Macintosh; Intel Mac OS X 14_2_1) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${randomVersion(safariVersions)} Safari/605.1.15`,
      opera: `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${randomVersion(chromeVersions)} Safari/537.36 OPR/106.0.0.0`,
      brave: `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${randomVersion(chromeVersions)} Safari/537.36`,
      vivaldi: `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${randomVersion(chromeVersions)} Safari/537.36 Vivaldi/6.5.3206.42`,
      duckduckgo: `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${randomVersion(chromeVersions)} Safari/537.36`,
      tor: `Mozilla/5.0 (Windows NT 10.0; rv:109.0) Gecko/20100101 Firefox/115.0`,
      chromium: `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${randomVersion(chromeVersions)} Safari/537.36`,
      samsung: `Mozilla/5.0 (Linux; Android 13; SM-S908B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/23.0 Chrome/${randomVersion(chromeVersions)} Mobile Safari/537.36`,
      uc: `Mozilla/5.0 (Linux; U; Android 13; en-US) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/${randomVersion(chromeVersions)} UCBrowser/13.4.0.1306 Mobile Safari/537.36`,
    };
    
    return userAgents[browserType] || userAgents.chrome;
  };

  const createBrowserSession = async () => {
    if (!selectedBrowser || !selectedCountry) {
      toast({ title: "Erro", description: "Selecione um navegador e um país", variant: "destructive" });
      return;
    }

    setCreating(true);
    try {
      const browser = BROWSERS.find(b => b.id === selectedBrowser);
      const country = COUNTRIES.find(c => c.code === selectedCountry);
      
      if (!browser || !country) return;

      // Call edge function to create session with proxy
      const { data, error } = await supabase.functions.invoke("browser-session", {
        body: {
          action: "create",
          browserType: selectedBrowser,
          countryCode: selectedCountry,
          language: country.language,
        },
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error || "Failed to create session");

      setSessions(prev => [data.session, ...prev]);
      setShowCreateDialog(false);
      setSelectedBrowser("");
      setSelectedCountry("");
      
      const proxyInfo = data.proxy 
        ? `com proxy ${data.proxy.host}:${data.proxy.port}` 
        : "sem proxy configurado";
      
      toast({ 
        title: "Navegador criado!", 
        description: `${browser.name} configurado para ${country.name} ${proxyInfo}` 
      });
    } catch (error) {
      console.error("Error creating session:", error);
      toast({ title: "Erro", description: "Falha ao criar sessão", variant: "destructive" });
    } finally {
      setCreating(false);
    }
  };

  // Profile Management Functions
  const saveAsProfile = (session: BrowserSession) => {
    setSessionToSave(session);
    setProfileName(`${getBrowserInfo(session.browser_type)?.name} - ${getCountryInfo(session.proxy_country)?.name}`);
    setShowSaveProfileDialog(true);
  };

  const confirmSaveProfile = () => {
    if (!sessionToSave || !profileName.trim()) return;
    
    const newProfile: BrowserProfile = {
      id: crypto.randomUUID(),
      name: profileName.trim(),
      browser_type: sessionToSave.browser_type,
      country_code: sessionToSave.proxy_country || "US",
      language: sessionToSave.proxy_language || "en-US",
      is_favorite: false,
      created_at: new Date().toISOString(),
    };
    
    saveProfilesToStorage([newProfile, ...profiles]);
    setShowSaveProfileDialog(false);
    setSessionToSave(null);
    setProfileName("");
    toast({ title: "Perfil salvo!", description: `"${newProfile.name}" foi salvo com sucesso` });
  };

  const createFromProfile = async (profile: BrowserProfile) => {
    setCreating(true);
    try {
      const country = COUNTRIES.find(c => c.code === profile.country_code);
      
      const { data, error } = await supabase.functions.invoke("browser-session", {
        body: {
          action: "create",
          browserType: profile.browser_type,
          countryCode: profile.country_code,
          language: profile.language,
        },
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error || "Failed to create session");

      setSessions(prev => [data.session, ...prev]);
      setActiveTab("sessions");
      
      toast({ 
        title: "Sessão criada do perfil!", 
        description: `"${profile.name}" foi carregado com sucesso` 
      });
    } catch (error) {
      console.error("Error creating from profile:", error);
      toast({ title: "Erro", description: "Falha ao criar sessão do perfil", variant: "destructive" });
    } finally {
      setCreating(false);
    }
  };

  const toggleFavorite = (profileId: string) => {
    const updated = profiles.map(p => 
      p.id === profileId ? { ...p, is_favorite: !p.is_favorite } : p
    );
    saveProfilesToStorage(updated);
  };

  const deleteProfile = (profileId: string) => {
    const updated = profiles.filter(p => p.id !== profileId);
    saveProfilesToStorage(updated);
    toast({ title: "Perfil removido" });
  };

  const quickCreateFromBrowser = async (browserId: string, countryCode: string) => {
    setSelectedBrowser(browserId);
    setSelectedCountry(countryCode);
    
    setCreating(true);
    try {
      const browser = BROWSERS.find(b => b.id === browserId);
      const country = COUNTRIES.find(c => c.code === countryCode);
      
      if (!browser || !country) return;

      const { data, error } = await supabase.functions.invoke("browser-session", {
        body: {
          action: "create",
          browserType: browserId,
          countryCode: countryCode,
          language: country.language,
        },
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error || "Failed to create session");

      setSessions(prev => [data.session, ...prev]);
      
      toast({ 
        title: "Navegador criado!", 
        description: `${browser.name} configurado para ${country.name}` 
      });
    } catch (error) {
      console.error("Error creating session:", error);
      toast({ title: "Erro", description: "Falha ao criar sessão", variant: "destructive" });
    } finally {
      setCreating(false);
      setSelectedBrowser("");
      setSelectedCountry("");
    }
  };

  const getTimezoneForCountry = (countryCode: string): string => {
    const timezones: Record<string, string> = {
      BR: "America/Sao_Paulo",
      US: "America/New_York",
      GB: "Europe/London",
      DE: "Europe/Berlin",
      FR: "Europe/Paris",
      ES: "Europe/Madrid",
      IT: "Europe/Rome",
      PT: "Europe/Lisbon",
      JP: "Asia/Tokyo",
      KR: "Asia/Seoul",
      CN: "Asia/Shanghai",
      RU: "Europe/Moscow",
      IN: "Asia/Kolkata",
      AU: "Australia/Sydney",
      CA: "America/Toronto",
      MX: "America/Mexico_City",
      AR: "America/Buenos_Aires",
      NL: "Europe/Amsterdam",
      SE: "Europe/Stockholm",
      NO: "Europe/Oslo",
      PL: "Europe/Warsaw",
      TR: "Europe/Istanbul",
      AE: "Asia/Dubai",
      SG: "Asia/Singapore",
      HK: "Asia/Hong_Kong",
    };
    return timezones[countryCode] || "UTC";
  };

  // Stop Hyperbrowser session
  const stopHyperbrowserSession = async (session: BrowserSession) => {
    const hyperSessionId = session.session_data?.hyperbrowser_session_id || session.session_data?.id;
    if (!hyperSessionId) {
      toast({ title: "Nenhuma sessão Hyperbrowser ativa", variant: "destructive" });
      return;
    }

    setStoppingSession(session.id);
    try {
      const { data, error } = await supabase.functions.invoke("hyperbrowser-session", {
        body: {
          action: "stop_session",
          sessionId: hyperSessionId,
          browserSessionId: session.id,
        },
      });

      if (error) throw error;

      // Update local state
      setSessions(prev => prev.map(s => 
        s.id === session.id ? { ...s, is_active: false, session_data: { ...s.session_data, status: 'stopped' } } : s
      ));
      setHyperSessionStatuses(prev => ({ ...prev, [session.id]: 'stopped' }));

      toast({ title: "Sessão Hyperbrowser encerrada" });
    } catch (error: any) {
      console.error("Error stopping Hyperbrowser session:", error);
      toast({ title: "Erro", description: error.message || "Falha ao encerrar sessão", variant: "destructive" });
    } finally {
      setStoppingSession(null);
    }
  };

  // Refresh Hyperbrowser session status
  const refreshSessionStatus = async (session: BrowserSession) => {
    const hyperSessionId = session.session_data?.hyperbrowser_session_id || session.session_data?.id;
    if (!hyperSessionId) {
      setHyperSessionStatuses(prev => ({ ...prev, [session.id]: 'unknown' }));
      return;
    }

    setRefreshingStatus(session.id);
    try {
      const { data, error } = await supabase.functions.invoke("hyperbrowser-session", {
        body: {
          action: "get_session",
          sessionId: hyperSessionId,
        },
      });

      if (error) throw error;

      const status = data?.session?.status === 'active' ? 'active' : 'stopped';
      setHyperSessionStatuses(prev => ({ ...prev, [session.id]: status }));

      // Update local session state
      setSessions(prev => prev.map(s => 
        s.id === session.id ? { ...s, is_active: status === 'active' } : s
      ));
    } catch (error) {
      console.error("Error refreshing session status:", error);
      setHyperSessionStatuses(prev => ({ ...prev, [session.id]: 'unknown' }));
    } finally {
      setRefreshingStatus(null);
    }
  };

  const launchBrowser = async (session: BrowserSession, retryAttempt = 0) => {
    setLaunching(session.id);
    try {
      const browser = BROWSERS.find(b => b.id === session.browser_type);
      const country = COUNTRIES.find(c => c.code === session.proxy_country);
      
      toast({ 
        title: "Iniciando navegador via Hyperbrowser...", 
        description: `${browser?.name} com proxy de ${country?.name}` 
      });

      // First get launch config from browser-session
      const { data: configData, error: configError } = await supabase.functions.invoke("browser-session", {
        body: {
          action: "launch",
          sessionId: session.id,
        },
      });

      if (configError) throw configError;
      if (!configData.success) throw new Error(configData.error || "Failed to get launch config");

      // Now create Hyperbrowser session (or reuse existing)
      const { data: hyperData, error: hyperError } = await supabase.functions.invoke("hyperbrowser-session", {
        body: {
          action: "create_session",
          browserSessionId: session.id,
          proxyCountry: session.proxy_country,
          userAgent: session.user_agent,
        },
      });

      if (hyperError) throw hyperError;

      // Handle 429 with auto-retry
      if (hyperData && !hyperData.success && (hyperData.code === 429 || hyperData.error?.includes('429') || hyperData.error?.includes('Maximum'))) {
        if (retryAttempt < 3) {
          const waitSeconds = 3;
          toast({ 
            title: `Limite de sessões atingido`, 
            description: `Tentando novamente em ${waitSeconds}s... (${retryAttempt + 1}/3)`,
          });

          // Countdown
          for (let i = waitSeconds; i > 0; i--) {
            setRetryCountdown(i);
            await new Promise(resolve => setTimeout(resolve, 1000));
          }
          setRetryCountdown(null);

          // Retry
          return launchBrowser(session, retryAttempt + 1);
        } else {
          throw new Error("Limite de sessões atingido. Feche a sessão ativa e tente novamente.");
        }
      }

      if (!hyperData.success) throw new Error(hyperData.error || "Failed to create Hyperbrowser session");

      // Check if session was reused
      if (hyperData.reused) {
        toast({ 
          title: "Sessão existente reutilizada!", 
          description: "Abrindo navegador com sessão ativa" 
        });
      }

      // Combine results
      setLaunchResult({
        ...configData,
        hyperbrowser: {
          sessionId: hyperData.sessionId,
          liveUrl: hyperData.liveUrl,
          wsEndpoint: hyperData.wsEndpoint,
        },
      });
      setShowLaunchDialog(true);
      
      // Update local session state
      setSessions(prev => prev.map(s => 
        s.id === session.id ? { ...s, last_used_at: new Date().toISOString(), is_active: true } : s
      ));
      setHyperSessionStatuses(prev => ({ ...prev, [session.id]: 'active' }));

      toast({ 
        title: "Navegador pronto!", 
        description: hyperData.reused ? "Sessão existente reutilizada" : "Clique em 'Abrir Navegador' para acessar" 
      });
    } catch (error: any) {
      console.error("Error launching browser:", error);
      setRetryCountdown(null);
      toast({ 
        title: "Erro", 
        description: error.message || "Falha ao iniciar navegador", 
        variant: "destructive" 
      });
    } finally {
      setLaunching(null);
      setRetryCountdown(null);
    }
  };

  const closeBrowserSession = async (sessionId: string) => {
    try {
      const { data, error } = await supabase.functions.invoke("browser-session", {
        body: {
          action: "close",
          sessionId: sessionId,
        },
      });

      if (error) throw error;

      setSessions(prev => prev.map(s => 
        s.id === sessionId ? { ...s, is_active: false } : s
      ));
      
      toast({ title: "Sessão encerrada" });
    } catch (error) {
      console.error("Error closing session:", error);
      toast({ title: "Erro", description: "Falha ao encerrar sessão", variant: "destructive" });
    }
  };

  // Validate email format
  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(email)) return false;
    // Check for common invalid patterns
    const invalidPatterns = [
      /^(test|example|demo|sample|fake)@/i,
      /@(example|test|localhost)\./i,
      /\.(test|example|invalid)$/i,
    ];
    return !invalidPatterns.some(p => p.test(email));
  };

  // Validate phone format
  const validatePhone = (phone: string): boolean => {
    const cleaned = phone.replace(/\D/g, '');
    // Must have at least 8 digits and max 15
    if (cleaned.length < 8 || cleaned.length > 15) return false;
    // Check for obvious fake patterns
    const fakePatterns = [
      /^0{8,}$/,
      /^1{8,}$/,
      /^(\d)\1{7,}$/, // Repeated digits
      /^12345678/,
      /^123456789/,
    ];
    return !fakePatterns.some(p => p.test(cleaned));
  };

  // Extract emails and phones from text content with validation
  const extractContactsFromText = (text: string): { emails: string[]; phones: string[]; invalidEmails: string[]; invalidPhones: string[] } => {
    // Email regex
    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
    const rawEmails = [...new Set(text.match(emailRegex) || [])];
    const validEmails = rawEmails.filter(validateEmail);
    const invalidEmails = rawEmails.filter(e => !validateEmail(e));

    // Phone regex - international formats
    const phoneRegex = /(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{2,4}\)?[-.\s]?)?\d{4,5}[-.\s]?\d{4}/g;
    const rawPhones = [...new Set((text.match(phoneRegex) || []).filter(p => p.replace(/\D/g, '').length >= 8))];
    const validPhones = rawPhones.filter(validatePhone);
    const invalidPhones = rawPhones.filter(p => !validatePhone(p));

    return { emails: validEmails, phones: validPhones, invalidEmails, invalidPhones };
  };

  const scrapeWebpage = async () => {
    if (!scrapeUrl.trim()) {
      toast({ title: "Erro", description: "Digite uma URL para fazer scraping", variant: "destructive" });
      return;
    }

    setScraping(true);
    setScrapeResult(null);
    setExtractedContacts({ emails: [], phones: [], invalidEmails: [], invalidPhones: [] });
    try {
      const sessionId = launchResult?.hyperbrowser?.sessionId;
      
      // Scrape with screenshot
      const { data, error } = await supabase.functions.invoke("hyperbrowser-session", {
        body: {
          action: "scrape_with_screenshot",
          url: scrapeUrl,
          sessionId: sessionId,
        },
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error || "Failed to scrape webpage");

      setScrapeResult(data.data);

      // Extract contacts from scraped content
      const content = data.data?.data?.markdown || data.data?.markdown || data.data?.data?.html || '';
      const contacts = extractContactsFromText(content);
      setExtractedContacts(contacts);

      const contactsFound = contacts.emails.length + contacts.phones.length;
      toast({ 
        title: "Scraping concluído!", 
        description: `${contactsFound} contatos encontrados em ${scrapeUrl}` 
      });
    } catch (error: any) {
      console.error("Error scraping:", error);
      toast({ 
        title: "Erro no scraping", 
        description: error.message || "Falha ao extrair dados da página", 
        variant: "destructive" 
      });
    } finally {
      setScraping(false);
    }
  };

  const saveExtractedContacts = async () => {
    if (!user || (extractedContacts.emails.length === 0 && extractedContacts.phones.length === 0)) {
      toast({ title: "Nenhum contato para salvar", variant: "destructive" });
      return;
    }

    setSavingContacts(true);
    try {
      let validatedEmails: string[] = [];
      let smtpInvalidEmails: string[] = [];
      
      // Validate emails via SMTP before saving
      if (extractedContacts.emails.length > 0) {
        toast({ title: "Validando emails via SMTP...", description: "Verificando se os emails realmente existem" });
        
        const { data: validationResult, error: validationError } = await supabase.functions.invoke("validate-emails", {
          body: { emails: extractedContacts.emails },
        });
        
        if (validationError) {
          console.error("Email validation error:", validationError);
          // Fallback: use all emails if validation fails
          validatedEmails = extractedContacts.emails;
        } else if (validationResult?.results) {
          validatedEmails = validationResult.results
            .filter((r: any) => r.isValid && r.score >= 50)
            .map((r: any) => r.email);
          smtpInvalidEmails = validationResult.results
            .filter((r: any) => !r.isValid || r.score < 50)
            .map((r: any) => r.email);
          
          if (smtpInvalidEmails.length > 0) {
            toast({ 
              title: "Emails inválidos detectados", 
              description: `${smtpInvalidEmails.length} email(s) falharam na validação SMTP`,
              variant: "destructive"
            });
          }
        }
      }

      const contactsToInsert: any[] = [];
      
      // Create contacts from validated emails only
      validatedEmails.forEach(email => {
        contactsToInsert.push({
          user_id: user.id,
          email,
          platform: 'web',
          source: 'scraping',
          source_group: scrapeUrl,
          source_group_type: 'webpage',
          tags: ['scraped', 'auto-extracted', 'smtp-verified'],
          is_verified: true,
        });
      });

      // Create contacts from validated phones
      extractedContacts.phones.forEach(phone => {
        contactsToInsert.push({
          user_id: user.id,
          phone,
          platform: 'web',
          source: 'scraping',
          source_group: scrapeUrl,
          source_group_type: 'webpage',
          tags: ['scraped', 'auto-extracted'],
        });
      });

      if (contactsToInsert.length > 0) {
        const { error } = await supabase
          .from('contacts')
          .insert(contactsToInsert);

        if (error) throw error;

        // Log analytics
        await supabase.from('scraping_analytics').insert({
          user_id: user.id,
          action_type: 'web_scrape',
          platform: 'web',
          target_identifier: scrapeUrl,
          records_extracted: contactsToInsert.length,
          success_rate: validatedEmails.length > 0 
            ? Math.round((validatedEmails.length / (validatedEmails.length + smtpInvalidEmails.length)) * 100)
            : 100,
          metadata: {
            emails_found: extractedContacts.emails.length,
            emails_valid: validatedEmails.length,
            emails_invalid: smtpInvalidEmails.length,
            phones_found: extractedContacts.phones.length,
          }
        });

        toast({ 
          title: "Contatos salvos!", 
          description: `${contactsToInsert.length} contatos verificados adicionados à sua lista` 
        });
        
        // Clear extracted contacts after saving
        setExtractedContacts({ emails: [], phones: [], invalidEmails: [...extractedContacts.invalidEmails, ...smtpInvalidEmails], invalidPhones: extractedContacts.invalidPhones });
      }
    } catch (error: any) {
      console.error("Error saving contacts:", error);
      toast({ 
        title: "Erro ao salvar", 
        description: error.message || "Falha ao salvar contatos", 
        variant: "destructive" 
      });
    } finally {
      setSavingContacts(false);
    }
  };

  const downloadScrapeResult = (format: 'json' | 'txt' | 'html') => {
    if (!scrapeResult) return;
    
    let content: string;
    let filename: string;
    let mimeType: string;
    
    switch (format) {
      case 'json':
        content = JSON.stringify(scrapeResult, null, 2);
        filename = `scrape-${Date.now()}.json`;
        mimeType = 'application/json';
        break;
      case 'html':
        content = scrapeResult.data?.html || scrapeResult.html || '';
        filename = `scrape-${Date.now()}.html`;
        mimeType = 'text/html';
        break;
      case 'txt':
      default:
        content = scrapeResult.data?.markdown || scrapeResult.markdown || JSON.stringify(scrapeResult, null, 2);
        filename = `scrape-${Date.now()}.txt`;
        mimeType = 'text/plain';
        break;
    }
    
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    toast({ title: "Download iniciado", description: `Arquivo ${filename}` });
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copiado!", description: `${label} copiado para área de transferência` });
  };

  const deleteSession = async (sessionId: string) => {
    try {
      const { error } = await supabase
        .from("browser_sessions")
        .delete()
        .eq("id", sessionId);

      if (error) throw error;

      setSessions(prev => prev.filter(s => s.id !== sessionId));
      toast({ title: "Sessão removida" });
    } catch (error) {
      console.error("Error deleting session:", error);
      toast({ title: "Erro", description: "Falha ao remover sessão", variant: "destructive" });
    }
  };

  const getBrowserInfo = (browserType: string) => {
    return BROWSERS.find(b => b.id === browserType);
  };

  const getCountryInfo = (countryCode: string | null) => {
    if (!countryCode) return null;
    return COUNTRIES.find(c => c.code === countryCode);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Monitor className="h-6 w-6 text-primary" />
            Navegadores Virtuais
          </h1>
          <p className="text-muted-foreground">
            Gerencie navegadores com proxies por país e idioma
          </p>
        </div>

        <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="h-4 w-4" />
              Novo Navegador
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Globe className="h-5 w-5" />
                Criar Navegador Virtual
              </DialogTitle>
              <DialogDescription>
                Selecione o navegador e a localização do proxy
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-6 py-4">
              {/* Browser Selection */}
              <div className="space-y-3">
                <Label className="flex items-center gap-2">
                  <Monitor className="h-4 w-4" />
                  Navegador
                </Label>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-[200px] overflow-y-auto p-1">
                  {BROWSERS.map((browser) => (
                    <button
                      key={browser.id}
                      onClick={() => setSelectedBrowser(browser.id)}
                      className={`p-3 rounded-lg border-2 transition-all flex flex-col items-center gap-1 hover:scale-105 ${
                        selectedBrowser === browser.id 
                          ? "border-primary bg-primary/10" 
                          : "border-border hover:border-primary/50"
                      }`}
                      style={{ 
                        borderColor: selectedBrowser === browser.id ? browser.color : undefined 
                      }}
                    >
                      <span className="text-2xl">{browser.icon}</span>
                      <span className="text-xs font-medium text-center leading-tight">
                        {browser.name.split(" ")[0]}
                      </span>
                    </button>
                  ))}
                </div>
                {selectedBrowser && (
                  <p className="text-xs text-muted-foreground">
                    {BROWSERS.find(b => b.id === selectedBrowser)?.description}
                  </p>
                )}
              </div>

              {/* Country Selection */}
              <div className="space-y-3">
                <Label className="flex items-center gap-2">
                  <MapPin className="h-4 w-4" />
                  País do Proxy
                </Label>
                <Select value={selectedCountry} onValueChange={setSelectedCountry}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione um país" />
                  </SelectTrigger>
                  <SelectContent className="max-h-[300px]">
                    {COUNTRIES.map((country) => (
                      <SelectItem key={country.code} value={country.code}>
                        <span className="flex items-center gap-2">
                          <span>{country.flag}</span>
                          <span>{country.name}</span>
                          <span className="text-xs text-muted-foreground">
                            ({country.language})
                          </span>
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Preview */}
              {selectedBrowser && selectedCountry && (
                <Card className="bg-muted/50">
                  <CardContent className="p-4 space-y-2">
                    <div className="flex items-center gap-3">
                      <span className="text-3xl">
                        {BROWSERS.find(b => b.id === selectedBrowser)?.icon}
                      </span>
                      <div>
                        <p className="font-bold">
                          {BROWSERS.find(b => b.id === selectedBrowser)?.name}
                        </p>
                        <p className="text-sm text-muted-foreground flex items-center gap-1">
                          {COUNTRIES.find(c => c.code === selectedCountry)?.flag}
                          {COUNTRIES.find(c => c.code === selectedCountry)?.name}
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="flex items-center gap-1">
                        <Languages className="h-3 w-3" />
                        {COUNTRIES.find(c => c.code === selectedCountry)?.language}
                      </div>
                      <div className="flex items-center gap-1">
                        <Shield className="h-3 w-3" />
                        Fingerprint único
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              <Button 
                onClick={createBrowserSession} 
                disabled={creating || !selectedBrowser || !selectedCountry}
                className="w-full gap-2"
              >
                {creating ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <Zap className="h-4 w-4" />
                )}
                {creating ? "Criando..." : "Criar Navegador"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card className="bg-gradient-to-br from-primary/10 to-primary/5">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Sessões</p>
                <p className="text-2xl font-bold">{sessions.length}</p>
              </div>
              <Monitor className="h-8 w-8 text-primary/50" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-green-500/10 to-green-500/5">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Ativos</p>
                <p className="text-2xl font-bold">{sessions.filter(s => s.is_active).length}</p>
              </div>
              <Zap className="h-8 w-8 text-green-500/50" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-blue-500/10 to-blue-500/5">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Países</p>
                <p className="text-2xl font-bold">
                  {new Set(sessions.map(s => s.proxy_country)).size}
                </p>
              </div>
              <Globe className="h-8 w-8 text-blue-500/50" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-purple-500/10 to-purple-500/5">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Navegadores</p>
                <p className="text-2xl font-bold">
                  {new Set(sessions.map(s => s.browser_type)).size}
                </p>
              </div>
              <Shield className="h-8 w-8 text-purple-500/50" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-amber-500/10 to-amber-500/5">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Perfis Salvos</p>
                <p className="text-2xl font-bold">{profiles.length}</p>
              </div>
              <Bookmark className="h-8 w-8 text-amber-500/50" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs for Sessions and Profiles */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-2 max-w-md">
          <TabsTrigger value="sessions" className="gap-2">
            <Monitor className="h-4 w-4" />
            Sessões ({sessions.length})
          </TabsTrigger>
          <TabsTrigger value="profiles" className="gap-2">
            <Bookmark className="h-4 w-4" />
            Perfis ({profiles.length})
          </TabsTrigger>
          <TabsTrigger value="analytics" className="gap-2">
            <BarChart3 className="h-4 w-4" />
            Analytics
          </TabsTrigger>
        </TabsList>

        {/* Sessions Tab */}
        <TabsContent value="sessions" className="space-y-4">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <RefreshCw className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : sessions.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Monitor className="h-12 w-12 text-muted-foreground/50 mb-4" />
                <p className="text-lg font-medium">Nenhum navegador configurado</p>
                <p className="text-sm text-muted-foreground mb-4">
                  Crie seu primeiro navegador virtual com proxy
                </p>
                <Button onClick={() => setShowCreateDialog(true)} className="gap-2">
                  <Plus className="h-4 w-4" />
                  Criar Navegador
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {sessions.map((session) => {
                const browser = getBrowserInfo(session.browser_type);
                const country = getCountryInfo(session.proxy_country);
                
                return (
                  <Card 
                    key={session.id} 
                    className={`group hover:shadow-lg transition-all border-l-4 ${session.is_installed ? 'ring-2 ring-green-500/30' : ''}`}
                    style={{ borderLeftColor: browser?.color || "var(--primary)" }}
                  >
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <span className="text-3xl">{browser?.icon}</span>
                          <div>
                            <CardTitle className="text-base">{browser?.name}</CardTitle>
                            <CardDescription className="flex items-center gap-1">
                              {country?.flag} {country?.name}
                            </CardDescription>
                          </div>
                        </div>
                        <div className="flex flex-col gap-1 items-end">
                          {session.is_installed ? (
                            <Badge variant="default" className="bg-green-600">Instalado</Badge>
                          ) : (
                            <Badge variant="outline">Não instalado</Badge>
                          )}
                          {/* Hyperbrowser Status Badge */}
                          {session.is_installed && session.session_data?.hyperbrowser_session_id && (
                            <div className="flex items-center gap-1">
                              <Badge 
                                variant={hyperSessionStatuses[session.id] === 'active' ? 'default' : 'secondary'}
                                className={`text-xs ${
                                  hyperSessionStatuses[session.id] === 'active' 
                                    ? 'bg-blue-600 hover:bg-blue-700' 
                                    : hyperSessionStatuses[session.id] === 'stopped'
                                    ? 'bg-gray-500'
                                    : 'bg-yellow-600'
                                }`}
                              >
                                <CircleDot className="h-2 w-2 mr-1" />
                                {hyperSessionStatuses[session.id] === 'active' ? 'Ativo' : 
                                 hyperSessionStatuses[session.id] === 'stopped' ? 'Parado' : 'Desconhecido'}
                              </Badge>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-5 w-5"
                                onClick={() => refreshSessionStatus(session)}
                                disabled={refreshingStatus === session.id}
                                title="Atualizar status"
                              >
                                <RefreshCw className={`h-3 w-3 ${refreshingStatus === session.id ? 'animate-spin' : ''}`} />
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div className="flex items-center gap-1 text-muted-foreground">
                          <Languages className="h-3 w-3" />
                          {session.proxy_language || "N/A"}
                        </div>
                        <div className="flex items-center gap-1 text-muted-foreground">
                          <Shield className="h-3 w-3" />
                          {session.fingerprint?.substring(0, 8)}...
                        </div>
                      </div>
                      
                      {session.is_installed && session.next_billing_at && (
                        <div className="p-2 bg-green-500/10 rounded-md text-xs">
                          <p className="text-green-600 font-medium">
                            Próx. cobrança: {new Date(session.next_billing_at).toLocaleString("pt-BR")}
                          </p>
                          {session.total_cost > 0 && (
                            <p className="text-muted-foreground">
                              Total gasto: R$ {session.total_cost.toFixed(2)}
                            </p>
                          )}
                        </div>
                      )}

                      {!session.is_installed && (
                        <div className="p-2 bg-muted rounded-md text-xs text-center">
                          <p className="text-muted-foreground">
                            Custo: <span className="font-bold text-primary">R$ {pricePerDay.toFixed(2)}/dia</span>
                          </p>
                        </div>
                      )}

                      <div className="flex gap-2 pt-2">
                        {session.is_installed ? (
                          <>
                            <Button 
                              size="sm" 
                              className="flex-1 gap-1"
                              onClick={() => launchBrowser(session)}
                              disabled={launching === session.id}
                            >
                              {launching === session.id ? (
                                retryCountdown !== null ? (
                                  <>
                                    <Clock className="h-3 w-3" />
                                    {retryCountdown}s
                                  </>
                                ) : (
                                  <RefreshCw className="h-3 w-3 animate-spin" />
                                )
                              ) : (
                                <Play className="h-3 w-3" />
                              )}
                              {launching === session.id && retryCountdown !== null ? 'Aguarde' : 'Abrir'}
                            </Button>
                            {/* Close Hyperbrowser Session button */}
                            {session.session_data?.hyperbrowser_session_id && (
                              <Button 
                                size="sm" 
                                variant="outline"
                                className="text-orange-600 hover:bg-orange-600 hover:text-white"
                                onClick={() => stopHyperbrowserSession(session)}
                                disabled={stoppingSession === session.id}
                                title="Encerrar sessão Hyperbrowser"
                              >
                                {stoppingSession === session.id ? (
                                  <RefreshCw className="h-3 w-3 animate-spin" />
                                ) : (
                                  <StopCircle className="h-3 w-3" />
                                )}
                              </Button>
                            )}
                            <Button 
                              size="sm" 
                              variant="outline"
                              onClick={() => saveAsProfile(session)}
                              title="Salvar como perfil"
                            >
                              <Save className="h-3 w-3" />
                            </Button>
                            <Button 
                              size="sm" 
                              variant="outline"
                              className="text-destructive hover:bg-destructive hover:text-destructive-foreground"
                              onClick={() => uninstallBrowser(session.id)}
                              disabled={installing === session.id}
                            >
                              {installing === session.id ? (
                                <RefreshCw className="h-3 w-3 animate-spin" />
                              ) : (
                                <Trash2 className="h-3 w-3" />
                              )}
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button 
                              size="sm" 
                              className="flex-1 gap-1 bg-green-600 hover:bg-green-700"
                              onClick={() => installBrowser(session.id)}
                              disabled={installing === session.id}
                            >
                              {installing === session.id ? (
                                <RefreshCw className="h-3 w-3 animate-spin" />
                              ) : (
                                <Zap className="h-3 w-3" />
                              )}
                              Instalar
                            </Button>
                            <Button 
                              size="sm" 
                              variant="outline"
                              className="text-destructive hover:bg-destructive hover:text-destructive-foreground"
                              onClick={() => deleteSession(session.id)}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* Profiles Tab */}
        <TabsContent value="profiles" className="space-y-4">
          {profiles.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Bookmark className="h-12 w-12 text-muted-foreground/50 mb-4" />
                <p className="text-lg font-medium">Nenhum perfil salvo</p>
                <p className="text-sm text-muted-foreground mb-4">
                  Crie uma sessão e salve como perfil para reutilizar
                </p>
                <Button onClick={() => setShowCreateDialog(true)} className="gap-2">
                  <Plus className="h-4 w-4" />
                  Criar Navegador
                </Button>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Favorite Profiles */}
              {profiles.filter(p => p.is_favorite).length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold flex items-center gap-2 text-amber-600">
                    <Star className="h-4 w-4 fill-amber-500" />
                    Favoritos
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {profiles.filter(p => p.is_favorite).map((profile) => {
                      const browser = getBrowserInfo(profile.browser_type);
                      const country = getCountryInfo(profile.country_code);
                      
                      return (
                        <Card 
                          key={profile.id} 
                          className="group hover:shadow-lg transition-all border-l-4 border-amber-500"
                        >
                          <CardHeader className="pb-2">
                            <div className="flex items-start justify-between">
                              <div className="flex items-center gap-3">
                                <span className="text-3xl">{browser?.icon}</span>
                                <div>
                                  <CardTitle className="text-base">{profile.name}</CardTitle>
                                  <CardDescription className="flex items-center gap-1">
                                    {country?.flag} {country?.name}
                                  </CardDescription>
                                </div>
                              </div>
                              <Button 
                                size="icon" 
                                variant="ghost" 
                                className="h-8 w-8"
                                onClick={() => toggleFavorite(profile.id)}
                              >
                                <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                              </Button>
                            </div>
                          </CardHeader>
                          <CardContent className="space-y-3">
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                              <Languages className="h-3 w-3" />
                              {profile.language}
                            </div>
                            
                            <div className="flex gap-2 pt-2">
                              <Button 
                                size="sm" 
                                className="flex-1 gap-1"
                                onClick={() => createFromProfile(profile)}
                                disabled={creating}
                              >
                                {creating ? (
                                  <RefreshCw className="h-3 w-3 animate-spin" />
                                ) : (
                                  <FolderOpen className="h-3 w-3" />
                                )}
                                Carregar
                              </Button>
                              <Button 
                                size="sm" 
                                variant="outline"
                                className="text-destructive hover:bg-destructive hover:text-destructive-foreground"
                                onClick={() => deleteProfile(profile.id)}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* All Profiles */}
              {profiles.filter(p => !p.is_favorite).length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <Bookmark className="h-4 w-4" />
                    Todos os Perfis
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {profiles.filter(p => !p.is_favorite).map((profile) => {
                      const browser = getBrowserInfo(profile.browser_type);
                      const country = getCountryInfo(profile.country_code);
                      
                      return (
                        <Card 
                          key={profile.id} 
                          className="group hover:shadow-lg transition-all border-l-4"
                          style={{ borderLeftColor: browser?.color || "var(--primary)" }}
                        >
                          <CardHeader className="pb-2">
                            <div className="flex items-start justify-between">
                              <div className="flex items-center gap-3">
                                <span className="text-3xl">{browser?.icon}</span>
                                <div>
                                  <CardTitle className="text-base">{profile.name}</CardTitle>
                                  <CardDescription className="flex items-center gap-1">
                                    {country?.flag} {country?.name}
                                  </CardDescription>
                                </div>
                              </div>
                              <Button 
                                size="icon" 
                                variant="ghost" 
                                className="h-8 w-8"
                                onClick={() => toggleFavorite(profile.id)}
                              >
                                <StarOff className="h-4 w-4 text-muted-foreground" />
                              </Button>
                            </div>
                          </CardHeader>
                          <CardContent className="space-y-3">
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                              <Languages className="h-3 w-3" />
                              {profile.language}
                            </div>
                            
                            <p className="text-xs text-muted-foreground">
                              Criado: {new Date(profile.created_at).toLocaleDateString("pt-BR")}
                            </p>

                            <div className="flex gap-2 pt-2">
                              <Button 
                                size="sm" 
                                className="flex-1 gap-1"
                                onClick={() => createFromProfile(profile)}
                                disabled={creating}
                              >
                                {creating ? (
                                  <RefreshCw className="h-3 w-3 animate-spin" />
                                ) : (
                                  <FolderOpen className="h-3 w-3" />
                                )}
                                Carregar
                              </Button>
                              <Button 
                                size="sm" 
                                variant="outline"
                                className="text-destructive hover:bg-destructive hover:text-destructive-foreground"
                                onClick={() => deleteProfile(profile.id)}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </TabsContent>

        {/* Analytics Tab */}
        <TabsContent value="analytics">
          <ScrapingAnalyticsDashboard />
        </TabsContent>
      </Tabs>

      {/* Available Browsers Reference */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Globe className="h-5 w-5" />
            Navegadores Disponíveis
          </CardTitle>
          <CardDescription>
            Todos os navegadores suportados pelo sistema
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {BROWSERS.map((browser) => (
              <div 
                key={browser.id}
                className="p-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors text-center"
              >
                <span className="text-2xl block mb-1">{browser.icon}</span>
                <p className="text-xs font-medium">{browser.name}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Launch Dialog with Session Details */}
      <Dialog open={showLaunchDialog} onOpenChange={setShowLaunchDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Terminal className="h-5 w-5" />
              Sessão do Navegador Pronta
            </DialogTitle>
            <DialogDescription>
              Seu navegador virtual está pronto para uso via Hyperbrowser
            </DialogDescription>
          </DialogHeader>

          {launchResult && (
            <ScrollArea className="max-h-[60vh]">
              <div className="space-y-4 p-1">
                {/* Hyperbrowser Live URL - Primary Action */}
{launchResult.hyperbrowser?.liveUrl && (
                  <Card className="border-green-500/50 bg-green-500/10">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm flex items-center gap-2 text-green-600">
                        <Monitor className="h-4 w-4" />
                        Navegador Hyperbrowser
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <p className="text-sm text-muted-foreground">
                        Escolha como deseja acessar o navegador na nuvem.
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <Button 
                          className="gap-2 bg-green-600 hover:bg-green-700"
                          onClick={() => {
                            setEmbeddedBrowserUrl(launchResult.hyperbrowser!.liveUrl);
                            setShowEmbeddedBrowser(true);
                            setShowLaunchDialog(false);
                          }}
                        >
                          <Monitor className="h-4 w-4" />
                          Abrir Aqui
                        </Button>
                        <Button 
                          variant="outline"
                          className="gap-2"
                          onClick={() => window.open(launchResult.hyperbrowser!.liveUrl, '_blank')}
                        >
                          <ExternalLink className="h-4 w-4" />
                          Nova Aba
                        </Button>
                      </div>
                      <div className="text-xs text-muted-foreground space-y-1">
                        <div className="flex gap-2 items-center">
                          <span className="font-medium">Session ID:</span>
                          <code className="font-mono text-xs">{launchResult.hyperbrowser.sessionId}</code>
                          <Button 
                            size="icon" 
                            variant="ghost" 
                            className="h-4 w-4"
                            onClick={() => copyToClipboard(launchResult.hyperbrowser!.sessionId, "Session ID")}
                          >
                            <Copy className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Web Scraping Tool */}
                <Card className="border-purple-500/30 bg-purple-500/5">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2 text-purple-600">
                      <Search className="h-4 w-4" />
                      Web Scraping
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-xs text-muted-foreground">
                      Extraia dados de qualquer página web usando o navegador configurado.
                    </p>
                    <div className="flex gap-2">
                      <Input
                        placeholder="https://exemplo.com/pagina"
                        value={scrapeUrl}
                        onChange={(e) => setScrapeUrl(e.target.value)}
                        className="flex-1"
                        onKeyDown={(e) => e.key === 'Enter' && scrapeWebpage()}
                      />
                      <Button 
                        onClick={scrapeWebpage}
                        disabled={scraping || !scrapeUrl.trim()}
                        className="gap-2 bg-purple-600 hover:bg-purple-700"
                      >
                        {scraping ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Search className="h-4 w-4" />
                        )}
                        {scraping ? "Extraindo..." : "Extrair"}
                      </Button>
                    </div>

                    {/* Scrape Results */}
                    {scrapeResult && (
                      <div className="space-y-3 mt-4">
                        <Separator />
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium text-green-600 flex items-center gap-2">
                            <FileText className="h-4 w-4" />
                            Dados Extraídos
                          </p>
                          <div className="flex gap-1">
                            <Button 
                              size="sm" 
                              variant="outline" 
                              onClick={() => downloadScrapeResult('txt')}
                              className="gap-1 text-xs"
                            >
                              <Download className="h-3 w-3" />
                              TXT
                            </Button>
                            <Button 
                              size="sm" 
                              variant="outline" 
                              onClick={() => downloadScrapeResult('json')}
                              className="gap-1 text-xs"
                            >
                              <Download className="h-3 w-3" />
                              JSON
                            </Button>
                            <Button 
                              size="sm" 
                              variant="outline" 
                              onClick={() => downloadScrapeResult('html')}
                              className="gap-1 text-xs"
                            >
                              <Download className="h-3 w-3" />
                              HTML
                            </Button>
                          </div>
                        </div>

                        {/* URL Extracted */}
                        {scrapeResult.data?.metadata?.url && (
                          <div className="text-xs">
                            <span className="text-muted-foreground">URL: </span>
                            <a 
                              href={scrapeResult.data.metadata.url} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="text-blue-500 hover:underline"
                            >
                              {scrapeResult.data.metadata.url}
                            </a>
                          </div>
                        )}

                        {/* Title */}
                        {scrapeResult.data?.metadata?.title && (
                          <div className="text-sm">
                            <span className="font-medium">Título: </span>
                            {scrapeResult.data.metadata.title}
                          </div>
                        )}

                        {/* Links Found */}
                        {scrapeResult.data?.links && scrapeResult.data.links.length > 0 && (
                          <div className="space-y-2">
                            <p className="text-xs font-medium flex items-center gap-1">
                              <Link2 className="h-3 w-3" />
                              {scrapeResult.data.links.length} links encontrados
                            </p>
                            <ScrollArea className="h-24 border rounded p-2">
                              <div className="space-y-1">
                                {scrapeResult.data.links.slice(0, 20).map((link: string, idx: number) => (
                                  <a 
                                    key={idx}
                                    href={link}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block text-xs text-blue-500 hover:underline truncate"
                                  >
                                    {link}
                                  </a>
                                ))}
                                {scrapeResult.data.links.length > 20 && (
                                  <p className="text-xs text-muted-foreground">
                                    +{scrapeResult.data.links.length - 20} mais links...
                                  </p>
                                )}
                              </div>
                            </ScrollArea>
                          </div>
                        )}

                        {/* Screenshot Preview */}
                        {(scrapeResult.data?.screenshot || scrapeResult.screenshot) && (
                          <div className="space-y-2">
                            <p className="text-xs font-medium flex items-center gap-1">
                              <Image className="h-3 w-3" />
                              Screenshot da Página
                            </p>
                            <div className="border rounded overflow-hidden">
                              <img 
                                src={`data:image/png;base64,${scrapeResult.data?.screenshot || scrapeResult.screenshot}`}
                                alt="Screenshot da página"
                                className="w-full h-auto max-h-64 object-contain bg-muted"
                              />
                            </div>
                            <Button
                              size="sm"
                              variant="outline"
                              className="gap-1 text-xs"
                              onClick={() => {
                                const link = document.createElement('a');
                                link.href = `data:image/png;base64,${scrapeResult.data?.screenshot || scrapeResult.screenshot}`;
                                link.download = `screenshot-${Date.now()}.png`;
                                link.click();
                              }}
                            >
                              <Download className="h-3 w-3" />
                              Baixar Screenshot
                            </Button>
                          </div>
                        )}

                        {/* Extracted Contacts */}
                        {(extractedContacts.emails.length > 0 || extractedContacts.phones.length > 0 || extractedContacts.invalidEmails.length > 0 || extractedContacts.invalidPhones.length > 0) && (
                          <div className="space-y-3 border-t pt-3">
                            <div className="flex items-center justify-between">
                              <p className="text-sm font-medium text-green-600 flex items-center gap-2">
                                <UserPlus className="h-4 w-4" />
                                Contatos Encontrados
                              </p>
                              {(extractedContacts.emails.length > 0 || extractedContacts.phones.length > 0) && (
                                <Button
                                  size="sm"
                                  onClick={saveExtractedContacts}
                                  disabled={savingContacts}
                                  className="gap-1 bg-green-600 hover:bg-green-700"
                                >
                                  {savingContacts ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <Save className="h-3 w-3" />
                                  )}
                                  Salvar Válidos ({extractedContacts.emails.length + extractedContacts.phones.length})
                                </Button>
                              )}
                            </div>

                            {/* Valid Emails */}
                            {extractedContacts.emails.length > 0 && (
                              <div className="space-y-2">
                                <p className="text-xs font-medium flex items-center gap-1 text-green-600">
                                  <Mail className="h-3 w-3" />
                                  {extractedContacts.emails.length} email(s) válido(s)
                                </p>
                                <ScrollArea className="h-20 border rounded p-2 bg-green-50/50 dark:bg-green-950/20">
                                  <div className="space-y-1">
                                    {extractedContacts.emails.map((email, idx) => (
                                      <div key={idx} className="flex items-center gap-2">
                                        <Mail className="h-3 w-3 text-green-500" />
                                        <span className="text-xs font-mono">{email}</span>
                                      </div>
                                    ))}
                                  </div>
                                </ScrollArea>
                              </div>
                            )}

                            {/* Invalid Emails */}
                            {extractedContacts.invalidEmails.length > 0 && (
                              <div className="space-y-2">
                                <p className="text-xs font-medium flex items-center gap-1 text-red-500">
                                  <Mail className="h-3 w-3" />
                                  {extractedContacts.invalidEmails.length} email(s) inválido(s)
                                </p>
                                <ScrollArea className="h-16 border rounded p-2 bg-red-50/50 dark:bg-red-950/20 border-red-200 dark:border-red-800">
                                  <div className="space-y-1">
                                    {extractedContacts.invalidEmails.map((email, idx) => (
                                      <div key={idx} className="flex items-center gap-2 opacity-60">
                                        <Mail className="h-3 w-3 text-red-400" />
                                        <span className="text-xs font-mono line-through">{email}</span>
                                      </div>
                                    ))}
                                  </div>
                                </ScrollArea>
                              </div>
                            )}

                            {/* Valid Phones */}
                            {extractedContacts.phones.length > 0 && (
                              <div className="space-y-2">
                                <p className="text-xs font-medium flex items-center gap-1 text-green-600">
                                  <Phone className="h-3 w-3" />
                                  {extractedContacts.phones.length} telefone(s) válido(s)
                                </p>
                                <ScrollArea className="h-20 border rounded p-2 bg-green-50/50 dark:bg-green-950/20">
                                  <div className="space-y-1">
                                    {extractedContacts.phones.map((phone, idx) => (
                                      <div key={idx} className="flex items-center gap-2">
                                        <Phone className="h-3 w-3 text-green-500" />
                                        <span className="text-xs font-mono">{phone}</span>
                                      </div>
                                    ))}
                                  </div>
                                </ScrollArea>
                              </div>
                            )}

                            {/* Invalid Phones */}
                            {extractedContacts.invalidPhones.length > 0 && (
                              <div className="space-y-2">
                                <p className="text-xs font-medium flex items-center gap-1 text-red-500">
                                  <Phone className="h-3 w-3" />
                                  {extractedContacts.invalidPhones.length} telefone(s) inválido(s)
                                </p>
                                <ScrollArea className="h-16 border rounded p-2 bg-red-50/50 dark:bg-red-950/20 border-red-200 dark:border-red-800">
                                  <div className="space-y-1">
                                    {extractedContacts.invalidPhones.map((phone, idx) => (
                                      <div key={idx} className="flex items-center gap-2 opacity-60">
                                        <Phone className="h-3 w-3 text-red-400" />
                                        <span className="text-xs font-mono line-through">{phone}</span>
                                      </div>
                                    ))}
                                  </div>
                                </ScrollArea>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Markdown Content Preview */}
                        {(scrapeResult.data?.markdown || scrapeResult.markdown) && (
                          <div className="space-y-2">
                            <p className="text-xs font-medium">Conteúdo (Markdown):</p>
                            <Textarea
                              value={(scrapeResult.data?.markdown || scrapeResult.markdown || '').substring(0, 2000)}
                              readOnly
                              className="h-32 text-xs font-mono"
                            />
                            {(scrapeResult.data?.markdown || scrapeResult.markdown || '').length > 2000 && (
                              <p className="text-xs text-muted-foreground">
                                Conteúdo truncado. Faça download para ver completo.
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Session Info */}
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Monitor className="h-4 w-4" />
                      Informações da Sessão
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div>
                        <p className="text-muted-foreground">Navegador</p>
                        <p className="font-medium">{launchResult.session.browser_name}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Fingerprint</p>
                        <p className="font-mono text-xs">{launchResult.session.fingerprint}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Proxy Info */}
                {launchResult.proxy && (
                  <Card className="border-blue-500/30 bg-blue-500/5">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm flex items-center gap-2 text-blue-600">
                        <Shield className="h-4 w-4" />
                        Proxy Configurado
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div>
                          <p className="text-muted-foreground">Host</p>
                          <p className="font-mono">{launchResult.proxy.host}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Porta</p>
                          <p className="font-mono">{launchResult.proxy.port}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Tipo</p>
                          <p className="font-mono uppercase">{launchResult.proxy.type}</p>
                        </div>
                        {launchResult.proxy.username && (
                          <div>
                            <p className="text-muted-foreground">Usuário</p>
                            <p className="font-mono">{launchResult.proxy.username}</p>
                          </div>
                        )}
                      </div>
                      
                      <Separator />
                      
                      <div>
                        <Label className="text-xs text-muted-foreground">String de Conexão</Label>
                        <div className="flex gap-2 mt-1">
                          <code className="flex-1 p-2 bg-muted rounded text-xs font-mono break-all">
                            {launchResult.proxy.proxyString}
                          </code>
                          <Button 
                            size="sm" 
                            variant="outline"
                            onClick={() => copyToClipboard(launchResult.proxy!.proxyString, "Proxy string")}
                          >
                            <Copy className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* User Agent */}
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Globe className="h-4 w-4" />
                      User Agent
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex gap-2">
                      <code className="flex-1 p-2 bg-muted rounded text-xs font-mono break-all">
                        {launchResult.config.userAgent}
                      </code>
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => copyToClipboard(launchResult.config.userAgent, "User Agent")}
                      >
                        <Copy className="h-3 w-3" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                {/* Browser Config */}
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Settings className="h-4 w-4" />
                      Configurações do Navegador
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                      <div>
                        <p className="text-muted-foreground">Idioma</p>
                        <p className="font-medium">{launchResult.config.language}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Timezone</p>
                        <p className="font-medium">{launchResult.config.timezone}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Resolução</p>
                        <p className="font-medium">{launchResult.config.resolution}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Plataforma</p>
                        <p className="font-medium">{launchResult.config.platform}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Cores CPU</p>
                        <p className="font-medium">{launchResult.config.hardware_concurrency}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Memória</p>
                        <p className="font-medium">{launchResult.config.device_memory} GB</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </ScrollArea>
          )}

          <div className="flex justify-end gap-2 pt-2">
            {launchResult?.hyperbrowser?.liveUrl && (
              <Button 
                className="gap-2"
                onClick={() => window.open(launchResult.hyperbrowser!.liveUrl, '_blank')}
              >
                <ExternalLink className="h-4 w-4" />
                Abrir Navegador
              </Button>
            )}
            <Button variant="outline" onClick={() => setShowLaunchDialog(false)}>
              Fechar
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Save Profile Dialog */}
      <Dialog open={showSaveProfileDialog} onOpenChange={setShowSaveProfileDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Save className="h-5 w-5" />
              Salvar como Perfil
            </DialogTitle>
            <DialogDescription>
              Salve esta configuração para reutilizar depois
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Nome do Perfil</Label>
              <Input 
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                placeholder="Ex: Chrome Brasil - Marketing"
              />
            </div>

            {sessionToSave && (
              <Card className="bg-muted/50">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">
                      {getBrowserInfo(sessionToSave.browser_type)?.icon}
                    </span>
                    <div>
                      <p className="font-medium">
                        {getBrowserInfo(sessionToSave.browser_type)?.name}
                      </p>
                      <p className="text-sm text-muted-foreground flex items-center gap-1">
                        {getCountryInfo(sessionToSave.proxy_country)?.flag}
                        {getCountryInfo(sessionToSave.proxy_country)?.name}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setShowSaveProfileDialog(false)}>
                Cancelar
              </Button>
              <Button onClick={confirmSaveProfile} disabled={!profileName.trim()} className="gap-2">
                <Save className="h-4 w-4" />
                Salvar Perfil
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Embedded Browser Dialog - Full Screen */}
      <Dialog open={showEmbeddedBrowser} onOpenChange={setShowEmbeddedBrowser}>
        <DialogContent className="max-w-[95vw] w-[95vw] h-[90vh] max-h-[90vh] p-0">
          <div className="flex flex-col h-full">
            {/* Header com título e botões */}
            <div className="flex items-center justify-between px-3 py-2 border-b bg-muted/50">
              <div className="flex items-center gap-3">
                <Monitor className="h-5 w-5 text-green-600" />
                <span className="font-medium text-sm">Navegador Virtual</span>
                {launchResult?.hyperbrowser?.sessionId && (
                  <Badge variant="outline" className="text-xs">
                    ID: {launchResult.hyperbrowser.sessionId.slice(0, 8)}...
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button 
                  size="sm" 
                  variant="outline"
                  className="gap-1 h-7 text-xs"
                  onClick={() => window.open(embeddedBrowserUrl, '_blank')}
                >
                  <ExternalLink className="h-3 w-3" />
                  Nova Aba
                </Button>
                <Button 
                  size="sm" 
                  variant="ghost"
                  className="h-7 w-7 p-0"
                  onClick={() => setShowEmbeddedBrowser(false)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Barra de navegação estilo navegador */}
            <div className="flex items-center gap-2 px-3 py-2 border-b bg-background">
              {/* Controles de navegação */}
              <div className="flex items-center gap-1">
                <Button 
                  size="icon" 
                  variant="ghost" 
                  className="h-8 w-8"
                  onClick={() => setBrowserKey(prev => prev + 1)}
                  title="Voltar (Recarregar)"
                >
                  <ArrowLeft className="h-4 w-4" />
                </Button>
                <Button 
                  size="icon" 
                  variant="ghost" 
                  className="h-8 w-8"
                  disabled
                  title="Avançar"
                >
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <Button 
                  size="icon" 
                  variant="ghost" 
                  className="h-8 w-8"
                  onClick={() => setBrowserKey(prev => prev + 1)}
                  title="Recarregar página"
                >
                  <RefreshCw className="h-4 w-4" />
                </Button>
                <Button 
                  size="icon" 
                  variant="ghost" 
                  className="h-8 w-8"
                  onClick={() => navigateToUrl("https://www.google.com")}
                  title="Página inicial"
                >
                  <Home className="h-4 w-4" />
                </Button>
              </div>

              {/* Barra de URL */}
              <div className="flex-1 flex items-center gap-2">
                <div className="flex-1 relative">
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 flex items-center">
                    <Lock className="h-3 w-3 text-green-600" />
                  </div>
                  <Input
                    value={browserNavUrl || embeddedBrowserUrl}
                    onChange={(e) => setBrowserNavUrl(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && browserNavUrl.trim()) {
                        let url = browserNavUrl.trim();
                        if (!url.startsWith('http://') && !url.startsWith('https://')) {
                          url = 'https://' + url;
                        }
                        navigateToUrl(url);
                      }
                    }}
                    placeholder="Digite uma URL e pressione Enter"
                    className="pl-8 h-8 text-sm font-mono bg-muted/50"
                  />
                </div>
                <Button 
                  size="sm"
                  variant="secondary"
                  className="h-8 gap-1"
                  onClick={() => {
                    if (browserNavUrl.trim()) {
                      let url = browserNavUrl.trim();
                      if (!url.startsWith('http://') && !url.startsWith('https://')) {
                        url = 'https://' + url;
                      }
                      navigateToUrl(url);
                    }
                  }}
                >
                  <Globe className="h-3 w-3" />
                  Ir
                </Button>

                {/* Bookmark button */}
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8"
                  onClick={addBookmark}
                  title={isCurrentUrlBookmarked() ? "Remover dos favoritos" : "Adicionar aos favoritos"}
                >
                  {isCurrentUrlBookmarked() ? (
                    <Star className="h-4 w-4 fill-yellow-500 text-yellow-500" />
                  ) : (
                    <Star className="h-4 w-4" />
                  )}
                </Button>

                {/* Bookmarks dropdown */}
                <div className="relative">
                  <Button
                    size="icon"
                    variant={showBookmarksPanel ? "secondary" : "ghost"}
                    className="h-8 w-8"
                    onClick={() => {
                      setShowBookmarksPanel(!showBookmarksPanel);
                      setShowHistoryPanel(false);
                    }}
                    title="Favoritos"
                  >
                    <Bookmark className="h-4 w-4" />
                  </Button>
                  {showBookmarksPanel && (
                    <div className="absolute right-0 top-10 z-50 w-80 bg-popover border rounded-lg shadow-lg">
                      <div className="p-3 border-b flex items-center justify-between">
                        <span className="font-medium text-sm">Favoritos ({browserBookmarks.length})</span>
                        <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={() => setShowBookmarksPanel(false)}>
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                      <ScrollArea className="max-h-64">
                        {browserBookmarks.length === 0 ? (
                          <p className="p-3 text-sm text-muted-foreground text-center">Nenhum favorito salvo</p>
                        ) : (
                          <div className="p-1">
                            {browserBookmarks.map((bookmark, idx) => (
                              <div
                                key={idx}
                                className="flex items-center gap-2 p-2 hover:bg-muted rounded cursor-pointer group"
                              >
                                <img 
                                  src={bookmark.favicon || `https://www.google.com/s2/favicons?domain=${new URL(bookmark.url).hostname}&sz=16`} 
                                  alt="" 
                                  className="w-4 h-4"
                                  onError={(e) => e.currentTarget.style.display = 'none'}
                                />
                                <div 
                                  className="flex-1 min-w-0"
                                  onClick={() => navigateToUrl(bookmark.url)}
                                >
                                  <p className="text-sm font-medium truncate">{bookmark.title}</p>
                                  <p className="text-xs text-muted-foreground truncate">{bookmark.url}</p>
                                </div>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-6 w-6 opacity-0 group-hover:opacity-100"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    removeBookmark(bookmark.url);
                                  }}
                                >
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              </div>
                            ))}
                          </div>
                        )}
                      </ScrollArea>
                    </div>
                  )}
                </div>

                {/* History dropdown */}
                <div className="relative">
                  <Button
                    size="icon"
                    variant={showHistoryPanel ? "secondary" : "ghost"}
                    className="h-8 w-8"
                    onClick={() => {
                      setShowHistoryPanel(!showHistoryPanel);
                      setShowBookmarksPanel(false);
                    }}
                    title="Histórico"
                  >
                    <Clock className="h-4 w-4" />
                  </Button>
                  {showHistoryPanel && (
                    <div className="absolute right-0 top-10 z-50 w-80 bg-popover border rounded-lg shadow-lg">
                      <div className="p-3 border-b flex items-center justify-between">
                        <span className="font-medium text-sm">Histórico ({browserHistory.length})</span>
                        <div className="flex items-center gap-1">
                          {browserHistory.length > 0 && (
                            <Button size="sm" variant="ghost" className="h-6 text-xs px-2" onClick={clearHistory}>
                              Limpar
                            </Button>
                          )}
                          <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={() => setShowHistoryPanel(false)}>
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                      <ScrollArea className="max-h-64">
                        {browserHistory.length === 0 ? (
                          <p className="p-3 text-sm text-muted-foreground text-center">Nenhum histórico</p>
                        ) : (
                          <div className="p-1">
                            {browserHistory.map((entry, idx) => (
                              <div
                                key={idx}
                                className="flex items-center gap-2 p-2 hover:bg-muted rounded cursor-pointer"
                                onClick={() => navigateToUrl(entry.url)}
                              >
                                <img 
                                  src={`https://www.google.com/s2/favicons?domain=${new URL(entry.url).hostname}&sz=16`} 
                                  alt="" 
                                  className="w-4 h-4"
                                  onError={(e) => e.currentTarget.style.display = 'none'}
                                />
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm truncate">{entry.url}</p>
                                  <p className="text-xs text-muted-foreground">
                                    {new Date(entry.visitedAt).toLocaleString('pt-BR', { 
                                      day: '2-digit', 
                                      month: '2-digit',
                                      hour: '2-digit',
                                      minute: '2-digit'
                                    })}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </ScrollArea>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Área do navegador */}
            <div className="flex-1 bg-white relative" onClick={() => { setShowBookmarksPanel(false); setShowHistoryPanel(false); }}>
              {embeddedBrowserUrl && (
                <iframe
                  key={browserKey}
                  src={embeddedBrowserUrl}
                  className="w-full h-full border-0"
                  title="Navegador Virtual Hyperbrowser"
                  sandbox="allow-same-origin allow-scripts allow-popups allow-forms allow-modals allow-top-navigation"
                  allow="clipboard-read; clipboard-write"
                />
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
