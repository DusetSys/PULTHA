import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  CreditCard,
  Wallet,
  ArrowUpRight,
  ArrowDownLeft,
  History,
  Plus,
  RefreshCw,
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface CreditTransaction {
  id: string;
  type: string;
  amount: number;
  balance_after: number;
  description: string | null;
  created_at: string;
  reference_type: string | null;
}

interface UserCredits {
  balance: number;
  total_spent: number;
}

export default function CreditsPage() {
  const { user } = useAuth();
  const [credits, setCredits] = useState<UserCredits | null>(null);
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user?.id) {
      fetchCredits();
      fetchTransactions();
    }
  }, [user?.id]);

  const fetchCredits = async () => {
    const { data } = await supabase
      .from("user_credits")
      .select("balance, total_spent")
      .eq("user_id", user?.id)
      .single();

    if (data) {
      setCredits(data);
    }
  };

  const fetchTransactions = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("credit_transactions")
      .select("*")
      .eq("user_id", user?.id)
      .order("created_at", { ascending: false })
      .limit(50);

    if (data) {
      setTransactions(data);
    }
    setLoading(false);
  };

  const getTransactionIcon = (type: string) => {
    if (type === "credit" || type === "bonus" || type === "referral") {
      return <ArrowDownLeft className="w-4 h-4 text-green-500" />;
    }
    return <ArrowUpRight className="w-4 h-4 text-red-500" />;
  };

  const getTransactionColor = (type: string) => {
    if (type === "credit" || type === "bonus" || type === "referral") {
      return "text-green-500";
    }
    return "text-red-500";
  };

  return (
    <DashboardLayout title="Meus Créditos" description="Ver saldo e histórico de transações">
      <div className="space-y-6">
        {/* Balance Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="bg-gradient-to-br from-green-500/10 to-emerald-500/5 border-green-500/20">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Wallet className="w-4 h-4 text-green-500" />
                Saldo Atual
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-green-500">
                R$ {(credits?.balance || 0).toFixed(2)}
              </p>
              <p className="text-xs text-muted-foreground mt-1">Disponível para uso</p>
            </CardContent>
          </Card>

          <Card className="border-muted">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-primary" />
                Total Gasto
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">
                R$ {(credits?.total_spent || 0).toFixed(2)}
              </p>
              <p className="text-xs text-muted-foreground mt-1">Desde o início</p>
            </CardContent>
          </Card>

          <Card className="border-muted">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <History className="w-4 h-4 text-muted-foreground" />
                Transações
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">{transactions.length}</p>
              <p className="text-xs text-muted-foreground mt-1">Últimas 50</p>
            </CardContent>
          </Card>
        </div>

        {/* Add Credits Button */}
        <div className="flex justify-between items-center">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <History className="w-5 h-5" />
            Histórico de Transações
          </h2>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={fetchTransactions}>
              <RefreshCw className="w-4 h-4 mr-2" />
              Atualizar
            </Button>
            <Button size="sm" className="bg-green-500 hover:bg-green-600">
              <Plus className="w-4 h-4 mr-2" />
              Adicionar Créditos
            </Button>
          </div>
        </div>

        {/* Transactions Table */}
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Descrição</TableHead>
                <TableHead className="text-right">Valor</TableHead>
                <TableHead className="text-right">Saldo</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8">
                    Carregando...
                  </TableCell>
                </TableRow>
              ) : transactions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                    Nenhuma transação encontrada
                  </TableCell>
                </TableRow>
              ) : (
                transactions.map((tx) => (
                  <TableRow key={tx.id}>
                    <TableCell className="text-sm">
                      {format(new Date(tx.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="gap-1">
                        {getTransactionIcon(tx.type)}
                        {tx.type === "credit" ? "Crédito" : 
                         tx.type === "debit" ? "Débito" : 
                         tx.type === "bonus" ? "Bônus" :
                         tx.type === "referral" ? "Indicação" : tx.type}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {tx.description || "-"}
                    </TableCell>
                    <TableCell className={`text-right font-medium ${getTransactionColor(tx.type)}`}>
                      {tx.type === "credit" || tx.type === "bonus" || tx.type === "referral" ? "+" : "-"}
                      R$ {Math.abs(tx.amount).toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      R$ {tx.balance_after.toFixed(2)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Card>
      </div>
    </DashboardLayout>
  );
}
