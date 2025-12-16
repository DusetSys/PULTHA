import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Plus,
  Play,
  Pause,
  Trash2,
  Clock,
  CheckCircle,
  XCircle,
  MessageCircle,
  Send,
  Calendar,
  FileText,
  Upload,
  Image,
  Video,
  File,
  X,
  Loader2,
  Music,
  Rocket,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { validateContactsForCampaign } from "@/lib/phoneValidation";
import CampaignLogs from "@/components/CampaignLogs";
import CampaignAudioSelector from "@/components/CampaignAudioSelector";
import AudioWaveformPlayer from "@/components/AudioWaveformPlayer";
import CampaignAccountSelector from "@/components/CampaignAccountSelector";

interface Campaign {
  id: string;
  name: string;
  platform: string;
  status: string;
  scheduled_at: string | null;
  total_contacts: number;
  sent_count: number;
  failed_count: number;
  message_content: string | null;
  delay_between_messages: number | null;
  created_at: string;
  max_sends_per_hour: number;
  max_sends_per_day: number;
  sends_today: number;
  sends_this_hour: number;
  retry_failed: boolean;
  max_retries: number;
  media_url: string | null;
  media_type: string | null;
}

interface Template {
  id: string;
  name: string;
  content: string;
  platform: string;
}

interface ContactList {
  id: string;
  name: string;
  platform: string;
  contact_count: number;
}

export default function CampaignsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [contactLists, setContactLists] = useState<ContactList[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isTemplateDialogOpen, setIsTemplateDialogOpen] = useState(false);
  const [sendingCampaignId, setSendingCampaignId] = useState<string | null>(null);
  const [sendProgress, setSendProgress] = useState<{ sent: number; total: number; failed: number }>({ sent: 0, total: 0, failed: 0 });

  // Form states
  const [campaignName, setCampaignName] = useState("");
  const [campaignPlatform, setCampaignPlatform] = useState<string>("whatsapp");
  const [selectedTemplate, setSelectedTemplate] = useState<string>("");
  const [selectedList, setSelectedList] = useState<string>("");
  const [messageContent, setMessageContent] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [delayBetween, setDelayBetween] = useState("3000");
  const [maxSendsPerHour, setMaxSendsPerHour] = useState("60");
  const [maxSendsPerDay, setMaxSendsPerDay] = useState("500");
  const [retryFailed, setRetryFailed] = useState(true);
  const [maxRetries, setMaxRetries] = useState("3");
  const [mediaUrl, setMediaUrl] = useState("");
  const [mediaType, setMediaType] = useState<string>("");
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [selectedAudio, setSelectedAudio] = useState<{ id: string; name: string; content: string; type: string } | null>(null);
  const [selectedAccountRules, setSelectedAccountRules] = useState<Array<{ accountId: string; weight: number; maxMessages: number | null }>>([]);

  // Template form
  const [templateName, setTemplateName] = useState("");
  const [templateContent, setTemplateContent] = useState("");
  const [templatePlatform, setTemplatePlatform] = useState<string>("both");

  useEffect(() => {
    if (user) {
      fetchData();
    }
  }, [user]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [campaignsRes, templatesRes, listsRes] = await Promise.all([
        supabase.from("campaigns").select("*").order("created_at", { ascending: false }),
        supabase.from("message_templates").select("*").order("created_at", { ascending: false }),
        supabase.from("contact_lists").select("*"),
      ]);

      if (campaignsRes.data) setCampaigns(campaignsRes.data);
      if (templatesRes.data) setTemplates(templatesRes.data);
      if (listsRes.data) setContactLists(listsRes.data);
    } catch (error) {
      console.error("Error fetching data:", error);
    }
    setLoading(false);
  };

  const uploadMediaFile = async (): Promise<string | null> => {
    if (!mediaFile || !user) return null;

    setUploadingMedia(true);
    try {
      const fileExt = mediaFile.name.split('.').pop();
      const fileName = `${Date.now()}.${fileExt}`;
      const filePath = `${user.id}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('campaign-media')
        .upload(filePath, mediaFile);

      if (uploadError) {
        console.error('Upload error:', uploadError);
        toast({ title: "Erro", description: "Falha ao fazer upload da mídia", variant: "destructive" });
        return null;
      }

      const { data: urlData } = supabase.storage
        .from('campaign-media')
        .getPublicUrl(filePath);

      return urlData.publicUrl;
    } catch (error) {
      console.error('Upload error:', error);
      toast({ title: "Erro", description: "Falha ao fazer upload", variant: "destructive" });
      return null;
    } finally {
      setUploadingMedia(false);
    }
  };

  const createCampaign = async () => {
    if (!campaignName || !messageContent) {
      toast({ title: "Erro", description: "Preencha todos os campos obrigatórios", variant: "destructive" });
      return;
    }

    const selectedListData = contactLists.find((l) => l.id === selectedList);

    // Upload media file if provided
    let finalMediaUrl = mediaUrl;
    let finalMediaType = mediaType;
    
    // Handle audio from library
    if (selectedAudio) {
      finalMediaUrl = `data:audio/mpeg;base64,${selectedAudio.content}`;
      finalMediaType = "audio";
    } else if (mediaFile && mediaType && mediaType !== "none") {
      const uploadedUrl = await uploadMediaFile();
      if (uploadedUrl) {
        finalMediaUrl = uploadedUrl;
      } else if (!mediaUrl) {
        // If upload failed and no URL provided, continue without media
        toast({ title: "Aviso", description: "Campanha criada sem mídia" });
      }
    }

    const { error } = await supabase.from("campaigns").insert({
      user_id: user?.id,
      name: campaignName,
      platform: campaignPlatform,
      template_id: selectedTemplate || null,
      list_id: selectedList || null,
      message_content: messageContent,
      scheduled_at: scheduledAt || null,
      delay_between_messages: parseInt(delayBetween),
      total_contacts: selectedListData?.contact_count || 0,
      max_sends_per_hour: parseInt(maxSendsPerHour),
      max_sends_per_day: parseInt(maxSendsPerDay),
      retry_failed: retryFailed,
      max_retries: parseInt(maxRetries),
      media_url: finalMediaUrl || null,
      media_type: finalMediaType && finalMediaType !== "none" ? finalMediaType : null,
    });

    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Sucesso", description: "Campanha criada com sucesso!" });
      setIsDialogOpen(false);
      resetForm();
      fetchData();
    }
  };

  const createTemplate = async () => {
    if (!templateName || !templateContent) {
      toast({ title: "Erro", description: "Preencha todos os campos", variant: "destructive" });
      return;
    }

    const { error } = await supabase.from("message_templates").insert({
      user_id: user?.id,
      name: templateName,
      content: templateContent,
      platform: templatePlatform,
    });

    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Sucesso", description: "Template criado!" });
      setIsTemplateDialogOpen(false);
      setTemplateName("");
      setTemplateContent("");
      fetchData();
    }
  };

  const startCampaign = async (campaign: Campaign) => {
    if (!campaign.message_content) {
      toast({ title: "Erro", description: "Campanha sem mensagem configurada", variant: "destructive" });
      return;
    }

    // Find the campaign's list
    const campaignData = await supabase
      .from("campaigns")
      .select("list_id")
      .eq("id", campaign.id)
      .single();

    if (!campaignData.data?.list_id) {
      toast({ title: "Erro", description: "Selecione uma lista de contatos", variant: "destructive" });
      return;
    }

    // Get contacts from the list
    const { data: listMembers, error: membersError } = await supabase
      .from("contact_list_members")
      .select("contact_id")
      .eq("list_id", campaignData.data.list_id);

    if (membersError || !listMembers?.length) {
      toast({ title: "Erro", description: "Nenhum contato na lista", variant: "destructive" });
      return;
    }

    const contactIds = listMembers.map(m => m.contact_id);
    const { data: contacts, error: contactsError } = await supabase
      .from("contacts")
      .select("id, name, phone, username")
      .in("id", contactIds);

    if (contactsError || !contacts?.length) {
      toast({ title: "Erro", description: "Erro ao buscar contatos", variant: "destructive" });
      return;
    }

    // Validate contacts before sending
    const { valid: validContacts, invalid: invalidContacts } = validateContactsForCampaign(
      contacts.map(c => ({ 
        id: c.id, 
        phone: c.phone || undefined, 
        username: c.username || undefined, 
        name: c.name || undefined 
      })),
      campaign.platform as 'whatsapp' | 'telegram'
    );

    if (validContacts.length === 0) {
      toast({ 
        title: "Erro", 
        description: `Nenhum contato válido para ${campaign.platform}. ${invalidContacts.length} contatos com problemas.`, 
        variant: "destructive" 
      });
      return;
    }

    if (invalidContacts.length > 0) {
      toast({ 
        title: "Atenção", 
        description: `${invalidContacts.length} contatos ignorados por dados inválidos. Enviando para ${validContacts.length} contatos.`,
      });
    }

    // Update campaign status
    await supabase.from("campaigns").update({
      status: "running",
      started_at: new Date().toISOString(),
      total_contacts: validContacts.length,
    }).eq("id", campaign.id);

    setSendingCampaignId(campaign.id);
    setSendProgress({ sent: 0, total: validContacts.length, failed: 0 });

    toast({ title: "Campanha iniciada", description: `Enviando para ${validContacts.length} contatos válidos...` });

    // Send messages with delay
    let sentCount = 0;
    let failedCount = 0;
    const delay = campaign.delay_between_messages || 3000;

    for (const contact of validContacts) {
      // Check if campaign was paused
      const { data: currentCampaign } = await supabase
        .from("campaigns")
        .select("status")
        .eq("id", campaign.id)
        .single();

      if (currentCampaign?.status === "paused") {
        toast({ title: "Campanha pausada", description: `Enviados: ${sentCount}, Falhas: ${failedCount}` });
        break;
      }

      // Replace variables in message
      const personalizedMessage = campaign.message_content
        ?.replace(/\{nome\}/gi, contact.name || "")
        .replace(/\{telefone\}/gi, contact.phone || "")
        .replace(/\{username\}/gi, contact.username || "");

      try {
        const { data, error } = await supabase.functions.invoke("send-messages", {
          body: {
            campaignId: campaign.id,
            contactId: contact.id,
            platform: campaign.platform,
            phone: contact.phone,
            username: contact.username,
            message: personalizedMessage,
            mediaUrl: campaign.media_url || undefined,
            mediaType: campaign.media_type || undefined,
          },
        });

        if (error || !data?.success) {
          // Check if limit was reached
          if (data?.limitReached) {
            toast({ 
              title: "Limite atingido", 
              description: data.error,
              variant: "destructive"
            });
            // Pause campaign when limit is reached
            await supabase.from("campaigns").update({ status: "paused" }).eq("id", campaign.id);
            break;
          }
          failedCount++;
          console.error("Send error:", error || data?.error);
        } else {
          sentCount++;
        }
      } catch (err) {
        failedCount++;
        console.error("Request error:", err);
      }

      setSendProgress({ sent: sentCount, total: validContacts.length, failed: failedCount });

      // Delay between messages
      if (validContacts.indexOf(contact) < validContacts.length - 1) {
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    // Update campaign as completed
    const finalStatus = failedCount === validContacts.length ? "failed" : "completed";
    await supabase.from("campaigns").update({
      status: finalStatus,
      completed_at: new Date().toISOString(),
      sent_count: sentCount,
      failed_count: failedCount,
    }).eq("id", campaign.id);

    setSendingCampaignId(null);
    toast({
      title: finalStatus === "completed" ? "Campanha concluída!" : "Campanha finalizada com erros",
      description: `Enviados: ${sentCount}, Falhas: ${failedCount}`,
    });
    fetchData();
  };

  const pauseCampaign = async (id: string) => {
    await supabase.from("campaigns").update({ status: "paused" }).eq("id", id);
    toast({ title: "Campanha pausada" });
    fetchData();
  };

  const updateCampaignStatus = async (id: string, status: string) => {
    const updates: Record<string, unknown> = { status };
    if (status === "running") updates.started_at = new Date().toISOString();
    if (status === "completed") updates.completed_at = new Date().toISOString();

    const { error } = await supabase.from("campaigns").update(updates).eq("id", id);

    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Sucesso", description: `Campanha ${status === "running" ? "iniciada" : status === "paused" ? "pausada" : "atualizada"}` });
      fetchData();
    }
  };

  const deleteCampaign = async (id: string) => {
    const { error } = await supabase.from("campaigns").delete().eq("id", id);
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Sucesso", description: "Campanha excluída" });
      fetchData();
    }
  };

  const resetForm = () => {
    setCampaignName("");
    setCampaignPlatform("whatsapp");
    setSelectedTemplate("");
    setSelectedList("");
    setMessageContent("");
    setScheduledAt("");
    setDelayBetween("3000");
    setMaxSendsPerHour("60");
    setMaxSendsPerDay("500");
    setRetryFailed(true);
    setMaxRetries("3");
    setMediaUrl("");
    setMediaType("");
    setMediaFile(null);
    setSelectedAudio(null);
    setSelectedAccountRules([]);
  };

  const handleTemplateSelect = (templateId: string) => {
    setSelectedTemplate(templateId);
    const template = templates.find((t) => t.id === templateId);
    if (template) {
      setMessageContent(template.content);
    }
  };

  const getStatusBadge = (status: string) => {
    const badges: Record<string, { color: string; icon: React.ReactNode }> = {
      draft: { color: "bg-muted text-muted-foreground", icon: <FileText className="w-3 h-3" /> },
      scheduled: { color: "bg-telegram/20 text-telegram", icon: <Clock className="w-3 h-3" /> },
      running: { color: "bg-whatsapp/20 text-whatsapp", icon: <Play className="w-3 h-3" /> },
      paused: { color: "bg-yellow-500/20 text-yellow-500", icon: <Pause className="w-3 h-3" /> },
      completed: { color: "bg-green-500/20 text-green-500", icon: <CheckCircle className="w-3 h-3" /> },
      failed: { color: "bg-destructive/20 text-destructive", icon: <XCircle className="w-3 h-3" /> },
    };
    const badge = badges[status] || badges.draft;
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${badge.color}`}>
        {badge.icon} {status.toUpperCase()}
      </span>
    );
  };

  return (
    <DashboardLayout title="Campanhas" description="Gerencie seus disparos em massa">
      <div className="space-y-6">
        {/* Actions */}
        <div className="flex flex-wrap gap-3">
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="whatsapp">
                <Plus className="w-4 h-4 mr-2" /> Nova Campanha
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Criar Campanha</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                <div>
                  <label className="text-sm font-medium mb-1 block">Nome da Campanha *</label>
                  <Input
                    placeholder="Ex: Black Friday 2024"
                    value={campaignName}
                    onChange={(e) => setCampaignName(e.target.value)}
                  />
                </div>

                <div>
                  <label className="text-sm font-medium mb-1 block">Plataforma *</label>
                  <Select value={campaignPlatform} onValueChange={setCampaignPlatform}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="whatsapp">
                        <span className="flex items-center gap-2">
                          <MessageCircle className="w-4 h-4 text-whatsapp" /> WhatsApp
                        </span>
                      </SelectItem>
                      <SelectItem value="telegram">
                        <span className="flex items-center gap-2">
                          <Send className="w-4 h-4 text-telegram" /> Telegram
                        </span>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-sm font-medium mb-1 block">Lista de Contatos</label>
                  <Select value={selectedList} onValueChange={setSelectedList}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione uma lista" />
                    </SelectTrigger>
                    <SelectContent>
                      {contactLists
                        .filter((l) => l.platform === campaignPlatform)
                        .map((list) => (
                          <SelectItem key={list.id} value={list.id}>
                            {list.name} ({list.contact_count} contatos)
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Account Selection for Rotation */}
                <div className="border-t pt-4">
                  <CampaignAccountSelector
                    platform={campaignPlatform}
                    selectedAccounts={selectedAccountRules}
                    onAccountsChange={setSelectedAccountRules}
                    maxContacts={contactLists.find(l => l.id === selectedList)?.contact_count || 0}
                  />
                </div>

                <div>
                  <label className="text-sm font-medium mb-1 block">Template</label>
                  <Select value={selectedTemplate} onValueChange={handleTemplateSelect}>
                    <SelectTrigger>
                      <SelectValue placeholder="Usar template (opcional)" />
                    </SelectTrigger>
                    <SelectContent>
                      {templates
                        .filter((t) => t.platform === "both" || t.platform === campaignPlatform)
                        .map((template) => (
                          <SelectItem key={template.id} value={template.id}>
                            {template.name}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-sm font-medium mb-1 block">Mensagem *</label>
                  <Textarea
                    placeholder="Digite a mensagem..."
                    value={messageContent}
                    onChange={(e) => setMessageContent(e.target.value)}
                    rows={4}
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Use {"{nome}"} para personalizar
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium mb-1 block">Agendar para</label>
                    <Input
                      type="datetime-local"
                      value={scheduledAt}
                      onChange={(e) => setScheduledAt(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1 block">Delay (ms)</label>
                    <Input
                      type="number"
                      value={delayBetween}
                      onChange={(e) => setDelayBetween(e.target.value)}
                      min="1000"
                    />
                  </div>
                </div>

                {/* Sending Limits */}
                <div className="border-t pt-4">
                  <h4 className="text-sm font-medium mb-3 flex items-center gap-2">
                    <Clock className="w-4 h-4" /> Limites de Envio
                  </h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm text-muted-foreground mb-1 block">Máx/hora</label>
                      <Input
                        type="number"
                        value={maxSendsPerHour}
                        onChange={(e) => setMaxSendsPerHour(e.target.value)}
                        min="1"
                        max="200"
                      />
                    </div>
                    <div>
                      <label className="text-sm text-muted-foreground mb-1 block">Máx/dia</label>
                      <Input
                        type="number"
                        value={maxSendsPerDay}
                        onChange={(e) => setMaxSendsPerDay(e.target.value)}
                        min="1"
                        max="5000"
                      />
                    </div>
                  </div>
                </div>

                {/* Retry Settings */}
                <div className="border-t pt-4">
                  <h4 className="text-sm font-medium mb-3 flex items-center gap-2">
                    <XCircle className="w-4 h-4" /> Retry Automático
                  </h4>
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={retryFailed}
                        onChange={(e) => setRetryFailed(e.target.checked)}
                        className="rounded border-input"
                      />
                      Reenviar falhas
                    </label>
                    {retryFailed && (
                      <div className="flex items-center gap-2">
                        <label className="text-sm text-muted-foreground">Máx tentativas:</label>
                        <Input
                          type="number"
                          value={maxRetries}
                          onChange={(e) => setMaxRetries(e.target.value)}
                          min="1"
                          max="5"
                          className="w-16"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Audio from Library */}
                <div className="border-t pt-4">
                  <h4 className="text-sm font-medium mb-3 flex items-center gap-2">
                    <Music className="w-4 h-4" /> Áudio da Biblioteca
                  </h4>
                  <div className="space-y-3">
                    <CampaignAudioSelector 
                      onSelectAudio={(audio) => {
                        setSelectedAudio(audio);
                        setMediaType("audio");
                        setMediaFile(null);
                        setMediaUrl("");
                      }}
                      selectedAudioId={selectedAudio?.id}
                    />
                    {selectedAudio && (
                      <div className="p-3 rounded-lg border border-primary/30 bg-primary/5">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium">{selectedAudio.name}</span>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedAudio(null)}
                            className="text-xs h-6"
                          >
                            <X className="w-3 h-3 mr-1" /> Remover
                          </Button>
                        </div>
                        <AudioWaveformPlayer audioBase64={selectedAudio.content} compact />
                      </div>
                    )}
                  </div>
                </div>

                {/* Media Settings */}
                <div className="border-t pt-4">
                  <h4 className="text-sm font-medium mb-3 flex items-center gap-2">
                    <Image className="w-4 h-4" /> Mídia Visual (opcional)
                  </h4>
                  <div className="space-y-3">
                    <div>
                      <label className="text-sm text-muted-foreground mb-1 block">Tipo de mídia</label>
                      <Select 
                        value={mediaType} 
                        onValueChange={(val) => {
                          setMediaType(val);
                          if (val === "none") {
                            setMediaFile(null);
                            setMediaUrl("");
                          }
                          if (val !== "none") {
                            setSelectedAudio(null);
                          }
                        }}
                        disabled={!!selectedAudio}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder={selectedAudio ? "Áudio selecionado" : "Nenhuma"} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Nenhuma</SelectItem>
                          <SelectItem value="image">Imagem</SelectItem>
                          <SelectItem value="video">Vídeo</SelectItem>
                          <SelectItem value="document">Documento</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    
                    {mediaType && mediaType !== "none" && (
                      <div className="space-y-3">
                        {/* File Upload */}
                        <div>
                          <label className="text-sm text-muted-foreground mb-1 block">Upload de arquivo</label>
                          <div className="flex items-center gap-2">
                            <label className="flex-1 cursor-pointer">
                              <div className={`flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed rounded-lg transition-colors ${mediaFile ? 'border-whatsapp bg-whatsapp/5' : 'border-muted hover:border-primary'}`}>
                                {mediaFile ? (
                                  <>
                                    {mediaType === "image" && <Image className="w-4 h-4 text-whatsapp" />}
                                    {mediaType === "video" && <Video className="w-4 h-4 text-whatsapp" />}
                                    {mediaType === "document" && <File className="w-4 h-4 text-whatsapp" />}
                                    <span className="text-sm text-whatsapp truncate max-w-[200px]">{mediaFile.name}</span>
                                  </>
                                ) : (
                                  <>
                                    <Upload className="w-4 h-4 text-muted-foreground" />
                                    <span className="text-sm text-muted-foreground">Clique para selecionar</span>
                                  </>
                                )}
                              </div>
                              <input
                                type="file"
                                className="hidden"
                                accept={mediaType === "image" ? "image/*" : mediaType === "video" ? "video/*" : "*/*"}
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    setMediaFile(file);
                                    setMediaUrl(""); // Clear URL when file is selected
                                  }
                                }}
                              />
                            </label>
                            {mediaFile && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => setMediaFile(null)}
                              >
                                <X className="w-4 h-4" />
                              </Button>
                            )}
                          </div>
                          
                          {/* Preview for uploaded file */}
                          {mediaFile && (
                            <div className="mt-3 rounded-lg overflow-hidden border bg-muted/30">
                              {mediaType === "image" && (
                                <img 
                                  src={URL.createObjectURL(mediaFile)} 
                                  alt="Preview" 
                                  className="w-full h-40 object-contain"
                                />
                              )}
                              {mediaType === "video" && (
                                <video 
                                  src={URL.createObjectURL(mediaFile)} 
                                  controls
                                  className="w-full h-40 object-contain"
                                />
                              )}
                              {mediaType === "document" && (
                                <div className="p-4 flex items-center gap-3">
                                  <File className="w-8 h-8 text-muted-foreground" />
                                  <div>
                                    <p className="text-sm font-medium truncate">{mediaFile.name}</p>
                                    <p className="text-xs text-muted-foreground">
                                      {(mediaFile.size / 1024 / 1024).toFixed(2)} MB
                                    </p>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* OR divider */}
                        <div className="flex items-center gap-2">
                          <div className="flex-1 border-t" />
                          <span className="text-xs text-muted-foreground">OU</span>
                          <div className="flex-1 border-t" />
                        </div>

                        {/* URL input */}
                        <div>
                          <label className="text-sm text-muted-foreground mb-1 block">URL da mídia</label>
                          <Input
                            placeholder="https://..."
                            value={mediaUrl}
                            onChange={(e) => {
                              setMediaUrl(e.target.value);
                              if (e.target.value) setMediaFile(null); // Clear file when URL is entered
                            }}
                            disabled={!!mediaFile}
                          />
                          
                          {/* Preview for URL */}
                          {mediaUrl && !mediaFile && (
                            <div className="mt-3 rounded-lg overflow-hidden border bg-muted/30">
                              {mediaType === "image" && (
                                <img 
                                  src={mediaUrl} 
                                  alt="Preview" 
                                  className="w-full h-40 object-contain"
                                  onError={(e) => {
                                    (e.target as HTMLImageElement).style.display = 'none';
                                  }}
                                />
                              )}
                              {mediaType === "video" && (
                                <video 
                                  src={mediaUrl} 
                                  controls
                                  className="w-full h-40 object-contain"
                                />
                              )}
                              {mediaType === "document" && (
                                <div className="p-4 flex items-center gap-3">
                                  <File className="w-8 h-8 text-muted-foreground" />
                                  <a 
                                    href={mediaUrl} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="text-sm text-primary hover:underline truncate"
                                  >
                                    {mediaUrl}
                                  </a>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <Button 
                  onClick={createCampaign} 
                  className="w-full" 
                  variant="whatsapp"
                  disabled={uploadingMedia}
                >
                  {uploadingMedia ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Enviando mídia...
                    </>
                  ) : (
                    "Criar Campanha"
                  )}
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={isTemplateDialogOpen} onOpenChange={setIsTemplateDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline">
                <FileText className="w-4 h-4 mr-2" /> Novo Template
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Criar Template</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                <div>
                  <label className="text-sm font-medium mb-1 block">Nome</label>
                  <Input
                    placeholder="Ex: Promoção"
                    value={templateName}
                    onChange={(e) => setTemplateName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">Plataforma</label>
                  <Select value={templatePlatform} onValueChange={setTemplatePlatform}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="both">Ambos</SelectItem>
                      <SelectItem value="whatsapp">WhatsApp</SelectItem>
                      <SelectItem value="telegram">Telegram</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">Conteúdo</label>
                  <Textarea
                    placeholder="Olá {nome}, temos uma promoção..."
                    value={templateContent}
                    onChange={(e) => setTemplateContent(e.target.value)}
                    rows={5}
                  />
                </div>
                <Button onClick={createTemplate} className="w-full">
                  Criar Template
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Templates */}
        {templates.length > 0 && (
          <div>
            <h2 className="text-lg font-display font-bold mb-3">Templates</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {templates.map((template) => (
                <div key={template.id} className="glass p-4 rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-medium">{template.name}</h3>
                    <span className="text-xs px-2 py-1 rounded bg-muted">{template.platform}</span>
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-2">{template.content}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Campaigns list */}
        <div>
          <h2 className="text-lg font-display font-bold mb-3">Campanhas</h2>
          {loading ? (
            <div className="text-center py-8 text-muted-foreground">Carregando...</div>
          ) : campaigns.length === 0 ? (
            <div className="glass p-8 rounded-xl text-center">
              <Calendar className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">Nenhuma campanha criada</p>
            </div>
          ) : (
            <div className="space-y-3">
              {campaigns.map((campaign) => (
                <div key={campaign.id} className="glass p-4 rounded-xl">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        {campaign.platform === "whatsapp" ? (
                          <MessageCircle className="w-5 h-5 text-whatsapp" />
                        ) : (
                          <Send className="w-5 h-5 text-telegram" />
                        )}
                        <h3 className="font-display font-bold">{campaign.name}</h3>
                        {getStatusBadge(campaign.status)}
                      </div>
                      <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                        <span>Contatos: {campaign.total_contacts}</span>
                        <span className="text-whatsapp">Enviados: {campaign.sent_count}</span>
                        <span className="text-destructive">Falhas: {campaign.failed_count}</span>
                        <span className="text-muted-foreground/70">
                          Limite: {campaign.sends_this_hour || 0}/{campaign.max_sends_per_hour}/h • {campaign.sends_today || 0}/{campaign.max_sends_per_day}/dia
                        </span>
                        {campaign.retry_failed && (
                          <span className="text-telegram">Retry: até {campaign.max_retries}x</span>
                        )}
                        {campaign.media_type && campaign.media_type !== "none" && (
                          <span className="text-instagram">Mídia: {campaign.media_type}</span>
                        )}
                        {campaign.scheduled_at && (
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {new Date(campaign.scheduled_at).toLocaleString("pt-BR")}
                          </span>
                        )}
                      </div>
                      {sendingCampaignId === campaign.id && (
                        <div className="mt-2">
                          <div className="flex items-center gap-2 text-sm">
                            <div className="flex-1 bg-muted rounded-full h-2 overflow-hidden">
                              <div 
                                className="h-full bg-whatsapp transition-all duration-300"
                                style={{ width: `${sendProgress.total ? (sendProgress.sent / sendProgress.total) * 100 : 0}%` }}
                              />
                            </div>
                            <span className="text-xs text-muted-foreground">
                              {sendProgress.sent}/{sendProgress.total}
                            </span>
                          </div>
                        </div>
                      )}
                      <CampaignLogs campaignId={campaign.id} campaignStatus={campaign.status} />
                    </div>
                    <div className="flex gap-2">
                      {/* Advanced Sender Panel Button */}
                      {campaign.platform === "whatsapp" && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-whatsapp/30 text-whatsapp hover:bg-whatsapp/10"
                          onClick={() => navigate(`/bulk-sender/${campaign.id}`)}
                        >
                          <Rocket className="w-4 h-4 mr-1" /> Painel Avançado
                        </Button>
                      )}
                      {(campaign.status === "draft" || campaign.status === "scheduled" || campaign.status === "paused") && !sendingCampaignId ? (
                        <Button
                          size="sm"
                          variant="whatsapp"
                          onClick={() => startCampaign(campaign)}
                        >
                          <Play className="w-4 h-4 mr-1" /> Iniciar
                        </Button>
                      ) : sendingCampaignId === campaign.id ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => pauseCampaign(campaign.id)}
                        >
                          <Pause className="w-4 h-4 mr-1" /> Pausar
                        </Button>
                      ) : null}
                      {!sendingCampaignId && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          onClick={() => deleteCampaign(campaign.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
