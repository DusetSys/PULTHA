import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Bell, 
  Search, 
  ExternalLink, 
  CheckCheck, 
  Trash2, 
  RefreshCw,
  MessageSquare,
  AlertCircle,
  Info,
  TrendingUp,
  Settings
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string | null;
  is_read: boolean;
  created_at: string;
  data: any;
}

interface KeywordMention {
  id: string;
  platform: string;
  url: string;
  title: string | null;
  snippet: string | null;
  username: string | null;
  found_at: string;
  is_read: boolean;
  monitor_id: string;
}

export default function NotificationsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [mentions, setMentions] = useState<KeywordMention[]>([]);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState({ notifications: 0, mentions: 0 });

  useEffect(() => {
    if (user) {
      fetchData();
      const cleanup = setupRealtimeSubscription();
      return cleanup;
    }
  }, [user]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [notifResult, mentionsResult] = await Promise.all([
        supabase
          .from('notifications')
          .select('*')
          .eq('user_id', user?.id)
          .order('created_at', { ascending: false })
          .limit(100),
        supabase
          .from('keyword_mentions')
          .select('*')
          .eq('user_id', user?.id)
          .order('found_at', { ascending: false })
          .limit(100)
      ]);

      if (notifResult.data) {
        setNotifications(notifResult.data);
        setUnreadCount(prev => ({
          ...prev,
          notifications: notifResult.data.filter(n => !n.is_read).length
        }));
      }

      if (mentionsResult.data) {
        setMentions(mentionsResult.data);
        setUnreadCount(prev => ({
          ...prev,
          mentions: mentionsResult.data.filter(m => !m.is_read).length
        }));
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const setupRealtimeSubscription = () => {
    const notificationsChannel = supabase
      .channel('notifications-realtime')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user?.id}`
        },
        (payload) => {
          console.log('New notification:', payload);
          const newNotif = payload.new as Notification;
          setNotifications(prev => [newNotif, ...prev]);
          setUnreadCount(prev => ({
            ...prev,
            notifications: prev.notifications + 1
          }));
          toast({
            title: newNotif.title,
            description: newNotif.message || undefined
          });
        }
      )
      .subscribe();

    const mentionsChannel = supabase
      .channel('mentions-realtime')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'keyword_mentions',
          filter: `user_id=eq.${user?.id}`
        },
        (payload) => {
          console.log('New mention:', payload);
          const newMention = payload.new as KeywordMention;
          setMentions(prev => [newMention, ...prev]);
          setUnreadCount(prev => ({
            ...prev,
            mentions: prev.mentions + 1
          }));
          toast({
            title: "Nova menção encontrada!",
            description: newMention.title || newMention.url
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(notificationsChannel);
      supabase.removeChannel(mentionsChannel);
    };
  };

  const markNotificationAsRead = async (id: string) => {
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
    setUnreadCount(prev => ({ ...prev, notifications: Math.max(0, prev.notifications - 1) }));
  };

  const markMentionAsRead = async (id: string) => {
    await supabase.from('keyword_mentions').update({ is_read: true }).eq('id', id);
    setMentions(prev => prev.map(m => m.id === id ? { ...m, is_read: true } : m));
    setUnreadCount(prev => ({ ...prev, mentions: Math.max(0, prev.mentions - 1) }));
  };

  const markAllAsRead = async (type: 'notifications' | 'mentions') => {
    if (type === 'notifications') {
      await supabase.from('notifications').update({ is_read: true }).eq('user_id', user?.id).eq('is_read', false);
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      setUnreadCount(prev => ({ ...prev, notifications: 0 }));
    } else {
      await supabase.from('keyword_mentions').update({ is_read: true }).eq('user_id', user?.id).eq('is_read', false);
      setMentions(prev => prev.map(m => ({ ...m, is_read: true })));
      setUnreadCount(prev => ({ ...prev, mentions: 0 }));
    }
    toast({ title: "Todas marcadas como lidas" });
  };

  const deleteNotification = async (id: string) => {
    await supabase.from('notifications').delete().eq('id', id);
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  const deleteMention = async (id: string) => {
    await supabase.from('keyword_mentions').delete().eq('id', id);
    setMentions(prev => prev.filter(m => m.id !== id));
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'keyword_mention': return <Search className="h-4 w-4" />;
      case 'campaign': return <MessageSquare className="h-4 w-4" />;
      case 'error': return <AlertCircle className="h-4 w-4" />;
      default: return <Info className="h-4 w-4" />;
    }
  };

  const getPlatformColor = (platform: string) => {
    const colors: Record<string, string> = {
      facebook: 'bg-blue-500',
      instagram: 'bg-gradient-to-r from-purple-500 to-pink-500',
      twitter: 'bg-sky-500',
      linkedin: 'bg-blue-700',
      youtube: 'bg-red-500',
      tiktok: 'bg-black',
      reddit: 'bg-orange-500',
      telegram: 'bg-sky-400'
    };
    return colors[platform] || 'bg-muted';
  };

  // Create combined feed
  const combinedFeed = [
    ...notifications.map(n => ({ ...n, itemType: 'notification' as const, sortDate: n.created_at })),
    ...mentions.map(m => ({ ...m, itemType: 'mention' as const, sortDate: m.found_at }))
  ].sort((a, b) => new Date(b.sortDate).getTime() - new Date(a.sortDate).getTime());

  return (
    <DashboardLayout title="Central de Notificações" description="Acompanhe em tempo real todas as menções e alertas">
      <div className="space-y-4 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
              <Bell className="h-6 w-6 sm:h-8 sm:w-8" />
              Central de Notificações
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground">
              Acompanhe em tempo real todas as menções e alertas do sistema
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate('/notifications/settings')}>
              <Settings className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">Configurar</span>
            </Button>
            <Button variant="outline" size="sm" onClick={fetchData} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline ml-2">Atualizar</span>
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <Card>
            <CardContent className="p-3 sm:pt-6 sm:p-6">
              <div className="flex items-center gap-2 sm:gap-4">
                <div className="p-2 sm:p-3 bg-primary/10 rounded-full">
                  <Bell className="h-4 w-4 sm:h-6 sm:w-6 text-primary" />
                </div>
                <div>
                  <p className="text-xs sm:text-sm text-muted-foreground">Total</p>
                  <p className="text-lg sm:text-2xl font-bold">{notifications.length}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-3 sm:pt-6 sm:p-6">
              <div className="flex items-center gap-2 sm:gap-4">
                <div className="p-2 sm:p-3 bg-destructive/10 rounded-full">
                  <AlertCircle className="h-4 w-4 sm:h-6 sm:w-6 text-destructive" />
                </div>
                <div>
                  <p className="text-xs sm:text-sm text-muted-foreground">Não Lidas</p>
                  <p className="text-lg sm:text-2xl font-bold">{unreadCount.notifications}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-3 sm:pt-6 sm:p-6">
              <div className="flex items-center gap-2 sm:gap-4">
                <div className="p-2 sm:p-3 bg-green-500/10 rounded-full">
                  <Search className="h-4 w-4 sm:h-6 sm:w-6 text-green-500" />
                </div>
                <div>
                  <p className="text-xs sm:text-sm text-muted-foreground">Menções</p>
                  <p className="text-lg sm:text-2xl font-bold">{mentions.length}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-3 sm:pt-6 sm:p-6">
              <div className="flex items-center gap-2 sm:gap-4">
                <div className="p-2 sm:p-3 bg-orange-500/10 rounded-full">
                  <TrendingUp className="h-4 w-4 sm:h-6 sm:w-6 text-orange-500" />
                </div>
                <div>
                  <p className="text-xs sm:text-sm text-muted-foreground">Pendentes</p>
                  <p className="text-lg sm:text-2xl font-bold">{unreadCount.mentions}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="all" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="all">
              Todas
              {(unreadCount.notifications + unreadCount.mentions) > 0 && (
                <Badge variant="destructive" className="ml-2">
                  {unreadCount.notifications + unreadCount.mentions}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="notifications">
              Notificações
              {unreadCount.notifications > 0 && (
                <Badge variant="destructive" className="ml-2">{unreadCount.notifications}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="mentions">
              Menções
              {unreadCount.mentions > 0 && (
                <Badge variant="destructive" className="ml-2">{unreadCount.mentions}</Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="all" className="mt-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Feed em Tempo Real</CardTitle>
                <Button variant="outline" size="sm" onClick={() => { markAllAsRead('notifications'); markAllAsRead('mentions'); }}>
                  <CheckCheck className="h-4 w-4 mr-1" />
                  Marcar todas como lidas
                </Button>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[500px]">
                  <div className="space-y-3">
                    {combinedFeed.map((item) => (
                      <div
                        key={item.id}
                        className={`p-4 border rounded-lg transition-colors ${
                          item.is_read ? 'bg-background' : 'bg-primary/5 border-primary/20'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex items-start gap-3 flex-1">
                            <div className={`p-2 rounded-full ${
                              item.itemType === 'mention' ? getPlatformColor((item as any).platform) : 'bg-primary/10'
                            }`}>
                              {item.itemType === 'mention' ? (
                                <Search className="h-4 w-4 text-white" />
                              ) : (
                                getNotificationIcon((item as Notification).type)
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="font-medium truncate">
                                  {item.itemType === 'notification' ? (item as Notification).title : ((item as KeywordMention).title || 'Nova menção')}
                                </p>
                                {!item.is_read && <Badge variant="secondary" className="shrink-0">Novo</Badge>}
                              </div>
                              <p className="text-sm text-muted-foreground line-clamp-2">
                                {item.itemType === 'notification' 
                                  ? (item as Notification).message 
                                  : ((item as KeywordMention).snippet || (item as KeywordMention).url)}
                              </p>
                              <div className="flex items-center gap-2 mt-2">
                                <span className="text-xs text-muted-foreground">
                                  {format(new Date(item.sortDate), "dd MMM 'às' HH:mm", { locale: ptBR })}
                                </span>
                                {item.itemType === 'mention' && (
                                  <Badge variant="outline" className="text-xs capitalize">
                                    {(item as KeywordMention).platform}
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {item.itemType === 'mention' && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  window.open((item as KeywordMention).url, '_blank');
                                  markMentionAsRead(item.id);
                                }}
                              >
                                <ExternalLink className="h-4 w-4" />
                              </Button>
                            )}
                            {!item.is_read && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => item.itemType === 'mention' ? markMentionAsRead(item.id) : markNotificationAsRead(item.id)}
                              >
                                <CheckCheck className="h-4 w-4" />
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => item.itemType === 'mention' ? deleteMention(item.id) : deleteNotification(item.id)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                    {combinedFeed.length === 0 && (
                      <div className="text-center py-12 text-muted-foreground">
                        <Bell className="h-12 w-12 mx-auto mb-4 opacity-50" />
                        <p>Nenhuma notificação ainda</p>
                        <p className="text-sm">Configure monitores de palavras-chave para receber alertas</p>
                        <Button variant="outline" className="mt-4" onClick={() => navigate('/keyword-monitor')}>
                          Configurar Monitores
                        </Button>
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="notifications" className="mt-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Notificações do Sistema</CardTitle>
                <Button variant="outline" size="sm" onClick={() => markAllAsRead('notifications')} disabled={unreadCount.notifications === 0}>
                  <CheckCheck className="h-4 w-4 mr-1" />
                  Marcar todas
                </Button>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[500px]">
                  <div className="space-y-3">
                    {notifications.map((notif) => (
                      <div
                        key={notif.id}
                        className={`p-4 border rounded-lg transition-colors ${
                          notif.is_read ? 'bg-background' : 'bg-primary/5 border-primary/20'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex items-start gap-3 flex-1">
                            <div className="p-2 rounded-full bg-primary/10">
                              {getNotificationIcon(notif.type)}
                            </div>
                            <div className="flex-1">
                              <p className="font-medium">{notif.title}</p>
                              {notif.message && <p className="text-sm text-muted-foreground">{notif.message}</p>}
                              <span className="text-xs text-muted-foreground">
                                {format(new Date(notif.created_at), "dd MMM 'às' HH:mm", { locale: ptBR })}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            {!notif.is_read && (
                              <Button variant="ghost" size="icon" onClick={() => markNotificationAsRead(notif.id)}>
                                <CheckCheck className="h-4 w-4" />
                              </Button>
                            )}
                            <Button variant="ghost" size="icon" onClick={() => deleteNotification(notif.id)}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                    {notifications.length === 0 && (
                      <div className="text-center py-12 text-muted-foreground">
                        <Bell className="h-12 w-12 mx-auto mb-4 opacity-50" />
                        <p>Nenhuma notificação</p>
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="mentions" className="mt-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Menções de Palavras-chave</CardTitle>
                <Button variant="outline" size="sm" onClick={() => markAllAsRead('mentions')} disabled={unreadCount.mentions === 0}>
                  <CheckCheck className="h-4 w-4 mr-1" />
                  Marcar todas
                </Button>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[500px]">
                  <div className="space-y-3">
                    {mentions.map((mention) => (
                      <div
                        key={mention.id}
                        className={`p-4 border rounded-lg transition-colors cursor-pointer hover:bg-muted/50 ${
                          mention.is_read ? 'bg-background' : 'bg-primary/5 border-primary/20'
                        }`}
                        onClick={() => { window.open(mention.url, '_blank'); markMentionAsRead(mention.id); }}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex items-start gap-3 flex-1">
                            <div className={`p-2 rounded-full ${getPlatformColor(mention.platform)}`}>
                              <Search className="h-4 w-4 text-white" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="font-medium truncate">{mention.title || mention.url}</p>
                                {!mention.is_read && <Badge variant="secondary">Novo</Badge>}
                              </div>
                              {mention.snippet && <p className="text-sm text-muted-foreground line-clamp-2">{mention.snippet}</p>}
                              <div className="flex items-center gap-2 mt-2">
                                <Badge variant="outline" className="capitalize">{mention.platform}</Badge>
                                {mention.username && <span className="text-xs text-muted-foreground">@{mention.username}</span>}
                                <span className="text-xs text-muted-foreground">
                                  {format(new Date(mention.found_at), "dd MMM 'às' HH:mm", { locale: ptBR })}
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                            <Button variant="ghost" size="icon" onClick={() => window.open(mention.url, '_blank')}>
                              <ExternalLink className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => deleteMention(mention.id)}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                    {mentions.length === 0 && (
                      <div className="text-center py-12 text-muted-foreground">
                        <Search className="h-12 w-12 mx-auto mb-4 opacity-50" />
                        <p>Nenhuma menção encontrada</p>
                        <p className="text-sm">Configure monitores de palavras-chave para rastrear menções</p>
                        <Button variant="outline" className="mt-4" onClick={() => navigate('/keyword-monitor')}>
                          Configurar Monitores
                        </Button>
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}