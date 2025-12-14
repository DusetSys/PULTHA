import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ChevronDown, ChevronUp, CheckCircle, XCircle, Clock, User, RefreshCw } from "lucide-react";

interface CampaignLog {
  id: string;
  campaign_id: string;
  contact_id: string;
  status: string;
  error_message: string | null;
  sent_at: string;
  contact?: {
    name: string | null;
    phone: string | null;
    username: string | null;
  };
}

interface CampaignLogsProps {
  campaignId: string;
  campaignStatus: string;
}

export default function CampaignLogs({ campaignId, campaignStatus }: CampaignLogsProps) {
  const [logs, setLogs] = useState<CampaignLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("campaign_logs")
        .select(`
          id,
          campaign_id,
          contact_id,
          status,
          error_message,
          sent_at
        `)
        .eq("campaign_id", campaignId)
        .order("sent_at", { ascending: false })
        .limit(100);

      if (error) {
        console.error("Error fetching logs:", error);
        return;
      }

      if (data && data.length > 0) {
        // Fetch contact details separately
        const contactIds = data.map(log => log.contact_id);
        const { data: contacts } = await supabase
          .from("contacts")
          .select("id, name, phone, username")
          .in("id", contactIds);

        const contactMap = new Map(contacts?.map(c => [c.id, c]) || []);
        
        const logsWithContacts = data.map(log => ({
          ...log,
          contact: contactMap.get(log.contact_id) || null
        }));

        setLogs(logsWithContacts);
      } else {
        setLogs([]);
      }
    } catch (err) {
      console.error("Error:", err);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (isOpen) {
      fetchLogs();
    }
  }, [isOpen, campaignId]);

  // Auto-refresh logs while campaign is running
  useEffect(() => {
    if (isOpen && campaignStatus === "running") {
      const interval = setInterval(fetchLogs, 3000);
      return () => clearInterval(interval);
    }
  }, [isOpen, campaignStatus, campaignId]);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "sent":
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case "failed":
        return <XCircle className="w-4 h-4 text-destructive" />;
      default:
        return <Clock className="w-4 h-4 text-muted-foreground" />;
    }
  };

  const successCount = logs.filter(l => l.status === "sent").length;
  const failedCount = logs.filter(l => l.status === "failed").length;

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen} className="mt-3">
      <CollapsibleTrigger asChild>
        <Button variant="ghost" size="sm" className="w-full justify-between px-2">
          <span className="flex items-center gap-2 text-sm">
            <Clock className="w-4 h-4" />
            Logs de Envio
            {logs.length > 0 && (
              <span className="text-xs text-muted-foreground">
                ({successCount} ✓ / {failedCount} ✗)
              </span>
            )}
          </span>
          {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-2">
        <div className="glass-dark rounded-lg p-3">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs text-muted-foreground">
              {logs.length} registros
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={fetchLogs}
              disabled={loading}
              className="h-7 px-2"
            >
              <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} />
            </Button>
          </div>
          
          {loading && logs.length === 0 ? (
            <div className="text-center py-4 text-sm text-muted-foreground">
              Carregando logs...
            </div>
          ) : logs.length === 0 ? (
            <div className="text-center py-4 text-sm text-muted-foreground">
              Nenhum log de envio ainda
            </div>
          ) : (
            <ScrollArea className="h-[200px]">
              <div className="space-y-2">
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className={`flex items-start gap-3 p-2 rounded-md text-sm ${
                      log.status === "failed" ? "bg-destructive/10" : "bg-muted/30"
                    }`}
                  >
                    {getStatusIcon(log.status)}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <User className="w-3 h-3 text-muted-foreground" />
                        <span className="font-medium truncate">
                          {log.contact?.name || log.contact?.username || log.contact?.phone || "Contato desconhecido"}
                        </span>
                      </div>
                      {log.contact?.phone && (
                        <span className="text-xs text-muted-foreground block">
                          {log.contact.phone}
                        </span>
                      )}
                      {log.contact?.username && (
                        <span className="text-xs text-muted-foreground block">
                          @{log.contact.username}
                        </span>
                      )}
                      {log.error_message && (
                        <p className="text-xs text-destructive mt-1">
                          {log.error_message}
                        </p>
                      )}
                      <span className="text-xs text-muted-foreground block mt-1">
                        {new Date(log.sent_at).toLocaleString("pt-BR")}
                      </span>
                    </div>
                    <span
                      className={`text-xs px-2 py-0.5 rounded ${
                        log.status === "sent"
                          ? "bg-green-500/20 text-green-500"
                          : "bg-destructive/20 text-destructive"
                      }`}
                    >
                      {log.status === "sent" ? "Enviado" : "Falhou"}
                    </span>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
