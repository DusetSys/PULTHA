import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  CreditCard,
  History,
  DollarSign,
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface UserCredit {
  id: string;
  balance: number;
  total_spent: number;
}

interface Transaction {
  id: string;
  amount: number;
  type: string;
  description: string | null;
  balance_after: number;
  created_at: string;
}

export default function UserCreditsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [credits, setCredits] = useState<UserCredit | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      fetchData();
    }
  }, [user]);

  const fetchData = async () => {
    setLoading(true);

    // Fetch or create credits
    let { data: creditData } = await supabase
      .from("user_credits")
      .select("*")
      .eq("user_id", user?.id)
      .single();

    if (!creditData && user) {
      // Create initial credits record
      const { data: newCredits } = await supabase
        .from("user_credits")
        .insert({ user_id: user.id, balance: 0, total_spent: 0 })
        .select()
        .single();
      creditData = newCredits;
    }

    if (creditData) setCredits(creditData);

    // Fetch transactions
    const { data: transData } = await supabase
      .from("credit_transactions")
      .select("*")
      .eq("user_id", user?.id)
      .order("created_at", { ascending: false })
      .limit(50);

    if (transData) setTransactions(transData);

    setLoading(false);
  };

  return (
    <DashboardLayout
      title="Meus Créditos"
      description="Gerencie seu saldo e histórico de transações"
    >
      <div className="space-y-6">
        {/* Balance Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="glass p-6 rounded-xl">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 rounded-lg bg-primary/20">
                <Wallet className="w-5 h-5 text-primary" />
              </div>
              <span className="text-sm text-muted-foreground">Saldo Atual</span>
            </div>
            <p className="text-3xl font-bold font-display">
              R$ {credits?.balance?.toFixed(2) || "0.00"}
            </p>
          </div>

          <div className="glass p-6 rounded-xl">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 rounded-lg bg-destructive/20">
                <TrendingDown className="w-5 h-5 text-destructive" />
              </div>
              <span className="text-sm text-muted-foreground">Total Gasto</span>
            </div>
            <p className="text-3xl font-bold font-display">
              R$ {credits?.total_spent?.toFixed(2) || "0.00"}
            </p>
          </div>

          <div className="glass p-6 rounded-xl">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 rounded-lg bg-whatsapp/20">
                <CreditCard className="w-5 h-5 text-whatsapp" />
              </div>
              <span className="text-sm text-muted-foreground">Adicionar Créditos</span>
            </div>
            <Button variant="whatsapp" className="w-full mt-2" onClick={() => navigate("/recharge")}>
              <DollarSign className="w-4 h-4 mr-2" /> Comprar Créditos
            </Button>
          </div>
        </div>

        {/* Transaction History */}
        <div className="glass rounded-xl overflow-hidden">
          <div className="p-4 border-b border-border">
            <h2 className="font-display font-bold flex items-center gap-2">
              <History className="w-5 h-5" /> Histórico de Transações
            </h2>
          </div>

          {loading ? (
            <div className="text-center py-8">Carregando...</div>
          ) : transactions.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              Nenhuma transação registrada
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead className="text-right">Saldo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.map((tx) => (
                  <TableRow key={tx.id}>
                    <TableCell className="text-sm">
                      {format(new Date(tx.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                    </TableCell>
                    <TableCell>{tx.description || "-"}</TableCell>
                    <TableCell>
                      {tx.type === "credit" ? (
                        <Badge className="bg-green-500">
                          <TrendingUp className="w-3 h-3 mr-1" /> Crédito
                        </Badge>
                      ) : (
                        <Badge variant="destructive">
                          <TrendingDown className="w-3 h-3 mr-1" /> Débito
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className={`text-right font-medium ${tx.type === "credit" ? "text-green-500" : "text-destructive"}`}>
                      {tx.type === "credit" ? "+" : "-"} R$ {Math.abs(tx.amount).toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right">
                      R$ {tx.balance_after.toFixed(2)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
