import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  CreditCard,
  Save,
  RefreshCw,
  QrCode,
  Send,
  Building,
  Globe,
  ArrowRightLeft,
  Plus,
  Pencil,
  GripVertical,
} from "lucide-react";

interface PaymentMethod {
  id: string;
  name: string;
  type: string;
  is_active: boolean;
  instructions: string;
  account_details: Record<string, string>;
  icon: string;
  sort_order: number;
}

const ICON_MAP: Record<string, React.ReactNode> = {
  "qr-code": <QrCode className="w-5 h-5 text-primary" />,
  "credit-card": <CreditCard className="w-5 h-5 text-blue-500" />,
  "send": <Send className="w-5 h-5 text-purple-500" />,
  "building": <Building className="w-5 h-5 text-amber-500" />,
  "globe": <Globe className="w-5 h-5 text-green-500" />,
  "arrow-right-left": <ArrowRightLeft className="w-5 h-5 text-cyan-500" />,
};

export default function AdminPaymentMethodsPage() {
  const { user, isAdmin } = useAuth();
  const { toast } = useToast();
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingMethod, setEditingMethod] = useState<PaymentMethod | null>(null);
  const [showDialog, setShowDialog] = useState(false);

  useEffect(() => {
    fetchMethods();
  }, []);

  const fetchMethods = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("payment_methods")
      .select("*")
      .order("sort_order");

    if (data) {
      setMethods(data.map(m => ({
        ...m,
        account_details: (m.account_details as Record<string, string>) || {}
      })));
    }
    setLoading(false);
  };

  const toggleActive = async (id: string, isActive: boolean) => {
    await supabase
      .from("payment_methods")
      .update({ is_active: isActive })
      .eq("id", id);

    setMethods(prev => prev.map(m => m.id === id ? { ...m, is_active: isActive } : m));
    toast({ title: isActive ? "Método ativado" : "Método desativado" });
  };

  const openEdit = (method: PaymentMethod) => {
    setEditingMethod({ ...method });
    setShowDialog(true);
  };

  const saveMethod = async () => {
    if (!editingMethod) return;
    setSaving(true);

    const { error } = await supabase
      .from("payment_methods")
      .update({
        name: editingMethod.name,
        instructions: editingMethod.instructions,
        account_details: editingMethod.account_details,
        is_active: editingMethod.is_active,
      })
      .eq("id", editingMethod.id);

    if (error) {
      toast({ title: "Erro ao salvar", variant: "destructive" });
    } else {
      toast({ title: "Método atualizado!" });
      setShowDialog(false);
      fetchMethods();
    }
    setSaving(false);
  };

  const updateAccountDetail = (key: string, value: string) => {
    if (!editingMethod) return;
    setEditingMethod({
      ...editingMethod,
      account_details: { ...editingMethod.account_details, [key]: value },
    });
  };

  const addAccountDetail = () => {
    if (!editingMethod) return;
    const newKey = `campo_${Object.keys(editingMethod.account_details).length + 1}`;
    setEditingMethod({
      ...editingMethod,
      account_details: { ...editingMethod.account_details, [newKey]: "" },
    });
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
      title="Métodos de Pagamento"
      description="Configure os métodos de pagamento aceitos"
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-2">
          <CreditCard className="w-6 h-6 text-primary" />
          <span className="font-display font-bold">Formas de Pagamento</span>
        </div>

        {/* Methods Table */}
        {loading ? (
          <div className="text-center py-8">Carregando...</div>
        ) : (
          <div className="glass rounded-xl overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10"></TableHead>
                  <TableHead>Método</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {methods.map((method) => (
                  <TableRow key={method.id}>
                    <TableCell>
                      <GripVertical className="w-4 h-4 text-muted-foreground" />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        {ICON_MAP[method.icon] || <CreditCard className="w-5 h-5" />}
                        <span className="font-medium">{method.name}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm text-muted-foreground uppercase">{method.type}</span>
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={method.is_active}
                        onCheckedChange={(checked) => toggleActive(method.id, checked)}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="ghost" onClick={() => openEdit(method)}>
                        <Pencil className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {/* Info */}
        <div className="glass p-4 rounded-xl">
          <h3 className="font-medium mb-2">Sobre os métodos de pagamento</h3>
          <ul className="text-sm text-muted-foreground space-y-1">
            <li>• <strong>PIX:</strong> Configure a chave PIX nas configurações</li>
            <li>• <strong>Stripe:</strong> Pagamentos internacionais com cartão</li>
            <li>• <strong>Zelle:</strong> Transferência bancária nos EUA</li>
            <li>• <strong>Wise:</strong> Transferências internacionais</li>
            <li>• <strong>Depósito/Transferência:</strong> Configure dados bancários</li>
          </ul>
        </div>
      </div>

      {/* Edit Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {editingMethod && ICON_MAP[editingMethod.icon]}
              Editar {editingMethod?.name}
            </DialogTitle>
          </DialogHeader>

          {editingMethod && (
            <div className="space-y-4 mt-4">
              <div>
                <label className="text-sm font-medium">Nome</label>
                <Input
                  value={editingMethod.name}
                  onChange={(e) => setEditingMethod({ ...editingMethod, name: e.target.value })}
                />
              </div>

              <div>
                <label className="text-sm font-medium">Instruções</label>
                <Textarea
                  value={editingMethod.instructions}
                  onChange={(e) => setEditingMethod({ ...editingMethod, instructions: e.target.value })}
                  rows={3}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-medium">Dados da Conta</label>
                  <Button size="sm" variant="outline" onClick={addAccountDetail}>
                    <Plus className="w-3 h-3 mr-1" /> Adicionar Campo
                  </Button>
                </div>
                <div className="space-y-2">
                  {Object.entries(editingMethod.account_details).map(([key, value]) => (
                    <div key={key} className="flex gap-2">
                      <Input
                        placeholder="Nome do campo"
                        value={key}
                        className="w-1/3"
                        onChange={(e) => {
                          const newDetails = { ...editingMethod.account_details };
                          delete newDetails[key];
                          newDetails[e.target.value] = value;
                          setEditingMethod({ ...editingMethod, account_details: newDetails });
                        }}
                      />
                      <Input
                        placeholder="Valor"
                        value={value}
                        className="flex-1"
                        onChange={(e) => updateAccountDetail(key, e.target.value)}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Switch
                  checked={editingMethod.is_active}
                  onCheckedChange={(checked) => setEditingMethod({ ...editingMethod, is_active: checked })}
                />
                <span className="text-sm">Ativo</span>
              </div>

              <Button className="w-full" variant="whatsapp" onClick={saveMethod} disabled={saving}>
                {saving ? (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2 animate-spin" /> Salvando...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" /> Salvar
                  </>
                )}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
