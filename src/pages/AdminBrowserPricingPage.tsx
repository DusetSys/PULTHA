import { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { 
  DollarSign, 
  Save, 
  Monitor, 
  Clock, 
  TrendingUp,
  Settings,
  RefreshCw
} from "lucide-react";

interface PricingConfig {
  id: string;
  platform: string;
  price_per_environment: number;
  is_active: boolean;
  updated_at: string;
}

interface BillingStats {
  totalInstalled: number;
  totalRevenue: number;
  activeUsers: number;
}

const AdminBrowserPricingPage = () => {
  const [pricing, setPricing] = useState<PricingConfig | null>(null);
  const [pricePerDay, setPricePerDay] = useState("0.50");
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [stats, setStats] = useState<BillingStats>({ totalInstalled: 0, totalRevenue: 0, activeUsers: 0 });

  useEffect(() => {
    fetchPricing();
    fetchStats();
  }, []);

  const fetchPricing = async () => {
    try {
      const { data, error } = await supabase
        .from("pricing_configs")
        .select("*")
        .eq("platform", "browser_environment")
        .single();

      if (error && error.code !== "PGRST116") {
        throw error;
      }

      if (data) {
        setPricing(data);
        setPricePerDay(data.price_per_environment?.toString() || "0.50");
        setIsActive(data.is_active ?? true);
      }
    } catch (error) {
      console.error("Error fetching pricing:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      // Get installed browsers count
      const { count: installedCount } = await supabase
        .from("browser_sessions")
        .select("*", { count: "exact", head: true })
        .eq("is_installed", true);

      // Get total revenue from browser transactions
      const { data: transactions } = await supabase
        .from("credit_transactions")
        .select("amount")
        .eq("reference_type", "browser_session")
        .eq("type", "debit");

      const totalRevenue = transactions?.reduce((sum, t) => sum + Math.abs(t.amount), 0) || 0;

      // Get unique users with installed browsers
      const { data: users } = await supabase
        .from("browser_sessions")
        .select("user_id")
        .eq("is_installed", true);

      const uniqueUsers = new Set(users?.map(u => u.user_id)).size;

      setStats({
        totalInstalled: installedCount || 0,
        totalRevenue: totalRevenue,
        activeUsers: uniqueUsers
      });
    } catch (error) {
      console.error("Error fetching stats:", error);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const price = parseFloat(pricePerDay);
      if (isNaN(price) || price < 0) {
        toast.error("Preço inválido");
        return;
      }

      if (pricing) {
        const { error } = await supabase
          .from("pricing_configs")
          .update({
            price_per_environment: price,
            is_active: isActive,
            updated_at: new Date().toISOString()
          })
          .eq("id", pricing.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("pricing_configs")
          .insert({
            platform: "browser_environment",
            price_per_environment: price,
            price_per_message: 0,
            price_per_validation: 0,
            is_active: isActive
          });

        if (error) throw error;
      }

      toast.success("Preço atualizado com sucesso!");
      fetchPricing();
    } catch (error) {
      console.error("Error saving pricing:", error);
      toast.error("Erro ao salvar preço");
    } finally {
      setSaving(false);
    }
  };

  const triggerManualBilling = async () => {
    try {
      toast.info("Executando cobrança manual...");
      
      const { data, error } = await supabase.functions.invoke("browser-billing", {
        body: { action: "process_billing" }
      });

      if (error) throw error;

      toast.success(`Cobrança executada: ${data.processed || 0} navegadores processados`);
      fetchStats();
    } catch (error) {
      console.error("Error triggering billing:", error);
      toast.error("Erro ao executar cobrança");
    }
  };

  if (loading) {
    return (
    <DashboardLayout title="Preços de Navegadores">
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    </DashboardLayout>
  );
}

return (
  <DashboardLayout title="Preços de Navegadores">
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Preços de Navegadores</h1>
          <p className="text-muted-foreground">
            Configure o valor cobrado por ambiente de navegador instalado
          </p>
        </div>

        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Navegadores Instalados</CardTitle>
              <Monitor className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalInstalled}</div>
              <p className="text-xs text-muted-foreground">
                Ambientes ativos cobrando
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Receita Total</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">R$ {stats.totalRevenue.toFixed(2)}</div>
              <p className="text-xs text-muted-foreground">
                De ambientes de navegador
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Usuários Ativos</CardTitle>
              <Settings className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.activeUsers}</div>
              <p className="text-xs text-muted-foreground">
                Com navegadores instalados
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Pricing Configuration */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              Configuração de Preço
            </CardTitle>
            <CardDescription>
              Defina o valor cobrado por cada ambiente de navegador a cada 24 horas
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="price">Preço por Dia (R$)</Label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="price"
                    type="number"
                    step="0.01"
                    min="0"
                    value={pricePerDay}
                    onChange={(e) => setPricePerDay(e.target.value)}
                    className="pl-9"
                    placeholder="0.50"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Este valor será cobrado automaticamente a cada 24 horas
                </p>
              </div>

              <div className="space-y-2">
                <Label>Status da Cobrança</Label>
                <div className="flex items-center space-x-2">
                  <Switch
                    id="active"
                    checked={isActive}
                    onCheckedChange={setIsActive}
                  />
                  <Label htmlFor="active" className="cursor-pointer">
                    {isActive ? (
                      <Badge variant="default" className="bg-green-600">Ativo</Badge>
                    ) : (
                      <Badge variant="secondary">Inativo</Badge>
                    )}
                  </Label>
                </div>
                <p className="text-xs text-muted-foreground">
                  Quando inativo, novos navegadores não serão cobrados
                </p>
              </div>
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-sm font-medium">Última atualização</p>
                <p className="text-xs text-muted-foreground">
                  {pricing?.updated_at 
                    ? new Date(pricing.updated_at).toLocaleString("pt-BR")
                    : "Nunca configurado"}
                </p>
              </div>

              <Button onClick={handleSave} disabled={saving}>
                <Save className="h-4 w-4 mr-2" />
                {saving ? "Salvando..." : "Salvar Configuração"}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Manual Billing */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Cobrança Manual
            </CardTitle>
            <CardDescription>
              Execute a cobrança manualmente para todos os navegadores que atingiram 24h
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-sm">
                  A cobrança automática roda a cada hora verificando navegadores que 
                  ultrapassaram o período de 24h desde a última cobrança.
                </p>
                <p className="text-xs text-muted-foreground">
                  Use o botão ao lado para executar manualmente se necessário.
                </p>
              </div>
              <Button variant="outline" onClick={triggerManualBilling}>
                <RefreshCw className="h-4 w-4 mr-2" />
                Executar Agora
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default AdminBrowserPricingPage;
