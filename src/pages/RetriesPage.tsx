import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { 
  RefreshCw, 
  Clock, 
  CheckCircle, 
  XCircle, 
  Play, 
  Trash2,
  AlertTriangle,
  MessageCircle,
  Send,
  Loader2
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface RetryItem {
  id: string;
  campaign_id: string;
  contact_id: string;
  retry_count: number;
  max_retries: number;
  last_error: string | null;
  next_retry_at: string | null;
  status: string;
  created_at: string;
  campaign_name: string;
  campaign_platform: string;
  contact_name: string | null;
  contact_phone: string | null;
  contact_username: string | null;
  message_content: string | null;
  media_url: string | null;
  media_type: string | null;
}

export default function RetriesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [retries, setRetries] = useState<RetryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [processingAll, setProcessingAll] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("pending");

  useEffect(() => {
    if (user) {
      fetchRetries();
    }
  }, [user, statusFilter]);

  const fetchRetries = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from("campaign_retries")
        .select(`
          id,
          campaign_id,
          contact_id,
          retry_count,
          last_error,
          next_retry_at,
          status,
          created_at,
          campaigns!inner (
            name,
            platform,
            message_content,
            max_retries,
            media_url,
            media_type,
            user_id
          ),
          contacts!inner (
            name,
            phone,
            username
          )
        `)
        .order("created_at", { ascending: false });

      if (statusFilter !== "all") {
        query = query.eq("status", statusFilter);
      }

      const { data, error } = await query;

      if (error) {
        console.error("Error fetching retries:", error);
        toast({ title: "Erro", description: "Falha ao carregar retries", variant: "destructive" });
        return;
      }

      const formattedData: RetryItem[] = (data || []).map((item: any) => ({
        id: item.id,
        campaign_id: item.campaign_id,
        contact_id: item.contact_id,
        retry_count: item.retry_count,
        max_retries: item.campaigns?.max_retries || 3,
        last_error: item.last_error,
        next_retry_at: item.next_retry_at,
        status: item.status,
        created_at: item.created_at,
        campaign_name: item.campaigns?.name || "Campanha",
        campaign_platform: item.campaigns?.platform || "whatsapp",
        contact_name: item.contacts?.name,
        contact_phone: item.contacts?.phone,
        contact_username: item.contacts?.username,
        message_content: item.campaigns?.message_content,
        media_url: item.campaigns?.media_url,
        media_type: item.campaigns?.media_type,
      }));

      setRetries(formattedData);
    } catch (error) {
      console.error("Error:", error);
    }
    setLoading(false);
  };

  const processRetry = async (retry: RetryItem) => {
    setProcessingId(retry.id);
    
    try {
      // Personalize message
      const personalizedMessage = retry.message_content
        ?.replace(/\{nome\}/gi, retry.contact_name || "")
        .replace(/\{telefone\}/gi, retry.contact_phone || "")
        .replace(/\{username\}/gi, retry.contact_username || "");

      const { data, error } = await supabase.functions.invoke("send-messages", {
        body: {
          campaignId: retry.campaign_id,
          contactId: retry.contact_id,
          platform: retry.campaign_platform,
          phone: retry.contact_phone,
          username: retry.contact_username,
          message: personalizedMessage,
          mediaUrl: retry.media_url || undefined,
          mediaType: retry.media_type || undefined,
          isRetry: true,
        },
      });

      if (error || !data?.success) {
        if (data?.limitReached) {
          toast({ 
            title: "Limite atingido", 
            description: data.error,
            variant: "destructive"
          });
        } else {
          toast({ 
            title: "Falha no retry", 
            description: data?.error || "Erro ao reenviar",
            variant: "destructive"
          });
        }
      } else {
        toast({ title: "Sucesso", description: "Mensagem reenviada!" });
        // Update local state
        setRetries(prev => prev.map(r => 
          r.id === retry.id ? { ...r, status: "completed" } : r
        ));
      }
    } catch (err) {
      console.error("Retry error:", err);
      toast({ title: "Erro", description: "Falha ao processar retry", variant: "destructive" });
    }
    
    setProcessingId(null);
  };

  const processAllPending = async () => {
    const pendingRetries = retries.filter(r => r.status === "pending");
    if (pendingRetries.length === 0) {
      toast({ title: "Nenhum retry pendente" });
      return;
    }

    setProcessingAll(true);
    let successCount = 0;
    let failCount = 0;

    for (const retry of pendingRetries) {
      try {
        const personalizedMessage = retry.message_content
          ?.replace(/\{nome\}/gi, retry.contact_name || "")
          .replace(/\{telefone\}/gi, retry.contact_phone || "")
          .replace(/\{username\}/gi, retry.contact_username || "");

        const { data, error } = await supabase.functions.invoke("send-messages", {
          body: {
            campaignId: retry.campaign_id,
            contactId: retry.contact_id,
            platform: retry.campaign_platform,
            phone: retry.contact_phone,
            username: retry.contact_username,
            message: personalizedMessage,
            mediaUrl: retry.media_url || undefined,
            mediaType: retry.media_type || undefined,
            isRetry: true,
          },
        });

        if (data?.limitReached) {
          toast({ 
            title: "Limite atingido", 
            description: `Processados: ${successCount} sucesso, ${failCount} falhas`,
            variant: "destructive"
          });
          break;
        }

        if (error || !data?.success) {
          failCount++;
        } else {
          successCount++;
        }

        // Small delay between retries
        await new Promise(resolve => setTimeout(resolve, 2000));
      } catch (err) {
        failCount++;
      }
    }

    toast({ 
      title: "Retries processados", 
      description: `${successCount} sucesso, ${failCount} falhas` 
    });
    
    setProcessingAll(false);
    fetchRetries();
  };

  const deleteRetry = async (id: string) => {
    const { error } = await supabase
      .from("campaign_retries")
      .delete()
      .eq("id", id);

    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Retry removido" });
      setRetries(prev => prev.filter(r => r.id !== id));
    }
  };

  const clearAllFailed = async () => {
    const { error } = await supabase
      .from("campaign_retries")
      .delete()
      .eq("status", "failed");

    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Retries falhos removidos" });
      fetchRetries();
    }
  };

  const getStatusBadge = (status: string) => {
    const badges: Record<string, { color: string; icon: React.ReactNode; label: string }> = {
      pending: { color: "bg-yellow-500/20 text-yellow-500", icon: <Clock className="w-3 h-3" />, label: "Pendente" },
      completed: { color: "bg-green-500/20 text-green-500", icon: <CheckCircle className="w-3 h-3" />, label: "Concluído" },
      failed: { color: "bg-destructive/20 text-destructive", icon: <XCircle className="w-3 h-3" />, label: "Falhou" },
    };
    const badge = badges[status] || badges.pending;
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${badge.color}`}>
        {badge.icon} {badge.label}
      </span>
    );
  };

  const pendingCount = retries.filter(r => r.status === "pending").length;
  const failedCount = retries.filter(r => r.status === "failed").length;
  const completedCount = retries.filter(r => r.status === "completed").length;

  return (
    <DashboardLayout title="Retries Pendentes" description="Gerencie reenvios de mensagens falhas">
      <div className="space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="glass p-4 rounded-xl">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-yellow-500/20 flex items-center justify-center">
                <Clock className="w-5 h-5 text-yellow-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{pendingCount}</p>
                <p className="text-sm text-muted-foreground">Pendentes</p>
              </div>
            </div>
          </div>
          <div className="glass p-4 rounded-xl">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-green-500/20 flex items-center justify-center">
                <CheckCircle className="w-5 h-5 text-green-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{completedCount}</p>
                <p className="text-sm text-muted-foreground">Concluídos</p>
              </div>
            </div>
          </div>
          <div className="glass p-4 rounded-xl">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-destructive/20 flex items-center justify-center">
                <XCircle className="w-5 h-5 text-destructive" />
              </div>
              <div>
                <p className="text-2xl font-bold">{failedCount}</p>
                <p className="text-sm text-muted-foreground">Falharam</p>
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-3">
          <Button 
            variant="whatsapp" 
            onClick={processAllPending}
            disabled={processingAll || pendingCount === 0}
          >
            {processingAll ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Processando...
              </>
            ) : (
              <>
                <Play className="w-4 h-4 mr-2" /> Processar Todos ({pendingCount})
              </>
            )}
          </Button>
          
          <Button variant="outline" onClick={fetchRetries} disabled={loading}>
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} /> Atualizar
          </Button>

          {failedCount > 0 && (
            <Button variant="destructive" onClick={clearAllFailed}>
              <Trash2 className="w-4 h-4 mr-2" /> Limpar Falhos ({failedCount})
            </Button>
          )}

          <div className="ml-auto">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="pending">Pendentes</SelectItem>
                <SelectItem value="completed">Concluídos</SelectItem>
                <SelectItem value="failed">Falharam</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Retries list */}
        {loading ? (
          <div className="text-center py-12">
            <Loader2 className="w-8 h-8 animate-spin mx-auto text-muted-foreground" />
          </div>
        ) : retries.length === 0 ? (
          <div className="glass p-12 rounded-xl text-center">
            <CheckCircle className="w-12 h-12 mx-auto text-green-500 mb-4" />
            <p className="text-lg font-medium">Nenhum retry encontrado</p>
            <p className="text-muted-foreground">Todas as mensagens foram enviadas com sucesso!</p>
          </div>
        ) : (
          <div className="space-y-3">
            {retries.map((retry) => (
              <div key={retry.id} className="glass p-4 rounded-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      {retry.campaign_platform === "whatsapp" ? (
                        <MessageCircle className="w-5 h-5 text-whatsapp" />
                      ) : (
                        <Send className="w-5 h-5 text-telegram" />
                      )}
                      <span className="font-medium">{retry.campaign_name}</span>
                      {getStatusBadge(retry.status)}
                      <span className="text-xs text-muted-foreground">
                        Tentativa {retry.retry_count}/{retry.max_retries}
                      </span>
                    </div>
                    
                    <div className="flex flex-wrap gap-4 text-sm text-muted-foreground mb-2">
                      <span>
                        <strong>Contato:</strong> {retry.contact_name || retry.contact_phone || retry.contact_username || "N/A"}
                      </span>
                      {retry.next_retry_at && retry.status === "pending" && (
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Próximo: {new Date(retry.next_retry_at).toLocaleString("pt-BR")}
                        </span>
                      )}
                    </div>

                    {retry.last_error && (
                      <div className="flex items-start gap-2 p-2 rounded bg-destructive/10 text-sm">
                        <AlertTriangle className="w-4 h-4 text-destructive flex-shrink-0 mt-0.5" />
                        <span className="text-destructive">{retry.last_error}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex gap-2">
                    {retry.status === "pending" && (
                      <Button
                        size="sm"
                        variant="whatsapp"
                        onClick={() => processRetry(retry)}
                        disabled={processingId === retry.id || processingAll}
                      >
                        {processingId === retry.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <>
                            <RefreshCw className="w-4 h-4 mr-1" /> Reenviar
                          </>
                        )}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      onClick={() => deleteRetry(retry.id)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
