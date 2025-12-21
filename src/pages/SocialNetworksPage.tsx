import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePlatformAccountCounts } from "@/hooks/usePlatformAccountCounts";
import { useAccountStatus, PlatformStatus } from "@/hooks/useAccountStatus";
import { AccountStatusCard, AccountStatusIndicator } from "@/components/AccountStatusCard";
import { SetupWizard } from "@/components/SetupWizard";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  MessageCircle,
  Send,
  Instagram,
  Facebook,
  Twitter,
  Youtube,
  Music2,
  Phone,
  Disc,
  MessageSquare,
  Tv,
  Music,
  Linkedin,
  Image,
  Ghost,
  BookOpen,
  HelpCircle,
  Search,
  Plus,
  CheckCircle,
  AlertCircle,
  Users,
  ArrowLeft,
  Settings,
  Trash2,
  ExternalLink,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Platform {
  id: string;
  name: string;
  icon: React.ElementType;
  bgClass: string;
  description: string;
  category: string;
  contactType: string;
  contactLabel: string;
  contactPlaceholder: string;
}

const allPlatforms: Platform[] = [
  // Mensagens
  { id: "whatsapp", name: "WhatsApp", icon: Phone, bgClass: "bg-whatsapp", description: "Contatos telefônicos, validação de números", category: "Mensagens", contactType: "phone", contactLabel: "Telefone", contactPlaceholder: "+55 11 99999-9999" },
  { id: "telegram", name: "Telegram", icon: Send, bgClass: "bg-telegram", description: "Grupos, canais e bots", category: "Mensagens", contactType: "username", contactLabel: "Username", contactPlaceholder: "@username" },
  { id: "messenger", name: "Messenger", icon: MessageCircle, bgClass: "bg-blue-500", description: "Mensagens do Facebook", category: "Mensagens", contactType: "profile_url", contactLabel: "Link do Perfil", contactPlaceholder: "facebook.com/username" },
  { id: "viber", name: "Viber", icon: Phone, bgClass: "bg-viber", description: "Contatos e grupos", category: "Mensagens", contactType: "phone", contactLabel: "Telefone", contactPlaceholder: "+55 11 99999-9999" },
  { id: "wechat", name: "WeChat", icon: MessageCircle, bgClass: "bg-green-500", description: "Rede social chinesa", category: "Mensagens", contactType: "wechat_id", contactLabel: "WeChat ID", contactPlaceholder: "wechat_id" },
  { id: "discord", name: "Discord", icon: Disc, bgClass: "bg-discord", description: "Servidores e comunidades", category: "Mensagens", contactType: "username", contactLabel: "Username#Tag", contactPlaceholder: "usuario#1234" },
  
  // Social
  { id: "instagram", name: "Instagram", icon: Instagram, bgClass: "bg-gradient-to-r from-instagram-pink to-instagram-orange", description: "Perfis, seguidores, hashtags", category: "Social", contactType: "username", contactLabel: "Username", contactPlaceholder: "@username" },
  { id: "facebook", name: "Facebook", icon: Facebook, bgClass: "bg-facebook", description: "Páginas, grupos, perfis", category: "Social", contactType: "profile_url", contactLabel: "Link do Perfil", contactPlaceholder: "facebook.com/username" },
  { id: "twitter", name: "X (Twitter)", icon: Twitter, bgClass: "bg-foreground/20", description: "Tweets, seguidores, hashtags", category: "Social", contactType: "username", contactLabel: "Username", contactPlaceholder: "@username" },
  { id: "threads", name: "Threads", icon: MessageSquare, bgClass: "bg-foreground/20", description: "Rede social da Meta", category: "Social", contactType: "username", contactLabel: "Username", contactPlaceholder: "@username" },
  { id: "linkedin", name: "LinkedIn", icon: Linkedin, bgClass: "bg-blue-600", description: "Conexões profissionais", category: "Social", contactType: "profile_url", contactLabel: "Link do Perfil", contactPlaceholder: "linkedin.com/in/username" },
  { id: "pinterest", name: "Pinterest", icon: Image, bgClass: "bg-red-600", description: "Pins e boards", category: "Social", contactType: "username", contactLabel: "Username", contactPlaceholder: "@username" },
  { id: "snapchat", name: "Snapchat", icon: Ghost, bgClass: "bg-yellow-400", description: "Stories e snaps", category: "Social", contactType: "username", contactLabel: "Username", contactPlaceholder: "username" },
  { id: "reddit", name: "Reddit", icon: MessageSquare, bgClass: "bg-orange-500", description: "Subreddits e posts", category: "Social", contactType: "username", contactLabel: "Username", contactPlaceholder: "u/username" },
  { id: "tumblr", name: "Tumblr", icon: BookOpen, bgClass: "bg-blue-900", description: "Blogs e posts", category: "Social", contactType: "blog_url", contactLabel: "Blog URL", contactPlaceholder: "username.tumblr.com" },
  { id: "quora", name: "Quora", icon: HelpCircle, bgClass: "bg-red-700", description: "Perguntas e respostas", category: "Social", contactType: "profile_url", contactLabel: "Link do Perfil", contactPlaceholder: "quora.com/profile/username" },
  
  // Vídeo
  { id: "youtube", name: "YouTube", icon: Youtube, bgClass: "bg-youtube", description: "Canais e vídeos", category: "Vídeo", contactType: "channel_url", contactLabel: "Link do Canal", contactPlaceholder: "youtube.com/@channel" },
  { id: "tiktok", name: "TikTok", icon: Music2, bgClass: "bg-tiktok", description: "Vídeos curtos e trends", category: "Vídeo", contactType: "username", contactLabel: "Username", contactPlaceholder: "@username" },
  { id: "twitch", name: "Twitch", icon: Tv, bgClass: "bg-purple-500", description: "Streams ao vivo", category: "Vídeo", contactType: "username", contactLabel: "Username", contactPlaceholder: "username" },
  { id: "capcut", name: "CapCut", icon: Music2, bgClass: "bg-tiktok", description: "Edição de vídeos", category: "Vídeo", contactType: "username", contactLabel: "Username", contactPlaceholder: "@username" },
  
  // Áudio
  { id: "spotify", name: "Spotify", icon: Music, bgClass: "bg-green-500", description: "Playlists e artistas", category: "Áudio", contactType: "profile_url", contactLabel: "Link do Perfil", contactPlaceholder: "open.spotify.com/user/..." },
];

const categories = ["Mensagens", "Social", "Vídeo", "Áudio"];

interface Contact {
  id: string;
  name: string | null;
  username: string | null;
  phone: string | null;
  email: string | null;
  platform: string;
}

export default function SocialNetworksPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const { counts: platformCounts } = usePlatformAccountCounts();
  const { platformStatuses, loading: statusLoading, hasAnyAccount, getOverallHealth } = useAccountStatus();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedPlatform, setSelectedPlatform] = useState<Platform | null>(null);
  const [platformContacts, setPlatformContacts] = useState<Contact[]>([]);
  const [loadingContacts, setLoadingContacts] = useState(false);

  // Fetch contacts when platform is selected
  useEffect(() => {
    if (!selectedPlatform || !user) {
      setPlatformContacts([]);
      return;
    }

    const fetchContacts = async () => {
      setLoadingContacts(true);
      try {
        const { data, error } = await supabase
          .from("contacts")
          .select("id, name, username, phone, email, platform")
          .eq("user_id", user.id)
          .eq("platform", selectedPlatform.id)
          .limit(100);

        if (error) throw error;
        setPlatformContacts(data || []);
      } catch (error) {
        console.error("Error fetching contacts:", error);
      } finally {
        setLoadingContacts(false);
      }
    };

    fetchContacts();
  }, [selectedPlatform, user]);

  const filteredPlatforms = allPlatforms.filter((platform) => {
    const matchesSearch = platform.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = !selectedCategory || platform.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const handlePlatformClick = (platform: Platform) => {
    setSelectedPlatform(platform);
  };

  const handleBackToList = () => {
    setSelectedPlatform(null);
  };

  const handleGoToAccounts = () => {
    if (!selectedPlatform) return;

    if (selectedPlatform.id === "whatsapp") {
      navigate("/accounts/whatsapp");
      return;
    }

    navigate(`/platform/${selectedPlatform.id}`);
  };

  const handleGoToContacts = () => {
    navigate("/contacts");
  };

  const getTotalAccounts = () => {
    return Object.values(platformCounts).reduce((sum, count) => sum + count, 0);
  };

  const health = getOverallHealth();

  // Platform detail view
  if (selectedPlatform) {
    const Icon = selectedPlatform.icon;
    const count = platformCounts[selectedPlatform.id] || 0;
    const status = platformStatuses[selectedPlatform.id];

    return (
      <DashboardLayout title={selectedPlatform.name} description={selectedPlatform.description}>
        <SetupWizard />
        
        <Button variant="ghost" onClick={handleBackToList} className="mb-4 gap-2">
          <ArrowLeft className="w-4 h-4" /> Voltar
        </Button>

        {/* Platform header */}
        <Card className="glass mb-6">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className={`w-16 h-16 rounded-2xl ${selectedPlatform.bgClass} flex items-center justify-center`}>
                <Icon className="w-8 h-8 text-white" />
              </div>
              <div className="flex-1">
                <h2 className="text-2xl font-display font-bold">{selectedPlatform.name}</h2>
                <p className="text-muted-foreground">{selectedPlatform.description}</p>
              </div>
              <div className="text-right">
                <p className="text-3xl font-bold text-primary">{count}</p>
                <p className="text-xs text-muted-foreground uppercase">contas cadastradas</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Tabs defaultValue="accounts" className="space-y-4">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="accounts">Contas ({count})</TabsTrigger>
            <TabsTrigger value="contacts">Contatos ({platformContacts.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="accounts" className="space-y-4">
            {status && status.accounts.length > 0 ? (
              <div className="space-y-3">
                {status.accounts.map((account) => (
                  <AccountStatusCard key={account.id} account={account} />
                ))}
              </div>
            ) : (
              <Card className="glass">
                <CardContent className="p-8 text-center">
                  <div className="w-16 h-16 rounded-full bg-muted/50 flex items-center justify-center mx-auto mb-4">
                    <AlertCircle className="w-8 h-8 text-muted-foreground" />
                  </div>
                  <h3 className="font-semibold mb-2">Nenhuma conta cadastrada</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Adicione uma conta de {selectedPlatform.name} para começar a usar.
                  </p>
                  <Button onClick={handleGoToAccounts} className="gap-2">
                    <Plus className="w-4 h-4" /> Adicionar Conta
                  </Button>
                </CardContent>
              </Card>
            )}

            <Button onClick={handleGoToAccounts} variant="outline" className="w-full gap-2">
              <Settings className="w-4 h-4" /> Gerenciar Contas
            </Button>
          </TabsContent>

          <TabsContent value="contacts" className="space-y-4">
            {/* Contact type info */}
            <Card className="glass border-primary/30 bg-primary/5">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-lg ${selectedPlatform.bgClass} flex items-center justify-center`}>
                    <Icon className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="font-medium">Tipo de contato: {selectedPlatform.contactLabel}</p>
                    <p className="text-xs text-muted-foreground">Ex: {selectedPlatform.contactPlaceholder}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {loadingContacts ? (
              <div className="flex items-center justify-center py-8">
                <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              </div>
            ) : platformContacts.length > 0 ? (
              <div className="space-y-2">
                {platformContacts.map((contact) => (
                  <Card key={contact.id} className="glass">
                    <CardContent className="p-4 flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                        <Users className="w-5 h-5 text-muted-foreground" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{contact.name || contact.username || contact.phone || "Sem nome"}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {selectedPlatform.contactType === "phone" && contact.phone}
                          {selectedPlatform.contactType === "username" && contact.username}
                          {selectedPlatform.contactType === "email" && contact.email}
                          {!contact.phone && !contact.username && !contact.email && "Sem informação"}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                ))}
                
                {platformContacts.length >= 100 && (
                  <p className="text-xs text-center text-muted-foreground">
                    Mostrando os primeiros 100 contatos
                  </p>
                )}
              </div>
            ) : (
              <Card className="glass">
                <CardContent className="p-8 text-center">
                  <div className="w-16 h-16 rounded-full bg-muted/50 flex items-center justify-center mx-auto mb-4">
                    <Users className="w-8 h-8 text-muted-foreground" />
                  </div>
                  <h3 className="font-semibold mb-2">Nenhum contato</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Você ainda não tem contatos de {selectedPlatform.name}.
                  </p>
                </CardContent>
              </Card>
            )}

            <Button onClick={handleGoToContacts} variant="outline" className="w-full gap-2">
              <ExternalLink className="w-4 h-4" /> Ver Todos os Contatos
            </Button>
          </TabsContent>
        </Tabs>
      </DashboardLayout>
    );
  }

  // Platform list view
  return (
    <DashboardLayout title="Redes Sociais" description="Cadastre e gerencie suas contas em todas as plataformas">
      <SetupWizard />

      {/* Overall health stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        <Card className="glass col-span-2 md:col-span-1">
          <CardContent className="p-4 text-center">
            <p className="text-3xl font-display font-bold text-primary">{getTotalAccounts()}</p>
            <p className="text-xs text-muted-foreground uppercase">Total Contas</p>
          </CardContent>
        </Card>
        <Card className="glass">
          <CardContent className="p-4 text-center">
            <p className="text-3xl font-display font-bold text-green-500">
              {Object.values(platformStatuses).reduce((sum, p) => sum + p.online, 0)}
            </p>
            <p className="text-xs text-muted-foreground uppercase">Online</p>
          </CardContent>
        </Card>
        <Card className="glass">
          <CardContent className="p-4 text-center">
            <p className="text-3xl font-display font-bold text-yellow-500">
              {Object.values(platformStatuses).reduce((sum, p) => sum + p.warning, 0)}
            </p>
            <p className="text-xs text-muted-foreground uppercase">Atenção</p>
          </CardContent>
        </Card>
        <Card className="glass">
          <CardContent className="p-4 text-center">
            <p className="text-3xl font-display font-bold text-red-500">
              {Object.values(platformStatuses).reduce((sum, p) => sum + p.offline, 0)}
            </p>
            <p className="text-xs text-muted-foreground uppercase">Offline</p>
          </CardContent>
        </Card>
        <Card className="glass">
          <CardContent className="p-4 text-center">
            <p className="text-3xl font-display font-bold text-blue-500">
              {Object.values(platformStatuses).reduce((sum, p) => sum + p.pending, 0)}
            </p>
            <p className="text-xs text-muted-foreground uppercase">Pendente</p>
          </CardContent>
        </Card>
      </div>

      {/* Health indicator */}
      {hasAnyAccount && (
        <Card className={`glass mb-6 border-2 ${
          health.percentage >= 80 ? "border-green-500/30 bg-green-500/5" :
          health.percentage >= 60 ? "border-yellow-500/30 bg-yellow-500/5" :
          "border-red-500/30 bg-red-500/5"
        }`}>
          <CardContent className="p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                health.percentage >= 80 ? "bg-green-500/20" :
                health.percentage >= 60 ? "bg-yellow-500/20" :
                "bg-red-500/20"
              }`}>
                <CheckCircle className={`w-6 h-6 ${
                  health.percentage >= 80 ? "text-green-500" :
                  health.percentage >= 60 ? "text-yellow-500" :
                  "text-red-500"
                }`} />
              </div>
              <div>
                <p className="font-semibold">Saúde das Contas: {health.label}</p>
                <p className="text-sm text-muted-foreground">{health.percentage}% das contas funcionando normalmente</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Search and filters */}
      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Buscar plataforma..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button
            variant={selectedCategory === null ? "default" : "outline"}
            size="sm"
            onClick={() => setSelectedCategory(null)}
          >
            Todas
          </Button>
          {categories.map((cat) => (
            <Button
              key={cat}
              variant={selectedCategory === cat ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </Button>
          ))}
        </div>
      </div>

      {/* Platforms grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredPlatforms.map((platform) => {
          const Icon = platform.icon;
          const count = platformCounts[platform.id] || 0;
          const status = platformStatuses[platform.id];
          const hasAccounts = count > 0;

          return (
            <Card
              key={platform.id}
              className="glass cursor-pointer hover:shadow-lg hover:scale-[1.02] transition-all duration-300"
              onClick={() => handlePlatformClick(platform)}
            >
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div className={`w-12 h-12 rounded-xl ${platform.bgClass} flex items-center justify-center`}>
                    <Icon className="w-6 h-6 text-white" />
                  </div>
                  <div className="flex items-center gap-2">
                    {hasAccounts && status ? (
                      <div className="flex gap-1">
                        {status.online > 0 && (
                          <Badge variant="default" className="bg-green-500/20 text-green-500 border-green-500/30 px-2">
                            {status.online}
                          </Badge>
                        )}
                        {status.warning > 0 && (
                          <Badge variant="default" className="bg-yellow-500/20 text-yellow-500 border-yellow-500/30 px-2">
                            {status.warning}
                          </Badge>
                        )}
                        {status.offline > 0 && (
                          <Badge variant="default" className="bg-red-500/20 text-red-500 border-red-500/30 px-2">
                            {status.offline}
                          </Badge>
                        )}
                      </div>
                    ) : (
                      <Badge variant="outline" className="text-muted-foreground">
                        <AlertCircle className="w-3 h-3 mr-1" />
                        Sem contas
                      </Badge>
                    )}
                  </div>
                </div>
                <CardTitle className="text-lg mt-3">{platform.name}</CardTitle>
                <CardDescription className="text-xs">{platform.description}</CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="flex items-center justify-between text-xs text-muted-foreground mb-2">
                  <span>{count} {count === 1 ? "conta" : "contas"}</span>
                  <span>{platform.contactLabel}</span>
                </div>
                <Button variant="outline" size="sm" className="w-full gap-2">
                  {hasAccounts ? "Gerenciar" : <><Plus className="w-4 h-4" /> Adicionar</>}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </DashboardLayout>
  );
}
