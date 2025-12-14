import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Smartphone, Wifi, Battery, Signal, Clock, 
  ArrowLeft, Home, Square, MoreVertical, 
  CheckCircle, Loader2, Lock, Eye, EyeOff,
  Globe, Shield, AlertCircle, X
} from "lucide-react";

interface AndroidAuthEnvironmentProps {
  platform: "google" | "microsoft";
  accountEmail?: string;
  onAuthComplete: (verified: boolean, sessionData: Record<string, any>) => void;
  onClose: () => void;
}

const GOOGLE_LOGO = (
  <svg viewBox="0 0 24 24" className="w-6 h-6">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
  </svg>
);

const MICROSOFT_LOGO = (
  <svg viewBox="0 0 24 24" className="w-6 h-6">
    <path fill="#F25022" d="M1 1h10v10H1z"/>
    <path fill="#00A4EF" d="M1 13h10v10H1z"/>
    <path fill="#7FBA00" d="M13 1h10v10H13z"/>
    <path fill="#FFB900" d="M13 13h10v10H13z"/>
  </svg>
);

export default function AndroidAuthEnvironment({ 
  platform, 
  accountEmail,
  onAuthComplete, 
  onClose 
}: AndroidAuthEnvironmentProps) {
  const [step, setStep] = useState<"email" | "password" | "2fa" | "permissions" | "complete">("email");
  const [email, setEmail] = useState(accountEmail || "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [batteryLevel] = useState(Math.floor(Math.random() * 40) + 60);
  const [permissionsGranted, setPermissionsGranted] = useState<string[]>([]);

  const isGoogle = platform === "google";
  const Logo = isGoogle ? GOOGLE_LOGO : MICROSOFT_LOGO;
  const brandName = isGoogle ? "Google" : "Microsoft";
  const brandColor = isGoogle ? "from-blue-500 via-red-500 to-yellow-500" : "from-blue-600 to-cyan-500";

  const requiredPermissions = isGoogle 
    ? ["Contatos", "Agenda", "Gmail", "Drive"] 
    : ["Contatos Outlook", "Teams", "OneDrive", "Calendar"];

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleEmailNext = async () => {
    if (!email) return;
    setLoading(true);
    await new Promise(r => setTimeout(r, 1500));
    setLoading(false);
    setStep("password");
  };

  const handlePasswordNext = async () => {
    if (!password) return;
    setLoading(true);
    await new Promise(r => setTimeout(r, 2000));
    setLoading(false);
    setStep("2fa");
  };

  const handleVerify2FA = async () => {
    if (twoFactorCode.length < 6) return;
    setLoading(true);
    await new Promise(r => setTimeout(r, 2000));
    setLoading(false);
    setStep("permissions");
  };

  const handleGrantPermission = async (permission: string) => {
    setLoading(true);
    await new Promise(r => setTimeout(r, 500));
    setPermissionsGranted(prev => [...prev, permission]);
    setLoading(false);

    if (permissionsGranted.length + 1 === requiredPermissions.length) {
      setTimeout(() => setStep("complete"), 1000);
    }
  };

  const handleComplete = () => {
    onAuthComplete(true, {
      email,
      verified_at: new Date().toISOString(),
      permissions: permissionsGranted,
      session_fingerprint: `android_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="relative w-[360px] h-[720px] bg-gradient-to-b from-zinc-900 to-black rounded-[40px] border-4 border-zinc-800 shadow-2xl overflow-hidden">
        {/* Phone Notch */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-7 bg-black rounded-b-2xl z-10" />
        
        {/* Close Button */}
        <Button 
          variant="ghost" 
          size="icon" 
          className="absolute top-2 right-8 z-20 text-white/60 hover:text-white"
          onClick={onClose}
        >
          <X className="w-4 h-4" />
        </Button>

        {/* Status Bar */}
        <div className="relative z-10 flex items-center justify-between px-6 pt-2 pb-1 text-white text-xs">
          <div className="flex items-center gap-1">
            <Clock className="w-3 h-3" />
            <span>{currentTime.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
          </div>
          <div className="flex items-center gap-2">
            <Signal className="w-3 h-3" />
            <Wifi className="w-3 h-3" />
            <div className="flex items-center gap-0.5">
              <Battery className="w-4 h-4" />
              <span className="text-[10px]">{batteryLevel}%</span>
            </div>
          </div>
        </div>

        {/* Screen Content */}
        <ScrollArea className="h-[calc(100%-80px)] bg-background rounded-t-3xl mt-2">
          <div className="p-6">
            {/* Header */}
            <div className="flex items-center justify-center mb-8">
              <div className="p-4 bg-card rounded-2xl shadow-lg">
                {Logo}
              </div>
            </div>

            {step === "email" && (
              <div className="space-y-6 animate-fade-in">
                <div className="text-center">
                  <h2 className="text-xl font-bold">Fazer login</h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    Usar sua Conta {brandName}
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <Input
                      type="email"
                      placeholder={`Email ou telefone`}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="h-12 text-base"
                    />
                    <p className="text-xs text-muted-foreground">
                      Insira o email da sua conta {brandName}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg">
                    <Smartphone className="w-4 h-4 text-primary" />
                    <span className="text-xs">Ambiente Android seguro</span>
                    <Badge variant="outline" className="ml-auto text-[10px]">
                      Pré-instalado
                    </Badge>
                  </div>

                  <Button 
                    className={`w-full h-12 bg-gradient-to-r ${brandColor}`}
                    onClick={handleEmailNext}
                    disabled={!email || loading}
                  >
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Próximo"}
                  </Button>
                </div>
              </div>
            )}

            {step === "password" && (
              <div className="space-y-6 animate-fade-in">
                <div className="text-center">
                  <h2 className="text-xl font-bold">Bem-vindo(a)</h2>
                  <div className="flex items-center justify-center gap-2 mt-2">
                    <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
                      {isGoogle ? <Globe className="w-4 h-4" /> : <Shield className="w-4 h-4" />}
                    </div>
                    <span className="text-sm">{email}</span>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="relative">
                    <Input
                      type={showPassword ? "text" : "password"}
                      placeholder="Digite sua senha"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="h-12 text-base pr-10"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-2 top-1/2 -translate-y-1/2"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </Button>
                  </div>

                  <div className="flex items-center gap-2 p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
                    <Lock className="w-4 h-4 text-amber-500" />
                    <span className="text-xs text-amber-500">
                      Conexão criptografada end-to-end
                    </span>
                  </div>

                  <Button 
                    className={`w-full h-12 bg-gradient-to-r ${brandColor}`}
                    onClick={handlePasswordNext}
                    disabled={!password || loading}
                  >
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Entrar"}
                  </Button>

                  <Button variant="link" size="sm" className="w-full text-primary">
                    Esqueceu a senha?
                  </Button>
                </div>
              </div>
            )}

            {step === "2fa" && (
              <div className="space-y-6 animate-fade-in">
                <div className="text-center">
                  <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-primary/20 flex items-center justify-center">
                    <Shield className="w-8 h-8 text-primary" />
                  </div>
                  <h2 className="text-xl font-bold">Verificação em 2 etapas</h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    Digite o código do seu app autenticador ou SMS
                  </p>
                </div>

                <div className="space-y-4">
                  <Input
                    type="text"
                    placeholder="Código de 6 dígitos"
                    value={twoFactorCode}
                    onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="h-14 text-center text-2xl tracking-[0.5em] font-mono"
                    maxLength={6}
                  />

                  <div className="text-center">
                    <Progress value={(twoFactorCode.length / 6) * 100} className="h-1" />
                    <p className="text-xs text-muted-foreground mt-2">
                      {6 - twoFactorCode.length} dígitos restantes
                    </p>
                  </div>

                  <Button 
                    className={`w-full h-12 bg-gradient-to-r ${brandColor}`}
                    onClick={handleVerify2FA}
                    disabled={twoFactorCode.length < 6 || loading}
                  >
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Verificar"}
                  </Button>

                  <div className="flex items-center justify-center gap-4 text-xs">
                    <Button variant="link" size="sm">Usar outro método</Button>
                    <span className="text-muted-foreground">•</span>
                    <Button variant="link" size="sm">Reenviar código</Button>
                  </div>
                </div>
              </div>
            )}

            {step === "permissions" && (
              <div className="space-y-6 animate-fade-in">
                <div className="text-center">
                  <h2 className="text-xl font-bold">Autorizar acesso</h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    DUSETSYS precisa de acesso aos seus dados
                  </p>
                </div>

                <div className="space-y-3">
                  {requiredPermissions.map((permission, index) => {
                    const isGranted = permissionsGranted.includes(permission);
                    return (
                      <div
                        key={permission}
                        className={`flex items-center justify-between p-4 rounded-xl border transition-all ${
                          isGranted 
                            ? "bg-green-500/10 border-green-500/30" 
                            : "bg-card border-border hover:border-primary/50"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          {isGranted ? (
                            <CheckCircle className="w-5 h-5 text-green-500" />
                          ) : (
                            <div className="w-5 h-5 rounded-full border-2 border-muted-foreground/30" />
                          )}
                          <span className={isGranted ? "text-green-500" : ""}>{permission}</span>
                        </div>
                        {!isGranted && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleGrantPermission(permission)}
                            disabled={loading || index !== permissionsGranted.length}
                          >
                            {loading && index === permissionsGranted.length ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              "Autorizar"
                            )}
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="p-3 bg-muted/50 rounded-lg text-xs text-muted-foreground">
                  <AlertCircle className="w-4 h-4 inline mr-1" />
                  Você pode revogar permissões a qualquer momento nas configurações da sua conta {brandName}.
                </div>
              </div>
            )}

            {step === "complete" && (
              <div className="space-y-6 animate-fade-in text-center">
                <div className="w-20 h-20 mx-auto rounded-full bg-green-500/20 flex items-center justify-center">
                  <CheckCircle className="w-10 h-10 text-green-500" />
                </div>

                <div>
                  <h2 className="text-xl font-bold text-green-500">Conta Conectada!</h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    Sua conta {brandName} foi autenticada com sucesso
                  </p>
                </div>

                <div className="p-4 bg-card rounded-xl border">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-primary/20">
                      {isGoogle ? <Globe className="w-5 h-5" /> : <Shield className="w-5 h-5" />}
                    </div>
                    <div className="text-left">
                      <p className="font-medium text-sm">{email}</p>
                      <p className="text-xs text-muted-foreground">
                        {permissionsGranted.length} serviços autorizados
                      </p>
                    </div>
                  </div>
                </div>

                <Button 
                  className={`w-full h-12 bg-gradient-to-r ${brandColor}`}
                  onClick={handleComplete}
                >
                  Começar a usar
                </Button>
              </div>
            )}
          </div>
        </ScrollArea>

        {/* Navigation Bar */}
        <div className="absolute bottom-0 left-0 right-0 h-14 bg-black/80 flex items-center justify-around px-8">
          <Button variant="ghost" size="icon" className="text-white/50 hover:text-white">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <Button variant="ghost" size="icon" className="text-white/50 hover:text-white">
            <Home className="w-5 h-5" />
          </Button>
          <Button variant="ghost" size="icon" className="text-white/50 hover:text-white">
            <Square className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
