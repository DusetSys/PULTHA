import { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { 
  Wand2, 
  Trash2, 
  Copy, 
  Phone, 
  Mail, 
  Users, 
  Shuffle, 
  SortAsc, 
  Hash,
  FileText,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Loader2,
  Play,
  RefreshCw,
  ArrowUpDown
} from "lucide-react";

interface CleaningResult {
  noPhone: number;
  noEmail: number;
  invalidPhone: number;
  duplicates: number;
  total: number;
}

interface Contact {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  platform: string;
  created_at: string | null;
}

export default function FormattingPage() {
  const { user } = useAuth();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState("");
  const [result, setResult] = useState<CleaningResult | null>(null);
  
  const [selectedActions, setSelectedActions] = useState({
    removeNoPhone: false,
    removeNoEmail: false,
    removeInvalidPhone: false,
    removeDuplicates: false,
    formatPhones: false
  });

  useEffect(() => {
    if (user) {
      fetchContacts();
    }
  }, [user]);

  const fetchContacts = async () => {
    if (!user) return;
    
    setIsLoading(true);
    try {
      let allContacts: Contact[] = [];
      let from = 0;
      const pageSize = 1000;
      let hasMore = true;

      while (hasMore) {
        const { data, error } = await supabase
          .from('contacts')
          .select('id, name, phone, email, platform, created_at')
          .eq('user_id', user.id)
          .range(from, from + pageSize - 1);

        if (error) throw error;

        if (data && data.length > 0) {
          allContacts = [...allContacts, ...data];
          from += pageSize;
          hasMore = data.length === pageSize;
        } else {
          hasMore = false;
        }
      }

      setContacts(allContacts);
    } catch (error) {
      console.error('Error fetching contacts:', error);
      toast.error('Erro ao carregar contatos');
    } finally {
      setIsLoading(false);
    }
  };

  const analyzeContacts = async () => {
    setIsAnalyzing(true);
    setProgress(0);
    setProgressMessage("Analisando contatos...");

    try {
      await new Promise(resolve => setTimeout(resolve, 500));
      setProgress(25);

      const noPhone = contacts.filter(c => !c.phone || c.phone.trim() === '').length;
      setProgress(40);

      const noEmail = contacts.filter(c => !c.email || c.email.trim() === '').length;
      setProgress(55);

      const invalidPhone = contacts.filter(c => {
        if (!c.phone) return false;
        const cleaned = c.phone.replace(/\D/g, '');
        return cleaned.length < 8 || cleaned.length > 15;
      }).length;
      setProgress(70);

      const phoneMap = new Map<string, string[]>();
      contacts.forEach(c => {
        if (c.phone) {
          const cleanPhone = c.phone.replace(/\D/g, '');
          if (cleanPhone) {
            const existing = phoneMap.get(cleanPhone) || [];
            existing.push(c.id);
            phoneMap.set(cleanPhone, existing);
          }
        }
      });
      const duplicates = Array.from(phoneMap.values())
        .filter(ids => ids.length > 1)
        .reduce((acc, ids) => acc + ids.length - 1, 0);
      setProgress(100);

      setResult({
        noPhone,
        noEmail,
        invalidPhone,
        duplicates,
        total: contacts.length
      });

      toast.success("Análise concluída!");
    } catch (error) {
      console.error('Error analyzing contacts:', error);
      toast.error("Erro ao analisar contatos");
    } finally {
      setIsAnalyzing(false);
      setProgressMessage("");
    }
  };

  const executeCleanup = async () => {
    if (!user) return;
    
    const actionsSelected = Object.values(selectedActions).some(v => v);
    if (!actionsSelected) {
      toast.error("Selecione pelo menos uma ação para executar");
      return;
    }

    setIsExecuting(true);
    setProgress(0);
    let totalDeleted = 0;
    let totalUpdated = 0;

    try {
      if (selectedActions.removeNoPhone) {
        setProgressMessage("Removendo contatos sem telefone...");
        const idsToDelete = contacts.filter(c => !c.phone || c.phone.trim() === '').map(c => c.id);
        
        for (let i = 0; i < idsToDelete.length; i += 100) {
          const batch = idsToDelete.slice(i, i + 100);
          const { error } = await supabase
            .from('contacts')
            .delete()
            .in('id', batch);
          
          if (error) throw error;
          totalDeleted += batch.length;
          setProgress((i / idsToDelete.length) * 20);
        }
      }

      if (selectedActions.removeNoEmail) {
        setProgressMessage("Removendo contatos sem email...");
        setProgress(20);
        const idsToDelete = contacts.filter(c => !c.email || c.email.trim() === '').map(c => c.id);
        
        for (let i = 0; i < idsToDelete.length; i += 100) {
          const batch = idsToDelete.slice(i, i + 100);
          const { error } = await supabase
            .from('contacts')
            .delete()
            .in('id', batch);
          
          if (error) throw error;
          totalDeleted += batch.length;
          setProgress(20 + (i / idsToDelete.length) * 20);
        }
      }

      if (selectedActions.removeInvalidPhone) {
        setProgressMessage("Removendo telefones inválidos...");
        setProgress(40);
        const idsToDelete = contacts.filter(c => {
          if (!c.phone) return false;
          const cleaned = c.phone.replace(/\D/g, '');
          return cleaned.length < 8 || cleaned.length > 15;
        }).map(c => c.id);
        
        for (let i = 0; i < idsToDelete.length; i += 100) {
          const batch = idsToDelete.slice(i, i + 100);
          const { error } = await supabase
            .from('contacts')
            .delete()
            .in('id', batch);
          
          if (error) throw error;
          totalDeleted += batch.length;
          setProgress(40 + (i / idsToDelete.length) * 20);
        }
      }

      if (selectedActions.removeDuplicates) {
        setProgressMessage("Removendo duplicatas...");
        setProgress(60);
        const phoneMap = new Map<string, Contact[]>();
        contacts.forEach(c => {
          if (c.phone) {
            const cleanPhone = c.phone.replace(/\D/g, '');
            if (cleanPhone) {
              const existing = phoneMap.get(cleanPhone) || [];
              existing.push(c);
              phoneMap.set(cleanPhone, existing);
            }
          }
        });
        
        const idsToDelete: string[] = [];
        phoneMap.forEach(contactsWithSamePhone => {
          if (contactsWithSamePhone.length > 1) {
            contactsWithSamePhone.sort((a, b) => 
              new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime()
            );
            contactsWithSamePhone.slice(1).forEach(c => idsToDelete.push(c.id));
          }
        });
        
        for (let i = 0; i < idsToDelete.length; i += 100) {
          const batch = idsToDelete.slice(i, i + 100);
          const { error } = await supabase
            .from('contacts')
            .delete()
            .in('id', batch);
          
          if (error) throw error;
          totalDeleted += batch.length;
          setProgress(60 + (i / idsToDelete.length) * 20);
        }
      }

      if (selectedActions.formatPhones) {
        setProgressMessage("Formatando telefones...");
        setProgress(80);
        const toUpdate = contacts.filter(c => c.phone && c.phone.trim() !== '');
        
        for (let i = 0; i < toUpdate.length; i += 50) {
          const batch = toUpdate.slice(i, i + 50);
          
          for (const contact of batch) {
            if (!contact.phone) continue;
            let cleaned = contact.phone.replace(/\D/g, '');
            
            if (cleaned.length >= 10 && cleaned.length <= 11 && !cleaned.startsWith('55')) {
              cleaned = '55' + cleaned;
            }
            
            if (cleaned !== contact.phone.replace(/\D/g, '') || !contact.phone.startsWith('+')) {
              const { error } = await supabase
                .from('contacts')
                .update({ phone: '+' + cleaned })
                .eq('id', contact.id);
              
              if (!error) totalUpdated++;
            }
          }
          
          setProgress(80 + (i / toUpdate.length) * 20);
        }
      }

      setProgress(100);
      toast.success(`Limpeza concluída! ${totalDeleted} removidos, ${totalUpdated} atualizados`);
      
      await fetchContacts();
      setResult(null);
      setSelectedActions({
        removeNoPhone: false,
        removeNoEmail: false,
        removeInvalidPhone: false,
        removeDuplicates: false,
        formatPhones: false
      });
    } catch (error) {
      console.error('Error executing cleanup:', error);
      toast.error("Erro ao executar limpeza");
    } finally {
      setIsExecuting(false);
      setProgressMessage("");
    }
  };

  const shuffleContacts = async () => {
    if (!user || contacts.length === 0) return;
    
    setIsExecuting(true);
    setProgressMessage("Embaralhando contatos...");
    setProgress(0);

    try {
      const shuffled = [...contacts].sort(() => Math.random() - 0.5);
      
      for (let i = 0; i < shuffled.length; i++) {
        const newDate = new Date();
        newDate.setMilliseconds(newDate.getMilliseconds() + i);
        
        const { error } = await supabase
          .from('contacts')
          .update({ updated_at: newDate.toISOString() })
          .eq('id', shuffled[i].id);
        
        if (error) throw error;
        setProgress((i / shuffled.length) * 100);
      }
      
      toast.success("Contatos embaralhados com sucesso!");
      await fetchContacts();
    } catch (error) {
      console.error('Error shuffling contacts:', error);
      toast.error("Erro ao embaralhar contatos");
    } finally {
      setIsExecuting(false);
      setProgressMessage("");
    }
  };

  const sortContactsAlphabetically = async () => {
    if (!user || contacts.length === 0) return;
    
    setIsExecuting(true);
    setProgressMessage("Ordenando alfabeticamente...");
    setProgress(0);

    try {
      const sorted = [...contacts].sort((a, b) => 
        (a.name || '').localeCompare(b.name || '')
      );
      
      for (let i = 0; i < sorted.length; i++) {
        const newDate = new Date();
        newDate.setMilliseconds(newDate.getMilliseconds() + i);
        
        const { error } = await supabase
          .from('contacts')
          .update({ updated_at: newDate.toISOString() })
          .eq('id', sorted[i].id);
        
        if (error) throw error;
        setProgress((i / sorted.length) * 100);
      }
      
      toast.success("Contatos ordenados alfabeticamente!");
      await fetchContacts();
    } catch (error) {
      console.error('Error sorting contacts:', error);
      toast.error("Erro ao ordenar contatos");
    } finally {
      setIsExecuting(false);
      setProgressMessage("");
    }
  };

  const renumberContacts = async () => {
    if (!user || contacts.length === 0) return;
    
    setIsExecuting(true);
    setProgressMessage("Renumerando contatos...");
    setProgress(0);

    try {
      for (let i = 0; i < contacts.length; i++) {
        const newDate = new Date();
        newDate.setSeconds(newDate.getSeconds() - (contacts.length - i));
        
        const { error } = await supabase
          .from('contacts')
          .update({ created_at: newDate.toISOString() })
          .eq('id', contacts[i].id);
        
        if (error) throw error;
        setProgress((i / contacts.length) * 100);
      }
      
      toast.success("Contatos renumerados de 1 em diante!");
      await fetchContacts();
    } catch (error) {
      console.error('Error renumbering contacts:', error);
      toast.error("Erro ao renumerar contatos");
    } finally {
      setIsExecuting(false);
      setProgressMessage("");
    }
  };

  return (
    <DashboardLayout title="Formatação de Contatos" description="Ferramentas avançadas para limpar, formatar e organizar seus contatos">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
              <Wand2 className="h-8 w-8 text-primary" />
              Formatação de Contatos
            </h1>
            <p className="text-muted-foreground mt-1">
              Ferramentas avançadas para limpar, formatar e organizar seus contatos
            </p>
          </div>
          <Badge variant="outline" className="text-lg px-4 py-2">
            <Users className="h-4 w-4 mr-2" />
            {isLoading ? "..." : contacts.length.toLocaleString()} contatos
          </Badge>
        </div>

        <Tabs defaultValue="clean" className="space-y-4">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="clean">
              <Trash2 className="h-4 w-4 mr-2" />
              Limpar
            </TabsTrigger>
            <TabsTrigger value="format">
              <Phone className="h-4 w-4 mr-2" />
              Formatar
            </TabsTrigger>
            <TabsTrigger value="organize">
              <ArrowUpDown className="h-4 w-4 mr-2" />
              Organizar
            </TabsTrigger>
          </TabsList>

          <TabsContent value="clean" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Análise e Limpeza de Contatos</CardTitle>
                <CardDescription>
                  Analise seus contatos para identificar problemas e execute a limpeza
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {(isAnalyzing || isExecuting) && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span className="text-sm">{progressMessage}</span>
                    </div>
                    <Progress value={progress} className="h-2" />
                  </div>
                )}

                {!result ? (
                  <Button 
                    onClick={analyzeContacts} 
                    disabled={isAnalyzing || isLoading}
                    className="w-full"
                    size="lg"
                  >
                    {isAnalyzing ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Play className="h-4 w-4 mr-2" />
                    )}
                    Analisar Contatos
                  </Button>
                ) : (
                  <>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <Card className="bg-muted/50">
                        <CardContent className="pt-4">
                          <div className="flex items-center justify-between">
                            <span className="text-sm text-muted-foreground">Sem Telefone</span>
                            <Badge variant={result.noPhone > 0 ? "destructive" : "secondary"}>
                              {result.noPhone}
                            </Badge>
                          </div>
                        </CardContent>
                      </Card>
                      <Card className="bg-muted/50">
                        <CardContent className="pt-4">
                          <div className="flex items-center justify-between">
                            <span className="text-sm text-muted-foreground">Sem Email</span>
                            <Badge variant={result.noEmail > 0 ? "destructive" : "secondary"}>
                              {result.noEmail}
                            </Badge>
                          </div>
                        </CardContent>
                      </Card>
                      <Card className="bg-muted/50">
                        <CardContent className="pt-4">
                          <div className="flex items-center justify-between">
                            <span className="text-sm text-muted-foreground">Tel. Inválido</span>
                            <Badge variant={result.invalidPhone > 0 ? "destructive" : "secondary"}>
                              {result.invalidPhone}
                            </Badge>
                          </div>
                        </CardContent>
                      </Card>
                      <Card className="bg-muted/50">
                        <CardContent className="pt-4">
                          <div className="flex items-center justify-between">
                            <span className="text-sm text-muted-foreground">Duplicatas</span>
                            <Badge variant={result.duplicates > 0 ? "destructive" : "secondary"}>
                              {result.duplicates}
                            </Badge>
                          </div>
                        </CardContent>
                      </Card>
                    </div>

                    <div className="space-y-4 border rounded-lg p-4">
                      <h4 className="font-semibold">Selecione as ações de limpeza:</h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id="removeNoPhone"
                            checked={selectedActions.removeNoPhone}
                            onCheckedChange={(checked) => 
                              setSelectedActions(prev => ({ ...prev, removeNoPhone: !!checked }))
                            }
                          />
                          <Label htmlFor="removeNoPhone" className="flex items-center gap-2">
                            <Phone className="h-4 w-4" />
                            Remover sem telefone ({result.noPhone})
                          </Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id="removeNoEmail"
                            checked={selectedActions.removeNoEmail}
                            onCheckedChange={(checked) => 
                              setSelectedActions(prev => ({ ...prev, removeNoEmail: !!checked }))
                            }
                          />
                          <Label htmlFor="removeNoEmail" className="flex items-center gap-2">
                            <Mail className="h-4 w-4" />
                            Remover sem email ({result.noEmail})
                          </Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id="removeInvalidPhone"
                            checked={selectedActions.removeInvalidPhone}
                            onCheckedChange={(checked) => 
                              setSelectedActions(prev => ({ ...prev, removeInvalidPhone: !!checked }))
                            }
                          />
                          <Label htmlFor="removeInvalidPhone" className="flex items-center gap-2">
                            <XCircle className="h-4 w-4" />
                            Remover tel. inválidos ({result.invalidPhone})
                          </Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id="removeDuplicates"
                            checked={selectedActions.removeDuplicates}
                            onCheckedChange={(checked) => 
                              setSelectedActions(prev => ({ ...prev, removeDuplicates: !!checked }))
                            }
                          />
                          <Label htmlFor="removeDuplicates" className="flex items-center gap-2">
                            <Copy className="h-4 w-4" />
                            Remover duplicatas ({result.duplicates})
                          </Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id="formatPhones"
                            checked={selectedActions.formatPhones}
                            onCheckedChange={(checked) => 
                              setSelectedActions(prev => ({ ...prev, formatPhones: !!checked }))
                            }
                          />
                          <Label htmlFor="formatPhones" className="flex items-center gap-2">
                            <Phone className="h-4 w-4" />
                            Formatar telefones (+55)
                          </Label>
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Button 
                        onClick={executeCleanup} 
                        disabled={isExecuting || !Object.values(selectedActions).some(v => v)}
                        className="flex-1"
                      >
                        {isExecuting ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Play className="h-4 w-4 mr-2" />
                        )}
                        Executar Limpeza
                      </Button>
                      <Button 
                        variant="outline"
                        onClick={() => {
                          setResult(null);
                          setSelectedActions({
                            removeNoPhone: false,
                            removeNoEmail: false,
                            removeInvalidPhone: false,
                            removeDuplicates: false,
                            formatPhones: false
                          });
                        }}
                      >
                        <RefreshCw className="h-4 w-4 mr-2" />
                        Nova Análise
                      </Button>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="format" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Phone className="h-5 w-5" />
                    Formatação de Telefones
                  </CardTitle>
                  <CardDescription>
                    Padronize o formato dos números de telefone
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="text-sm text-muted-foreground">
                    • Adiciona código do país (+55 para Brasil)<br/>
                    • Remove caracteres especiais<br/>
                    • Padroniza formato internacional
                  </div>
                  <Button 
                    onClick={() => {
                      setSelectedActions({ ...selectedActions, formatPhones: true });
                      executeCleanup();
                    }}
                    disabled={isExecuting}
                    className="w-full"
                  >
                    <Phone className="h-4 w-4 mr-2" />
                    Formatar Telefones
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Copy className="h-5 w-5" />
                    Remover Duplicatas
                  </CardTitle>
                  <CardDescription>
                    Remove contatos com telefones duplicados
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="text-sm text-muted-foreground">
                    • Identifica números de telefone iguais<br/>
                    • Mantém o contato mais antigo<br/>
                    • Remove os duplicados mais recentes
                  </div>
                  <Button 
                    onClick={() => {
                      setSelectedActions({ ...selectedActions, removeDuplicates: true });
                      executeCleanup();
                    }}
                    disabled={isExecuting}
                    className="w-full"
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Remover Duplicatas
                  </Button>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="organize" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Shuffle className="h-5 w-5" />
                    Embaralhar
                  </CardTitle>
                  <CardDescription>
                    Randomiza a ordem dos contatos
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button 
                    onClick={shuffleContacts}
                    disabled={isExecuting}
                    className="w-full"
                  >
                    <Shuffle className="h-4 w-4 mr-2" />
                    Embaralhar Contatos
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <SortAsc className="h-5 w-5" />
                    Ordenar A-Z
                  </CardTitle>
                  <CardDescription>
                    Ordena contatos alfabeticamente
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button 
                    onClick={sortContactsAlphabetically}
                    disabled={isExecuting}
                    className="w-full"
                  >
                    <SortAsc className="h-4 w-4 mr-2" />
                    Ordenar Alfabeticamente
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Hash className="h-5 w-5" />
                    Renumerar
                  </CardTitle>
                  <CardDescription>
                    Renumera contatos de 1 em diante
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button 
                    onClick={renumberContacts}
                    disabled={isExecuting}
                    className="w-full"
                  >
                    <Hash className="h-4 w-4 mr-2" />
                    Renumerar Contatos
                  </Button>
                </CardContent>
              </Card>
            </div>

            {isExecuting && (
              <Card>
                <CardContent className="pt-6">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span className="text-sm">{progressMessage}</span>
                    </div>
                    <Progress value={progress} className="h-2" />
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
