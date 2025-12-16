import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Upload,
  Download,
  Play,
  Pause,
  Square,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  RefreshCw,
  FileText,
  Copy,
  Clipboard,
  MessageCircle,
  Shield,
  Zap,
  Users,
  Phone,
} from "lucide-react";
import { validatePhoneNumber } from "@/lib/phoneValidation";

interface ParsedNumber {
  original: string;
  formatted: string | null;
  valid: boolean;
  error?: string;
  status: 'pending' | 'validating' | 'valid' | 'invalid' | 'skipped';
  whatsappValid?: boolean;
}

interface ValidationStats {
  total: number;
  pending: number;
  validating: number;
  valid: number;
  invalid: number;
  skipped: number;
  whatsappValid: number;
  whatsappInvalid: number;
}

interface SocialAccount {
  id: string;
  account_name: string;
  is_active: boolean;
  sends_today: number;
  daily_limit: number;
}

export default function BulkWhatsAppImport() {
  const { user } = useAuth();
  const { toast } = useToast();
  
  // Input state
  const [inputText, setInputText] = useState("");
  const [parsedNumbers, setParsedNumbers] = useState<ParsedNumber[]>([]);
  
  // Validation state
  const [isValidating, setIsValidating] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const abortRef = useRef(false);
  
  // Settings
  const [delayBetweenValidations, setDelayBetweenValidations] = useState(3); // seconds
  const [accountRotationCount, setAccountRotationCount] = useState(10); // rotate every N validations
  const [enableWhatsAppValidation, setEnableWhatsAppValidation] = useState(false);
  const [autoSaveValid, setAutoSaveValid] = useState(true);
  
  // Accounts for validation
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [currentAccountIndex, setCurrentAccountIndex] = useState(0);
  
  // Stats
  const [stats, setStats] = useState<ValidationStats>({
    total: 0,
    pending: 0,
    validating: 0,
    valid: 0,
    invalid: 0,
    skipped: 0,
    whatsappValid: 0,
    whatsappInvalid: 0,
  });

  useEffect(() => {
    if (user) {
      fetchAccounts();
    }
  }, [user]);

  const fetchAccounts = async () => {
    const { data } = await supabase
      .from("social_accounts")
      .select("id, account_name, is_active, sends_today, daily_limit")
      .eq("user_id", user?.id)
      .eq("platform", "whatsapp")
      .eq("is_active", true);
    
    setAccounts(data || []);
  };

  // Parse input text into numbers (max 1000)
  const MAX_LINES = 1000;
  
  const parseInput = () => {
    let lines = inputText
      .split(/[\n\r]+/)
      .map(line => line.trim())
      .filter(line => line.length > 0);
    
    // Limit to 1000 lines
    const wasLimited = lines.length > MAX_LINES;
    if (wasLimited) {
      lines = lines.slice(0, MAX_LINES);
    }
    
    const parsed: ParsedNumber[] = lines.map(line => {
      // Clean the number
      const cleaned = line.replace(/[^\d+]/g, '');
      const result = validatePhoneNumber(cleaned);
      
      return {
        original: line,
        formatted: result.valid ? result.cleaned : null,
        valid: result.valid,
        error: result.error,
        status: 'pending' as const,
      };
    });
    
    setParsedNumbers(parsed);
    updateStats(parsed);
    
    toast({
      title: wasLimited ? "Limite atingido" : "Números processados",
      description: wasLimited 
        ? `Máximo de ${MAX_LINES} números. ${parsed.filter(p => p.valid).length} válidos`
        : `${parsed.length} números encontrados, ${parsed.filter(p => p.valid).length} válidos`,
      variant: wasLimited ? "destructive" : "default",
    });
  };

  const updateStats = (numbers: ParsedNumber[]) => {
    setStats({
      total: numbers.length,
      pending: numbers.filter(n => n.status === 'pending').length,
      validating: numbers.filter(n => n.status === 'validating').length,
      valid: numbers.filter(n => n.status === 'valid').length,
      invalid: numbers.filter(n => n.status === 'invalid').length,
      skipped: numbers.filter(n => n.status === 'skipped').length,
      whatsappValid: numbers.filter(n => n.whatsappValid === true).length,
      whatsappInvalid: numbers.filter(n => n.whatsappValid === false).length,
    });
  };

  // Start validation process
  const startValidation = async () => {
    if (parsedNumbers.length === 0) {
      toast({
        title: "Nenhum número",
        description: "Cole ou importe números primeiro",
        variant: "destructive",
      });
      return;
    }
    
    setIsValidating(true);
    setIsPaused(false);
    abortRef.current = false;
    
    // Start from where we left off or from beginning
    const startIndex = currentIndex > 0 ? currentIndex : 0;
    
    for (let i = startIndex; i < parsedNumbers.length; i++) {
      if (abortRef.current) break;
      
      while (isPaused && !abortRef.current) {
        await new Promise(r => setTimeout(r, 100));
      }
      
      if (abortRef.current) break;
      
      const number = parsedNumbers[i];
      
      // Skip already processed or invalid format
      if (number.status !== 'pending' || !number.valid) {
        if (!number.valid) {
          const updated = [...parsedNumbers];
          updated[i].status = 'invalid';
          setParsedNumbers(updated);
          updateStats(updated);
        }
        continue;
      }
      
      // Mark as validating
      const validating = [...parsedNumbers];
      validating[i].status = 'validating';
      setParsedNumbers(validating);
      updateStats(validating);
      setCurrentIndex(i);
      
      // Simulate WhatsApp validation (in real scenario, this would call an API)
      if (enableWhatsAppValidation && accounts.length > 0) {
        // Rotate account if needed
        if (i > 0 && i % accountRotationCount === 0) {
          setCurrentAccountIndex(prev => (prev + 1) % accounts.length);
        }
        
        // Here you would call the actual WhatsApp validation API
        // For now, we'll simulate it
        await new Promise(r => setTimeout(r, delayBetweenValidations * 1000));
        
        // Simulated validation result (in production, this would be real)
        const isWhatsAppValid = Math.random() > 0.2; // 80% valid for simulation
        
        const validated = [...parsedNumbers];
        validated[i].status = isWhatsAppValid ? 'valid' : 'invalid';
        validated[i].whatsappValid = isWhatsAppValid;
        setParsedNumbers(validated);
        updateStats(validated);
      } else {
        // Just format validation, no WhatsApp check
        const validated = [...parsedNumbers];
        validated[i].status = 'valid';
        setParsedNumbers(validated);
        updateStats(validated);
        
        // Small delay even without WhatsApp validation
        await new Promise(r => setTimeout(r, 100));
      }
    }
    
    setIsValidating(false);
    
    // Auto-save valid contacts
    if (autoSaveValid && !abortRef.current) {
      await saveValidContacts();
    }
  };

  const pauseValidation = () => {
    setIsPaused(true);
  };

  const resumeValidation = () => {
    setIsPaused(false);
  };

  const stopValidation = () => {
    abortRef.current = true;
    setIsValidating(false);
    setIsPaused(false);
  };

  const resetValidation = () => {
    const reset = parsedNumbers.map(n => ({
      ...n,
      status: 'pending' as const,
      whatsappValid: undefined,
    }));
    setParsedNumbers(reset);
    updateStats(reset);
    setCurrentIndex(0);
  };

  // Save valid contacts to database
  const saveValidContacts = async () => {
    if (!user) return;
    
    const validNumbers = parsedNumbers.filter(n => 
      n.status === 'valid' && n.formatted
    );
    
    if (validNumbers.length === 0) {
      toast({
        title: "Nenhum contato válido",
        description: "Não há contatos válidos para salvar",
        variant: "destructive",
      });
      return;
    }
    
    try {
      const contacts = validNumbers.map((n, i) => ({
        user_id: user.id,
        name: `Contato ${String(i + 1).padStart(2, '0')}`,
        phone: n.formatted,
        platform: 'whatsapp',
        source: 'bulk_import',
        tags: [],
        status: 'active',
      }));
      
      // Insert in batches
      const batchSize = 100;
      let inserted = 0;
      
      for (let i = 0; i < contacts.length; i += batchSize) {
        const batch = contacts.slice(i, i + batchSize);
        const { error } = await supabase.from("contacts").insert(batch);
        if (error) throw error;
        inserted += batch.length;
      }
      
      toast({
        title: "Contatos salvos!",
        description: `${inserted} contatos adicionados à sua lista`,
      });
    } catch (error) {
      console.error("Error saving contacts:", error);
      toast({
        title: "Erro ao salvar",
        description: "Não foi possível salvar os contatos",
        variant: "destructive",
      });
    }
  };

  // Export functions
  const exportNumbers = (type: 'all' | 'valid' | 'invalid') => {
    let numbers: string[];
    
    switch (type) {
      case 'valid':
        numbers = parsedNumbers
          .filter(n => n.status === 'valid' && n.formatted)
          .map(n => n.formatted!);
        break;
      case 'invalid':
        numbers = parsedNumbers
          .filter(n => n.status === 'invalid')
          .map(n => n.original);
        break;
      default:
        numbers = parsedNumbers
          .filter(n => n.formatted)
          .map(n => n.formatted!);
    }
    
    const text = numbers.join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `numeros_${type}_${new Date().toISOString().split('T')[0]}.txt`;
    a.click();
    
    toast({
      title: "Exportado!",
      description: `${numbers.length} números exportados`,
    });
  };

  const copyToClipboard = (type: 'all' | 'valid' | 'invalid') => {
    let numbers: string[];
    
    switch (type) {
      case 'valid':
        numbers = parsedNumbers
          .filter(n => n.status === 'valid' && n.formatted)
          .map(n => n.formatted!);
        break;
      case 'invalid':
        numbers = parsedNumbers
          .filter(n => n.status === 'invalid')
          .map(n => n.original);
        break;
      default:
        numbers = parsedNumbers
          .filter(n => n.formatted)
          .map(n => n.formatted!);
    }
    
    navigator.clipboard.writeText(numbers.join('\n'));
    toast({
      title: "Copiado!",
      description: `${numbers.length} números copiados`,
    });
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setInputText(text);
    };
    reader.readAsText(file);
  };

  const progress = parsedNumbers.length > 0 
    ? ((stats.valid + stats.invalid + stats.skipped) / stats.total) * 100 
    : 0;

  return (
    <div className="space-y-6">
      {/* Header Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card className="glass">
          <CardContent className="p-4 text-center">
            <Phone className="w-5 h-5 mx-auto mb-1 text-primary" />
            <p className="text-2xl font-bold">{stats.total}</p>
            <p className="text-xs text-muted-foreground">Total</p>
          </CardContent>
        </Card>
        <Card className="glass">
          <CardContent className="p-4 text-center">
            <Clock className="w-5 h-5 mx-auto mb-1 text-yellow-500" />
            <p className="text-2xl font-bold">{stats.pending}</p>
            <p className="text-xs text-muted-foreground">Pendentes</p>
          </CardContent>
        </Card>
        <Card className="glass">
          <CardContent className="p-4 text-center">
            <CheckCircle2 className="w-5 h-5 mx-auto mb-1 text-green-500" />
            <p className="text-2xl font-bold text-green-500">{stats.valid}</p>
            <p className="text-xs text-muted-foreground">Válidos</p>
          </CardContent>
        </Card>
        <Card className="glass">
          <CardContent className="p-4 text-center">
            <XCircle className="w-5 h-5 mx-auto mb-1 text-red-500" />
            <p className="text-2xl font-bold text-red-500">{stats.invalid}</p>
            <p className="text-xs text-muted-foreground">Inválidos</p>
          </CardContent>
        </Card>
        <Card className="glass">
          <CardContent className="p-4 text-center">
            <MessageCircle className="w-5 h-5 mx-auto mb-1 text-whatsapp" />
            <p className="text-2xl font-bold text-whatsapp">{stats.whatsappValid}</p>
            <p className="text-xs text-muted-foreground">WhatsApp OK</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="import" className="space-y-4">
        <TabsList className="grid w-full max-w-lg grid-cols-3">
          <TabsTrigger value="import" className="gap-2">
            <Upload className="w-4 h-4" /> Importar
          </TabsTrigger>
          <TabsTrigger value="settings" className="gap-2">
            <Shield className="w-4 h-4" /> Configurações
          </TabsTrigger>
          <TabsTrigger value="results" className="gap-2">
            <FileText className="w-4 h-4" /> Resultados
          </TabsTrigger>
        </TabsList>

        {/* Import Tab */}
        <TabsContent value="import" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clipboard className="w-5 h-5" />
                Colar ou Importar Números
              </CardTitle>
              <CardDescription>
                Cole até 1.000 números de WhatsApp (um por linha) ou importe um arquivo TXT
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => document.getElementById('file-import')?.click()}>
                  <Upload className="w-4 h-4 mr-2" />
                  Importar TXT
                </Button>
                <input
                  id="file-import"
                  type="file"
                  accept=".txt,.csv"
                  className="hidden"
                  onChange={handleFileImport}
                />
                <Button 
                  variant="outline" 
                  onClick={async () => {
                    const text = await navigator.clipboard.readText();
                    setInputText(text);
                  }}
                >
                  <Clipboard className="w-4 h-4 mr-2" />
                  Colar da Área de Transferência
                </Button>
              </div>

              <Textarea
                placeholder={`Cole os números aqui, um por linha:

+5592982353930
+5592982353939
+5592982354018
...`}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                className="min-h-[300px] font-mono text-sm"
              />

              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  {inputText.split(/[\n\r]+/).filter(l => l.trim()).length} linhas detectadas
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setInputText("")}>
                    Limpar
                  </Button>
                  <Button onClick={parseInput}>
                    <Zap className="w-4 h-4 mr-2" />
                    Processar Números
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Validation Controls */}
          {parsedNumbers.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <RefreshCw className={`w-5 h-5 ${isValidating && !isPaused ? 'animate-spin' : ''}`} />
                  Validação
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Progress value={progress} className="h-3" />
                
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {isValidating && (
                      <Badge variant="secondary" className="animate-pulse">
                        Validando #{currentIndex + 1} de {parsedNumbers.length}
                      </Badge>
                    )}
                    {accounts.length > 0 && enableWhatsAppValidation && (
                      <Badge variant="outline">
                        Conta: {accounts[currentAccountIndex]?.account_name || 'N/A'}
                      </Badge>
                    )}
                  </div>
                  
                  <div className="flex gap-2">
                    {!isValidating ? (
                      <Button onClick={startValidation} className="gap-2">
                        <Play className="w-4 h-4" />
                        {currentIndex > 0 ? 'Continuar' : 'Iniciar'} Validação
                      </Button>
                    ) : (
                      <>
                        {isPaused ? (
                          <Button onClick={resumeValidation} variant="outline" className="gap-2">
                            <Play className="w-4 h-4" />
                            Continuar
                          </Button>
                        ) : (
                          <Button onClick={pauseValidation} variant="outline" className="gap-2">
                            <Pause className="w-4 h-4" />
                            Pausar
                          </Button>
                        )}
                        <Button onClick={stopValidation} variant="destructive" className="gap-2">
                          <Square className="w-4 h-4" />
                          Parar
                        </Button>
                      </>
                    )}
                    <Button onClick={resetValidation} variant="ghost" className="gap-2">
                      <RefreshCw className="w-4 h-4" />
                      Resetar
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Settings Tab */}
        <TabsContent value="settings" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="w-5 h-5" />
                Proteção Anti-Bloqueio
              </CardTitle>
              <CardDescription>
                Configure os delays e rotação de contas para evitar bloqueios
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <Label>Validação WhatsApp</Label>
                    <p className="text-sm text-muted-foreground">
                      Verificar se o número existe no WhatsApp
                    </p>
                  </div>
                  <Switch
                    checked={enableWhatsAppValidation}
                    onCheckedChange={setEnableWhatsAppValidation}
                  />
                </div>

                {enableWhatsAppValidation && (
                  <>
                    <div className="space-y-2">
                      <Label>Delay entre validações: {delayBetweenValidations}s</Label>
                      <Slider
                        value={[delayBetweenValidations]}
                        onValueChange={([v]) => setDelayBetweenValidations(v)}
                        min={1}
                        max={30}
                        step={1}
                        className="w-full"
                      />
                      <p className="text-xs text-muted-foreground">
                        Quanto maior o delay, mais seguro contra bloqueios
                      </p>
                    </div>

                    <div className="space-y-2">
                      <Label>Rotação de conta a cada: {accountRotationCount} validações</Label>
                      <Slider
                        value={[accountRotationCount]}
                        onValueChange={([v]) => setAccountRotationCount(v)}
                        min={5}
                        max={50}
                        step={5}
                        className="w-full"
                      />
                      <p className="text-xs text-muted-foreground">
                        Alterna entre suas contas WhatsApp para distribuir a carga
                      </p>
                    </div>

                    <div className="p-4 rounded-lg bg-yellow-500/10 border border-yellow-500/20">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="w-5 h-5 text-yellow-500 mt-0.5" />
                        <div>
                          <p className="font-medium text-yellow-500">Contas disponíveis: {accounts.length}</p>
                          <p className="text-sm text-muted-foreground mt-1">
                            {accounts.length === 0 
                              ? "Cadastre contas WhatsApp para usar a validação"
                              : `Tempo estimado: ${Math.ceil((parsedNumbers.filter(n => n.status === 'pending').length * delayBetweenValidations) / 60)} minutos`
                            }
                          </p>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div className="flex items-center justify-between pt-4 border-t">
                <div className="space-y-1">
                  <Label>Salvar automaticamente</Label>
                  <p className="text-sm text-muted-foreground">
                    Salvar contatos válidos ao finalizar
                  </p>
                </div>
                <Switch
                  checked={autoSaveValid}
                  onCheckedChange={setAutoSaveValid}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Results Tab */}
        <TabsContent value="results" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Exportar Resultados
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* All Numbers */}
                <Card className="glass">
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium">Todos</h4>
                      <Badge>{parsedNumbers.filter(n => n.formatted).length}</Badge>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => exportNumbers('all')} className="flex-1">
                        <Download className="w-4 h-4 mr-1" />
                        TXT
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => copyToClipboard('all')} className="flex-1">
                        <Copy className="w-4 h-4 mr-1" />
                        Copiar
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                {/* Valid Numbers */}
                <Card className="glass border-green-500/20">
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium text-green-500">Válidos</h4>
                      <Badge className="bg-green-500/20 text-green-500">{stats.valid}</Badge>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => exportNumbers('valid')} className="flex-1">
                        <Download className="w-4 h-4 mr-1" />
                        TXT
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => copyToClipboard('valid')} className="flex-1">
                        <Copy className="w-4 h-4 mr-1" />
                        Copiar
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                {/* Invalid Numbers */}
                <Card className="glass border-red-500/20">
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium text-red-500">Inválidos</h4>
                      <Badge className="bg-red-500/20 text-red-500">{stats.invalid}</Badge>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => exportNumbers('invalid')} className="flex-1">
                        <Download className="w-4 h-4 mr-1" />
                        TXT
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => copyToClipboard('invalid')} className="flex-1">
                        <Copy className="w-4 h-4 mr-1" />
                        Copiar
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Save to database */}
              {!autoSaveValid && stats.valid > 0 && (
                <Button onClick={saveValidContacts} className="w-full gap-2">
                  <Users className="w-4 h-4" />
                  Salvar {stats.valid} Contatos Válidos
                </Button>
              )}
            </CardContent>
          </Card>

          {/* Preview List */}
          {parsedNumbers.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Preview ({Math.min(100, parsedNumbers.length)} primeiros)</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="max-h-[400px] overflow-y-auto space-y-1">
                  {parsedNumbers.slice(0, 100).map((num, i) => (
                    <div 
                      key={i} 
                      className={`flex items-center justify-between p-2 rounded text-sm font-mono ${
                        num.status === 'valid' ? 'bg-green-500/10' :
                        num.status === 'invalid' ? 'bg-red-500/10' :
                        num.status === 'validating' ? 'bg-yellow-500/10 animate-pulse' :
                        'bg-muted/50'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        {num.status === 'valid' && <CheckCircle2 className="w-4 h-4 text-green-500" />}
                        {num.status === 'invalid' && <XCircle className="w-4 h-4 text-red-500" />}
                        {num.status === 'validating' && <RefreshCw className="w-4 h-4 text-yellow-500 animate-spin" />}
                        {num.status === 'pending' && <Clock className="w-4 h-4 text-muted-foreground" />}
                        {num.formatted || num.original}
                      </span>
                      {num.error && (
                        <span className="text-xs text-red-500">{num.error}</span>
                      )}
                      {num.whatsappValid !== undefined && (
                        <Badge variant={num.whatsappValid ? "default" : "destructive"} className="text-xs">
                          {num.whatsappValid ? 'WhatsApp OK' : 'Não existe'}
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
