import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  AlertTriangle, 
  Trash2, 
  Download, 
  RefreshCw,
  Phone,
  Ban,
  CheckCircle
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

interface InvalidNumber {
  id: string;
  phone: string;
  platform: string;
  detected_at: string;
  reason: string | null;
  auto_removed: boolean;
}

interface InvalidNumbersDetectorProps {
  campaignId?: string;
  platform?: string;
  className?: string;
  onInvalidDetected?: (phone: string) => void;
}

// Invalid number indicators based on DusetSocialMarketing
const INVALID_INDICATORS = [
  "número de telefone inválido",
  "invalid phone number",
  "phone number shared via url is invalid",
  "não está registrado",
  "not registered",
  "this phone number is not registered",
  "couldn't find contact",
  "número não existe",
  "number doesn't exist",
];

export function detectInvalidNumber(responseText: string): boolean {
  const lowerText = responseText.toLowerCase();
  return INVALID_INDICATORS.some((indicator) => 
    lowerText.includes(indicator.toLowerCase())
  );
}

export default function InvalidNumbersDetector({
  campaignId,
  platform = "whatsapp",
  className,
  onInvalidDetected,
}: InvalidNumbersDetectorProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [invalidNumbers, setInvalidNumbers] = useState<InvalidNumber[]>([]);
  const [loading, setLoading] = useState(true);
  const [removing, setRemoving] = useState<string | null>(null);

  const fetchInvalidNumbers = async () => {
    if (!user) return;
    setLoading(true);

    let query = supabase
      .from("invalid_numbers")
      .select("*")
      .eq("user_id", user.id)
      .eq("platform", platform)
      .order("detected_at", { ascending: false });

    if (campaignId) {
      query = query.eq("source_campaign_id", campaignId);
    }

    const { data, error } = await query.limit(100);

    if (!error && data) {
      setInvalidNumbers(data);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchInvalidNumbers();
  }, [user, campaignId, platform]);

  // Subscribe to realtime updates
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel(`invalid_numbers_${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "invalid_numbers",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const newInvalid = payload.new as InvalidNumber;
          setInvalidNumbers((prev) => [newInvalid, ...prev].slice(0, 100));
          onInvalidDetected?.(newInvalid.phone);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, onInvalidDetected]);

  const registerInvalidNumber = async (
    phone: string, 
    reason?: string, 
    contactId?: string
  ) => {
    if (!user) return;

    const { error } = await supabase.from("invalid_numbers").upsert(
      {
        user_id: user.id,
        phone,
        platform,
        source_campaign_id: campaignId || null,
        reason: reason || "detected_automatically",
        contact_id: contactId || null,
      },
      { onConflict: "user_id,phone,platform" }
    );

    if (!error) {
      // Also update contact status if contact_id provided
      if (contactId) {
        await supabase
          .from("contacts")
          .update({ status: "invalid" })
          .eq("id", contactId);
      }
    }

    return !error;
  };

  const removeInvalidNumber = async (id: string, phone: string) => {
    setRemoving(id);
    
    const { error } = await supabase
      .from("invalid_numbers")
      .delete()
      .eq("id", id);

    if (!error) {
      setInvalidNumbers((prev) => prev.filter((n) => n.id !== id));
      
      // Also update contact status back to active
      await supabase
        .from("contacts")
        .update({ status: "active" })
        .eq("phone", phone)
        .eq("user_id", user?.id);
      
      toast({ title: "Número removido da lista de inválidos" });
    }
    setRemoving(null);
  };

  const removeAllInvalid = async () => {
    if (!user) return;

    const phones = invalidNumbers.map((n) => n.phone);
    
    const { error } = await supabase
      .from("invalid_numbers")
      .delete()
      .eq("user_id", user.id)
      .eq("platform", platform);

    if (!error) {
      // Update all contacts back to active
      await supabase
        .from("contacts")
        .update({ status: "active" })
        .in("phone", phones)
        .eq("user_id", user.id);
      
      setInvalidNumbers([]);
      toast({ title: "Todos os números inválidos foram removidos" });
    }
  };

  const exportToCsv = () => {
    const csv = [
      "Telefone,Plataforma,Detectado em,Motivo",
      ...invalidNumbers.map(
        (n) =>
          `${n.phone},${n.platform},${new Date(n.detected_at).toLocaleString("pt-BR")},${n.reason || ""}`
      ),
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `numeros-invalidos-${platform}-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getReasonBadge = (reason: string | null) => {
    const reasons: Record<string, { label: string; color: string }> = {
      not_registered: { label: "Não registrado", color: "bg-orange-500/20 text-orange-500" },
      invalid_format: { label: "Formato inválido", color: "bg-red-500/20 text-red-500" },
      blocked: { label: "Bloqueado", color: "bg-purple-500/20 text-purple-500" },
      detected_automatically: { label: "Auto-detectado", color: "bg-yellow-500/20 text-yellow-500" },
    };
    const r = reasons[reason || "detected_automatically"] || reasons.detected_automatically;
    return <Badge className={r.color}>{r.label}</Badge>;
  };

  return (
    <Card className={cn("border-border/50", className)}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Ban className="h-4 w-4 text-destructive" />
            Números Inválidos
            {invalidNumbers.length > 0 && (
              <Badge variant="destructive" className="ml-2">
                {invalidNumbers.length}
              </Badge>
            )}
          </CardTitle>
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={fetchInvalidNumbers}
              disabled={loading}
            >
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={exportToCsv}
              disabled={invalidNumbers.length === 0}
            >
              <Download className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {invalidNumbers.length === 0 ? (
          <div className="text-center py-6 text-muted-foreground">
            <CheckCircle className="h-8 w-8 mx-auto mb-2 text-whatsapp" />
            <p className="text-sm">Nenhum número inválido detectado</p>
          </div>
        ) : (
          <>
            <ScrollArea className="h-48">
              <div className="space-y-2">
                {invalidNumbers.map((num) => (
                  <div
                    key={num.id}
                    className="flex items-center justify-between p-2 bg-destructive/5 rounded-lg group"
                  >
                    <div className="flex items-center gap-2">
                      <Phone className="h-4 w-4 text-destructive" />
                      <div>
                        <p className="text-sm font-mono">{num.phone}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          {getReasonBadge(num.reason)}
                          <span className="text-xs text-muted-foreground">
                            {new Date(num.detected_at).toLocaleString("pt-BR", {
                              day: "2-digit",
                              month: "2-digit",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => removeInvalidNumber(num.id, num.phone)}
                      disabled={removing === num.id}
                    >
                      <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
            </ScrollArea>

            <Button
              variant="outline"
              size="sm"
              className="w-full text-destructive border-destructive/30 hover:bg-destructive/10"
              onClick={removeAllInvalid}
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Remover Todos
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export { detectInvalidNumber };
