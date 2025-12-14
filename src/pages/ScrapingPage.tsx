import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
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
  Send
} from "lucide-react";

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

      // Handle requiresBotToken flag
      if (result.requiresBotToken) {
        setRequiresBotToken(true);
        toast.warning("Configure o Bot Token nas configurações para usar esta funcionalidade");
      }

      // Update state based on action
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

  const exportToCSV = () => {
    if (scrapedContacts.length === 0) {
      toast.error("Nenhum contato para exportar");
      return;
    }

    const headers = ['Nome', 'Username', 'Plataforma', 'Fonte', 'Notas'];
    const rows = scrapedContacts.map(c => [
      c.name,
      c.username,
      c.platform,
      c.source,
      c.notes || ''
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
                  Configure o TELEGRAM_BOT_TOKEN nas <a href="/settings" className="underline">Configurações</a> para habilitar a raspagem.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="grid gap-6 md:grid-cols-3">
          <Card className="md:col-span-1">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Search className="h-5 w-5" />
                Configuração
              </CardTitle>
              <CardDescription>
                Configure os parâmetros de raspagem
              </CardDescription>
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

              {action === 'search_contacts' && (
                <div className="space-y-2">
                  <Label>Termo de Busca</Label>
                  <Input
                    placeholder="Nome ou username"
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
              <CardDescription>
                Dados extraídos do Telegram
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="dialogs">
                <TabsList className="mb-4">
                  <TabsTrigger value="dialogs" className="flex items-center gap-2">
                    <MessageSquare className="h-4 w-4" />
                    Diálogos ({dialogs.length})
                  </TabsTrigger>
                  <TabsTrigger value="participants" className="flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    Participantes ({participants.length})
                  </TabsTrigger>
                  <TabsTrigger value="contacts" className="flex items-center gap-2">
                    <Send className="h-4 w-4" />
                    Contatos ({scrapedContacts.length})
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="dialogs">
                  {dialogs.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <MessageSquare className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>Nenhum diálogo encontrado</p>
                      <p className="text-sm">Execute "Listar Diálogos" para ver os grupos/canais</p>
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>ID</TableHead>
                          <TableHead>Título</TableHead>
                          <TableHead>Tipo</TableHead>
                          <TableHead>Username</TableHead>
                          <TableHead>Ações</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {dialogs.map((dialog) => (
                          <TableRow key={dialog.id}>
                            <TableCell className="font-mono text-sm">{dialog.id}</TableCell>
                            <TableCell>{dialog.title}</TableCell>
                            <TableCell>
                              <Badge variant="outline">{dialog.type}</Badge>
                            </TableCell>
                            <TableCell>{dialog.username ? `@${dialog.username}` : '-'}</TableCell>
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
                    <div className="mb-4 p-4 bg-muted rounded-lg">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="font-semibold">{chatInfo.title}</h4>
                          <p className="text-sm text-muted-foreground">
                            {chatInfo.username ? `@${chatInfo.username}` : chatInfo.id}
                          </p>
                        </div>
                        {chatInfo.memberCount && (
                          <Badge variant="secondary">
                            {chatInfo.memberCount} membros
                          </Badge>
                        )}
                      </div>
                    </div>
                  )}
                  
                  {participants.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>Nenhum participante encontrado</p>
                      <p className="text-sm">Selecione um grupo/canal e execute "Obter Participantes"</p>
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>ID</TableHead>
                          <TableHead>Nome</TableHead>
                          <TableHead>Username</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Tipo</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {participants.map((p) => (
                          <TableRow key={p.id}>
                            <TableCell className="font-mono text-sm">{p.id}</TableCell>
                            <TableCell>
                              {[p.firstName, p.lastName].filter(Boolean).join(' ')}
                            </TableCell>
                            <TableCell>{p.username ? `@${p.username}` : '-'}</TableCell>
                            <TableCell>
                              <Badge variant="outline">{p.status}</Badge>
                            </TableCell>
                            <TableCell>
                              {p.isBot ? (
                                <Badge variant="secondary">Bot</Badge>
                              ) : (
                                <Badge variant="default">Usuário</Badge>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </TabsContent>

                <TabsContent value="contacts">
                  <div className="flex justify-end mb-4">
                    <Button 
                      variant="outline" 
                      onClick={exportToCSV}
                      disabled={scrapedContacts.length === 0}
                    >
                      <Download className="mr-2 h-4 w-4" />
                      Exportar CSV
                    </Button>
                  </div>

                  {scrapedContacts.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <Send className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>Nenhum contato raspado</p>
                      <p className="text-sm">Contatos são salvos automaticamente ao raspar participantes</p>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2 mb-4 p-3 bg-green-500/10 rounded-lg border border-green-500/20">
                        <CheckCircle className="h-5 w-5 text-green-500" />
                        <span className="text-sm">
                          {scrapedContacts.length} contatos salvos automaticamente na sua lista
                        </span>
                      </div>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Nome</TableHead>
                            <TableHead>Username</TableHead>
                            <TableHead>Fonte</TableHead>
                            <TableHead>Notas</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {scrapedContacts.map((contact, index) => (
                            <TableRow key={index}>
                              <TableCell>{contact.name}</TableCell>
                              <TableCell>@{contact.username}</TableCell>
                              <TableCell className="text-sm text-muted-foreground">
                                {contact.source}
                              </TableCell>
                              <TableCell className="text-sm text-muted-foreground">
                                {contact.notes}
                              </TableCell>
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
      </div>
    </DashboardLayout>
  );
}
