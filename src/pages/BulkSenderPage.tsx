import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import DashboardLayout from "@/components/DashboardLayout";
import BulkSenderDashboard from "@/components/BulkSenderDashboard";
import PlatformConfigSelector from "@/components/PlatformConfigSelector";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  ArrowLeft, 
  MessageCircle, 
  Users, 
  FileText, 
  AlertTriangle,
  Play,
  Settings
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Campaign {
  id: string;
  name: string;
  platform: string;
  status: string;
  message_content: string | null;
  media_url: string | null;
  media_type: string | null;
  list_id: string | null;
  total_contacts: number;
  sent_count: number;
  failed_count: number;
}

interface Contact {
  id: string;
  name: string | null;
  phone: string | null;
  username: string | null;
}

export default function BulkSenderPage() {
  const { campaignId } = useParams<{ campaignId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>([]);
  const [showConfig, setShowConfig] = useState(false);

  useEffect(() => {
    if (campaignId && user) {
      fetchCampaignData();
    }
  }, [campaignId, user]);

  const fetchCampaignData = async () => {
    if (!campaignId) return;
    setLoading(true);

    try {
      // Fetch campaign
      const { data: campaignData, error: campaignError } = await supabase
        .from("campaigns")
        .select("*")
        .eq("id", campaignId)
        .single();

      if (campaignError) throw campaignError;
      setCampaign(campaignData);

      // Fetch contacts from list
      if (campaignData.list_id) {
        const { data: members } = await supabase
          .from("contact_list_members")
          .select("contact_id")
          .eq("list_id", campaignData.list_id);

        if (members && members.length > 0) {
          const contactIds = members.map((m) => m.contact_id);
          const { data: contactsData } = await supabase
            .from("contacts")
            .select("id, name, phone, username")
            .in("id", contactIds);

          if (contactsData) {
            // Filter valid contacts based on platform
            const validContacts = contactsData.filter((c) => {
              if (campaignData.platform === "whatsapp") {
                return c.phone && c.phone.length >= 10;
              }
              if (campaignData.platform === "telegram") {
                return c.username || c.phone;
              }
              return true;
            });
            setContacts(validContacts);
          }
        }
      }

      // Fetch selected accounts for campaign
      const { data: accountRules } = await supabase
        .from("campaign_account_rules")
        .select("account_id")
        .eq("campaign_id", campaignId)
        .eq("is_active", true);

      if (accountRules) {
        setSelectedAccountIds(accountRules.map((r) => r.account_id));
      }
    } catch (error) {
      console.error("Error fetching campaign:", error);
      toast({
        title: "Erro",
        description: "Não foi possível carregar a campanha",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleComplete = () => {
    toast({
      title: "Campanha concluída!",
      description: "Todos os envios foram processados.",
    });
    navigate("/campaigns");
  };

  if (loading) {
    return (
      <DashboardLayout title="Painel de Disparo" description="Carregando...">
        <div className="space-y-4">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-[400px] w-full" />
        </div>
      </DashboardLayout>
    );
  }

  if (!campaign) {
    return (
      <DashboardLayout title="Painel de Disparo" description="Campanha não encontrada">
        <Card>
          <CardContent className="py-12 text-center">
            <AlertTriangle className="h-12 w-12 mx-auto text-yellow-500 mb-4" />
            <h3 className="text-lg font-semibold mb-2">Campanha não encontrada</h3>
            <p className="text-muted-foreground mb-4">
              A campanha solicitada não existe ou você não tem permissão para acessá-la.
            </p>
            <Button onClick={() => navigate("/campaigns")}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Voltar para Campanhas
            </Button>
          </CardContent>
        </Card>
      </DashboardLayout>
    );
  }

  if (!campaign.message_content) {
    return (
      <DashboardLayout title="Painel de Disparo" description="Configure a mensagem">
        <Card>
          <CardContent className="py-12 text-center">
            <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">Mensagem não configurada</h3>
            <p className="text-muted-foreground mb-4">
              Esta campanha não possui uma mensagem configurada.
            </p>
            <Button onClick={() => navigate("/campaigns")}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Voltar e Configurar
            </Button>
          </CardContent>
        </Card>
      </DashboardLayout>
    );
  }

  if (contacts.length === 0) {
    return (
      <DashboardLayout title="Painel de Disparo" description="Sem contatos">
        <Card>
          <CardContent className="py-12 text-center">
            <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">Nenhum contato válido</h3>
            <p className="text-muted-foreground mb-4">
              A lista de contatos está vazia ou não possui contatos válidos para {campaign.platform}.
            </p>
            <Button onClick={() => navigate("/campaigns")}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Voltar e Adicionar Contatos
            </Button>
          </CardContent>
        </Card>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout 
      title={`Disparo: ${campaign.name}`} 
      description={`${contacts.length} contatos • ${campaign.platform.toUpperCase()}`}
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={() => navigate("/campaigns")}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Voltar
          </Button>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="gap-1">
              <MessageCircle className="h-3 w-3" />
              {campaign.platform}
            </Badge>
            <Badge variant="outline" className="gap-1">
              <Users className="h-3 w-3" />
              {contacts.length} contatos
            </Badge>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowConfig(!showConfig)}
            >
              <Settings className="h-4 w-4 mr-2" />
              {showConfig ? "Ocultar Config" : "Configuração"}
            </Button>
          </div>
        </div>

        {/* Platform Config (collapsible) */}
        {showConfig && (
          <PlatformConfigSelector
            selectedPlatform={campaign.platform}
            onPlatformChange={() => {}}
          />
        )}

        {/* Campaign Info Card */}
        <Card className="bg-muted/30">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Prévia da Mensagem
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm whitespace-pre-wrap bg-background p-3 rounded-lg border">
              {campaign.message_content}
            </p>
            {campaign.media_url && (
              <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                <Badge variant="secondary">{campaign.media_type}</Badge>
                <span className="truncate">{campaign.media_url}</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Main Sender Dashboard */}
        <BulkSenderDashboard
          campaignId={campaign.id}
          campaignName={campaign.name}
          platform={campaign.platform}
          messageContent={campaign.message_content}
          contacts={contacts}
          mediaUrl={campaign.media_url}
          mediaType={campaign.media_type}
          selectedAccountIds={selectedAccountIds}
          onComplete={handleComplete}
        />
      </div>
    </DashboardLayout>
  );
}
