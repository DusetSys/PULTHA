import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Eye, EyeOff, Zap, Copy, Check } from "lucide-react";

export default function AuthPage() {
  const [isLogin, setIsLogin] = useState(true);
  const [userIdInput, setUserIdInput] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [newUserCode, setNewUserCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  
  const { signUp, signIn } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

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
            description: "Bem-vindo ao BADARO System",
          });
          navigate("/dashboard");
        }
      } else {
        const { error, userCode } = await signUp(password);
        if (error) {
          toast({
            title: "Erro no cadastro",
            description: error.message,
            variant: "destructive",
          });
        } else if (userCode) {
          setNewUserCode(userCode);
          toast({
            title: "Cadastro realizado!",
            description: "Copie seu ID e guarde em local seguro",
          });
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

  const continueToApp = () => {
    navigate("/dashboard");
  };

  if (newUserCode) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl animate-pulse-slow" />
          <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-secondary/10 rounded-full blur-3xl animate-pulse-slow" />
        </div>
        
        <div className="glass rounded-2xl p-8 w-full max-w-md relative z-10 text-center">
          <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-gradient-to-r from-whatsapp via-telegram to-facebook flex items-center justify-center">
            <Check className="w-10 h-10 text-foreground" />
          </div>
          
          <h1 className="text-2xl font-display font-bold text-foreground mb-2">
            CADASTRO CONCLUÍDO
          </h1>
          <p className="text-muted-foreground mb-6">
            Guarde seu ID em local seguro. Você precisará dele para fazer login.
          </p>
          
          <div className="bg-muted rounded-lg p-4 mb-6">
            <p className="text-sm text-muted-foreground mb-2">SEU ID:</p>
            <div className="flex items-center justify-center gap-3">
              <span className="text-3xl font-display font-bold text-gradient-social tracking-widest">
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
          
          <Button onClick={continueToApp} className="w-full" size="lg">
            <Zap className="w-5 h-5 mr-2" />
            ENTRAR NO SISTEMA
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-whatsapp/10 rounded-full blur-3xl animate-pulse-slow" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-facebook/10 rounded-full blur-3xl animate-pulse-slow" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-telegram/5 rounded-full blur-3xl" />
      </div>
      
      <div className="glass rounded-2xl p-8 w-full max-w-md relative z-10">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-xl bg-gradient-to-r from-whatsapp via-telegram to-facebook flex items-center justify-center animate-float">
            <Zap className="w-8 h-8 text-foreground" />
          </div>
          <h1 className="text-3xl font-display font-bold text-gradient-social mb-2">
            BADARO
          </h1>
          <p className="text-muted-foreground text-sm">
            Sistema de Marketing em Redes Sociais
          </p>
        </div>

        <div className="flex gap-2 mb-6">
          <Button
            variant={isLogin ? "default" : "outline"}
            onClick={() => setIsLogin(true)}
            className="flex-1"
          >
            LOGIN
          </Button>
          <Button
            variant={!isLogin ? "default" : "outline"}
            onClick={() => setIsLogin(false)}
            className="flex-1"
          >
            CADASTRO
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isLogin && (
            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-2">
                ID DO USUÁRIO
              </label>
              <Input
                type="text"
                placeholder="0000000"
                value={userIdInput}
                onChange={(e) => setUserIdInput(e.target.value)}
                required
                maxLength={7}
                className="text-center tracking-widest text-lg"
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-2">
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

          <Button type="submit" className="w-full" size="lg" disabled={isLoading}>
            {isLoading ? (
              <div className="w-5 h-5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <Zap className="w-5 h-5 mr-2" />
                {isLogin ? "ENTRAR" : "CRIAR CONTA"}
              </>
            )}
          </Button>
        </form>

        {!isLogin && (
          <p className="text-center text-xs text-muted-foreground mt-4">
            Ao criar sua conta, um ID será gerado automaticamente.
            <br />
            <span className="text-primary">Guarde-o em local seguro!</span>
          </p>
        )}
      </div>
    </div>
  );
}
