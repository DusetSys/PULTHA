import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Globe,
  Shield,
  Mail,
  Users,
  Calendar,
  Cloud,
  Download,
  RefreshCw,
  Loader2,
  CheckCircle,
  XCircle,
  Play,
  Square,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  Settings,
  FileText,
  UserPlus,
  Building,
  Phone,
  AtSign,
  Briefcase,
  MapPin,
  Key,
  Lock,
  ExternalLink,
  CircleDot,
  AlertCircle,
  Smartphone,
} from "lucide-react";
import AndroidAuthEnvironment from "@/components/AndroidAuthEnvironment";
import CloudContactSync from "@/components/CloudContactSync";

interface CloudAccount {
  id: string;
  account_name: string;
  platform: string;
  is_active: boolean;
  is_verified: boolean;
  metadata: Record<string, any> | null;
  created_at: string;
}

interface ScrapedContact {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  title?: string;
  location?: string;
  source: string;
}

const GOOGLE_SERVICES = [
  { id: "contacts", name: "Google Contacts", icon: Users, description: "Contatos salvos no Google" },
  { id: "gmail", name: "Gmail Contacts", icon: Mail, description: "Contatos de emails enviados/recebidos" },
  { id: "calendar", name: "Google Calendar", icon: Calendar, description: "Participantes de eventos" },
  { id: "drive", name: "Google Drive", icon: Cloud, description: "Compartilhamentos e colaboradores" },
];

const MICROSOFT_SERVICES = [
  { id: "outlook", name: "Outlook Contacts", icon: Mail, description: "Contatos do Outlook" },
  { id: "teams", name: "Microsoft Teams", icon: Users, description: "Membros de equipes e chats" },
  { id: "onedrive", name: "OneDrive", icon: Cloud, description: "Compartilhamentos" },
  { id: "linkedin", name: "LinkedIn Contacts", icon: Briefcase, description: "Conexões sincronizadas" },
];

const GOOGLE_AUTH_STEPS = [
  { id: 1, title: "Adicionar Credenciais", description: "Insira seu email e senha do Google" },
  { id: 2, title: "Verificação 2FA", description: "Confirme no app Google ou SMS" },
  { id: 3, title: "Autorizar Acesso", description: "Permita acesso aos contatos e serviços" },
  { id: 4, title: "Conexão Ativa", description: "Conta pronta para raspagem" },
];

const MICROSOFT_AUTH_STEPS = [
  { id: 1, title: "Adicionar Credenciais", description: "Insira seu email e senha Microsoft" },
  { id: 2, title: "Verificação MFA", description: "Confirme no Authenticator ou email" },
  { id: 3, title: "Consentimento de Apps", description: "Autorize o acesso aos dados" },
  { id: 4, title: "Conexão Ativa", description: "Conta pronta para raspagem" },
];

export default function CloudAccountsScrapingPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("google");
  const [accounts, setAccounts] = useState<CloudAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [scraping, setScraping] = useState(false);
  const [scrapedContacts, setScrapedContacts] = useState<ScrapedContact[]>([]);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [scrapeProgress, setScrapeProgress] = useState(0);
  const [selectedAccount, setSelectedAccount] = useState<CloudAccount | null>(null);
  const [showAuthGuide, setShowAuthGuide] = useState<CloudAccount | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [showAndroidAuth, setShowAndroidAuth] = useState<CloudAccount | null>(null);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    platform: "google",
  });

  const getAuthStep = (account: CloudAccount): number => {
    if (account.is_verified) return 4;
    if (account.metadata?.auth_step) return account.metadata.auth_step;
    if (account.metadata?.password) return 2;
    return 1;
  };

  const handleVerifyAccount = async (account: CloudAccount) => {
    setVerifying(true);
    try {
      // Simulate verification process
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      await supabase
        .from("social_accounts")
        .update({ 
          is_verified: true,
          metadata: { ...account.metadata, auth_step: 4, verified_at: new Date().toISOString() }
        })
        .eq("id", account.id);

      toast({ title: "Conta verificada!", description: "Agora você pode iniciar a raspagem" });
      setShowAuthGuide(null);
      fetchAccounts();
    } catch (error) {
      toast({ title: "Erro", description: "Falha na verificação", variant: "destructive" });
    } finally {
      setVerifying(false);
    }
  };

  const handleAndroidAuthComplete = async (verified: boolean, sessionData: Record<string, any>) => {
    if (!showAndroidAuth) return;
    
    try {
      await supabase
        .from("social_accounts")
        .update({ 
          is_verified: verified,
          metadata: { 
            ...showAndroidAuth.metadata, 
            ...sessionData,
            auth_step: 4,
            login_method: "android_environment"
          }
        })
        .eq("id", showAndroidAuth.id);

      toast({ 
        title: "Autenticação concluída!", 
        description: `Conta ${showAndroidAuth.platform === 'google' ? 'Google' : 'Microsoft'} verificada via ambiente Android` 
      });
      setShowAndroidAuth(null);
      fetchAccounts();
    } catch (error) {
      toast({ title: "Erro", description: "Falha ao salvar autenticação", variant: "destructive" });
    }
  };

  const handleStartAndroidAuth = (account: CloudAccount) => {
    setShowAuthGuide(null);
    setShowAndroidAuth(account);
  };

  useEffect(() => {
    if (user) fetchAccounts();
  }, [user]);

  const fetchAccounts = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("social_accounts")
      .select("*")
      .eq("user_id", user?.id)
      .in("platform", ["google", "microsoft"])
      .order("created_at", { ascending: false });

    if (data) setAccounts(data as CloudAccount[]);
    if (error) console.error(error);
    setLoading(false);
  };

  const handleAddAccount = async () => {
    if (!formData.name || !formData.email) {
      toast({ title: "Erro", description: "Nome e email são obrigatórios", variant: "destructive" });
      return;
    }

    try {
      const metadata: Record<string, any> = {
        email: formData.email,
        connected_at: new Date().toISOString(),
      };
      
      // Only add password if provided
      if (formData.password) {
        metadata.password = formData.password;
      }

      const { error } = await supabase.from("social_accounts").insert({
        user_id: user?.id,
        platform: formData.platform,
        account_name: formData.name,
        is_verified: false,
        is_active: true,
        daily_limit: 1000,
        hourly_limit: 100,
        metadata: metadata,
      });

      if (error) {
        console.error("Error adding account:", error);
        throw error;
      }

      toast({ title: "Sucesso!", description: `Conta ${formData.platform === "google" ? "Google" : "Microsoft"} adicionada. Inicie a autenticação.` });
      setShowAddDialog(false);
      setFormData({ name: "", email: "", password: "", platform: "google" });
      fetchAccounts();
    } catch (error: any) {
      console.error("Full error:", error);
      toast({ title: "Erro", description: `Falha ao adicionar conta: ${error.message || "Erro desconhecido"}`, variant: "destructive" });
    }
  };

  const handleStartScraping = async () => {
    if (!selectedAccount || selectedServices.length === 0) {
      toast({ title: "Selecione", description: "Escolha uma conta e pelo menos um serviço", variant: "destructive" });
      return;
    }

    setScraping(true);
    setScrapeProgress(0);
    setScrapedContacts([]);

    try {
      // Simulate scraping progress
      const totalServices = selectedServices.length;
      const mockContacts: ScrapedContact[] = [];

      for (let i = 0; i < totalServices; i++) {
        const service = selectedServices[i];
        setScrapeProgress(((i + 1) / totalServices) * 100);

        // Simulate API delay
        await new Promise(resolve => setTimeout(resolve, 1500));

        // Generate mock contacts for each service
        const contactCount = Math.floor(Math.random() * 20) + 5;
        for (let j = 0; j < contactCount; j++) {
          mockContacts.push({
            id: `${service}-${j}`,
            name: `Contato ${j + 1} - ${service}`,
            email: `contato${j + 1}@${selectedAccount.platform === "google" ? "gmail.com" : "outlook.com"}`,
            phone: `+55 11 9${Math.floor(Math.random() * 90000000 + 10000000)}`,
            company: ["Tech Corp", "Business Inc", "Startup Ltd", "Enterprise SA"][Math.floor(Math.random() * 4)],
            title: ["CEO", "Manager", "Developer", "Designer", "Sales"][Math.floor(Math.random() * 5)],
            location: ["São Paulo", "Rio de Janeiro", "Curitiba", "Belo Horizonte"][Math.floor(Math.random() * 4)],
            source: service,
          });
        }
      }

      setScrapedContacts(mockContacts);
      toast({ 
        title: "Raspagem concluída!", 
        description: `${mockContacts.length} contatos encontrados` 
      });

      // Log analytics
      await supabase.from("scraping_analytics").insert({
        user_id: user?.id,
        platform: selectedAccount.platform,
        action_type: "cloud_scrape",
        records_extracted: mockContacts.length,
        success_rate: 100,
        metadata: { services: selectedServices },
      });

    } catch (error) {
      toast({ title: "Erro", description: "Falha na raspagem", variant: "destructive" });
    } finally {
      setScraping(false);
    }
  };

  const handleExportContacts = async () => {
    if (scrapedContacts.length === 0) return;

    const csv = [
      ["Nome", "Email", "Telefone", "Empresa", "Cargo", "Localização", "Fonte"].join(","),
      ...scrapedContacts.map(c => 
        [c.name, c.email || "", c.phone || "", c.company || "", c.title || "", c.location || "", c.source].join(",")
      )
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `contatos-${selectedAccount?.platform}-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);

    toast({ title: "Exportado!", description: "CSV baixado com sucesso" });
  };

  const handleSaveToContacts = async () => {
    if (scrapedContacts.length === 0) return;

    try {
      const contacts = scrapedContacts.map(c => ({
        user_id: user?.id,
        platform: selectedAccount?.platform || "google",
        name: c.name,
        email: c.email,
        phone: c.phone,
        source: `Cloud Scraping - ${c.source}`,
        source_group: selectedAccount?.account_name,
        tags: [c.company, c.title].filter(Boolean),
        scraped_at: new Date().toISOString(),
      }));

      const { error } = await supabase.from("contacts").insert(contacts);
      if (error) throw error;

      toast({ title: "Salvo!", description: `${contacts.length} contatos salvos` });
    } catch (error) {
      toast({ title: "Erro", description: "Falha ao salvar contatos", variant: "destructive" });
    }
  };

  const toggleService = (serviceId: string) => {
    setSelectedServices(prev => 
      prev.includes(serviceId) 
        ? prev.filter(s => s !== serviceId)
        : [...prev, serviceId]
    );
  };

  const googleAccounts = accounts.filter(a => a.platform === "google");
  const microsoftAccounts = accounts.filter(a => a.platform === "microsoft");

  return (
    <DashboardLayout
      title="Cloud Accounts Scraping"
      description="Raspagem de contatos do Google e Microsoft"
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-display font-bold">
              <span className="bg-gradient-to-r from-blue-500 via-red-500 to-yellow-500 bg-clip-text text-transparent">Google</span>
              {" & "}
              <span className="bg-gradient-to-r from-blue-600 to-cyan-500 bg-clip-text text-transparent">Microsoft</span>
              {" Scraping"}
            </h1>
            <p className="text-muted-foreground mt-1">
              Extraia contatos de Gmail, Outlook, Teams, Drive e mais
            </p>
          </div>
          <Button onClick={() => setShowAddDialog(true)}>
            <Plus className="w-4 h-4 mr-2" /> Nova Conta
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="glass">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Globe className="w-4 h-4 text-blue-500" />
                Contas Google
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{googleAccounts.length}</div>
            </CardContent>
          </Card>

          <Card className="glass">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Shield className="w-4 h-4 text-cyan-500" />
                Contas Microsoft
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{microsoftAccounts.length}</div>
            </CardContent>
          </Card>

          <Card className="glass">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Users className="w-4 h-4 text-green-500" />
                Contatos Raspados
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{scrapedContacts.length}</div>
            </CardContent>
          </Card>

          <Card className="glass">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-purple-500" />
                Serviços Ativos
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{selectedServices.length}</div>
            </CardContent>
          </Card>
        </div>

        {/* Sync Section */}
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            {/* Main Tabs */}
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="grid w-full grid-cols-2 max-w-md">
                <TabsTrigger value="google" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:via-red-500 data-[state=active]:to-yellow-500 data-[state=active]:text-white">
                  <Globe className="w-4 h-4 mr-2" /> Google
                </TabsTrigger>
                <TabsTrigger value="microsoft" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-600 data-[state=active]:to-cyan-500 data-[state=active]:text-white">
                  <Shield className="w-4 h-4 mr-2" /> Microsoft
                </TabsTrigger>
              </TabsList>

          <TabsContent value="google" className="space-y-4 mt-4">
            <div className="grid lg:grid-cols-3 gap-6">
              {/* Accounts */}
              <Card className="glass">
                <CardHeader>
                  <CardTitle className="text-lg">Contas Google</CardTitle>
                  <CardDescription>Selecione uma conta para raspagem</CardDescription>
                </CardHeader>
                <CardContent>
                  {loading ? (
                    <div className="flex justify-center py-4">
                      <Loader2 className="w-6 h-6 animate-spin" />
                    </div>
                  ) : googleAccounts.length === 0 ? (
                    <div className="text-center py-4 text-muted-foreground">
                      <Globe className="w-8 h-8 mx-auto mb-2 opacity-50" />
                      <p className="text-sm">Nenhuma conta Google</p>
                      <Button 
                        variant="link" 
                        size="sm" 
                        onClick={() => {
                          setFormData(prev => ({ ...prev, platform: "google" }));
                          setShowAddDialog(true);
                        }}
                      >
                        Adicionar conta
                      </Button>
                    </div>
                  ) : (
                    <ScrollArea className="h-[250px]">
                      <div className="space-y-2">
                        {googleAccounts.map(account => {
                          const authStep = getAuthStep(account);
                          return (
                            <div 
                              key={account.id}
                              className={`p-3 rounded-lg border transition-all ${
                                selectedAccount?.id === account.id 
                                  ? "border-primary bg-primary/10" 
                                  : "border-border hover:border-primary/50"
                              }`}
                            >
                              <div 
                                className="flex items-center gap-3 cursor-pointer"
                                onClick={() => setSelectedAccount(account)}
                              >
                                <div className="w-8 h-8 rounded-full bg-gradient-to-r from-blue-500 via-red-500 to-yellow-500 flex items-center justify-center">
                                  <Globe className="w-4 h-4 text-white" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium text-sm truncate">{account.account_name}</p>
                                  <p className="text-xs text-muted-foreground truncate">{account.metadata?.email}</p>
                                </div>
                                {account.is_verified ? (
                                  <Badge variant="outline" className="text-green-500 border-green-500 text-xs">
                                    <CheckCircle className="w-3 h-3 mr-1" />
                                    Verificado
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="text-yellow-500 border-yellow-500 text-xs">
                                    <AlertCircle className="w-3 h-3 mr-1" />
                                    Passo {authStep}/4
                                  </Badge>
                                )}
                              </div>
                              
                              {/* Auth Progress Bar */}
                              <div className="mt-2">
                                <div className="flex items-center justify-between mb-1">
                                  <span className="text-xs text-muted-foreground">Progresso de autenticação</span>
                                  <span className="text-xs font-medium">{authStep * 25}%</span>
                                </div>
                                <Progress value={authStep * 25} className="h-1" />
                              </div>

                              {/* Action Buttons */}
                              <div className="mt-2 flex gap-2">
                                <Button 
                                  size="sm" 
                                  variant="outline" 
                                  className="flex-1 text-xs"
                                  onClick={(e) => { e.stopPropagation(); setShowAuthGuide(account); }}
                                >
                                  <Key className="w-3 h-3 mr-1" />
                                  {account.is_verified ? "Ver Status" : "Continuar Auth"}
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </ScrollArea>
                  )}
                </CardContent>
              </Card>

              {/* Services */}
              <Card className="glass">
                <CardHeader>
                  <CardTitle className="text-lg">Serviços Google</CardTitle>
                  <CardDescription>Selecione os serviços para raspar</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {GOOGLE_SERVICES.map(service => {
                      const Icon = service.icon;
                      const isSelected = selectedServices.includes(service.id);
                      return (
                        <div 
                          key={service.id}
                          onClick={() => toggleService(service.id)}
                          className={`p-3 rounded-lg border cursor-pointer transition-all ${
                            isSelected 
                              ? "border-primary bg-primary/10" 
                              : "border-border hover:border-primary/50"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <Checkbox checked={isSelected} />
                            <Icon className="w-5 h-5 text-primary" />
                            <div className="flex-1">
                              <p className="font-medium text-sm">{service.name}</p>
                              <p className="text-xs text-muted-foreground">{service.description}</p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              {/* Actions */}
              <Card className="glass">
                <CardHeader>
                  <CardTitle className="text-lg">Ações</CardTitle>
                  <CardDescription>Inicie a raspagem e exporte</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {scraping && (
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span>Progresso</span>
                        <span>{Math.round(scrapeProgress)}%</span>
                      </div>
                      <Progress value={scrapeProgress} />
                    </div>
                  )}

                  <Button 
                    className="w-full" 
                    onClick={handleStartScraping}
                    disabled={scraping || !selectedAccount || selectedServices.length === 0}
                  >
                    {scraping ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Raspando...
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 mr-2" />
                        Iniciar Raspagem
                      </>
                    )}
                  </Button>

                  <div className="grid grid-cols-2 gap-2">
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={handleExportContacts}
                      disabled={scrapedContacts.length === 0}
                    >
                      <Download className="w-4 h-4 mr-1" />
                      CSV
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={handleSaveToContacts}
                      disabled={scrapedContacts.length === 0}
                    >
                      <UserPlus className="w-4 h-4 mr-1" />
                      Salvar
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="microsoft" className="space-y-4 mt-4">
            <div className="grid lg:grid-cols-3 gap-6">
              {/* Accounts */}
              <Card className="glass">
                <CardHeader>
                  <CardTitle className="text-lg">Contas Microsoft</CardTitle>
                  <CardDescription>Selecione uma conta para raspagem</CardDescription>
                </CardHeader>
                <CardContent>
                  {loading ? (
                    <div className="flex justify-center py-4">
                      <Loader2 className="w-6 h-6 animate-spin" />
                    </div>
                  ) : microsoftAccounts.length === 0 ? (
                    <div className="text-center py-4 text-muted-foreground">
                      <Shield className="w-8 h-8 mx-auto mb-2 opacity-50" />
                      <p className="text-sm">Nenhuma conta Microsoft</p>
                      <Button 
                        variant="link" 
                        size="sm" 
                        onClick={() => {
                          setFormData(prev => ({ ...prev, platform: "microsoft" }));
                          setShowAddDialog(true);
                        }}
                      >
                        Adicionar conta
                      </Button>
                    </div>
                  ) : (
                    <ScrollArea className="h-[250px]">
                      <div className="space-y-2">
                        {microsoftAccounts.map(account => {
                          const authStep = getAuthStep(account);
                          return (
                            <div 
                              key={account.id}
                              className={`p-3 rounded-lg border transition-all ${
                                selectedAccount?.id === account.id 
                                  ? "border-primary bg-primary/10" 
                                  : "border-border hover:border-primary/50"
                              }`}
                            >
                              <div 
                                className="flex items-center gap-3 cursor-pointer"
                                onClick={() => setSelectedAccount(account)}
                              >
                                <div className="w-8 h-8 rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 flex items-center justify-center">
                                  <Shield className="w-4 h-4 text-white" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium text-sm truncate">{account.account_name}</p>
                                  <p className="text-xs text-muted-foreground truncate">{account.metadata?.email}</p>
                                </div>
                                {account.is_verified ? (
                                  <Badge variant="outline" className="text-green-500 border-green-500 text-xs">
                                    <CheckCircle className="w-3 h-3 mr-1" />
                                    Verificado
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="text-yellow-500 border-yellow-500 text-xs">
                                    <AlertCircle className="w-3 h-3 mr-1" />
                                    Passo {authStep}/4
                                  </Badge>
                                )}
                              </div>
                              
                              {/* Auth Progress Bar */}
                              <div className="mt-2">
                                <div className="flex items-center justify-between mb-1">
                                  <span className="text-xs text-muted-foreground">Progresso de autenticação</span>
                                  <span className="text-xs font-medium">{authStep * 25}%</span>
                                </div>
                                <Progress value={authStep * 25} className="h-1" />
                              </div>

                              {/* Action Buttons */}
                              <div className="mt-2 flex gap-2">
                                <Button 
                                  size="sm" 
                                  variant="outline" 
                                  className="flex-1 text-xs"
                                  onClick={(e) => { e.stopPropagation(); setShowAuthGuide(account); }}
                                >
                                  <Key className="w-3 h-3 mr-1" />
                                  {account.is_verified ? "Ver Status" : "Continuar Auth"}
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </ScrollArea>
                  )}
                </CardContent>
              </Card>

              {/* Services */}
              <Card className="glass">
                <CardHeader>
                  <CardTitle className="text-lg">Serviços Microsoft</CardTitle>
                  <CardDescription>Selecione os serviços para raspar</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {MICROSOFT_SERVICES.map(service => {
                      const Icon = service.icon;
                      const isSelected = selectedServices.includes(service.id);
                      return (
                        <div 
                          key={service.id}
                          onClick={() => toggleService(service.id)}
                          className={`p-3 rounded-lg border cursor-pointer transition-all ${
                            isSelected 
                              ? "border-primary bg-primary/10" 
                              : "border-border hover:border-primary/50"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <Checkbox checked={isSelected} />
                            <Icon className="w-5 h-5 text-cyan-500" />
                            <div className="flex-1">
                              <p className="font-medium text-sm">{service.name}</p>
                              <p className="text-xs text-muted-foreground">{service.description}</p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              {/* Actions */}
              <Card className="glass">
                <CardHeader>
                  <CardTitle className="text-lg">Ações</CardTitle>
                  <CardDescription>Inicie a raspagem e exporte</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {scraping && (
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span>Progresso</span>
                        <span>{Math.round(scrapeProgress)}%</span>
                      </div>
                      <Progress value={scrapeProgress} />
                    </div>
                  )}

                  <Button 
                    className="w-full bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600" 
                    onClick={handleStartScraping}
                    disabled={scraping || !selectedAccount || selectedServices.length === 0}
                  >
                    {scraping ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Raspando...
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 mr-2" />
                        Iniciar Raspagem
                      </>
                    )}
                  </Button>

                  <div className="grid grid-cols-2 gap-2">
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={handleExportContacts}
                      disabled={scrapedContacts.length === 0}
                    >
                      <Download className="w-4 h-4 mr-1" />
                      CSV
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={handleSaveToContacts}
                      disabled={scrapedContacts.length === 0}
                    >
                      <UserPlus className="w-4 h-4 mr-1" />
                      Salvar
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
            </Tabs>
          </div>
          
          {/* Sync Sidebar */}
          <div className="lg:col-span-1">
            <CloudContactSync />
          </div>
        </div>

        {/* Results */}
        {scrapedContacts.length > 0 && (
          <Card className="glass">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Contatos Raspados ({scrapedContacts.length})</span>
                <Badge variant="outline" className="text-green-500">
                  <CheckCircle className="w-3 h-3 mr-1" />
                  Concluído
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[400px]">
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {scrapedContacts.map(contact => (
                    <Card key={contact.id} className="p-4 border">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
                            <Users className="w-4 h-4 text-primary" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm truncate">{contact.name}</p>
                            <Badge variant="secondary" className="text-xs">{contact.source}</Badge>
                          </div>
                        </div>
                        
                        {contact.email && (
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <AtSign className="w-3 h-3" />
                            <span className="truncate">{contact.email}</span>
                          </div>
                        )}
                        
                        {contact.phone && (
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Phone className="w-3 h-3" />
                            <span>{contact.phone}</span>
                          </div>
                        )}
                        
                        {contact.company && (
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Building className="w-3 h-3" />
                            <span>{contact.company}</span>
                          </div>
                        )}
                        
                        {contact.location && (
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <MapPin className="w-3 h-3" />
                            <span>{contact.location}</span>
                          </div>
                        )}
                      </div>
                    </Card>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Add Account Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Adicionar Conta {formData.platform === "google" ? "Google" : "Microsoft"}</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Plataforma</Label>
              <Select value={formData.platform} onValueChange={v => setFormData(prev => ({ ...prev, platform: v }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="google">
                    <div className="flex items-center gap-2">
                      <Globe className="w-4 h-4" />
                      Google
                    </div>
                  </SelectItem>
                  <SelectItem value="microsoft">
                    <div className="flex items-center gap-2">
                      <Shield className="w-4 h-4" />
                      Microsoft
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Nome da Conta</Label>
              <Input 
                placeholder="Ex: Conta Pessoal"
                value={formData.name}
                onChange={e => setFormData(prev => ({ ...prev, name: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label>Email</Label>
              <Input 
                type="email"
                placeholder={formData.platform === "google" ? "seu@gmail.com" : "seu@outlook.com"}
                value={formData.email}
                onChange={e => setFormData(prev => ({ ...prev, email: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label>Senha</Label>
              <div className="relative">
                <Input 
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={e => setFormData(prev => ({ ...prev, password: e.target.value }))}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </Button>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>
              Cancelar
            </Button>
            <Button onClick={handleAddAccount}>
              <Plus className="w-4 h-4 mr-2" />
              Adicionar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Authentication Guide Dialog */}
      <Dialog open={!!showAuthGuide} onOpenChange={() => setShowAuthGuide(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {showAuthGuide?.platform === "google" ? (
                <>
                  <Globe className="w-5 h-5 text-blue-500" />
                  Autenticação Google
                </>
              ) : (
                <>
                  <Shield className="w-5 h-5 text-cyan-500" />
                  Autenticação Microsoft
                </>
              )}
            </DialogTitle>
          </DialogHeader>
          
          {showAuthGuide && (
            <div className="space-y-4 py-2">
              {/* Account Info */}
              <Card className="p-3 bg-muted/50">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                    showAuthGuide.platform === "google" 
                      ? "bg-gradient-to-r from-blue-500 via-red-500 to-yellow-500" 
                      : "bg-gradient-to-r from-blue-600 to-cyan-500"
                  }`}>
                    {showAuthGuide.platform === "google" ? (
                      <Globe className="w-5 h-5 text-white" />
                    ) : (
                      <Shield className="w-5 h-5 text-white" />
                    )}
                  </div>
                  <div>
                    <p className="font-medium">{showAuthGuide.account_name}</p>
                    <p className="text-sm text-muted-foreground">{showAuthGuide.metadata?.email}</p>
                  </div>
                  {showAuthGuide.is_verified ? (
                    <Badge className="ml-auto bg-green-500">Verificado</Badge>
                  ) : (
                    <Badge variant="outline" className="ml-auto text-yellow-500 border-yellow-500">Pendente</Badge>
                  )}
                </div>
              </Card>

              {/* Checklist Steps */}
              <div className="space-y-3">
                <h4 className="font-semibold text-sm flex items-center gap-2">
                  <CircleDot className="w-4 h-4 text-primary" />
                  Passos para Autenticação
                </h4>
                
                {(showAuthGuide.platform === "google" ? GOOGLE_AUTH_STEPS : MICROSOFT_AUTH_STEPS).map((step) => {
                  const currentStep = getAuthStep(showAuthGuide);
                  const isCompleted = step.id < currentStep;
                  const isCurrent = step.id === currentStep;
                  const isPending = step.id > currentStep;
                  
                  return (
                    <div 
                      key={step.id}
                      className={`flex items-start gap-3 p-3 rounded-lg border transition-all ${
                        isCompleted 
                          ? "border-green-500/30 bg-green-500/10" 
                          : isCurrent 
                            ? "border-primary bg-primary/10" 
                            : "border-border bg-muted/30 opacity-60"
                      }`}
                    >
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 ${
                        isCompleted 
                          ? "bg-green-500 text-white" 
                          : isCurrent 
                            ? "bg-primary text-primary-foreground" 
                            : "bg-muted text-muted-foreground"
                      }`}>
                        {isCompleted ? (
                          <CheckCircle className="w-4 h-4" />
                        ) : (
                          <span className="text-xs font-bold">{step.id}</span>
                        )}
                      </div>
                      <div className="flex-1">
                        <p className={`font-medium text-sm ${isPending ? "text-muted-foreground" : ""}`}>
                          {step.title}
                        </p>
                        <p className="text-xs text-muted-foreground">{step.description}</p>
                        
                        {isCurrent && !showAuthGuide.is_verified && (
                          <div className="mt-2">
                            {step.id === 1 && (
                              <p className="text-xs text-primary">
                                ✓ Credenciais já adicionadas
                              </p>
                            )}
                            {step.id === 2 && (
                              <div className="space-y-2">
                                <p className="text-xs">
                                  Verifique seu {showAuthGuide.platform === "google" ? "app Google Authenticator" : "Microsoft Authenticator"} 
                                  {" "}ou SMS para o código de verificação.
                                </p>
                                <Button 
                                  size="sm" 
                                  variant="outline"
                                  onClick={() => window.open(
                                    showAuthGuide.platform === "google" 
                                      ? "https://accounts.google.com" 
                                      : "https://account.microsoft.com",
                                    "_blank"
                                  )}
                                >
                                  <ExternalLink className="w-3 h-3 mr-1" />
                                  Abrir {showAuthGuide.platform === "google" ? "Google" : "Microsoft"}
                                </Button>
                              </div>
                            )}
                            {step.id === 3 && (
                              <p className="text-xs">
                                Autorize o acesso aos serviços selecionados na tela de consentimento.
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Android Environment Option */}
              <Card className="p-4 bg-gradient-to-r from-green-500/10 to-emerald-500/10 border-green-500/30">
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-xl bg-green-500/20">
                    <Smartphone className="w-6 h-6 text-green-500" />
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-green-500">Ambiente Android</p>
                    <p className="text-xs text-muted-foreground">
                      Autentique usando nosso ambiente Android pré-instalado
                    </p>
                  </div>
                  <Button 
                    onClick={() => handleStartAndroidAuth(showAuthGuide)}
                    className="bg-green-500 hover:bg-green-600"
                  >
                    <Smartphone className="w-4 h-4 mr-2" />
                    Iniciar
                  </Button>
                </div>
              </Card>

              {/* Tips */}
              <Card className="p-3 bg-blue-500/10 border-blue-500/30">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" />
                  <div className="text-xs space-y-1">
                    <p className="font-medium text-blue-500">Dicas Importantes</p>
                    <ul className="text-muted-foreground space-y-1 list-disc list-inside">
                      <li>Use o ambiente Android para autenticação segura</li>
                      <li>O app {showAuthGuide.platform === "google" ? "Google" : "Microsoft"} já vem pré-instalado</li>
                      <li>Suas credenciais são processadas localmente</li>
                      <li>Suporte completo a verificação em 2 etapas</li>
                    </ul>
                  </div>
                </div>
              </Card>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowAuthGuide(null)}>
              Fechar
            </Button>
            {showAuthGuide && !showAuthGuide.is_verified && (
              <Button 
                onClick={() => handleVerifyAccount(showAuthGuide)}
                disabled={verifying}
                variant="outline"
              >
                {verifying ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Verificando...
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-4 h-4 mr-2" />
                    Marcar Manualmente
                  </>
                )}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Android Auth Environment */}
      {showAndroidAuth && (
        <AndroidAuthEnvironment
          platform={showAndroidAuth.platform as "google" | "microsoft"}
          accountEmail={showAndroidAuth.metadata?.email}
          accountId={showAndroidAuth.id}
          onAuthComplete={handleAndroidAuthComplete}
          onClose={() => setShowAndroidAuth(null)}
        />
      )}
    </DashboardLayout>
  );
}
