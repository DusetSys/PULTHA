import { useState, useEffect } from "react";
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
  Filter,
  UserPlus,
  Mail,
  Phone,
  Globe,
  Edit,
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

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
  opt_in_forms?: { name: string } | null;
}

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
          .limit(200),
      ]);

      if (formsRes.data) setForms(formsRes.data);
      if (leadsRes.data) setLeads(leadsRes.data as Lead[]);
    } catch (error) {
      console.error("Error fetching data:", error);
    }
    setLoading(false);
  };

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
      ...formData,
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
      .update(formData)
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
    });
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
    });
    setIsFormDialogOpen(true);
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
      <Tabs defaultValue="leads" className="space-y-6">
        <TabsList>
          <TabsTrigger value="leads" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            Leads ({leads.length})
          </TabsTrigger>
          <TabsTrigger value="forms" className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Formulários ({forms.length})
          </TabsTrigger>
        </TabsList>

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
                    filteredLeads.map((lead) => (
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
                <Button variant="whatsapp">
                  <Plus className="w-4 h-4 mr-2" /> Novo Formulário
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>
                    {editingForm ? "Editar Formulário" : "Criar Formulário de Opt-in"}
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-4 mt-4">
                  <div>
                    <label className="text-sm font-medium mb-1 block">Nome interno *</label>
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
                    <label className="text-sm font-medium mb-1 block">Slug (URL) *</label>
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground text-sm">/optin/</span>
                      <Input
                        placeholder="lista-vip"
                        value={formData.slug}
                        onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-sm font-medium mb-1 block">Título do formulário *</label>
                    <Input
                      placeholder="Ex: Cadastre-se para receber ofertas exclusivas"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="text-sm font-medium mb-1 block">Descrição</label>
                    <Textarea
                      placeholder="Descreva o que o usuário receberá ao se cadastrar..."
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      rows={3}
                    />
                  </div>

                  <div>
                    <label className="text-sm font-medium mb-1 block">Plataforma principal</label>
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
                    <label className="text-sm font-medium mb-1 block">Mensagem de agradecimento</label>
                    <Textarea
                      placeholder="Mensagem exibida após o cadastro..."
                      value={formData.thank_you_message}
                      onChange={(e) => setFormData({ ...formData, thank_you_message: e.target.value })}
                      rows={2}
                    />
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
                      <Badge variant="outline">{form.platform}</Badge>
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
