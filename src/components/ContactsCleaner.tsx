import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Sparkles,
  Phone,
  Copy,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Loader2,
  Mail,
  Shuffle,
  SortAsc,
  Hash,
  UserX,
  Filter,
  Wand2,
} from "lucide-react";
import { validatePhoneNumber } from "@/lib/phoneValidation";
import { toast } from "sonner";

interface Contact {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  username: string | null;
  platform: string;
  created_at: string;
}

interface CleaningResult {
  noPhone: Contact[];
  invalidPhone: { contact: Contact; error: string }[];
  duplicates: { phone: string; contacts: Contact[] }[];
  emptyNames: Contact[];
  noEmail: Contact[];
  emailDuplicates: { email: string; contacts: Contact[] }[];
  totalIssues: number;
}

interface Props {
  contacts: Contact[];
  onCleaningComplete: () => void;
}

export default function ContactsCleaner({ contacts, onCleaningComplete }: Props) {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState("");
  const [result, setResult] = useState<CleaningResult | null>(null);
  const [activeTab, setActiveTab] = useState("clean");
  
  const [selectedActions, setSelectedActions] = useState({
    removeNoPhone: true,
    removeInvalidPhone: true,
    removeDuplicates: true,
    formatPhones: true,
    removeNoEmail: false,
    removeEmailDuplicates: false,
    removeNoName: false,
  });

  const analyzeContacts = async () => {
    setIsAnalyzing(true);
    setProgress(0);
    
    const noPhone: Contact[] = [];
    const invalidPhone: { contact: Contact; error: string }[] = [];
    const emptyNames: Contact[] = [];
    const noEmail: Contact[] = [];
    const phoneMap = new Map<string, Contact[]>();
    const emailMap = new Map<string, Contact[]>();
    
    const total = contacts.length;
    
    for (let i = 0; i < contacts.length; i++) {
      const contact = contacts[i];
      
      // Check no phone
      if (!contact.phone || contact.phone.trim() === "") {
        noPhone.push(contact);
      } else if (contact.platform === "whatsapp") {
        // Validate phone for WhatsApp
        const validation = validatePhoneNumber(contact.phone);
        if (!validation.valid) {
          invalidPhone.push({ contact, error: validation.error || "Número inválido" });
        } else {
          // Check duplicates by cleaned phone
          const existing = phoneMap.get(validation.cleaned) || [];
          existing.push(contact);
          phoneMap.set(validation.cleaned, existing);
        }
      }
      
      // Check no email
      if (!contact.email || contact.email.trim() === "") {
        noEmail.push(contact);
      } else {
        const emailLower = contact.email.toLowerCase().trim();
        const existing = emailMap.get(emailLower) || [];
        existing.push(contact);
        emailMap.set(emailLower, existing);
      }
      
      // Check empty names
      if (!contact.name || contact.name.trim() === "") {
        emptyNames.push(contact);
      }
      
      setProgress(Math.round(((i + 1) / total) * 100));
    }
    
    // Find phone duplicates
    const duplicates: { phone: string; contacts: Contact[] }[] = [];
    phoneMap.forEach((contactList, phone) => {
      if (contactList.length > 1) {
        duplicates.push({ phone, contacts: contactList });
      }
    });
    
    // Find email duplicates
    const emailDuplicates: { email: string; contacts: Contact[] }[] = [];
    emailMap.forEach((contactList, email) => {
      if (contactList.length > 1) {
        emailDuplicates.push({ email, contacts: contactList });
      }
    });
    
    const totalIssues = noPhone.length + invalidPhone.length + 
      duplicates.reduce((acc, d) => acc + d.contacts.length - 1, 0) +
      emailDuplicates.reduce((acc, d) => acc + d.contacts.length - 1, 0);
    
    setResult({
      noPhone,
      invalidPhone,
      duplicates,
      emptyNames,
      noEmail,
      emailDuplicates,
      totalIssues,
    });
    
    setIsAnalyzing(false);
  };

  const executeCleanup = async () => {
    if (!result || !user) return;
    
    setIsExecuting(true);
    setProgress(0);
    
    const idsToDelete: string[] = [];
    const phonesToUpdate: { id: string; phone: string }[] = [];
    
    // Collect contacts to delete
    if (selectedActions.removeNoPhone) {
      result.noPhone.forEach(c => idsToDelete.push(c.id));
    }
    
    if (selectedActions.removeInvalidPhone) {
      result.invalidPhone.forEach(({ contact }) => idsToDelete.push(contact.id));
    }
    
    if (selectedActions.removeDuplicates) {
      result.duplicates.forEach(({ contacts }) => {
        // Keep oldest, remove newer ones
        const sorted = [...contacts].sort((a, b) => 
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        );
        sorted.slice(1).forEach(c => idsToDelete.push(c.id));
      });
    }
    
    if (selectedActions.removeEmailDuplicates) {
      result.emailDuplicates.forEach(({ contacts }) => {
        const sorted = [...contacts].sort((a, b) => 
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        );
        sorted.slice(1).forEach(c => {
          if (!idsToDelete.includes(c.id)) idsToDelete.push(c.id);
        });
      });
    }
    
    if (selectedActions.removeNoName) {
      result.emptyNames.forEach(c => {
        if (!idsToDelete.includes(c.id)) idsToDelete.push(c.id);
      });
    }
    
    // Collect phones to format
    if (selectedActions.formatPhones) {
      const whatsappContacts = contacts.filter(c => c.platform === "whatsapp" && c.phone);
      whatsappContacts.forEach(contact => {
        if (contact.phone && !idsToDelete.includes(contact.id)) {
          const validation = validatePhoneNumber(contact.phone);
          if (validation.valid && validation.cleaned !== contact.phone) {
            phonesToUpdate.push({ id: contact.id, phone: validation.cleaned });
          }
        }
      });
    }
    
    const totalOperations = idsToDelete.length + phonesToUpdate.length;
    let completed = 0;
    
    // Delete contacts in batches
    if (idsToDelete.length > 0) {
      setProgressMessage("Removendo contatos...");
      const batchSize = 50;
      for (let i = 0; i < idsToDelete.length; i += batchSize) {
        const batch = idsToDelete.slice(i, i + batchSize);
        const { error } = await supabase
          .from("contacts")
          .delete()
          .in("id", batch);
        
        if (error) {
          console.error("Error deleting contacts:", error);
          toast.error("Erro ao remover contatos");
        }
        
        completed += batch.length;
        setProgress(Math.round((completed / totalOperations) * 100));
      }
    }
    
    // Update phone formats
    if (phonesToUpdate.length > 0) {
      setProgressMessage("Formatando telefones...");
      for (const update of phonesToUpdate) {
        const { error } = await supabase
          .from("contacts")
          .update({ phone: update.phone })
          .eq("id", update.id);
        
        if (error) {
          console.error("Error updating phone:", error);
        }
        
        completed++;
        setProgress(Math.round((completed / totalOperations) * 100));
      }
    }
    
    setIsExecuting(false);
    setIsOpen(false);
    setResult(null);
    
    toast.success(`Limpeza concluída! ${idsToDelete.length} removidos, ${phonesToUpdate.length} formatados.`);
    onCleaningComplete();
  };

  const shuffleContacts = async () => {
    if (!user) return;
    setIsExecuting(true);
    setProgress(0);
    setProgressMessage("Embaralhando contatos...");
    
    // Create shuffled indices
    const shuffled = [...contacts].sort(() => Math.random() - 0.5);
    const now = new Date();
    
    const batchSize = 50;
    for (let i = 0; i < shuffled.length; i += batchSize) {
      const batch = shuffled.slice(i, i + batchSize);
      for (let j = 0; j < batch.length; j++) {
        const newDate = new Date(now.getTime() - (i + j) * 1000);
        await supabase
          .from("contacts")
          .update({ created_at: newDate.toISOString() })
          .eq("id", batch[j].id);
      }
      setProgress(Math.round(((i + batchSize) / shuffled.length) * 100));
    }
    
    setIsExecuting(false);
    setIsOpen(false);
    toast.success("Contatos embaralhados com sucesso!");
    onCleaningComplete();
  };

  const sortContactsAlphabetically = async () => {
    if (!user) return;
    setIsExecuting(true);
    setProgress(0);
    setProgressMessage("Ordenando contatos alfabeticamente...");
    
    const sorted = [...contacts].sort((a, b) => 
      (a.name || "zzz").localeCompare(b.name || "zzz")
    );
    const now = new Date();
    
    const batchSize = 50;
    for (let i = 0; i < sorted.length; i += batchSize) {
      const batch = sorted.slice(i, i + batchSize);
      for (let j = 0; j < batch.length; j++) {
        const newDate = new Date(now.getTime() - (i + j) * 1000);
        await supabase
          .from("contacts")
          .update({ created_at: newDate.toISOString() })
          .eq("id", batch[j].id);
      }
      setProgress(Math.round(((i + batchSize) / sorted.length) * 100));
    }
    
    setIsExecuting(false);
    setIsOpen(false);
    toast.success("Contatos ordenados alfabeticamente!");
    onCleaningComplete();
  };

  const renumberContacts = async () => {
    if (!user) return;
    setIsExecuting(true);
    setProgress(0);
    setProgressMessage("Renumerando contatos...");
    
    const now = new Date();
    const batchSize = 50;
    
    for (let i = 0; i < contacts.length; i += batchSize) {
      const batch = contacts.slice(i, i + batchSize);
      for (let j = 0; j < batch.length; j++) {
        const newDate = new Date(now.getTime() - (i + j) * 1000);
        await supabase
          .from("contacts")
          .update({ created_at: newDate.toISOString() })
          .eq("id", batch[j].id);
      }
      setProgress(Math.round(((i + batchSize) / contacts.length) * 100));
    }
    
    setIsExecuting(false);
    setIsOpen(false);
    toast.success("Contatos renumerados de 1 em diante!");
    onCleaningComplete();
  };

  const handleOpen = (open: boolean) => {
    setIsOpen(open);
    if (open) {
      setResult(null);
      setActiveTab("clean");
      analyzeContacts();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <Sparkles className="w-4 h-4" />
          Limpar Contatos
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wand2 className="w-5 h-5 text-primary" />
            Formatar & Limpar Contatos
          </DialogTitle>
          <DialogDescription>
            Ferramentas para otimizar sua lista de {contacts.length.toLocaleString()} contatos
          </DialogDescription>
        </DialogHeader>
        
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="clean" className="gap-2">
              <Filter className="w-4 h-4" />
              Limpar
            </TabsTrigger>
            <TabsTrigger value="format" className="gap-2">
              <Wand2 className="w-4 h-4" />
              Formatar
            </TabsTrigger>
          </TabsList>

          <TabsContent value="clean" className="space-y-4 mt-4">
            {isAnalyzing && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="text-sm">Analisando contatos...</span>
                </div>
                <Progress value={progress} />
              </div>
            )}
            
            {result && !isAnalyzing && (
              <>
                {/* Analysis Results */}
                <div className="grid grid-cols-2 gap-2">
                  <div className={`flex items-center justify-between p-3 rounded-lg border ${
                    result.noPhone.length > 0 ? "bg-destructive/10 border-destructive/20" : "bg-muted"
                  }`}>
                    <div className="flex items-center gap-2">
                      <Phone className="w-4 h-4 text-destructive" />
                      <span className="text-sm">Sem telefone</span>
                    </div>
                    <span className="font-medium">{result.noPhone.length.toLocaleString()}</span>
                  </div>
                  
                  <div className={`flex items-center justify-between p-3 rounded-lg border ${
                    result.invalidPhone.length > 0 ? "bg-destructive/10 border-destructive/20" : "bg-muted"
                  }`}>
                    <div className="flex items-center gap-2">
                      <XCircle className="w-4 h-4 text-destructive" />
                      <span className="text-sm">Número inválido</span>
                    </div>
                    <span className="font-medium">{result.invalidPhone.length.toLocaleString()}</span>
                  </div>
                  
                  <div className={`flex items-center justify-between p-3 rounded-lg border ${
                    result.duplicates.length > 0 ? "bg-yellow-500/10 border-yellow-500/20" : "bg-muted"
                  }`}>
                    <div className="flex items-center gap-2">
                      <Copy className="w-4 h-4 text-yellow-500" />
                      <span className="text-sm">Tel. duplicados</span>
                    </div>
                    <span className="font-medium">
                      {result.duplicates.reduce((acc, d) => acc + d.contacts.length - 1, 0).toLocaleString()}
                    </span>
                  </div>

                  <div className={`flex items-center justify-between p-3 rounded-lg border ${
                    result.emailDuplicates.length > 0 ? "bg-yellow-500/10 border-yellow-500/20" : "bg-muted"
                  }`}>
                    <div className="flex items-center gap-2">
                      <Mail className="w-4 h-4 text-yellow-500" />
                      <span className="text-sm">Email duplicado</span>
                    </div>
                    <span className="font-medium">
                      {result.emailDuplicates.reduce((acc, d) => acc + d.contacts.length - 1, 0).toLocaleString()}
                    </span>
                  </div>
                  
                  <div className="flex items-center justify-between p-3 rounded-lg border bg-muted">
                    <div className="flex items-center gap-2">
                      <UserX className="w-4 h-4 text-muted-foreground" />
                      <span className="text-sm">Sem nome</span>
                    </div>
                    <span className="font-medium">{result.emptyNames.length.toLocaleString()}</span>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-lg border bg-muted">
                    <div className="flex items-center gap-2">
                      <Mail className="w-4 h-4 text-muted-foreground" />
                      <span className="text-sm">Sem email</span>
                    </div>
                    <span className="font-medium">{result.noEmail.length.toLocaleString()}</span>
                  </div>
                </div>
                
                {result.totalIssues > 0 ? (
                  <>
                    {/* Cleanup Options */}
                    <div className="space-y-2 pt-2 border-t">
                      <h4 className="font-medium text-sm">Ações de limpeza:</h4>
                      
                      <div className="grid grid-cols-2 gap-2">
                        <label className="flex items-center gap-2 cursor-pointer p-2 rounded border hover:bg-muted/50">
                          <Checkbox
                            checked={selectedActions.removeNoPhone}
                            onCheckedChange={(checked) => 
                              setSelectedActions(prev => ({ ...prev, removeNoPhone: !!checked }))
                            }
                            disabled={result.noPhone.length === 0}
                          />
                          <span className="text-sm">
                            Sem telefone ({result.noPhone.length})
                          </span>
                        </label>
                        
                        <label className="flex items-center gap-2 cursor-pointer p-2 rounded border hover:bg-muted/50">
                          <Checkbox
                            checked={selectedActions.removeInvalidPhone}
                            onCheckedChange={(checked) => 
                              setSelectedActions(prev => ({ ...prev, removeInvalidPhone: !!checked }))
                            }
                            disabled={result.invalidPhone.length === 0}
                          />
                          <span className="text-sm">
                            Inválidos ({result.invalidPhone.length})
                          </span>
                        </label>
                        
                        <label className="flex items-center gap-2 cursor-pointer p-2 rounded border hover:bg-muted/50">
                          <Checkbox
                            checked={selectedActions.removeDuplicates}
                            onCheckedChange={(checked) => 
                              setSelectedActions(prev => ({ ...prev, removeDuplicates: !!checked }))
                            }
                            disabled={result.duplicates.length === 0}
                          />
                          <span className="text-sm">Tel. duplicados</span>
                        </label>

                        <label className="flex items-center gap-2 cursor-pointer p-2 rounded border hover:bg-muted/50">
                          <Checkbox
                            checked={selectedActions.removeEmailDuplicates}
                            onCheckedChange={(checked) => 
                              setSelectedActions(prev => ({ ...prev, removeEmailDuplicates: !!checked }))
                            }
                            disabled={result.emailDuplicates.length === 0}
                          />
                          <span className="text-sm">Email duplicado</span>
                        </label>

                        <label className="flex items-center gap-2 cursor-pointer p-2 rounded border hover:bg-muted/50">
                          <Checkbox
                            checked={selectedActions.removeNoName}
                            onCheckedChange={(checked) => 
                              setSelectedActions(prev => ({ ...prev, removeNoName: !!checked }))
                            }
                            disabled={result.emptyNames.length === 0}
                          />
                          <span className="text-sm">Sem nome ({result.emptyNames.length})</span>
                        </label>
                        
                        <label className="flex items-center gap-2 cursor-pointer p-2 rounded border hover:bg-muted/50">
                          <Checkbox
                            checked={selectedActions.formatPhones}
                            onCheckedChange={(checked) => 
                              setSelectedActions(prev => ({ ...prev, formatPhones: !!checked }))
                            }
                          />
                          <span className="text-sm">Formatar telefones</span>
                        </label>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="flex items-center gap-3 p-4 rounded-lg bg-green-500/10 border border-green-500/20">
                    <CheckCircle2 className="w-5 h-5 text-green-500" />
                    <span className="text-sm font-medium text-green-600">
                      Sua lista está limpa! Nenhum problema encontrado.
                    </span>
                  </div>
                )}
              </>
            )}

            {isExecuting && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="text-sm">{progressMessage}</span>
                </div>
                <Progress value={progress} />
              </div>
            )}
          </TabsContent>

          <TabsContent value="format" className="space-y-4 mt-4">
            <div className="grid gap-3">
              <Button 
                variant="outline" 
                className="justify-start gap-3 h-auto py-4"
                onClick={shuffleContacts}
                disabled={isExecuting}
              >
                <Shuffle className="w-5 h-5 text-primary" />
                <div className="text-left">
                  <div className="font-medium">Embaralhar Contatos</div>
                  <div className="text-xs text-muted-foreground">Randomizar a ordem dos contatos</div>
                </div>
              </Button>

              <Button 
                variant="outline" 
                className="justify-start gap-3 h-auto py-4"
                onClick={sortContactsAlphabetically}
                disabled={isExecuting}
              >
                <SortAsc className="w-5 h-5 text-primary" />
                <div className="text-left">
                  <div className="font-medium">Ordenar A-Z</div>
                  <div className="text-xs text-muted-foreground">Ordenar contatos por nome alfabeticamente</div>
                </div>
              </Button>

              <Button 
                variant="outline" 
                className="justify-start gap-3 h-auto py-4"
                onClick={renumberContacts}
                disabled={isExecuting}
              >
                <Hash className="w-5 h-5 text-primary" />
                <div className="text-left">
                  <div className="font-medium">Renumerar</div>
                  <div className="text-xs text-muted-foreground">Renumerar contatos de 1 em diante</div>
                </div>
              </Button>
            </div>

            {isExecuting && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="text-sm">{progressMessage}</span>
                </div>
                <Progress value={progress} />
              </div>
            )}
          </TabsContent>
        </Tabs>
        
        {result && !isAnalyzing && result.totalIssues > 0 && activeTab === "clean" && (
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsOpen(false)}>
              Cancelar
            </Button>
            <Button 
              onClick={executeCleanup} 
              disabled={isExecuting}
              className="gap-2"
            >
              {isExecuting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4" />
              )}
              Executar Limpeza
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
