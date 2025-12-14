import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DollarSign,
  Save,
  MessageCircle,
  Send,
  Facebook,
  Instagram,
  Youtube,
  RefreshCw,
} from "lucide-react";

interface PricingConfig {
  id: string;
  platform: string;
  price_per_message: number;
  price_per_validation: number;
  is_active: boolean;
}

const PLATFORM_ICONS: Record<string, React.ReactNode> = {
  whatsapp: <MessageCircle className="w-4 h-4 text-whatsapp" />,
  telegram: <Send className="w-4 h-4 text-telegram" />,
  facebook: <Facebook className="w-4 h-4 text-facebook" />,
  instagram: <Instagram className="w-4 h-4 text-instagram" />,
  youtube: <Youtube className="w-4 h-4 text-red-500" />,
  twitter: <Send className="w-4 h-4" />,
  tiktok: <Send className="w-4 h-4 text-pink-500" />,
};

export default function AdminPricingPage() {
  const { user, isAdmin } = useAuth();
  const { toast } = useToast();
  const [configs, setConfigs] = useState<PricingConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchConfigs();
  }, []);

  const fetchConfigs = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("pricing_configs")
      .select("*")
      .order("platform");

    if (data) setConfigs(data);
    setLoading(false);
  };

  const updateConfig = (id: string, field: keyof PricingConfig, value: number | boolean) => {
    setConfigs((prev) =>
      prev.map((c) => (c.id === id ? { ...c, [field]: value } : c))
    );
  };

  const saveConfigs = async () => {
    setSaving(true);

    for (const config of configs) {
      await supabase
        .from("pricing_configs")
        .update({
          price_per_message: config.price_per_message,
          price_per_validation: config.price_per_validation,
          is_active: config.is_active,
          updated_by: user?.id,
        })
        .eq("id", config.id);
    }

    toast({ title: "Configurações salvas!" });
    setSaving(false);
  };

  if (!isAdmin) {
    return (
      <DashboardLayout title="Acesso Negado" description="Área restrita">
        <div className="glass p-8 rounded-xl text-center">
          <p className="text-muted-foreground">Você não tem permissão para acessar esta página.</p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      title="Configuração de Preços"
      description="Configure os preços por mensagem e validação"
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <DollarSign className="w-6 h-6 text-primary" />
            <span className="font-display font-bold">Tabela de Preços</span>
          </div>
          <Button variant="whatsapp" onClick={saveConfigs} disabled={saving}>
            {saving ? (
              <>
                <RefreshCw className="w-4 h-4 mr-2 animate-spin" /> Salvando...
              </>
            ) : (
              <>
                <Save className="w-4 h-4 mr-2" /> Salvar Alterações
              </>
            )}
          </Button>
        </div>

        {/* Pricing Table */}
        {loading ? (
          <div className="text-center py-8">Carregando...</div>
        ) : (
          <div className="glass rounded-xl overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Plataforma</TableHead>
                  <TableHead>Preço por Mensagem (R$)</TableHead>
                  <TableHead>Preço por Validação (R$)</TableHead>
                  <TableHead>Ativo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {configs.map((config) => (
                  <TableRow key={config.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {PLATFORM_ICONS[config.platform]}
                        <span className="capitalize font-medium">{config.platform}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        step="0.001"
                        min="0"
                        value={config.price_per_message}
                        onChange={(e) =>
                          updateConfig(config.id, "price_per_message", parseFloat(e.target.value) || 0)
                        }
                        className="w-32"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        step="0.001"
                        min="0"
                        value={config.price_per_validation}
                        onChange={(e) =>
                          updateConfig(config.id, "price_per_validation", parseFloat(e.target.value) || 0)
                        }
                        className="w-32"
                      />
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={config.is_active}
                        onCheckedChange={(checked) => updateConfig(config.id, "is_active", checked)}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {/* Help Text */}
        <div className="glass p-4 rounded-xl">
          <h3 className="font-medium mb-2">Sobre os preços</h3>
          <ul className="text-sm text-muted-foreground space-y-1">
            <li>• <strong>Preço por Mensagem:</strong> Valor cobrado por cada mensagem enviada</li>
            <li>• <strong>Preço por Validação:</strong> Valor cobrado por cada número validado</li>
            <li>• Plataformas desativadas não estarão disponíveis para os usuários</li>
          </ul>
        </div>
      </div>
    </DashboardLayout>
  );
}
