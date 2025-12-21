import { useState, useRef, useEffect } from "react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  Code,
  Copy,
  FileText,
  Upload,
  FileUp,
  History,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { validatePhoneNumber, formatPhoneDisplay } from "@/lib/phoneValidation";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface ValidationResult {
  phone: string;
  formatted: string;
  formatValid: boolean;
  manuallyVerified: boolean | null;
  waLink: string;
  error?: string;
}

interface BookmarkletData {
  phone: string;
  valid: boolean;
  timestamp: number;
}

interface ValidationHistory {
  id: string;
  phone: string;
  is_valid: boolean | null;
  validation_date: string;
  error_message: string | null;
}

export default function NumberValidationPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [inputNumbers, setInputNumbers] = useState("");
  const [results, setResults] = useState<ValidationResult[]>([]);
  const [validating, setValidating] = useState(false);
  const [progress, setProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // History states
  const [history, setHistory] = useState<ValidationHistory[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("validate");

  // Batch validation states
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchPaused, setBatchPaused] = useState(false);
  const [currentBatchIndex, setCurrentBatchIndex] = useState(0);
  const [batchInterval, setBatchInterval] = useState(5);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const batchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Reutiliza uma única aba/janela para links wa.me
  const waValidationWindowRef = useRef<Window | null>(null);
  const openOrReuseWaLink = (url: string) => {
    const existing = waValidationWindowRef.current;
    if (existing && !existing.closed) {
      existing.location.href = url;
      existing.focus();
      return;
    }
    waValidationWindowRef.current = window.open(url, "badaro_wa_validation", "width=500,height=600");
    waValidationWindowRef.current?.focus?.();
  };

  // Dialogs
  const [showBookmarklet, setShowBookmarklet] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [importData, setImportData] = useState<BookmarkletData[]>([]);

  useEffect(() => {
    if (activeTab === "history") {
      fetchHistory();
    }
  }, [activeTab]);

  const fetchHistory = async () => {
    if (!user) return;
    setHistoryLoading(true);
    const { data } = await supabase
      .from("number_validations")
      .select("*")
      .eq("user_id", user.id)
      .order("validation_date", { ascending: false })
      .limit(500);
    
    if (data) setHistory(data);
    setHistoryLoading(false);
  };

  const parseNumbers = (input: string): string[] => {
    return input
      .split(/[\n,;]/)
      .map((n) => n.trim())
      .filter((n) => n.length > 0);
  };

  // CSV Upload
  const handleCSVUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const lines = text.split(/\r?\n/);
      const numbers: string[] = [];

      lines.forEach((line, index) => {
        if (index === 0 && (line.toLowerCase().includes("phone") || line.toLowerCase().includes("telefone"))) {
          return; // Skip header
        }
        const columns = line.split(/[,;\t]/);
        columns.forEach(col => {
          const cleaned = col.replace(/["']/g, "").trim();
          if (cleaned && /\d{8,}/.test(cleaned)) {
            numbers.push(cleaned);
          }
        });
      });

      if (numbers.length > 0) {
        setInputNumbers(prev => prev ? `${prev}\n${numbers.join("\n")}` : numbers.join("\n"));
        toast({ title: `${numbers.length} números importados do CSV` });
      } else {
        toast({ title: "Nenhum número encontrado no CSV", variant: "destructive" });
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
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

    toast({
      title: "Análise concluída",
      description: `${validationResults.filter(r => r.formatValid).length} com formato válido.`,
    });
  };

  // Batch validation functions
  const startBatchValidation = () => {
    const pendingResults = results.filter(r => r.formatValid && r.manuallyVerified === null);
    if (pendingResults.length === 0) {
      toast({ title: "Nenhum número pendente" });
      return;
    }

    setBatchRunning(true);
    setBatchPaused(false);
    setCurrentBatchIndex(0);
    openNextNumber(0);
  };

  const openNextNumber = (index: number) => {
    const pendingResults = results.filter(r => r.formatValid && r.manuallyVerified === null);
    
    if (index >= pendingResults.length) {
      setBatchRunning(false);
      toast({ title: "Verificação concluída!" });
      return;
    }

    const result = pendingResults[index];
    if (result.waLink) {
      openOrReuseWaLink(result.waLink);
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
    if (batchTimeoutRef.current) clearTimeout(batchTimeoutRef.current);
  };

  const resumeBatch = () => {
    setBatchPaused(false);
    openNextNumber(currentBatchIndex + 1);
  };

  const skipCurrent = () => {
    if (batchTimeoutRef.current) clearTimeout(batchTimeoutRef.current);
    openNextNumber(currentBatchIndex + 1);
  };

  const stopBatch = () => {
    setBatchRunning(false);
    setBatchPaused(false);
    if (batchTimeoutRef.current) clearTimeout(batchTimeoutRef.current);
  };

  const markCurrentAs = (isValid: boolean) => {
    const pendingResults = results.filter(r => r.formatValid && r.manuallyVerified === null);
    const currentResult = pendingResults[currentBatchIndex];
    if (currentResult) {
      const originalIndex = results.findIndex(r => r.phone === currentResult.phone);
      markAsVerified(originalIndex, isValid);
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

  // Import from bookmarklet
  const loadFromLocalStorage = () => {
    try {
      const stored = localStorage.getItem("badaro_validations");
      if (stored) {
        const data: BookmarkletData[] = JSON.parse(stored);
        setImportData(data);
        setShowImport(true);
      } else {
        toast({ title: "Nenhum dado encontrado", description: "Use o bookmarklet primeiro", variant: "destructive" });
      }
    } catch {
      toast({ title: "Erro ao ler dados", variant: "destructive" });
    }
  };

  const applyImportedData = () => {
    let updated = 0;
    const newResults = results.map(r => {
      const match = importData.find(d => r.formatted.includes(d.phone) || d.phone.includes(r.formatted));
      if (match) {
        updated++;
        return { ...r, manuallyVerified: match.valid };
      }
      return r;
    });

    setResults(newResults);
    setShowImport(false);
    toast({ title: `${updated} números atualizados com dados do bookmarklet` });
  };

  const clearImportedData = () => {
    localStorage.removeItem("badaro_validations");
    setImportData([]);
    toast({ title: "Dados do bookmarklet limpos" });
  };

  // PDF Generation
  const generatePDF = () => {
    const doc = new jsPDF();
    const now = format(new Date(), "dd/MM/yyyy HH:mm", { locale: ptBR });

    doc.setFontSize(20);
    doc.setTextColor(37, 211, 102);
    doc.text("BADARO - Relatório de Validação", 14, 20);

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Gerado em: ${now}`, 14, 28);

    const formatValidCount = results.filter(r => r.formatValid).length;
    const formatInvalidCount = results.filter(r => !r.formatValid).length;
    const verifiedValidCount = results.filter(r => r.manuallyVerified === true).length;
    const verifiedInvalidCount = results.filter(r => r.manuallyVerified === false).length;
    const pendingCount = results.filter(r => r.formatValid && r.manuallyVerified === null).length;

    doc.setFontSize(14);
    doc.setTextColor(0);
    doc.text("Estatísticas", 14, 40);

    doc.setFontSize(11);
    const stats = [
      ["Total de números", results.length.toString()],
      ["Formato válido", formatValidCount.toString()],
      ["Formato inválido", formatInvalidCount.toString()],
      ["Verificados como válidos", verifiedValidCount.toString()],
      ["Verificados como inválidos", verifiedInvalidCount.toString()],
      ["Pendentes de verificação", pendingCount.toString()],
    ];

    autoTable(doc, {
      startY: 45,
      head: [["Métrica", "Valor"]],
      body: stats,
      theme: "grid",
      headStyles: { fillColor: [37, 211, 102] },
      styles: { fontSize: 10 },
    });

    const validNumbers = results.filter(r => r.manuallyVerified === true || (r.formatValid && r.manuallyVerified === null));
    if (validNumbers.length > 0) {
      const tableY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 80;
      
      doc.setFontSize(14);
      doc.text("Números Válidos", 14, tableY + 15);

      autoTable(doc, {
        startY: tableY + 20,
        head: [["#", "Número Original", "Número Formatado", "Status"]],
        body: validNumbers.slice(0, 100).map((r, i) => [
          (i + 1).toString(),
          r.phone,
          formatPhoneDisplay(r.formatted),
          r.manuallyVerified === true ? "Verificado ✓" : "Formato OK"
        ]),
        theme: "striped",
        headStyles: { fillColor: [34, 197, 94] },
        styles: { fontSize: 9 },
      });
    }

    const invalidNumbers = results.filter(r => !r.formatValid || r.manuallyVerified === false);
    if (invalidNumbers.length > 0) {
      doc.addPage();
      
      doc.setFontSize(14);
      doc.setTextColor(0);
      doc.text("Números Inválidos", 14, 20);

      autoTable(doc, {
        startY: 25,
        head: [["#", "Número Original", "Motivo"]],
        body: invalidNumbers.slice(0, 100).map((r, i) => [
          (i + 1).toString(),
          r.phone,
          r.manuallyVerified === false ? "Verificação manual: inválido" : (r.error || "Formato inválido")
        ]),
        theme: "striped",
        headStyles: { fillColor: [239, 68, 68] },
        styles: { fontSize: 9 },
      });
    }

    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(150);
      doc.text(`BADARO Marketing System - Página ${i} de ${pageCount}`, 14, doc.internal.pageSize.height - 10);
    }

    doc.save(`validacao_${format(new Date(), "yyyy-MM-dd_HHmm")}.pdf`);
    toast({ title: "PDF gerado com sucesso!" });
  };

  const saveToDatabase = async () => {
    if (!user) return;

    for (const result of results) {
      await supabase.from("number_validations").insert({
        user_id: user.id,
        phone: result.formatted || result.phone,
        platform: "whatsapp",
        is_valid: result.manuallyVerified === true,
        error_message: result.error || null,
      });
    }

    toast({ title: "Histórico salvo!" });
  };

  const exportValid = () => {
    const validNumbers = results
      .filter(r => r.manuallyVerified === true || (r.formatValid && r.manuallyVerified === null))
      .map(r => r.formatted);
    const blob = new Blob([validNumbers.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "numeros_validos.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  const addValidToContacts = async () => {
    if (!user) return;

    const validNumbers = results.filter(r => r.manuallyVerified === true || (r.formatValid && r.manuallyVerified === null));
    if (validNumbers.length === 0) {
      toast({ title: "Nenhum número válido", variant: "destructive" });
      return;
    }

    const contacts = validNumbers.map(r => ({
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
      toast({ title: `${validNumbers.length} contatos adicionados` });
    }
  };

  // Reuse from history
  const reuseFromHistory = (phones: string[]) => {
    setInputNumbers(phones.join("\n"));
    setActiveTab("validate");
    toast({ title: `${phones.length} números carregados do histórico` });
  };

  const deleteFromHistory = async (id: string) => {
    await supabase.from("number_validations").delete().eq("id", id);
    setHistory(prev => prev.filter(h => h.id !== id));
    toast({ title: "Removido do histórico" });
  };

  const clearHistory = async () => {
    if (!user) return;
    await supabase.from("number_validations").delete().eq("user_id", user.id);
    setHistory([]);
    toast({ title: "Histórico limpo" });
  };

  // Bookmarklet code
  const bookmarkletCode = `javascript:(function(){var url=window.location.href;if(url.includes('wa.me/')||url.includes('web.whatsapp.com')||url.includes('api.whatsapp.com')){var isValid=confirm('Este número está no WhatsApp?\\n\\nOK = VÁLIDO\\nCancelar = INVÁLIDO');var phone=url.match(/\\d+/g);if(phone){var data={phone:phone.join(''),valid:isValid,timestamp:Date.now()};var stored=JSON.parse(localStorage.getItem('badaro_validations')||'[]');stored.push(data);localStorage.setItem('badaro_validations',JSON.stringify(stored));alert((isValid?'✓ VÁLIDO':'✗ INVÁLIDO')+' - Salvo!\\nTotal: '+stored.length);}}else{alert('Abra um link wa.me/ primeiro!');}})();`;

  const copyBookmarklet = () => {
    navigator.clipboard.writeText(bookmarkletCode);
    toast({ title: "Copiado!" });
  };

  // Counts
  const formatValidCount = results.filter(r => r.formatValid).length;
  const formatInvalidCount = results.filter(r => !r.formatValid).length;
  const verifiedValidCount = results.filter(r => r.manuallyVerified === true).length;
  const verifiedInvalidCount = results.filter(r => r.manuallyVerified === false).length;
  const pendingCount = results.filter(r => r.formatValid && r.manuallyVerified === null).length;
  const pendingResults = results.filter(r => r.formatValid && r.manuallyVerified === null);
  const currentBatchResult = pendingResults[currentBatchIndex];

  return (
    <DashboardLayout title="Validação de Números" description="Valide números para WhatsApp">
      <div className="space-y-6">
        {/* Batch Mode Panel */}
        {batchRunning && (
          <div className="glass p-6 rounded-xl border-2 border-whatsapp">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display font-bold text-lg">
                Verificação {currentBatchIndex + 1}/{pendingResults.length}
              </h2>
              <div className="flex gap-2">
                {batchPaused ? (
                  <Button variant="whatsapp" size="sm" onClick={resumeBatch}>
                    <Play className="w-4 h-4 mr-1" /> Continuar
                  </Button>
                ) : (
                  <Button variant="outline" size="sm" onClick={pauseBatch}>
                    <Pause className="w-4 h-4 mr-1" /> Pausar
                  </Button>
                )}
                <Button variant="destructive" size="sm" onClick={stopBatch}>
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {currentBatchResult && (
              <div className="bg-muted/50 p-4 rounded-lg mb-4 text-center">
                <p className="text-2xl font-mono font-bold">{formatPhoneDisplay(currentBatchResult.formatted)}</p>
              </div>
            )}

            <div className="flex gap-2">
              <Button className="flex-1 bg-green-500 hover:bg-green-600" onClick={() => markCurrentAs(true)}>
                <CheckCircle className="w-4 h-4 mr-2" /> VÁLIDO
              </Button>
              <Button variant="destructive" className="flex-1" onClick={() => markCurrentAs(false)}>
                <XCircle className="w-4 h-4 mr-2" /> INVÁLIDO
              </Button>
              <Button variant="outline" onClick={skipCurrent}>
                <SkipForward className="w-4 h-4" />
              </Button>
            </div>
            <Progress value={(currentBatchIndex / pendingResults.length) * 100} className="mt-4 h-2" />
          </div>
        )}

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="validate" className="flex items-center gap-2">
              <Phone className="w-4 h-4" /> Validar
            </TabsTrigger>
            <TabsTrigger value="history" className="flex items-center gap-2">
              <History className="w-4 h-4" /> Histórico
            </TabsTrigger>
          </TabsList>

          <TabsContent value="validate" className="space-y-6">
            {/* Input */}
            <div className="glass p-6 rounded-xl">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display font-bold flex items-center gap-2">
                  <Phone className="w-5 h-5 text-whatsapp" /> Inserir Números
                </h2>
                <div className="flex gap-2">
                  <input
                    type="file"
                    accept=".csv,.txt"
                    ref={fileInputRef}
                    onChange={handleCSVUpload}
                    className="hidden"
                  />
                  <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                    <FileUp className="w-4 h-4 mr-1" /> Importar CSV
                  </Button>
                  <Button variant="outline" size="sm" onClick={loadFromLocalStorage}>
                    <Upload className="w-4 h-4 mr-1" /> Importar Bookmarklet
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setShowBookmarklet(true)}>
                    <Code className="w-4 h-4 mr-1" /> Bookmarklet
                  </Button>
                </div>
              </div>
              
              <Textarea
                placeholder="Cole os números aqui (um por linha) ou importe um CSV..."
                rows={5}
                value={inputNumbers}
                onChange={(e) => setInputNumbers(e.target.value)}
                className="font-mono text-sm"
              />
              <div className="flex items-center justify-between mt-4">
                <span className="text-sm text-muted-foreground">{parseNumbers(inputNumbers).length} números</span>
                <Button onClick={validateNumbers} disabled={validating} variant="whatsapp">
                  {validating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CheckCircle className="w-4 h-4 mr-2" />}
                  Analisar
                </Button>
              </div>
              {validating && <Progress value={progress} className="mt-4 h-2" />}
            </div>

            {/* Results */}
            {results.length > 0 && (
              <>
                {/* Stats */}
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
                <div className="glass p-4 rounded-xl flex flex-wrap items-center gap-4">
                  <Button variant="whatsapp" onClick={startBatchValidation} disabled={batchRunning || pendingCount === 0}>
                    <Play className="w-4 h-4 mr-2" /> Verificar em Lote ({pendingCount})
                  </Button>
                  <div className="flex items-center gap-2">
                    <span className="text-sm">Intervalo:</span>
                    <Input type="number" min="2" max="30" value={batchInterval} onChange={e => setBatchInterval(parseInt(e.target.value) || 5)} className="w-16" />
                    <span className="text-sm">seg</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch checked={autoAdvance} onCheckedChange={setAutoAdvance} />
                    <span className="text-sm">Auto-avançar</span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={generatePDF}>
                    <FileText className="w-4 h-4 mr-1" /> Gerar PDF
                  </Button>
                  <Button variant="outline" size="sm" onClick={markAllFormatValidAsVerified}>
                    <CheckCheck className="w-4 h-4 mr-1" /> Marcar todos válidos
                  </Button>
                  <Button variant="outline" size="sm" onClick={exportValid}>
                    <Download className="w-4 h-4 mr-1" /> Exportar TXT
                  </Button>
                  <Button variant="whatsapp" size="sm" onClick={addValidToContacts}>
                    <MessageCircle className="w-4 h-4 mr-1" /> Adicionar contatos
                  </Button>
                  <Button variant="secondary" size="sm" onClick={saveToDatabase}>
                    Salvar histórico
                  </Button>
                </div>

                {/* Table */}
                <div className="glass rounded-xl overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-10"></TableHead>
                        <TableHead>Número</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Testar</TableHead>
                        <TableHead className="w-20">Ação</TableHead>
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
                          {result.formatValid && (
                              <Button size="sm" variant="ghost" onClick={() => openOrReuseWaLink(result.waLink)} className="text-whatsapp h-7 w-7 p-0">
                                <ExternalLink className="w-3 h-3" />
                              </Button>
                            )}
                          </TableCell>
                          <TableCell>
                            {result.formatValid && (
                              <div className="flex gap-1">
                                <Button size="sm" variant={result.manuallyVerified === true ? "default" : "ghost"} className={`h-7 w-7 p-0 ${result.manuallyVerified === true ? "bg-green-500" : ""}`} onClick={() => markAsVerified(idx, true)}>
                                  <CheckCircle className="w-3 h-3" />
                                </Button>
                                <Button size="sm" variant={result.manuallyVerified === false ? "destructive" : "ghost"} className="h-7 w-7 p-0" onClick={() => markAsVerified(idx, false)}>
                                  <X className="w-3 h-3" />
                                </Button>
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  {results.length > 150 && <div className="p-3 text-center text-sm text-muted-foreground">Mostrando 150 de {results.length}</div>}
                </div>
              </>
            )}
          </TabsContent>

          <TabsContent value="history" className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="font-display font-bold flex items-center gap-2">
                <History className="w-5 h-5" /> Histórico de Validações
              </h2>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={fetchHistory}>
                  <RefreshCw className="w-4 h-4 mr-1" /> Atualizar
                </Button>
                {history.length > 0 && (
                  <>
                    <Button variant="outline" size="sm" onClick={() => reuseFromHistory(history.filter(h => h.is_valid).map(h => h.phone))}>
                      <CheckCircle className="w-4 h-4 mr-1" /> Usar válidos ({history.filter(h => h.is_valid).length})
                    </Button>
                    <Button variant="destructive" size="sm" onClick={clearHistory}>
                      <Trash2 className="w-4 h-4 mr-1" /> Limpar
                    </Button>
                  </>
                )}
              </div>
            </div>

            {historyLoading ? (
              <div className="text-center py-8">
                <Loader2 className="w-6 h-6 mx-auto animate-spin" />
              </div>
            ) : history.length === 0 ? (
              <div className="glass p-8 rounded-xl text-center">
                <History className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <p className="text-muted-foreground">Nenhuma validação no histórico</p>
              </div>
            ) : (
              <div className="glass rounded-xl overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10"></TableHead>
                      <TableHead>Número</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Data</TableHead>
                      <TableHead className="w-10"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {history.slice(0, 200).map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          {item.is_valid ? (
                            <CheckCircle className="w-4 h-4 text-green-500" />
                          ) : (
                            <XCircle className="w-4 h-4 text-destructive" />
                          )}
                        </TableCell>
                        <TableCell className="font-mono text-sm">{formatPhoneDisplay(item.phone)}</TableCell>
                        <TableCell>
                          {item.is_valid ? (
                            <Badge className="bg-green-500">Válido</Badge>
                          ) : (
                            <Badge variant="destructive">{item.error_message || "Inválido"}</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {format(new Date(item.validation_date), "dd/MM/yy HH:mm", { locale: ptBR })}
                        </TableCell>
                        <TableCell>
                          <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => deleteFromHistory(item.id)}>
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {history.length > 200 && <div className="p-3 text-center text-sm text-muted-foreground">Mostrando 200 de {history.length}</div>}
              </div>
            )}
          </TabsContent>
        </Tabs>

        {/* Bookmarklet Dialog */}
        <Dialog open={showBookmarklet} onOpenChange={setShowBookmarklet}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2"><Code className="w-5 h-5" /> Bookmarklet</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">Arraste o botão para a barra de favoritos:</p>
              <div className="flex justify-center">
                <a href={bookmarkletCode} onClick={e => e.preventDefault()} className="px-6 py-3 bg-whatsapp text-white rounded-lg font-bold cursor-move" draggable>
                  📱 Verificar WhatsApp
                </a>
              </div>
              <div className="border-t pt-4">
                <div className="relative">
                  <pre className="bg-muted p-3 rounded text-xs overflow-x-auto max-h-24">{bookmarkletCode}</pre>
                  <Button size="sm" variant="outline" className="absolute top-2 right-2" onClick={copyBookmarklet}><Copy className="w-3 h-3" /></Button>
                </div>
              </div>
              <div className="bg-telegram/10 p-3 rounded-lg text-xs space-y-1">
                <p className="font-medium">Como usar:</p>
                <ol className="list-decimal list-inside text-muted-foreground">
                  <li>Abra um link wa.me/</li>
                  <li>Clique no bookmarklet</li>
                  <li>OK = válido, Cancelar = inválido</li>
                  <li>Clique "Importar Bookmarklet" para trazer os dados</li>
                </ol>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Import Dialog */}
        <Dialog open={showImport} onOpenChange={setShowImport}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2"><Upload className="w-5 h-5" /> Importar do Bookmarklet</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">Encontrados {importData.length} números verificados pelo bookmarklet:</p>
              <div className="max-h-48 overflow-y-auto space-y-1">
                {importData.map((d, i) => (
                  <div key={i} className="flex items-center justify-between text-sm p-2 bg-muted rounded">
                    <span className="font-mono">{d.phone}</span>
                    {d.valid ? <Badge className="bg-green-500">Válido</Badge> : <Badge variant="destructive">Inválido</Badge>}
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <Button variant="whatsapp" className="flex-1" onClick={applyImportedData}>
                  <CheckCircle className="w-4 h-4 mr-2" /> Aplicar
                </Button>
                <Button variant="destructive" onClick={clearImportedData}>
                  Limpar dados
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
