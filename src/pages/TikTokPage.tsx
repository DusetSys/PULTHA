import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { 
  Music, Plus, Trash2, Play, Settings, Users, 
  Heart, MessageCircle, UserPlus, Video, Share2,
  CheckCircle, XCircle, Loader2, LogIn, Eye, Bookmark
} from "lucide-react";

interface TikTokAccount {
  id: string;
  username: string;
  password: string;
  status: "disconnected" | "connecting" | "connected" | "error";
  displayName?: string;
  requires2FA?: boolean;
}

interface AutomationTask {
  id: string;
  type: "like" | "comment" | "follow" | "view" | "share" | "save" | "duet";
  keywords: string[];
  hashtags: string[];
  sounds: string[];
  isActive: boolean;
  totalActions: number;
}

export default function TikTokPage() {
  const [accounts, setAccounts] = useState<TikTokAccount[]>([]);
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [twoFACode, setTwoFACode] = useState("");
  const [connecting2FAAccount, setConnecting2FAAccount] = useState<string | null>(null);
  
  // Automation settings
  const [automationEnabled, setAutomationEnabled] = useState(false);
  const [delayMin, setDelayMin] = useState(20);
  const [delayMax, setDelayMax] = useState(60);
  const [rotationInterval, setRotationInterval] = useState(10);
  const [randomizeAccounts, setRandomizeAccounts] = useState(true);
  const [dailyLimit, setDailyLimit] = useState(300);
  
  // Tasks
  const [tasks, setTasks] = useState<AutomationTask[]>([]);
  const [newTaskType, setNewTaskType] = useState<AutomationTask["type"]>("like");
  const [newTaskKeywords, setNewTaskKeywords] = useState("");
  const [newTaskHashtags, setNewTaskHashtags] = useState("");
  const [newTaskSounds, setNewTaskSounds] = useState("");
  
  // Content
  const [commentTemplates, setCommentTemplates] = useState("🔥🔥🔥\n❤️❤️\nIsso é muito bom!\nGenial!\n😂😂");

  const addAccount = () => {
    if (!newUsername || !newPassword) {
      toast.error("Preencha usuário e senha");
      return;
    }
    
    const account: TikTokAccount = {
      id: crypto.randomUUID(),
      username: newUsername.replace("@", ""),
      password: newPassword,
      status: "disconnected"
    };
    
    setAccounts([...accounts, account]);
    setNewUsername("");
    setNewPassword("");
    toast.success("Conta adicionada");
  };

  const connectAccount = async (accountId: string) => {
    setAccounts(accounts.map(acc => 
      acc.id === accountId ? { ...acc, status: "connecting" } : acc
    ));
    
    setTimeout(() => {
      const needsAuth = Math.random() > 0.5;
      setAccounts(accounts.map(acc => 
        acc.id === accountId 
          ? { 
              ...acc, 
              status: needsAuth ? "disconnected" : "connected",
              requires2FA: needsAuth,
              displayName: needsAuth ? undefined : "Usuário TikTok"
            } 
          : acc
      ));
      
      if (needsAuth) {
        setConnecting2FAAccount(accountId);
        toast.info("Autenticação de dois fatores necessária");
      } else {
        toast.success("Conta conectada!");
      }
    }, 2000);
  };

  const verify2FA = (accountId: string) => {
    if (!twoFACode || twoFACode.length < 6) {
      toast.error("Código inválido");
      return;
    }
    
    setAccounts(accounts.map(acc => 
      acc.id === accountId 
        ? { ...acc, status: "connected", requires2FA: false, displayName: "Usuário TikTok" } 
        : acc
    ));
    setConnecting2FAAccount(null);
    setTwoFACode("");
    toast.success("Autenticação concluída!");
  };

  const removeAccount = (accountId: string) => {
    setAccounts(accounts.filter(acc => acc.id !== accountId));
    toast.success("Conta removida");
  };

  const addTask = () => {
    if (!newTaskKeywords.trim() && !newTaskHashtags.trim() && !newTaskSounds.trim()) {
      toast.error("Adicione palavras-chave, hashtags ou sons");
      return;
    }
    
    const task: AutomationTask = {
      id: crypto.randomUUID(),
      type: newTaskType,
      keywords: newTaskKeywords.split(",").map(k => k.trim()).filter(Boolean),
      hashtags: newTaskHashtags.split(",").map(h => h.trim().replace("#", "")).filter(Boolean),
      sounds: newTaskSounds.split(",").map(s => s.trim()).filter(Boolean),
      isActive: true,
      totalActions: 0
    };
    
    setTasks([...tasks, task]);
    setNewTaskKeywords("");
    setNewTaskHashtags("");
    setNewTaskSounds("");
    toast.success("Tarefa adicionada");
  };

  const toggleTask = (taskId: string) => {
    setTasks(tasks.map(t => 
      t.id === taskId ? { ...t, isActive: !t.isActive } : t
    ));
  };

  const removeTask = (taskId: string) => {
    setTasks(tasks.filter(t => t.id !== taskId));
  };

  const getTaskIcon = (type: AutomationTask["type"]) => {
    switch (type) {
      case "like": return <Heart className="w-4 h-4" />;
      case "comment": return <MessageCircle className="w-4 h-4" />;
      case "follow": return <UserPlus className="w-4 h-4" />;
      case "view": return <Eye className="w-4 h-4" />;
      case "share": return <Share2 className="w-4 h-4" />;
      case "save": return <Bookmark className="w-4 h-4" />;
      case "duet": return <Video className="w-4 h-4" />;
    }
  };

  const getTaskLabel = (type: AutomationTask["type"]) => {
    switch (type) {
      case "like": return "Curtir";
      case "comment": return "Comentar";
      case "follow": return "Seguir";
      case "view": return "Assistir";
      case "share": return "Compartilhar";
      case "save": return "Salvar";
      case "duet": return "Duet";
    }
  };

  const connectedCount = accounts.filter(a => a.status === "connected").length;

  return (
    <DashboardLayout
      title="TikTok"
      description="Automação completa do TikTok com múltiplas contas"
    >
      <div className="space-y-6">
        <Tabs defaultValue="accounts" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="accounts" className="flex items-center gap-2">
              <Users className="w-4 h-4" />
              Contas ({accounts.length})
            </TabsTrigger>
            <TabsTrigger value="tasks" className="flex items-center gap-2">
              <Play className="w-4 h-4" />
              Tarefas ({tasks.length})
            </TabsTrigger>
            <TabsTrigger value="content" className="flex items-center gap-2">
              <MessageCircle className="w-4 h-4" />
              Conteúdo
            </TabsTrigger>
            <TabsTrigger value="settings" className="flex items-center gap-2">
              <Settings className="w-4 h-4" />
              Configurações
            </TabsTrigger>
          </TabsList>

          {/* Contas */}
          <TabsContent value="accounts" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Music className="w-5 h-5" />
                  Adicionar Conta
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <Label>Usuário</Label>
                    <Input
                      placeholder="@usuario"
                      value={newUsername}
                      onChange={(e) => setNewUsername(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>Senha</Label>
                    <Input
                      type="password"
                      placeholder="••••••••"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                  </div>
                  <div className="flex items-end">
                    <Button onClick={addAccount} className="w-full bg-black hover:bg-gray-800 text-white">
                      <Plus className="w-4 h-4 mr-2" />
                      Adicionar
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {connecting2FAAccount && (
              <Card className="border-yellow-500">
                <CardHeader>
                  <CardTitle className="text-yellow-600">Autenticação de Dois Fatores</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Digite o código enviado por SMS
                  </p>
                  <div className="flex gap-4">
                    <Input
                      placeholder="000000"
                      value={twoFACode}
                      onChange={(e) => setTwoFACode(e.target.value)}
                      maxLength={6}
                    />
                    <Button onClick={() => verify2FA(connecting2FAAccount)}>
                      Verificar
                    </Button>
                    <Button variant="outline" onClick={() => setConnecting2FAAccount(null)}>
                      Cancelar
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            <div className="grid gap-4">
              {accounts.map((account) => (
                <Card key={account.id}>
                  <CardContent className="flex items-center justify-between p-4">
                    <div className="flex items-center gap-4">
                      <Music className="w-8 h-8" />
                      <div>
                        <p className="font-medium">@{account.username}</p>
                        {account.displayName && (
                          <p className="text-sm text-muted-foreground">{account.displayName}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={
                        account.status === "connected" ? "default" :
                        account.status === "connecting" ? "secondary" :
                        account.status === "error" ? "destructive" : "outline"
                      }>
                        {account.status === "connected" && <CheckCircle className="w-3 h-3 mr-1" />}
                        {account.status === "connecting" && <Loader2 className="w-3 h-3 mr-1 animate-spin" />}
                        {account.status === "error" && <XCircle className="w-3 h-3 mr-1" />}
                        {account.status === "connected" ? "Conectado" :
                         account.status === "connecting" ? "Conectando..." :
                         account.status === "error" ? "Erro" : "Desconectado"}
                      </Badge>
                      {account.status !== "connected" && account.status !== "connecting" && (
                        <Button size="sm" onClick={() => connectAccount(account.id)}>
                          <LogIn className="w-4 h-4 mr-1" />
                          Conectar
                        </Button>
                      )}
                      <Button size="sm" variant="destructive" onClick={() => removeAccount(account.id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
              {accounts.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  Nenhuma conta adicionada
                </div>
              )}
            </div>
          </TabsContent>

          {/* Tarefas */}
          <TabsContent value="tasks" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Nova Tarefa de Automação</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label>Tipo de Ação</Label>
                    <Select value={newTaskType} onValueChange={(v) => setNewTaskType(v as any)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="like">❤️ Curtir vídeos</SelectItem>
                        <SelectItem value="comment">💬 Comentar</SelectItem>
                        <SelectItem value="follow">➕ Seguir perfis</SelectItem>
                        <SelectItem value="view">👁️ Assistir vídeos</SelectItem>
                        <SelectItem value="share">🔄 Compartilhar</SelectItem>
                        <SelectItem value="save">🔖 Salvar vídeos</SelectItem>
                        <SelectItem value="duet">🎬 Fazer duet</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Palavras-chave</Label>
                    <Input
                      placeholder="dança, humor, trend"
                      value={newTaskKeywords}
                      onChange={(e) => setNewTaskKeywords(e.target.value)}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <Label>Hashtags</Label>
                    <Input
                      placeholder="fyp, viral, trend"
                      value={newTaskHashtags}
                      onChange={(e) => setNewTaskHashtags(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>Sons/Músicas</Label>
                    <Input
                      placeholder="nome da música"
                      value={newTaskSounds}
                      onChange={(e) => setNewTaskSounds(e.target.value)}
                    />
                  </div>
                  <div className="flex items-end">
                    <Button onClick={addTask} className="w-full">
                      <Plus className="w-4 h-4 mr-2" />
                      Adicionar Tarefa
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="grid gap-4">
              {tasks.map((task) => (
                <Card key={task.id}>
                  <CardContent className="flex items-center justify-between p-4">
                    <div className="flex items-center gap-4">
                      <div className="p-2 bg-primary/10 rounded-lg">
                        {getTaskIcon(task.type)}
                      </div>
                      <div>
                        <p className="font-medium">{getTaskLabel(task.type)}</p>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {task.keywords.map((kw, i) => (
                            <Badge key={i} variant="secondary" className="text-xs">
                              {kw}
                            </Badge>
                          ))}
                          {task.hashtags.map((h, i) => (
                            <Badge key={`h-${i}`} variant="outline" className="text-xs">
                              #{h}
                            </Badge>
                          ))}
                          {task.sounds.map((s, i) => (
                            <Badge key={`s-${i}`} className="text-xs bg-purple-500/20 text-purple-700">
                              🎵 {s}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="text-sm font-medium">{task.totalActions}</p>
                        <p className="text-xs text-muted-foreground">ações</p>
                      </div>
                      <Switch
                        checked={task.isActive}
                        onCheckedChange={() => toggleTask(task.id)}
                      />
                      <Button size="sm" variant="destructive" onClick={() => removeTask(task.id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
              {tasks.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  Nenhuma tarefa configurada
                </div>
              )}
            </div>
          </TabsContent>

          {/* Conteúdo */}
          <TabsContent value="content" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Templates de Comentários</CardTitle>
              </CardHeader>
              <CardContent>
                <Label>Um comentário por linha (será escolhido aleatoriamente)</Label>
                <Textarea
                  rows={6}
                  value={commentTemplates}
                  onChange={(e) => setCommentTemplates(e.target.value)}
                  placeholder="🔥🔥🔥&#10;Muito bom!&#10;😂😂"
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Upload de Vídeo</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="border-2 border-dashed rounded-lg p-8 text-center">
                  <Video className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground mb-2">Arraste um vídeo ou clique para selecionar</p>
                  <Button variant="outline">
                    <Video className="w-4 h-4 mr-2" />
                    Selecionar Vídeo
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Configurações */}
          <TabsContent value="settings" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Automação</span>
                  <Switch
                    checked={automationEnabled}
                    onCheckedChange={setAutomationEnabled}
                  />
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label>Delay entre ações: {delayMin}s - {delayMax}s</Label>
                  <div className="flex gap-4">
                    <Input
                      type="number"
                      value={delayMin}
                      onChange={(e) => setDelayMin(Number(e.target.value))}
                      className="w-24"
                    />
                    <span className="self-center">até</span>
                    <Input
                      type="number"
                      value={delayMax}
                      onChange={(e) => setDelayMax(Number(e.target.value))}
                      className="w-24"
                    />
                    <span className="self-center">segundos</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Limite diário de ações: {dailyLimit}</Label>
                  <Slider
                    value={[dailyLimit]}
                    onValueChange={([v]) => setDailyLimit(v)}
                    min={50}
                    max={1000}
                    step={50}
                  />
                  <p className="text-xs text-muted-foreground">
                    TikTok permite mais ações que Instagram
                  </p>
                </div>

                <div className="space-y-2">
                  <Label>Rotação de contas a cada {rotationInterval} minutos</Label>
                  <Slider
                    value={[rotationInterval]}
                    onValueChange={([v]) => setRotationInterval(v)}
                    min={5}
                    max={30}
                    step={5}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <Label>Randomizar ordem das contas</Label>
                    <p className="text-sm text-muted-foreground">
                      Alterna entre contas de forma aleatória
                    </p>
                  </div>
                  <Switch
                    checked={randomizeAccounts}
                    onCheckedChange={setRandomizeAccounts}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Status</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-2xl font-bold">{accounts.length}</p>
                    <p className="text-sm text-muted-foreground">Contas</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-green-500">{connectedCount}</p>
                    <p className="text-sm text-muted-foreground">Conectadas</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{tasks.filter(t => t.isActive).length}</p>
                    <p className="text-sm text-muted-foreground">Tarefas Ativas</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {automationEnabled && connectedCount > 0 && tasks.filter(t => t.isActive).length > 0 && (
              <Card className="border-cyan-500 bg-cyan-500/10">
                <CardContent className="flex items-center justify-center gap-2 p-4">
                  <Loader2 className="w-5 h-5 animate-spin text-cyan-500" />
                  <span className="text-cyan-500 font-medium">Automação em execução...</span>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
