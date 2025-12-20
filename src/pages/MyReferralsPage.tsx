import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Users,
  Gift,
  Copy,
  Share2,
  Check,
  Link2,
  UserPlus,
  Wallet,
  QrCode,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface ReferralCode {
  id: string;
  code: string;
  current_uses: number | null;
  max_uses: number | null;
  is_active: boolean | null;
  created_at: string;
}

export default function MyReferralsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [referralCodes, setReferralCodes] = useState<ReferralCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (user?.id) {
      fetchReferralCodes();
    }
  }, [user?.id]);

  const fetchReferralCodes = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("referral_codes")
      .select("*")
      .eq("owner_user_id", user?.id)
      .order("created_at", { ascending: false });

    if (data) {
      setReferralCodes(data);
    }
    setLoading(false);
  };

  const copyToClipboard = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast({
        title: "Código copiado!",
        description: "O código foi copiado para a área de transferência.",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      toast({
        title: "Erro",
        description: "Não foi possível copiar o código.",
        variant: "destructive",
      });
    }
  };

  const shareCode = async (code: string) => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Convite BADARO",
          text: `Use meu código de indicação: ${code}`,
          url: window.location.origin + "/auth",
        });
      } catch (err) {
        // User cancelled share
      }
    } else {
      copyToClipboard(code);
    }
  };

  const totalReferrals = referralCodes.reduce(
    (acc, code) => acc + (code.current_uses || 0),
    0
  );

  const mainCode = referralCodes.find((c) => c.is_active);

  return (
    <DashboardLayout title="Minhas Indicações" description="Convide amigos e ganhe bônus">
      <div className="space-y-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="bg-gradient-to-br from-pink-500/10 to-rose-500/5 border-pink-500/20">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-pink-500" />
                Total de Indicados
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-pink-500">{totalReferrals}</p>
              <p className="text-xs text-muted-foreground mt-1">Usuários cadastrados</p>
            </CardContent>
          </Card>

          <Card className="border-muted">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Gift className="w-4 h-4 text-primary" />
                Bônus Ganho
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">R$ {(totalReferrals * 5).toFixed(2)}</p>
              <p className="text-xs text-muted-foreground mt-1">R$ 5,00 por indicação</p>
            </CardContent>
          </Card>

          <Card className="border-muted">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Link2 className="w-4 h-4 text-muted-foreground" />
                Códigos Ativos
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">
                {referralCodes.filter((c) => c.is_active).length}
              </p>
              <p className="text-xs text-muted-foreground mt-1">Disponíveis para uso</p>
            </CardContent>
          </Card>
        </div>

        {/* Main Referral Code */}
        {mainCode && (
          <Card className="border-primary/30 bg-gradient-to-br from-primary/5 to-transparent">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <QrCode className="w-5 h-5" />
                Seu Código de Indicação
              </CardTitle>
              <CardDescription>
                Compartilhe este código com amigos para ganhar bônus
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Input
                  value={mainCode.code}
                  readOnly
                  className="font-mono text-lg tracking-widest text-center font-bold"
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => copyToClipboard(mainCode.code)}
                >
                  {copied ? (
                    <Check className="w-4 h-4 text-green-500" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </Button>
                <Button
                  variant="default"
                  size="icon"
                  onClick={() => shareCode(mainCode.code)}
                >
                  <Share2 className="w-4 h-4" />
                </Button>
              </div>

              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                  Usos: {mainCode.current_uses || 0}
                  {mainCode.max_uses && ` / ${mainCode.max_uses}`}
                </span>
                <Badge variant="secondary" className="gap-1">
                  <Gift className="w-3 h-3" />
                  R$ 5,00 por indicação
                </Badge>
              </div>
            </CardContent>
          </Card>
        )}

        {/* How it works */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Como Funciona?</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="text-center space-y-2">
                <div className="w-12 h-12 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
                  <Share2 className="w-6 h-6 text-primary" />
                </div>
                <h3 className="font-medium">1. Compartilhe</h3>
                <p className="text-sm text-muted-foreground">
                  Envie seu código de indicação para amigos
                </p>
              </div>

              <div className="text-center space-y-2">
                <div className="w-12 h-12 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
                  <UserPlus className="w-6 h-6 text-primary" />
                </div>
                <h3 className="font-medium">2. Eles se cadastram</h3>
                <p className="text-sm text-muted-foreground">
                  Seus amigos usam o código ao criar a conta
                </p>
              </div>

              <div className="text-center space-y-2">
                <div className="w-12 h-12 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
                  <Wallet className="w-6 h-6 text-primary" />
                </div>
                <h3 className="font-medium">3. Ganhe bônus</h3>
                <p className="text-sm text-muted-foreground">
                  Receba R$ 5,00 em créditos por cada indicação
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Referral Codes Table */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Users className="w-5 h-5" />
              Seus Códigos
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Código</TableHead>
                  <TableHead>Usos</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Criado em</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8">
                      Carregando...
                    </TableCell>
                  </TableRow>
                ) : referralCodes.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                      Você ainda não possui códigos de indicação
                    </TableCell>
                  </TableRow>
                ) : (
                  referralCodes.map((code) => (
                    <TableRow key={code.id}>
                      <TableCell className="font-mono font-bold tracking-wider">
                        {code.code}
                      </TableCell>
                      <TableCell>
                        {code.current_uses || 0}
                        {code.max_uses && ` / ${code.max_uses}`}
                      </TableCell>
                      <TableCell>
                        <Badge variant={code.is_active ? "default" : "secondary"}>
                          {code.is_active ? "Ativo" : "Inativo"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {format(new Date(code.created_at), "dd/MM/yyyy", { locale: ptBR })}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => copyToClipboard(code.code)}
                        >
                          <Copy className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
