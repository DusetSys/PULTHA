import { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { 
  Globe, 
  Search, 
  MapPin,
  Mail,
  Phone,
  Building2,
  Download,
  RefreshCw,
  Loader2,
  ExternalLink,
  Filter,
  Settings,
  Sparkles,
  Facebook,
  Instagram,
  Linkedin,
  Twitter,
  Youtube,
  CheckCircle,
  AlertCircle
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface SearchResult {
  title: string;
  url: string;
  snippet: string;
  source: string;
  platform?: string;
  username?: string;
}

interface ExtractedContact {
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  website?: string;
  company?: string;
  industry?: string;
  source_url: string;
  platform: string;
}

interface ScrapeHistory {
  id: string;
  action_type: string;
  platform: string;
  target_identifier: string;
  records_extracted: number;
  created_at: string;
}

const SOCIAL_PLATFORMS = [
  { id: 'all', name: 'Todas Redes', icon: Globe },
  { id: 'facebook', name: 'Facebook', icon: Facebook },
  { id: 'instagram', name: 'Instagram', icon: Instagram },
  { id: 'linkedin', name: 'LinkedIn', icon: Linkedin },
  { id: 'twitter', name: 'X (Twitter)', icon: Twitter },
  { id: 'youtube', name: 'YouTube', icon: Youtube },
  { id: 'tiktok', name: 'TikTok', icon: Sparkles },
];

const CATEGORIES = [
  { id: '', name: 'Todas Categorias' },
  { id: 'restaurante', name: 'Restaurantes' },
  { id: 'loja', name: 'Lojas / Varejo' },
  { id: 'clinica', name: 'Clínicas / Saúde' },
  { id: 'advogado', name: 'Advogados / Jurídico' },
  { id: 'imobiliaria', name: 'Imobiliárias' },
  { id: 'escola', name: 'Escolas / Educação' },
  { id: 'academia', name: 'Academias / Fitness' },
  { id: 'salao', name: 'Salões de Beleza' },
  { id: 'oficina', name: 'Oficinas / Mecânicas' },
  { id: 'hotel', name: 'Hotéis / Hospedagem' },
  { id: 'dentista', name: 'Dentistas' },
  { id: 'contabilidade', name: 'Contabilidade' },
  { id: 'marketing', name: 'Marketing / Publicidade' },
  { id: 'tecnologia', name: 'Tecnologia / Software' },
];

const EXTRACT_TYPES = [
  { id: 'email', name: 'E-mails', icon: Mail },
  { id: 'phone', name: 'Telefones', icon: Phone },
  { id: 'address', name: 'Endereços', icon: MapPin },
  { id: 'company', name: 'Empresas', icon: Building2 },
];

export default function WebScrapingPage() {
  const { user } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("web");

  // Web Search State
  const [webQuery, setWebQuery] = useState("");
  const [webCity, setWebCity] = useState("");
  const [webState, setWebState] = useState("");
  const [webCountry, setWebCountry] = useState("Brasil");
  const [webCategory, setWebCategory] = useState("");
  const [webLimit, setWebLimit] = useState(20);
  const [extractTypes, setExtractTypes] = useState<string[]>(['email', 'phone']);

  // Social Search State
  const [socialQuery, setSocialQuery] = useState("");
  const [socialPlatform, setSocialPlatform] = useState("all");
  const [socialCity, setSocialCity] = useState("");

  // URL Scrape State
  const [scrapeUrl, setScrapeUrl] = useState("");

  // Results State
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [contacts, setContacts] = useState<ExtractedContact[]>([]);
  const [savedCount, setSavedCount] = useState(0);
  const [history, setHistory] = useState<ScrapeHistory[]>([]);

  useEffect(() => {
    if (user) {
      loadHistory();
    }
  }, [user]);

  const loadHistory = async () => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from('scraping_analytics')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(20);
      
      if (!error && data) {
        setHistory(data as ScrapeHistory[]);
      }
    } catch (error) {
      console.error('Error loading history:', error);
    }
  };

  const handleWebSearch = async () => {
    if (!user) {
      toast.error("Você precisa estar logado");
      return;
    }

    if (!webQuery.trim()) {
      toast.error("Digite uma palavra-chave para buscar");
      return;
    }

    setIsLoading(true);
    setSearchResults([]);
    setContacts([]);
    setSavedCount(0);

    try {
      const { data, error } = await supabase.functions.invoke('web-scraper', {
        body: {
          action: 'search',
          query: webQuery,
          location: {
            city: webCity,
            state: webState,
            country: webCountry
          },
          category: webCategory,
          limit: webLimit,
          extractTypes,
          userId: user.id
        }
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error);

      setSearchResults(data.data.searchResults || []);
      setContacts(data.data.contacts || []);
      setSavedCount(data.data.savedCount || 0);
      
      toast.success(`${data.data.contacts?.length || 0} contatos encontrados, ${data.data.savedCount || 0} salvos`);
      loadHistory();
    } catch (error) {
      console.error('Web search error:', error);
      toast.error(error instanceof Error ? error.message : 'Erro na busca web');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSocialSearch = async () => {
    if (!user) {
      toast.error("Você precisa estar logado");
      return;
    }

    if (!socialQuery.trim()) {
      toast.error("Digite uma palavra-chave para buscar");
      return;
    }

    setIsLoading(true);
    setSearchResults([]);
    setContacts([]);
    setSavedCount(0);

    try {
      const { data, error } = await supabase.functions.invoke('web-scraper', {
        body: {
          action: 'search_social',
          query: socialQuery,
          platform: socialPlatform,
          location: {
            city: socialCity
          },
          limit: webLimit,
          userId: user.id
        }
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error);

      setSearchResults(data.data.results || []);
      setContacts(data.data.contacts || []);
      setSavedCount(data.data.savedCount || 0);
      
      toast.success(`${data.data.totalResults || 0} perfis encontrados, ${data.data.savedCount || 0} contatos salvos`);
      loadHistory();
    } catch (error) {
      console.error('Social search error:', error);
      toast.error(error instanceof Error ? error.message : 'Erro na busca social');
    } finally {
      setIsLoading(false);
    }
  };

  const handleUrlScrape = async () => {
    if (!user) {
      toast.error("Você precisa estar logado");
      return;
    }

    if (!scrapeUrl.trim()) {
      toast.error("Digite uma URL para raspar");
      return;
    }

    setIsLoading(true);
    setContacts([]);
    setSavedCount(0);

    try {
      const { data, error } = await supabase.functions.invoke('web-scraper', {
        body: {
          action: 'scrape_page',
          url: scrapeUrl,
          extractTypes,
          userId: user.id
        }
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error);

      setContacts(data.data.contacts || []);
      setSavedCount(data.data.savedCount || 0);
      
      toast.success(`${data.data.contacts?.length || 0} contatos extraídos, ${data.data.savedCount || 0} salvos`);
      loadHistory();
    } catch (error) {
      console.error('URL scrape error:', error);
      toast.error(error instanceof Error ? error.message : 'Erro ao raspar URL');
    } finally {
      setIsLoading(false);
    }
  };

  const toggleExtractType = (type: string) => {
    setExtractTypes(prev => 
      prev.includes(type) 
        ? prev.filter(t => t !== type)
        : [...prev, type]
    );
  };

  const exportToCSV = () => {
    if (contacts.length === 0) {
      toast.error("Nenhum contato para exportar");
      return;
    }

    const headers = ['Nome', 'Email', 'Telefone', 'Endereço', 'Empresa', 'Plataforma', 'URL Origem'];
    const rows = contacts.map(c => [
      c.name || '',
      c.email || '',
      c.phone || '',
      c.address || '',
      c.company || '',
      c.platform || '',
      c.source_url || ''
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `web_contacts_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();

    toast.success("Contatos exportados com sucesso!");
  };

  const getPlatformIcon = (platform: string) => {
    const platformData = SOCIAL_PLATFORMS.find(p => p.id === platform);
    return platformData ? platformData.icon : Globe;
  };

  return (
    <DashboardLayout title="Raspagem Web">
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
            <Globe className="h-8 w-8 text-primary" />
            Raspagem Web & Redes Sociais
          </h1>
          <p className="text-muted-foreground">
            Busca nativa gratuita - Extraia contatos de qualquer site ou rede social
          </p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="web" className="flex items-center gap-2">
              <Search className="h-4 w-4" />
              Busca Web
            </TabsTrigger>
            <TabsTrigger value="social" className="flex items-center gap-2">
              <Sparkles className="h-4 w-4" />
              Redes Sociais
            </TabsTrigger>
            <TabsTrigger value="url" className="flex items-center gap-2">
              <ExternalLink className="h-4 w-4" />
              Raspar URL
            </TabsTrigger>
            <TabsTrigger value="history" className="flex items-center gap-2">
              <RefreshCw className="h-4 w-4" />
              Histórico
            </TabsTrigger>
          </TabsList>

          {/* Web Search Tab */}
          <TabsContent value="web">
            <div className="grid gap-6 md:grid-cols-3">
              <Card className="md:col-span-1">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Settings className="h-5 w-5" />
                    Configurações
                  </CardTitle>
                  <CardDescription>
                    Defina os parâmetros da busca
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Palavra-chave *</Label>
                    <Input
                      placeholder="Ex: restaurante italiano, loja roupas..."
                      value={webQuery}
                      onChange={(e) => setWebQuery(e.target.value)}
                    />
                  </div>

                  <Accordion type="single" collapsible className="w-full">
                    <AccordionItem value="location">
                      <AccordionTrigger className="text-sm">
                        <span className="flex items-center gap-2">
                          <MapPin className="h-4 w-4" />
                          Localização
                        </span>
                      </AccordionTrigger>
                      <AccordionContent className="space-y-3 pt-2">
                        <div className="space-y-2">
                          <Label className="text-xs">Cidade</Label>
                          <Input
                            placeholder="Ex: São Paulo"
                            value={webCity}
                            onChange={(e) => setWebCity(e.target.value)}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs">Estado</Label>
                          <Input
                            placeholder="Ex: SP"
                            value={webState}
                            onChange={(e) => setWebState(e.target.value)}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs">País</Label>
                          <Input
                            placeholder="Ex: Brasil"
                            value={webCountry}
                            onChange={(e) => setWebCountry(e.target.value)}
                          />
                        </div>
                      </AccordionContent>
                    </AccordionItem>

                    <AccordionItem value="category">
                      <AccordionTrigger className="text-sm">
                        <span className="flex items-center gap-2">
                          <Building2 className="h-4 w-4" />
                          Categoria
                        </span>
                      </AccordionTrigger>
                      <AccordionContent className="pt-2">
                        <Select value={webCategory} onValueChange={setWebCategory}>
                          <SelectTrigger>
                            <SelectValue placeholder="Selecione uma categoria" />
                          </SelectTrigger>
                          <SelectContent>
                            {CATEGORIES.map(cat => (
                              <SelectItem key={cat.id} value={cat.id}>
                                {cat.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </AccordionContent>
                    </AccordionItem>

                    <AccordionItem value="extract">
                      <AccordionTrigger className="text-sm">
                        <span className="flex items-center gap-2">
                          <Filter className="h-4 w-4" />
                          O que extrair
                        </span>
                      </AccordionTrigger>
                      <AccordionContent className="space-y-2 pt-2">
                        {EXTRACT_TYPES.map(type => (
                          <div key={type.id} className="flex items-center space-x-2">
                            <Checkbox
                              id={type.id}
                              checked={extractTypes.includes(type.id)}
                              onCheckedChange={() => toggleExtractType(type.id)}
                            />
                            <Label htmlFor={type.id} className="flex items-center gap-2 text-sm cursor-pointer">
                              <type.icon className="h-4 w-4" />
                              {type.name}
                            </Label>
                          </div>
                        ))}
                      </AccordionContent>
                    </AccordionItem>

                    <AccordionItem value="options">
                      <AccordionTrigger className="text-sm">
                        <span className="flex items-center gap-2">
                          <Settings className="h-4 w-4" />
                          Opções
                        </span>
                      </AccordionTrigger>
                      <AccordionContent className="pt-2">
                        <div className="space-y-2">
                          <Label className="text-xs">Limite de resultados</Label>
                          <Select value={webLimit.toString()} onValueChange={(v) => setWebLimit(Number(v))}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="10">10</SelectItem>
                              <SelectItem value="20">20</SelectItem>
                              <SelectItem value="50">50</SelectItem>
                              <SelectItem value="100">100</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  </Accordion>

                  <Button 
                    className="w-full mt-4" 
                    onClick={handleWebSearch}
                    disabled={isLoading || !webQuery.trim()}
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Buscando...
                      </>
                    ) : (
                      <>
                        <Search className="mr-2 h-4 w-4" />
                        Iniciar Busca
                      </>
                    )}
                  </Button>
                </CardContent>
              </Card>

              <Card className="md:col-span-2">
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>Resultados</CardTitle>
                    <CardDescription>
                      {contacts.length} contatos encontrados
                    </CardDescription>
                  </div>
                  <Button variant="outline" onClick={exportToCSV} disabled={contacts.length === 0}>
                    <Download className="mr-2 h-4 w-4" />
                    Exportar CSV
                  </Button>
                </CardHeader>
                <CardContent>
                  {savedCount > 0 && (
                    <div className="flex items-center gap-2 mb-4 p-3 bg-primary/10 rounded-lg border border-primary/20">
                      <CheckCircle className="h-5 w-5 text-primary" />
                      <span className="text-sm">{savedCount} novos contatos salvos automaticamente!</span>
                    </div>
                  )}

                  <Tabs defaultValue="contacts">
                    <TabsList className="mb-4">
                      <TabsTrigger value="contacts">
                        <Mail className="h-4 w-4 mr-2" />
                        Contatos ({contacts.length})
                      </TabsTrigger>
                      <TabsTrigger value="results">
                        <Globe className="h-4 w-4 mr-2" />
                        Sites ({searchResults.length})
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="contacts">
                      {contacts.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                          <Mail className="h-12 w-12 mx-auto mb-4 opacity-50" />
                          <p>Nenhum contato extraído ainda</p>
                          <p className="text-sm mt-2">Faça uma busca para começar</p>
                        </div>
                      ) : (
                        <ScrollArea className="h-[400px]">
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>Nome/Empresa</TableHead>
                                <TableHead>Email</TableHead>
                                <TableHead>Telefone</TableHead>
                                <TableHead>Plataforma</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {contacts.map((contact, index) => (
                                <TableRow key={index}>
                                  <TableCell className="font-medium">
                                    {contact.name || contact.company || '-'}
                                  </TableCell>
                                  <TableCell>{contact.email || '-'}</TableCell>
                                  <TableCell>{contact.phone || '-'}</TableCell>
                                  <TableCell>
                                    <Badge variant="outline">{contact.platform}</Badge>
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </ScrollArea>
                      )}
                    </TabsContent>

                    <TabsContent value="results">
                      {searchResults.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                          <Globe className="h-12 w-12 mx-auto mb-4 opacity-50" />
                          <p>Nenhum site encontrado ainda</p>
                        </div>
                      ) : (
                        <ScrollArea className="h-[400px]">
                          <div className="space-y-3">
                            {searchResults.map((result, index) => (
                              <div key={index} className="p-3 border rounded-lg hover:bg-muted/50 transition-colors">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex-1 min-w-0">
                                    <h4 className="font-medium text-sm truncate">{result.title}</h4>
                                    <a 
                                      href={result.url} 
                                      target="_blank" 
                                      rel="noopener noreferrer"
                                      className="text-xs text-primary hover:underline truncate block"
                                    >
                                      {result.url}
                                    </a>
                                    {result.snippet && (
                                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                                        {result.snippet}
                                      </p>
                                    )}
                                  </div>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => {
                                      setScrapeUrl(result.url);
                                      setActiveTab('url');
                                    }}
                                  >
                                    <ExternalLink className="h-4 w-4" />
                                  </Button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </ScrollArea>
                      )}
                    </TabsContent>
                  </Tabs>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Social Search Tab */}
          <TabsContent value="social">
            <div className="grid gap-6 md:grid-cols-3">
              <Card className="md:col-span-1">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5" />
                    Busca em Redes Sociais
                  </CardTitle>
                  <CardDescription>
                    Encontre perfis e páginas
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Palavra-chave *</Label>
                    <Input
                      placeholder="Ex: marketing digital, fotógrafo..."
                      value={socialQuery}
                      onChange={(e) => setSocialQuery(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Plataforma</Label>
                    <Select value={socialPlatform} onValueChange={setSocialPlatform}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {SOCIAL_PLATFORMS.map(platform => {
                          const Icon = platform.icon;
                          return (
                            <SelectItem key={platform.id} value={platform.id}>
                              <span className="flex items-center gap-2">
                                <Icon className="h-4 w-4" />
                                {platform.name}
                              </span>
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Cidade (opcional)</Label>
                    <Input
                      placeholder="Ex: Rio de Janeiro"
                      value={socialCity}
                      onChange={(e) => setSocialCity(e.target.value)}
                    />
                  </div>

                  <Button 
                    className="w-full" 
                    onClick={handleSocialSearch}
                    disabled={isLoading || !socialQuery.trim()}
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Buscando...
                      </>
                    ) : (
                      <>
                        <Search className="mr-2 h-4 w-4" />
                        Buscar Perfis
                      </>
                    )}
                  </Button>
                </CardContent>
              </Card>

              <Card className="md:col-span-2">
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>Perfis Encontrados</CardTitle>
                    <CardDescription>
                      {searchResults.length} resultados
                    </CardDescription>
                  </div>
                  <Button variant="outline" onClick={exportToCSV} disabled={contacts.length === 0}>
                    <Download className="mr-2 h-4 w-4" />
                    Exportar
                  </Button>
                </CardHeader>
                <CardContent>
                  {savedCount > 0 && (
                    <div className="flex items-center gap-2 mb-4 p-3 bg-primary/10 rounded-lg border border-primary/20">
                      <CheckCircle className="h-5 w-5 text-primary" />
                      <span className="text-sm">{savedCount} contatos salvos!</span>
                    </div>
                  )}

                  {searchResults.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <Sparkles className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>Nenhum perfil encontrado ainda</p>
                      <p className="text-sm mt-2">Busque por palavras-chave ou nomes</p>
                    </div>
                  ) : (
                    <ScrollArea className="h-[400px]">
                      <div className="grid gap-3">
                        {searchResults.map((result, index) => {
                          const Icon = getPlatformIcon(result.platform || 'all');
                          return (
                            <div 
                              key={index} 
                              className="p-4 border rounded-lg hover:bg-muted/50 transition-colors"
                            >
                              <div className="flex items-center gap-3">
                                <div className={`p-2 rounded-full ${
                                  result.platform === 'facebook' ? 'bg-blue-500/20 text-blue-400' :
                                  result.platform === 'instagram' ? 'bg-pink-500/20 text-pink-400' :
                                  result.platform === 'linkedin' ? 'bg-sky-500/20 text-sky-400' :
                                  result.platform === 'twitter' ? 'bg-gray-500/20 text-gray-400' :
                                  result.platform === 'youtube' ? 'bg-red-500/20 text-red-400' :
                                  'bg-primary/20 text-primary'
                                }`}>
                                  <Icon className="h-5 w-5" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <h4 className="font-medium text-sm truncate">{result.title}</h4>
                                  {result.username && (
                                    <p className="text-xs text-muted-foreground">@{result.username}</p>
                                  )}
                                  <a 
                                    href={result.url} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="text-xs text-primary hover:underline truncate block"
                                  >
                                    {result.url}
                                  </a>
                                </div>
                                <Badge variant="secondary">{result.platform}</Badge>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </ScrollArea>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* URL Scrape Tab */}
          <TabsContent value="url">
            <div className="grid gap-6 md:grid-cols-3">
              <Card className="md:col-span-1">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <ExternalLink className="h-5 w-5" />
                    Raspar URL Específica
                  </CardTitle>
                  <CardDescription>
                    Extraia dados de uma página
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>URL da Página *</Label>
                    <Input
                      placeholder="https://exemplo.com/contato"
                      value={scrapeUrl}
                      onChange={(e) => setScrapeUrl(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm">O que extrair</Label>
                    <div className="space-y-2">
                      {EXTRACT_TYPES.map(type => (
                        <div key={type.id} className="flex items-center space-x-2">
                          <Checkbox
                            id={`url-${type.id}`}
                            checked={extractTypes.includes(type.id)}
                            onCheckedChange={() => toggleExtractType(type.id)}
                          />
                          <Label htmlFor={`url-${type.id}`} className="flex items-center gap-2 text-sm cursor-pointer">
                            <type.icon className="h-4 w-4" />
                            {type.name}
                          </Label>
                        </div>
                      ))}
                    </div>
                  </div>

                  <Button 
                    className="w-full" 
                    onClick={handleUrlScrape}
                    disabled={isLoading || !scrapeUrl.trim()}
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Raspando...
                      </>
                    ) : (
                      <>
                        <RefreshCw className="mr-2 h-4 w-4" />
                        Raspar Página
                      </>
                    )}
                  </Button>
                </CardContent>
              </Card>

              <Card className="md:col-span-2">
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>Dados Extraídos</CardTitle>
                    <CardDescription>
                      {contacts.length} itens encontrados
                    </CardDescription>
                  </div>
                  <Button variant="outline" onClick={exportToCSV} disabled={contacts.length === 0}>
                    <Download className="mr-2 h-4 w-4" />
                    Exportar
                  </Button>
                </CardHeader>
                <CardContent>
                  {savedCount > 0 && (
                    <div className="flex items-center gap-2 mb-4 p-3 bg-primary/10 rounded-lg border border-primary/20">
                      <CheckCircle className="h-5 w-5 text-primary" />
                      <span className="text-sm">{savedCount} contatos salvos!</span>
                    </div>
                  )}

                  {contacts.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <ExternalLink className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>Nenhum dado extraído ainda</p>
                      <p className="text-sm mt-2">Cole uma URL e clique em Raspar</p>
                    </div>
                  ) : (
                    <ScrollArea className="h-[400px]">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Email</TableHead>
                            <TableHead>Telefone</TableHead>
                            <TableHead>Endereço</TableHead>
                            <TableHead>Empresa</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {contacts.map((contact, index) => (
                            <TableRow key={index}>
                              <TableCell>{contact.email || '-'}</TableCell>
                              <TableCell>{contact.phone || '-'}</TableCell>
                              <TableCell className="max-w-[200px] truncate">
                                {contact.address || '-'}
                              </TableCell>
                              <TableCell>{contact.company || '-'}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </ScrollArea>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <RefreshCw className="h-5 w-5" />
                  Histórico de Raspagens
                </CardTitle>
                <CardDescription>
                  Últimas operações realizadas
                </CardDescription>
              </CardHeader>
              <CardContent>
                {history.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <RefreshCw className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>Nenhum histórico ainda</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Data</TableHead>
                        <TableHead>Ação</TableHead>
                        <TableHead>Plataforma</TableHead>
                        <TableHead>Alvo</TableHead>
                        <TableHead>Extraídos</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {history.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell className="text-sm">
                            {format(new Date(item.created_at), 'dd/MM/yyyy HH:mm', { locale: ptBR })}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{item.action_type}</Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary">{item.platform}</Badge>
                          </TableCell>
                          <TableCell className="max-w-[200px] truncate text-sm">
                            {item.target_identifier}
                          </TableCell>
                          <TableCell>
                            <Badge className={item.records_extracted > 0 ? 'bg-primary' : 'bg-muted'}>
                              {item.records_extracted}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
