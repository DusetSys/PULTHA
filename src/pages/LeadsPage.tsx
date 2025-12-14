import { useState, useEffect, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  Plus,
  Trash2,
  Copy,
  ExternalLink,
  Users,
  FileText,
  CheckCircle,
  Download,
  UserPlus,
  Mail,
  Phone,
  Globe,
  Edit,
  TrendingUp,
  BarChart3,
  Calendar,
  Zap,
} from "lucide-react";
import { format, subDays, startOfDay, eachDayOfInterval } from "date-fns";
import { ptBR } from "date-fns/locale";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from "recharts";

interface CustomField {
  id: string;
  label: string;
  type: "text" | "email" | "phone" | "select" | "textarea";
  required: boolean;
  placeholder?: string;
  options?: string[];
}

interface OptInForm {
  id: string;
  name: string;
  slug: string;
  title: string;
  description: string | null;
  platform: string;
  thank_you_message: string | null;
  is_active: boolean;
  total_leads: number;
  created_at: string;
  custom_fields?: CustomField[];
  welcome_email_enabled?: boolean;
  welcome_email_subject?: string;
  welcome_email_body?: string;
  from_email?: string;
  from_name?: string;
}

interface Lead {
  id: string;
  form_id: string | null;
  name: string | null;
  email: string | null;
  phone: string | null;
  platform: string;
  consent_given: boolean;
  consent_date: string | null;
  source: string | null;
  status: string | null;
  tags: string[] | null;
  created_at: string;
  custom_data?: Record<string, string>;
  opt_in_forms?: { name: string } | null;
}

const COLORS = ["hsl(var(--primary))", "hsl(var(--secondary))", "#10b981", "#f59e0b", "#ef4444"];

export default function LeadsPage() {
  const { user } = useAuth();
  const [forms, setForms] = useState<OptInForm[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFormDialogOpen, setIsFormDialogOpen] = useState(false);
  const [editingForm, setEditingForm] = useState<OptInForm | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    name: "",
    slug: "",
    title: "",
    description: "",
    platform: "whatsapp",
    thank_you_message: "Obrigado por se cadastrar! Em breve entraremos em contato.",
    custom_fields: [] as CustomField[],
    welcome_email_enabled: false,
    welcome_email_subject: "Bem-vindo!",
    welcome_email_body: "",
    from_email: "onboarding@resend.dev",
    from_name: "BADARO",
  });

  // Custom field being edited
  const [newField, setNewField] = useState<Partial<CustomField>>({
    label: "",
    type: "text",
    required: false,
    placeholder: "",
    options: [],
  });

  // Filter state
  const [filterPlatform, setFilterPlatform] = useState("all");
  const [filterForm, setFilterForm] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    if (user) {
      fetchData();
    }
  }, [user]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [formsRes, leadsRes] = await Promise.all([
        supabase
          .from("opt_in_forms")
          .select("*")
          .eq("user_id", user?.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("leads")
          .select("*, opt_in_forms(name)")
          .eq("user_id", user?.id)
          .order("created_at", { ascending: false })
          .limit(500),
      ]);

      if (formsRes.data) {
        const typedForms = formsRes.data.map(f => ({
          ...f,
          custom_fields: Array.isArray(f.custom_fields) ? f.custom_fields as unknown as CustomField[] : [],
        })) as OptInForm[];
        setForms(typedForms);
      }
      if (leadsRes.data) setLeads(leadsRes.data as Lead[]);
    } catch (error) {
      console.error("Error fetching data:", error);
    }
    setLoading(false);
  };

  // Dashboard stats
  const stats = useMemo(() => {
    const totalLeads = leads.length;
    const totalForms = forms.length;
    const activeForms = forms.filter(f => f.is_active).length;
    const last7Days = leads.filter(l => new Date(l.created_at) >= subDays(new Date(), 7)).length;
    const last30Days = leads.filter(l => new Date(l.created_at) >= subDays(new Date(), 30)).length;
    
    // Conversion rate (forms with at least 1 lead)
    const formsWithLeads = new Set(leads.map(l => l.form_id).filter(Boolean)).size;
    const conversionRate = totalForms > 0 ? ((formsWithLeads / totalForms) * 100).toFixed(1) : "0";

    // Platform distribution
    const platformCounts: Record<string, number> = {};
    leads.forEach(l => {
      platformCounts[l.platform] = (platformCounts[l.platform] || 0) + 1;
    });
    const platformData = Object.entries(platformCounts).map(([name, value]) => ({ name, value }));

    // Daily leads chart (last 14 days)
    const last14Days = eachDayOfInterval({ start: subDays(new Date(), 13), end: new Date() });
    const dailyData = last14Days.map(day => {
      const dayStart = startOfDay(day);
      const count = leads.filter(l => {
        const leadDate = startOfDay(new Date(l.created_at));
        return leadDate.getTime() === dayStart.getTime();
      }).length;
      return { date: format(day, "dd/MM"), leads: count };
    });

    // Form performance
    const formPerformance = forms.map(f => ({
      name: f.name.substring(0, 15),
      leads: f.total_leads,
    })).sort((a, b) => b.leads - a.leads).slice(0, 5);

    return { totalLeads, totalForms, activeForms, last7Days, last30Days, conversionRate, platformData, dailyData, formPerformance };
  }, [leads, forms]);

  const generateSlug = (name: string) => {
    return name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  };

  const handleCreateForm = async () => {
    if (!formData.name || !formData.slug || !formData.title) {
      toast.error("Preencha todos os campos obrigatórios");
      return;
    }

    const { error } = await supabase.from("opt_in_forms").insert({
      user_id: user?.id,
      name: formData.name,
      slug: formData.slug,
      title: formData.title,
      description: formData.description,
      platform: formData.platform,
      thank_you_message: formData.thank_you_message,
      custom_fields: formData.custom_fields as unknown as Record<string, unknown>[],
      welcome_email_enabled: formData.welcome_email_enabled,
      welcome_email_subject: formData.welcome_email_subject,
      welcome_email_body: formData.welcome_email_body,
      from_email: formData.from_email,
      from_name: formData.from_name,
    });

    if (error) {
      if (error.code === "23505") {
        toast.error("Este slug já está em uso");
      } else {
        toast.error(error.message);
      }
    } else {
      toast.success("Formulário criado com sucesso!");
      setIsFormDialogOpen(false);
      resetFormData();
      fetchData();
    }
  };

  const handleUpdateForm = async () => {
    if (!editingForm) return;

    const { error } = await supabase
      .from("opt_in_forms")
      .update({
        name: formData.name,
        slug: formData.slug,
        title: formData.title,
        description: formData.description,
        platform: formData.platform,
        thank_you_message: formData.thank_you_message,
        custom_fields: formData.custom_fields as unknown as Record<string, unknown>[],
        welcome_email_enabled: formData.welcome_email_enabled,
        welcome_email_subject: formData.welcome_email_subject,
        welcome_email_body: formData.welcome_email_body,
        from_email: formData.from_email,
        from_name: formData.from_name,
      })
      .eq("id", editingForm.id);

    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Formulário atualizado!");
      setEditingForm(null);
      setIsFormDialogOpen(false);
      resetFormData();
      fetchData();
    }
  };

  const handleDeleteForm = async (id: string) => {
    const { error } = await supabase.from("opt_in_forms").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Formulário excluído");
      fetchData();
    }
  };

  const handleToggleForm = async (id: string, isActive: boolean) => {
    const { error } = await supabase
      .from("opt_in_forms")
      .update({ is_active: isActive })
      .eq("id", id);

    if (error) {
      toast.error(error.message);
    } else {
      toast.success(isActive ? "Formulário ativado" : "Formulário desativado");
      fetchData();
    }
  };

  const handleDeleteLead = async (id: string) => {
    const { error } = await supabase.from("leads").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Lead removido");
      fetchData();
    }
  };

  const handleAddToContacts = async (lead: Lead) => {
    const { error } = await supabase.from("contacts").insert({
      user_id: user?.id,
      name: lead.name,
      email: lead.email,
      phone: lead.phone,
      platform: lead.platform,
      source: "opt-in",
      notes: `Lead capturado via formulário opt-in em ${format(new Date(lead.created_at), "dd/MM/yyyy")}`,
    });

    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Lead adicionado aos contatos!");
    }
  };

  const copyFormLink = (slug: string) => {
    const url = `${window.location.origin}/optin/${slug}`;
    navigator.clipboard.writeText(url);
    toast.success("Link copiado!");
  };

  const resetFormData = () => {
    setFormData({
      name: "",
      slug: "",
      title: "",
      description: "",
      platform: "whatsapp",
      thank_you_message: "Obrigado por se cadastrar! Em breve entraremos em contato.",
      custom_fields: [],
      welcome_email_enabled: false,
      welcome_email_subject: "Bem-vindo!",
      welcome_email_body: "",
      from_email: "onboarding@resend.dev",
      from_name: "BADARO",
    });
    setNewField({ label: "", type: "text", required: false, placeholder: "", options: [] });
  };

  const openEditDialog = (form: OptInForm) => {
    setEditingForm(form);
    setFormData({
      name: form.name,
      slug: form.slug,
      title: form.title,
      description: form.description || "",
      platform: form.platform,
      thank_you_message: form.thank_you_message || "",
      custom_fields: form.custom_fields || [],
      welcome_email_enabled: form.welcome_email_enabled || false,
      welcome_email_subject: form.welcome_email_subject || "Bem-vindo!",
      welcome_email_body: form.welcome_email_body || "",
      from_email: form.from_email || "onboarding@resend.dev",
      from_name: form.from_name || "BADARO",
    });
    setIsFormDialogOpen(true);
  };

  const addCustomField = () => {
    if (!newField.label) {
      toast.error("Informe o nome do campo");
      return;
    }
    const field: CustomField = {
      id: `field_${Date.now()}`,
      label: newField.label!,
      type: newField.type as CustomField["type"],
      required: newField.required || false,
      placeholder: newField.placeholder,
      options: newField.type === "select" ? newField.options : undefined,
    };
    setFormData({ ...formData, custom_fields: [...formData.custom_fields, field] });
    setNewField({ label: "", type: "text", required: false, placeholder: "", options: [] });
  };

  const removeCustomField = (fieldId: string) => {
    setFormData({
      ...formData,
      custom_fields: formData.custom_fields.filter(f => f.id !== fieldId),
    });
  };

  const exportLeadsCSV = () => {
    const filteredLeads = getFilteredLeads();
    if (filteredLeads.length === 0) {
      toast.error("Nenhum lead para exportar");
      return;
    }

    const headers = ["Nome", "Email", "Telefone", "Plataforma", "Formulário", "Data Cadastro", "Consentimento"];
    const rows = filteredLeads.map((l) => [
      l.name || "",
      l.email || "",
      l.phone || "",
      l.platform,
      l.opt_in_forms?.name || "Manual",
      format(new Date(l.created_at), "dd/MM/yyyy HH:mm"),
      l.consent_given ? "Sim" : "Não",
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map((row) => row.map((cell) => `"${cell}"`).join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `leads_${new Date().toISOString().split("T")[0]}.csv`;
    link.click();

    toast.success("Leads exportados!");
  };

  const getFilteredLeads = () => {
    return leads.filter((lead) => {
      if (filterPlatform !== "all" && lead.platform !== filterPlatform) return false;
      if (filterForm !== "all" && lead.form_id !== filterForm) return false;
      if (searchTerm) {
        const search = searchTerm.toLowerCase();
        return (
          lead.name?.toLowerCase().includes(search) ||
          lead.email?.toLowerCase().includes(search) ||
          lead.phone?.includes(search)
        );
      }
      return true;
    });
  };

  const filteredLeads = getFilteredLeads();

  return (
    <DashboardLayout title="Leads & Opt-in" description="Gerencie leads que optaram por receber suas comunicações">
      <Tabs defaultValue="dashboard" className="space-y-6">
        <TabsList>
          <TabsTrigger value="dashboard" className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            Dashboard
          </TabsTrigger>
          <TabsTrigger value="leads" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            Leads ({leads.length})
          </TabsTrigger>
          <TabsTrigger value="forms" className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Formulários ({forms.length})
          </TabsTrigger>
        </TabsList>

        {/* Dashboard Tab */}
        <TabsContent value="dashboard" className="space-y-6">
          {/* Stats Cards */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">Total de Leads</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.totalLeads}</div>
                <p className="text-xs text-muted-foreground">
                  +{stats.last7Days} nos últimos 7 dias
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">Formulários Ativos</CardTitle>
                <FileText className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.activeForms}</div>
                <p className="text-xs text-muted-foreground">
                  de {stats.totalForms} total
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">Últimos 30 dias</CardTitle>
                <Calendar className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.last30Days}</div>
                <p className="text-xs text-muted-foreground">
                  novos leads capturados
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">Taxa de Conversão</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.conversionRate}%</div>
                <p className="text-xs text-muted-foreground">
                  formulários com leads
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Charts */}
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Leads por Dia (últimos 14 dias)</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={stats.dailyData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="date" className="text-xs" />
                    <YAxis className="text-xs" />
                    <Tooltip 
                      contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                      labelStyle={{ color: "hsl(var(--foreground))" }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="leads" 
                      stroke="hsl(var(--primary))" 
                      strokeWidth={2}
                      dot={{ fill: "hsl(var(--primary))" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Leads por Plataforma</CardTitle>
              </CardHeader>
              <CardContent>
                {stats.platformData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={250}>
                    <PieChart>
                      <Pie
                        data={stats.platformData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                        label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                      >
                        {stats.platformData.map((_, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[250px] flex items-center justify-center text-muted-foreground">
                    Nenhum dado disponível
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="md:col-span-2">
              <CardHeader>
                <CardTitle>Top 5 Formulários</CardTitle>
              </CardHeader>
              <CardContent>
                {stats.formPerformance.length > 0 ? (
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={stats.formPerformance} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis type="number" />
                      <YAxis dataKey="name" type="category" width={100} className="text-xs" />
                      <Tooltip 
                        contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                      />
                      <Bar dataKey="leads" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[200px] flex items-center justify-center text-muted-foreground">
                    Nenhum formulário criado
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Leads Tab */}
        <TabsContent value="leads" className="space-y-4">
          <div className="flex flex-wrap gap-3 items-center justify-between">
            <div className="flex flex-wrap gap-3">
              <Input
                placeholder="Buscar por nome, email ou telefone..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-64"
              />
              <Select value={filterPlatform} onValueChange={setFilterPlatform}>
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="Plataforma" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas</SelectItem>
                  <SelectItem value="whatsapp">WhatsApp</SelectItem>
                  <SelectItem value="telegram">Telegram</SelectItem>
                  <SelectItem value="email">Email</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filterForm} onValueChange={setFilterForm}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Formulário" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  {forms.map((form) => (
                    <SelectItem key={form.id} value={form.id}>
                      {form.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={exportLeadsCSV} variant="outline">
              <Download className="w-4 h-4 mr-2" />
              Exportar CSV
            </Button>
          </div>

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Contato</TableHead>
                    <TableHead>Plataforma</TableHead>
                    <TableHead>Formulário</TableHead>
                    <TableHead>Data</TableHead>
                    <TableHead>Consentimento</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8">
                        Carregando...
                      </TableCell>
                    </TableRow>
                  ) : filteredLeads.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                        Nenhum lead encontrado
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredLeads.slice(0, 50).map((lead) => (
                      <TableRow key={lead.id}>
                        <TableCell className="font-medium">{lead.name || "-"}</TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            {lead.email && (
                              <div className="flex items-center gap-1 text-sm">
                                <Mail className="h-3 w-3" /> {lead.email}
                              </div>
                            )}
                            {lead.phone && (
                              <div className="flex items-center gap-1 text-sm">
                                <Phone className="h-3 w-3" /> {lead.phone}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={lead.platform === "whatsapp" ? "default" : "secondary"}>
                            {lead.platform}
                          </Badge>
                        </TableCell>
                        <TableCell>{lead.opt_in_forms?.name || "Manual"}</TableCell>
                        <TableCell>
                          {format(new Date(lead.created_at), "dd/MM/yyyy", { locale: ptBR })}
                        </TableCell>
                        <TableCell>
                          {lead.consent_given ? (
                            <CheckCircle className="h-4 w-4 text-green-500" />
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleAddToContacts(lead)}
                              title="Adicionar aos contatos"
                            >
                              <UserPlus className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => handleDeleteLead(lead.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
          {filteredLeads.length > 50 && (
            <p className="text-sm text-muted-foreground text-center">
              Mostrando 50 de {filteredLeads.length} leads
            </p>
          )}
        </TabsContent>

        {/* Forms Tab */}
        <TabsContent value="forms" className="space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-muted-foreground">
              Crie formulários de opt-in para capturar leads que desejam receber suas comunicações
            </p>
            <Dialog
              open={isFormDialogOpen}
              onOpenChange={(open) => {
                setIsFormDialogOpen(open);
                if (!open) {
                  setEditingForm(null);
                  resetFormData();
                }
              }}
            >
              <DialogTrigger asChild>
                <Button variant="default">
                  <Plus className="w-4 h-4 mr-2" /> Novo Formulário
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>
                    {editingForm ? "Editar Formulário" : "Criar Formulário de Opt-in"}
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-6 mt-4">
                  {/* Basic Info */}
                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <Label>Nome interno *</Label>
                      <Input
                        placeholder="Ex: Lista VIP Black Friday"
                        value={formData.name}
                        onChange={(e) => {
                          setFormData({
                            ...formData,
                            name: e.target.value,
                            slug: editingForm ? formData.slug : generateSlug(e.target.value),
                          });
                        }}
                      />
                    </div>

                    <div>
                      <Label>Slug (URL) *</Label>
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground text-sm">/optin/</span>
                        <Input
                          placeholder="lista-vip"
                          value={formData.slug}
                          onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <Label>Título do formulário *</Label>
                    <Input
                      placeholder="Ex: Cadastre-se para receber ofertas exclusivas"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    />
                  </div>

                  <div>
                    <Label>Descrição</Label>
                    <Textarea
                      placeholder="Descreva o que o usuário receberá ao se cadastrar..."
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      rows={2}
                    />
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <Label>Plataforma principal</Label>
                      <Select
                        value={formData.platform}
                        onValueChange={(v) => setFormData({ ...formData, platform: v })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="whatsapp">WhatsApp</SelectItem>
                          <SelectItem value="telegram">Telegram</SelectItem>
                          <SelectItem value="email">Email</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Mensagem de agradecimento</Label>
                      <Input
                        placeholder="Obrigado por se cadastrar!"
                        value={formData.thank_you_message}
                        onChange={(e) => setFormData({ ...formData, thank_you_message: e.target.value })}
                      />
                    </div>
                  </div>

                  {/* Custom Fields */}
                  <div className="border rounded-lg p-4 space-y-4">
                    <h3 className="font-medium flex items-center gap-2">
                      <Zap className="h-4 w-4" />
                      Campos Customizáveis
                    </h3>
                    
                    {formData.custom_fields.length > 0 && (
                      <div className="space-y-2">
                        {formData.custom_fields.map((field) => (
                          <div key={field.id} className="flex items-center gap-2 p-2 bg-muted rounded">
                            <span className="flex-1">{field.label}</span>
                            <Badge variant="outline">{field.type}</Badge>
                            {field.required && <Badge variant="secondary">Obrigatório</Badge>}
                            <Button size="sm" variant="ghost" onClick={() => removeCustomField(field.id)}>
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="grid gap-3 md:grid-cols-4">
                      <Input
                        placeholder="Nome do campo"
                        value={newField.label}
                        onChange={(e) => setNewField({ ...newField, label: e.target.value })}
                      />
                      <Select
                        value={newField.type}
                        onValueChange={(v) => setNewField({ ...newField, type: v as CustomField["type"] })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="text">Texto</SelectItem>
                          <SelectItem value="email">Email</SelectItem>
                          <SelectItem value="phone">Telefone</SelectItem>
                          <SelectItem value="textarea">Texto longo</SelectItem>
                          <SelectItem value="select">Seleção</SelectItem>
                        </SelectContent>
                      </Select>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={newField.required}
                          onCheckedChange={(c) => setNewField({ ...newField, required: c })}
                        />
                        <Label className="text-sm">Obrigatório</Label>
                      </div>
                      <Button type="button" onClick={addCustomField}>
                        <Plus className="h-4 w-4 mr-1" /> Adicionar
                      </Button>
                    </div>

                    {newField.type === "select" && (
                      <Input
                        placeholder="Opções (separadas por vírgula): Opção 1, Opção 2, Opção 3"
                        onChange={(e) => setNewField({ ...newField, options: e.target.value.split(",").map(s => s.trim()) })}
                      />
                    )}
                  </div>

                  {/* Welcome Email */}
                  <div className="border rounded-lg p-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-medium flex items-center gap-2">
                        <Mail className="h-4 w-4" />
                        Email de Boas-vindas
                      </h3>
                      <Switch
                        checked={formData.welcome_email_enabled}
                        onCheckedChange={(c) => setFormData({ ...formData, welcome_email_enabled: c })}
                      />
                    </div>

                    {formData.welcome_email_enabled && (
                      <div className="space-y-3">
                        <div className="grid gap-3 md:grid-cols-2">
                          <div>
                            <Label>Nome do remetente</Label>
                            <Input
                              value={formData.from_name}
                              onChange={(e) => setFormData({ ...formData, from_name: e.target.value })}
                            />
                          </div>
                          <div>
                            <Label>Email do remetente</Label>
                            <Input
                              value={formData.from_email}
                              onChange={(e) => setFormData({ ...formData, from_email: e.target.value })}
                            />
                          </div>
                        </div>
                        <div>
                          <Label>Assunto do email</Label>
                          <Input
                            value={formData.welcome_email_subject}
                            onChange={(e) => setFormData({ ...formData, welcome_email_subject: e.target.value })}
                          />
                        </div>
                        <div>
                          <Label>Corpo do email (HTML)</Label>
                          <Textarea
                            placeholder="Use {nome}, {email}, {telefone} para personalizar..."
                            value={formData.welcome_email_body}
                            onChange={(e) => setFormData({ ...formData, welcome_email_body: e.target.value })}
                            rows={4}
                          />
                          <p className="text-xs text-muted-foreground mt-1">
                            Variáveis: {"{nome}"}, {"{email}"}, {"{telefone}"}, {"{formulario}"}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                <DialogFooter className="mt-6">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setIsFormDialogOpen(false);
                      setEditingForm(null);
                      resetFormData();
                    }}
                  >
                    Cancelar
                  </Button>
                  <Button onClick={editingForm ? handleUpdateForm : handleCreateForm}>
                    {editingForm ? "Salvar" : "Criar Formulário"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {loading ? (
              <p>Carregando...</p>
            ) : forms.length === 0 ? (
              <Card className="col-span-full">
                <CardContent className="text-center py-12">
                  <FileText className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <h3 className="text-lg font-medium mb-2">Nenhum formulário criado</h3>
                  <p className="text-muted-foreground mb-4">
                    Crie seu primeiro formulário de opt-in para capturar leads
                  </p>
                </CardContent>
              </Card>
            ) : (
              forms.map((form) => (
                <Card key={form.id} className={!form.is_active ? "opacity-60" : ""}>
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="text-lg">{form.name}</CardTitle>
                        <CardDescription className="flex items-center gap-1 mt-1">
                          <Globe className="h-3 w-3" />
                          /optin/{form.slug}
                        </CardDescription>
                      </div>
                      <Switch
                        checked={form.is_active}
                        onCheckedChange={(checked) => handleToggleForm(form.id, checked)}
                      />
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {form.title}
                    </p>
                    <div className="flex items-center justify-between">
                      <div className="flex gap-2">
                        <Badge variant="outline">{form.platform}</Badge>
                        {form.welcome_email_enabled && (
                          <Badge variant="secondary" className="text-xs">
                            <Mail className="h-3 w-3 mr-1" />
                            Auto-email
                          </Badge>
                        )}
                      </div>
                      <span className="text-sm font-medium">
                        <Users className="h-4 w-4 inline mr-1" />
                        {form.total_leads} leads
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1"
                        onClick={() => copyFormLink(form.slug)}
                      >
                        <Copy className="h-4 w-4 mr-1" />
                        Copiar Link
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => window.open(`/optin/${form.slug}`, "_blank")}
                      >
                        <ExternalLink className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openEditDialog(form)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => handleDeleteForm(form.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </TabsContent>
      </Tabs>
    </DashboardLayout>
  );
}
