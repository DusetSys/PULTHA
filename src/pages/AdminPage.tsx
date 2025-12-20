import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useNavigate, Link } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Users,
  MessageCircle,
  Send,
  FileText,
  Search,
  Eye,
  Shield,
  Calendar,
  BarChart3,
  Settings,
  Key,
  Database,
  Bell,
  Globe,
  Trash2,
  Bot,
  Radio,
  Network,
  UserCheck,
  CreditCard,
  Wallet,
  ChevronRight,
  Zap,
  Server,
  Lock,
} from "lucide-react";

interface UserProfile {
  id: string;
  user_code: string;
  created_at: string;
  role: string;
  contacts_count: number;
  campaigns_count: number;
}

interface UserDetails {
  contacts: Array<{ id: string; name: string; platform: string }>;
  campaigns: Array<{ id: string; name: string; status: string; platform: string }>;
  templates: Array<{ id: string; name: string; platform: string }>;
}

const adminMenuItems = [
  {
    title: "Gerenciar Usuários",
    description: "Usuários, créditos, bloqueios e aprovações",
    icon: UserCheck,
    href: "/admin/users",
    color: "from-blue-500 to-cyan-500",
  },
  {
    title: "Códigos de Acesso",
    description: "Criar e gerenciar códigos de referência",
    icon: Key,
    href: "/admin/users",
    color: "from-purple-500 to-pink-500",
  },
  {
    title: "Configurações API",
    description: "WhatsApp, Telegram e tokens",
    icon: Settings,
    href: "/settings",
    color: "from-green-500 to-emerald-500",
  },
  {
    title: "Retenção de Dados",
    description: "Limpeza automática e armazenamento",
    icon: Database,
    href: "/admin/data-retention",
    color: "from-orange-500 to-amber-500",
  },
  {
    title: "Preços e Créditos",
    description: "Configurar preços por plataforma",
    icon: CreditCard,
    href: "/admin/users",
    color: "from-yellow-500 to-orange-500",
  },
  {
    title: "Gerenciar Proxies",
    description: "Pool de proxies e rotação",
    icon: Network,
    href: "/proxy-manager",
    color: "from-indigo-500 to-purple-500",
  },
  {
    title: "Badaro AI",
    description: "Configurações do assistente IA",
    icon: Bot,
    href: "/badaro-ai-settings",
    color: "from-pink-500 to-rose-500",
  },
  {
    title: "Notificações",
    description: "Configurar alertas do sistema",
    icon: Bell,
    href: "/notification-settings",
    color: "from-red-500 to-pink-500",
  },
  {
    title: "Números Virtuais",
    description: "Gerenciar números virtuais",
    icon: Radio,
    href: "/virtual-numbers",
    color: "from-teal-500 to-cyan-500",
  },
  {
    title: "Contas Sociais",
    description: "Configurar contas de redes sociais",
    icon: Globe,
    href: "/social-accounts-config",
    color: "from-sky-500 to-blue-500",
  },
  {
    title: "Automação",
    description: "Monitor de automações",
    icon: Zap,
    href: "/automation-monitor",
    color: "from-violet-500 to-purple-500",
  },
  {
    title: "Analytics",
    description: "Estatísticas e relatórios",
    icon: BarChart3,
    href: "/analytics",
    color: "from-emerald-500 to-green-500",
  },
];

export default function AdminPage() {
  const { isAdmin, isLoading } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [userDetails, setUserDetails] = useState<UserDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  // Stats
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalContacts: 0,
    totalCampaigns: 0,
    totalTemplates: 0,
  });

  useEffect(() => {
    if (!isLoading && !isAdmin) {
      toast({ title: "Acesso negado", description: "Apenas administradores", variant: "destructive" });
      navigate("/dashboard");
      return;
    }

    if (isAdmin) {
      fetchUsers();
      fetchStats();
    }
  }, [isAdmin, isLoading, navigate]);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      // Get all profiles
      const { data: profiles } = await supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: true });

      if (!profiles) return;

      // Get roles
      const { data: roles } = await supabase.from("user_roles").select("*");

      // Get contacts count per user
      const { data: contactsCounts } = await supabase
        .from("contacts")
        .select("user_id");

      // Get campaigns count per user
      const { data: campaignsCounts } = await supabase
        .from("campaigns")
        .select("user_id");

      const usersWithData = profiles.map((profile) => {
        const role = roles?.find((r) => r.user_id === profile.id)?.role || "user";
        const contactsCount = contactsCounts?.filter((c) => c.user_id === profile.id).length || 0;
        const campaignsCount = campaignsCounts?.filter((c) => c.user_id === profile.id).length || 0;

        return {
          id: profile.id,
          user_code: profile.user_code,
          created_at: profile.created_at,
          role,
          contacts_count: contactsCount,
          campaigns_count: campaignsCount,
        };
      });

      setUsers(usersWithData);
    } catch (error) {
      console.error("Error fetching users:", error);
    }
    setLoading(false);
  };

  const fetchStats = async () => {
    const [usersRes, contactsRes, campaignsRes, templatesRes] = await Promise.all([
      supabase.from("profiles").select("id", { count: "exact", head: true }),
      supabase.from("contacts").select("id", { count: "exact", head: true }),
      supabase.from("campaigns").select("id", { count: "exact", head: true }),
      supabase.from("message_templates").select("id", { count: "exact", head: true }),
    ]);

    setStats({
      totalUsers: usersRes.count || 0,
      totalContacts: contactsRes.count || 0,
      totalCampaigns: campaignsRes.count || 0,
      totalTemplates: templatesRes.count || 0,
    });
  };

  const viewUserDetails = async (user: UserProfile) => {
    setSelectedUser(user);
    setDetailsLoading(true);

    try {
      const [contactsRes, campaignsRes, templatesRes] = await Promise.all([
        supabase.from("contacts").select("id, name, platform").eq("user_id", user.id).limit(50),
        supabase.from("campaigns").select("id, name, status, platform").eq("user_id", user.id),
        supabase.from("message_templates").select("id, name, platform").eq("user_id", user.id),
      ]);

      setUserDetails({
        contacts: contactsRes.data || [],
        campaigns: campaignsRes.data || [],
        templates: templatesRes.data || [],
      });
    } catch (error) {
      console.error("Error fetching user details:", error);
    }

    setDetailsLoading(false);
  };

  const filteredUsers = users.filter((user) =>
    user.user_code.includes(searchTerm)
  );

  if (isLoading) {
    return (
      <DashboardLayout title="Painel Admin" description="Carregando...">
        <div className="text-center py-8">Verificando permissões...</div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Painel Administrativo" description="Controle total do sistema">
      <div className="space-y-6">
        {/* Admin Header */}
        <div className="admin-card p-6 mb-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-r from-admin-primary to-admin-accent flex items-center justify-center">
              <Shield className="w-7 h-7 text-white" />
            </div>
            <div>
              <h2 className="admin-header">ÁREA ADMINISTRATIVA</h2>
              <p className="text-admin font-bold">Acesso completo a todas as configurações</p>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="admin-card p-4 rounded-xl text-center">
            <Users className="w-8 h-8 mx-auto mb-2 text-admin-primary" />
            <p className="text-3xl font-display font-black text-admin-primary">{stats.totalUsers}</p>
            <p className="text-sm text-muted-foreground uppercase font-bold">Usuários</p>
          </div>
          <div className="admin-card p-4 rounded-xl text-center">
            <MessageCircle className="w-8 h-8 mx-auto mb-2 text-whatsapp" />
            <p className="text-3xl font-display font-black text-whatsapp">{stats.totalContacts}</p>
            <p className="text-sm text-muted-foreground uppercase font-bold">Contatos</p>
          </div>
          <div className="admin-card p-4 rounded-xl text-center">
            <Send className="w-8 h-8 mx-auto mb-2 text-telegram" />
            <p className="text-3xl font-display font-black text-telegram">{stats.totalCampaigns}</p>
            <p className="text-sm text-muted-foreground uppercase font-bold">Campanhas</p>
          </div>
          <div className="admin-card p-4 rounded-xl text-center">
            <FileText className="w-8 h-8 mx-auto mb-2 text-facebook" />
            <p className="text-3xl font-display font-black text-facebook">{stats.totalTemplates}</p>
            <p className="text-sm text-muted-foreground uppercase font-bold">Templates</p>
          </div>
        </div>

        {/* Quick Access Menu */}
        <div className="space-y-4">
          <h3 className="text-lg font-bold flex items-center gap-2">
            <Lock className="w-5 h-5 text-admin-primary" />
            Configurações do Sistema
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {adminMenuItems.map((item) => (
              <Link key={item.title} to={item.href}>
                <Card className="hover:shadow-lg transition-all duration-200 hover:scale-[1.02] cursor-pointer border-muted/50 hover:border-primary/30">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-4">
                      <div className={`p-3 rounded-xl bg-gradient-to-br ${item.color}`}>
                        <item.icon className="w-6 h-6 text-white" />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-bold text-sm">{item.title}</h4>
                        <p className="text-xs text-muted-foreground">{item.description}</p>
                      </div>
                      <ChevronRight className="w-5 h-5 text-muted-foreground" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>

        {/* Users Section */}
        <div className="space-y-4">
          <h3 className="text-lg font-bold flex items-center gap-2">
            <Users className="w-5 h-5 text-admin-primary" />
            Usuários do Sistema
          </h3>
          
          {/* Search */}
          <div className="flex gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por ID do usuário..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Button onClick={() => navigate("/admin/users")} variant="outline">
              <UserCheck className="w-4 h-4 mr-2" />
              Gerenciar Todos
            </Button>
          </div>

          {/* Users table */}
          <div className="admin-card rounded-xl overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Contatos</TableHead>
                  <TableHead>Campanhas</TableHead>
                  <TableHead>Cadastro</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8">
                      Carregando...
                    </TableCell>
                  </TableRow>
                ) : filteredUsers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      Nenhum usuário encontrado
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredUsers.slice(0, 10).map((user) => (
                    <TableRow key={user.id}>
                      <TableCell>
                        <span className="font-display font-bold tracking-widest">{user.user_code}</span>
                      </TableCell>
                      <TableCell>
                        {user.role === "admin" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-gradient-to-r from-whatsapp/20 to-telegram/20 text-foreground">
                            <Shield className="w-3 h-3" /> ADMIN
                          </span>
                        ) : user.role === "funcional" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-primary/20 text-primary">
                            FUNCIONAL
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-sm">Usuário</span>
                        )}
                      </TableCell>
                      <TableCell>{user.contacts_count}</TableCell>
                      <TableCell>{user.campaigns_count}</TableCell>
                      <TableCell>
                        <span className="flex items-center gap-1 text-sm text-muted-foreground">
                          <Calendar className="w-3 h-3" />
                          {new Date(user.created_at).toLocaleDateString("pt-BR")}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="ghost" onClick={() => viewUserDetails(user)}>
                          <Eye className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            {filteredUsers.length > 10 && (
              <div className="p-4 text-center border-t border-border">
                <Button variant="link" onClick={() => navigate("/admin/users")}>
                  Ver todos os {filteredUsers.length} usuários
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* User details dialog */}
        <Dialog open={!!selectedUser} onOpenChange={() => setSelectedUser(null)}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-3">
                <span className="font-display tracking-widest">{selectedUser?.user_code}</span>
                {selectedUser?.role === "admin" && (
                  <span className="text-xs px-2 py-1 rounded bg-primary/20 text-primary">ADMIN</span>
                )}
              </DialogTitle>
            </DialogHeader>

            {detailsLoading ? (
              <div className="text-center py-8">Carregando detalhes...</div>
            ) : userDetails ? (
              <div className="space-y-6 mt-4">
                {/* Contacts */}
                <div>
                  <h3 className="font-medium mb-2 flex items-center gap-2">
                    <Users className="w-4 h-4" /> Contatos ({userDetails.contacts.length})
                  </h3>
                  {userDetails.contacts.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Nenhum contato</p>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      {userDetails.contacts.slice(0, 10).map((contact) => (
                        <div key={contact.id} className="p-2 rounded bg-muted/50 text-sm">
                          <span className="font-medium">{contact.name || "Sem nome"}</span>
                          <span className="text-muted-foreground ml-2">
                            {contact.platform === "whatsapp" ? "📱" : "✈️"}
                          </span>
                        </div>
                      ))}
                      {userDetails.contacts.length > 10 && (
                        <p className="text-sm text-muted-foreground col-span-2">
                          +{userDetails.contacts.length - 10} mais...
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Campaigns */}
                <div>
                  <h3 className="font-medium mb-2 flex items-center gap-2">
                    <BarChart3 className="w-4 h-4" /> Campanhas ({userDetails.campaigns.length})
                  </h3>
                  {userDetails.campaigns.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Nenhuma campanha</p>
                  ) : (
                    <div className="space-y-2">
                      {userDetails.campaigns.map((campaign) => (
                        <div key={campaign.id} className="p-2 rounded bg-muted/50 flex items-center justify-between">
                          <span className="text-sm font-medium">{campaign.name}</span>
                          <span className="text-xs px-2 py-1 rounded bg-muted">{campaign.status}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Templates */}
                <div>
                  <h3 className="font-medium mb-2 flex items-center gap-2">
                    <FileText className="w-4 h-4" /> Templates ({userDetails.templates.length})
                  </h3>
                  {userDetails.templates.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Nenhum template</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {userDetails.templates.map((template) => (
                        <span key={template.id} className="px-3 py-1 rounded-full bg-muted text-sm">
                          {template.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
