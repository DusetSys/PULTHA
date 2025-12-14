import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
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
}

interface CleaningResult {
  noPhone: Contact[];
  invalidPhone: { contact: Contact; error: string }[];
  duplicates: { phone: string; contacts: Contact[] }[];
  emptyNames: Contact[];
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
  const [isCleaning, setIsCleaning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<CleaningResult | null>(null);
  
  const [selectedActions, setSelectedActions] = useState({
    removeNoPhone: true,
    removeInvalidPhone: true,
    removeDuplicates: true,
    formatPhones: true,
  });

  const analyzeContacts = async () => {
    setIsAnalyzing(true);
    setProgress(0);
    
    const noPhone: Contact[] = [];
    const invalidPhone: { contact: Contact; error: string }[] = [];
    const emptyNames: Contact[] = [];
    const phoneMap = new Map<string, Contact[]>();
    
    const whatsappContacts = contacts.filter(c => c.platform === "whatsapp");
    const total = whatsappContacts.length;
    
    for (let i = 0; i < whatsappContacts.length; i++) {
      const contact = whatsappContacts[i];
      
      // Check no phone
      if (!contact.phone || contact.phone.trim() === "") {
        noPhone.push(contact);
      } else {
        // Validate phone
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
      
      // Check empty names
      if (!contact.name || contact.name.trim() === "") {
        emptyNames.push(contact);
      }
      
      setProgress(Math.round(((i + 1) / total) * 100));
    }
    
    // Find duplicates (phones with more than 1 contact)
    const duplicates: { phone: string; contacts: Contact[] }[] = [];
    phoneMap.forEach((contactList, phone) => {
      if (contactList.length > 1) {
        duplicates.push({ phone, contacts: contactList });
      }
    });
    
    const totalIssues = noPhone.length + invalidPhone.length + 
      duplicates.reduce((acc, d) => acc + d.contacts.length - 1, 0);
    
    setResult({
      noPhone,
      invalidPhone,
      duplicates,
      emptyNames,
      totalIssues,
    });
    
    setIsAnalyzing(false);
  };

  const executeCleanup = async () => {
    if (!result || !user) return;
    
    setIsCleaning(true);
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
        // Keep the first one (oldest), remove the rest
        contacts.slice(1).forEach(c => idsToDelete.push(c.id));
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
    
    setIsCleaning(false);
    setIsOpen(false);
    setResult(null);
    
    toast.success(`Limpeza concluída! ${idsToDelete.length} contatos removidos, ${phonesToUpdate.length} números formatados.`);
    onCleaningComplete();
  };

  const handleOpen = (open: boolean) => {
    setIsOpen(open);
    if (open) {
      setResult(null);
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
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            Limpeza de Contatos
          </DialogTitle>
          <DialogDescription>
            Analise e limpe sua lista de contatos do WhatsApp
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4">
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
              <div className="space-y-3">
                <h4 className="font-medium text-sm">Problemas encontrados:</h4>
                
                <div className={`flex items-center justify-between p-3 rounded-lg border ${
                  result.noPhone.length > 0 ? "bg-destructive/10 border-destructive/20" : "bg-muted"
                }`}>
                  <div className="flex items-center gap-3">
                    <Phone className="w-4 h-4 text-destructive" />
                    <span className="text-sm">Sem telefone</span>
                  </div>
                  <span className="font-medium">{result.noPhone.length}</span>
                </div>
                
                <div className={`flex items-center justify-between p-3 rounded-lg border ${
                  result.invalidPhone.length > 0 ? "bg-destructive/10 border-destructive/20" : "bg-muted"
                }`}>
                  <div className="flex items-center gap-3">
                    <XCircle className="w-4 h-4 text-destructive" />
                    <span className="text-sm">Número inválido</span>
                  </div>
                  <span className="font-medium">{result.invalidPhone.length}</span>
                </div>
                
                <div className={`flex items-center justify-between p-3 rounded-lg border ${
                  result.duplicates.length > 0 ? "bg-yellow-500/10 border-yellow-500/20" : "bg-muted"
                }`}>
                  <div className="flex items-center gap-3">
                    <Copy className="w-4 h-4 text-yellow-500" />
                    <span className="text-sm">Duplicados</span>
                  </div>
                  <span className="font-medium">
                    {result.duplicates.reduce((acc, d) => acc + d.contacts.length - 1, 0)}
                  </span>
                </div>
                
                <div className="flex items-center justify-between p-3 rounded-lg border bg-muted">
                  <div className="flex items-center gap-3">
                    <AlertTriangle className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm">Sem nome</span>
                  </div>
                  <span className="font-medium">{result.emptyNames.length}</span>
                </div>
              </div>
              
              {result.totalIssues > 0 ? (
                <>
                  {/* Cleanup Options */}
                  <div className="space-y-3 pt-2 border-t">
                    <h4 className="font-medium text-sm">Ações de limpeza:</h4>
                    
                    <label className="flex items-center gap-3 cursor-pointer">
                      <Checkbox
                        checked={selectedActions.removeNoPhone}
                        onCheckedChange={(checked) => 
                          setSelectedActions(prev => ({ ...prev, removeNoPhone: !!checked }))
                        }
                        disabled={result.noPhone.length === 0}
                      />
                      <span className="text-sm">
                        Remover contatos sem telefone ({result.noPhone.length})
                      </span>
                    </label>
                    
                    <label className="flex items-center gap-3 cursor-pointer">
                      <Checkbox
                        checked={selectedActions.removeInvalidPhone}
                        onCheckedChange={(checked) => 
                          setSelectedActions(prev => ({ ...prev, removeInvalidPhone: !!checked }))
                        }
                        disabled={result.invalidPhone.length === 0}
                      />
                      <span className="text-sm">
                        Remover números inválidos ({result.invalidPhone.length})
                      </span>
                    </label>
                    
                    <label className="flex items-center gap-3 cursor-pointer">
                      <Checkbox
                        checked={selectedActions.removeDuplicates}
                        onCheckedChange={(checked) => 
                          setSelectedActions(prev => ({ ...prev, removeDuplicates: !!checked }))
                        }
                        disabled={result.duplicates.length === 0}
                      />
                      <span className="text-sm">
                        Remover duplicados (manter mais antigo)
                      </span>
                    </label>
                    
                    <label className="flex items-center gap-3 cursor-pointer">
                      <Checkbox
                        checked={selectedActions.formatPhones}
                        onCheckedChange={(checked) => 
                          setSelectedActions(prev => ({ ...prev, formatPhones: !!checked }))
                        }
                      />
                      <span className="text-sm">
                        Formatar números (adicionar código do país)
                      </span>
                    </label>
                  </div>
                  
                  {isCleaning && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span className="text-sm">Executando limpeza...</span>
                      </div>
                      <Progress value={progress} />
                    </div>
                  )}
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
        </div>
        
        {result && !isAnalyzing && result.totalIssues > 0 && (
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsOpen(false)}>
              Cancelar
            </Button>
            <Button 
              onClick={executeCleanup} 
              disabled={isCleaning}
              className="gap-2"
            >
              {isCleaning ? (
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
