import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  Users, Shield, ShieldOff, Trash2, Coins, UserPlus, 
  Search, RefreshCw, Crown, Ban, CheckCircle, History, Sparkles,
  Database, HardDrive, FileText, Bell, BarChart3, Key, Copy, Plus, Power
} from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface UserData {
  id: string;
  user_code: string;
  email: string;
  is_approved: boolean;
  is_blocked: boolean;
  created_at: string;
  role: string;
  balance: number;
}

interface AccessCode {
  id: string;
  code: string;
  is_active: boolean;
  max_uses: number;
  current_uses: number;
  expires_at: string | null;
  created_at: string;
}

export default function AdminUsersPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedUser, setSelectedUser] = useState<UserData | null>(null);
  const [creditAmount, setCreditAmount] = useState("");
  const [creditDescription, setCreditDescription] = useState("");
  const [showCreditDialog, setShowCreditDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showHistoryDialog, setShowHistoryDialog] = useState(false);
  const [showCreateCodeDialog, setShowCreateCodeDialog] = useState(false);
  const [newUserPassword, setNewUserPassword] = useState("");
  const [newUserRole, setNewUserRole] = useState<"admin" | "user" | "funcional">("user");
  const [newCodeMaxUses, setNewCodeMaxUses] = useState("1");
  const [newCodeExpireDays, setNewCodeExpireDays] = useState("");
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: users = [], isLoading, refetch } = useQuery({
    queryKey: ["admin-users"],
    queryFn: async () => {
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("*")
        .order("user_code");

      if (profilesError) throw profilesError;

      const { data: roles } = await supabase
        .from("user_roles")
        .select("user_id, role");

      const { data: credits } = await supabase
        .from("user_credits")
        .select("user_id, balance");

      return profiles.map((profile) => ({
        ...profile,
        role: roles?.find((r) => r.user_id === profile.id)?.role || "user",
        balance: credits?.find((c) => c.user_id === profile.id)?.balance || 0,
      })) as UserData[];
    },
  });

  // Access codes query
  const { data: accessCodes = [], isLoading: isLoadingCodes, refetch: refetchCodes } = useQuery({
    queryKey: ["access-codes"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("referral_codes")
        .select("*")
        .order("created_at", { ascending: false });
      
      if (error) throw error;
      return data as AccessCode[];
    },
  });

  // Credit history query
  const { data: creditHistory = [] } = useQuery({
    queryKey: ["credit-history", selectedUser?.id],
    queryFn: async () => {
      if (!selectedUser) return [];
      const { data, error } = await supabase
        .from("credit_transactions")
        .select("*")
        .eq("user_id", selectedUser.id)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
    enabled: !!selectedUser && showHistoryDialog,
  });

  const filteredUsers = users.filter(
    (user) =>
      user.user_code.includes(searchTerm) ||
      user.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const toggleBlockMutation = useMutation({
    mutationFn: async ({ userId, blocked }: { userId: string; blocked: boolean }) => {
      const { error } = await supabase.rpc("admin_toggle_user_block", {
        p_user_id: userId,
        p_blocked: blocked,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      toast({ title: "Usuário atualizado!" });
    },
    onError: (error) => {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    },
  });

  const changeRoleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: "admin" | "user" | "funcional" }) => {
      const { error } = await supabase.rpc("admin_change_user_role", {
        p_user_id: userId,
        p_role: role,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      toast({ title: "Nível alterado!" });
    },
    onError: (error) => {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    },
  });

  const addCreditsMutation = useMutation({
    mutationFn: async ({ userId, amount, description }: { userId: string; amount: number; description: string }) => {
      const { error } = await supabase.rpc("admin_add_credits", {
        p_user_id: userId,
        p_amount: amount,
        p_description: description,
      });
      if (error) throw error;
      
      const { data: creditData } = await supabase
        .from("user_credits")
        .select("balance")
        .eq("user_id", userId)
        .single();
      
      return creditData;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      refetch();
      setShowCreditDialog(false);
      setCreditAmount("");
      setCreditDescription("");
      toast({ 
        title: "Créditos adicionados!", 
        description: `Novo saldo: R$ ${data?.balance?.toFixed(2) || "0.00"}`
      });
    },
    onError: (error) => {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    },
  });

  const deleteUserMutation = useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await supabase.rpc("admin_delete_user", {
        p_user_id: userId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      setShowDeleteDialog(false);
      toast({ title: "Usuário removido!" });
    },
    onError: (error) => {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    },
  });

  const approveMutation = useMutation({
    mutationFn: async (userId: string) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");
      
      const { error } = await supabase.rpc("approve_user", {
        p_user_id: userId,
        p_admin_id: user.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      toast({ title: "Usuário aprovado!" });
    },
    onError: (error) => {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    },
  });

  const createUserMutation = useMutation({
    mutationFn: async () => {
      const email = `user_${Date.now()}@badaro.system`;
      
      const { data, error } = await supabase.auth.signUp({
        email,
        password: newUserPassword,
        options: {
          emailRedirectTo: `${window.location.origin}/`,
        },
      });

      if (error) throw error;
      if (!data.user) throw new Error("Failed to create user");

      await new Promise((resolve) => setTimeout(resolve, 1000));

      if (newUserRole !== "user") {
        await supabase.rpc("admin_change_user_role", {
          p_user_id: data.user.id,
          p_role: newUserRole,
        });
      }

      const { data: { user: currentUser } } = await supabase.auth.getUser();
      if (currentUser) {
        await supabase.rpc("approve_user", {
          p_user_id: data.user.id,
          p_admin_id: currentUser.id,
        });
      }

      return data.user;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      setShowCreateDialog(false);
      setNewUserPassword("");
      setNewUserRole("user");
      toast({ title: "Usuário criado com sucesso!" });
    },
    onError: (error) => {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    },
  });

  // Create access code mutation
  const createCodeMutation = useMutation({
    mutationFn: async () => {
      const code = `BAD-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      const maxUses = parseInt(newCodeMaxUses) || 1;
      const expiresAt = newCodeExpireDays 
        ? new Date(Date.now() + parseInt(newCodeExpireDays) * 24 * 60 * 60 * 1000).toISOString()
        : null;

      const { error } = await supabase
        .from("referral_codes")
        .insert({
          code,
          max_uses: maxUses,
          expires_at: expiresAt,
          is_active: true,
          current_uses: 0,
        });

      if (error) throw error;
      return code;
    },
    onSuccess: (code) => {
      queryClient.invalidateQueries({ queryKey: ["access-codes"] });
      setShowCreateCodeDialog(false);
      setNewCodeMaxUses("1");
      setNewCodeExpireDays("");
      toast({ 
        title: "Código criado!", 
        description: `Código: ${code}` 
      });
    },
    onError: (error) => {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    },
  });

  // Toggle code status mutation
  const toggleCodeMutation = useMutation({
    mutationFn: async ({ codeId, isActive }: { codeId: string; isActive: boolean }) => {
      const { error } = await supabase
        .from("referral_codes")
        .update({ is_active: isActive, updated_at: new Date().toISOString() })
        .eq("id", codeId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["access-codes"] });
      toast({ title: "Código atualizado!" });
    },
    onError: (error) => {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    },
  });

  // Delete code mutation
  const deleteCodeMutation = useMutation({
    mutationFn: async (codeId: string) => {
      const { error } = await supabase
        .from("referral_codes")
        .delete()
        .eq("id", codeId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["access-codes"] });
      toast({ title: "Código removido!" });
    },
    onError: (error) => {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    },
  });

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copiado!", description: "Código copiado para a área de transferência" });
  };

  // Functional users storage stats query
  const { data: functionalUsersStats = [], isLoading: isLoadingStats } = useQuery({
    queryKey: ["functional-users-stats"],
    queryFn: async () => {
      const functionalUsers = users.filter(u => u.role === "funcional" || u.role === "admin");
      
      const statsPromises = functionalUsers.map(async (user) => {
        const { data } = await supabase.rpc("get_user_storage_stats", { p_user_id: user.id });
        return {
          ...user,
          storageStats: data as Record<string, { count: number; estimated_size_kb: number }> | null
        };
      });
      
      return Promise.all(statsPromises);
    },
    enabled: users.length > 0,
  });

  const totalStorageKb = functionalUsersStats.reduce((acc, user) => {
    if (!user.storageStats) return acc;
    return acc + Object.values(user.storageStats).reduce((sum, stat) => sum + (stat?.estimated_size_kb || 0), 0);
  }, 0);

  const activeCodesCount = accessCodes.filter(c => c.is_active && c.current_uses < c.max_uses).length;
  const usedCodesCount = accessCodes.reduce((acc, c) => acc + c.current_uses, 0);

  return (
    <DashboardLayout title="Gerenciamento de Usuários">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-display font-bold text-gradient-social">
              Gerenciamento de Usuários
            </h1>
            <p className="text-muted-foreground">
              Cadastrar, editar, bloquear e gerenciar todos os usuários
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => refetch()}>
              <RefreshCw className="w-4 h-4 mr-2" />
              Atualizar
            </Button>
            <Button onClick={() => setShowCreateDialog(true)}>
              <UserPlus className="w-4 h-4 mr-2" />
              Novo Usuário
            </Button>
          </div>
        </div>

        <Tabs defaultValue="users" className="space-y-4">
          <TabsList>
            <TabsTrigger value="users" className="gap-2">
              <Users className="w-4 h-4" />
              Todos Usuários
            </TabsTrigger>
            <TabsTrigger value="codes" className="gap-2">
              <Key className="w-4 h-4" />
              Códigos de Acesso
            </TabsTrigger>
            <TabsTrigger value="protected" className="gap-2">
              <Shield className="w-4 h-4" />
              Usuários Protegidos
            </TabsTrigger>
          </TabsList>

          <TabsContent value="users">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Users className="w-5 h-5" />
                      Usuários ({filteredUsers.length})
                    </CardTitle>
                    <CardDescription>Lista completa de usuários do sistema</CardDescription>
                  </div>
                  <div className="relative w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="Buscar por ID ou email..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <RefreshCw className="w-6 h-6 animate-spin text-primary" />
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>ID</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Nível</TableHead>
                        <TableHead>Saldo</TableHead>
                        <TableHead className="text-right">Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredUsers.map((user) => (
                        <TableRow key={user.id}>
                          <TableCell className="font-mono font-bold">
                            {user.user_code}
                            {user.user_code === "0000000" && (
                              <Crown className="w-4 h-4 inline ml-2 text-yellow-500" />
                            )}
                            {user.role === "funcional" && (
                              <Sparkles className="w-4 h-4 inline ml-2 text-purple-500" />
                            )}
                          </TableCell>
                          <TableCell className="text-muted-foreground text-sm">
                            {user.email}
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              {user.is_blocked ? (
                                <Badge variant="destructive">Bloqueado</Badge>
                              ) : user.is_approved ? (
                                <Badge className="bg-green-500">Aprovado</Badge>
                              ) : (
                                <Badge variant="secondary">Pendente</Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Select
                              value={user.role}
                              onValueChange={(value: "admin" | "user" | "funcional") =>
                                changeRoleMutation.mutate({ userId: user.id, role: value })
                              }
                              disabled={user.user_code === "0000000"}
                            >
                              <SelectTrigger className="w-28">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="admin">Admin</SelectItem>
                                <SelectItem value="funcional">Funcional</SelectItem>
                                <SelectItem value="user">User</SelectItem>
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell>
                            <span className="font-mono text-green-500">
                              R$ {Number(user.balance).toFixed(2)}
                            </span>
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-1 justify-end">
                              {!user.is_approved && !user.is_blocked && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => approveMutation.mutate(user.id)}
                                  className="text-green-500"
                                >
                                  <CheckCircle className="w-4 h-4" />
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setSelectedUser(user);
                                  setShowHistoryDialog(true);
                                }}
                              >
                                <History className="w-4 h-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setSelectedUser(user);
                                  setShowCreditDialog(true);
                                }}
                              >
                                <Coins className="w-4 h-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  toggleBlockMutation.mutate({
                                    userId: user.id,
                                    blocked: !user.is_blocked,
                                  })
                                }
                                disabled={user.user_code === "0000000"}
                              >
                                {user.is_blocked ? (
                                  <ShieldOff className="w-4 h-4 text-green-500" />
                                ) : (
                                  <Ban className="w-4 h-4 text-destructive" />
                                )}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setSelectedUser(user);
                                  setShowDeleteDialog(true);
                                }}
                                disabled={user.user_code === "0000000"}
                              >
                                <Trash2 className="w-4 h-4 text-destructive" />
                              </Button>
                            </div>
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
            <div className="space-y-4">
              {/* Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-primary/20">
                        <Key className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold">{accessCodes.length}</p>
                        <p className="text-xs text-muted-foreground">Total de Códigos</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-green-500/20">
                        <CheckCircle className="w-5 h-5 text-green-500" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold">{activeCodesCount}</p>
                        <p className="text-xs text-muted-foreground">Códigos Ativos</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-blue-500/20">
                        <Users className="w-5 h-5 text-blue-500" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold">{usedCodesCount}</p>
                        <p className="text-xs text-muted-foreground">Usos Totais</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <Key className="w-5 h-5" />
                        Códigos de Acesso
                      </CardTitle>
                      <CardDescription>
                        Gere códigos para novos usuários se registrarem no sistema
                      </CardDescription>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" onClick={() => refetchCodes()}>
                        <RefreshCw className="w-4 h-4 mr-2" />
                        Atualizar
                      </Button>
                      <Button onClick={() => setShowCreateCodeDialog(true)}>
                        <Plus className="w-4 h-4 mr-2" />
                        Novo Código
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {isLoadingCodes ? (
                    <div className="flex items-center justify-center py-8">
                      <RefreshCw className="w-6 h-6 animate-spin text-primary" />
                    </div>
                  ) : accessCodes.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <Key className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p>Nenhum código criado ainda</p>
                      <p className="text-sm">Clique em "Novo Código" para criar um código de acesso</p>
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Código</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Usos</TableHead>
                          <TableHead>Expiração</TableHead>
                          <TableHead>Criado em</TableHead>
                          <TableHead className="text-right">Ações</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {accessCodes.map((code) => {
                          const isExpired = code.expires_at && new Date(code.expires_at) < new Date();
                          const isExhausted = code.current_uses >= code.max_uses;
                          const isAvailable = code.is_active && !isExpired && !isExhausted;

                          return (
                            <TableRow key={code.id}>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  <span className="font-mono font-bold text-primary">
                                    {code.code}
                                  </span>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-6 w-6 p-0"
                                    onClick={() => copyToClipboard(code.code)}
                                  >
                                    <Copy className="w-3 h-3" />
                                  </Button>
                                </div>
                              </TableCell>
                              <TableCell>
                                {isAvailable ? (
                                  <Badge className="bg-green-500">Disponível</Badge>
                                ) : isExpired ? (
                                  <Badge variant="secondary">Expirado</Badge>
                                ) : isExhausted ? (
                                  <Badge variant="secondary">Esgotado</Badge>
                                ) : (
                                  <Badge variant="destructive">Desativado</Badge>
                                )}
                              </TableCell>
                              <TableCell>
                                <span className="font-mono">
                                  {code.current_uses} / {code.max_uses}
                                </span>
                              </TableCell>
                              <TableCell className="text-sm text-muted-foreground">
                                {code.expires_at
                                  ? new Date(code.expires_at).toLocaleDateString("pt-BR")
                                  : "Sem expiração"}
                              </TableCell>
                              <TableCell className="text-sm text-muted-foreground">
                                {new Date(code.created_at).toLocaleDateString("pt-BR")}
                              </TableCell>
                              <TableCell>
                                <div className="flex gap-1 justify-end">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      toggleCodeMutation.mutate({
                                        codeId: code.id,
                                        isActive: !code.is_active,
                                      })
                                    }
                                  >
                                    <Power className={`w-4 h-4 ${code.is_active ? "text-green-500" : "text-muted-foreground"}`} />
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => deleteCodeMutation.mutate(code.id)}
                                  >
                                    <Trash2 className="w-4 h-4 text-destructive" />
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="protected">
            <div className="space-y-4">
              {/* Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-purple-500/20">
                        <Shield className="w-5 h-5 text-purple-500" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold">{functionalUsersStats.length}</p>
                        <p className="text-xs text-muted-foreground">Usuários Protegidos</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-blue-500/20">
                        <HardDrive className="w-5 h-5 text-blue-500" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold">
                          {totalStorageKb > 1024 ? `${(totalStorageKb / 1024).toFixed(1)} MB` : `${totalStorageKb} KB`}
                        </p>
                        <p className="text-xs text-muted-foreground">Armazenamento Total</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-green-500/20">
                        <Database className="w-5 h-5 text-green-500" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold">
                          {functionalUsersStats.reduce((acc, u) => acc + (u.storageStats?.contacts?.count || 0), 0).toLocaleString()}
                        </p>
                        <p className="text-xs text-muted-foreground">Contatos Protegidos</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-orange-500/20">
                        <BarChart3 className="w-5 h-5 text-orange-500" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold">
                          {functionalUsersStats.reduce((acc, u) => acc + (u.storageStats?.campaigns?.count || 0), 0)}
                        </p>
                        <p className="text-xs text-muted-foreground">Campanhas Protegidas</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Users List with Storage Stats */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-purple-500" />
                    Usuários com Dados Protegidos
                  </CardTitle>
                  <CardDescription>
                    Dados de usuários Admin e Funcional não são deletados automaticamente
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {isLoadingStats ? (
                    <div className="flex items-center justify-center py-8">
                      <RefreshCw className="w-6 h-6 animate-spin text-primary" />
                    </div>
                  ) : functionalUsersStats.length === 0 ? (
                    <p className="text-center text-muted-foreground py-8">
                      Nenhum usuário protegido encontrado
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {functionalUsersStats.map((user) => (
                        <div key={user.id} className="p-4 rounded-lg border border-border bg-muted/30">
                          <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-3">
                              <div className="p-2 rounded-lg bg-gradient-to-br from-purple-500/20 to-blue-500/20">
                                {user.role === "admin" ? (
                                  <Crown className="w-5 h-5 text-yellow-500" />
                                ) : (
                                  <Sparkles className="w-5 h-5 text-purple-500" />
                                )}
                              </div>
                              <div>
                                <p className="font-mono font-bold">{user.user_code}</p>
                                <p className="text-xs text-muted-foreground">{user.email}</p>
                              </div>
                            </div>
                            <Badge variant={user.role === "admin" ? "default" : "secondary"}>
                              {user.role === "admin" ? "Admin" : "Funcional"}
                            </Badge>
                          </div>

                          {user.storageStats && (
                            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                              <div className="p-3 rounded-lg bg-background/50">
                                <div className="flex items-center gap-2 mb-1">
                                  <Users className="w-3.5 h-3.5 text-green-500" />
                                  <span className="text-xs text-muted-foreground">Contatos</span>
                                </div>
                                <p className="font-bold">{(user.storageStats.contacts?.count || 0).toLocaleString()}</p>
                                <p className="text-xs text-muted-foreground">{user.storageStats.contacts?.estimated_size_kb || 0} KB</p>
                              </div>
                              <div className="p-3 rounded-lg bg-background/50">
                                <div className="flex items-center gap-2 mb-1">
                                  <BarChart3 className="w-3.5 h-3.5 text-blue-500" />
                                  <span className="text-xs text-muted-foreground">Campanhas</span>
                                </div>
                                <p className="font-bold">{user.storageStats.campaigns?.count || 0}</p>
                                <p className="text-xs text-muted-foreground">{user.storageStats.campaigns?.estimated_size_kb || 0} KB</p>
                              </div>
                              <div className="p-3 rounded-lg bg-background/50">
                                <div className="flex items-center gap-2 mb-1">
                                  <FileText className="w-3.5 h-3.5 text-orange-500" />
                                  <span className="text-xs text-muted-foreground">Logs</span>
                                </div>
                                <p className="font-bold">{user.storageStats.campaign_logs?.count || 0}</p>
                                <p className="text-xs text-muted-foreground">{user.storageStats.campaign_logs?.estimated_size_kb || 0} KB</p>
                              </div>
                              <div className="p-3 rounded-lg bg-background/50">
                                <div className="flex items-center gap-2 mb-1">
                                  <Database className="w-3.5 h-3.5 text-purple-500" />
                                  <span className="text-xs text-muted-foreground">Raspagens</span>
                                </div>
                                <p className="font-bold">{user.storageStats.scrape_history?.count || 0}</p>
                                <p className="text-xs text-muted-foreground">{user.storageStats.scrape_history?.estimated_size_kb || 0} KB</p>
                              </div>
                              <div className="p-3 rounded-lg bg-background/50">
                                <div className="flex items-center gap-2 mb-1">
                                  <Bell className="w-3.5 h-3.5 text-yellow-500" />
                                  <span className="text-xs text-muted-foreground">Notificações</span>
                                </div>
                                <p className="font-bold">{user.storageStats.notifications?.count || 0}</p>
                                <p className="text-xs text-muted-foreground">{user.storageStats.notifications?.estimated_size_kb || 0} KB</p>
                              </div>
                              <div className="p-3 rounded-lg bg-background/50">
                                <div className="flex items-center gap-2 mb-1">
                                  <HardDrive className="w-3.5 h-3.5 text-cyan-500" />
                                  <span className="text-xs text-muted-foreground">Listas</span>
                                </div>
                                <p className="font-bold">{user.storageStats.contact_lists?.count || 0}</p>
                                <p className="text-xs text-muted-foreground">{user.storageStats.contact_lists?.estimated_size_kb || 0} KB</p>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>

        {/* Credit Dialog */}
        <Dialog open={showCreditDialog} onOpenChange={setShowCreditDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Adicionar Créditos</DialogTitle>
              <DialogDescription>
                Adicionar créditos para o usuário {selectedUser?.user_code}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Valor (R$)</Label>
                <Input
                  type="number"
                  step="0.01"
                  placeholder="100.00"
                  value={creditAmount}
                  onChange={(e) => setCreditAmount(e.target.value)}
                />
              </div>
              <div>
                <Label>Descrição</Label>
                <Input
                  placeholder="Recarga manual - Admin"
                  value={creditDescription}
                  onChange={(e) => setCreditDescription(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowCreditDialog(false)}>
                Cancelar
              </Button>
              <Button
                onClick={() => {
                  if (selectedUser && creditAmount) {
                    addCreditsMutation.mutate({
                      userId: selectedUser.id,
                      amount: parseFloat(creditAmount),
                      description: creditDescription || "Recarga manual - Admin",
                    });
                  }
                }}
                disabled={!creditAmount || addCreditsMutation.isPending}
              >
                Adicionar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Dialog */}
        <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Confirmar Remoção</DialogTitle>
              <DialogDescription>
                Tem certeza que deseja remover o usuário {selectedUser?.user_code}?
                Esta ação irá bloquear e desaprovar o usuário.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>
                Cancelar
              </Button>
              <Button
                variant="destructive"
                onClick={() => selectedUser && deleteUserMutation.mutate(selectedUser.id)}
                disabled={deleteUserMutation.isPending}
              >
                Remover
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Create User Dialog */}
        <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Criar Novo Usuário</DialogTitle>
              <DialogDescription>
                O usuário será criado com um ID automático e já aprovado
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Senha</Label>
                <Input
                  type="password"
                  placeholder="Mínimo 6 caracteres"
                  value={newUserPassword}
                  onChange={(e) => setNewUserPassword(e.target.value)}
                />
              </div>
              <div>
                <Label>Nível</Label>
                <Select value={newUserRole} onValueChange={(v: "admin" | "user" | "funcional") => setNewUserRole(v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="user">Usuário</SelectItem>
                    <SelectItem value="funcional">Funcional</SelectItem>
                    <SelectItem value="admin">Administrador</SelectItem>
                  </SelectContent>
                </Select>
                {newUserRole === "funcional" && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Dados deste usuário não serão deletados automaticamente
                  </p>
                )}
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
                Cancelar
              </Button>
              <Button
                onClick={() => createUserMutation.mutate()}
                disabled={newUserPassword.length < 6 || createUserMutation.isPending}
              >
                Criar Usuário
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Create Access Code Dialog */}
        <Dialog open={showCreateCodeDialog} onOpenChange={setShowCreateCodeDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Criar Código de Acesso</DialogTitle>
              <DialogDescription>
                Gere um código para novos usuários se registrarem
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Número de usos</Label>
                <Input
                  type="number"
                  min="1"
                  placeholder="1"
                  value={newCodeMaxUses}
                  onChange={(e) => setNewCodeMaxUses(e.target.value)}
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Quantas vezes este código pode ser usado
                </p>
              </div>
              <div>
                <Label>Expiração (dias)</Label>
                <Input
                  type="number"
                  min="1"
                  placeholder="Sem expiração"
                  value={newCodeExpireDays}
                  onChange={(e) => setNewCodeExpireDays(e.target.value)}
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Deixe vazio para código sem expiração
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowCreateCodeDialog(false)}>
                Cancelar
              </Button>
              <Button
                onClick={() => createCodeMutation.mutate()}
                disabled={createCodeMutation.isPending}
              >
                Criar Código
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Credit History Dialog */}
        <Dialog open={showHistoryDialog} onOpenChange={setShowHistoryDialog}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Histórico de Transações</DialogTitle>
              <DialogDescription>
                Transações do usuário {selectedUser?.user_code} - Saldo: R$ {Number(selectedUser?.balance || 0).toFixed(2)}
              </DialogDescription>
            </DialogHeader>
            <div className="max-h-96 overflow-y-auto">
              {creditHistory.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">
                  Nenhuma transação encontrada
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Data</TableHead>
                      <TableHead>Tipo</TableHead>
                      <TableHead>Valor</TableHead>
                      <TableHead>Saldo Após</TableHead>
                      <TableHead>Descrição</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {creditHistory.map((tx) => (
                      <TableRow key={tx.id}>
                        <TableCell className="text-sm">
                          {new Date(tx.created_at).toLocaleString("pt-BR")}
                        </TableCell>
                        <TableCell>
                          <Badge variant={tx.type === "credit" ? "default" : "secondary"}>
                            {tx.type === "credit" ? "Crédito" : "Débito"}
                          </Badge>
                        </TableCell>
                        <TableCell className={tx.amount >= 0 ? "text-green-500" : "text-red-500"}>
                          {tx.amount >= 0 ? "+" : ""}R$ {Number(tx.amount).toFixed(2)}
                        </TableCell>
                        <TableCell className="font-mono">
                          R$ {Number(tx.balance_after).toFixed(2)}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {tx.description || "-"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowHistoryDialog(false)}>
                Fechar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
