import { useState } from "react";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePlatformAccountCounts } from "@/hooks/usePlatformAccountCounts";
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
} from "lucide-react";

interface Platform {
  id: string;
  name: string;
  icon: React.ElementType;
  bgClass: string;
  description: string;
  category: string;
}

const allPlatforms: Platform[] = [
  // Mensagens
  { id: "whatsapp", name: "WhatsApp", icon: Phone, bgClass: "bg-whatsapp", description: "Contatos telefônicos, validação de números", category: "Mensagens" },
  { id: "telegram", name: "Telegram", icon: Send, bgClass: "bg-telegram", description: "Grupos, canais e bots", category: "Mensagens" },
  { id: "messenger", name: "Messenger", icon: MessageCircle, bgClass: "bg-blue-500", description: "Mensagens do Facebook", category: "Mensagens" },
  { id: "viber", name: "Viber", icon: Phone, bgClass: "bg-viber", description: "Contatos e grupos", category: "Mensagens" },
  { id: "wechat", name: "WeChat", icon: MessageCircle, bgClass: "bg-green-500", description: "Rede social chinesa", category: "Mensagens" },
  { id: "discord", name: "Discord", icon: Disc, bgClass: "bg-discord", description: "Servidores e comunidades", category: "Mensagens" },
  
  // Social
  { id: "instagram", name: "Instagram", icon: Instagram, bgClass: "bg-gradient-to-r from-instagram-pink to-instagram-orange", description: "Perfis, seguidores, hashtags", category: "Social" },
  { id: "facebook", name: "Facebook", icon: Facebook, bgClass: "bg-facebook", description: "Páginas, grupos, perfis", category: "Social" },
  { id: "twitter", name: "X (Twitter)", icon: Twitter, bgClass: "bg-foreground/20", description: "Tweets, seguidores, hashtags", category: "Social" },
  { id: "threads", name: "Threads", icon: MessageSquare, bgClass: "bg-foreground/20", description: "Rede social da Meta", category: "Social" },
  { id: "linkedin", name: "LinkedIn", icon: Linkedin, bgClass: "bg-blue-600", description: "Conexões profissionais", category: "Social" },
  { id: "pinterest", name: "Pinterest", icon: Image, bgClass: "bg-red-600", description: "Pins e boards", category: "Social" },
  { id: "snapchat", name: "Snapchat", icon: Ghost, bgClass: "bg-yellow-400", description: "Stories e snaps", category: "Social" },
  { id: "reddit", name: "Reddit", icon: MessageSquare, bgClass: "bg-orange-500", description: "Subreddits e posts", category: "Social" },
  { id: "tumblr", name: "Tumblr", icon: BookOpen, bgClass: "bg-blue-900", description: "Blogs e posts", category: "Social" },
  { id: "quora", name: "Quora", icon: HelpCircle, bgClass: "bg-red-700", description: "Perguntas e respostas", category: "Social" },
  
  // Vídeo
  { id: "youtube", name: "YouTube", icon: Youtube, bgClass: "bg-youtube", description: "Canais e vídeos", category: "Vídeo" },
  { id: "tiktok", name: "TikTok", icon: Music2, bgClass: "bg-tiktok", description: "Vídeos curtos e trends", category: "Vídeo" },
  { id: "twitch", name: "Twitch", icon: Tv, bgClass: "bg-purple-500", description: "Streams ao vivo", category: "Vídeo" },
  { id: "capcut", name: "CapCut", icon: Music2, bgClass: "bg-tiktok", description: "Edição de vídeos", category: "Vídeo" },
  
  // Áudio
  { id: "spotify", name: "Spotify", icon: Music, bgClass: "bg-green-500", description: "Playlists e artistas", category: "Áudio" },
];

const categories = ["Mensagens", "Social", "Vídeo", "Áudio"];

export default function SocialNetworksPage() {
  const navigate = useNavigate();
  const { counts: platformCounts } = usePlatformAccountCounts();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const filteredPlatforms = allPlatforms.filter((platform) => {
    const matchesSearch = platform.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = !selectedCategory || platform.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const handlePlatformClick = (platformId: string) => {
    if (platformId === "whatsapp") {
      navigate("/accounts");
    } else {
      navigate(`/platform/${platformId}`);
    }
  };

  const getTotalAccounts = () => {
    return Object.values(platformCounts).reduce((sum, count) => sum + count, 0);
  };

  return (
    <DashboardLayout title="Redes Sociais" description="Cadastre e gerencie suas contas em todas as plataformas">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Card className="glass">
          <CardContent className="p-4 text-center">
            <p className="text-3xl font-display font-bold text-primary">{getTotalAccounts()}</p>
            <p className="text-xs text-muted-foreground uppercase">Total de Contas</p>
          </CardContent>
        </Card>
        <Card className="glass">
          <CardContent className="p-4 text-center">
            <p className="text-3xl font-display font-bold text-whatsapp">{platformCounts.whatsapp || 0}</p>
            <p className="text-xs text-muted-foreground uppercase">WhatsApp</p>
          </CardContent>
        </Card>
        <Card className="glass">
          <CardContent className="p-4 text-center">
            <p className="text-3xl font-display font-bold text-telegram">{platformCounts.telegram || 0}</p>
            <p className="text-xs text-muted-foreground uppercase">Telegram</p>
          </CardContent>
        </Card>
        <Card className="glass">
          <CardContent className="p-4 text-center">
            <p className="text-3xl font-display font-bold text-instagram-pink">{platformCounts.instagram || 0}</p>
            <p className="text-xs text-muted-foreground uppercase">Instagram</p>
          </CardContent>
        </Card>
      </div>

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
          const hasAccounts = count > 0;

          return (
            <Card
              key={platform.id}
              className="glass cursor-pointer hover:shadow-lg hover:scale-[1.02] transition-all duration-300"
              onClick={() => handlePlatformClick(platform.id)}
            >
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div className={`w-12 h-12 rounded-xl ${platform.bgClass} flex items-center justify-center`}>
                    <Icon className="w-6 h-6 text-white" />
                  </div>
                  <div className="flex items-center gap-2">
                    {hasAccounts ? (
                      <Badge variant="default" className="bg-green-500/20 text-green-500 border-green-500/30">
                        <CheckCircle className="w-3 h-3 mr-1" />
                        {count} {count === 1 ? "conta" : "contas"}
                      </Badge>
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
                <Button variant="outline" size="sm" className="w-full gap-2">
                  <Plus className="w-4 h-4" />
                  {hasAccounts ? "Gerenciar" : "Adicionar Conta"}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </DashboardLayout>
  );
}
