import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  CheckCircle,
  XCircle,
  Download,
  Loader2,
  Phone,
  MessageCircle,
  ExternalLink,
  HelpCircle,
  CheckCheck,
  X,
} from "lucide-react";
import { validatePhoneNumber, formatPhoneDisplay } from "@/lib/phoneValidation";

interface ValidationResult {
  phone: string;
  formatted: string;
  formatValid: boolean;
  manuallyVerified: boolean | null; // null = não verificado, true = válido, false = inválido
  waLink: string;
  error?: string;
}

export default function NumberValidationPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [inputNumbers, setInputNumbers] = useState("");
  const [results, setResults] = useState<ValidationResult[]>([]);
  const [validating, setValidating] = useState(false);
  const [progress, setProgress] = useState(0);

  const parseNumbers = (input: string): string[] => {
    return input
      .split(/[\n,;]/)
      .map((n) => n.trim())
      .filter((n) => n.length > 0);
  };

  const validateNumbers = async () => {
    const numbers = parseNumbers(inputNumbers);
    if (numbers.length === 0) {
      toast({ title: "Erro", description: "Insira pelo menos um número", variant: "destructive" });
      return;
    }

    setValidating(true);
    setProgress(0);
    const validationResults: ValidationResult[] = [];

    for (let i = 0; i < numbers.length; i++) {
      const phone = numbers[i];
      const validation = validatePhoneNumber(phone);

      const waLink = validation.valid 
        ? `https://wa.me/${validation.cleaned}` 
        : "";

      validationResults.push({
        phone,
        formatted: validation.cleaned,
        formatValid: validation.valid,
        manuallyVerified: null,
        waLink,
        error: validation.error,
      });

      setProgress(Math.round(((i + 1) / numbers.length) * 100));
      
      // Small delay for visual feedback
      if (i % 50 === 0) {
        await new Promise(r => setTimeout(r, 10));
      }
    }

    setResults(validationResults);
    setValidating(false);

    const validCount = validationResults.filter((r) => r.formatValid).length;
    toast({
      title: "Análise de formato concluída",
      description: `${validCount} com formato válido, ${validationResults.length - validCount} com formato inválido. Teste os links wa.me/ para confirmar.`,
    });
  };

  const markAsVerified = (index: number, isValid: boolean) => {
    setResults(prev => prev.map((r, i) => 
      i === index ? { ...r, manuallyVerified: isValid } : r
    ));
  };

  const markAllFormatValidAsVerified = () => {
    setResults(prev => prev.map(r => 
      r.formatValid ? { ...r, manuallyVerified: true } : r
    ));
    toast({ title: "Todos marcados como verificados" });
  };

  const openWaLink = (link: string, index: number) => {
    window.open(link, "_blank");
    // Auto-mark as pending verification
  };

  const saveToDatabase = async () => {
    if (!user) return;

    const verifiedNumbers = results.filter(r => r.manuallyVerified === true);
    const invalidNumbers = results.filter(r => r.manuallyVerified === false || !r.formatValid);

    // Save all to database
    for (const result of results) {
      await supabase.from("number_validations").insert({
        user_id: user.id,
        phone: result.formatted || result.phone,
        platform: "whatsapp",
        is_valid: result.manuallyVerified === true,
        error_message: result.error || (result.manuallyVerified === false ? "Verificação manual: inválido" : null),
      });
    }

    toast({ 
      title: "Salvo", 
      description: `${verifiedNumbers.length} válidos, ${invalidNumbers.length} inválidos salvos no histórico` 
    });
  };

  const exportValid = () => {
    const validNumbers = results
      .filter((r) => r.manuallyVerified === true || (r.formatValid && r.manuallyVerified === null))
      .map((r) => r.formatted);
    const blob = new Blob([validNumbers.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "numeros_validos.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportInvalid = () => {
    const invalidNumbers = results
      .filter((r) => !r.formatValid || r.manuallyVerified === false)
      .map((r) => `${r.phone} - ${r.error || "Inválido"}`);
    const blob = new Blob([invalidNumbers.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "numeros_invalidos.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  const addValidToContacts = async () => {
    if (!user) return;

    const validNumbers = results.filter((r) => r.manuallyVerified === true || (r.formatValid && r.manuallyVerified === null));
    if (validNumbers.length === 0) {
      toast({ title: "Nenhum número válido para adicionar", variant: "destructive" });
      return;
    }

    const contacts = validNumbers.map((r) => ({
      user_id: user.id,
      platform: "whatsapp" as const,
      phone: r.formatted,
      name: null,
      source: "validation",
    }));

    const { error } = await supabase.from("contacts").insert(contacts);

    if (error) {
      toast({ title: "Erro ao adicionar contatos", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Sucesso", description: `${validNumbers.length} contatos adicionados` });
    }
  };

  const formatValidCount = results.filter((r) => r.formatValid).length;
  const formatInvalidCount = results.filter((r) => !r.formatValid).length;
  const verifiedValidCount = results.filter((r) => r.manuallyVerified === true).length;
  const verifiedInvalidCount = results.filter((r) => r.manuallyVerified === false).length;
  const pendingCount = results.filter((r) => r.formatValid && r.manuallyVerified === null).length;

  return (
    <DashboardLayout
      title="Validação de Números"
      description="Valide números de telefone para WhatsApp"
    >
      <div className="space-y-6">
        {/* Input Area */}
        <div className="glass p-6 rounded-xl">
          <h2 className="font-display font-bold text-lg mb-4 flex items-center gap-2">
            <Phone className="w-5 h-5 text-whatsapp" />
            Inserir Números
          </h2>
          <p className="text-sm text-muted-foreground mb-4">
            Cole os números um por linha. O sistema irá:
            <br />
            1. Validar o formato do número
            <br />
            2. Gerar links wa.me/ para você testar manualmente
            <br />
            3. Você marca os que funcionaram como válidos
          </p>
          <Textarea
            placeholder="Cole os números aqui...&#10;+55 11 99999-9999&#10;5511988888888&#10;11977777777"
            rows={8}
            value={inputNumbers}
            onChange={(e) => setInputNumbers(e.target.value)}
            className="font-mono text-sm"
          />
          <div className="flex items-center justify-between mt-4">
            <p className="text-sm text-muted-foreground">
              {parseNumbers(inputNumbers).length} números detectados
            </p>
            <Button
              onClick={validateNumbers}
              disabled={validating || parseNumbers(inputNumbers).length === 0}
              variant="whatsapp"
            >
              {validating ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Analisando...
                </>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4 mr-2" /> Analisar Números
                </>
              )}
            </Button>
          </div>

          {validating && (
            <div className="mt-4">
              <Progress value={progress} className="h-2" />
              <p className="text-sm text-muted-foreground mt-2 text-center">{progress}% concluído</p>
            </div>
          )}
        </div>

        {/* Results */}
        {results.length > 0 && (
          <>
            {/* Summary */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <div className="glass p-4 rounded-xl">
                <p className="text-sm text-muted-foreground">Total</p>
                <p className="text-2xl font-bold">{results.length}</p>
              </div>
              <div className="glass p-4 rounded-xl border-l-4 border-whatsapp">
                <p className="text-sm text-muted-foreground">Formato OK</p>
                <p className="text-2xl font-bold text-whatsapp">{formatValidCount}</p>
              </div>
              <div className="glass p-4 rounded-xl border-l-4 border-destructive">
                <p className="text-sm text-muted-foreground">Formato Inválido</p>
                <p className="text-2xl font-bold text-destructive">{formatInvalidCount}</p>
              </div>
              <div className="glass p-4 rounded-xl border-l-4 border-green-500">
                <p className="text-sm text-muted-foreground">Verificados ✓</p>
                <p className="text-2xl font-bold text-green-500">{verifiedValidCount}</p>
              </div>
              <div className="glass p-4 rounded-xl border-l-4 border-yellow-500">
                <p className="text-sm text-muted-foreground">Pendentes</p>
                <p className="text-2xl font-bold text-yellow-500">{pendingCount}</p>
              </div>
            </div>

            {/* Instructions */}
            <div className="glass p-4 rounded-xl border border-telegram/30 bg-telegram/5">
              <h3 className="font-medium flex items-center gap-2 mb-2">
                <HelpCircle className="w-4 h-4 text-telegram" />
                Como verificar manualmente
              </h3>
              <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
                <li>Clique no link wa.me/ para abrir o WhatsApp</li>
                <li>Se abrir uma conversa válida, o número está no WhatsApp</li>
                <li>Marque como ✓ (válido) ou ✗ (inválido) na tabela</li>
                <li>Exporte ou adicione aos contatos quando terminar</li>
              </ol>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" onClick={markAllFormatValidAsVerified}>
                <CheckCheck className="w-4 h-4 mr-2" /> Marcar todos com formato OK como válidos
              </Button>
              <Button variant="outline" onClick={exportValid} disabled={formatValidCount === 0}>
                <Download className="w-4 h-4 mr-2" /> Exportar Válidos
              </Button>
              <Button variant="outline" onClick={exportInvalid} disabled={formatInvalidCount === 0}>
                <Download className="w-4 h-4 mr-2" /> Exportar Inválidos
              </Button>
              <Button variant="whatsapp" onClick={addValidToContacts} disabled={formatValidCount === 0}>
                <MessageCircle className="w-4 h-4 mr-2" /> Adicionar aos Contatos
              </Button>
              <Button variant="secondary" onClick={saveToDatabase}>
                Salvar Histórico
              </Button>
            </div>

            {/* Results Table */}
            <div className="glass rounded-xl overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">Status</TableHead>
                    <TableHead>Original</TableHead>
                    <TableHead>Formatado</TableHead>
                    <TableHead>Formato</TableHead>
                    <TableHead>Testar</TableHead>
                    <TableHead className="w-24">Verificar</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {results.slice(0, 200).map((result, idx) => (
                    <TableRow key={idx} className={result.manuallyVerified === false ? "opacity-50" : ""}>
                      <TableCell>
                        {result.manuallyVerified === true ? (
                          <CheckCircle className="w-5 h-5 text-green-500" />
                        ) : result.manuallyVerified === false ? (
                          <XCircle className="w-5 h-5 text-destructive" />
                        ) : result.formatValid ? (
                          <HelpCircle className="w-5 h-5 text-yellow-500" />
                        ) : (
                          <XCircle className="w-5 h-5 text-destructive" />
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-sm">{result.phone}</TableCell>
                      <TableCell className="font-mono text-sm">
                        {result.formatted ? formatPhoneDisplay(result.formatted) : "-"}
                      </TableCell>
                      <TableCell>
                        {result.formatValid ? (
                          <Badge className="bg-whatsapp">OK</Badge>
                        ) : (
                          <Badge variant="destructive">{result.error || "Inválido"}</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {result.formatValid && result.waLink && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openWaLink(result.waLink, idx)}
                            className="text-whatsapp border-whatsapp/30 hover:bg-whatsapp/10"
                          >
                            <ExternalLink className="w-3 h-3 mr-1" /> wa.me
                          </Button>
                        )}
                      </TableCell>
                      <TableCell>
                        {result.formatValid && (
                          <div className="flex gap-1">
                            <Button
                              size="sm"
                              variant={result.manuallyVerified === true ? "default" : "ghost"}
                              className={result.manuallyVerified === true ? "bg-green-500 hover:bg-green-600" : ""}
                              onClick={() => markAsVerified(idx, true)}
                            >
                              <CheckCircle className="w-4 h-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant={result.manuallyVerified === false ? "destructive" : "ghost"}
                              onClick={() => markAsVerified(idx, false)}
                            >
                              <X className="w-4 h-4" />
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {results.length > 200 && (
                <div className="p-4 text-center text-sm text-muted-foreground">
                  Mostrando 200 de {results.length} resultados
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
