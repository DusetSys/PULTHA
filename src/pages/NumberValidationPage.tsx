import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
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
  CheckCircle,
  XCircle,
  Upload,
  Download,
  Loader2,
  Phone,
  MessageCircle,
  AlertTriangle,
} from "lucide-react";
import { validatePhoneNumber, formatPhoneDisplay } from "@/lib/phoneValidation";

interface ValidationResult {
  phone: string;
  formatted: string;
  isValid: boolean | null;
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

      validationResults.push({
        phone,
        formatted: validation.cleaned,
        isValid: validation.valid,
        error: validation.error,
      });

      // Save to database
      if (user) {
        await supabase.from("number_validations").insert({
          user_id: user.id,
          phone: validation.cleaned || phone,
          platform: "whatsapp",
          is_valid: validation.valid,
          error_message: validation.error || null,
        });
      }

      setProgress(Math.round(((i + 1) / numbers.length) * 100));
    }

    setResults(validationResults);
    setValidating(false);

    const validCount = validationResults.filter((r) => r.isValid).length;
    toast({
      title: "Validação concluída",
      description: `${validCount} válidos, ${validationResults.length - validCount} inválidos`,
    });
  };

  const exportValid = () => {
    const validNumbers = results.filter((r) => r.isValid).map((r) => r.formatted);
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
      .filter((r) => !r.isValid)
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

    const validNumbers = results.filter((r) => r.isValid);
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

  const validCount = results.filter((r) => r.isValid).length;
  const invalidCount = results.filter((r) => !r.isValid).length;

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
            Cole os números um por linha. Formatos aceitos:
            <br />
            • +55 11 99999-9999
            <br />
            • 5511999999999
            <br />
            • 11999999999
          </p>
          <Textarea
            placeholder="Cole os números aqui..."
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
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Validando...
                </>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4 mr-2" /> Validar Números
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
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="glass p-4 rounded-xl">
                <p className="text-sm text-muted-foreground">Total</p>
                <p className="text-2xl font-bold">{results.length}</p>
              </div>
              <div className="glass p-4 rounded-xl border-l-4 border-green-500">
                <p className="text-sm text-muted-foreground">Válidos</p>
                <p className="text-2xl font-bold text-green-500">{validCount}</p>
              </div>
              <div className="glass p-4 rounded-xl border-l-4 border-destructive">
                <p className="text-sm text-muted-foreground">Inválidos</p>
                <p className="text-2xl font-bold text-destructive">{invalidCount}</p>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" onClick={exportValid} disabled={validCount === 0}>
                <Download className="w-4 h-4 mr-2" /> Exportar Válidos ({validCount})
              </Button>
              <Button variant="outline" onClick={exportInvalid} disabled={invalidCount === 0}>
                <Download className="w-4 h-4 mr-2" /> Exportar Inválidos ({invalidCount})
              </Button>
              <Button variant="whatsapp" onClick={addValidToContacts} disabled={validCount === 0}>
                <MessageCircle className="w-4 h-4 mr-2" /> Adicionar Válidos aos Contatos
              </Button>
            </div>

            {/* Results Table */}
            <div className="glass rounded-xl overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Original</TableHead>
                    <TableHead>Formatado</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Detalhes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {results.slice(0, 100).map((result, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="font-mono text-sm">{result.phone}</TableCell>
                      <TableCell className="font-mono text-sm">
                        {result.formatted ? formatPhoneDisplay(result.formatted) : "-"}
                      </TableCell>
                      <TableCell>
                        {result.isValid ? (
                          <Badge className="bg-green-500">
                            <CheckCircle className="w-3 h-3 mr-1" /> Válido
                          </Badge>
                        ) : (
                          <Badge variant="destructive">
                            <XCircle className="w-3 h-3 mr-1" /> Inválido
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {result.error || "OK"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {results.length > 100 && (
                <div className="p-4 text-center text-sm text-muted-foreground">
                  Mostrando 100 de {results.length} resultados
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
