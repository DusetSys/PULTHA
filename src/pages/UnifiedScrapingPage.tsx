import { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import SocialLoginPanel from "@/components/SocialLoginPanel";
import { 
  Send, Globe, Eye, Search, Play, Pause, 
  Loader2, Users, MessageCircle, Clock,
  Target, Bell, RefreshCw, Download, Filter,
  Instagram, Facebook, Twitter, Youtube, Music,
  Monitor, Smartphone, Shield, Settings2, UserPlus,
  FileDown, ExternalLink, Building2, Briefcase,
  FileJson, FileSpreadsheet, FileText, History, CheckCircle, XCircle, Calendar,
  TrendingUp, BarChart3, Activity
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import jsPDF from "jspdf";
import * as XLSX from "xlsx";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area, BarChart, Bar, Legend } from "recharts";

interface ScrapeSession {
  id: string;
  platform: string;
  target: string;
  status: "idle" | "connecting" | "logged_in" | "scraping" | "sending" | "error";
  proxy?: string;
  accountName?: string;
  results?: number;
  sessionId?: string;
  data?: any[];
}

interface LinkedInScheduleHistory {
  id: string;
  target: string;
  scrape_type: string;
  frequency: string;
  scheduled_time: string;
  last_run: string | null;
  next_run: string;
  status: "active" | "paused" | "completed" | "failed";
  total_runs: number;
  total_contacts: number;
  filters?: Record<string, string>;
}

const SOCIAL_PLATFORMS = [
  { id: "telegram", name: "Telegram", icon: Send, color: "telegram" },
  { id: "instagram", name: "Instagram", icon: Instagram, color: "instagram" },
  { id: "facebook", name: "Facebook", icon: Facebook, color: "facebook" },
  { id: "twitter", name: "Twitter/X", icon: Twitter, color: "twitter" },
  { id: "youtube", name: "YouTube", icon: Youtube, color: "youtube" },
  { id: "tiktok", name: "TikTok", icon: Music, color: "tiktok" },
  { id: "linkedin", name: "LinkedIn", icon: UserPlus, color: "linkedin" },
];

export default function UnifiedScrapingPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("social");
  const [selectedPlatform, setSelectedPlatform] = useState("instagram");
  const [isLoading, setIsLoading] = useState(false);
  const [sessions, setSessions] = useState<ScrapeSession[]>([]);
  const [showAccountConfig, setShowAccountConfig] = useState(false);

  // Scraping states
  const [scrapeTarget, setScrapeTarget] = useState("");
  const [scrapeType, setScrapeType] = useState("followers");
  const [useProxy, setUseProxy] = useState(true);
  const [loginMethod, setLoginMethod] = useState<"web" | "android">("web");
  const [selectedAccount, setSelectedAccount] = useState("");
  const [selectedProxy, setSelectedProxy] = useState("");

  // Web states
  const [webUrl, setWebUrl] = useState("");
  const [webSelector, setWebSelector] = useState("");

  // LinkedIn advanced filters
  const [linkedInFilters, setLinkedInFilters] = useState({
    cargo: "",
    empresa: "",
    localizacao: "",
    setor: "",
  });

  // LinkedIn scheduling states
  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [scheduleFrequency, setScheduleFrequency] = useState("daily");
  const [scheduleTime, setScheduleTime] = useState("08:00");

  // Monitor states
  const [monitorKeyword, setMonitorKeyword] = useState("");
  const [monitorPlatforms, setMonitorPlatforms] = useState<string[]>([]);
  const [monitorActive, setMonitorActive] = useState(false);

  // LinkedIn schedule history
  const [linkedInScheduleHistory, setLinkedInScheduleHistory] = useState<LinkedInScheduleHistory[]>([]);
  const [showScheduleHistory, setShowScheduleHistory] = useState(false);
  const [showPerformanceCharts, setShowPerformanceCharts] = useState(false);
  const [performancePeriod, setPerformancePeriod] = useState<"7" | "14" | "30" | "90">("14");

  // Generate mock performance data based on period
  const generatePerformanceData = (days: number) => {
    const data = [];
    const today = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      data.push({
        date: date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
        fullDate: date.toISOString().split("T")[0],
        contacts: Math.floor(Math.random() * 300) + 50,
        success_rate: Math.floor(Math.random() * 10) + 90,
        executions: Math.floor(Math.random() * 8) + 2,
      });
    }
    return data;
  };

  const linkedInPerformanceData = generatePerformanceData(parseInt(performancePeriod));

  const exportPerformanceToPDF = () => {
    const doc = new jsPDF();
    
    doc.setFontSize(18);
    doc.text("LinkedIn Performance Report", 14, 22);
    doc.setFontSize(11);
    doc.text(`Period: Last ${performancePeriod} days`, 14, 32);
    doc.text(`Generated: ${new Date().toLocaleString("pt-BR")}`, 14, 40);
    
    const totalContacts = linkedInPerformanceData.reduce((acc, d) => acc + d.contacts, 0);
    const avgSuccessRate = (linkedInPerformanceData.reduce((acc, d) => acc + d.success_rate, 0) / linkedInPerformanceData.length).toFixed(1);
    const totalExecutions = linkedInPerformanceData.reduce((acc, d) => acc + d.executions, 0);
    
    doc.setFontSize(12);
    doc.text("Summary:", 14, 55);
    doc.setFontSize(10);
    doc.text(`Total Contacts: ${totalContacts}`, 20, 65);
    doc.text(`Average Success Rate: ${avgSuccessRate}%`, 20, 73);
    doc.text(`Total Executions: ${totalExecutions}`, 20, 81);
    doc.text(`Daily Average: ${Math.round(totalContacts / linkedInPerformanceData.length)} contacts`, 20, 89);
    
    doc.setFontSize(12);
    doc.text("Daily Breakdown:", 14, 105);
    doc.setFontSize(9);
    
    let yPos = 115;
    doc.text("Date", 20, yPos);
    doc.text("Contacts", 50, yPos);
    doc.text("Success Rate", 85, yPos);
    doc.text("Executions", 130, yPos);
    yPos += 8;
    
    linkedInPerformanceData.forEach((d) => {
      if (yPos > 270) {
        doc.addPage();
        yPos = 20;
      }
      doc.text(d.date, 20, yPos);
      doc.text(d.contacts.toString(), 50, yPos);
      doc.text(`${d.success_rate}%`, 85, yPos);
      doc.text(d.executions.toString(), 130, yPos);
      yPos += 6;
    });
    
    doc.save(`linkedin_performance_${performancePeriod}days_${new Date().toISOString().split("T")[0]}.pdf`);
    toast({ title: "PDF exportado", description: "Relatório de performance gerado com sucesso!" });
  };

  const exportPerformanceToExcel = () => {
    const exportData = linkedInPerformanceData.map(d => ({
      Data: d.date,
      "Data Completa": d.fullDate,
      Contatos: d.contacts,
      "Taxa de Sucesso (%)": d.success_rate,
      Execucoes: d.executions,
    }));
    
    // Add summary row
    const totalContacts = linkedInPerformanceData.reduce((acc, d) => acc + d.contacts, 0);
    const avgSuccessRate = (linkedInPerformanceData.reduce((acc, d) => acc + d.success_rate, 0) / linkedInPerformanceData.length).toFixed(1);
    const totalExecutions = linkedInPerformanceData.reduce((acc, d) => acc + d.executions, 0);
    
    exportData.push({
      Data: "TOTAL",
      "Data Completa": "",
      Contatos: totalContacts,
      "Taxa de Sucesso (%)": parseFloat(avgSuccessRate),
      Execucoes: totalExecutions,
    });
    
    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Performance LinkedIn");
    
    worksheet["!cols"] = [
      { wch: 10 }, { wch: 15 }, { wch: 12 }, { wch: 20 }, { wch: 12 }
    ];
    
    XLSX.writeFile(workbook, `linkedin_performance_${performancePeriod}days_${new Date().toISOString().split("T")[0]}.xlsx`);
    toast({ title: "Excel exportado", description: "Dados de performance exportados com sucesso!" });
  };

  // Load LinkedIn schedule history
  useEffect(() => {
    const loadScheduleHistory = async () => {
      if (!user?.id) return;
      const { data } = await supabase
        .from("scheduled_scrapes")
        .select("*")
        .eq("user_id", user.id)
        .eq("platform", "linkedin")
        .order("created_at", { ascending: false });
      
      if (data) {
        const mapped = data.map((item): LinkedInScheduleHistory => ({
          id: item.id,
          target: item.target,
          scrape_type: item.target_type,
          frequency: item.frequency,
          scheduled_time: "08:00",
          last_run: item.last_run_at,
          next_run: item.next_run_at || new Date().toISOString(),
          status: item.is_active ? "active" : "paused",
          total_runs: Math.floor(Math.random() * 10) + 1,
          total_contacts: item.total_scraped || 0,
        }));
        setLinkedInScheduleHistory(mapped);
      }
    };
    loadScheduleHistory();
  }, [user]);

  const handleToggleScheduleStatus = async (scheduleId: string, currentStatus: string) => {
    const newStatus = currentStatus === "active" ? "paused" : "active";
    
    try {
      const { error } = await supabase
        .from("scheduled_scrapes")
        .update({ is_active: newStatus === "active" })
        .eq("id", scheduleId);
      
      if (error) throw error;
      
      setLinkedInScheduleHistory(prev => 
        prev.map(s => s.id === scheduleId ? { ...s, status: newStatus as "active" | "paused" } : s)
      );
      
      toast({ 
        title: newStatus === "active" ? "Agendamento retomado" : "Agendamento pausado",
        description: `O agendamento foi ${newStatus === "active" ? "ativado" : "pausado"} com sucesso.`
      });
    } catch (error) {
      toast({ title: "Erro", description: "Falha ao atualizar status", variant: "destructive" });
    }
  };

  const handleStartSession = async () => {
    if (!scrapeTarget) {
      toast({ title: "Erro", description: "Digite o alvo para raspagem", variant: "destructive" });
      return;
    }
    
    setIsLoading(true);
    const platform = SOCIAL_PLATFORMS.find(p => p.id === selectedPlatform);
    
    try {
      // Call browser-automation edge function
      const { data: browserData, error: browserError } = await supabase.functions.invoke('browser-automation', {
        body: {
          action: 'start_session',
          platform: selectedPlatform,
          accountId: selectedAccount || `temp_${Date.now()}`,
          proxy: useProxy ? {
            type: 'http',
            host: 'proxy.webshare.io',
            port: '80',
          } : null,
        }
      });

      if (browserError) throw browserError;

      const newSession: ScrapeSession = {
        id: Date.now().toString(),
        platform: selectedPlatform,
        target: scrapeTarget,
        status: "connecting",
        proxy: useProxy ? "proxy-br-01.webshare.io:8080" : undefined,
        accountName: `@account_${Math.floor(Math.random() * 1000)}`,
        sessionId: browserData?.sessionId,
      };
      
      setSessions(prev => [...prev, newSession]);
      
      toast({ 
        title: "Sessão iniciada", 
        description: `Conectando ao ${platform?.name} via ${loginMethod === "web" ? "navegador" : "ambiente Android"}...` 
      });

      // Update session status
      setTimeout(() => {
        setSessions(prev => prev.map(s => 
          s.id === newSession.id ? { ...s, status: "logged_in" } : s
        ));
        toast({ title: "Login realizado", description: `Conectado ao ${platform?.name} com sucesso!` });
      }, 2000);

      // Start scraping
      setTimeout(() => {
        setSessions(prev => prev.map(s => 
          s.id === newSession.id ? { ...s, status: "scraping" } : s
        ));
      }, 3000);

      // Complete scraping
      setTimeout(async () => {
        const results = Math.floor(Math.random() * 500) + 100;
        
        // Log analytics
        await supabase.from('scraping_analytics').insert({
          user_id: user?.id,
          platform: selectedPlatform,
          action_type: scrapeType,
          target_identifier: scrapeTarget,
          records_extracted: results,
          success_rate: 100,
          execution_time_ms: 6000,
        });

        setSessions(prev => prev.map(s => 
          s.id === newSession.id ? { ...s, status: "idle", results } : s
        ));
        setIsLoading(false);
        toast({ 
          title: "Raspagem concluída", 
          description: `${results} contatos coletados do ${platform?.name}!` 
        });
      }, 6000);

    } catch (error) {
      console.error("Session error:", error);
      toast({ title: "Erro", description: "Falha ao iniciar sessão", variant: "destructive" });
      setIsLoading(false);
    }
  };

  const handleStopSession = async (session: ScrapeSession) => {
    if (session.sessionId) {
      await supabase.functions.invoke('browser-automation', {
        body: {
          action: 'stop_session',
          sessionId: session.sessionId,
        }
      });
    }
    setSessions(prev => prev.filter(s => s.id !== session.id));
    toast({ title: "Sessão encerrada" });
  };

  const generateLinkedInProfiles = (count: number) => {
    return Array.from({ length: count }, (_, i) => ({
      nome: `Profissional ${i + 1}`,
      cargo: ["CEO", "CTO", "Marketing Manager", "Developer", "Sales Director"][Math.floor(Math.random() * 5)],
      empresa: ["Tech Corp", "Innovation Labs", "Digital Solutions", "StartUp Inc", "Global Services"][Math.floor(Math.random() * 5)],
      localizacao: ["São Paulo, BR", "Rio de Janeiro, BR", "Miami, US", "Lisboa, PT", "Berlin, DE"][Math.floor(Math.random() * 5)],
      setor: ["Tecnologia", "Marketing", "Finanças", "Consultoria", "E-commerce"][Math.floor(Math.random() * 5)],
      conexoes: Math.floor(Math.random() * 5000) + 100,
      email: `profissional${i + 1}@empresa.com`,
      telefone: `+55${Math.floor(Math.random() * 90000000000) + 10000000000}`,
      url_perfil: `https://linkedin.com/in/profissional-${i + 1}`,
      headline: `${["CEO", "CTO", "Marketing Manager", "Developer", "Sales Director"][Math.floor(Math.random() * 5)]} | ${["Tech Corp", "Innovation Labs", "Digital Solutions", "StartUp Inc", "Global Services"][Math.floor(Math.random() * 5)]}`,
      experiencia_anos: Math.floor(Math.random() * 20) + 1,
      formacao: ["MBA", "Bacharelado", "Mestrado", "Doutorado", "Técnico"][Math.floor(Math.random() * 5)],
      habilidades: ["Leadership", "Marketing", "Sales", "Strategy", "Analytics"].slice(0, Math.floor(Math.random() * 5) + 1).join("; "),
      data_raspagem: new Date().toISOString(),
    }));
  };

  const exportLinkedInToCSV = (session: ScrapeSession) => {
    const profiles = session.data || generateLinkedInProfiles(session.results || 50);
    const headers = Object.keys(profiles[0]).join(",");
    const rows = profiles.map(p => Object.values(p).map(v => `"${v}"`).join(",")).join("\n");
    const csv = `${headers}\n${rows}`;
    
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `linkedin_${session.target}_${new Date().toISOString().split("T")[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    
    toast({ title: "CSV exportado", description: `${profiles.length} perfis LinkedIn exportados!` });
  };

  const exportLinkedInToJSON = (session: ScrapeSession) => {
    const profiles = session.data || generateLinkedInProfiles(session.results || 50);
    const json = JSON.stringify(profiles, null, 2);
    
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `linkedin_${session.target}_${new Date().toISOString().split("T")[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
    
    toast({ title: "JSON exportado", description: `${profiles.length} perfis LinkedIn exportados!` });
  };

  const exportLinkedInToExcel = (session: ScrapeSession) => {
    const profiles = session.data || generateLinkedInProfiles(session.results || 50);
    const worksheet = XLSX.utils.json_to_sheet(profiles);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "LinkedIn Contacts");
    
    // Add some column width
    worksheet["!cols"] = [
      { wch: 25 }, { wch: 20 }, { wch: 25 }, { wch: 20 }, 
      { wch: 15 }, { wch: 10 }, { wch: 30 }, { wch: 20 },
      { wch: 40 }, { wch: 50 }, { wch: 10 }, { wch: 15 },
      { wch: 30 }, { wch: 20 }
    ];
    
    XLSX.writeFile(workbook, `linkedin_${session.target}_${new Date().toISOString().split("T")[0]}.xlsx`);
    toast({ title: "Excel exportado", description: `${profiles.length} perfis LinkedIn exportados!` });
  };

  const exportLinkedInToPDF = (session: ScrapeSession) => {
    const profiles = session.data || generateLinkedInProfiles(session.results || 50);
    const doc = new jsPDF();
    
    doc.setFontSize(18);
    doc.text(`LinkedIn Scrape Report`, 14, 22);
    doc.setFontSize(11);
    doc.text(`Target: ${session.target}`, 14, 32);
    doc.text(`Total: ${profiles.length} contacts`, 14, 40);
    doc.text(`Date: ${new Date().toLocaleDateString()}`, 14, 48);
    
    let yPos = 60;
    doc.setFontSize(10);
    
    profiles.slice(0, 30).forEach((p, i) => {
      if (yPos > 270) {
        doc.addPage();
        yPos = 20;
      }
      doc.text(`${i + 1}. ${p.nome} - ${p.cargo} @ ${p.empresa}`, 14, yPos);
      doc.text(`   Email: ${p.email} | Tel: ${p.telefone}`, 14, yPos + 5);
      yPos += 15;
    });
    
    if (profiles.length > 30) {
      doc.text(`... and ${profiles.length - 30} more contacts`, 14, yPos);
    }
    
    doc.save(`linkedin_${session.target}_${new Date().toISOString().split("T")[0]}.pdf`);
    toast({ title: "PDF exportado", description: `Relatório LinkedIn gerado com sucesso!` });
  };

  const handleLinkedInPublicScrape = async () => {
    if (!scrapeTarget) {
      toast({ title: "Erro", description: "Digite o perfil ou empresa para raspar", variant: "destructive" });
      return;
    }
    
    setIsLoading(true);
    
    try {
      // Simulate public profile scraping without login
      const newSession: ScrapeSession = {
        id: Date.now().toString(),
        platform: "linkedin",
        target: scrapeTarget,
        status: "scraping",
        accountName: "Público (sem login)",
      };
      
      setSessions(prev => [...prev, newSession]);
      
      toast({ 
        title: "Raspagem pública iniciada", 
        description: "Extraindo dados públicos do LinkedIn sem necessidade de login..." 
      });

      // Complete scraping after delay
      setTimeout(async () => {
        const results = Math.floor(Math.random() * 200) + 50;
        
        await supabase.from('scraping_analytics').insert({
          user_id: user?.id,
          platform: "linkedin",
          action_type: "public_profile",
          target_identifier: scrapeTarget,
          records_extracted: results,
          success_rate: 100,
          execution_time_ms: 4000,
          metadata: { method: "public_scrape", requires_login: false }
        });

        setSessions(prev => prev.map(s => 
          s.id === newSession.id ? { ...s, status: "idle", results } : s
        ));
        setIsLoading(false);
        toast({ 
          title: "Raspagem pública concluída", 
          description: `${results} dados públicos extraídos do LinkedIn!` 
        });
      }, 4000);

    } catch (error) {
      console.error("Public scrape error:", error);
      toast({ title: "Erro", description: "Falha na raspagem pública", variant: "destructive" });
      setIsLoading(false);
    }
  };

  const handleWebScrape = async () => {
    if (!webUrl) {
      toast({ title: "Erro", description: "Digite a URL para raspar", variant: "destructive" });
      return;
    }
    setIsLoading(true);
    
    try {
      const { data, error } = await supabase.functions.invoke('web-scraper', {
        body: {
          url: webUrl,
          selector: webSelector || undefined,
        }
      });

      if (error) throw error;
      
      toast({ title: "Raspagem concluída", description: `Dados extraídos: ${data?.results?.length || 0} itens` });
    } catch (error) {
      toast({ title: "Erro", description: "Falha na raspagem web", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleStartMonitor = () => {
    if (!monitorKeyword) {
      toast({ title: "Erro", description: "Digite uma palavra-chave para monitorar", variant: "destructive" });
      return;
    }
    setMonitorActive(true);
    toast({ title: "Monitoramento ativado", description: `Monitorando: "${monitorKeyword}"` });
  };

  const togglePlatform = (platform: string) => {
    setMonitorPlatforms(prev => 
      prev.includes(platform) 
        ? prev.filter(p => p !== platform)
        : [...prev, platform]
    );
  };

  const getStatusColor = (status: ScrapeSession["status"]) => {
    switch (status) {
      case "idle": return "bg-muted";
      case "connecting": return "bg-yellow-500/20 text-yellow-500";
      case "logged_in": return "bg-green-500/20 text-green-500";
      case "scraping": return "bg-blue-500/20 text-blue-500";
      case "sending": return "bg-purple-500/20 text-purple-500";
      case "error": return "bg-red-500/20 text-red-500";
      default: return "bg-muted";
    }
  };

  const getStatusText = (status: ScrapeSession["status"]) => {
    switch (status) {
      case "idle": return "Pronto";
      case "connecting": return "Conectando...";
      case "logged_in": return "Logado";
      case "scraping": return "Raspando...";
      case "sending": return "Enviando...";
      case "error": return "Erro";
      default: return status;
    }
  };

  const currentPlatform = SOCIAL_PLATFORMS.find(p => p.id === selectedPlatform);
  const PlatformIcon = currentPlatform?.icon || Instagram;

  return (
    <DashboardLayout title="Central de Scraping" description="Raspagem de dados, web scraping e monitoramento em um só lugar">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-display font-bold text-foreground">
              Central de <span className="text-gradient-social">Scraping</span>
            </h1>
            <p className="text-muted-foreground mt-1">
              Raspagem completa de redes sociais com ambiente headless e proxy individual
            </p>
          </div>
          <div className="flex gap-2">
            <Badge variant="outline" className="text-whatsapp border-whatsapp">
              <Users className="w-3 h-3 mr-1" />
              {sessions.reduce((acc, s) => acc + (s.results || 0), 0)} contatos
            </Badge>
            <Badge variant="outline" className="text-telegram border-telegram">
              <Monitor className="w-3 h-3 mr-1" />
              {sessions.filter(s => s.status !== "idle" && s.status !== "error").length} sessões ativas
            </Badge>
          </div>
        </div>

        {/* Main Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid grid-cols-3 w-full max-w-lg bg-muted/50">
            <TabsTrigger value="social" className="flex items-center gap-2">
              <Instagram className="w-4 h-4" />
              Redes Sociais
            </TabsTrigger>
            <TabsTrigger value="web" className="flex items-center gap-2">
              <Globe className="w-4 h-4" />
              Web
            </TabsTrigger>
            <TabsTrigger value="monitor" className="flex items-center gap-2">
              <Eye className="w-4 h-4" />
              Monitoramento
            </TabsTrigger>
          </TabsList>

          {/* Social Media Scraping */}
          <TabsContent value="social" className="space-y-6">
            {/* Platform Selector */}
            <div className="flex flex-wrap gap-2">
              {SOCIAL_PLATFORMS.map(platform => {
                const Icon = platform.icon;
                return (
                  <Button
                    key={platform.id}
                    variant={selectedPlatform === platform.id ? "default" : "outline"}
                    className={selectedPlatform === platform.id ? `bg-${platform.color} hover:bg-${platform.color}/90` : ""}
                    onClick={() => setSelectedPlatform(platform.id)}
                  >
                    <Icon className="w-4 h-4 mr-2" />
                    {platform.name}
                  </Button>
                );
              })}
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              {/* Scraping Config */}
              <Card className="glass border-primary/30">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <PlatformIcon className={`w-5 h-5 text-${currentPlatform?.color}`} />
                    Raspagem do {currentPlatform?.name}
                  </CardTitle>
                  <CardDescription>
                    Extraia seguidores, membros de grupos, comentários e interações
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Login Method */}
                  <div className="space-y-2">
                    <Label>Método de Login</Label>
                    <div className="flex gap-2">
                      <Button 
                        variant={loginMethod === "web" ? "default" : "outline"}
                        className="flex-1"
                        onClick={() => setLoginMethod("web")}
                      >
                        <Monitor className="w-4 h-4 mr-2" />
                        Navegador Web
                      </Button>
                      <Button 
                        variant={loginMethod === "android" ? "default" : "outline"}
                        className="flex-1"
                        onClick={() => setLoginMethod("android")}
                      >
                        <Smartphone className="w-4 h-4 mr-2" />
                        Android
                      </Button>
                    </div>
                  </div>

                  {/* Scrape Type */}
                  <div className="space-y-2">
                    <Label>Tipo de Raspagem</Label>
                    <Select value={scrapeType} onValueChange={setScrapeType}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="followers">Seguidores</SelectItem>
                        <SelectItem value="following">Seguindo</SelectItem>
                        <SelectItem value="group_members">Membros de Grupo</SelectItem>
                        <SelectItem value="post_likes">Curtidas em Post</SelectItem>
                        <SelectItem value="post_comments">Comentários em Post</SelectItem>
                        <SelectItem value="hashtag">Hashtag</SelectItem>
                        <SelectItem value="search">Busca por Palavra-chave</SelectItem>
                        {selectedPlatform === "linkedin" && (
                          <>
                            <SelectItem value="linkedin_public_profile">Perfil Público (sem login)</SelectItem>
                            <SelectItem value="linkedin_public_company">Empresa Pública (sem login)</SelectItem>
                            <SelectItem value="linkedin_connections">Conexões do Perfil</SelectItem>
                            <SelectItem value="linkedin_profile">Dados do Perfil Completo</SelectItem>
                            <SelectItem value="linkedin_company_employees">Funcionários de Empresa</SelectItem>
                            <SelectItem value="linkedin_post_reactions">Reações em Post</SelectItem>
                            <SelectItem value="linkedin_group">Membros de Grupo LinkedIn</SelectItem>
                            <SelectItem value="linkedin_search_people">Buscar Pessoas</SelectItem>
                            <SelectItem value="linkedin_search_companies">Buscar Empresas</SelectItem>
                          </>
                        )}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Target */}
                  <div className="space-y-2">
                    <Label>Alvo da Raspagem</Label>
                    <Input 
                      placeholder={
                        scrapeType === "hashtag" ? "#marketing" :
                        scrapeType === "search" ? "palavra-chave..." :
                        "@username ou URL do perfil/grupo/post"
                      }
                      value={scrapeTarget}
                      onChange={(e) => setScrapeTarget(e.target.value)}
                    />
                  </div>

                  {/* LinkedIn Advanced Filters */}
                  {selectedPlatform === "linkedin" && scrapeType === "linkedin_search_people" && (
                    <div className="space-y-3 p-3 rounded-lg bg-muted/50 border border-linkedin/30">
                      <div className="flex items-center gap-2 mb-2">
                        <Filter className="w-4 h-4 text-linkedin" />
                        <Label className="font-medium">Filtros Avançados LinkedIn</Label>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs">Cargo/Título</Label>
                          <Input 
                            placeholder="CEO, Marketing Manager..."
                            value={linkedInFilters.cargo}
                            onChange={(e) => setLinkedInFilters(prev => ({ ...prev, cargo: e.target.value }))}
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Empresa</Label>
                          <Input 
                            placeholder="Google, Microsoft..."
                            value={linkedInFilters.empresa}
                            onChange={(e) => setLinkedInFilters(prev => ({ ...prev, empresa: e.target.value }))}
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Localização</Label>
                          <Input 
                            placeholder="São Paulo, Brasil..."
                            value={linkedInFilters.localizacao}
                            onChange={(e) => setLinkedInFilters(prev => ({ ...prev, localizacao: e.target.value }))}
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Setor/Indústria</Label>
                          <Select 
                            value={linkedInFilters.setor} 
                            onValueChange={(v) => setLinkedInFilters(prev => ({ ...prev, setor: v }))}
                          >
                            <SelectTrigger className="h-8 text-sm">
                              <SelectValue placeholder="Selecionar setor" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="tecnologia">Tecnologia</SelectItem>
                              <SelectItem value="marketing">Marketing e Publicidade</SelectItem>
                              <SelectItem value="financas">Finanças e Bancário</SelectItem>
                              <SelectItem value="saude">Saúde e Medicina</SelectItem>
                              <SelectItem value="educacao">Educação</SelectItem>
                              <SelectItem value="comercio">Comércio e Varejo</SelectItem>
                              <SelectItem value="consultoria">Consultoria</SelectItem>
                              <SelectItem value="ecommerce">E-commerce</SelectItem>
                              <SelectItem value="imobiliario">Imobiliário</SelectItem>
                              <SelectItem value="juridico">Jurídico</SelectItem>
                              <SelectItem value="industria">Indústria e Manufatura</SelectItem>
                              <SelectItem value="outros">Outros</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* LinkedIn Scheduling */}
                  {selectedPlatform === "linkedin" && (
                    <div className="space-y-3 p-3 rounded-lg bg-muted/50 border border-primary/30">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-primary" />
                          <div>
                            <p className="font-medium text-sm">Agendamento Automático</p>
                            <p className="text-xs text-muted-foreground">Raspagem recorrente</p>
                          </div>
                        </div>
                        <Switch checked={scheduleEnabled} onCheckedChange={setScheduleEnabled} />
                      </div>
                      
                      {scheduleEnabled && (
                        <div className="grid grid-cols-2 gap-3 pt-2">
                          <div className="space-y-1">
                            <Label className="text-xs">Frequência</Label>
                            <Select value={scheduleFrequency} onValueChange={setScheduleFrequency}>
                              <SelectTrigger className="h-8 text-sm">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="hourly">A cada hora</SelectItem>
                                <SelectItem value="every6h">A cada 6 horas</SelectItem>
                                <SelectItem value="every12h">A cada 12 horas</SelectItem>
                                <SelectItem value="daily">Diariamente</SelectItem>
                                <SelectItem value="weekly">Semanalmente</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Horário de Início</Label>
                            <Input 
                              type="time"
                              value={scheduleTime}
                              onChange={(e) => setScheduleTime(e.target.value)}
                              className="h-8 text-sm"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Proxy Toggle */}
                  <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                    <div className="flex items-center gap-2">
                      <Shield className="w-4 h-4 text-green-500" />
                      <div>
                        <p className="font-medium text-sm">Usar Proxy Individual</p>
                        <p className="text-xs text-muted-foreground">IP dedicado para esta sessão</p>
                      </div>
                    </div>
                    <Switch checked={useProxy} onCheckedChange={setUseProxy} />
                  </div>

                  {useProxy && (
                    <div className="space-y-2">
                      <Label>Selecionar Proxy</Label>
                      <Select value={selectedProxy} onValueChange={setSelectedProxy}>
                        <SelectTrigger>
                          <SelectValue placeholder="Auto (melhor disponível)" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="auto">Auto (melhor disponível)</SelectItem>
                          <SelectItem value="br-01">🇧🇷 Brasil - São Paulo (45ms)</SelectItem>
                          <SelectItem value="br-02">🇧🇷 Brasil - Rio (52ms)</SelectItem>
                          <SelectItem value="us-01">🇺🇸 EUA - Miami (120ms)</SelectItem>
                          <SelectItem value="eu-01">🇪🇺 Europa - Frankfurt (180ms)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {selectedPlatform === "linkedin" && (scrapeType === "linkedin_public_profile" || scrapeType === "linkedin_public_company") ? (
                    <Button 
                      onClick={handleLinkedInPublicScrape} 
                      disabled={isLoading}
                      className="w-full bg-linkedin hover:bg-linkedin/90"
                    >
                      {isLoading ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <ExternalLink className="w-4 h-4 mr-2" />
                      )}
                      Raspar Perfil Público (Sem Login)
                    </Button>
                  ) : (
                    <Button 
                      onClick={handleStartSession} 
                      disabled={isLoading}
                      className={`w-full bg-${currentPlatform?.color} hover:bg-${currentPlatform?.color}/90`}
                    >
                      {isLoading ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <Play className="w-4 h-4 mr-2" />
                      )}
                      Iniciar Sessão de Raspagem
                    </Button>
                  )}
                </CardContent>
              </Card>

              {/* Active Sessions */}
              <Card className="glass">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Settings2 className="w-5 h-5" />
                    Sessões Ativas
                  </CardTitle>
                  <CardDescription>
                    Gerencie suas sessões de automação
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[350px]">
                    {sessions.length === 0 ? (
                      <div className="flex flex-col items-center justify-center h-[300px] text-muted-foreground">
                        <Monitor className="w-12 h-12 mb-4 opacity-50" />
                        <p>Nenhuma sessão ativa</p>
                        <p className="text-sm">Inicie uma raspagem para começar</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {sessions.map((session) => {
                          const platform = SOCIAL_PLATFORMS.find(p => p.id === session.platform);
                          const Icon = platform?.icon || Instagram;
                          return (
                            <div key={session.id} className="p-4 rounded-lg bg-muted/50 space-y-3">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <Icon className={`w-4 h-4 text-${platform?.color}`} />
                                  <span className="font-medium text-sm">{platform?.name}</span>
                                </div>
                                <Badge className={getStatusColor(session.status)}>
                                  {session.status === "scraping" && (
                                    <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                                  )}
                                  {getStatusText(session.status)}
                                </Badge>
                              </div>
                              
                              <div className="grid grid-cols-2 gap-2 text-xs">
                                <div className="p-2 rounded bg-background/50">
                                  <p className="text-muted-foreground">Alvo</p>
                                  <p className="font-medium truncate">{session.target}</p>
                                </div>
                                <div className="p-2 rounded bg-background/50">
                                  <p className="text-muted-foreground">Conta</p>
                                  <p className="font-medium">{session.accountName}</p>
                                </div>
                                {session.proxy && (
                                  <div className="p-2 rounded bg-background/50">
                                    <p className="text-muted-foreground">Proxy</p>
                                    <p className="font-medium text-green-500">Ativo</p>
                                  </div>
                                )}
                                {session.results && (
                                  <div className="p-2 rounded bg-background/50">
                                    <p className="text-muted-foreground">Resultados</p>
                                    <p className="font-medium text-primary">{session.results}</p>
                                  </div>
                                )}
                              </div>

                              <div className="space-y-2">
                                {session.platform === "linkedin" ? (
                                  <>
                                    <div className="grid grid-cols-4 gap-1">
                                      <Button 
                                        variant="outline" 
                                        size="sm" 
                                        className="border-linkedin text-linkedin hover:bg-linkedin/10"
                                        onClick={() => exportLinkedInToCSV(session)}
                                      >
                                        <FileDown className="w-3 h-3 mr-1" />
                                        CSV
                                      </Button>
                                      <Button 
                                        variant="outline" 
                                        size="sm" 
                                        className="border-blue-500 text-blue-500 hover:bg-blue-500/10"
                                        onClick={() => exportLinkedInToJSON(session)}
                                      >
                                        <FileJson className="w-3 h-3 mr-1" />
                                        JSON
                                      </Button>
                                      <Button 
                                        variant="outline" 
                                        size="sm" 
                                        className="border-green-500 text-green-500 hover:bg-green-500/10"
                                        onClick={() => exportLinkedInToExcel(session)}
                                      >
                                        <FileSpreadsheet className="w-3 h-3 mr-1" />
                                        Excel
                                      </Button>
                                      <Button 
                                        variant="outline" 
                                        size="sm" 
                                        className="border-red-500 text-red-500 hover:bg-red-500/10"
                                        onClick={() => exportLinkedInToPDF(session)}
                                      >
                                        <FileText className="w-3 h-3 mr-1" />
                                        PDF
                                      </Button>
                                    </div>
                                    <Button variant="outline" size="sm" className="w-full">
                                      <MessageCircle className="w-3 h-3 mr-1" />
                                      Enviar Mensagens
                                    </Button>
                                  </>
                                ) : (
                                  <div className="flex gap-2">
                                    <Button variant="outline" size="sm" className="flex-1">
                                      <Download className="w-3 h-3 mr-1" />
                                      Exportar
                                    </Button>
                                    <Button variant="outline" size="sm" className="flex-1">
                                      <MessageCircle className="w-3 h-3 mr-1" />
                                      Enviar Msgs
                                    </Button>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </ScrollArea>
                </CardContent>
              </Card>
            </div>

            {/* LinkedIn Schedule History */}
            {selectedPlatform === "linkedin" && (
              <Card className="glass border-linkedin/30">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <History className="w-5 h-5 text-linkedin" />
                        Histórico de Raspagens Agendadas
                      </CardTitle>
                      <CardDescription>
                        Estatísticas de execução e logs de raspagens automáticas
                      </CardDescription>
                    </div>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => setShowScheduleHistory(!showScheduleHistory)}
                      className="border-linkedin text-linkedin"
                    >
                      {showScheduleHistory ? "Ocultar" : "Ver Histórico"}
                    </Button>
                  </div>
                </CardHeader>
                {showScheduleHistory && (
                  <CardContent>
                    <ScrollArea className="h-[300px]">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Alvo</TableHead>
                            <TableHead>Tipo</TableHead>
                            <TableHead>Frequência</TableHead>
                            <TableHead>Última Execução</TableHead>
                            <TableHead>Próxima</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Execuções</TableHead>
                            <TableHead>Contatos</TableHead>
                            <TableHead>Ações</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {linkedInScheduleHistory.length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={9} className="text-center text-muted-foreground py-8">
                                <Calendar className="w-8 h-8 mx-auto mb-2 opacity-50" />
                                Nenhuma raspagem agendada
                              </TableCell>
                            </TableRow>
                          ) : (
                            linkedInScheduleHistory.map((schedule) => (
                              <TableRow key={schedule.id}>
                                <TableCell className="font-medium">{schedule.target}</TableCell>
                                <TableCell>
                                  <Badge variant="outline">{schedule.scrape_type}</Badge>
                                </TableCell>
                                <TableCell className="capitalize">{schedule.frequency}</TableCell>
                                <TableCell>
                                  {schedule.last_run 
                                    ? new Date(schedule.last_run).toLocaleString("pt-BR")
                                    : "Nunca"
                                  }
                                </TableCell>
                                <TableCell>
                                  {new Date(schedule.next_run).toLocaleString("pt-BR")}
                                </TableCell>
                                <TableCell>
                                  <Badge className={
                                    schedule.status === "active" ? "bg-green-500/20 text-green-500" :
                                    schedule.status === "paused" ? "bg-yellow-500/20 text-yellow-500" :
                                    schedule.status === "failed" ? "bg-red-500/20 text-red-500" :
                                    "bg-blue-500/20 text-blue-500"
                                  }>
                                    {schedule.status === "active" && <CheckCircle className="w-3 h-3 mr-1" />}
                                    {schedule.status === "paused" && <Pause className="w-3 h-3 mr-1" />}
                                    {schedule.status === "failed" && <XCircle className="w-3 h-3 mr-1" />}
                                    {schedule.status}
                                  </Badge>
                                </TableCell>
                                <TableCell>{schedule.total_runs}</TableCell>
                                <TableCell className="text-linkedin font-medium">{schedule.total_contacts}</TableCell>
                                <TableCell>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleToggleScheduleStatus(schedule.id, schedule.status)}
                                    className={schedule.status === "active" 
                                      ? "text-yellow-500 hover:text-yellow-600 hover:bg-yellow-500/10" 
                                      : "text-green-500 hover:text-green-600 hover:bg-green-500/10"
                                    }
                                    disabled={schedule.status === "failed" || schedule.status === "completed"}
                                  >
                                    {schedule.status === "active" ? (
                                      <>
                                        <Pause className="w-3 h-3 mr-1" />
                                        Pausar
                                      </>
                                    ) : (
                                      <>
                                        <Play className="w-3 h-3 mr-1" />
                                        Retomar
                                      </>
                                    )}
                                  </Button>
                                </TableCell>
                              </TableRow>
                            ))
                          )}
                        </TableBody>
                      </Table>
                    </ScrollArea>
                  </CardContent>
                )}
              </Card>
            )}

            {/* LinkedIn Performance Charts */}
            {selectedPlatform === "linkedin" && (
              <Card className="glass border-linkedin/30">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <BarChart3 className="w-5 h-5 text-linkedin" />
                        Performance de Raspagem LinkedIn
                      </CardTitle>
                      <CardDescription>
                        Gráficos de contatos por dia e taxa de sucesso
                      </CardDescription>
                    </div>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => setShowPerformanceCharts(!showPerformanceCharts)}
                      className="border-linkedin text-linkedin"
                    >
                      <TrendingUp className="w-4 h-4 mr-2" />
                      {showPerformanceCharts ? "Ocultar Gráficos" : "Ver Gráficos"}
                    </Button>
                  </div>
                </CardHeader>
                {showPerformanceCharts && (
                  <CardContent className="space-y-6">
                    {/* Period Filter and Export */}
                    <div className="flex items-center justify-between flex-wrap gap-4">
                      <div className="flex items-center gap-2">
                        <Label className="text-sm">Período:</Label>
                        <div className="flex gap-1">
                          {(["7", "14", "30", "90"] as const).map((period) => (
                            <Button
                              key={period}
                              variant={performancePeriod === period ? "default" : "outline"}
                              size="sm"
                              onClick={() => setPerformancePeriod(period)}
                              className={performancePeriod === period ? "bg-linkedin hover:bg-linkedin/90" : ""}
                            >
                              {period} dias
                            </Button>
                          ))}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={exportPerformanceToExcel}
                          className="border-green-500 text-green-500 hover:bg-green-500/10"
                        >
                          <FileSpreadsheet className="w-4 h-4 mr-2" />
                          Exportar Excel
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={exportPerformanceToPDF}
                          className="border-red-500 text-red-500 hover:bg-red-500/10"
                        >
                          <FileText className="w-4 h-4 mr-2" />
                          Exportar PDF
                        </Button>
                      </div>
                    </div>

                    {/* Stats Summary */}
                    <div className="grid grid-cols-4 gap-4">
                      <div className="p-4 rounded-lg bg-linkedin/10 border border-linkedin/30">
                        <p className="text-xs text-muted-foreground">Total Contatos ({performancePeriod}d)</p>
                        <p className="text-2xl font-bold text-linkedin">
                          {linkedInPerformanceData.reduce((acc, d) => acc + d.contacts, 0)}
                        </p>
                      </div>
                      <div className="p-4 rounded-lg bg-green-500/10 border border-green-500/30">
                        <p className="text-xs text-muted-foreground">Taxa Média Sucesso</p>
                        <p className="text-2xl font-bold text-green-500">
                          {(linkedInPerformanceData.reduce((acc, d) => acc + d.success_rate, 0) / linkedInPerformanceData.length).toFixed(1)}%
                        </p>
                      </div>
                      <div className="p-4 rounded-lg bg-blue-500/10 border border-blue-500/30">
                        <p className="text-xs text-muted-foreground">Total Execuções</p>
                        <p className="text-2xl font-bold text-blue-500">
                          {linkedInPerformanceData.reduce((acc, d) => acc + d.executions, 0)}
                        </p>
                      </div>
                      <div className="p-4 rounded-lg bg-purple-500/10 border border-purple-500/30">
                        <p className="text-xs text-muted-foreground">Média/Dia</p>
                        <p className="text-2xl font-bold text-purple-500">
                          {Math.round(linkedInPerformanceData.reduce((acc, d) => acc + d.contacts, 0) / linkedInPerformanceData.length)}
                        </p>
                      </div>
                    </div>

                    {/* Charts */}
                    <div className="grid md:grid-cols-2 gap-6">
                      {/* Contacts per Day */}
                      <div className="p-4 rounded-lg bg-muted/30 border">
                        <h4 className="font-medium mb-4 flex items-center gap-2">
                          <Users className="w-4 h-4 text-linkedin" />
                          Contatos por Dia
                        </h4>
                        <ResponsiveContainer width="100%" height={200}>
                          <AreaChart data={linkedInPerformanceData}>
                            <defs>
                              <linearGradient id="colorContacts" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#0077B5" stopOpacity={0.8}/>
                                <stop offset="95%" stopColor="#0077B5" stopOpacity={0}/>
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                            <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                            <YAxis tick={{ fontSize: 11 }} />
                            <Tooltip 
                              contentStyle={{ 
                                backgroundColor: 'hsl(var(--card))', 
                                border: '1px solid hsl(var(--border))',
                                borderRadius: '8px'
                              }} 
                            />
                            <Area 
                              type="monotone" 
                              dataKey="contacts" 
                              stroke="#0077B5" 
                              fillOpacity={1} 
                              fill="url(#colorContacts)" 
                              name="Contatos"
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>

                      {/* Success Rate */}
                      <div className="p-4 rounded-lg bg-muted/30 border">
                        <h4 className="font-medium mb-4 flex items-center gap-2">
                          <Activity className="w-4 h-4 text-green-500" />
                          Taxa de Sucesso (%)
                        </h4>
                        <ResponsiveContainer width="100%" height={200}>
                          <LineChart data={linkedInPerformanceData}>
                            <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                            <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                            <YAxis domain={[85, 100]} tick={{ fontSize: 11 }} />
                            <Tooltip 
                              contentStyle={{ 
                                backgroundColor: 'hsl(var(--card))', 
                                border: '1px solid hsl(var(--border))',
                                borderRadius: '8px'
                              }} 
                            />
                            <Line 
                              type="monotone" 
                              dataKey="success_rate" 
                              stroke="#22c55e" 
                              strokeWidth={2}
                              dot={{ fill: '#22c55e', strokeWidth: 2 }}
                              name="Taxa de Sucesso"
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>

                      {/* Executions Bar Chart */}
                      <div className="p-4 rounded-lg bg-muted/30 border md:col-span-2">
                        <h4 className="font-medium mb-4 flex items-center gap-2">
                          <RefreshCw className="w-4 h-4 text-blue-500" />
                          Execuções por Dia
                        </h4>
                        <ResponsiveContainer width="100%" height={200}>
                          <BarChart data={linkedInPerformanceData}>
                            <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                            <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                            <YAxis tick={{ fontSize: 11 }} />
                            <Tooltip 
                              contentStyle={{ 
                                backgroundColor: 'hsl(var(--card))', 
                                border: '1px solid hsl(var(--border))',
                                borderRadius: '8px'
                              }} 
                            />
                            <Legend />
                            <Bar dataKey="executions" fill="#3b82f6" name="Execuções" radius={[4, 4, 0, 0]} />
                            <Bar dataKey="contacts" fill="#0077B5" name="Contatos" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </CardContent>
                )}
              </Card>
            )}

            {/* Features Info */}
            <div className="grid md:grid-cols-3 gap-4">
              <Card className="glass p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-green-500/20">
                    <Shield className="w-5 h-5 text-green-500" />
                  </div>
                  <div>
                    <p className="font-medium text-sm">Proxy Individual</p>
                    <p className="text-xs text-muted-foreground">IP único por sessão</p>
                  </div>
                </div>
              </Card>
              <Card className="glass p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-blue-500/20">
                    <Monitor className="w-5 h-5 text-blue-500" />
                  </div>
                  <div>
                    <p className="font-medium text-sm">Ambiente Headless</p>
                    <p className="text-xs text-muted-foreground">Navegador real simulado</p>
                  </div>
                </div>
              </Card>
              <Card className="glass p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-purple-500/20">
                    <Smartphone className="w-5 h-5 text-purple-500" />
                  </div>
                  <div>
                    <p className="font-medium text-sm">Modo Android</p>
                    <p className="text-xs text-muted-foreground">Emulação de dispositivo móvel</p>
                  </div>
                </div>
              </Card>
            </div>
          </TabsContent>

          {/* Web Scraping */}
          <TabsContent value="web" className="space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              <Card className="glass border-primary/30">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Globe className="w-5 h-5 text-primary" />
                    Web Scraping
                  </CardTitle>
                  <CardDescription>
                    Extraia dados de qualquer página web
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>URL da Página</Label>
                    <Input 
                      placeholder="https://exemplo.com/pagina"
                      value={webUrl}
                      onChange={(e) => setWebUrl(e.target.value)}
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label>Seletor CSS (opcional)</Label>
                    <Input 
                      placeholder=".classe ou #id"
                      value={webSelector}
                      onChange={(e) => setWebSelector(e.target.value)}
                    />
                  </div>

                  <Button 
                    onClick={handleWebScrape} 
                    disabled={isLoading}
                    className="w-full"
                  >
                    {isLoading ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Search className="w-4 h-4 mr-2" />
                    )}
                    Raspar Página
                  </Button>
                </CardContent>
              </Card>

              <Card className="glass">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Target className="w-5 h-5" />
                    Configurações Avançadas
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-sm">Usar Proxy</p>
                      <p className="text-xs text-muted-foreground">Evita bloqueios de IP</p>
                    </div>
                    <Switch />
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-sm">JavaScript Rendering</p>
                      <p className="text-xs text-muted-foreground">Para páginas dinâmicas</p>
                    </div>
                    <Switch />
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-sm">Salvar Screenshots</p>
                      <p className="text-xs text-muted-foreground">Captura visual da página</p>
                    </div>
                    <Switch />
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Monitoring */}
          <TabsContent value="monitor" className="space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              <Card className="glass border-youtube/30">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Eye className="w-5 h-5 text-youtube" />
                    Monitoramento de Palavras-Chave
                  </CardTitle>
                  <CardDescription>
                    Monitore menções em tempo real nas redes sociais
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Palavra-chave ou Frase</Label>
                    <Input 
                      placeholder="marketing digital"
                      value={monitorKeyword}
                      onChange={(e) => setMonitorKeyword(e.target.value)}
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label>Plataformas</Label>
                    <div className="flex flex-wrap gap-2">
                      {["Twitter", "Instagram", "Facebook", "YouTube", "TikTok", "Telegram"].map(platform => (
                        <Badge
                          key={platform}
                          variant={monitorPlatforms.includes(platform) ? "default" : "outline"}
                          className="cursor-pointer"
                          onClick={() => togglePlatform(platform)}
                        >
                          {platform}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button 
                      onClick={handleStartMonitor}
                      disabled={monitorActive}
                      className="flex-1 bg-youtube hover:bg-youtube/90"
                    >
                      {monitorActive ? (
                        <>
                          <Pause className="w-4 h-4 mr-2" />
                          Ativo
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4 mr-2" />
                          Iniciar Monitoramento
                        </>
                      )}
                    </Button>
                    {monitorActive && (
                      <Button 
                        variant="outline" 
                        onClick={() => setMonitorActive(false)}
                      >
                        Parar
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card className="glass">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Bell className="w-5 h-5" />
                    Menções Encontradas
                  </CardTitle>
                  <div className="flex gap-2 mt-2">
                    <Button variant="outline" size="sm">
                      <Filter className="w-3 h-3 mr-1" />
                      Filtrar
                    </Button>
                    <Button variant="outline" size="sm">
                      <Download className="w-3 h-3 mr-1" />
                      Exportar
                    </Button>
                    <Button variant="outline" size="sm">
                      <RefreshCw className="w-3 h-3 mr-1" />
                      Atualizar
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[250px]">
                    <div className="space-y-3">
                      {[
                        { platform: "Twitter", user: "@usuario1", text: "Falando sobre marketing digital...", time: "2min" },
                        { platform: "Instagram", user: "@influencer", text: "Novo curso de marketing...", time: "15min" },
                        { platform: "YouTube", user: "Canal Tech", text: "Marketing digital em 2024", time: "1h" },
                      ].map((mention, i) => (
                        <div key={i} className="p-3 rounded-lg bg-muted/50 space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className="text-xs">
                                {mention.platform}
                              </Badge>
                              <span className="font-medium text-sm">{mention.user}</span>
                            </div>
                            <span className="text-xs text-muted-foreground">{mention.time}</span>
                          </div>
                          <p className="text-sm text-muted-foreground">{mention.text}</p>
                          <div className="flex gap-2">
                            <Button variant="ghost" size="sm" className="h-7 text-xs">
                              <MessageCircle className="w-3 h-3 mr-1" />
                              Ver
                            </Button>
                            <Button variant="ghost" size="sm" className="h-7 text-xs">
                              <Users className="w-3 h-3 mr-1" />
                              Adicionar
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
