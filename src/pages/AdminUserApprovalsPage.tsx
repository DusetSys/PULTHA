import { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { 
  UserCheck, 
  UserX, 
  Clock, 
  Loader2,
  Users,
  RefreshCw,
  Link as LinkIcon,
  Plus,
  Copy,
  Check,
  Trash2
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface PendingUser {
  id: string;
  user_id: string;
  status: string;
  created_at: string;
  referral_code_id: string | null;
  profile?: {
    user_code: string;
    email: string;
  };
  referral_code?: {
    code: string;
  };
}

interface ReferralCode {
  id: string;
  code: string;
  max_uses: number;
  current_uses: number;
  is_active: boolean;
  expires_at: string | null;
  created_at: string;
}

export default function AdminUserApprovalsPage() {
  const [pendingUsers, setPendingUsers] = useState<PendingUser[]>([]);
  const [referralCodes, setReferralCodes] = useState<ReferralCode[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<PendingUser | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [isRejecting, setIsRejecting] = useState(false);
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [newCode, setNewCode] = useState("");
  const [newMaxUses, setNewMaxUses] = useState(10);
  const [isCreatingCode, setIsCreatingCode] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    fetchPendingUsers();
    fetchReferralCodes();
  }, []);

  const fetchPendingUsers = async () => {
    try {
      const { data, error } = await supabase
        .from('pending_user_approvals')
        .select(`
          *,
          referral_code:referral_codes(code)
        `)
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Buscar perfis dos usuários
      const userIds = data?.map(u => u.user_id) || [];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, user_code, email')
        .in('id', userIds);

      const usersWithProfiles = data?.map(u => ({
        ...u,
        profile: profiles?.find(p => p.id === u.user_id)
      })) || [];

      setPendingUsers(usersWithProfiles);
    } catch (error) {
      console.error('Error fetching pending users:', error);
      toast.error('Erro ao carregar usuários pendentes');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchReferralCodes = async () => {
    try {
      const { data, error } = await supabase
        .from('referral_codes')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setReferralCodes(data || []);
    } catch (error) {
      console.error('Error fetching referral codes:', error);
    }
  };

  const approveUser = async (userId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase.rpc('approve_user', {
        p_user_id: userId,
        p_admin_id: user.id
      });

      if (error) throw error;
      toast.success('Usuário aprovado com sucesso!');
      fetchPendingUsers();
    } catch (error) {
      console.error('Error approving user:', error);
      toast.error('Erro ao aprovar usuário');
    }
  };

  const rejectUser = async () => {
    if (!selectedUser) return;
    setIsRejecting(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase.rpc('reject_user', {
        p_user_id: selectedUser.user_id,
        p_admin_id: user.id,
        p_reason: rejectReason
      });

      if (error) throw error;
      toast.success('Usuário rejeitado');
      setShowRejectDialog(false);
      setRejectReason("");
      setSelectedUser(null);
      fetchPendingUsers();
    } catch (error) {
      console.error('Error rejecting user:', error);
      toast.error('Erro ao rejeitar usuário');
    } finally {
      setIsRejecting(false);
    }
  };

  const createReferralCode = async () => {
    if (!newCode.trim()) {
      toast.error('Digite um código');
      return;
    }

    setIsCreatingCode(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      const { error } = await supabase
        .from('referral_codes')
        .insert({
          code: newCode.toUpperCase(),
          max_uses: newMaxUses,
          created_by: user?.id
        });

      if (error) throw error;
      toast.success('Código criado com sucesso!');
      setNewCode("");
      setNewMaxUses(10);
      fetchReferralCodes();
    } catch (error: any) {
      console.error('Error creating code:', error);
      if (error.code === '23505') {
        toast.error('Este código já existe');
      } else {
        toast.error('Erro ao criar código');
      }
    } finally {
      setIsCreatingCode(false);
    }
  };

  const toggleCodeStatus = async (id: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('referral_codes')
        .update({ is_active: !currentStatus })
        .eq('id', id);

      if (error) throw error;
      fetchReferralCodes();
      toast.success(currentStatus ? 'Código desativado' : 'Código ativado');
    } catch (error) {
      console.error('Error toggling code:', error);
      toast.error('Erro ao atualizar código');
    }
  };

  const deleteCode = async (id: string) => {
    try {
      const { error } = await supabase
        .from('referral_codes')
        .delete()
        .eq('id', id);

      if (error) throw error;
      fetchReferralCodes();
      toast.success('Código excluído');
    } catch (error) {
      console.error('Error deleting code:', error);
      toast.error('Erro ao excluir código');
    }
  };

  const copyCode = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (isLoading) {
    return (
      <DashboardLayout title="Aprovação de Usuários">
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Aprovação de Usuários" description="Gerencie aprovações e códigos de referência">
      <div className="space-y-6">
        <div className="flex items-center gap-2">
          <UserCheck className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Aprovação de Usuários</h1>
        </div>

        <Tabs defaultValue="pending" className="space-y-4">
          <TabsList>
            <TabsTrigger value="pending" className="flex items-center gap-2">
              <Clock className="h-4 w-4" />
              Pendentes ({pendingUsers.length})
            </TabsTrigger>
            <TabsTrigger value="codes" className="flex items-center gap-2">
              <LinkIcon className="h-4 w-4" />
              Códigos de Referência
            </TabsTrigger>
          </TabsList>

          <TabsContent value="pending">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-5 w-5" />
                    Usuários Aguardando Aprovação
                  </CardTitle>
                  <CardDescription>
                    Revise e aprove ou rejeite novos cadastros
                  </CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setIsLoading(true);
                    fetchPendingUsers();
                  }}
                  disabled={isLoading}
                >
                  <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
                  Atualizar
                </Button>
              </CardHeader>
              <CardContent>
                {pendingUsers.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <UserCheck className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>Nenhum usuário pendente de aprovação</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Código</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Código de Referência</TableHead>
                        <TableHead>Data de Cadastro</TableHead>
                        <TableHead className="text-right">Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pendingUsers.map((user) => (
                        <TableRow key={user.id}>
                          <TableCell className="font-mono font-bold">
                            {user.profile?.user_code || '-'}
                          </TableCell>
                          <TableCell>{user.profile?.email || '-'}</TableCell>
                          <TableCell>
                            {user.referral_code?.code ? (
                              <Badge variant="outline">{user.referral_code.code}</Badge>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </TableCell>
                          <TableCell>
                            {format(new Date(user.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                          </TableCell>
                          <TableCell className="text-right space-x-2">
                            <Button
                              size="sm"
                              onClick={() => approveUser(user.user_id)}
                            >
                              <UserCheck className="h-4 w-4 mr-1" />
                              Aprovar
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => {
                                setSelectedUser(user);
                                setShowRejectDialog(true);
                              }}
                            >
                              <UserX className="h-4 w-4 mr-1" />
                              Rejeitar
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="codes">
            <div className="grid gap-6 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Plus className="h-5 w-5" />
                    Criar Novo Código
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Código</Label>
                    <Input
                      value={newCode}
                      onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                      placeholder="CODIGO2024"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Máximo de Usos</Label>
                    <Input
                      type="number"
                      value={newMaxUses}
                      onChange={(e) => setNewMaxUses(parseInt(e.target.value) || 10)}
                      min={1}
                    />
                  </div>
                  <Button 
                    onClick={createReferralCode} 
                    disabled={isCreatingCode}
                    className="w-full"
                  >
                    {isCreatingCode ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Plus className="h-4 w-4 mr-2" />
                    )}
                    Criar Código
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <LinkIcon className="h-5 w-5" />
                    Códigos Existentes
                  </CardTitle>
                  <CardDescription>
                    {referralCodes.length} códigos cadastrados
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {referralCodes.map((code) => (
                      <div
                        key={code.id}
                        className="flex items-center justify-between p-3 border rounded-lg"
                      >
                        <div className="flex items-center gap-3">
                          <Badge variant={code.is_active ? "default" : "secondary"}>
                            {code.code}
                          </Badge>
                          <span className="text-sm text-muted-foreground">
                            {code.current_uses}/{code.max_uses} usos
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => copyCode(code.code, code.id)}
                          >
                            {copiedId === code.id ? (
                              <Check className="h-4 w-4" />
                            ) : (
                              <Copy className="h-4 w-4" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleCodeStatus(code.id, code.is_active)}
                          >
                            {code.is_active ? 'Desativar' : 'Ativar'}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteCode(code.id)}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rejeitar Usuário</DialogTitle>
            <DialogDescription>
              Informe o motivo da rejeição (opcional)
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Motivo da rejeição..."
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRejectDialog(false)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={rejectUser}
              disabled={isRejecting}
            >
              {isRejecting ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <UserX className="h-4 w-4 mr-2" />
              )}
              Rejeitar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
