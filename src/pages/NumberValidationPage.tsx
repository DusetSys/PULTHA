import { useState, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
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
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  Play,
  Pause,
  SkipForward,
  Settings,
  Code,
  Copy,
} from "lucide-react";
import { validatePhoneNumber, formatPhoneDisplay } from "@/lib/phoneValidation";

interface ValidationResult {
  phone: string;
  formatted: string;
  formatValid: boolean;
  manuallyVerified: boolean | null;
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

  // Batch validation states
  const [batchMode, setBatchMode] = useState(false);
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchPaused, setBatchPaused] = useState(false);
  const [currentBatchIndex, setCurrentBatchIndex] = useState(0);
  const [batchInterval, setBatchInterval] = useState(5); // seconds
  const [autoAdvance, setAutoAdvance] = useState(true);
  const batchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Bookmarklet dialog
  const [showBookmarklet, setShowBookmarklet] = useState(false);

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
      
      if (i % 50 === 0) {
        await new Promise(r => setTimeout(r, 10));
      }
    }

    setResults(validationResults);
    setValidating(false);
    setCurrentBatchIndex(0);

    const validCount = validationResults.filter((r) => r.formatValid).length;
    toast({
      title: "Análise concluída",
      description: `${validCount} com formato válido. Use o modo em lote para verificar.`,
    });
  };

  // Batch validation functions
  const startBatchValidation = () => {
    const pendingResults = results.filter(r => r.formatValid && r.manuallyVerified === null);
    if (pendingResults.length === 0) {
      toast({ title: "Nenhum número pendente para verificar" });
      return;
    }

    setBatchMode(true);
    setBatchRunning(true);
    setBatchPaused(false);
    setCurrentBatchIndex(0);
    openNextNumber(0);
  };

  const openNextNumber = (index: number) => {
    const pendingResults = results.filter(r => r.formatValid && r.manuallyVerified === null);
    
    if (index >= pendingResults.length) {
      setBatchRunning(false);
      toast({ title: "Verificação em lote concluída!" });
      return;
    }

    const result = pendingResults[index];
    if (result.waLink) {
      window.open(result.waLink, "_blank", "width=500,height=600");
    }

    setCurrentBatchIndex(index);

    if (autoAdvance) {
      batchTimeoutRef.current = setTimeout(() => {
        if (!batchPaused) {
          openNextNumber(index + 1);
        }
      }, batchInterval * 1000);
    }
  };

  const pauseBatch = () => {
    setBatchPaused(true);
    if (batchTimeoutRef.current) {
      clearTimeout(batchTimeoutRef.current);
    }
  };

  const resumeBatch = () => {
    setBatchPaused(false);
    openNextNumber(currentBatchIndex + 1);
  };

  const skipCurrent = () => {
    if (batchTimeoutRef.current) {
      clearTimeout(batchTimeoutRef.current);
    }
    openNextNumber(currentBatchIndex + 1);
  };

  const stopBatch = () => {
    setBatchRunning(false);
    setBatchPaused(false);
    if (batchTimeoutRef.current) {
      clearTimeout(batchTimeoutRef.current);
    }
  };

  const markCurrentAsValid = () => {
    const pendingResults = results.filter(r => r.formatValid && r.manuallyVerified === null);
    const currentResult = pendingResults[currentBatchIndex];
    if (currentResult) {
      const originalIndex = results.findIndex(r => r.phone === currentResult.phone);
      markAsVerified(originalIndex, true);
    }
    skipCurrent();
  };

  const markCurrentAsInvalid = () => {
    const pendingResults = results.filter(r => r.formatValid && r.manuallyVerified === null);
    const currentResult = pendingResults[currentBatchIndex];
    if (currentResult) {
      const originalIndex = results.findIndex(r => r.phone === currentResult.phone);
      markAsVerified(originalIndex, false);
    }
    skipCurrent();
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
    toast({ title: "Todos marcados como válidos" });
  };

  const saveToDatabase = async () => {
    if (!user) return;

    for (const result of results) {
      await supabase.from("number_validations").insert({
        user_id: user.id,
        phone: result.formatted || result.phone,
        platform: "whatsapp",
        is_valid: result.manuallyVerified === true,
        error_message: result.error || (result.manuallyVerified === false ? "Verificação manual: inválido" : null),
      });
    }

    toast({ title: "Histórico salvo!" });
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
      toast({ title: "Nenhum número válido", variant: "destructive" });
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
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Sucesso", description: `${validNumbers.length} contatos adicionados` });
    }
  };

  // Bookmarklet code
  const bookmarkletCode = `javascript:(function(){
    var url = window.location.href;
    if(url.includes('wa.me/') || url.includes('web.whatsapp.com') || url.includes('api.whatsapp.com')){
      var isValid = confirm('Este número está no WhatsApp?\\n\\nClique OK para VÁLIDO\\nClique Cancelar para INVÁLIDO');
      var phone = url.match(/\\d+/g);
      if(phone){
        var data = {phone: phone.join(''), valid: isValid, timestamp: Date.now()};
        var stored = JSON.parse(localStorage.getItem('badaro_validations') || '[]');
        stored.push(data);
        localStorage.setItem('badaro_validations', JSON.stringify(stored));
        alert((isValid ? '✓ VÁLIDO' : '✗ INVÁLIDO') + ' - Salvo!\\n\\nTotal verificados: ' + stored.length);
      }
    } else {
      alert('Abra um link wa.me/ primeiro!');
    }
  })();`;

  const copyBookmarklet = () => {
    navigator.clipboard.writeText(bookmarkletCode);
    toast({ title: "Copiado!", description: "Cole na barra de favoritos" });
  };

  const formatValidCount = results.filter((r) => r.formatValid).length;
  const formatInvalidCount = results.filter((r) => !r.formatValid).length;
  const verifiedValidCount = results.filter((r) => r.manuallyVerified === true).length;
  const verifiedInvalidCount = results.filter((r) => r.manuallyVerified === false).length;
  const pendingCount = results.filter((r) => r.formatValid && r.manuallyVerified === null).length;

  const pendingResults = results.filter(r => r.formatValid && r.manuallyVerified === null);
  const currentBatchResult = pendingResults[currentBatchIndex];

  return (
    <DashboardLayout
      title="Validação de Números"
      description="Valide números de telefone para WhatsApp"
    >
      <div className="space-y-6">
        {/* Batch Mode Control Panel */}
        {batchRunning && (
          <div className="glass p-6 rounded-xl border-2 border-whatsapp animate-pulse-slow">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display font-bold text-lg flex items-center gap-2">
                <Play className="w-5 h-5 text-whatsapp" />
                Verificação em Lote - {currentBatchIndex + 1}/{pendingResults.length}
              </h2>
              <div className="flex gap-2">
                {batchPaused ? (
                  <Button variant="whatsapp" onClick={resumeBatch}>
                    <Play className="w-4 h-4 mr-2" /> Continuar
                  </Button>
                ) : (
                  <Button variant="outline" onClick={pauseBatch}>
                    <Pause className="w-4 h-4 mr-2" /> Pausar
                  </Button>
                )}
                <Button variant="destructive" onClick={stopBatch}>
                  <X className="w-4 h-4 mr-2" /> Parar
                </Button>
              </div>
            </div>

            {currentBatchResult && (
              <div className="bg-muted/50 p-4 rounded-lg mb-4">
                <p className="text-sm text-muted-foreground mb-1">Número atual:</p>
                <p className="text-2xl font-mono font-bold">{formatPhoneDisplay(currentBatchResult.formatted)}</p>
                <p className="text-sm text-muted-foreground mt-2">
                  Verifique se a conversa abriu no WhatsApp e marque:
                </p>
              </div>
            )}

            <div className="flex gap-3">
              <Button
                variant="default"
                className="flex-1 bg-green-500 hover:bg-green-600"
                onClick={markCurrentAsValid}
              >
                <CheckCircle className="w-5 h-5 mr-2" /> VÁLIDO (Abriu conversa)
              </Button>
              <Button
                variant="destructive"
                className="flex-1"
                onClick={markCurrentAsInvalid}
              >
                <XCircle className="w-5 h-5 mr-2" /> INVÁLIDO (Erro/Não existe)
              </Button>
              <Button variant="outline" onClick={skipCurrent}>
                <SkipForward className="w-5 h-5" />
              </Button>
            </div>

            <Progress value={(currentBatchIndex / pendingResults.length) * 100} className="mt-4 h-2" />
          </div>
        )}

        {/* Input Area */}
        <div className="glass p-6 rounded-xl">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-bold text-lg flex items-center gap-2">
              <Phone className="w-5 h-5 text-whatsapp" />
              Inserir Números
            </h2>
            <Button variant="outline" size="sm" onClick={() => setShowBookmarklet(true)}>
              <Code className="w-4 h-4 mr-2" /> Bookmarklet
            </Button>
          </div>
          
          <Textarea
            placeholder="Cole os números aqui...&#10;+55 11 99999-9999&#10;5511988888888"
            rows={6}
            value={inputNumbers}
            onChange={(e) => setInputNumbers(e.target.value)}
            className="font-mono text-sm"
          />
          <div className="flex items-center justify-between mt-4">
            <p className="text-sm text-muted-foreground">
              {parseNumbers(inputNumbers).length} números
            </p>
            <Button
              onClick={validateNumbers}
              disabled={validating || parseNumbers(inputNumbers).length === 0}
              variant="whatsapp"
            >
              {validating ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <CheckCircle className="w-4 h-4 mr-2" />
              )}
              Analisar
            </Button>
          </div>

          {validating && <Progress value={progress} className="mt-4 h-2" />}
        </div>

        {/* Results */}
        {results.length > 0 && (
          <>
            {/* Summary */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div className="glass p-3 rounded-xl text-center">
                <p className="text-xs text-muted-foreground">Total</p>
                <p className="text-xl font-bold">{results.length}</p>
              </div>
              <div className="glass p-3 rounded-xl text-center border-l-4 border-whatsapp">
                <p className="text-xs text-muted-foreground">Formato OK</p>
                <p className="text-xl font-bold text-whatsapp">{formatValidCount}</p>
              </div>
              <div className="glass p-3 rounded-xl text-center border-l-4 border-green-500">
                <p className="text-xs text-muted-foreground">Verificados ✓</p>
                <p className="text-xl font-bold text-green-500">{verifiedValidCount}</p>
              </div>
              <div className="glass p-3 rounded-xl text-center border-l-4 border-destructive">
                <p className="text-xs text-muted-foreground">Inválidos</p>
                <p className="text-xl font-bold text-destructive">{formatInvalidCount + verifiedInvalidCount}</p>
              </div>
              <div className="glass p-3 rounded-xl text-center border-l-4 border-yellow-500">
                <p className="text-xs text-muted-foreground">Pendentes</p>
                <p className="text-xl font-bold text-yellow-500">{pendingCount}</p>
              </div>
            </div>

            {/* Batch Settings */}
            <div className="glass p-4 rounded-xl">
              <div className="flex flex-wrap items-center gap-4">
                <Button
                  variant="whatsapp"
                  onClick={startBatchValidation}
                  disabled={batchRunning || pendingCount === 0}
                >
                  <Play className="w-4 h-4 mr-2" /> Iniciar Verificação em Lote ({pendingCount})
                </Button>

                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">Intervalo:</span>
                  <Input
                    type="number"
                    min="2"
                    max="30"
                    value={batchInterval}
                    onChange={(e) => setBatchInterval(parseInt(e.target.value) || 5)}
                    className="w-16"
                  />
                  <span className="text-sm text-muted-foreground">seg</span>
                </div>

                <div className="flex items-center gap-2">
                  <Switch checked={autoAdvance} onCheckedChange={setAutoAdvance} />
                  <span className="text-sm text-muted-foreground">Avançar automaticamente</span>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={markAllFormatValidAsVerified}>
                <CheckCheck className="w-4 h-4 mr-1" /> Marcar todos válidos
              </Button>
              <Button variant="outline" size="sm" onClick={exportValid}>
                <Download className="w-4 h-4 mr-1" /> Exportar válidos
              </Button>
              <Button variant="outline" size="sm" onClick={exportInvalid}>
                <Download className="w-4 h-4 mr-1" /> Exportar inválidos
              </Button>
              <Button variant="whatsapp" size="sm" onClick={addValidToContacts}>
                <MessageCircle className="w-4 h-4 mr-1" /> Adicionar contatos
              </Button>
              <Button variant="secondary" size="sm" onClick={saveToDatabase}>
                Salvar histórico
              </Button>
            </div>

            {/* Results Table */}
            <div className="glass rounded-xl overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10"></TableHead>
                    <TableHead>Número</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Testar</TableHead>
                    <TableHead className="w-24">Ação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {results.slice(0, 150).map((result, idx) => (
                    <TableRow key={idx} className={result.manuallyVerified === false ? "opacity-50" : ""}>
                      <TableCell>
                        {result.manuallyVerified === true ? (
                          <CheckCircle className="w-4 h-4 text-green-500" />
                        ) : result.manuallyVerified === false ? (
                          <XCircle className="w-4 h-4 text-destructive" />
                        ) : result.formatValid ? (
                          <HelpCircle className="w-4 h-4 text-yellow-500" />
                        ) : (
                          <XCircle className="w-4 h-4 text-destructive" />
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-sm">
                        {result.formatted ? formatPhoneDisplay(result.formatted) : result.phone}
                      </TableCell>
                      <TableCell>
                        {result.manuallyVerified === true ? (
                          <Badge className="bg-green-500">Válido</Badge>
                        ) : result.manuallyVerified === false ? (
                          <Badge variant="destructive">Inválido</Badge>
                        ) : result.formatValid ? (
                          <Badge variant="secondary">Pendente</Badge>
                        ) : (
                          <Badge variant="destructive">{result.error}</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {result.formatValid && result.waLink && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => window.open(result.waLink, "_blank")}
                            className="text-whatsapp"
                          >
                            <ExternalLink className="w-3 h-3" />
                          </Button>
                        )}
                      </TableCell>
                      <TableCell>
                        {result.formatValid && (
                          <div className="flex gap-1">
                            <Button
                              size="sm"
                              variant={result.manuallyVerified === true ? "default" : "ghost"}
                              className={result.manuallyVerified === true ? "bg-green-500 h-7 w-7 p-0" : "h-7 w-7 p-0"}
                              onClick={() => markAsVerified(idx, true)}
                            >
                              <CheckCircle className="w-3 h-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant={result.manuallyVerified === false ? "destructive" : "ghost"}
                              className="h-7 w-7 p-0"
                              onClick={() => markAsVerified(idx, false)}
                            >
                              <X className="w-3 h-3" />
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {results.length > 150 && (
                <div className="p-3 text-center text-sm text-muted-foreground">
                  Mostrando 150 de {results.length}
                </div>
              )}
            </div>
          </>
        )}

        {/* Bookmarklet Dialog */}
        <Dialog open={showBookmarklet} onOpenChange={setShowBookmarklet}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Code className="w-5 h-5" /> Bookmarklet de Verificação
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Arraste o botão abaixo para sua barra de favoritos. Quando abrir um link wa.me/, 
                clique no favorito para marcar o número como válido ou inválido.
              </p>

              <div className="flex justify-center">
                <a
                  href={bookmarkletCode}
                  onClick={(e) => e.preventDefault()}
                  className="px-6 py-3 bg-whatsapp text-white rounded-lg font-bold cursor-move hover:bg-whatsapp/90 transition-colors"
                  draggable
                >
                  📱 Verificar WhatsApp
                </a>
              </div>

              <p className="text-xs text-center text-muted-foreground">
                ⬆️ Arraste para a barra de favoritos
              </p>

              <div className="border-t pt-4">
                <p className="text-sm font-medium mb-2">Ou copie o código manualmente:</p>
                <div className="relative">
                  <pre className="bg-muted p-3 rounded text-xs overflow-x-auto max-h-32">
                    {bookmarkletCode}
                  </pre>
                  <Button
                    size="sm"
                    variant="outline"
                    className="absolute top-2 right-2"
                    onClick={copyBookmarklet}
                  >
                    <Copy className="w-3 h-3" />
                  </Button>
                </div>
              </div>

              <div className="bg-telegram/10 p-3 rounded-lg">
                <h4 className="font-medium text-sm mb-2">Como usar:</h4>
                <ol className="text-xs text-muted-foreground space-y-1 list-decimal list-inside">
                  <li>Abra um link wa.me/ do número</li>
                  <li>Clique no bookmarklet na barra de favoritos</li>
                  <li>Clique OK se a conversa abriu, Cancelar se deu erro</li>
                  <li>Os resultados ficam salvos no navegador</li>
                </ol>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
