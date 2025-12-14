import { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { 
  Bell, 
  Plus,
  Search,
  Trash2,
  RefreshCw,
  Loader2,
  ExternalLink,
  Eye,
  EyeOff,
  Clock,
  MapPin,
  AlertCircle,
  CheckCircle,
  Facebook,
  Instagram,
  Linkedin,
  Twitter,
  Youtube,
  Sparkles,
  Globe
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

interface KeywordMonitor {
  id: string;
  keyword: string;
  platforms: string[];
  location_city: string | null;
  location_country: string | null;
  is_active: boolean;
  check_frequency: string;
  last_checked_at: string | null;
  next_check_at: string | null;
  total_mentions: number;
  created_at: string;
}

interface KeywordMention {
  id: string;
  monitor_id: string;
  title: string;
  url: string;
  snippet: string;
  platform: string;
  username: string;
  is_read: boolean;
  found_at: string;
}

const PLATFORMS = [
  { id: 'all', name: 'Todas', icon: Globe },
  { id: 'facebook', name: 'Facebook', icon: Facebook },
  { id: 'instagram', name: 'Instagram', icon: Instagram },
  { id: 'twitter', name: 'X (Twitter)', icon: Twitter },
  { id: 'linkedin', name: 'LinkedIn', icon: Linkedin },
  { id: 'youtube', name: 'YouTube', icon: Youtube },
  { id: 'tiktok', name: 'TikTok', icon: Sparkles },
];

const FREQUENCIES = [
  { id: 'hourly', name: 'A cada hora' },
  { id: 'every_6_hours', name: 'A cada 6 horas' },
  { id: 'daily', name: 'Diariamente' },
  { id: 'weekly', name: 'Semanalmente' },
];

export default function KeywordMonitorPage() {
  const { user } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [monitors, setMonitors] = useState<KeywordMonitor[]>([]);
  const [mentions, setMentions] = useState<KeywordMention[]>([]);
  const [selectedMonitor, setSelectedMonitor] = useState<KeywordMonitor | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  // Form state
  const [newKeyword, setNewKeyword] = useState("");
  const [newPlatforms, setNewPlatforms] = useState<string[]>(['all']);
  const [newCity, setNewCity] = useState("");
  const [newCountry, setNewCountry] = useState("Brasil");
  const [newFrequency, setNewFrequency] = useState("daily");

  useEffect(() => {
    if (user) {
      loadMonitors();
      loadUnreadCount();
    }
  }, [user]);

  const loadMonitors = async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('keyword_monitors')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setMonitors((data as KeywordMonitor[]) || []);
    } catch (error) {
      console.error('Error loading monitors:', error);
      toast.error('Erro ao carregar monitores');
    } finally {
      setIsLoading(false);
    }
  };

  const loadUnreadCount = async () => {
    if (!user) return;
    try {
      const { count, error } = await supabase
        .from('keyword_mentions')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('is_read', false);

      if (!error) setUnreadCount(count || 0);
    } catch (error) {
      console.error('Error loading unread count:', error);
    }
  };

  const loadMentions = async (monitorId: string) => {
    if (!user) return;
    try {
      const { data, error } = await supabase.functions.invoke('keyword-monitor', {
        body: {
          action: 'get_mentions',
          monitorId,
          userId: user.id
        }
      });

      if (error) throw error;
      setMentions(data.data || []);
    } catch (error) {
      console.error('Error loading mentions:', error);
    }
  };

  const handleCreateMonitor = async () => {
    if (!user || !newKeyword.trim()) {
      toast.error("Digite uma palavra-chave");
      return;
    }

    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('keyword-monitor', {
        body: {
          action: 'create',
          userId: user.id,
          keyword: newKeyword,
          platforms: newPlatforms,
          locationCity: newCity || null,
          locationCountry: newCountry || null,
          checkFrequency: newFrequency
        }
      });

      if (error) throw error;

      toast.success("Monitor criado com sucesso!");
      setShowCreateDialog(false);
      resetForm();
      loadMonitors();
    } catch (error) {
      toast.error("Erro ao criar monitor");
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleMonitor = async (monitorId: string) => {
    try {
      const { error } = await supabase.functions.invoke('keyword-monitor', {
        body: { action: 'toggle', monitorId }
      });

      if (error) throw error;
      loadMonitors();
    } catch (error) {
      toast.error("Erro ao alterar status");
    }
  };

  const handleDeleteMonitor = async (monitorId: string) => {
    try {
      const { error } = await supabase.functions.invoke('keyword-monitor', {
        body: { action: 'delete', monitorId }
      });

      if (error) throw error;
      toast.success("Monitor removido");
      loadMonitors();
      if (selectedMonitor?.id === monitorId) {
        setSelectedMonitor(null);
        setMentions([]);
      }
    } catch (error) {
      toast.error("Erro ao remover monitor");
    }
  };

  const handleCheckNow = async (monitor: KeywordMonitor) => {
    if (!user) return;
    
    toast.info(`Buscando menções para "${monitor.keyword}"...`);
    
    try {
      const { data, error } = await supabase.functions.invoke('keyword-monitor', {
        body: {
          action: 'check_now',
          monitorId: monitor.id,
          userId: user.id
        }
      });

      if (error) throw error;

      if (data.data.newMentions > 0) {
        toast.success(`${data.data.newMentions} nova(s) menção(ões) encontrada(s)!`);
      } else {
        toast.info("Nenhuma nova menção encontrada");
      }
      
      loadMonitors();
      loadUnreadCount();
      if (selectedMonitor?.id === monitor.id) {
        loadMentions(monitor.id);
      }
    } catch (error) {
      toast.error("Erro ao buscar menções");
    }
  };

  const handleMarkRead = async (mentionIds: string[]) => {
    if (!user || mentionIds.length === 0) return;

    try {
      await supabase.functions.invoke('keyword-monitor', {
        body: {
          action: 'mark_read',
          mentionIds,
          userId: user.id
        }
      });

      setMentions(prev => prev.map(m => 
        mentionIds.includes(m.id) ? { ...m, is_read: true } : m
      ));
      loadUnreadCount();
    } catch (error) {
      console.error('Error marking as read:', error);
    }
  };

  const handleSelectMonitor = (monitor: KeywordMonitor) => {
    setSelectedMonitor(monitor);
    loadMentions(monitor.id);
  };

  const resetForm = () => {
    setNewKeyword("");
    setNewPlatforms(['all']);
    setNewCity("");
    setNewCountry("Brasil");
    setNewFrequency("daily");
  };

  const togglePlatform = (platformId: string) => {
    if (platformId === 'all') {
      setNewPlatforms(['all']);
    } else {
      setNewPlatforms(prev => {
        const filtered = prev.filter(p => p !== 'all');
        if (filtered.includes(platformId)) {
          const result = filtered.filter(p => p !== platformId);
          return result.length === 0 ? ['all'] : result;
        }
        return [...filtered, platformId];
      });
    }
  };

  const getPlatformIcon = (platform: string) => {
    const p = PLATFORMS.find(pl => pl.id === platform);
    return p ? p.icon : Globe;
  };

  const getPlatformColor = (platform: string) => {
    switch (platform) {
      case 'facebook': return 'bg-blue-500/20 text-blue-400';
      case 'instagram': return 'bg-pink-500/20 text-pink-400';
      case 'twitter': return 'bg-gray-500/20 text-gray-400';
      case 'linkedin': return 'bg-sky-500/20 text-sky-400';
      case 'youtube': return 'bg-red-500/20 text-red-400';
      case 'tiktok': return 'bg-purple-500/20 text-purple-400';
      default: return 'bg-primary/20 text-primary';
    }
  };

  return (
    <DashboardLayout title="Monitor de Palavras-chave">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
              <Bell className="h-8 w-8 text-primary" />
              Monitor de Palavras-chave
            </h1>
            <p className="text-muted-foreground">
              Receba alertas quando sua palavra-chave for mencionada nas redes sociais
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            {unreadCount > 0 && (
              <Badge variant="destructive" className="px-3 py-1">
                {unreadCount} não lida(s)
              </Badge>
            )}
            <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="mr-2 h-4 w-4" />
                  Novo Monitor
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Criar Monitor</DialogTitle>
                  <DialogDescription>
                    Configure uma palavra-chave para monitorar
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label>Palavra-chave *</Label>
                    <Input
                      placeholder="Ex: minha marca, produto..."
                      value={newKeyword}
                      onChange={(e) => setNewKeyword(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Plataformas</Label>
                    <div className="flex flex-wrap gap-2">
                      {PLATFORMS.map(platform => {
                        const Icon = platform.icon;
                        const isSelected = newPlatforms.includes(platform.id);
                        return (
                          <Button
                            key={platform.id}
                            type="button"
                            size="sm"
                            variant={isSelected ? "default" : "outline"}
                            onClick={() => togglePlatform(platform.id)}
                            className="gap-1"
                          >
                            <Icon className="h-4 w-4" />
                            {platform.name}
                          </Button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label>Cidade (opcional)</Label>
                      <Input
                        placeholder="São Paulo"
                        value={newCity}
                        onChange={(e) => setNewCity(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>País</Label>
                      <Input
                        placeholder="Brasil"
                        value={newCountry}
                        onChange={(e) => setNewCountry(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Frequência de verificação</Label>
                    <Select value={newFrequency} onValueChange={setNewFrequency}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {FREQUENCIES.map(freq => (
                          <SelectItem key={freq.id} value={freq.id}>
                            {freq.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
                    Cancelar
                  </Button>
                  <Button onClick={handleCreateMonitor} disabled={isLoading || !newKeyword.trim()}>
                    {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Criar Monitor
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Monitors List */}
          <Card className="lg:col-span-1">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Search className="h-5 w-5" />
                Monitores
              </CardTitle>
              <CardDescription>
                {monitors.length} palavra(s)-chave
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading && monitors.length === 0 ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : monitors.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Bell className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Nenhum monitor configurado</p>
                  <p className="text-sm mt-2">Crie um para começar</p>
                </div>
              ) : (
                <ScrollArea className="h-[500px]">
                  <div className="space-y-3">
                    {monitors.map(monitor => (
                      <div
                        key={monitor.id}
                        className={`p-4 border rounded-lg cursor-pointer transition-colors ${
                          selectedMonitor?.id === monitor.id 
                            ? 'border-primary bg-primary/5' 
                            : 'hover:bg-muted/50'
                        }`}
                        onClick={() => handleSelectMonitor(monitor)}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <h4 className="font-medium truncate">{monitor.keyword}</h4>
                              {!monitor.is_active && (
                                <Badge variant="secondary" className="text-xs">Pausado</Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              {monitor.platforms.slice(0, 3).map(p => {
                                const Icon = getPlatformIcon(p);
                                return <Icon key={p} className="h-3 w-3 text-muted-foreground" />;
                              })}
                              {monitor.platforms.length > 3 && (
                                <span className="text-xs text-muted-foreground">
                                  +{monitor.platforms.length - 3}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <Bell className="h-3 w-3" />
                                {monitor.total_mentions}
                              </span>
                              {monitor.last_checked_at && (
                                <span className="flex items-center gap-1">
                                  <Clock className="h-3 w-3" />
                                  {formatDistanceToNow(new Date(monitor.last_checked_at), { 
                                    addSuffix: true, 
                                    locale: ptBR 
                                  })}
                                </span>
                              )}
                            </div>
                          </div>
                          <Switch
                            checked={monitor.is_active}
                            onCheckedChange={() => handleToggleMonitor(monitor.id)}
                            onClick={(e) => e.stopPropagation()}
                          />
                        </div>
                        <div className="flex items-center gap-2 mt-3 pt-3 border-t">
                          <Button 
                            size="sm" 
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCheckNow(monitor);
                            }}
                          >
                            <RefreshCw className="h-4 w-4 mr-1" />
                            Verificar
                          </Button>
                          <Button 
                            size="sm" 
                            variant="ghost"
                            className="text-destructive hover:text-destructive"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteMonitor(monitor.id);
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>

          {/* Mentions */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5" />
                {selectedMonitor ? `Menções: "${selectedMonitor.keyword}"` : 'Menções'}
              </CardTitle>
              <CardDescription>
                {selectedMonitor 
                  ? `${mentions.length} menção(ões) encontrada(s)`
                  : 'Selecione um monitor para ver as menções'
                }
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!selectedMonitor ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Search className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Selecione um monitor à esquerda</p>
                </div>
              ) : mentions.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Bell className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Nenhuma menção encontrada ainda</p>
                  <Button 
                    variant="outline" 
                    className="mt-4"
                    onClick={() => handleCheckNow(selectedMonitor)}
                  >
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Verificar Agora
                  </Button>
                </div>
              ) : (
                <ScrollArea className="h-[500px]">
                  <div className="space-y-3">
                    {mentions.map(mention => {
                      const Icon = getPlatformIcon(mention.platform);
                      return (
                        <div
                          key={mention.id}
                          className={`p-4 border rounded-lg transition-colors ${
                            !mention.is_read ? 'bg-primary/5 border-primary/20' : ''
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <div className={`p-2 rounded-full ${getPlatformColor(mention.platform)}`}>
                              <Icon className="h-5 w-5" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <h4 className="font-medium text-sm truncate">
                                    {mention.title || 'Menção encontrada'}
                                  </h4>
                                  {mention.username && (
                                    <p className="text-xs text-muted-foreground">
                                      @{mention.username}
                                    </p>
                                  )}
                                </div>
                                <div className="flex items-center gap-2">
                                  {!mention.is_read && (
                                    <Badge variant="default" className="text-xs">Nova</Badge>
                                  )}
                                  <Badge variant="outline" className="text-xs capitalize">
                                    {mention.platform}
                                  </Badge>
                                </div>
                              </div>
                              {mention.snippet && (
                                <p className="text-sm text-muted-foreground mt-2 line-clamp-2">
                                  {mention.snippet}
                                </p>
                              )}
                              <div className="flex items-center justify-between mt-3">
                                <span className="text-xs text-muted-foreground">
                                  {format(new Date(mention.found_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                                </span>
                                <div className="flex items-center gap-2">
                                  {!mention.is_read && (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => handleMarkRead([mention.id])}
                                    >
                                      <Eye className="h-4 w-4 mr-1" />
                                      Marcar lida
                                    </Button>
                                  )}
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    asChild
                                  >
                                    <a href={mention.url} target="_blank" rel="noopener noreferrer">
                                      <ExternalLink className="h-4 w-4 mr-1" />
                                      Ver
                                    </a>
                                  </Button>
                                </div>
                              </div>
                            </div>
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
      </div>
    </DashboardLayout>
  );
}
