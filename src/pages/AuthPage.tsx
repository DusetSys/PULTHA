import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Eye, EyeOff, Zap, Copy, Check, Link as LinkIcon, Clock, Crown, Sun, Moon, Smartphone } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PWAInstallButton } from "@/components/PWAInstallButton";

export default function AuthPage() {
  const [isLogin, setIsLogin] = useState(true);
  const [userIdInput, setUserIdInput] = useState("");
  const [password, setPassword] = useState("");
  const [referralCode, setReferralCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [newUserCode, setNewUserCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pendingApproval, setPendingApproval] = useState(false);
  const [isFirstUser, setIsFirstUser] = useState(false);
  const [checkingFirstUser, setCheckingFirstUser] = useState(true);
  const [isDark, setIsDark] = useState(false);
  
  const { signUp, signIn } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  // Check if there are any users in the system
  useEffect(() => {
    const checkFirstUser = async () => {
      try {
        const { count } = await supabase
          .from("profiles")
          .select("*", { count: 'exact', head: true });
        
        setIsFirstUser(count === 0);
      } catch (error) {
        console.error("Error checking first user:", error);
      } finally {
        setCheckingFirstUser(false);
      }
    };
    checkFirstUser();

    // Check for dark mode preference
    const darkMode = localStorage.getItem('darkMode') === 'true';
    setIsDark(darkMode);
    if (darkMode) {
      document.documentElement.classList.add('dark');
    }
  }, []);

  const toggleDarkMode = () => {
    const newDark = !isDark;
    setIsDark(newDark);
    localStorage.setItem('darkMode', String(newDark));
    if (newDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      if (isLogin) {
        const { error } = await signIn(userIdInput, password);
        if (error) {
          toast({
            title: "Erro no login",
            description: error.message,
            variant: "destructive",
          });
        } else {
          toast({
            title: "Login realizado!",
            description: "Bem-vindo ao DUSETSYS",
          });
          navigate("/dashboard");
        }
      } else {
        // Only require referral code if NOT first user
        if (!isFirstUser && !referralCode.trim()) {
          toast({
            title: "Código obrigatório",
            description: "Você precisa de um código de referência para criar conta",
            variant: "destructive",
          });
          setIsLoading(false);
          return;
        }

        const result = await signUp(password, referralCode);
        if (result.error) {
          toast({
            title: "Erro no cadastro",
            description: result.error.message,
            variant: "destructive",
          });
        } else if (result.userCode) {
          setNewUserCode(result.userCode);
          
          // First user (admin) is auto-approved, redirect to dashboard
          if (result.isAutoApproved || isFirstUser) {
            toast({
              title: "Conta de Admin criada!",
              description: "Você é o primeiro usuário e foi aprovado automaticamente.",
            });
            navigate("/dashboard");
          } else {
            setPendingApproval(true);
            toast({
              title: "Cadastro realizado!",
              description: "Copie seu ID e aguarde aprovação do administrador",
            });
          }
        }
      }
    } finally {
      setIsLoading(false);
    }
  };

  const copyToClipboard = async () => {
    if (newUserCode) {
      await navigator.clipboard.writeText(newUserCode);
      setCopied(true);
      toast({
        title: "ID Copiado!",
        description: "Seu ID foi copiado para a área de transferência",
      });
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const goToLogin = () => {
    setNewUserCode(null);
    setPendingApproval(false);
    setIsLogin(true);
    setPassword("");
    setReferralCode("");
  };

  if (newUserCode && pendingApproval) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-full bg-gradient-warm" />
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl animate-pulse-slow" />
          <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-accent/10 rounded-full blur-3xl animate-pulse-slow" />
        </div>
        
        {/* Dark mode toggle */}
        <button
          onClick={toggleDarkMode}
          className="fixed top-4 right-4 p-3 rounded-full bg-card/80 backdrop-blur-sm border border-border z-50 transition-all hover:scale-110"
        >
          {isDark ? <Sun className="w-5 h-5 text-primary" /> : <Moon className="w-5 h-5 text-primary" />}
        </button>
        
        <div className="glass-warm rounded-2xl p-8 w-full max-w-md relative z-10 text-center shadow-card">
          <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-gradient-to-r from-yellow-500 to-orange-500 flex items-center justify-center shadow-lg">
            <Clock className="w-10 h-10 text-white" />
          </div>
          
          <h1 className="text-2xl font-display font-black text-primary mb-2">
            AGUARDANDO APROVAÇÃO
          </h1>
          <p className="text-secondary font-bold mb-6">
            Seu cadastro foi enviado para análise. Um administrador irá revisar e aprovar sua conta.
          </p>
          
          <div className="bg-muted rounded-lg p-4 mb-6">
            <p className="text-sm text-muted-foreground mb-2 font-bold">SEU ID:</p>
            <div className="flex items-center justify-center gap-3">
              <span className="text-3xl font-display font-black text-primary tracking-widest">
                {newUserCode}
              </span>
              <Button
                variant="ghost"
                size="icon"
                onClick={copyToClipboard}
                className="text-primary hover:text-primary/80"
              >
                {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
              </Button>
            </div>
          </div>

          <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-4 mb-6">
            <p className="text-sm text-yellow-600 dark:text-yellow-400 font-bold">
              <strong>Importante:</strong> Guarde seu ID em local seguro. Após a aprovação, use este ID e sua senha para fazer login.
            </p>
          </div>
          
          <Button onClick={goToLogin} className="w-full font-black" size="lg" variant="outline">
            <Zap className="w-5 h-5 mr-2" />
            IR PARA LOGIN
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4 safe-area-top safe-area-bottom">
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-full bg-gradient-warm" />
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl animate-pulse-slow" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-accent/15 rounded-full blur-3xl animate-pulse-slow" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-secondary/5 rounded-full blur-3xl" />
      </div>
      
      {/* Dark mode toggle */}
      <button
        onClick={toggleDarkMode}
        className="fixed top-4 right-4 p-3 rounded-full bg-card/80 backdrop-blur-sm border border-border z-50 transition-all hover:scale-110"
      >
        {isDark ? <Sun className="w-5 h-5 text-primary" /> : <Moon className="w-5 h-5 text-primary" />}
      </button>
      
      <div className="glass-warm rounded-2xl p-8 w-full max-w-md relative z-10 shadow-card">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-xl bg-gradient-to-r from-primary via-secondary to-primary flex items-center justify-center animate-float shadow-neon">
            <Zap className="w-8 h-8 text-primary-foreground" />
          </div>
          <h1 className="text-3xl font-display font-black text-primary mb-2">
            DUSETSYS
          </h1>
          <p className="text-secondary font-bold text-sm">
            Sistema de Marketing em Redes Sociais
          </p>
        </div>

        <div className="flex gap-2 mb-6">
          <Button
            variant={isLogin ? "default" : "outline"}
            onClick={() => setIsLogin(true)}
            className="flex-1 font-black"
          >
            LOGIN
          </Button>
          <Button
            variant={!isLogin ? "default" : "outline"}
            onClick={() => setIsLogin(false)}
            className="flex-1 font-black"
          >
            CADASTRO
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isLogin ? (
            <div>
              <label className="block text-sm font-bold text-muted-foreground mb-2">
                ID DO USUÁRIO
              </label>
              <Input
                type="text"
                placeholder="0000000"
                value={userIdInput}
                onChange={(e) => setUserIdInput(e.target.value)}
                required
                maxLength={7}
                className="text-center tracking-widest text-lg font-bold"
              />
            </div>
          ) : isFirstUser ? (
            <div className="bg-gradient-to-r from-yellow-500/10 to-orange-500/10 border border-yellow-500/20 rounded-lg p-4">
              <div className="flex items-center gap-2 text-yellow-500 mb-2">
                <Crown className="w-5 h-5" />
                <span className="font-black">PRIMEIRO USUÁRIO - ADMIN</span>
              </div>
              <p className="text-sm text-muted-foreground font-bold">
                Você será o administrador do sistema e não precisa de código de referência.
              </p>
            </div>
          ) : (
            <div>
              <label className="block text-sm font-bold text-muted-foreground mb-2">
                <LinkIcon className="w-4 h-4 inline mr-1" />
                CÓDIGO DE REFERÊNCIA
              </label>
              <Input
                type="text"
                placeholder="CODIGO2024"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                required
                className="text-center tracking-widest text-lg uppercase font-bold"
              />
              <p className="text-xs text-muted-foreground mt-1 font-bold">
                Obrigatório para criar conta
              </p>
            </div>
          )}

          <div>
            <label className="block text-sm font-bold text-muted-foreground mb-2">
              SENHA
            </label>
            <div className="relative">
              <Input
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                className="font-bold"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <Button type="submit" className="w-full font-black" size="lg" disabled={isLoading}>
            {isLoading ? (
              <div className="w-5 h-5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <Zap className="w-5 h-5 mr-2" />
                {isLogin ? "ENTRAR" : "CRIAR CONTA"}
              </>
            )}
          </Button>

          {/* PWA Install Button for Mobile */}
          <PWAInstallButton />
          
          {/* Link to install page */}
          <button
            type="button"
            onClick={() => navigate("/install")}
            className="w-full mt-2 text-sm text-primary hover:underline font-bold flex items-center justify-center gap-2"
          >
            <Smartphone className="w-4 h-4" />
            Como instalar no celular?
          </button>
        </form>

        {!isLogin && !isFirstUser && (
          <p className="text-center text-xs text-muted-foreground mt-4 font-bold">
            Ao criar sua conta, um ID será gerado automaticamente.
            <br />
            <span className="text-yellow-500">Sua conta precisará ser aprovada por um administrador.</span>
          </p>
        )}
      </div>
    </div>
  );
}
