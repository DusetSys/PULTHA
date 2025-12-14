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
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { 
  Search, 
  Users, 
  MessageSquare, 
  Download, 
  RefreshCw, 
  AlertCircle,
  CheckCircle,
  Loader2,
  Send,
  Calendar,
  Clock,
  Play,
  Pause,
  Trash2,
  Plus,
  Filter,
  History,
  Zap,
  Shield
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface Dialog {
  id: number;
  title: string;
  type: string;
  username?: string;
  memberCount?: number;
}

interface Participant {
  id: number;
  firstName: string;
  lastName?: string;
  username?: string;
  isBot: boolean;
  status: string;
}

interface ScrapedContact {
  name: string;
  username: string;
  platform: string;
  source: string;
  notes?: string;
}

interface ScheduledScrape {
  id: string;
  name: string;
  target: string;
  target_type: string;
  platform: string;
  frequency: string;
  last_run_at: string | null;
  next_run_at: string | null;
  is_active: boolean;
  total_scraped: number;
  created_at: string;
}

interface ScrapeHistory {
  id: string;
  target: string;
  target_type: string;
  platform: string;
  contacts_found: number;
  contacts_new: number;
  status: string;
  error_message: string | null;
  started_at: string;
  completed_at: string | null;
  scheduled_scrapes?: { name: string };
}

interface ContactFilters {
  platform: string;
  sourceGroup: string;
  dateFrom: string;
  dateTo: string;
  activityScore: string;
  isVerified: string;
}

export default function ScrapingPage() {
  const { user } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [action, setAction] = useState<string>("get_dialogs");
  const [target, setTarget] = useState("");
  const [limit, setLimit] = useState(100);
  
  const [dialogs, setDialogs] = useState<Dialog[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [scrapedContacts, setScrapedContacts] = useState<ScrapedContact[]>([]);
  const [chatInfo, setChatInfo] = useState<any>(null);
  const [resultNote, setResultNote] = useState<string>("");
  const [requiresBotToken, setRequiresBotToken] = useState(false);

  // Scheduled scraping state
  const [schedules, setSchedules] = useState<ScheduledScrape[]>([]);
  const [history, setHistory] = useState<ScrapeHistory[]>([]);
  const [isLoadingSchedules, setIsLoadingSchedules] = useState(false);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newSchedule, setNewSchedule] = useState({
    name: "",
    target: "",
    targetType: "group",
    frequency: "daily"
  });

  // Filters state
  const [filters, setFilters] = useState<ContactFilters>({
    platform: "all",
    sourceGroup: "",
    dateFrom: "",
    dateTo: "",
    activityScore: "all",
    isVerified: "all"
  });
  const [filteredContacts, setFilteredContacts] = useState<any[]>([]);
  const [isLoadingContacts, setIsLoadingContacts] = useState(false);

  // MTProto state
  const [mtprotoSession, setMtprotoSession] = useState<string | null>(null);
  const [mtprotoPhone, setMtprotoPhone] = useState("");
  const [mtprotoCode, setMtprotoCode] = useState("");
  const [mtprotoPassword, setMtprotoPassword] = useState("");
  const [mtprotoStatus, setMtprotoStatus] = useState<'idle' | 'awaiting_code' | 'awaiting_password' | 'authorized' | 'loading'>('idle');
  const [mtprotoMessage, setMtprotoMessage] = useState<string>("");
  const [mtprotoTarget, setMtprotoTarget] = useState("");
  const [mtprotoDialogs, setMtprotoDialogs] = useState<any[]>([]);
  const [mtprotoParticipants, setMtprotoParticipants] = useState<any[]>([]);
  const [mtprotoMessages, setMtprotoMessages] = useState<any[]>([]);
  const [mtprotoLoading, setMtprotoLoading] = useState(false);

  useEffect(() => {
    if (user) {
      loadSchedules();
      loadHistory();
      loadFilteredContacts();
    }
  }, [user]);

  const loadSchedules = async () => {
    if (!user) return;
    setIsLoadingSchedules(true);
    try {
      const { data, error } = await supabase.functions.invoke('scheduled-scraper', {
        body: { action: 'get_schedules', userId: user.id }
      });
      if (error) throw error;
      setSchedules(data.data || []);
    } catch (error) {
      console.error('Error loading schedules:', error);
    } finally {
      setIsLoadingSchedules(false);
    }
  };

  const loadHistory = async () => {
    if (!user) return;
    try {
      const { data, error } = await supabase.functions.invoke('scheduled-scraper', {
        body: { action: 'get_history', userId: user.id, limit: 20 }
      });
      if (error) throw error;
      setHistory(data.data || []);
    } catch (error) {
      console.error('Error loading history:', error);
    }
  };

  const loadFilteredContacts = async () => {
    if (!user) return;
    setIsLoadingContacts(true);
    try {
      let query = supabase
        .from('contacts')
        .select('*')
        .eq('user_id', user.id)
        .order('scraped_at', { ascending: false });

      if (filters.platform !== 'all') {
        query = query.eq('platform', filters.platform);
      }
      if (filters.sourceGroup) {
        query = query.ilike('source_group', `%${filters.sourceGroup}%`);
      }
      if (filters.dateFrom) {
        query = query.gte('scraped_at', filters.dateFrom);
      }
      if (filters.dateTo) {
        query = query.lte('scraped_at', filters.dateTo);
      }
      if (filters.activityScore !== 'all') {
        const score = parseInt(filters.activityScore);
        query = query.gte('activity_score', score);
      }
      if (filters.isVerified !== 'all') {
        query = query.eq('is_verified', filters.isVerified === 'true');
      }

      const { data, error } = await query.limit(100);
      if (error) throw error;
      setFilteredContacts(data || []);
    } catch (error) {
      console.error('Error loading contacts:', error);
    } finally {
      setIsLoadingContacts(false);
    }
  };

  const handleScrape = async () => {
    if (!user) {
      toast.error("Você precisa estar logado");
      return;
    }

    if ((action === 'get_participants' || action === 'get_messages') && !target) {
      toast.error("Informe o grupo/canal alvo");
      return;
    }

    setIsLoading(true);
    setResultNote("");
    setRequiresBotToken(false);

    try {
      const { data, error } = await supabase.functions.invoke('telegram-scraper', {
        body: {
          action,
          target: target || undefined,
          limit,
          userId: user.id
        }
      });

      if (error) throw error;

      if (!data.success) {
        throw new Error(data.error);
      }

      const result = data.data;

      if (result.requiresBotToken) {
        setRequiresBotToken(true);
        toast.warning("Configure o Bot Token nas configurações para usar esta funcionalidade");
      }

      if (action === 'get_dialogs') {
        setDialogs(result.dialogs || []);
        toast.success(`${result.dialogs?.length || 0} diálogos encontrados`);
      } else if (action === 'get_participants') {
        setParticipants(result.participants || []);
        setScrapedContacts(result.contacts || []);
        setChatInfo(result.chat);
        toast.success(`${result.participants?.length || 0} participantes encontrados`);
      }

      if (result.note) {
        setResultNote(result.note);
      }

    } catch (error) {
      console.error('Scraping error:', error);
      toast.error(error instanceof Error ? error.message : 'Erro ao raspar dados');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateSchedule = async () => {
    if (!user) return;
    if (!newSchedule.name || !newSchedule.target) {
      toast.error("Preencha todos os campos");
      return;
    }

    try {
      const { data, error } = await supabase.functions.invoke('scheduled-scraper', {
        body: {
          action: 'create_schedule',
          userId: user.id,
          ...newSchedule
        }
      });

      if (error) throw error;

      toast.success("Agendamento criado com sucesso!");
      setShowCreateDialog(false);
      setNewSchedule({ name: "", target: "", targetType: "group", frequency: "daily" });
      loadSchedules();
    } catch (error) {
      toast.error("Erro ao criar agendamento");
    }
  };

  const handleToggleSchedule = async (scheduleId: string, isActive: boolean) => {
    try {
      const { error } = await supabase.functions.invoke('scheduled-scraper', {
        body: {
          action: 'update_schedule',
          scheduleId,
          isActive
        }
      });

      if (error) throw error;

      toast.success(isActive ? "Agendamento ativado" : "Agendamento pausado");
      loadSchedules();
    } catch (error) {
      toast.error("Erro ao atualizar agendamento");
    }
  };

  const handleDeleteSchedule = async (scheduleId: string) => {
    try {
      const { error } = await supabase.functions.invoke('scheduled-scraper', {
        body: {
          action: 'delete_schedule',
          scheduleId
        }
      });

      if (error) throw error;

      toast.success("Agendamento removido");
      loadSchedules();
    } catch (error) {
      toast.error("Erro ao remover agendamento");
    }
  };

  const handleRunNow = async (scheduleId: string) => {
    try {
      toast.info("Executando raspagem...");
      const { data, error } = await supabase.functions.invoke('scheduled-scraper', {
        body: {
          action: 'run_single',
          scheduleId
        }
      });

      if (error) throw error;

      toast.success(`Raspagem concluída! ${data.data.contactsNew} novos contatos`);
      loadSchedules();
      loadHistory();
      loadFilteredContacts();
    } catch (error) {
      toast.error("Erro ao executar raspagem");
    }
  };

  const handleMTProtoAuth = async () => {
    if (!user || !mtprotoPhone) {
      toast.error("Informe o número de telefone");
      return;
    }

    try {
      setMtprotoLoading(true);
      setMtprotoStatus('loading');
      
      const { data, error } = await supabase.functions.invoke('telegram-mtproto', {
        body: {
          action: 'init_auth',
          phone: mtprotoPhone,
          userId: user.id
        }
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error);

      setMtprotoSession(data.data.sessionId);
      setMtprotoStatus('awaiting_code');
      setMtprotoMessage(data.data.message);
      toast.success("Código enviado para seu Telegram!");
    } catch (error) {
      setMtprotoStatus('idle');
      toast.error(error instanceof Error ? error.message : "Erro na autenticação MTProto");
    } finally {
      setMtprotoLoading(false);
    }
  };

  const handleMTProtoVerify = async () => {
    if (!user || !mtprotoSession || !mtprotoCode) {
      toast.error("Informe o código de verificação");
      return;
    }

    try {
      setMtprotoLoading(true);
      
      const { data, error } = await supabase.functions.invoke('telegram-mtproto', {
        body: {
          action: 'verify_code',
          sessionId: mtprotoSession,
          code: mtprotoCode,
          password: mtprotoPassword || undefined,
          userId: user.id
        }
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error);

      if (data.data.status === 'awaiting_password') {
        setMtprotoStatus('awaiting_password');
        setMtprotoMessage('Verificação em duas etapas ativada. Digite sua senha.');
      } else {
        setMtprotoStatus('authorized');
        setMtprotoMessage(data.data.message);
        toast.success("Autenticação realizada com sucesso!");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro na verificação");
    } finally {
      setMtprotoLoading(false);
    }
  };

  const handleMTProtoGetDialogs = async () => {
    if (!user || !mtprotoSession) return;

    try {
      setMtprotoLoading(true);
      
      const { data, error } = await supabase.functions.invoke('telegram-mtproto', {
        body: {
          action: 'get_dialogs',
          sessionId: mtprotoSession,
          limit: 50,
          userId: user.id
        }
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error);

      setMtprotoDialogs(data.data.dialogs || []);
      toast.success(`${data.data.dialogs?.length || 0} grupos/canais encontrados`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao buscar diálogos");
    } finally {
      setMtprotoLoading(false);
    }
  };

  const handleMTProtoGetParticipants = async () => {
    if (!user || !mtprotoSession || !mtprotoTarget) {
      toast.error("Selecione um grupo/canal");
      return;
    }

    try {
      setMtprotoLoading(true);
      
      const { data, error } = await supabase.functions.invoke('telegram-mtproto', {
        body: {
          action: 'get_participants',
          sessionId: mtprotoSession,
          target: mtprotoTarget,
          limit: 200,
          userId: user.id
        }
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error);

      setMtprotoParticipants(data.data.participants || []);
      toast.success(`${data.data.savedCount || 0} contatos salvos!`);
      loadFilteredContacts();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao buscar participantes");
    } finally {
      setMtprotoLoading(false);
    }
  };

  const handleMTProtoGetMessages = async () => {
    if (!user || !mtprotoSession || !mtprotoTarget) {
      toast.error("Selecione um grupo/canal");
      return;
    }

    try {
      setMtprotoLoading(true);
      
      const { data, error } = await supabase.functions.invoke('telegram-mtproto', {
        body: {
          action: 'get_messages',
          sessionId: mtprotoSession,
          target: mtprotoTarget,
          limit: 100,
          userId: user.id
        }
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error);

      setMtprotoMessages(data.data.messages || []);
      toast.success(`${data.data.totalMessages || 0} mensagens, ${data.data.uniqueSenders || 0} participantes únicos`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao buscar mensagens");
    } finally {
      setMtprotoLoading(false);
    }
  };

  const handleMTProtoLogout = async () => {
    if (!user || !mtprotoSession) return;

    try {
      await supabase.functions.invoke('telegram-mtproto', {
        body: {
          action: 'logout',
          sessionId: mtprotoSession,
          userId: user.id
        }
      });

      setMtprotoSession(null);
      setMtprotoStatus('idle');
      setMtprotoMessage('');
      setMtprotoCode('');
      setMtprotoPassword('');
      setMtprotoDialogs([]);
      setMtprotoParticipants([]);
      setMtprotoMessages([]);
      toast.success("Sessão encerrada");
    } catch (error) {
      toast.error("Erro ao encerrar sessão");
    }
  };

  const exportToCSV = () => {
    const contacts = filteredContacts.length > 0 ? filteredContacts : scrapedContacts;
    if (contacts.length === 0) {
      toast.error("Nenhum contato para exportar");
      return;
    }

    const headers = ['Nome', 'Username', 'Plataforma', 'Fonte', 'Grupo Origem', 'Data Raspagem', 'Score'];
    const rows = contacts.map(c => [
      c.name || '',
      c.username || '',
      c.platform || '',
      c.source || '',
      c.source_group || '',
      c.scraped_at ? format(new Date(c.scraped_at), 'dd/MM/yyyy HH:mm') : '',
      c.activity_score || '0'
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `telegram_contacts_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();

    toast.success("Contatos exportados com sucesso!");
  };

  return (
    <DashboardLayout title="Raspagem Telegram">
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Raspagem Telegram</h1>
          <p className="text-muted-foreground">
            Extraia contatos de grupos e canais do Telegram
          </p>
        </div>

        {requiresBotToken && (
          <Card className="border-warning bg-warning/10">
            <CardContent className="flex items-center gap-3 py-4">
              <AlertCircle className="h-5 w-5 text-warning" />
              <div>
                <p className="font-medium">Bot Token necessário</p>
                <p className="text-sm text-muted-foreground">
                  Configure o TELEGRAM_BOT_TOKEN nas <a href="/settings" className="underline">Configurações</a>.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        <Tabs defaultValue="manual" className="space-y-6">
          <TabsList>
            <TabsTrigger value="manual" className="flex items-center gap-2">
              <Search className="h-4 w-4" />
              Raspagem Manual
            </TabsTrigger>
            <TabsTrigger value="scheduled" className="flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Agendamentos
            </TabsTrigger>
            <TabsTrigger value="contacts" className="flex items-center gap-2">
              <Filter className="h-4 w-4" />
              Contatos & Filtros
            </TabsTrigger>
            <TabsTrigger value="mtproto" className="flex items-center gap-2">
              <Zap className="h-4 w-4" />
              MTProto (Avançado)
            </TabsTrigger>
          </TabsList>

          {/* Manual Scraping Tab */}
          <TabsContent value="manual">
            <div className="grid gap-6 md:grid-cols-3">
              <Card className="md:col-span-1">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Search className="h-5 w-5" />
                    Configuração
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Ação</Label>
                    <Select value={action} onValueChange={setAction}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="get_dialogs">Listar Diálogos</SelectItem>
                        <SelectItem value="get_participants">Obter Participantes</SelectItem>
                        <SelectItem value="get_messages">Obter Mensagens</SelectItem>
                        <SelectItem value="search_contacts">Buscar Contatos</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {(action === 'get_participants' || action === 'get_messages') && (
                    <div className="space-y-2">
                      <Label>Grupo/Canal (ID ou @username)</Label>
                      <Input
                        placeholder="@grupo ou -1001234567890"
                        value={target}
                        onChange={(e) => setTarget(e.target.value)}
                      />
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label>Limite</Label>
                    <Input
                      type="number"
                      min={1}
                      max={1000}
                      value={limit}
                      onChange={(e) => setLimit(Number(e.target.value))}
                    />
                  </div>

                  <Button 
                    className="w-full" 
                    onClick={handleScrape}
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Raspando...
                      </>
                    ) : (
                      <>
                        <RefreshCw className="mr-2 h-4 w-4" />
                        Iniciar Raspagem
                      </>
                    )}
                  </Button>
                </CardContent>
              </Card>

              <Card className="md:col-span-2">
                <CardHeader>
                  <CardTitle>Resultados</CardTitle>
                </CardHeader>
                <CardContent>
                  <Tabs defaultValue="dialogs">
                    <TabsList className="mb-4">
                      <TabsTrigger value="dialogs">
                        <MessageSquare className="h-4 w-4 mr-2" />
                        Diálogos ({dialogs.length})
                      </TabsTrigger>
                      <TabsTrigger value="participants">
                        <Users className="h-4 w-4 mr-2" />
                        Participantes ({participants.length})
                      </TabsTrigger>
                      <TabsTrigger value="scraped">
                        <Send className="h-4 w-4 mr-2" />
                        Contatos ({scrapedContacts.length})
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="dialogs">
                      {dialogs.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                          <MessageSquare className="h-12 w-12 mx-auto mb-4 opacity-50" />
                          <p>Nenhum diálogo encontrado</p>
                        </div>
                      ) : (
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>ID</TableHead>
                              <TableHead>Título</TableHead>
                              <TableHead>Tipo</TableHead>
                              <TableHead>Ações</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {dialogs.map((dialog) => (
                              <TableRow key={dialog.id}>
                                <TableCell className="font-mono text-sm">{dialog.id}</TableCell>
                                <TableCell>{dialog.title}</TableCell>
                                <TableCell><Badge variant="outline">{dialog.type}</Badge></TableCell>
                                <TableCell>
                                  <Button 
                                    size="sm" 
                                    variant="ghost"
                                    onClick={() => {
                                      setTarget(dialog.id.toString());
                                      setAction('get_participants');
                                    }}
                                  >
                                    <Users className="h-4 w-4" />
                                  </Button>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      )}
                    </TabsContent>

                    <TabsContent value="participants">
                      {chatInfo && (
                        <div className="mb-4 p-4 bg-muted rounded-lg flex items-center justify-between">
                          <div>
                            <h4 className="font-semibold">{chatInfo.title}</h4>
                            <p className="text-sm text-muted-foreground">{chatInfo.username ? `@${chatInfo.username}` : chatInfo.id}</p>
                          </div>
                          {chatInfo.memberCount && (
                            <Badge variant="secondary">{chatInfo.memberCount} membros</Badge>
                          )}
                        </div>
                      )}
                      
                      {participants.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                          <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                          <p>Nenhum participante encontrado</p>
                        </div>
                      ) : (
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Nome</TableHead>
                              <TableHead>Username</TableHead>
                              <TableHead>Status</TableHead>
                              <TableHead>Tipo</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {participants.map((p) => (
                              <TableRow key={p.id}>
                                <TableCell>{[p.firstName, p.lastName].filter(Boolean).join(' ')}</TableCell>
                                <TableCell>{p.username ? `@${p.username}` : '-'}</TableCell>
                                <TableCell><Badge variant="outline">{p.status}</Badge></TableCell>
                                <TableCell>
                                  {p.isBot ? <Badge variant="secondary">Bot</Badge> : <Badge>Usuário</Badge>}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      )}
                    </TabsContent>

                    <TabsContent value="scraped">
                      <div className="flex justify-end mb-4">
                        <Button variant="outline" onClick={exportToCSV} disabled={scrapedContacts.length === 0}>
                          <Download className="mr-2 h-4 w-4" />
                          Exportar CSV
                        </Button>
                      </div>

                      {scrapedContacts.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                          <Send className="h-12 w-12 mx-auto mb-4 opacity-50" />
                          <p>Nenhum contato raspado</p>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-2 mb-4 p-3 bg-green-500/10 rounded-lg border border-green-500/20">
                            <CheckCircle className="h-5 w-5 text-green-500" />
                            <span className="text-sm">{scrapedContacts.length} contatos salvos</span>
                          </div>
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>Nome</TableHead>
                                <TableHead>Username</TableHead>
                                <TableHead>Fonte</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {scrapedContacts.map((contact, index) => (
                                <TableRow key={index}>
                                  <TableCell>{contact.name}</TableCell>
                                  <TableCell>@{contact.username}</TableCell>
                                  <TableCell className="text-sm text-muted-foreground">{contact.source}</TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </>
                      )}
                    </TabsContent>
                  </Tabs>

                  {resultNote && (
                    <div className="mt-4 p-4 bg-muted rounded-lg">
                      <div className="flex items-start gap-2">
                        <AlertCircle className="h-5 w-5 text-muted-foreground mt-0.5" />
                        <p className="text-sm text-muted-foreground">{resultNote}</p>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Scheduled Scraping Tab */}
          <TabsContent value="scheduled">
            <div className="grid gap-6 md:grid-cols-2">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Calendar className="h-5 w-5" />
                      Agendamentos
                    </CardTitle>
                    <CardDescription>Raspagem automática programada</CardDescription>
                  </div>
                  <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
                    <DialogTrigger asChild>
                      <Button size="sm">
                        <Plus className="h-4 w-4 mr-2" />
                        Novo
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Novo Agendamento</DialogTitle>
                        <DialogDescription>
                          Configure a raspagem automática de um grupo/canal
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <div className="space-y-2">
                          <Label>Nome do Agendamento</Label>
                          <Input
                            placeholder="Ex: Grupo Marketing"
                            value={newSchedule.name}
                            onChange={(e) => setNewSchedule({ ...newSchedule, name: e.target.value })}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Alvo (ID ou @username)</Label>
                          <Input
                            placeholder="@grupo ou -1001234567890"
                            value={newSchedule.target}
                            onChange={(e) => setNewSchedule({ ...newSchedule, target: e.target.value })}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Tipo</Label>
                          <Select 
                            value={newSchedule.targetType} 
                            onValueChange={(v) => setNewSchedule({ ...newSchedule, targetType: v })}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="group">Grupo</SelectItem>
                              <SelectItem value="channel">Canal</SelectItem>
                              <SelectItem value="supergroup">Supergrupo</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>Frequência</Label>
                          <Select 
                            value={newSchedule.frequency} 
                            onValueChange={(v) => setNewSchedule({ ...newSchedule, frequency: v })}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="hourly">A cada hora</SelectItem>
                              <SelectItem value="daily">Diariamente</SelectItem>
                              <SelectItem value="weekly">Semanalmente</SelectItem>
                              <SelectItem value="monthly">Mensalmente</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <DialogFooter>
                        <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
                          Cancelar
                        </Button>
                        <Button onClick={handleCreateSchedule}>
                          Criar Agendamento
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </CardHeader>
                <CardContent>
                  {isLoadingSchedules ? (
                    <div className="flex justify-center py-8">
                      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                  ) : schedules.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>Nenhum agendamento configurado</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {schedules.map((schedule) => (
                        <div 
                          key={schedule.id} 
                          className="flex items-center justify-between p-4 bg-muted/50 rounded-lg"
                        >
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <h4 className="font-medium">{schedule.name}</h4>
                              <Badge variant={schedule.is_active ? "default" : "secondary"}>
                                {schedule.is_active ? "Ativo" : "Pausado"}
                              </Badge>
                            </div>
                            <p className="text-sm text-muted-foreground">{schedule.target}</p>
                            <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {schedule.frequency === 'hourly' && 'A cada hora'}
                                {schedule.frequency === 'daily' && 'Diário'}
                                {schedule.frequency === 'weekly' && 'Semanal'}
                                {schedule.frequency === 'monthly' && 'Mensal'}
                              </span>
                              <span>{schedule.total_scraped} contatos</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={schedule.is_active}
                              onCheckedChange={(checked) => handleToggleSchedule(schedule.id, checked)}
                            />
                            <Button 
                              size="icon" 
                              variant="ghost"
                              onClick={() => handleRunNow(schedule.id)}
                            >
                              <Play className="h-4 w-4" />
                            </Button>
                            <Button 
                              size="icon" 
                              variant="ghost"
                              onClick={() => handleDeleteSchedule(schedule.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <History className="h-5 w-5" />
                    Histórico de Execuções
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {history.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <History className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>Nenhuma execução registrada</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {history.map((h) => (
                        <div 
                          key={h.id} 
                          className="flex items-center justify-between p-3 bg-muted/50 rounded-lg"
                        >
                          <div>
                            <p className="font-medium text-sm">
                              {h.scheduled_scrapes?.name || h.target}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {format(new Date(h.started_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            {h.status === 'completed' ? (
                              <>
                                <Badge variant="outline" className="text-green-500">
                                  +{h.contacts_new} novos
                                </Badge>
                                <CheckCircle className="h-4 w-4 text-green-500" />
                              </>
                            ) : h.status === 'failed' ? (
                              <>
                                <Badge variant="destructive">Falhou</Badge>
                                <AlertCircle className="h-4 w-4 text-destructive" />
                              </>
                            ) : (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Contacts & Filters Tab */}
          <TabsContent value="contacts">
            <div className="grid gap-6 md:grid-cols-4">
              <Card className="md:col-span-1">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Filter className="h-5 w-5" />
                    Filtros
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Plataforma</Label>
                    <Select 
                      value={filters.platform} 
                      onValueChange={(v) => setFilters({ ...filters, platform: v })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Todas</SelectItem>
                        <SelectItem value="telegram">Telegram</SelectItem>
                        <SelectItem value="whatsapp">WhatsApp</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Grupo de Origem</Label>
                    <Input
                      placeholder="Buscar por grupo..."
                      value={filters.sourceGroup}
                      onChange={(e) => setFilters({ ...filters, sourceGroup: e.target.value })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Data Inicial</Label>
                    <Input
                      type="date"
                      value={filters.dateFrom}
                      onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Data Final</Label>
                    <Input
                      type="date"
                      value={filters.dateTo}
                      onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Score de Atividade</Label>
                    <Select 
                      value={filters.activityScore} 
                      onValueChange={(v) => setFilters({ ...filters, activityScore: v })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Todos</SelectItem>
                        <SelectItem value="50">≥ 50</SelectItem>
                        <SelectItem value="70">≥ 70</SelectItem>
                        <SelectItem value="90">≥ 90</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Verificado</Label>
                    <Select 
                      value={filters.isVerified} 
                      onValueChange={(v) => setFilters({ ...filters, isVerified: v })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Todos</SelectItem>
                        <SelectItem value="true">Verificados</SelectItem>
                        <SelectItem value="false">Não Verificados</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <Button className="w-full" onClick={loadFilteredContacts}>
                    <Search className="mr-2 h-4 w-4" />
                    Aplicar Filtros
                  </Button>
                </CardContent>
              </Card>

              <Card className="md:col-span-3">
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>Contatos Raspados</CardTitle>
                    <CardDescription>
                      {filteredContacts.length} contatos encontrados
                    </CardDescription>
                  </div>
                  <Button variant="outline" onClick={exportToCSV}>
                    <Download className="mr-2 h-4 w-4" />
                    Exportar
                  </Button>
                </CardHeader>
                <CardContent>
                  {isLoadingContacts ? (
                    <div className="flex justify-center py-8">
                      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                  ) : filteredContacts.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>Nenhum contato encontrado</p>
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Nome</TableHead>
                          <TableHead>Username</TableHead>
                          <TableHead>Plataforma</TableHead>
                          <TableHead>Grupo Origem</TableHead>
                          <TableHead>Data</TableHead>
                          <TableHead>Score</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredContacts.map((contact) => (
                          <TableRow key={contact.id}>
                            <TableCell>{contact.name || '-'}</TableCell>
                            <TableCell>{contact.username ? `@${contact.username}` : '-'}</TableCell>
                            <TableCell>
                              <Badge variant="outline">{contact.platform}</Badge>
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {contact.source_group || '-'}
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {contact.scraped_at 
                                ? format(new Date(contact.scraped_at), "dd/MM/yy")
                                : '-'}
                            </TableCell>
                            <TableCell>
                              <Badge 
                                variant={contact.activity_score >= 70 ? "default" : "secondary"}
                              >
                                {contact.activity_score || 0}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* MTProto Tab */}
          <TabsContent value="mtproto">
            <div className="grid gap-6 md:grid-cols-2">
              {/* Authentication Card */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Zap className="h-5 w-5" />
                    MTProto API
                  </CardTitle>
                  <CardDescription>
                    Acesso completo à API do Telegram (todos os membros)
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {mtprotoStatus === 'idle' && (
                    <>
                      <div className="p-4 bg-muted rounded-lg">
                        <div className="flex items-center gap-2 text-sm font-medium mb-2">
                          <Shield className="h-4 w-4" />
                          Autenticação Necessária
                        </div>
                        <p className="text-sm text-muted-foreground">
                          O MTProto requer autenticação com seu número de telefone do Telegram.
                          Isso permite acesso a TODOS os membros de grupos, não apenas administradores.
                        </p>
                      </div>

                      <div className="space-y-2">
                        <Label>Número de Telefone (com código do país)</Label>
                        <Input
                          placeholder="+5511999999999"
                          value={mtprotoPhone}
                          onChange={(e) => setMtprotoPhone(e.target.value)}
                        />
                      </div>

                      <Button 
                        className="w-full" 
                        onClick={handleMTProtoAuth}
                        disabled={!mtprotoPhone || mtprotoLoading}
                      >
                        {mtprotoLoading ? (
                          <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Enviando...</>
                        ) : (
                          <>Iniciar Autenticação</>
                        )}
                      </Button>
                    </>
                  )}

                  {mtprotoStatus === 'awaiting_code' && (
                    <>
                      <div className="p-4 bg-primary/10 rounded-lg">
                        <p className="text-sm">{mtprotoMessage}</p>
                      </div>

                      <div className="space-y-2">
                        <Label>Código de Verificação (5 dígitos)</Label>
                        <Input
                          placeholder="12345"
                          value={mtprotoCode}
                          onChange={(e) => setMtprotoCode(e.target.value)}
                          maxLength={5}
                        />
                      </div>

                      <Button 
                        className="w-full" 
                        onClick={handleMTProtoVerify}
                        disabled={!mtprotoCode || mtprotoLoading}
                      >
                        {mtprotoLoading ? (
                          <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Verificando...</>
                        ) : (
                          <>Verificar Código</>
                        )}
                      </Button>
                    </>
                  )}

                  {mtprotoStatus === 'awaiting_password' && (
                    <>
                      <div className="p-4 bg-yellow-500/10 rounded-lg border border-yellow-500/20">
                        <p className="text-sm">{mtprotoMessage}</p>
                      </div>

                      <div className="space-y-2">
                        <Label>Senha de Verificação em Duas Etapas</Label>
                        <Input
                          type="password"
                          placeholder="Sua senha 2FA"
                          value={mtprotoPassword}
                          onChange={(e) => setMtprotoPassword(e.target.value)}
                        />
                      </div>

                      <Button 
                        className="w-full" 
                        onClick={handleMTProtoVerify}
                        disabled={!mtprotoPassword || mtprotoLoading}
                      >
                        {mtprotoLoading ? (
                          <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Verificando...</>
                        ) : (
                          <>Confirmar Senha</>
                        )}
                      </Button>
                    </>
                  )}

                  {mtprotoStatus === 'authorized' && (
                    <>
                      <div className="p-4 bg-green-500/10 rounded-lg border border-green-500/20">
                        <div className="flex items-center gap-2 text-green-500 font-medium">
                          <CheckCircle className="h-4 w-4" />
                          Autenticado com Sucesso
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">{mtprotoMessage}</p>
                      </div>

                      <div className="space-y-2">
                        <Label>Grupo/Canal (ID ou @username)</Label>
                        <Input
                          placeholder="@grupo ou -1001234567890"
                          value={mtprotoTarget}
                          onChange={(e) => setMtprotoTarget(e.target.value)}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <Button 
                          onClick={handleMTProtoGetDialogs}
                          disabled={mtprotoLoading}
                          variant="outline"
                        >
                          {mtprotoLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageSquare className="mr-2 h-4 w-4" />}
                          Listar Grupos
                        </Button>
                        <Button 
                          onClick={handleMTProtoGetParticipants}
                          disabled={mtprotoLoading || !mtprotoTarget}
                        >
                          {mtprotoLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Users className="mr-2 h-4 w-4" />}
                          Raspar Membros
                        </Button>
                      </div>

                      <Button 
                        onClick={handleMTProtoGetMessages}
                        disabled={mtprotoLoading || !mtprotoTarget}
                        variant="secondary"
                        className="w-full"
                      >
                        {mtprotoLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                        Extrair de Mensagens
                      </Button>

                      <Button 
                        onClick={handleMTProtoLogout}
                        variant="ghost"
                        className="w-full text-destructive"
                      >
                        Encerrar Sessão
                      </Button>
                    </>
                  )}
                </CardContent>
              </Card>

              {/* Results Card */}
              <Card>
                <CardHeader>
                  <CardTitle>Resultados MTProto</CardTitle>
                  <CardDescription>
                    Dados extraídos via API completa
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Tabs defaultValue="dialogs">
                    <TabsList className="mb-4">
                      <TabsTrigger value="dialogs">
                        Grupos ({mtprotoDialogs.length})
                      </TabsTrigger>
                      <TabsTrigger value="participants">
                        Membros ({mtprotoParticipants.length})
                      </TabsTrigger>
                      <TabsTrigger value="messages">
                        Mensagens ({mtprotoMessages.length})
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="dialogs">
                      {mtprotoDialogs.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                          <MessageSquare className="h-12 w-12 mx-auto mb-4 opacity-50" />
                          <p>Clique em "Listar Grupos" para ver seus grupos</p>
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-96 overflow-y-auto">
                          {mtprotoDialogs.map((dialog) => (
                            <div 
                              key={dialog.id}
                              className="flex items-center justify-between p-3 bg-muted/50 rounded-lg cursor-pointer hover:bg-muted transition-colors"
                              onClick={() => setMtprotoTarget(dialog.username ? `@${dialog.username}` : dialog.id.toString())}
                            >
                              <div>
                                <p className="font-medium">{dialog.title}</p>
                                <p className="text-xs text-muted-foreground">
                                  {dialog.type} • {dialog.memberCount?.toLocaleString()} membros
                                </p>
                              </div>
                              <Badge variant="outline">{dialog.type}</Badge>
                            </div>
                          ))}
                        </div>
                      )}
                    </TabsContent>

                    <TabsContent value="participants">
                      {mtprotoParticipants.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                          <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                          <p>Selecione um grupo e clique em "Raspar Membros"</p>
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-96 overflow-y-auto">
                          {mtprotoParticipants.map((p) => (
                            <div key={p.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                              <div>
                                <p className="font-medium">{p.firstName} {p.lastName}</p>
                                <p className="text-xs text-muted-foreground">
                                  {p.username ? `@${p.username}` : p.phone || 'Sem username'}
                                </p>
                              </div>
                              <Badge variant={p.status === 'online' ? 'default' : 'secondary'}>
                                {p.status}
                              </Badge>
                            </div>
                          ))}
                        </div>
                      )}
                    </TabsContent>

                    <TabsContent value="messages">
                      {mtprotoMessages.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                          <Send className="h-12 w-12 mx-auto mb-4 opacity-50" />
                          <p>Selecione um grupo e clique em "Extrair de Mensagens"</p>
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-96 overflow-y-auto">
                          {mtprotoMessages.map((msg) => (
                            <div key={msg.id} className="p-3 bg-muted/50 rounded-lg">
                              <div className="flex items-center justify-between mb-1">
                                <span className="font-medium text-sm">
                                  {msg.sender.firstName} {msg.sender.username ? `(@${msg.sender.username})` : ''}
                                </span>
                                <span className="text-xs text-muted-foreground">
                                  {format(new Date(msg.date), "dd/MM HH:mm")}
                                </span>
                              </div>
                              <p className="text-sm text-muted-foreground line-clamp-2">{msg.text}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </TabsContent>
                  </Tabs>

                  {mtprotoStatus !== 'authorized' && (
                    <div className="mt-6 space-y-4">
                      <h4 className="font-medium">Capacidades do MTProto</h4>
                      <div className="space-y-3">
                        <div className="flex items-start gap-3">
                          <CheckCircle className="h-5 w-5 text-green-500 mt-0.5" />
                          <div>
                            <p className="font-medium">Todos os Membros</p>
                            <p className="text-sm text-muted-foreground">
                              Acesso a TODOS os membros do grupo, não apenas admins
                            </p>
                          </div>
                        </div>
                        <div className="flex items-start gap-3">
                          <CheckCircle className="h-5 w-5 text-green-500 mt-0.5" />
                          <div>
                            <p className="font-medium">Perfis Detalhados</p>
                            <p className="text-sm text-muted-foreground">
                              Nome, bio, foto, último acesso, telefone
                            </p>
                          </div>
                        </div>
                        <div className="flex items-start gap-3">
                          <CheckCircle className="h-5 w-5 text-green-500 mt-0.5" />
                          <div>
                            <p className="font-medium">Histórico Completo</p>
                            <p className="text-sm text-muted-foreground">
                              Todas as mensagens e extração de participantes ativos
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
