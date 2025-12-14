import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Wallet,
  CreditCard,
  QrCode,
  Send,
  Building,
  Globe,
  ArrowRightLeft,
  CheckCircle,
  Copy,
  Upload,
  Loader2,
  Coins,
  Sparkles,
} from "lucide-react";

interface PaymentMethod {
  id: string;
  name: string;
  type: string;
  instructions: string;
  account_details: Record<string, string>;
  icon: string;
}

interface UserCredits {
  balance: number;
  total_spent: number;
}

const ICON_MAP: Record<string, React.ReactNode> = {
  "qr-code": <QrCode className="w-8 h-8" />,
  "credit-card": <CreditCard className="w-8 h-8" />,
  "send": <Send className="w-8 h-8" />,
  "building": <Building className="w-8 h-8" />,
  "globe": <Globe className="w-8 h-8" />,
  "arrow-right-left": <ArrowRightLeft className="w-8 h-8" />,
};

const CREDIT_PACKAGES = [
  { amount: 50, price: 25, bonus: 0, popular: false },
  { amount: 100, price: 45, bonus: 10, popular: false },
  { amount: 250, price: 100, bonus: 25, popular: true },
  { amount: 500, price: 180, bonus: 70, popular: false },
  { amount: 1000, price: 320, bonus: 180, popular: false },
];

export default function RechargeCreditsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [credits, setCredits] = useState<UserCredits | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedPackage, setSelectedPackage] = useState<typeof CREDIT_PACKAGES[0] | null>(null);
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod | null>(null);
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [customAmount, setCustomAmount] = useState("");
  const [proofText, setProofText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchData();
  }, [user]);

  const fetchData = async () => {
    if (!user) return;
    setLoading(true);

    const [methodsRes, creditsRes] = await Promise.all([
      supabase
        .from("payment_methods")
        .select("*")
        .eq("is_active", true)
        .order("sort_order"),
      supabase
        .from("user_credits")
        .select("*")
        .eq("user_id", user.id)
        .single(),
    ]);

    if (methodsRes.data) {
      setMethods(methodsRes.data.map(m => ({
        ...m,
        account_details: (m.account_details as Record<string, string>) || {}
      })));
    }

    if (creditsRes.data) {
      setCredits(creditsRes.data);
    } else {
      setCredits({ balance: 0, total_spent: 0 });
    }

    setLoading(false);
  };

  const selectPackage = (pkg: typeof CREDIT_PACKAGES[0]) => {
    setSelectedPackage(pkg);
    setCustomAmount("");
  };

  const openPaymentDialog = (method: PaymentMethod) => {
    if (!selectedPackage && !customAmount) {
      toast({ title: "Selecione um pacote ou valor", variant: "destructive" });
      return;
    }
    setSelectedMethod(method);
    setShowPaymentDialog(true);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copiado!" });
  };

  const getTotalCredits = () => {
    if (selectedPackage) {
      return selectedPackage.amount + selectedPackage.bonus;
    }
    const custom = parseFloat(customAmount);
    if (custom > 0) {
      return Math.floor(custom * 2); // R$1 = 2 créditos
    }
    return 0;
  };

  const getTotalPrice = () => {
    if (selectedPackage) {
      return selectedPackage.price;
    }
    return parseFloat(customAmount) || 0;
  };

  const submitPayment = async () => {
    if (!user || !selectedMethod) return;
    
    setSubmitting(true);

    // Create a payment record (pending approval)
    const { error } = await supabase.from("payments").insert({
      user_id: user.id,
      amount: getTotalPrice(),
      status: "pending",
      payment_method: selectedMethod.type,
      payment_reference: proofText || `Recarga ${getTotalCredits()} créditos`,
    });

    if (error) {
      toast({ title: "Erro ao registrar", description: error.message, variant: "destructive" });
    } else {
      toast({ 
        title: "Pagamento enviado!", 
        description: "Aguarde a aprovação do administrador para receber seus créditos." 
      });
      setShowPaymentDialog(false);
      setSelectedPackage(null);
      setSelectedMethod(null);
      setProofText("");
      setCustomAmount("");
    }

    setSubmitting(false);
  };

  if (loading) {
    return (
      <DashboardLayout title="Recarga de Créditos" description="Carregando...">
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Recarga de Créditos" description="Adicione créditos à sua conta">
      <div className="space-y-8">
        {/* Current Balance */}
        <div className="glass p-6 rounded-xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-whatsapp to-telegram flex items-center justify-center">
                <Wallet className="w-8 h-8 text-white" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Saldo Atual</p>
                <p className="text-4xl font-display font-bold text-gradient-social">
                  {credits?.balance.toFixed(2) || "0.00"}
                </p>
                <p className="text-xs text-muted-foreground">créditos disponíveis</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm text-muted-foreground">Total gasto</p>
              <p className="text-2xl font-bold">R$ {credits?.total_spent.toFixed(2) || "0.00"}</p>
            </div>
          </div>
        </div>

        {/* Credit Packages */}
        <div>
          <h2 className="font-display font-bold text-xl mb-4 flex items-center gap-2">
            <Coins className="w-5 h-5 text-primary" /> Pacotes de Créditos
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {CREDIT_PACKAGES.map((pkg) => (
              <button
                key={pkg.amount}
                onClick={() => selectPackage(pkg)}
                className={`relative p-4 rounded-xl border-2 transition-all duration-300 text-center ${
                  selectedPackage?.amount === pkg.amount
                    ? "border-primary bg-primary/10 shadow-neon"
                    : "border-border glass hover:border-primary/50"
                }`}
              >
                {pkg.popular && (
                  <Badge className="absolute -top-2 left-1/2 -translate-x-1/2 bg-gradient-to-r from-whatsapp to-telegram text-xs">
                    <Sparkles className="w-3 h-3 mr-1" /> Popular
                  </Badge>
                )}
                <p className="text-3xl font-display font-bold text-primary">{pkg.amount}</p>
                <p className="text-xs text-muted-foreground">créditos</p>
                {pkg.bonus > 0 && (
                  <p className="text-xs text-whatsapp font-medium mt-1">+{pkg.bonus} bônus</p>
                )}
                <div className="mt-2 pt-2 border-t border-border">
                  <p className="text-lg font-bold">R$ {pkg.price}</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Custom Amount */}
        <div className="glass p-4 rounded-xl">
          <div className="flex items-center gap-4">
            <span className="text-sm font-medium">Ou digite um valor personalizado:</span>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold">R$</span>
              <Input
                type="number"
                min="10"
                placeholder="50"
                value={customAmount}
                onChange={(e) => {
                  setCustomAmount(e.target.value);
                  setSelectedPackage(null);
                }}
                className="w-24"
              />
            </div>
            {customAmount && parseFloat(customAmount) > 0 && (
              <span className="text-sm text-muted-foreground">
                = <strong className="text-primary">{getTotalCredits()}</strong> créditos
              </span>
            )}
          </div>
        </div>

        {/* Selected Summary */}
        {(selectedPackage || (customAmount && parseFloat(customAmount) > 0)) && (
          <div className="glass p-4 rounded-xl bg-gradient-to-r from-primary/5 to-secondary/5 border-primary/20">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Você receberá</p>
                <p className="text-3xl font-display font-bold text-primary">{getTotalCredits()} créditos</p>
              </div>
              <div className="text-right">
                <p className="text-sm text-muted-foreground">Total a pagar</p>
                <p className="text-3xl font-bold">R$ {getTotalPrice().toFixed(2)}</p>
              </div>
            </div>
          </div>
        )}

        {/* Payment Methods */}
        <div>
          <h2 className="font-display font-bold text-xl mb-4 flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-primary" /> Formas de Pagamento
          </h2>
          {methods.length === 0 ? (
            <div className="glass p-8 rounded-xl text-center">
              <CreditCard className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">Nenhum método de pagamento disponível no momento.</p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {methods.map((method) => (
                <button
                  key={method.id}
                  onClick={() => openPaymentDialog(method)}
                  className="glass p-6 rounded-xl text-left hover:border-primary/50 border-2 border-transparent transition-all duration-300 hover:shadow-neon group"
                >
                  <div className="flex items-center gap-4 mb-3">
                    <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                      {ICON_MAP[method.icon] || <CreditCard className="w-8 h-8" />}
                    </div>
                    <div>
                      <p className="font-display font-bold text-lg">{method.name}</p>
                      <p className="text-xs text-muted-foreground uppercase">{method.type}</p>
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-2">{method.instructions}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Payment Dialog */}
      <Dialog open={showPaymentDialog} onOpenChange={setShowPaymentDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {selectedMethod && ICON_MAP[selectedMethod.icon]}
              Pagar com {selectedMethod?.name}
            </DialogTitle>
          </DialogHeader>

          {selectedMethod && (
            <div className="space-y-4 mt-4">
              {/* Summary */}
              <div className="p-4 rounded-lg bg-gradient-to-r from-primary/10 to-secondary/10 border border-primary/20">
                <div className="flex justify-between items-center">
                  <span className="text-sm">Créditos:</span>
                  <span className="font-bold text-primary">{getTotalCredits()}</span>
                </div>
                <div className="flex justify-between items-center mt-1">
                  <span className="text-sm">Valor:</span>
                  <span className="font-bold text-xl">R$ {getTotalPrice().toFixed(2)}</span>
                </div>
              </div>

              {/* Instructions */}
              <div className="p-4 rounded-lg bg-muted/50">
                <p className="text-sm font-medium mb-2">Instruções:</p>
                <p className="text-sm text-muted-foreground">{selectedMethod.instructions}</p>
              </div>

              {/* Account Details */}
              {Object.keys(selectedMethod.account_details).length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-medium">Dados para pagamento:</p>
                  {Object.entries(selectedMethod.account_details).map(([key, value]) => (
                    <div key={key} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                      <div>
                        <p className="text-xs text-muted-foreground capitalize">{key.replace(/_/g, " ")}</p>
                        <p className="font-mono text-sm font-medium">{value}</p>
                      </div>
                      <Button size="sm" variant="ghost" onClick={() => copyToClipboard(value)}>
                        <Copy className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              {/* Proof */}
              <div>
                <label className="text-sm font-medium">Comprovante / Observação (opcional)</label>
                <Textarea
                  placeholder="Cole o código do comprovante ou adicione uma observação..."
                  value={proofText}
                  onChange={(e) => setProofText(e.target.value)}
                  rows={3}
                  className="mt-1"
                />
              </div>

              {/* Submit */}
              <Button 
                className="w-full" 
                variant="whatsapp" 
                onClick={submitPayment}
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Enviando...
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-4 h-4 mr-2" /> Confirmar Pagamento
                  </>
                )}
              </Button>

              <p className="text-xs text-center text-muted-foreground">
                Após o pagamento, seus créditos serão liberados em até 24h após a confirmação.
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
